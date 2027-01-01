// A RACK IN STEREO: the OUTPUT's two ways in (one alone in the middle), the STEREO MIX and its PAN CVs, and the two sides
// as the engine plays them, from a track (src/stellate88/VoiceScalar.cpp) and as a slot of a patch (UnitRack.cpp).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { H, MC, M, R, SR, clone, engine, init, lib, mountRack, rms, peak } from './hosts-kit.mjs';
const build = async (body, kind = 'matrix') => { const head = kind === 'matrix' ? 'use "matrix-systems"\ntrack.select track=1\nlet r = rack("T")\nmatrixrack(r)\n' : 'use "euro-systems"\ntrack.select track=1\nlet r = eurorack("T", 3, 126)\n';
  const b = await R.run(head + body + '\nplay(r, 100)\n', { lib }); assert(b.ok, `line ${b.line}: ${b.error}`); assert(!b.built[0].entry.error, b.built[0].entry.error); return b.built[0].entry; };
/** the two sides of a design, as an operator plays it @param {any} e */
const sides = (e, n = 9600, hz = 110) => { const m = MC.machine(e.wave, SR / hz, { note: 45 }), L = new Float32Array(n), R_ = new Float32Array(n); m.note(1, 1);
  for (let i = 0; i < n; ++i) { const p = (i * hz / SR) % 1, o = m.run([p], [p], [50, 50, 50, 50], 120, 0, 0); L[i] = o.L[0]; R_[i] = o.R[0]; } return [L, R_]; };
const near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol, `${what || ''} ${a} for ${b}`);
const OSC = 'let a = osc1004(r, "A", 1)\nlet b = osc1004(r, "B", 2)\nset("a.drift", "depth", 0)\nset("b.drift", "depth", 0)\n', OUT = 'let o = output(r, "OUTPUT")\n';

test('OUTPUT: IN 1 is the left and IN 2 the right; either one alone is both, at its own level', async () => {
  const both = await build(OSC + OUT + 'sound(1, [a.sine, o.in1])\nsound(2, [b.sine, o.in2])'); assert.equal(both.wave.wide, 1);
  const [l, r] = sides(both), one = sides(await build(OSC + OUT + 'sound(1, [a.sine, o.in1])')), two = sides(await build(OSC + OUT + 'sound(2, [b.sine, o.in2])\nturn("OUTPUT", "i", "amt1", 0)'));
  const same = (a, b) => a.every((v, i) => v === b[i]), like = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);
  assert(same(...one), 'IN 1 alone'); assert(same(...two), 'IN 2 alone'); assert(like(l, one[0]), 'left ' + rms(l) + ' ' + rms(one[0])); assert(like(r, two[0]), 'right ' + rms(r) + ' ' + rms(two[0])); assert(rms(l) > 0.1 && rms(r) > 0.1);
});
test('PAN: as loud all the way across, and its CV moves it', async () => {
  for (const [pan, cv, x] of [[-1, 0, 0], [-0.5, 0, 0.25], [0, 0, 0.5], [1, 0, 1], [0, 1, 1], [0, -1, 0], [0.5, 9, 1]]) {
    const e = await build(OSC + 'let x = stereomix(r, "MIX")\nlet n = module(r, "N")\nlet v = node(n, "v", "NUMBER", {}, {}, {})\nset(v, "v", ' + cv + ')\nwire(v, x.pan1.id, 2)\n' + OUT + `turn("MIX", "p1", "pan", ${pan})\nsound(1, [a.sine, x.in1])\nsound(9, [x.left, o.in1])\nsound(10, [x.right, o.in2])`);
    const [l, r] = sides(e).map(rms), all = Math.hypot(l, r); near(l / all, Math.cos(x * Math.PI / 2), 0.02, 'left at ' + pan); near(r / all, Math.sin(x * Math.PI / 2), 0.02, 'right at ' + pan);
  }
});
test('the EURO STEREO MIX and OUTPUT do the same', async () => {
  const [l, r] = sides(await build('let a = oscillator(r, "A", 1)\nlet x = stereomixer(r, "MIX")\nlet o = output2(r, "OUTPUT")\nturn("MIX", "p1", "pan", 1)\ncords([[a.saw, x.in1], [x.left, o.in1], [x.right, o.in2]])', 'euro')).map(rms); assert(l < 1e-4 && r > 0.1, l + ' ' + r);
});
test('the engine plays the two sides, and a rack with one stays exactly in the middle', async () => {
  for (const [id, wide] of [['matrix-cabinet-wide', true], ['eurorack-wide', true], ['matrix-cabinet-duet', true], ['matrix-cabinet', false], ['eurorack', false]]) {
    await init(2); await mountRack(id, 1); const e = await engine(M.song); e.call('noteOn', 1, 45, 110); const { l, r } = e.stereo(2); let same = true, d = 0; for (let i = 0; i < l.length; ++i) { if (l[i] !== r[i]) same = false; d += (l[i] - r[i]) ** 2; }
    assert(rms(l) > 0.005 && rms(r) > 0.005, id + ' is heard on both sides'); assert(peak(l) < 1 && peak(r) < 1); assert.equal(same, !wide, id); if (wide) assert(Math.sqrt(d / l.length) > 0.1 * rms(l), id + ' is wide');
  }
});
test('a rack that is a slot of a NEURON patch keeps its two sides', async () => {
  await init(2); await mountRack('matrix-cabinet-wide', 1); const net = window.S88RackNet.netOf(M.song.micro[0]), s = clone(M.song), op = s.tracks[1].patch.ops[0]; op.type = 'NET'; op.net = JSON.stringify(net); op.live = 0;
  const hear = async song => { const e = await engine(song); e.call('noteOn', 1, 45, 110); const { l, r } = e.stereo(2); return l.reduce((a, v, i) => a + (v - r[i]) ** 2, 0) / l.reduce((a, v, i) => a + (v + r[i]) ** 2, 0); };
  const a = await hear(M.song), b = await hear(s); assert(a > 0.02 && b > 0.02, a + ' ' + b); // (its wanders are another note's: not the same twice)
});
H.done?.();
