/* Plánovací kalendár – spája manuálne udalosti, izometriu (rozvrh), bežecký plán a míľniky. */
(function () {
  const T = window.T;
  let sel = T.today();
  let viewY = null, viewM = null;
  const MOD_LABEL = { iso: 'Izometria', treadmill: 'Pás', run: 'Beh', test: 'Test', race: 'Preteky', other: 'Iné' };
  const MOD_COLOR = { iso: 'var(--iso)', treadmill: 'var(--tread)', run: 'var(--run)', test: 'var(--run)', race: 'var(--run)', other: 'var(--cal)' };

  function manual() { return T.S.data.calendar.events; }
  function calStatus() { return T.S.data.calendar.status; }
  function calNotes() { return T.S.data.calendar.notes; }
  function isoActive(date) {
    const d = T.dow(date);
    return (T.S.data.settings.isoDays || []).indexOf(d) >= 0;
  }
  function runTime(s) {
    if (s.type === 'race') return '09:00';
    if (s.type === 'long') return '08:30';
    if (s.type === 'test') return '17:00';
    if (s.type === 'rest') return '10:00';
    return '17:30';
  }

  function buildVirtual(date) {
    const out = [];
    const r = T.S.data.running;
    // Izometria podľa rozvrhu
    if (isoActive(date)) {
      const id = 'iso:' + date;
      out.push({
        id, date, time: T.S.data.settings.isoTime || '18:00', title: 'Izometria – celý okruh', module: 'iso', virtual: true,
        sub: T.S.data.iso.exercises.length + ' cvikov · ' + T.S.data.iso.exercises.reduce((s, e) => s + e.sets, 0) + ' sérií',
        status: calStatus()[id] || ((T.S.data.iso.history || []).some((h) => h.date === date) ? 'done' : 'planned'), note: calNotes()[id] || ''
      });
    }
    // Aktívny bežecký plán
    const plan = r.active;
    const def = T.planDef(plan);
    for (let w = 1; w <= def.weeksCount; w++) {
      for (let d = 0; d < 7; d++) {
        const s = T.sessionBase(plan, w, d);
        if (!s) continue;
        if (T.sessionDateOf(s) !== date) continue;
        const id = 'run:' + s.id;
        const done = r.done[s.id];
        out.push({
          id, date, time: runTime(s), title: s.title, module: s.type === 'test' ? 'test' : s.type === 'race' ? 'race' : (s.type === 'cross' || s.type === 'recovery' ? 'treadmill' : 'run'),
          virtual: true, session: s, sub: RUN_PLAN_NAME(plan) + ' · ' + T.press(s.detail, T.paces()),
          status: done ? 'done' : (calStatus()[id] || 'planned'), note: calNotes()[id] || ''
        });
      }
    }
    // Míľnik: cieľ pretekov
    if (r.raceDate && r.raceDate === date) {
      out.push({ id: 'race', date, time: '09:00', title: 'Cieľ: ' + RUN_PLAN_NAME(r.racePlan || plan), module: 'race', virtual: true, sub: 'Pretekársky / testovací deň', status: calStatus()['race'] || 'planned', note: calNotes()['race'] || '' });
    }
    return out;
  }
  function RUN_PLAN_NAME(id) { return (RUN_PLANS[id] || {}).name || 'Beh'; }

  T.eventsFor = (date) => {
    const list = [];
    manual().forEach((e) => {
      if (e.date === date) list.push(Object.assign({ virtual: false }, e, { status: e.status || calStatus()[e.id] || 'planned', note: e.note != null ? e.note : (calNotes()[e.id] || '') }));
    });
    const virt = buildVirtual(date);
    // ak existuje manuálna udalosť s rovnakým názvom a modulom, potlač virtuálnu (napr. po presune)
    virt.forEach((v) => { if (!list.some((e) => e.virtual && e.id === v.id)) list.push(v); });
    list.sort((a, b) => String(a.time || '99:99').localeCompare(String(b.time || '99:99')));
    return list;
  };
  T.eventsRange = (from, to) => {
    let out = [];
    let d = from, guard = 0;
    while (d <= to && guard < 400) { out = out.concat(T.eventsFor(d)); d = T.addDays(d, 1); guard++; }
    return out;
  };
  T.findEvent = (id) => {
    const all = T.eventsRange(T.addDays(T.today(), -120), T.addDays(T.today(), 160));
    return all.find((e) => e.id === id) || null;
  };
  T.setEventStatus = (ev, status, silent) => {
    calStatus()[ev.id] = status;
    if (!ev.virtual) { const m = manual().find((e) => e.id === ev.id); if (m) m.status = status; }
    if (ev.session && ev.session.id) {
      if (status === 'done') { if (!T.S.data.running.done[ev.session.id]) T.S.data.running.done[ev.session.id] = 'manual'; }
      else if (T.S.data.running.done[ev.session.id] === 'manual') delete T.S.data.running.done[ev.session.id];
    }
    T.save();
    if (!silent) T.refresh();
  };
  T.setEventNote = (ev, note) => {
    calNotes()[ev.id] = note;
    if (!ev.virtual) { const m = manual().find((e) => e.id === ev.id); if (m) m.note = note; }
    T.save();
  };
  T.addEvent = (d) => {
    const ev = { id: T.uid('ev'), date: d.date || T.today(), time: d.time || '', title: d.title, module: d.module || 'other', status: d.status || 'planned', note: d.note || '', ts: Date.now() };
    manual().push(ev); T.save();
    return ev;
  };
  T.deleteEvent = (ev) => {
    const arr = manual(); const i = arr.findIndex((e) => e.id === ev.id);
    if (i < 0) return null;
    const [removed] = arr.splice(i, 1);
    T.save();
    return removed;
  };
  T.calendarAutoDone = (module, date) => {
    const ev = manual().find((e) => e.date === date && e.module === module && (e.status || 'planned') !== 'done');
    if (ev) { ev.status = 'done'; T.save(); }
  };

  T.startEvent = (ev) => {
    if (!ev) return;
    if (ev.module === 'iso') { T.IsoPlayer.start({}); return; }
    if (ev.module === 'treadmill') {
      if (T.treadmillQuickLog) T.treadmillQuickLog({ date: ev.date === T.today() ? T.today() : ev.date });
      else T.go('treadmill');
      return;
    }
    if (ev.session) { if (T.openRunSession) T.openRunSession(ev.session); else T.go('run'); return; }
    if (ev.module === 'run' || ev.module === 'test' || ev.module === 'race') { T.go('run'); return; }
    openEventSheet(ev);
  };

  /* --------------------------- Event sheet --------------------------- */
  function openEventSheet(ev, isNew) {
    const st = ev.status || 'planned';
    const canMove = !ev.virtual || !!ev.session;
    const body = '<div class="stack">' +
      '<div class="row wraprow"><span class="badge ' + (ev.module || 'other') + '">' + T.esc(MOD_LABEL[ev.module] || 'Iné') + '</span><span class="tiny">' + T.esc(T.dateLong(ev.date)) + (ev.time ? ' · ' + T.esc(ev.time) : '') + '</span></div>' +
      (ev.sub ? '<p class="sub">' + T.esc(ev.sub) + '</p>' : '') +
      (ev.virtual ? '<div class="quote"><b>Prepojené s modulom</b>' + (ev.module === 'iso' ? 'Tréning sa zapisuje do Izometrie. Zmena dátumu: vynechaj tento deň a pridaj manuálnu udalosť.' : 'Tréning sa upravuje v module Beh (plán).') + '</div>' : '') +
      '<div><div class="eyebrow mb10" style="margin-bottom:8px">Stav</div><div class="chips">' +
      [['planned', 'Plánované'], ['done', 'Splnené'], ['skipped', 'Vynechané']].map(([k, l]) => '<button type="button" class="chip' + (st === k ? ' on' : '') + '" data-ev-status="' + k + '">' + l + '</button>').join('') + '</div></div>' +
      '<div class="field"><label>Poznámka (únava, pocit…)</label><textarea class="textarea" id="evNote" maxlength="400" placeholder="Ako si sa cítil?">' + T.esc(ev.note || '') + '</textarea></div>' +
      (canMove ? '<div class="field"><label>Presunúť na iný deň</label><div class="row"><input class="input" id="evMove" type="date" value="' + T.esc(ev.date) + '"><button type="button" class="btn sm ghost" data-ev-move>Presunúť</button></div></div>' : '') +
      '</div>';
    const actions = (ev.virtual ? '' : '<button type="button" class="btn danger" data-ev-del>' + T.icon('trash') + 'Zmazať</button>') +
      '<button type="button" class="btn primary" data-ev-save>' + T.icon('check') + 'Uložiť' + '</button>';
    T.openSheet({
      title: isNew ? 'Nová udalosť' : (ev.virtual ? 'Detail tréningu' : 'Udalosť'),
      body, actions,
      onMount: (el, close) => {
        let status = st;
        el.querySelectorAll('[data-ev-status]').forEach((b) => b.addEventListener('click', () => {
          status = b.dataset.evStatus;
          el.querySelectorAll('[data-ev-status]').forEach((x) => x.classList.toggle('on', x === b));
        }));
        el.querySelector('[data-ev-save]').addEventListener('click', () => {
          const note = el.querySelector('#evNote').value.trim();
          if (isNew && !ev.virtual) {
            T.addEvent(Object.assign({}, ev, { status, note }));
          } else {
            T.setEventStatus(ev, status, true);
            T.setEventNote(ev, note);
          }
          T.save(); close(); T.toast(isNew ? 'Udalosť pridaná' : 'Uložené'); T.refresh();
        });
        const mv = el.querySelector('[data-ev-move]');
        if (mv) mv.addEventListener('click', () => {
          const nd = el.querySelector('#evMove').value;
          if (!nd || nd === ev.date) { T.toast('Vyber iný dátum'); return; }
          if (ev.session) {
            T.S.data.running.overrides[ev.session.id] = Object.assign({}, T.S.data.running.overrides[ev.session.id], { movedTo: nd });
            T.save(); close(); sel = nd; T.toast('Tréning presunutý na ' + T.dateShort(nd)); T.refresh();
          } else {
            const m = manual().find((e) => e.id === ev.id);
            if (m) { m.date = nd; T.save(); close(); sel = nd; T.toast('Udalosť presunutá na ' + T.dateShort(nd)); T.refresh(); }
          }
        });
        const del = el.querySelector('[data-ev-del]');
        if (del) del.addEventListener('click', () => {
          close();
          const removed = T.deleteEvent(ev);
          if (!removed) return;
          T.refresh();
          T.toast('Udalosť zmazaná', { actionLabel: 'Späť', onAction: () => { manual().push(removed); T.save(); T.refresh(); } });
        });
      }
    });
  }

  function openNewEvent(date) {
    const ev = { id: null, date: date || T.today(), time: '18:00', title: '', module: 'other', status: 'planned', note: '', virtual: false };
    const body = '<div class="form-grid">' +
      '<div class="field span3"><label>Názov</label><input class="input" id="neTitle" placeholder="napr. Strečing 15 min" maxlength="70"></div>' +
      '<div class="field"><label>Dátum</label><input class="input" id="neDate" type="date" value="' + T.esc(ev.date) + '"></div>' +
      '<div class="field"><label>Čas</label><input class="input" id="neTime" type="time" value="' + T.esc(ev.time) + '"></div>' +
      '<div class="field span3"><label>Modul</label><select class="input" id="neModule">' + Object.keys(MOD_LABEL).map((k) => '<option value="' + k + '">' + T.esc(MOD_LABEL[k]) + '</option>').join('') + '</select></div>' +
      '<div class="field span3"><label>Poznámka</label><textarea class="textarea" id="neNote" maxlength="300" placeholder="nepovinné"></textarea></div></div>';
    T.openSheet({
      title: 'Nová udalosť', body,
      actions: '<button type="button" class="btn ghost" data-cancel>Zrušiť</button><button type="button" class="btn primary" data-save>' + T.icon('check') + 'Pridať</button>',
      onMount: (el, close) => {
        el.querySelector('[data-cancel]').addEventListener('click', close);
        el.querySelector('[data-save]').addEventListener('click', () => {
          const title = el.querySelector('#neTitle').value.trim();
          if (!title) { T.toast('Zadaj názov udalosti'); return; }
          const date = el.querySelector('#neDate').value || T.today();
          T.addEvent({ date, time: el.querySelector('#neTime').value, title, module: el.querySelector('#neModule').value, note: el.querySelector('#neNote').value.trim() });
          sel = date; close(); T.toast('Udalosť pridaná'); T.refresh();
        });
      }
    });
  }

  function monthGrid(y, m) {
    const first = new Date(y, m, 1);
    const startDow = (first.getDay() + 6) % 7;
    const daysIn = new Date(y, m + 1, 0).getDate();
    const cells = [];
    const gridStart = new Date(y, m, 1 - startDow);
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const ds = T.ymd(d);
      const inMonth = d.getMonth() === m;
      const evs = T.eventsFor(ds);
      const dots = evs.slice(0, 4).map((e) => '<i style="background:' + (e.status === 'done' ? 'var(--good)' : e.status === 'skipped' ? 'rgba(238,247,249,.2)' : MOD_COLOR[e.module] || 'var(--cal)') + '"></i>').join('');
      cells.push('<button type="button" class="cal-cell' + (inMonth ? '' : ' out') + (ds === T.today() ? ' today' : '') + (ds === sel ? ' sel' : '') + '" data-cal-day="' + ds + '"><span>' + d.getDate() + '</span><span class="dots">' + dots + '</span></button>');
      if (i >= 34 && d.getMonth() !== m && d.getDay() === 0) break;
    }
    return '<div class="cal-grid mb10">' + ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'].map((d) => '<div class="cal-dow">' + d + '</div>').join('') + '</div><div class="cal-grid">' + cells.join('') + '</div>';
  }

  T.screens.calendar = {
    render() {
      const today = T.today();
      const sd = T.parseYmd(sel);
      if (viewY == null) { viewY = sd.getFullYear(); viewM = sd.getMonth(); }
      // ak je vybraný deň v inom mesiaci ako zobrazený, zosúlaď
      if (sd.getFullYear() !== viewY || sd.getMonth() !== viewM) {
        if (viewY === null) { viewY = sd.getFullYear(); viewM = sd.getMonth(); }
      }
      const evs = T.eventsFor(sel);
      let list = '';
      if (!evs.length) list = T.empty('Žiadne udalosti. Pridaj tréning alebo poznámku.');
      else {
        evs.forEach((e) => {
          list += '<button type="button" class="ev ' + (e.status || 'planned') + '" data-ev="' + T.esc(e.id) + '">' +
            '<span class="bar-c" style="background:' + (e.status === 'done' ? 'var(--good)' : e.status === 'skipped' ? 'rgba(238,247,249,.25)' : MOD_COLOR[e.module] || 'var(--cal)') + '"></span>' +
            '<span class="tm">' + T.esc(e.time || '—') + '</span>' +
            '<span class="main"><span class="tt">' + T.esc(e.title) + '</span><span class="no">' + T.esc((MOD_LABEL[e.module] || 'Iné') + (e.status === 'done' ? ' · splnené' : e.status === 'skipped' ? ' · vynechané' : '') + (e.note ? ' · ' + e.note : '')) + '</span></span>' +
            (e.virtual ? '' : '<span class="tiny">' + T.icon('edit') + '</span>') + '</button>';
        });
      }
      const week = T.seriesRange(today, 7);
      let wkCount = 0, wkDone = 0;
      week.forEach((d) => { T.eventsFor(d).forEach((e) => { if (e.module !== 'other') { wkCount++; if (e.status === 'done') wkDone++; } }); });
      const selIsToday = sel === today;
      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Jednotný plán</div><div class="h1">Kalendár</div></div>' +
        (selIsToday ? '' : '<button type="button" class="btn sm ghost" data-cal-today>Dnes</button>') +
        '<button type="button" class="icon-btn" data-cal-add aria-label="Pridať udalosť">' + T.icon('plus') + '</button></div>' +

        '<div class="card">' +
        '<div class="cal-nav"><button type="button" class="icon-btn sm plain" data-cal-prev aria-label="Predchádzajúci mesiac">' + T.icon('left') + '</button>' +
        '<div class="h2" style="text-transform:capitalize">' + T.esc(T.monthLabel(viewY, viewM)) + '</div>' +
        '<button type="button" class="icon-btn sm plain" data-cal-next aria-label="Nasledujúci mesiac">' + T.icon('right') + '</button></div>' +
        monthGrid(viewY, viewM) +
        '<div class="row between mt14"><span class="tiny">Tento týždeň: ' + wkDone + '/' + wkCount + ' splnené</span><span class="tiny">' + (selIsToday ? 'dnes' : T.dateShort(sel)) + '</span></div>' +
        '<div class="bar thin mt6"><i style="width:' + (wkCount ? Math.round(wkDone / wkCount * 100) : 0) + '%"></i></div>' +
        '</div>' +

        '<div class="section"><div class="section-head"><span class="h2">' + (selIsToday ? 'Dnes' : T.dateShort(sel)) + ' · ' + T.esc(T.dayName(T.dow(sel))) + '</span><button type="button" class="linkish" data-cal-add2>+ Pridať</button></div>' +
        '<div class="list">' + list + '</div></div>' +
        '<p class="hint mt14">Dotykom na udalosť zmeníš stav, pridáš poznámku o únave alebo ju presunieš. Bežecké tréningy sa presúvajú aj v pláne; izometria sa riadi rozvrhom v Nastaveniach.</p>' +
        '</div>';
    },
    mount(root) {
      root.querySelectorAll('[data-cal-day]').forEach((b) => b.addEventListener('click', () => {
        const ds = b.dataset.calDay; sel = ds;
        const d = T.parseYmd(ds); viewY = d.getFullYear(); viewM = d.getMonth();
        T.refresh();
      }));
      const prev = root.querySelector('[data-cal-prev]');
      if (prev) prev.addEventListener('click', () => { viewM--; if (viewM < 0) { viewM = 11; viewY--; } T.refresh(); });
      const next = root.querySelector('[data-cal-next]');
      if (next) next.addEventListener('click', () => { viewM++; if (viewM > 11) { viewM = 0; viewY++; } T.refresh(); });
      const td = root.querySelector('[data-cal-today]');
      if (td) td.addEventListener('click', () => { sel = T.today(); const d = T.parseYmd(sel); viewY = d.getFullYear(); viewM = d.getMonth(); T.refresh(); });
      root.querySelectorAll('[data-cal-add],[data-cal-add2]').forEach((b) => b.addEventListener('click', () => openNewEvent(sel)));
      root.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => {
        const e = T.findEvent(b.dataset.ev);
        if (e) openEventSheet(e, false);
      }));
    }
  };
})();
