// The math of the zoomable interface (docs/ZUI-MATH.md) and its lock: what must always hold, over many random views, and the answers a
// port has to give (tests/atlas-vectors.json; `--write` makes it again).
import fs from 'node:fs';
import * as A from '../ui/lib/atlas/math.js';
import * as Lock from '../ui/lib/atlas/lock.js';
/** @typedef {import('../ui/lib/atlas/index.js').LockEvent} LockEvent */
/** @typedef {import('../ui/lib/atlas/index.js').Rect} Rect */
let bad = 0, n = 0; const ok = (/** @type {boolean} */ v, /** @type {string} */ what) => { ++n; if (!v) { ++bad; console.log('FAIL ' + what); } };
const near = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ e, /** @type {string} */ what) => ok(Math.abs(a - b) <= e, `${what}: ${a} is not ${b}`);
let seed = 7; const R = (a = 0, b = 1) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a + seed / 2147483648 * (b - a); }, win = { w: 1440, h: 900 };
const view = () => ({ x: R(-1, 1), y: R(-1, 1), z: Math.exp(R(Math.log(300), Math.log(1e8))) }), rect = (s = 1) => { const w = Math.exp(R(-12, 0)) * s; return { x: R(-1, 1), y: R(-1, 1), w, h: w * R(0.3, 3) }; };
for (let i = 0; i < 2000; ++i) {
  // the point under the pointer stays, through a whole gesture of small zooms
  let v = view(); const p = /** @type {const} */ ([R(0, 1440), R(0, 900)]), w = A.toWorld(v, p[0], p[1]); for (let k = 0; k < 20; ++k) v = A.zoomTo(v, v.z * R(0.8, 1.25), p[0], p[1]); const s = A.toScreen(v, w.x, w.y); ok(Math.hypot(s.x - p[0], s.y - p[1]) < 0.01, 'the anchor drifts');
  // two fingers: what each was over is under it, when they kept their direction
  const f = view(), a0 = /** @type {const} */ ([R(0, 700), R(0, 900)]), b0 = /** @type {const} */ ([a0[0] + R(60, 700), a0[1] + R(-300, 300)]), k = R(0.5, 2), t = /** @type {const} */ ([R(-200, 200), R(-200, 200)]), a = /** @type {const} */ ([a0[0] + t[0], a0[1] + t[1]]), b = /** @type {const} */ ([a[0] + (b0[0] - a0[0]) * k, a[1] + (b0[1] - a0[1]) * k]), g = A.pinch(f, a0, b0, a, b);
  for (const [q, r] of /** @type {const} */ ([[a0, a], [b0, b]])) { const wq = A.toWorld(f, q[0], q[1]), sq = A.toScreen(g, wq.x, wq.y); ok(Math.hypot(sq.x - r[0], sq.y - r[1]) < 0.01, 'a finger slips'); }
  // a held rectangle is in the room and in its middle
  const r = rect(), h = A.hold(r, win, { insets: { top: 60, left: 200 } }), q = A.place(h, r); ok(q.x >= 199.9 && q.y >= 59.9 && q.x + q.w <= 1440.1 && q.y + q.h <= 900.1, 'held outside the room'); near(q.x + q.w / 2, 820, 0.01, 'held off the middle');
  // the way over: its ends are right, it never jumps, and it is as far there as back
  const o = view(), e = view(), F = A.flight(o, e, win), B = A.flight(e, o, win); near(F.S, B.S, 1e-6 * F.S + 1e-9, 'there is not as far as back'); let last = F.at(0), jump = 0; for (let m = 1; m <= 120; ++m) { const c = F.at(m / 120); ok(Number.isFinite(c.x + c.y + c.z) && c.z > 0, 'the way is not a number'); jump = Math.max(jump, A.flight(last, c, win).S / F.S); last = c; } ok(jump < 0.02, 'the way jumps ' + jump);
  const l1 = F.at(1 - 1e-7), S1 = A.flight(l1, e, win).S; ok(S1 < 0.001, 'the way ends off by ' + S1);
  // in and out of a node is where it was
  const d = A.outOf(A.into(f, r), r); ok(Math.abs(d.x - f.x) * f.z < 0.01 && Math.abs(d.z / f.z - 1) < 1e-12, 'in and out moves');
  const x = A.toScreen(f, r.x + r.w / 2, r.y), y = A.toScreen(A.into(f, r), 0.5, 0); ok(Math.hypot(x.x - y.x, x.y - y.y) < 0.02, 'a node is elsewhere from inside');
  // locking: right at both ends, and the edges only ever go outward when it is inside the window
  const Rr = { x: R(0, 900), y: R(0, 500), w: R(100, 500), h: R(100, 380) }, L = { x: 0, y: 48, w: 1440, h: 852 }; let was = Rr; for (let m = 0; m <= 20; ++m) { const c = A.between(Rr, L, m / 20); if (Rr.y >= 48) ok(c.x <= was.x + 1e-6 && c.x + c.w >= was.x + was.w - 1e-6 && c.y <= was.y + 1e-6, 'a lock swims'); was = c; } ok(Math.abs(was.x) + Math.abs(was.y - 48) + Math.abs(was.w - 1440) < 1e-6, 'a lock misses the window');
}
// the layout: it fills its box, nothing overlaps, and one edit moves next to nothing
for (let i = 0; i < 60; ++i) {
  const box = { x: 0, y: 0, w: 1, h: R(0.3, 2) }, ws = Array.from({ length: 2 + Math.floor(R(0, 80)) }, () => Math.exp(R(0, 8))), l = A.strips(ws, box); near(l.reduce((s, r) => s + r.w * r.h, 0), box.w * box.h, 1e-9, 'the ground is not filled'); ok(l.every(r => r.x > -1e-9 && r.y > -1e-9 && r.x + r.w < 1 + 1e-9 && r.y + r.h < box.h + 1e-9), 'out of its box');
  for (const [i, a] of l.entries()) for (const b of l.slice(i + 1)) if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-9 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-9) ok(false, 'two overlap');
}
{ const ws = Array.from({ length: 60 }, () => Math.exp(R(2, 7))), box = { x: 0, y: 0, w: 1, h: 0.7 }, ids = (/** @type {Rect[]} */ l) => Object.fromEntries(l.map((r, i) => /** @type {const} */ ([i, r]))), a = ids(A.strips(ws, box)); let s = 0; for (let i = 0; i < 60; ++i) s += A.movedBy(a, ids(A.strips(ws.map((w, k) => k === i ? w * 1.03 : w), box)), box); ok(s / 60 < 0.01, 'an edit moves ' + s / 60); }
{ let slim = 0, all = 0; for (let i = 0; i < 200; ++i) { const ws = Array.from({ length: 3 + Math.floor(R(0, 60)) }, () => Math.exp(R(0, 6))), l = A.strips(ws, { x: 0, y: 0, w: 1, h: 0.7 }); for (const r of l) { ++all; if (Math.max(r.w / r.h, r.h / r.w) > 8) ++slim; } } ok(slim / all < 0.03, 'too many slivers: ' + slim / all); console.log('slivers over 8 to 1: ' + (100 * slim / all).toFixed(1) + '%'); }
/** @type {Record<string, import('../ui/lib/atlas/index.js').LockTraits>} */
const T = { notes: { width: 900, height: 600, scroll: 'both', zoom: 'both' }, desk: { width: 900, height: 600, scroll: 'x', zoom: 'none' } }, mk = () => Lock.create({ traits: id => T[id] || null });
/** @returns {LockEvent} */
const z = (/** @type {number} */ factor, /** @type {number} */ c, ended = false, facing = 'desk', /** @type {boolean | undefined} */ edge = undefined) => ({ type: 'zoom', factor, cover: c, ended, facing, ...(edge === undefined ? {} : { edge }) });
ok(A.faced({ x: 11, y: 200, w: 368, h: 40 }, { w: 390, h: 800 }) === 0 && A.faced({ x: 10, y: 10, w: 1300, h: 700 }, win) > 0.9, 'a row locks');
{ const l = mk(); l.send({ type: 'key', key: 'Enter' }); ok(l.state === 'free', 'Enter on nothing'); l.send({ type: 'key', key: 'Enter', id: 'desk' }); ok(l.state === 'locking' && l.by === 'press', 'Enter on a thing'); }
// opening: a face and what is under it are never both there
for (let q = 0; q <= 1; q += 0.01) ok(A.faceOf(q) * A.underOf(q) < 1e-9, 'two names at once'); ok(A.past(150, 160, true) && !A.past(150, 160, false), 'no hysteresis');
{ const g = [0, 1, 2].flatMap(y => [0, 1, 2].map(x => ({ x, y, w: 0.9, h: 0.9 }))), [, , , , four, five] = g; ok(!!four && !!five && A.nextTo(four, g, 1, 0) === 5 && A.nextTo(four, g, 0, -1) === 1 && A.nextTo(five, g, 1, 0) === -1, 'the arrows'); }

// ---- the lock: every line of the table, then a hundred thousand events at random
{ const l = mk(); l.send(z(1.1, 0.5)); ok(l.state === 'approach', 'it does not light'); l.send(z(1.05, 0.42)); ok(l.state === 'approach', 'it goes out too soon'); l.send(z(1, 0.39)); ok(l.state === 'free', 'it stays lit'); l.send(z(1.4, 0.81)); ok(l.state === 'approach', 'locked in the gesture'); l.send(z(1.4, 0.78, true)); ok(l.state === 'approach', 'a notch after leaving locks again'); l.send(z(1.4, 0.81, true)); ok(l.state === 'locking', 'not locked at rest'); l.send({ type: 'arrived' }); ok(l.state === 'locked', 'not arrived');
  l.send(z(0.7, 1)); ok(l.state === 'pulling' && !l.goes, 'no pull'); l.send(z(0.7, 1, true)); ok(l.state === 'locked', 'let go too soon'); l.send(z(0.45, 1)); ok(l.goes, 'does not say it goes'); l.send(z(0.45, 1, true)); ok(l.state === 'leaving', 'does not leave'); l.send({ type: 'arrived' }); ok(l.state === 'free' && l.id === null, 'not free'); }
{ const l = mk(); l.send(z(1.5, 0.93)); ok(l.state === 'locking', 'not during'); l.send(z(0.9, 0.8)); ok(l.state === 'locking', 'the same gesture took it back'); l.send(z(0.9, 0.8, true)); l.send({ type: 'arrived' }); l.send({ type: 'key', key: 'Escape' }); ok(l.state === 'leaving', 'Escape'); }
{ const l = mk(); l.send({ type: 'press', id: 'notes' }); l.send({ type: 'arrived' }); l.send(z(0.3, 1, true, 'notes', false)); ok(l.state === 'locked', 'its own zoom let it go'); l.send(z(0.5, 1, true, 'notes', true)); ok(l.state === 'locked', '0.5 is not enough'); l.send(z(0.3, 1, true, 'notes', true)); ok(l.state === 'leaving', 'cannot pull out of the notes');
  l.send({ type: 'press', id: 'desk' }); l.send({ type: 'arrived' }); ok(l.state === 'locking' && l.id === 'desk', 'one to the next'); l.send({ type: 'press', id: 'nothing' }); ok(l.id === 'desk', 'what cannot lock'); }
{ const l = mk(); let changes = 0, inGesture = 0, most = 0; for (let i = 0; i < 100000; ++i) { const locked = (/** @type {string} */ s) => ['locking', 'locked', 'pulling'].includes(s), a = locked(l.state), end = R() < 0.15, k = R(); if (k < 0.8) { l.send(z(Math.exp(R(-1.2, 1.2)), R(), end, R() < 0.5 ? 'desk' : 'notes', R() < 0.5)); if (locked(l.state) !== a) { ++changes; most = Math.max(most, ++inGesture); } if (end) inGesture = 0; } else l.send(k < 0.95 ? { type: 'arrived' } : k < 0.97 ? { type: 'press', id: 'notes' } : { type: 'key', key: k < 0.98 ? 'Enter' : 'Escape' }); ok((l.state === 'free') === (l.id === null), 'a lock with nothing in it'); } ok(changes > 100, 'nothing happened'); ok(most <= 1, 'it flaps: ' + most + ' in a gesture'); }

// ---- the answers for a port
/** @type {{ fn: string, args: unknown[], out: unknown }[]} */
const cases = [];
const V = { about: 'Answers of docs/ZUI-MATH.md. A port gives the same to 1 part in 1e9. Made by: node tests/atlas-math.test.mjs --write', win, cases };
const add = (/** @type {string} */ fn, /** @type {unknown[]} */ args, /** @type {unknown} */ out) => V.cases.push({ fn, args, out }); seed = 11;
for (let i = 0; i < 12; ++i) { const v = view(), e = view(), r = rect(), s = { x: R(-200, 1200), y: R(-100, 800), w: R(20, 900), h: R(20, 700) }; add('zoomTo', [v, v.z * 1.7, 300, 200], A.zoomTo(v, v.z * 1.7, 300, 200)); add('hold', [r, win, { share: 0.8, insets: { top: 48, left: 20 } }], A.hold(r, win, { share: 0.8, insets: { top: 48, left: 20 } })); add('pinch', [v, [100, 100], [400, 300], [80, 120], [500, 420]], A.pinch(v, [100, 100], [400, 300], [80, 120], [500, 420])); const F = A.flight(v, e, win); add('flight', [v, e, win], { S: F.S, ms: F.ms, at: [0.1, 0.35, 0.5, 0.8].map(t => [t, F.at(t)]) }); add('into', [v, r], A.into(v, r)); add('outOf', [v, r], A.outOf(v, r)); add('cost', [s, win], A.cost(s, win)); add('cover', [s, win], A.cover(s, win)); add('faced', [s, win], A.faced(s, win)); add('head', [s], A.head(s)); add('isNear', [s, win, i % 2 === 0], A.isNear(s, win, i % 2 === 0)); add('between', [s, { x: 0, y: 48, w: 1440, h: 852 }, 0.37], A.between(s, { x: 0, y: 48, w: 1440, h: 852 }, 0.37)); const ws = Array.from({ length: 9 }, () => Math.round(R(1, 900))); add('strips', [ws, { x: 0, y: 0, w: 1, h: 0.6 }], A.strips(ws, { x: 0, y: 0, w: 1, h: 0.6 })); add('coast', [900, i * 100], A.coast(900, i * 100)); add('give', [i / 12, 0.5], A.give(i / 12, 0.5)); }
{ const l = mk(), /** @type {LockEvent[]} */ run = [z(1.1, 0.5), z(1.5, 0.93), z(1.5, 0.93, true), { type: 'arrived' }, z(0.6, 1), z(0.4, 1, true), { type: 'press', id: 'notes' }, { type: 'arrived' }, { type: 'arrived' }, z(0.3, 1, true, 'notes', true), z(1.2, 0.5, true)]; add('lock', [T, run], run.map(e => { const r = l.send(e); return [r.state, r.id]; })); }
// every line from both sides, so that a port with an old number is caught
/** @type {LockEvent[][]} */
const lockRuns = [[z(1.1, 0.44), z(1.1, 0.46), z(1.1, 0.41), z(1.1, 0.39)], [z(1.2, 0.79, true), z(1.2, 0.81, true)], [z(1.2, 0.91), z(1.2, 0.93)],
  [{ type: 'press', id: 'desk' }, { type: 'arrived' }, z(0.61, 1), z(0.61, 1, true), z(0.59, 1), z(0.59, 1, true)], [{ type: 'press', id: 'notes' }, { type: 'arrived' }, z(0.46, 1, true, 'notes', true), z(0.44, 1, true, 'notes', false), z(0.44, 1, true, 'notes', true)],
  [{ type: 'key', key: 'Enter' }, { type: 'key', key: 'Enter', id: 'desk' }, { type: 'arrived' }, { type: 'key', key: 'Escape' }]];
for (const run of lockRuns) { const l = mk(); add('lock', [T, run], run.map(e => { const r = l.send(e); return [r.state, r.id]; })); }
// what the C++ port's review found: a very deep flight stood still and then jumped 144 px, 20 px flickered, a side of nothing was NaN
{ const a = { x: 0, y: 0, z: 1440 }, b = { x: 0.5 - 0.5e-9 + 1e-10, y: 0.3125 - 0.3125e-9, z: 1.44e12 }, F = A.flight(a, b, win), q = F.at(1 - 1e-7), at = A.toScreen(q, b.x + 720 / b.z, b.y + 450 / b.z); ok(Math.hypot(at.x - 720, at.y - 450) < 0.1, 'a deep flight jumps at its end by ' + Math.hypot(at.x - 720, at.y - 450)); add('flight', [a, b, win], { S: F.S, ms: F.ms, at: [0.1, 0.5, 0.9, 1 - 1e-7].map(t => [t, F.at(t)]) }); }
for (const [h, was, to] of /** @type {const} */ ([[20.001, false, true], [19.999, true, true], [17, true, false], [19.999, false, false]])) { const s = { x: 0, y: 0, w: 900, h }; ok(A.isNear(s, win, was) === to, 'near at ' + h); add('isNear', [s, win, was], to); }
for (const [r, l] of /** @type {const} */ ([[{ x: 100, y: 100, w: 0, h: 100 }, { x: 0, y: 0, w: 1440, h: 900 }], [{ x: 100, y: 100, w: 100, h: 100 }, { x: 0, y: 0, w: 0, h: 0 }]])) { const m = A.between(r, l, 0.5); ok(Object.values(m).every(Number.isFinite), 'a side of nothing'); add('between', [r, l, 0.5], m); }
const file = new URL('./atlas-vectors.json', import.meta.url), text = JSON.stringify(V); if (process.argv.includes('--write')) fs.writeFileSync(file, text + '\n'); else {
  /** @type {(a: unknown, b: unknown) => boolean} */ const same = (a, b) => typeof a === 'number' ? typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)) : a && typeof a === 'object' ? !!b && typeof b === 'object' && Object.entries(a).every(([k, v]) => same(v, Reflect.get(b, k))) : a === b;
  /** @type {{ cases: unknown[] }} */ const old = JSON.parse(fs.readFileSync(file, 'utf8')); /** @type {{ cases: unknown[] }} */ const now = JSON.parse(text); ok(old.cases.length === V.cases.length && same(old.cases, now.cases), 'the answers have changed: --write if that is meant'); }
console.log(bad ? `${bad} of ${n} failed` : `atlas math: ${n} checks passed`); process.exit(bad ? 1 : 0);
