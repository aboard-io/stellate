// What drives the piano's machines, as it is drawn (ui/table/works.js): each follower lies on its snail all the way up, and every tool is
// on what it hits when the blow is heard, at the height the engine says.
//   node tests/table/works.test.mjs
import assert from 'node:assert/strict';
import { drawn, T } from './drawn.mjs';
globalThis.window = globalThis; await import('../../ui/table/works.js'); const W = globalThis.S88Works, TAU = Math.PI * 2;

for (const [name, q] of Object.entries(W.CAMS)) for (let c = 0; c < 0.89; c += 0.01) {
  const [x, y] = W.rollerAt(q, W.height(c)), px = x - q.at[0], py = y - q.at[1]; let near = 9;
  for (let k = 0; k < 1440; ++k) { const a = k / 1440 * TAU, r = W.out(name, a), b = a - TAU * c; near = Math.min(near, Math.hypot(r * Math.cos(b) - px, r * Math.sin(b) - py) - q.roller); }
  assert(Math.abs(near) < 0.03, `the ${name}'s roller is ${near.toFixed(2)} cm off its snail at ${c.toFixed(2)}`);
}
const of = (kind, name, o) => { const l = drawn(kind, o).filter(p => p.name === name); assert(l.length, kind + ' has a ' + name); return l; }, low = p => Math.min(...p.points.map(v => v[1])), far = p => Math.max(...p.points.map(v => v[0]));
for (const roof of [0, 30, 75, 92.1, 126]) {
  for (const along of [-11, 0, 11]) assert(Math.abs(low(of('axe', 'blade', { stroke: 0, keep: { left: 0 }, told: [0, 0, 0, 4, 1, 1, roof, along] })[0]) - roof) < 0.1, 'the axe lands on ' + roof);
  assert(Math.abs(low(of('anvil', 'anvil', { stroke: 0, keep: { left: 0 }, told: [0, 0, 0, 4, 1, 1, roof, 0] })[0]) - roof) < 0.1, 'the anvil on ' + roof);
  // (each mallet to its own height, whatever its head is)
  const heights = [0, 1, 2, 3, 4, 5, 6, 7], LOWER = [0, 0.5, 1, 1.75, 3, 5, 9, 16], told = [0, 0, Math.round(roof * 32), ...heights.map(k => 63 | 60 << 6 | (k * 3 + 118) << 14), heights.reduce((n, k) => n | k << 3 * k, 0)];
  if (roof > 20) for (const HEADS of [0, 100]) of('mallets', 'head', { told, set: { HEADS } }).forEach((p, k) => { assert(Math.abs(low(p) - roof + LOWER[k]) < 0.12, `mallet ${k} on ${roof - LOWER[k]}: ${low(p)}`); const w = p.points.map(v => v[0]); assert(Math.abs(Math.max(...w) - Math.min(...w) - (HEADS ? 1.2 : 2.4)) < 0.05, 'as wide as what it is made of'); });
}
// the wound anvil hangs clear of its jib, however heavy and high
{ const set = { HIGH: 100, WEIGHT: 100 }, told = [0, 0, 1, 4, 1, 0, 95, 1], top = Math.max(...of('anvil', 'ring', { set, told })[0].points.map(v => v[1])); assert(top < low(of('anvil', 'jib', { set, told })[0]), 'clear of its jib'); }
// the boot stops at what it meets, and no farther than it reaches
for (const met of [20, 26, 34]) { const x = Math.max(...drawn('boot', { set: { REACH: 100 }, told: [0, 0, 0, 4, 1, 1, met, 0], keep: { left: 0 }, stroke: 0 }).filter(p => p.name === 'boot' || p.name === 'sole').map(far)); assert(Math.abs(x - met) < 1.6, `its toe at ${x.toFixed(1)}, and the leg at ${met}`); }
// the wrench is over its pin before the string is heard
{ const p = of('tuner', 'socket', { told: [0, 0, 0.01, 4, 1, 0, 89.8, 3, 0.2, 1, 41], keep: { left: 0.01 }, stroke: 0 })[0], z = p.points.reduce((n, v) => n + v[2], 0) / p.points.length, x = p.points.reduce((n, v) => n + v[0], 0) / p.points.length; assert(low(p) < 89 && low(p) > 87 && Math.hypot(x - 41, z - 3) < 0.4, `${x} ${low(p)} ${z}`); }
// the haft and the arms go over the rim of the piano, and not through it: from the engine's own numbers, at the places where they stand beside it
process.env.S88_ENGINE_DIR ||= 'build/mine';
const { start } = await import('./harness.mjs'), { beside, PLACES } = await import('./machines.mjs'), P = T.kind('piano');
for (const [kind, name] of [['axe', 'haft'], ['mallets', 'arm'], ['tuner', 'beam']]) {
  const e = await start(beside(kind, {}, kind === 'mallets' ? [[0, 6], [2, 50], [4, 94]] : []), { note: null }); e.render(0.6);
  const [px, py, turn] = PLACES[kind], a = turn * Math.PI / 180, told = Array.from(e.status().tabletop.things[1].slice(3)); let through = 0, seen = 0;
  if (kind === 'mallets') for (let k = 3; k < 11; ++k) told[k] = (told[k] | 63); // (all of them down)
  const set = Object.fromEntries(Object.entries(T.state(beside(kind)).things[1].set || {}));
  for (const p of of(kind, name, { told, set, stroke: 0, keep: { left: 0 } })) { // (each long piece, from its one end to its other)
    const lo = p.points.reduce((m, v) => (v[0] < m[0] ? v : m)), hi = p.points.reduce((m, v) => (v[0] > m[0] ? v : m));
    for (let u = 0; u <= (kind === 'mallets' ? 0.92 : 1); u += 0.02) { const q = lo.map((v, i) => v + (hi[i] - v) * u), x = px + q[0] * Math.cos(a) - q[2] * Math.sin(a), y = py + q[0] * Math.sin(a) + q[2] * Math.cos(a);
      for (const [is, cx, cy, z, sx, sy, sz, st = 0] of P.solids) if (is === 'box') { const b = st * Math.PI / 180, dx = x - cx, dy = y - cy; if (Math.abs(dx * Math.cos(b) + dy * Math.sin(b)) < sx / 2 && Math.abs(dy * Math.cos(b) - dx * Math.sin(b)) < sy / 2) { ++seen; if (q[1] < z + sz) ++through; } } }
  }
  assert(seen > 5, `the ${name} is over the piano`); assert.equal(through, 0, `the ${kind}'s ${name} goes through it`);
}
console.log('ok');
