// @ts-check
// A MAP THAT NOBODY SEES, for a proof (prove.js): all of it is there from the start, and the eye is where it was sent last. So what a
// command sees of it follows from the state and from nothing else, and one state always looks the same. No page in it. MIT
import * as A from '../../math.js';
import * as Lock from '../../lock.js';
import * as Scene from '../../scene.js';
import * as Space from '../../space.js';
import { COLOR } from './laid.js';
import { sight } from './sight.js';
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** what a map needs to know of a thing @typedef {Pick<Thing, 'id' | 'name' | 'kind' | 'size' | 'count' | 'note'>} Some */
/** @typedef {ReturnType<typeof sight>} Seen */
/** @typedef {import('../../commands.js').Slice['eye']} Eye */
/** the part of the state of everything that a map goes by @typedef {{ map: import('../../commands.js').Slice, '': { settings: { type?: number } } }} State */
/** the id of everything */ const ROOT = '/', PHONE = { w: 390, h: 844 }, MOST = 200;

/** One thing and what is in it, as large as each says @param {Some} t @param {readonly Some[]} kids @param {number} aspect */
function chunk(t, kids, aspect) {
  const all = [t, ...kids], kinds = [...new Set(all.map(q => q.kind))];
  const quads = kids.length ? A.strips(A.fair(kids.map(q => Math.max(1, q.size))), A.ground({ x: 0, y: 0, w: 1, h: 1 / aspect })) : [];
  return { v: /** @type {1} */ (1), id: t.id, rev: '1', aspect, ids: all.map(q => q.id), up: [-1, ...kids.map(() => 0)], names: all.map(q => q.name ?? q.id), notes: all.map(q => q.note || ''), size: all.map(q => q.size),
    rects: [0, 0, 1, 1, ...quads.flatMap(q => [q.x, q.y * aspect, q.w, q.h * aspect])], kind: all.map(q => kinds.indexOf(q.kind)), kinds, color: all.map(() => 0), colors: [COLOR],
    more: all.map(q => q.count ? 1 : 2), quads };
}

/** @param {readonly Thing[]} things each with the id of what it is in, or null @param {{ w: number, h: number }} [size] */
function unseen(things, size = PHONE) {
  const space = Space.create({ root: ROOT, chunk: () => new Promise(() => {}), content: () => new Promise(() => {}), search: async () => [], path: async () => [] });
  (function lay(/** @type {Some} */ t, /** @type {number} */ aspect) {
    const kids = things.filter(q => (q.up ?? ROOT) === t.id), { quads, ...c } = chunk(t, kids, aspect);
    space.put(c);
    kids.forEach((q, i) => { const at = quads[i]; if (q.count && at) lay(q, at.w / at.h); });
  })({ id: ROOT, name: 'All', kind: '', size: things.length, count: things.length || 1 }, 0.7);
  /** what is seen from each place @type {Map<string, Seen>} */ const seen = new Map();

  /** @param {Readonly<Record<string, unknown>>} s the state of everything */
  function see(s) {
    const { map: { eye, lock }, '': own } = /** @type {State} */ (s), unit = own.settings.type ?? 1, key = JSON.stringify([eye, unit, lock.id, lock.state]);
    const was = seen.get(key);
    if (was) return was;
    const scene = Scene.create({ space, measure: t => t.length * 0.56 }), v = { x: 0, y: 0, z: size.w };
    const held = Lock.open(lock) ? null : { id: lock.id, n: /** @type {import('./walk.js').Shown | null} */ (null), going: lock.state === 'locked' || lock.state === 'pulling' ? '' : 'on' };
    /** @type {import('./sight.js').Seeing} */ const b = { space, scene, v, to: v, size, top: 0, foot: 0, floor: 1e-6, unit, ready: true, still: true, edge: true, only: false, canTurn: true, canScope: true, likes: [], total: null, held,
      traits: (n, text) => n.more & 2 && (text || !(n.more & 1)) ? { width: 300, height: 300, scroll: 'y', zoom: 'none' } : null };
    const m = sight(b);
    b.floor = m.least();
    b.v = b.to = stands(m, eye);
    scene.build(b.v, size, 1e3, { still: true, unit });
    if (held && held.id !== null) held.n = m.known(held.id);
    if (seen.size >= MOST) seen.delete(/** @type {string} */ (seen.keys().next().value));
    seen.set(key, m);
    return m;
  }
  /** where the last order leaves the eye @param {Seen} m @param {Eye} e @returns {import('../../index.js').View} */
  function stands(m, e) {
    const { eye, share, to: ends } = /** @type {import('../../commands.js').Going & { to?: import('../../index.js').View }} */ (e);
    const at = e.go ?? e.at, w = at === undefined ? null : m.placeOf(at), to = e.fly || ends || (w ? eye ? m.eyeOn(w, eye) : m.frameOf(w, share) : null);
    return to ? { x: to.x, y: to.y, z: to.z } : e.look ? e.free ? e.look : m.within(e.look) : m.home();
  }
  /** What a page would say of this state, some time: that the eye or the way in is there, or that what was open is gone
   * @param {Readonly<Record<string, unknown>>} s @returns {import('../../commands.js').Call[]} */
  function says(s) {
    const { map: { eye, lock } } = /** @type {State} */ (s), there = eye.go !== undefined && Lock.open(lock) && see(s).placeOf(eye.go);
    return [...(there ? [/** @type {import('../../commands.js').Call} */ (eye.open ? ['map:opens', { id: eye.go }] : ['map:came', eye.eye ? {} : { id: eye.go }])] : []),
      ...(lock.state === 'locking' || lock.state === 'leaving' ? [/** @type {const} */ (['map:arrived'])] : []), ...(Lock.open(lock) ? [] : [/** @type {const} */ (['map:lost'])])];
  }
  return { see, says };
}
export { unseen };
