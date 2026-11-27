/* Customer screens (English): search → address details → rider notes → review → done. */
(function () {
  'use strict';

  var LF = window.LF;
  var esc = LF.esc;
  var view = document.getElementById('view');
  var titleEl = document.getElementById('title');
  var stepEl = document.getElementById('step');
  var backBtn = document.getElementById('back');
  var toastEl = document.getElementById('toast');

  var STEPS = ['search', 'details', 'notes', 'review', 'done'];
  var TITLES = {
    search: 'Delivery address',
    details: 'Address details',
    notes: 'Notes for the rider',
    review: 'Check and order',
    done: 'Order placed'
  };

  var state = { data: null, query: '', address: null, form: blankForm(), errors: {}, order: null };

  function blankForm() {
    return {
      address_type: 'road', sub_building: '', unit: '', floor: '',
      preset: '', entry_method: '', entry_code: '', clues: [], text: ''
    };
  }

  function currentStep() {
    var step = location.hash.replace(/^#/, '');
    return STEPS.indexOf(step) !== -1 ? step : 'search';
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

  function errorHtml(key) {
    return state.errors[key] ? '<p class="error" id="err-' + key + '" role="alert">' + esc(state.errors[key]) + '</p>' : '';
  }

  function invalid(key) {
    return state.errors[key] ? ' aria-invalid="true" aria-describedby="err-' + key + '"' : '';
  }

  function focusFirstError() {
    var el = view.querySelector('[aria-invalid="true"]') || view.querySelector('.error');
    if (el && el.focus) el.focus();
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
  }

  /* ── render ──────────────────────────────────────────── */

  function render() {
    var step = currentStep();
    if (step !== 'search' && !state.address) {
      location.replace('#search');
      return;
    }
    if (step === 'done' && !state.order) {
      location.replace('#search');
      return;
    }
    titleEl.textContent = TITLES[step];
    document.title = 'Lieferoo · ' + TITLES[step];
    var index = STEPS.indexOf(step);
    stepEl.textContent = step === 'done' ? '' : 'Step ' + (index + 1) + ' of 4';
    backBtn.hidden = step === 'search' || step === 'done';
    if (step === 'search') renderSearch();
    else if (step === 'details') renderDetails();
    else if (step === 'notes') renderNotes();
    else if (step === 'review') renderReview();
    else renderDone();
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
    document.getElementById('retry').addEventListener('click', start);
  }

  /* Step 1 · search */

  function renderSearch() {
    view.innerHTML =
      '<div class="pad">' +
      '<label class="label" for="q">Search your address</label>' +
      '<input class="input" id="q" type="search" inputmode="search" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
      'placeholder="Building name or road name" value="' + esc(state.query) + '">' +
      '<p class="hint">Example: “Hanbit Village”, “Donggyo-ro 51”, or “Yeonnam”. You can also paste the Korean address.</p>' +
      '</div>' +
      '<div id="results" aria-live="polite"></div>';
    var q = document.getElementById('q');
    q.addEventListener('input', function () {
      state.query = q.value;
      updateResults();
    });
    updateResults();
  }

  function updateResults() {
    var box = document.getElementById('results');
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
        '<li>Copy the Korean address from your housing contract and paste it here.</li></ul></div>';
      return;
    }
    var html = '<p class="count">' + hits.length + (hits.length === 1 ? ' address' : ' addresses') + '</p><ul class="results">';
    hits.forEach(function (a) {
      var type = LF.BUILDING_TYPES[a.building_type];
      html += '<li><button type="button" class="result" data-id="' + esc(a.address_id) + '">' +
        '<span class="result-name">' + (a.building_name_en ? esc(a.building_name_en) : 'No building name') +
        (type ? ' <span class="badge">' + esc(type.en) + '</span>' : '') + '</span>' +
        (a.building_name_ko ? '<span class="result-ko" lang="ko">' + esc(a.building_name_ko) + '</span>' : '') +
        '<span class="result-addr">' + esc(a.road_address_en) + '</span>' +
        '<span class="result-sub">Lot number: ' + esc(a.jibun_address_en) + '</span>' +
        '</button></li>';
    });
    box.innerHTML = html + '</ul>';
  }

  /* Step 2 · details */

  function addressCard(a) {
    return '<div class="card">' +
      '<p class="card-title">' + (a.building_name_en ? esc(a.building_name_en) : 'No building name') + '</p>' +
      (a.building_name_ko ? '<p class="card-ko" lang="ko">' + esc(a.building_name_ko) + '</p>' : '') +
      '<p class="card-line">' + esc(a.road_address_en) + '</p>' +
      '<p class="card-sub">Lot number: ' + esc(a.jibun_address_en) + '</p>' +
      '<a class="link" href="#search">Change address</a></div>';
  }

  function renderDetails() {
    var a = state.address;
    var f = state.form;
    var html = '<form id="form" novalidate><div class="pad">' + addressCard(a);

    var similar = LF.similarBuildings(state.data.addresses, a);
    if (similar.length) {
      html += '<div class="notice notice-warn" role="note"><p class="notice-title">Check the building name</p>' +
        '<p>' + similar.length + (similar.length === 1 ? ' other building has' : ' other buildings have') + ' a similar name:</p><ul>';
      similar.forEach(function (s) {
        html += '<li><strong>' + esc(s.building_name_en) + '</strong> · ' + esc(s.road_address_en) + '</li>';
      });
      html += '</ul><p>Make sure the road address above is yours.</p></div>';
    }
    if (!a.building_name_en) {
      html += '<div class="notice" role="note"><p class="notice-title">This building has no registered name</p>' +
        '<p>The rider finds it by the address. On the next step, choose the notes that help, such as “The building has no sign”.</p></div>';
    }

    html += '<fieldset class="group"><legend class="label">Address type</legend>' +
      radio('address_type', 'road', 'Road name address (도로명)', f.address_type === 'road', esc(a.road_address_en)) +
      radio('address_type', 'jibun', 'Lot number address (지번)', f.address_type === 'jibun', esc(a.jibun_address_en)) +
      '</fieldset>';

    var subs = a.sub_buildings || [];
    if (subs.length) {
      html += '<div class="group"><label class="label" for="sub_building">Building <span class="req">Required</span></label>' +
        '<select class="input" id="sub_building" name="sub_building"' + invalid('sub_building') + '>' +
        '<option value="">Choose your building</option>';
      subs.forEach(function (s) {
        html += '<option value="' + esc(s) + '"' + (f.sub_building === s ? ' selected' : '') + '>' +
          esc(LF.subBuildingEn(s)) + ' · ' + esc(s) + '</option>';
      });
      html += '</select><p class="hint">The Korean name is what is written on the building wall.</p>' + errorHtml('sub_building') + '</div>';
    }

    var unitRequired = a.building_type !== 'house';
    html += '<div class="group"><label class="label" for="unit">Unit or room number ' +
      (unitRequired ? '<span class="req">Required</span>' : '<span class="opt">Optional</span>') + '</label>' +
      '<input class="input" id="unit" name="unit" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" maxlength="10" ' +
      'placeholder="Example: 1203" value="' + esc(f.unit) + '"' + invalid('unit') + '>' +
      '<p class="hint">Only the number, without “Apt”, “Unit” or “#”. The rider sees it as “1203호”.</p>' + errorHtml('unit') + '</div>';

    html += '<div class="group"><label class="label" for="floor">Floor <span class="opt">Optional</span></label>' +
      '<select class="input" id="floor" name="floor"><option value="">Not set</option>';
    LF.floorOptions().forEach(function (fl) {
      html += '<option value="' + fl + '"' + (f.floor === fl ? ' selected' : '') + '>' + esc(LF.floorEn(fl)) + '</option>';
    });
    html += '</select></div>';

    html += '</div><div class="actions"><button type="submit" class="btn btn-primary">Next</button></div></form>';
    view.innerHTML = html;
    document.getElementById('form').addEventListener('submit', function (e) {
      e.preventDefault();
      readDetails();
      var checked = LF.cleanInput(state.form, state.address);
      state.errors = pick(checked.errors, ['sub_building', 'unit']);
      if (Object.keys(state.errors).length) {
        renderDetails();
        focusFirstError();
        return;
      }
      state.form.unit = checked.input.unit;
      go('notes');
    });
  }

  function readDetails() {
    var f = state.form;
    var type = view.querySelector('[name="address_type"]:checked');
    f.address_type = type ? type.value : 'road';
    f.sub_building = field('sub_building') ? field('sub_building').value : '';
    f.unit = field('unit') ? field('unit').value : '';
    f.floor = field('floor') ? field('floor').value : '';
  }

  /* Step 3 · notes */

  function renderNotes() {
    var f = state.form;
    var html = '<form id="form" novalidate><div class="pad">' +
      '<div class="notice" role="note"><p class="notice-title">Your rider reads Korean</p>' +
      '<p>Pick from the options below. The rider sees each one in Korean. The free note at the bottom is shown exactly as you type it.</p></div>';

    html += '<fieldset class="group"><legend class="label">How do you want to receive it?</legend>';
    Object.keys(LF.PRESETS).forEach(function (key) {
      html += radio('preset', key, LF.PRESETS[key].en, f.preset === key);
    });
    html += radio('preset', '', 'No preference', !f.preset) + '</fieldset>';

    html += '<fieldset class="group"><legend class="label">How does the rider get into the building?</legend>';
    Object.keys(LF.ENTRY).forEach(function (key) {
      html += radio('entry_method', key, LF.ENTRY[key].en, f.entry_method === key);
      if (key === 'GATE_CODE') {
        html += '<div class="nested" id="code-box"' + (f.entry_method === 'GATE_CODE' ? '' : ' hidden') + '>' +
          '<label class="label" for="entry_code">Door code <span class="req">Required</span></label>' +
          '<input class="input input-code" id="entry_code" name="entry_code" type="text" inputmode="text" autocomplete="off" maxlength="10" ' +
          'placeholder="Example: 4826#" value="' + esc(f.entry_code) + '"' + invalid('entry_code') + '>' +
          '<p class="hint">Digits, # and * only.</p>' + errorHtml('entry_code') + '</div>';
      }
    });
    html += radio('entry_method', '', 'Not sure, or nothing to add', !f.entry_method) + '</fieldset>';

    html += '<fieldset class="group"><legend class="label">Anything else the rider should know? <span class="opt">Optional</span></legend>';
    Object.keys(LF.CLUES).forEach(function (key) {
      html += '<label class="choice"><input type="checkbox" name="clues" value="' + key + '"' +
        (f.clues.indexOf(key) !== -1 ? ' checked' : '') + '><span class="choice-text">' + esc(LF.CLUES[key].en) + '</span></label>';
    });
    html += '</fieldset>';

    html += '<div class="group"><label class="label" for="text">Free note <span class="opt">Optional</span></label>' +
      '<textarea class="input textarea" id="text" name="text" rows="3" maxlength="' + LF.MAX_NOTE + '" ' +
      'placeholder="Example: Green door on the 2nd floor"' + invalid('text') + '>' + esc(f.text) + '</textarea>' +
      '<p class="hint"><span id="count">' + f.text.length + '</span> / ' + LF.MAX_NOTE +
      ' · Not translated. Short words and numbers are easiest to read.</p>' + errorHtml('text') + '</div>';

    html += '</div><div class="actions"><button type="submit" class="btn btn-primary">Next</button></div></form>';
    view.innerHTML = html;

    var form = document.getElementById('form');
    form.addEventListener('change', function (e) {
      if (e.target.name === 'entry_method') {
        document.getElementById('code-box').hidden = e.target.value !== 'GATE_CODE';
      }
    });
    field('text').addEventListener('input', function () {
      document.getElementById('count').textContent = field('text').value.length;
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      readNotes();
      var checked = LF.cleanInput(state.form, state.address);
      state.errors = pick(checked.errors, ['entry_code', 'text']);
      if (Object.keys(state.errors).length) {
        renderNotes();
        focusFirstError();
        return;
      }
      state.form.entry_code = checked.input.entry_code;
      state.form.text = checked.input.text;
      go('review');
    });
  }

  function readNotes() {
    var f = state.form;
    var preset = view.querySelector('[name="preset"]:checked');
    var entry = view.querySelector('[name="entry_method"]:checked');
    f.preset = preset ? preset.value : '';
    f.entry_method = entry ? entry.value : '';
    f.entry_code = f.entry_method === 'GATE_CODE' ? field('entry_code').value : '';
    f.clues = Array.prototype.map.call(view.querySelectorAll('[name="clues"]:checked'), function (c) { return c.value; });
    f.text = field('text').value;
  }

  /* Step 4 · review */

  function renderReview() {
    var a = state.address;
    var checked = LF.cleanInput(state.form, a);
    if (!checked.ok) {
      state.errors = checked.errors;
      location.replace(checked.errors.sub_building || checked.errors.unit ? '#details' : '#notes');
      return;
    }
    var input = checked.input;
    var preview = LF.buildOrder(input, a, 'WEB-00000000-0000', LF.kstIso(new Date()));

    var rows = '';
    rows += row('Address', (a.building_name_en ? esc(a.building_name_en) + '<br>' : '') +
      esc(input.address_type === 'jibun' ? a.jibun_address_en : a.road_address_en), '#details');
    rows += row('Unit', esc(preview.delivery_address.detail) || '<span class="muted">Not set</span>', '#details');
    rows += row('Receive', input.preset ? esc(LF.PRESETS[input.preset].en) : '<span class="muted">No preference</span>', '#notes');
    rows += row('Entrance', input.entry_method
      ? esc(LF.ENTRY[input.entry_method].en) + (input.entry_code ? ' · <strong class="code">' + esc(input.entry_code) + '</strong>' : '')
      : '<span class="muted">Not set</span>', '#notes');
    rows += row('Other notes', input.clues.length
      ? input.clues.map(function (c) { return esc(LF.CLUES[c].en); }).join('<br>')
      : '<span class="muted">None</span>', '#notes');
    rows += row('Free note', input.text ? esc(input.text) : '<span class="muted">None</span>', '#notes');

    view.innerHTML =
      '<div class="pad"><dl class="summary">' + rows + '</dl>' +
      '<h2 class="section-title">What your rider sees</h2>' +
      '<p class="hint">This is the rider screen, in Korean.</p>' +
      '<div class="preview" lang="ko">' + LF.riderCard(preview, { compact: true }) + '</div>' +
      '<p class="hint">Demo order: ' + esc(preview.store.name_en) + ' · ₩' + preview.total_krw.toLocaleString('en-US') +
      '. Choosing a shop and paying are not part of this demo.</p></div>' +
      '<div class="actions"><button type="button" class="btn btn-primary" id="place">Place order</button></div>';

    document.getElementById('place').addEventListener('click', function () {
      var now = new Date();
      state.order = LF.buildOrder(input, a, LF.newOrderId(now), LF.kstIso(now));
      LF.saveOrder(state.order);
      go('done');
    });
  }

  function row(label, valueHtml, href) {
    return '<div class="summary-row"><dt>' + esc(label) + '</dt><dd>' + valueHtml + '</dd>' +
      '<a class="link" href="' + href + '" aria-label="Edit ' + esc(label.toLowerCase()) + '">Edit</a></div>';
  }

  /* Done */

  function renderDone() {
    var order = state.order;
    var riderUrl = 'rider.html#o=' + LF.packOrder(order);
    view.innerHTML =
      '<div class="pad"><div class="done"><p class="done-mark" aria-hidden="true">✓</p>' +
      '<p class="done-title">Your order is on its way</p>' +
      '<p class="done-id">Order ' + esc(order.order_id) + '</p></div>' +
      '<h2 class="section-title">What your rider sees</h2>' +
      '<div class="preview" lang="ko">' + LF.riderCard(order, { compact: true }) + '</div>' +
      '<div class="stack">' +
      '<a class="btn btn-primary" id="open-rider" href="' + esc(riderUrl) + '">Open the rider screen</a>' +
      '<button type="button" class="btn btn-secondary" id="copy">Copy the rider link</button>' +
      '<button type="button" class="btn btn-text" id="again">Place another order</button></div>' +
      '<p class="hint">The rider link opens this order on any phone. This demo has no server, so the order travels inside the link.</p></div>';

    document.getElementById('copy').addEventListener('click', function () {
      var full = new URL(riderUrl, location.href).href;
      copyText(full).then(function () { toast('Rider link copied'); }, function () { toast('Couldn’t copy. Open the rider screen instead.'); });
    });
    document.getElementById('again').addEventListener('click', function () {
      state.address = null;
      state.order = null;
      state.query = '';
      state.form = blankForm();
      state.errors = {};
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

  /* ── helpers ─────────────────────────────────────────── */

  function radio(name, value, label, checked, subHtml) {
    return '<label class="choice"><input type="radio" name="' + name + '" value="' + esc(value) + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="choice-text">' + esc(label) + (subHtml ? '<span class="choice-sub">' + subHtml + '</span>' : '') + '</span></label>';
  }

  function pick(errors, keys) {
    var out = {};
    keys.forEach(function (k) { if (errors[k]) out[k] = errors[k]; });
    return out;
  }

  /* ── events ──────────────────────────────────────────── */

  view.addEventListener('click', function (e) {
    var result = e.target.closest ? e.target.closest('.result') : null;
    if (!result) return;
    var id = result.getAttribute('data-id');
    var picked = null;
    state.data.addresses.forEach(function (a) { if (a.address_id === id) picked = a; });
    if (!picked) return;
    if (!state.address || state.address.address_id !== id) {
      state.form = blankForm();
      state.errors = {};
    }
    state.address = picked;
    go('details');
  });

  backBtn.addEventListener('click', function () {
    var step = currentStep();
    if (step === 'details') readDetails();
    if (step === 'notes') readNotes();
    state.errors = {};
    var index = STEPS.indexOf(step);
    go(STEPS[Math.max(0, index - 1)]);
  });

  window.addEventListener('hashchange', function () {
    if (state.data) render();
  });

  function start() {
    renderLoading();
    LF.loadData().then(function (data) {
      state.data = data;
      render();
    }, renderLoadError);
  }

  start();
})();
