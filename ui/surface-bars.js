// THE BARS OF THE SONG ACROSS THE WINDOW: how wide they are (U.zoom) and which is the first in view (U.from). The song and a
// track's Movement show the same bars in the same places, and either of them moves both: by the wheel with Ctrl or Cmd, a
// pinch, two fingers, + and -, or the command song.zoom. Defines window.S88SurfaceBars.
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MOST = 12, STEP = 1.6;

/** @param {any} g the page's helpers */
function make(g) {
  const shown = new Set(), { U } = g;
  U.from ||= 0;
  /** the first of the bars that can be at the left of BOX: the last are then at its right */
  const last = box => Math.max(0, g.bars() - (g.laneRoom(box) - 6) / g.barWide(box));
  /** the bars redrawn wherever they are shown, but not where they were moved by hand */
  const draw = but => g.keep(() => { for (const q of shown) if (q !== but && q.box.clientWidth) q.draw(); });
  /** the zoom K, with what is at X of the window left there */
  function about(q, k, x) {
    const by = x - q.box.getBoundingClientRect().left - g.headWide(q.box);
    const bar = U.from + by / g.barWide(q.box);
    U.zoom = clamp(k, Math.min(1, U.zoom), MOST);
    U.from = clamp(bar - by / g.barWide(q.box), 0, last(q.box));
    draw();
  }
  /** what a hand does over Q: { box, view, draw } */
  function show(q) {
    shown.add(q);
    const stop = root.S88Zoom.bind(q.box, {
      view: () => q.box, box: q.view, busy: () => true, min: 0, max: MOST,
      scale: () => U.zoom, about: (k, x) => about(q, k, x),
      pan: x => { U.from = clamp(U.from + x / g.barWide(q.box), 0, last(q.box)); draw(); },
      step: way => root.S88C.exec('song.zoom', { by: STEP ** way }), all: () => root.S88C.exec('song.zoom', { by: 0 }),
    }).stop;
    return () => { stop(); shown.delete(q); };
  }
  return {
    show, last,
    /** nearer by so many times, about the middle of what is seen. 0: the whole song */
    zoom(by) {
      const q = [...shown].find(x => x.box.clientWidth);
      if (!q) return false;
      if (!by) { U.zoom = 1; U.from = 0; draw(); return true; }
      const r = q.box.getBoundingClientRect(), head = g.headWide(q.box);
      about(q, U.zoom * by, r.left + head + (r.width - head) / 2);
      return true;
    },
    /** the bar at the left is another, moved by hand in Q */
    moved(q, from) { U.from = from; draw(q); },
  };
}
root.S88SurfaceBars = { make };
})(window);
