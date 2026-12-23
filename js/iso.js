/* Izometrický tréning: knižnica cvikov, editor, prehrávač s časovačom, zvukom a haptikou. */
(function () {
  const T = window.T;
  let editMode = false;
  const GROUPS = ['Nohy', 'Core', 'Horné telo', 'Chrbát', 'Celé telo'];
  const NUM_WORDS = ['', 'jeden', 'dva', 'tri', 'štyri', 'päť', 'šesť', 'sedem', 'osem', 'deväť', 'desať'];

  function exercises() { return T.S.data.iso.exercises; }
  function history() { return T.S.data.iso.history; }
  T.isoDoneToday = () => history().some((h) => h.date === T.today());

  function estMinutes(list) {
    let sec = 0;
    list.forEach((ex, i) => {
      sec += ex.sets * ex.hold + (ex.sets - 1) * ex.pause + 5 * ex.sets;
      if (i < list.length - 1) sec += ex.rest;
    });
    return Math.round(sec / 60);
  }

  function bestOf(exId) {
    let best = 0;
    history().forEach((h) => { if (h.exerciseId === exId && h.actual > best) best = h.actual; });
    return best;
  }
  function lastOf(exId) {
    const rows = history().filter((h) => h.exerciseId === exId).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return rows[0] || null;
  }

  /* ------------------------------ Editor ----------------------------- */
  function openEditor(existing) {
    const ex = existing ? Object.assign({}, existing) : { id: null, name: '', group: 'Core', note: '', hold: 45, sets: 3, pause: 20, rest: 45, rpe: 7 };
    const body =
      '<div class="form-grid">' +
      '<div class="field span3"><label>Názov cviku</label><input class="input" id="exName" value="' + T.esc(ex.name) + '" placeholder="napr. Wall Sit" maxlength="60"></div>' +
      '<div class="field"><label>Cieľová skupina</label><select class="input" id="exGroup">' + GROUPS.map((g) => '<option' + (g === ex.group ? ' selected' : '') + '>' + g + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Cieľové RPE (1–10)</label><input class="input num" id="exRpe" type="number" inputmode="numeric" min="1" max="10" step="1" value="' + ex.rpe + '"></div>' +
      '<div class="field"><label>Výdrž (s)</label><input class="input num" id="exHold" type="number" inputmode="numeric" min="5" max="300" step="5" value="' + ex.hold + '"></div>' +
      '<div class="field"><label>Počet sérií</label><input class="input num" id="exSets" type="number" inputmode="numeric" min="1" max="10" step="1" value="' + ex.sets + '"></div>' +
      '<div class="field"><label>Pauza medzi sériami (s)</label><input class="input num" id="exPause" type="number" inputmode="numeric" min="0" max="300" step="5" value="' + ex.pause + '"></div>' +
      '<div class="field"><label>Oddych medzi cvikmi (s)</label><input class="input num" id="exRest" type="number" inputmode="numeric" min="0" max="300" step="5" value="' + ex.rest + '"></div>' +
      '<div class="field span3"><label>Technika a dýchanie</label><textarea class="textarea" id="exNote" placeholder="Kľúčové body techniky, dýchanie, chyby…" maxlength="400">' + T.esc(ex.note) + '</textarea></div>' +
      '</div>';
    T.openSheet({
      title: existing ? 'Upraviť cvik' : 'Nový cvik',
      body,
      actions: (existing ? '<button type="button" class="btn danger" data-del>' + T.icon('trash') + 'Zmazať</button>' : '') +
        '<button type="button" class="btn primary" data-save>' + T.icon('check') + (existing ? 'Uložiť' : 'Pridať cvik') + '</button>',
      onMount: (el, close) => {
        const save = () => {
          const name = el.querySelector('#exName').value.trim();
          if (!name) { T.toast('Zadaj názov cviku'); el.querySelector('#exName').focus(); return; }
          const obj = {
            name, group: el.querySelector('#exGroup').value, note: el.querySelector('#exNote').value.trim(),
            hold: T.clamp(Math.round(T.num(el.querySelector('#exHold').value, 45)), 5, 300),
            sets: T.clamp(Math.round(T.num(el.querySelector('#exSets').value, 3)), 1, 10),
            pause: T.clamp(Math.round(T.num(el.querySelector('#exPause').value, 20)), 0, 300),
            rest: T.clamp(Math.round(T.num(el.querySelector('#exRest').value, 45)), 0, 300),
            rpe: T.clamp(Math.round(T.num(el.querySelector('#exRpe').value, 7)), 1, 10)
          };
          const list = exercises();
          if (existing) {
            const target = list.find((x) => x.id === existing.id);
            if (target) Object.assign(target, obj);
            T.toast('Cvik upravený');
          } else {
            list.push(Object.assign({ id: T.uid('ex'), order: list.length }, obj));
            T.toast('Cvik pridaný do knižnice');
          }
          T.save(); close(); T.refresh();
        };
        el.querySelector('[data-save]').addEventListener('click', save);
        const del = el.querySelector('[data-del]');
        if (del) del.addEventListener('click', () => {
          close();
          T.confirm({ title: 'Zmazať cvik?', text: '„' + existing.name + '“ sa odstráni z knižnice. História zostane zachovaná.', confirmLabel: 'Zmazať', danger: true }).then((ok) => {
            if (!ok) return;
            const list = exercises();
            const i = list.findIndex((x) => x.id === existing.id);
            if (i >= 0) list.splice(i, 1);
            list.forEach((x, idx) => { x.order = idx; });
            T.save(); T.toast('Cvik zmazaný'); T.refresh();
          });
        });
      }
    });
  }

  function moveExercise(id, dir) {
    const list = exercises();
    const i = list.findIndex((x) => x.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    list.forEach((x, idx) => { x.order = idx; });
    T.save(); T.refresh();
  }

  /* --------------------------- Prehrávač ----------------------------- */
  const P = (T.IsoPlayer = { open: false, timer: null });

  function buildItems(list) {
    const items = [];
    list.forEach((ex, ei) => {
      for (let s = 1; s <= ex.sets; s++) {
        const last = s === ex.sets;
        items.push({ kind: 'hold', ex, ei, s, sets: ex.sets, last });
        if (!last) items.push({ kind: 'pause', ex, ei, s, sec: ex.pause });
        else if (ei < list.length - 1) items.push({ kind: 'rest', ex, ei, s, sec: ex.rest, nextEx: list[ei + 1], last: true });
      }
    });
    return items;
  }

  function exListForQueue(ids) {
    const list = exercises();
    if (!ids) return list.slice();
    return ids.map((id) => list.find((x) => x.id === id)).filter(Boolean);
  }

  P.start = (opts) => {
    opts = opts || {};
    const list = exListForQueue(opts.ids);
    if (!list.length) { T.toast('Knižnica je prázdna — pridaj cvik'); return; }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const items = buildItems(list);
    P.open = true;
    P.queue = list;
    P.st = { items, idx: -1, phase: 'idle', paused: false, results: [], sessionId: T.uid('iso'), startedAt: Date.now(), rpeFor: null, summary: false, hint: '' };
    nextItem();
    updatePlayer(true);
    P.timer = setInterval(tick, 100);
    wakeLock();
  };

  let wl = null;
  function wakeLock() {
    try { if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((l) => { wl = l; }).catch(() => {}); } catch (e) { /* ignore */ }
  }

  P.close = (save) => {
    if (!P.open) return;
    P.open = false;
    if (P.timer) clearInterval(P.timer);
    P.timer = null;
    if (wl) { try { wl.release(); } catch (e) { /* ignore */ } wl = null; }
    if (save !== false) persistSession();
    const root = document.getElementById('player-root');
    root.innerHTML = '';
    if (T.route.name === 'iso' || T.route.name === 'home') T.refresh();
  };

  function persistSession() {
    const st = P.st;
    if (!st || !st.results.length) return;
    const h = history();
    st.results.forEach((r) => {
      h.push({
        id: T.uid('ih'), date: r.date || T.today(), ts: r.ts, sessionId: st.sessionId, exerciseId: r.exerciseId, name: r.name,
        set: r.set, sets: r.sets, target: r.target, actual: r.actual, rpe: r.rpe == null ? r.defaultRpe : r.rpe, early: !!r.early
      });
    });
    if (history().length > 2000) history().length = 2000;
    T.S.data.calendar.status['iso:' + T.today()] = 'done';
    T.save();
  }

  function curItem() { return P.st.items[P.st.idx] || null; }

  function nextItem() {
    const st = P.st;
    if (st.idx >= 0) { const was = st.items[st.idx]; if (was && was.kind !== 'hold' && was.last) st.rpeFor = null; }
    st.idx += 1;
    if (st.idx >= st.items.length) { finishSession(); return; }
    const it = st.items[st.idx];
    st.paused = false;
    if (it.kind === 'hold') {
      st.hint = '';
      st.phase = 'prep';
      st.total = 5000; st.remaining = 5000; st.endAt = Date.now() + 5000;
      st.targetHold = it.ex.hold; st.extended = 0; st.actualHold = 0; st.lastSec = null; st.lastMark = -1;
      T.speak('Priprav sa');
      T.beep(660, 0.12, 0.18);
    } else {
      st.phase = it.kind;
      const secs = Math.max(0, it.sec);
      if (it.last) st.rpeFor = it.ei; else st.rpeFor = null;
      st.total = secs * 1000; st.remaining = secs * 1000; st.endAt = Date.now() + secs * 1000;
      st.lastSec = null;
      if (secs === 0) { advancePhase(); return; }
      T.beep(it.kind === 'pause' ? 760 : 560, 0.2, 0.2);
      T.speak(it.kind === 'pause' ? 'Pauza' : 'Oddych');
    }
  }

  function startHold() {
    const st = P.st, it = curItem();
    st.phase = 'hold';
    st.total = st.targetHold * 1000; st.remaining = st.total; st.endAt = Date.now() + st.total;
    st.lastSec = null; st.lastMark = -1; st.paused = false;
    T.beep(1180, 0.28, 0.26); T.haptic([70, 50, 70]); T.speak('Výdrž');
  }

  function completeSet(early) {
    const st = P.st, it = curItem();
    const actual = early ? Math.max(1, Math.floor(st.actualHold)) : st.targetHold;
    st.results.push({
      date: T.today(), ts: Date.now(), exerciseId: it.ex.id, name: it.ex.name, set: it.s, sets: it.sets,
      target: it.ex.hold, actual, rpe: null, defaultRpe: it.ex.rpe, early: !!early
    });
    st.hint = early ? 'Séria ukončená v ' + actual + ' s (cieľ ' + it.ex.hold + ' s)' : 'Séria hotová · ' + actual + ' s';
    T.beep(early ? 620 : 880, 0.3, 0.24); T.haptic(early ? 40 : [50, 40, 50]);
    nextItem();
  }

  function advancePhase() {
    const st = P.st, it = curItem();
    if (!it) return;
    if (st.phase === 'prep') { startHold(); return; }
    if (st.phase === 'hold') { completeSet(false); return; }
    // pause/rest skončil
    T.beep(980, 0.18, 0.22); T.haptic([50, 40, 50]);
    if (st.idx + 1 < st.items.length) T.speak('Ďalšia séria');
    nextItem();
  }

  function finishSession() {
    const st = P.st;
    st.paused = true;
    st.phase = 'done';
    // ak posledný cvik nemal RPE, požiadaj oň teraz
    const lastHold = (function () { for (let i = st.items.length - 1; i >= 0; i--) if (st.items[i].kind === 'hold') return st.items[i]; return null; })();
    st.finalRpeFor = lastHold ? lastHold.ei : null;
    st.summary = true;
    T.beep(1320, 0.4, 0.26); T.haptic([80, 60, 80]);
    T.speak('Tréning hotový');
    updatePlayer(true);
  }

  function tick() {
    const st = P.st;
    if (!P.open || !st || st.paused || st.summary) return;
    const now = Date.now();
    st.remaining = st.endAt - now;
    if (st.remaining <= 0) {
      st.remaining = 0;
      updateTick(true);
      advancePhase();
      updatePlayer(true);
      if (P.open) tick();
      return;
    }
    updateTick(false);
  }

  function updateTick() {
    const st = P.st, it = curItem();
    if (!it) return;
    const sec = Math.ceil(st.remaining / 1000);
    const ringEl = document.querySelector('[data-px-ring]');
    const timeEl = document.querySelector('[data-px-time]');
    if (timeEl) timeEl.textContent = T.fmtClock(sec);
    if (ringEl) {
      const c = 2 * Math.PI * 48;
      ringEl.style.strokeDashoffset = (c * (1 - st.remaining / st.total)).toFixed(1);
    }
    if (st.lastSec === sec) return;
    st.lastSec = sec;
    if (st.phase === 'prep') {
      st.actualHold = 0;
      if (sec <= 3) { T.beep(880, 0.1, 0.22); T.haptic(25); }
      else T.beep(620, 0.06, 0.12);
    } else if (st.phase === 'hold') {
      st.actualHold = (st.total - st.remaining) / 1000;
      if (sec <= 5) {
        T.beep(1040, 0.1, 0.24); T.haptic(25);
        if (sec <= 3) T.speak(NUM_WORDS[sec]);
      } else if (Math.round(sec) % 15 === 0 && st.lastMark !== sec) {
        st.lastMark = sec; T.beep(820, 0.07, 0.15); T.haptic(20);
      }
    } else if (st.phase === 'pause' || st.phase === 'rest') {
      if (sec <= 3) { T.beep(820, 0.1, 0.2); T.haptic(20); }
    }
  }

  function phaseInfo() {
    const st = P.st, it = curItem();
    if (!it) return { label: 'HOTOVO', cls: 'go' };
    if (st.phase === 'prep') return { label: 'PRÍPRAVA', cls: 'prep' };
    if (st.phase === 'hold') return { label: 'VÝDRŽ', cls: 'go' };
    if (st.phase === 'pause') return { label: 'PAUZA', cls: 'rest' };
    if (st.phase === 'rest') return { label: 'ODDYCH', cls: 'rest' };
    return { label: '', cls: 'rest' };
  }

  function ringHtml() {
    const st = P.st, info = phaseInfo();
    const c = 2 * Math.PI * 48;
    const off = st.total ? c * (1 - T.clamp(st.remaining / st.total, 0, 1)) : 0;
    return '<div class="ring"><svg viewBox="0 0 120 120"><circle class="tr" cx="60" cy="60" r="48"/>' +
      '<circle class="va ' + info.cls + '" data-px-ring cx="60" cy="60" r="48" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' +
      '<div class="txt"><div class="phase">' + info.label + '</div><div class="time" data-px-time>' + T.fmtClock(Math.ceil(st.remaining / 1000)) + '</div>' +
      '<div class="of" data-px-of></div></div></div>';
  }

  function rpePanelHtml(ei) {
    const st = P.st;
    const ex = P.queue[ei];
    const picked = st.results.filter((r) => r.exerciseId === ex.id).map((r) => r.rpe).filter((v) => v != null)[0];
    const chosen = picked != null ? picked : (st.rpePick != null ? st.rpePick : null);
    return '<div class="card tight" data-rpe-panel style="margin-top:10px"><div class="tiny" style="margin-bottom:8px;text-align:center">RPE po cviku <b>' + T.esc(ex.name) + '</b> (1–10)</div>' +
      '<div class="rpe-chips">' + Array.from({ length: 10 }, (_, i) => i + 1).map((n) => '<button type="button" data-rpe="' + n + '" class="' + (chosen === n ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>';
  }

  function summaryHtml() {
    const st = P.st;
    const totalSec = st.results.reduce((s, r) => s + r.actual, 0);
    const rpes = st.results.map((r) => r.rpe).filter((v) => v != null);
    const avgRpe = rpes.length ? (rpes.reduce((a, b) => a + b, 0) / rpes.length) : null;
    const uniq = {};
    st.results.forEach((r) => { uniq[r.exerciseId] = (uniq[r.exerciseId] || 0) + r.actual; });
    let rows = '';
    P.queue.forEach((ex) => {
      if (!uniq[ex.id]) return;
      rows += '<div class="kv"><span>' + T.esc(ex.name) + '</span><b>' + T.fmtSecs(uniq[ex.id]) + '</b></div>';
    });
    return '<div style="text-align:center;width:100%">' +
      '<div class="eyebrow">Tréning dokončený</div>' +
      '<div class="big" style="margin-top:8px">' + T.fmtSecs(totalSec) + '</div>' +
      '<div class="sub" style="margin-top:4px">' + st.results.length + ' sérií' + (avgRpe != null ? ' · priemerné RPE ' + T.nf(avgRpe, 1) : '') + '</div>' +
      '</div>' +
      (st.finalRpeFor != null && !st.results.some((r) => r.rpe != null && r.exerciseId === P.queue[st.finalRpeFor].id) ? rpePanelHtml(st.finalRpeFor) : '') +
      '<div class="card tight" style="margin-top:12px;width:100%">' + rows + '</div>' +
      '<div class="player-actions" style="width:100%"><button type="button" class="btn ghost" data-px-repeat>' + T.icon('refresh') + 'Ešte raz</button>' +
      '<button type="button" class="btn primary" data-px-save>' + T.icon('check') + 'Uložiť a zavrieť</button></div>';
  }

  function actionsHtml() {
    const st = P.st, it = curItem();
    if (st.summary) return '';
    if (st.phase === 'hold') {
      return '<button type="button" class="btn ghost" data-px-extend>' + T.icon('plus') + '15 s</button>' +
        '<button type="button" class="btn primary" data-px-end>' + T.icon('check') + 'Ukončiť sériu</button>';
    }
    if (st.phase === 'prep') {
      return '<button type="button" class="btn ghost" data-px-pause>' + T.icon(st.paused ? 'play' : 'pause') + (st.paused ? 'Pokračovať' : 'Pozastaviť') + '</button>' +
        '<button type="button" class="btn primary" data-px-skip>' + T.icon('skip') + 'Preskočiť prípravu</button>';
    }
    return '<button type="button" class="btn ghost" data-px-pause>' + T.icon(st.paused ? 'play' : 'pause') + (st.paused ? 'Pokračovať' : 'Pozastaviť') + '</button>' +
      '<button type="button" class="btn primary" data-px-skip>' + T.icon('skip') + 'Preskočiť</button>';
  }

  function dotsHtml() {
    const st = P.st;
    const cls = ['on', 'done'];
    return '<div class="player-dots">' + st.items.map((it, i) => {
      if (it.kind !== 'hold') return '';
      let c = '';
      if (i < st.idx) c = 'done'; else if (i === st.idx && st.phase === 'hold') c = 'on';
      return '<i class="' + c + '"></i>';
    }).join('') + '</div>';
  }

  function renderPlayer(summaryOnly) {
    const root = document.getElementById('player-root');
    const st = P.st, it = curItem();
    if (!st) return;
    if (st.summary) {
      root.innerHTML = '<div class="player"><div class="player-inner">' +
        '<div class="player-top"><button type="button" class="icon-btn plain" data-px-close aria-label="Zavrieť">' + T.icon('x') + '</button>' +
        '<div class="name"><b>Izometria</b><span>Súhrn tréningu</span></div><div style="width:40px"></div></div>' +
        '<div class="player-mid"><div style="width:100%">' + summaryHtml() + '</div></div></div></div>';
      bindPlayer();
      return;
    }
    if (!it) return;
    const ex = it.ex;
    const last = st.items[st.idx];
    const nextHold = st.items.slice(st.idx + 1).find((x) => x.kind === 'hold');
    let nextTxt = '';
    if (nextHold) nextTxt = 'Ďalej: ' + (nextHold.ex.id === ex.id ? 'séria ' + nextHold.s + '/' + ex.sets : nextHold.ex.name) + ' · ' + nextHold.ex.hold + ' s';
    const ofTxt = st.phase === 'hold' ? 'cieľ ' + st.targetHold + ' s' : st.phase === 'prep' ? '5 s' : (curItem().sec ? curItem().sec + ' s' : '');
    root.innerHTML = '<div class="player"><div class="player-inner">' +
      '<div class="player-top"><button type="button" class="icon-btn plain" data-px-close aria-label="Ukončiť tréning">' + T.icon('x') + '</button>' +
      '<div class="name"><b>' + T.esc(ex.name) + '</b><span>Snímka ' + it.s + '/' + (it.sets || ex.sets) + ' · cvik ' + (it.ei + 1) + '/' + P.queue.length + '</span></div><div style="width:40px"></div></div>' +
      '<div class="player-mid">' + ringHtml() + '<div class="player-next">' + T.esc(nextTxt) + '</div></div>' +
      '<div data-px-rpe>' + (st.rpeFor != null && !st.summary ? rpePanelHtml(st.rpeFor) : '') + '</div>' +
      '<div class="player-actions" data-px-actions>' + actionsHtml() + '</div>' +
      '<div data-px-dots>' + dotsHtml() + '</div>' +
      '<div class="player-hint">' + T.esc(st.hint || (st.phase === 'hold' ? 'Dýchaj plynulo — nezadržuj dych.' : st.phase === 'pause' ? 'Uvoľni svaly, dýchaj hlboko.' : st.phase === 'rest' ? 'Priprav sa na ďalší cvik.' : '')) + '</div>' +
      '</div></div>';
    const ofEl = root.querySelector('[data-px-of]');
    if (ofEl) ofEl.textContent = ofTxt;
    bindPlayer();
  }

  function updatePlayer(full) {
    if (full) { renderPlayer(); return; }
    const st = P.st;
    if (!st || st.summary) return;
    const root = document.getElementById('player-root');
    const info = phaseInfo();
    const ph = root.querySelector('.ring .phase'); if (ph) ph.textContent = info.label;
    const ring = root.querySelector('[data-px-ring]'); if (ring) ring.setAttribute('class', 'va ' + info.cls);
    const acts = root.querySelector('[data-px-actions]'); if (acts) acts.innerHTML = actionsHtml();
    const dots = root.querySelector('[data-px-dots]'); if (dots) dots.innerHTML = dotsHtml();
    const hint = root.querySelector('.player-hint'); if (hint) hint.textContent = st.hint || (st.phase === 'hold' ? 'Dýchaj plynulo — nezadržuj dych.' : st.phase === 'pause' ? 'Uvoľni svaly, dýchaj hlboko.' : st.phase === 'rest' ? 'Priprav sa na ďalší cvik.' : '');
    const rpe = root.querySelector('[data-px-rpe]'); if (rpe) rpe.innerHTML = st.rpeFor != null ? rpePanelHtml(st.rpeFor) : '';
    const ofEl = root.querySelector('[data-px-of]');
    if (ofEl) ofEl.textContent = st.phase === 'hold' ? 'cieľ ' + st.targetHold + ' s' : (st.phase === 'prep' ? '5 s' : (curItem() && curItem().sec ? curItem().sec + ' s' : ''));
    bindPlayer();
  }

  function pickRpe(ei, n) {
    const st = P.st;
    const ex = P.queue[ei];
    let found = false;
    st.results.forEach((r) => { if (r.exerciseId === ex.id && r.rpe == null) { r.rpe = n; found = true; } });
    st.rpePick = n;
    T.haptic(20);
    if (st.summary) { renderPlayer(); }
    else {
      const panel = document.querySelector('[data-rpe-panel]');
      if (panel) panel.outerHTML = rpePanelHtml(ei);
      bindPlayer();
    }
  }

  function bindPlayer() {
    const root = document.getElementById('player-root');
    root.querySelectorAll('[data-px-close]').forEach((b) => b.addEventListener('click', () => P.close(true)));
    root.querySelectorAll('[data-px-pause]').forEach((b) => b.addEventListener('click', () => {
      const st = P.st; if (!st || st.summary) return;
      if (st.paused) { st.paused = false; st.endAt = Date.now() + Math.max(0, st.remaining); }
      else { st.paused = true; st.remaining = Math.max(0, st.endAt - Date.now()); }
      updatePlayer(true);
    }));
    root.querySelectorAll('[data-px-skip]').forEach((b) => b.addEventListener('click', () => {
      const st = P.st; if (!st || st.summary) return;
      if (st.phase === 'prep') { startHold(); updatePlayer(true); }
      else { T.beep(900, 0.1, 0.2); st.rpeFor = null; nextItem(); updatePlayer(true); }
    }));
    root.querySelectorAll('[data-px-end]').forEach((b) => b.addEventListener('click', () => {
      const st = P.st; if (!st || st.phase !== 'hold') return;
      st.remaining = 0; completeSet(true); updatePlayer(true);
    }));
    root.querySelectorAll('[data-px-extend]').forEach((b) => b.addEventListener('click', () => {
      const st = P.st; if (!st || st.phase !== 'hold') return;
      st.targetHold += 15; st.total += 15000; st.endAt += 15000; st.remaining = st.endAt - Date.now();
      T.toast('+15 s — cieľ ' + st.targetHold + ' s');
      updatePlayer(true);
    }));
    root.querySelectorAll('[data-rpe]').forEach((b) => b.addEventListener('click', () => pickRpe(P.st.summary ? P.st.finalRpeFor : P.st.rpeFor, +b.dataset.rpe)));
    root.querySelectorAll('[data-px-save]').forEach((b) => b.addEventListener('click', () => P.close(true)));
    root.querySelectorAll('[data-px-repeat]').forEach((b) => b.addEventListener('click', () => {
      const ids = P.queue.map((x) => x.id);
      P.close(false);
      P.start({ ids });
    }));
  }

  /* ------------------------------ Obrazovka -------------------------- */
  T.screens.iso = {
    render() {
      const list = exercises();
      const today = T.today();
      const dayRows = history().filter((h) => h.date === today);
      const daySec = dayRows.reduce((s, h) => s + (h.actual || 0), 0);
      const week = T.seriesRange(today, 7);
      const weekSets = history().filter((h) => week.indexOf(h.date) >= 0).length;
      let best = null;
      history().forEach((h) => { if (!best || h.actual > best.actual) best = h; });
      const totalMin = estMinutes(list);
      const totalSets = list.reduce((s, e) => s + e.sets, 0);

      let rows = '';
      list.forEach((ex, i) => {
        const b = bestOf(ex.id), l = lastOf(ex.id);
        const sub = 'Cieľ RPE ' + ex.rpe + (b ? ' · rekord ' + b + ' s' : '') + (l ? ' · naposledy ' + l.actual + ' s' : '');
        rows += '<div class="card tight iso-row" data-ex="' + T.esc(ex.id) + '">' +
          '<div class="row top">' +
          '<button type="button" class="grow" data-iso-edit-ex="' + T.esc(ex.id) + '" style="text-align:left;min-width:0">' +
          '<div class="item-title title" style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + T.esc(ex.name) + '</div>' +
          '<div class="meta" style="font-size:12px;color:var(--dim);margin-top:2px">' + ex.sets + ' × ' + ex.hold + ' s · pauza ' + ex.pause + ' s · oddych ' + ex.rest + ' s</div>' +
          '<div class="tiny" style="margin-top:3px">' + T.esc(sub) + '</div></button>' +
          (editMode
            ? '<button type="button" class="icon-btn sm plain" data-iso-move="' + T.esc(ex.id) + '" data-dir="-1" aria-label="Nahor"' + (i === 0 ? ' disabled' : '') + '>' + T.icon('up') + '</button>' +
              '<button type="button" class="icon-btn sm plain" data-iso-move="' + T.esc(ex.id) + '" data-dir="1" aria-label="Nadol"' + (i === list.length - 1 ? ' disabled' : '') + '>' + T.icon('down') + '</button>'
            : '<button type="button" class="play-mini" data-iso-play="' + T.esc(ex.id) + '" aria-label="Spustiť cvik">' + T.icon('play') + '</button>') +
          '</div>' +
          (ex.note ? '<div class="quote" style="margin-top:8px"><b>' + T.esc(ex.group) + '</b>' + T.esc(ex.note) + '</div>' : '') +
          '</div>';
      });

      const hist = history().slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 12);
      let histHtml = '';
      if (!hist.length) histHtml = T.empty('Zatiaľ žiadne zápisy. Spusti prvý tréning.');
      else histHtml = '<div class="list">' + hist.map((h) => {
        const ratio = h.target ? Math.round((h.actual / h.target) * 100) : null;
        return '<div class="item"><div class="lead">' + T.icon('timer') + '</div><div class="main"><div class="title">' + T.esc(h.name) + ' · séria ' + h.set + '/' + h.sets + '</div>' +
          '<div class="meta">' + h.actual + ' s / cieľ ' + h.target + ' s · RPE ' + h.rpe + (ratio != null && ratio < 100 ? ' · ' + ratio + ' %' : '') + '</div></div>' +
          '<div class="tiny nowrap">' + T.esc(T.dateShort(h.date)) + '</div></div>';
      }).join('') + '</div>';

      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Silový modul</div><div class="h1">Izometria</div></div>' +
        '<button type="button" class="icon-btn" data-iso-add aria-label="Pridať cvik">' + T.icon('plus') + '</button>' +
        '<button type="button" class="icon-btn" data-iso-editmode aria-label="Upraviť poradie">' + T.icon(editMode ? 'check' : 'edit') + '</button></div>' +

        '<div class="card hero">' +
        '<div class="row between top"><div><div class="eyebrow">Dnešný okruh</div><div style="font-size:17px;font-weight:600;margin-top:4px">' + list.length + ' cvikov · ' + totalSets + ' sérií</div>' +
        '<div class="sub" style="margin-top:2px">odhad ' + totalMin + ' min · ' + Math.round(totalSets * 45 / 60) + ' min čistej výdrže</div></div>' +
        '<div class="right"><div class="big" style="font-size:30px">' + Math.round(daySec) + '<small>s</small></div><div class="tiny">dnes</div></div></div>' +
        '<div class="btn-row mt14"><button type="button" class="btn primary block" data-iso-start>' + T.icon('play') + 'Spustiť tréning</button></div>' +
        '</div>' +

        '<div class="grid-3 mt10">' +
        T.stat('7 dní', weekSets + ' <small>sérií</small>') +
        T.stat('Rekord', best ? best.actual + ' <small>s</small>' : '—', best ? T.esc(best.name) : '') +
        T.stat('Splnenie', (function () { const rows = history().slice(-30); if (!rows.length) return '—'; const ok = rows.filter((h) => h.actual >= h.target).length; return Math.round(ok / rows.length * 100) + ' <small>%</small>'; })()) +
        '</div>' +

        '<div class="section"><div class="section-head"><span class="h2">Knižnica cvikov</span>' + (editMode ? '<span class="tiny">poradie ▲▼ · klik na názov = úprava</span>' : '<span class="tiny">klik na ceruzku = úprava</span>') + '</div>' +
        (list.length ? rows : T.empty('Knižnica je prázdna. Pridaj prvý cvik cez +.')) + '</div>' +

        '<div class="section"><div class="section-head"><span class="h2">História</span><span class="tiny">' + history().length + ' sérií celkom</span></div>' + histHtml + '</div>' +
        '</div>';
    },
    mount(root) {
      root.querySelector('[data-iso-add]').addEventListener('click', () => openEditor(null));
      root.querySelector('[data-iso-editmode]').addEventListener('click', () => { editMode = !editMode; T.refresh(); });
      root.querySelector('[data-iso-start]').addEventListener('click', () => P.start({}));
      root.querySelectorAll('[data-iso-play]').forEach((b) => b.addEventListener('click', () => P.start({ ids: [b.dataset.isoPlay] })));
      root.querySelectorAll('[data-iso-edit-ex]').forEach((b) => b.addEventListener('click', () => {
        const ex = exercises().find((x) => x.id === b.dataset.isoEditEx); if (ex) openEditor(ex);
      }));
      root.querySelectorAll('[data-iso-move]').forEach((b) => b.addEventListener('click', () => moveExercise(b.dataset.isoMove, +b.dataset.dir)));
    }
  };
})();
