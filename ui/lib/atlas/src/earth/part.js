// @ts-check
// WHAT CAN BE DONE ON THE EARTH AND ALONG ITS TIME, as a part of a command graph: for createAtlas's `use`, or for the engine that a page has
// already (zoom-atlas/graph). Its state says where the eye is, which stretch of time is seen, and which place is open. What draws goes
// there (view.js), at once or `softly`. What the page has to say is asked of `look(world)`. MIT
import { about, along, closer, hold, least, onMap, under, CLOSEST, START } from './math.js';

/** @typedef {import('./math.js').Eye} Eye */
/** What the page knows. Time is any number that grows: years, or a place on a strip of them @typedef {import('../../../../../types/earth.js').EarthLook} Look */
/** @typedef {import('../../../../../types/earth.js').EarthState} State */
/** @typedef {import('../../../../../types/earth.js').XY} XY */
/** @typedef {import('../../../command-graph/index.js').Schema} Schema */

const HAIR = 1e-6;
/** what each command takes is what its `input` says @type {typeof import('../../../command-graph/index.js').part} */ const part = p => p;
/** @type {typeof import('../../../../../types/earth.js').earthPart} */
const earthPart = /** @template {string} N @template W @param {import('../../../../../types/earth.js').EarthPartOptions<N, W>} o @returns {import('../../../command-graph/index.js').Part<State, N>} */ ({ name = /** @type {N} */ ('earth'), look, state = {}, keys = {} }) => {
  /** @typedef {import('../../../command-graph/index.js').Context<State, unknown>} C */
  /** (the world is what the page says it is) */ const see = (/** @type {C} */ c) => look(/** @type {W} */ (c.world));
  const eyeOf = (/** @type {C} */ c) => c.state.eye ?? hold(START, see(c).win), num = (/** @type {number} */ minimum, /** @type {number} */ maximum) => ({ type: /** @type {const} */ ('number'), minimum, maximum }), soft = { type: /** @type {const} */ ('boolean') };
  /** What a command takes, all of it when nothing else is said @template {Record<string, Schema>} P @template {string} [R=keyof P & string] @param {P} properties @param {readonly R[]} [required] */
  const obj = (properties, required = /** @type {R[]} */ (Object.keys(properties))) => ({ type: /** @type {const} */ ('object'), properties, required });
  /** a stretch of time that is there @param {Look} w @param {number} at @param {number} long */
  const during = (w, at, long) => { const l = Math.max(w.short, Math.min(w.long, long)), a = w.begin + l / 2, b = w.end - l / 2; return { at: a >= b ? (w.begin + w.end) / 2 : Math.max(a, Math.min(b, at)), long: l }; };
  const runs = (/** @type {string} */ id, /** @type {import('../../../command-graph/index.js').Json} */ args) => ({ run: [/** @type {const} */ ([id, args])] });
  const step = (/** @type {1 | -1} */ d) => ({ can: (/** @type {C} */ c) => { const w = see(c); return Math.abs(during(w, w.at + d * c.state.long / 2, c.state.long).at - w.at) > HAIR || (d > 0 ? 'This is the latest there is.' : 'This is the earliest there is.'); }, does: (/** @type {C} */ c) => runs('time.scrub', { to: see(c).at + d * c.state.long / 2 }) });
  const near = (/** @type {number} */ by) => ({ can: (/** @type {C} */ c) => { const z = eyeOf(c).z, w = see(c); return by > 0 ? z < CLOSEST - HAIR || 'This is as close as it goes.' : z > least(w.win) + HAIR || 'This is all of the earth.'; }, does: () => runs('map.zoom', { by, soft: true }) });
  const span = (/** @type {number} */ by) => ({ can: (/** @type {C} */ c) => { const w = see(c); return by > 0 ? c.state.long < w.long - HAIR || 'This is all of the time there is.' : c.state.long > w.short + HAIR || 'This is as short as it gets.'; }, does: () => runs('time.span', { by }) });
  const go = (/** @type {number} */ x, /** @type {number} */ y) => ({ does: (/** @type {C} */ c) => { const { w, h } = see(c).win; return runs('map.pan', { x: x * w / 3, y: y * h / 3, soft: true }); } });
  const made = part({ name, local: true, passing: true, state: /** @type {State} */ ({ eye: null, softly: false, held: false, at: 0, long: 1, plays: false, open: null, ...state }),
    hints: c => [...(c.state.open === null ? [] : [{ command: 'map.shut', why: 'A place is open.' }]), { command: 'time.play', why: c.state.plays ? 'Time goes by.' : 'Time stands still.' }], commands: {
    'map.pan': { doc: 'Move the map, by so many pixels', touch: 'tap', input: obj({ x: num(-1e5, 1e5), y: num(-1e5, 1e5), soft }, ['x', 'y']), does: (c, a) => ({ set: { eye: along(eyeOf(c), a.x, a.y, see(c).win), softly: !!a.soft } }) },
    'map.zoom': { doc: 'Zoom the map, by so many doublings', touch: 'tap', input: obj({ by: num(-12, 12), at: obj({ x: num(-1e5, 1e5), y: num(-1e5, 1e5) }), soft }, ['by']),
      can: (c, a) => near(a.by).can(c), does: (c, a) => ({ set: { eye: closer(eyeOf(c), a.by, a.at ?? null, see(c).win), softly: !!a.soft } }) },
    'map.to': { doc: 'Go to a place on the map, by its degrees north and east', words: ['coordinates', 'latitude', 'longitude'], touch: 'tap', input: obj({ lat: num(-90, 90), lon: num(-180, 180), z: num(0, CLOSEST) }, ['lat', 'lon']), does: (c, a) => { const [x, y] = onMap(a.lon, a.lat); return { set: { eye: hold({ x, y, z: a.z ?? Math.max(eyeOf(c).z, 11) }, see(c).win), softly: true } }; } },
    'map.hold': { doc: 'Lay a finger on the map, which stops it, or lift it', touch: 'tap', input: obj({ on: { type: 'boolean' } }), can: (c, a) => c.state.held !== a.on || (a.on ? 'It is held already.' : 'Nothing holds it.'), does: (_, a) => ({ set: { held: a.on } }) },
    'map.in': { doc: 'Closer to the ground', words: ['zoom in'], keys: ['+', '='], touch: 'bar', ...near(1) }, 'map.out': { doc: 'Farther from the ground', words: ['zoom out'], keys: '-', touch: 'bar', ...near(-1) },
    'map.all': { doc: 'All that is on the map now', words: ['reset', 'overview', 'fit'], keys: '0', touch: 'bar', does: c => ({ set: { eye: about(see(c).spots(), see(c).win), softly: true, open: null } }) },
    'map.north': { doc: 'Go north', keys: 'ArrowUp', touch: 'more', ...go(0, 1) }, 'map.south': { doc: 'Go south', keys: 'ArrowDown', touch: 'more', ...go(0, -1) }, 'map.west': { doc: 'Go west', keys: 'Shift+ArrowLeft', touch: 'more', ...go(1, 0) }, 'map.east': { doc: 'Go east', keys: 'Shift+ArrowRight', touch: 'more', ...go(-1, 0) },
    'map.open': { doc: 'What there is at a place', words: ['read', 'show'], touch: 'tap', input: obj({ id: { type: 'string', minLength: 1, maxLength: 80 } }), can: (c, a) => see(c).has(a.id) || 'There is nothing there at this time.', does: (_, a) => ({ set: { open: a.id } }) },
    'map.near': { doc: 'Closer to a place', touch: 'tap', input: obj({ id: { type: 'string', minLength: 1, maxLength: 80 } }), can: (c, a) => !!see(c).spot(a.id) || 'There is nothing there at this time.', does: (c, a) => { const p = see(c).spot(a.id); return p ? { set: { eye: hold({ ...p, z: Math.min(CLOSEST, eyeOf(c).z + 2) }, see(c).win), softly: true } } : {}; } },
    'map.shut': { doc: 'Close the place', words: ['dismiss', 'back'], keys: 'Escape', touch: 'tap', can: c => c.state.open !== null || 'No place is open.', does: () => ({ set: { open: null } }) },
    'time.scrub': { doc: 'Go to another time', words: ['year', 'date', 'jump'], touch: 'tap', input: obj({ to: { type: 'number' } }), does: (c, a) => ({ set: { ...during(see(c), a.to, c.state.long), plays: false } }) },
    'time.span': { doc: 'See a longer or a shorter time at once, by so many doublings', touch: 'tap', input: obj({ by: num(-24, 24) }), can: (c, a) => span(a.by).can(c), does: (c, a) => ({ set: during(see(c), see(c).at, c.state.long * 2 ** a.by) }) },
    'time.edge': { doc: 'Move one end of the time that is seen, and leave the other where it is', words: ['longer', 'shorter', 'range'], touch: 'tap', input: obj({ end: { enum: ['from', 'to'] }, to: { type: 'number' } }),
      does: (c, a) => { const w = see(c), half = c.state.long / 2, from = w.at - half, to = w.at + half, [x, y] = a.end === 'from' ? [Math.max(w.begin, to - w.long, Math.min(to - w.short, a.to)), to] : [from, Math.min(w.end, from + w.long, Math.max(from + w.short, a.to))]; return { set: { ...during(w, (x + y) / 2, y - x), plays: false } }; } },
    'time.longer': { doc: 'More time at once', words: ['zoom out'], keys: ']', touch: 'bar', ...span(1) },
    'time.shorter': { doc: 'Less time at once', words: ['zoom in'], keys: '[', touch: 'bar', ...span(-1) },
    'time.on': { doc: 'Later on the map', words: ['next', 'forward'], keys: 'ArrowRight', touch: 'bar', ...step(1) }, 'time.off': { doc: 'Earlier on the map', words: ['previous', 'back'], keys: 'ArrowLeft', touch: 'bar', ...step(-1) },
    // (from the end it begins again. What stands still says where it is; what plays, the page knows)
    'time.play': { doc: 'Let time go by, or stop it', words: ['start', 'stop', 'pause', 'animate'], label: 'Play', keys: ' ', touch: 'bar', pressed: c => c.state.plays, can: c => { const w = see(c); return c.state.plays || c.state.long < w.end - w.begin - HAIR || 'All of time is on the map. See less of it at once first.'; },
      does: c => { const w = see(c); return { set: c.state.plays ? { plays: false, ...during(w, w.at, c.state.long) } : { plays: true, open: null, at: w.at >= during(w, w.end, c.state.long).at - HAIR ? during(w, w.begin, c.state.long).at : w.at } }; } },
    // ---- what the page tells of itself
    ended: { doc: 'Time came to its end', touch: 'inner', does: c => ({ set: { plays: false, at: during(see(c), see(c).end, c.state.long).at } }) },
    came: { doc: 'An address says where one is', touch: 'inner', does: (c, /** @type {{ at: number, long: number, eye?: Eye | null }} */ a) => ({ set: { plays: false, held: false, softly: false, open: null, ...during(see(c), a.at, a.long), ...(a.eye !== undefined ? { eye: a.eye && hold(a.eye, see(c).win) } : {}) } }) }
  } });
  for (const [k, c] of Object.entries(made.commands ?? {})) { c.goes = true; if (k in keys) c.keys = keys[k] ?? []; }
  return made;
};
/** The map as a thing for a hand (createHand): what is at a point, and what a press, a drag, a scroll and a pinch ask for. It knows of no page
 * @type {typeof import('../../../../../types/earth.js').earthGround} */
const earthGround = o => {
  /** @typedef {{ t: number, x: number, y: number }} Step */
  /** @type {{ x: number, y: number, x0: number, y0: number, moving: boolean, touch: boolean, track: Step[] } | null} */ let f = null;
  const win = () => { const { w, h } = o.box(); return { w, h }; }, seen = (/** @type {XY} */ p) => o.marks().map(m => ({ m, d: Math.hypot(m.x - p.x, m.y - p.y) - m.r })).filter(q => q.d <= (o.coarse?.() ? 14 : 5)).sort((a, b) => a.d - b.d)[0]?.m;
  /** @type {import('../../../../../types/earth.js').EarthGround} */ const s = {
    box: o.box,
    place: p => { const m = seen(p); if (m) return { mark: m.id }; const q = under(o.eye(), win(), p); return { x: (q.x % 1 + 1) % 1, y: q.y }; },
    point: q => { if ('mark' in q) { const m = o.marks().find(m => m.id === q.mark); return m ? { x: m.x, y: m.y } : null; } const { w, h } = win(), e = o.eye(), d = q.x - e.x, k = 2 ** e.z; return { x: w / 2 + (d - Math.round(d)) * k, y: h / 2 + (q.y - e.y) * k }; },
    tap: q => { if ('mark' in q) o.run('map.open', { id: q.mark }); else o.run('map.shut'); },
    down: e => { o.run('map.hold', { on: true }); f = { x: e.x, y: e.y, x0: e.x, y0: e.y, moving: false, touch: e.pointerType === 'touch', track: e.timeStamp === undefined ? [] : [{ t: e.timeStamp, x: e.x, y: e.y }] }; },
    move: e => {
      if (!f) return; if (!f.moving) { if (Math.hypot(e.x - f.x0, e.y - f.y0) < (f.touch ? 7 : 4)) return; f.moving = true; }
      if (e.x !== f.x || e.y !== f.y) o.run('map.pan', { x: e.x - f.x, y: e.y - f.y }); f.x = e.x; f.y = e.y;
      if (e.timeStamp !== undefined) { f.track.push({ t: e.timeStamp, x: e.x, y: e.y }); while (f.track.length > 2 && e.timeStamp - /** @type {Step} */ (f.track[0]).t > 90) f.track.shift(); }
    },
    /** the end of a drag, which may throw it. Was it one? */ lift: e => {
      if (!f) return false; const { moving, track } = f, a = track[0], b = track[track.length - 1]; f = null; o.run('map.hold', { on: false });
      if (moving && a && b && b.t > a.t && (e.timeStamp ?? b.t) - b.t < 60) { const k = 240 / (b.t - a.t), x = (b.x - a.x) * k, y = (b.y - a.y) * k; if (Math.hypot(x, y) > 24) o.run('map.pan', { x, y, soft: true }); }
      return moving;
    },
    up: e => { const q = f && !f.moving ? s.place(e) : null; if (!s.lift(e) && q) s.tap(q); },
    let: () => { if (f) { f = null; o.run('map.hold', { on: false }); } },
    get moving() { return !!f?.moving; },
    scroll: (x, y) => { o.run('map.pan', { x: -x, y: -y }); },
    pinch: (by, p, soft = false) => { o.run('map.zoom', { by: Math.max(-12, Math.min(12, Math.log2(by))), at: { x: p.x, y: p.y }, soft }); }
  };
  return s;
};
export { earthGround, earthPart };
