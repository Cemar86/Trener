/* Bežecké tréningové plány: Cooper 12 min, 5 km, polmaratón + zápisy behov, testy a tempa. */
(function () {
  const T = window.T;
  let tab = 'plan';
  let openWeek = null; // číslo otvoreného týždňa (ostatné sú zbalené)
  const RUN_TYPE_LABEL = () => window.RUN_TYPE_LABEL || {};
  const DOW_SHORT = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];
  const TYPE_CLASS = { interval: 'run', tempo: 'run', fartlek: 'run', easy: 'run', long: 'run', test: 'test', recovery: 'treadmill', rest: 'rest', race: 'test', cross: 'treadmill' };

  function runLogs() { return T.S.data.running.logs; }
  function tests() { return T.S.data.running.tests || (T.S.data.running.tests = []); }

  T.addRunLog = (d) => {
    const dist = T.num(d.distKm, 0) || 0;
    const dur = Math.round(T.num(d.durationSec, 0) || 0);
    const log = {
      id: T.uid('rn'), date: d.date || T.today(), title: d.title || 'Beh', type: d.type || 'easy',
      plan: d.plan || null, sessionId: d.sessionId || null,
      distKm: T.round(dist, 2), durationSec: dur, pace: dist > 0 && dur > 0 ? Math.round(dur / dist) : null,
      avgHr: T.num(d.avgHr, null), maxHr: T.num(d.maxHr, null), cadence: T.num(d.cadence, null),
      elevationM: T.num(d.elevationM, null), rpe: T.clamp(Math.round(T.num(d.rpe, 6)), 1, 10), note: d.note || '', ts: Date.now()
    };
    runLogs().push(log);
    if (log.sessionId) {
      T.S.data.running.done[log.sessionId] = log.id;
      T.S.data.calendar.status['run:' + log.sessionId] = 'done';
    }
    if (log.plan == null && log.distKm >= 4.8 && log.distKm <= 5.3) {
      // voľný 5 km sa dá použiť ako orientačný test tempa (ak ešte nie je test)
      if (!tests().some((t) => t.kind === 'run5k')) tests().push({ id: T.uid('ts'), kind: 'run5k', date: log.date, durationSec: log.durationSec, distKm: log.distKm, note: 'z behu' });
    }
    T.save();
    return log;
  };

  T.addTest = (d) => {
    const t = { id: T.uid('ts'), date: d.date || T.today(), kind: d.kind };
    if (d.kind === 'cooper12') { t.distanceKm = T.round(T.num(d.distanceKm, 0), 3); if (!t.distanceKm) return null; }
    else { t.durationSec = Math.round(T.num(d.durationSec, 0)); t.distKm = T.num(d.distKm, 5); if (!t.durationSec) return null; }
    t.note = d.note || '';
    tests().push(t);
    T.save();
    return t;
  };

  /* ------------------------- Sheet: zápis behu ------------------------ */
  function openRunLog(session, existing) {
    const paces = T.paces();
    let pre = { date: T.today() };
    if (session) {
      let dist = '', dur = '';
      const m = String(session.detail || '').match(/(\d+)\s*min/);
      if (m) dur = (+m[1]) * 60;
      const km = String(session.title + ' ' + session.detail).match(/(\d+[,.]?\d*)\s*km/);
      if (km) dist = parseFloat(km[1].replace(',', '.'));
      if (/interval/i.test(session.title) && /800/.test(session.title)) dist = 4;
      if (/400/.test(session.title)) dist = 3.2;
      pre = { date: session.date, title: session.title, type: session.type, distKm: dist, durationSec: dur, plan: session.plan, sessionId: session.id };
    }
    if (existing) pre = existing;
    const typeOpts = Object.keys(RUN_TYPE_LABEL()).map((k) => '<option value="' + k + '"' + ((pre.type || 'easy') === k ? ' selected' : '') + '>' + T.esc(RUN_TYPE_LABEL()[k]) + '</option>').join('');
    const body =
      '<div class="form-grid">' +
      '<div class="field"><label>Dátum</label><input class="input" id="rnDate" type="date" value="' + T.esc(pre.date || T.today()) + '"></div>' +
      '<div class="field"><label>Typ</label><select class="input" id="rnType" ' + (session ? 'disabled' : '') + '>' + typeOpts + '</select></div>' +
      '<div class="field span3"><label>Názov</label><input class="input" id="rnTitle" value="' + T.esc(pre.title || (pre.type ? RUN_TYPE_LABEL()[pre.type] : 'Beh')) + '" placeholder="napr. Intervaly 800 m" maxlength="70"></div>' +
      '<div class="field"><label>Vzdialenosť (km)</label><input class="input num" id="rnDist" type="number" inputmode="decimal" min="0" step="0.01" value="' + (pre.distKm === '' || pre.distKm == null ? '' : pre.distKm) + '" placeholder="0,0"></div>' +
      '<div class="field"><label>Čas (mm:ss / h:mm:ss)</label><input class="input num" id="rnTime" inputmode="numeric" value="' + (pre.durationSec ? T.fmtClock(pre.durationSec) : '') + '" placeholder="24:30"></div>' +
      '<div class="field"><label>Priemerný tep (bpm)</label><input class="input num" id="rnAvg" type="number" inputmode="numeric" min="40" max="230" value="' + (pre.avgHr == null ? '' : pre.avgHr) + '" placeholder="—"></div>' +
      '<div class="field"><label>Max tep (bpm)</label><input class="input num" id="rnMax" type="number" inputmode="numeric" min="40" max="240" value="' + (pre.maxHr == null ? '' : pre.maxHr) + '" placeholder="—"></div>' +
      '<div class="field"><label>Kadencia (spm)</label><input class="input num" id="rnCad" type="number" inputmode="numeric" min="100" max="230" value="' + (pre.cadence == null ? '' : pre.cadence) + '" placeholder="174"></div>' +
      '<div class="field"><label>Prevýšenie (m)</label><input class="input num" id="rnElev" type="number" inputmode="numeric" min="0" value="' + (pre.elevationM == null ? '' : pre.elevationM) + '" placeholder="0"></div>' +
      '<div class="field"><label>RPE (1–10)</label><input class="input num" id="rnRpe" type="number" inputmode="numeric" min="1" max="10" step="1" value="' + (pre.rpe || (pre.type === 'easy' || pre.type === 'long' ? 4 : pre.type === 'test' ? 9 : 7)) + '"></div>' +
      '<div class="field"><label>Poznámka</label><input class="input" id="rnNote" value="' + T.esc(pre.note || '') + '" maxlength="200" placeholder="pocit, počasie, obuv…"></div>' +
      '</div>' +
      '<div class="hint" data-rn-hint></div>';
    T.openSheet({
      title: session ? 'Zapísať tréning' : existing ? 'Upraviť beh' : 'Nový beh',
      body,
      actions: (existing ? '<button type="button" class="btn danger" data-del>' + T.icon('trash') + 'Zmazať</button>' : '') +
        '<button type="button" class="btn primary" data-save>' + T.icon('check') + 'Uložiť beh</button>',
      onMount: (el, close) => {
        const q = (id) => el.querySelector('#' + id);
        const recalc = () => {
          const d = T.num(q('rnDist').value, 0), sec = T.parseClock(q('rnTime').value) || 0;
          const hint = el.querySelector('[data-rn-hint]');
          if (d > 0 && sec > 0) {
            const pace = Math.round(sec / d);
            hint.textContent = 'Tempo ' + T.fmtPace(pace) + '/km · ' + T.nf(d / (sec / 3600), 1) + ' km/h' + (pace ? ' · pomer k 5 km tempu ' + T.nf(pace / paces.p5k, 2) + '×' : '');
          } else hint.textContent = 'Zadaj vzdialenosť a čas — tempo sa dopočíta.';
        };
        ['rnDist', 'rnTime'].forEach((id) => q(id).addEventListener('input', recalc));
        recalc();
        el.querySelector('[data-save]').addEventListener('click', () => {
          const dist = T.num(q('rnDist').value, 0), sec = T.parseClock(q('rnTime').value);
          if (!dist || dist <= 0) { T.toast('Zadaj vzdialenosť'); return; }
          if (!sec || sec <= 0) { T.toast('Zadaj čas (mm:ss)'); return; }
          const data = {
            date: q('rnDate').value || T.today(), title: q('rnTitle').value.trim() || 'Beh', type: session ? session.type : q('rnType').value,
            distKm: dist, durationSec: sec, avgHr: T.num(q('rnAvg').value, null), maxHr: T.num(q('rnMax').value, null),
            cadence: T.num(q('rnCad').value, null), elevationM: T.num(q('rnElev').value, null), rpe: T.num(q('rnRpe').value, 6),
            note: q('rnNote').value.trim(), plan: session ? session.plan : (existing ? existing.plan : null), sessionId: session ? session.id : (existing ? existing.sessionId : null)
          };
          if (existing) {
            Object.assign(existing, data, { pace: Math.round(sec / dist) });
            T.save(); close(); T.toast('Beh upravený'); T.refresh();
          } else {
            T.addRunLog(data); close();
            if (data.plan && data.sessionId) T.toast('Tréning splnený · ' + T.fmtPace(Math.round(sec / dist)) + '/km');
            else T.toast('Beh zapísaný · ' + T.fmtPace(Math.round(sec / dist)) + '/km');
            T.refresh();
          }
        });
        const del = el.querySelector('[data-del]');
        if (del) del.addEventListener('click', () => {
          close();
          const arr = runLogs(); const i = arr.findIndex((x) => x.id === existing.id);
          if (i < 0) return;
          const [removed] = arr.splice(i, 1);
          if (removed.sessionId && T.S.data.running.done[removed.sessionId] === removed.id) delete T.S.data.running.done[removed.sessionId];
          T.save(); T.refresh();
          T.toast('Beh zmazaný', { actionLabel: 'Späť', onAction: () => {
            arr.push(removed);
            if (removed.sessionId) T.S.data.running.done[removed.sessionId] = removed.id;
            T.save(); T.refresh();
          } });
        });
      }
    });
  }

  T.openRunLog = (session, existing) => openRunLog(session, existing);
  T.openRunSession = (s) => openSessionSheet(s);
  T.openTestSheet = () => openTestSheet();

  /* ---------------------- Sheet: akcie nad tréningom ------------------ */
  function openSessionSheet(s) {
    const paces = T.paces();
    const doneId = T.S.data.running.done[s.id];
    const log = doneId ? runLogs().find((l) => l.id === doneId) : null;
    const st = T.sessionStatus(s);
    const detail = T.press(s.detail, paces);
    const target = s.paceKey ? T.fmtPace(paces[s.paceKey] - 5) + '–' + T.fmtPace(paces[s.paceKey] + 5) + '/km' : '';
    let html = '<div class="stack">' +
      '<div class="row wraprow"><span class="badge ' + (TYPE_CLASS[s.type] || 'run') + '">' + T.esc(RUN_TYPE_LABEL()[s.type] || s.type) + '</span>' +
      '<span class="tiny">' + T.esc(T.dayName(s.day)) + ' · ' + T.esc(T.dateLong(s.date)) + ' · týždeň ' + s.week + '</span></div>' +
      '<p style="font-size:14px;line-height:1.5">' + T.esc(detail) + '</p>' +
      (target ? '<div class="quote"><b>Cieľové tempo</b>' + T.esc(target) + '</div>' : '') +
      (log ? '<div class="card tight"><div class="eyebrow">Zapísané</div><div class="kv"><span>Vzdialenosť</span><b>' + T.nf(log.distKm, 2) + ' km</b></div><div class="kv"><span>Čas</span><b>' + T.fmtClock(log.durationSec) + '</b></div><div class="kv"><span>Tempo</span><b>' + T.fmtPaceKm(log.pace) + '</b></div>' + (log.avgHr ? '<div class="kv"><span>Tep</span><b>' + log.avgHr + ' bpm</b></div>' : '') + '</div>' : '') +
      (st === 'skipped' ? '<div class="quote"><b>Stav</b>Vynechané</div>' : '') +
      '</div>';
    const actions = log
      ? '<button type="button" class="btn ghost" data-s-log>' + T.icon('edit') + 'Upraviť zápis</button><button type="button" class="btn ghost" data-s-restore>' + T.icon('refresh') + 'Zrušiť splnenie</button>'
      : '<button type="button" class="btn primary" data-s-log>' + T.icon('check') + 'Zapísať výsledok</button>' +
        (st === 'skipped' ? '<button type="button" class="btn ghost" data-s-restore>Obnoviť</button>' : '<button type="button" class="btn ghost" data-s-skip>Vynechať</button>');
    const extra = '<div class="btn-row" style="margin-top:8px">' +
      '<button type="button" class="btn ghost sm" data-s-move>' + T.icon('calendar') + 'Presunúť</button>' +
      '<button type="button" class="btn ghost sm" data-s-replace>' + T.icon('refresh') + 'Nahradiť</button>' +
      '<button type="button" class="btn ghost sm" data-s-edit>' + T.icon('edit') + 'Upraviť</button>' +
      '</div>';
    T.openSheet({
      title: s.title, body: html + extra, actions,
      onMount: (el, close) => {
        el.querySelector('[data-s-log]').addEventListener('click', () => {
          close();
          if (log) openRunLog(null, log); else openRunLog(s);
        });
        const skip = el.querySelector('[data-s-skip]');
        if (skip) skip.addEventListener('click', () => { close(); T.S.data.calendar.status['run:' + s.id] = 'skipped'; T.save(); T.toast('Tréning označený ako vynechaný'); T.refresh(); });
        const restore = el.querySelector('[data-s-restore]');
        if (restore) restore.addEventListener('click', () => {
          close();
          if (log || doneId) delete T.S.data.running.done[s.id];
          delete T.S.data.calendar.status['run:' + s.id];
          T.save(); T.toast('Obnovené'); T.refresh();
        });
        el.querySelector('[data-s-move]').addEventListener('click', () => { close(); openMoveSheet(s); });
        el.querySelector('[data-s-replace]').addEventListener('click', () => { close(); openReplaceSheet(s); });
        el.querySelector('[data-s-edit]').addEventListener('click', () => { close(); openEditSheet(s); });
      }
    });
  }

  function openMoveSheet(s) {
    T.openSheet({
      title: 'Presunúť tréning',
      body: '<div class="stack"><p class="sub">Vyber nový dátum. Tréning sa presunie v rámci plánu aj v kalendári.</p>' +
        '<div class="field"><label>Nový dátum</label><input class="input" id="mvDate" type="date" value="' + T.esc(s.date) + '"></div>' +
        '<div class="chips"><button type="button" class="chip" data-mv="1">+1 deň</button><button type="button" class="chip" data-mv="2">+2 dni</button><button type="button" class="chip" data-mv="7">+1 týždeň</button></div></div>',
      actions: '<button type="button" class="btn ghost" data-cancel>Zrušiť</button><button type="button" class="btn primary" data-ok>Presunúť</button>',
      onMount: (el, close) => {
        const input = el.querySelector('#mvDate');
        el.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', () => { input.value = T.addDays(s.date, +b.dataset.mv); }));
        el.querySelector('[data-cancel]').addEventListener('click', close);
        el.querySelector('[data-ok]').addEventListener('click', () => {
          const nd = input.value;
          if (!nd || nd === s.date) { close(); return; }
          T.S.data.running.overrides[s.id] = Object.assign({}, T.S.data.running.overrides[s.id], { movedTo: nd });
          T.save(); close(); T.toast('Presunuté na ' + T.dateShort(nd)); openWeek = s.week; T.refresh();
        });
      }
    });
  }

  function openReplaceSheet(s) {
    const opts = [
      { k: 'treadmill', t: 'Chôdza na páse', d: '45 min @ 7,0 km/h, sklon 0–2 % — regenerácia namiesto tréningu' },
      { k: 'recovery', t: 'Regeneračný výklus', d: '20–25 min veľmi ľahko v Z1–Z2' },
      { k: 'rest', t: 'Voľno', d: 'Úplný oddych, mobilita 10 min' }
    ];
    T.openSheet({
      title: 'Nahradiť tréning',
      body: '<div class="stack"><p class="sub">Nahradí „' + T.esc(s.title) + '“. Pôvodný tréning sa dá vrátiť cez Upraviť → Obnoviť pôvodný.</p>' +
        opts.map((o) => '<button type="button" class="item tap" data-rep="' + o.k + '"><div class="main"><div class="title">' + T.esc(o.t) + '</div><div class="meta" style="white-space:normal">' + T.esc(o.d) + '</div></div>' + T.icon('chev') + '</button>').join('') + '</div>'
    });
    document.querySelectorAll('#sheet-root [data-rep]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.rep;
      const ov = T.S.data.running.overrides[s.id] || {};
      if (!ov.type) ov.type = s.type;
      if (!ov.title) ov.title = s.title;
      if (!ov.detail) ov.detail = s.detail;
      if (k === 'treadmill') { ov.type = 'cross'; ov.title = 'Chôdza na páse 45 min @ 7 km/h'; ov.detail = 'Regeneračná chôdza na páse, sklon 0–2 % namiesto: ' + s.title; ov.paceKey = null; }
      else if (k === 'recovery') { ov.type = 'recovery'; ov.title = 'Regeneračný výklus'; ov.detail = '20 min @ {pE} — veľmi ľahko, rozprávanie musí byť možné'; ov.paceKey = 'pE'; }
      else { ov.type = 'rest'; ov.title = 'Voľno (úprava plánu)'; ov.detail = 'Oddych a mobilita 10 min'; ov.paceKey = null; }
      ov.replaced = true;
      T.S.data.running.overrides[s.id] = ov;
      T.save(); T.closeSheet(); T.toast('Tréning nahradený: ' + ov.title); T.refresh();
    }));
  }

  function openEditSheet(s) {
    const paces = T.paces();
    const body = '<div class="form-grid">' +
      '<div class="field span3"><label>Názov</label><input class="input" id="seTitle" value="' + T.esc(s.title) + '"></div>' +
      '<div class="field span3"><label>Popis</label><textarea class="textarea" id="seDetail">' + T.esc(s.detail) + '</textarea></div>' +
      '<div class="field"><label>Typ</label><select class="input" id="seType">' + Object.keys(RUN_TYPE_LABEL()).map((k) => '<option value="' + k + '"' + (k === s.type ? ' selected' : '') + '>' + T.esc(RUN_TYPE_LABEL()[k]) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Cieľové tempo</label><select class="input" id="sePace"><option value="">— žiadne</option>' + T.PACE_KEYS.map((k) => '<option value="' + k + '"' + (k === s.paceKey ? ' selected' : '') + '>' + T.esc(T.PACE_LABEL[k]) + ' · ' + T.fmtPace(paces[k]) + '/km</option>').join('') + '</select></div>' +
      '<div class="field span3"><label>Dátum</label><input class="input" id="seDate" type="date" value="' + T.esc(s.date) + '"></div>' +
      '</div>' + (s.replaced ? '<button type="button" class="btn ghost sm" data-restore-orig>' + T.icon('refresh') + 'Obnoviť pôvodný tréning</button>' : '');
    T.openSheet({
      title: 'Upraviť tréning v pláne', body,
      actions: '<button type="button" class="btn ghost" data-cancel>Zrušiť</button><button type="button" class="btn primary" data-save>Uložiť</button>',
      onMount: (el, close) => {
        el.querySelector('[data-cancel]').addEventListener('click', close);
        const ro = el.querySelector('[data-restore-orig]');
        if (ro) ro.addEventListener('click', () => {
          delete T.S.data.running.overrides[s.id]; T.save(); close(); T.toast('Pôvodný tréning obnovený'); T.refresh();
        });
        el.querySelector('[data-save]').addEventListener('click', () => {
          const ov = T.S.data.running.overrides[s.id] || {};
          ov.type = el.querySelector('#seType').value;
          ov.title = el.querySelector('#seTitle').value.trim() || s.title;
          ov.detail = el.querySelector('#seDetail').value.trim();
          ov.paceKey = el.querySelector('#sePace').value || null;
          const nd = el.querySelector('#seDate').value;
          if (nd && nd !== s.date) ov.movedTo = nd;
          T.S.data.running.overrides[s.id] = ov;
          T.save(); close(); T.toast('Tréning upravený'); T.refresh();
        });
      }
    });
  }

  function openPlanSettings() {
    const plan = T.S.data.running.active;
    const def = T.planDef(plan);
    const start = T.S.data.running.startDates[plan];
    const race = T.S.data.running.raceDate || '';
    T.openSheet({
      title: def.name + ' — nastavenia',
      body: '<div class="form-grid">' +
        '<div class="field"><label>Štart plánu (pondelok 1. týždňa)</label><input class="input" id="plStart" type="date" value="' + T.esc(start) + '"></div>' +
        '<div class="field"><label>Cieľ pretekov / testu</label><input class="input" id="plRace" type="date" value="' + T.esc(race) + '"></div>' +
        '</div><p class="hint">Zmena štartu posunie všetky tréningy plánu. Cieľ pretekov sa zobrazí v kalendári a v prehľade.</p>',
      actions: '<button type="button" class="btn danger" data-reset>' + T.icon('refresh') + 'Reset plánu</button><button type="button" class="btn primary" data-save>Uložiť</button>',
      onMount: (el, close) => {
        el.querySelector('[data-save]').addEventListener('click', () => {
          const st = el.querySelector('#plStart').value || T.mondayOf(T.today());
          T.S.data.running.startDates[plan] = T.mondayOf(st);
          const rc = el.querySelector('#plRace').value;
          if (rc) { T.S.data.running.raceDate = rc; T.S.data.running.racePlan = plan; } else if (T.S.data.running.racePlan === plan) { T.S.data.running.raceDate = ''; }
          T.save(); close(); T.toast('Nastavenia plánu uložené'); openWeek = T.currentWeek(plan); T.refresh();
        });
        el.querySelector('[data-reset]').addEventListener('click', () => {
          close();
          T.confirm({ title: 'Reset plánu?', text: 'Vymažú sa úpravy, presuny a zápisy naviazané na plán „' + def.name + '“. História behov zostane.', confirmLabel: 'Resetovať', danger: true }).then((ok) => {
            if (!ok) return;
            const r = T.S.data.running;
            Object.keys(r.overrides).forEach((k) => { if (k.indexOf(plan + '-') === 0) delete r.overrides[k]; });
            Object.keys(r.done).forEach((k) => { if (k.indexOf(plan + '-') === 0) delete r.done[k]; });
            r.startDates[plan] = T.mondayOf(T.today());
            T.save(); openWeek = 1; T.toast('Plán resetovaný'); T.refresh();
          });
        });
      }
    });
  }

  /* ---------------------- Sheet: test / tempa ------------------------- */
  function openTestSheet() {
    const paces = T.paces();
    const body = '<div class="stack">' +
      '<div class="seg" data-test-kind><button type="button" class="on" data-kind="cooper12">12-minútový (Cooper)</button><button type="button" data-kind="run5k">Test 5 km</button></div>' +
      '<div class="form-grid">' +
      '<div class="field" data-k="cooper12"><label>Vzdialenosť za 12 min (m)</label><input class="input num" id="tsDist" type="number" inputmode="numeric" min="800" max="5000" step="10" value="' + paces.predictCooper + '"></div>' +
      '<div class="field" data-k="run5k"><label>Čas na 5 km (mm:ss)</label><input class="input num" id="tsTime" inputmode="numeric" value="' + T.fmtClock(paces.predict5k) + '" placeholder="24:30"></div>' +
      '<div class="field"><label>Dátum testu</label><input class="input" id="tsDate" type="date" value="' + T.today() + '"></div>' +
      '</div>' +
      '<p class="hint" data-ts-hint></p></div>';
    T.openSheet({
      title: 'Zapísať test a prepočítať tempa', body,
      actions: '<button type="button" class="btn ghost" data-cancel>Zrušiť</button><button type="button" class="btn primary" data-save>Uložiť a prepočítať</button>',
      onMount: (el, close) => {
        let kind = 'cooper12';
        const sync = () => {
          el.querySelectorAll('[data-k]').forEach((f) => { f.classList.toggle('hide', f.dataset.k !== kind); });
          const hint = el.querySelector('[data-ts-hint]');
          if (kind === 'cooper12') {
            const m = T.num(el.querySelector('#tsDist').value, 0);
            hint.textContent = m > 0 ? 'VO2max ≈ ' + T.nf((m - 504.9) / 44.73, 1) + ' · tempo 12 min ' + T.fmtPaceKm(720 / (m / 1000)) + ' · 5 km ≈ ' + T.fmtClock(Math.round(720 / (m / 1000) * 1.06 * 5)) : '';
          } else {
            const s = T.parseClock(el.querySelector('#tsTime').value);
            hint.textContent = s > 0 ? 'Tempo 5 km ' + T.fmtPaceKm(s / 5) + ' · 12 min ≈ ' + Math.round(5000 * 12 / (s / 60) / 0.94) + ' m' : '';
          }
        };
        el.querySelectorAll('[data-test-kind] button').forEach((b) => b.addEventListener('click', () => {
          kind = b.dataset.kind; el.querySelectorAll('[data-test-kind] button').forEach((x) => x.classList.toggle('on', x === b)); sync();
        }));
        el.querySelectorAll('#tsDist,#tsTime').forEach((i) => i.addEventListener('input', sync));
        sync();
        el.querySelector('[data-cancel]').addEventListener('click', close);
        el.querySelector('[data-save]').addEventListener('click', () => {
          const date = el.querySelector('#tsDate').value || T.today();
          let t = null;
          if (kind === 'cooper12') {
            const m = T.num(el.querySelector('#tsDist').value, 0);
            if (!m || m < 800) { T.toast('Zadaj vzdialenosť v metroch (aspoň 800)'); return; }
            t = T.addTest({ kind: 'cooper12', distanceKm: m / 1000, date });
          } else {
            const sec = T.parseClock(el.querySelector('#tsTime').value);
            if (!sec) { T.toast('Zadaj čas v tvare mm:ss'); return; }
            t = T.addTest({ kind: 'run5k', durationSec: sec, date });
          }
          close();
          if (t) { const p = T.paces(); T.toast('Test uložený · tempa prepočítané'); T.refresh(); }
        });
      }
    });
  }

  function openRunDetail(log) {
    T.openSheet({
      title: log.title,
      body: '<div class="card tight"><div class="kv"><span>Dátum</span><b>' + T.esc(T.dateLong(log.date)) + '</b></div>' +
        '<div class="kv"><span>Typ</span><b>' + T.esc(RUN_TYPE_LABEL()[log.type] || log.type) + '</b></div>' +
        '<div class="kv"><span>Vzdialenosť</span><b>' + T.nf(log.distKm, 2) + ' km</b></div>' +
        '<div class="kv"><span>Čas</span><b>' + T.fmtClock(log.durationSec) + '</b></div>' +
        '<div class="kv"><span>Tempo</span><b>' + T.fmtPaceKm(log.pace) + '</b></div>' +
        (log.avgHr ? '<div class="kv"><span>Tep</span><b>' + log.avgHr + (log.maxHr ? ' / ' + log.maxHr : '') + ' bpm</b></div>' : '') +
        (log.cadence ? '<div class="kv"><span>Kadencia</span><b>' + log.cadence + ' spm</b></div>' : '') +
        (log.elevationM ? '<div class="kv"><span>Prevýšenie</span><b>' + log.elevationM + ' m</b></div>' : '') +
        '<div class="kv"><span>Záťaž (TRIMP)</span><b>' + Math.round(T.runLoad(log)) + '</b></div>' +
        '<div class="kv"><span>RPE</span><b>' + log.rpe + '/10</b></div></div>' +
        (log.note ? '<div class="quote" style="margin-top:10px"><b>Poznámka</b>' + T.esc(log.note) + '</div>' : ''),
      actions: '<button type="button" class="btn ghost" data-edit>' + T.icon('edit') + 'Upraviť</button><button type="button" class="btn danger" data-del>' + T.icon('trash') + 'Zmazať</button>',
      onMount: (el, close) => {
        el.querySelector('[data-edit]').addEventListener('click', () => { close(); openRunLog(null, log); });
        el.querySelector('[data-del]').addEventListener('click', () => {
          close();
          const arr = runLogs(); const i = arr.findIndex((x) => x.id === log.id);
          if (i < 0) return;
          const [removed] = arr.splice(i, 1);
          if (removed.sessionId && T.S.data.running.done[removed.sessionId] === removed.id) delete T.S.data.running.done[removed.sessionId];
          T.save(); T.refresh();
          T.toast('Beh zmazaný', { actionLabel: 'Späť', onAction: () => { arr.push(removed); if (removed.sessionId) T.S.data.running.done[removed.sessionId] = removed.id; T.save(); T.refresh(); } });
        });
      }
    });
  }

  /* ------------------------------ Render ----------------------------- */
  function renderPlan() {
    const r = T.S.data.running;
    const plan = r.active, def = T.planDef(plan);
    const paces = T.paces();
    const cw = T.currentWeek(plan);
    if (openWeek == null) openWeek = cw;
    const prog = T.planProgress(plan);
    const race = r.raceDate;
    let weekHtml = '';
    for (let w = 1; w <= def.weeksCount; w++) {
      const wd = def.weeks[w - 1];
      const sessions = T.sessionsForWeek(plan, w).filter((s) => s.type !== 'rest' || !s.override_hide);
      const doneCount = sessions.filter((s) => T.sessionStatus(s) === 'done').length;
      const isOpen = openWeek === w;
      weekHtml += '<div><button type="button" class="week-head' + (isOpen ? ' open' : '') + '" data-week="' + w + '"><div><div class="wk">Týždeň ' + w + (w === cw ? ' · aktuálny' : '') + '</div><div class="wm">' + T.esc(wd.label) + ' · ' + doneCount + '/' + sessions.length + ' splnené</div></div>' + T.icon('down') + '</button>';
      if (isOpen) {
        weekHtml += '<div class="week-body">';
        sessions.forEach((s) => {
          const st = T.sessionStatus(s);
          const doneId = r.done[s.id];
          const log = doneId ? runLogs().find((l) => l.id === doneId) : null;
          let badge = '<span class="badge ' + (TYPE_CLASS[s.type] || 'run') + '">' + T.esc(RUN_TYPE_LABEL()[s.type] || s.type) + '</span>';
          if (st === 'done') badge = '<span class="badge done">Splnené</span>';
          if (st === 'skipped') badge = '<span class="badge skip">Vynechané</span>';
          if (st === 'missed') badge = '<span class="badge rest">Neodcvičené</span>';
          weekHtml += '<button type="button" class="sess ' + st + '" data-sess="' + T.esc(s.id) + '">' +
            '<div class="top"><span class="day">' + DOW_SHORT[s.day] + ' · ' + T.esc(T.dateNum(s.date)) + '</span><span class="sp"></span>' + badge + (st === 'done' ? ' <span style="color:var(--good)">' + T.icon('check', 'tiny-ic') + '</span>' : '') + '</div>' +
            '<div class="t">' + T.esc(s.title) + (s.replaced ? ' <span class="tiny">(upravené)</span>' : '') + '</div>' +
            '<div class="d">' + T.esc(T.press(s.detail, paces)) + '</div>' +
            (log ? '<div class="p">' + T.nf(log.distKm, 2) + ' km · ' + T.fmtClock(log.durationSec) + ' · ' + T.fmtPaceKm(log.pace) + (log.avgHr ? ' · ' + log.avgHr + ' bpm' : '') + '</div>' : '') +
            '</button>';
        });
        weekHtml += '</div>';
      }
      weekHtml += '</div>';
    }
    const totalMinPerWeek = { cooper: '4×', '5k': '4×', half: '5×' }[plan] || '';
    return '<div class="chips mb14">' + Object.keys(RUN_PLANS).map((id) => '<button type="button" class="chip' + (id === plan ? ' on' : '') + '" data-plan="' + id + '">' + T.esc(RUN_PLANS[id].name) + '</button>').join('') + '</div>' +
      '<div class="card hero">' +
      '<div class="row between top"><div class="grow"><div class="eyebrow">' + T.esc(def.sub) + '</div><div style="font-size:19px;font-weight:600;margin-top:4px">' + T.esc(def.name) + '</div></div>' +
      '<button type="button" class="icon-btn sm plain" data-plan-set aria-label="Nastavenia plánu">' + T.icon('gear') + '</button></div>' +
      '<p class="sub" style="margin-top:8px">' + T.esc(def.goal) + '</p>' +
      '<div class="row between mt14"><span class="tiny">Týždeň ' + cw + ' z ' + def.weeksCount + '</span><span class="tiny">' + prog.done + '/' + prog.total + ' tréningov</span></div>' +
      '<div class="bar mt6"><i style="width:' + prog.pct.toFixed(0) + '%"></i></div>' +
      '<div class="row between mt14"><div><div class="tiny">Cieľ pretekov</div><div style="font-size:14px;font-weight:600;margin-top:2px">' + (race ? T.esc(T.dateShort(race)) + ' · ' + (T.diffDays(race, T.today()) >= 0 ? 'za ' + T.diffDays(race, T.today()) + ' dní' : 'prešlo') : '—') + '</div></div>' +
      '<button type="button" class="btn sm ghost" data-plan-race>' + T.icon('flag') + (race ? 'Zmeniť' : 'Nastaviť') + '</button></div>' +
      '</div>' +
      '<div class="section"><div class="section-head"><span class="h2">Týždne plánu</span><span class="tiny">' + (T.paces().ok ? 'tempa z: ' + T.paces().source : 'predvolené tempa — zapíš test') + '</span></div>' + weekHtml + '</div>';
  }

  function renderLogs() {
    const runs = runLogs().slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0)));
    const ts = tests().slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    let tHtml = '';
    ts.slice(0, 5).forEach((t) => {
      let line = '';
      if (t.kind === 'cooper12') {
        const v = t.distanceKm * 1000; const pace = 720 / t.distanceKm;
        line = Math.round(v) + ' m · ' + T.fmtPaceKm(pace) + ' · VO2max ' + T.nf((v - 504.9) / 44.73, 1);
      } else line = T.fmtClock(t.durationSec) + ' · ' + T.fmtPaceKm(t.durationSec / 5);
      tHtml += '<div class="item"><div class="lead">' + T.icon(t.kind === 'cooper12' ? 'timer' : 'run') + '</div><div class="main"><div class="title">' + (t.kind === 'cooper12' ? '12-minútový test' : 'Test 5 km') + '</div><div class="meta">' + line + '</div></div>' +
        '<div class="right"><div class="tiny nowrap">' + T.esc(T.dateShort(t.date)) + '</div><button type="button" class="linkish" data-test-del="' + T.esc(t.id) + '">Zmazať</button></div></div>';
    });
    let rHtml = '';
    runs.slice(0, 40).forEach((l) => {
      const pace = l.pace || (l.distKm > 0 ? Math.round(l.durationSec / l.distKm) : null);
      rHtml += '<button type="button" class="item tap" data-run="' + T.esc(l.id) + '"><div class="lead">' + T.icon(l.type === 'test' ? 'flag' : 'run') + '</div>' +
        '<div class="main"><div class="title">' + T.esc(l.title) + '</div><div class="meta">' + T.nf(l.distKm, 2) + ' km · ' + T.fmtClock(l.durationSec) + ' · ' + T.fmtPaceKm(pace) + (l.avgHr ? ' · ' + l.avgHr + ' bpm' : '') + (l.cadence ? ' · ' + l.cadence + ' spm' : '') + '</div></div>' +
        '<div class="tiny nowrap right">' + T.esc(T.dateShort(l.date)) + '</div></button>';
    });
    // 7-dňový súhrn
    const week = T.seriesRange(T.today(), 7);
    let wDist = 0, wSec = 0, wRuns = 0;
    runLogs().forEach((l) => { if (week.indexOf(l.date) >= 0) { wDist += l.distKm || 0; wSec += l.durationSec || 0; wRuns++; } });
    return '<div class="grid-3 mb14">' + T.stat('Behy / 7 dní', wRuns + '') + T.stat('Km / 7 dní', T.nf(wDist, 1)) + T.stat('Čas / 7 dní', T.fmtClock(wSec)) + '</div>' +
      '<div class="section-head"><span class="h2">Testy</span><button type="button" class="linkish" data-test-add>+ Pridať test</button></div>' +
      (tHtml ? '<div class="list">' + tHtml + '</div>' : T.empty('Žiadny test. Zapíš 12-minútový test alebo 5 km a tempa sa prepočítajú.')) +
      '<div class="section"><div class="section-head"><span class="h2">Zápisy behov</span><span class="tiny">' + runs.length + ' celkom</span></div>' +
      (rHtml ? '<div class="list">' + rHtml + '</div>' : T.empty('Žiadne behy. Pridaj ručne alebo splň tréning v pláne.')) + '</div>';
  }

  function renderPaces() {
    const p = T.paces();
    const rows = [
      ['p12', '12 min (Cooper)', 'tempo 12-minútového testu — vVO2max'],
      ['p5k', '5 km', 'rýchlostná vytrvalosť, test na 5 km'],
      ['pI', 'Intervaly (Z5)', '400–1000 m úseky, pauza 1:1 až 1:1,5'],
      ['pT', 'Prah (Z4)', 'tempové a prahové úseky 6–25 min'],
      ['pH', 'Polmaratón', 'cieľové tempo 21,1 km'],
      ['pE', 'Ľahko (Z2)', 'regeneračné a ľahké behy'],
      ['pL', 'Dlhý beh (Z2)', 'dlhé behy — rozprávanie musí byť možné']
    ];
    let html = '<div class="card">';
    rows.forEach(([k, name, desc]) => {
      html += '<div class="kv"><div><b>' + T.esc(name) + '</b><div class="tiny">' + T.esc(desc) + '</div></div><b class="num nowrap">' + T.fmtPace(p[k] - 5) + '–' + T.fmtPace(p[k] + 5) + '</b></div>';
    });
    html += '</div>';
    html += '<div class="card mt10"><div class="eyebrow">Predikcie z aktuálnych dat</div><div class="grid-2 mt10">' +
      T.stat('12 min', Math.round(p.predictCooper) + ' <small>m</small>') + T.stat('5 km', T.fmtClock(p.predict5k)) +
      T.stat('Polmaratón', T.fmtClock(p.predictHalf)) + T.stat('VO2max', T.nf(p.vo2max, 1) + ' <small>ml/kg/min</small>') + '</div>' +
      '<div class="tiny mt10">Zdroj: ' + T.esc(p.source) + (p.date ? ' · ' + T.esc(T.dateShort(p.date)) : '') + '</div></div>';
    const zs = T.zones();
    html += '<div class="card mt10"><div class="eyebrow">Tepové zóny (Karvonen, HRR)</div>' +
      zs.map((z) => '<div class="kv"><span>' + z.z + ' · ' + Math.round(z.plo * 100) + '–' + Math.round(z.phi * 100) + ' % HRR</span><b class="num">' + z.lo + '–' + z.hi + ' bpm</b></div>').join('') +
      '<div class="tiny mt6">HRmax ' + T.S.data.profile.hrMax + ' · HRrest ' + T.S.data.profile.hrRest + ' (zmeníš v Nastaveniach)</div></div>';
    return html + '<button type="button" class="btn primary block mt14" data-test-add>' + T.icon('timer') + 'Zapísať test / prepočítať tempa</button>';
  }

  T.screens.run = {
    render() {
      const body = tab === 'plan' ? renderPlan() : tab === 'logs' ? renderLogs() : renderPaces();
      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Vytrvalosť</div><div class="h1">Beh</div></div>' +
        '<button type="button" class="icon-btn" data-run-add aria-label="Pridať beh">' + T.icon('plus') + '</button></div>' +
        '<div class="tabs"><button type="button" class="' + (tab === 'plan' ? 'on' : '') + '" data-rtab="plan">Plán</button><button type="button" class="' + (tab === 'logs' ? 'on' : '') + '" data-rtab="logs">Zápisy</button><button type="button" class="' + (tab === 'paces' ? 'on' : '') + '" data-rtab="paces">Tempa</button></div>' +
        body + '</div>';
    },
    mount(root) {
      root.querySelectorAll('[data-rtab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.rtab; T.refresh(); }));
      root.querySelector('[data-run-add]').addEventListener('click', () => openRunLog(null, null));
      root.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => { T.S.data.running.active = b.dataset.plan; openWeek = null; T.save(); T.refresh(); }));
      const ps = root.querySelector('[data-plan-set]'); if (ps) ps.addEventListener('click', openPlanSettings);
      const pr = root.querySelector('[data-plan-race]');
      if (pr) pr.addEventListener('click', () => {
        const plan = T.S.data.running.active;
        T.openSheet({
          title: 'Cieľ pretekov / testu',
          body: '<div class="field"><label>Dátum cieľa</label><input class="input" id="rcDate" type="date" value="' + T.esc(T.S.data.running.raceDate || '') + '"></div><p class="hint mt6">Dátum sa zobrazí v kalendári ako míľnik. Nechaj prázdne pre odstránenie.</p>',
          actions: '<button type="button" class="btn ghost" data-cancel>Zrušiť</button><button type="button" class="btn primary" data-save>Uložiť</button>',
          onMount: (el, close) => {
            el.querySelector('[data-cancel]').addEventListener('click', close);
            el.querySelector('[data-save]').addEventListener('click', () => {
              const v = el.querySelector('#rcDate').value;
              T.S.data.running.raceDate = v || ''; T.S.data.running.racePlan = v ? plan : '';
              T.save(); close(); T.toast(v ? 'Cieľ nastavený na ' + T.dateShort(v) : 'Cieľ odstránený'); T.refresh();
            });
          }
        });
      });
      root.querySelectorAll('[data-week]').forEach((b) => b.addEventListener('click', () => { const w = +b.dataset.week; openWeek = openWeek === w ? -1 : w; T.refresh(); }));
      root.querySelectorAll('[data-sess]').forEach((b) => b.addEventListener('click', () => {
        const s = T.allSessions(T.S.data.running.active).find((x) => x.id === b.dataset.sess);
        if (s) openSessionSheet(s);
      }));
      const ta = root.querySelector('[data-test-add]'); if (ta) ta.addEventListener('click', openTestSheet);
      root.querySelectorAll('[data-test-del]').forEach((b) => b.addEventListener('click', () => {
        const arr = tests(); const i = arr.findIndex((x) => x.id === b.dataset.testDel);
        if (i < 0) return;
        const [removed] = arr.splice(i, 1); T.save(); T.refresh();
        T.toast('Test zmazaný', { actionLabel: 'Späť', onAction: () => { arr.push(removed); T.save(); T.refresh(); } });
      }));
      root.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => {
        const l = runLogs().find((x) => x.id === b.dataset.run);
        if (l) openRunDetail(l);
      }));
    }
  };
})();
