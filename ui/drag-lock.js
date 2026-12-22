/* STELLATE 88 — Mobile Drag & Scroll Lock (window.S88DragLock)
 * Refcounted viewport & scroll-container lock while dragging/adjusting controls on touch devices.
 * Three layers:
 *   1. Adds html/body.s88-drag-lock (+ s88-touch-drag) for CSS overscroll/touch-action/overflow locking.
 *   2. Capturing non-passive touchmove preventDefault() so iOS Safari / Android Chrome cannot wiggle/pan.
 *   3. Scroll-position pinning on scrollable ancestors & major scroll containers while a drag is active.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    const api = factory();
    root.S88DragLock = api;
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      api.installAutoLock();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DRAG_LOCK_SELECTOR = [
    '[data-drag-lock]',
    '.p-slider',
    '.p-cube',
    '.raw-cube-cvs',
    '.raw-adsr-svg',
    '.raw-eq-svg',
    '.p-fx-svg',
    '.raw-auto-svg',
    '.raw-gq-svg',
    '.cof-svg',
    '.tonnetz-svg',
    '.cof-voices-svg',
    '.cof-row-grip',
    '.th-lfo-tile',
    '.raw-lfo-tile',
    '.n9-lfo-big-cvs',
    '.n9-lfo-cube-cvs',
    '.n9-mseg-svg',
    '.n9-flt-svg',
    '[data-mseg-pt]',
    '[data-mseg-crv]',
    '[data-flt-svg]',
    '.scene-resize',
    '[data-sec-resize]',
    '.op-lane-seg:not(.empty)',
    '.tf-lane-canvas',
    '.auto-pt',
    '.auto-lane-canvas',
    '.ne-note',
    '.ne-note-resize',
    '.ne-sub-tag',
    '.ne-sub-edge',
    '.nl-hit',
    '.ne-grid',
    '.ne-adj-canvas',
    '.st-vis-cvs',
    '.st-paint-cvs',
    '.st-pocket-cvs',
    '#vid-stage-cvs',
  ].join(', ');

  const SCROLL_CONTAINERS_SELECTOR = [
    '.arrange-wrap',
    '.raw-drawer-body',
    '.ne-body',
    '.cof-table',
    '.cof-voices-mount',
    '.studio-stage',
    '.raw-learn',
    '.wb-pane',
  ].join(', ');

  const IGNORE_INPUT_SELECTOR = 'input, textarea, select, .isl-mod-badge, .ne-key, .ne-step-head'; // (the note grid is panned by its edges)

  function createDragLock(win, doc) {
    const w = win || (typeof window !== 'undefined' ? window : null);
    const d = doc || (typeof document !== 'undefined' ? document : null);
    let activeCount = 0;
    let touchCount = 0;
    let lockedSnapshots = [];
    let autoInstalled = false;
    const activePointerReleases = new Map();

    const addClass = (el, cls) => {
      if (el && el.classList && typeof el.classList.add === 'function') {
        el.classList.add(cls);
      }
    };
    const removeClass = (el, cls) => {
      if (el && el.classList && typeof el.classList.remove === 'function') {
        el.classList.remove(cls);
      }
    };

    const snapshotContainers = originEl => {
      const seen = new Set();
      const list = [];
      const addSnap = el => {
        if (!el || seen.has(el)) return;
        seen.add(el);
        list.push({
          el,
          left: Number(el.scrollLeft) || 0,
          top: Number(el.scrollTop) || 0,
        });
      };
      if (d && typeof d.querySelectorAll === 'function') {
        const nodes = d.querySelectorAll(SCROLL_CONTAINERS_SELECTOR);
        for (let i = 0; i < nodes.length; i++) addSnap(nodes[i]);
      }
      let cur = originEl && originEl.parentElement ? originEl.parentElement : null;
      while (cur) {
        if (
          cur !== d.documentElement &&
          cur !== d.body &&
          ((cur.scrollWidth || 0) > (cur.clientWidth || 0) || (cur.scrollHeight || 0) > (cur.clientHeight || 0))
        ) {
          addSnap(cur);
        }
        cur = cur.parentElement;
      }
      return list;
    };

    const onTouchMove = ev => {
      if (activeCount <= 0) return;
      if (ev && ev.cancelable !== false && typeof ev.preventDefault === 'function') {
        ev.preventDefault();
      }
    };

    const onScroll = ev => {
      if (activeCount <= 0) return;
      const target = ev && ev.target;
      for (let i = 0; i < lockedSnapshots.length; i++) {
        const snap = lockedSnapshots[i];
        if (!target || target === snap.el) {
          if (snap.el.scrollLeft !== snap.left) snap.el.scrollLeft = snap.left;
          if (snap.el.scrollTop !== snap.top) snap.el.scrollTop = snap.top;
        }
      }
    };

    const releaseAll = () => {
      activeCount = 0;
      touchCount = 0;
      lockedSnapshots = [];
      for (const fn of Array.from(activePointerReleases.values())) {
        if (fn && fn._markReleased) fn._markReleased();
      }
      activePointerReleases.clear();
      if (d) {
        removeClass(d.documentElement, 's88-drag-lock');
        removeClass(d.body, 's88-drag-lock');
        removeClass(d.documentElement, 's88-touch-drag');
        removeClass(d.body, 's88-touch-drag');
      }
      if (w && typeof w.removeEventListener === 'function') {
        w.removeEventListener('touchmove', onTouchMove, true);
        w.removeEventListener('scroll', onScroll, true);
        w.removeEventListener('blur', onBlur);
      }
      if (d && typeof d.removeEventListener === 'function') {
        d.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };

    const onBlur = () => releaseAll();
    const onVisibilityChange = () => {
      if (d && d.visibilityState === 'hidden') releaseAll();
    };

    const acquire = opts => {
      const o = opts || {};
      const isTouch = o.pointerType === 'touch' || o.pointerType === 'pen';
      let released = false;

      if (activeCount === 0) {
        lockedSnapshots = snapshotContainers(o.el || null);
        if (d) {
          addClass(d.documentElement, 's88-drag-lock');
          addClass(d.body, 's88-drag-lock');
        }
        if (w && typeof w.addEventListener === 'function') {
          w.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
          w.addEventListener('scroll', onScroll, { capture: true });
          w.addEventListener('blur', onBlur);
        }
        if (d && typeof d.addEventListener === 'function') {
          d.addEventListener('visibilitychange', onVisibilityChange);
        }
      }
      activeCount++;
      if (isTouch) {
        touchCount++;
        if (d) {
          addClass(d.documentElement, 's88-touch-drag');
          addClass(d.body, 's88-touch-drag');
        }
      }

      const release = () => {
        if (released) return;
        released = true;
        if (activeCount > 0) activeCount--;
        if (isTouch && touchCount > 0) touchCount--;
        if (touchCount === 0 && d) {
          removeClass(d.documentElement, 's88-touch-drag');
          removeClass(d.body, 's88-touch-drag');
        }
        if (activeCount === 0) {
          releaseAll();
        }
      };
      release._markReleased = () => { released = true; };
      return release;
    };

    const installAutoLock = () => {
      if (autoInstalled || !d || !w || typeof d.addEventListener !== 'function') return;
      autoInstalled = true;

      d.addEventListener('pointerdown', ev => {
        if (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch') return;
        const tgt = ev.target;
        if (!tgt || typeof tgt.closest !== 'function') return;
        if (tgt.closest(IGNORE_INPUT_SELECTOR)) return;
        const hit = tgt.closest(DRAG_LOCK_SELECTOR);
        if (!hit) return;

        // NEVER call ev.preventDefault() on pointerdown so taps/clicks/dblclicks keep working natively.
        const pid = ev.pointerId != null ? ev.pointerId : 'mouse';
        if (activePointerReleases.has(pid)) {
          const prev = activePointerReleases.get(pid);
          activePointerReleases.delete(pid);
          prev();
        }
        const unlock = acquire({ el: hit, pointerId: pid, pointerType: ev.pointerType || 'mouse', tag: 'auto' });
        activePointerReleases.set(pid, unlock);

        const cleanup = endEv => {
          if (endEv && endEv.pointerId != null && ev.pointerId != null && endEv.pointerId !== ev.pointerId) return;
          w.removeEventListener('pointerup', cleanup, true);
          w.removeEventListener('pointercancel', cleanup, true);
          w.removeEventListener('touchend', onTouchEnd, true);
          w.removeEventListener('touchcancel', onTouchEnd, true);
          const fn = activePointerReleases.get(pid);
          if (fn) {
            activePointerReleases.delete(pid);
            fn();
          }
        };
        const onTouchEnd = tEv => {
          if (tEv && tEv.touches && tEv.touches.length > 0) return;
          cleanup(null);
        };
        w.addEventListener('pointerup', cleanup, true);
        w.addEventListener('pointercancel', cleanup, true);
        w.addEventListener('touchend', onTouchEnd, true);
        w.addEventListener('touchcancel', onTouchEnd, true);
      }, true);
    };

    return {
      acquire,
      releaseAll,
      isLocked: () => activeCount > 0,
      count: () => activeCount,
      installAutoLock,
      DRAG_LOCK_SELECTOR,
      SCROLL_CONTAINERS_SELECTOR,
    };
  }

  const defaultApi = createDragLock(
    typeof window !== 'undefined' ? window : null,
    typeof document !== 'undefined' ? document : null
  );
  defaultApi.createDragLock = createDragLock;
  defaultApi.DRAG_LOCK_SELECTOR = DRAG_LOCK_SELECTOR;
  defaultApi.SCROLL_CONTAINERS_SELECTOR = SCROLL_CONTAINERS_SELECTOR;
  return defaultApi;
});
