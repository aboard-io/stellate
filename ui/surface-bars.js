// THE BARS OF THE SONG ACROSS THE WINDOW: how wide they are (U.zoom) and which is the first in view (U.from). The song and a
// track's Movement show the same bars in the same places, and either of them moves both: by the wheel with Ctrl or Cmd, a
// pinch, two fingers, + and -, or the command song.zoom. Defines window.S88SurfaceBars.
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MOST = 12, STEP = 1.6;
const GLIDE = 180; // ms that a step by a button or a key takes, as on the Map

/** Coordinates in the drawing's own pixels, even when the page is scaled.
 * @param {HTMLElement} box
 * @param {(times:number)=>boolean} can
 * @param {(times:number,x:number,x0:number,dy:number)=>void} move
 * @param {HTMLElement} axis */
function pinch(box,can,move,axis=box) {
  return root.S88Pinch?.on(box,{can,
    /** @param {number} times @param {number} x @param {number} y @param {number} x0 @param {number} y0 */
    by(times,x,y,x0,y0) {
      const r=axis.getBoundingClientRect();
      if (!r.width) return;
      const scale=axis.clientWidth/r.width || 1;
      move(times,(x-r.left)*scale,(x0-r.left)*scale,(y0-y)*scale);
    }});
}
/** Keep the time under the fingers, with old and new time per pixel.
 * @param {number} first @param {number} x0 @param {number} x @param {number} before @param {number} after */
const anchored = (first,x0,x,before,after) => first + x0*before - x*after;

/** @param {any} g the page's helpers */
function make(g) {
  const shown = new Set(), { U } = g;
  U.from ||= 0;
  /** the first of the bars that can be at the left of BOX: the last are then at its right */
  const last = box => Math.max(0, g.bars() - (g.laneRoom(box) - 6) / g.barWide(box));
  /** the bars redrawn wherever they are shown, but not where they were moved by hand */
  const draw = but => {
    for (const q of shown) {
      if (q === but || !q.box.clientWidth) continue;
      if (but === undefined && q.zoom) q.zoom();
      else g.keep(q.draw);
    }
  };
  /** the zoom at which all of the song is seen in BOX: nothing goes further out */
  const whole = box => Math.min(1, g.zoomFor(box, g.bars()));
  /** the zoom K, with the bar that was at X0 px of the box at X now */
  function about(q, k, x, x0 = x, moving = true) {
    const head = g.headWide(q.box), before = 1 / g.barWide(q.box);
    U.zoom = clamp(k, whole(q.box), MOST);
    U.from = clamp(anchored(U.from,x0-head,x-head,before,1/g.barWide(q.box)), 0, last(q.box));
    draw(moving ? undefined : null);
  }
  /** A step that nobody's fingers make glides there. Another step meanwhile goes on from where this one was going, and a hand
   * that moves the bars, or another song, ends it where it is */
  /** @type {{ to: number, frame: number } | null} */
  let gliding = null;
  const still = () => { if (gliding) cancelAnimationFrame(gliding.frame); gliding = null; };
  root.S88Doc?.listeners.push((/** @type {string} */ why, /** @type {{ path: unknown[] }[]} */ ops = []) => {
    if (why === 'load' || ops.some(op => !op.path.length)) still();
  });
  /** To the zoom K. X: the px of the box whose bar stays there, or null for the whole song, from its first bar
   * @param {{ box: HTMLElement }} q @param {number} k @param {number | null} x */
  function glide(q, k, x) {
    const { box } = q, to = clamp(k, whole(box), MOST), from = U.zoom, first = U.from, long = g.bars();
    const px = x === null ? 0 : x - g.headWide(box), bar = first + px / g.barWide(box);
    still();
    const at = (/** @type {number} */ done) => {
      U.zoom = done < 1 ? from * (to / from) ** done : to;
      U.from = x === null ? first * (1 - done) : clamp(bar - px / g.barWide(box), 0, last(box));
      // The last frame uses the same zoom path. Arrange settles its own
      // controls without rebuilding the surface and laying it out again.
      draw(undefined);
    };
    const calm = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (calm || Math.abs(to / from - 1) < 0.001) return at(1);
    const began = performance.now(), mine = gliding = { to, frame: 0 };
    const step = (/** @type {number} */ now) => {
      if (gliding !== mine) return;
      if (g.bars() !== long) return still();
      // (the bars are out of sight: they are there when they are seen again)
      if (!box.isConnected || !box.clientWidth) { still(); U.zoom = to; if (x === null) U.from = 0; return; }
      const done = clamp((now - began) / GLIDE, 0, 1);
      if (done < 1) mine.frame = requestAnimationFrame(step); else gliding = null;
      at(1 - (1 - done) ** 3);
    };
    mine.frame = requestAnimationFrame(step);
  }
  /** what a hand does over Q: { box, view, draw, down }. down: moved up and down by so many px */
  function show(q) {
    shown.add(q);
    const { S88C: C, S88Pinch: Pinch } = root;
    const stops = [
      pinch(q.box, times => !!q.view() && (times > 1 ? U.zoom < MOST : U.zoom > whole(q.box) + 1e-6),
        (times,x,x0,dy) => {
          still();
          if (times !== 1 || x !== x0) about(q, U.zoom * times, x, x0);
          if (dy) q.down?.(dy);
        }),
      Pinch.keys(q.box, {
        step: way => C.exec('song.zoom', { by: STEP ** way }),
        all: () => C.exec('song.zoom', { by: 0 }),
      }),
    ];
    return () => { for (const stop of stops) stop(); shown.delete(q); if (!shown.size) still(); };
  }
  return {
    show, last, whole, still,
    /** nearer by so many times, about the middle of what is seen. 0: the whole song */
    zoom(by) {
      const q = [...shown].find(x => x.box.clientWidth);
      if (!q) return false;
      const head = g.headWide(q.box);
      if (!by) glide(q, whole(q.box), null);
      else glide(q, (gliding?.to ?? U.zoom) * by, head + (q.box.clientWidth - head) / 2);
      return true;
    },
    /** the bar at the left is another, moved by hand in Q */
    moved(/** @type {object | null} */ q, /** @type {number} */ from) { still(); U.from = from; draw(q); },
  };
}
root.S88SurfaceBars = { make, pinch, anchored };
})(window);
