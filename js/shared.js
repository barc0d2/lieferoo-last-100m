/* Shared data, rules, event log and the rider card (R1 layout) used by both screens. */
(function (global) {
  'use strict';

  var KEY_ORDERS = 'lieferoo.orders.v2';
  var KEY_EVENTS = 'lieferoo.events.v1';
  var MAX_SAVED_ORDERS = 30;
  var MAX_NOTE = 200;

  var HELP_CENTER_URL = '';
  var RIDER_CENTER_URL = '';

  var PRESETS = {
    LEAVE_AT_DOOR_NO_RING: { en: "Leave at door, don't ring", ko: '문 앞에 두고 벨은 누르지 말아주세요' },
    LEAVE_AT_DOOR_RING: { en: 'Leave at door, ring bell', ko: '문 앞에 두고 벨 눌러주세요' },
    HAND_TO_ME: { en: 'Hand it to me', ko: '직접 받을게요' },
    CALL_ON_ARRIVAL: { en: 'Call me when you arrive', ko: '도착하면 전화주세요' }
  };

  var ENTRY = {
    door_code: { en: 'There is a door code', ko: '공동현관 비밀번호' },
    no_code: { en: 'No code, the entrance is open', ko: '비밀번호 없음 · 출입문 열려 있음' },
    call_at_gate: { en: 'Call me at the gate', ko: '공동현관에서 전화 주세요' },
    security_desk: { en: 'Ask at the security desk', ko: '경비실 · 안내데스크에 호수를 말하고 출입' }
  };

  var LANDMARKS = {
    first_left_of_main_gate: { en: 'First building on the left of the main gate', ko: '정문 왼쪽 첫 번째 건물' },
    near_main_gate: { en: 'Near the main gate', ko: '정문 근처' },
    next_to_convenience_store: { en: 'Next to a convenience store', ko: '편의점 옆' },
    no_sign: { en: 'No sign on the building', ko: '간판 없음' }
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

  function has(map, key) {
    return Object.prototype.hasOwnProperty.call(map, key);
  }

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
    return has(memory, key) ? memory[key] : fallback;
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

  /* ── event log: one list per order ID ────────────────── */

  function allEvents() {
    var map = read(KEY_EVENTS, {});
    return map && typeof map === 'object' ? map : {};
  }

  function orderEvents(orderId) {
    var list = allEvents()[orderId];
    return Array.isArray(list) ? list : [];
  }

  function logEvent(name, payload) {
    var map = allEvents();
    var entry = { event: name };
    Object.keys(payload).forEach(function (k) { entry[k] = payload[k]; });
    var list = Array.isArray(map[entry.order_id]) ? map[entry.order_id] : [];
    list.push(entry);
    map[entry.order_id] = list;
    write(KEY_EVENTS, map);
    if (global.console && global.console.info) global.console.info(name, JSON.stringify(payload));
    return entry;
  }

  function lastEvent(orderId, name, value) {
    var list = orderEvents(orderId);
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].event === name && (value === undefined || list[i].value === value)) return list[i];
    }
    return null;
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

  function subCore(sub) {
    return String(sub || '').replace(/동$/, '');
  }

  function subBuildingOptions(address) {
    return (address.sub_buildings || []).map(subCore);
  }

  function subBuildingEn(core) {
    return core ? 'Bldg ' + core : '';
  }

  function subBuildingKo(core) {
    return core ? core + '동' : '';
  }

  function unitKo(unit) {
    return unit ? unit + '호' : '';
  }

  function entryKo(method, code) {
    if (!method || !has(ENTRY, method)) return '';
    return ENTRY[method].ko + (method === 'door_code' && code ? ' ' + code : '');
  }

  /* ── input rules (form and shared link use the same rules) ── */

  function cleanInput(raw, address) {
    raw = raw || {};
    var errors = {};
    var input = {};

    var subs = subBuildingOptions(address);
    input.sub_building = null;
    if (subs.length) {
      if (subs.indexOf(raw.sub_building) !== -1) input.sub_building = raw.sub_building;
      else errors.sub_building = 'Choose your building (동). This address has ' + subs.length + ' buildings.';
    }

    var unit = String(raw.unit_number == null ? '' : raw.unit_number).trim();
    input.unit_number = unit;
    if (!unit) {
      if (address.building_type !== 'house') errors.unit_number = 'Enter your unit number (호).';
    } else if (!/^[A-Za-z0-9-]{1,10}$/.test(unit)) {
      errors.unit_number = 'Use letters, numbers and hyphens only. Example: 1203 or B01.';
    }

    input.entry_method = has(ENTRY, raw.entry_method) ? raw.entry_method : null;
    input.door_code = '';
    if (input.entry_method === 'door_code') {
      var code = String(raw.door_code == null ? '' : raw.door_code).replace(/\s+/g, '');
      input.door_code = code;
      if (!code) errors.door_code = 'Enter the door code, or choose another option.';
      else if (!/^[0-9A-Za-z#*]{2,12}$/.test(code)) errors.door_code = 'Use 2 to 12 numbers, letters, # and * only. Example: 4826#.';
    }

    input.landmark_tags = [];
    (Array.isArray(raw.landmark_tags) ? raw.landmark_tags : []).forEach(function (t) {
      if (has(LANDMARKS, t) && input.landmark_tags.indexOf(t) === -1) input.landmark_tags.push(t);
    });

    input.preset = has(PRESETS, raw.preset) ? raw.preset : null;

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
    if (input.unit_number) parts.push('Unit ' + input.unit_number);
    return parts.join(', ');
  }

  /* Korean values the rider sees, stored under the same order ID as the original note. */
  function riderDisplayKo(input, address) {
    return {
      building_name: address.building_name_ko,
      road_address: address.road_address_ko,
      jibun_address: address.jibun_address_ko,
      sub_building: subBuildingKo(input.sub_building),
      unit_number: unitKo(input.unit_number),
      entry: entryKo(input.entry_method, input.door_code),
      landmark_tags: input.landmark_tags.map(function (t) { return LANDMARKS[t].ko; }),
      preset: input.preset ? PRESETS[input.preset].ko : ''
    };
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
        address_type: 'road',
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
        unit_number: input.unit_number,
        entry_method: input.entry_method,
        door_code: input.door_code,
        landmark_tags: input.landmark_tags
      },
      rider_request: { preset: input.preset, text: input.text },
      store_request: { text: '', no_cutlery: false },
      rider_display_ko: riderDisplayKo(input, address),
      items: DEMO_ITEMS,
      subtotal_krw: subtotal,
      delivery_fee_krw: DEMO_FEE,
      total_krw: subtotal + DEMO_FEE,
      payment: { method: 'card', status: 'paid' },
      rider: { rider_id: 'RD-DEMO', name_masked: '데모 라이더' },
      source: 'web_demo'
    };
  }

  /* Order with the rider's events applied: accepted, confirmation, delivered. */
  function withEvents(order) {
    var copy = Object.assign({}, order);
    var delivered = lastEvent(order.order_id, 'delivered');
    if (delivered) {
      copy.status = 'delivered';
      copy.delivered_at = delivered.timestamp;
    }
    copy.accepted = order.source !== 'web_demo' || !!lastEvent(order.order_id, 'order_accepted') || !!delivered;
    copy.confirmation = lastEvent(order.order_id, 'rider_confirmation');
    copy.got_it = lastEvent(order.order_id, 'rider_confirmation', 'got_it');
    copy.delivered_here = !!delivered;
    return copy;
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
      v: 2, i: order.order_id, t: order.ordered_at, a: d.address_id,
      b: d.sub_building, u: d.unit_number, m: d.entry_method, c: d.door_code, k: d.landmark_tags, p: r.preset, x: r.text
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
    if (!p || p.v !== 2 || !/^WEB-\d{8}-[0-9A-Z]{4}$/.test(String(p.i))) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/.test(String(p.t))) return null;
    var address = null;
    for (var i = 0; i < addresses.length; i++) if (addresses[i].address_id === p.a) address = addresses[i];
    if (!address) return null;
    var checked = cleanInput({
      sub_building: p.b, unit_number: p.u, entry_method: p.m, door_code: p.c, landmark_tags: p.k, preset: p.p, text: p.x
    }, address);
    if (!checked.ok) return null;
    return buildOrder(checked.input, address, p.i, p.t);
  }

  /* ── rider card, R1 layout (Korean): door code → building · road · 동/호 → landmarks → request + original note ── */

  function findCodes(text) {
    var found = String(text || '').match(/[#*]\s?\d{3,6}[#*]?|\d{3,6}\s?[#*]/g) || [];
    return found.map(function (c) { return c.replace(/\s+/g, ''); });
  }

  function isStructured(order) {
    return has(order.delivery_address, 'unit_number');
  }

  function timeKo(iso) {
    var m = /T(\d{2}):(\d{2})/.exec(String(iso || ''));
    return m ? m[1] + ':' + m[2] : '';
  }

  /* options.compact: no order info block · options.draft: customer preview while typing (empty and error states) */
  function riderCard(order, options) {
    options = options || {};
    var d = order.delivery_address;
    var r = order.rider_request || {};
    var structured = isStructured(order);
    var html = '';

    if (options.draft && options.draft.empty) {
      return '<div class="r-state"><p class="r-state-title">아직 입력한 정보가 없습니다</p>' +
        '<p lang="en">Nothing to show yet. Fill in the fields above and your rider’s screen appears here.</p></div>';
    }
    if (options.draft && options.draft.unitMissing) {
      html += '<div class="r-state r-state-error" role="alert"><p class="r-state-title">호수가 없습니다</p>' +
        '<p lang="en">The unit number is missing. Your rider can’t find your door without it.</p></div>';
    }

    html += '<section class="r-code" aria-label="출입">';
    if (structured) {
      if (d.entry_method === 'door_code') {
        html += '<p class="r-code-label">공동현관 비밀번호</p><p class="r-code-value">' + esc(d.door_code) + '</p>';
      } else if (d.entry_method && has(ENTRY, d.entry_method)) {
        html += '<p class="r-code-label">출입 방법</p><p class="r-code-text">' + esc(ENTRY[d.entry_method].ko) + '</p>';
      } else {
        html += '<p class="r-code-label">공동현관 비밀번호</p><p class="r-code-text r-code-none">고객이 입력하지 않았습니다</p>';
      }
    } else {
      var codes = findCodes(r.text);
      html += '<p class="r-code-label">공동현관 비밀번호</p>';
      if (codes.length) {
        html += '<p class="r-code-value">' + codes.map(esc).join(' ') + '</p>' +
          '<p class="r-code-hint">고객 메모에서 찾은 번호입니다. 아래 원문을 함께 확인하세요.</p>';
      } else {
        html += '<p class="r-code-text r-code-none">입력된 번호가 없습니다. 아래 고객 메모를 확인하세요.</p>';
      }
    }
    html += '</section>';

    var badges = '';
    if (!options.draft) {
      if (order.source === 'web_demo' && !order.accepted) badges += '<span class="badge badge-new">새 주문</span>';
      if (order.status === 'delivered') badges += '<span class="badge badge-done">배달 완료</span>';
      else if (order.accepted !== false) badges += '<span class="badge badge-live">배달 중</span>';
      if (order.app_language === 'en') badges += '<span class="badge">영어 앱 주문</span>';
    }
    if (d.building_type && BUILDING_TYPES[d.building_type]) badges += '<span class="badge">' + esc(BUILDING_TYPES[d.building_type].ko) + '</span>';

    html += '<section class="r-top" aria-label="배달 주소">';
    if (badges) html += '<div class="badges">' + badges + '</div>';
    if (d.building_name_ko) {
      html += '<p class="r-building">' + esc(d.building_name_ko) + '</p>';
      html += '<p class="r-addr"><span class="tag">도로명</span> ' + esc(d.road_address_ko) + '</p>';
    } else {
      html += '<p class="r-building">' + esc(d.road_address_ko) + '</p>';
      html += '<p class="r-warn">건물명이 없는 주소입니다. 도로명 주소와 단서로 찾아가세요.</p>';
    }
    html += '<p class="r-addr-sub"><span class="tag tag-quiet">지번</span> ' + esc(d.jibun_address_ko) + '</p>';

    if (structured) {
      var unitLine = [subBuildingKo(d.sub_building), unitKo(d.unit_number)].filter(Boolean).map(esc).join(' ');
      if (unitLine) html += '<p class="r-unit">' + unitLine + '</p>';
    } else if (d.detail) {
      html += '<p class="r-unit r-unit-raw">' + esc(d.detail) + '</p>';
      html += '<p class="r-hint">상세주소 · 원문 (번역 안 됨)</p>';
    } else {
      html += '<p class="r-warn">상세주소가 비어 있습니다. 아래 고객 메모를 확인하세요.</p>';
    }
    html += '</section>';

    var tags = structured && Array.isArray(d.landmark_tags) ? d.landmark_tags.filter(function (t) { return has(LANDMARKS, t); }) : [];
    if (tags.length) {
      html += '<section class="r-block"><h2>건물 찾는 단서</h2><ul class="r-tags">';
      tags.forEach(function (t) { html += '<li>' + esc(LANDMARKS[t].ko) + '</li>'; });
      html += '</ul></section>';
    }

    html += '<section class="r-block"><h2>요청사항</h2>';
    if (r.preset && PRESETS[r.preset]) html += '<p class="r-line">' + esc(PRESETS[r.preset].ko) + '</p>';
    else html += '<p class="r-line r-muted">고객이 고른 요청사항이 없습니다.</p>';
    if (r.text) {
      html += '<p class="r-memo-label">고객 메모 · 원문 (번역 안 됨)</p>';
      html += '<p class="r-memo">' + esc(r.text) + '</p>';
    }
    html += '</section>';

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
    var unit;
    if (isStructured(order)) unit = [subBuildingKo(d.sub_building), unitKo(d.unit_number)].filter(Boolean).join(' ');
    else unit = d.detail || '상세주소 없음';
    return { title: d.building_name_ko || d.road_address_ko, unit: unit };
  }

  global.LF = {
    MAX_NOTE: MAX_NOTE,
    HELP_CENTER_URL: HELP_CENTER_URL,
    RIDER_CENTER_URL: RIDER_CENTER_URL,
    PRESETS: PRESETS,
    ENTRY: ENTRY,
    LANDMARKS: LANDMARKS,
    BUILDING_TYPES: BUILDING_TYPES,
    esc: esc,
    loadData: loadData,
    searchAddresses: searchAddresses,
    similarBuildings: similarBuildings,
    subBuildingOptions: subBuildingOptions,
    subBuildingEn: subBuildingEn,
    subBuildingKo: subBuildingKo,
    unitKo: unitKo,
    entryKo: entryKo,
    cleanInput: cleanInput,
    kstIso: kstIso,
    newOrderId: newOrderId,
    buildOrder: buildOrder,
    withEvents: withEvents,
    packOrder: packOrder,
    unpackOrder: unpackOrder,
    savedOrders: savedOrders,
    saveOrder: saveOrder,
    logEvent: logEvent,
    orderEvents: orderEvents,
    findCodes: findCodes,
    riderCard: riderCard,
    riderSummary: riderSummary,
    timeKo: timeKo
  };
})(window);
