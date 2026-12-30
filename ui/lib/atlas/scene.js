// @ts-check
// A VIEW OF A SPACE AS A LIST OF THINGS TO DRAW (docs/ZUI-MATH.md, 8 and 12). It says what it wants loaded, and gives
// rectangles, words and pictures in the window's units, back to front. It never asks what draws them. Words are measured
// with one function the host gives. No page in it.
//   src/core/walk.js     what is seen, where it is and how open
//   src/core/gather.js   the names of what is in a thing, and what is too small to have one
//   src/core/held.js     headings and frames held at the edge
//   src/core/look.js     colors
//   src/core/label.js    words in a box
//   src/core/picture.js  the marks of what is seen; page.js those of a text
// Here is only what one frame leaves for the next, and what lies under a point. MIT
import * as A from './math.js';
import { count, setIn, typeOf } from './src/core/label.js';
import { PARTS, inkOn, lookFor, lum, mix } from './src/core/look.js';
import { picture } from './src/core/picture.js';
import { walk, want } from './src/core/walk.js';
/** @typedef {import('./index.js').View} View */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {{ w: number, h: number }} Size */
/** @typedef {import('./src/core/look.js').Look} Look */
/** @typedef {ReturnType<typeof import('./space.js').create>} Space */
/** @typedef {import('./src/core/walk.js').Shown} Shown */
/** @typedef {import('./src/core/walk.js').Kept} Kept */
/** A held heading. column: what a press on it makes fill the window. opens: a press opens the thing
 * @typedef {Rect & { id: string, column?: import('./src/core/heads.js').HeadAt['column'], opens?: boolean }} Bar */
/** like: a kind of thing to light everywhere. from, turn: where things were on the screen before the map was turned about,
 * and how far they have come, 0..1. under: how many of what is found each container holds. calm: 'lit' pales the rest,
 * 'sparse' leaves it an outline. unit: type times larger. soon: chunks a flight will need. end: where a flight ends, whose
 * chunks are asked for first. look: a theme made ready (src/look/compile.js), or else ground: one by its name. pointed,
 * changed: what the hand is over, and what is new. hide: a thing the host draws itself (locked)
 * @typedef {{ layer?: string | undefined, chosen?: string | null | undefined, found?: ReadonlySet<string> | null | undefined, still?: boolean | undefined,
 *   end?: View | null | undefined, hide?: string | null | undefined, under?: Readonly<Record<string, number>> | null | undefined,
 *   calm?: import('./index.js').Calm | undefined, unit?: number | undefined, ground?: string | undefined, look?: Look | undefined,
 *   pointed?: string | null | undefined, changed?: ReadonlySet<string> | undefined, soon?: Iterable<string, unknown, unknown> | undefined,
 *   like?: string | undefined, turn?: number | undefined, from?: ReadonlyMap<string, Rect> | null | undefined }} Asks */
/** one frame. busy: there is more to come without anything being done. holes: how much of what is seen is not here yet
 * @typedef {{ list: import('./index.js').Op[], busy: boolean, holes: number }} Frame */
/** @typedef {ReturnType<typeof create>} Scene */

const inBox = (/** @type {Rect} */ b, /** @type {number} */ x, /** @type {number} */ y) =>
  x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

/** icon: the sign of a kind of thing, a path in a square of 24, '' for none. unit: how large a "pixel" of the rules is in this window's
 * units (a terminal's half cell is about 8 px, so 1/8). top: what the bar over the map takes
 * @param {{ space: Space, measure: (text: string, weight: number) => number, unit?: number | undefined, top?: number | undefined,
 *   ground?: string | undefined, look?: Look | undefined, lineSize?: number | undefined, heat?: Map<string, number> | undefined,
 *   icon?: ((like: string) => string) | undefined }} o */
function create(o) {
  const { space } = o, first = o.unit || 1, top = o.top || 0;
  /** a font has come, and words have other widths */ let stale = false;
  let unit = first, look = lookFor(o.look || o.ground), type = typeOf(o.measure, unit * look.scale, look);
  /** at what size a thing shows what is in it */
  let far = 0;
  /** @type {Kept} */ let kept = { open: new Map(), sizes: new Map(), packed: new Set(), fresh: new Map() };
  /** @type {Shown[]} */ let shown = [];
  /** @type {Map<string, Shown>} */ let byId = new Map();
  /** Only held headings have a separate hit area. @type {Bar[]} */ let bars = [], /** @type {number} */ names = 0;

  /** @param {View} v @param {Size} win @param {number} dt ms since the last one @param {Asks} [q] @returns {Frame} */
  function build(v, win, dt, q = {}) {
    const was = look.geometry;
    look = q.look || o.look || lookFor(q.ground === 'paper' && o.ground || q.ground, look);
    unit = q.unit || unit;
    // (a theme that only paints otherwise lays nothing out again)
    if (look.geometry !== was || stale) type = typeOf(o.measure, unit * look.scale, look);
    stale = false;
    if (unit * look.scale !== type.unit) type = { ...type, unit: unit * look.scale, fits: new Map() };
    far = A.FAR * Math.sqrt(unit / first) * first * look.open.at / 200;
    space.begin();
    if (q.soon) for (const id of q.soon) space.soon(id, 0);
    const asked = { space, type, far, win, top, dt: look.motion.open ? dt / look.motion.open : 1e6, look, heat: o.heat, icon: o.icon, was: kept, q };
    if (q.end) want(q.end, asked);
    const seen = walk(v, asked), drawn = picture(seen.steps, { space, type, win, top, look, icon: o.icon });
    space.end();
    setIn(drawn.list, look);
    kept = seen.next;
    ({ shown, byId } = seen);
    ({ bars, names } = drawn);
    return { list: drawn.list, busy: seen.busy, holes: seen.holes };
  }
  /** Held headings are drawn last, so hit them first. @param {number} x @param {number} y @returns {Shown | null} */
  function bar(x, y) {
    const b = bars.findLast(q => inBox(q, x, y));
    return b && byId.get(b.id) || null;
  }
  return {
    build, bar,
    /** the held heading itself, with what a press on it does @param {number} x @param {number} y @returns {Bar | null} */
    barAt: (x, y) => bars.findLast(q => inBox(q, x, y)) || null,
    /** what words were measured with is no longer true: they are measured again */
    forget() { stale = true; },
    /** the look that the last list was made with */
    get look() { return look; },
    get bars() { return bars; },
    /** where in the list the held names begin, which lie over all the rest */
    get names() { return names; },
    get shown() { return shown; },
    /** @param {number} x @param {number} y @returns {Shown | null} */
    at: (x, y) => bar(x, y) || shown.findLast(s => inBox(s, x, y)) || null,
    /** what the eye faces: the deepest thing over the middle that is at least half the window either way
     * @param {Size} win @param {((id: string) => boolean) | null} [ok] @returns {Shown | null} */
    facing: (win, ok = null) => shown.findLast(s => s.kind !== 'bundle' && (!ok || ok(s.id)) && s.x <= win.w / 2 && s.x + s.w >= win.w / 2
      && s.y <= win.h / 2 && s.y + s.h >= win.h / 2 && A.cover(s, win) >= 0.4) || null,
    /** @param {string} id @returns {Shown | null} */
    of: id => byId.get(id) || null,
    open: (/** @type {string} */ id) => kept.open.get(id) || 0,
  };
}
export { create, mix, inkOn, count, lum, PARTS };
