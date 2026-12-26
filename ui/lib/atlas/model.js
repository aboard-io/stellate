// @ts-check
// THE MAP ITSELF, with no page in it (docs/ZUI.md, 8): where the eye is, what is chosen, the lock and its way in and out, the scope, the size of type. The time is
// given to it, so a test runs an hour of use in a second, and a terminal, a plug-in or a page all have the same map. What can be done to it is commands.js, and nothing
// else changes it; a host calls run(), tick() and, for what is locked, answers the hooks. MIT
import * as A from './math.js';
import { heldWide, namesEnd } from './src/core/heads.js';
import * as Lock from './lock.js';
import * as Space from './space.js';
import * as Scene from './scene.js';
import * as Commands from './commands.js';
const IN_MS = 220, OUT_MS = 260, TURN_MS = 520, BACK = 0.62, FILL = 0.86, HEAT_MS = 900, EDGE = 0.06;
/** @typedef {import('./index').View} View @typedef {{ x: number, y: number, w: number, h: number }} Rect */
/** @typedef {Rect & { at?: (z: number) => Rect }} Target */
/** what a person has set, and undo gives back. All of it can be written down
 * @typedef {{ layer: string, scope: import('./index').Scope | null, calm: import('./index').Calm, links: boolean, type: number, ground: string, one: boolean, quiet: boolean, like: string, turn: string, follow: string | null }} Set */
const GROUNDS = /** @type {const} */ (['paper', 'white', 'black']);
/** @param {{ source: import('./index').Source & import('./index').MoreSource, measure: (t: string, w: number) => number, traits?: (n: any, text?: boolean) => import('./index').LockTraits | null, unit?: number, top?: number, foot?: () => number, ground?: string,
 *   woke?: () => void, say?: (words: string) => void, moved?: () => void, only?: (source: any, found: any) => import('./index').Source, commands?: any[], icon?: (like: string) => string, look?: any, likes?: any[], history?: { readonly canUndo: boolean, undo(): void }, looks?: (now: any, failed: boolean) => void, still?: () => boolean, live?: (e: import('./index').LiveEvent) => void, wait?: (ms: number) => Promise<void>,
 *   lock?: { begin?: (L: any) => void, move?: (r: Rect) => void, arrive?: (L: any) => void, leave?: (L: any) => void, land?: () => void, pull?: (scale: number, goes: boolean) => void, edge?: () => boolean } }} o
 * looks, history: a page that keeps what is shown and how, and what was changed. It is told, and gives it back by `shows` */
function create(o) {
  const hook = o.lock || {}, woke = o.woke || (() => {}), top = o.top || 0, still = o.still || (() => false), registry = Commands.all(o.commands);
  /** what is happening now, going cold @type {Map<string, number>} */ const heat = new Map();
  const spaceOf = (/** @type {any} */ source) => Space.create(source, { changed: woke, wait: o.wait, live: (/** @type {any} */ e) => { heat.set(e.id, Math.max(heat.get(e.id) || 0, A.clamp(+e.heat || 0, 0, 1))); if (o.live) o.live(e); woke(); } });
  const sceneOf = (/** @type {any} */ sp) => Scene.create({ space: sp, icon: o.icon, measure: o.measure, top, unit: o.unit, heat, ground: o.ground });
  /** the first level laid for this window and this way about, over the same parts */ const laid = () => { const s = /** @type {any} */ (o.source); return s.turned ? s.turned({ turn: set.turn, tall: upright }) : s; }; let upright = false;
  /** where things were when it was turned, and since when @type {{ from: Map<string, Rect>, t0: number } | null} */ let turning = null;
  /** a theme made ready, when the host has one (src/look/compile.js) */ let wears = o.look;
  let space = spaceOf(o.source), scene = sceneOf(space); /** the whole space, while only what was found is shown @type {{ space: any, scene: any, v: View, chosen: string | null } | null} */ let whole = null;
  /** @type {View} */ let v = { x: 0, y: 0, z: 1 }; let size = { w: 1, h: 1 }, now = 0, last = 0, ready = false, floor = 1e-6, holes = 0, shut = false, why = '';
  /** @type {string | null} */ let chosen = null; /** @type {any} */ let found = null; /** @type {Record<string, number> | null} */ let foundUnder = null; /** @type {{ ids: Set<string>, under: Record<string, number>, total: number } | null} */ let lit = null;
  /** @type {Set} */ let set = { layer: '', scope: null, calm: 'lit', links: false, type: 1, ground: 'paper', one: false, quiet: false, like: '', turn: '', follow: null }; /** @type {Set[]} */ const past = [];
  /** a flight @type {{ at: (t: number) => View, ms: number, to: View, t0: number } | null} */ let way = null; /** @type {{ vx: number, vy: number, t0: number, x: number, y: number, z: number } | null} */ let slide = null;
  /** @type {{ id: string, path: string[] | null, share: number, lock: boolean,
   * now: boolean, n: number, eye: number[] | null } | null} */
  let goal = null, goals = 0;
  /** what is locked, or on its way @type {any} */ let L = null;
  /** what is to open as the text that it is, though it has parts to go into @type {string | null} */ let text = null; const traitsOf = (/** @type {any} */ n) => n && o.traits ? o.traits(n, text === n.id) : null;
  function asText(/** @type {string} */ id) { text = id; stop(); send({ type: 'press', id }); if (lock.state === 'free' || lock.state === 'approach') text = null; }
  const lock = Lock.create({ traits: (/** @type {string} */ id) => { const n = L && L.id === id ? L.n : known(id); return traitsOf(n); } });

  const say = (/** @type {string} */ t) => { if (o.say && t) o.say(t); }, rootId = () => space.source.root, tall = () => { const h = space.peek(rootId()); return h ? 1 / h.c.aspect : 0.6; };
  function home() {
    const all = A.hold({ x: 0, y: 0, w: 1, h: tall() }, size, { share: 0.96, insets: { top, bottom: o.foot ? o.foot() : 0 } });
    const z = size.w * 0.96;
    // A short phone: as wide as it will go, from the top, and the rest is a scroll away. A narrow column is no use to anyone
    // (and so is a map that is made higher than its window)
    if (all.z >= z || size.w >= size.h * 0.8 && !(/** @type {any} */ (space.peek(rootId()))?.c.tall)) return all;
    return { z, x: -(size.w - z) / 2 / z, y: -(top + size.w * 0.02) / z };
  }
  /** a map of fixed places, each with a name of its own */
  const keeps = () => !!(/** @type {any} */ (space.peek(rootId()))?.c.keeps);
  /** how far off one can go. All of such a map is its end: farther off there is nothing more to see */
  const least = () => home().z * (keeps() ? 1 : 0.6);
  const box = () => ({ x: 0, y: top, w: size.w, h: Math.max(1, size.h - top) });
  const unit = () => (o.unit || 1) * set.type;
  const camera = (/** @type {View} */ view) => A.camera(view, space, unit());

  // A destination keeps its route. The same chunk can contain several
  // ancestors, each with its own cap. Following only cuts misses those.
  /** @param {string} id @returns {Target | null} */
  function placeOf(id) {
    const root = space.peek(rootId());
    if (!root) return null;
    const steps = [];
    while (id !== rootId()) {
      const at = space.holder(id), h = at && space.peek(at);
      if (!h) return null;
      let k = h.at.get(id);
      if (!k) return null;
      while (k > 0) {
        const i = h.c.up[k];
        steps.push({ h, i, k });
        k = i;
      }
      id = h.c.id;
    }
    steps.reverse();
    const at = (/** @type {number} */ z) => {
      let s = { x: 0, y: 0, w: 1, h: 1 / root.c.aspect };
      let depth = 0, owner = { h: root, i: 0 }, edge = -Infinity;
      for (const { h, i, k } of steps) {
        const f = A.inner(h, i, s, depth, unit() / z, owner);
        if (!f.join) { s = A.child(f, h, k); ++depth; }
        edge = Math.max(edge, namesEnd(h.c.heads, f));
        owner = { h, i: k };
      }
      return { ...s, beside: s.x >= edge - 1e-9 && edge > 0 };
    };
    return { ...at(v.z), at };
  }

  /** @param {Rect & { id?: string, holds?: string[] }} s @returns {Target} */
  function worldOf(s) {
    if (s.id && !s.holds) {
      const w = placeOf(s.id);
      if (w) return w;
    }
    if (s.holds) {
      const members = s.holds.map(placeOf).filter(Boolean);
      if (members.length) {
        const at = (/** @type {number} */ z) => {
          let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
          for (const m of members) {
            const r = atScale(m, z);
            x = Math.min(x, r.x);
            y = Math.min(y, r.y);
            right = Math.max(right, r.x + r.w);
            bottom = Math.max(bottom, r.y + r.h);
          }
          return { x, y, w: right - x, h: bottom - y };
        };
        return { ...at(v.z), at };
      }
    }
    return { x: v.x + s.x / v.z, y: v.y + s.y / v.z, w: s.w / v.z, h: s.h / v.z };
  }

  /** @param {Target} w @param {number} z */
  const atScale = (w, z) => w.at ? w.at(z) : w;

  // Width and height grow monotonically, gaining the unused part of
  // each ancestor's band and edges. Fit both at the landing scale.
  /** @param {Target} w */
  function frameOf(w, share = FILL, lock = false) {
    const height = Math.max(1, size.h - top);
    // (the names of the rows are held at the left of it)
    const names = !lock && /** @type {any} */ (w).beside ? heldWide(size.w, unit()) : 0, wide = size.w - names;
    const maxAspect = lock ? Math.max(1, size.w / 200) : Infinity;
    const fit = (/** @type {number} */ z) => {
      const r = atScale(w, z);
      const most = lock ? r.w * Math.max(1, size.h / 200) : Infinity;
      return Math.max(Math.min(r.w, r.h * maxAspect) / wide, Math.min(r.h, most) / height) * z;
    };
    let lo = 0, hi = Math.min(1e13, share * wide / w.w);
    while (hi < 1e13 && fit(hi) < share - 1e-12) hi = Math.min(1e13, hi * 2);
    // The common width-limited case already fits.
    if (Math.abs(fit(hi) - share) < 1e-12) lo = hi;
    for (let i = 0; i < 48 && lo < hi; ++i) {
      const z = (lo + hi) / 2;
      if (fit(z) < share) lo = z;
      else hi = z;
    }
    // (on a map of fixed places a thing as wide as all of it is gone to and not away from: no farther off than the whole)
    const kept = !lock && /** @type {any} */ (space.peek(rootId()))?.c.keeps;
    const z = Math.max(floor, hi, kept ? home().z : 0), r = atScale(w, z);
    const to = { z, x: r.x + (r.w - (size.w + names) / z) / 2, y: r.y + (r.h - (size.h + top) / z) / 2 };
    return kept ? within(to) : to;
  }
  const isLocked = () => lock.state === 'locked' || lock.state === 'pulling', going = () => !!(L && L.going);
  const stop = () => { way = null; slide = null; goal = null; after = null; };
  function look(/** @type {View & { mapPoint?: Function }} */ n) {
    if (![n.x, n.y, n.z].every(Number.isFinite)) return;
    v = { x: n.x, y: n.y, z: A.clamp(n.z, floor, 1e13) };
    // Constrain a drag, but never move the target of a pinch to a margin.
    if (!n.mapPoint || keeps()) keep();
    woke();
  }
  /** What there is fills the window: past an edge of the map there is only as much as shows that it is the edge. (A map that could be pushed nearly away left
   * people in a blank window) @param {View} n @returns {View} */
  function within(n) {
    if (keeps()) return inside(n);
    const W = size.w / n.z, H = (size.h - top) / n.z, y0 = -top / n.z, e = ends(), low = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ s) => Math.min(a, b - s) - EDGE * s;
    return { z: n.z, x: A.clamp(n.x, low(e.x, e.x1, W), Math.max(e.x, e.x1 - W) + EDGE * W), y: y0 + A.clamp(n.y - y0, low(e.y, e.y1, H), Math.max(e.y, e.y1 - H) + EDGE * H) };
  }
  /** the same on a map of fixed places. Its margins are the share of the window that they have when all of it is seen, so that
   * going out ends in that view, wherever one comes from @param {View} n @returns {View} */
  function inside(n) {
    const h = home(), e = ends(), sides = (/** @type {number} */ at, /** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ at0, /** @type {number} */ all, /** @type {number} */ seen) => {
      const low = from - (from - at0) / all * seen, high = to + Math.max(.02, (at0 + all - to) / all) * seen - seen;
      return A.clamp(at, low, Math.max(low, high));
    };
    const W = size.w / n.z, H = (size.h - top) / n.z, y0 = top / n.z, hy = h.y + top / h.z;
    return { z: n.z, x: sides(n.x, e.x, e.x1, h.x, size.w / h.z, W), y: sides(n.y + y0, e.y, e.y1, hy, (size.h - top) / h.z, H) - y0 };
  }
  /** where the things on the map begin and end: its own margin, close to, is as wide as a window */
  function ends() {
    const h = /** @type {any} */ (space.peek(rootId()));
    if (h.ends) return h.ends;
    const r = h.c.rects, t = tall(), e = { x: 1, y: t, x1: 0, y1: 0 };
    for (const k of h.kids[0]) { e.x = Math.min(e.x, r[4 * k]); e.y = Math.min(e.y, r[4 * k + 1] * t); e.x1 = Math.max(e.x1, r[4 * k] + r[4 * k + 2]); e.y1 = Math.max(e.y1, (r[4 * k + 1] + r[4 * k + 3]) * t); }
    return h.ends = e.x1 > e.x ? e : { x: 0, y: 0, x1: 1, y1: t };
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
  /** the view from a place over a thing: where the middle of the window is in it, in parts of its box, and how many pixels wide it is, so that as much is open in it on any window @param {Rect} w @param {number[]} e @returns {View} */
  const eyeOn = (w, e) => {
    let z = e[2] / w.w;
    // (the edges of what it is in are of one width, so it is not quite in proportion: a few steps are enough)
    for (let i = 0; i < 40; ++i) {
      const wide = atScale(w, z).w * z;
      if (Math.abs(wide / e[2] - 1) < 1e-13) break;
      z *= e[2] / wide;
    }
    const r = atScale(w, z);
    return { z, x: r.x + e[0] * r.w - size.w / 2 / z, y: r.y + e[1] * r.h - size.h / 2 / z };
  };
  /** What the eye is over and from where, so that it can be come back to: by what is there and not by where that is, which changes with the files and with the window. null: it is at home. OK: what may be named @param {((id: string) => boolean) | null} [ok] */
  function spot(ok = null) {
    const h = home();
    if (Math.abs(v.z / h.z - 1) < 0.01 && Math.abs(v.x - h.x) * v.z < 4 && Math.abs(v.y - h.y) * v.z < 4) return null;
    const f = scene.facing(size, ok), s = f || { id: rootId(), ...A.place(v, { x: 0, y: 0, w: 1, h: tall() }) };
    const at = (/** @type {number} */ n, /** @type {number} */ px) =>
      +n.toFixed(A.clamp(Math.ceil(Math.log10(Math.max(1, px))) + 1, 2, 15));
    return { id: s.id, eye: [
      at((size.w / 2 - s.x) / s.w, s.w),
      at((size.h / 2 - s.y) / s.h, s.h),
      +s.w.toPrecision(12)
    ] };
  }
  const moved = () => { if (o.moved) o.moved(); };

  /** to a thing, wherever it is: the chunks on the way are asked for, and when they are here its place is known @param {string} id @param {{ share?: number, lock?: boolean, now?: boolean, eye?: number[] }} [q] */
  function go(id, q = {}) {
    // (closed again, it goes back to where one was before)
    const b = scene.of(id), from = !q.lock ? null : L ? L.from : { ...v };
    stop();
    const options = q.now ? { ms: 0 } : {};
    if (b && b.kind === 'bundle') {
      chosen = null;
      fly(frameOf(worldOf(b), q.share), options);
      return;
    }
    if (id === rootId()) {
      chosen = null;
      fly(q.eye ? eyeOn({ x: 0, y: 0, w: 1, h: tall() }, q.eye) : home(), options);
      return;
    }
    const n = ++goals, near = space.holder(id);
    goal = { id, path: near && placeOf(id) ? [near] : null, share: q.share || FILL,
      lock: !!q.lock, now: !!q.now, eye: q.eye || null, n, from };
    woke();
    if (goal.path) return;
    Promise.resolve().then(() => space.source.path(id)).then((/** @type {string[]} */ p) => { if (goal && goal.n === n) { goal.path = p; woke(); } }, () => { if (goal && goal.n === n) lost(goal); });
  }
  /** it has no place as the map is laid now. A product has none when the map is by kind: then the map is turned back for it */
  function lost(/** @type {NonNullable<typeof goal>} */ g) {
    goal = null;
    if (set.turn && !next && !g.id.startsWith('r:')) { change({ turn: '' }); goal = { ...g, path: null }; const n = goal.n; Promise.resolve().then(() => /** @type {any} */ (o.source).path(g.id)).then(p => { if (goal && goal.n === n) goal.path = p; woke(); }, () => { if (goal && goal.n === n) { goal = null; say('That is not here any more'); } }); }
    else say('That is not here any more');
    woke();
  }
  function seek() {
    if (next) return;
    if (!goal?.path) return;
    if (goal.path.some(k => space.gone(k))) {
      goal = null;
      say('That could not be loaded');
      return;
    }
    if (goal.path.some(k => !space.peek(k))) return;
    const g = goal, w = placeOf(g.id);
    goal = null;
    if (!w) { lost(g); return; }
    if (g.eye && !g.lock) { chosen = null; fly(eyeOn(w, g.eye), g.now ? { ms: 0 } : {}); return; }
    // (what is long and thin is a strip when all of it is in the window, and is not drawn, so it could never be opened: its middle is framed)
    chosen = g.id;
    const to = frameOf(w, g.lock ? Math.max(g.share, FILL) : g.share, g.lock);
    if (g.lock) after = { id: g.id, n: 0, from: g.from };
    fly(to, g.now ? { ms: 0 } : {});
  }
  /** a thing to lock as soon as it is drawn, and where the eye was before @type {{ id: string, n: number, from?: any } | null} */ let after = null;
  /** where the eye was before it was sent to what is being opened now @type {any} */ let came = null;

  // ---- the lock's way in and out. The box over the map and the camera go by the same amount, so the map does not slide under it
  function send(/** @type {any} */ e) {
    const was = lock.state, r = lock.send(e); if (!r.changed) { if (r.state === 'pulling' && hook.pull) hook.pull(A.give(lock.pull, lock.line()), lock.goes); return r; }
    if (r.state === 'locking') { if (was === 'leaving') land(); enter(r.id); } else if (r.state === 'leaving') leave(); else if (r.state === 'pulling') { if (hook.pull) hook.pull(A.give(lock.pull, lock.line()), lock.goes); } else if (r.state === 'locked' && was === 'pulling') { if (hook.pull) hook.pull(1, false); } else if (r.state === 'free' && (was === 'locking' || was === 'leaving')) land(); moved(); woke(); return r;
  }
  /** a thing, as the scene has it, or as its chunk does when it is not drawn: with large type, or gathered with others. What is named can always be opened @param {string} id */
  function known(id) {
    const s = scene.of(id);
    if (s) return s;
    const at = space.holder(id), h = at && space.peek(at);
    const i = h ? h.at.get(id) : null, w = h ? placeOf(id) : null;
    if (!h || i == null || !w) return null;
    const c = h.c;
    return { id, name: c.names[i], kind: c.kinds[c.kind[i]], chunk: c.id, i, ...A.place(v, w), depth: 1, near: false, head: 0, parts: !!(c.more[i] & 1) || h.kids[i].length > 0, like: c.like && c.likes ? c.likes[c.like[i]] : '', more: c.more[i], up: c.up[i] >= 0 ? c.ids[c.up[i]] : null, size: c.size[i], note: c.notes[i] };
  }
  function enter(/** @type {string} */ id) { const n = known(id); if (!n) { lock.lose(); return; } const w = worldOf(n), from = came || (lock.by === 'press' ? { ...v } : null); stop(); after = null; L = { id, n: { ...n }, w, from, t0: now, a: { x: n.x, y: n.y, w: n.w, h: n.h }, view: { ...v }, going: 'in', p: 0 }; chosen = id; if (hook.begin) hook.begin(L); woke(); }
  /** what is beside the open thing and can be opened as it is, in the map's order. Of a part of a file: what is beside the file */
  function beside() {
    if (!L || L.going) return []; const id = space.text(L.id, 0, 0).whole || L.id, at = space.holder(id), h = at && space.peek(at); if (!h) return []; const c = h.c, i = h.at.get(id); if (i == null) return [];
    return c.ids.flatMap((/** @type {string} */ q, /** @type {number} */ k) => k && c.up[k] === c.up[i] && c.more[k] & 2 ? [{ id: q, name: c.names[k] }] : []);
  }
  /** opens another in place of what is open */
  function trade(/** @type {string} */ id) {
    if (!L || L.going || lock.state !== 'locked') return false;
    const at = space.holder(id), h = at && space.peek(at);
    const i = h ? h.at.get(id) : null, w = h ? placeOf(id) : null;
    if (!h || i == null || !w || !(h.c.more[i] & 2)) return false;
    const c = h.c;
    const was = { L, text, v }; text = id; L = { ...L, id, w, from: null, n: { ...L.n, id, name: c.names[i], kind: c.kinds[c.kind[i]], more: c.more[i], size: c.size[i], note: c.notes[i], parts: !!(c.more[i] & 1) || h.kids[i].length > 0, up: c.up[i] >= 0 ? c.ids[c.up[i]] : null } }; const r = lock.send({ type: 'swap', id }); if (!r.changed) { ({ L, text, v } = was); return false; }
    chosen = id; v = frameOf(w, 1); if (hook.swap) hook.swap(L); moved(); return true;
  }
  function leave() { if (!L) return; const p = L.going === 'in' ? L.p : 1, to = L.home ? home() : L.from || frameOf(L.w, BACK); L = { ...L, going: 'out', t0: now, p, p0: p, to, start: { ...v } }; if (hook.leave) hook.leave(L); woke(); }
  function land() { const was = L; L = null; if (lock.state === 'free') text = null; if (hook.land) hook.land(); if (upend() && next && was) next.aim = was.id; moved(); }
  function lockTick() {
    if (!L || !L.going) return; const b = box();
    if (L.going === 'in') { const t = still() ? 1 : (now - L.t0) / IN_MS, p = A.smooth(t), to = frameOf(L.w, 1); L.p = p; v = t >= 1 ? to : A.flight(L.view, to, size).at(A.clamp(t, 0, 1)); if (hook.move) hook.move(A.between(L.a, b, p)); if (t >= 1) { L.going = ''; lock.send({ type: 'arrived' }); if (hook.arrive) hook.arrive(L); say(L.n.name + ', open'); moved(); } }
    else {
      const t = still() ? 1 : (now - L.t0) / OUT_MS;
      v = t >= 1 ? L.to : A.flight(L.start, L.to, size).at(A.clamp(t, 0, 1));
      if (hook.move) hook.move(A.between(A.place(v, L.w), b, L.p0 * (1 - A.smooth(t))));
      if (t >= 1) {
        const r = lock.send({ type: 'arrived' }), n = L.n.name;
        land();
        if (r.state === 'locking') enter(r.id);
        else say('Back on the map, at ' + n);
      }
    }
  }

  // ---- a moment. Gives what to draw, or null while a locked thing covers it all
  /** @param {number} t ms @param {{ w: number, h: number }} [win] */
  function tick(t, win) {
    if (shut) return { list: null, more: false }; now = Math.max(now, t); const dt = A.clamp(now - last, 0, 64); last = now; if (win) resize(win); let more = false;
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
    let list = null; const covered = L && !L.going;
    if (!covered) {
      if (goal && goal.path) for (const k of goal.path) wants.add(k); const s0 = space, s = scene.build(v, size, dt, { layer: set.layer, chosen, found: found || lit && lit.ids, under: found ? foundUnder : lit ? lit.under : null, calm: set.calm, still: still(), end: way ? way.to : null, unit: (o.unit || 1) * set.type, ground: set.ground, look: set.ground === 'paper' ? wears : undefined, soon: wants, like: set.like, from: turning && turning.from, turn: turning ? (turning.t0 < 0 ? 0 : (now - turning.t0) / TURN_MS) : 1 }); if (turning && s0.peek(rootId())) { if (turning.t0 < 0) turning.t0 = now; else if (now - turning.t0 >= TURN_MS) turning = null; more = true; } wants.clear(); list = s.list; if (chosen && chosen.includes(' more ') && !scene.of(chosen)) chosen = null; more = more || s.busy || going() || !!goal; if (ready && s.holes) ++holes;
      if (after && !way && !goal) { if (known(after.id)) { const id = after.id; came = after.from; after = null; asText(id); came = null; more = true; } else if (++after.n > 120) { after = null; say('It cannot be seen here to be opened'); } else more = true; }
    }
    if (!ready && space.peek(rootId())) { ready = true; floor = least(); v = home(); more = true; moved(); }
    return { list, more: more || !!way || !!slide };
  }
  /** @type {Set<string>} */ const wants = new /** @type {any} */ (globalThis).Set();
  function resize(/** @type {{ w: number, h: number }} */ n) {
    const was = size, w = Math.max(1, n.w), h = Math.max(1, n.h);
    if (w === was.w && h === was.h) return;
    // (a flight is not lost by it: it is over at once, where it was going)
    const to = way ? way.to : v, homeward = ready && !L && Math.abs(to.z / home().z - 1) < 1e-3;
    size = { w, h };
    upend();
    if (!ready) return;
    floor = least();
    if (L || was.w <= 1) return;
    way = null;
    if (homeward) { v = home(); return; }
    const z = to.z * w / was.w;
    const p = A.zoomTo(camera(to), z, was.w / 2, was.h / 2);
    v = { z, x: p.x + (was.w - w) / (2 * z), y: p.y + (was.h - h) / (2 * z) };
  }

  // ---- settings: every change can be taken back
  function change(/** @type {Partial<Set>} */ n) { if (Object.keys(n).every(k => JSON.stringify(/** @type {any} */ (set)[k]) === JSON.stringify(/** @type {any} */ (n)[k]))) return false; if (o.looks) { o.looks(n, false); return true; } past.push({ ...set }); if (past.length > 100) past.shift(); apply({ ...set, ...n }); moved(); return true; }
  let asks = 0;
  /** the map laid another way, on its way here @type {{ space: any, scene: any, fly: boolean, back: { turn: string, upright: boolean }, aim?: string } | null} */ let next = null;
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
      if (set.turn !== q.back.turn) { set = { ...set, turn: q.back.turn }; if (o.looks) o.looks({ turn: q.back.turn }, true); else past.pop(); }
      say('The map could not be turned: it did not load. Try again');
      woke();
    } else if (q.space.peek(id) && !L) take(q);
  }
  /** The other map is here. What was gone to, or filled the window, is gone to again, and what is in both goes from its old place on the screen to its new one */
  function take(/** @type {NonNullable<typeof next>} */ q) {
    const from = new Map(), was = chosen && scene.of(chosen), front = q.fly || way ? null : scene.facing(size), top1 = front && front.id !== rootId() ? front.id : null;
    const aim = q.aim || (goal ? goal.id : was && was.kind !== 'bundle' && (way || A.cover(was, size) > 0.2) ? was.id : top1), opens = goal ? goal.lock : after ? after.id === aim : false;
    if (q.fly && !still()) for (const s of scene.shown) if (s.kind !== 'bundle') from.set(s.id, { x: s.x, y: s.y, w: s.w, h: s.h });
    next = null; stop(); drop();
    if (whole) { space.close(); space = whole.space; whole = null; }
    space.close(); space = q.space; scene = q.scene; chosen = null; floor = least(); v = home();
    turning = from.size ? { from, t0: -1 } : null;
    if (aim) go(aim, { now: !q.fly, lock: opens });
    if (set.calm === 'only' && lit) swap();
    moved(); woke();
  }
  /** the window has been turned on its side. While something is open, or only a part is shown, that waits */
  function upend() {
    const tallNow = size.w < size.h * 0.8, was = upright;
    if (tallNow === upright || L || whole || size.w <= 1) return false;
    upright = tallNow;
    if (!(/** @type {any} */ (o.source).turned)) return false;
    relay(false, { turn: set.turn, upright: was });
    return true;
  }
  function apply(/** @type {Set} */ n) {
    const was = set; set = n; woke(); if (was.turn !== n.turn) { relay(true, { turn: was.turn, upright }); if (n.scope) { lit = null; } } const same = JSON.stringify(was.scope) === JSON.stringify(n.scope); if (same && was.turn === n.turn && (was.calm === 'only') === (n.calm === 'only')) return;
    if (!n.scope) { lit = null; ++asks; unonly(); return; }
    if (same && lit) { ++asks; swap(); return; }
    askScope(n.scope);
  }
  function askScope(/** @type {import('./index').Scope} */ scope, refresh = false) {
    const mine = ++asks;
    Promise.resolve().then(() => (whole ? whole.space : space).source.scope(scope)).then(f => {
      if (mine !== asks || shut) return;
      lit = { ids: new globalThis.Set(f.ids), under: f.under || {}, total: f.total };
      if (!refresh) {
        swap();
        say(f.total === 1 ? '1 match' : f.total + ' matches');
      }
      moved();
      woke();
    }, () => {
      if (mine !== asks || refresh) return;
      set = { ...set, scope: null, calm: 'lit' };
      o.looks?.({ scope: null, calm: 'lit' }, true);
      lit = null;
      unonly();
      say('That could not be looked for');
      woke();
    });
  }
  function refreshActivity() {
    const s = set.scope;
    if ((s?.running || s?.doing) && set.calm !== 'only') askScope(s, true);
  }
  /** only what was found is another space. The eye goes there, and comes back to where it was */
  function swap() { if (set.calm !== 'only' || !o.only || !lit) { unonly(); return; } const src = o.only((whole ? whole.space : space).source, { total: lit.total, ids: [...lit.ids], under: lit.under }); if (whole) space.close(); else whole = { space, scene, v: { ...v }, chosen }; stop(); drop(); space = spaceOf(src); scene = sceneOf(space); ready = false; chosen = null; woke(); }
  function unonly() { if (!whole) return; stop(); drop(); space.close(); ({ space, scene } = whole); v = whole.v; chosen = whole.chosen; whole = null; ready = !!space.peek(rootId()); upend(); woke(); }
  const drop = () => { if (L || lock.state !== 'free') { lock.lose(); land(); } after = null; };

  const m = {
    // what a command may do (commands.js). Nothing here is for a host to call but run and tick
    fly, go, stop, look, send, change, refreshActivity, say, home, beside, trade, frameOf, worldOf, placeOf, within,
    isLocked, going, box, still,
    /** another look. The place is kept @param {any} l */
    dress(l) { wears = l; woke(); },
    /** the widths of words have changed, for a font has come */
    forget() { scene.forget(); whole?.scene.forget(); woke(); },
    slide(/** @type {number} */ vx, /** @type {number} */ vy) { way = null; slide = { vx, vy, t0: now, ...v }; woke(); }, /** what is shown and how is this now, and nobody is asked: for a page that keeps it @param {Partial<Set>} n */ shows(n) { if (Object.keys(n).some(k => JSON.stringify(/** @type {any} */ (set)[k]) !== JSON.stringify(/** @type {any} */ (n)[k]))) { apply({ ...set, ...n }); moved(); } }, undo() { if (o.history) { if (!o.history.canUndo) return false; o.history.undo(); return true; } const p = past.pop(); if (!p) return false; apply(p); return true; }, choose(/** @type {string | null} */ id) { chosen = id; woke(); }, /** lights these, and pales the rest: with `under`, also what holds none of them */ find(/** @type {string[] | null} */ ids, /** @type {Record<string, number> | null} */ under = null) { found = ids && new (/** @type {any} */ (globalThis).Set)(ids); foundUnder = ids && under; woke(); }, away() { if (L) L.home = true; },
    zooming(/** @type {{ at: (t: number) => View, ms: number, to: View }} */ q) { slide = null; way = { ...q, t0: now }; woke(); },
    spot, facing() { const s = scene.facing(size); return s ? scene.of(s.id) : null; }, get edge() { return hook.edge ? hook.edge() : true; },
    get view() { return camera(v); },
    get size() { return size; },
    get top() { return top; },
    get floor() { return floor; }, get keeps() { return keeps(); },
    get unit() { return unit(); },
    get now() { return now; },
    get chosen() { return chosen; },
    get set() { return set; },
    get ready() { return ready; },
    get lit() { return lit; },
    get only() { return !!whole; },
    get canTurn() { return !!(/** @type {any} */ (o.source).turned); },
    get likes() { return o.likes || /** @type {any} */ (o.source).likes || []; },
    get upright() { return upright; },
    get way() { return way; },
    get sliding() { return !!slide; },
    known, get goal() { return goal && goal.id; },
    get L() { return L; },
    get canUndo() { return o.history ? o.history.canUndo : past.length > 0; },
    lock, heat, get space() { return space; }, get scene() { return scene; }, get holes() { return holes; }, set holes(n) { holes = n; }, traits: traitsOf, asText, get moving() { return !!way || !!slide || going() || !!goal || !!after || !!turning || !!next; }, get why() { return why; }, commands: registry,
    /** do a command. Gives what it said, or false when it cannot be done now (and then nothing has changed; `why` says why) @param {string} id @param {any} [args] @param {number} [t] */
    run(id, args, t) { if (t != null) now = Math.max(now, t); const c = registry.get(id); if (!c) { why = 'there is no command ' + id; return false; } const bad = Commands.wrong(c.input, args || {}); if (bad) { why = bad; return false; } const can = c.when ? c.when(m) : true; if (can !== true) { why = typeof can === 'string' ? can : 'not now'; return false; } why = ''; const said = c.does(m, args || {}); if (!c.reads) woke(); if (typeof said === 'string') { if (!c.reads) say(said); return said; } return true; },
    /** all of it, to be written down and given back @returns {any} */ save: () => JSON.parse(JSON.stringify({ view: way ? way.to : v, chosen, locked: isLocked() ? lock.id : null, set })),
    tick, resize, close() { shut = true; if (next) next.space.close(); space.close(); if (whole) whole.space.close(); },
  };
  return m;
}
export { create, GROUNDS, FILL };
