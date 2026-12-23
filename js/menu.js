/* Hlavné menu: swipe nahor na grip otvára priehľadný full-screen panel
   s odkazmi na všetky časti aplikácie. Zatvorenie: swipe down, tap mimo
   odkaz alebo tap/Enter na grip. Bez karuselu, glass efektov a per-frame
   výpočtov — statické odkazy a len jedna trieda/transform. */
(function () {
  'use strict';
  const T = window.T;
  const menu = document.getElementById('wheelMenu');
  const handle = document.getElementById('wheelHandle');
  if (!T || !menu || !handle) return;

  const links = Array.from(menu.querySelectorAll('.menu-link'));
  if (!links.length) return;

  let open = false;
  let initialized = false;
  let handleDrag = null;
  let menuDrag = null;

  function syncCurrent() {
    const current = (T.route && T.route.name) || 'home';
    links.forEach((link) => {
      const on = link.dataset.target === current;
      link.classList.toggle('is-current', on);
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    menu.classList.toggle('open', open);
    menu.inert = !open;
    handle.setAttribute('aria-expanded', String(open));
    handle.setAttribute('aria-label', open ? 'Zavrieť menu' : 'Otvoriť menu');
    if (open) {
      syncCurrent();
      const current = menu.querySelector('.is-current');
      if (current && typeof current.focus === 'function') current.focus({ preventScroll: true });
    } else {
      handle.focus({ preventScroll: true });
    }
  }

  // Grip: swipe nahor otvára, swipe down/tap pri otvorenom zatvára.
  handle.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    handleDrag = { y: event.clientY, x: event.clientX, id: event.pointerId, moved: false };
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

  // Menu: swipe down / tap mimo odkaz zatvára; odkaz naviguje a zavrie menu.
  menu.addEventListener('pointerdown', (event) => {
    if (!open) return;
    if (event.target.closest('.menu-link')) return;
    menuDrag = { y: event.clientY, x: event.clientX };
  });
  menu.addEventListener('pointermove', (event) => {
    if (!open || !menuDrag) return;
    const dy = event.clientY - menuDrag.y;
    const dx = event.clientX - menuDrag.x;
    if (dy > 18 && dy > Math.abs(dx) * 1.15) {
      setOpen(false);
      menuDrag = null;
    }
  });
  menu.addEventListener('pointerup', () => { menuDrag = null; });
  menu.addEventListener('pointercancel', () => { menuDrag = null; });
  menu.addEventListener('click', (event) => {
    if (!open) return;
    if (event.target.closest('.menu-link')) {
      setOpen(false);
      return; // default prenesie na #/...
    }
    setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) setOpen(false);
  });

  window.addEventListener('hashchange', syncCurrent);
  window.addEventListener('popstate', syncCurrent);

  if (T.go && !T.__menuGoWrapped) {
    const originalGo = T.go;
    T.__menuGoWrapped = true;
    T.go = function (name, params) {
      if (open) setOpen(false);
      const result = originalGo(name, params);
      syncCurrent();
      return result;
    };
  }

  function init() {
    if (initialized) return;
    initialized = true;
    menu.inert = true;
    syncCurrent();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
  window.addEventListener('load', init);
  setTimeout(init, 300);
})();