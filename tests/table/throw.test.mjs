// What is thrown at the Table (ui/table/throw.js, table/Thrown.h): the same twice, it hits what stands in its way and lies somewhere, a brick
// that comes to rest on a piano's keys holds them down, and what lies there is in everyone's way.   node tests/table/throw.test.mjs
import assert from 'node:assert/strict';
import { T, Throw } from './drawn.mjs';
import { change, peak, start } from './harness.mjs';

const s = T.state({ things: [{ slot: 0, kind: 'piano', x: 0, y: 0, turn: 270, set: { LID: 66.7 } }, { slot: 1, kind: 'gong', x: 190, y: 0 }, { slot: 2, kind: 'out', x: 190, y: 90 }] });
/** thrown at a table that stands still, until it lies: { rest, secs, loud, path } */
const go = async (o, t = s, more = {}) => {
  const e = await start(t, { note: null, playing: false, ...more }); e.render(0.1); let secs = 0, loud = 0; const path = [];
  const rest = await Throw.throws(async (cmd, ...a) => { if (cmd === 'tabletopLies') { const d = e.render(0.05); secs += 0.05; loud = Math.max(loud, peak(d)); const b = e.status().tabletop.bodies.find(q => q[1] === -1); if (b) path.push(b.slice(3, 6)); } return e.call(cmd, 0, 0, ...a); }, T, t, o);
  return { what: o.what, rest, secs, loud, path, e };
};
const lies = (r, t = s) => T.acts.throw(t, { what: r.what, lies: r.rest });
const out = (x, z) => { const a = 270 * Math.PI / 180; return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; };
for (const what of Throw.KINDS) {
  const o = { what, ...Throw.aim(T, s, { what, slot: 1 }) }, a = await go(o), b = await go(o); assert.deepEqual(a.rest, b.rest, what + ': the same throw, the same way');
  console.log(what.padEnd(7), 'lies after', a.secs.toFixed(2), 's at', JSON.stringify(a.rest), 'peak', a.loud.toFixed(3));
  assert(a.secs < 9 && a.rest[3] > 0, what + ' lies still after ' + a.secs); assert(a.loud > 0.003, what + ' is heard'); assert(a.path.length > 3, 'and seen on its way');
  const t = lies(a); assert.equal(t.thrown.length, 1); assert.equal(JSON.stringify(T.state(JSON.parse(JSON.stringify(t)))), JSON.stringify(t), 'and is kept as it is');
  // the engine is told where it lies, and it lies there
  change(a.e, t); a.e.render(0.3); const row = a.e.status().tabletop.bodies.filter(q => q[1] < 0), p = T.lying(t, t.thrown[0]); assert.equal(row.length, 1, 'one, and not two'); assert.equal(row[0][1], -2);
  assert(Math.hypot(row[0][3] - p.x, row[0][4] - p.z, row[0][5] - p.y) < 0.1, what + ' is where the song says: ' + row[0].slice(3, 6) + ' ' + [p.x, p.z, p.y]);
}
// The open piano has a high crosshead directly over its origin.
for (const turn of [0, 90]) {
  const open = T.state({ things: [{ slot: 0, kind: 'open-piano', x: 25, y: -20, turn }] });
  const shot = { what: 'brick', slot: 0 };
  const { rest } = await go({ ...shot, ...Throw.aim(T, open, shot) }, open);
  assert.equal(rest[0], 0);
  assert(Math.abs(rest[3] - 74.25) < 0.2, 'brick on the 71 cm keybed: ' + rest);
}
// ---- dropped on the keys
const [kx, ky] = out(-126, 4), drop = await go({ what: 'brick', from: [kx, ky, 96], way: [0, 0, 0] }); console.log('a brick on the keys:', JSON.stringify(drop.rest), 'peak', drop.loud.toFixed(3));
assert.equal(drop.rest[0], 0, 'it lies on the piano'); const on = lies(drop), r = JSON.parse(T.spec(on)).things.find(t => t.slot === 0).rests; assert.equal(r.length, 1); console.log('as the piano has it:', JSON.stringify(r[0])); assert(r[0][2] > 70 && r[0][2] < 83, 'its underside is on the keys: ' + r[0][2]);
// ---- a song that goes round while it is in the air does not take it away, and what lies there lies there again in every round
{ const a = await go({ what: 'ball', from: [120, 120, 150], way: [-60, 0, 100] }, s, { playing: true, bars: 1, bpm: 240 }); assert(a.rest && a.secs > 1.2, 'over the end of a round: ' + a.secs); for (let i = 1; i < a.path.length; ++i) assert(Math.hypot(...a.path[i].map((v, k) => v - a.path[i - 1][k])) < 40, 'and it does not jump'); }
// ---- the axe's edge cuts what it falls across, and what is blunt cuts nothing
{ const open = T.state({ ...s, things: s.things.map(t => (t.slot ? t : { ...t, set: { ...t.set, LID: 100 } })) }), cut = async what => { const a = await go({ what, from: [-28, 40, 140], way: [0, 0, -900] }, open), l = a.e.call('tabletopWorn', 0, 0, 0); let n = 0; for (let i = 0; i < l.length; i += 3) n += T.WORN[l[i]] === 'string'; return n; };
  const n = await cut('axe'); assert(n >= 3, 'strings that the axe cut: ' + n); assert.equal(await cut('ball'), 0); }
// ---- taken along with the piano, taken away, and never more than twelve
assert(Math.abs(T.lying(T.state({ ...on, things: on.things.map(t => (t.slot ? t : { ...t, y: 40 })) }), on.thrown[0]).z - T.lying(on, on.thrown[0]).z - 40) < 0.01, 'moved, the piano takes it along');
assert.equal(T.acts.throw(on, { what: 'brick', one: 0, lies: drop.rest }).thrown.length, 1); assert(!T.acts.gather(on, {}).thrown); assert.equal(typeof T.acts.gather(s, {}), 'string'); let many = s; for (let i = 0; i < 15; ++i) many = lies(drop, many); assert.equal(many.thrown.length, 12);
assert(!T.acts.take(on, { slot: 0 }).thrown, 'nothing lies on a piano that is gone');
// ---- picked up again and thrown: it is one, not two
{ const a = await go({ what: 'brick', one: 0, from: [60, 150, 60], way: [0, 0, 0] }, on); assert.equal(a.e.status().tabletop.bodies.filter(q => q[1] < 0).length, 1); assert(a.rest); }
process.exit(0);
