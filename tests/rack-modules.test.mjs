// THE MODULES THAT COMPLETE THE CABINETS (cabinet-sequence.spl, west200-generators.spl; docs/RACKS.md), each doing its
// job: the engine's two sequencer instructions the same in the core and the engine; the 960's stages, SHIFT, RUN, RESET
// and TIMING; the 962 moved on by a pulse; the 993's switches; the 911A coupled; the 994's copies; the 248's times and
// slopes; the 261's folds; the 230's level and pulse; the 295's bands; the 291 pair; the 227's buses; the 208's random
// voltage; the 212's parts. Each is built in a rack from an empty machine and heard through the browser's engine.
//   run with node from the repository's root, this file its argument
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
const { S88App: A, S88C: C, S88Micro: MC } = window, M = H.M;
const root = new URL('../', import.meta.url), SR = 48000;
const built = resolve(process.env.S88_ENGINE_DIR || new URL('ui', root).pathname, 's88engine'); // (S88_ENGINE_DIR=build/next: another build's engine)
const S88Engine = require(built + '.js');
const wasm = readFileSync(built + '.wasm');
let passed = 0;
const ok = (cond, what) => { if (process.env.SAY) console.log(what); assert(cond, what); ++passed; };

// a rack made of BODY's lines from an empty machine, played on track 1; its design, graph and song
const build = async (body, hold = 600) => {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun('use "west200"\nuse "cabinet-systems"\ntrack.select track=1\nlet r = rack("T")\nstyle(r, "west")\n' + body + '\nplay(r, ' + hold + ')\n'); H.frames(1);
  assert(r.ok, 'line ' + r.line + ': ' + r.error + '\n' + body);
  const d = M.song.micro.at(-1);
  assert(d && d.tool === 'VOICE' && !d.error && d.wave, 'a voice design that compiles: ' + (d && d.error));
  assert(d.wave.code.length <= MC.MAXLIVE, 'short enough to run LIVE: ' + d.wave.code.length);
  assert(M.song.tracks[1].patch.ops[0].live === 1, 'operator A plays it LIVE');
  return { d, g: d.graph, song: H.clone(M.song), say: A.rackSay(d.graph, 'VOICE'), mods: A.rackOf(d.graph, 'VOICE').modules };
};
// the engine holding NOTE on track 1 for SECS (let go at OFF seconds), the left channel
const hear = async (song, { note = 45, secs = 1, off = -1 } = {}) => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', JSON.stringify(song, (k, v) => (k === 'juice' || k === 'monoBass' ? 0 : v))); // (the modules by themselves: no JUICE, and no MONO BASS, whose crossover at 120 Hz turns the partials about each other and makes a saw at 110 cross zero twice; tests/juice.test.mjs has the rest)
  for (let b = 0; b < 8; ++b) m._s88_process(128);
  call('noteOn', 1, note, 100);
  const blocks = Math.round(secs * SR / 128), offAt = off < 0 ? -1 : Math.round(off * SR / 128), out = new Float32Array(blocks * 128);
  for (let b = 0; b < blocks; ++b) {
    if (b === offAt) call('noteOff', 1, note);
    m._s88_process(128); const p = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(p, p + 128), b * 128);
  }
  ok(out.every(Number.isFinite), 'finite');
  return out;
};
const at = s => Math.round(s * SR);
const rms = (x, a, b) => { let s = 0; for (let i = at(a); i < at(b); ++i) s += x[i] * x[i]; return Math.sqrt(s / (at(b) - at(a))); };
// the pitch between A and B seconds: rising zero crossings a second, each placed between its samples
const ups = (x, a, b) => {
  let first = -1, last = -1, n = 0;
  for (let i = at(a) + 1; i < at(b); ++i) if (x[i - 1] <= 0 && x[i] > 0) { const t = i - 1 + x[i - 1] / (x[i - 1] - x[i]); if (first < 0) first = t; else ++n; last = t; }
  return n > 0 ? n * SR / (last - first) : 0;
};
// the size of the part of x at HZ (a Goertzel over a Hann window), between A and B seconds; the most of it within
// 1% either side, as a voice's pitch need not be exactly the key's
const goertzel = (x, hz, a, b) => {
  const i0 = at(a), n = at(b) - i0, w = 2 * Math.cos(2 * Math.PI * hz / SR); let s1 = 0, s2 = 0;
  for (let i = 0; i < n; ++i) { const s = x[i0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + w * s1 - s2; s2 = s1; s1 = s; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - w * s1 * s2)) * 4 / n;
};
const level = (x, hz, a, b) => { let m = 0; for (let k = -10; k <= 10; ++k) m = Math.max(m, goertzel(x, hz * (1 + k * 0.001), a, b)); return m; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const has = (b, cable) => b.say.includes(cable);
const jacks = (b, name) => b.mods.find(m => m.name === name).jacks.map(j => j.name);
const knobs = (b, name) => b.mods.find(m => m.name === name).knobs.map(k => k.name);
// a control voltage heard as a pitch: CV (an expression for a jack) into a 258's PITCH A, the 258 alone at the out
const asPitch = (body, cv) => body + '\nlet hear = osc258(r, "EAR")\npatch(' + cv + ', hear.pitcha)\npatch(hear.outa, r.out)';
// the pitch every STEP seconds from A to B, a window of WIN each
const track = (x, a, b, step, win) => { const t = []; for (let s = a; s + win <= b + 1e-9; s += step) t.push(ups(x, s, s + win)); return t; };
const octaves = (f, base) => Math.log2(f / base);


const step = (x, from, len) => ups(x, from + len * 0.2, from + len * 0.9);
const list = v => v.map(n => n.toFixed(0)).join(' ');
const heard = async (body, opts) => hear((await build(body)).song, opts);
// a control voltage JACK heard as the pitch of an oscillator at the key (A2, 110 Hz)
const pitched = jack => 'let o = vco921(r, "921 VCO", 1)\nset("921vco.drifted", "amt", 0)\npatch(' + jack + ', o.freq1)\npatch(o.saw, r.out)\n';
// a gate JACK heard as an oscillator through a VCA
const asGate = jack => 'let o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(' + jack + ', a.cv1)\npatch(a.out, r.out)\n';

// ---- BSTEP and BPICK: the core and the engine, to the bit
{
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} }); m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), p = m._s88_call(a, b), y = p ? m.UTF8ToString(p) : ''; m._free(a); m._free(b); return y ? JSON.parse(y) : null; };
  const X = {}; MC.OPS.forEach((o, i) => X[o[0]] = i);
  let seed = 77; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  let bad = '';
  for (let t = 0; t < 120 && !bad; ++t) {
    const stages = 1 + rnd(16), init = new Array(100).fill(0);
    init[8] = [0, 0.001, 0.02, 0.3][rnd(4)]; init[9] = (rnd(200) - 100) / 100;
    init[21] = init[22] = 1; init[23] = -1; init[25] = rnd(65536); init[26] = rnd(3) - 1; // (K19 on: the last pulse and reset, what stage its pace is for, the stages played, the timing)
    for (let k = 0; k < 16; ++k) { init[27 + k] = (rnd(400) - 200) / 100; init[50 + k] = (rnd(400) - 200) / 100; }
    const code = [[X.BK, 5, 8, 0, 0, 0], [X.BIN, 1, 0, 0, 0, 0], [X.BIN, 2, 1, 0, 0, 0],
      [X.BSTEP, 3, 5, 19, 1 + 16 * 2 + 256 * (stages - 1) + 4096 * rnd(2), 0], [X.BPICK, 4, 3, 50, stages - 1 + 16 * rnd(2), 0], [X.BPICK, 6, 3, 50, 32 + rnd(18), 0],
      [X.BMOV, 0, rnd(2) ? 4 : 3, 0, 0, 0], [X.BMOV, 1, 6, 0, 0, 0]];
    const p = { mc: MC.VERSION, name: 'S', lines: [], init, code: code.filter(c => c[0] !== undefined), tables: [] }, v = MC.verify(p);
    if (!v.ok) { bad = 'refused: ' + v.error; break; }
    const n = 900, L = Array.from({ length: n }, () => rnd(40) ? 0 : 1), R = Array.from({ length: n }, () => rnd(300) ? 0 : 1), kn = [0, 50, 50, 50];
    const a = MC.machine(p, SR).run(L, R, kn), b = call('microRun', p, L, R, kn, SR);
    const at = a.L.findIndex((x, i) => x !== Math.fround(b[0][i]) || a.R[i] !== Math.fround(b[1][i]));
    if (at >= 0) bad = JSON.stringify({ t, at, core: [a.L[at], a.R[at]], engine: [b[0][at], b[1][at]], list: MC.listing(p) }).slice(0, 700);
  }
  ok(!bad, 'BSTEP and BPICK: 120 random sequencers the same to the bit in the core and the engine ' + bad);
}

// ---- BSLOPE and BRIDE: the core and the engine, to the bit
{
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} }); m._s88_init(SR, 128);
  const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), p = m._s88_call(a, b), y = p ? m.UTF8ToString(p) : ''; m._free(a); m._free(b); return y ? JSON.parse(y) : null; };
  /** @type {Record<string, number>} */ const X = {}; MC.OPS.forEach((/** @type {[string]} */ o, /** @type {number} */ i) => { X[o[0]] = i; });
  let seed = 41; const rnd = (/** @type {number} */ k) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  let bad = '';
  for (let t = 0; t < 120 && !bad; ++t) {
    const init = new Array(60).fill(0), flags = rnd(4), loop = rnd(2);
    init[8] = [0, 0.3, -0.2, 1.4][rnd(4)]; init[9] = (rnd(600) - 300) / 100; init[10] = rnd(3) / 2;
    init[24] = [1e9, 1.7, 0.31, 0.013, 0.0007][rnd(5)]; init[25] = [1e9, 2.3, 0.29, 0.017, 0.0011][rnd(5)];
    init[31] = rnd(9) / 1000; init[32] = 1; init[33] = rnd(50) / 1e6; init[34] = rnd(30) / 1e4; init[35] = rnd(30) / 1000; for (let k = 0; k < 8; ++k) init[36 + k] = rnd(100) / 99;
    const slope = [X.BSLOPE, 3, 5, 20, (loop ? 4 : 1) + 16 * 6 + 256 * 2 + 4096 * flags, 0];
    const code = [[X.BK, 5, 8, 0, 0, 0], [X.BK, 6, 9, 0, 0, 0], [X.BMOV, 2, 1, 0, 0, 0], [X.BMOV, 1, 0, 0, 0, 0],
      ...(loop ? [[X.SAMPLE, 0, 0, 0, 0, 0], slope, [X.BCMP, 4, 3, 5, 2, 0], [X.END, 0, 0, 0, 0, 0]] : [slope]),
      [X.BRIDE, 7, 5, 30, 2 + 16, 0], [X.BMOV, 0, 3, 0, 0, 0], [X.BMOV, 1, 7, 0, 0, 0]];
    const p = { mc: MC.VERSION, name: 'S', lines: [], init, code, tables: [] }, v = MC.verify(p);
    if (!v.ok) { bad = 'refused: ' + v.error; break; }
    const n = 900, L = Array.from({ length: n }, () => rnd(40) ? 0 : 1), R = Array.from({ length: n }, () => rnd(300) ? 0 : rnd(100) / 50), kn = [0, 50, 50, 50];
    const a = MC.machine(p, SR).run(L, R, kn), b = call('microRun', p, L, R, kn, SR);
    const at = a.L.findIndex((/** @type {number} */ x, /** @type {number} */ i) => x !== Math.fround(b[0][i]) || a.R[i] !== Math.fround(b[1][i]));
    if (at >= 0) bad = JSON.stringify({ t, at, core: [a.L[at], a.R[at]], engine: [b[0][at], b[1][at]], list: MC.listing(p) }).slice(0, 700);
  }
  ok(!bad, 'BSLOPE and BRIDE: 120 random ones of each the same to the bit in the core and the engine ' + bad);
  for (let t = 0; t < 80 && !bad; ++t) { // (BSVF with its ring bit: knocked, pushed past the knee, its resonance moving)
    const init = new Array(40).fill(0); init[8] = [60, 440, 1046.5, 9000][rnd(4)]; init[9] = rnd(101) / 100; init[22] = rnd(5) / 4;
    const p = { mc: MC.VERSION, name: 'S', lines: [], init, tables: [], code: [[X.BK, 5, 8, 0, 0, 0], [X.BK, 6, 9, 0, 0, 0], [X.BADD, 6, 6, 1, 0, 0], [X.BSVF, 0, 0, 20, 5 + 16 * 6 + 256 * rnd(5) + 2048 * rnd(2) + 4096, 0], [X.BMOV, 1, 0, 0, 0, 0]] };
    const n = 2000, L = Array.from({ length: n }, () => rnd(40) ? 0 : rnd(900) / 100), R = Array.from({ length: n }, () => rnd(200) ? 0 : 0.2), kn = [0, 50, 50, 50], a = MC.machine(p, SR).run(L, R, kn), b = call('microRun', p, L, R, kn, SR);
    const at = a.L.findIndex((/** @type {number} */ x, /** @type {number} */ i) => x !== Math.fround(b[0][i])); if (at >= 0) bad = JSON.stringify({ t, at, core: a.L[at], engine: b[0][at], list: MC.listing(p) }).slice(0, 700);
  }
  ok(!bad, 'BSVF with its ring: 80 random ones the same to the bit ' + bad);
}

// ---- 960: its tune, RUN, SHIFT, RESET, TIMING
{
  const seq = (/** @type {string} */ extra) => 'let s = sequencer960(r, "960 SEQUENCER", 4)\nseqrow("a", [0, 1, 0, 1, 0.5, 0, 0, 0])\n' + pitched('s.rowa') + extra;
  const x = await heard(seq(''), { secs: 2.3 }), want = [110, 220, 110, 220, 155.6, 110, 110, 110, 110];
  ok(want.every((f, k) => near(step(x, k * 0.25, 0.25), f, 5)), '960 at 4 Hz: row A stage by stage, round again (' + list(want.map((f, k) => step(x, k * 0.25, 0.25))) + ')');
  const skip = await heard(seq('for k in [2, 6, 7, 8]\nset("960sequencer.seq", "play" + str(k), 0)\nend\n'), { secs: 1.3 });
  ok([110, 110, 220, 155.6, 110].every((f, k) => near(step(skip, k * 0.25, 0.25), f, 5)), '960 with 2, 6, 7 and 8 skipped (' + list([0, 1, 2, 3, 4].map(k => step(skip, k * 0.25, 0.25))) + ')');
  const still = await heard(seq('set("960sequencer.run", "b", 0)\n'), { secs: 1 });
  ok(near(ups(still, 0.1, 0.9), 110, 3), '960 with RUN at 0 stays on stage 1');
  const shifted = await heard(seq('set("960sequencer.run", "b", 0)\nlet l = lfo901(r, "901 LFO", 2)\npatch(l.pulse, s.shift)\n'), { secs: 1.9 });
  const seen = Array.from({ length: 18 }, (_, k) => ups(shifted, 0.1 * k + 0.01, 0.1 * k + 0.09));
  ok(seen.some(f => near(f, 110, 5)) && seen.some(f => near(f, 220, 9)), '960 moved on by another clock at SHIFT (' + list(seen) + ')');
  const timed = await heard(seq('set("960sequencer.seq", "timing", 1)\nseqrow("c", [0, 1, 0, 1, 0, 0, 0, 0])\n'), { secs: 1.2 });
  ok([[0, 0.25, 110], [0.25, 0.125, 220], [0.375, 0.25, 110], [0.625, 0.125, 220], [0.75, 0.25, 155.6]].every(([a, l, f]) => near(step(timed, a, l), f, 8)), '960 TIMING: row C an octave up plays a stage in half the time');
}

// ---- 962: moved on by the 960's first stage
{
  const x = await heard('let s = sequencer960(r, "960 SEQUENCER", 8)\nlet w = shift962(r, "962 SWITCH")\nchained(w, s)\nseqrow("b", [1, 1, 1, 1, 1, 1, 1, 1])\nseqrow("c", [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])\npatch(s.rowa, w.in1)\npatch(s.rowb, w.in2)\npatch(s.rowc, w.in3)\n' + pitched('w.out'), { secs: 3.9 });
  ok([110, 220, 155.6, 110].every((f, k) => near(ups(x, k + 0.1, k + 0.85), f, 5)), '962: row A for eight stages, B, C, then A (' + list([0, 1, 2, 3].map(k => ups(x, k + 0.1, k + 0.85))) + ')');
}

// ---- 993 and 911A: triggers sent and coupled; 994 a copy
{
  const on = (x, a, b) => rms(x, a, b) > 0.03, off = (x, a, b) => rms(x, a, b) < 2e-3;
  const dly = async set => heard('let d = trigdelay911a(r, "911A DELAY", 0.2, 0.3)\n' + set + asGate('d.out2'), { secs: 0.9 });
  const alone = await dly(''), par = await dly('set("911adelay.together", "x", 1)\n'), ser = await dly('set("911adelay.after", "x", 1)\n');
  ok(off(alone, 0.05, 0.28) && on(alone, 0.32, 0.8) && on(par, 0.32, 0.8), '911A: the second out 0.3 s after its trigger, alone and in parallel');
  ok(off(ser, 0.05, 0.48) && on(ser, 0.52, 0.9), '911A in SERIES: the second 0.3 s after the first, 0.5 s in all');
  const from = v => heard('let t = triggers993(r, "993 TRIGGERS")\nlet d = trigdelay911a(r, "911A DELAY", 0.3, 0.3)\npatch(d.out1, t.trig2)\nset("993triggers.from2", "x", ' + v + ')\n' + asGate('t.tout2'), { secs: 0.7 });
  const f0 = await from(0), f1 = await from(1);
  ok(on(f0, 0.05, 0.25) && off(f1, 0.05, 0.28) && on(f1, 0.35, 0.7), '993: FROM 2 at 0 the key, at 1 the second controller, which comes 0.3 s later');
  const env = v => heard('let t = triggers993(r, "993 TRIGGERS")\nlet e = envelope911(r, "911 ENVELOPE", 5, 100, 1, 100)\npatch(e.out, t.env3)\nset("993triggers.e3v2", "amt", ' + v + ')\n' + asGate('t.cv2'), { secs: 0.4 });
  ok(off(await env(0), 0.05, 0.4) && on(await env(1), 0.05, 0.4), '993: E3 TO V2 sends the third envelope to the second voltage out, or not');
  ok(on(await heard('let k = keyboard951(r, "951 KEYBOARD")\nlet m = multiples994(r, "994 MULTIPLES")\npatch(k.gate, m.inb)\n' + asGate('m.b3'), { secs: 0.3 }), 0.05, 0.3), '994: what goes in at IN B comes out at B 3');
}

// ---- 248: times of their own, steps and slopes
{
  const f = rows => 'let f = functions248(r, "248 CURVES")\ndraw248(f, ' + rows + ')\n';
  const x = await heard(f('[[0, 0.3, 0], [1, 0.1, 0], [0.5, 0.2, 0]]') + pitched('f.stepped'), { secs: 1.2 });
  ok([[0, 0.3, 110], [0.3, 0.1, 220], [0.4, 0.2, 155.6], [0.6, 0.3, 110], [0.9, 0.1, 220]].every(([a, l, hz]) => near(step(x, a, l), hz, 8)), '248: 0 for 0.3 s, 1 for 0.1 s, 0.5 for 0.2 s, and round again');
  const y = await heard(f('[[0, 0.8, 1], [1, 0.4, 0]]') + pitched('f.out'), { secs: 1.1 });
  ok(near(ups(y, 0.35, 0.45), 155.6, 6) && near(ups(y, 0.55, 0.65), 185, 7) && near(ups(y, 0.85, 1.1), 220, 5), '248: a sloped stage glides to the next over its time (' + list([ups(y, 0.35, 0.45), ups(y, 0.55, 0.65), ups(y, 0.85, 1.1)]) + ')');
  const z = await heard(f('[[0, 0.1, 0], [1, 0.1, 0], [0.5, 0.1, 0]]') + 'set(f.time, "once", 1)\n' + pitched('f.stepped'), { secs: 1 });
  ok(near(ups(z, 0.35, 0.95), 155.6, 4), '248 ONCE: through its stages and held at the last');
}

// ---- 261: a sine with no folds, low harmonics from LOW ORDER, high ones from HIGH ORDER
{
  const tone = (low, high) => heard('let c = complex261(r, "261 COMPLEX")\nset("261complex.low", "b", ' + low + ')\nset("261complex.high", "b", ' + high + ')\npatch(c.out, r.out)\n', { secs: 0.8 });
  const share = (x, from, to) => { let a = 0, all = 0; for (let h = 1; h <= 40; ++h) { const v = level(x, 110 * h, 0.2, 0.7) ** 2; all += v; if (h >= from && h <= to) a += v; } return a / all; };
  const sine = await tone(0, 0), low = await tone(0.6, 0), high = await tone(0.6, 1);
  ok(share(sine, 2, 40) < 0.02 && share(low, 2, 6) > 0.1 && share(high, 7, 40) > 2 * share(low, 7, 40), '261: over the fundamental ' + share(sine, 2, 40).toFixed(3) + ' with no folds, ' + share(low, 2, 6).toFixed(2) + ' in harmonics 2 to 6 with LOW ORDER, ' + share(high, 7, 40).toFixed(2) + ' above them with HIGH ORDER (' + share(low, 7, 40).toFixed(2) + ' without)');
}

// ---- 230: a level that falls over DECAY, a pulse while it is over a half
{
  const x = await heard('let e = envelope911(r, "911 ENVELOPE", 1, 60, 0, 20)\nlet s = vco921(r, "SOURCE", 4)\nlet v = vca902(r, "STRUCK")\npatch(s.pulse, v.in1)\npatch(e.out, v.cv1)\nlet d = detectors230(r, "230 DETECT")\npatch(v.out, d.in1)\nset("230detect.in1", "amt", 1)\nset("230detect.fall1", "down", 0.4)\n' + pitched('d.env1'), { secs: 0.8 });
  ok(ups(x, 0.03, 0.07) > 180 && near(ups(x, 0.6, 0.8), 110, 4), '230: high as the sound is struck, nothing once it has died away (' + list([ups(x, 0.03, 0.07), ups(x, 0.2, 0.3), ups(x, 0.6, 0.8)]) + ')');
}

// ---- 295 and 291: the bands where they are said to be
{
  const noise = 'let n = noise903a(r, "903A NOISE")\n';
  const band = async (jack, at, away) => { const x = await heard(noise + 'let c = comb295(r, "295 COMB")\npatch(n.white, c.input)\npatch(' + jack + ', r.out)\n', { secs: 1.5 }); const p = f => { let s = 0; for (let k = -6; k <= 6; ++k) s += level(x, f * (1 + k * 0.012), 0.2, 1.4) ** 2; return s; }; return p(at) / p(away); };
  const got = [await band('c.bands[4]', 700, 1400), await band('c.bands[8]', 3200, 1000), await band('c.bands[0]', 60, 700), await band('c.bands[9]', 9000, 1400)];
  ok(got[0] > 8 && got[1] > 8 && got[2] > 30 && got[3] > 15, '295: 700 and 3200 Hz pass their bands, the low pass and the high pass its ends (the power there over an octave or more away: ' + list(got) + ')');
  const pair = async (extra, at, away) => { const x = await heard('let s = vco921(r, "SOURCE", 1)\nlet f = filters291(r, "291 PAIR")\npatch(s.saw, f.in1)\nset("291pair.hz1", "hz", 440)\nset("291pair.hz2", "hz", 440)\n' + extra, { secs: 0.8 }); return level(x, at, 0.2, 0.7) / level(x, away, 0.2, 0.7); };
  const one = await pair('patch(f.out1, r.out)\n', 440, 1760), two = await pair('set("291pair.link", "amt", 1)\npatch(f.out2, r.out)\n', 440, 1760);
  ok(one > 8 && two > 1.8 * one, '291 PAIR: 440 Hz over 1760 ' + one.toFixed(1) + ' times through one half, ' + two.toFixed(1) + ' linked');
}

// ---- 227: a sound on bus A, then B
{
  const bus = async (v, out) => rms(await heard('let s = vco921(r, "SOURCE", 1)\nlet f = interface227(r, "227 OUTPUTS")\npatch(s.saw, f.in1)\nset("227outputs.bus1", "v", ' + v + ')\npatch(f.' + out + ', r.out)\n', { secs: 0.3 }), 0.1, 0.3);
  const got = [await bus(0, 'busa'), await bus(0, 'busb'), await bus(1, 'busa'), await bus(1, 'busb')];
  ok(got[0] > 0.02 && got[1] < 1e-3 && got[2] < 1e-3 && got[3] > 0.02, '227: BUS 1 at 0 is bus A alone, at 1 bus B (' + got.map(v => v.toFixed(3)).join(' ') + ')');
}

// ---- 208 RANDOM: a new level a pulse, held between; 208 DETECT's inverter; 212's parts together
{
  const x = await heard('let c = lfo901(r, "901 LFO", 4)\nlet d = random208(r, "208 RANDOM")\npatch(c.pulse, d.pulsein)\n' + pitched('d.stored'), { secs: 3 });
  const seen = Array.from({ length: 28 }, (_, k) => ups(x, 0.1 * k + 0.01, 0.1 * k + 0.09)), kinds = new Set(seen.map(f => Math.round(f / 6)));
  ok(seen.every(f => f > 100 && f < 230) && kinds.size >= 6 && seen.filter((f, k) => k && Math.abs(f - seen[k - 1]) < 3).length >= 10, '208 RANDOM at 4 pulses a second: held between, new each time (' + list(seen) + ')');
  const inv = await heard('let k = keys218(r, "218 TOUCH KEYS")\nlet d = detector208(r, "208 DETECT")\npatch(k.gate, d.invert)\n' + pitched('d.inverted'), { secs: 0.4 });
  ok(near(ups(inv, 0.1, 0.4), 110, 3), '208 DETECT: a voltage of 1 inverted is 0');
  const all = await heard('let d = dodeca212(r, "212 DODECA")\nlet s = vco921(r, "SOURCE", 1)\npatch(s.saw, d.input)\npatch(d.pre, d.filter)\npatch(d.filtered, d.gin1)\npatch(d.env1, d.cv1)\npatch(d.gout1, d.mix1)\npatch(d.out, r.out)\n', { secs: 1.5 });
  ok(rms(all, 0.02, 0.15) > 0.01 && rms(all, 0.02, 0.15) > 8 * rms(all, 1.2, 1.5), '212: its preamplifier, filter, envelope, gate and mixer one after another, struck and dying away (' + rms(all, 0.02, 0.15).toFixed(3) + ' to ' + rms(all, 1.2, 1.5).toFixed(4) + ')');
}

console.log('rack modules: ' + passed + ' checks passed');
