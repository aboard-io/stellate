// The Table's solid things: each is as large as it is drawn, and no two are ever in one place (ui/table/solid.js).
//   node tests/table/solid.test.mjs
import assert from 'node:assert/strict';
import { T, Solid, Stand, drawn, outside } from './drawn.mjs';

const same = (a, b, what) => assert.equal(JSON.stringify(a), JSON.stringify(b), what); // (they are arrays of another window)

/** the poses a kind of thing takes: its dials at their ends, and what of it the engine moves */
const POSES = {
  piano: [0, 33.3, 100].map(LID => ({ set: { LID } })),
  airbed: [{ told: [2.5, 0, 0, 0, 0, 1] }, { set: { LOAD: 0 }, told: [2.5] }],
  fan: [-1.4, -0.7, 0, 0.7, 1.4].flatMap(a => [0, 50, 100].map(BLADES => ({ set: { BLADES }, told: [0.3, 0, a] }))),
  ball: [0, 50, 100].map(BAT => ({ set: { BAT } })),
  harp: [0, 100].map(TOUCH => ({ set: { TOUCH } })),
  pegwheel: [...Array.from({ length: 13 }, (_, i) => ({ set: { STRIKES: i / 12 * 100 } })), { set: { COUNT: 0 } }, { set: { COUNT: 100 } }, { set: { HAMMER: 0 } }],
  singwheel: [0, 33.3, 66.7, 100].flatMap(SINGS => [0, 16.7, 100].map(COUNT => ({ set: { SINGS, COUNT } }))),
  cam: [...[0, 25, 50, 75, 100].map(SHAPE => ({ set: { SHAPE } })), { set: { COUNT: 0 } }, { set: { COUNT: 100 } }],
  marbles: [{ set: { COUNT: 0 } }, { set: { COUNT: 100 } }], cog: [{ set: { COUNT: 0 } }, { set: { COUNT: 100 } }],
  flywheel: [{ set: { HAND: 0 } }, { set: { HAND: 100 } }, { set: { WEIGHT: 100 } }],
  springdrum: [{ set: { PULL: 0 } }, { set: { PULL: 100 } }, { set: { GRIP: 100 } }],
  pendulum: Array.from({ length: 14 }, (_, i) => ({ set: { STRIKES: i / 13 * 100 } })),
  chimes: [0, 50, 100].flatMap(OCTAVE => [[0, 0], [3.9, 0], [-3.9, 0], [0, 3.9]].map(p => ({ set: { OCTAVE }, told: [...p, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0, 0, 0] }))),
  pipes: [0, 50, 100].flatMap(OCTAVE => [0, 33.3, 66.7, 100].map(SCREEN => ({ set: { OCTAVE, SCREEN }, told: [1, 1, 1, 1, ...[0, 4, 7, 12].map(n => 48 + 0.12 * OCTAVE * 2 + n), 0.1, 1, 0, 0] }))),
  gong: [0, 15, 31].flatMap(low => [0, 1].map(y => ({ told: [low, 0, y ? 5 : 0, y, 0.3 * y, 1, 0, 27] }))),
  vibraphone: [0, 50, 100].flatMap(OCTAVE => [0, 0.13, 0.25].map(v => ({ set: { OCTAVE }, told: [v, 2, v, 1, 1, 0, 0.5, 0, 0, 0, 0, 0] }))),
  geneva: [0, 25, 50, 100].flatMap(COUNT => [0, 50, 100].flatMap(MADE => [0, 100].map(PINS => ({ set: { COUNT, MADE, PINS }, told: [3.3, 6, 0.5, 0, 0, 2, 0] })))),
  quills: [0, 100].flatMap(DOWN => [0, 100].flatMap(PLACE => [0, 100].map(QUILLS => ({ set: { DOWN, PLACE, QUILLS }, told: [0.3, 1, 0.5, 0.4, 0, 0, 0, 60, 67] })))),
  axe: [-11, 11].map(x => ({ told: [0, 0, 0, 0, 0, 0, 0, x] })), boot: [{ told: [0, 0, 0.3, 4] }], tuner: [-13, 13].map(z => ({ told: [0, 0, 0, 0, 0, 0, 0, z] })),
  kick: [0, 50, 100].flatMap(PLACE => [0, 100].map(PILLOW => ({ set: { PLACE, PILLOW } }))),
  screen: [0, 17, 60, 100].flatMap(SIZE => [0, 36, 100].flatMap(RISE => [0, 50, 80, 100].map(LEAN => ({ set: { SIZE, RISE, LEAN } })))),
  needleplate: [{ set: { COUNT: 0 } }, { set: { COUNT: 100 } }],
};
const LIMBS = ['pole', 'ball', 'pin', 'disc', 'nut', 'coil', 'block', 'cam', 'axle', 'works', 'sprocket'], ROPES = { cello: ['stick', 'hair', 'frog', 'guide', 'clasp', 'arm', 'joint', 'hand', 'finger'], guitar: ['tip', 'rail', 'knob', 'arm', 'sleeve', 'cap'], snare: ['arm', 'stick', 'knob'], kick: ['shaft', 'felt', 'wood', 'collar'], marimba: ['carriage', 'rod', 'head'], trombone: ['head', 'haft', 'sleeve_', 'rod', 'eye', 'tele', 'crank'], // (arms that play, over whatever they reach)
  camera: ['bar', 'barrel', 'body', 'collar', 'focus', 'glass', 'fork', 'pinion', 'pivot', 'pole', 'weight', 'cable', 'bezel', 'outrigger', 'pad'], // (a crane: its arm and what hangs on it are over the others, as high as they are asked to be)
  airbed: ['trim'], tongues: ['mallet', 'head'], piano: ['lid', 'leaf', 'grip', 'prop', 'hinge', 'knuckle'],  // (a hose, that lies as it is pushed; a finger's own stick, that gives way; and a piano's lid, that is opened by hand over all that stands there)
  // (what a machine reaches out with over the thing it hits: it lands on that, and is not in its way)
  robot: ['disc', 'shaft', 'shoe', 'felt', 'push', 'sleeve', 'palm', 'axle', 'cuff', 'rod', 'pad', 'joint', 'ball', 'rim'],
  mallets: ['eye', 'arm', 'head', 'back', 'sticker'], axe: ['eye', 'haft', 'butt', 'weight', 'blade', 'grip'], tuner: ['beam', 'chuck', 'spindle', 'socket', 'tee', 'feather', 'lens', 'glass', 'shaft', 'bevel', 'crown'], anvil: ['jib', 'jibEnd', 'stay', 'pulley', 'line', 'bend', 'ring', 'anvil'], boot: ['arm', 'bone', 'coil', 'boot', 'sole', 'lace', 'bow', 'loop'],
  foot: [...LIMBS, 'last', 'board', 'shaft', 'felt', 'hub', 'axis'], sticks: [...LIMBS, 'stick', 'grip'], slide: [...LIMBS, 'rack', 'clip', 'boom', 'pinion', 'yoke', 'plate', 'pleat', 'shelf'], bow: [...LIMBS, 'wheel', 'slot', 'cap', 'cuff'], fingers: [...LIMBS, 'pad', 'cupped'], picks: [...LIMBS, 'wheel', 'picks'] };
let chance = 7; const dice = () => { chance = (chance * 16807) % 2147483647; return chance / 2147483647; };

for (const k of T.THINGS) if (k.id !== 'synth') for (const pose of [{}, ...(POSES[k.id] || [])]) { // (a synth is as large as its rack: synth-size.test.mjs)
  const box = [1e9, 1e9, -1e9, -1e9], solids = [...T.solidsOf({ kind: k.id, set: pose.set || {} })];
  for (const part of drawn(k.id, pose)) for (const p of part.points) {
    box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[2]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[2]);
    if ((ROPES[k.id] || []).includes(part.name)) continue;
    const far = Math.min(...solids.map(q => outside(q, p)));
    assert(far < 0.7, `${k.id}: its ${part.name} stands ${far.toFixed(1)} cm out of its solids, at ${p.map(v => v.toFixed(1))}. thing.spl, "solid"`);
  }
  // (and it does not keep others off with what is not there)
  if (!POSES[k.id]) for (const f of Solid.flats({ id: 0, x: 0, y: 0, turn: 0, solids })) for (const [x, y] of f.p) assert(x - f.r > box[0] - 1 && y - f.r > box[1] - 1 && x + f.r < box[2] + 1 && y + f.r < box[3] + 1, `${k.id}: a solid of it is larger than it is drawn`);
}
for (const k of T.THINGS) { const w = (Stand.LOOKS[k.id].ends || {}).wheel; if (k.belt) same(k.belt.map(v => Math.round(v)), [w[0], w[2], w[1], w[3]].map(v => Math.round(v)), `${k.id}: a belt goes round where its wheel is drawn`); }

// ---- the rule itself
const box = ['box', 0, 0, 0, 10, 4, 5, 0, 0], can = ['cylinder', 0, 0, 0, 3, 5], b = (id, x, y, turn, ...solids) => ({ id, x, y, turn, solids });
assert(Math.abs(Solid.gap(b(1, 0, 0, 0, box), b(2, 10, 0, 0, can)) - 2) < 1e-9); assert(Math.abs(Solid.gap(b(1, 0, 0, 90, box), b(2, 10, 0, 0, can)) - 5) < 1e-9);
assert(Math.abs(Solid.gap(b(1, 0, 0, 0, box), b(2, 8, 5, 0, box)) - 1) < 1e-9); assert(Math.abs(Solid.gap(b(1, 0, 0, 0, box), b(2, 8, 0, 0, can)) - 0) < 1e-9);
assert.equal(Solid.gap(b(1, 0, 0, 0, box), b(2, 0, 0, 0, ['box', 0, 0, 6, 50, 50, 5, 0, 0])), Infinity, 'one may hang over another');
assert(Solid.gap(b(1, 0, 0, 0, ['capsule', 0, 0, 0, 1, 20, 90]), b(2, 0, 12, 0, can)) < 0 && Solid.gap(b(1, 0, 0, 0, ['capsule', 0, 0, 0, 1, 20, 90]), b(2, 12, 0, 0, can)) > 7);

// ---- any table at all, and anything done to it
const kinds = T.THINGS.map(k => k.id), check = (s, what) => {
  const all = T.bodies(s), of = id => all.find(b => b.id === id); let worst = Infinity;
  all.forEach((a, i) => all.slice(i + 1).forEach(q => { worst = Math.min(worst, Solid.gap(a, q)); }));
  for (const t of T.belts(s)) { const l = t.line(...t.ends.map(of)); for (const b of all) if (!t.ends.includes(b.id)) worst = Math.min(worst, Solid.gap(l, b)); }
  assert(worst > -0.05, `${what}: two are ${(-worst).toFixed(2)} cm in one another`); same(T.state(s), s, what + ': read again it is the same');
};
for (const p of T.START) { const s = T.state(p); check(s, p.id); for (const t of p.things) { const q = T.at(s, t.slot); same([q.x, q.y], [t.x, t.y], `${p.id}: the ${t.kind} stands where the song says`); } if (p.mics) same(s.mics.map(m => [...m]), p.mics.map(m => [...m]), p.id + ': and the microphones'); }
let slow = 0, down = 0;
for (let n = 0; n < 60; ++n) {
  const t0 = performance.now(); let s = T.state({ things: Array.from({ length: 3 + Math.floor(dice() * 14) }, (_, slot) => ({ slot, kind: kinds[Math.floor(dice() * kinds.length)], x: dice() * 160 - 80, y: dice() * 160 - 80, turn: dice() * 360 })), mics: [[dice() * 90 - 45, dice() * 90 - 45, dice() * 100], [dice() * 90 - 45, dice() * 90 - 45, 45]] });
  down = Math.max(down, performance.now() - t0); check(s, 'thrown down');
  for (let k = 0; k < 8; ++k) {
    const t = s.things[Math.floor(dice() * s.things.length)], x = dice() * 200 - 100, y = dice() * 200 - 100, from = performance.now();
    const next = [() => T.acts.move(s, { slot: t.slot, x, y }), () => T.acts.turn(s, { slot: t.slot, value: dice() * 360 }), () => T.acts.mic(s, { k: k & 1, x, y }), () => T.acts.add(s, { kind: 'fan', x, y }), () => { const f = s.things.filter(q => T.kind(q.kind).belt); return f.length > 1 ? T.acts.tie(s, { from: f[0].slot, to: f[1].slot, belt: true }) : s; }][Math.floor(dice() * 5)]();
    slow = Math.max(slow, performance.now() - from); if (typeof next === 'string') continue; s = next; check(s, 'moved');
  }
}
const far = T.state({ things: [{ slot: 0, kind: 'the-drop', x: 0, y: 0 }, { slot: 1, kind: 'fan', x: 200, y: 0 }] }), into = T.acts.move(far, { slot: 1, x: 90, y: 0 });
assert(T.at(into, 0).x === 0 && Math.hypot(T.at(into, 1).x - 90, T.at(into, 1).y) < 30, 'it stands beside the piano, near where it was put');

// ---- a string is laid round what is in its way
const post = b(1, 0, 0, 0, can), path = Array.from({ length: 41 }, (_, i) => [i - 20, 0.4, 0.1]), laid = Solid.round(path, [post], 0.4);
assert(laid.slice(1, -1).every(p => Math.hypot(p[0], p[2]) > 3.3)); same([laid[0], laid[40]], [path[0], path[40]]);
console.log(`ok: ${T.THINGS.length} things as solid as they are drawn; 480 things done to 60 tables and none in another (the slowest ${slow.toFixed(0)} ms, a whole table thrown down ${down.toFixed(0)} ms)`);

// Search with the angle that will be saved, even beside a microphone.
const beside = T.state({ mics: [[14, 27, 20], [100, 0, 40]] });
const added = T.acts.add(beside, { kind: 'harp', turn: 0.49 });
same(added.mics, beside.mics, 'adding the harp leaves the microphone alone');
