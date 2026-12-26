// @ts-check
// WHAT KINDS DRAW ON THEIR THINGS (`draw` in types/plugin.d.ts): which picture there is room for, made once for a size and kept
// until the thing, the look or the size is another. New ones get a few ms of a frame, and the rest wait for the next. MIT
import { BUDGET, drawing, placed } from '../draw/pen.js';

/** the least room under a name, in px at type 1 */
const LEVELS = /** @type {const} */ ([['page', 360, 240], ['face', 150, 90], ['glance', 56, 20]]);
const PER_FRAME = 4, FIRST = 10, SLOW = 8, TIMES = 3, KEPT = 900;
/** What is all picture is made at sizes a step apart, and shown a little larger or smaller between them. So things that are as wide
 * as each other are made for one size at one time, and what one of them has room for, all have: the names in the rows of a table */ const STEP = 1.125;

/** @param {any} app @param {() => void} wake asks for another frame */
function createFaces(app, wake) {
  /** @type {Map<string, { d: any, level: string, thing: any, look: any, how: any, measure: any, on: string, asked: string, stale?: boolean }>} */ const kept = new Map();
  /** what went wrong, by kind. After three times a kind draws nothing more @type {Map<string, number>} */ const bad = new Map();
  /** @type {Set<string>} */ const told = new Set();
  /** how many of a kind were slow, one after another @type {Map<string, number>} */ const lag = new Map();
  let spent = 0, frame = -1;

  /** @param {string} kind @param {any} thing @param {string} what @param {unknown} e */
  function fault(kind, thing, what, e) {
    const at = `${app.kindAs(thing).owner} kinds.${kind}.draw`, first = !told.has(kind + what);
    told.add(kind + what);
    // (a slow one is no fault: it is told of in the console, and goes on)
    if (what === 'slow') { if (first) console.warn(at + ': ' + /** @type {Error} */ (e).message); return; }
    bad.set(kind, (bad.get(kind) || 0) + 1);
    if (first) app.blame('kind.draw', at, e, thing.id);
  }
  /** the picture for so much room, or null when the kind has none
   * @param {any} t @param {number} w @param {number} h px at type 1 @param {any} measure
   * @param {string} on the color of the thing */
  function made(t, w, h, measure, on) {
    const { id: kind, kind: k, owner } = app.kindAs(t), look = app.look;
    if (k.bare && w >= 6) {
      const to = STEP ** Math.round(Math.log(w) / Math.log(STEP));
      h *= to / w;
      w = to;
    }
    let at = LEVELS.findIndex(([n, a, b]) => k.draw?.[n] && w >= a && h >= b);
    // (one that is all picture has it at any size)
    if (k.bare && at < 0 && w >= 6 && h >= 3) at = LEVELS.findLastIndex(([n]) => k.draw?.[n]);
    if (at < 0 || (bad.get(kind) || 0) >= TIMES) return null;
    const [level] = LEVELS[at], how = k.draw[level], was = kept.get(t.id);
    const near = was && !was.stale && was.thing === t && was.look === look && was.how === how && was.measure === measure && was.on === on;
    const loose = k.bare ? 8 : 16;
    // (what is all picture fills its place, so it is made again as soon as its sides are to each other as they were not)
    const same = !k.bare || near && Math.abs(was.d.h * w / was.d.w - h) < 1.5;
    // (one that is all picture is made for its own size once it stands still, so that those of one kind show the same)
    const off = k.bare && was && Math.max(Math.abs(was.d.w - w), Math.abs(was.d.h - h)) > .5, still = was?.asked === w + '|' + h;
    if (was) was.asked = w + '|' + h;
    if (near && same && Math.abs(was.d.w - w) <= was.d.w / loose && Math.abs(was.d.h - h) <= was.d.h / loose && !(off && still)) {
      if (off) wake();
      return was.d;
    }
    const now = Math.floor(performance.now() / 12);
    if (now !== frame) { frame = now; spent = 0; }
    // (what shows nothing yet goes before what only has to be better)
    if (spent > (was ? PER_FRAME : FIRST)) {
      // (the one there is does for a moment, a little larger or smaller, so that nothing goes out while the map moves)
      wake();
      return was && was.thing === t && was.look === look ? was.d : null;
    }
    const before = performance.now(), color = look.colorOf(kind, k.color);
    try {
      const d = drawing(how, t, w, h, { measure, look, budget: k.bare ? BUDGET.page : BUDGET[level], base: app.baseOf(t, level),
        sign: name => app.signOf(name, owner), paint: (name, word) =>
          look.paintOn(look.names[owner + ':' + name] ? owner + ':' + name : named(look, name), on, color, !!word) });
      kept.delete(t.id);
      kept.set(t.id, { d, level, thing: t, look, how, measure, on, asked: w + '|' + h });
      if (kept.size > KEPT) kept.delete(/** @type {string} */ (kept.keys().next().value));
      if (d.over) fault(kind, t, 'over', Error(`${level} draws more than ${k.bare ? BUDGET.page : BUDGET[level]} letters and shapes`));
      if (d.faults.length) fault(kind, t, d.faults[0], Error(d.faults[0]));
      const ms = performance.now() - before;
      spent += ms;
      // (the first of a kind is slow while the browser reads its code, and any one may be while the machine does something
      // else: it is the picture's own fault when it is so each time)
      const late = ms > SLOW ? (lag.get(kind) || 0) + 1 : 0;
      lag.set(kind, late);
      if (late >= TIMES) fault(kind, t, 'slow', Error(`${level} took ${Math.round(ms)} ms, and so did the ones before it`));
      return d;
    } catch (e) {
      fault(kind, t, 'throws', e);
      return null;
    }
  }
  /** @param {any} look @param {string} name */
  function named(look, name) {
    if (look.names[name] || name === 'kind' || name === 'on-kind') return name;
    throw Error(`there is no color "${name}"`);
  }
  return {
    /** what the scene asks for each thing: how it is drawn, or null for what has no picture @param {string} id */
    face(id) {
      const t = app.thing(id);
      if (!t || !app.kindAs(t).kind.draw) return null;
      const draw = (/** @type {any} */ { x, y, w, h, unit, a, measure, on }) => {
        const d = w > 0 && h > 0 ? made(t, w / unit, h / unit, measure, on) : null;
        if (!d) kept.delete(id);
        // (one that is all picture is as wide as its place: what is along it stays under what is over it)
        const across = d ? w / unit / d.w : 1, scale = !d || app.kindAs(t).kind.bare ? across : Math.min(across, h / unit / d.h);
        return d ? [placed(d, { x: x + (w - d.w * unit * scale) / 2, y, unit: unit * scale, a, id: id + ' drawing' })] : [];
      };
      // (with things in it, it is only drawn as long as it is closed)
      draw.closed = !!t.count;
      draw.bare = !!app.kindAs(t).kind.bare;
      return draw;
    },
    level: (/** @type {string} */ id) => kept.get(id)?.level,
    /** all are to be drawn again. Until its turn comes, each is seen as it was */
    clear() { for (const q of kept.values()) q.stale = true; },
  };
}
export { createFaces };
