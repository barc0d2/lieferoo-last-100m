/* Customer screens (English): 01 search → 02 address details → 03 request → 06 order status, plus the launch popup and How it works. */
(function () {
  'use strict';

  var LF = window.LF;
  var esc = LF.esc;
  var view = document.getElementById('view');
  var titleEl = document.getElementById('title');
  var stepEl = document.getElementById('step');
  var backBtn = document.getElementById('back');
  var toastEl = document.getElementById('toast');

  var KEY_LAUNCH_SEEN = 'lieferoo.launch.seen.v1';
  var STEPS = ['search', 'details', 'request', 'status'];
  var TITLES = {
    search: 'Delivery address',
    details: 'Address details',
    request: 'Request for your rider',
    status: 'Your order',
    how: 'How it works'
  };
  var DETAIL_KEYS = ['sub_building', 'unit_number', 'door_code'];

  var state = {
    data: null, query: '', address: null, form: blankForm(), touched: {}, showAll: false,
    similarOk: false, order: null, howFrom: 'search'
  };

  function blankForm() {
    return { sub_building: '', unit_number: '', entry_method: '', door_code: '', landmark_tags: [], preset: '', text: '' };
  }

  function currentStep() {
    var step = location.hash.replace(/^#/, '');
    return STEPS.indexOf(step) !== -1 || step === 'how' ? step : 'search';
  }

  function go(step) {
    if (currentStep() === step) render();
    else location.hash = step;
  }

  var toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
  }

  function field(name) {
    return view.querySelector('[name="' + name + '"]');
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function helpLink(label) {
    if (LF.HELP_CENTER_URL) return '<a class="link" href="' + esc(LF.HELP_CENTER_URL) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
    return '<button type="button" class="link link-btn" data-help>' + esc(label) + '</button>';
  }

  /* ── render ──────────────────────────────────────────── */

  function render() {
    var step = currentStep();
    if ((step === 'details' || step === 'request') && !state.address) {
      location.replace('#search');
      return;
    }
    if (step === 'status' && !statusOrder()) {
      location.replace('#search');
      return;
    }
    titleEl.textContent = TITLES[step];
    document.title = 'Lieferoo · ' + TITLES[step];
    var index = STEPS.indexOf(step);
    stepEl.textContent = index >= 0 && index < 3 ? 'Step ' + (index + 1) + ' of 3' : '';
    backBtn.hidden = step === 'search' || step === 'status';
    if (step === 'search') renderSearch();
    else if (step === 'details') renderDetails();
    else if (step === 'request') renderRequest();
    else if (step === 'status') renderStatus();
    else renderHow();
    window.scrollTo(0, 0);
  }

  function renderLoading() {
    view.innerHTML = '<p class="state">Loading addresses…</p>';
  }

  function renderLoadError() {
    view.innerHTML =
      '<div class="state state-error"><p class="state-title">We couldn’t load the address data.</p>' +
      '<p>Check your connection and try again.</p>' +
      '<button type="button" class="btn btn-primary" id="retry">Try again</button></div>';
    byId('retry').addEventListener('click', start);
  }

  /* 01 · search */

  function renderSearch() {
    view.innerHTML =
      '<div class="pad">' +
      '<label class="label" for="q">Search your address</label>' +
      '<input class="input" id="q" type="search" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
      'placeholder="Building name or road name" value="' + esc(state.query) + '">' +
      '<p class="hint">Example: “Hanbit Village”, “Donggyo-ro 51”, or “Yeonnam”. You can also paste the Korean address.</p>' +
      '<p class="hint"><a class="link" href="#how">How it works</a></p>' +
      '</div>' +
      '<div id="results" aria-live="polite"></div>';
    var q = byId('q');
    q.addEventListener('input', function () {
      state.query = q.value;
      updateResults();
    });
    updateResults();
  }

  function updateResults() {
    var box = byId('results');
    if (!box) return;
    var query = state.query.trim();
    if (!query) {
      box.innerHTML = '<p class="state">Type a building name or a road name to find your address.</p>';
      return;
    }
    if (query.length < 2) {
      box.innerHTML = '<p class="state">Keep typing. Use at least 2 characters.</p>';
      return;
    }
    var hits = LF.searchAddresses(state.data.addresses, query);
    if (!hits.length) {
      box.innerHTML =
        '<div class="state"><p class="state-title">No address found for “' + esc(query) + '”.</p>' +
        '<ul class="tips"><li>Check the spelling, or type only the first word of the building name.</li>' +
        '<li>Try the road name and number, for example “Donggyo-ro 51”.</li>' +
        '<li>Copy the Korean address from your housing contract and paste it here.</li></ul>' +
        '<button type="button" class="btn btn-secondary" id="pin">Pin it on the map</button></div>';
      return;
    }
    var html = '<p class="count">' + hits.length + (hits.length === 1 ? ' address' : ' addresses') + '</p><ul class="results">';
    hits.forEach(function (a) {
      var type = LF.BUILDING_TYPES[a.building_type];
      var similar = LF.similarBuildings(state.data.addresses, a).length > 0;
      html += '<li><button type="button" class="result" data-id="' + esc(a.address_id) + '">' +
        '<span class="result-name">' + (a.building_name_en ? esc(a.building_name_en) : 'No building name') +
        (type ? ' <span class="badge">' + esc(type.en) + '</span>' : '') + '</span>' +
        (a.building_name_ko ? '<span class="result-ko" lang="ko">' + esc(a.building_name_ko) + '</span>' : '') +
        (similar ? '<span class="result-warn"><span class="badge badge-warn">Similar name</span> Other buildings have a similar name. Check the address.</span>' : '') +
        '<span class="result-addr">' + esc(a.road_address_en) + '</span>' +
        '<span class="result-addr-ko" lang="ko">' + esc(a.road_address_ko) + '</span>' +
        '<span class="result-sub">Lot number: ' + esc(a.jibun_address_en) + '</span>' +
        '</button></li>';
    });
    box.innerHTML = html + '</ul>';
  }

  /* 02 · address details */

  function addressCard(a) {
    return '<div class="card">' +
      '<p class="card-title">' + (a.building_name_en ? esc(a.building_name_en) : 'No building name') + '</p>' +
      (a.building_name_ko ? '<p class="card-ko" lang="ko">' + esc(a.building_name_ko) + '</p>' : '') +
      '<p class="card-line">' + esc(a.road_address_en) + '</p>' +
      '<p class="card-ko" lang="ko">' + esc(a.road_address_ko) + '</p>' +
      '<p class="card-sub">Lot number: ' + esc(a.jibun_address_en) + '</p>' +
      '<a class="link" href="#search">Change address</a></div>';
  }

  function riderSees(id) {
    return '<p class="rider-sees"><span class="rider-sees-label">Rider sees</span> <span class="rider-sees-value" id="' + id + '" lang="ko"></span></p>';
  }

  function detailErrors() {
    var all = LF.cleanInput(state.form, state.address).errors;
    var out = {};
    DETAIL_KEYS.forEach(function (k) { if (all[k]) out[k] = all[k]; });
    return out;
  }

  function needsSimilarCheck() {
    return !state.similarOk && LF.similarBuildings(state.data.addresses, state.address).length > 0;
  }

  function renderDetails() {
    var a = state.address;
    var f = state.form;
    var html = '<form id="form" novalidate><div class="pad">' + addressCard(a);

    var similar = LF.similarBuildings(state.data.addresses, a);
    if (similar.length && !state.similarOk) {
      html += '<div class="notice notice-warn" id="similar" role="alert" tabindex="-1"><p class="notice-title">Similar name · is this the right building?</p>' +
        '<p>' + similar.length + (similar.length === 1 ? ' other building has' : ' other buildings have') + ' a similar name:</p><ul>';
      similar.forEach(function (s) {
        html += '<li><strong>' + esc(s.building_name_en) + '</strong> <span lang="ko">' + esc(s.building_name_ko) + '</span> · ' + esc(s.road_address_en) + '</li>';
      });
      html += '</ul><div class="notice-actions">' +
        '<a class="btn btn-secondary btn-s" href="#search">Change building</a>' +
        '<button type="button" class="btn btn-primary btn-s" id="similar-ok">Yes, this one</button></div></div>';
    }
    if (!a.building_name_en) {
      html += '<div class="notice" role="note"><p class="notice-title">This building has no registered name</p>' +
        '<p>Your rider finds it by the road address. Pick the clues below that help, such as “No sign on the building”.</p></div>';
    }

    html += '<div id="callout"></div>';

    var subs = LF.subBuildingOptions(a);
    if (subs.length) {
      html += '<div class="group"><label class="label" for="sub_building">Building (동) <span class="req">Required</span></label>' +
        '<select class="input" id="sub_building" name="sub_building">' +
        '<option value="">Choose your building</option>';
      subs.forEach(function (s) {
        html += '<option value="' + esc(s) + '"' + (f.sub_building === s ? ' selected' : '') + '>' +
          esc(LF.subBuildingEn(s)) + ' · ' + esc(LF.subBuildingKo(s)) + '</option>';
      });
      html += '</select>' + riderSees('rs-sub_building') + '<div id="err-sub_building"></div></div>';
    }

    var unitRequired = a.building_type !== 'house';
    html += '<div class="group"><label class="label" for="unit_number">Unit number (호) ' +
      (unitRequired ? '<span class="req">Required</span>' : '<span class="opt">Optional</span>') + '</label>' +
      '<input class="input" id="unit_number" name="unit_number" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" maxlength="10" ' +
      'placeholder="Example: 1203" value="' + esc(f.unit_number) + '">' +
      '<p class="hint">Only the number, without “Apt”, “Unit” or “#”.</p>' +
      riderSees('rs-unit_number') + '<div id="err-unit_number"></div></div>';

    html += '<fieldset class="group"><legend class="label">How does your rider get in? <span class="opt">Optional</span></legend>';
    Object.keys(LF.ENTRY).forEach(function (key) {
      html += radio('entry_method', key, LF.ENTRY[key].en, f.entry_method === key);
      if (key === 'door_code') {
        html += '<div class="nested" id="code-box"' + (f.entry_method === 'door_code' ? '' : ' hidden') + '>' +
          '<label class="label" for="door_code">Door code <span class="req">Required</span></label>' +
          '<input class="input input-code" id="door_code" name="door_code" type="text" inputmode="text" autocomplete="off" maxlength="12" ' +
          'placeholder="Example: 4826#" value="' + esc(f.door_code) + '">' +
          '<p class="hint"># and * are fine.</p><div id="err-door_code"></div></div>';
      }
    });
    html += radio('entry_method', '', 'Not sure, or nothing to add', !f.entry_method) +
      riderSees('rs-entry') + '</fieldset>';

    html += '<fieldset class="group"><legend class="label">Clues to find the building <span class="opt">Optional</span></legend><div class="chips">';
    Object.keys(LF.LANDMARKS).forEach(function (key) {
      html += '<label class="chip"><input type="checkbox" name="landmark_tags" value="' + key + '"' +
        (f.landmark_tags.indexOf(key) !== -1 ? ' checked' : '') + '><span>' + esc(LF.LANDMARKS[key].en) + '</span></label>';
    });
    html += '</div>' + riderSees('rs-landmark_tags') + '</fieldset>';

    html += '<h2 class="section-title">What your rider sees</h2>' +
      '<div class="preview rider-preview" id="preview" lang="ko" aria-live="polite"></div>';

    html += '</div><div class="actions"><button type="submit" class="btn btn-primary" id="save">Save address</button></div></form>';
    view.innerHTML = html;

    var form = byId('form');
    form.addEventListener('input', onDetailsChange);
    form.addEventListener('change', onDetailsChange);
    form.addEventListener('focusout', function (e) {
      if (e.target.name && DETAIL_KEYS.indexOf(e.target.name) !== -1) {
        state.touched[e.target.name] = true;
        refreshDetails();
      }
    });
    var ok = byId('similar-ok');
    if (ok) ok.addEventListener('click', function () {
      state.similarOk = true;
      readDetails();
      renderDetails();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      readDetails();
      var errors = detailErrors();
      if (Object.keys(errors).length || needsSimilarCheck()) {
        state.showAll = true;
        refreshDetails();
        var target = byId('callout').firstChild || byId('similar');
        if (target) {
          target.focus();
          target.scrollIntoView({ block: 'start' });
        }
        return;
      }
      state.form.unit_number = state.form.unit_number.trim();
      state.form.door_code = state.form.door_code.replace(/\s+/g, '');
      go('request');
    });
    refreshDetails();
  }

  function onDetailsChange(e) {
    readDetails();
    if (e.target.name === 'entry_method') byId('code-box').hidden = state.form.entry_method !== 'door_code';
    if (e.type === 'change' && e.target.name === 'sub_building') state.touched.sub_building = true;
    refreshDetails();
  }

  function readDetails() {
    var f = state.form;
    var entry = view.querySelector('[name="entry_method"]:checked');
    f.sub_building = field('sub_building') ? field('sub_building').value : '';
    f.unit_number = field('unit_number') ? field('unit_number').value : '';
    f.entry_method = entry ? entry.value : '';
    f.door_code = f.entry_method === 'door_code' && field('door_code') ? field('door_code').value : '';
    f.landmark_tags = Array.prototype.map.call(view.querySelectorAll('[name="landmark_tags"]:checked'), function (c) { return c.value; });
  }

  /* Live parts of 02: "Rider sees" lines, field errors, the top callout, the preview and the save button. */
  function refreshDetails() {
    var f = state.form;
    var a = state.address;
    var errors = detailErrors();
    var shown = {};
    DETAIL_KEYS.forEach(function (k) { if (errors[k] && (state.showAll || state.touched[k])) shown[k] = errors[k]; });

    setSees('rs-sub_building', LF.subBuildingKo(f.sub_building));
    setSees('rs-unit_number', /^[A-Za-z0-9-]{1,10}$/.test(f.unit_number.trim()) ? LF.unitKo(f.unit_number.trim()) : '');
    setSees('rs-entry', LF.entryKo(f.entry_method, f.door_code.replace(/\s+/g, '')));
    setSees('rs-landmark_tags', f.landmark_tags.map(function (t) { return LF.LANDMARKS[t].ko; }).join(' · '));

    DETAIL_KEYS.forEach(function (k) {
      var box = byId('err-' + k);
      var input = field(k);
      if (box) box.innerHTML = shown[k] ? '<p class="error" role="alert">' + esc(shown[k]) + '</p>' : '';
      if (input) {
        if (shown[k]) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
    });

    var keys = Object.keys(shown);
    var callout = '';
    if (keys.length || (state.showAll && needsSimilarCheck())) {
      callout = '<div class="notice notice-error" role="alert" tabindex="-1"><p class="notice-title">Your address isn’t complete yet</p><ul>';
      keys.forEach(function (k) { callout += '<li>' + esc(shown[k]) + '</li>'; });
      if (state.showAll && needsSimilarCheck()) callout += '<li>Confirm the building above: tap “Yes, this one” or change it.</li>';
      callout += '</ul></div>';
    }
    if (byId('callout').innerHTML !== callout) byId('callout').innerHTML = callout;

    var blocked = Object.keys(errors).length > 0 || needsSimilarCheck();
    byId('save').setAttribute('aria-disabled', blocked ? 'true' : 'false');

    var empty = !f.sub_building && !f.unit_number.trim() && !f.entry_method && !f.landmark_tags.length;
    var unitMissing = !empty && !!errors.unit_number;
    byId('preview').innerHTML = LF.riderCard(draftOrder(), { compact: true, draft: { empty: empty, unitMissing: unitMissing } });
  }

  function setSees(id, value) {
    var el = byId(id);
    if (!el) return;
    el.textContent = value || '—';
    el.parentNode.classList.toggle('rider-sees-empty', !value);
  }

  /* The order as it would be saved now, built from whatever passes the input rules. */
  function draftOrder() {
    var input = LF.cleanInput(state.form, state.address).input;
    if (!/^[A-Za-z0-9-]{1,10}$/.test(input.unit_number)) input.unit_number = '';
    return LF.buildOrder(input, state.address, 'WEB-00000000-0000', LF.kstIso(new Date()));
  }

  /* 03 · request */

  function renderRequest() {
    var f = state.form;
    if (Object.keys(detailErrors()).length) {
      state.showAll = true;
      location.replace('#details');
      return;
    }
    var html = '<form id="form" novalidate><div class="pad">' +
      '<fieldset class="group group-first"><legend class="label">Request for your rider</legend>' +
      '<p class="hint hint-top">Under each option is the Korean sentence your rider reads.</p><div class="preset-list">';
    Object.keys(LF.PRESETS).forEach(function (key) {
      html += '<label class="choice"><input type="radio" name="preset" value="' + key + '"' + (f.preset === key ? ' checked' : '') + '>' +
        '<span class="choice-text">' + esc(LF.PRESETS[key].en) +
        '<span class="choice-ko" lang="ko">' + esc(LF.PRESETS[key].ko) + '</span></span></label>';
    });
    html += radio('preset', '', 'No request', !f.preset) + '</div></fieldset>';

    html += '<div class="group"><label class="label" for="text">Your note <span class="opt">Optional</span></label>' +
      '<textarea class="input textarea" id="text" name="text" rows="3" maxlength="' + LF.MAX_NOTE + '" ' +
      'placeholder="Example: Green door on the 2nd floor">' + esc(f.text) + '</textarea>' +
      '<p class="hint"><span id="count">' + f.text.length + '</span> / ' + LF.MAX_NOTE +
      ' · Your rider sees this note exactly as you write it. Short words and numbers are easiest to read.</p></div>';

    html += '<h2 class="section-title">What your rider sees</h2>' +
      '<div class="preview rider-preview" id="preview" lang="ko" aria-live="polite"></div>' +
      '<p class="hint">Demo order: ' + esc(draftOrder().store.name_en) + ' · ₩' + draftOrder().total_krw.toLocaleString('en-US') +
      '. Choosing a shop and paying are not part of this demo.</p>';

    html += '</div><div class="actions"><button type="submit" class="btn btn-primary">Place order</button></div></form>';
    view.innerHTML = html;

    var form = byId('form');
    function refresh() {
      readRequest();
      byId('count').textContent = state.form.text.length;
      byId('preview').innerHTML = LF.riderCard(draftOrder(), { compact: true, draft: {} });
    }
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      readRequest();
      var checked = LF.cleanInput(state.form, state.address);
      if (!checked.ok) {
        toast(checked.errors.text || 'Check your address details.');
        return;
      }
      var now = new Date();
      state.order = LF.buildOrder(checked.input, state.address, LF.newOrderId(now), LF.kstIso(now));
      LF.saveOrder(state.order);
      go('status');
    });
    refresh();
  }

  function readRequest() {
    var preset = view.querySelector('[name="preset"]:checked');
    state.form.preset = preset ? preset.value : '';
    state.form.text = field('text').value;
  }

  /* 06 · order status */

  function statusOrder() {
    var order = state.order || LF.savedOrders()[0] || null;
    return order ? LF.withEvents(order) : null;
  }

  function renderStatus() {
    var order = statusOrder();
    var riderUrl = 'rider.html#o=' + LF.packOrder(order);
    var delivered = order.status === 'delivered';
    var html = '<div class="pad"><div class="done">';

    if (delivered) {
      html += '<p class="done-mark" aria-hidden="true">✓</p>' +
        '<p class="status-badge">' + (order.got_it ? '✓ Delivered, rider confirmed' : '✓ Delivered') + '</p>' +
        '<p class="done-id">Delivered at ' + esc(LF.timeKo(order.delivered_at)) + ' · Order ' + esc(order.order_id) + '</p>';
    } else {
      html += '<p class="done-mark done-mark-live" aria-hidden="true">→</p>' +
        '<p class="done-title">' + (order.accepted ? 'Your rider is on the way' : 'Order placed') + '</p>' +
        '<p class="done-id">Order ' + esc(order.order_id) + '</p>';
    }
    html += '</div>';

    if (order.got_it) {
      html += '<div class="notice notice-ok" role="status"><p class="notice-title">Rider tapped “Got it” at ' + esc(LF.timeKo(order.got_it.timestamp)) + '</p>' +
        '<p>Your rider read the details below and confirmed them.</p></div>';
    }
    if (order.confirmation && order.confirmation.value === 'info_unclear') {
      html += '<div class="notice notice-warn" role="status"><p class="notice-title">Rider marked the details as unclear at ' + esc(LF.timeKo(order.confirmation.timestamp)) + '</p>' +
        '<p>Keep your phone nearby. Your rider may call when they arrive.</p></div>';
    }

    html += '<h2 class="section-title">What your rider ' + (delivered ? 'saw' : 'sees') + '</h2>' +
      '<div class="preview rider-preview" lang="ko">' + LF.riderCard(order, { compact: true, draft: {} }) + '</div>' +
      '<div class="stack">' +
      '<a class="btn ' + (delivered ? 'btn-secondary' : 'btn-primary') + '" href="' + esc(riderUrl) + '">Open the rider screen</a>' +
      '<button type="button" class="btn btn-secondary" id="copy">Copy the rider link</button>' +
      '<button type="button" class="btn btn-text" id="again">Place another order</button></div>' +
      '<p class="hint">This demo has no server. The rider link opens this order on any phone, and this page updates when the rider screen is used in the same browser.</p>' +
      '<p class="hint">Something wrong with your order? ' + helpLink('Help Center') + '</p></div>';
    view.innerHTML = html;

    byId('copy').addEventListener('click', function () {
      var full = new URL(riderUrl, location.href).href;
      copyText(full).then(function () { toast('Rider link copied'); }, function () { toast('Couldn’t copy. Open the rider screen instead.'); });
    });
    byId('again').addEventListener('click', function () {
      state.address = null;
      state.order = null;
      state.query = '';
      state.form = blankForm();
      state.touched = {};
      state.showAll = false;
      state.similarOk = false;
      go('search');
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(area);
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  /* Launch popup and How it works */

  function renderHow() {
    view.innerHTML =
      '<div class="pad"><p class="how-lead">Your rider reads Korean. Lieferoo now shows your address and request to the rider in Korean, on one screen.</p>' +
      '<ol class="how">' +
      '<li><strong>Find your building.</strong> Every search result shows the Korean building name, so you can match it with the sign outside.</li>' +
      '<li><strong>Add your building (동), unit (호) and door code.</strong> Under each field, “Rider sees” shows the exact Korean text on your rider’s screen.</li>' +
      '<li><strong>Pick a request.</strong> Each option comes with the Korean sentence your rider reads.</li>' +
      '<li><strong>Add a note if you need one.</strong> Your rider sees it in your own words, exactly as you write it. Keep it short.</li>' +
      '<li><strong>Follow your order.</strong> You see when your rider confirmed your details and when the order was delivered.</li>' +
      '</ol>' +
      '<p class="hint">Available from December 8, 10:00 (KST).</p>' +
      '<p class="hint">Questions? ' + helpLink('Help Center') + '</p></div>' +
      '<div class="actions"><a class="btn btn-primary" href="#' + state.howFrom + '">Got it</a></div>';
  }

  function showLaunchPopup() {
    var seen = false;
    try { seen = !!localStorage.getItem(KEY_LAUNCH_SEEN); } catch (e) { seen = false; }
    if (seen || currentStep() !== 'search') return;
    var box = document.createElement('div');
    box.className = 'modal';
    box.innerHTML =
      '<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="launch-title">' +
      '<p class="modal-tag">New · from Dec 8, 10:00 (KST)</p>' +
      '<h2 class="modal-title" id="launch-title">Help your rider find your door</h2>' +
      '<p>Pick your building, unit and door code. Your rider sees them in Korean on one screen, and you see the same screen before you order.</p>' +
      '<div class="stack"><button type="button" class="btn btn-primary" data-close="how">How it works</button>' +
      '<button type="button" class="btn btn-secondary" data-close="">Got it</button></div>' +
      '<p class="hint">Questions? ' + helpLink('Help Center') + '</p></div>';
    document.body.appendChild(box);
    box.querySelector('[data-close]').focus();
    box.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-close]') : null;
      if (e.target.hasAttribute && e.target.hasAttribute('data-help')) {
        toast('The Help Center link opens here at launch.');
        return;
      }
      if (!btn) return;
      try { localStorage.setItem(KEY_LAUNCH_SEEN, '1'); } catch (err) { /* shown again next time */ }
      document.body.removeChild(box);
      if (btn.getAttribute('data-close') === 'how') go('how');
    });
  }

  /* ── helpers ─────────────────────────────────────────── */

  function radio(name, value, label, checked) {
    return '<label class="choice"><input type="radio" name="' + name + '" value="' + esc(value) + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="choice-text">' + esc(label) + '</span></label>';
  }

  /* ── events ──────────────────────────────────────────── */

  view.addEventListener('click', function (e) {
    if (e.target.id === 'pin') {
      toast('The map isn’t part of this demo. Try the road name, or paste the Korean address.');
      return;
    }
    if (e.target.hasAttribute && e.target.hasAttribute('data-help')) {
      toast('The Help Center link opens here at launch.');
      return;
    }
    var result = e.target.closest ? e.target.closest('.result') : null;
    if (!result) return;
    var id = result.getAttribute('data-id');
    var picked = null;
    state.data.addresses.forEach(function (a) { if (a.address_id === id) picked = a; });
    if (!picked) return;
    if (!state.address || state.address.address_id !== id) {
      state.form = blankForm();
      state.touched = {};
      state.showAll = false;
      state.similarOk = false;
    }
    state.address = picked;
    go('details');
  });

  backBtn.addEventListener('click', function () {
    var step = currentStep();
    if (step === 'how') return go(state.howFrom);
    if (step === 'details') readDetails();
    if (step === 'request') readRequest();
    go(STEPS[Math.max(0, STEPS.indexOf(step) - 1)]);
  });

  window.addEventListener('hashchange', function (e) {
    var from = /#(\w+)$/.exec(e.oldURL || '');
    if (currentStep() === 'how') state.howFrom = from && STEPS.indexOf(from[1]) !== -1 && from[1] !== 'status' ? from[1] : 'search';
    if (state.howFrom !== 'search' && !state.address) state.howFrom = 'search';
    if (state.data) render();
  });

  window.addEventListener('storage', function () {
    if (state.data && currentStep() === 'status') renderStatus();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && state.data && currentStep() === 'status') renderStatus();
  });

  function start() {
    renderLoading();
    LF.loadData().then(function (data) {
      state.data = data;
      render();
      showLaunchPopup();
    }, renderLoadError);
  }

  start();
})();
