// @ts-check
// THE MAP ITSELF, with no page in it (docs/ZUI.md, 8): where the eye is, what is chosen, the lock and its way in and out, the scope, the size of type. The time is
// given to it, so a test runs an hour of use in a second, and a terminal, a plug-in or a page all have the same map. What can be done to it is commands.js, and nothing
// else changes it. A command says what is to be, in the state of an engine (ui/lib/command-graph/engine.js), and the map goes there (`follow`) and says when it has come. A host
// calls run(), tick() and, for what is locked, answers the hooks. MIT
import * as A from './math.js';
import * as Lock from './lock.js';
import * as Space from './space.js';
import * as Scene from './scene.js';
import { guided, keyOf, part } from './commands.js';
import { createEngine } from '../command-graph/engine.js';
import { same } from '../command-graph/json.js';
import { places, rules } from './src/core/places.js';
import * as SHELLS from './src/core/shells.js';
import { FILL, sight } from './src/core/sight.js';
import { tongue } from '../command-graph/tongue.js';
const IN_MS = 220, OUT_MS = 260, ZOOM_MS = 150, TURN_MS = 520, BACK = 0.62, HEAT_MS = 900;
/** @typedef {import('./math.js').View} View */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {import('./index.js').Lock} LockNow */
/** @typedef {import('./index.js').Found} Found */
/** @typedef {import('./index.js').MoreSource} MoreSource */
/** @typedef {import('../../../types/data.js').Json} Json */
/** @typedef {import('./commands.js').Slice} Slice */
/** @typedef {import('./commands.js').Shown} Shown */
/** @typedef {import('./commands.js').Target} Target */
/** @typedef {import('./src/core/look.js').Look} Look */
/** @typedef {import('./space.js').Space} Space */
/** @typedef {ReturnType<typeof Scene.create>} Scene */
/** where a map's things come from, with all that it may have besides @typedef {import('./index.js').Source & MoreSource & import('./index.js').Turning & { likes?: import('./commands.js').Like[] }} MapSource */
/** what a person has set, and undo gives back. All of it can be written down @typedef {import('./commands.js').Look & { type: number }} Settings */
/** what is seen of the map: what commands may ask, and what the map asks itself (src/core/sight.js)
 * @typedef {import('./commands.js').World & { least(): number, spot(ok?: ((id: string) => boolean) | null): { id: string, eye: number[] } | null }} Sight */
/** the engine, as far as the map goes by it. What the state of a part is, its reader knows @typedef {Pick<ReturnType<typeof createEngine>, 'context' | 'registry' | 'run' | 'can' | 'inner' | 'on' | 'heard' | 'aside' | 'parts' | 'slice'> & { readonly slices: Readonly<Record<string, unknown>> }} Engine */
/** What is open, or on its way in or out. n: the thing. w: its place. from: where the eye was before. a: where it was in the window, and view: where the eye was, when the way in began. going: '' once it is there. p: how far the way in is
 * @typedef {{ id: string, panel: boolean, n: Shown, w: Target, from: View | null, t0: number, a: Rect, view: View, going: 'in' | 'out' | '', p: number }} Opened */
/** the same on its way out, from `start` to `to`. p0: how far it was in @typedef {Opened & { p0: number, start: View, to: View }} Leaving */
/** what a host does about what is locked @typedef {{ begin?: (L: Opened) => void, move?: (r: Rect) => void, arrive?: (L: Opened) => void, swap?: (L: Opened) => void, leave?: (L: Opened) => void, land?: () => void, pull?: (scale: number, goes: boolean) => void, edge?: () => boolean }} Hooks */
/** engine: the one of a page that has the map as a part of it. Without it the map has one of its own, with the plug-ins in `use`. hosted: the page says itself
 * what a command says
 * @typedef {{ source: MapSource, measure: (t: string, w: number) => number, traits?: ((n: Shown, text?: boolean) => import('./index.js').LockTraits | null) | undefined, unit?: number | undefined, top?: number | undefined, foot?: (() => number) | undefined,
 *   ground?: string | undefined, woke?: (() => void) | undefined, say?: ((words: string) => void) | undefined, moved?: (() => void) | undefined, only?: ((source: MapSource, found: Found) => MapSource) | undefined,
 *   use?: readonly import('../command-graph/index.js').AnyPart[] | undefined, t?: import('../command-graph/tongue.js').Tongue | undefined, engine?: (() => Engine) | undefined, hosted?: boolean | undefined,
 *   icon?: ((like: string) => string) | undefined, look?: Look | undefined, likes?: import('./commands.js').Like[] | undefined, still?: (() => boolean) | undefined, live?: ((e: import('./index.js').LiveEvent) => void) | undefined,
 *   wait?: ((ms: number) => Promise<void>) | undefined, lock?: Hooks | undefined }} Options */
/** @typedef {ReturnType<typeof create>} Model */
const GROUNDS = /** @type {const} */ (['paper', 'white', 'black']);
/** @param {Options} o */
function create(o) {
  const hook = o.lock || {}, woke = o.woke || (() => {}), top = o.top || 0, still = o.still || (() => false), t = o.t || tongue();
  /** what is happening now, going cold @type {Map<string, number>} */ const heat = new Map();
  const spaceOf = (/** @type {MapSource} */ source) => Space.create(source, { changed: woke, wait: o.wait, live: e => { heat.set(e.id, Math.max(heat.get(e.id) || 0, A.clamp(+e.heat || 0, 0, 1))); if (o.live) o.live(e); woke(); } });
  const sceneOf = (/** @type {Space} */ sp) => Scene.create({ space: sp, icon: o.icon, measure: o.measure, top, unit: o.unit, heat, ground: o.ground });
  /** the first level laid for this window and this way about, over the same parts */ const laid = () => { const s = o.source; return s.turned ? s.turned({ turn: set.turn, tall: upright }) : s; }; let upright = false;
  /** where things were when it was turned, and since when @type {{ from: Map<string, Rect>, t0: number } | null} */ let turning = null;
  /** a theme made ready, when the host has one (src/look/compile.js) */ let wears = o.look;
  let space = spaceOf(o.source), scene = sceneOf(space);
  /** the whole space, while only what was found is shown @type {{ space: Space, scene: Scene, v: View, chosen: string | null } | null} */ let whole = null;
  /** @type {View} */ let v = { x: 0, y: 0, z: 1 }; let size = { w: 1, h: 1 }, now = 0, last = 0, ready = false, floor = 1e-6, holes = 0, shut = false, why = '';
  /** @type {Set<string> | null} */ let found = null;
  /** @type {Record<string, number> | null} */ let foundUnder = null;
  /** @type {{ ids: Set<string>, under: Record<string, number>, total: number } | null} */ let lit = null;
  /** a flight @type {{ at: (t: number) => View, ms: number, to: View, t0: number } | null} */ let way = null;
  /** @type {{ vx: number, vy: number, t0: number, x: number, y: number, z: number } | null} */ let slide = null;
  /** @typedef {{ id: string, path: string[] | null, share: number, lock: boolean, now: boolean, n: number, eye: number[] | null, from: View | null }} Goal */
  /** @type {Goal | null} */
  let goal = null, goals = 0;
  /** what is locked, or on its way @type {Opened | null} */ let L = null;
  const say = (/** @type {string} */ t) => { if (o.say && t) o.say(t); }, rootId = () => space.source.root;
  const box = () => ({ x: 0, y: top, w: size.w, h: Math.max(1, size.h - top) });
  const unit = () => (o.unit || 1) * set.type;
  /** @type {Sight} */ const see = sight({ get space() { return space; }, get scene() { return scene; }, get v() { return v; }, get to() { return way ? way.to : v; }, get size() { return size; }, top, get foot() { return o.foot ? o.foot() : 0; },
    get floor() { return floor; }, get unit() { return unit(); }, get ready() { return ready; }, get still() { return still(); }, get edge() { return hook.edge ? hook.edge() : true; }, get only() { return !!whole; },
    get canTurn() { return !!o.source.turned; }, get canScope() { return !!o.source.scope; }, get likes() { return o.likes || o.source.likes || []; }, get total() { return lit ? lit.total : null; }, get lit() { return lit?.ids; }, get held() { return L; },
    traits: (/** @type {Shown} */ n, /** @type {boolean} */ text) => o.traits ? o.traits(n, text) : null });
  const { home, least, keeps: fixed, placeOf, worldOf, frameOf, within, eyeOn, spot, known } = see;

  // ---- what is so. All of it is in the engine: what is chosen, what is open, what is shown and how, and where the eye was sent last
  /** @type {Engine | null} */ const own = o.engine ? null : createEngine({ ...rules, t, parts: [places({ t, shells: () => SHELLS, settings: () => engine().registry.settings, up: () => null, shell: 'map' }), part(t), ...o.use || []], world: () => see, thing: known,
    setting: (q, n) => /** @type {import('../command-graph/index.js').JsonObject} */ (q?.['settings'])[n] ?? engine().registry.settings.get(n)?.default, fault: f => console.error(`${f.at}: ${f.found}. Write: ${f.repair}`) });
  /** @type {() => Engine} */ const engine = o.engine || (() => /** @type {Engine} */ (own));
  const is = () => /** @type {Slice} */ (engine().slices['map']), shown = () => { const e = engine(); return { .../** @type {{ look: import('./commands.js').Look }} */ (e.slices['']).look, type: /** @type {number} */ (e.context('').setting('type')) }; };
  const tell = (/** @type {string} */ id, /** @type {Json} */ a = {}) => { const r = engine().inner(id, a); follow(); return r; };
  const came = (/** @type {string | null} */ id) => { if (is().chosen !== id) tell('map:came', id === null ? {} : { id }); };
  if (is().eye.n) engine().inner('map:begins');
  let did = is(), set = /** @type {Settings} */ (shown());
  const lock = Lock.create({ traits: id => see.traits(id, id === is().text), now: () => is().lock });
  /** goes where the state says. It is asked after each change, whoever made it, and does what is new @returns {void} */
  function follow() {
    if (shut) return;
    const was = did, now1 = is(), n = shown();
    did = now1;
    if (was === now1 && same(set, n)) return;
    if (!same(set, n)) apply(n);
    if (was.tries !== now1.tries) space.retry();
    const sent = was.eye.n !== now1.eye.n && now1.eye, at = v, went = !!(way || slide || goal || after);
    if (sent && !L) {
      if (o.hosted) sample = sent.zoom || sent.look && sent.look.z !== at.z ? at : null;
      order(sent);
    }
    // (it was only sent to where it is)
    if (sent && !went && at === v && !way && !slide && !goal && onlyEye(was, now1)) return;
    if (was.lock !== now1.lock) turned(was.lock, now1.lock, sent && sent.fly);
    if (was.chosen !== now1.chosen || was.lock !== now1.lock || sent) moved();
    woke();
  }
  /** nothing but where the eye was sent is another @param {Slice} a @param {Slice} b */
  const onlyEye = (a, b) => same(set, shown()) && /** @type {(keyof Slice)[]} */ (Object.keys(b)).every(k => k === 'eye' || a[k] === b[k]);
  // A hosted editor returns to the camera before this whole gesture, even
  // when the last few samples were deep inside its tile. Each sample is an
  // eye order followed by lock.gesture. Ignore unrelated camera movements.
  /** @type {View | null} */ let sample = null;
  /** @type {View | null} */ let gesture = null;
  const deaf = engine().on(({ command, args }) => {
    follow();
    if (o.hosted && command === 'map:lock.gesture') {
      if (args && typeof args === 'object' && 'ended' in args && args['ended']) sample = gesture = null;
      else gesture ||= sample;
    }
  });
  /** the eye is sent somewhere (commands.js) @param {Slice['eye']} e */
  function order(e) {
    if (e.go !== undefined) { go(e.go, e); return; }
    stop();
    if (e.fly) fly(e.fly, e.now ? { ms: 0 } : {});
    else if (e.look) look(e.look, e.free);
    else if (e.slide) slide = { vx: e.slide[0], vy: e.slide[1], t0: now, ...v };
    else if (e.zoom) {
      // Re-anchor each frame against the current layout. The wheel can change
      // direction or move to another box before the first notch has finished.
      const { x, y, zoom: z, to } = e, from = v.z;
      if (still()) look(to, true);
      else way = { ms: ZOOM_MS, to, t0: now, at: q => guided(see, A.zoomTo(see.view, from * (z / from) ** (1 - (1 - q) ** 3), x, y), x, y) };
    }
  }

  const isLocked = () => Lock.held(is().lock), going = () => !!(L && L.going);
  const stop = () => { way = null; slide = null; goal = null; after = null; };
  function look(/** @type {View} */ n, free = false) {
    if (![n.x, n.y, n.z].every(Number.isFinite)) return;
    const was = v;
    v = { x: n.x, y: n.y, z: A.clamp(n.z, floor, 1e13) };
    // Constrain a drag, but never move the target of a pinch to a margin.
    if (!free || fixed()) keep();
    // (pushed against an edge it stays where it is, and then there is nothing to draw)
    if (v.z === was.z && Math.hypot(v.x - was.x, v.y - was.y) * v.z < 1e-6) v = was;
    else woke();
  }
  function keep() { if (space.peek(rootId()) && !way && !L) v = within(v); }
  /** @param {View} to @param {{ ms?: number }} [q] */
  function fly(to, q = {}) {
    slide = null;
    const f = A.flight(v, to, size);
    const ms = f.ms * scene.look.motion.fly;
    if (still() || q.ms === 0 || !ms) {
      way = null;
      v = to;
      woke();
      moved();
      return;
    }
    way = { at: f.at, ms: q.ms || ms, to, t0: now };
    woke();
  }
  const moved = () => { if (o.moved) o.moved(); };

  /** to a thing, wherever it is: the chunks on the way are asked for, and when they are here its place is known
   * @param {string} id @param {{ share?: number, open?: boolean, now?: boolean, eye?: number[] }} q */
  function go(id, q) {
    // (closed again, it goes back to where one was before)
    const from = !q.open ? null : L ? L.from : { ...v };
    stop();
    const n = ++goals, near = space.holder(id);
    const g = goal = { id, path: near && placeOf(id) ? [near] : null, share: q.share || FILL, lock: !!q.open, now: !!q.now, eye: q.eye || null, n, from };
    woke();
    if (!g.path) ask(g, space.source, lost);
  }
  /** the way to it @param {Goal} g @param {MapSource} source @param {(g: Goal) => void} none */
  const ask = (g, source, none) => Promise.resolve().then(() => source.path(g.id)).then(p => { if (goal === g) { g.path = p; woke(); } }, () => { if (goal === g) none(g); });
  const gone = () => { goal = null; say(t`That is not here any more`); };
  /** it has no place as the map is laid now. A product has none when the map is by kind: then the map is turned back for it */
  function lost(/** @type {Goal} */ g) {
    goal = null;
    if (set.turn && !next && !g.id.startsWith('r:')) { tell('map.look', { set: { turn: '' } }); const n = goal = { ...g, path: null, n: ++goals }; ask(n, o.source, gone); }
    else gone();
    woke();
  }
  function seek() {
    if (next) return;
    if (!goal?.path) return;
    if (goal.path.some(k => space.gone(k))) {
      goal = null;
      say(t`That could not be loaded`);
      return;
    }
    if (goal.path.some(k => !space.peek(k))) return;
    const g = goal, w = placeOf(g.id);
    goal = null;
    if (!w) { lost(g); return; }
    if (g.eye && !g.lock) { tell('map:came'); fly(eyeOn(w, g.eye), g.now ? { ms: 0 } : {}); return; }
    // (what is long and thin is a strip when all of it is in the window, and is not drawn, so it could never be opened: its middle is framed)
    if (!g.lock) tell('map:came', { id: g.id });
    else came(g.id);
    const to = frameOf(w, g.lock ? Math.max(g.share, FILL) : g.share, g.lock);
    if (g.lock) after = { id: g.id, n: 0, from: g.from };
    fly(to, g.now ? { ms: 0 } : {});
  }
  /** a thing to lock as soon as it is drawn, and where the eye was before @type {{ id: string, n: number, from: View | null } | null} */ let after = null;
  /** where the eye was before it was sent to what is being opened now @type {View | null} */ let before = null;

  // ---- the lock's way in and out. The box over the map and the camera go by the same amount, so the map does not slide under it
  function turned(/** @type {LockNow} */ was, /** @type {LockNow} */ l, /** @type {View | false | undefined} */ to) {
    if (l.state === 'pulling') hook.pull?.(A.give(l.pull, lock.line()), lock.goes);
    if (was.state === l.state && was.id === l.id) return;
    if (l.state === 'locking') { if (was.state === 'leaving') land(); enter(/** @type {string} */ (l.id)); }
    else if (l.state === 'leaving') leave(to);
    else if (l.state === 'locked' && was.state === 'pulling') hook.pull?.(1, false);
    else if (l.state === 'locked' && was.state === 'locked') trade();
    else if (l.state === 'locked') { const l1 = /** @type {Opened} */ (L); l1.going = ''; hook.arrive?.(l1); say(t`${l1.n.name}, open`); }
    else if (l.state === 'free' && !Lock.open(was)) land();
  }
  function enter(/** @type {string} */ id) {
    const n = known(id);
    if (!n) { tell('map:lost'); return; }
    const w = worldOf(n), panel = !!see.traits(id)?.panel;
    const from = before || (panel || lock.by === 'press' ? { ...v } : gesture || sample);
    stop();
    L = { id, panel, n: { ...n }, w, from, t0: now, a: { x: n.x, y: n.y, w: n.w, h: n.h }, view: { ...v }, going: 'in', p: 0 };
    hook.begin?.(L);
  }
  // The main stage covers a hosted map. Keep the map behind it at the
  // return eye. If the editor moved in a reflow, keep its screen position.
  /** @param {Opened} opened @returns {View} */
  function behind({ from, id, w }) {
    if (!from) return frameOf(w, BACK);
    const target = placeOf(id);
    if (!target) return from;
    const a = w.at?.(from.z) || w, b = target.at?.(from.z) || target;
    if (a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h || a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) return from;
    const x = (from.x + size.w / (2 * from.z) - a.x) / a.w, y = (from.y + size.h / (2 * from.z) - a.y) / a.h;
    return within(eyeOn(target, [x, y, a.w * from.z]));
  }
  /** another is open in place of what was */
  function trade() { const n = known(lock.id || ''), w = n && placeOf(n.id); if (!w) { tell('map:lost'); return; } L = { .../** @type {Opened} */ (L), id: n.id, w, from: o.hosted && L ? L.from : null, n: { ...n } }; v = frameOf(w, 1); hook.swap?.(L); }
  function leave(/** @type {View | false | undefined} */ sent) { if (!L) return; const p = L.going === 'in' ? L.p : 1, to = sent || (L.panel ? v : o.hosted ? behind(L) : L.from) || frameOf(L.w, BACK), l = /** @type {Leaving} */ ({ ...L, going: 'out', t0: now, p, p0: p, to, start: { ...v } }); L = l; hook.leave?.(l); }
  function land() { const was = L; L = null; hook.land?.(); if (upend() && next && was) next.aim = was.id; }
  function lockTick() {
    if (!L || !L.going) return; const b = box();
    if (L.going === 'in') { const q = still() ? 1 : (now - L.t0) / IN_MS, p = A.smooth(q), to = L.panel ? L.view : frameOf(L.w, 1); L.p = p; v = L.panel || q >= 1 ? to : A.flight(L.view, to, size).at(A.clamp(q, 0, 1)); if (hook.move) hook.move(A.between(L.a, b, p)); if (q >= 1) tell('map:arrived'); }
    else {
      const l = /** @type {Leaving} */ (L), q = still() ? 1 : (now - l.t0) / OUT_MS, n = l.n.name;
      v = q >= 1 ? l.to : A.flight(l.start, l.to, size).at(A.clamp(q, 0, 1));
      hook.move?.(A.between(A.place(v, l.w), b, l.p0 * (1 - A.smooth(q))));
      if (q >= 1) { tell('map:arrived'); if (!L) say(t`Back on the map, at ${n}`); }
    }
  }

  // ---- a moment. Gives what to draw, or null while a locked thing covers it all
  /** @param {number} ms @param {{ w: number, h: number }} [win] */
  function tick(ms, win) {
    if (shut) return { list: null, more: false }; now = Math.max(now, ms); const dt = A.clamp(now - last, 0, 64); last = now; if (win) resize(win); let more = false;
    if (way) {
      const q = (now - way.t0) / Math.max(1, way.ms);
      v = way.at(A.clamp(q, 0, 1));
      if (q >= 1) { way = null; moved(); }
      else more = true;
    }
    if (slide) {
      const s = slide, c = A.coast(s.vx, now - s.t0), d = A.coast(s.vy, now - s.t0);
      v = { z: s.z, x: s.x - c.d / s.z, y: s.y - d.d / s.z };
      keep();
      if (c.done && d.done) { slide = null; moved(); }
      else more = true;
    }
    lockTick();
    relayTick();
    seek();
    for (const [id, x] of heat) {
      const n = x * Math.exp(-dt / HEAT_MS);
      if (n < 0.02) heat.delete(id);
      else { heat.set(id, n); more = true; }
    }
    /** @type {import('./index.js').Op[] | null} */
    let list = null; const covered = L && !L.going && !L.panel, { chosen } = is();
    // While covered, the host suspends frames. Waking the map for the
    // pull-out needs a real draw even after the renderer released its cache.
    if (o.hosted && covered && L) v = behind(L);
    if (!covered || o.hosted) {
      if (goal && goal.path) for (const k of goal.path) wants.add(k); const s0 = space, s = scene.build(v, size, dt, { layer: set.layer, chosen, found: found || lit && lit.ids, under: found ? foundUnder : lit ? lit.under : null, calm: set.calm, still: still(), end: way ? way.to : null, unit: (o.unit || 1) * set.type, ground: set.ground, look: set.ground === 'paper' ? wears : undefined, soon: wants, like: set.like, from: turning && turning.from, turn: turning ? (turning.t0 < 0 ? 0 : (now - turning.t0) / TURN_MS) : 1 }); if (turning && s0.peek(rootId())) { if (turning.t0 < 0) turning.t0 = now; else if (now - turning.t0 >= TURN_MS) turning = null; more = true; } wants.clear(); list = s.list; if (chosen && chosen.includes(' more ') && !scene.of(chosen)) came(null); more = more || s.busy || going() || !!goal; if (ready && s.holes) ++holes;
      if (after && !way && !goal) { if (known(after.id)) { const id = after.id; before = after.from; after = null; tell('map:opens', { id }); before = null; more = true; } else if (++after.n > 120) { after = null; say(t`It cannot be seen here to be opened`); } else more = true; }
    }
    if (!ready && space.peek(rootId())) { ready = true; floor = least(); v = home(); more = true; moved(); }
    return { list, more: more || !!way || !!slide };
  }
  /** @type {Set<string>} */ const wants = new Set();
  function resize(/** @type {{ w: number, h: number }} */ n) {
    const was = size, w = Math.max(1, n.w), h = Math.max(1, n.h);
    if (w === was.w && h === was.h) return;
    // (the page has closed it up, under another view: nobody sees it, and it stays as it was for when somebody does)
    if (ready && (w <= 1 || h <= 1)) return;
    // (a flight is not lost by it: it is over at once, where it was going)
    const to = way ? way.to : v, homeward = ready && !L && Math.abs(to.z / home().z - 1) < 1e-3;
    size = { w, h };
    upend();
    if (!ready) return;
    floor = least();
    if (L) return;
    if (homeward) { way = null; v = home(); return; }
    if (was.w <= 1) return;
    way = null;
    const z = to.z * w / was.w;
    const p = A.zoomTo(A.camera(to, space, unit()), z, was.w / 2, was.h / 2);
    v = { z, x: p.x + (was.w - w) / (2 * z), y: p.y + (was.h - h) / (2 * z) };
  }

  // ---- what is shown, and how
  let asks = 0;
  /** the map laid another way, on its way here @type {{ space: Space, scene: Scene, fly: boolean, back: { turn: string, upright: boolean }, aim?: string } | null} */ let next = null;
  /** The map is to be laid another way. The one that is shown stays until the other is here, so a bad connection never leaves nothing */
  function relay(/** @type {boolean} */ flies, /** @type {{ turn: string, upright: boolean }} */ back) {
    const kept = next ? next.back : back;
    if (next) { next.space.close(); next = null; }
    const s = spaceOf(laid());
    if (!ready) { space.close(); space = s; scene = sceneOf(s); woke(); return; }
    if (kept.turn === set.turn && kept.upright === upright) { s.close(); woke(); return; }
    next = { space: s, scene: sceneOf(s), fly: flies, back: kept };
    woke();
  }
  function relayTick() {
    if (!next) return;
    const q = next, id = q.space.source.root;
    q.space.begin(); q.space.get(id, 0); q.space.end();
    if (q.space.gone(id)) {
      next = null; q.space.close(); upright = q.back.upright;
      if (set.turn !== q.back.turn) { set = { ...set, turn: q.back.turn }; tell('map.look', { set: { turn: q.back.turn }, failed: true }); }
      say(t`The map could not be turned: it did not load. Try again`);
      woke();
    } else if (q.space.peek(id) && !L) take(q);
  }
  /** The other map is here. What was gone to, or filled the window, is gone to again, and what is in both goes from its old place on the screen to its new one */
  function take(/** @type {NonNullable<typeof next>} */ q) {
    const from = /** @type {Map<string, Rect>} */ (new Map()), { chosen } = is(), was = chosen && scene.of(chosen), front = q.fly || way ? null : scene.facing(size), top1 = front && front.id !== rootId() ? front.id : null;
    const aim = q.aim || (goal ? goal.id : was && was.kind !== 'bundle' && (way || A.cover(was, size) > 0.2) ? was.id : top1), opens = goal ? goal.lock : after ? after.id === aim : false;
    if (q.fly && !still()) for (const s of scene.shown) if (s.kind !== 'bundle') from.set(s.id, { x: s.x, y: s.y, w: s.w, h: s.h });
    next = null; stop(); drop();
    if (whole) { space.close(); space = whole.space; whole = null; }
    space.close(); space = q.space; scene = q.scene; came(null); floor = least(); v = home();
    turning = from.size ? { from, t0: -1 } : null;
    if (aim) tell('map:eye.go', { id: aim, now: !q.fly, open: !!opens });
    if (set.calm === 'only' && lit) swap();
    moved(); woke();
  }
  /** the window has been turned on its side. While something is open, or only a part is shown, that waits */
  function upend() {
    const tallNow = size.w < size.h * 0.8, was = upright;
    if (tallNow === upright || L || whole || size.w <= 1) return false;
    upright = tallNow;
    if (!o.source.turned) return false;
    relay(false, { turn: set.turn, upright: was });
    return true;
  }
  function apply(/** @type {Settings} */ n) {
    const was = set; set = n; if (was.turn !== n.turn) { relay(true, { turn: was.turn, upright }); if (n.scope) { lit = null; } } const kept = same(was.scope, n.scope); if (kept && was.turn === n.turn && (was.calm === 'only') === (n.calm === 'only')) return;
    if (!n.scope) { lit = null; ++asks; unonly(); return; }
    if (kept && lit) { ++asks; swap(); return; }
    askScope(n.scope);
  }
  function askScope(/** @type {import('./index.js').Scope} */ scope, refresh = false) {
    const mine = ++asks;
    Promise.resolve().then(() => { const { source } = whole ? whole.space : space; if (!source.scope) throw Error('It has no scope'); return source.scope(scope); }).then(f => {
      if (mine !== asks || shut) return;
      lit = { ids: new Set(f.ids), under: f.under || {}, total: f.total };
      if (!refresh) {
        swap();
        say(f.total === 1 ? t`1 match` : t`${f.total} matches`);
      }
      moved();
      woke();
    }, () => {
      if (mine !== asks || refresh) return;
      set = { ...set, scope: null, calm: 'lit' };
      tell('map.look', { set: { scope: null, calm: 'lit' }, failed: true });
      lit = null;
      unonly();
      say(t`That could not be looked for`);
      woke();
    });
  }
  function refreshActivity() {
    const s = set.scope;
    if ((s?.running || s?.doing) && set.calm !== 'only') askScope(s, true);
  }
  /** only what was found is another space. The eye goes there, and comes back to where it was */
  function swap() { if (set.calm !== 'only' || !o.only || !lit) { unonly(); return; } const src = o.only((whole ? whole.space : space).source, { total: lit.total, ids: [...lit.ids], under: lit.under }); if (whole) space.close(); else whole = { space, scene, v: { ...v }, chosen: is().chosen }; stop(); drop(); space = spaceOf(src); scene = sceneOf(space); ready = false; came(null); woke(); }
  function unonly() { if (!whole) return; stop(); drop(); space.close(); ({ space, scene } = whole); v = whole.v; const { chosen } = whole; whole = null; ready = !!space.peek(rootId()); came(chosen); upend(); woke(); }
  const drop = () => { if (lock.state !== 'free') tell('map:lost'); after = null; };

  const list = () => [...new Map([...engine().registry.commands.values()].filter(e => (e.owner || e.id === 'undo' || e.id === 'redo') && e.command.touch !== 'inner').map(e => /** @type {const} */ ([e.owner === 'map' ? e.name : e.id, e])))];
  const full = (/** @type {string} */ id) => engine().registry.find(id, 'map')?.id ?? id;
  const m = {
    // what a page may ask, and what it may stop. All else is done by run
    home, frameOf, worldOf, placeOf, within, known, spot, see, stop, refreshActivity, say, isLocked, going, box, still, follow, tell,
    /** what is beside the open thing */ beside: () => L && !L.going ? see.beside(L.id) : [], facing: () => see.facing(), came,
    /** another look. The place is kept @param {Look | undefined} l */
    dress(l) { wears = l; woke(); },
    /** the widths of words have changed, for a font has come */
    forget() { scene.forget(); whole?.scene.forget(); woke(); },
    /** lights these, and pales the rest: with `under`, also what holds none of them */ find(/** @type {string[] | null} */ ids, /** @type {Record<string, number> | null} */ under = null) { found = ids && new Set(ids); foundUnder = ids && under; woke(); },
    get view() { return see.view; }, get edge() { return see.edge; },
    get size() { return size; },
    get top() { return top; },
    get floor() { return floor; },
    get unit() { return unit(); },
    get now() { return now; },
    get chosen() { return is().chosen; },
    get set() { return set; },
    get ready() { return ready; },
    get lit() { return lit; }, /** what `find` has lit, or else the scope */ get found() { return found || lit?.ids || null; },
    get only() { return !!whole; },
    get canTurn() { return see.canTurn; },
    get likes() { return see.likes; },
    get upright() { return upright; },
    get way() { return way; },
    get sliding() { return !!slide; },
    get goal() { return goal && goal.id; },
    get L() { return L; },
    lock, heat, get space() { return space; }, get scene() { return scene; }, get holes() { return holes; }, set holes(n) { holes = n; }, get moving() { return !!way || !!slide || going() || !!goal || !!after || !!turning || !!next; }, get why() { return why; },
    /** by its short name, and by its whole one when it is not the map's own @returns {Map<string, import('../command-graph/registry.js').Entry>} */ get commands() { return new Map(list()); }, get engine() { return engine(); },
    /** what a key does here, or '' @param {Parameters<typeof keyOf>[0]} e @returns {string} */ byKey: e => { const k = keyOf(e); return k === 'U' ? 'undo' : list().find(([, c]) => c.keys.includes(k))?.[0] || ''; },
    /** true, or why not @param {string} id @param {Json} [args] @returns {true | string} */ can: (id, args) => engine().can(full(id), args),
    /** do a command. Gives what it said, or false when it cannot be done now (and then nothing has changed; `why` says why) @param {string} id @param {Json} [args] @param {number} [ms] @returns {string | boolean} */
    run(id, args = {}, ms) {
      if (ms != null) now = Math.max(now, ms);
      const r = engine().run(full(id), args);
      why = r.ok ? '' : r.why;
      if (!r.ok) return false;
      follow();
      if (r.said && !o.hosted && id !== 'where') say(r.said);
      return r.said || true;
    },
    /** all of it, to be written down and given back @returns {{ view: View, chosen: string | null, locked: string | null, set: Settings }} */ save: () => JSON.parse(JSON.stringify({ view: way ? way.to : v, chosen: is().chosen, locked: isLocked() ? lock.id : null, set })),
    tick, resize, close() { shut = true; deaf(); if (next) next.space.close(); space.close(); if (whole) whole.space.close(); },
  };
  return m;
}
export { create, GROUNDS, FILL };
