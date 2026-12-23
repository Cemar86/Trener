/* Habit Tracker – denné/týždňové návyky, série, úspešnosť, heatmapa a korelácie. */
(function () {
  const T = window.T;
  const ICONS = ['💧', '🧘', '😴', '💊', '🌬️', '🚫', '🏃', '🥗', '📖', '🚶', '💪', '🧊', '☀️', '🚭', '🧠', '🦵', '🥦', '⏰'];
  let heatSel = 'all';

  function items() { return T.S.data.habits.items; }
  function logs() { return T.S.data.habits.logs; }
  T.habitVal = (date, id) => { const d = logs()[date]; return d && T.isNum(d[id]) ? d[id] : 0; };
  T.habitDone = (date, item) => T.habitVal(date, item.id) >= (item.type === 'count' ? (item.target || 1) : 1);
  T.setHabit = (date, id, value) => {
    const l = logs();
    if (!l[date]) l[date] = {};
    l[date][id] = Math.max(0, value);
    T.save();
  };
  T.habitPct = (date) => {
    const list = items();
    if (!list.length) return 0;
    let s = 0;
    list.forEach((it) => { const target = it.type === 'count' ? (it.target || 1) : 1; s += T.clamp(T.habitVal(date, it.id) / target, 0, 1); });
    return Math.round(s / list.length * 100);
  };
  T.habitsTodayPct = () => T.habitPct(T.today());
  T.habitStreak = (item) => {
    let current = 0, longest = 0, run = 0;
    // longest: prejdi od prvého záznamu po dnes
    const dates = Object.keys(logs()).sort();
    const first = dates.length ? dates[0] : T.today();
    let d = first;
    let guard = 0;
    while (d <= T.today() && guard < 2000) {
      if (T.habitDone(d, item)) { run++; if (run > longest) longest = run; } else run = 0;
      d = T.addDays(d, 1); guard++;
    }
    // current: od dnes (ak dnes nie je, od včera)
    let start = T.today();
    if (!T.habitDone(start, item)) start = T.addDays(start, -1);
    d = start; guard = 0;
    while (T.habitDone(d, item) && guard < 2000) { current++; d = T.addDays(d, -1); guard++; }
    return { current, longest: Math.max(longest, current) };
  };
  T.habitSuccess = (item, days) => {
    let ok = 0, tot = 0;
    for (let i = 0; i < days; i++) {
      const d = T.addDays(T.today(), -i);
      if (d < (Object.keys(logs())[0] || T.today())) continue;
      tot++;
      if (T.habitDone(d, item)) ok++;
    }
    return tot ? Math.round(ok / tot * 100) : null;
  };
  T.habitReadinessCorr = (days) => {
    days = days || 60;
    const out = [];
    items().forEach((it) => {
      let withSum = 0, withN = 0, withoutSum = 0, withoutN = 0;
      for (let i = 0; i < days; i++) {
        const d = T.addDays(T.today(), -i);
        const r = T.readiness(d);
        if (!r.ok) continue;
        if (T.habitDone(d, it)) { withSum += r.score; withN++; } else { withoutSum += r.score; withoutN++; }
      }
      if (withN >= 3 && withoutN >= 3) out.push({ id: it.id, name: it.name, icon: it.icon, withN, withoutN, with: Math.round(withSum / withN), without: Math.round(withoutSum / withoutN), diff: Math.round(withSum / withN - withoutSum / withoutN) });
    });
    return out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  };

  function openHabitSheet(existing) {
    const h = existing ? Object.assign({}, existing) : { name: '', icon: '✅', type: 'bool', target: 1, unit: '' };
    const body =
      '<div class="form-grid">' +
      '<div class="field span3"><label>Názov návyku</label><input class="input" id="hbName" value="' + T.esc(h.name) + '" maxlength="60" placeholder="napr. Pitný režim"></div>' +
      '<div class="field span3"><label>Ikona</label><div class="chips" id="hbIcons">' + ICONS.map((i) => '<button type="button" class="chip' + (i === h.icon ? ' on' : '') + '" data-ic="' + i + '" style="font-size:17px;min-width:40px;justify-content:center">' + i + '</button>').join('') + '</div></div>' +
      '<div class="field span3"><label>Typ</label><div class="seg" id="hbType"><button type="button" data-type="bool"' + (h.type !== 'count' ? ' class="on"' : '') + '>Áno / nie</button><button type="button" data-type="count"' + (h.type === 'count' ? ' class="on"' : '') + '>Počítaný (cieľ)</button></div></div>' +
      '<div class="field" id="hbTargetWrap"><label>Denný cieľ</label><input class="input num" id="hbTarget" type="number" inputmode="numeric" min="1" max="50" step="1" value="' + (h.target || 1) + '"></div>' +
      '<div class="field" id="hbUnitWrap"><label>Jednotka</label><input class="input" id="hbUnit" value="' + T.esc(h.unit || '') + '" maxlength="30" placeholder="pohárov"></div>' +
      '</div>';
    T.openSheet({
      title: existing ? 'Upraviť návyk' : 'Nový návyk',
      body,
      actions: (existing ? '<button type="button" class="btn danger" data-del>' + T.icon('trash') + 'Zmazať</button>' : '') +
        '<button type="button" class="btn primary" data-save>' + T.icon('check') + (existing ? 'Uložiť' : 'Pridať návyk') + '</button>',
      onMount: (el, close) => {
        let icon = h.icon, type = h.type;
        const sync = () => {
          el.querySelectorAll('#hbIcons .chip').forEach((b) => b.classList.toggle('on', b.dataset.ic === icon));
          el.querySelectorAll('#hbType button').forEach((b) => b.classList.toggle('on', b.dataset.type === type));
          el.querySelector('#hbTargetWrap').classList.toggle('hide', type !== 'count');
          el.querySelector('#hbUnitWrap').classList.toggle('hide', type !== 'count');
        };
        el.querySelectorAll('#hbIcons .chip').forEach((b) => b.addEventListener('click', () => { icon = b.dataset.ic; sync(); }));
        el.querySelectorAll('#hbType button').forEach((b) => b.addEventListener('click', () => { type = b.dataset.type; sync(); }));
        sync();
        el.querySelector('[data-save]').addEventListener('click', () => {
          const name = el.querySelector('#hbName').value.trim();
          if (!name) { T.toast('Zadaj názov návyku'); return; }
          const obj = { name, icon, type, target: type === 'count' ? T.clamp(Math.round(T.num(el.querySelector('#hbTarget').value, 1)), 1, 50) : 1, unit: type === 'count' ? el.querySelector('#hbUnit').value.trim() : '' };
          if (existing) { Object.assign(existing, obj); T.toast('Návyk upravený'); }
          else { items().push(Object.assign({ id: T.uid('hb') }, obj)); T.toast('Návyk pridaný'); }
          T.save(); close(); T.refresh();
        });
        const del = el.querySelector('[data-del]');
        if (del) del.addEventListener('click', () => {
          close();
          T.confirm({ title: 'Zmazať návyk?', text: 'Návyk „' + existing.name + '“ a jeho záznamy sa odstránia.', confirmLabel: 'Zmazať', danger: true }).then((ok) => {
            if (!ok) return;
            const arr = items(); const i = arr.findIndex((x) => x.id === existing.id);
            if (i >= 0) arr.splice(i, 1);
            Object.keys(logs()).forEach((d) => { if (logs()[d]) delete logs()[d][existing.id]; });
            if (heatSel === existing.id) heatSel = 'all';
            T.save(); T.toast('Návyk zmazaný'); T.refresh();
          });
        });
      }
    });
  }

  T.screens.habits = {
    render() {
      const list = items();
      const today = T.today();
      const pct = T.habitPct(today);

      let todayRows = '';
      list.forEach((it) => {
        const val = T.habitVal(today, it.id);
        const done = T.habitDone(today, it);
        if (it.type === 'count') {
          todayRows += '<div class="item"><div class="lead" style="font-size:17px">' + T.esc(it.icon) + '</div>' +
            '<div class="main"><div class="title">' + T.esc(it.name) + '</div><div class="meta">' + val + ' / ' + it.target + ' ' + T.esc(it.unit || '') + '</div></div>' +
            '<div class="stepper"><button type="button" data-hb-dec="' + T.esc(it.id) + '" aria-label="Menej">−</button><span class="val">' + val + '</span><button type="button" data-hb-inc="' + T.esc(it.id) + '" aria-label="Viac">+</button></div></div>';
        } else {
          todayRows += '<button type="button" class="item tap" data-hb-toggle="' + T.esc(it.id) + '"><div class="lead" style="font-size:17px">' + T.esc(it.icon) + '</div>' +
            '<div class="main"><div class="title">' + T.esc(it.name) + '</div><div class="meta">' + (done ? 'Splnené dnes' : 'Nesplnené') + '</div></div>' +
            '<div class="habit-check' + (done ? ' on' : '') + '">' + T.icon('check') + '</div></button>';
        }
      });

      // Karty návykov
      let cards = '';
      list.forEach((it) => {
        const st = T.habitStreak(it);
        const w = T.habitSuccess(it, 7), m = T.habitSuccess(it, 30), y = T.habitSuccess(it, 365);
        let dots = '<div class="days">';
        for (let i = 6; i >= 0; i--) {
          const d = T.addDays(today, -i);
          dots += '<i class="' + (T.habitDone(d, it) ? 'on' : (d > today ? 'miss' : (T.habitVal(d, it) > 0 ? 'on' : ''))) + '"></i>';
        }
        dots += '</div>';
        cards += '<button type="button" class="card tight" data-hb-edit="' + T.esc(it.id) + '" style="text-align:left;width:100%;display:block">' +
          '<div class="row top"><div class="lead" style="width:34px;height:34px;border-radius:50%;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:17px;flex:0 0 auto">' + T.esc(it.icon) + '</div>' +
          '<div class="grow"><div class="title" style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + T.esc(it.name) + '</div>' +
          '<div class="meta" style="font-size:12px;color:var(--dim);margin-top:2px">Séria 🔥 ' + st.current + ' dní · rekord ' + st.longest + ' · ' + (it.type === 'count' ? 'cieľ ' + it.target + ' ' + T.esc(it.unit || '') : 'denne') + '</div></div>' +
          '<div class="tiny nowrap">' + (w != null ? w : '—') + ' % <span style="opacity:.5">/ 7 dní</span></div></div>' +
          '<div class="row between mt10">' + dots +
          '<div class="row" style="gap:12px"><span class="tiny">7 dní <b>' + (w == null ? '—' : w + ' %') + '</b></span><span class="tiny">30 dní <b>' + (m == null ? '—' : m + ' %') + '</b></span><span class="tiny">rok <b>' + (y == null ? '—' : y + ' %') + '</b></span></div></div>' +
          '</button>';
      });

      // Heatmapa (8 týždňov, stĺpce = týždne, riadky = dni Po–Ne)
      const weeks = 8;
      const startMon = T.addDays(T.mondayOf(today), -(weeks - 1) * 7);
      const sel = heatSel !== 'all' ? list.find((x) => x.id === heatSel) : null;
      let heat = '<div class="heat">';
      for (let w = 0; w < weeks; w++) {
        for (let d = 0; d < 7; d++) {
          const date = T.addDays(startMon, w * 7 + d);
          let lvl = 0;
          if (date <= today) {
            if (sel) lvl = T.habitDone(date, sel) ? 4 : 0;
            else {
              const p = T.habitPct(date);
              lvl = p === 0 ? 0 : p < 34 ? 1 : p < 67 ? 2 : p < 100 ? 3 : 4;
            }
          }
          heat += '<i class="' + (lvl ? 'l' + lvl : '') + '" title="' + date + '"></i>';
        }
      }
      heat += '</div>';

      const corr = T.habitReadinessCorr(60);
      let corrHtml = '';
      if (corr.length) {
        corr.slice(0, 5).forEach((c) => {
          const cls = c.diff > 0 ? 'var(--good)' : c.diff < 0 ? 'var(--bad)' : 'var(--dim)';
          corrHtml += '<div class="kv"><span>' + T.esc(c.icon + ' ' + c.name) + '</span><b style="color:' + cls + '">' + (c.diff > 0 ? '+' : '') + c.diff + ' b (pripravenosť)</b></div>';
        });
      } else corrHtml = '<div class="hint">Na koreláciu treba aspoň 7 dní zdravotných meraní. Načítaj ukážkové dáta v Zdraví alebo importuj z Apple Health.</div>';

      return '<div class="screen">' +
        '<div class="screen-head"><div class="grow"><div class="eyebrow">Denné rituály</div><div class="h1">Návyky</div></div>' +
        '<button type="button" class="icon-btn" data-hb-add aria-label="Pridať návyk">' + T.icon('plus') + '</button></div>' +

        '<div class="card hero"><div class="row between top"><div><div class="eyebrow">' + T.esc(T.dateLong(today)) + '</div>' +
        '<div style="font-size:17px;font-weight:600;margin-top:4px">Dnešná bilancia</div></div>' +
        '<div class="right"><div class="big" style="font-size:30px">' + pct + '<small>%</small></div></div></div>' +
        '<div class="mt10">' + T.meter(pct, 34, 'thin') + '</div>' +
        '<div class="list mt14">' + (todayRows || T.empty('Pridaj prvý návyk cez +.')) + '</div></div>' +

        '<div class="section"><div class="section-head"><span class="h2">Série a úspešnosť</span><span class="tiny">klik = úprava</span></div>' +
        '<div class="stack">' + (cards || '') + '</div></div>' +

        '<div class="section"><div class="section-head"><span class="h2">Prehľad 8 týždňov</span><span class="tiny">Po–Ne po stĺpcoch</span></div>' +
        '<div class="card"><div class="chips mb10" style="margin-bottom:10px"><button type="button" class="chip sm' + (heatSel === 'all' ? ' on' : '') + '" data-heat="all">Všetky</button>' +
        list.map((it) => '<button type="button" class="chip sm' + (heatSel === it.id ? ' on' : '') + '" data-heat="' + T.esc(it.id) + '">' + T.esc(it.icon + ' ' + it.name) + '</button>').join('') + '</div>' + heat +
        '<div class="row between mt10"><span class="tiny">menej</span><div class="row" style="gap:3px"><i style="width:11px;height:11px;border-radius:3px;background:rgba(238,247,249,.08);display:block"></i><i style="width:11px;height:11px;border-radius:3px;background:rgba(159,240,207,.25);display:block"></i><i style="width:11px;height:11px;border-radius:3px;background:rgba(159,240,207,.5);display:block"></i><i style="width:11px;height:11px;border-radius:3px;background:rgba(159,240,207,.75);display:block"></i><i style="width:11px;height:11px;border-radius:3px;background:#9ff0cf;display:block"></i></div><span class="tiny">viac</span></div></div></div>' +

        '<div class="section"><div class="section-head"><span class="h2">Korelácia s pripravenosťou</span><span class="tiny">60 dní</span></div>' +
        '<div class="card">' + corrHtml + '<div class="hint mt10">Rozdiel priemernej pripravenosti v dňoch, keď bol návyk splnený, oproti dňom bez splnenia. Korelácia ≠ kauzalita — ber to ako orientačný signál.</div></div></div>' +
        '</div>';
    },
    mount(root) {
      root.querySelector('[data-hb-add]').addEventListener('click', () => openHabitSheet(null));
      root.querySelectorAll('[data-hb-toggle]').forEach((b) => b.addEventListener('click', () => {
        const it = items().find((x) => x.id === b.dataset.hbToggle);
        if (!it) return;
        const today = T.today();
        T.setHabit(today, it.id, T.habitDone(today, it) ? 0 : (it.type === 'count' ? it.target : 1));
        T.haptic(20); T.refresh();
      }));
      root.querySelectorAll('[data-hb-inc]').forEach((b) => b.addEventListener('click', () => {
        const it = items().find((x) => x.id === b.dataset.hbInc); if (!it) return;
        T.setHabit(T.today(), it.id, T.habitVal(T.today(), it.id) + 1); T.haptic(15); T.refresh();
      }));
      root.querySelectorAll('[data-hb-dec]').forEach((b) => b.addEventListener('click', () => {
        const it = items().find((x) => x.id === b.dataset.hbDec); if (!it) return;
        T.setHabit(T.today(), it.id, T.habitVal(T.today(), it.id) - 1); T.refresh();
      }));
      root.querySelectorAll('[data-hb-edit]').forEach((b) => b.addEventListener('click', () => {
        const it = items().find((x) => x.id === b.dataset.hbEdit); if (it) openHabitSheet(it);
      }));
      root.querySelectorAll('[data-heat]').forEach((b) => b.addEventListener('click', () => { heatSel = b.dataset.heat; T.refresh(); }));
    }
  };
})();
