// @ts-check
// WHAT KINDS DRAW ON THEIR THINGS (`draw` in types/plugin.d.ts): which picture there is room for, made once for a size and kept
// until the thing, the look or the size is another. New ones get a few ms of a frame, and the rest wait for the next. MIT
import { BUDGET, drawing, placed } from '../draw/pen.js';

/** the least room under a name, in px at type 1 */
const LEVELS = /** @type {const} */ ([['page', 360, 240], ['face', 150, 90], ['glance', 56, 20]]);
const PER_FRAME = 4, SLOW = 8, TIMES = 3, KEPT = 600;

/** @param {any} app @param {() => void} wake asks for another frame */
function createFaces(app, wake) {
  /** @type {Map<string, { d: any, level: string, thing: any, look: any, how: any, measure: any, on: string }>} */ const kept = new Map();
  /** what went wrong, by kind. After three times a kind draws nothing more @type {Map<string, number>} */ const bad = new Map();
  /** @type {Set<string>} */ const told = new Set();
  let spent = 0, frame = -1;

  /** @param {string} kind @param {any} thing @param {string} what @param {unknown} e */
  function fault(kind, thing, what, e) {
    bad.set(kind, (bad.get(kind) || 0) + 1);
    if (!told.has(kind + what)) { told.add(kind + what); app.blame('kind.draw', `${app.kindAs(thing).owner} kinds.${kind}.draw`, e, thing.id); }
  }
  /** the picture for so much room, or null when the kind has none
   * @param {any} t @param {number} w @param {number} h px at type 1 @param {any} measure
   * @param {string} on the color of the thing */
  function made(t, w, h, measure, on) {
    const { id: kind, kind: k, owner } = app.kindAs(t), look = app.look;
    const at = LEVELS.findIndex(([n, a, b]) => k.draw?.[n] && w >= a && h >= b);
    if (at < 0 || (bad.get(kind) || 0) >= TIMES) return null;
    const [level] = LEVELS[at], how = k.draw[level], was = kept.get(t.id);
    const near = was && was.thing === t && was.look === look && was.how === how && was.measure === measure && was.on === on;
    if (near && Math.abs(was.d.w - w) <= was.d.w / 16 && Math.abs(was.d.h - h) <= was.d.h / 16) return was.d;
    const now = Math.floor(performance.now() / 12);
    if (now !== frame) { frame = now; spent = 0; }
    if (spent > PER_FRAME) { wake(); return near ? was.d : null; }
    const before = performance.now(), color = look.colorOf(kind, k.color);
    try {
      const d = drawing(how, t, w, h, { measure, look, budget: BUDGET[level], base: app.baseOf(t, level),
        sign: name => app.signOf(name, owner), paint: (name, word) =>
          look.paintOn(look.names[owner + ':' + name] ? owner + ':' + name : named(look, name), on, color, !!word) });
      kept.delete(t.id);
      kept.set(t.id, { d, level, thing: t, look, how, measure, on });
      if (kept.size > KEPT) kept.delete(/** @type {string} */ (kept.keys().next().value));
      if (d.over) fault(kind, t, 'over', Error(`${level} draws more than ${BUDGET[level]} letters and shapes`));
      if (d.faults.length) fault(kind, t, d.faults[0], Error(d.faults[0]));
      const ms = performance.now() - before;
      spent += ms;
      if (ms > SLOW) fault(kind, t, 'slow', Error(`${level} took ${Math.round(ms)} ms`));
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
        return d ? [placed(d, { x, y, unit, a, id: id + ' drawing' })] : [];
      };
      // (with things in it, it is only drawn as long as it is closed)
      draw.closed = !!t.count;
      return draw;
    },
    level: (/** @type {string} */ id) => kept.get(id)?.level,
    clear() { kept.clear(); },
  };
}
export { createFaces };
