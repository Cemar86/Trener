/* Zdravie – merania (Apple Health import), Readiness, ACWR, trendy, spánok, korelácie. */
(function () {
  const T = window.T;
  let chartTab = 'readiness';

  const CLS_COLOR = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)', dim: 'var(--dim)' };
  function daysObj() { return T.S.data.health.days; }
  function hasData() { return Object.keys(daysObj()).length > 0; }

  function pearson(xs, ys) {
    const n = xs.length;
    if (n < 4) return null;
    const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) { const a = xs[i] - mx, b = ys[i] - my; num += a * b; dx += a * a; dy += b * b; }
    if (dx === 0 || dy === 0) return null;
    return num / Math.sqrt(dx * dy);
  }
  function corr(aKey, bKey, days) {
    const xs = [], ys = [];
    for (let i = 0; i < days; i++) {
      const d = T.addDays(T.today(), -i);
      const h = T.hd(d); if (!h) continue;
      let a = aKey === 'sleep' ? T.sleepHours(h) : h[aKey];
      let b = bKey === 'readiness' ? (T.readiness(d).ok ? T.readiness(d).score : null) : bKey === 'iso' ? isoSec(d) : h[bKey];
      if (T.isNum(a) && T.isNum(b)) { xs.push(a); ys.push(b); }
    }
    return { r: pearson(xs, ys), n: xs.length };
  }
  function isoSec(d) { let s = 0; (T.S.data.iso.history || []).forEach((h) => { if (h.date === d) s += h.actual || 0; }); return s; }

  /* --------------------------- Meranie sheet -------------------------- */
  T.openHealthSheet = (date) => {
    const d = date || T.today();
    const h = T.hd(d) || {};
    const val = (k) => (h[k] == null ? '' : h[k]);
    const body =
      '<div class="form-grid">' +
      '<div class="field span3"><label>Dátum</label><input class="input" id="hhDate" type="date" value="' + T.esc(d) + '"></div>' +
      '<div class="field"><label>HRV (ms)</label><input class="input num" id="hhHrv" type="number" inputmode="numeric" min="5" max="250" value="' + val('hrv') + '" placeholder="52"></div>' +
      '<div class="field"><label>Kľudový tep (bpm)</label><input class="input num" id="hhRhr" type="number" inputmode="numeric" min="30" max="120" value="' + val('rhr') + '" placeholder="56"></div>' +
      '<div class="field"><label>Spánok (h)</label><input class="input num" id="hhSleep" type="number" inputmode="decimal" min="0" max="16" step="0.1" value="' + val('sleepH') + '" placeholder="7,4"></div>' +
      '<div class="field"><label>Hlboký spánok (h)</label><input class="input num" id="hhDeep" type="number" inputmode="decimal" min="0" max="6" step="0.1" value="' + val('deep') + '" placeholder="1,3"></div>' +
      '<div class="field"><label>REM spánok (h)</label><input class="input num" id="hhRem" type="number" inputmode="decimal" min="0" max="5" step="0.1" value="' + val('rem') + '" placeholder="1,6"></div>' +
      '<div class="field"><label>Ľahký spánok (h)</label><input class="input num" id="hhLight" type="number" inputmode="decimal" min="0" max="10" step="0.1" value="' + val('light') + '" placeholder="4,2"></div>' +
      '<div class="field"><label>Bdenie (h)</label><input class="input num" id="hhAwake" type="number" inputmode="decimal" min="0" max="4" step="0.1" value="' + val('awake') + '" placeholder="0,2"></div>' +
      '<div class="field"><label>VO2max (ml/kg/min)</label><input class="input num" id="hhVo2" type="number" inputmode="decimal" min="15" max="90" step="0.1" value="' + val('vo2max') + '" placeholder="44,0"></div>' +
      '<div class="field"><label>Hmotnosť (kg)</label><input class="input num" id="hhWeight" type="number" inputmode="decimal" min="30" max="250" step="0.1" value="' + val('weight') + '" placeholder="82,0"></div>' +
      '<div class="field"><label>Dychová frekvencia (/min)</label><input class="input num" id="hhResp" type="number" inputmode="decimal" min="6" max="30" step="0.5" value="' + val('resp') + '" placeholder="14,0"></div>' +
      '<div class="field"><label>SpO2 (%)</label><input class="input num" id="hhSpo2" type="number" inputmode="numeric" min="70" max="100" value="' + val('spo2') + '" placeholder="97"></div>' +
      '<div class="field"><label>HRR po 1 min (bpm)</label><input class="input num" id="hhHrr1" type="number" inputmode="numeric" min="0" max="80" value="' + val('hrr1') + '" placeholder="28"></div>' +
      '<div class="field"><label>HRR po 2 min (bpm)</label><input class="input num" id="hhHrr2" type="number" inputmode="numeric" min="0" max="100" value="' + val('hrr2') + '" placeholder="42"></div>' +
      '<div class="field"><label>Kroky</label><input class="input num" id="hhSteps" type="number" inputmode="numeric" min="0" max="80000" step="100" value="' + val('steps') + '" placeholder="8500"></div>' +
      '<div class="field"><label>Aktívne kcal</label><input class="input num" id="hhActive" type="number" inputmode="numeric" min="0" max="5000" step="10" value="' + val('activeKcal') + '" placeholder="650"></div>' +
      '<div class="field"><label>Bazálne kcal</label><input class="input num" id="hhBasal" type="number" inputmode="numeric" min="500" max="4000" step="10" value="' + val('basalKcal') + '" placeholder="1750"></div>' +
      '</div><p class="hint">Ak vyplníš fázy spánku a nie celkový čas, celkový čas sa dopočíta (deep + rem + light). Prázdne polia sa neukladajú.</p>';
    T.openSheet({
      title: 'Denné meranie', body,
      actions: '<button type="button" class="btn ghost" data-cancel>Zrušiť</button><button type="button" class="btn primary" data-save>' + T.icon('check') + 'Uložiť</button>',
      onMount: (el, close) => {
        el.querySelector('[data-cancel]').addEventListener('click', close);
        el.querySelector('[data-save]').addEventListener('click', () => {
          const dt = el.querySelector('#hhDate').value || T.today();
          const map = { hrv: 'hhHrv', rhr: 'hhRhr', sleepH: 'hhSleep', deep: 'hhDeep', rem: 'hhRem', light: 'hhLight', awake: 'hhAwake', vo2max: 'hhVo2', weight: 'hhWeight', resp: 'hhResp', spo2: 'hhSpo2', hrr1: 'hhHrr1', hrr2: 'hhHrr2', steps: 'hhSteps', activeKcal: 'hhActive', basalKcal: 'hhBasal' };
          const rec = Object.assign({}, daysObj()[dt] || {});
          let any = false;
          Object.keys(map).forEach((k) => {
            const v = T.num(el.querySelector('#' + map[k]).value, null);
            if (v != null && v !== '') { rec[k] = v; any = true; } else delete rec[k];
          });
          if (!T.isNum(rec.sleepH) && (T.isNum(rec.deep) || T.isNum(rec.rem) || T.isNum(rec.light))) {
            rec.sleepH = T.round((rec.deep || 0) + (rec.rem || 0) + (rec.light || 0), 2);
          }
          if (!any) { T.toast('Zadaj aspoň jednu hodnotu'); return; }
          daysObj()[dt] = rec;
          T.save(); close(); T.toast('Meranie uložené'); T.refresh();
        });
      }
    });
  };

  /* --------------------------- Import CSV/JSON ------------------------ */
  function parseCsvLine(line) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',' || c === ';') { out.push(cur.trim()); cur = ''; } else cur += c;
    }
    out.push(cur.trim());
    return out;
  }
  T.importHealth = (text, filename) => {
    let rows = [];
    const trimmed = String(text || '').trim();
    if (!trimmed) return { added: 0, error: 'Prázdny súbor' };
    if (trimmed[0] === '[' || trimmed[0] === '{') {
      try {
        const j = JSON.parse(trimmed);
        if (Array.isArray(j)) rows = j;
        else if (j && Array.isArray(j.days)) rows = j.days;
        else if (j && Array.isArray(j.health)) rows = j.health;
        else if (j && typeof j === 'object') {
          if (/^\d{4}-\d{2}-\d{2}$/.test(Object.keys(j)[0] || '')) Object.keys(j).forEach((k) => rows.push(Object.assign({ date: k }, j[k])));
          else if (j.data && Array.isArray(j.data)) rows = j.data;
        }
      } catch (e) { return { added: 0, error: 'Neplatný JSON: ' + e.message }; }
    } else {
      const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
      const head = parseCsvLine(lines[0]).map((s) => s.toLowerCase().replace(/\s+/g, ''));
      const alias = { date: 'date', datum: 'date', d: 'date', hrv: 'hrv', hrvms: 'hrv', rhr: 'rhr', rhrbpm: 'rhr', restinghr: 'rhr', kldovtep: 'rhr', sleep: 'sleepH', sleeph: 'sleepH', spnok: 'sleepH', deep: 'deep', rem: 'rem', light: 'light', awake: 'awake', vo2max: 'vo2max', vo2: 'vo2max', weight: 'weight', hmotnos: 'weight', resp: 'resp', respiratoryrate: 'resp', spo2: 'spo2', hrr1: 'hrr1', hrr2: 'hrr2', steps: 'steps', krok: 'steps', activekcal: 'activeKcal', active: 'activeKcal', basalkcal: 'basalKcal', basal: 'basalKcal' };
      const keys = head.map((hh) => alias[hh] || null);
      for (let i = 1; i < lines.length; i++) {
        const c = parseCsvLine(lines[i]); const o = {};
        keys.forEach((k, idx) => { if (k && c[idx] !== undefined && c[idx] !== '') o[k] = c[idx]; });
        if (o.date) rows.push(o);
      }
    }
    const out = { added: 0, error: null };
    rows.forEach((r) => {
      if (!r || !r.date) return;
      const dt = String(r.date).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) return;
      const rec = Object.assign({}, daysObj()[dt] || {});
      const nums = ['hrv', 'rhr', 'sleepH', 'deep', 'rem', 'light', 'awake', 'vo2max', 'weight', 'resp', 'spo2', 'hrr1', 'hrr2', 'steps', 'activeKcal', 'basalKcal'];
      const aliasIn = { sleep: 'sleepH', sleep_h: 'sleepH', resting_hr: 'rhr', restingHR: 'rhr', hrv_ms: 'hrv', spo2_pct: 'spo2', active_kcal: 'activeKcal', basal_kcal: 'basalKcal', vo2_max: 'vo2max', body_mass: 'weight' };
      nums.forEach((k) => {
        let v = r[k];
        if (v === undefined) { for (const a in aliasIn) { if (aliasIn[a] === k && r[a] !== undefined) { v = r[a]; break; } } }
        if (v !== undefined && v !== null && v !== '') { const n = T.num(v, null); if (n != null) rec[k] = n; }
      });
      if (!T.isNum(rec.sleepH) && (T.isNum(rec.deep) || T.isNum(rec.rem) || T.isNum(rec.light))) rec.sleepH = T.round((rec.deep || 0) + (rec.rem || 0) + (rec.light || 0), 2);
      daysObj()[dt] = rec; out.added++;
    });
    if (out.added) T.save();
    if (!out.added && !out.error) out.error = 'Nenašli sa žiadne platné záznamy (očakávam JSON pole dní alebo CSV s hlavičkou date,…).';
    return out;
  };

  /* ------------------------- Ukážkové dáta --------------------------- */
  T.demoHealth = () => {
    let seed = 20261223;
    const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const days = {};
    const today = T.today();
    for (let i = 44; i >= 0; i--) {
      const d = T.addDays(today, -i);
      const prog = (44 - i) / 44;
      const wd = T.dow(d);
      const hard = (i <= 40 && (wd === 1 || wd === 3 || wd === 5));
      const sleepH = T.round(7.4 - (hard ? 0.3 : 0) + (rnd() - 0.5) * 1.2, 1);
      const hrv = Math.round(52 + prog * 6 + (rnd() - 0.5) * 9 - (hard ? 3 : 0));
      const rhr = Math.round(57 - prog * 2 + (rnd() - 0.5) * 3 + (hard ? 2 : 0));
      const deep = T.round(sleepH * (0.17 + rnd() * 0.04), 1);
      const rem = T.round(sleepH * (0.21 + rnd() * 0.04), 1);
      const awake = T.round(0.1 + rnd() * 0.25, 1);
      const light = T.round(Math.max(0.5, sleepH - deep - rem - awake), 1);
      days[d] = {
        hrv, rhr, sleepH, deep, rem, light, awake,
        vo2max: T.round(42.5 + prog * 3.2 + (rnd() - 0.5) * 0.4, 1),
        weight: T.round(83.6 - prog * 1.7 + (rnd() - 0.5) * 0.3, 1),
        resp: T.round(14.2 + (rnd() - 0.5) * 0.8, 1), spo2: Math.round(97 + rnd() * 1),
        hrr1: Math.round(24 + prog * 6 + (rnd() - 0.5) * 3), hrr2: Math.round(38 + prog * 7 + (rnd() - 0.5) * 3),
        steps: Math.round(7000 + rnd() * 4500 + (hard ? 2500 : 0)), activeKcal: Math.round(520 + rnd() * 260 + (hard ? 220 : 0)),
        basalKcal: Math.round(1720 + rnd() * 60)
      };
    }
    T.S.data.health.days = days;
    return Object.keys(days).length;
  };

  T.demoTraining = () => {
    let seed = 777;
    const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const today = T.today();
    const r = T.S.data.running, iso = T.S.data.iso, tm = T.S.data.treadmill;
    // behy: 5 týždňov, 3-4 týždenne podľa plánu cooper
    const plan = r.active;
    for (let w = 1; w <= 4; w++) {
      for (let d = 0; d < 7; d++) {
        const s = T.sessionBase(plan, w, d);
        if (!s || s.type === 'rest') continue;
        const date = T.sessionDateOf(s);
        if (date > today || date < T.addDays(today, -31)) continue;
        const dist = s.type === 'long' ? 9 : s.type === 'easy' ? 4.6 : s.type === 'recovery' ? 2.8 : s.type === 'fartlek' ? 5.4 : s.type === 'tempo' ? 6 : s.type === 'test' ? 2.5 : 4.2;
        const pace = s.type === 'easy' || s.type === 'recovery' ? 6.35 : s.type === 'long' ? 6.5 : s.type === 'test' ? 4.55 : s.type === 'interval' ? 5.25 : 5.75;
        const dur = Math.round(dist * pace * 60 + 300 + rnd() * 120);
        T.addRunLog({ date, title: s.title, type: s.type, distKm: T.round(dist + (rnd() - 0.5) * 0.2, 2), durationSec: dur, avgHr: Math.round(s.type === 'easy' ? 132 : s.type === 'test' ? 172 : 158 + rnd() * 8), maxHr: Math.round(s.type === 'easy' ? 146 : 181), rpe: s.type === 'test' ? 9 : s.type === 'easy' ? 4 : 7, cadence: Math.round(174 + rnd() * 6), elevationM: Math.round(30 + rnd() * 50), note: '', plan, sessionId: s.id });
      }
    }
    // pás: 4 záznamy
    [3, 9, 16, 24].forEach((ago, i) => {
      const d = T.addDays(today, -ago);
      T.addTreadmillLog({ date: d, min: 45, speed: 7.0, incline: i % 2 ? 6 : 0, avgHr: 116 + i, maxHr: 128 + i, rpe: 4, note: i % 2 ? 'Chôdza do kopca' : 'Regenerácia' });
    });
    // izometria: 6 tréningov za posledné 3 týždne
    const exercises = iso.exercises;
    [20, 17, 13, 10, 6, 2].forEach((ago, k) => {
      const d = T.addDays(today, -ago);
      const prev = 1 + k * 0.04;
      exercises.slice(0, 5).forEach((ex) => {
        for (let st = 1; st <= ex.sets; st++) {
          const act = Math.round(ex.hold * (0.92 + rnd() * 0.16) * prev);
          iso.history.push({ id: T.uid('ih'), date: d, ts: Date.now() - ago * 86400000 + k * 1000 + st, sessionId: 'demo' + ago, exerciseId: ex.id, name: ex.name, set: st, sets: ex.sets, target: ex.hold, actual: act, rpe: T.clamp(Math.round(ex.rpe + (rnd() - 0.5) * 2), 1, 10) });
        }
      });
      T.S.data.calendar.status['iso:' + d] = 'done';
    });
    // návyky: 30 dní
    (T.S.data.habits.items || []).forEach((it) => {
      for (let i = 30; i >= 0; i--) {
        const d = T.addDays(today, -i);
        if (i === 0 && it.id === 'hb_water') { T.setHabit(d, it.id, 5); continue; }
        const p = it.type === 'count' ? 0.85 : (it.id === 'hb_sugar' ? 0.7 : 0.8);
        if (rnd() < p) T.setHabit(d, it.id, it.type === 'count' ? it.target : 1);
        else if (it.type === 'count' && rnd() < 0.5) T.setHabit(d, it.id, Math.floor(it.target * (0.4 + rnd() * 0.4)));
      }
    });
    // manuálna udalosť
    T.S.data.calendar.events.push({ id: T.uid('ev'), date: T.addDays(today, 1), time: '07:00', title: 'Ranná mobilita 10 min', module: 'other', status: 'planned', note: 'Ľahká rozcvička pred prácou', ts: Date.now() });
    T.save();
  };

  /* ------------------------------ Render ----------------------------- */
  function heroReadiness() {
    const r = T.readiness(T.today());
    if (!r.ok) {
      return '<div class="card hero"><div class="eyebrow">Index pripravenosti</div>' +
        '<div class="sub" style="margin-top:6px">Zatiaľ nemáš dnešné meranie (HRV, kľudový tep, spánok). Doplň ho ručne alebo importuj z Apple Health.</div>' +
        '<div class="btn-row mt14"><button type="button" class="btn primary" data-h-measure>' + T.icon('plus') + 'Zadať meranie</button>' +
        '<button type="button" class="btn ghost" data-h-demo>Ukážkové dáta</button></div>' +
        '<button type="button" class="file-btn btn ghost block mt10">' + T.icon('upload') + 'Import JSON / CSV<input type="file" accept=".json,.csv,text/csv,application/json" data-h-file></button>' +
        '<p class="hint mt10">PWA nemá priamy prístup k HealthKit. Dáta z Apple Watch dostaneš do appky cez iOS Skratku, ktorá zapíše JSON/CSV (formát je v docs/HEALTH_IMPORT.md).</p></div>';
    }
    const y = T.readiness(T.addDays(T.today(), -1));
    const delta = y.ok ? r.score - y.score : null;
    const cmp = (label, v, txt, score) => '<div class="kv"><span>' + T.esc(label) + '</span><b class="num">' + T.esc(v) + '</b></div>';
    let comps = '';
    if (r.comps.hrv) comps += '<div class="kv"><span>HRV</span><b>' + r.comps.hrv.value + ' ms <span class="tiny" style="color:' + (r.comps.hrv.delta >= 0 ? 'var(--good)' : 'var(--bad)') + '">' + (r.comps.hrv.delta >= 0 ? '+' : '') + r.comps.hrv.delta + ' %</span></b></div>';
    if (r.comps.rhr) comps += '<div class="kv"><span>Kľudový tep</span><b>' + r.comps.rhr.value + ' bpm <span class="tiny" style="color:' + (r.comps.rhr.delta <= 0 ? 'var(--good)' : 'var(--bad)') + '">' + (r.comps.rhr.delta > 0 ? '+' : '') + r.comps.rhr.delta + '</span></b></div>';
    if (r.comps.sleep) comps += '<div class="kv"><span>Spánok</span><b>' + T.nf(r.comps.sleep.value, 1) + ' h</b></div>';
    if (r.comps.load) comps += '<div class="kv"><span>ACWR</span><b>' + T.nf(r.comps.load.value, 2) + ' <span class="tiny">' + T.esc(r.comps.load.status) + '</span></b></div>';
    return '<div class="card hero"><div class="row top" style="gap:16px">' +
      T.gauge(r.score, 'pripravenosť', CLS_COLOR[r.cls]) +
      '<div class="grow"><div class="eyebrow">Pripravenosť</div><div style="font-size:16px;font-weight:600;margin-top:4px;line-height:1.3">' + T.esc(r.label) + '</div>' +
      (delta != null ? '<div class="tiny mt6">oproti včerajšku <b style="color:' + (delta >= 0 ? 'var(--good)' : 'var(--bad)') + '">' + (delta > 0 ? '+' : '') + delta + ' b</b></div>' : '') +
      '<div class="mt10">' + comps + '</div></div></div>' +
      (r.missing.length ? '<div class="hint mt10">Chýba: ' + T.esc(r.missing.join(', ')) + ' — skóre je prepočítané z dostupných zložiek.</div>' : '') +
      '<div class="btn-row mt14"><button type="button" class="btn sm ghost" data-h-measure>' + T.icon('edit') + 'Upraviť dnešné meranie</button></div>' +
      '</div>';
  }

  function acwrCard() {
    const a = T.acwr(T.today());
    const hist = T.acwrHistory(10);
    const vals = hist.map((h) => h.ratio);
    const color = a.cls === 'good' ? 'var(--good)' : a.cls === 'warn' ? 'var(--warn)' : a.cls === 'bad' ? 'var(--bad)' : 'var(--accent)';
    let maxR = 0.8;
    vals.forEach((v) => { if (v != null && v > maxR) maxR = v; });
    const chart = T.spark(vals, { color, yMin: 0, yMax: Math.max(1.8, T.round(maxR + 0.2, 1)), h: 96, xLabels: ['pred 10 t. ', 'teraz'] });
    return '<div class="card"><div class="card-title"><div class="h2">ACWR · pomer záťaže</div><span class="badge ' + (a.cls === 'good' ? 'done' : a.cls === 'warn' ? 'test' : a.cls === 'bad' ? 'health' : 'rest') + '">' + T.esc(a.status) + '</span></div>' +
      '<div class="row between top"><div><div class="big" style="font-size:34px">' + (a.hasData ? T.nf(a.ratio, 2) : '—') + '</div>' +
      '<div class="tiny mt6">7-dňová záťaž ' + Math.round(a.acute) + ' / priemer týždňa ' + Math.round(a.chronic) + ' TRIMP</div></div>' +
      '<div class="chips"><span class="chip sm">optimálne 0,8–1,3</span><span class="chip sm">riziko 1,3–1,5</span><span class="chip sm">vysoké &gt;1,5</span></div></div>' +
      '<div class="mt10">' + chart + '</div>' +
      '<div class="hint mt6">Akútna (7 dní) : chronická (28-dňová priemerná týždenná) záťaž z TRIMP. ' + (a.hasData ? '' : 'Zatiaľ nemáš tréningové záznamy.') + '</div></div>';
  }

  function todayMetrics() {
    const today = T.today();
    let h = T.hd(today), usedDate = today;
    if (!h) { for (let i = 1; i <= 3; i++) { h = T.hd(T.addDays(today, -i)); if (h) { usedDate = T.addDays(today, -i); break; } } }
    if (!h) return '';
    const items = [
      ['HRV', h.hrv ? h.hrv + ' ms' : null], ['Kľudový tep', h.rhr ? h.rhr + ' bpm' : null], ['Spánok', T.isNum(T.sleepHours(h)) ? T.nf(T.sleepHours(h), 1) + ' h' : null],
      ['Deep / REM', h.deep && h.rem ? T.nf(h.deep, 1) + ' / ' + T.nf(h.rem, 1) + ' h' : null],
      ['VO2max', h.vo2max ? T.nf(h.vo2max, 1) : null], ['Hmotnosť', h.weight ? T.nf(h.weight, 1) + ' kg' : null],
      ['SpO2', h.spo2 ? h.spo2 + ' %' : null], ['Dýchanie', h.resp ? T.nf(h.resp, 1) + ' /min' : null],
      ['HRR 1 min', h.hrr1 ? h.hrr1 + ' bpm' : null], ['HRR 2 min', h.hrr2 ? h.hrr2 + ' bpm' : null],
      ['Kroky', h.steps ? Math.round(h.steps).toLocaleString('sk-SK') : null], ['Kalórie', (h.activeKcal || h.basalKcal) ? (h.activeKcal ? Math.round(h.activeKcal) + ' / ' : '') + (h.basalKcal ? Math.round(h.basalKcal) : '–') + ' kcal' : null]
    ];
    let rows = '';
    items.forEach(([k, v]) => { if (v) rows += '<div class="kv"><span>' + T.esc(k) + '</span><b class="num">' + T.esc(v) + '</b></div>'; });
    return '<div class="section"><div class="section-head"><span class="h2">Posledné meranie' + (usedDate !== today ? ' · ' + T.dateShort(usedDate) : '') + '</span><span class="linkish" data-h-measure>Upraviť</span></div><div class="card"><div class="grid-2">' +
      items.filter(([, v]) => v).map(([k, v]) => T.stat(k, T.esc(v))).join('') + '</div>' +
      '<p class="hint mt10">Spánok: ' + T.esc(h ? ('celkom ' + T.nf(T.sleepHours(h) || 0, 1) + ' h' + (h.deep ? ' · hlboký ' + T.nf(h.deep, 1) + ' h' : '') + (h.rem ? ' · REM ' + T.nf(h.rem, 1) + ' h' : '') + (h.light ? ' · ľahký ' + T.nf(h.light, 1) + ' h' : '')) : '') + '</p></div></div>';
  }

  function chartSection() {
    const days30 = T.seriesRange(T.today(), 30);
    const days60 = T.seriesRange(T.today(), 60);
    const labels30 = [T.dateShort(days30[0]), T.dateShort(days30[days30.length - 1])];
    let html = '';
    if (chartTab === 'readiness') {
      const vals = days30.map((d) => { const r = T.readiness(d); return r.ok ? r.score : null; });
      const nums = vals.filter((v) => v != null);
      const avg = nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
      html = '<div class="row between mb10"><span class="tiny">30 dní · priemer ' + (avg == null ? '—' : avg + ' b') + '</span><span class="tiny">dnes ' + (nums.length ? nums[nums.length - 1] + ' b' : '—') + '</span></div>' +
        T.spark(vals, { yMin: 0, yMax: 100, yLabels: true, xLabels: labels30, h: 120 });
    } else if (chartTab === 'hrv') {
      const hrv = days30.map((d) => { const h = T.hd(d); return h && T.isNum(h.hrv) ? h.hrv : null; });
      const rhr = days30.map((d) => { const h = T.hd(d); return h && T.isNum(h.rhr) ? h.rhr : null; });
      html = '<div class="tiny mb10">HRV (ms) · zelená = priemer 30 dní</div>' + T.spark(hrv, { xLabels: labels30, h: 110, color: 'var(--good)' }) +
        '<div class="tiny mt14 mb10">Kľudový tep (bpm) · nižšie = lepšie</div>' + T.spark(rhr, { xLabels: labels30, h: 90, color: 'var(--health)' });
    } else if (chartTab === 'sleep') {
      const days = T.seriesRange(T.today(), 14);
      const vals = days.map((d) => { const h = T.hd(d); return h ? T.sleepHours(h) : null; });
      const maxV = Math.max(9, ...vals.map((v) => v || 0));
      html = '<div class="tiny mb10">Spánok (h) za posledných 14 dní · cieľ 7,5–9 h</div><div style="display:flex;align-items:flex-end;gap:4px;height:100px">' +
        vals.map((v, i) => {
          const pct = v ? Math.min(100, v / maxV * 100) : 2;
          const hh = T.hd(days[i]) || {};
          const col = v >= 7.5 ? 'linear-gradient(180deg,#9ff0cf,rgba(159,240,207,.35))' : v >= 6.5 ? 'linear-gradient(180deg,#ffd48a,rgba(255,212,138,.3))' : 'linear-gradient(180deg,#ff9d9d,rgba(255,157,157,.3))';
          return '<div style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end" title="' + days[i] + ' · ' + (v ? T.nf(v, 1) + ' h' : '—') + (hh.deep ? ' · deep ' + T.nf(hh.deep, 1) + ' h' : '') + '"><div style="height:' + pct + '%;border-radius:4px 4px 2px 2px;background:' + (v ? col : 'rgba(238,247,249,.1)') + '"></div></div>';
        }).join('') + '</div><div class="row between mt6"><span class="tiny">' + T.dateShort(days[0]) + '</span><span class="tiny">' + T.dateShort(days[days.length - 1]) + '</span></div>';
    } else if (chartTab === 'vo2max') {
      const vals = days60.map((d) => { const h = T.hd(d); return h && T.isNum(h.vo2max) ? h.vo2max : null; });
      html = '<div class="tiny mb10">VO2max (ml/kg/min) · 60 dní</div>' + T.spark(vals, { xLabels: [T.dateShort(days60[0]), T.dateShort(days60[days60.length - 1])], h: 110, color: 'var(--run)', yLabels: true, fmt: (v) => T.nf(v, 1) });
    } else {
      const vals = days60.map((d) => { const h = T.hd(d); return h && T.isNum(h.weight) ? h.weight : null; });
      html = '<div class="tiny mb10">Telesná hmotnosť (kg) · 60 dní</div>' + T.spark(vals, { xLabels: [T.dateShort(days60[0]), T.dateShort(days60[days60.length - 1])], h: 110, color: 'var(--cal)', yLabels: true, fmt: (v) => T.nf(v, 1) });
    }
    const tabs = [['readiness', 'Pripravenosť'], ['hrv', 'HRV & tep'], ['sleep', 'Spánok'], ['vo2max', 'VO2max'], ['weight', 'Hmotnosť']];
    return '<div class="card"><div class="chips mb14">' + tabs.map(([k, l]) => '<button type="button" class="chip sm' + (chartTab === k ? ' on' : '') + '" data-chart="' + k + '">' + l + '</button>').join('') + '</div>' + html + '</div>';
  }

  function corrSection() {
    const rows = [];
    const s = corr('sleep', 'readiness', 60);
    if (s.r != null) rows.push(['Spánok ↔ pripravenosť', s.r, s.n]);
    const hv = corr('hrv', 'readiness', 60);
    if (hv.r != null) rows.push(['HRV ↔ pripravenosť', hv.r, hv.n]);
    const hb = T.habitReadinessCorr ? T.habitReadinessCorr(60) : [];
    let html = '';
    rows.forEach(([name, r, n]) => {
      html += '<div class="kv"><span>' + T.esc(name) + ' <span class="tiny">n=' + n + '</span></span><b>' + (r > 0 ? '+' : '') + T.nf(r, 2) + '</b></div>';
    });
    hb.slice(0, 4).forEach((c) => { html += '<div class="kv"><span>' + T.esc(c.icon + ' ' + c.name) + ' ↔ pripravenosť</span><b style="color:' + (c.diff >= 0 ? 'var(--good)' : 'var(--bad)') + '">' + (c.diff > 0 ? '+' : '') + c.diff + ' b</b></div>'; });
    if (!html) html = '<div class="hint">Na korelácie treba viac dní meraní a tréningov (aspoň 10).</div>';
    return '<div class="section"><div class="section-head"><span class="h2">Trendy a korelácie</span><span class="tiny">60 dní</span></div>' +
      '<div class="card">' + html + '<div class="hint mt10">Pearsonovo r (—1 až +1). Silnejšie ako ±0,5 je výrazný vzťah, ale korelácia neznamená príčinu.</div></div>' +
      '<div class="card mt10"><div class="eyebrow">Vplyv na výkon</div>' +
      (function () {
        const iso = corr('sleep', 'iso', 60);
        const hrvIso = corr('hrv', 'iso', 60);
        let out = '';
        if (iso.r != null) out += '<div class="kv"><span>Spánok ↔ výdrž v izometrii</span><b>' + (iso.r > 0 ? '+' : '') + T.nf(iso.r, 2) + '</b></div>';
        if (hrvIso.r != null) out += '<div class="kv"><span>HRV ↔ výdrž v izometrii</span><b>' + (hrvIso.r > 0 ? '+' : '') + T.nf(hrvIso.r, 2) + '</b></div>';
        return out || '<div class="hint">Zatiaľ málo spoločných dní s izometriou. Po pár tréningoch sa tu ukáže vzťah spánku/HRV a výdrže.</div>';
      })() + '</div></div>';
  }

  T.screens.health = {
    render() {
      const data = hasData();
      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Apple Watch · Health</div><div class="h1">Zdravie</div></div>' +
        '<button type="button" class="icon-btn" data-h-measure aria-label="Zadať meranie">' + T.icon('plus') + '</button></div>' +
        heroReadiness() +
        (data ? acwrCard() + todayMetrics() +
          '<div class="section"><div class="section-head"><span class="h2">Trendy</span><span class="tiny">klik = prepni metriku</span></div>' + chartSection() + '</div>' +
          corrSection() +
          '<div class="section"><div class="section-head"><span class="h2">Dáta</span><span class="tiny">' + Object.keys(daysObj()).length + ' dní</span></div>' +
          '<div class="btn-row">' +
          '<button type="button" class="file-btn btn ghost sm">' + T.icon('upload') + 'Import JSON/CSV<input type="file" accept=".json,.csv,text/csv,application/json" data-h-file></button>' +
          '<button type="button" class="btn ghost sm" data-h-export>' + T.icon('download') + 'Export zdravia</button>' +
          '<button type="button" class="btn ghost sm" data-h-clear>' + T.icon('trash') + 'Vymazať</button></div>' +
          '<p class="hint mt10">Import podporuje JSON pole dní alebo CSV s hlavičkou date,hrv,rhr,sleep,deep,rem,light,vo2max,weight,steps,active,resp,spo2,hrr1,hrr2. Rovnaký deň sa prepíše novými hodnotami.</p></div>'
          : '<div class="section"><div class="sec-head"></div><div class="card"><div class="eyebrow">Ako dostať dáta z Apple Watch</div><p class="sub mt6" style="margin-top:6px">1. V appke Skratky (iOS) vytvor skratku, ktorá vezme vzorky Health (HRV, kľudový tep, spánok, VO2max, hmotnosť, kroky) a zapíše ich ako JSON do súboru.</p><p class="sub mt6">2. Súbor otvor v Trénerovi cez Import. Formát: <code>[{"date":"2026-12-23","hrv":52,"rhr":55,"sleep":7.4}]</code></p><p class="sub mt6">3. Alebo klikni na „Ukážkové dáta“ a preskúmaj analytiku naplno.</p></div></div>') +
        '</div>';
    },
    mount(root) {
      root.querySelectorAll('[data-h-measure]').forEach((b) => b.addEventListener('click', () => T.openHealthSheet(T.today())));
      root.querySelectorAll('[data-h-demo]').forEach((b) => b.addEventListener('click', () => {
        if (T.loadDemo) { T.loadDemo(); } else { T.demoHealth(); T.save(); T.toast('Ukážkové dáta načítané'); T.refresh(); }
      }));
      root.querySelectorAll('[data-h-file]').forEach((inp) => inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          const res = T.importHealth(String(rd.result || ''), f.name);
          if (res.error) T.toast('Import zlyhal: ' + res.error);
          else { T.toast('Import hotový · ' + res.added + ' dní'); T.refresh(); }
        };
        rd.readAsText(f);
      }));
      root.querySelectorAll('[data-h-export]').forEach((b) => b.addEventListener('click', () => {
        T.downloadFile('trener-zdravie.csv', T.healthCsv(), 'text/csv');
        T.toast('CSV zdravia stiahnuté');
      }));
      root.querySelectorAll('[data-h-clear]').forEach((b) => b.addEventListener('click', () => {
        T.confirm({ title: 'Vymazať zdravotné dáta?', text: 'Odstránia sa všetky denné merania. Tréningy a návyky zostanú.', confirmLabel: 'Vymazať', danger: true }).then((ok) => {
          if (!ok) return;
          const backup = JSON.parse(JSON.stringify(T.S.data.health.days));
          T.S.data.health.days = {}; T.save(); T.refresh();
          T.toast('Zdravotné dáta vymazané', { actionLabel: 'Späť', onAction: () => { T.S.data.health.days = backup; T.save(); T.refresh(); } });
        });
      }));
      root.querySelectorAll('[data-chart]').forEach((b) => b.addEventListener('click', () => { chartTab = b.dataset.chart; T.refresh(); }));
    }
  };

  T.healthCsv = () => {
    const cols = ['date', 'hrv', 'rhr', 'sleepH', 'deep', 'rem', 'light', 'awake', 'vo2max', 'weight', 'resp', 'spo2', 'hrr1', 'hrr2', 'steps', 'activeKcal', 'basalKcal'];
    const keys = Object.keys(daysObj()).sort();
    let out = cols.join(',') + '\n';
    keys.forEach((d) => { const h = daysObj()[d]; out += cols.map((c) => (c === 'date' ? d : (h[c] == null ? '' : h[c]))).join(',') + '\n'; });
    return out;
  };
})();
