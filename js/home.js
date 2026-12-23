/* Domovská obrazovka – vzdušný dashboard v štýle predlohy. */
(function () {
  const T = window.T;
  const MODULES = [
    { key: 'iso', label: 'Izometria', icon: 'timer', color: 'var(--iso)' },
    { key: 'treadmill', label: 'Pás', icon: 'treadmill', color: 'var(--tread)' },
    { key: 'run', label: 'Beh', icon: 'run', color: 'var(--run)' },
    { key: 'habits', label: 'Návyky', icon: 'check', color: 'var(--habit)' },
    { key: 'calendar', label: 'Kalendár', icon: 'calendar', color: 'var(--cal)' },
    { key: 'health', label: 'Zdravie', icon: 'pulse', color: 'var(--health)' },
    { key: 'ai', label: 'AI tréner', icon: 'spark', color: 'var(--ink)' },
    { key: 'settings', label: 'Nastavenia', icon: 'sliders', color: 'var(--ink)' }
  ];
  T.MODULES = MODULES;

  function greet() {
    const h = new Date().getHours();
    const g = h < 5 ? 'Dobrú noc' : h < 10 ? 'Dobré ráno' : h < 18 ? 'Dobrý deň' : 'Dobrý večer';
    const nm = (T.S.data.profile.name || '').trim();
    return nm ? g + ', ' + nm : g;
  }
  function clockHtml() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function sentenceCase(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  const TRAINING_MODULES = ['iso', 'treadmill', 'run', 'test', 'race'];
  function preferTraining(list) {
    return list.slice().sort((a, b) => (TRAINING_MODULES.indexOf(b.module) >= 0 ? 1 : 0) - (TRAINING_MODULES.indexOf(a.module) >= 0 ? 1 : 0));
  }
  function pickToday() {
    const today = T.today();
    const evs = T.eventsFor(today).filter((e) => e.status !== 'skipped');
    const planned = preferTraining(evs.filter((e) => e.status !== 'done'))[0];
    if (planned) return { ev: planned, kind: 'today' };
    if (evs.length) return { ev: preferTraining(evs)[0], kind: 'today-done' };
    // najbližší budúci
    for (let i = 1; i <= 7; i++) {
      const d = T.addDays(today, i);
      const list = preferTraining(T.eventsFor(d).filter((e) => e.status === 'planned' || e.status === 'done' && false));
      if (list.length) return { ev: list[0], kind: 'next' };
    }
    return null;
  }

  function todayCard() {
    const pk = pickToday();
    if (!pk) {
      return '<div class="home-today"><div class="t">Dnešný tréning</div><div class="n">Voľný deň</div>' +
        '<div class="m">Naplánuj si izometriu, pás alebo beh</div>' +
        '<div class="ctl"><button type="button" data-home-go="iso" aria-label="Izometria">' + T.icon('timer') + '</button>' +
        '<button type="button" class="play" data-home-go="calendar" aria-label="Naplánovať">' + T.icon('plus') + '</button>' +
        '<button type="button" data-home-go="run" aria-label="Bežecký plán">' + T.icon('run') + '</button></div></div>';
    }
    const ev = pk.ev;
    const done = ev.status === 'done';
    const eyebrow = pk.kind === 'next' ? 'Najbližší tréning · ' + T.dateShort(ev.date) : pk.kind === 'today-done' ? 'Dnešný tréning · splnené' : 'Dnešný tréning';
    const meta = [ev.time, (T.MODULES.find((m) => m.key === ev.module) || {}).label || 'Tréning', ev.sub || ''].filter(Boolean).join(' · ');
    let pct = 0;
    if (ev.session) { const pr = T.planProgress(ev.session.plan); pct = pr.pct; }
    else if (done) pct = 100;
    const playIcon = ev.module === 'iso' ? 'play' : ev.module === 'treadmill' ? 'play' : 'play';
    return '<div class="home-today">' +
      '<div class="t">' + T.esc(eyebrow) + '</div>' +
      '<div class="n">' + T.esc(ev.title) + '</div>' +
      '<div class="m">' + T.esc(meta) + '</div>' +
      '<div class="bar"><i style="width:' + pct.toFixed(0) + '%"></i></div>' +
      '<div class="ctl">' +
      '<button type="button" data-home-open="' + T.esc(ev.module) + '" aria-label="Otvoriť modul">' + T.icon(ev.module === 'run' || ev.module === 'test' || ev.module === 'race' ? 'run' : ev.module === 'treadmill' ? 'treadmill' : ev.module === 'iso' ? 'timer' : 'calendar') + '</button>' +
      '<button type="button" class="play" data-home-start="' + T.esc(ev.id) + '" aria-label="Spustiť">' + T.icon(playIcon) + '</button>' +
      '<button type="button" data-home-done="' + T.esc(ev.id) + '" aria-label="Označiť ako splnené">' + T.icon('check') + '</button>' +
      '</div></div>';
  }

  function quickStats() {
    const d = T.S.data, out = [];
    const week = T.seriesRange(T.today(), 7);
    let sessions = 0;
    week.forEach((day) => {
      if ((d.iso.history || []).some((h) => h.date === day)) sessions++;
      if ((d.treadmill.logs || []).some((l) => l.date === day)) sessions++;
      if ((d.running.logs || []).some((l) => l.date === day)) sessions++;
    });
    out.push(T.stat('Tréningy', sessions + '', 'za 7 dní', ''));
    const h = T.hd(T.today()) || T.hd(T.addDays(T.today(), -1));
    const hrv = h && h.hrv ? h.hrv + ' <small>ms</small>' : '—';
    out.push(T.stat('HRV', hrv, h ? T.daysAgoLabel(h.date || T.addDays(T.today(), -1)) : 'bez merania'));
    const sh = h ? T.sleepHours(h) : null;
    out.push(T.stat('Spánok', sh ? T.nf(sh, 1) + ' <small>h</small>' : '—', h ? 'naposledy' : 'bez merania'));
    return '<div class="home-quick">' + out.join('') + '</div>';
  }


  /* ---------- kartárna: fan kár na spodku ---------- */
  const DECK = [
    { key: 'iso', icon: 'timer', name: 'Izometria', desc: 'Okruh + prehrávač', meta: () => (T.isoDoneToday && T.isoDoneToday() ? 'dnes hotové' : 'dnes ešte nie') },
    { key: 'treadmill', icon: 'treadmill', name: 'Bežiaci pás', desc: 'Chôdza a šablóny', meta: () => { const n = (T.S.data.treadmill.logs || []).length; return n ? 'záznamov: ' + n : 'bez záznamov'; } },
    { key: 'run', icon: 'run', name: 'Beh', desc: '12 min · 5 km · polmaratón', meta: () => { const p = T.S.data.running.active; return p ? 'plán: ' + ({ cooper: 'Cooper 12 min', '5k': '5 km', half: 'Polmaratón' }[p] || p) : 'bez aktívneho plánu'; } },
    { key: 'habits', icon: 'check', name: 'Návyky', desc: 'Série a korelácie', meta: () => 'dnes ' + (T.habitsTodayPct ? T.habitsTodayPct() : 0) + ' %' }
  ];

  let deckInst = null;

  function initDeck() {
    const deck = document.getElementById('deck');
    if (!deck) return;
    if (deckInst && deckInst.deck === deck) return;
    const fan = document.getElementById('deckFan');
    const bar = document.querySelector('.deck-bar');
    const st = { index: 0, open: false, drag: null, suppress: false };

    function applyFan(dx, dy) {
      Array.prototype.forEach.call(fan.children, (el, i) => {
        const off = i - st.index;
        const front = off === 0;
        const rot = off * -3;
        const tx = off * 22 + (dx || 0) * 0.3;
        const sc = front ? 1 : (Math.abs(off) === 1 ? 0.95 : 0.9);
        el.style.height = front ? 'calc(100% - 12px)' : 'calc(100% - 66px)';
        el.style.bottom = front ? '0' : '18px';
        el.style.transform = 'translate(-50%,0) translateX(' + tx.toFixed(1) + 'px) translateY(' + ((dy || 0) * 0.35).toFixed(1) + 'px) rotate(' + rot + 'deg) scale(' + sc.toFixed(3) + ')';
        el.style.zIndex = String(100 - Math.abs(off));
      });
    }

    function paint() {
      fan.innerHTML = DECK.map((c, i) =>
        '<div class="dcard' + (i === st.index ? ' front' : ' side') + '" data-dc="' + i + '" role="button" tabindex="-1" aria-label="' + T.esc(c.name) + '">' +
          '<div class="di" aria-hidden="true">' + T.icon(c.icon) + '</div>' +
          '<div class="dc-body"><div class="dn">' + T.esc(c.name) + '</div><div class="dm">' + T.esc(c.desc) + '</div><div class="meta">' + T.esc(c.meta()) + '</div></div>' +
          '<div class="dc-cta">' + (i === st.index ? 'Otvoriť →' : '') + '</div>' +
        '</div>'
      ).join('');
      applyFan(0, 0);
    }

    function setHeight(open) {
      const h = open ? Math.min(window.innerHeight * 0.62, 470) : 78;
      deck.style.flex = '0 0 ' + h + 'px';
      deck.style.height = h + 'px';
    }
    function open() {
      if (st.open) return;
      st.open = true;
      deck.classList.add('deck-open');
      setHeight(true);
      deck.setAttribute('aria-expanded', 'true');
      paint();
    }
    function close() {
      st.open = false;
      deck.classList.remove('deck-open');
      setHeight(false);
      deck.setAttribute('aria-expanded', 'false');
    }

    function onMove(e) {
      const d = st.drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 8) d.moved = true;
      d.dx = dx; d.dy = dy;
      if (d.moved) deck.classList.add('deck-dragging');
      if (st.open) applyFan(dx, dy);
      else if (dy < -8) deck.style.transform = 'translateY(' + Math.min(0, dy).toFixed(1) + 'px)';
    }

    function onUp(e) {
      const d = st.drag;
      if (!d || e.pointerId !== d.id) return;
      st.drag = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      deck.classList.remove('deck-dragging');
      deck.style.transform = '';
      if (!d.moved) return;
      if (!st.open) {
        if (d.dy < -36) open(); else close();
      } else if (d.dy > 70) {
        close();
      } else if (Math.abs(d.dx) > 55) {
        st.index = (st.index + (d.dx < 0 ? 1 : -1) + DECK.length) % DECK.length;
        paint();
      } else {
        paint();
      }
      st.suppress = d.moved;
      setTimeout(() => { st.suppress = false; }, 400);
    }

    deck.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (st.suppress) { e.preventDefault(); st.suppress = false; return; }
      st.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    fan.addEventListener('click', (e) => {
      const el = e.target.closest('[data-dc]');
      if (!el) return;
      if (st.suppress) { st.suppress = false; return; }
      st.index = Number(el.dataset.dc);
      open();
      T.go(DECK[st.index].key);
    });

    bar.addEventListener('click', () => { if (!st.open) open(); });
    document.querySelector('.deck-handle').addEventListener('click', () => { if (st.open) close(); });

    deck.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { if (!st.open) { e.preventDefault(); open(); } }
      else if (e.key === 'ArrowDown' && st.open) { e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); st.index = (st.index + 1) % DECK.length; paint(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); st.index = (st.index - 1 + DECK.length) % DECK.length; paint(); }
    });

    /* swipe up na obrazovke (keď je stránka na začiatku) vysúva kartárnu */
    const view = document.getElementById('view');
    let gv = null;
    view.addEventListener('touchstart', (e) => {
      if (st.open) return;
      if (view.scrollTop > 30) return;
      const t = e.touches[0];
      if (!t) return;
      gv = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    view.addEventListener('touchmove', (e) => {
      if (!gv) return;
      const t = e.touches[0];
      if (!t) return;
      const dx = t.clientX - gv.x, dy = t.clientY - gv.y;
      if (dy < -30 && Math.abs(dx) < 50) { e.preventDefault(); gv = null; open(); }
    }, { passive: false });
    view.addEventListener('touchend', () => { gv = null; }, { passive: true });
    view.addEventListener('touchcancel', () => { gv = null; }, { passive: true });

    window.addEventListener('resize', () => { if (st.open) setHeight(true); });

    deckInst = { deck, fan, st, open, close, paint };
    deck.setAttribute('tabindex', '0');
    deck.setAttribute('role', 'region');
    deck.setAttribute('aria-label', 'Karty tréningov');
  }

  T.screens.home = {
    render() {
      const d = T.S.data;
      const r = T.readiness(T.today());
      const status = r.ok
        ? '<button type="button" class="home-status" data-home-go="health" style="margin-left:auto;margin-right:auto">' +
          T.icon(r.cls === 'good' ? 'pulse' : r.cls === 'warn' ? 'bolt' : 'moon') +
          '<span>Pripravenosť ' + r.score + ' % · ' + T.esc(r.label) + '</span></button>'
        : '<button type="button" class="home-status" data-home-go="health" style="margin-left:auto;margin-right:auto">' + T.icon('plus') + '<span>Doplň dnešné zdravotné meranie</span></button>';
      const hasData = r.ok || Object.keys(d.health.days).length > 0;
      return '<div class="screen home">' +
        '<div class="home-greet">' + T.esc(greet()) + '</div>' +
        '<button type="button" class="ask-pill" data-home-go="ai"><span class="grow">Spýtaj sa trénera…</span><span class="lens">' + T.icon('spark') + '</span></button>' +
        '<div class="home-clock num" id="homeClock">' + clockHtml() + '</div>' +
        '<div class="home-date">' + T.esc(T.dateLong(T.today())) + '</div>' +
        status +
        (r.ok ? '<div class="home-meter">' + T.meter(r.score, 40) + '<div class="lbl"><span>Pripravenosť</span><b>' + r.score + ' %</b></div></div>'
              : '<div class="home-meter"><div class="lbl"><span>Pripravenosť</span><b>—</b></div></div>') +
        '<div class="home-grid">' + MODULES.map((m) => {
          const late = m.key === 'habits' ? T.habitsTodayPct && T.habitsTodayPct() < 100 : false;
          return '<button type="button" class="home-ico pos-rel" data-home-go="' + m.key + '">' + T.icon(m.icon) + '<span>' + T.esc(m.label) + '</span>' + (m.key === 'iso' ? '<span class="bdg" data-iso-dot' + (T.isoDoneToday && T.isoDoneToday() ? ' hidden' : '') + '></span>' : '') + '</button>';
        }).join('') + '</div>' +
        todayCard() +
        (hasData ? quickStats() : '') +
        '<div class="home-foot">Tréner · ' + T.version + '</div>' +
        '</div>';
    },
    mount(root) {
      initDeck();
      root.querySelectorAll('[data-home-go]').forEach((b) => b.addEventListener('click', () => T.go(b.dataset.homeGo)));
      root.querySelectorAll('[data-home-open]').forEach((b) => b.addEventListener('click', () => T.go(b.dataset.homeOpen)));
      root.querySelectorAll('[data-home-start]').forEach((b) => b.addEventListener('click', () => {
        const ev = T.findEvent(b.dataset.homeStart);
        if (ev) T.startEvent(ev);
      }));
      root.querySelectorAll('[data-home-done]').forEach((b) => b.addEventListener('click', () => {
        const ev = T.findEvent(b.dataset.homeDone);
        if (!ev) return;
        T.setEventStatus(ev, ev.status === 'done' ? 'planned' : 'done');
        T.toast(ev.status === 'done' ? 'Hotovo: ' + ev.title : 'Zrušené splnenie', { actionLabel: 'Späť', onAction: () => { T.setEventStatus(ev, ev.status === 'done' ? 'planned' : 'done'); } });
      }));
      const tick = setInterval(() => {
        const el = document.getElementById('homeClock');
        if (!el) return;
        el.textContent = clockHtml();
      }, 10000);
      T.timers.push(tick);
    }
  };
})();
