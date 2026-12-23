/* ==========================================================================
   Tréner – jadro: stav, úložisko, pomocníci, router, sheet, toast, grafy, výpočty
   ========================================================================== */
(function () {
  const T = (window.T = window.T || {});
  const STORE_KEY = 'trener.state.v1';

  /* ---------------------------- Pomocníci ---------------------------- */
  T.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  T.uid = (p) => (p || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  T.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  T.round = (v, d) => { const m = Math.pow(10, d == null ? 1 : d); return Math.round(v * m) / m; };
  T.nf = (v, d) => (v == null || isNaN(v) ? '—' : Number(v).toFixed(d == null ? 1 : d).replace('.', ','));
  T.isNum = (v) => typeof v === 'number' && isFinite(v);

  /* ------------------------------ Dátumy ----------------------------- */
  T.ymd = (d) => { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  T.today = () => T.ymd(new Date());
  T.parseYmd = (s) => new Date(s + 'T12:00:00');
  T.addDays = (s, n) => { const d = T.parseYmd(s); d.setDate(d.getDate() + n); return T.ymd(d); };
  T.diffDays = (a, b) => Math.round((T.parseYmd(a) - T.parseYmd(b)) / 86400000);
  T.dow = (s) => { const d = T.parseYmd(s).getDay(); return (d + 6) % 7; }; // 0=pondelok
  T.mondayOf = (s) => T.addDays(s, -T.dow(s));
  const MONTHS = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december'];
  const MONTHS_G = ['januára', 'februára', 'marca', 'apríla', 'mája', 'júna', 'júla', 'augusta', 'septembra', 'októbra', 'novembra', 'decembra'];
  const DAYS = ['nedeľa', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota'];
  T.dateLong = (s) => { const d = T.parseYmd(s); return DAYS[d.getDay()] + ', ' + d.getDate() + '. ' + MONTHS_G[d.getMonth()] + ' ' + d.getFullYear(); };
  T.dateShort = (s) => { const d = T.parseYmd(s); return d.getDate() + '. ' + MONTHS_G[d.getMonth()]; };
  T.dateNum = (s) => { const d = T.parseYmd(s); return d.getDate() + '. ' + (d.getMonth() + 1) + '.'; };
  T.monthLabel = (y, m) => MONTHS[m] + ' ' + y;
  T.monthName = (m) => MONTHS[m];
  T.dayName = (i) => ['pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota', 'nedeľa'][i] || '';
  T.daysAgoLabel = (s) => { const n = T.diffDays(T.today(), s); return n === 0 ? 'dnes' : n === 1 ? 'včera' : n < 0 ? 'za ' + (-n) + ' dní' : 'pred ' + n + ' dňami'; };

  /* ------------------------------ Časy ------------------------------- */
  T.fmtClock = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') : m + ':' + String(s).padStart(2, '0'); };
  T.fmtSecs = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m ? m + ' min ' + String(s).padStart(2, '0') + ' s' : s + ' s'; };
  T.fmtPace = (secPerKm) => { if (!T.isNum(secPerKm) || secPerKm <= 0) return '—'; secPerKm = Math.round(secPerKm); const m = Math.floor(secPerKm / 60), s = secPerKm % 60; return m + ':' + String(s).padStart(2, '0'); };
  T.fmtPaceKm = (secPerKm) => T.fmtPace(secPerKm) + '/km';
  T.parsePace = (str) => { const m = String(str || '').trim().match(/^(\d{1,2}):(\d{2})$/); if (!m) return null; return (+m[1]) * 60 + (+m[2]); };
  T.parseClock = (str) => { const p = String(str || '').trim().split(':').map(Number); if (p.some(isNaN) || !p.length) return null; if (p.length === 2) return p[0] * 60 + p[1]; if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2]; return null; };
  T.num = (v, fb) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : (fb === undefined ? null : fb); };

  /* ------------------------------ Ikony ------------------------------ */
  const IC = {
    home: '<path d="M4 11.2 12 4l8 7.2"/><path d="M6.2 10.4V20h11.6v-9.6"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    spark: '<path d="M12 3.5l1.9 5.4 5.6 1.6-5.6 1.6L12 17.5l-1.9-5.4L4.5 10.5l5.6-1.6z"/><path d="M18.5 16l.8 2.1 2.2.7-2.2.7-.8 2.1-.8-2.1-2.2-.7 2.2-.7z"/>',
    pulse: '<path d="M3 12.5h3.6l2.4-6 4 12 2.4-6H21"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 12h2M10 12h10M4 17h7M15 17h5"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="13" cy="17" r="2"/>',
    timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.3l2.6 1.7M9.5 3.5h5"/>',
    treadmill: '<path d="M3.5 18.5h17"/><path d="M7 18.5 10 7h4.6l3 11.5"/><path d="M14.6 7l1.9-3.2h3.2"/>',
    run: '<circle cx="15" cy="5" r="1.9"/><path d="M8.5 20.5l3-5.2 1.6-3.4-1.2-4.2 3.4 1.6 2.7 2.4"/><path d="M11.9 15.1l-2.4-1.4-3.4 1.2"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.2l2.6 2.6 5-5.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.4"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none"/>',
    skip: '<path d="M5.5 6v12l8.5-6z" fill="currentColor" stroke="none"/><path d="M17.5 6v12"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7"/><path d="M10 10.8v5M14 10.8v5"/>',
    edit: '<path d="M4.5 19.5l1-4L16.2 4.8a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L8.5 18.5z"/><path d="M14.5 6.5l3 3"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    right: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    down: '<path d="M5.5 9.5 12 16l6.5-6.5"/>',
    up: '<path d="M5.5 14.5 12 8l6.5 6.5"/>',
    send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    download: '<path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
    upload: '<path d="M12 15V5M7.5 9.5 12 5l4.5 4.5"/><path d="M4.5 19.5h15"/>',
    flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.2 4L17 13H6"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M5.8 5.8l1.7 1.7M16.5 16.5l1.7 1.7M18.2 5.8l-1.7 1.7M7.5 16.5l-1.7 1.7"/>',
    moon: '<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.4 6.4 0 0 0 10 10z"/>',
    water: '<path d="M12 3.5c3.4 4 6 6.7 6 10.2a6 6 0 0 1-12 0c0-3.5 2.6-6.2 6-10.2z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.2h-4.2"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.9"/>',
    mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
    doc: '<path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4M9 12h6M9 15.5h6"/>',
    bolt: '<path d="M13.5 3 5.5 13.5H11L10 21l8.5-11H13z"/>'
  };
  T.icon = (name, cls) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"' + (cls ? ' class="' + cls + '"' : '') + '>' + (IC[name] || IC.timer) + '</svg>';

  /* ------------------------- Predvolený stav ------------------------- */
  T.defaultState = () => ({
    v: 1,
    profile: { name: '', weight: 82, height: 178, birthYear: 1986, hrMax: 185, hrRest: 58, sex: 'm' },
    settings: {
      voice: true, haptics: true, sound: true, autoApprove: false,
      isoDays: [0, 2, 4], isoTime: '18:00',
      ai: { provider: 'openai', model: '', baseUrl: '', keyEnc: '', modelCache: {} }
    },
    iso: {
      exercises: [
        { id: 'ex_wall', name: 'Wall Sit (90° drep o stenu)', group: 'Nohy', note: 'Chrbát a lopatky opreté o stenu, kolená v 90°, stehná rovnobežne s podlahou. Dýchaj plynulo, tlač rebrami dolu.', hold: 45, sets: 3, pause: 20, rest: 45, rpe: 7 },
        { id: 'ex_plank', name: 'Plank', group: 'Core', note: 'Lakte pod ramenami, telo v jednej línii, chodidlá na šírku pliec. Nedvíhaj zadok, neprehýbaj kríže.', hold: 45, sets: 3, pause: 20, rest: 45, rpe: 7 },
        { id: 'ex_pushup', name: 'Izometrické kľuky (stred)', group: 'Horné telo', note: 'Zostúp do polovice kľuku, lakte ~90°, telo pevné. Tlač dlaňami do podlahy, dýchaj plynulo.', hold: 25, sets: 3, pause: 30, rest: 60, rpe: 8 },
        { id: 'ex_kobra', name: 'Kobra (extenzia chrbta)', group: 'Chrbát', note: 'Ľah na brucho, predlaktia pod plecami, hrudník mierne zdvihnutý, ramená od uší. Bedrá na podlahe.', hold: 30, sets: 3, pause: 20, rest: 40, rpe: 6 },
        { id: 'ex_bridge', name: 'Gluteálny most – výdrž', group: 'Nohy', note: 'Chodidlá na šírku bokov, zadok stlač, telo od kolien po ramená v jednej línii. Nezakláňaj hlavu.', hold: 45, sets: 3, pause: 20, rest: 40, rpe: 6 },
        { id: 'ex_hollow', name: 'Hollow hold', group: 'Core', note: 'Ľah na chrbte, kríže pritlačené k podlahe, ramená a nohy mierne nad zemou. Dýchanie plytké, ale plynulé.', hold: 30, sets: 3, pause: 25, rest: 45, rpe: 8 }
      ],
      history: []
    },
    treadmill: {
      templates: [
        { id: 'tm_regen', name: 'Regeneračná chôdza', min: 45, speed: 7.0, incline: 0 },
        { id: 'tm_hill', name: 'Chôdza do kopca', min: 45, speed: 6.0, incline: 6 },
        { id: 'tm_fast', name: 'Rýchla chôdza', min: 30, speed: 7.0, incline: 2 },
        { id: 'tm_int', name: 'Intervalová chôdza', min: 35, speed: 7.5, incline: 4 }
      ],
      logs: []
    },
    running: { active: 'cooper', startDates: {}, overrides: {}, done: {}, logs: [], tests: [] },
    habits: {
      items: [
        { id: 'hb_water', name: 'Pitný režim', icon: '💧', type: 'count', target: 8, unit: 'pohárov' },
        { id: 'hb_stretch', name: 'Strečing 10 min', icon: '🧘', type: 'bool', target: 1, unit: '' },
        { id: 'hb_sleep', name: 'Spánok > 7,5 h', icon: '😴', type: 'bool', target: 1, unit: '' },
        { id: 'hb_supp', name: 'Suplementácia', icon: '💊', type: 'bool', target: 1, unit: '' },
        { id: 'hb_breath', name: 'Dychové cvičenie', icon: '🌬️', type: 'bool', target: 1, unit: '' },
        { id: 'hb_sugar', name: 'Bez cukru a alkoholu', icon: '🚫', type: 'bool', target: 1, unit: '' }
      ],
      logs: {}
    },
    calendar: { events: [], status: {}, notes: {} },
    health: { days: {} },
    chat: [],
    flags: { demoLoaded: false }
  });

  const S = (T.S = { data: null });

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(base, over) {
    if (over === undefined) return base;
    if (Array.isArray(over)) return over;
    if (isObj(base) && isObj(over)) {
      const out = {};
      Object.keys(base).forEach((k) => { out[k] = merge(base[k], over[k]); });
      Object.keys(over).forEach((k) => { if (!(k in out)) out[k] = over[k]; });
      return out;
    }
    return over === null ? base : over;
  }

  T.load = () => {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { stored = null; }
    S.data = stored ? merge(T.defaultState(), stored) : T.defaultState();
    T.ensure();
    if (!stored) T.save();
  };
  T.save = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S.data)); }
    catch (e) { T.toast('Nepodarilo sa uložiť (plné úložisko?)'); }
  };
  T.ensure = () => {
    const d = S.data;
    if (!d.iso) d.iso = { exercises: [], history: [] };
    if (!Array.isArray(d.iso.exercises)) d.iso.exercises = [];
    d.iso.exercises.forEach((e, i) => {
      e.id = e.id || T.uid('ex'); e.hold = +e.hold || 30; e.sets = +e.sets || 1; e.pause = +e.pause || 20; e.rest = +e.rest || 40;
      e.order = i; e.rpe = +e.rpe || 7; e.group = e.group || 'Celé telo'; e.note = e.note || '';
    });
    d.iso.exercises.sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!d.habits) d.habits = { items: [], logs: {} };
    if (!d.calendar) d.calendar = { events: [], status: {}, notes: {} };
    if (!d.health) d.health = { days: {} };
    if (!d.chat) d.chat = [];
    if (!d.running.startDates) d.running.startDates = {};
    if (!d.running.overrides) d.running.overrides = {};
    if (!d.running.done) d.running.done = {};
    if (!d.settings.ai) d.settings.ai = { provider: 'openai', model: '', baseUrl: '', keyEnc: '', modelCache: {} };
    if (!Array.isArray(d.settings.isoDays)) d.settings.isoDays = [0, 2, 4];
    T.ensureRunning();
  };

  /* ----------------------------- Toast ------------------------------- */
  T.toast = (msg, opts) => {
    opts = opts || {};
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span>' + T.esc(msg) + '</span>' + (opts.actionLabel ? '<button type="button">' + T.esc(opts.actionLabel) + '</button>' : '');
    if (opts.actionLabel) {
      el.querySelector('button').addEventListener('click', () => { el.remove(); if (opts.onAction) opts.onAction(); });
    }
    root.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, opts.duration || 3600);
    return el;
  };

  /* ----------------------------- Sheet ------------------------------- */
  let sheetOpen = false;
  T.isSheetOpen = () => sheetOpen;
  T.openSheet = (opts) => {
    const root = document.getElementById('sheet-root');
    const overlay = document.getElementById('overlay');
    root.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' +
      '<div class="sheet-grab"></div>' +
      '<div class="sheet-head"><h2>' + T.esc(opts.title || '') + '</h2><button type="button" class="icon-btn plain sm" data-sheet-close aria-label="Zavrieť">' + T.icon('x') + '</button></div>' +
      '<div class="sheet-body">' + (opts.body || '') + '</div>' +
      (opts.actions ? '<div class="sheet-actions">' + opts.actions + '</div>' : '') +
      '</div>';
    sheetOpen = true;
    overlay.classList.add('on');
    const el = root.querySelector('.sheet');
    const close = () => { root.innerHTML = ''; overlay.classList.remove('on'); sheetOpen = false; if (opts.onClose) opts.onClose(); };
    root.querySelectorAll('[data-sheet-close]').forEach((b) => b.addEventListener('click', close));
    overlay.onclick = close;
    el.addEventListener('click', (e) => e.stopPropagation());
    if (opts.onMount) opts.onMount(el, close);
    return { el, close };
  };
  T.closeSheet = () => {
    const root = document.getElementById('sheet-root');
    root.innerHTML = '';
    document.getElementById('overlay').classList.remove('on');
    sheetOpen = false;
  };
  T.confirm = (opts) => new Promise((resolve) => {
    let decided = false;
    const finish = (v) => { if (decided) return; decided = true; resolve(v); };
    T.openSheet({
      title: opts.title || 'Potvrdenie',
      body: '<p class="sub" style="font-size:14px">' + T.esc(opts.text || '') + '</p>',
      actions: '<button type="button" class="btn ghost" data-no>' + T.esc(opts.cancelLabel || 'Zrušiť') + '</button><button type="button" class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' + T.esc(opts.confirmLabel || 'Potvrdiť') + '</button>',
      onMount: (el, close) => {
        el.querySelector('[data-no]').addEventListener('click', () => { finish(false); close(); });
        el.querySelector('[data-yes]').addEventListener('click', () => { finish(true); close(); });
      },
      onClose: () => finish(false)
    });
  });

  /* ------------------------------ Router ----------------------------- */
  T.screens = {};
  T.timers = [];
  T.route = { name: 'home', params: {} };
  T.go = (name, params) => {
    T.route = { name, params: params || {} };
    const hash = '#/' + name;
    if (location.hash !== hash) { history.pushState(null, '', hash); }
    T.render();
  };
  T.refresh = () => { T.render(); };
  T.render = () => {
    const view = document.getElementById('view');
    const scr = T.screens[T.route.name] || T.screens.home;
    const scroll = T._keepScroll ? view.scrollTop : 0;
    T._keepScroll = false;
    (T.timers || []).forEach((t) => clearInterval(t));
    T.timers = [];
    view.innerHTML = scr.render(T.route.params || {});
    view.scrollTop = scroll;
    document.querySelectorAll('#tabbar .tab').forEach((b) => {
      const t = b.dataset.tab;
      const on = t === T.route.name || (t === 'home' && ['iso', 'treadmill', 'run', 'habits'].includes(T.route.name));
      b.classList.toggle('on', on);
    });
    if (scr.mount) scr.mount(view, T.route.params || {});
    if (scr.after) scr.after(view);
    const deck = document.getElementById('deck');
    if (deck) deck.classList.toggle('deck-hidden', T.route.name !== 'home');
  };
  window.addEventListener('popstate', () => {
    const name = (location.hash || '#/home').replace('#/', '') || 'home';
    T.route = { name: T.screens[name] ? name : 'home', params: {} };
    T.render();
  });

  /* ------------------------------ Grafy ------------------------------ */
  let gid = 0;
  T.spark = (vals, opts) => {
    opts = opts || {};
    const w = opts.w || 320, h = opts.h || 104, padT = 8, padB = opts.xLabels ? 18 : 6, padL = opts.yLabels ? 30 : 2, padR = 6;
    const data = vals.map((v) => (T.isNum(v) ? v : null));
    const nums = data.filter((v) => v != null);
    const uid = 'g' + (++gid);
    if (!nums.length) return '<div class="empty">Zatiaľ žiadne dáta</div>';
    let min = opts.yMin != null ? opts.yMin : Math.min.apply(null, nums);
    let max = opts.yMax != null ? opts.yMax : Math.max.apply(null, nums);
    if (opts.invert) { const t = min; min = max; max = t; }
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const lo = min - span * 0.12, hi = max + span * 0.12;
    const x = (i) => padL + (w - padL - padR) * (data.length === 1 ? 0.5 : i / (data.length - 1));
    const y = (v) => padT + (h - padT - padB) * (1 - (v - lo) / (hi - lo));
    let d = '', area = '', pen = false, segStart = null;
    data.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      const cmd = pen ? 'L' : 'M';
      d += cmd + x(i).toFixed(1) + ' ' + y(v).toFixed(1) + ' ';
      if (!pen) { segStart = i; if (area && area.slice(-1) !== 'Z') area += ' '; }
      pen = true;
    });
    // area path (per contiguous run is acceptable: build after)
    let areaD = '';
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        areaD += 'M' + x(run[0][0]).toFixed(1) + ' ' + y(run[0][1]).toFixed(1) + ' ' +
          run.map((p) => 'L' + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(' ') +
          ' L' + x(run[run.length - 1][0]).toFixed(1) + ' ' + (h - padB).toFixed(1) +
          ' L' + x(run[0][0]).toFixed(1) + ' ' + (h - padB).toFixed(1) + ' Z ';
      }
      run = [];
    };
    data.forEach((v, i) => { if (v == null) flush(); else run.push([i, v]); });
    flush();
    const color = opts.color || 'var(--accent)';
    let grid = '';
    if (opts.yLabels) {
      grid += '<line class="gd" x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(hi).toFixed(1) + '" y2="' + y(hi).toFixed(1) + '"/>';
      grid += '<line class="gd" x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(lo).toFixed(1) + '" y2="' + y(lo).toFixed(1) + '"/>';
    }
    let yl = '';
    if (opts.yLabels) {
      const fmt = opts.fmt || ((v) => T.nf(v, 0));
      yl += '<text class="ax" x="0" y="' + (y(hi) - 1).toFixed(1) + '">' + T.esc(fmt(hi, true)) + '</text>';
      yl += '<text class="ax" x="0" y="' + (y(lo) + 8).toFixed(1) + '">' + T.esc(fmt(lo, true)) + '</text>';
    }
    let xl = '';
    if (opts.xLabels && opts.xLabels.length) {
      xl += '<text class="ax" x="' + padL + '" y="' + (h - 3) + '">' + T.esc(opts.xLabels[0]) + '</text>';
      xl += '<text class="ax" x="' + (w - padR) + '" y="' + (h - 3) + '" text-anchor="end">' + T.esc(opts.xLabels[opts.xLabels.length - 1]) + '</text>';
    }
    let dots = '';
    if (opts.dots) {
      data.forEach((v, i) => { if (v != null) dots += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.4" fill="' + color + '"/>'; });
    }
    let lastDot = '';
    for (let i = data.length - 1; i >= 0; i--) { if (data[i] != null) { lastDot = '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(data[i]).toFixed(1) + '" r="3.4" fill="' + color + '" stroke="#083a56" stroke-width="1.5"/>'; break; } }
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" role="img" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      grid + yl +
      (opts.area === false ? '' : '<path d="' + areaD + '" fill="url(#' + uid + ')"/>') +
      '<path class="ln" d="' + d + '" stroke="' + color + '"/>' + dots + lastDot + xl + '</svg>';
  };

  T.gauge = (pct, label, color) => {
    const r = 56, c = 2 * Math.PI * r, off = c * (1 - T.clamp(pct, 0, 100) / 100);
    return '<div class="gauge"><svg viewBox="0 0 132 132"><circle class="track" cx="66" cy="66" r="' + r + '"/>' +
      '<circle class="val" cx="66" cy="66" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"' + (color ? ' style="stroke:' + color + '"' : '') + '/></svg>' +
      '<div class="mid"><b>' + Math.round(pct) + '</b><span>' + T.esc(label || '') + '</span></div></div>';
  };

  T.meter = (pct, ticks, cls) => {
    ticks = ticks || 40;
    const on = Math.round(T.clamp(pct, 0, 100) / 100 * ticks);
    let h = '<div class="meter ' + (cls || '') + '">';
    for (let i = 0; i < ticks; i++) h += '<i class="' + (i < on ? 'on' : '') + '"></i>';
    return h + '</div>';
  };

  T.bar = (pct, cls) => '<div class="bar ' + (cls || '') + '"><i style="width:' + T.clamp(pct, 0, 100).toFixed(1) + '%"></i></div>';

  /* --------------------------- Audio / haptika ----------------------- */
  let audioCtx = null;
  let speechWarmed = false;
  let hapticTimer = null;
  // iOS: AudioContext aj speechSynthesis treba „odemknúť" v rámci gesta používateľa,
  // inak zostanú zablokované (beep/voice by po štarte ticho zlyhali).
  T.unlockMedia = () => {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { /* bez zvuku */ }
    try {
      if (!speechWarmed && 'speechSynthesis' in window) {
        speechWarmed = true;
        const w = new SpeechSynthesisUtterance(' ');
        w.volume = 0.01; w.lang = 'sk-SK';
        speechSynthesis.speak(w);
      }
    } catch (e) { /* bez hlasu */ }
  };
  if (typeof document !== 'undefined') {
    ['pointerdown', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, T.unlockMedia, { passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') T.unlockMedia();
    });
  }
  T.beep = (freq, dur, vol) => {
    if (!S.data.settings.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = freq || 880;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(vol || 0.22, audioCtx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (dur || 0.16));
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + (dur || 0.16) + 0.03);
    } catch (e) { /* zvuk nie je dostupný */ }
  };
  T.haptic = (pattern) => {
    if (!S.data.settings.haptics) return;
    if (navigator.vibrate) { try { navigator.vibrate(pattern || 30); } catch (e) { /* ignore */ } return; }
    // iOS Safari nemá navigator.vibrate → vizuálny záblesk rámu ako náhrada
    const app = document.getElementById('app');
    if (!app) return;
    app.classList.add('flash');
    clearTimeout(hapticTimer);
    hapticTimer = setTimeout(() => app.classList.remove('flash'), 240);
  };
  let skVoice = null;
  T.speak = (text) => {
    if (!S.data.settings.voice || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'sk-SK'; u.rate = 1.05;
      const vs = speechSynthesis.getVoices();
      if (!skVoice && vs.length) skVoice = vs.find((v) => /^sk/i.test(v.lang)) || null;
      if (skVoice) u.voice = skVoice;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  };

  /* --------------------------- Tempa a zóny -------------------------- */
  T.PACE_KEYS = ['p12', 'p5k', 'pI', 'pT', 'pH', 'pE', 'pL'];
  T.PACE_LABEL = { p12: '12 min', p5k: '5 km', pI: 'Intervaly', pT: 'Prah', pH: 'Polmaratón', pE: 'Ľahko', pL: 'Dlhý beh' };
  T.paces = () => {
    const r = S.data.running;
    let v = 200; // m/min (predvolene 2400 m / 12 min = 5:00/km)
    let src = 'predvolené (2400 m / 12 min)', date = null, ok = false;
    const tests = (r.tests || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    if (tests.length) {
      const t = tests[0];
      if (t.kind === 'cooper12' && t.distanceKm > 0) { v = t.distanceKm * 1000 / 12; ok = true; src = '12-min test'; date = t.date; }
      else if (t.kind === 'run5k' && t.durationSec > 0) { v = 5000 / (t.durationSec / 60); ok = true; src = 'test 5 km'; date = t.date; }
    } else {
      const l5 = (r.logs || []).filter((l) => l.distanceKm >= 4.8 && l.distanceKm <= 5.3 && l.durationSec > 0).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      if (l5) { v = 5000 / (l5.durationSec / 60); ok = true; src = 'beh 5 km'; date = l5.date; }
    }
    const p12 = 720 / (v * 12 / 1000);
    const p5k = p12 * 1.06;
    const paces = { p12, p5k, pI: p5k * 0.96, pT: p5k * 1.07, pH: p5k * 1.17, pE: p5k * 1.28, pL: p5k * 1.33 };
    paces.ok = ok; paces.v = v; paces.source = src; paces.date = date;
    // Predikcie
    paces.predictCooper = Math.round(v * 12); // m za 12 min
    paces.predict5k = Math.round(p5k * 5); // sekundy
    paces.predictHalf = Math.round(paces.pH * 21.1);
    paces.vo2max = T.round((v * 12 - 504.9) / 44.73, 1);
    return paces;
  };
  T.press = (text, paces) => String(text || '').replace(/\{(p12|p5k|pI|pT|pH|pE|pL)\}/g, (_, k) => {
    const p = paces[k]; return T.fmtPace(p - 5) + '–' + T.fmtPace(p + 5) + '/km';
  });
  T.zones = () => {
    const p = S.data.profile, hrMax = p.hrMax || 185, hrRest = p.hrRest || 58, res = hrMax - hrRest;
    const defs = [['Z1', .5, .6], ['Z2', .6, .7], ['Z3', .7, .8], ['Z4', .8, .9], ['Z5', .9, 1.0]];
    return defs.map(([z, lo, hi]) => ({ z, lo: Math.round(hrRest + res * lo), hi: Math.round(hrRest + res * hi), plo: lo, phi: hi }));
  };
  T.zoneOf = (hr) => { const zs = T.zones(); for (let i = zs.length - 1; i >= 0; i--) if (hr >= zs[i].lo) return zs[i].z; return 'Z1'; };

  /* ---------------------------- Záťaž / ACWR -------------------------- */
  T.trimp = (min, hrrF) => {
    const f = T.clamp(hrrF, 0.25, 0.98);
    const k = S.data.profile.sex === 'f' ? 0.86 : 0.64;
    return min * f * k * Math.exp(1.92 * f);
  };
  T.treadmillEst = (min, speed, incline) => {
    const v = speed * 1000 / 60, g = incline / 100;
    // ACSM chôdza: VO2 (ml/kg/min) = 3,5 + 0,1·v + 1,8·v·g ; MET = VO2 / 3,5
    const met = Math.max(1.5, (3.5 + 0.1 * v + 1.8 * v * g) / 3.5);
    const w = S.data.profile.weight || 80;
    return { met, dist: speed * min / 60, kcal: Math.round(met * w * min / 60) };
  };
  T.runLoad = (l) => {
    const p = S.data.profile;
    const hrr = l.avgHr ? T.clamp((l.avgHr - p.hrRest) / Math.max(1, p.hrMax - p.hrRest), 0.3, 0.95) : 0.68;
    return T.trimp((l.durationSec || 0) / 60, hrr);
  };
  T.treadmillLoad = (l) => {
    const p = S.data.profile;
    const est = T.treadmillEst(l.min || 0, l.speed || 6, l.incline || 0);
    const hrr = l.avgHr ? T.clamp((l.avgHr - p.hrRest) / Math.max(1, p.hrMax - p.hrRest), 0.3, 0.9) : T.clamp(0.36 + (est.met - 3) / 16, 0.35, 0.8);
    return T.trimp(l.min || 0, hrr);
  };
  T.isoLoadForDay = (date) => {
    const p = S.data.profile;
    const rows = S.data.iso.history.filter((h) => h.date === date);
    if (!rows.length) return 0;
    // zoskup podľa tréningu (ts) ak existuje, inak podľa cviku
    const groups = {};
    rows.forEach((h) => { const k = h.sessionId || h.exerciseId || 'x'; (groups[k] = groups[k] || []).push(h); });
    let load = 0;
    Object.keys(groups).forEach((k) => {
      const g = groups[k];
      const secs = g.reduce((s, h) => s + (h.actual || 0), 0);
      const rpe = g.reduce((s, h) => s + (h.rpe || 7), 0) / g.length;
      const hrr = T.clamp(0.48 + rpe * 0.022, 0.45, 0.85);
      load += T.trimp(secs / 60, hrr);
    });
    return load;
  };
  T.workloadMap = (days) => {
    const map = {};
    const r = S.data.running.logs || [];
    r.forEach((l) => { map[l.date] = (map[l.date] || 0) + T.runLoad(l); });
    (S.data.treadmill.logs || []).forEach((l) => { map[l.date] = (map[l.date] || 0) + T.treadmillLoad(l); });
    const isoDates = {};
    (S.data.iso.history || []).forEach((h) => { isoDates[h.date] = true; });
    Object.keys(isoDates).forEach((d) => { map[d] = (map[d] || 0) + T.isoLoadForDay(d); });
    return map;
  };
  T.acwr = (date) => {
    date = date || T.today();
    const map = T.workloadMap();
    let acute = 0, chronic = 0;
    for (let i = 0; i < 28; i++) { const v = map[T.addDays(date, -i)] || 0; chronic += v; if (i < 7) acute += v; }
    const weekly = chronic / 4;
    const ratio = weekly > 0.5 ? acute / weekly : 0;
    let status = 'Bez dát', cls = 'dim';
    if (weekly > 0.5) {
      if (ratio < 0.8) { status = 'Málo podnetu'; cls = 'dim'; }
      else if (ratio <= 1.3) { status = 'Optimálne'; cls = 'good'; }
      else if (ratio <= 1.5) { status = 'Zvýšené riziko'; cls = 'warn'; }
      else { status = 'Vysoké riziko'; cls = 'bad'; }
    }
    return { ratio, acute, chronic: weekly, status, cls, hasData: weekly > 0.5 };
  };
  T.acwrHistory = (weeks) => {
    weeks = weeks || 10;
    const map = T.workloadMap();
    const out = [];
    const today = T.today();
    for (let w = weeks - 1; w >= 0; w--) {
      const d = T.addDays(today, -w * 7);
      let acute = 0, chronic = 0;
      for (let i = 0; i < 28; i++) { const v = map[T.addDays(d, -i)] || 0; chronic += v; if (i < 7) acute += v; }
      const weekly = chronic / 4;
      out.push({ date: d, ratio: weekly > 0.5 ? acute / weekly : null, load: acute });
    }
    return out;
  };

  /* ------------------------------ Zdravie ---------------------------- */
  T.hd = (date) => S.data.health.days[date] || null;
  const sleepOf = (h) => {
    if (!h) return null;
    if (T.isNum(h.sleepH)) return h.sleepH;
    const parts = ['deep', 'rem', 'light'].map((k) => h[k]).filter(T.isNum);
    return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
  };
  T.sleepHours = sleepOf;
  const baseline = (key, date, n) => {
    let sum = 0, c = 0;
    for (let i = 1; i <= (n || 28); i++) {
      const h = S.data.health.days[T.addDays(date, -i)];
      const v = h ? (key === 'sleepH' ? sleepOf(h) : h[key]) : null;
      if (T.isNum(v) && v > 0) { sum += v; c++; }
    }
    return c ? { avg: sum / c, n: c } : null;
  };
  T.baseline = baseline;
  T.readiness = (date) => {
    date = date || T.today();
    const h = T.hd(date);
    const comps = {};
    const missing = [];
    if (!h) return { ok: false, score: null, label: 'Bez merania', cls: 'dim', comps, missing: ['denné meranie'], date };
    // HRV
    if (T.isNum(h.hrv) && h.hrv > 0) {
      const b = baseline('hrv', date);
      const base = b && b.n >= 3 ? b.avg : h.hrv;
      const score = T.clamp(50 + 50 * ((h.hrv / base - 1) / 0.25), 0, 100);
      comps.hrv = { value: h.hrv, base: Math.round(base), score: Math.round(score), delta: Math.round((h.hrv / base - 1) * 100) };
    } else missing.push('HRV');
    // RHR
    if (T.isNum(h.rhr) && h.rhr > 0) {
      const b = baseline('rhr', date);
      const base = b && b.n >= 3 ? b.avg : h.rhr;
      const score = T.clamp(100 - (h.rhr - base) * 7.5, 0, 100);
      comps.rhr = { value: h.rhr, base: Math.round(base), score: Math.round(score), delta: Math.round(h.rhr - base) };
    } else missing.push('kľudový tep');
    // Spánok
    const sh = sleepOf(h);
    if (T.isNum(sh) && sh > 0) {
      let score = T.clamp((sh - 5) / 3 * 100, 0, 100);
      const deep = h.deep || 0, rem = h.rem || 0;
      if (deep && rem && sh) {
        const deepShare = deep / sh, remShare = rem / sh;
        score += T.clamp(((deepShare - 0.18) / 0.18 * 10 + (remShare - 0.22) / 0.22 * 10), -12, 12);
      }
      comps.sleep = { value: sh, score: Math.round(T.clamp(score, 0, 100)) };
    } else missing.push('spánok');
    // Záťaž
    const ac = T.acwr(date);
    let loadScore = 100;
    if (ac.hasData) {
      if (ac.ratio < 0.5) loadScore = 70; else if (ac.ratio < 0.8) loadScore = 85;
      else if (ac.ratio <= 1.2) loadScore = 100; else if (ac.ratio <= 1.5) loadScore = 65;
      else if (ac.ratio <= 1.8) loadScore = 40; else loadScore = 15;
    } else loadScore = 70;
    comps.load = { value: T.round(ac.ratio, 2), score: loadScore, status: ac.status };
    const w = { hrv: 0.35, rhr: 0.2, sleep: 0.3, load: 0.15 };
    let num = 0, den = 0;
    Object.keys(w).forEach((k) => { if (comps[k]) { num += comps[k].score * w[k]; den += w[k]; } });
    if (!den) return { ok: false, score: null, label: 'Bez merania', cls: 'dim', comps, missing, date };
    const score = Math.round(num / den);
    let label = 'Regenerácia', cls = 'bad';
    if (score >= 85) { label = 'Pripravený na tvrdý tréning'; cls = 'good'; }
    else if (score >= 70) { label = 'Dobrý stav'; cls = 'good'; }
    else if (score >= 55) { label = 'Mierny stav – ubrať'; cls = 'warn'; }
    return { ok: true, score, label, cls, comps, missing, date };
  };
  T.readinessHistory = (dates) => dates.map((d) => { const r = T.readiness(d); return { date: d, score: r.ok ? r.score : null, r }; });

  T.seriesRange = (to, n) => { const out = []; for (let i = n - 1; i >= 0; i--) out.push(T.addDays(to, -i)); return out; };

  /* ------------------------ Šablóny HTML ----------------------------- */
  T.field = (label, inner) => '<div class="field"><label>' + T.esc(label) + '</label>' + inner + '</div>';
  T.stat = (k, v, d, cls) => '<div class="stat"><div class="k">' + T.esc(k) + '</div><div class="v">' + v + '</div>' + (d ? '<div class="d ' + (cls || '') + '">' + d + '</div>' : '') + '</div>';
  T.empty = (text) => '<div class="empty">' + T.esc(text) + '</div>';
  T.backHead = (title, sub) => '<div class="screen-head"><button type="button" class="icon-btn" data-back aria-label="Späť">' + T.icon('left') + '</button><div class="grow"><div class="h1">' + T.esc(title) + '</div>' + (sub ? '<div class="sub">' + T.esc(sub) + '</div>' : '') + '</div></div>';
  T.bindBack = (root) => { root.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { if (T._backTo) { const b2 = T._backTo; T._backTo = null; T.go(b2); } else T.go('home'); })); };

  /* --------------------- Bežecké plány: základ ----------------------- */
  T.ensureRunning = () => {
    const r = S.data.running;
    Object.keys(RUN_PLANS).forEach((id) => { if (!r.startDates[id]) r.startDates[id] = T.mondayOf(T.today()); });
  };
  T.planDef = (id) => RUN_PLANS[id] || RUN_PLANS.cooper;
  T.sessionId = (plan, w, d) => plan + '-w' + w + '-d' + d;
  T.sessionBase = (plan, w, d) => {
    const def = T.planDef(plan);
    const wk = def.weeks[w - 1];
    if (!wk) return null;
    const base = wk.sessions[d];
    if (!base) return null;
    const id = T.sessionId(plan, w, d);
    const ov = S.data.running.overrides[id] || {};
    const s = Object.assign({}, base, ov);
    s.id = id; s.plan = plan; s.week = w; s.day = d;
    s.baseWeek = w; s.baseDay = d;
    return s;
  };
  T.sessionDate = (plan, w, d) => T.addDays(S.data.running.startDates[plan] || T.mondayOf(T.today()), (w - 1) * 7 + d);
  T.sessionDateOf = (s) => {
    const ov = S.data.running.overrides[s.id] || {};
    return ov.movedTo || T.sessionDate(s.plan, s.baseWeek || s.week, s.baseDay != null ? s.baseDay : s.day);
  };
  T.sessionsForWeek = (plan, w) => {
    const out = [];
    for (let d = 0; d < 7; d++) { const s = T.sessionBase(plan, w, d); if (s) { s.date = T.sessionDateOf(s); out.push(s); } }
    return out;
  };
  T.allSessions = (plan) => {
    const def = T.planDef(plan);
    let out = [];
    for (let w = 1; w <= def.weeksCount; w++) out = out.concat(T.sessionsForWeek(plan, w));
    return out;
  };
  T.currentWeek = (plan) => {
    const def = T.planDef(plan);
    const start = S.data.running.startDates[plan] || T.mondayOf(T.today());
    const w = Math.floor(T.diffDays(T.today(), start) / 7) + 1;
    return T.clamp(w, 1, def.weeksCount);
  };
  T.planProgress = (plan) => {
    const list = T.allSessions(plan).filter((s) => s.type !== 'rest');
    const done = list.filter((s) => S.data.running.done[s.id]).length;
    return { done, total: list.length, pct: list.length ? done / list.length * 100 : 0 };
  };
  T.sessionStatus = (s) => {
    const done = S.data.running.done[s.id];
    if (done) return 'done';
    const st = S.data.calendar.status['run:' + s.id];
    if (st === 'skipped') return 'skipped';
    if (s.date < T.today()) return 'missed';
    return 'planned';
  };
  T.markSessionDone = (id) => { S.data.calendar.status['run:' + id] = 'done'; };

  T.inferPlanFromSessionDate = (date) => {
    const out = [];
    Object.keys(RUN_PLANS).forEach((p) => {
      T.allSessions(p).forEach((s) => { if (s.date === date && s.plan === S.data.running.active) out.push(s); });
    });
    return out;
  };
})();
