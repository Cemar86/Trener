/* Tréner – štart aplikácie, AI tool executors (function calling), kontext pre AI, zálohy, CSV. */
(function () {
  const T = window.T;
  T.version = '1.3.1';

  /* ---------------------------- Pomocné hľadanie ---------------------- */
  function norm(s) { return String(s || '').trim().toLowerCase(); }
  function findExercise(a) {
    const list = T.S.data.iso.exercises;
    if (a.id) { const hit = list.find((x) => x.id === a.id); if (hit) return hit; }
    const names = [a.exerciseName, a.exercise && a.exercise.name, a.name].filter(Boolean).map(norm);
    for (const n of names) {
      let hit = list.find((x) => norm(x.name) === n);
      if (hit) return hit;
      hit = list.find((x) => norm(x.name).indexOf(n) >= 0 || n.indexOf(norm(x.name)) >= 0);
      if (hit) return hit;
    }
    return null;
  }
  function findHabit(a) {
    const list = T.S.data.habits.items;
    if (a.id) { const hit = list.find((x) => x.id === a.id); if (hit) return hit; }
    const n = norm(a.name);
    if (!n) return null;
    let hit = list.find((x) => norm(x.name) === n);
    if (hit) return hit;
    return list.find((x) => norm(x.name).indexOf(n) >= 0 || n.indexOf(norm(x.name)) >= 0) || null;
  }
  function findPlanSession(a) {
    const plan = a.plan || T.S.data.running.active;
    const w = Number(a.week), d = Number(a.day);
    if (!w || d == null || isNaN(w) || isNaN(d)) return null;
    const s = T.sessionBase(plan, w, d);
    if (!s) return null;
    s.date = T.sessionDateOf(s);
    return s;
  }
  function ok(summary, data) { return { ok: true, summary, data: data || { ok: true, summary } }; }
  function err(summary) { return { ok: false, summary, data: { ok: false, error: summary } }; }
  function pacesObj() {
    const p = T.paces();
    const o = {};
    T.PACE_KEYS.forEach((k) => { o[k] = T.fmtPace(p[k]); });
    o.predictCooperM = p.predictCooper; o.predict5kSec = p.predict5k; o.predictHalfSec = p.predictHalf; o.vo2max = p.vo2max; o.source = p.source; o.date = p.date;
    return o;
  }

  /* --------------------- manage_isometric_workout --------------------- */
  function tIso(a) {
    const list = T.S.data.iso.exercises;
    const action = a.action;
    if (action === 'create_exercise') {
      const ex = a.exercise || {};
      if (!norm(ex.name) && !norm(a.name)) return err('Chýba názov cviku (exercise.name).');
      const obj = {
        id: T.uid('ex'), name: String(ex.name || a.name).trim().slice(0, 60), group: ex.group || 'Celé telo', note: ex.note || '',
        hold: T.clamp(Math.round(Number(ex.holdSec) || 45), 5, 300), sets: T.clamp(Math.round(Number(ex.sets) || 3), 1, 10),
        pause: T.clamp(Math.round(Number(ex.pauseSec != null ? ex.pauseSec : 20)), 0, 300), rest: T.clamp(Math.round(Number(ex.restSec != null ? ex.restSec : 45)), 0, 300),
        rpe: T.clamp(Math.round(Number(ex.rpe) || 7), 1, 10), order: list.length
      };
      list.push(obj); T.save();
      return ok('Cvik „' + obj.name + '“ pridaný: ' + obj.sets + '×' + obj.hold + ' s, pauza ' + obj.pause + ' s, oddych ' + obj.rest + ' s, RPE ' + obj.rpe + '.', { id: obj.id, exercise: obj });
    }
    if (action === 'update_exercise') {
      const ex = findExercise(a);
      if (!ex) return err('Cvik sa nenašiel. Skontroluj id alebo exerciseName.');
      const src = a.exercise || {};
      const changes = {};
      if (src.name != null) { ex.name = String(src.name).trim().slice(0, 60); changes.name = ex.name; }
      if (src.group != null) { ex.group = src.group; changes.group = ex.group; }
      if (src.note != null) { ex.note = String(src.note); changes.note = 'upravená'; }
      if (src.holdSec != null) { ex.hold = T.clamp(Math.round(Number(src.holdSec)), 5, 300); changes.holdSec = ex.hold; }
      if (src.sets != null) { ex.sets = T.clamp(Math.round(Number(src.sets)), 1, 10); changes.sets = ex.sets; }
      if (src.pauseSec != null) { ex.pause = T.clamp(Math.round(Number(src.pauseSec)), 0, 300); changes.pauseSec = ex.pause; }
      if (src.restSec != null) { ex.rest = T.clamp(Math.round(Number(src.restSec)), 0, 300); changes.restSec = ex.rest; }
      if (src.rpe != null) { ex.rpe = T.clamp(Math.round(Number(src.rpe)), 1, 10); changes.rpe = ex.rpe; }
      if (!Object.keys(changes).length) return err('Neboli zadané žiadne zmeny (exercise).');
      T.save();
      return ok('Cvik „' + ex.name + '“ upravený: ' + Object.keys(changes).map((k) => k + '=' + changes[k]).join(', ') + '.', { id: ex.id, changes });
    }
    if (action === 'delete_exercise') {
      const ex = findExercise(a);
      if (!ex) return err('Cvik sa nenašiel.');
      const i = list.indexOf(ex); list.splice(i, 1); list.forEach((x, idx) => { x.order = idx; });
      T.save();
      return ok('Cvik „' + ex.name + '“ zmazaný z knižnice (história zostala).', { id: ex.id });
    }
    if (action === 'reorder_exercises') {
      if (!Array.isArray(a.order)) return err('Chýba pole order (zoznam názvov alebo ID).');
      const resolved = [];
      a.order.forEach((key) => {
        const n = norm(key);
        const hit = list.find((x) => x.id === key || norm(x.name) === n) || list.find((x) => norm(x.name).indexOf(n) >= 0 && n) || null;
        if (hit && resolved.indexOf(hit) < 0) resolved.push(hit);
      });
      if (!resolved.length) return err('Žiadny z názvov v order sa nenašiel.');
      const rest = list.filter((x) => resolved.indexOf(x) < 0);
      const newList = resolved.concat(rest);
      newList.forEach((x, idx) => { x.order = idx; });
      T.S.data.iso.exercises = newList; T.save();
      return ok('Poradie cvikov: ' + newList.map((x) => x.name).join(' → ') + '.', { order: newList.map((x) => x.name) });
    }
    return err('Neznáma akcia pre manage_isometric_workout: ' + action);
  }

  /* ------------------------ manage_running_plan ----------------------- */
  function tRunPlan(a) {
    const r = T.S.data.running;
    const plan = a.plan || r.active;
    const def = T.planDef(plan);
    const action = a.action;
    if (!RUN_PLANS[plan]) return err('Neznámy plán „' + plan + '“. Použi cooper, 5k alebo half.');
    if (action === 'set_active_plan') {
      r.active = plan; T.save();
      return ok('Aktívny plán: ' + def.name + ' (týždeň ' + T.currentWeek(plan) + '/' + def.weeksCount + ').', { active: plan, week: T.currentWeek(plan) });
    }
    if (action === 'set_race_date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date || ''))) return err('Zadaj datum vo formáte YYYY-MM-DD.');
      r.raceDate = a.date; r.racePlan = plan; T.save();
      return ok('Cieľ pretekov pre plán ' + def.name + ': ' + T.dateShort(a.date) + ' (' + T.diffDays(a.date, T.today()) + ' dní).', { raceDate: a.date });
    }
    if (action === 'set_start_date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date || ''))) return err('Zadaj datum vo formáte YYYY-MM-DD.');
      r.startDates[plan] = T.mondayOf(a.date); T.save();
      return ok('Štart plánu ' + def.name + ' je ' + T.dateShort(r.startDates[plan]) + ' (pondelok 1. týždňa).', { start: r.startDates[plan] });
    }
    if (action === 'update_session' || action === 'move_session' || action === 'replace_session') {
      const s = findPlanSession({ plan, week: a.week, day: a.day });
      if (!s) return err('Na týždni ' + a.week + ', deň ' + a.day + ' (0=Po…6=Ne) nie je žiadny tréning v pláne ' + def.name + '.');
      const ov = Object.assign({}, r.overrides[s.id] || {});
      if (action === 'update_session') {
        if (a.title) ov.title = a.title;
        if (a.detail) ov.detail = a.detail;
        if (a.sessionType) ov.type = a.sessionType;
        if (a.paceKey !== undefined) ov.paceKey = a.paceKey || null;
        if (a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date)) ov.movedTo = a.date;
        if (Object.keys(ov).length === 0) return err('Zadaj aspoň jednu zmenu (title, detail, sessionType, paceKey, date).');
      } else if (action === 'move_session') {
        let target = null;
        if (a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date)) target = a.date;
        else if (a.toWeek != null && a.toDay != null) target = T.addDays(r.startDates[plan] || T.mondayOf(T.today()), (Number(a.toWeek) - 1) * 7 + Number(a.toDay));
        if (!target) return err('Zadaj date alebo toWeek + toDay.');
        ov.movedTo = target;
      } else {
        const rt = String(a.sessionType || 'recovery');
        let title = a.title || '', detail = a.detail || '', type = rt, paceKey = null;
        if (rt === 'rest') { title = title || 'Voľno (úprava plánu)'; detail = detail || 'Oddych a mobilita 10 min'; }
        else if (rt === 'treadmill' || rt === 'cross') {
          type = 'cross';
          const min = Math.round(Number(a.minutes) || 45), sp = Number(a.speedKmh) || 7, inc = Number(a.inclinePct) || 0;
          title = title || ('Chôdza na páse ' + min + ' min @ ' + T.nf(sp, 1) + ' km/h');
          detail = detail || ('Sklon ' + T.nf(inc, 1) + ' % — regeneračná chôdza namiesto: ' + s.title);
        } else if (rt === 'easy') { type = 'easy'; title = title || 'Ľahký beh'; detail = detail || '30 min @ {pE}'; paceKey = 'pE'; }
        else if (rt === 'recovery') { type = 'recovery'; title = title || 'Regeneračný výklus'; detail = detail || '20 min @ {pE} — veľmi ľahko'; paceKey = 'pE'; }
        else { title = title || (RUN_TYPE_LABEL[rt] || rt); detail = detail || s.detail; paceKey = a.paceKey || null; }
        ov.type = type; ov.title = title; ov.detail = detail; ov.paceKey = a.paceKey !== undefined ? (a.paceKey || null) : paceKey; ov.replaced = true;
      }
      r.overrides[s.id] = ov; T.save();
      const base = T.sessionBase(plan, s.week, s.day);
      const shown = Object.assign({}, s, ov);
      shown.date = T.sessionDateOf(base);
      return ok('Tréning „' + s.title + '“ (týždeň ' + s.week + ', ' + T.dayName(s.day) + ') je teraz „' + shown.title + '“ dňa ' + T.dateShort(shown.date) + ' — ' + T.press(shown.detail, T.paces()) + '.', { id: s.id, date: shown.date, type: shown.type, title: shown.title, detail: T.press(shown.detail, T.paces()) });
    }
    if (action === 'set_test_result') {
      const kind = a.testKind || 'cooper12';
      let t = null;
      if (kind === 'cooper12') {
        const km = Number(a.distanceKm) || (Number(a.distanceM) ? Number(a.distanceM) / 1000 : 0);
        if (!km || km < 0.8) return err('Pre cooper12 zadaj distanceKm (napr. 2.45).');
        t = T.addTest({ kind: 'cooper12', distanceKm: km, date: a.date || T.today() });
      } else if (kind === 'run5k') {
        const sec = Number(a.durationSec) || (Number(a.durationMin) ? Number(a.durationMin) * 60 : 0);
        if (!sec) return err('Pre run5k zadaj durationSec (napr. 1470) alebo durationMin.');
        t = T.addTest({ kind: 'run5k', durationSec: sec, date: a.date || T.today() });
        T.addRunLog({ date: a.date || T.today(), title: 'Test 5 km', type: 'test', distKm: 5, durationSec: sec, avgHr: a.avgHr, rpe: 9 });
      } else return err('testKind musí byť cooper12 alebo run5k.');
      if (!t) return err('Test sa nepodarilo uložiť — skontroluj hodnoty.');
      return ok('Test uložený. Nové tempa: 12 min ' + pacesObj().p12 + '/km, 5 km ' + pacesObj().p5k + '/km, intervaly ' + pacesObj().pI + '/km, prah ' + pacesObj().pT + '/km, polmaratón ' + pacesObj().pH + '/km, ľahko ' + pacesObj().pE + '/km.', { test: t, paces: pacesObj() });
    }
    if (action === 'reset_plan') {
      Object.keys(r.overrides).forEach((k) => { if (k.indexOf(plan + '-') === 0) delete r.overrides[k]; });
      Object.keys(r.done).forEach((k) => { if (k.indexOf(plan + '-') === 0) delete r.done[k]; });
      r.startDates[plan] = T.mondayOf(T.today()); T.save();
      return ok('Plán ' + def.name + ' bol resetovaný (začína tento týždeň). História behov zostala.', { reset: plan });
    }
    return err('Neznáma akcia pre manage_running_plan: ' + action);
  }

  /* --------------------- log_treadmill_or_workout --------------------- */
  function tLog(a) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(a.date || '')) ? a.date : T.today();
    const kind = a.kind;
    if (kind === 'treadmill') {
      const min = Math.round(Number(a.durationMin) || 0);
      if (min <= 0) return err('Zadaj durationMin (trvanie chôdze v minútach).');
      const speed = Number(a.speedKmh) || 6.5;
      const log = T.addTreadmillLog({ date, min, speed, incline: Number(a.inclinePct) || 0, dist: a.distanceKm, kcal: a.kcal, avgHr: a.avgHr, maxHr: a.maxHr, rpe: a.rpe || 5, note: a.note });
      T.calendarAutoDone('treadmill', date);
      return ok('Chôdza na páse zapísaná: ' + min + ' min @ ' + T.nf(speed, 1) + ' km/h, sklon ' + T.nf(Number(a.inclinePct) || 0, 1) + ' % → ' + T.nf(log.dist, 2) + ' km, ' + log.kcal + ' kcal, záťaž ' + Math.round(T.treadmillLoad(log)) + '.', { log });
    }
    if (kind === 'run' || kind === 'run_test') {
      const totalSec = a.durationMin != null ? (Number(a.durationMin) * 60 + (Number(a.durationSec) || 0)) : (Number(a.durationSec) || 0);
      const dist = Number(a.distanceKm) || 0;
      if (!dist || dist <= 0) return err('Zadaj distanceKm.');
      if (!totalSec || totalSec <= 0) return err('Zadaj durationMin alebo durationSec.');
      const s = (a.plan || a.week != null) ? findPlanSession(a) : null;
      const log = T.addRunLog({
        date: s ? s.date : date, title: s ? s.title : (a.note ? String(a.note).slice(0, 60) : 'Beh'), type: s ? s.type : (kind === 'run_test' ? 'test' : 'easy'),
        distKm: dist, durationSec: totalSec, avgHr: a.avgHr, maxHr: a.maxHr, cadence: a.cadence, elevationM: a.elevationM, rpe: a.rpe || 6, note: a.note || '',
        plan: s ? s.plan : null, sessionId: s ? s.id : null
      });
      if (kind === 'run_test' && dist >= 4.8 && dist <= 5.3) T.addTest({ kind: 'run5k', durationSec: totalSec, date: log.date });
      return ok('Beh zapísaný: ' + T.nf(log.distKm, 2) + ' km za ' + T.fmtClock(log.durationSec) + ' (tempo ' + T.fmtPaceKm(log.pace) + ', záťaž ' + Math.round(T.runLoad(log)) + ')' + (s ? ' — tréning „' + s.title + '“ označený ako splnený.' : '.'), { log, paceSecPerKm: log.pace });
    }
    if (kind === 'isometric') {
      const ex = findExercise(a) || null;
      const hold = Math.round(Number(a.holdSec) || (ex ? ex.hold : 0));
      const sets = T.clamp(Math.round(Number(a.sets) || (ex ? ex.sets : 1)), 1, 10);
      if (!hold) return err('Zadaj holdSec alebo exerciseName existujúceho cviku.');
      const name = ex ? ex.name : (a.exerciseName || a.name || 'Izometria');
      const sid = T.uid('iso');
      for (let i = 1; i <= sets; i++) {
        T.S.data.iso.history.push({ id: T.uid('ih'), date, ts: Date.now() + i, sessionId: sid, exerciseId: ex ? ex.id : null, name, set: i, sets, target: ex ? ex.hold : hold, actual: hold, rpe: T.clamp(Math.round(Number(a.rpe) || (ex ? ex.rpe : 7)), 1, 10), early: false });
      }
      T.S.data.calendar.status['iso:' + date] = 'done';
      T.save();
      return ok('Izometria zapísaná: ' + name + ' ' + sets + '×' + hold + ' s (RPE ' + (a.rpe || (ex ? ex.rpe : 7)) + ').', { sessionId: sid, exercise: name, sets, holdSec: hold });
    }
    if (kind === 'cooper_test') {
      const km = Number(a.distanceKm) || 0;
      if (km < 0.8) return err('Zadaj distanceKm (vzdialenosť za 12 minút, napr. 2.45).');
      const t = T.addTest({ kind: 'cooper12', distanceKm: km, date });
      const plan = T.S.data.running.active;
      const sess = T.allSessions(plan).find((s) => s.date === date && s.type === 'test') || null;
      T.addRunLog({ date, title: sess ? sess.title : 'Test 12 min', type: 'test', distKm: km, durationSec: 720, avgHr: a.avgHr, maxHr: a.maxHr, rpe: a.rpe || 9, note: a.note || '', plan: sess ? plan : null, sessionId: sess ? sess.id : null });
      const p = T.paces();
      return ok('12-minútový test: ' + Math.round(km * 1000) + ' m, tempo ' + T.fmtPaceKm(720 / km) + ', VO2max ' + T.nf(p.vo2max, 1) + '. Tempa prepočítané (5 km ' + pacesObj().p5k + '/km, intervaly ' + pacesObj().pI + '/km).', { test: t, paces: pacesObj() });
    }
    return err('Neznámy kind „' + kind + '“. Použi treadmill, run, isometric alebo cooper_test.');
  }

  /* --------------------------- manage_calendar ------------------------ */
  function tCal(a) {
    const action = a.action;
    if (action === 'add') {
      if (!a.title) return err('Chýba title udalosti.');
      const ev = T.addEvent({ date: /^\d{4}-\d{2}-\d{2}$/.test(String(a.date || '')) ? a.date : T.today(), time: a.time || '', title: String(a.title).slice(0, 80), module: a.module || 'other', note: a.note || '', status: a.status || 'planned' });
      return ok('Udalosť „' + ev.title + '“ pridaná na ' + T.dateShort(ev.date) + (ev.time ? ' o ' + ev.time : '') + '.', { event: ev });
    }
    if (!a.id) return err('Chýba id udalosti (z query_health_and_stats metric=calendar).');
    const ev = T.findEvent(a.id);
    if (!ev) return err('Udalosť s id „' + a.id + '“ sa nenašla.');
    if (action === 'update') {
      if (ev.virtual) {
        if (a.note != null) T.setEventNote(ev, a.note);
        if (a.status) T.setEventStatus(ev, a.status, true);
        T.save();
        return ok('U virtuálnej udalosti „' + ev.title + '“ sa dajú meniť len stav a poznámka (zmenené).', { id: ev.id, status: a.status || ev.status, note: a.note != null ? a.note : ev.note });
      }
      const m = T.S.data.calendar.events.find((e) => e.id === ev.id);
      if (!m) return err('Udalosť sa nenašla.');
      if (a.title) m.title = String(a.title).slice(0, 80);
      if (a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date)) m.date = a.date;
      if (a.time != null) m.time = a.time;
      if (a.module) m.module = a.module;
      if (a.status) m.status = a.status;
      if (a.note != null) m.note = a.note;
      T.save();
      return ok('Udalosť „' + m.title + '“ upravená (' + T.dateShort(m.date) + (m.time ? ' ' + m.time : '') + ', ' + m.status + ').', { event: m });
    }
    if (action === 'move') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date || ''))) return err('Pre move zadaj nový dátum v poli date (YYYY-MM-DD).');
      if (ev.session) {
        T.S.data.running.overrides[ev.session.id] = Object.assign({}, T.S.data.running.overrides[ev.session.id], { movedTo: a.date });
        T.save();
        return ok('Tréning „' + ev.title + '“ presunutý na ' + T.dateShort(a.date) + ' (v pláne aj kalendári).', { id: ev.id, date: a.date });
      }
      if (ev.virtual) {
        // virtuálnu udalosť (izometria/ míľnik) prevedieme: pôvodná sa vynechá, nová sa pridá ako manuálna
        T.setEventStatus(ev, 'skipped', true);
        const ne = T.addEvent({ date: a.date, time: a.time || ev.time, title: a.title || ev.title, module: ev.module, note: ev.note || '' });
        return ok('Tréning „' + ev.title + '“ presunutý na ' + T.dateShort(a.date) + ' (pôvodný termín označený ako vynechaný).', { id: ne.id, date: a.date, previousSkipped: ev.id });
      }
      const m = T.S.data.calendar.events.find((e) => e.id === ev.id);
      if (!m) return err('Udalosť sa nenašla.');
      m.date = a.date; T.save();
      return ok('Udalosť „' + m.title + '“ presunutá na ' + T.dateShort(a.date) + '.', { event: m });
    }
    if (action === 'delete') {
      if (ev.virtual) {
        T.setEventStatus(ev, 'skipped', true);
        return ok('Virtuálnu udalosť „' + ev.title + '“ nie je možné zmazať — bola označená ako vynechaná (status skipped).', { id: ev.id, status: 'skipped' });
      }
      T.deleteEvent(ev);
      return ok('Udalosť „' + ev.title + '“ zmazaná.', { id: ev.id });
    }
    if (action === 'set_status') {
      if (['planned', 'done', 'skipped'].indexOf(a.status) < 0) return err('status musí byť planned, done alebo skipped.');
      T.setEventStatus(ev, a.status, true);
      if (a.note != null) T.setEventNote(ev, a.note);
      T.save();
      return ok('Udalosť „' + ev.title + '“ (' + T.dateShort(ev.date) + ') je ' + ({ planned: 'plánovaná', done: 'splnená', skipped: 'vynechaná' })[a.status] + (a.note ? ' s poznámkou: ' + a.note : '') + '.', { id: ev.id, status: a.status });
    }
    return err('Neznáma akcia pre manage_calendar: ' + action);
  }

  /* ---------------------------- manage_habits ------------------------- */
  function tHabits(a) {
    const list = T.S.data.habits.items;
    const action = a.action;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(a.date || '')) ? a.date : T.today();
    if (action === 'create') {
      if (!norm(a.name)) return err('Chýba name návyku.');
      const type = a.type === 'count' ? 'count' : 'bool';
      const it = { id: T.uid('hb'), name: String(a.name).trim().slice(0, 60), icon: a.icon || (type === 'count' ? '💧' : '✅'), type, target: type === 'count' ? T.clamp(Math.round(Number(a.target) || 8), 1, 50) : 1, unit: type === 'count' ? (a.unit || '') : '' };
      list.push(it); T.save();
      return ok('Návyk „' + it.name + '“ pridaný (' + (it.type === 'count' ? 'cieľ ' + it.target + ' ' + it.unit : 'denne') + ').', { habit: it });
    }
    const h = findHabit(a);
    if (!h) return err('Návyk sa nenašiel' + (a.name ? ' („' + a.name + '“)' : '') + '. Skontroluj id alebo name (zoznam v kontexte).');
    if (action === 'update') {
      if (a.name) h.name = String(a.name).trim().slice(0, 60);
      if (a.icon) h.icon = a.icon;
      if (a.type) h.type = a.type === 'count' ? 'count' : 'bool';
      if (a.target != null) h.target = T.clamp(Math.round(Number(a.target) || 1), 1, 50);
      if (a.unit != null) h.unit = String(a.unit);
      if (h.type === 'bool') { h.target = 1; h.unit = ''; }
      T.save();
      return ok('Návyk „' + h.name + '“ upravený (' + (h.type === 'count' ? 'cieľ ' + h.target + ' ' + h.unit : 'denne') + ').', { habit: h });
    }
    if (action === 'delete') {
      const i = list.indexOf(h);
      if (i >= 0) list.splice(i, 1);
      Object.keys(T.S.data.habits.logs).forEach((d) => { if (T.S.data.habits.logs[d]) delete T.S.data.habits.logs[d][h.id]; });
      T.save();
      return ok('Návyk „' + h.name + '“ zmazaný aj s históriou.', { id: h.id });
    }
    if (action === 'check') { T.setHabit(date, h.id, h.type === 'count' ? h.target : 1); return ok('Návyk „' + h.name + '“ odškrtnutý na ' + T.dateShort(date) + '.', { date, value: h.type === 'count' ? h.target : 1 }); }
    if (action === 'uncheck') { T.setHabit(date, h.id, 0); return ok('Návyk „' + h.name + '“ zrušený na ' + T.dateShort(date) + '.', { date, value: 0 }); }
    if (action === 'set_count') {
      if (a.value == null) return err('Zadaj value (počet splnených jednotiek).');
      const v = Math.max(0, Math.round(Number(a.value)));
      if (h.type === 'count') T.setHabit(date, h.id, v);
      else T.setHabit(date, h.id, v > 0 ? 1 : 0);
      return ok('Návyk „' + h.name + '“ na ' + T.dateShort(date) + ': ' + v + (h.type === 'count' ? ' / ' + h.target + ' ' + h.unit : '') + '.', { date, value: v });
    }
    return err('Neznáma akcia pre manage_habits: ' + action);
  }

  /* ------------------------ query_health_and_stats -------------------- */
  function series(metric, from, to) {
    const out = [];
    let d = from, guard = 0;
    while (d <= to && guard < 400) { out.push({ date: d, v: metric(d) }); d = T.addDays(d, 1); guard++; }
    return out;
  }
  function statOf(vals) {
    const nums = vals.filter(T.isNum);
    if (!nums.length) return { n: 0 };
    return { n: nums.length, avg: T.round(nums.reduce((a, b) => a + b, 0) / nums.length, 2), min: T.round(Math.min.apply(null, nums), 2), max: T.round(Math.max.apply(null, nums), 2), first: T.round(nums[0], 2), last: T.round(nums[nums.length - 1], 2) };
  }
  function tQuery(a) {
    const metric = a.metric || 'overview';
    const to = /^\d{4}-\d{2}-\d{2}$/.test(String(a.to || '')) ? a.to : T.today();
    const from = /^\d{4}-\d{2}-\d{2}$/.test(String(a.from || '')) ? a.from : T.addDays(to, -29);
    const dates = T.seriesRange(to, Math.min(120, T.diffDays(to, from) + 1));
    const d = T.S.data;

    if (metric === 'overview') {
      const r = T.readiness(T.today());
      const ac = T.acwr(T.today());
      const h = T.hd(T.today()) || T.hd(T.addDays(T.today(), -1));
      const plan = d.running.active;
      const data = {
        dnes: T.today(), pripravenost: { score: r.score, label: r.label, zlozky: r.comps, chyba: r.missing },
        acwr: { ratio: T.round(ac.ratio, 2), status: ac.status, acute: Math.round(ac.acute), chronic: Math.round(ac.chronic) },
        zdravie: h || null, plan: { aktivny: plan, tyzden: T.currentWeek(plan), progress: T.planProgress(plan) },
        navyky: { dnesPct: T.habitPct(T.today()), polozky: d.habits.items.map((it) => ({ id: it.id, name: it.name, dnes: T.habitVal(T.today(), it.id), ciel: it.target, splnene: T.habitDone(T.today(), it) })) },
        izometria: { dnesSekundy: d.iso.history.filter((x) => x.date === T.today()).reduce((s, x) => s + x.actual, 0), cviky: d.iso.exercises.length },
        behy7: d.running.logs.filter((l) => T.diffDays(T.today(), l.date) < 7).length,
        tempa: pacesObj(),
        najblizsie: T.eventsRange(T.today(), T.addDays(T.today(), 7)).slice(0, 8).map((e) => ({ id: e.id, datum: e.date, cas: e.time, nazov: e.title, modul: e.module, stav: e.status }))
      };
      return ok('Prehľad: pripravenosť ' + (r.score == null ? 'bez merania' : r.score + '/100 (' + r.label + ')') + ', ACWR ' + T.nf(ac.ratio, 2) + ' (' + ac.status + '), návyky dnes ' + data.navyky.dnesPct + ' %, plán ' + RUN_PLANS[plan].name + ' (týždeň ' + data.plan.tyzden + ').', data);
    }
    if (metric === 'readiness') {
      const vals = dates.map((x) => { const r = T.readiness(x); return { date: x, score: r.score, label: r.label }; });
      const st = statOf(vals.map((v) => v.score));
      const today = T.readiness(T.today());
      return ok('Pripravenosť: dnes ' + (today.score == null ? 'bez merania' : today.score + '/100 (' + today.label + ')') + ', priemer ' + (st.avg == null ? '—' : T.nf(st.avg, 1)) + ', min ' + (st.min == null ? '—' : T.nf(st.min, 0)) + ', max ' + (st.max == null ? '—' : T.nf(st.max, 0)) + ' za ' + dates.length + ' dní.', { today, stats: st, zlozky: today.comps, chyba: today.missing, series: vals });
    }
    if (metric === 'acwr') {
      const cur = T.acwr(T.today());
      const hist = T.acwrHistory(10).map((x) => ({ date: x.date, acwr: x.ratio == null ? null : T.round(x.ratio, 2), tyzdennaZataz: Math.round(x.load) }));
      return ok('ACWR dnes ' + T.nf(cur.ratio, 2) + ' (' + cur.status + '), akútna záťaž ' + Math.round(cur.acute) + ', chronická týždenná ' + Math.round(cur.chronic) + '. Odporúčanie: ' + (cur.ratio > 1.5 ? 'znížiť objem o 30–50 %' : cur.ratio > 1.3 ? 'nepridávať objem' : cur.ratio < 0.8 && cur.hasData ? 'možno pridať ľahký objem' : 'udržiavať').replace('.', '') + '.', { current: cur, history: hist });
    }
    if (['hrv', 'rhr', 'vo2max', 'weight'].indexOf(metric) >= 0) {
      const vals = series((x) => { const h = T.hd(x); return h ? h[metric] : null; }, from, to);
      const st = statOf(vals.map((v) => v.v));
      const b = T.baseline(metric, T.addDays(to, 1), 28);
      const unit = { hrv: 'ms', rhr: 'bpm', vo2max: 'ml/kg/min', weight: 'kg' }[metric];
      return ok(metric.toUpperCase() + ': posledné ' + (st.last == null ? '—' : T.nf(st.last, 1) + ' ' + unit) + ', priemer ' + (st.avg == null ? '—' : T.nf(st.avg, 1)) + ', min ' + (st.min == null ? '—' : T.nf(st.min, 1)) + ', max ' + (st.max == null ? '—' : T.nf(st.max, 1)) + ', 28-dňový baseline ' + (b ? T.nf(b.avg, 1) : '—') + ' (' + st.n + ' dní s dátami).', { metric, unit, stats: st, baseline28: b ? T.round(b.avg, 2) : null, series: vals });
    }
    if (metric === 'sleep') {
      const vals = series((x) => { const h = T.hd(x); return h ? T.sleepHours(h) : null; }, from, to);
      const st = statOf(vals.map((v) => v.v));
      const parts = ['deep', 'rem', 'light', 'awake'].map((k) => { const nums = dates.map((x) => { const h = T.hd(x); return h && T.isNum(h[k]) ? h[k] : null; }).filter(T.isNum); return { cast: k, priemer: nums.length ? T.round(nums.reduce((s, v) => s + v, 0) / nums.length, 2) : null }; });
      return ok('Spánok: priemer ' + (st.avg == null ? '—' : T.nf(st.avg, 2) + ' h') + ', min ' + (st.min == null ? '—' : T.nf(st.min, 1)) + ' h, max ' + (st.max == null ? '—' : T.nf(st.max, 1)) + ' h; fázy (priemer): ' + parts.map((p) => p.cast + ' ' + (p.priemer == null ? '—' : T.nf(p.priemer, 2) + ' h')).join(', ') + '.', { stats: st, phases: parts, series: vals });
    }
    if (metric === 'iso') {
      const rows = d.iso.history.filter((x) => x.date >= from && x.date <= to);
      const totalSec = rows.reduce((s, x) => s + (x.actual || 0), 0);
      const sessions = new Set(rows.map((x) => x.sessionId || (x.date + '|' + x.exerciseId))).size;
      const okPct = rows.length ? Math.round(rows.filter((x) => x.actual >= x.target).length / rows.length * 100) : null;
      const byEx = {};
      rows.forEach((x) => {
        const k = x.exerciseId || x.name;
        if (!byEx[k]) byEx[k] = { name: x.name, sets: 0, totalActual: 0, totalTarget: 0, best: 0, rpeSum: 0 };
        const e = byEx[k]; e.sets++; e.totalActual += x.actual; e.totalTarget += x.target; e.best = Math.max(e.best, x.actual); e.rpeSum += x.rpe || 7;
      });
      const exercises = Object.keys(byEx).map((k) => { const e = byEx[k]; return { nazov: e.name, serie: e.sets, priemerVydrz: Math.round(e.totalActual / e.sets), cielPriemer: Math.round(e.totalTarget / e.sets), rekord: e.best, rpePriemer: T.round(e.rpeSum / e.sets, 1), uspesnostPct: Math.round(e.totalActual / e.totalTarget * 100) }; });
      const daily = series((x) => { const s = rows.filter((r) => r.date === x).reduce((acc, r) => acc + r.actual, 0); return s || null; }, from, to);
      return ok('Izometria ' + from + ' – ' + to + ': ' + sessions + ' tréningov, ' + rows.length + ' sérií, ' + T.fmtSecs(totalSec) + ' výdrže' + (okPct != null ? ', splnenie cieľa ' + okPct + ' %' : '') + '.', { sessions, sets: rows.length, totalSec, goalPct: okPct, byExercise: exercises, daily });
    }
    if (metric === 'running') {
      const logs = d.running.logs.filter((l) => l.date >= from && l.date <= to);
      const totKm = T.round(logs.reduce((s, l) => s + (l.distKm || 0), 0), 2);
      const totSec = logs.reduce((s, l) => s + (l.durationSec || 0), 0);
      const byType = {};
      logs.forEach((l) => { const k = l.type || 'easy'; if (!byType[k]) byType[k] = { bezov: 0, km: 0 }; byType[k].bezov++; byType[k].km = T.round(byType[k].km + (l.distKm || 0), 2); });
      const plan = a.plan || d.running.active;
      const tests = (d.running.tests || []).slice().sort((x, y) => (y.date > x.date ? 1 : -1)).slice(0, 5);
      return ok('Behy ' + from + ' – ' + to + ': ' + logs.length + ' behov, ' + T.nf(totKm, 1) + ' km, ' + T.fmtClock(totSec) + (logs.length ? ', priemerné tempo ' + T.fmtPaceKm(totSec / Math.max(0.1, totKm)) : '') + '. Plán ' + RUN_PLANS[plan].name + ': ' + T.planProgress(plan).done + '/' + T.planProgress(plan).total + ' hotových, aktuálne týždeň ' + T.currentWeek(plan) + '.', { runs: logs.length, totalKm: totKm, totalSec: totSec, byType, tests, paces: pacesObj(), plan: { id: plan, week: T.currentWeek(plan), progress: T.planProgress(plan) } });
    }
    if (metric === 'habits') {
      const items = d.habits.items;
      const rows = items.map((it) => {
        let okDays = 0, started = 0;
        dates.forEach((x) => { if (Object.keys(d.habits.logs).some((k) => k === x)) started++; if (T.habitDone(x, it)) okDays++; });
        const st = T.habitStreak(it);
        return { id: it.id, name: it.name, typ: it.type, ciel: it.target, uspesnostPct: started ? Math.round(okDays / started * 100) : null, seriaDni: st.current, rekordDni: st.longest, dnes: T.habitVal(T.today(), it.id), dnesSplnene: T.habitDone(T.today(), it) };
      });
      const pctSeries = dates.map((x) => ({ date: x, pct: Object.keys(d.habits.logs).some((k) => k === x) ? T.habitPct(x) : null }));
      const vals = pctSeries.map((p) => p.pct);
      const st = statOf(vals);
      return ok('Návyky ' + from + ' – ' + to + ': priemerná úspešnosť ' + (st.avg == null ? '—' : T.nf(st.avg, 1) + ' %') + ', dnes ' + T.habitPct(T.today()) + ' %. ' + rows.map((r) => r.name + ' ' + (r.uspesnostPct == null ? '—' : r.uspesnostPct + ' %') + ' (séria ' + r.seriaDni + ')').join(', ') + '.', { avgPct: st.avg, todayPct: T.habitPct(T.today()), habits: rows, series: pctSeries });
    }
    if (metric === 'plan') {
      const plan = a.plan || d.running.active;
      const def = T.planDef(plan);
      const cw = T.currentWeek(plan);
      const thisWeek = T.sessionsForWeek(plan, cw).map((s) => ({ id: s.id, datum: s.date, den: T.dayName(s.day), typ: s.type, nazov: s.title, detail: T.press(s.detail, T.paces()), tempo: s.paceKey ? pacesObj()[s.paceKey] : null, stav: T.sessionStatus(s) }));
      const upcoming = [];
      for (let i = 0; i <= 10 && upcoming.length < 8; i++) {
        const dt = T.addDays(T.today(), i);
        T.allSessions(plan).forEach((s) => { if (s.date === dt && s.type !== 'rest' && upcoming.length < 8) upcoming.push({ id: s.id, datum: s.date, typ: s.type, nazov: s.title, detail: T.press(s.detail, T.paces()), stav: T.sessionStatus(s) }); });
      }
      const all = T.allSessions(plan);
      return ok('Plán ' + def.name + ': týždeň ' + cw + '/' + def.weeksCount + ', ' + T.planProgress(plan).done + '/' + T.planProgress(plan).total + ' tréningov hotových' + (d.running.raceDate ? ', cieľ ' + T.dateShort(d.running.raceDate) + ' (za ' + T.diffDays(d.running.raceDate, T.today()) + ' dní)' : '') + '.', { plan, nazov: def.name, tyzden: cw, tyzdnov: def.weeksCount, start: d.running.startDates[plan], ciel: d.running.raceDate || null, progress: T.planProgress(plan), tentoTyzden: thisWeek, najblizsie: upcoming, upravy: Object.keys(d.running.overrides).filter((k) => k.indexOf(plan + '-') === 0).map((k) => ({ id: k, uprava: d.running.overrides[k] })) });
    }
    if (metric === 'calendar') {
      const evs = T.eventsRange(from, to).map((e) => ({ id: e.id, datum: e.date, cas: e.time, nazov: e.title, modul: e.module, stav: e.status, virtual: !!e.virtual, Poznamka: e.note || '' }));
      const counts = { planned: 0, done: 0, skipped: 0 };
      evs.forEach((e) => { counts[e.stav] = (counts[e.stav] || 0) + 1; });
      return ok('Kalendár ' + from + ' – ' + to + ': ' + evs.length + ' udalostí (' + counts.done + ' splnených, ' + counts.planned + ' plánovaných, ' + counts.skipped + ' vynechaných).', { events: evs.slice(0, 80), counts });
    }
    if (metric === 'workload') {
      const map = T.workloadMap();
      const daily = dates.map((x) => ({ date: x, load: Math.round(map[x] || 0) }));
      const ac = T.acwr(to);
      return ok('Záťaž ' + from + ' – ' + to + ': spolu ' + Math.round(daily.reduce((s, x) => s + x.load, 0)) + ' TRIMP, akútna 7-dňová ' + Math.round(ac.acute) + ', ACWR ' + T.nf(ac.ratio, 2) + ' (' + ac.status + ').', { daily, acwr: { ratio: T.round(ac.ratio, 2), status: ac.status, acute: Math.round(ac.acute), chronic: Math.round(ac.chronic) } });
    }
    if (metric === 'correlation') {
      const pairs = [];
      let habit = a.habitId ? findHabit({ id: a.habitId, name: a.habitId }) : null;
      const habits = habit ? [habit] : d.habits.items;
      const corrFor = (habitList) => habitList.map((it) => {
        const xs = [], ys = []; let withSum = 0, withN = 0, withoutSum = 0, withoutN = 0;
        dates.forEach((x) => {
          const r = T.readiness(x); if (!r.ok) return;
          const done = T.habitDone(x, it) ? 1 : 0;
          xs.push(done); ys.push(r.score);
          if (done) { withSum += r.score; withN++; } else { withoutSum += r.score; withoutN++; }
        });
        let rr = null;
        if (xs.length >= 5 && xs.some((v) => v === 1) && xs.some((v) => v === 0)) {
          const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length;
          let num = 0, dx = 0, dy = 0;
          xs.forEach((v, i) => { const aq = v - mx, bq = ys[i] - my; num += aq * bq; dx += aq * aq; dy += bq * bq; });
          rr = dx && dy ? T.round(num / Math.sqrt(dx * dy), 2) : null;
        }
        return { habit: it.name, dnesSplnene: T.habitDone(to, it), pripravenostPriSplneni: withN ? Math.round(withSum / withN) : null, pripravenostBez: withoutN ? Math.round(withoutSum / withoutN) : null, rozdielBodov: withN && withoutN ? Math.round(withSum / withN - withoutSum / withoutN) : null, pearsonR: rr, dni: xs.length };
      });
      // spánok / HRV vs pripravenosť
      const xs = [], ys = [];
      dates.forEach((x) => { const h = T.hd(x), r = T.readiness(x); if (h && r.ok && T.isNum(T.sleepHours(h))) { xs.push(T.sleepHours(h)); ys.push(r.score); } });
      let sleepR = null;
      if (xs.length >= 5) {
        const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length;
        let num = 0, dx = 0, dy = 0; xs.forEach((v, i) => { const aq = v - mx, bq = ys[i] - my; num += aq * bq; dx += aq * aq; dy += bq * bq; });
        sleepR = dx && dy ? T.round(num / Math.sqrt(dx * dy), 2) : null;
      }
      const data = { obdobie: { from, to }, navyky: corrFor(habits), spanokVsPripravenost: { pearsonR: sleepR, dni: xs.length } };
      const top = data.navyky.filter((x) => x.rozdielBodov != null).sort((x, y) => Math.abs(y.rozdielBodov) - Math.abs(x.rozdielBodov))[0];
      return ok('Korelácie ' + from + ' – ' + to + ':' + (top ? ' najsilnejší návyk „' + top.habit + '“ ' + (top.rozdielBodov >= 0 ? '+' : '') + top.rozdielBodov + ' b pripravenosti (r=' + (top.pearsonR == null ? '—' : T.nf(top.pearsonR, 2)) + '),' : '') + ' spánok vs pripravenosť r=' + (sleepR == null ? '—' : T.nf(sleepR, 2)) + '.', data);
    }
    return err('Neznáma metrika „' + metric + '“. Použi overview, readiness, acwr, hrv, rhr, sleep, vo2max, weight, iso, running, habits, plan, calendar, workload alebo correlation.');
  }

  T.executeTool = async (name, args) => {
    try {
      switch (name) {
        case 'manage_isometric_workout': return tIso(args || {});
        case 'manage_running_plan': return tRunPlan(args || {});
        case 'log_treadmill_or_workout': return tLog(args || {});
        case 'manage_calendar': return tCal(args || {});
        case 'manage_habits': return tHabits(args || {});
        case 'query_health_and_stats': return tQuery(args || {});
        default: return err('Neznámy nástroj „' + name + '“.');
      }
    } catch (e) {
      return err('Chyba pri vykonaní nástroja: ' + (e && e.message ? e.message : e));
    }
  };

  /* ------------------------- Kontext pre AI -------------------------- */
  T.buildContext = () => {
    const d = T.S.data;
    const r = T.readiness(T.today());
    const ac = T.acwr(T.today());
    const plan = d.running.active, def = T.planDef(plan), cw = T.currentWeek(plan);
    const p = T.paces();
    const q = (v, dec) => (v == null ? null : T.round(v, dec == null ? 1 : dec));
    const health7 = [];
    for (let i = 6; i >= 0; i--) {
      const dt = T.addDays(T.today(), -i); const h = T.hd(dt);
      if (h) health7.push({ date: dt, hrv: h.hrv, rhr: h.rhr, sleepH: q(T.sleepHours(h), 1), vo2max: h.vo2max, weight: h.weight, steps: h.steps, acwr: q(T.acwr(dt).ratio, 2) });
    }
    const lastIso = [];
    d.iso.history.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 6).forEach((h) => lastIso.push({ date: h.date, cvik: h.name, seria: h.set, ciel: h.target, actual: h.actual, rpe: h.rpe }));
    const lastRuns = d.running.logs.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5).map((l) => ({ date: l.date, nazov: l.title, typ: l.type, km: l.distKm, cas: T.fmtClock(l.durationSec), tempo: T.fmtPace(l.pace), priemTep: l.avgHr, rpe: l.rpe, plan: l.plan || null, sessionId: l.sessionId || null }));
    const lastTm = d.treadmill.logs.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3).map((l) => ({ date: l.date, min: l.min, kmh: l.speed, sklon: l.incline, km: l.dist, kcal: l.kcal, priemTep: l.avgHr }));
    const exercises = d.iso.exercises.map((e) => ({ id: e.id, nazov: e.name, skupina: e.group, vydrzS: e.hold, serie: e.sets, pauzaS: e.pause, oddychS: e.rest, rpe: e.rpe, poznamka: e.note ? e.note.slice(0, 140) : '' }));
    const habits = d.habits.items.map((it) => ({ id: it.id, nazov: it.name, typ: it.type, ciel: it.target, jednotka: it.unit || '', dnes: T.habitVal(T.today(), it.id), splneneDnes: T.habitDone(T.today(), it), seriaDni: T.habitStreak(it).current, uspesnost7: T.habitSuccess(it, 7), uspesnost30: T.habitSuccess(it, 30) }));
    const upcoming = T.eventsRange(T.today(), T.addDays(T.today(), 10)).slice(0, 14).map((e) => ({ id: e.id, datum: e.date, cas: e.time || '', nazov: e.title, modul: e.module, stav: e.status, virtual: !!e.virtual, poznamka: e.note || '' }));
    const currentWeek = T.sessionsForWeek(plan, cw).map((s) => ({ id: s.id, datum: s.date, den: T.dayName(s.day), typ: s.type, nazov: s.title, detail: T.press(s.detail, p), stav: T.sessionStatus(s) }));
    return {
      dnes: T.today(), cas: new Date().toTimeString().slice(0, 5),
      profil: { meno: d.profile.name || null, vek: new Date().getFullYear() - (d.profile.birthYear || 1990), vahaKg: d.profile.weight, vyskaCm: d.profile.height, pohlavie: d.profile.sex, hrMax: d.profile.hrMax, hrRest: d.profile.hrRest },
      pripravenost: r.ok ? { skore: r.score, stav: r.label, hrvMs: r.comps.hrv ? r.comps.hrv.value : null, hrvDeltaPct: r.comps.hrv ? r.comps.hrv.delta : null, kludovyTep: r.comps.rhr ? r.comps.rhr.value : null, spanokH: r.comps.sleep ? r.comps.sleep.value : null, chyba: r.missing } : { skore: null, chyba: r.missing },
      acwr: { ratio: q(ac.ratio, 2), stav: ac.status, akutna7d: Math.round(ac.acute), chronickaTyzden: Math.round(ac.chronic) },
      zdraviePoslednych7Dni: health7,
      bezeckyPlan: { aktivny: plan, nazov: def.name, tyzden: cw, tyzdnov: def.weeksCount, start: d.running.startDates[plan], cielDatum: d.running.raceDate || null, progress: T.planProgress(plan), tentoTyzden: currentWeek, poznamka: 'Dni: 0=pondelok … 6=nedeľa. Pre zmenu tréningu použi manage_running_plan s plan, week, day.' },
      tempa: pacesObj(),
      izometria: { cviky: exercises, dnesSekundy: d.iso.history.filter((x) => x.date === T.today()).reduce((s, x) => s + x.actual, 0), posledneSerie: lastIso },
      pas: { posledne: lastTm, dnes: d.treadmill.logs.filter((l) => l.date === T.today()).length },
      behy: { posledne: lastRuns, testy: (d.running.tests || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3), tyzdenKm: q(d.running.logs.filter((l) => T.diffDays(T.today(), l.date) < 7).reduce((s, l) => s + (l.distKm || 0), 0), 1) },
      navyky: { dnesPct: T.habitPct(T.today()), polozky: habits },
      najblizsieUdalosti: upcoming,
      poznamka: 'Všetky dáta sú lokálne v zariadení používateľa. Ak používateľ žiada zmenu, zavolaj správny nástroj; deštruktívne akcie (delete/reset/replace/move) vyžadujú potvrdenie. Po úspešnom zápise stručne potvrď výsledok.'
    };
  };

  /* ------------------------------ CSV ------------------------------- */
  function csv(rows) { return rows.map((r) => r.map((c) => { const s = c == null ? '' : String(c); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n') + '\n'; }
  T.isoCsv = () => {
    const rows = [['date', 'time', 'exercise', 'set', 'sets', 'target_s', 'actual_s', 'rpe', 'early']];
    T.S.data.iso.history.forEach((h) => { rows.push([h.date, h.ts ? new Date(h.ts).toTimeString().slice(0, 5) : '', h.name, h.set, h.sets, h.target, h.actual, h.rpe, h.early ? 1 : 0]); });
    return csv(rows);
  };
  T.runsCsv = () => {
    const rows = [['date', 'title', 'type', 'dist_km', 'time', 'pace_min_km', 'avg_hr', 'max_hr', 'cadence', 'elevation_m', 'rpe', 'trimp', 'plan', 'note']];
    T.S.data.running.logs.forEach((l) => { rows.push([l.date, l.title, l.type, l.distKm, T.fmtClock(l.durationSec), T.fmtPace(l.pace), l.avgHr, l.maxHr, l.cadence, l.elevationM, l.rpe, Math.round(T.runLoad(l)), l.plan || '', l.note || '']); });
    return csv(rows);
  };
  T.treadmillCsv = () => {
    const rows = [['date', 'min', 'speed_kmh', 'incline_pct', 'dist_km', 'kcal', 'avg_hr', 'max_hr', 'rpe', 'trimp', 'note']];
    T.S.data.treadmill.logs.forEach((l) => { rows.push([l.date, l.min, l.speed, l.incline, l.dist, l.kcal, l.avgHr, l.maxHr, l.rpe, Math.round(T.treadmillLoad(l)), l.note || '']); });
    return csv(rows);
  };
  T.habitsCsv = () => {
    const items = T.S.data.habits.items;
    const dates = Object.keys(T.S.data.habits.logs).sort();
    const rows = [['date'].concat(items.map((it) => it.name))];
    dates.forEach((dt) => rows.push([dt].concat(items.map((it) => T.habitVal(dt, it.id)))));
    return csv(rows);
  };

  /* -------------------------- Záloha / import ------------------------ */
  T.importBackup = (text) => {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'Súbor nie je platný JSON.' }; }
    if (!obj || typeof obj !== 'object' || (!obj.iso && !obj.habits && !obj.running && !obj.health)) return { ok: false, error: 'Toto nie je záloha Trénera (chýbajú moduly).' };
    T.S.data = T.mergeState(T.defaultState(), obj);
    T.ensure();
    T.save();
    return { ok: true };
  };
  T.mergeState = (base, over) => {
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const m = (b, o) => {
      if (o === undefined) return b;
      if (Array.isArray(o)) return o;
      if (isObj(b) && isObj(o)) { const out = {}; Object.keys(b).forEach((k) => { out[k] = m(b[k], o[k]); }); Object.keys(o).forEach((k) => { if (!(k in out)) out[k] = o[k]; }); return out; }
      return o === null ? b : o;
    };
    return m(base, over);
  };

  /* --------------------------- Ukážkové dáta ------------------------- */
  T.loadDemo = () => {
    const d = T.S.data;
    if (d.flags && d.flags.demoLoaded) { T.toast('Ukážkové dáta sú už načítané'); return; }
    const run = () => {
      T.demoHealth();
      d.running.logs = []; d.running.tests = []; d.running.done = {}; d.running.overrides = {};
      d.running.startDates[d.running.active] = T.mondayOf(T.addDays(T.today(), -21));
      d.iso.history = [];
      T.demoTraining();
      d.flags.demoLoaded = true;
      T.save();
      T.toast('Ukážkové dáta načítané · 45 dní', { duration: 4200 });
      T.refresh();
    };
    const hasAny = Object.keys(d.health.days).length || (d.running.logs || []).length || (d.iso.history || []).length;
    if (hasAny) {
      T.confirm({ title: 'Načítať ukážkové dáta?', text: 'Prepíšu sa zdravotné merania, izometrická história a bežecké zápisy ukážkovými dátami za 45 dní. Návyky sa doplnia, kalendár zostane.', confirmLabel: 'Načítať' }).then((ok2) => { if (ok2) run(); });
    } else run();
  };

  /* ------------------------------- Boot ------------------------------ */
  function boot() {
    T.load();
    document.querySelectorAll('#tabbar .tab').forEach((b) => b.addEventListener('click', () => T.go(b.dataset.tab)));
    const initial = (location.hash || '#/home').replace(/^#\/?/, '') || 'home';
    T.route = { name: T.screens[initial] ? initial : 'home', params: {} };
    T.render();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.addEventListener('updatefound', () => { /* nová verzia sa aktivuje pri ďalšom načítaní */ });
      }).catch(() => {});
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && T.route.name === 'home') { T._keepScroll = true; T.refresh(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
