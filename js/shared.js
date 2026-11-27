/* Shared data, rules and the rider card used by both screens. */
(function (global) {
  'use strict';

  var KEY_ORDERS = 'lieferoo.orders.v1';
  var KEY_DELIVERED = 'lieferoo.delivered.v1';
  var MAX_SAVED_ORDERS = 30;
  var MAX_NOTE = 200;

  var PRESETS = {
    LEAVE_AT_DOOR_NO_RING: { en: "Leave at door, don't ring", ko: '문 앞에 두고 벨은 누르지 말아주세요' },
    LEAVE_AT_DOOR_RING: { en: 'Leave at door, ring bell', ko: '문 앞에 두고 벨 눌러주세요' },
    HAND_TO_ME: { en: 'Hand it to me', ko: '직접 받을게요' },
    CALL_ON_ARRIVAL: { en: 'Call me when you arrive', ko: '도착하면 전화주세요' }
  };

  var ENTRY = {
    GATE_CODE: { en: 'There is a door code', ko: '공동현관 비밀번호' },
    CALL_UNIT: { en: 'Call my unit on the lobby panel', ko: '공동현관에서 세대 호출 (호수 + 호출 버튼)' },
    GUARD: { en: 'A security guard or front desk lets you in', ko: '경비실 · 안내데스크에 호수를 말하고 출입' },
    OPEN: { en: 'The entrance is open', ko: '출입문 열려 있음 (비밀번호 없음)' }
  };

  var CLUES = {
    BACK_BUILDING: { en: "It's the building at the back", ko: '뒤쪽 건물입니다' },
    UNDERGROUND_ONLY: { en: 'Motorbikes must use the underground entrance', ko: '오토바이 지상 진입 불가 · 지하주차장으로 진입' },
    OUTSIDE_STAIRS: { en: 'Use the outside stairs', ko: '건물 바깥 계단으로 올라오세요' },
    NO_SIGN: { en: 'The building has no sign', ko: '건물 간판이 없습니다' },
    NOT_WITH_GUARD: { en: "Don't leave it with the security guard", ko: '경비실에 맡기지 마세요' },
    MEET_LOBBY: { en: "I'll come down to the lobby", ko: '1층 로비에서 전달 (고객이 내려옵니다)' },
    KNOCK: { en: 'Please knock instead of calling', ko: '전화 대신 문을 두드려 주세요' }
  };

  var BUILDING_TYPES = {
    apartment: { en: 'Apartment', ko: '아파트' },
    villa: { en: 'Villa', ko: '빌라' },
    officetel: { en: 'Officetel', ko: '오피스텔' },
    house: { en: 'House', ko: '단독주택' },
    mixed_use: { en: 'Mixed-use', ko: '주상복합' },
    office: { en: 'Office', ko: '오피스' },
    goshiwon: { en: 'Goshiwon', ko: '고시원' }
  };

  var DEMO_STORE = { store_id: 'ST-01', name_ko: '연남 떡볶이', name_en: 'Yeonnam Tteokbokki' };
  var DEMO_ITEMS = [
    { name_ko: '로제 떡볶이 (2인분)', name_en: 'Rose tteokbokki (for 2)', qty: 1, unit_price_krw: 16000 },
    { name_ko: '군만두', name_en: 'Fried dumplings', qty: 1, unit_price_krw: 4500 }
  ];
  var DEMO_FEE = 3000;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ── storage ─────────────────────────────────────────── */

  var memory = {};

  function read(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      /* private mode or broken value: fall through to memory */
    }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
  }

  function write(key, value) {
    memory[key] = value;
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* kept in memory for this page only */
    }
  }

  function savedOrders() {
    var list = read(KEY_ORDERS, []);
    return Array.isArray(list) ? list : [];
  }

  function saveOrder(order) {
    var list = savedOrders().filter(function (o) { return o.order_id !== order.order_id; });
    list.unshift(order);
    write(KEY_ORDERS, list.slice(0, MAX_SAVED_ORDERS));
  }

  function deliveredMap() {
    var map = read(KEY_DELIVERED, {});
    return map && typeof map === 'object' ? map : {};
  }

  function setDelivered(orderId, at) {
    var map = deliveredMap();
    if (at) map[orderId] = at; else delete map[orderId];
    write(KEY_DELIVERED, map);
  }

  /* ── data ────────────────────────────────────────────── */

  var cache = null;

  function fetchJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function loadData() {
    if (!cache) {
      cache = Promise.all([
        fetchJson('data/B1_sample_addresses.json'),
        fetchJson('data/B2_sample_orders.json')
      ]).then(function (r) {
        return { addresses: r[0].addresses || [], orders: r[1].orders || [] };
      }).catch(function (e) {
        cache = null;
        throw e;
      });
    }
    return cache;
  }

  /* ── address search ──────────────────────────────────── */

  function words(text) {
    var out = [];
    String(text || '').toLowerCase().replace(/[.,()]/g, ' ').split(/\s+/).forEach(function (w) {
      if (!w) return;
      out.push(w);
      if (w.indexOf('-') !== -1) {
        out.push(w.replace(/-/g, ''));
        w.split('-').forEach(function (part) { if (part) out.push(part); });
      }
    });
    return out;
  }

  function queryTokens(query) {
    return String(query || '').toLowerCase().replace(/[.,()]/g, ' ').split(/\s+/).filter(Boolean);
  }

  function startsAny(list, token) {
    for (var i = 0; i < list.length; i++) if (list[i].indexOf(token) === 0) return true;
    return false;
  }

  /* Every word of the query must start a word of the building name or address (English or Korean). */
  function searchAddresses(addresses, query) {
    var tokens = queryTokens(query);
    if (!tokens.length) return [];
    var hits = [];
    addresses.forEach(function (a) {
      var name = words(a.building_name_en).concat(words(a.building_name_ko));
      var rest = words(a.road_address_en).concat(words(a.jibun_address_en), words(a.road_address_ko), words(a.jibun_address_ko));
      var score = 0;
      for (var i = 0; i < tokens.length; i++) {
        if (startsAny(name, tokens[i])) score += 2;
        else if (startsAny(rest, tokens[i])) score += 1;
        else return;
      }
      hits.push({ address: a, score: score });
    });
    hits.sort(function (x, y) {
      return y.score - x.score || (x.address.address_id < y.address.address_id ? -1 : 1);
    });
    return hits.map(function (h) { return h.address; });
  }

  var GENERIC_NAME_WORDS = ['apt', 'apartment', 'villa', 'ville', 'officetel', 'residence', 'complex', 'house', 'tower', 'center', 'place', 'park', 'the'];

  function nameWords(address) {
    return String(address.building_name_en || '').toLowerCase().replace(/[.,()]/g, ' ').split(/\s+/).filter(function (w) {
      return w && !/^\d+$/.test(w) && GENERIC_NAME_WORDS.indexOf(w) === -1;
    });
  }

  /* Other buildings that are easy to confuse with this one: the name starts with the same word, or shares two words. */
  function similarBuildings(addresses, address) {
    var first = words(address.building_name_en)[0];
    if (!first) return [];
    var mine = nameWords(address);
    return addresses.filter(function (a) {
      if (a.address_id === address.address_id || !a.building_name_en) return false;
      if (words(a.building_name_en)[0] === first) return true;
      var shared = nameWords(a).filter(function (w) { return mine.indexOf(w) !== -1; });
      return shared.length >= 2;
    });
  }

  /* ── labels ──────────────────────────────────────────── */

  function subBuildingEn(sub) {
    var core = String(sub || '').replace(/동$/, '');
    return 'Bldg ' + core;
  }

  function floorEn(floor) {
    if (!floor) return '';
    if (floor === 'B1') return 'Basement (B1)';
    if (floor === 'RF') return 'Rooftop';
    return floor + 'F';
  }

  function floorKo(floor) {
    if (!floor) return '';
    if (floor === 'B1') return '지하 1층';
    if (floor === 'RF') return '옥탑';
    return floor + '층';
  }

  function floorOptions() {
    var out = ['B1'];
    for (var i = 1; i <= 40; i++) out.push(String(i));
    out.push('RF');
    return out;
  }

  /* ── input rules (form and shared link use the same rules) ── */

  function cleanInput(raw, address) {
    raw = raw || {};
    var errors = {};
    var input = {};

    input.address_type = raw.address_type === 'jibun' ? 'jibun' : 'road';

    var subs = address.sub_buildings || [];
    input.sub_building = null;
    if (subs.length) {
      if (subs.indexOf(raw.sub_building) !== -1) input.sub_building = raw.sub_building;
      else errors.sub_building = 'Choose your building. This address has ' + subs.length + ' buildings.';
    }

    var unit = String(raw.unit == null ? '' : raw.unit).trim();
    input.unit = unit;
    if (!unit) {
      if (address.building_type !== 'house') errors.unit = 'Enter your unit or room number.';
    } else if (!/^[A-Za-z0-9-]{1,10}$/.test(unit)) {
      errors.unit = 'Use letters, numbers and hyphens only. Example: 1203 or B01.';
    }

    input.floor = floorOptions().indexOf(String(raw.floor)) !== -1 ? String(raw.floor) : '';

    input.preset = Object.prototype.hasOwnProperty.call(PRESETS, raw.preset) ? raw.preset : null;

    input.entry_method = Object.prototype.hasOwnProperty.call(ENTRY, raw.entry_method) ? raw.entry_method : null;
    input.entry_code = '';
    if (input.entry_method === 'GATE_CODE') {
      var code = String(raw.entry_code == null ? '' : raw.entry_code).replace(/\s+/g, '');
      input.entry_code = code;
      if (!code) errors.entry_code = 'Enter the door code, or choose another option.';
      else if (!/^[0-9#*]{3,10}$/.test(code)) errors.entry_code = 'Use 3 to 10 digits, # and * only. Example: 4826#.';
    }

    input.clues = [];
    (Array.isArray(raw.clues) ? raw.clues : []).forEach(function (c) {
      if (Object.prototype.hasOwnProperty.call(CLUES, c) && input.clues.indexOf(c) === -1) input.clues.push(c);
    });

    var text = String(raw.text == null ? '' : raw.text).trim();
    input.text = text;
    if (text.length > MAX_NOTE) errors.text = 'Keep the note within ' + MAX_NOTE + ' characters.';

    return { input: input, errors: errors, ok: Object.keys(errors).length === 0 };
  }

  /* ── orders ──────────────────────────────────────────── */

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function kstIso(date) {
    var t = new Date(date.getTime() + 9 * 3600 * 1000);
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()) + 'T' +
      pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes()) + ':' + pad(t.getUTCSeconds()) + '+09:00';
  }

  function newOrderId(date) {
    var day = kstIso(date).slice(0, 10).replace(/-/g, '');
    var rand = '';
    var chars = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    for (var i = 0; i < 4; i++) rand += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'WEB-' + day + '-' + rand;
  }

  function detailText(input) {
    var parts = [];
    if (input.sub_building) parts.push(subBuildingEn(input.sub_building));
    if (input.unit) parts.push('Unit ' + input.unit);
    if (input.floor) parts.push(floorEn(input.floor));
    return parts.join(', ');
  }

  /* Same shape as B2_sample_orders.json. Added fields are listed in the README (Data changes). */
  function buildOrder(input, address, orderId, orderedAt) {
    var subtotal = DEMO_ITEMS.reduce(function (sum, it) { return sum + it.qty * it.unit_price_krw; }, 0);
    return {
      order_id: orderId,
      status: 'delivering',
      app_language: 'en',
      ordered_at: orderedAt,
      picked_up_at: orderedAt,
      delivered_at: null,
      store: DEMO_STORE,
      customer: { customer_id: 'CU-DEMO', display_name: 'Guest', safe_number: '0504-0000-0000' },
      delivery_address: {
        address_id: address.address_id,
        address_type: input.address_type,
        building_name_ko: address.building_name_ko,
        building_name_en: address.building_name_en,
        road_address_ko: address.road_address_ko,
        road_address_en: address.road_address_en,
        jibun_address_ko: address.jibun_address_ko,
        jibun_address_en: address.jibun_address_en,
        detail: detailText(input),
        location: address.location,
        building_type: address.building_type,
        sub_building: input.sub_building,
        unit: input.unit,
        floor: input.floor || null
      },
      rider_request: {
        preset: input.preset,
        text: input.text,
        entry_method: input.entry_method,
        entry_code: input.entry_code,
        clues: input.clues
      },
      store_request: { text: '', no_cutlery: false },
      items: DEMO_ITEMS,
      subtotal_krw: subtotal,
      delivery_fee_krw: DEMO_FEE,
      total_krw: subtotal + DEMO_FEE,
      payment: { method: 'card', status: 'paid' },
      rider: { rider_id: 'RD-DEMO', name_masked: '데모 라이더' },
      source: 'web_demo'
    };
  }

  /* ── share link: only what the customer entered travels in the link ── */

  function toBase64Url(text) {
    return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    var b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return decodeURIComponent(escape(atob(b64)));
  }

  function packOrder(order) {
    var d = order.delivery_address;
    var r = order.rider_request;
    return toBase64Url(JSON.stringify({
      v: 1, i: order.order_id, t: order.ordered_at, a: d.address_id, y: d.address_type,
      b: d.sub_building, u: d.unit, f: d.floor, p: r.preset, m: r.entry_method, c: r.entry_code, k: r.clues, x: r.text
    }));
  }

  /* Returns an order, or null when the link is broken or does not pass the input rules. */
  function unpackOrder(payload, addresses) {
    var p;
    try {
      p = JSON.parse(fromBase64Url(payload));
    } catch (e) {
      return null;
    }
    if (!p || p.v !== 1 || !/^WEB-\d{8}-[0-9A-Z]{4}$/.test(String(p.i))) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/.test(String(p.t))) return null;
    var address = null;
    for (var i = 0; i < addresses.length; i++) if (addresses[i].address_id === p.a) address = addresses[i];
    if (!address) return null;
    var checked = cleanInput({
      address_type: p.y, sub_building: p.b, unit: p.u, floor: p.f, preset: p.p,
      entry_method: p.m, entry_code: p.c, clues: p.k, text: p.x
    }, address);
    if (!checked.ok) return null;
    return buildOrder(checked.input, address, p.i, p.t);
  }

  /* ── rider card (Korean) ─────────────────────────────── */

  function findCodes(text) {
    var found = String(text || '').match(/[#*]\s?\d{3,6}[#*]?|\d{3,6}\s?[#*]/g) || [];
    return found.map(function (c) { return c.replace(/\s+/g, ''); });
  }

  function isStructured(order) {
    return Object.prototype.hasOwnProperty.call(order.delivery_address, 'unit');
  }

  function timeKo(iso) {
    var m = /T(\d{2}):(\d{2})/.exec(String(iso || ''));
    return m ? m[1] + ':' + m[2] : '';
  }

  function riderCard(order, options) {
    options = options || {};
    var d = order.delivery_address;
    var r = order.rider_request || {};
    var structured = isStructured(order);
    var jibun = d.address_type === 'jibun';
    var mainAddress = jibun ? d.jibun_address_ko : d.road_address_ko;
    var otherAddress = jibun ? d.road_address_ko : d.jibun_address_ko;
    var html = '';

    var badges = '';
    if (order.source === 'web_demo') badges += '<span class="badge badge-new">새 주문</span>';
    if (order.status === 'delivered') badges += '<span class="badge badge-done">배달 완료</span>';
    else badges += '<span class="badge badge-live">배달 중</span>';
    if (order.app_language === 'en') badges += '<span class="badge">영어 앱 주문</span>';
    if (d.building_type && BUILDING_TYPES[d.building_type]) badges += '<span class="badge">' + esc(BUILDING_TYPES[d.building_type].ko) + '</span>';

    html += '<section class="r-top" aria-label="배달 주소">';
    html += '<div class="badges">' + badges + '</div>';
    if (d.building_name_ko) {
      html += '<p class="r-building">' + esc(d.building_name_ko) + '</p>';
    } else {
      html += '<p class="r-building">' + esc(mainAddress) + '</p>';
      html += '<p class="r-warn">건물명이 없는 주소입니다. 주소와 참고 사항으로 찾아가세요.</p>';
    }

    if (structured) {
      var unitParts = [];
      if (d.sub_building) unitParts.push(esc(d.sub_building));
      if (d.unit) unitParts.push(esc(d.unit) + '호');
      var unitLine = unitParts.join(' ');
      if (d.floor) unitLine += (unitLine ? ' <span class="r-floor">' : '<span class="r-floor r-floor-only">') + esc(floorKo(d.floor)) + '</span>';
      if (unitLine) html += '<p class="r-unit">' + unitLine + '</p>';
    } else if (d.detail) {
      html += '<p class="r-unit r-unit-raw">' + esc(d.detail) + '</p>';
      html += '<p class="r-hint">상세주소 · 고객이 쓴 그대로</p>';
    } else {
      html += '<p class="r-warn">상세주소가 비어 있습니다. 아래 고객 메모를 확인하세요.</p>';
    }

    if (d.building_name_ko) {
      html += '<p class="r-addr"><span class="tag">' + (jibun ? '지번' : '도로명') + '</span> ' + esc(mainAddress) + '</p>';
    }
    html += '<p class="r-addr-sub"><span class="tag tag-quiet">' + (jibun ? '도로명' : '지번') + '</span> ' + esc(otherAddress) + '</p>';
    html += '</section>';

    if (structured) {
      html += '<section class="r-block"><h2>출입</h2>';
      if (r.entry_method && ENTRY[r.entry_method]) {
        html += '<p class="r-line">' + esc(ENTRY[r.entry_method].ko);
        if (r.entry_method === 'GATE_CODE') html += ' <strong class="code">' + esc(r.entry_code) + '</strong>';
        html += '</p>';
      } else {
        html += '<p class="r-line r-muted">고객이 출입 방법을 고르지 않았습니다.</p>';
      }
      html += '</section>';
    } else {
      var codes = findCodes(r.text);
      if (codes.length) {
        html += '<section class="r-block"><h2>출입 <span class="tag tag-quiet">메모에서 자동 추출</span></h2>';
        html += '<p class="r-line">번호 ' + codes.map(function (c) { return '<strong class="code">' + esc(c) + '</strong>'; }).join(' ') + '</p>';
        html += '<p class="r-hint">고객 메모에서 찾은 번호입니다. 원문을 함께 확인하세요.</p></section>';
      }
    }

    html += '<section class="r-block"><h2>전달</h2>';
    if (r.preset && PRESETS[r.preset]) html += '<p class="r-line">' + esc(PRESETS[r.preset].ko) + '</p>';
    else html += '<p class="r-line r-muted">고객이 전달 방법을 고르지 않았습니다.</p>';
    html += '</section>';

    if (structured && r.clues && r.clues.length) {
      html += '<section class="r-block"><h2>참고</h2><ul class="r-clues">';
      r.clues.forEach(function (c) { if (CLUES[c]) html += '<li>' + esc(CLUES[c].ko) + '</li>'; });
      html += '</ul></section>';
    }

    if (r.text) {
      html += '<section class="r-block"><h2>고객 메모 <span class="tag tag-quiet">고객이 쓴 그대로</span></h2>';
      html += '<p class="r-memo">' + esc(r.text) + '</p>';
      if (structured) html += '<p class="r-hint">번역되지 않은 원문입니다. 위 항목이 우선입니다.</p>';
      html += '</section>';
    }

    if (!options.compact) {
      html += '<section class="r-block r-meta"><h2>주문 정보</h2><dl>';
      html += '<div><dt>주문번호</dt><dd>' + esc(order.order_id) + '</dd></div>';
      if (order.store) html += '<div><dt>가게</dt><dd>' + esc(order.store.name_ko) + '</dd></div>';
      if (order.customer) html += '<div><dt>고객</dt><dd>' + esc(order.customer.display_name) + '</dd></div>';
      html += '<div><dt>주문 시각</dt><dd>' + esc(timeKo(order.ordered_at)) + '</dd></div>';
      if (order.delivered_at) html += '<div><dt>완료 시각</dt><dd>' + esc(timeKo(order.delivered_at)) + '</dd></div>';
      html += '</dl></section>';
    }
    return html;
  }

  /* Short Korean line for the rider's order list. */
  function riderSummary(order) {
    var d = order.delivery_address;
    var title = d.building_name_ko || (d.address_type === 'jibun' ? d.jibun_address_ko : d.road_address_ko);
    var unit;
    if (isStructured(order)) {
      var parts = [];
      if (d.sub_building) parts.push(d.sub_building);
      if (d.unit) parts.push(d.unit + '호');
      if (d.floor) parts.push(floorKo(d.floor));
      unit = parts.join(' ');
    } else {
      unit = d.detail || '상세주소 없음';
    }
    return { title: title, unit: unit };
  }

  global.LF = {
    MAX_NOTE: MAX_NOTE,
    PRESETS: PRESETS,
    ENTRY: ENTRY,
    CLUES: CLUES,
    BUILDING_TYPES: BUILDING_TYPES,
    esc: esc,
    loadData: loadData,
    searchAddresses: searchAddresses,
    similarBuildings: similarBuildings,
    subBuildingEn: subBuildingEn,
    floorEn: floorEn,
    floorKo: floorKo,
    floorOptions: floorOptions,
    cleanInput: cleanInput,
    kstIso: kstIso,
    newOrderId: newOrderId,
    buildOrder: buildOrder,
    packOrder: packOrder,
    unpackOrder: unpackOrder,
    savedOrders: savedOrders,
    saveOrder: saveOrder,
    deliveredMap: deliveredMap,
    setDelivered: setDelivered,
    findCodes: findCodes,
    riderCard: riderCard,
    riderSummary: riderSummary,
    timeKo: timeKo
  };
})(window);
