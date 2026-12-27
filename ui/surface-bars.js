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
  /** the same in the next frame, once: a hand may move more often than the page is seen */
  let due = 0;
  const soon = () => { due ||= requestAnimationFrame(() => { due = 0; draw(); }); };
  /** the zoom at which all of the song is seen in BOX: nothing goes further out */
  const whole = box => Math.min(1, g.zoomFor(box, g.bars()));
  /** X of the window as px of the box, which is drawn larger whole for larger type (ui/surface.js) */
  const inside = (box, x) => {
    const r = box.getBoundingClientRect();
    return (x - r.left) * (box.clientWidth / r.width || 1);
  };
  /** the zoom K, with the bar that was at X0 px of the box at X now */
  function about(q, k, x, x0 = x, show = draw) {
    const head = g.headWide(q.box), bar = U.from + (x0 - head) / g.barWide(q.box);
    U.zoom = clamp(k, whole(q.box), MOST);
    U.from = clamp(bar - (x - head) / g.barWide(q.box), 0, last(q.box));
    show();
  }
  /** what a hand does over Q: { box, view, draw, down }. down: moved up and down by so many px */
  function show(q) {
    shown.add(q);
    const { S88C: C, S88Pinch: Pinch } = root;
    const stops = [
      Pinch.on(q.box, {
        // (no further than all of the song: then the same gesture leaves for the map)
        can: times => !!q.view() && (times > 1 ? U.zoom < MOST : U.zoom > whole(q.box) + 1e-6),
        by(times, x, y, x0, y0) {
          if (times !== 1 || x !== x0) about(q, U.zoom * times, inside(q.box, x), inside(q.box, x0), soon);
          if (y !== y0) q.down?.((y0 - y) * (q.box.clientWidth / q.box.getBoundingClientRect().width || 1));
        },
      }),
      Pinch.keys(q.box, {
        step: way => C.exec('song.zoom', { by: STEP ** way }),
        all: () => C.exec('song.zoom', { by: 0 }),
      }),
    ];
    return () => { for (const stop of stops) stop(); shown.delete(q); };
  }
  return {
    show, last, whole,
    /** nearer by so many times, about the middle of what is seen. 0: the whole song */
    zoom(by) {
      const q = [...shown].find(x => x.box.clientWidth);
      if (!q) return false;
      if (!by) { U.zoom = whole(q.box); U.from = 0; draw(); return true; }
      const head = g.headWide(q.box);
      about(q, U.zoom * by, head + (q.box.clientWidth - head) / 2);
      return true;
    },
    /** the bar at the left is another, moved by hand in Q */
    moved(q, from) { U.from = from; draw(q); },
  };
}
root.S88SurfaceBars = { make };
})(window);
