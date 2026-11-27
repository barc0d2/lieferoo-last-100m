/* Rider screens (Korean): order list → order detail → mark as delivered. */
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

  /* Orders placed on the customer screen come first, then the sample orders. Local "delivered" marks win. */
  function allOrders() {
    var delivered = LF.deliveredMap();
    var web = LF.savedOrders();
    var seen = {};
    var list = [];
    web.concat(state.data.orders).forEach(function (o) {
      if (!o || !o.order_id || !o.delivery_address || seen[o.order_id]) return;
      seen[o.order_id] = true;
      var copy = Object.assign({}, o);
      if (delivered[o.order_id]) {
        copy.status = 'delivered';
        copy.delivered_at = delivered[o.order_id];
      }
      list.push(copy);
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

  function renderList() {
    titleEl.textContent = '배달 목록';
    document.title = 'Lieferoo 라이더 · 배달 목록';
    backBtn.hidden = true;
    var orders = allOrders();
    var groups = { delivering: [], delivered: [] };
    orders.forEach(function (o) { (o.status === 'delivered' ? groups.delivered : groups.delivering).push(o); });
    var shown = groups[state.tab];

    var html = '';
    if (state.linkError) {
      html += '<div class="pad"><div class="notice notice-warn" role="alert"><p class="notice-title">주문 링크를 읽을 수 없습니다</p>' +
        '<p>링크가 잘렸거나 바뀌었습니다. 고객 화면에서 링크를 다시 복사해 주세요.</p></div></div>';
      state.linkError = false;
    }
    html += '<div class="tabs" role="tablist">' +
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
          (o.source === 'web_demo' ? '<span class="badge badge-new">새 주문</span>' : '') +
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

  /* ── detail ──────────────────────────────────────────── */

  function renderDetail(id) {
    var order = findOrder(id);
    backBtn.hidden = false;
    titleEl.textContent = '주문 상세';
    document.title = 'Lieferoo 라이더 · 주문 상세';
    if (!order) {
      view.innerHTML = '<div class="state state-error"><p class="state-title">주문을 찾을 수 없습니다</p>' +
        '<p>이 기기에 없는 주문입니다. 고객 화면의 라이더 링크로 열어 주세요.</p>' +
        '<a class="btn btn-secondary" href="#/">배달 목록으로</a></div>';
      return;
    }
    var done = order.status === 'delivered';
    var html = '<div class="rider-detail">' + LF.riderCard(order) + '</div>';
    html += '<div class="actions actions-rider">' +
      '<button type="button" class="btn btn-secondary" id="call">전화</button>' +
      '<button type="button" class="btn btn-secondary" id="nav">길찾기</button>';
    var markedHere = !!LF.deliveredMap()[order.order_id];
    if (!done) html += '<button type="button" class="btn btn-primary" id="complete">배달 완료</button>';
    else if (markedHere) html += '<button type="button" class="btn btn-text" id="undo">배달 중으로 되돌리기</button>';
    else html += '<span class="btn btn-text btn-static">완료된 배달</span>';
    html += '</div>';
    view.innerHTML = html;
    window.scrollTo(0, 0);

    document.getElementById('call').addEventListener('click', function () {
      var number = order.customer && order.customer.safe_number ? order.customer.safe_number : '';
      toast('데모 화면입니다. 안심번호 ' + number + ' 는 가상 번호라 연결하지 않습니다.');
    });
    document.getElementById('nav').addEventListener('click', function () {
      toast('데모 화면입니다. 지도 연동은 범위 밖이며 좌표는 가상 값입니다.');
    });
    if (done && markedHere) {
      document.getElementById('undo').addEventListener('click', function () {
        LF.setDelivered(order.order_id, null);
        state.tab = 'delivering';
        toast('배달 중으로 되돌렸습니다.');
        renderDetail(order.order_id);
      });
    } else if (!done) {
      document.getElementById('complete').addEventListener('click', function () {
        LF.setDelivered(order.order_id, LF.kstIso(new Date()));
        state.tab = 'delivered';
        toast('배달 완료로 바꿨습니다.');
        renderDetail(order.order_id);
      });
    }
  }

  /* ── events ──────────────────────────────────────────── */

  view.addEventListener('click', function (e) {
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
