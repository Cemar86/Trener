/* Spodné menu ako fan kár: lišta sa nezobrazuje, jemný ukazovátor "swipe nahor"
   na dne. Swipe nahor (alebo tap na ukazovátor) vysúva menu do veja 5 kár;
   ľavo/pravo prepína karty, tap otvorí obrazovku, swipe dole/handle vrátia menu. */
(function () {
  const T = window.T;
  const MENU = [
    { key: 'home', label: 'Dnes', color: '#ffd479' },
    { key: 'calendar', label: 'Kalendár', color: '#7cd7ff' },
    { key: 'ai', label: 'AI', color: '#b9a4ff' },
    { key: 'health', label: 'Zdravie', color: '#7ee2b8' },
    { key: 'settings', label: 'Nastavenia', color: '#ffb37a' }
  ];
  const TRAIN = ['iso', 'treadmill', 'run', 'habits', 'test', 'race'];

  const ART = {
    home: '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="agHome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd479" stop-opacity=".35"/><stop offset="1" stop-color="#ffd479" stop-opacity="0"/></linearGradient></defs>' +
      '<circle cx="60" cy="64" r="46" fill="url(#agHome)"/>' +
      '<circle cx="60" cy="50" r="15" fill="#ffd479"/>' +
      '<g stroke="#ffd479" stroke-width="2.5" stroke-linecap="round" opacity=".85">' +
        '<path d="M60 24v-8M60 76v8M34 38l-7-7M86 38l7-7M30 56h-8M90 56h8"/>' +
      '</g>' +
      '<path d="M14 90c12-12 24-12 36 0s24 12 36 0 18-6 24-6v32H14z" fill="#0e3a4a"/>' +
      '<path d="M14 92c16-10 32-10 48 0s32 10 48 0" stroke="#7ee2b8" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '</svg>',
    calendar: '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="agCal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7cd7ff" stop-opacity=".32"/><stop offset="1" stop-color="#7cd7ff" stop-opacity="0"/></linearGradient></defs>' +
      '<circle cx="60" cy="62" r="46" fill="url(#agCal)"/>' +
      '<rect x="24" y="28" width="72" height="66" rx="10" fill="#0d3548" stroke="#7cd7ff" stroke-width="2.5"/>' +
      '<path d="M24 46h72M42 28v14M78 28v14" stroke="#7cd7ff" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="36" y="56" width="24" height="20" rx="4" fill="#ffd479"/>' +
      '<path d="M52 62h12M52 70h12" stroke="#0d3548" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M70 58h10M70 68h10M70 78h10" stroke="#7cd7ff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>' +
    '</svg>',
    ai: '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="agAi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9a4ff" stop-opacity=".34"/><stop offset="1" stop-color="#b9a4ff" stop-opacity="0"/></linearGradient></defs>' +
      '<circle cx="60" cy="62" r="46" fill="url(#agAi)"/>' +
      '<g stroke="#b9a4ff" stroke-width="2" opacity=".8">' +
        '<path d="M60 62 34 38M60 62l28-8M60 62l-22 24M60 62l24 18"/>' +
      '</g>' +
      '<circle cx="60" cy="62" r="9" fill="#b9a4ff"/>' +
      '<g fill="#e6dbff">' +
        '<circle cx="34" cy="38" r="5"/><circle cx="88" cy="54" r="5"/><circle cx="38" cy="86" r="5"/><circle cx="84" cy="80" r="5"/>' +
      '</g>' +
      '<path d="M60 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffd479" opacity=".9"/>' +
    '</svg>',
    health: '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="agHeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ee2b8" stop-opacity=".3"/><stop offset="1" stop-color="#7ee2b8" stop-opacity="0"/></linearGradient></defs>' +
      '<circle cx="60" cy="62" r="46" fill="url(#agHeal)"/>' +
      '<rect x="20" y="30" width="80" height="62" rx="16" fill="#0d352b" stroke="#7ee2b8" stroke-width="2.5"/>' +
      '<path d="M28 64h14l7-16 11 24 9-20 7 12h16" stroke="#7ee2b8" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="88" cy="46" r="6" fill="#ffd479" opacity=".9"/>' +
    '</svg>',
    settings: '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><linearGradient id="agSet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb37a" stop-opacity=".32"/><stop offset="1" stop-color="#ffb37a" stop-opacity="0"/></linearGradient></defs>' +
      '<circle cx="60" cy="62" r="46" fill="url(#agSet)"/>' +
      '<g stroke="#ffb37a" stroke-width="3" stroke-linecap="round" opacity=".85">' +
        '<path d="M24 42h72M24 62h72M24 82h72"/>' +
      '</g>' +
      '<g fill="#0d2b38" stroke="#ffb37a" stroke-width="3">' +
        '<circle cx="46" cy="42" r="8"/><circle cx="78" cy="62" r="8"/><circle cx="60" cy="82" r="8"/>' +
      '</g>' +
    '</svg>'
  };

  const fan = document.getElementById('menuFan');
  const fanEl = document.getElementById('mfFan');
  const hint = document.getElementById('tabHint');
  const view = document.getElementById('view');
  const veil = document.getElementById('veil');
  if (!fan || !fanEl || !hint || !view || !veil) return;

  const OPEN_PX = 18;   // citlivejší prah na vysunutie
  const CLOSE_PX = 60;
  const SWITCH_PX = 28;  // jeden rýchly swipe ľavo/pravo prepne kartu

  let open = false;
  let index = 0;
  let drag = null;
  let hintDrag = null;
  let suppressClick = false;
  let cards = [];
  let built = false;

  function currentKey() {
    return TRAIN.indexOf(T.route.name) >= 0 ? 'home' : T.route.name;
  }
  function idxOf(key) {
    const i = MENU.findIndex((m) => m.key === key);
    return i < 0 ? 0 : i;
  }

  function buildCards() {
    if (built) return;
    fanEl.innerHTML = MENU.map((m) =>
      '<div class="mcard' + (m.key === currentKey() ? ' front' : ' side') + '" data-tab="' + m.key + '" role="button" tabindex="-1" aria-label="' + T.esc(m.label) + '" style="--ac:' + m.color + '">' +
        '<span class="ma" aria-hidden="true">' + ART[m.key] + '</span>' +
        '<span class="ml">' + T.esc(m.label) + '</span>' +
      '</div>'
    ).join('');
    cards = Array.prototype.slice.call(fanEl.children);
    built = true;
  }

  function applyFan(dx, dy) {
    const narrow = window.innerWidth < 360;
    cards.forEach((el, i) => {
      const off = i - index;
      const front = off === 0;
      const rot = off * (Math.abs(off) === 2 ? (narrow ? -3.5 : -5) : (narrow ? -3 : -4));
      const tx = off * (narrow ? 18 : 20);
      const sc = front ? 1 : (Math.abs(off) === 1 ? 0.93 : 0.85);
      el.style.height = front ? 'calc(100% - 8px)' : 'calc(100% - 66px)';
      el.style.bottom = front ? '0' : '28px';
      el.style.transform = 'translate(-50%,0) translateX(' + (tx + (dx || 0) * 0.3).toFixed(1) + 'px) translateY(' + ((dy || 0) * 0.35).toFixed(1) + 'px) rotate(' + rot + 'deg) scale(' + sc.toFixed(3) + ')';
      el.classList.toggle('front', front);
      el.classList.toggle('side', !front);
      el.style.zIndex = String(100 - Math.abs(off));
      el.setAttribute('aria-current', front ? 'true' : 'false');
    });
  }

  function openFan() {
    if (open) return;
    open = true;
    index = idxOf(currentKey());
    buildCards();
    applyFan(0, 0);
    fan.classList.add('open');
    fan.setAttribute('aria-expanded', 'true');
    fan.tabIndex = 0;
    document.body.classList.add('menu-open');
    fan.classList.remove('opening');
    void fan.offsetWidth;
    fan.classList.add('opening');
    clearTimeout(fan._openTimer);
    fan._openTimer = setTimeout(() => fan.classList.remove('opening'), 1000);
  }

  function closeFan() {
    if (!open) return;
    open = false;
    fan.classList.remove('open');
    fan.setAttribute('aria-expanded', 'false');
    fan.tabIndex = -1;
    document.body.classList.remove('menu-open');
    fan.classList.remove('opening');
    clearTimeout(fan._openTimer);
  }

  function switchDir(dir) {
    fan.classList.remove('opening');
    clearTimeout(fan._openTimer);
    index = (index + dir + MENU.length) % MENU.length;
    applyFan(0, 0);
    const front = cards[index];
    if (front) {
      front.classList.remove('pop');
      void front.offsetWidth;
      front.classList.add('pop');
      clearTimeout(front._popTimer);
      front._popTimer = setTimeout(() => front.classList.remove('pop'), 350);
    }
  }

  function moveFan(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 8) d.moved = true;
    d.dx = dx;
    d.dy = dy;
    if (d.moved) fanEl.classList.add('dragging');
    if (open) applyFan(dx, dy);
  }

  function upFan(e) {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = null;
    window.removeEventListener('pointermove', moveFan);
    window.removeEventListener('pointerup', upFan);
    window.removeEventListener('pointercancel', upFan);
    if (!d.moved) return;
    fanEl.classList.remove('dragging');
    if (open) {
      if (d.dy > CLOSE_PX) closeFan();
      else {
        const fast = performance.now() - d.t0 < 420;
        const switchX = fast ? 22 : SWITCH_PX;
        if (Math.abs(d.dx) > switchX) switchDir(d.dx < 0 ? 1 : -1);
        else applyFan(0, 0);
      }
    }
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 400);
  }

  fan.addEventListener('pointerdown', (e) => {
    if (!open) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClick = false; /* nový dotyek zahazuje click z predchádzajúceho ťahu */
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false, t0: performance.now() };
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

  const handle = fan.querySelector('.mf-handle');
  if (handle) {
    handle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (suppressClick) { suppressClick = false; return; }
      if (open) closeFan();
    });
  }

  /* tmavá plocha: tap alebo swipe dolom zatvorí menu z kdekoľvek */
  let veilDrag = null;
  veil.addEventListener('pointerdown', (e) => {
    if (!open) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClick = false;
    veilDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!veilDrag || e.pointerId !== veilDrag.id) return;
    const dx = e.clientX - veilDrag.x, dy = e.clientY - veilDrag.y;
    if (!veilDrag.moved && Math.hypot(dx, dy) > 8) veilDrag.moved = true;
    veilDrag.dx = dx; veilDrag.dy = dy;
  });
  window.addEventListener('pointerup', (e) => {
    if (!veilDrag || e.pointerId !== veilDrag.id) return;
    const d = veilDrag; veilDrag = null;
    if (!d.moved) { closeFan(); return; }
    if (Math.abs(d.dx) < 40 && d.dy > CLOSE_PX) closeFan();
  });
  window.addEventListener('pointercancel', () => { veilDrag = null; });

  /* ukazovátor: tap alebo swipe nahor (kratší prah) */
  hint.addEventListener('pointerdown', (e) => {
    if (open) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    suppressClick = false;
    hintDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false, t0: performance.now() };
  });
  window.addEventListener('pointermove', (e) => {
    if (!hintDrag || e.pointerId !== hintDrag.id) return;
    const dx = e.clientX - hintDrag.x;
    const dy = e.clientY - hintDrag.y;
    if (!hintDrag.moved && Math.hypot(dx, dy) > 8) hintDrag.moved = true;
    hintDrag.dx = dx;
    hintDrag.dy = dy;
  });
  window.addEventListener('pointerup', (e) => {
    if (!hintDrag || e.pointerId !== hintDrag.id) return;
    const d = hintDrag;
    hintDrag = null;
    if (d.moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 400);
      const fast = performance.now() - d.t0 < 260;
      if (Math.abs(d.dx) < 12 && (d.dy < -OPEN_PX || (fast && d.dy < -8))) openFan();
    }
  });
  hint.addEventListener('click', (e) => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; return; }
    openFan();
  });
  hint.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFan();
      fan.focus();
    }
  });

  fan.setAttribute('tabindex', '-1');
  fan.setAttribute('role', 'region');
  fan.setAttribute('aria-label', 'Menu karty');
  fan.addEventListener('keydown', (e) => {
    if (!open) {
      if (e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openFan();
        fan.focus();
      }
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); switchDir(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); switchDir(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'Escape') { e.preventDefault(); closeFan(); hint.focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); T.go(MENU[index].key); closeFan(); }
  });

  /* swipe nahor na ukazovátore je jediný spôsob otvorenia; obsah sa roluje bez otvorenia */

  /* pri zmene trasy (napr. späť) sa fan pri ďalšom otvorení prispôsobí */
  window.addEventListener('hashchange', () => {
    if (open) { index = idxOf(currentKey()); applyFan(0, 0); }
  });
})();