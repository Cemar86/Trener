/* Spodné menu ako fan kár: swipe nahor vysúva menu do veja 5 kár,
   ľavo/pravo prepína karty, tap otvorí obrazovku, swipe dole vráti menu. */
(function () {
  const T = window.T;
  const MENU = [
    { key: 'home', label: 'Dnes', icon: 'home' },
    { key: 'calendar', label: 'Kalendár', icon: 'calendar' },
    { key: 'ai', label: 'AI', icon: 'spark' },
    { key: 'health', label: 'Zdravie', icon: 'pulse' },
    { key: 'settings', label: 'Nastavenia', icon: 'sliders' }
  ];
  const TRAIN = ['iso', 'treadmill', 'run', 'habits', 'test', 'race'];

  const fan = document.getElementById('menuFan');
  const fanEl = document.getElementById('mfFan');
  const tabbar = document.getElementById('tabbar');
  const view = document.getElementById('view');
  if (!fan || !fanEl || !tabbar || !view) return;

  let open = false;
  let index = 0;
  let drag = null;
  let tabDrag = null;
  let suppressClick = false;

  function currentKey() {
    return TRAIN.indexOf(T.route.name) >= 0 ? 'home' : T.route.name;
  }
  function idxOf(key) {
    const i = MENU.findIndex((m) => m.key === key);
    return i < 0 ? 0 : i;
  }

  function applyFan(dx, dy) {
    Array.prototype.forEach.call(fanEl.children, (el, i) => {
      const off = i - index;
      const front = off === 0;
      const narrow = fanEl.clientWidth < 360;
      const rot = off * (Math.abs(off) === 2 ? (narrow ? -5 : -7) : (narrow ? -3 : -4));
      const tx = off * (narrow ? 12 : 14);
      const sc = front ? 1 : (Math.abs(off) === 1 ? 0.94 : 0.88);
      el.style.height = front ? 'calc(100% - 8px)' : 'calc(100% - 52px)';
      el.style.bottom = front ? '0' : '18px';
      el.style.transform = 'translate(-50%,0) translateX(' + (tx + (dx || 0) * 0.3).toFixed(1) + 'px) translateY(' + ((dy || 0) * 0.35).toFixed(1) + 'px) rotate(' + rot + 'deg) scale(' + sc.toFixed(3) + ')';
      el.style.zIndex = String(100 - Math.abs(off));
    });
  }

  function paint() {
    fanEl.innerHTML = MENU.map((m, i) =>
      '<div class="mcard' + (i === index ? ' front' : ' side') + '" data-tab="' + m.key + '" role="button" tabindex="-1" aria-label="' + T.esc(m.label) + '">' +
        '<span class="mi" aria-hidden="true">' + T.icon(m.icon) + '</span>' +
        '<span class="ml">' + T.esc(m.label) + '</span>' +
      '</div>'
    ).join('');
    applyFan(0, 0);
  }

  function setHeight(isOpen) {
    const h = isOpen ? Math.min(window.innerHeight * 0.54, 430) : 0;
    fan.style.height = h + 'px';
  }

  function layout() {
    fan.style.bottom = tabbar.offsetHeight + 'px';
  }

  function highlightTab() {
    Array.prototype.forEach.call(tabbar.querySelectorAll('.tab'), (b) => {
      b.classList.toggle('on', b.dataset.tab === MENU[index].key);
    });
  }

  function openFan() {
    if (open) return;
    open = true;
    index = idxOf(currentKey());
    fan.classList.add('open');
    fan.setAttribute('aria-expanded', 'true');
    layout();
    setHeight(true);
    paint();
    highlightTab();
  }

  function closeFan() {
    if (!open) return;
    open = false;
    fan.classList.remove('open');
    fan.setAttribute('aria-expanded', 'false');
    setHeight(false);
  }

  function switchDir(dir) {
    index = (index + dir + MENU.length) % MENU.length;
    paint();
    highlightTab();
  }

  function moveFan(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 8) d.moved = true;
    d.dx = dx;
    d.dy = dy;
    if (d.moved) fan.classList.add('dragging');
    if (open) applyFan(dx, dy);
  }

  function upFan(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = null;
    window.removeEventListener('pointermove', moveFan);
    window.removeEventListener('pointerup', upFan);
    window.removeEventListener('pointercancel', upFan);
    fan.classList.remove('dragging');
    if (!d.moved) return;
    if (open) {
      if (d.dy > 70) closeFan();
      else if (Math.abs(d.dx) > 55) switchDir(d.dx < 0 ? 1 : -1);
    }
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 400);
  }

  fan.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (suppressClick) { e.preventDefault(); suppressClick = false; return; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
    window.addEventListener('pointermove', moveFan);
    window.addEventListener('pointerup', upFan);
    window.addEventListener('pointercancel', upFan);
  });

  fanEl.addEventListener('click', (e) => {
    const el = e.target.closest('[data-tab]');
    if (!el) return;
    if (suppressClick) { suppressClick = false; return; }
    const key = el.dataset.tab;
    closeFan();
    T.go(key);
  });

  document.querySelector('.mf-handle').addEventListener('click', () => { if (open) closeFan(); });

  fan.setAttribute('tabindex', '0');
  fan.setAttribute('role', 'region');
  fan.setAttribute('aria-label', 'Menu karty');
  fan.addEventListener('keydown', (e) => {
    if (!open) {
      if (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFan(); fan.focus(); }
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); switchDir(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); switchDir(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'Escape') { e.preventDefault(); closeFan(); const active = tabbar.querySelector('.tab.on'); if (active) active.focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); T.go(MENU[index].key); closeFan(); }
  });

  /* swipe nahor na spodnom menu (tap na kartu menu má pokračovať normálne) */
  tabbar.addEventListener('pointerdown', (e) => {
    if (open) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    tabDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!tabDrag || e.pointerId !== tabDrag.id) return;
    tabDrag.dx = e.clientX - tabDrag.x;
    tabDrag.dy = e.clientY - tabDrag.y;
    if (!tabDrag.moved && Math.hypot(tabDrag.dx, tabDrag.dy) > 8) tabDrag.moved = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (!tabDrag || e.pointerId !== tabDrag.id) return;
    const d = tabDrag;
    tabDrag = null;
    if (d.moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 400);
      if (Math.abs(d.dx) < 10 && d.dy < -40) openFan();
    }
  });

  tabbar.addEventListener('click', (e) => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; return; }
    if (open && e.target.closest('.tab')) closeFan();
  }, true);

  tabbar.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && !open) { e.preventDefault(); openFan(); fan.focus(); }
  });

  /* swipe up po obrazovke (na začiatku, aby sa nerobilo s scrollom) */
  let gv = null;
  view.addEventListener('touchstart', (e) => {
    if (open) return;
    if (view.scrollTop > 30) return;
    const t = e.touches[0];
    if (!t) return;
    gv = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (!gv) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - gv.x;
    const dy = t.clientY - gv.y;
    if (dy < -30 && Math.abs(dx) < 50) { e.preventDefault(); gv = null; openFan(); }
  }, { passive: false });
  view.addEventListener('touchend', () => { gv = null; }, { passive: true });
  view.addEventListener('touchcancel', () => { gv = null; }, { passive: true });

  window.addEventListener('resize', () => { layout(); if (open) setHeight(true); });
})();