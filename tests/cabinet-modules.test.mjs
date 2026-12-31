// THE CABINET MODULES (ui/spl/libraries/modular/cabinet*.spl): each built in a rack from an empty machine as a rack file
// builds it (SPL, use "cabinet"), patched, compiled into a voice design that runs LIVE, and heard through the browser's
// engine (ui/s88engine.wasm) holding a note: the oscillators at their pitch, a high pass taking the lows away, the
// coupler making a band and a notch, the fixed filters staying put while the key moves, the amplifier's two curves, the
// envelope and the trigger delay in time, the sequencer stepping, skipping and starting over, the switch chaining the
// rows to 24, and the whole cabinet (ui/spl/racks/cabinet-55.spl).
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
const ok = (/** @type {unknown} */ cond, /** @type {string} */ what) => { assert(cond, what); ++passed; };

// a rack made of BODY's lines from an empty machine, played on track 1; its design, graph and song
const build = async (/** @type {string} */ body, hold = 600) => {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun('use "cabinet"\ntrack.select track=1\nlet r = rack("T")\nstyle(r, "east")\n' + body + '\nplay(r, ' + hold + ')\n'); H.frames(1);
  assert(r.ok, 'line ' + r.line + ': ' + r.error + '\n' + body);
  const d = found(M.song.micro.at(-1));
  assert(d && d.tool === 'VOICE' && !d.error && d.wave, 'a voice design that compiles: ' + (d && d.error));
  assert(d.wave.code.length <= MC.MAXLIVE, 'short enough to run LIVE: ' + d.wave.code.length);
  assert(M.song.tracks[1].patch.ops[0].live === 1, 'operator A plays it LIVE');
  return { d, g: d.graph, song: H.clone(M.song), say: A.rackSay(d.graph, 'VOICE'), mods: A.rackOf(d.graph, 'VOICE').modules };
};
// the engine holding NOTE on track 1 for SECS (let go at OFF seconds), the left channel
const hear = async (/** @type {unknown} */ song, { note = 45, secs = 1, off = -1 } = {}) => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, 128);
  const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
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
const at = (/** @type {number} */ s) => Math.round(s * SR);
const rms = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b) => { let s = 0; for (let i = at(a); i < at(b); ++i) s += Number(x[i]) * Number(x[i]); return Math.sqrt(s / (at(b) - at(a))); };
const ups = (/** @type {Float32Array} */ x, /** @type {number} */ a, /** @type {number} */ b) => { let n = 0; for (let i = at(a) + 1; i < at(b); ++i) if (Number(x[i - 1]) <= 0 && Number(x[i]) > 0) ++n; return n / (b - a); };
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

// ---- 921 VCO: at RANGE times the key, its four waves, FREQ in octaves, SYNC, LIN FM and WIDTH
{
  const b = await build('let o = vco921(r, "921 VCO", 1)\npatch(o.saw, r.out)');
  ok(b.mods.some(m => m.name === '921 VCO' && ['FREQ 1', 'FREQ 2', 'LIN FM', 'SYNC', 'WIDTH', 'SINE', 'TRIANGLE', 'SAWTOOTH', 'PULSE'].every(j => m.jacks.some(q => q.name === j))), '921 VCO: its jacks, as its panel names them');
  const x = await hear(b.song);
  ok(near(ups(x, 0.2, 1), 110, 2), '921 VCO at RANGE 1 plays the key (A2, 110 Hz): ' + ups(x, 0.2, 1));
  const up = await build('let o = vco921(r, "921 VCO", 2)\nlet k = keyboard951(r, "951 KEYBOARD")\nset("951keyboard.pitch", "v", 1)\npatch(k.pitch, o.freq1)\npatch(o.saw, r.out)');
  ok(has(up, '951 KEYBOARD PITCH INTO 921 VCO FREQ 1'), 'the keyboard cabled to FREQ 1');
  ok(near(ups(await hear(up.song), 0.2, 1), 440, 3), 'RANGE 2 and an octave into FREQ 1 from the 951\'s TRANSPOSE: two octaves up');
  for (const w of ['sine', 'tri', 'pulse']) {
    const bw = await build('let o = vco921(r, "921 VCO", 1)\npatch(o.' + w + ', r.out)'), y = await hear(bw.song);
    ok(near(level(y, 110, 0.2, 1), level(x, 110, 0.2, 1), level(x, 110, 0.2, 1)) && near(ups(y, 0.2, 1), 110, 3), '921 VCO ' + w.toUpperCase() + ' at the key too');
    if (w === 'sine') ok(level(y, 330, 0.2, 1) < 0.1 * level(y, 110, 0.2, 1), 'its sine nearly pure: the third harmonic ' + (level(y, 330, 0.2, 1) / level(y, 110, 0.2, 1)).toFixed(3) + ' of the first');
  }
  // hard sync: a 921 a fifth up synced to one at the key repeats at the key's period
  const s = await build('let m = vco921(r, "MASTER", 1)\nlet o = vco921(r, "SLAVE", 1.5)\npatch(m.saw, o.sync)\npatch(o.saw, r.out)');
  const ys = await hear(s.song), free = await hear((await build('let o = vco921(r, "SLAVE", 1.5)\npatch(o.saw, r.out)')).song);
  ok(level(ys, 110, 0.2, 1) > 5 * level(free, 110, 0.2, 1), 'SYNC: a fifth up, synced to the key, sounds at the key\'s pitch (' + level(ys, 110, 0.2, 1).toFixed(3) + ' against ' + level(free, 110, 0.2, 1).toFixed(4) + ' unsynced)');
  // linear FM: a modulator at the key into LIN FM makes sidebands where there were none (the sine's second harmonic)
  const fm = await build('let m = vco921(r, "MOD", 1)\nlet o = vco921(r, "CARRIER", 1)\npatch(m.sine, o.linfm)\npatch(o.sine, r.out)');
  const yf = await hear(fm.song), pure = await hear((await build('let o = vco921(r, "CARRIER", 1)\npatch(o.sine, r.out)')).song);
  ok(level(yf, 220, 0.2, 1) > 0.15 * level(yf, 110, 0.2, 1) && level(pure, 220, 0.2, 1) < 0.03 * level(pure, 110, 0.2, 1), 'LIN FM: through-zero sidebands at twice the key (' + (level(yf, 220, 0.2, 1) / level(yf, 110, 0.2, 1)).toFixed(3) + ' of the first)');
  // width: the rectangular wave's average moves with WIDTH CV
  const pw = await build('let o = vco921(r, "921 VCO", 1)\nlet k = keyboard951(r, "951 KEYBOARD")\nset("951keyboard.pitch", "v", 0.35)\npatch(k.pitch, o.width)\npatch(o.pulse, r.out)');
  const yw = await hear(pw.song), sq = await hear((await build('let o = vco921(r, "921 VCO", 1)\npatch(o.pulse, r.out)')).song);
  ok(level(yw, 220, 0.2, 1) > 0.3 * level(yw, 110, 0.2, 1) && level(sq, 220, 0.2, 1) < 0.05 * level(sq, 110, 0.2, 1), 'WIDTH: at 0.85 the pulse has its even harmonics, the square none');
}

// ---- 921A driver and 921B bank: one pitch and one width for every oscillator of the bank
{
  const b = await build('let d = driver921a(r, "921A DRIVER")\nlet a = bank921b(r, "921B 1", d, 1)\nlet c = bank921b(r, "921B 2", d, 2)\nlet x = mixercp3(r, "CP3 MIXER")\npatch(a.saw, x.in1)\npatch(c.saw, x.in2)\npatch(x.out, r.out)');
  ok(['921A DRIVER FREQ OUT INTO 921B 1 FREQ IN', '921A DRIVER WIDTH OUT INTO 921B 2 WIDTH IN'].every(c => has(b, c)), 'each 921B cabled to its driver: ' + b.say.join('; '));
  const x = await hear(b.song);
  ok(level(x, 110, 0.2, 1) > 0.05 && level(x, 220, 0.2, 1) > 0.05, 'the bank: the key and an octave up');
  const s2 = H.clone(b.song), drv = found(s2.micro.at(-1)).graph.nodes.find(n => n.id === '921adriver.freq'); assert(drv); drv.p.v = 1;
  // (the design's knob turned: compiled again as the page does)
  const g = found(s2.micro.at(-1)); const c = MC.compile(g.graph, g.name); g.wave = Object.assign({}, g.wave, { code: c.prog.code, init: c.prog.init });
  const y = await hear(s2);
  ok(level(y, 110, 0.2, 1) < 0.1 * level(x, 110, 0.2, 1) && level(y, 440, 0.2, 1) > 0.05, 'the driver\'s FREQUENCY an octave up moves the whole bank: nothing left at the key, the upper one at 440');
}

// ---- 901 LFO: real Hz, the same at every key
{
  const b = await build('let l = lfo901(r, "901 LFO", 4)\npatch(l.tri, r.out)');
  const lo = await hear(b.song, { note: 33, secs: 2 }), hi = await hear(b.song, { note: 69, secs: 2 });
  ok(near(ups(lo, 0.25, 2), 4, 1) && near(ups(hi, 0.25, 2), 4, 1), '901 LFO at 4 Hz at A1 and at A4: ' + ups(lo, 0.25, 2).toFixed(2) + ', ' + ups(hi, 0.25, 2).toFixed(2));
}

// ---- 903A noise: white, and pink darker
{
  const w = await hear((await build('let n = noise903a(r, "903A NOISE")\npatch(n.white, r.out)')).song);
  const p = await hear((await build('let n = noise903a(r, "903A NOISE")\npatch(n.pink, r.out)')).song);
  const band = (/** @type {Float32Array} */ x, /** @type {number} */ f) => [0.8, 0.9, 1, 1.1, 1.25].reduce((s, k) => s + level(x, f * k, 0.1, 1) ** 2, 0);
  const tw = band(w, 4000) / band(w, 250), tp = band(p, 4000) / band(p, 250);
  ok(rms(w, 0.1, 1) > 0.01 && rms(p, 0.1, 1) > 0.005, '903A: white and pink both heard: ' + rms(w, 0.1, 1).toFixed(3) + ', ' + rms(p, 0.1, 1).toFixed(3));
  ok(tw > 0.3 && tp < tw * 0.25, 'pink: four octaves up, far less of it than of white (' + tp.toFixed(3) + ' against ' + tw.toFixed(3) + ')');
}

// ---- 904B high pass: the lows taken away; 904A low pass: the highs
{
  const dry = await hear((await build('let o = vco921(r, "921 VCO", 1)\npatch(o.saw, r.out)')).song, { note: 33 });
  const hp = await build('let o = vco921(r, "921 VCO", 1)\nlet f = highpass904b(r, "904B HIGH PASS")\nset("904bhighpass.cut", "b", 8)\npatch(o.saw, f.input)\npatch(f.out, r.out)');
  const y = await hear(hp.song, { note: 33 });
  ok(level(y, 55, 0.2, 1) < 0.01 * level(dry, 55, 0.2, 1) && level(y, 55 * 16, 0.2, 1) > 0.7 * level(dry, 55 * 16, 0.2, 1), '904B at the 8th harmonic: the fundamental down ' + (20 * Math.log10(level(y, 55, 0.2, 1) / level(dry, 55, 0.2, 1))).toFixed(1) + ' dB, the 16th kept');
  const lp = await build('let o = vco921(r, "921 VCO", 1)\nlet f = lowpass904a(r, "904A LOW PASS")\nset("904alowpass.cut", "b", 2)\nset("904alowpass.ladder", "res", 0)\npatch(o.saw, f.input)\npatch(f.out, r.out)');
  const z = await hear(lp.song, { note: 33 });
  ok(level(z, 55 * 16, 0.2, 1) < 0.01 * level(dry, 55 * 16, 0.2, 1) && level(z, 55, 0.2, 1) > 0.5 * level(dry, 55, 0.2, 1), '904A at the 2nd harmonic: the 16th gone, the fundamental kept');
  // the CV moves it
  const cv = await build('let o = vco921(r, "921 VCO", 1)\nlet f = highpass904b(r, "904B HIGH PASS")\nlet k = keyboard951(r, "951 KEYBOARD")\nset("951keyboard.pitch", "v", 1)\npatch(k.pitch, f.cv)\npatch(o.saw, f.input)\npatch(f.out, r.out)');
  const yc = await hear(cv.song, { note: 33 });
  ok(level(yc, 55 * 4, 0.2, 1) < 0.2 * level(dry, 55 * 4, 0.2, 1), '904B: 1 into CV moves its cutoff up CV AMT harmonics (the 4th now cut)');
}

// ---- 904C coupler: the pair a band pass, and a notch
{
  const dry = await hear((await build('let o = vco921(r, "921 VCO", 1)\npatch(o.saw, r.out)')).song, { note: 33 });
  const pair = (/** @type {number} */ mode) => 'let o = vco921(r, "921 VCO", 1)\nlet lp = lowpass904a(r, "904A LOW PASS")\nlet hp = highpass904b(r, "904B HIGH PASS")\nlet c = coupler904c(r, "904C COUPLER", lp, hp, ' + mode + ')\nset("904alowpass.ladder", "res", 0)\nset("904alowpass.ladder", "drive", 0.3)\nset("904ccoupler.freq", "v", 8)\nset("904ccoupler.bw", "v", 2)\npatch(o.saw, c.input)\npatch(c.out, r.out)';
  const bp = await build(pair(0));
  ok(['904C COUPLER SEND INTO 904B HIGH PASS IN', '904B HIGH PASS OUT INTO 904A LOW PASS IN', '904A LOW PASS OUT INTO 904C COUPLER RETURN', '904C COUPLER UPPER INTO 904A LOW PASS CV 3', '904C COUPLER LOWER INTO 904B HIGH PASS CV 2'].every(c => has(bp, c)), 'the coupler cabled to the pair in series: ' + bp.say.join('; '));
  const y = await hear(bp.song, { note: 33 }), gain = (/** @type {number} */ h) => level(y, 55 * h, 0.2, 1) / level(dry, 55 * h, 0.2, 1);
  ok(gain(8) > 10 * gain(1) && gain(8) > 5 * gain(23) && gain(8) > 2 * gain(32), 'band pass round the 8th harmonic: the 8th ' + gain(8).toFixed(2) + ', the 1st ' + gain(1).toFixed(4) + ', the 23rd ' + gain(23).toFixed(3) + ', the 32nd ' + gain(32).toFixed(3));
  const br = await build(pair(1));
  ok(has(br, '904B HIGH PASS OUT INTO 904C COUPLER RETURN 2') && has(br, '904C COUPLER SEND INTO 904A LOW PASS IN'), 'the notch: the pair side by side');
  const z = await hear(br.song, { note: 33 }), g2 = (/** @type {number} */ h) => level(z, 55 * h, 0.2, 1) / level(dry, 55 * h, 0.2, 1);
  ok(g2(8) < 0.3 * g2(1) && g2(8) < 0.2 * g2(32), 'band reject round the 8th harmonic: the 8th ' + g2(8).toFixed(3) + ', the 1st ' + g2(1).toFixed(2) + ', the 32nd ' + g2(32).toFixed(2));
}

// ---- 914 and 907: fixed bands, put in real Hz, where they are whatever the key
{
  const one = '1000';
  const b = await build('let n = noise903a(r, "903A NOISE")\nlet f = filterbank914(r, "914 FILTER BANK")\npatch(n.white, f.input)\npatch(f.out, r.out)\n' +
    ['lo', 'b175', 'b250', 'b350', 'b500', 'b700', 'b1400', 'b2000', 'b2800', 'b4000', 'hi'].map(p => 'set("914filterbank.' + p + 'g", "amt", 0)').join('\n'));
  ok(found(b.mods.find(m => m.name === '914 FILTER BANK')).knobs.map(k => k.name).join(' ') === '125 175 250 350 500 700 1000 1400 2000 2800 4000 5600', '914: twelve bands, a knob each');
  for (const note of [33, 69]) {
    const x = await hear(b.song, { note, secs: 1.5 });
    const peak = level(x, 1000, 0.1, 1.5), off = Math.max(level(x, 250, 0.1, 1.5), level(x, 4000, 0.1, 1.5));
    ok(peak > 4 * off, '914 with only its ' + one + ' Hz band open, key ' + note + ': 1 kHz ' + peak.toFixed(4) + ', two octaves either side ' + off.toFixed(4));
  }
  const f7 = await build('let n = noise903a(r, "903A NOISE")\nlet f = fixedfilter907(r, "907 FIXED FILTER")\npatch(n.white, f.input)\npatch(f.out, r.out)');
  ok(found(f7.mods.find(m => m.name === '907 FIXED FILTER')).knobs.length === 8 && rms(await hear(f7.song), 0.1, 1) > 0.01, '907: eight bands, heard');
}

// ---- 902 VCA: shut until a CV opens it; linear and exponential; INVERTED the other way up
{
  const vca = (/** @type {string} */ extra, out = 'out') => 'let o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\nlet k = keyboard951(r, "951 KEYBOARD")\nset("951keyboard.pitch", "v", 0.5)\npatch(o.saw, a.in1)\n' + extra + '\npatch(a.' + out + ', r.out)';
  const shut = await hear((await build(vca(''))).song);
  ok(rms(shut, 0.2, 1) < 1e-4, '902 with nothing in its CVs: shut');
  // (heard as a pitch, a level heard as loudness being made as loud as the print: an octave in, half open, into FREQ)
  const pv = (/** @type {number} */ shape) => 'let o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\nlet k = keyboard951(r, "951 KEYBOARD")\nlet h = keyboard951(r, "HALF")\nset("951keyboard.pitch", "v", 1)\nset("half.pitch", "v", 0.5)\nset("902vca.shape", "x", ' + shape + ')\npatch(k.pitch, a.in1)\npatch(h.pitch, a.cv1)\npatch(a.out, o.freq1)\npatch(o.saw, r.out)';
  const fl = ups(await hear((await build(pv(0))).song), 0.2, 1), fe = ups(await hear((await build(pv(1))).song), 0.2, 1);
  ok(near(fl, 110 * 2 ** 0.5, 3) && near(fe, 110 * 2 ** 0.125, 3), 'half open, an octave in: linear half an octave, exponential an eighth (0.5 cubed): ' + fl.toFixed(1) + ', ' + fe.toFixed(1));
  const lin = await hear((await build(vca('patch(k.pitch, a.cv1)'))).song);
  const inv = await hear((await build(vca('patch(k.pitch, a.cv1)', 'inverted'))).song);
  let dot = 0; for (let i = at(0.2); i < at(1); ++i) dot += found(inv[i]) * found(lin[i]);
  ok(dot / (rms(lin, 0.2, 1) * rms(inv, 0.2, 1) * (at(1) - at(0.2))) < -0.99, 'INVERTED: OUT upside down');
}

// ---- 911 envelope: up over T1, to E SUS, down over T3 once the key lets go; a gate patched to TRIGGER fires it
{
  const b = await build('let o = vco921(r, "921 VCO", 1)\nlet e = envelope911(r, "911 ENVELOPE", 5, 100, 0.25, 100)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(e.out, a.cv1)\npatch(a.out, r.out)', 2000);
  ok(found(b.mods.find(m => m.name === '911 ENVELOPE')).knobs.map(k => k.name).join(' ') === 'T1 T3 T2 E SUS', '911: its knobs T1, T2, E SUS and T3: ' + found(b.mods.find(m => m.name === '911 ENVELOPE')).knobs.map(k => k.name));
  // (heard as a pitch: the envelope into an oscillator's FREQ, an octave at its top, so its level is the pitch's rise;
  // a level heard as loudness is made as loud as the print, which differs from design to design)
  const p = await build('let o = vco921(r, "921 VCO", 1)\nlet e = envelope911(r, "911 ENVELOPE", 5, 100, 0.25, 100)\npatch(e.out, o.freq1)\npatch(o.saw, r.out)', 2000);
  const y = await hear(p.song, { secs: 1.5, off: 0.8 });
  ok(ups(y, 0.006, 0.03) > 140 && near(ups(y, 0.4, 0.75), 110 * 2 ** 0.25, 3) && near(ups(y, 1.1, 1.5), 110, 3),
    '911 as a pitch: up near an octave at first, E SUS a quarter octave held, nothing after T3 (' + [ups(y, 0.006, 0.03), ups(y, 0.4, 0.75), ups(y, 1.1, 1.5)].map(v => v.toFixed(1)).join(', ') + ')');
  const x = await hear(b.song, { secs: 1.5, off: 0.8 });
  ok(rms(x, 0.5, 0.75) > 0.01 && rms(x, 1.2, 1.5) < 1e-4 * rms(x, 0.5, 0.75) + 1e-6, '911 into a 902: the note held, then shut once T3 is over');
}

// ---- 911A trigger delay: the key's gate, late
{
  const b = await build('let o = vco921(r, "921 VCO", 1)\nlet t = trigdelay911a(r, "911A DELAY", 0.3, 0.6)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(t.out1, a.cv1)\npatch(a.out, r.out)');
  const x = await hear(b.song);
  ok(rms(x, 0.02, 0.28) < 1e-3 && rms(x, 0.35, 0.9) > 0.05, '911A: nothing for the first 0.3 s, then the note (' + rms(x, 0.02, 0.28).toFixed(5) + ', ' + rms(x, 0.35, 0.9).toFixed(3) + ')');
  const two = await hear((await build('let o = vco921(r, "921 VCO", 1)\nlet t = trigdelay911a(r, "911A DELAY", 0.3, 0.6)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(t.out2, a.cv1)\npatch(a.out, r.out)')).song);
  ok(rms(two, 0.35, 0.58) < 1e-3 && rms(two, 0.65, 0.95) > 0.05, '911A: OUT 2 at its own 0.6 s');
}

// ---- 960 sequencer: stepping at RATE, its stages skipped, started over by RESET, its gates
{
  const seq = (/** @type {string} */ extra) => 'let s = seq960(r, "960 SEQUENCER", 4)\nlet o = vco921(r, "921 VCO", 1)\n' +
    [0, 1, 0, 1, 0.5, 0, 0, 0].map((v, k) => 'set("960sequencer.a' + (k + 1) + '", "b", ' + v + ')').join('\n') + '\npatch(s.rowa, o.freq1)\npatch(o.saw, r.out)\n' + extra;
  const b = await build(seq(''));
  ok(found(b.mods.find(m => m.name === '960 SEQUENCER')).jacks.filter(j => /^(ROW [ABC]|CLOCK|STAGE \d|RATE CV|RESET)$/.test(j.name)).length === 14, '960: three rows, a clock, eight stages, RATE CV and RESET');
  const x = await hear(b.song, { secs: 2.3 }), step = (/** @type {number} */ k) => ups(x, k * 0.25 + 0.04, k * 0.25 + 0.23);
  const want = [110, 220, 110, 220, 155.6, 110, 110, 110, 110];
  ok(want.every((f, k) => near(step(k), f, 12)), '960 at 4 Hz: row A stage by stage, round again (' + want.map((_f, k) => step(k).toFixed(0)).join(' ') + ')');
  const skip = await hear((await build(seq('set("960sequencer.play2", "v", 0)\nset("960sequencer.play6", "v", 0)\nset("960sequencer.play7", "v", 0)\nset("960sequencer.play8", "v", 0)'))).song, { secs: 1.3 });
  const sk = (/** @type {number} */ k) => ups(skip, k * 0.25 + 0.04, k * 0.25 + 0.23), wantS = [110, 110, 220, 155.6, 110];
  ok(wantS.every((f, k) => near(sk(k), f, 12)), '960 with stages 2, 6, 7 and 8 skipped: 1, 3, 4, 5, then 1 again (' + wantS.map((_f, k) => sk(k).toFixed(0)).join(' ') + ')');
  const rs = await hear((await build(seq('let t = trigdelay911a(r, "911A DELAY", 0.6, 1)\npatch(t.out1, s.reset)'))).song, { secs: 1.4 });
  const at3 = [0.62, 0.87, 1.12].map(t => ups(rs, t, t + 0.21));
  ok(near(found(at3[0]), 110, 10) && near(found(at3[1]), 220, 12) && near(found(at3[2]), 110, 10), '960 with a gate rising at 0.6 s in RESET: stage 1 again there, then 2 and 3 (' + at3.map(v => v.toFixed(0)).join(' ') + ')');
  const gate = await hear((await build('let s = seq960(r, "960 SEQUENCER", 4)\nlet o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(s.stages[2], a.cv1)\npatch(a.out, r.out)')).song, { secs: 1.2 });
  ok(rms(gate, 0.05, 0.45) < 1e-3 && rms(gate, 0.55, 0.7) > 0.05 && rms(gate, 0.8, 1.2) < 1e-3, '960 STAGE 3: a gate from 0.5 s to 0.75 s');
  const clk = await hear((await build('let s = seq960(r, "960 SEQUENCER", 4)\nlet o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(s.clock, a.cv1)\npatch(a.out, r.out)')).song, { secs: 1 });
  ok([0, 1, 2].every(k => rms(clk, k * 0.25 + 0.02, k * 0.25 + 0.1) > 0.05 && rms(clk, k * 0.25 + 0.15, k * 0.25 + 0.23) < 1e-3), '960 CLOCK: on for the first half of each stage');
}

// ---- 962 switch: three rows, one after another, as a row of 24
{
  const b = await build('let s = seq960(r, "960 SEQUENCER", 8)\nlet w = switch962(r, "962 SWITCH", s)\nlet o = vco921(r, "921 VCO", 1)\n' +
    [1, 2, 3, 4, 5, 6, 7, 8].map(k => 'set("960sequencer.b' + k + '", "b", 1)\nset("960sequencer.c' + k + '", "b", 0.5)').join('\n') +
    '\npatch(s.rowa, w.in1)\npatch(s.rowb, w.in2)\npatch(s.rowc, w.in3)\npatch(w.out, o.freq1)\npatch(o.saw, r.out)');
  ok(['960 SEQUENCER ROW A INTO 962 SWITCH IN 1', '962 SWITCH OUT INTO 921 VCO FREQ 1'].every(c => has(b, c)), '962 cabled');
  const x = await hear(b.song, { secs: 3.2 });
  ok(near(ups(x, 0.1, 0.95), 110, 6) && near(ups(x, 1.1, 1.95), 220, 8) && near(ups(x, 2.1, 2.95), 155.6, 8), '962: row A for eight stages, then row B, then row C (' + [ups(x, 0.1, 0.95), ups(x, 1.1, 1.95), ups(x, 2.1, 2.95)].map(v => v.toFixed(0)).join(' ') + ')');
}

// ---- 961 interface, CP3 mixer, 995 attenuators, a multiple, 984 matrix, 912 follower
{
  const vco = 'let o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\npatch(o.saw, a.in1)\npatch(a.out, r.out)\n';
  const g = await hear((await build(vco + 'let l = lfo901(r, "901 LFO", 2)\nlet i = interface961(r, "961 INTERFACE", 0.5, 0.01)\npatch(l.tri, i.input)\npatch(i.gate, a.cv1)')).song, { secs: 1.5 });
  let on = 0; for (let k = 0; k < 30; ++k) if (rms(g, 0.05 + k * 0.045, 0.05 + k * 0.045 + 0.01) > 0.02) ++on;
  ok(on > 5 && on < 15, '961: the LFO over 0.5 a gate, a third of the time (' + on + ' of 30 looks)');
  const mix = await build('let o = vco921(r, "921 VCO", 1)\nlet x = mixercp3(r, "CP3 MIXER")\nlet t = attenuators995(r, "995 ATTENUATORS")\nlet p = multiple(r, "MULTIPLE")\npatch(o.saw, p.input)\npatch(p.out3, t.in2)\npatch(t.out2, x.in4)\npatch(x.inverted, r.out)');
  ok(['921 VCO SAWTOOTH INTO MULTIPLE IN', 'MULTIPLE OUT 3 INTO 995 ATTENUATORS IN 2', '995 ATTENUATORS OUT 2 INTO CP3 MIXER IN 4', 'CP3 MIXER INVERTED INTO OUT L'].every(c => has(mix, c)), 'the multiple, the attenuator and the mixer cabled');
  ok(rms(await hear(mix.song), 0.2, 1) > 0.01, 'heard through them');
  // (levels heard as a pitch: the 951's TRANSPOSE, an octave, through them into an oscillator's FREQ)
  const cv = (/** @type {string} */ body, /** @type {string} */ out) => 'let o = vco921(r, "921 VCO", 1)\nlet k = keyboard951(r, "951 KEYBOARD")\nset("951keyboard.pitch", "v", 1)\n' + body + '\npatch(' + out + ', o.freq1)\npatch(o.saw, r.out)';
  const q = await hear((await build(cv('let x = mixercp3(r, "CP3 MIXER")\nlet t = attenuators995(r, "995 ATTENUATORS")\nlet p = multiple(r, "MULTIPLE")\npatch(k.pitch, p.input)\npatch(p.out3, t.in2)\npatch(t.out2, x.in4)', 'x.inverted'))).song);
  ok(near(ups(q, 0.2, 1), 110 * 2 ** -0.25, 3), 'an octave through a multiple, an attenuator at 0.5, the mixer at 0.5 and INVERTED: a quarter octave down (' + ups(q, 0.2, 1).toFixed(1) + ')');
  const m = await build(cv('let x = matrix984(r, "984 MATRIX")\nset("984matrix.a1", "amt", 0)\nset("984matrix.a3", "amt", 0.5)\npatch(k.pitch, x.ina)', 'x.out3'));
  ok(found(m.mods.find(q => q.name === '984 MATRIX')).knobs.length === 16 && near(ups(await hear(m.song), 0.2, 1), 110 * 2 ** 0.5, 4), '984: sixteen crossings; IN A into OUT 3 at A3 0.5, half an octave');
  const f = await hear((await build(vco + 'let e = envelope911(r, "911 ENVELOPE", 2, 300, 0, 50)\nlet o2 = vco921(r, "OTHER", 1)\nlet b = vca902(r, "VCA 2")\nlet fo = follower912(r, "912 FOLLOWER", 10, 0.1)\npatch(o2.saw, b.in1)\npatch(e.out, b.cv1)\npatch(b.out, fo.input)\npatch(fo.out, a.cv1)')).song, { secs: 1 });
  ok(rms(f, 0.02, 0.1) > 3 * rms(f, 0.6, 0.9), '912: following a dying note, its envelope closes another amplifier');
}

// ---- 951 keyboard and 956 ribbon
{
  const k = await build('let o = vco921(r, "921 VCO", 1)\nlet a = vca902(r, "902 VCA")\nlet k = keyboard951(r, "951 KEYBOARD")\npatch(o.saw, a.in1)\npatch(k.gate, a.cv1)\npatch(a.out, r.out)', 2000);
  const x = await hear(k.song, { secs: 1, off: 0.5 });
  ok(rms(x, 0.1, 0.45) > 0.05 && rms(x, 0.6, 1) < 1e-3, '951 GATE: on while the key is held, off when it lets go though the operator holds on');
  const rb = await build('let o = vco921(r, "921 VCO", 1)\nlet b = ribbon956(r, "956 RIBBON", 0)\npatch(b.pitch, o.freq1)\npatch(o.saw, r.out)');
  const flat = await hear(rb.song), s = H.clone(rb.song); s.tracks[1].patch.ops[0].pos = 127;
  ok(near(ups(flat, 0.2, 1), 110, 3) && near(ups(await hear(s), 0.2, 1), 220, 6), '956: the ribbon at its bottom no change, at its top (SHAPE 127) RANGE an octave up');
}

// ---- 905 reverb: the chirp in the rack, the springs' tail on the track
{
  const b = await build('let o = vco921(r, "921 VCO", 1)\nlet v = reverb905(r, "905 REVERB")\npatch(o.saw, v.input)\npatch(v.out, r.out)');
  ok(M.song.tracks[1].inserts.some(i => i.type === 'VERBLAB' && i.p?.[4] !== undefined && Math.round(i.p[4]) === 55), '905: the VERBLAB spring insert on the rack\'s track');
  ok(rms(await hear(b.song), 0.2, 1) > 0.05, '905: heard');
}

// ---- DRIFT: each oscillator its own offset a note and a slow wander, so two at unison beat; more DRIFT beats faster,
// none not at all, and the same song renders the same. Two 921s' sines at A5 (880 Hz, where a cent is half a beat a
// second), the beat read from the sum's level, 20 ms at a time: how often it crosses its middle, and how deep it goes
{
  const two = async (/** @type {number} */ cents) => { const b = await build('let a = vco921(r, "921 VCO 1", 1)\nlet o = vco921(r, "921 VCO 2", 1)\nlet x = mixercp3(r, "CP3 MIXER")\n' +
    'set("921vco1.drifted", "amt", ' + cents + ')\nset("921vco2.drifted", "amt", ' + cents + ')\npatch(a.sine, x.in1)\npatch(o.sine, x.in2)\npatch(x.out, r.out)'); return b; };
  const beat = (/** @type {Float32Array} */ x) => { const w = at(0.02), env = []; for (let i = at(0.2); i + w <= x.length; i += w) { let q = 0; for (let j = 0; j < w; ++j) q += Number(x[i + j]) * Number(x[i + j]); env.push(Math.sqrt(q / w)); }
    const lo = Math.min(...env), hi = Math.max(...env), mid = (lo + hi) / 2; let n = 0; for (let k = 1; k < env.length; ++k) if ((found(env[k - 1]) < mid) !== (found(env[k]) < mid)) ++n;
    return { depth: (hi - lo) / (hi + lo), rate: (hi - lo) / (hi + lo) < 0.02 ? 0 : n / 2 / (env.length * 0.02) }; };
  const b0 = await two(0), b2 = await two(2), b8 = await two(8);
  ok(found(b2.mods.find(m => m.name === '921 VCO 1')).knobs.some(k => k.name === 'DRIFT' && k.value === 2), 'the 921\'s DRIFT knob, in cents');
  const x0 = await hear(b0.song, { note: 81, secs: 6 }), x2 = await hear(b2.song, { note: 81, secs: 6 }), x8 = await hear(b8.song, { note: 81, secs: 6 });
  const r0 = beat(x0), r2 = beat(x2), r8 = beat(x8);
  ok(r0.rate === 0 && r0.depth < 0.02, 'DRIFT 0: two at unison stay in step, no beat (depth ' + r0.depth.toFixed(4) + ')');
  ok(r2.rate > 0 && r2.depth > 0.3, 'DRIFT 2 cents: they beat, ' + r2.rate.toFixed(2) + ' a second (depth ' + r2.depth.toFixed(2) + ')');
  ok(r8.rate > 2 * r2.rate, 'DRIFT 8 cents: faster, ' + r8.rate.toFixed(2) + ' a second against ' + r2.rate.toFixed(2));
  const again = await hear(b2.song, { note: 81, secs: 6 });
  ok(again.every((v, i) => v === x2[i]), 'the same song renders the same, sample for sample');
  // the 921A's DRIFT reaches its bank behind the panel: no cable shows, and the bank beats with it
  const bank = await build('let d = driver921a(r, "921A DRIVER")\nlet a = bank921b(r, "921B 1", d, 1)\nlet c = bank921b(r, "921B 2", d, 1)\nlet x = mixercp3(r, "CP3 MIXER")\nset("921adriver.cents", "v", 6)\npatch(a.sine, x.in1)\npatch(c.sine, x.in2)\npatch(x.out, r.out)');
  ok(!bank.say.some(c => /DRIFT/.test(c)) && !found(bank.mods.find(m => m.name === '921B 1')).jacks.some(j => j.name === 'AMT'), 'the driver\'s DRIFT behind the panel: no jack, no cable: ' + bank.say.length + ' cables');
  const rb = beat(await hear(bank.song, { note: 81, secs: 6 }));
  ok(rb.rate > 0 && rb.depth > 0.3, 'the 921A\'s DRIFT at 6 cents: its bank beats, ' + rb.rate.toFixed(2) + ' a second');
}

// ---- 1630 shifter: a 440 Hz sine moved up 100 Hz at A, down 100 at B, the other sideband far under; RANGE and EXP CV
{
  const sh = async (/** @type {string} */ out, extra = '') => (await build('let o = vco921(r, "921 VCO", 1)\nlet s = shifter1630(r, "1630 SHIFTER")\nset("921vco.drifted", "amt", 0)\n' + extra + 'patch(o.sine, s.input)\npatch(s.' + out + ', r.out)')).song;
  const a = await hear(await sh('a'), { note: 69 }), b = await hear(await sh('b'), { note: 69 }), db = (/** @type {number} */ p, /** @type {number} */ q) => 20 * Math.log10(p / q);
  const a540 = level(a, 540, 0.2, 1), a340 = level(a, 340, 0.2, 1), a440 = level(a, 440, 0.2, 1), b340 = level(b, 340, 0.2, 1), b540 = level(b, 540, 0.2, 1);
  ok(a540 > 0.05 && db(a540, a340) > 25 && db(a540, a440) > 25, '1630 A: 440 Hz up 100 to 540, the lower sideband ' + db(a540, a340).toFixed(1) + ' dB under, the 440 ' + db(a540, a440).toFixed(1) + ' dB under');
  ok(b340 > 0.05 && db(b340, b540) > 25, '1630 B: down 100 to 340, the upper sideband ' + db(b340, b540).toFixed(1) + ' dB under');
  const r1 = await hear(await sh('a', 'set("1630shifter.shift", "b", 0.1)\n'), { note: 69 });
  ok(level(r1, 450, 0.2, 1) > 10 * level(r1, 540, 0.2, 1), '1630 RANGE 1: a tenth, 10 Hz up, at 450');
  const ex = await hear(await sh('a', 'let k = keyboard951(r, "951 KEYBOARD")\nset("951keyboard.pitch", "v", 1)\npatch(k.pitch, s.expcv)\n'), { note: 69 });
  ok(level(ex, 640, 0.2, 1) > 10 * level(ex, 540, 0.2, 1), '1630 EXP CV: an octave more shift, 200 Hz up, at 640');
}

// ---- the whole cabinet, from an empty machine as its file says
{
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun(readFileSync(new URL('ui/spl/racks/cabinet-55.spl', root), 'utf8')); H.frames(1);
  ok(r.ok, 'cabinet-55.spl, line ' + r.line + ': ' + r.error);
  const d = found(M.song.micro.at(-1)), R = A.rackOf(d.graph, 'VOICE');
  ok(d.name === 'CABINET 55' && !d.error && R.modules.length - 3 >= 30, 'CABINET 55: ' + (R.modules.length - 3) + ' modules besides KEYS, PANEL and OUT');
  ok(d.wave.code.length <= MC.MAXLIVE && M.song.tracks[1].patch.ops[0].live === 1, 'its patch within MAXLIVE, LIVE: ' + d.wave.code.length + ' instructions, ' + d.cost + ' cycles');
  ok(world.S88Schema.validate(M.song).length === 0, 'the song valid');
  const x = await hear(H.clone(M.song), { secs: 2 });
  ok(rms(x, 0.1, 2) > 0.01, 'heard: ' + rms(x, 0.1, 2).toFixed(4));
}

console.log('cabinet modules: ' + passed + ' checks passed');
process.exit(0);
