// What is thrown at the Table (ui/table/throw.js), with Rapier in node: the same twice, it hits what stands in its way and lies somewhere,
// and a brick that comes to rest on a piano's keys holds them down, in the engine too.   node tests/table/throw.test.mjs
import assert from 'node:assert/strict';

globalThis.S88RapierModule = import(new URL('../../ui/lib/rapier/rapier.js', import.meta.url));
const { T, Throw } = await import('./drawn.mjs'); assert(await Throw.load(globalThis.S88RapierModule));
const s = T.state({ things: [{ slot: 0, kind: 'piano', x: 0, y: 0, turn: 270, set: { LID: 66.7 } }, { slot: 1, kind: 'gong', x: 190, y: 0 }, { slot: 2, kind: 'out', x: 190, y: 90 }] });
let slow = 0; const go = o => { const t = performance.now(), r = Throw.fly(T, s, [], o); slow = Math.max(slow, performance.now() - t); return r; }, lies = (r, t = s) => T.acts.throw(t, { what: r.what, lies: r.rest });
const out = (x, z) => { const a = 270 * Math.PI / 180; return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; };
for (const what of Throw.KINDS) {
  const o = { what, ...Throw.aim(T, s, { what, slot: 1 }) }, a = go(o), b = go(o); assert.deepEqual(a, b, what + ': the same throw, the same way'); assert(a.blows.some(q => q[1] === 1), what + ' hits the gong it is thrown at: ' + JSON.stringify(a.blows.map(q => q[1])));
  assert(a.secs < 7.01 && a.rest[3] > 0, what + ' lies still after ' + a.secs); for (const q of a.blows) assert(q.length === 14 && q.every(Number.isFinite) && q[9] >= 10 && q[8] <= Throw.grams(what) + 1, what + ' ' + q);
  const t = lies(a); assert.equal(t.thrown.length, 1); assert.equal(JSON.stringify(T.state(JSON.parse(JSON.stringify(t)))), JSON.stringify(t), 'and is kept as it is');
}
// ---- dropped on the keys
const [kx, ky] = out(-126, 4), drop = go({ what: 'brick', from: [kx, ky, 96], way: [0, 0, 0] }), keys = drop.blows.filter(q => q[1] === 0); console.log('a brick on the keys:', JSON.stringify(drop.rest), 'blows', drop.blows.length);
assert(keys.length && drop.rest[0] === 0, 'it lies on the piano'); const on = lies(drop), r = JSON.parse(T.spec(on)).things.find(t => t.slot === 0).rests; assert.equal(r.length, 1); console.log('as the engine has it:', JSON.stringify(r[0])); assert(r[0][2] > 70 && r[0][2] < 83, 'its underside is on the keys: ' + r[0][2]);
// ---- only the axe's edge cuts, and not its back or its flat; and what goes away from a thing hits nothing
{ const open = T.state({ ...s, things: s.things.map(t => (t.slot ? t : { ...t, set: { ...t.set, LID: 100 } })) }), axe = q => Throw.fly(T, open, [], { what: 'axe', from: [0, 40, 130], way: [0, 0, -200], q }).blows[0], [edge, back, flat] = [undefined, { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }, { x: 0, y: 0, z: 0, w: 1 }].map(axe);
  assert(edge[10] > 0.9 && edge[11] > 12, 'its edge: ' + edge); assert(back[10] < 0.5 && flat[10] < 0.5, back + ' ' + flat);
  // ---- on two legs it hangs over, and what is thrown at it meets it there
  const two = T.state({ ...open, things: open.things.map(t => (t.slot ? t : { ...t, worn: [['leg', 2, 100]] })) }), at = t => Throw.fly(T, t, [], { what: 'ball', from: [0, 100, 120], way: [0, 0, 0] }).blows[0][4]; assert(at(open) > 90 && at(two) < at(open) - 12, at(open) + ' and hanging ' + at(two)); }
// ---- taken along with the piano, thrown again, taken away, and never more than twelve
assert(Math.abs(Throw.placed(T, T.state({ ...on, things: on.things.map(t => (t.slot ? t : { ...t, y: 40 })) }), on.thrown[0]).z - Throw.placed(T, on, on.thrown[0]).z - 40) < 0.01, 'moved, the piano takes it along');
assert.equal(T.acts.throw(on, { what: 'brick', one: 0, lies: drop.rest }).thrown.length, 1); assert(!T.acts.gather(on, {}).thrown); assert.equal(typeof T.acts.gather(s, {}), 'string'); let many = s; for (let i = 0; i < 15; ++i) many = lies(drop, many); assert.equal(many.thrown.length, 12);
assert(!T.acts.take(on, { slot: 0 }).thrown, 'nothing lies on a piano that is gone');
console.log('the slowest throw took', slow.toFixed(0), 'ms');
