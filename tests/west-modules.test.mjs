// THE WEST 200 MODULES (ui/spl/libraries/modular/west200*.spl): each built in a rack from an empty machine as a rack
// file builds it (SPL, use "west200"), patched, compiled into a voice design that runs LIVE, and heard through the
// browser's engine (ui/s88engine.wasm) holding a note: the dual oscillator's shapes, the folder adding harmonics, the
// low pass gate's slow fall, the function generators in time and in quadrature, the source of uncertainty staying in
// range and quantised, the sequencers stepping, the frequency shifter, the filter, the spectral processor's bands and
// followers, the voltage processors, and both racks (ui/spl/racks/west-200.spl, west-208.spl).
// A LIVE voice is made as loud as its print, so a level is compared only within one sound; a control voltage is heard
// as a pitch (into an oscillator's PITCH, an octave a unit).
//   run with node from the repository's root, this file its argument
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
import {H, world, found} from './modular-harness.mjs';
const { S88App: A, S88C: C, S88Micro: MC } = world, M = H.M;
const root = new URL('../', import.meta.url), SR = 48000;
const S88Engine = require(new URL('ui/s88engine.js', root).pathname);
assert(typeof S88Engine === "function");
const wasm = readFileSync(new URL('ui/s88engine.wasm', root));
let passed = 0;
const ok = (/** @type {unknown} */ cond, /** @type {string} */ what) => { if (process.env.SAY) console.log(what); assert(cond, what); ++passed; };

// a rack made of BODY's lines from an empty machine, played on track 1; its design, graph and song
const build = async (/** @type {string} */ body, hold = 600) => {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun('use "west200"\ntrack.select track=1\nlet r = rack("T")\nstyle(r, "west")\n' + body + '\nplay(r, ' + hold + ')\n'); H.frames(1);
  assert(r.ok, 'line ' + r.line + ': ' + r.error + '\n' + body);
  const d = found(M.song.micro.at(-1));
  assert(d && d.tool === 'VOICE' && !d.error && d.wave, 'a voice design that compiles: ' + (d && d.error));
  assert(d.wave.code.length <= MC.MAXLIVE, 'short enough to run LIVE: ' + d.wave.code.length);
  assert(M.song.tracks[1].patch.ops[0].live === 1, 'operator A plays it LIVE');
  return { d, g: d.graph, song: H.clone(M.song), say: A.rackSay(d.graph, 'VOICE'), mods: A.rackOf(d.graph, 'VOICE').modules };
};
// the engine holding NOTE on track 1 for SECS (let go at OFF seconds), the left channel; FILED leaves the song as it is
const hear = async (/** @type {unknown} */ song, { note = 45, secs = 1, off = -1, filed = false } = {}) => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, 128);
  const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', JSON.stringify(song, (k, v) => (!filed && (k === 'juice' || k === 'monoBass') ? 0 : v))); // (the modules by themselves: no JUICE, and no MONO BASS, whose crossover at 120 Hz turns the partials about each other and makes a saw at 110 cross zero twice; tests/juice.test.mjs has the rest)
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
const at = (/** @type {number} */ s) => Math.round(s * SR);
const rms = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b) => { let s = 0; for (let i = at(a); i < at(b); ++i) s += Number(x[i]) * Number(x[i]); return Math.sqrt(s / (at(b) - at(a))); };
// the pitch between A and B seconds: rising zero crossings a second, each placed between its samples
const ups = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b) => {
  let first = -1, last = -1, n = 0;
  for (let i = at(a) + 1; i < at(b); ++i) if (Number(x[i - 1]) <= 0 && Number(x[i]) > 0) { const t = i - 1 + Number(x[i - 1]) / (Number(x[i - 1]) - Number(x[i])); if (first < 0) first = t; else ++n; last = t; }
  return n > 0 ? n * SR / (last - first) : 0;
};
// the size of the part of x at HZ (a Goertzel over a Hann window), between A and B seconds; the most of it within
// 1% either side, as a voice's pitch need not be exactly the key's
const goertzel = (/** @type {Float32Array} */ x, /** @type {number} */ hz, /** @type {number} */ a, /** @type {number} */ b) => {
  const i0 = at(a), n = at(b) - i0, w = 2 * Math.cos(2 * Math.PI * hz / SR); let s1 = 0, s2 = 0;
  for (let i = 0; i < n; ++i) { const s = Number(x[i0 + i]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + w * s1 - s2; s2 = s1; s1 = s; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - w * s1 * s2)) * 4 / n;
};
const level = (/** @type {Float32Array} */ x, /** @type {number} */ hz, /** @type {number} */ a, /** @type {number} */ b) => { let m = 0; for (let k = -10; k <= 10; ++k) m = Math.max(m, goertzel(x, hz * (1 + k * 0.001), a, b)); return m; };
const near = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ tol) => Math.abs(a - b) <= tol;
const has = (/** @type {Awaited<ReturnType<typeof build>>} */ b, /** @type {string} */ cable) => b.say.includes(cable);
const jacks = (/** @type {Awaited<ReturnType<typeof build>>} */ b, /** @type {string} */ name) => found(b.mods.find(m => m.name === name)).jacks.map(j => j.name);
const knobs = (/** @type {Awaited<ReturnType<typeof build>>} */ b, /** @type {string} */ name) => found(b.mods.find(m => m.name === name)).knobs.map(k => k.name);
// a control voltage heard as a pitch: CV (an expression for a jack) into a 258's PITCH A, the 258 alone at the out
const asPitch = (/** @type {string} */ body, /** @type {string} */ cv) => body + '\nlet hear = osc258(r, "EAR")\npatch(' + cv + ', hear.pitcha)\npatch(hear.outa, r.out)';
// the pitch every STEP seconds from A to B, a window of WIN each
const track = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ step, /** @type {number} */ win) => { const t = []; for (let s = a; s + win <= b + 1e-9; s += step) t.push(ups(x, s, s + win)); return t; };
const octaves = (/** @type {number} */ f, /** @type {number} */ base) => Math.log2(f / base);

// ---- 258 dual oscillator: two at the key, A from sine to saw, B from sine to square
{
  const b = await build('let o = osc258(r, "258 DUAL OSC")\npatch(o.outa, r.out)');
  ok(['PITCH A', 'FM A', 'SHAPE A', 'PITCH B', 'FM B', 'SHAPE B', 'OUT A', 'OUT B'].every(j => jacks(b, '258 DUAL OSC').includes(j)), '258: its jacks: ' + jacks(b, '258 DUAL OSC'));
  ok(['FREQ A', 'SHAPE A', 'FREQ B', 'SHAPE B'].every(k => knobs(b, '258 DUAL OSC').includes(k)), '258: its knobs');
  const sine = await hear(b.song), h = (/** @type {Float32Array} */ x, /** @type {number} */ k, f = 110) => level(x, f * k, 0.2, 1) / level(x, f, 0.2, 1);
  ok(near(ups(sine, 0.2, 1), 110, 2) && h(sine, 2) < 0.03 && h(sine, 3) < 0.1, '258 A at SHAPE 0: a sine at the key (2nd ' + h(sine, 2).toFixed(3) + ', 3rd ' + h(sine, 3).toFixed(3) + ')');
  const saw = await hear((await build('let o = osc258(r, "258 DUAL OSC")\nset("258dualosc.shapea", "b", 1)\npatch(o.outa, r.out)')).song);
  ok(h(saw, 2) > 0.35 && h(saw, 3) > 0.2, '258 A at SHAPE 1: a sawtooth, every harmonic (2nd ' + h(saw, 2).toFixed(2) + ', 3rd ' + h(saw, 3).toFixed(2) + ')');
  const sq = await hear((await build('let o = osc258(r, "258 DUAL OSC")\nset("258dualosc.shapeb", "b", 1)\npatch(o.outb, r.out)')).song);
  ok(near(ups(sq, 0.2, 1), 165, 3) && h(sq, 3, 165) > 0.25 && h(sq, 2, 165) < 0.05, '258 B at FREQ 1.5 and SHAPE 1: a square a fifth up, odd harmonics (3rd ' + h(sq, 3, 165).toFixed(2) + ', 2nd ' + h(sq, 2, 165).toFixed(3) + ')');
  const up = await hear((await build('let o = osc258(r, "258 DUAL OSC")\nlet k = keys218(r, "218")\nset("218.pitch", "v", 1)\npatch(k.pitch, o.pitcha)\npatch(o.outa, r.out)')).song);
  ok(near(ups(up, 0.2, 1), 220, 3), '258 PITCH A: an octave from the 218\'s TRANSPOSE');
}

// ---- 259 complex waveform generator: the folder adds harmonics, SYMMETRY the even ones, FM and AM their sidebands
{
  const cx = (/** @type {string} */ extra) => 'let o = complex259(r, "259 COMPLEX")\n' + extra + '\npatch(o.out, r.out)';
  const b = await build(cx('set("259complex.timbre", "b", 0)'));
  ok(['PITCH', 'FM CV', 'AM CV', 'TIMBRE CV', 'SYM CV', 'FINAL', 'SINE', 'MOD SAW', 'MOD SQR', 'MOD TRI'].every(j => jacks(b, '259 COMPLEX').includes(j)), '259: its jacks: ' + jacks(b, '259 COMPLEX'));
  ok(['MOD FREQ', 'FM INDEX', 'FREQ', 'AM INDEX', 'TIMBRE', 'SYMMETRY', 'ORDER'].every(k => knobs(b, '259 COMPLEX').includes(k)), '259: its knobs: ' + knobs(b, '259 COMPLEX'));
  // the harmonics 2 to 12 against the first, in one sound
  const rich = (/** @type {Float32Array} */ x) => { let s = 0; for (let k = 2; k <= 12; ++k) s += level(x, 110 * k, 0.2, 1) ** 2; return Math.sqrt(s) / level(x, 110, 0.2, 1); };
  const plain = await hear(b.song), folded = await hear((await build(cx('set("259complex.timbre", "b", 0.6)'))).song);
  ok(near(ups(plain, 0.2, 1), 110, 2) && rich(plain) < 0.1 && rich(folded) > 4 * rich(plain) && rich(folded) > 0.4, '259 TIMBRE: folded, harmonics where the sine had none (' + rich(plain).toFixed(3) + ' to ' + rich(folded).toFixed(3) + ')');
  const h2 = (/** @type {Float32Array} */ x) => level(x, 220, 0.2, 1) / level(x, 330, 0.2, 1);
  const lean = await hear((await build(cx('set("259complex.timbre", "b", 0.6)\nset("259complex.sym", "b", 0.4)'))).song);
  ok(h2(folded) < 0.05 && h2(lean) > 0.2, '259 SYMMETRY: the fold leaning one way, the even harmonics in (2nd over 3rd ' + h2(folded).toFixed(3) + ' to ' + h2(lean).toFixed(3) + ')');
  const twice = await hear((await build(cx('set("259complex.timbre", "b", 0.6)\nset("259complex.order", "x", 1)'))).song);
  let moved = 0; for (let k = 1; k <= 12; ++k) moved += Math.abs(level(twice, 110 * k, 0.2, 1) / level(twice, 110, 0.2, 1) - level(folded, 110 * k, 0.2, 1) / level(folded, 110, 0.2, 1));
  ok(moved > 0.3, '259 ORDER: the fold folded again, another spectrum (' + moved.toFixed(2) + ' moved)');
  const fm = await hear((await build(cx('set("259complex.timbre", "b", 0)\nset("259complex.mod", "hz", 0.5)\nset("259complex.fm", "b", 0.3)'))).song);
  ok(level(fm, 165, 0.2, 1) > 0.1 * level(fm, 110, 0.2, 1) && level(plain, 165, 0.2, 1) < 0.01 * level(plain, 110, 0.2, 1), '259 FM INDEX: the modulator an octave down, sidebands half the key apart (' + (level(fm, 165, 0.2, 1) / level(fm, 110, 0.2, 1)).toFixed(3) + ')');
  const am = await hear((await build('let o = complex259(r, "259 COMPLEX")\nset("259complex.mod", "hz", 0.25)\nset("259complex.am", "b", 0.8)\npatch(o.sine, r.out)')).song);
  ok(level(am, 137.5, 0.2, 1) > 0.2 * level(am, 110, 0.2, 1) && level(am, 82.5, 0.2, 1) > 0.2 * level(am, 110, 0.2, 1), '259 AM INDEX: sidebands a quarter of the key either side');
}

// ---- 292 low pass gates: struck by a pulse, dying away slowly long after it
{
  const lpg = (/** @type {number} */ mode, out = 'g.out1') => 'let o = osc258(r, "258")\nset("258.shapea", "b", 1)\nlet k = keys218(r, "218")\nlet g = gates292(r, "292 GATES")\nset("292gates.lpg1", "mode", ' + mode + ')\npatch(o.outa, g.in1)\npatch(k.pulse, g.cv1)\npatch(' + out + ', r.out)';
  const b = await build(lpg(0));
  ok(['IN 1', 'IN 4', 'CV 1', 'CV 4', 'OUT 1', 'OUT 4'].every(j => jacks(b, '292 GATES').includes(j)) && ['OFFSET 1', 'MODE 1', 'FALL 1', 'FALL 4'].every(k => knobs(b, '292 GATES').includes(k)), '292: four gates, their jacks and knobs');
  const x = await hear(b.song, { secs: 2 }), e = [rms(x, 0.005, 0.03), rms(x, 0.15, 0.2), rms(x, 0.5, 0.6), rms(x, 1.6, 2)];
  ok(found(e[0]) > 0 && found(e[1]) > 0.15 * found(e[0]) && found(e[2]) < found(e[1]) && found(e[3]) < 0.05 * found(e[0]), '292 at MODE 0, struck by a 4 ms pulse: still sounding 0.2 s later, then gone (' + e.map(v => (v / found(e[0])).toFixed(3)).join(' ') + ')');
  const tone = (/** @type {Float32Array} */ y, /** @type {number} */ a) => level(y, 550, a, a + 0.1) / level(y, 110, a, a + 0.1);
  ok(tone(x, 0.01) > 2 * tone(x, 0.3), '292 at MODE 0: darker as it dies (the 5th harmonic over the 1st ' + tone(x, 0.01).toFixed(3) + ' to ' + tone(x, 0.3).toFixed(3) + ')');
  const vca = await hear((await build(lpg(1))).song, { secs: 1 });
  ok(near(tone(vca, 0.01), tone(vca, 0.3), 0.1 * tone(vca, 0.01)) && rms(vca, 0.3, 0.4) < rms(vca, 0.01, 0.1), '292 at MODE 1, a gate: the level falls, the tone stays (' + tone(vca, 0.01).toFixed(3) + ', ' + tone(vca, 0.3).toFixed(3) + ')');
  const lp = await hear((await build(lpg(2))).song, { secs: 1 });
  ok(tone(lp, 0.01) > 2 * tone(lp, 0.5) && rms(lp, 0.6, 0.9) > 0.3 * rms(lp, 0.01, 0.1), '292 at MODE 2, a low pass: the tone closes, the level stays');
  const two = await build('let o = osc258(r, "258")\nlet g = gates208(r, "208 GATES")\nlet k = keys218(r, "218")\npatch(o.outa, g.in2)\npatch(k.pulse, g.cv2)\npatch(g.out2, r.out)');
  ok(jacks(two, '208 GATES').length === 6 && rms(await hear(two.song), 0.01, 0.1) > 0, '208 GATES: two of them, heard');
}

// ---- 281 quad function generator: transient, cycling, sustained, and a pair in quadrature (heard as a pitch)
{
  const b = await build(asPitch('let f = functions281(r, "281 FUNCTIONS")\nset("281functions.f1", "rise", 0.05)\nset("281functions.f1", "fall", 0.3)', 'f.out1'));
  ok(['PULSE IN 1', 'PULSE IN 4', 'OUT 1', 'OUT 4', 'PEAK 1', 'PEAK 4'].every(j => jacks(b, '281 FUNCTIONS').includes(j)) && ['MODE 1', 'ATTACK 1', 'DECAY 1', 'QUAD 2', 'QUAD 4'].every(k => knobs(b, '281 FUNCTIONS').includes(k)), '281: four channels, PULSE IN, OUT and PEAK each, QUAD 2 and 4');
  ok(has(b, '281 FUNCTIONS OUT 1 INTO EAR PITCH A'), '281 OUT 1 cabled to a pitch');
  const x = await hear(b.song, { secs: 1 }), o = (/** @type {number} */ a, /** @type {number} */ c) => octaves(ups(x, a, c), 110);
  ok(near(o(0.045, 0.06), 1, 0.08) && near(o(0.19, 0.21), 0.5, 0.1) && near(o(0.6, 0.9), 0, 0.03), '281 transient, ATTACK 0.05 DECAY 0.3: up an octave, half way down at 0.2 s, at rest after (' + [o(0.045, 0.06), o(0.19, 0.21), o(0.6, 0.9)].map(v => v.toFixed(2)).join(' ') + ')');
  const cyc = 'let f = functions281(r, "281 FUNCTIONS")\nset("281functions.f1", "mode", 1)\nset("281functions.f1", "rise", 0.1)\nset("281functions.f1", "fall", 0.1)\nset("281functions.f2", "rise", 0.1)\nset("281functions.f2", "fall", 0.1)\nset("281functions.quad2", "v", 1)';
  const a1 = await hear((await build(asPitch(cyc, 'f.out1'))).song, { note: 81, secs: 1.2 }), a2 = await hear((await build(asPitch(cyc, 'f.out2'))).song, { note: 81, secs: 1.2 });
  const t1 = track(a1, 0.3, 1.2, 0.005, 0.01).map(f => octaves(f, 880)), t2 = track(a2, 0.3, 1.2, 0.005, 0.01).map(f => octaves(f, 880));
  const peaks = (/** @type {number[]} */ t) => { const p = []; for (let i = 1; i < t.length - 1; ++i) if (Number(t[i]) > 0.85 && Number(t[i]) >= Number(t[i - 1]) && Number(t[i]) > Number(t[i + 1])) p.push(0.3 + i * 0.005); return p; };
  const p1 = peaks(t1), per = (found(p1.at(-1)) - found(p1[0])) / (p1.length - 1);
  ok(p1.length >= 3 && near(per, 0.2, 0.01), '281 cycling, ATTACK and DECAY 0.1: a 0.2 s cycle (' + per.toFixed(3) + ' s, ' + p1.length + ' tops)');
  let best = 0, lag = 0;
  for (let l = 0; l <= 40; ++l) { let s = 0; for (let i = 0; i + l < t1.length; ++i) s += (found(t1[i]) - 0.5) * (found(t2[i + l]) - 0.5); if (s > best) { best = s; lag = l * 0.005; } }
  ok(near(lag, 0.05, 0.011), '281 QUAD 2: channel 2 a quarter cycle behind channel 1 (' + lag.toFixed(3) + ' s of 0.2)');
  const held = await hear((await build(asPitch('let f = functions281(r, "281 FUNCTIONS")\nset("281functions.f3", "mode", 2)\nset("281functions.f3", "rise", 0.02)\nset("281functions.f3", "fall", 0.1)', 'f.out3'), 2000)).song, { secs: 1.2, off: 0.6 });
  ok(near(octaves(ups(held, 0.3, 0.55), 110), 1, 0.03) && near(octaves(ups(held, 0.85, 1.15), 110), 0, 0.03), '281 sustained: at the top while the key is held, down once it lets go');
  const pk = await hear((await build('let o = osc258(r, "258")\nlet f = functions281(r, "281 FUNCTIONS")\nlet g = gates292(r, "292")\nset("281functions.f4", "rise", 0.3)\npatch(o.outa, g.in1)\npatch(f.peak4, g.cv1)\npatch(g.out1, r.out)')).song, { secs: 1 });
  ok(rms(pk, 0.02, 0.2) < 1e-3 * rms(pk, 0.32, 0.4) && rms(pk, 0.32, 0.4) > 0, '281 PEAK 4 a pulse as it reaches the top (0.3 s), striking a gate there');
}

// ---- 280 envelope: a short pulse held SUSTAIN seconds at the top
{
  const b = await build(asPitch('let k = keys218(r, "218")\nlet e = envelope280(r, "280 ENVELOPE", 0.01, 0.3, 0.2)\npatch(k.pulse, e.trig)', 'e.out'));
  ok(knobs(b, '280 ENVELOPE').join(' ') === 'SUSTAIN ATTACK DECAY' || ['ATTACK', 'SUSTAIN', 'DECAY'].every(k => knobs(b, '280 ENVELOPE').includes(k)), '280: ATTACK, SUSTAIN, DECAY');
  const x = await hear(b.song, { secs: 1 }), o = (/** @type {number} */ a, /** @type {number} */ c) => octaves(ups(x, a, c), 110);
  ok(near(o(0.05, 0.25), 1, 0.03) && o(0.4, 0.45) < 0.8 && near(o(0.6, 0.9), 0, 0.03), '280 fired by the 218\'s 4 ms PULSE: at the top for 0.3 s, then down over 0.2 s (' + [o(0.05, 0.25), o(0.4, 0.45), o(0.6, 0.9)].map(v => v.toFixed(2)).join(' ') + ')');
}

// ---- 208 pulser and envelope
{
  const b = await build(asPitch('let p = pulser208(r, "208 PULSER", 0.2)', 'p.pulse'));
  const x = await hear(b.song, { note: 93, secs: 1.1 }), t = track(x, 0, 1.1, 0.002, 0.004).map(f => octaves(f, 1760));
  /** @type {number[]} */ const starts = []; t.forEach((v, i) => { if (i > 0 && v > 0.5 && Number(t[i - 1]) <= 0.5) starts.push(i * 0.002); });
  ok(starts.length === 5 && near(Number(starts[0]), 0.18, 0.004) && starts.slice(1).every((v, i) => near(v - Number(starts[i]), 0.2, 0.004)), '208 PULSER at 0.2 s: a pulse at the end of each period, every 0.2 s (' + starts.map(v => v.toFixed(3)).join(' ') + ')');
  const e = await hear((await build(asPitch('let e = envelope208(r, "208 ENVELOPE", 0.02, 0.2)', 'e.out'))).song, { secs: 0.6 });
  ok(near(octaves(ups(e, 0.015, 0.03), 110), 1, 0.15) && near(octaves(ups(e, 0.35, 0.55), 110), 0, 0.03), '208 ENVELOPE: up over 0.02 s, down over 0.2 s, fired by the key');
}

// ---- 266 source of uncertainty: each voltage 0 to 1, the quantised one on its STATES levels
{
  const u = 'let u = uncertainty266(r, "266 UNCERTAINTY")\nset("266uncertainty.clock", "hz", 8)';
  const b = await build(asPitch(u, 'u.stored'));
  ok(['PULSE IN', 'SAMPLE IN', 'NOISE', 'FLUCT 1', 'FLUCT 2', 'STORED', 'QUANTISED', 'HELD', 'PULSE OUT'].every(j => jacks(b, '266 UNCERTAINTY').includes(j)) && ['RATE 1', 'RATE 2', 'CLOCK', 'SPREAD', 'STATES'].every(k => knobs(b, '266 UNCERTAINTY').includes(k)), '266: its jacks and knobs: ' + jacks(b, '266 UNCERTAINTY') + ' / ' + knobs(b, '266 UNCERTAINTY'));
  for (const out of ['fluct1', 'fluct2', 'stored', 'quantised', 'held']) {
    const x = await hear((out === 'stored' ? b : await build(asPitch(u, 'u.' + out))).song, { note: 69, secs: 3 });
    const t = track(x, 0.02, 3, 0.125, 0.09).map(f => octaves(f, 440)), lo = Math.min(...t), hi = Math.max(...t);
    ok(lo > -0.02 && hi < 1.02 && hi - lo > 0.2, '266 ' + out.toUpperCase() + ': within 0 and 1 for 3 s, and moving (' + lo.toFixed(2) + ' to ' + hi.toFixed(2) + ')');
    if (out === 'quantised') ok(t.every(v => [0, 1 / 3, 2 / 3, 1].some(q => near(v, q, 0.02))) && new Set(t.map(v => Math.round(v * 3))).size >= 3, '266 QUANTISED at STATES 4: only 0, 1/3, 2/3 and 1 (' + t.map(v => v.toFixed(2)).join(' ') + ')');
    if (out === 'stored') ok(new Set(t.map(v => v.toFixed(2))).size >= 12, '266 STORED: a new level at each of its CLOCK\'s pulses');
  }
  const narrow = await hear((await build(asPitch(u + '\nset("266uncertainty.spread", "x", 0.2)', 'u.stored'))).song, { note: 69, secs: 3 });
  const tn = track(narrow, 0.02, 3, 0.125, 0.09).map(f => octaves(f, 440));
  ok(Math.min(...tn) > 0.38 && Math.max(...tn) < 0.62, '266 SPREAD 0.2: stored levels kept near the middle (' + Math.min(...tn).toFixed(2) + ' to ' + Math.max(...tn).toFixed(2) + ')');
}

// ---- 218 touch keys: PRESSURE how hard, GATE while held
{
  const x = await hear((await build(asPitch('let k = keys218(r, "218 TOUCH KEYS")', 'k.pressure'), 2000)).song, { secs: 1, off: 0.5 });
  ok(near(octaves(ups(x, 0.1, 0.45), 110), 100 / 127, 0.03) && near(octaves(ups(x, 0.6, 0.95), 110), 0, 0.03), '218 PRESSURE: the key struck at 100, held while it is down (' + octaves(ups(x, 0.1, 0.45), 110).toFixed(3) + ')');
}

// ---- 245, 246 and 208 sequential voltage sources: a stage a pulse, round again, RESET and STAGES
{
  const tune = [0, 1, 0.5, 0.25, 0.75];
  const seq = (extra = '') => asPitch('let p = pulser208(r, "208 PULSER", 0.25)\nlet s = seq245(r, "245 SEQUENCER")\n' + tune.map((v, k) => 'set("245sequencer.a' + (k + 1) + '", "amt", ' + v + ')').join('\n') + '\npatch(p.pulse, s.pulsein)\n' + extra, 's.rowa');
  const b = await build(seq());
  ok(['PULSE IN', 'RESET', 'ROW A', 'ROW B', 'ROW C', 'STAGE 1', 'STAGE 5', 'PULSE OUT'].every(j => jacks(b, '245 SEQUENCER').includes(j)) && knobs(b, '245 SEQUENCER').filter(k => /^[ABC][1-5]$/.test(k)).length === 15 && knobs(b, '245 SEQUENCER').includes('STAGES'), '245: three rows of five, STAGES, its jacks: ' + jacks(b, '245 SEQUENCER') + ' / ' + knobs(b, '245 SEQUENCER'));
  ok(has(b, '208 PULSER PULSE INTO 245 SEQUENCER PULSE IN'), 'the pulser cabled to PULSE IN');
  const x = await hear(b.song, { note: 69, secs: 2.6 }), step = (/** @type {number} */ k) => octaves(ups(x, k * 0.25 + 0.01, k * 0.25 + 0.17), 440);
  const want = [...tune, ...tune];
  ok(want.every((v, k) => near(step(k), v, 0.02)), '245 moved on by a pulse each 0.25 s: row A stage by stage, round again (' + want.map((_v, k) => step(k).toFixed(2)).join(' ') + ')');
  const three = await hear((await build(seq('set("245sequencer.stages", "v", 3)'))).song, { note: 69, secs: 1.6 }), s3 = (/** @type {number} */ k) => octaves(ups(three, k * 0.25 + 0.01, k * 0.25 + 0.17), 440);
  ok([0, 1, 0.5, 0, 1, 0.5].every((v, k) => near(s3(k), v, 0.02)), '245 at STAGES 3: the first three, round again (' + [0, 1, 2, 3, 4, 5].map(k => s3(k).toFixed(2)).join(' ') + ')');
  const rs = await hear((await build(seq('let f = functions281(r, "281")\nset("281.f1", "rise", 0.65)\npatch(f.peak1, s.reset)'))).song, { note: 69, secs: 1.6 });
  const r3 = [0.64, 0.75, 1.0].map(t => octaves(ups(rs, t, t + 0.08), 440));
  ok(near(octaves(ups(rs, 0.5, 0.6), 440), 0.5, 0.02) && near(found(r3[0]), 0, 0.02) && near(found(r3[1]), 1, 0.02) && near(found(r3[2]), 0.5, 0.02), '245 RESET, a 281\'s PEAK at 0.62 s: from stage 3 back to stage 1 there, then on to 2 and 3 (' + r3.map(v => v.toFixed(2)).join(' ') + ')');
  const st = await hear((await build('let o = osc258(r, "258")\nlet p = pulser208(r, "208 PULSER", 0.25)\nlet s = seq245(r, "245 SEQUENCER")\nlet g = gates292(r, "292")\nset("292.lpg1", "mode", 1)\nset("292.lpg1", "fall", 5)\npatch(p.pulse, s.pulsein)\npatch(o.outa, g.in1)\npatch(s.stages[2], g.cv1)\npatch(g.out1, r.out)')).song, { secs: 1.6 });
  ok(rms(st, 0.02, 0.45) < 1e-3 * rms(st, 0.55, 0.65) && rms(st, 0.8, 1.2) < 1e-3 * rms(st, 0.55, 0.65), '245 STAGE 3: a gate while the third stage plays, 0.48 to 0.73 s');
  // the 246: sixteen stages, a sixteenth of an octave apart, at 8 a second
  const b6 = await build(asPitch('let p = pulser208(r, "208 PULSER", 0.125)\nlet s = seq246(r, "246 SEQUENCER")\n' + [...Array(16).keys()].map(k => 'set("246sequencer.a' + (k + 1) + '", "amt", ' + k / 16 + ')').join('\n') + '\npatch(p.pulse, s.pulsein)', 's.rowa'));
  ok(knobs(b6, '246 SEQUENCER').filter(k => /^[AB]\d+$/.test(k)).length === 32 && jacks(b6, '246 SEQUENCER').includes('STAGE 16'), '246: two rows of sixteen');
  const y = await hear(b6.song, { note: 81, secs: 2.3 }), s6 = (/** @type {number} */ k) => octaves(ups(y, k * 0.125 + 0.01, k * 0.125 + 0.1), 880);
  ok([...Array(18).keys()].every(k => near(s6(k), (k % 16) / 16, 0.012)), '246: all sixteen stages in turn, then the first again (' + [...Array(18).keys()].map(k => (s6(k) * 16).toFixed(1)).join(' ') + ' sixteenths)');
  ok(b6.d.wave.code.length + 0 > 0, '246 patched: ' + b6.d.wave.code.length + ' instructions, ' + b6.d.cost + ' cycles');
  const e8 = await hear((await build(asPitch('let p = pulser208(r, "208 PULSER", 0.25)\nlet s = seq208(r, "208 SEQUENCER")\nset("208sequencer.b2", "amt", 1)\npatch(p.pulse, s.pulsein)', 's.rowb'))).song, { note: 69, secs: 0.8 });
  ok(near(octaves(ups(e8, 0.01, 0.17), 440), 0, 0.02) && near(octaves(ups(e8, 0.26, 0.42), 440), 1, 0.02), '208 SEQUENCER: row B, stage 2 an octave up');
}

// ---- 285 frequency shifter: every partial moved by SHIFT Hz, up and down; the balanced modulator's two sidebands
{
  const sh = (/** @type {string} */ out) => 'let o = osc258(r, "258")\nlet f = shifter285(r, "285 SHIFTER")\npatch(o.outa, f.input)\npatch(f.' + out + ', r.out)';
  const b = await build(sh('up'));
  ok(['IN', 'SHIFT CV', 'CARRIER', 'UP', 'DOWN', 'PRODUCT'].every(j => jacks(b, '285 SHIFTER').includes(j)), '285: its jacks');
  const up = await hear(b.song, { note: 69 }), down = await hear((await build(sh('down'))).song, { note: 69 }), x = await hear((await build(sh('out'))).song, { note: 69 });
  const r = (/** @type {Float32Array} */ y, /** @type {number} */ hz) => level(y, hz, 0.2, 1);
  ok(r(up, 540) > 20 * r(up, 340) && r(up, 540) > 20 * r(up, 440), '285 UP, SHIFT 100: 440 Hz moved to 540 (340 ' + (r(up, 340) / r(up, 540)).toFixed(3) + ', 440 ' + (r(up, 440) / r(up, 540)).toFixed(3) + ' of it)');
  ok(r(down, 340) > 20 * r(down, 540) && r(down, 340) > 20 * r(down, 440), '285 DOWN: to 340 (540 ' + (r(down, 540) / r(down, 340)).toFixed(3) + ' of it)');
  ok(r(x, 340) > 0.5 * r(x, 540) && r(x, 540) > 0.5 * r(x, 340) && r(x, 440) < 0.05 * r(x, 540), '285 PRODUCT: both sidebands, the key gone');
  const far = await hear((await build(sh('up') + '\nlet k = keys218(r, "218")\nset("218.pitch", "v", 0.4)\npatch(k.pitch, f.shift)')).song, { note: 69 });
  ok(r(far, 740) > 20 * r(far, 540), '285 SHIFT CV 0.4: 200 Hz more');
}

// ---- 291 filter: its band where FREQUENCY says, moved by FREQ CV in octaves
{
  const f = (/** @type {string} */ out, extra = '') => 'let o = osc258(r, "258")\nset("258.shapea", "b", 1)\nlet f = filter291(r, "291 FILTER")\nset("291filter.q", "b", 0.9)\npatch(o.outa, f.input)\npatch(f.' + out + ', r.out)\n' + extra;
  const b = await build(f('band'));
  ok(['IN', 'FREQ CV', 'Q CV', 'BAND', 'LOW', 'HIGH'].every(j => jacks(b, '291 FILTER').includes(j)) && ['FREQUENCY', 'Q'].every(k => knobs(b, '291 FILTER').includes(k)), '291: its jacks and knobs');
  const band = await hear(b.song), r = (/** @type {Float32Array} */ y, /** @type {number} */ k) => level(y, 110 * k, 0.2, 1) / level(y, 110, 0.2, 1);
  ok(r(band, 7) > 1, '291 BAND at 800 Hz: the 7th harmonic (770 Hz) over the 1st (' + r(band, 7).toFixed(2) + '; a saw\'s 0.14)');
  const low = await hear((await build(f('low', 'set("291filter.q", "b", 0.5)'))).song), high = await hear((await build(f('high', 'set("291filter.q", "b", 0.5)'))).song);
  ok(r(low, 32) < 0.2 / 32 && r(high, 32) > 10 / 32, '291 LOW and HIGH at Q 0.5: the 32nd harmonic against the 1st, a saw\'s ratio times ' + (r(low, 32) * 32).toFixed(3) + ' and ' + (r(high, 32) * 32).toFixed(1));
  const moved = await hear((await build(f('band', 'set("291filter.hz", "hz", 400)\nlet k = keys218(r, "218")\nset("218.pitch", "v", 1)\npatch(k.pitch, f.freq)'))).song);
  ok(r(moved, 7) > 1 && r(moved, 7) > 0.5 * r(band, 7), '291 at 400 Hz with 1 in FREQ CV: the band an octave up, at 800 again');
}

// ---- 296 spectral processor: sixteen bands fixed in Hz, ODD and EVEN, a follower each
{
  const two = 'let o = osc258(r, "258")\nset("258.freqb", "v", 0.25)\nlet x = mixer207(r, "207")\nlet p = spectral296(r, "296 SPECTRAL")\npatch(o.outa, x.in1)\npatch(o.outb, x.in2)\npatch(x.out, p.input)\n';
  const b = await build(two + 'patch(p.even, r.out)');
  ok(jacks(b, '296 SPECTRAL').filter(j => /^(CV|ENV) \d+$/.test(j)).length === 32 && ['IN', 'OUT', 'ODD', 'EVEN'].every(j => jacks(b, '296 SPECTRAL').includes(j)) && knobs(b, '296 SPECTRAL').length === 16, '296: sixteen bands, a LEVEL, a CV and an ENV each');
  // the key B5 (988 Hz, band 8 at 1 kHz, even) and a quarter of it (247 Hz, band 3 at 250, odd)
  const even = await hear(b.song, { note: 83 }), odd = await hear((await build(two + 'patch(p.odd, r.out)')).song, { note: 83 });
  const ratio = (/** @type {Float32Array} */ y) => level(y, 987.8, 0.2, 1) / level(y, 246.9, 0.2, 1);
  ok(ratio(even) > 3 && ratio(odd) < 0.5 && ratio(even) > 10 * ratio(odd), '296 EVEN keeps band 8 over band 3, ODD the other way, the neighbours overlapping (' + ratio(even).toFixed(1) + ', ' + ratio(odd).toFixed(3) + ')');
  const shut = await hear((await build(two + 'set("296spectral.lvl8", "amt", 0)\npatch(p.out, r.out)')).song, { note: 83 });
  const all = await hear((await build(two + 'patch(p.out, r.out)')).song, { note: 83 });
  ok(ratio(shut) < 0.25 * ratio(all), '296 LEVEL 8 at 0: the 988 Hz falls in OUT to what its neighbours pass (' + ratio(all).toFixed(2) + ' to ' + ratio(shut).toFixed(2) + ')');
  const env = (/** @type {number} */ n) => asPitch(two + 'set("258.freqb", "v", 0.001)', 'p.env[' + (n - 1) + ']');
  const e8 = octaves(ups(await hear((await build(env(8))).song, { note: 83 }), 0.2, 1), 987.8), e3 = octaves(ups(await hear((await build(env(3))).song, { note: 83 }), 0.2, 1), 987.8);
  ok(e8 > 0.1 && e8 > 5 * Math.abs(e3), '296 ENV 8 follows the tone in its band, ENV 3 has none (' + e8.toFixed(3) + ', ' + e3.toFixed(3) + ' octaves)');
}

// ---- 257 voltage processor and 256 control voltage mixer (heard as pitches)
{
  const v = 'let k = keys218(r, "218")\nset("218.pitch", "v", 0.5)\nlet p = processor257(r, "257 PROCESSOR")\nset("257processor.off1", "v", 0.25)\npatch(k.pitch, p.in1a)\n';
  const b = await build(asPitch(v, 'p.out1'));
  ok(['IN 1A', 'IN 1B', 'IN 2A', 'IN 2B', 'OUT 1', 'INV 1', 'OUT 2', 'INV 2'].every(j => jacks(b, '257 PROCESSOR').includes(j)) && ['SCALE 1A', 'OFFSET 1', 'RISE 1', 'FALL 1'].every(k => knobs(b, '257 PROCESSOR').includes(k)), '257: its jacks and knobs');
  ok(near(octaves(ups(await hear(b.song), 0.2, 1), 110), 0.75, 0.02), '257 OUT 1: 0.5 in and 0.25 OFFSET, 0.75');
  ok(near(octaves(ups(await hear((await build(asPitch(v, 'p.inv1'))).song), 0.2, 1), 110), 0.25, 0.02), '257 INV 1: 1 less it, 0.25');
  ok(near(octaves(ups(await hear((await build(asPitch(v + 'set("257processor.a1", "amt", -1)\nset("257processor.off1", "v", 1)', 'p.out1'))).song), 0.2, 1), 110), 0.5, 0.02), '257 SCALE 1A at -1: turned over, 1 less 0.5');
  const lag = await hear((await build(asPitch(v + 'set("257processor.lag1", "up", 1)', 'p.out1'))).song, { secs: 1.2 });
  ok(near(octaves(ups(lag, 0.35, 0.4), 110), 0.375, 0.04) && near(octaves(ups(lag, 0.9, 1.1), 110), 0.75, 0.02), '257 RISE 1 at 1 s a unit: up to 0.75 over 0.75 s');
  const m = await build(asPitch('let k = keys218(r, "218")\nset("218.pitch", "v", 0.5)\nlet x = cvmixer256(r, "256 CV MIXER")\nset("256cvmixer.g2", "amt", 0.5)\nset("256cvmixer.off", "v", 0.125)\npatch(k.pitch, x.in1)\npatch(k.pitch, x.in2)', 'x.out'));
  ok(near(octaves(ups(await hear(m.song), 0.2, 1), 110), 0.875, 0.02), '256: 0.5 at 1, 0.5 at 0.5 and 0.125, 0.875');
}

// ---- 277 delay and 207 mixer: their tails the track's inserts
{
  const d = await build('let o = osc258(r, "258")\nlet d = delay277(r, "277 DELAY")\npatch(o.outa, d.input)\npatch(d.out, r.out)');
  ok(M.song.tracks[1].inserts.some(i => i.type === 'DELAYLAB') && rms(await hear(d.song), 0.2, 1) > 0, '277: the DELAYLAB insert on the rack\'s track, heard');
  const x = await build('let o = osc258(r, "258")\nlet x = mixer207(r, "207 MIXER")\npatch(o.outa, x.in1)\npatch(o.outb, x.in4)\npatch(x.out, r.out)');
  const y = await hear(x.song);
  ok(M.song.tracks[1].inserts.some(i => i.type === 'VERBLAB') && level(y, 110, 0.2, 1) > 0.3 * level(y, 165, 0.2, 1) && level(y, 165, 0.2, 1) > 0.3 * level(y, 110, 0.2, 1), '207: IN 1 and IN 4 mixed, the VERBLAB insert on the track');
}

{
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const result = await A.splRun(readFileSync(new URL('ui/spl/racks/west-cabinet-bell.spl', root), 'utf8'));
  ok(result.ok, 'West cabinet bell runs');
  assert.deepEqual(M.song.tracks[2].inserts.map(i => i.type), ['VERBLAB'], 'norepeats leaves only the 207');
}

// ---- the racks, from an empty machine as their files say
for (const [file, title, least, beat] of /** @type {const} */ ([['west-200', 'WEST 200', 16, 0.2], ['west-208', 'WEST 208', 8, 0.18]])) {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun(readFileSync(new URL('ui/spl/racks/' + file + '.spl', root), 'utf8')); H.frames(1);
  ok(r.ok, file + '.spl ' + (r.ok ? 'runs' : 'line ' + r.line + ': ' + r.error));
  const d = found(M.song.micro.at(-1)), R = A.rackOf(d.graph, 'VOICE'), t = M.song.tracks[2];
  ok(d.name === title && !d.error && R.modules.length - 3 >= least, title + ': ' + (R.modules.length - 3) + ' modules besides KEYS, PANEL and OUT');
  ok(d.wave.code.length <= MC.MAXLIVE && t.patch.ops[0].live === 1, title + ' LIVE: ' + d.wave.code.length + ' instructions, ' + d.cost + ' cycles of ' + MC.CAPACITY);
  ok(world.S88Schema.validate(M.song).length === 0, title + ': the song valid');
  // (for this every stage alike, the first gate quick and the second voice silent: strikes stand apart)
  const even = readFileSync(new URL('ui/spl/racks/' + file + '.spl', root), 'utf8')
    .replace(/^let tune = .*$/m, 'let tune = [0, 0, 0, 0, 0]').replace(/^let fold = .*$/m, 'let fold = [0.3, 0.3, 0.3, 0.3, 0.3]')
    .replace('"208 ENVELOPE", 0.003, 0.25', '"208 ENVELOPE", 0.003, 0.06').replace('"fall", 350', '"fall", 40').replace('"207mixer.g2", "amt", 0.2', '"207mixer.g2", "amt", 0');
  if (file === 'west-208') { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const q = await A.splRun(even); H.frames(1); ok(q.ok, 'the same, its notes alike'); }
  // (heard on its own track: the song's track 2 moved to 1, where hear plays)
  const song = H.clone(M.song); song.tracks[1] = song.tracks[2];
  const x = await hear(song, { secs: 2.2, filed: true });
  // struck on each beat: the loudness, 10 ms at a time, less its slow swell (the 310 ms round it), most like itself one, two and three beats later
  /** @type {number[]} */ const raw = []; for (let s = 0.05; s + 0.01 <= 2.2; s += 0.01) raw.push(rms(x, s, s + 0.01));
  const env = raw.map((v, i) => { const near = raw.slice(Math.max(0, i - 15), i + 16); return v - near.reduce((a, b) => a + b, 0) / near.length; });
  let best = -Infinity, lag = 0;
  for (let l = 12; l <= 30; ++l) { let c = 0; for (const m of [l, 2 * l, 3 * l]) { let q = 0; for (let i = 0; i + m < env.length; ++i) q += Number(found(env[i])) * found(env[i + m]); c += q / (env.length - m); } if (c > best) { best = c; lag = l * 0.01; } }
  ok(rms(x, 0.2, 2.2) > 1e-3 && near(lag, beat, 0.011), title + ' heard, struck every ' + beat + ' s (its loudness repeats every ' + lag.toFixed(3) + ' s)');
}

// ---- MODULAR offers the racks, ADD MODULE the modules
{
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  ok(['west-200', 'west-208'].every(id => A.modularRacks().some(q => q.id === id)), 'MODULAR offers WEST 200 and WEST 208');
  world.S88Host.go('sound'); H.V.selectTrack(1);
  await C.exec('op.modular', { k: 1, name: 'west-208' }); H.frames(1);
  ok(M.song.tracks[1].patch.ops[1].type === 'TABLE' && M.song.tracks[1].patch.ops[1].live && found(M.song.micro.at(-1)).name === 'WEST 208', 'op.modular puts WEST 208 on operator B, LIVE');
  const mods = A.modularModules().filter(q => q.lib.startsWith('west200'));
  ok(mods.length >= 21 && mods.every(q => /^WEST \d{3} /.test(q.title)), 'ADD MODULE offers the ' + mods.length + ' WEST 200 modules');
  await C.exec('op.rack', { k: 1 });
  for (const q of mods) {
    await C.exec('design.module', { lib: q.lib, fn: q.fn }); H.frames(1);
    ok(!A.designProg(M.song).error && A.rackOf(A.designProg(M.song).graph, 'VOICE').modules.some(x => x.name === q.title && x.face && x.face.startsWith('west')), 'ADD MODULE ' + q.title + ': in the rack, cream, and it compiles');
  }
}

console.log('west 200 modules: ' + passed + ' checks passed');
process.exit(0);
