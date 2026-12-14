// The one oscillator (docs/CUBE.md): a TABLE on a generated set (BASICS, COMBINED, PD) is the oscillator its frame
// names. Standing still on a frame it renders the very samples the OSC or PD operator does; moving between frames it
// is finite, sounding, and different from either end.
//   node tests/cube.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const demo = JSON.parse(readFileSync(ui('songs/river.json'), 'utf8'));
const sr = 48000, block = 128;

async function render(song, secs = 2) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const tw = readFileSync(ui('tables.wav')), tj = str(readFileSync(ui('tables.json'), 'utf8')), pt = m._malloc(tw.length);
  m.HEAPU8.set(tw, pt); m._s88_load_tables(tj, pt, tw.length); m._free(tj); m._free(pt);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  if (call('setSong', JSON.stringify(song)) !== true) throw new Error('setSong');
  call('transport', { mode: 'PATTERN' }); call('play');
  const out = new Float32Array(secs * sr);
  for (let done = 0; done + block <= out.length; done += block) { m._s88_process(block); out.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + block), done); }
  return out;
}
// the demo song with one track sounding, its sound one operator: op, and nothing that moves it but what the test adds
const songOf = (op, more = {}) => {
  const s = JSON.parse(JSON.stringify(demo));
  s.tracks.forEach((t, i) => { t.mute = i !== 1; t.solo = false; });
  const p = s.tracks[1].patch, base = p.ops[0];
  p.algo = 11; p.chip = undefined; p.drv = undefined;
  p.mod = p.mod.map(() => ({ src: 0, dst: 'OFF', amt: 0, via: 0 }));
  p.ops = p.ops.map((o, k) => k ? Object.assign({}, o, { type: 'OFF' }) : Object.assign({}, base, { type: 'OSC', wave: 2, level: 100, fb: 0, unison: 1, sub: 0, pw: 50, pos: 0, posY: 64, posZ: 0, morph: { on: 0 } }, op));
  Object.assign(p, more);
  return s;
};
const diff = (a, b) => { let d = 0, e = 0; for (let i = 0; i < a.length; ++i) { d = Math.max(d, Math.abs(a[i] - b[i])); e += a[i] * a[i]; } return { max: d, rms: Math.sqrt(e / a.length) }; };
const fine = a => a.every(Number.isFinite);

// ---- standing still: the same samples as the oscillator it names
for (const [name, osc, cube] of [
  ['SINE', { wave: 0 }, { table: 'BASICS', pos: 0 }],
  ['TRIANGLE', { wave: 1 }, { table: 'BASICS', pos: 42 }],
  ['SAW', { wave: 2 }, { table: 'BASICS', pos: 85 }],
  ['PULSE at 50', { wave: 3, pw: 50 }, { table: 'BASICS', pos: 127, posY: 64 }],
  ['PULSE at 35', { wave: 3, pw: 35 }, { table: 'BASICS', pos: 127, posY: 44 }],
  ['PULSE&SAW', { wave: 5, pw: 50 }, { table: 'COMBINED', pos: 42, posY: 64 }],
  ['a PD square at DCW 80', { type: 'PD', wave: 1, pos: 80 }, { table: 'PD', pos: 18, posY: 80 }],
]) {
  const a = await render(songOf(osc)), b = await render(songOf(Object.assign({ type: 'TABLE' }, cube)));
  const d = diff(a, b);
  check(fine(b) && d.rms > 0.005 && d.max === 0, `${name}: a cube standing on its frame is the oscillator, sample for sample (rms ${d.rms.toFixed(3)}, apart ${d.max.toExponential(1)})`);
}
// ---- a frame worked out by the cube itself (an envelope on X of no depth keeps it off the lowered path): the same wave
{
  const a = await render(songOf({ wave: 2 })), b = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 85, morph: { on: 1, mode: 'ENV', depth: 0, axis: 0, env: { a: 0, d: 100, s: 50, r: 100 } } }));
  const d = diff(a, b);
  check(fine(b) && d.max < 0.02, `SAW worked out by the cube's own read: the oscillator's wave (apart ${d.max.toExponential(1)})`);
}
// ---- moving: between SAW and PULSE by an envelope on X; and the width by an envelope on Y
{
  const saw = await render(songOf({ wave: 2 })), pul = await render(songOf({ wave: 3 }));
  const mv = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 85, morph: { on: 1, mode: 'ENV', depth: 33, axis: 0, env: { a: 300, d: 300, s: 50, r: 100 } } }));
  check(fine(mv) && diff(mv, saw).rms > 0.005 && diff(mv, saw).max > 0.01 && diff(mv, pul).max > 0.01, 'SAW to PULSE by MORPH ENV on X: sounding, and neither end');
  const still = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 127, posY: 64 }));
  const pwm = await render(songOf({ type: 'TABLE', table: 'BASICS', pos: 127, posY: 64, morph: { on: 1, mode: 'ENV', depth: -40, axis: 1, env: { a: 200, d: 400, s: 30, r: 100 } } }));
  check(fine(pwm) && diff(pwm, still).max > 0.01, 'the pulse\'s width by MORPH ENV on Y: the square narrows');
  const pd = await render(songOf({ type: 'TABLE', table: 'PD', pos: 0, posY: 20, morph: { on: 1, mode: 'ENV', depth: 70, axis: 1, env: { a: 0, d: 500, s: 10, r: 100 } } }));
  check(fine(pd) && diff(pd, pd).rms > 0.005, 'a PD saw with its DCW on an envelope: sounding');
}
// ---- a meta cube: NOISE at one end (a generator), SINE at the other; between, both; Y the noise's TONE
{
  const at = (pos, posY = 85, posZ = 0) => render(songOf({ type: 'TABLE', table: 'NOISE', pos, posY, posZ }));
  const sine = await render(songOf({ wave: 0 })), n0 = await at(0), n1 = await at(127), mid = await at(64), dark = await at(0, 0);
  const saw = await render(songOf({ wave: 2 })), nsaw = await at(127, 85, 85), ntw = await at(127, 85, 64), half = await at(64, 85, 85), viol = await at(0, 127);
  check(diff(nsaw, saw).max === 0, 'its far end on Z: the saw, sample for sample');
  check(fine(ntw) && diff(ntw, saw).max > 0.01 && diff(ntw, sine).max > 0.01, 'Z between two waves: both');
  check(fine(half) && diff(half, mid).max > 0.01, 'noise and the saw is not noise and the sine');
  check(fine(viol) && diff(viol, n0).max > 0.01, 'COLOUR up: violet, not white');
  check(diff(n1, sine).max === 0, 'NOISE cube on its right: the sine, sample for sample');
  check(fine(n0) && diff(n0, sine).rms > 0.003 && diff(n0, sine).max > 0.05, 'on its left: noise, sounding, not the sine');
  check(fine(mid) && diff(mid, sine).rms > 0.003 && diff(mid, n0).rms > 0.003, 'between: neither end');
  check(fine(dark) && diff(dark, n0).rms > 0.003, 'COLOUR down: brown, a darker noise');
}
// ---- the chip and the cube: a cube register stepped a tick, a stepped read, wave RAM as a set
{
  const mac = (v = [], loop = -1) => ({ v, loop, rel: -1, mode: 0 });
  const chip = more => Object.assign({ on: 1, rate: 0, sync: 6, voice: [0, 0, 0, 0], clock: 0, mix: 0, nw: 1, wram: [], arp: mac(), pitch: mac(), vol: mac(), duty: mac(), noise: mac(), cube: mac(), step: 0 }, more);
  const withChip = (op, c) => { const s = songOf(op); s.tracks[1].patch.chip = chip(c); return s; };
  const saw = { type: 'TABLE', table: 'BASICS', pos: 85, posY: 64 }, still = await render(withChip(saw, {}));
  const swept = await render(withChip(saw, { cube: mac([0, 42, 85, 127], 0) }));
  check(fine(swept) && diff(swept, still).max > 0.02, 'a CUBE macro steps a generated cube through its shapes, a tick each');
  const noise = { type: 'TABLE', table: 'NOISE', pos: 0, posY: 85, posZ: 85 };
  const nsw = await render(withChip(noise, { cube: mac([0, 127], 0) })), n0 = await render(withChip(noise, {}));
  check(fine(nsw) && diff(nsw, n0).max > 0.02, 'and a meta cube: noise, then the saw, by turns');
  const between = { type: 'TABLE', table: 'BASICS', pos: 100, posY: 64 }, mixed = await render(withChip(between, {})), stepped = await render(withChip(between, { step: 1 }));
  check(diff(mixed, still).max > 0.01 && diff(stepped, still).max < 1e-6, 'STEP: between saw and pulse it plays the nearer, the saw, not a mix');
  const ramp = Array.from({ length: 32 }, (_, i) => Math.round(i * 15 / 31)), sq = Array.from({ length: 32 }, (_, i) => i < 16 ? 15 : 0);
  const ram = pos => render(withChip({ type: 'TABLE', table: 'CHIP RAM', pos, posY: 0 }, { nw: 2, wram: [ramp, sq] }));
  const r0 = await ram(0), r1 = await ram(127), other = await render(withChip({ type: 'TABLE', table: 'CHIP RAM', pos: 0, posY: 0 }, { nw: 2, wram: [sq, ramp] }));
  check(fine(r0) && diff(r0, r0).rms > 0.003 && diff(r0, r1).max > 0.02, 'CHIP RAM as a set: its waves are frames, X moves between them');
  check(diff(other, r1).max < 1e-6, 'and they are the chip\'s own: the waves swapped, the frames swap');
}
// ---- the LFO cube: a CUBE LFO reads its shape from a set's frames; LFO n SHAPE moves it between them
{
  const lfoSong = (lfo0, routes = []) => { const s = songOf({ wave: 2 }); const p = s.tracks[1].patch; p.cut = 50; p.res = 40;
    p.lfo[0] = Object.assign({}, p.lfo[0], { rate: 90, div: 0, depth: 100, delay: 0, retrig: 1, uni: 0 }, lfo0);
    p.lfo[1] = Object.assign({}, p.lfo[1], { shape: 1, rate: 60, div: 0, depth: 100, delay: 0, retrig: 1, uni: 0 });
    [{ src: 2, dst: 'CUTOFF', amt: 60, via: 0 }].concat(routes).forEach((r, i) => { p.mod[i] = r; }); return s; };
  const sine = await render(lfoSong({ shape: 0 })), cube0 = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 0 }));
  const d0 = diff(sine, cube0);
  check(fine(cube0) && d0.rms > 0.003 && d0.max < 0.05, `a CUBE LFO on the SINE frame moves the filter as the SINE LFO does (apart ${d0.max.toExponential(1)})`);
  const cube8 = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 127 }));
  check(fine(cube8) && diff(cube8, cube0).max > 0.02, 'on the last frame (EXPO RISE): another shape');
  const moved = await render(lfoSong({ shape: 13, table: 'LFO SHAPES', pos: 0 }, [{ src: 3, dst: 'LFO 1 SHAPE', amt: 100, via: 0 }]));
  check(fine(moved) && diff(moved, cube0).max > 0.02, 'LFO 2 on LFO 1 SHAPE: the shape turns as it runs');
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
