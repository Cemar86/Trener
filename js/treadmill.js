/* Bežiaci pás – chôdza: šablóny, živý časovač, zápis a história. */
(function () {
  const T = window.T;
  const live = { on: false, startAt: 0, accum: 0, speed: 7.0, incline: 0 };

  function logs() { return T.S.data.treadmill.logs; }
  function elapsedMs() { return live.accum + (live.on ? Date.now() - live.startAt : 0); }
  function fmtElapsed(ms) { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); }

  T.addTreadmillLog = (d) => {
    const min = Math.round(T.num(d.min, 0) || 0), speed = T.num(d.speed, 6.5), incline = T.num(d.incline, 0);
    const est = T.treadmillEst(min, speed, incline);
    const log = {
      id: T.uid('tm'), date: d.date || T.today(), min, speed, incline,
      dist: T.num(d.dist, T.round(est.dist, 2)), kcal: Math.round(T.num(d.kcal, est.kcal)),
      avgHr: T.num(d.avgHr, null), maxHr: T.num(d.maxHr, null), rpe: T.clamp(Math.round(T.num(d.rpe, 5)), 1, 10),
      note: d.note || '', ts: Date.now()
    };
    logs().push(log);
    T.save();
    return log;
  };

  function openLogSheet(prefill, existing) {
    const p = Object.assign({ date: T.today(), min: 45, speed: 7.0, incline: 0, dist: '', kcal: '', avgHr: '', maxHr: '', rpe: 6, note: '' }, prefill || {});
    if (existing) Object.assign(p, existing);
    const est = T.treadmillEst(p.min, p.speed, p.incline);
    const body =
      '<div class="form-grid">' +
      '<div class="field"><label>Dátum</label><input class="input" id="tmDate" type="date" value="' + T.esc(p.date) + '"></div>' +
      '<div class="field"><label>Trvanie (min)</label><input class="input num" id="tmMin" type="number" inputmode="numeric" min="1" max="300" step="1" value="' + p.min + '"></div>' +
      '<div class="field"><label>Rýchlosť (km/h)</label><input class="input num" id="tmSpeed" type="number" inputmode="decimal" min="1" max="20" step="0.1" value="' + p.speed + '"></div>' +
      '<div class="field"><label>Sklon (%)</label><input class="input num" id="tmIncline" type="number" inputmode="decimal" min="0" max="30" step="0.5" value="' + p.incline + '"></div>' +
      '<div class="field"><label>Vzdialenosť (km)</label><input class="input num" id="tmDist" type="number" inputmode="decimal" min="0" step="0.01" value="' + (p.dist === '' ? T.round(est.dist, 2) : p.dist) + '"></div>' +
      '<div class="field"><label>Kalórie (kcal)</label><input class="input num" id="tmKcal" type="number" inputmode="numeric" min="0" step="1" value="' + (p.kcal === '' ? est.kcal : p.kcal) + '"></div>' +
      '<div class="field"><label>Priemerný tep (bpm)</label><input class="input num" id="tmAvg" type="number" inputmode="numeric" min="40" max="230" step="1" value="' + (p.avgHr === '' || p.avgHr == null ? '' : p.avgHr) + '" placeholder="—"></div>' +
      '<div class="field"><label>Maximálny tep (bpm)</label><input class="input num" id="tmMax" type="number" inputmode="numeric" min="40" max="240" step="1" value="' + (p.maxHr === '' || p.maxHr == null ? '' : p.maxHr) + '" placeholder="—"></div>' +
      '<div class="field span3"><label>Poznámka</label><textarea class="textarea" id="tmNote" maxlength="300" placeholder="Pocit, únava, hudba…">' + T.esc(p.note || '') + '</textarea></div>' +
      '</div>' +
      '<div class="hint" data-tm-hint></div>';
    T.openSheet({
      title: existing ? 'Upraviť chôdzu' : 'Zapísať chôdzu na páse',
      body,
      actions: (existing ? '<button type="button" class="btn danger" data-del>' + T.icon('trash') + 'Zmazať</button>' : '') +
        '<button type="button" class="btn primary" data-save>' + T.icon('check') + 'Uložiť</button>',
      onMount: (el, close) => {
        const q = (id) => el.querySelector('#' + id);
        const recalc = () => {
          const min = T.num(q('tmMin').value, 0), speed = T.num(q('tmSpeed').value, 0), inc = T.num(q('tmIncline').value, 0);
          const e = T.treadmillEst(min, speed, inc);
          q('tmDist').value = T.round(e.dist, 2);
          q('tmKcal').value = e.kcal;
          el.querySelector('[data-tm-hint]').textContent = min + ' min @ ' + T.nf(speed, 1) + ' km/h, sklon ' + T.nf(inc, 1) + ' % → ' + T.nf(e.dist, 2) + ' km · MET ' + T.nf(e.met, 1) + ' · ' + e.kcal + ' kcal';
        };
        ['tmMin', 'tmSpeed', 'tmIncline'].forEach((id) => q(id).addEventListener('input', recalc));
        recalc();
        el.querySelector('[data-save]').addEventListener('click', () => {
          const min = Math.round(T.num(q('tmMin').value, 0));
          if (min <= 0) { T.toast('Zadaj trvanie v minútach'); return; }
          const data = {
            date: q('tmDate').value || T.today(), min,
            speed: T.num(q('tmSpeed').value, 7), incline: T.num(q('tmIncline').value, 0),
            dist: T.num(q('tmDist').value, null), kcal: T.num(q('tmKcal').value, null),
            avgHr: T.num(q('tmAvg').value, null), maxHr: T.num(q('tmMax').value, null),
            note: q('tmNote').value.trim()
          };
          if (existing) {
            Object.assign(existing, data);
            T.save(); close(); T.toast('Chôdza upravená'); T.refresh();
          } else {
            T.addTreadmillLog(data); close(); T.toast('Chôdza zapísaná');
            T.calendarAutoDone('treadmill', data.date);
            T.refresh();
          }
        });
        const del = el.querySelector('[data-del]');
        if (del) del.addEventListener('click', () => {
          close();
          const arr = logs(); const i = arr.findIndex((x) => x.id === existing.id);
          if (i < 0) return;
          const [removed] = arr.splice(i, 1); T.save(); T.refresh();
          T.toast('Chôdza zmazaná', { actionLabel: 'Späť', onAction: () => { arr.push(removed); arr.sort((a, b) => (a.ts || 0) - (b.ts || 0)); T.save(); T.refresh(); } });
        });
      }
    });
  }

  T.treadmillQuickLog = (prefill) => openLogSheet(prefill || {});
  T.treadmillOpenLog = (existing) => openLogSheet(null, existing);

  function stats7() {
    const days = T.seriesRange(T.today(), 7);
    let n = 0, min = 0, dist = 0, kcal = 0;
    logs().forEach((l) => { if (days.indexOf(l.date) >= 0) { n++; min += l.min || 0; dist += l.dist || 0; kcal += l.kcal || 0; } });
    return { n, min, dist, kcal };
  }

  T.screens.treadmill = {
    render() {
      const s = stats7();
      const tpls = T.S.data.treadmill.templates;
      const est = T.treadmillEst(45, live.speed, live.incline);
      const hist = logs().slice().sort((a, b) => (b.date < a.date ? -1 : b.date > a.date ? 1 : (b.ts || 0) - (a.ts || 0)));
      let histHtml = '';
      if (!hist.length) histHtml = T.empty('Žiadne záznamy. Spusti časovač alebo použi šablónu.');
      else histHtml = '<div class="list">' + hist.slice(0, 30).map((l) => {
        const est2 = T.treadmillEst(l.min, l.speed, l.incline);
        return '<button type="button" class="item tap" data-tm-open="' + T.esc(l.id) + '"><div class="lead">' + T.icon('treadmill') + '</div>' +
          '<div class="main"><div class="title">' + l.min + ' min @ ' + T.nf(l.speed, 1) + ' km/h · sklon ' + T.nf(l.incline || 0, 1) + ' %</div>' +
          '<div class="meta">' + T.nf(l.dist != null ? l.dist : est2.dist, 2) + ' km · ' + Math.round(l.kcal != null ? l.kcal : est2.kcal) + ' kcal' +
          (l.avgHr ? ' · tep ' + l.avgHr + (l.maxHr ? '/' + l.maxHr : '') : '') + ' · záťaž ' + Math.round(T.treadmillLoad(l)) + '</div></div>' +
          '<div class="tiny nowrap right">' + T.esc(T.dateShort(l.date)) + '</div></button>';
      }).join('') + '</div>';

      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Kardio modul</div><div class="h1">Bežiaci pás</div></div>' +
        '<button type="button" class="icon-btn" data-tm-add aria-label="Pridať záznam">' + T.icon('plus') + '</button></div>' +

        '<div class="card hero live-timer">' +
        '<div class="eyebrow">' + (live.on ? 'Chôdza prebieha' : live.accum > 0 ? 'Pozastavené' : 'Živý časovač') + '</div>' +
        '<div class="t num" id="tmClock" style="margin-top:8px">' + fmtElapsed(elapsedMs()) + '</div>' +
        '<div class="est" id="tmEst">' + T.nf(live.speed, 1) + ' km/h · sklon ' + T.nf(live.incline, 1) + ' % · ' + T.nf(live.speed * Math.floor(elapsedMs() / 1000) / 3600, 2) + ' km · MET ' + T.nf(est.met, 1) + '</div>' +
        '<div class="row mt14" style="justify-content:center;gap:8px">' +
        '<div class="stepper"><button type="button" data-tm-dec="-0.1" aria-label="Menej">−</button><span class="val" id="tmSpeedVal">' + T.nf(live.speed, 1) + '</span><button type="button" data-tm-inc="0.1" aria-label="Viac">+</button></div>' +
        '<div class="stepper"><button type="button" data-tm-dec-incline="-0.5" aria-label="Menej sklonu">−</button><span class="val" id="tmInclineVal">' + T.nf(live.incline, 0) + '%</span><button type="button" data-tm-inc-incline="0.5" aria-label="Viac sklonu">+</button></div>' +
        '</div>' +
        '<div class="btn-row mt14">' +
        '<button type="button" class="btn ' + (live.on ? 'ghost' : 'primary') + '" data-tm-toggle>' + T.icon(live.on ? 'pause' : 'play') + (live.on ? 'Pozastaviť' : live.accum > 0 ? 'Pokračovať' : 'Štart') + '</button>' +
        (elapsedMs() > 0 || live.on ? '<button type="button" class="btn ghost" data-tm-stop>' + T.icon('check') + 'Uložiť</button>' : '') +
        '</div>' +
        '</div>' +

        '<div class="grid-3 mt10">' +
        T.stat('Týždeň', s.n + ' <small>chôdz</small>') + T.stat('Minúty', s.min + ' <small>min</small>') + T.stat('Kalórie', Math.round(s.kcal) + ' <small>kcal</small>', T.nf(s.dist, 1) + ' km') +
        '</div>' +

        '<div class="section"><div class="section-head"><span class="h2">Šablóny</span><span class="tiny">prednastavené</span></div>' +
        '<div class="chips">' + tpls.map((tp) => '<button type="button" class="chip" data-tm-tpl="' + T.esc(tp.id) + '">' + T.esc(tp.name) + ' · ' + tp.min + ' min @ ' + T.nf(tp.speed, 1) + '</button>').join('') + '</div></div>' +

        '<div class="section"><div class="section-head"><span class="h2">História</span><span class="tiny">' + hist.length + ' záznamov</span></div>' + histHtml + '</div>' +
        '</div>';
    },
    mount(root) {
      const upd = () => {
        const c = document.getElementById('tmClock');
        if (c) c.textContent = fmtElapsed(elapsedMs());
        const e = document.getElementById('tmEst');
        if (e) e.textContent = T.nf(live.speed, 1) + ' km/h · sklon ' + T.nf(live.incline, 1) + ' % · ' + T.nf(live.speed * Math.floor(elapsedMs() / 1000) / 3600, 2) + ' km · MET ' + T.nf(T.treadmillEst(1, live.speed, live.incline).met, 1);
      };
      const t = setInterval(upd, 500);
      T.timers.push(t);
      root.querySelector('[data-tm-add]').addEventListener('click', () => openLogSheet({ date: T.today(), speed: live.speed, incline: live.incline }));
      root.querySelector('[data-tm-toggle]').addEventListener('click', () => {
        if (live.on) { live.accum += Date.now() - live.startAt; live.on = false; }
        else { live.startAt = Date.now(); live.on = true; T.beep(880, 0.1, 0.15); }
        T.refresh();
      });
      const stop = root.querySelector('[data-tm-stop]');
      if (stop) stop.addEventListener('click', () => {
        const min = Math.max(1, Math.round(elapsedMs() / 60000));
        const pre = { date: T.today(), min, speed: live.speed, incline: live.incline };
        if (live.on) { live.accum += Date.now() - live.startAt; live.on = false; }
        live.accum = 0; live.startAt = 0;
        T.refresh();
        openLogSheet(pre);
      });
      root.querySelectorAll('[data-tm-dec]').forEach((b) => b.addEventListener('click', () => { live.speed = T.clamp(T.round(live.speed + parseFloat(b.dataset.tmDec), 1), 1, 15); T.refresh(); }));
      root.querySelectorAll('[data-tm-inc]').forEach((b) => b.addEventListener('click', () => { live.speed = T.clamp(T.round(live.speed + parseFloat(b.dataset.tmInc), 1), 1, 15); T.refresh(); }));
      root.querySelectorAll('[data-tm-dec-incline]').forEach((b) => b.addEventListener('click', () => { live.incline = T.clamp(T.round(live.incline + parseFloat(b.dataset.tmDecIncline), 1), 0, 20); T.refresh(); }));
      root.querySelectorAll('[data-tm-inc-incline]').forEach((b) => b.addEventListener('click', () => { live.incline = T.clamp(T.round(live.incline + parseFloat(b.dataset.tmIncIncline), 1), 0, 20); T.refresh(); }));
      root.querySelectorAll('[data-tm-tpl]').forEach((b) => b.addEventListener('click', () => {
        const tp = T.S.data.treadmill.templates.find((x) => x.id === b.dataset.tmTpl);
        if (tp) openLogSheet({ date: T.today(), min: tp.min, speed: tp.speed, incline: tp.incline });
      }));
      root.querySelectorAll('[data-tm-open]').forEach((b) => b.addEventListener('click', () => {
        const l = logs().find((x) => x.id === b.dataset.tmOpen);
        if (l) openLogSheet(null, l);
      }));
    }
  };
})();
