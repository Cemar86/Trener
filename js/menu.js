/* Vysúvacie framelessné kruhové kolečko — sa aktivuje swipom nahor na grip,
   horizontálny scroll-snap karusel, aktivne v strede (scale 1.15, modrý glow),
   dotknutie okrúhla preklopí do stredu a dotknutie aktívneho prejdu na danú obrazovku. */
(function () {
  'use strict';
  const T = window.T;
  const menu = document.getElementById('wheelMenu');
  const track = document.getElementById('wheelTrack');
  const handle = document.getElementById('wheelHandle');
  if (!T || !menu || !track) return;

  const cells = Array.from(track.querySelectorAll('.wheel-cell'));
  if (!cells.length) return;

  const ORDER = ['habits', 'calendar', 'health', 'settings'];
  const ACTIVE_SCALE = 1.15;
  const IDLE_SCALE = 0.85;
  const ACTIVE_OPACITY = 1;
  const IDLE_OPACITY = 0.6;
  const DRIFT = 26; // px dolu pre vzdialené kolečka

  let activeIndex = 0;
  let lastRoute = null;
  let initialized = false;
  let open = false;
  let handleDrag = null;
  let drawerDrag = null;

  function trackCenter() {
    const r = track.getBoundingClientRect();
    return r.left + r.width / 2;
  }

  function cellCenter(cell) {
    const r = cell.getBoundingClientRect();
    return r.left + r.width / 2;
  }

  function maxScroll() {
    return Math.max(0, track.scrollWidth - track.clientWidth);
  }

  function scrollToItem(cell, smooth) {
    const left = cell.offsetLeft - track.clientWidth / 2 + cell.offsetWidth / 2;
    const max = maxScroll();
    const target = Math.max(0, Math.min(max, left));
    track.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
  }

  function indexForRoute() {
    const name = T.route && T.route.name ? T.route.name : '';
    const index = ORDER.indexOf(name);
    return index < 0 ? 0 : index;
  }

  function closestIndex() {
    const center = trackCenter();
    let best = 0;
    let bestDist = Infinity;
    cells.forEach((cell, i) => {
      const d = Math.abs(cellCenter(cell) - center);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  }

  function update() {
    const center = trackCenter();
    const distances = cells.map((cell) => Math.abs(cellCenter(cell) - center));
    const max = Math.max(1, ...distances);
    const best = closestIndex();

    cells.forEach((cell, i) => {
      const t = Math.min(1, distances[i] / max);
      const item = cell.querySelector('.wheel-item');
      const scale = ACTIVE_SCALE - (ACTIVE_SCALE - IDLE_SCALE) * t;
      const opacity = ACTIVE_OPACITY - (ACTIVE_OPACITY - IDLE_OPACITY) * t;
      const y = DRIFT * t * t;

      if (item) item.style.transform = 'scale(' + scale.toFixed(4) + ')';
      cell.style.opacity = opacity.toFixed(4);
      cell.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)';

      const on = i === best;
      cell.classList.toggle('is-active', on);
      if (on) activeIndex = i;
      const button = cell.querySelector('.wheel-item');
      if (button) button.setAttribute('aria-current', on ? 'true' : 'false');
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;
    menu.inert = true;
    document.body.classList.remove('menu-open');
    lastRoute = T.route && T.route.name ? T.route.name : '';
    activeIndex = indexForRoute();
    scrollToItem(cells[activeIndex], false);
    update();
    requestAnimationFrame(() => {
      scrollToItem(cells[activeIndex], false);
      update();
    });
  }

  function syncToRoute(smooth) {
    const name = T.route && T.route.name ? T.route.name : '';
    if (name === lastRoute) { update(); return; }
    lastRoute = name;
    const index = indexForRoute();
    if (index !== activeIndex) scrollToItem(cells[index], smooth !== false);
    else update();
  }

  function setOpen(next) {
    if (open === next) return;
    const wasOpen = open;
    open = next;
    menu.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    menu.inert = !open;
    if (handle) {
      handle.setAttribute('aria-expanded', String(open));
      handle.setAttribute('aria-label', open ? 'Zavrieť menu' : 'Otvoriť menu');
    }
    if (open) {
      requestAnimationFrame(() => {
        const idx = indexForRoute();
        scrollToItem(cells[idx], false);
        update();
        const btn = cells[idx].querySelector('.wheel-item');
        if (btn && typeof btn.focus === 'function') btn.focus({ preventScroll: true });
      });
    } else if (wasOpen && handle) {
      handle.focus({ preventScroll: true });
    }
  }

  // Grip: swipe nahor otvíra, swipe down / tap pri otvorenom menu zatvára.
  if (handle) {
    handle.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      handleDrag = { y: event.clientY, x: event.clientX, t: performance.now(), id: event.pointerId, moved: false };
      try { handle.setPointerCapture(event.pointerId); } catch (_) {}
    });

    handle.addEventListener('pointermove', (event) => {
      if (!handleDrag) return;
      const dy = event.clientY - handleDrag.y;
      const dx = event.clientX - handleDrag.x;
      if (Math.hypot(dx, dy) > 8) handleDrag.moved = true;
      if (open && dy > 18 && dy > Math.abs(dx) * 1.15) {
        setOpen(false);
        handleDrag = null;
        try { handle.releasePointerCapture(event.pointerId); } catch (_) {}
      }
    });

    const finishHandle = (event) => {
      if (!handleDrag) return;
      const dy = event.clientY - handleDrag.y;
      const wasTap = !handleDrag.moved;
      const shouldOpen = !open && dy <= -24;
      const shouldClose = open && dy >= 24;
      handleDrag = null;
      try { handle.releasePointerCapture(event.pointerId); } catch (_) {}
      if (shouldOpen) setOpen(true);
      else if (shouldClose) setOpen(false);
      else if (wasTap && open) setOpen(false);
    };
    handle.addEventListener('pointerup', finishHandle);
    handle.addEventListener('pointercancel', finishHandle);
    handle.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(!open);
      }
    });
  }

  // Pri otvorenom menu: swipe down zatvorí, tap na prázdne miesto tiež.
  menu.addEventListener('pointerdown', (event) => {
    if (!open) return;
    if (event.target.closest('.wheel-cell')) return;
    drawerDrag = { y: event.clientY, x: event.clientX };
  });
  menu.addEventListener('pointermove', (event) => {
    if (!open || !drawerDrag) return;
    const dy = event.clientY - drawerDrag.y;
    const dx = event.clientX - drawerDrag.x;
    if (dy > 18 && dy > Math.abs(dx) * 1.15) {
      setOpen(false);
      drawerDrag = null;
    }
  });
  menu.addEventListener('pointerup', () => { drawerDrag = null; });
  menu.addEventListener('pointercancel', () => { drawerDrag = null; });
  menu.addEventListener('click', (event) => {
    if (!open) return;
    if (event.target.closest('.wheel-cell')) return;
    setOpen(false);
  });

  cells.forEach((cell) => {
    cell.addEventListener('click', (event) => {
      event.preventDefault();
      if (cell.classList.contains('is-active')) {
        setOpen(false);
        T.go(cell.dataset.target);
      } else {
        scrollToItem(cell, true);
      }
    });
  });

  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', () => setTimeout(update, 120));
  window.addEventListener('hashchange', () => syncToRoute(true));
  window.addEventListener('popstate', () => syncToRoute(true));

  // T.render sa volá aj pri startu (boot), keď T.go nie je použité.
  if (!T.__wheelRenderWrapped && typeof T.render === 'function') {
    const originalRender = T.render;
    T.__wheelRenderWrapped = true;
    T.render = function () {
      const result = originalRender.apply(this, arguments);
      syncToRoute(true);
      return result;
    };
  }

  // T.go používa history.pushState, ktorý nevyvolá hashchange — synchronizujeme ručne.
  if (!T.__wheelMenuWrapped && typeof T.go === 'function') {
    const originalGo = T.go;
    T.__wheelMenuWrapped = true;
    T.go = function (name, params) {
      const result = originalGo(name, params);
      if (open) setOpen(false);
      syncToRoute(true);
      return result;
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
  window.addEventListener('load', () => { init(); syncToRoute(false); });
  // Záloha, ak sa load už pri spustení skriptu stáhl alebo boot narazí neskôr.
  setTimeout(() => { init(); syncToRoute(false); }, 300);
})();