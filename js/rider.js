/* Rider screens (Korean): order list → 04 accept → 05 delivering (confirm, mark as delivered). */
(function () {
  'use strict';

  var LF = window.LF;
  var esc = LF.esc;
  var view = document.getElementById('view');
  var titleEl = document.getElementById('title');
  var backBtn = document.getElementById('back');
  var toastEl = document.getElementById('toast');

  var state = { data: null, tab: 'delivering', linkError: false };

  var toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2800);
  }

  /* Orders placed on the customer screen come first, then the sample orders. */
  function allOrders() {
    var seen = {};
    var list = [];
    LF.savedOrders().concat(state.data.orders).forEach(function (o) {
      if (!o || !o.order_id || !o.delivery_address || seen[o.order_id]) return;
      seen[o.order_id] = true;
      list.push(LF.withEvents(o));
    });
    return list;
  }

  function findOrder(id) {
    var found = null;
    allOrders().forEach(function (o) { if (o.order_id === id) found = o; });
    return found;
  }

  function route() {
    var hash = location.hash;
    if (hash.indexOf('#o=') === 0) {
      var order = LF.unpackOrder(hash.slice(3), state.data.addresses);
      if (order) {
        LF.saveOrder(order);
        history.replaceState(null, '', '#/order/' + order.order_id);
        return renderDetail(order.order_id);
      }
      state.linkError = true;
      history.replaceState(null, '', '#/');
      return renderList();
    }
    var m = /^#\/order\/(.+)$/.exec(hash);
    if (m) return renderDetail(decodeURIComponent(m[1]));
    renderList();
  }

  /* ── list ────────────────────────────────────────────── */

  function riderCenterLink() {
    if (LF.RIDER_CENTER_URL) return '<a class="link" href="' + esc(LF.RIDER_CENTER_URL) + '" target="_blank" rel="noopener">라이더센터</a>';
    return '<button type="button" class="link link-btn" data-center>라이더센터</button>';
  }

  function renderList() {
    titleEl.textContent = '배달 목록';
    document.title = 'Lieferoo 라이더 · 배달 목록';
    backBtn.hidden = true;
    var orders = allOrders();
    var groups = { delivering: [], delivered: [] };
    orders.forEach(function (o) { (o.status === 'delivered' ? groups.delivered : groups.delivering).push(o); });
    var shown = groups[state.tab];

    var html = '<div class="pad pad-tight"><div class="notice" role="note">' +
      '<p class="notice-title">공지 · 12월 7일 10:00</p>' +
      '<p>12월 8일 10:00부터 영어 앱 주문의 주문 상세가 바뀝니다. 공동현관 비밀번호 → 건물명 · 도로명 · 동/호 → 건물 찾는 단서 → 요청사항 순서로 한 화면에 보입니다. 고객이 직접 쓴 메모는 원문 그대로 표시됩니다.</p>' +
      '<p>문의: ' + riderCenterLink() + '</p></div>';
    if (state.linkError) {
      html += '<div class="notice notice-warn" role="alert"><p class="notice-title">주문 링크를 읽을 수 없습니다</p>' +
        '<p>링크가 잘렸거나 바뀌었습니다. 고객 화면에서 링크를 다시 복사해 주세요.</p></div>';
      state.linkError = false;
    }
    html += '</div><div class="tabs" role="tablist">' +
      tab('delivering', '배달 중', groups.delivering.length) +
      tab('delivered', '배달 완료', groups.delivered.length) + '</div>';

    if (!shown.length) {
      html += '<p class="state">' + (state.tab === 'delivering' ? '지금 배달 중인 주문이 없습니다.' : '완료한 배달이 아직 없습니다.') + '</p>';
    } else {
      html += '<ul class="orders">';
      shown.forEach(function (o) {
        var s = LF.riderSummary(o);
        html += '<li><a class="order" href="#/order/' + encodeURIComponent(o.order_id) + '">' +
          '<span class="order-main"><span class="order-title">' + esc(s.title) + '</span>' +
          '<span class="order-unit">' + esc(s.unit) + '</span></span>' +
          '<span class="order-side">' +
          (!o.accepted ? '<span class="badge badge-new">새 주문</span>' : '') +
          (o.app_language === 'en' ? '<span class="badge">영어 앱</span>' : '') +
          '<span class="order-time">' + esc(LF.timeKo(o.ordered_at)) + '</span></span></a></li>';
      });
      html += '</ul>';
    }
    html += '<p class="footer-link"><a class="link" href="index.html">고객 화면 열기 (English)</a></p>';
    view.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function tab(key, label, count) {
    return '<button type="button" role="tab" class="tab" data-tab="' + key + '" aria-selected="' + (state.tab === key) + '">' +
      label + ' <span class="tab-count">' + count + '</span></button>';
  }

  /* ── detail: 04 (accept) and 05 (delivering) share the same R1 card ── */

  function renderDetail(id, keepScroll) {
    var order = findOrder(id);
    backBtn.hidden = false;
    if (!order) {
      titleEl.textContent = '주문 상세';
      view.innerHTML = '<div class="state state-error"><p class="state-title">주문을 찾을 수 없습니다</p>' +
        '<p>이 기기에 없는 주문입니다. 고객 화면의 라이더 링크로 열어 주세요.</p>' +
        '<a class="btn btn-secondary" href="#/">배달 목록으로</a></div>';
      return;
    }
    var done = order.status === 'delivered';
    var title = done ? '배달 완료' : order.accepted ? '배달 중' : '주문 수락';
    titleEl.textContent = title;
    document.title = 'Lieferoo 라이더 · ' + title;

    var html = '<div class="rider-detail">' + LF.riderCard(order) + '</div>';
    html += '<div class="actions">';
    if (!order.accepted) {
      html += '<button type="button" class="btn btn-primary" id="accept">주문 수락</button>';
    } else if (!done) {
      var value = order.confirmation ? order.confirmation.value : '';
      if (order.confirmation) {
        html += '<p class="confirm-state" role="status">' +
          (value === 'got_it' ? '확인했어요' : '정보가 불명확해요') + ' · ' + esc(LF.timeKo(order.confirmation.timestamp)) + ' 기록됨</p>';
      }
      html += '<div class="confirm-row">' +
        '<button type="button" class="btn btn-confirm" data-confirm="got_it" aria-pressed="' + (value === 'got_it') + '">확인했어요</button>' +
        '<button type="button" class="btn btn-confirm" data-confirm="info_unclear" aria-pressed="' + (value === 'info_unclear') + '">정보가 불명확해요</button></div>' +
        '<div class="actions-rider">' +
        '<button type="button" class="btn btn-secondary" id="call">전화</button>' +
        '<button type="button" class="btn btn-secondary" id="nav">길찾기</button>' +
        '<button type="button" class="btn btn-primary" id="complete">배달 완료</button></div>';
    } else {
      html += '<p class="confirm-state">완료된 배달입니다' + (order.delivered_at ? ' · ' + esc(LF.timeKo(order.delivered_at)) : '') + '</p>';
    }
    html += '</div>';
    view.innerHTML = html;
    if (!keepScroll) window.scrollTo(0, 0);

    var accept = document.getElementById('accept');
    if (accept) accept.addEventListener('click', function () {
      LF.logEvent('order_accepted', { order_id: order.order_id, timestamp: LF.kstIso(new Date()) });
      toast('주문을 수락했습니다.');
      renderDetail(order.order_id);
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-confirm]'), function (btn) {
      btn.addEventListener('click', function () {
        var picked = btn.getAttribute('data-confirm');
        LF.logEvent('rider_confirmation', { order_id: order.order_id, value: picked, timestamp: LF.kstIso(new Date()) });
        toast(picked === 'got_it' ? '확인했어요로 기록했습니다.' : '정보가 불명확해요로 기록했습니다.');
        renderDetail(order.order_id, true);
      });
    });
    var call = document.getElementById('call');
    if (call) call.addEventListener('click', function () {
      var number = order.customer && order.customer.safe_number ? order.customer.safe_number : '';
      toast('데모 화면입니다. 안심번호 ' + number + ' 는 가상 번호라 연결하지 않습니다.');
    });
    var nav = document.getElementById('nav');
    if (nav) nav.addEventListener('click', function () {
      toast('데모 화면입니다. 지도 연동은 범위 밖이며 좌표는 가상 값입니다.');
    });
    var complete = document.getElementById('complete');
    if (complete) complete.addEventListener('click', function () {
      LF.logEvent('delivered', { order_id: order.order_id, timestamp: LF.kstIso(new Date()) });
      state.tab = 'delivered';
      toast('배달 완료로 바꿨습니다.');
      renderDetail(order.order_id);
    });
  }

  /* ── events ──────────────────────────────────────────── */

  view.addEventListener('click', function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-center')) {
      toast('라이더센터 링크는 공지 게시 때 연결됩니다.');
      return;
    }
    var t = e.target.closest ? e.target.closest('.tab') : null;
    if (!t) return;
    state.tab = t.getAttribute('data-tab');
    renderList();
  });

  backBtn.addEventListener('click', function () {
    location.hash = '#/';
  });

  window.addEventListener('hashchange', function () {
    if (state.data) route();
  });

  function start() {
    view.innerHTML = '<p class="state">주문을 불러오는 중…</p>';
    LF.loadData().then(function (data) {
      state.data = data;
      route();
    }, function () {
      view.innerHTML = '<div class="state state-error"><p class="state-title">주문 데이터를 불러오지 못했습니다</p>' +
        '<p>연결을 확인하고 다시 시도해 주세요.</p>' +
        '<button type="button" class="btn btn-primary" id="retry">다시 시도</button></div>';
      document.getElementById('retry').addEventListener('click', start);
    });
  }

  start();
})();
