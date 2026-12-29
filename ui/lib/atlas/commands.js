// @ts-check
// ALL THAT CAN BE DONE TO THE MAP, once each (docs/ZUI.md, 8). A finger, a key, a screen reader, a script, an agent and a fuzz test do these
// and nothing else. The map is a plug-in like any other, `map`: a command looks at it (ctx.world, src/core/sight.js) and says what is to be,
// as data. Where the eye goes, what is chosen and what is open are in the engine's state, and model.js only goes there. MIT
import * as Lock from './lock.js';
import * as A from './math.js';
import { same } from '../command-graph/json.js';
import { keyOf } from '../command-graph/keys.js';
import { tongue } from '../command-graph/tongue.js';
/** @typedef {import('./math.js').View} View */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {import('./index.js').Lock} Lock */
/** @typedef {import('./index.js').LockTraits} LockTraits */
/** @typedef {import('./src/core/walk.js').Shown} Shown */
/** @typedef {import('./src/core/sight.js').Target} Target */
/** @typedef {import('../../../types/data.js').Json} Json */
/** @typedef {import('../command-graph/index.js').Schema} Schema */
/** @typedef {import('../command-graph/index.js').Call} Call */
/** an order to the eye is one of these @template T @typedef {T & { [K in Exclude<'go' | 'fly' | 'look' | 'slide' | 'zoom', keyof T>]?: undefined }} Only */
/** how a thing is gone to. eye: to a place over it, as an address has it @typedef {{ open?: boolean, now?: boolean, share?: number, eye?: [x: number, y: number, wide: number] }} Going */
/** where the eye is to go @typedef {Only<{}> | Only<{ go: string } & Going> | Only<{ fly: View, now: boolean }> | Only<{ look: View, free: boolean }> | Only<{ slide: [vx: number, vy: number], to: View }> |
 *   Only<{ zoom: number, x: number, y: number, to: View }>} Order */
/** the map's own state in the engine
 * @typedef {{ chosen: string | null, eye: { n: number, at?: string } & Order, lock: Lock, text: string | null, tries: number }} Slice */
/** what is shown of the map, and how. It is the library's, for every shell shows the same (src/core/places.js)
 * @typedef {{ layer: string, scope: import('./index.js').Scope | null, calm: import('./index.js').Calm, links: boolean, ground: string, one: boolean, quiet: boolean, like: string, turn: string, follow: string | null }} Look */
/** what sort of thing some are, and how many. color: as the manifest of a space has it @typedef {{ id: string, name: string, n: number, color?: string }} Like */
/** the name of a row or a column, held at the edge @typedef {Rect & { id: string, column?: import('./src/core/heads.js').HeadAt['column'], opens?: boolean }} Bar */
/** what a command asks of the map that is seen: src/core/sight.js
 * @typedef {{ readonly view: View, readonly to: View, readonly shown: readonly Shown[], readonly root: string, readonly size: { w: number, h: number }, readonly top: number, readonly floor: number,
 *   readonly unit: number, readonly ready: boolean, readonly still: boolean, readonly edge: boolean, readonly only: boolean, readonly canTurn: boolean, readonly canScope: boolean, readonly likes: readonly Like[], readonly total: number | null, readonly held: string | null,
 *   home(): View, keeps(): boolean, within(v: View): View, placeOf(id: string): Target | null, worldOf(s: Shown): Target, frameOf(w: Target, share?: number, lock?: boolean): View, eyeOn(w: Rect, e: number[]): View,
 *   of(id: string): Shown | null, known(id: string): Shown | null, at(x: number, y: number): Shown | null, facing(): Shown | null, bar(x: number, y: number): Bar | null,
 *   found(after: string | null): string | null, traits(id: string, text?: boolean): LockTraits | null, beside(id: string): readonly { id: string, name: string, here: boolean }[] }} World */
/** what a command of the map looks at. world: null when no map is shown
 * @typedef {import('../command-graph/index.js').Context<Slice, World | null> & { readonly look: Readonly<Look>, readonly settings: Readonly<Record<string, Json>> }} Ctx */
/** the same once `can` has said that there is a map @typedef {Ctx & { readonly world: World }} Here */
/** what a command gives back @typedef {import('../command-graph/index.js').Done<Slice>} Done */
/** @typedef {import('../command-graph/index.js').Part<Slice, 'map'>} MapPart */
/** what a schema lets through @template S @template {boolean} [Filled=true] @typedef {import('../../../types/plugin.js').Taken<S, Filled>} Taken */
/** @typedef {Omit<Schema, 'type'>} Rest */
const num = (/** @type {Rest} */ q = {}) => ({ type: /** @type {const} */ ('number'), ...q }), str = (/** @type {Rest} */ q = {}) => ({ type: /** @type {const} */ ('string'), maxLength: 400, ...q });
const id = str({ minLength: 1, maxLength: 2000 }), bool = { type: /** @type {const} */ ('boolean') };
/** @template const P @template {readonly string[]} [const R=[]] @param {P} properties @param {R} [required] */
const takes = (properties, required = /** @type {R} */ (/** @type {readonly string[]} */ ([]))) => ({ type: /** @type {const} */ ('object'), properties, required });
/** the commands as they are written: what each takes follows from its `input` @template {Record<string, unknown>} const I
 * @param {{ [K in keyof I]: Omit<import('../command-graph/index.js').Command<Slice, Taken<I[K]>, Here, Taken<I[K], false>, I[K]>, 'can'> & { input?: Schema, can?(c: Ctx, a: Taken<I[K]>): true | string } }} c
 * @returns {NonNullable<MapPart['commands']>} */
const written = c => c;
const TYPE = [1, 1.25, 1.5, 2, 2.5, 3, 4], GROUNDS = /** @type {const} */ (['paper', 'white', 'black']), CALM = /** @type {const} */ (['lit', 'sparse', 'only']), MOST = 1e13;
/** eye: where it was sent last, and how often it was. go: it is on its way to a thing that may not be loaded, and at: it has come there. text: what is open as the text that it is, though it has parts to go into. tries: how
 * often what failed was asked for again @type {Slice} */
const START = { chosen: null, eye: { n: 0 }, lock: Lock.FREE, text: null, tries: 0 };

/** What one zooms to is something that is there. On a map of fixed places, where the hand is over what lies between things, the
 * nearest one comes a little nearer to it with each step in, so that no gap ever grows to fill the window
 * @param {{ readonly view: View, readonly shown: readonly (Rect & { id: string, up: string | null, a?: number })[], keeps(): boolean, within(v: View): View }} m
 * @param {View} to the view that the zoom would give @param {number} x @param {number} y @returns {View} */
function guided(m, to, x, y) {
  const by = to.z / m.view.z;
  if (!m.keeps()) return to;
  if (!(by > 1)) return m.within(to);
  const { shown } = m, ups = new Set(shown.map(s => s.up));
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

/** The map's part in the engine @param {import('../command-graph/tongue.js').Tongue} [t] @returns {MapPart} */
function part(t = tongue()) {
  const ready = (/** @type {Ctx} */ c) => !c.world ? t`No map is shown` : c.world.ready || t`The map is not here yet`;
  const here = (/** @type {Ctx} */ c) => { const r = ready(c); return r !== true ? r : Lock.open(c.state.lock) || t`Something is open. Close it first`; };
  /** @template A @param {(c: Here, a: A) => unknown} f @param {string} why */
  const and = (f, why) => (/** @type {Ctx} */ c, /** @type {A} */ a) => { const h = here(c); return h !== true ? h : !!f(/** @type {Here} */ (c), a) || why; };
  const inLock = (/** @type {Ctx} */ c) => !Lock.open(c.state.lock) || t`Nothing is open`, isOpen = (/** @type {Ctx} */ c) => c.state.lock.state === 'locked' || t`Nothing is open`;

  // ---- what is to be of the eye, of the lock, and of what is shown
  const eye = (/** @type {Ctx} */ c, /** @type {Order} */ order) => ({ eye: { n: c.state.eye.n + 1, ...order } });
  const view = (/** @type {View} */ v) => ({ x: v.x, y: v.y, z: v.z });
  const fly = (/** @type {Ctx} */ c, /** @type {View} */ v, now = false) => eye(c, { fly: view(v), now });
  // (a drag stops at the margins. The place under a pinch stays under it, and may go farther)
  const look = (/** @type {Ctx} */ c, /** @type {View} */ v) => ({ set: eye(c, { look: view(v), free: !!v.mapPoint }) });
  const there = (/** @type {Ctx} */ c) => { const { go: at, ...q } = c.state.eye; return { eye: at === undefined ? c.state.eye : { ...q, at } }; };
  const frame = (/** @type {Here} */ c, /** @type {Shown} */ s, /** @type {number | undefined} */ share = undefined) => fly(c, c.world.frameOf(c.world.worldOf(s), share));
  const zoom = (/** @type {Here} */ c, /** @type {number} */ by, x = c.world.size.w / 2, y = (c.world.size.h + c.world.top) / 2) =>
    { const z = A.clamp(c.world.to.z * by, c.world.floor, MOST); return { set: eye(c, { zoom: z, x, y, to: view(guided(c.world, A.zoomTo(c.world.view, z, x, y), x, y)) }) }; };
  /** to a thing, wherever it is. What is not loaded yet is gone to when it is here @param {Here} c @param {string} id @param {Going} [q] @returns {Partial<Slice>} */
  const go = (c, id, q = {}) => {
    const m = c.world, b = m.of(id);
    if (b?.kind === 'bundle') return { chosen: null, ...fly(c, m.frameOf(m.worldOf(b), q.share), q.now) };
    if (id === m.root) return { chosen: null, ...fly(c, q.eye ? m.eyeOn(/** @type {Target} */ (m.placeOf(id)), q.eye) : m.home(), q.now) };
    return eye(c, { go: id, ...q });
  };
  const lock = (/** @type {Ctx} */ c, /** @type {import('./index.js').LockEvent} */ e, text = c.state.text) => {
    const l = Lock.next(c.state.lock, e, id => /** @type {Here} */ (c).world.traits(id, id === text));
    return { lock: l, text: Lock.open(l) ? null : text, chosen: l.state === 'locking' ? l.id : c.state.chosen };
  };
  const swap = (/** @type {Here} */ c, /** @type {string} */ id) => {
    const l = Lock.next(c.state.lock, { type: 'swap', id }, q => c.world.traits(q, true));
    return l.id === id && l !== c.state.lock && /** @type {Shown} */ (c.world.known(id)).more & 2 ? { lock: l, text: id, chosen: id } : null;
  };
  const shows = (/** @type {Ctx} */ c, /** @type {Partial<Look>} */ set) => ({ run: /** @type {(keyof Look)[]} */ (Object.keys(set)).every(k => same(c.look[k], set[k])) ? [] : [/** @type {Call} */ (['map.look', { set }])] });
  const sizeOf = (/** @type {Ctx} */ c) => /** @type {number} */ (c.setting('type'));
  const type = (/** @type {Ctx} */ c, /** @type {number} */ value, say = '') => {
    const to = (/** @type {{ value?: Json }} */ v) => [/** @type {Call} */ (['setting.set', { name: 'type', ...v }])], was = c.settings['type'];
    return value === sizeOf(c) ? {} : { run: to({ value }), back: to(was === undefined ? {} : { value: was }), say };
  };

  // ---- things
  const about = (/** @type {Shown} */ s) => s.name + (s.size ? ', ' + s.size.toLocaleString('en') : '') + (s.note ? ', ' + s.note : '');
  const chosen = (/** @type {Here} */ c) => c.state.chosen ? c.world.of(c.state.chosen) : null, near = (/** @type {Here} */ c) => chosen(c) || c.world.facing();
  /** the file, or the part of one, that a thing is or is in @param {Here} c @param {string} [id] */
  const textOf = (c, id) => { let s = id ? c.world.of(id) : near(c); while (s && !(s.more & 2)) s = s.up ? c.world.of(s.up) : null; return s; };
  /** the thing is chosen, and brought into sight if it is not @param {Here} c @param {Shown} s */
  function pick(c, s) {
    const m = c.world, w = m.size, seen = s.x >= 0 && s.y >= m.top && s.x + s.w <= w.w && s.y + s.h <= w.h;
    return { set: { chosen: s.id, ...(!seen && frame(c, s, A.clamp(Math.max(s.w / w.w, s.h / w.h), 0.2, 0.86))) }, say: about(s) };
  }
  const step = (/** @type {number} */ dx, /** @type {number} */ dy) => (/** @type {Here} */ c) => {
    const m = c.world, s = chosen(c), all = m.shown.filter(q => q.depth === (s ? s.depth : 1) && A.inSight(q, m.size));
    const n = all[s ? A.nextTo(s, all, dx, dy) : 0];
    return n ? pick(c, n) : { say: s ? t`Nothing more that way` : t`Nothing is in sight` };
  };
  const whole = (/** @type {Here} */ c) => ({ set: { chosen: null, ...fly(c, c.world.home()) }, say: t`All of it` });
  function up(/** @type {Here} */ c) {
    const s = near(c), u = s && s.up && c.world.of(s.up);
    return !u || u.depth === 0 ? whole(c) : { set: { chosen: u.id, ...frame(c, u) }, say: about(u) };
  }
  /** a thing worked by hand opens; anything else is walked up to, a step at a time @param {Here} c @param {Shown} s @returns {Done} */
  function enter(c, s, press = false) {
    const m = c.world, cover = A.cover(s, m.size), first = s.kind === 'bundle' ? s.holds?.[0] : undefined;
    if (first !== undefined) return { set: cover > 0.6 ? go(c, first) : { chosen: first, ...frame(c, s) }, say: s.name };
    if (m.traits(s.id)) return { set: lock(c, { type: 'press', id: s.id }) };
    // (large type: it is gone up to until its heading can be read, and so opens)
    const big = cover * 15 * m.unit / Math.max(1e-6, Math.min(/** @type {number} */ (s.head), A.head(s)));
    if (!s.near && s.more & 1 && big > 0.86) return { set: { chosen: s.id, ...frame(c, s, Math.min(8, big)) }, say: about(s) };
    if (s.depth && cover <= 0.82) return { set: { chosen: s.id, ...frame(c, s) }, say: about(s) };
    const kid = !press && m.shown.find(q => q.up === s.id);
    return kid ? pick(c, kid) : up({ ...c, world: m, state: { ...c.state, chosen: s.id } });
  }
  /** the name of a column makes it fill the window beside the names of the rows, and the next press shows all again
   * @param {Here} c @param {{ x: number, y: number, w: number, left: number }} col @param {number} y where it was pressed */
  function fill(c, col, y) {
    const m = c.world, v = m.view, z = v.z * (m.size.w - col.left) / col.w * .98;
    if (Math.abs(z / v.z - 1) < .05 && Math.abs(col.x - col.left) < m.size.w * .1) return { set: fly(c, m.home()), say: t`All of it` };
    // (from its own top where that is seen, and otherwise about the place one is at)
    const at = col.y > m.top - 1 ? v.y + (col.y - m.top) / v.z - m.top / z : v.y + y / v.z - y / z;
    return { set: fly(c, { z, x: v.x + col.x / v.z - col.left / z, y: at }) };
  }
  /** the next one beside what is open that can be opened as well. words: what its name must have @param {Here} c @param {number} way @param {string} [words] */
  function onward(c, way, words = '') {
    const list = c.world.beside(/** @type {string} */ (c.state.lock.id)), i = list.findIndex(q => q.here), match = words.trim().toLowerCase();
    const n = i < 0 ? undefined : (way > 0 ? list.slice(i + 1) : list.slice(0, i).reverse()).find(q => q.name.toLowerCase().includes(match)), set = n && swap(c, n.id);
    return set ? { name: n.name, set } : null;
  }
  const along = (/** @type {number} */ way) => ({
    input: takes({ words: str({ description: 'Only names containing this text, ignoring case' }) }), can: isOpen,
    examples: [{ say: 'the next one of a name', args: { words: 'tern' } }],
    does(/** @type {Here} */ c, /** @type {{ readonly words?: string }} */ { words = '' } = {}) {
      const n = onward(c, way, words);
      return n ? { set: n.set, say: t`${n.name}, open` } : { say: words.trim() ? way > 0 ? t`No later name contains ${words}` : t`No earlier name contains ${words}` : way > 0 ? t`This is the last one` : t`This is the first one` };
    },
    next(/** @type {Ctx} */ c, /** @type {{ readonly words?: string }} */ a = {}) {
      const n = a.words && isOpen(c) === true && onward(/** @type {Here} */ (c), way, a.words);
      return n ? [{ command: way > 0 ? 'lock.next' : 'lock.before', args: a, why: t`${n.name} is the next with ${a.words}` }] : [];
    },
  });

  /** the thing that one begins with @param {Ctx} c */
  const first = c => c.world?.shown.find(q => q.depth === 1);
  /** What the map would do as it stands: out of what is open or on to what is beside it, through what was found, into what is chosen
   * @param {Ctx} c0 @returns {import('../command-graph/index.js').Hint[]} */
  function hints(c0) {
    if (ready(c0) !== true) return [];
    const c = /** @type {Here} */ (c0), { look: l, world: m, state } = c;
    if (!Lock.open(state.lock)) {
      const n = isOpen(c) === true && onward(c, 1);
      return isOpen(c) !== true ? [] : [{ command: 'back', why: t`Goes back to the map` }, ...(n ? [{ command: 'lock.next', why: t`${n.name} is beside it` }] : [])];
    }
    const s = chosen(c), found = l.scope && m.found(state.chosen), k = s ? null : first(c);
    return [
      ...(l.follow ? [{ command: 'people.leave', why: t`${l.follow} is followed` }] : []),
      ...(l.one ? [{ command: 'one.toggle', why: t`The map is behind it` }] : []),
      ...(found ? [{ command: 'eye.go', args: { id: found, open: true }, why: t`${m.known(found)?.name ?? found} is among ${m.total} found` },
        { command: 'place.open', args: { id: found }, why: t`${m.known(found)?.name ?? found} can stay open beside others` }] : []),
      ...(l.scope && m.total !== null ? [{ command: 'see.all', why: m.total ? t`Only a part is lit` : t`Nothing was found` }] : []),
      ...(s ? [{ command: 'choose.enter', why: t`${s.name} is chosen` }] : []),
      ...(k ? [{ command: 'choose.in', why: t`It begins with ${k.name}` }] : []),
      ...(m.canScope ? [{ command: 'see.scope', ask: ['scope'], why: t`Anything is found by a word in its name` }] : []),
    ];
  }

  const commands = written({
    // ---- the eye
    'eye.home': { touch: 'more', keys: ['0', 'Home'], doc: 'Shows the whole space, closing what is open', words: ['overview', 'reset', 'fit', 'start'], can: ready,
      does: c => ({ ...shows(c, { one: false, follow: null }), set: { ...(!Lock.open(c.state.lock) && lock(c, { type: 'close' })), ...fly(c, c.world.home()), chosen: null }, say: t`All of it` }) },
    'eye.closer': { touch: 'view', keys: ['+', '='], doc: 'Zooms in on the middle', words: ['zoom in', 'bigger'], can: here, does: c => zoom(c, 1.6) },
    'eye.farther': { touch: 'view', keys: '-', doc: 'Zooms out from the middle', words: ['zoom out', 'smaller'], can: here, does: c => zoom(c, 1 / 1.6) },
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
    'eye.go': { touch: 'view', doc: 'Goes to a thing by its id, from anywhere, and opens it if asked', words: ['jump', 'find', 'show'], examples: [{ say: 'go to a thing and open it', args: { id: 'src/app.js', open: true } }], input: takes({ id, open: bool, now: bool, share: num({ minimum: 0.05, maximum: 1 }) }, ['id']), can: here,
      does: (c, { id: to, ...q }) => ({ set: go(c, to, q) }) },
    'eye.fly': { touch: 'inner', doc: 'Flies to a view', input: takes({ x: num(), y: num(), z: num({ exclusiveMinimum: 0 }), now: bool }, ['x', 'y', 'z']), can: ready, does: (c, a) => ({ set: fly(c, a, !!a.now) }) },
    // ---- what is chosen
    'choose.left': { touch: 'tap', keys: 'ArrowLeft', doc: 'Chooses the next thing left', can: here, does: step(-1, 0) },
    'choose.right': { touch: 'tap', keys: 'ArrowRight', doc: 'Chooses the next thing right', can: here, does: step(1, 0) },
    'choose.up': { touch: 'tap', keys: 'ArrowUp', doc: 'Chooses the next thing up', can: here, does: step(0, -1) },
    'choose.down': { touch: 'tap', keys: 'ArrowDown', doc: 'Chooses the next thing down', can: here, does: step(0, 1) },
    'choose.enter': { touch: 'tap', keys: 'Enter', doc: 'Opens what is chosen, or goes up to it, or into it', words: ['open', 'into'], can: and(chosen, t`Nothing is chosen`), needs: c => first(c) ? [['choose.in']] : [], does: c => enter(c, /** @type {Shown} */ (chosen(c))) },
    'choose.in': { touch: 'tap', keys: ']', doc: 'Chooses the first thing in it', words: ['inside', 'child', 'first'], can: here,
      does(c) {
        const s = chosen(c), k = s?.kind !== 'bundle' && c.world.shown.find(q => s ? q.up === s.id : q.depth === 1);
        return s?.kind === 'bundle' ? enter(c, s) : k ? pick(c, k) : s && s.more & 1 ? { set: frame(c, s, 0.98) } : { say: t`Nothing is in it` };
      } },
    'choose.out': { touch: 'bar', keys: '[', doc: 'Goes out to what holds it', words: ['parent', 'up'], can: here, does: up },
    'choose.file': { touch: 'bar', keys: 'F', doc: 'Shows a file, or a part of one, as the text that it is', words: ['source', 'raw', 'read'], input: takes({ id: str() }), can: and(c => textOf(c), t`This is not a file`),
      does(c, a) { const s = /** @type {Shown} */ (textOf(c, a.id) || textOf(c)); return { set: lock(c, { type: 'press', id: s.id }, s.id), say: t`${s.name} as text` }; } },
    'choose.at': { touch: 'tap', doc: 'Presses the thing at a point of the window', input: takes({ x: num(), y: num() }, ['x', 'y']), can: here,
      does(c, a) {
        const on = c.world.bar(a.x, a.y), b = on && c.world.of(on.id);
        if (on?.column) return fill(c, on.column, a.y);
        // (a heading held at the top is the way back out to what it names)
        if (b && !on.opens && b.depth > 0) return { set: { chosen: b.id, ...frame(c, b) }, say: about(b) };
        const s = b || c.world.at(a.x, a.y);
        return s ? enter(c, s, true) : {};
      } },
    'choose.it': { touch: 'view', doc: 'Chooses a thing that is in sight, and moves nothing', input: takes({ id }, ['id']), can: and((c, a) => c.world.of(a.id), t`That is not in sight`), does: (c, a) => ({ set: { chosen: a.id }, say: about(/** @type {Shown} */ (c.world.of(a.id))) }) },
    'choose.none': { touch: 'tap', doc: 'Lets go of what is chosen', words: ['deselect', 'clear'], can: here, does: () => ({ set: { chosen: null } }) },
    // ---- the lock
    'back': { touch: 'bar', keys: 'Escape', doc: 'Undoes the last step in: closes what is open, or goes out by one', words: ['cancel', 'exit', 'leave'], can: ready,
      does(c) {
        const s = near(c);
        if (!Lock.open(c.state.lock)) return { set: lock(c, { type: 'close' }) };
        if (c.look.follow) return { ...shows(c, { follow: null }), say: t`No longer following` };
        if (c.look.one) return { ...shows(c, { one: false }), say: t`The map` };
        return c.world.only && !s?.up ? { ...shows(c, { scope: null, calm: 'lit' }), say: t`All of it` } : up(c);
      } },
    'lock.close': { touch: 'view', doc: 'Closes what is open and goes back to the map', words: ['leave', 'exit'], can: inLock, does: c => ({ set: lock(c, { type: 'close' }) }) },
    'lock.swap': { touch: 'bar', doc: 'Opens another thing in place of what is open, with no way out and in between', words: ['switch', 'instead'], input: takes({ id }, ['id']),
      can: (c, a) => { const o = isOpen(c); return o !== true ? o : !!swap(/** @type {Here} */ (c), a.id) || t`That cannot be opened from here`; }, does: (c, a) => ({ set: /** @type {NonNullable<ReturnType<typeof swap>>} */ (swap(c, a.id)), say: t`${c.world.known(a.id)?.name}, open` }) },
    'lock.next': { touch: 'bar', keys: 'Alt+ArrowRight', doc: 'Opens the next thing beside the one that is open', words: ['following', 'forward'], ...along(1) },
    'lock.before': { touch: 'bar', keys: 'Alt+ArrowLeft', doc: 'Opens the thing before the one that is open', words: ['previous', 'last'], ...along(-1) },
    'lock.gesture': { touch: 'view', doc: 'A zoom gesture so far, for the lock to judge: its whole factor, and whether it has ended', input: takes({ factor: num({ exclusiveMinimum: 0, maximum: 1e6 }), ended: bool, edge: bool }, ['factor']), can: ready,
      does(c, a) {
        const m = c.world, inn = Lock.held(c.state.lock), s = inn ? null : m.facing();
        return { set: lock(c, { type: 'zoom', factor: a.factor, ended: !!a.ended, edge: a.edge ?? m.edge, facing: inn ? c.state.lock.id : s && s.id, cover: inn ? 1 : s ? A.faced(s, m.size) : 0 }) };
      } },
    // ---- seeing less, seeing more
    'see.layer': { touch: 'more', doc: 'Colors everything by a layer, or by its own color with none', words: ['heat', 'lens', 'tint'], examples: [{ say: 'color by age', args: { name: 'age' } }], input: takes({ name: str({ maxLength: 40 }) }, ['name']), does: (c, a) => ({ ...shows(c, { layer: a.name }), say: a.name ? t`Colored by ${a.name}` : t`Its own colors` }) },
    'see.like': { touch: 'bar', doc: 'Lights one kind of thing everywhere, or all of them again', words: ['type', 'sort', 'legend'], input: takes({ like: str({ maxLength: 40 }) }, ['like']), can: here,
      does(c, a) { const like = c.look.like === a.like ? '' : a.like, k = c.world.likes.find(q => q.id === like); return { ...shows(c, { like }), say: !like ? t`All kinds` : !k ? like : k.n === 1 ? t`${k.name}, in 1 place` : t`${k.name}, in ${k.n} places` }; } },
    'see.turn': { touch: 'bar', keys: 'T', doc: 'Turns the map about: grouped by what a thing belongs to, or by what kind it is', words: ['group', 'pivot'], input: takes({ turn: { enum: ['', 'kind'] } }), can: and(c => c.world.canTurn, t`This space has one way only`),
      does(c, a) { const turn = a.turn ?? (c.look.turn ? '' : 'kind'); return { ...shows(c, { turn }), say: turn ? t`Grouped by kind` : t`Grouped by product` }; } },
    'see.scope': { touch: 'view', doc: 'Shows a scope: lit in its place, sparse in its place, or only what is in it', words: ['search', 'find', 'filter', 'only'], examples: [{ say: 'show what has a word in its name', args: { scope: { words: 'tide' } } }, { say: 'show only what is in one place', args: { scope: { within: ['src'] }, calm: 'only' } }],
      input: takes({ scope: takes({ name: str(), within: { type: 'array', items: str(), maxItems: 40 }, kinds: { type: 'array', items: str(), maxItems: 40 }, words: str(), layer: takes({ name: str(), min: num() }, ['name', 'min']), doing: bool, running: bool, notes: bool, since: num() }, []), calm: { enum: CALM } }, ['scope']), can: and(c => c.world.canScope, t`This space cannot be searched on the map`),
      does: (c, a) => shows(c, { scope: /** @type {import('./index.js').Scope} */ (a.scope), calm: a.calm || c.look.calm }) },
    'see.calm': { touch: 'view', keys: 'S', doc: 'Goes on from lit to sparse to only', words: ['dim', 'hide', 'rest'], input: takes({ calm: { enum: CALM } }), can: and(c => c.look.scope, t`There is no scope`),
      does(c, a) { const calm = a.calm || /** @type {import('./index.js').Calm} */ (CALM[(CALM.indexOf(c.look.calm) + 1) % 3]); return { ...shows(c, { calm }), say: calm === 'lit' ? t`The rest is pale` : calm === 'sparse' ? t`The rest is empty` : t`Only what was found` }; } },
    'see.all': { touch: 'view', keys: 'A', doc: 'Ends the scope: all of it again', words: ['clear', 'reset', 'unfilter'], can: and(c => c.look.scope, t`There is no scope`), does: c => ({ ...shows(c, { scope: null, calm: 'lit' }), say: t`All of it` }) },
    'see.links': { touch: 'more', keys: 'L', doc: 'Shows or hides what the chosen thing uses and what uses it', words: ['connections', 'dependencies', 'arrows'], input: takes({ on: bool }), can: here, does(c, a) { const links = a.on ?? !c.look.links; return { ...shows(c, { links }), say: links ? t`Connections shown` : t`Connections hidden` }; } },
    'see.quiet': { touch: 'more', keys: 'Q', doc: 'Turns off all news, flags and other people, or on again', words: ['mute', 'notifications', 'silence'], input: takes({ on: bool }), does(c, a) { const quiet = a.on ?? !c.look.quiet; return { ...shows(c, { quiet }), say: quiet ? t`Quiet` : t`News is on` }; } },
    // ---- for the eyes
    'type.larger': { touch: 'more', keys: '>', doc: 'Makes all type larger, up to 4 times', words: ['font', 'text', 'bigger'], can: c => sizeOf(c) < 4 || t`It is as large as it goes`, does(c) { const n = TYPE.find(q => q > sizeOf(c) + 0.01) || 4; return type(c, n, t`Type at ${n * 100} percent`); } },
    'type.smaller': { touch: 'more', keys: '<', doc: 'Makes all type smaller again', words: ['font', 'text'], can: c => sizeOf(c) > 1 || t`It is at its own size`, does(c) { const n = TYPE.findLast(q => q < sizeOf(c) - 0.01) || 1; return type(c, n, t`Type at ${n * 100} percent`); } },
    'type.size': { touch: 'more', doc: 'Sets the size of all type, 1 to 4 times', words: ['font', 'text', 'scale'], examples: [{ say: 'type twice as large', args: { times: 2 } }], input: takes({ times: num({ minimum: 1, maximum: 4 }) }, ['times']), does: (c, a) => type(c, a.times) },
    'type.ground': { touch: 'more', keys: 'C', doc: 'Goes on from paper to white to black', words: ['dark', 'light', 'night', 'theme'], examples: [{ say: 'light on dark', args: { name: 'black' } }], input: takes({ name: { enum: GROUNDS } }), does(c, a) { const ground = a.name || /** @type {string} */ (GROUNDS[(GROUNDS.findIndex(q => q === c.look.ground) + 1) % 3]); return { ...shows(c, { ground }), say: ground === 'paper' ? t`On paper` : ground === 'white' ? t`On white` : t`On black` }; } },
    'one.toggle': { touch: 'more', keys: 'O', doc: 'Shows the chosen thing alone, as text and as large as it goes, or the map again', words: ['focus', 'single', 'reader'], can: here,
      does(c) { const one = !c.look.one; return { ...shows(c, { one }), ...(one && !c.state.chosen && { set: { chosen: c.world.facing()?.id ?? c.world.root } }), say: one ? t`One at a time` : t`The map` }; } },
    // ---- people
    'people.follow': { touch: 'more', doc: 'Goes where someone goes, until a hand of your own', words: ['watch', 'person'], input: takes({ who: str({ minLength: 1, maxLength: 80 }) }, ['who']), can: here, does: (c, a) => ({ ...shows(c, { follow: a.who, quiet: false }), say: t`Following ${a.who}` }) },
    'people.leave': { touch: 'more', doc: 'Stops following', words: ['unfollow'], can: c => !!c.look.follow || t`Nobody is followed`, does: c => ({ ...shows(c, { follow: null }), say: t`No longer following` }) },
    'retry': { touch: 'more', doc: 'Asks again for all that did not load', words: ['reload', 'again', 'refresh'], can: ready, does: c => ({ set: { tries: c.state.tries + 1 }, say: t`Trying again` }) },
    'where': { touch: 'bar', keys: 'W', doc: 'Says where the eye is, what is chosen and what is open', words: ['location', 'path', 'position'], can: ready,
      does(c) {
        const m = c.world, inn = Lock.held(c.state.lock), first = inn ? m.known(/** @type {string} */ (c.state.lock.id)) : near(c), out = /** @type {string[]} */ ([]);
        for (let s = first; s; s = s.up ? m.of(s.up) : null) out.unshift(s.name);
        return { say: [(out.join(', ') || t`Nowhere yet`) + (inn ? ', ' + t`open` : ''), first?.size ? t`${first.size.toLocaleString('en')} in it` : '', c.look.scope && m.total !== null ? t`Showing ${m.total} matches` : ''].filter(Boolean).join('. ') };
      } },
    // ---- what became of it. The map itself says so (model.js), and in a proof whoever plays the world
    'begins': { touch: 'inner', doc: 'Says that a map is shown anew, with nothing done to it', does: c => ({ set: { ...START, eye: { n: c.state.eye.n + 1 } } }) },
    'came': { touch: 'inner', doc: 'Says what is chosen, now that the eye is there', input: takes({ id: str({ maxLength: 2000 }) }), does: (c, a) => ({ set: { ...there(c), chosen: a.id ?? null } }) },
    'opens': { touch: 'inner', doc: 'Opens what the eye was sent to open, now that it is there', input: takes({ id }, ['id']), can: ready, does: (c, a) => ({ set: { ...there(c), ...lock(c, { type: 'press', id: a.id }, a.id) } }) },
    'arrived': { touch: 'inner', doc: 'Says that the way in or out is over', does: c => ({ set: lock(c, { type: 'arrived' }) }) },
    'lost': { touch: 'inner', doc: 'Says that what was open is gone', does: c => ({ set: lock(c, { type: 'lost' }) }) },
  });
  // (all but the size of type only goes about, and makes nothing)
  for (const [k, q] of Object.entries(commands)) if (!k.startsWith('type.')) q.goes = true;
  return { name: 'map', local: true, passing: true, state: START, commands, hints: c => hints(/** @type {Ctx} */ (c)) };
}
/** Going about: of a row of these the last says all that the others did */
const GESTURES = ['eye.closer', 'eye.farther', 'eye.zoom', 'eye.notch', 'eye.look', 'eye.pan', 'eye.throw'].map(n => 'map:' + n);
const MOVES = { ...Object.fromEntries(GESTURES.map(n => [n, GESTURES])), 'map:lock.gesture': ['map:lock.gesture'] };
/** as tools for an agent @param {Iterable<{ id: string, command: { doc: string, input?: Schema | undefined } }, unknown, unknown>} list */
const tools = list => [...list].map(({ id, command: c }) => ({ name: id.replace(/[^\w-]/g, '_'), description: c.doc, inputSchema: c.input || takes({}) }));
export { guided, keyOf, MOVES, part, tools };
