// @ts-check
// ALL THAT CAN BE DONE TO THE MAP, once each (docs/ZUI.md, 8). A finger, a key, a screen reader, a script, an agent and a fuzz test do these
// and nothing else. The map is a plug-in like any other, `map`: a command looks at it (ctx.world, src/core/sight.js) and says what is to be,
// as data. Where the eye goes, what is chosen and what is open are in the engine's state, and model.js only goes there. MIT
import * as Lock from './lock.js';
import * as A from './math.js';
import { same } from '../command-graph/json.js';
import { keyOf } from '../command-graph/keys.js';
import { tongue } from '../command-graph/tongue.js';
/** @typedef {any} Ctx */
const num = (q = {}) => ({ type: 'number', ...q }), str = (q = {}) => ({ type: 'string', maxLength: 400, ...q }), id = str({ minLength: 1, maxLength: 2000 }), bool = { type: 'boolean' };
const takes = (/** @type {any} */ properties, /** @type {string[]} */ required = []) => /** @type {any} */ ({ type: 'object', properties, required });
const TYPE = [1, 1.25, 1.5, 2, 2.5, 3, 4], GROUNDS = ['paper', 'white', 'black'], CALM = ['lit', 'sparse', 'only'], MOST = 1e13;
/** eye: where it was sent last, and how often it was. go: it is on its way to a thing that may not be loaded, and at: it has come there. text: what is open as the text that it is, though it has parts to go into. tries: how
 * often what failed was asked for again */
const START = { chosen: null, eye: { n: 0 }, lock: Lock.FREE, text: null, tries: 0 };

/** What one zooms to is something that is there. On a map of fixed places, where the hand is over what lies between things, the
 * nearest one comes a little nearer to it with each step in, so that no gap ever grows to fill the window
 * @param {any} m @param {any} to the view that the zoom would give @param {number} x @param {number} y */
function guided(m, to, x, y) {
  const by = to.z / m.view.z;
  if (!m.keeps()) return to;
  if (!(by > 1)) return m.within(to);
  const { shown } = m, ups = new Set(shown.map((/** @type {any} */ s) => s.up));
  let dx = 0, dy = 0, best = Infinity;
  for (const s of shown) {
    if (ups.has(s.id) || s.a === 0) continue;
    const mx = Math.min(24, s.w / 3), my = Math.min(24, s.h / 3);
    const ax = A.clamp(x, s.x + mx, s.x + s.w - mx) - x, ay = A.clamp(y, s.y + my, s.y + s.h - my) - y, off = Math.hypot(ax, ay);
    if (off < best) { best = off; dx = ax; dy = ay; }
  }
  if (!best || best === Infinity) return m.within(to);
  const part = by - 1 / by;
  return m.within({ z: to.z, x: to.x + dx * part / to.z, y: to.y + dy * part / to.z });
}

/** The map's part in the engine @param {import('../command-graph/tongue.js').Tongue} [t] @returns {import('../command-graph/registry.js').Part} */
function part(t = tongue()) {
  const ready = (/** @type {Ctx} */ c) => !c.world ? t`No map is shown` : c.world.ready || t`The map is not here yet`;
  const here = (/** @type {Ctx} */ c) => { const r = ready(c); return r !== true ? r : Lock.open(c.state.lock) || t`Something is open. Close it first`; };
  const and = (/** @type {(c: Ctx, a: any) => unknown} */ f, /** @type {string} */ why) => (/** @type {Ctx} */ c, /** @type {any} */ a) => { const h = here(c); return h !== true ? h : !!f(c, a) || why; };
  const inLock = (/** @type {Ctx} */ c) => !Lock.open(c.state.lock) || t`Nothing is open`, isOpen = (/** @type {Ctx} */ c) => c.state.lock.state === 'locked' || t`Nothing is open`;

  // ---- what is to be of the eye, of the lock, and of what is shown
  const eye = (/** @type {Ctx} */ c, /** @type {any} */ order) => ({ eye: { n: c.state.eye.n + 1, ...order } });
  const view = (/** @type {any} */ v) => ({ x: v.x, y: v.y, z: v.z });
  const fly = (/** @type {Ctx} */ c, /** @type {any} */ v, now = false) => eye(c, { fly: view(v), now });
  // (a drag stops at the margins. The place under a pinch stays under it, and may go farther)
  const look = (/** @type {Ctx} */ c, /** @type {any} */ v) => ({ set: eye(c, { look: view(v), free: !!v.mapPoint }) });
  const there = (/** @type {Ctx} */ c) => { const { go: at, ...q } = c.state.eye; return { eye: at === undefined ? c.state.eye : { ...q, at } }; };
  const frame = (/** @type {Ctx} */ c, /** @type {any} */ s, /** @type {number | undefined} */ share = undefined) => fly(c, c.world.frameOf(c.world.worldOf(s), share));
  const zoom = (/** @type {Ctx} */ c, /** @type {number} */ by, x = c.world.size.w / 2, y = (c.world.size.h + c.world.top) / 2) =>
    { const z = A.clamp(c.world.to.z * by, c.world.floor, MOST); return { set: eye(c, { zoom: z, x, y, to: view(guided(c.world, A.zoomTo(c.world.view, z, x, y), x, y)) }) }; };
  /** to a thing, wherever it is. What is not loaded yet is gone to when it is here @param {Ctx} c @param {string} id @param {any} [q] */
  const go = (c, id, q = {}) => {
    const m = c.world, b = m.of(id);
    if (b?.kind === 'bundle') return { chosen: null, ...fly(c, m.frameOf(m.worldOf(b), q.share), q.now) };
    if (id === m.root) return { chosen: null, ...fly(c, q.eye ? m.eyeOn(m.placeOf(id), q.eye) : m.home(), q.now) };
    return eye(c, { go: id, ...q });
  };
  const lock = (/** @type {Ctx} */ c, /** @type {any} */ e, text = c.state.text) => {
    const l = Lock.next(c.state.lock, e, id => c.world.traits(id, id === text));
    return { lock: l, text: Lock.open(l) ? null : text, chosen: l.state === 'locking' ? l.id : c.state.chosen };
  };
  const swap = (/** @type {Ctx} */ c, /** @type {string} */ id) => {
    const l = Lock.next(c.state.lock, { type: 'swap', id }, q => c.world.traits(q, true));
    return l.id === id && l !== c.state.lock && c.world.known(id).more & 2 ? { lock: l, text: id, chosen: id } : null;
  };
  const shows = (/** @type {Ctx} */ c, /** @type {any} */ set) => ({ run: Object.keys(set).every(k => same(c.look[k], set[k])) ? [] : [['map.look', { set }]] });
  const type = (/** @type {Ctx} */ c, /** @type {number} */ value, say = '') => {
    const to = (/** @type {any} */ v) => [['setting.set', { name: 'type', ...v }]], was = c.settings.type;
    return value === c.setting('type') ? {} : { run: to({ value }), back: to(was === undefined ? {} : { value: was }), say };
  };

  // ---- things
  const about = (/** @type {any} */ s) => s.name + (s.size ? ', ' + s.size.toLocaleString('en') : '') + (s.note ? ', ' + s.note : '');
  const chosen = (/** @type {Ctx} */ c) => c.state.chosen && c.world.of(c.state.chosen) || null, near = (/** @type {Ctx} */ c) => chosen(c) || c.world.facing();
  /** the file, or the part of one, that a thing is or is in @param {Ctx} c @param {string} [id] */
  const textOf = (c, id) => { let s = id ? c.world.of(id) : near(c); while (s && !(s.more & 2)) s = s.up && c.world.of(s.up); return s || null; };
  /** the thing is chosen, and brought into sight if it is not @param {Ctx} c @param {any} s */
  function pick(c, s) {
    const m = c.world, w = m.size, seen = s.x >= 0 && s.y >= m.top && s.x + s.w <= w.w && s.y + s.h <= w.h;
    return { set: { chosen: s.id, ...(!seen && frame(c, s, A.clamp(Math.max(s.w / w.w, s.h / w.h), 0.2, 0.86))) }, say: about(s) };
  }
  const step = (/** @type {number} */ dx, /** @type {number} */ dy) => (/** @type {Ctx} */ c) => {
    const m = c.world, s = chosen(c), all = m.shown.filter((/** @type {any} */ q) => q.depth === (s ? s.depth : 1) && A.inSight(q, m.size));
    const n = all[s ? A.nextTo(s, all, dx, dy) : 0];
    return n ? pick(c, n) : { say: s ? t`Nothing more that way` : t`Nothing is in sight` };
  };
  const whole = (/** @type {Ctx} */ c) => ({ set: { chosen: null, ...fly(c, c.world.home()) }, say: t`All of it` });
  function up(/** @type {Ctx} */ c) {
    const s = near(c), u = s && s.up && c.world.of(s.up);
    return !u || u.depth === 0 ? whole(c) : { set: { chosen: u.id, ...frame(c, u) }, say: about(u) };
  }
  /** a thing worked by hand opens; anything else is walked up to, a step at a time @param {Ctx} c @param {any} s */
  function enter(c, s, press = false) {
    const m = c.world, cover = A.cover(s, m.size);
    if (s.kind === 'bundle') return { set: cover > 0.6 ? go(c, s.holds[0]) : { chosen: s.holds[0], ...frame(c, s) }, say: s.name };
    if (m.traits(s.id)) return { set: lock(c, { type: 'press', id: s.id }) };
    // (large type: it is gone up to until its heading can be read, and so opens)
    const big = cover * 15 * m.unit / Math.max(1e-6, Math.min(s.head, A.head(s)));
    if (!s.near && s.more & 1 && big > 0.86) return { set: { chosen: s.id, ...frame(c, s, Math.min(8, big)) }, say: about(s) };
    if (s.depth && cover <= 0.82) return { set: { chosen: s.id, ...frame(c, s) }, say: about(s) };
    const kid = !press && m.shown.find((/** @type {any} */ q) => q.up === s.id);
    return kid ? pick(c, kid) : up({ ...c, world: m, state: { ...c.state, chosen: s.id } });
  }
  /** the name of a column makes it fill the window beside the names of the rows, and the next press shows all again
   * @param {Ctx} c @param {{ x: number, y: number, w: number, left: number }} col @param {number} y where it was pressed */
  function fill(c, col, y) {
    const m = c.world, v = m.view, z = v.z * (m.size.w - col.left) / col.w * .98;
    if (Math.abs(z / v.z - 1) < .05 && Math.abs(col.x - col.left) < m.size.w * .1) return { set: fly(c, m.home()), say: t`All of it` };
    // (from its own top where that is seen, and otherwise about the place one is at)
    const at = col.y > m.top - 1 ? v.y + (col.y - m.top) / v.z - m.top / z : v.y + y / v.z - y / z;
    return { set: fly(c, { z, x: v.x + col.x / v.z - col.left / z, y: at }) };
  }
  const along = (/** @type {number} */ way) =>
    (/** @type {Ctx} */ c, { words = '' } = {}) => {
      const list = c.world.beside(c.state.lock.id);
      const i = list.findIndex((/** @type {any} */ q) => q.here);
      const match = words.trim().toLowerCase();
      if (i >= 0) for (let k = i + way; list[k]; k += way) {
        const n = list[k];
        if (match && !n.name.toLowerCase().includes(match)) continue;
        const set = swap(c, n.id);
        if (set) return { set, say: t`${n.name}, open` };
        break;
      }
      if (match) return { say: t`No later name contains ${words}` };
      return { say: way > 0 ? t`This is the last one` : t`This is the first one` };
    };

  /** @type {Record<string, { touch: string, keys?: string | string[], doc: string, input?: any, can?: (c: Ctx, a: any) => any, does: (c: Ctx, a: any) => any }>} */ const commands = {
    // ---- the eye
    'eye.home': { touch: 'more', keys: ['0', 'Home'], doc: 'Shows the whole space, closing what is open', can: ready,
      does: c => ({ ...shows(c, { one: false, follow: null }), set: { ...(!Lock.open(c.state.lock) && lock(c, { type: 'close' })), ...fly(c, c.world.home()), chosen: null }, say: t`All of it` }) },
    'eye.closer': { touch: 'view', keys: ['+', '='], doc: 'Zooms in on the middle', can: here, does: c => zoom(c, 1.6) },
    'eye.farther': { touch: 'view', keys: '-', doc: 'Zooms out from the middle', can: here, does: c => zoom(c, 1 / 1.6) },
    'eye.zoom': { touch: 'view', doc: 'Zooms by a factor about a point of the window, at once: a pinch, a trackpad', input: takes({ factor: num({ exclusiveMinimum: 0, maximum: 1000 }), x: num(), y: num() }, ['factor', 'x', 'y']), can: here,
      does: (c, a) => look(c, guided(c.world, A.zoomTo(c.world.view, A.clamp(c.world.view.z * a.factor, c.world.floor, MOST), a.x, a.y), a.x, a.y)) },
    'eye.notch': { touch: 'view', doc: 'Zooms by notches of a wheel about a point, in 150 ms', input: takes({ n: { type: 'integer', minimum: -20, maximum: 20 }, x: num(), y: num() }, ['n', 'x', 'y']), can: here,
      does: (c, a) => zoom(c, A.notch(a.n), a.x, a.y) },
    'eye.look': { touch: 'view', doc: 'Puts the eye at a view: the world point at the top left, and how many pixels the whole is wide. free: past the margins, as a pinch may', input: takes({ x: num(), y: num(), z: num({ exclusiveMinimum: 0 }), free: bool }, ['x', 'y', 'z']), can: here,
      does: (c, a) => ({ set: eye(c, { look: view(a), free: !!a.free }) }) },
    'eye.pan': { touch: 'view', doc: 'Moves the eye by pixels', input: takes({ dx: num(), dy: num() }, ['dx', 'dy']), can: here,
      does: (c, a) => { const v = c.world.view; return look(c, { z: v.z, x: v.x + a.dx / v.z, y: v.y + a.dy / v.z }); } },
    'eye.throw': { touch: 'view', doc: 'Lets go while moving, at pixels a second: it goes on a little', input: takes({ vx: num({ minimum: -50000, maximum: 50000 }), vy: num({ minimum: -50000, maximum: 50000 }) }, ['vx', 'vy']), can: here,
      does(c, a) {
        const v = c.world.view, d = (/** @type {number} */ q) => A.coast(q, Infinity).d / v.z;
        return c.world.still ? {} : { set: eye(c, { slide: [a.vx, a.vy], to: c.world.within({ z: v.z, x: v.x - d(a.vx), y: v.y - d(a.vy) }) }) };
      } },
    'eye.over': { touch: 'view', doc: 'Goes to a place over a thing, as an address has it: where the middle of the window is in it, in parts of its width and height, and how many pixels wide it is',
      input: takes({ id, x: num({ minimum: -1e6, maximum: 1e6 }), y: num({ minimum: -1e6, maximum: 1e6 }), wide: num({ exclusiveMinimum: 0, maximum: MOST }), now: bool }, ['id', 'x', 'y', 'wide']), can: here,
      does: (c, a) => ({ set: go(c, a.id, { eye: [a.x, a.y, a.wide], now: !!a.now }) }) },
    'eye.go': { touch: 'view', doc: 'Goes to a thing by its id, from anywhere, and opens it if asked', input: takes({ id, open: bool, now: bool, share: num({ minimum: 0.05, maximum: 1 }) }, ['id']), can: here,
      does: (c, { id, ...q }) => ({ set: go(c, id, q) }) },
    'eye.fly': { touch: 'inner', doc: 'Flies to a view', input: takes({ x: num(), y: num(), z: num({ exclusiveMinimum: 0 }), now: bool }, ['x', 'y', 'z']), can: ready, does: (c, a) => ({ set: fly(c, a, !!a.now) }) },
    // ---- what is chosen
    'choose.left': { touch: 'tap', keys: 'ArrowLeft', doc: 'Chooses the next thing left', can: here, does: step(-1, 0) },
    'choose.right': { touch: 'tap', keys: 'ArrowRight', doc: 'Chooses the next thing right', can: here, does: step(1, 0) },
    'choose.up': { touch: 'tap', keys: 'ArrowUp', doc: 'Chooses the next thing up', can: here, does: step(0, -1) },
    'choose.down': { touch: 'tap', keys: 'ArrowDown', doc: 'Chooses the next thing down', can: here, does: step(0, 1) },
    'choose.enter': { touch: 'tap', keys: 'Enter', doc: 'Opens what is chosen, or goes up to it, or into it', can: and(chosen, t`Nothing is chosen`), does: c => enter(c, chosen(c)) },
    'choose.in': { touch: 'tap', keys: ']', doc: 'Chooses the first thing in it', can: here,
      does(c) {
        const s = chosen(c), k = s?.kind !== 'bundle' && c.world.shown.find((/** @type {any} */ q) => s ? q.up === s.id : q.depth === 1);
        return s?.kind === 'bundle' ? enter(c, s) : k ? pick(c, k) : s && s.more & 1 ? { set: frame(c, s, 0.98) } : { say: t`Nothing is in it` };
      } },
    'choose.out': { touch: 'bar', keys: '[', doc: 'Goes out to what holds it', can: here, does: up },
    'choose.file': { touch: 'bar', keys: 'F', doc: 'Shows a file, or a part of one, as the text that it is', input: takes({ id: str() }), can: and(c => textOf(c), t`This is not a file`),
      does(c, a) { const s = textOf(c, a.id) || textOf(c); return { set: lock(c, { type: 'press', id: s.id }, s.id), say: t`${s.name} as text` }; } },
    'choose.at': { touch: 'tap', doc: 'Presses the thing at a point of the window', input: takes({ x: num(), y: num() }, ['x', 'y']), can: here,
      does(c, a) {
        const on = c.world.bar(a.x, a.y), b = on && c.world.of(on.id);
        if (on?.column) return fill(c, on.column, a.y);
        // (a heading held at the top is the way back out to what it names)
        if (b && !on.opens && b.depth > 0) return { set: { chosen: b.id, ...frame(c, b) }, say: about(b) };
        const s = b || c.world.at(a.x, a.y);
        return s ? enter(c, s, true) : {};
      } },
    'choose.it': { touch: 'view', doc: 'Chooses a thing that is in sight, and moves nothing', input: takes({ id }, ['id']), can: and((c, a) => c.world.of(a.id), t`That is not in sight`), does: (c, a) => ({ set: { chosen: a.id }, say: about(c.world.of(a.id)) }) },
    'choose.none': { touch: 'tap', doc: 'Lets go of what is chosen', can: here, does: () => ({ set: { chosen: null } }) },
    // ---- the lock
    'back': { touch: 'bar', keys: 'Escape', doc: 'Undoes the last step in: closes what is open, or goes out by one', can: ready,
      does(c) {
        const s = near(c);
        if (!Lock.open(c.state.lock)) return { set: lock(c, { type: 'close' }) };
        if (c.look.follow) return { ...shows(c, { follow: null }), say: t`No longer following` };
        if (c.look.one) return { ...shows(c, { one: false }), say: t`The map` };
        return c.world.only && !s?.up ? { ...shows(c, { scope: null, calm: 'lit' }), say: t`All of it` } : up(c);
      } },
    'lock.close': { touch: 'view', doc: 'Closes what is open and goes back to the map', can: inLock, does: c => ({ set: lock(c, { type: 'close' }) }) },
    'lock.swap': { touch: 'bar', doc: 'Opens another thing in place of what is open, with no way out and in between', input: takes({ id }, ['id']),
      can: (c, a) => { const o = isOpen(c); return o !== true ? o : !!swap(c, a.id) || t`That cannot be opened from here`; }, does: (c, a) => ({ set: swap(c, a.id), say: t`${c.world.known(a.id).name}, open` }) },
    'lock.next': { touch: 'bar', keys: 'Alt+ArrowRight',
      doc: 'Opens the next thing beside the one that is open',
      input: takes({ words: str({ description: 'Only names containing this text, ignoring case' }) }),
      can: isOpen, does: along(1) },
    'lock.before': { touch: 'bar', keys: 'Alt+ArrowLeft', doc: 'Opens the thing before the one that is open', can: isOpen, does: along(-1) },
    'lock.gesture': { touch: 'view', doc: 'A zoom gesture so far, for the lock to judge: its whole factor, and whether it has ended', input: takes({ factor: num({ exclusiveMinimum: 0, maximum: 1e6 }), ended: bool, edge: bool }, ['factor']), can: ready,
      does(c, a) {
        const m = c.world, inn = Lock.held(c.state.lock), s = inn ? null : m.facing();
        return { set: lock(c, { type: 'zoom', factor: a.factor, ended: !!a.ended, edge: a.edge ?? m.edge, facing: inn ? c.state.lock.id : s && s.id, cover: inn ? 1 : s ? A.faced(s, m.size) : 0 }) };
      } },
    // ---- seeing less, seeing more
    'see.layer': { touch: 'more', doc: 'Colors everything by a layer, or by its own color with none', input: takes({ name: str({ maxLength: 40 }) }, ['name']), does: (c, a) => ({ ...shows(c, { layer: a.name }), say: a.name ? t`Colored by ${a.name}` : t`Its own colors` }) },
    'see.like': { touch: 'bar', doc: 'Lights one kind of thing everywhere, or all of them again', input: takes({ like: str({ maxLength: 40 }) }, ['like']), can: here,
      does(c, a) { const like = c.look.like === a.like ? '' : a.like, k = c.world.likes.find((/** @type {any} */ q) => q.id === like); return { ...shows(c, { like }), say: !like ? t`All kinds` : !k ? like : k.n === 1 ? t`${k.name}, in 1 place` : t`${k.name}, in ${k.n} places` }; } },
    'see.turn': { touch: 'bar', keys: 'T', doc: 'Turns the map about: grouped by what a thing belongs to, or by what kind it is', input: takes({ turn: { enum: ['', 'kind'] } }), can: and(c => c.world.canTurn, t`This space has one way only`),
      does(c, a) { const turn = a.turn ?? (c.look.turn ? '' : 'kind'); return { ...shows(c, { turn }), say: turn ? t`Grouped by kind` : t`Grouped by product` }; } },
    'see.scope': { touch: 'view', doc: 'Shows a scope: lit in its place, sparse in its place, or only what is in it',
      input: takes({ scope: takes({ name: str(), within: { type: 'array', items: str(), maxItems: 40 }, kinds: { type: 'array', items: str(), maxItems: 40 }, words: str(), layer: takes({ name: str(), min: num() }, ['name', 'min']), doing: bool, running: bool, notes: bool, since: num() }), calm: { enum: CALM } }, ['scope']), can: here,
      does: (c, a) => shows(c, { scope: a.scope, calm: a.calm || c.look.calm }) },
    'see.calm': { touch: 'view', keys: 'S', doc: 'Goes on from lit to sparse to only', input: takes({ calm: { enum: CALM } }), can: and(c => c.look.scope, t`There is no scope`),
      does(c, a) { const calm = a.calm || CALM[(CALM.indexOf(c.look.calm) + 1) % 3]; return { ...shows(c, { calm }), say: calm === 'lit' ? t`The rest is pale` : calm === 'sparse' ? t`The rest is empty` : t`Only what was found` }; } },
    'see.all': { touch: 'view', keys: 'A', doc: 'Ends the scope: all of it again', can: and(c => c.look.scope, t`There is no scope`), does: c => ({ ...shows(c, { scope: null, calm: 'lit' }), say: t`All of it` }) },
    'see.links': { touch: 'more', keys: 'L', doc: 'Shows or hides what the chosen thing uses and what uses it', input: takes({ on: bool }), can: here, does(c, a) { const links = a.on ?? !c.look.links; return { ...shows(c, { links }), say: links ? t`Connections shown` : t`Connections hidden` }; } },
    'see.quiet': { touch: 'more', keys: 'Q', doc: 'Turns off all news, flags and other people, or on again', input: takes({ on: bool }), does(c, a) { const quiet = a.on ?? !c.look.quiet; return { ...shows(c, { quiet }), say: quiet ? t`Quiet` : t`News is on` }; } },
    // ---- for the eyes
    'type.larger': { touch: 'more', keys: '>', doc: 'Makes all type larger, up to 4 times', can: c => c.setting('type') < 4 || t`It is as large as it goes`, does(c) { const n = TYPE.find(q => q > c.setting('type') + 0.01) || 4; return type(c, n, t`Type at ${n * 100} percent`); } },
    'type.smaller': { touch: 'more', keys: '<', doc: 'Makes all type smaller again', can: c => c.setting('type') > 1 || t`It is at its own size`, does(c) { const n = TYPE.findLast(q => q < c.setting('type') - 0.01) || 1; return type(c, n, t`Type at ${n * 100} percent`); } },
    'type.size': { touch: 'more', doc: 'Sets the size of all type, 1 to 4 times', input: takes({ times: num({ minimum: 1, maximum: 4 }) }, ['times']), does: (c, a) => type(c, a.times) },
    'type.ground': { touch: 'more', keys: 'C', doc: 'Goes on from paper to white to black', input: takes({ name: { enum: GROUNDS } }), does(c, a) { const ground = a.name || GROUNDS[(GROUNDS.indexOf(c.look.ground) + 1) % 3]; return { ...shows(c, { ground }), say: ground === 'paper' ? t`On paper` : ground === 'white' ? t`On white` : t`On black` }; } },
    'one.toggle': { touch: 'more', keys: 'O', doc: 'Shows the chosen thing alone, as text and as large as it goes, or the map again', can: here,
      does(c) { const one = !c.look.one; return { ...shows(c, { one }), ...(one && !c.state.chosen && { set: { chosen: c.world.facing()?.id ?? c.world.root } }), say: one ? t`One at a time` : t`The map` }; } },
    // ---- people
    'people.follow': { touch: 'more', doc: 'Goes where someone goes, until a hand of your own', input: takes({ who: str({ minLength: 1, maxLength: 80 }) }, ['who']), can: here, does: (c, a) => ({ ...shows(c, { follow: a.who, quiet: false }), say: t`Following ${a.who}` }) },
    'people.leave': { touch: 'more', doc: 'Stops following', can: c => !!c.look.follow || t`Nobody is followed`, does: c => ({ ...shows(c, { follow: null }), say: t`No longer following` }) },
    'retry': { touch: 'more', doc: 'Asks again for all that did not load', can: ready, does: c => ({ set: { tries: c.state.tries + 1 }, say: t`Trying again` }) },
    'where': { touch: 'bar', keys: 'W', doc: 'Says where the eye is, what is chosen and what is open', can: ready,
      does(c) {
        const m = c.world, inn = Lock.held(c.state.lock), first = inn ? m.known(c.state.lock.id) : near(c), out = [];
        for (let s = first; s; s = s.up && m.of(s.up)) out.unshift(s.name);
        return { say: [(out.join(', ') || t`Nowhere yet`) + (inn ? ', ' + t`open` : ''), first?.size ? t`${first.size.toLocaleString('en')} in it` : '', c.look.scope && m.total !== null ? t`Showing ${m.total} matches` : ''].filter(Boolean).join('. ') };
      } },
    // ---- what became of it. The map itself says so (model.js), and in a proof whoever plays the world
    'begins': { touch: 'inner', doc: 'Says that a map is shown anew, with nothing done to it', does: c => ({ set: { ...START, eye: { n: c.state.eye.n + 1 } } }) },
    'came': { touch: 'inner', doc: 'Says what is chosen, now that the eye is there', input: takes({ id: str({ maxLength: 2000 }) }), does: (c, a) => ({ set: { ...there(c), chosen: a.id ?? null } }) },
    'opens': { touch: 'inner', doc: 'Opens what the eye was sent to open, now that it is there', input: takes({ id }, ['id']), can: ready, does: (c, a) => ({ set: { ...there(c), ...lock(c, { type: 'press', id: a.id }, a.id) } }) },
    'arrived': { touch: 'inner', doc: 'Says that the way in or out is over', does: c => ({ set: lock(c, { type: 'arrived' }) }) },
    'lost': { touch: 'inner', doc: 'Says that what was open is gone', does: c => ({ set: lock(c, { type: 'lost' }) }) },
  };
  return { name: 'map', local: true, passing: true, state: START, commands: /** @type {any} */ (commands) };
}
/** Going about: of a row of these the last says all that the others did */
const GESTURES = ['eye.closer', 'eye.farther', 'eye.zoom', 'eye.notch', 'eye.look', 'eye.pan', 'eye.throw'].map(n => 'map:' + n);
const MOVES = { ...Object.fromEntries(GESTURES.map(n => [n, GESTURES])), 'map:lock.gesture': ['map:lock.gesture'] };
/** as tools for an agent @param {Iterable<{ id: string, command: any }>} list */
const tools = list => [...list].map(({ id, command: c }) => ({ name: id.replace(/[^\w-]/g, '_'), description: c.doc, inputSchema: c.input || takes({}) }));
export { guided, keyOf, MOVES, part, tools };
