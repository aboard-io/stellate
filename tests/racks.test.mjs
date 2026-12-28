// THE RACKS' blocks (docs/ROADMAP.md 6; docs/STELLATE88.md 49, "THE RACKS' blocks"): the node kinds VCO, LADDER, FOLD,
// LPG, FUNC, SH, SLEW, QUANT, AND, OR, GREATER and DRIFT, each one instruction of the DSP-88's microcode, a loop over
// the samples inside. Each sounds as it should (the core's interpreter, ui/os/core/micro.js): a saw's spectrum falls
// off without aliasing, hard sync and through-zero FM, the ladder sings at full resonance and in tune, the folder adds
// harmonics and stays in bounds, the gate closes, the function generator fires, cycles and holds, and the rest. And
// each plays in the engine (ui/s88engine.wasm, mc::Machine) as in the core, to the last bit: the patches here, and
// random programs of the new instructions on random blocks.
//   node tests/racks.test.mjs
import S88L10n from '../ui/lib/l10n/index.js';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const ctx = { console, Math, Number, Object, Array, Map, Set, String, Error, JSON, Float32Array, Float64Array, Uint8Array };
ctx.window = ctx;
vm.createContext(Object.assign(ctx, { S88L10n }));
vm.runInContext(readFileSync(ui('os/core/micro.js'), 'utf8'), ctx);
const MC = ctx.S88Micro, SR = 48000;

const require = createRequire(import.meta.url);
const S88Engine = require(ui('s88engine.js'));
const eng = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = eng.lengthBytesUTF8(s) + 1, p = eng._malloc(n); eng.stringToUTF8(s, p, n); return p; };
eng._s88_init(48000, 128);
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = eng._s88_call(a, b); eng._free(a); eng._free(b); const t = r ? eng.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };

// a graph from a short form: nodes { id: [type, params] }, wires [[from, out, to, in]]; OUT is 'o', IN 'i'
const G = (nodes, wires) => ({ nodes: Object.entries(Object.assign({ i: ['IN'], o: ['OUT'] }, nodes)).map(([id, [type, p]]) => ({ id, type, p: p || {} })), wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) });
// every patch run here is kept, and run again in the engine at the end: the same samples
const kept = [];
const run = (g, secs, inL, inR, opt) => {
  const c = MC.compile(g, 'T'); if (!c.ok) throw new Error('does not compile: ' + c.error);
  const n = Math.round(secs * SR), l = inL || new Float32Array(n), r = inR || l;
  const out = MC.machine(c.prog, SR, opt).run(l, r, [50, 50, 50, 50]);
  kept.push({ prog: c.prog, l, r, out, opt });
  return Object.assign(out, { cost: c.cost, prog: c.prog });
};
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; ++i) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
const dB = x => 20 * Math.log10(Math.max(1e-12, x));
// the spectrum's size at each bin: n a power of two, a Hann window, a sine of size 1 reading 1 at its bin
const spectrum = (x, at, n) => {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; ++i) re[i] = x[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const w = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; ++k) { const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + len / 2;
      const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
  const m = new Float64Array(n / 2); for (let i = 0; i < n / 2; ++i) m[i] = Math.hypot(re[i], im[i]) * 4 / n;
  return m;
};
// the loudest thing between two frequencies that is no harmonic of f0 (an alias), and harmonic h's size
const N = 32768, bin = hz => hz * N / SR, onBin = b => b * SR / N; // (a pitch on a bin: its harmonics read true)
const alias = (m, f0, lo, hi) => { let worst = 0; for (let i = Math.ceil(bin(lo)); i < bin(hi); ++i) { const h = Math.round(i / bin(f0)); if (Math.abs(i - h * bin(f0)) > 4) worst = Math.max(worst, m[i]); } return worst; };
const harm = (m, f0, h) => { let v = 0; const c = Math.round(bin(f0 * h)); for (let i = c - 2; i <= c + 2; ++i) v = Math.max(v, m[i]); return v; };
const zeroUp = (x, a, b) => { let n = 0; for (let i = a + 1; i < b; ++i) if (x[i - 1] <= 0 && x[i] > 0) ++n; return n; };

// ---------------------------------------------------------------- VCO
{
  const f0 = onBin(850), vco = out => run(G({ v: ['VCO', { hz: f0 }] }, [['v', out, 'o', 'L']]), 1);
  const saw = vco('saw'), m = spectrum(saw.L, 4096, N);
  const naive = new Float32Array(SR); for (let i = 0; i < SR; ++i) naive[i] = 2 * ((i * f0 / SR) % 1) - 1;
  const mn = spectrum(naive, 4096, N), h1 = harm(m, f0, 1), al = alias(m, f0, 20, 20000), aln = alias(mn, f0, 20, 20000);
  check(Math.abs(h1 - 2 / Math.PI) < 0.02 && [2, 3, 5].every(h => Math.abs(harm(m, f0, h) * h / h1 - 1) < 0.06) && Math.abs(harm(m, f0, 8) * 8 / h1 - 0.9) < 0.1, 'VCO saw: its harmonics fall as 1/n, a little duller by 10 kHz (the first ' + h1.toFixed(3) + ', 2/pi; the 8th ' + (harm(m, f0, 8) * 8 / h1).toFixed(3) + ' of 1/8)');
  check(dB(al / h1) < -43 && dB(al / aln) < -16, 'VCO saw at ' + f0.toFixed(1) + ' Hz: its loudest alias anywhere under 20 kHz ' + dB(al / h1).toFixed(1) + ' dB under the fundamental (a plain ramp\'s: ' + dB(aln / h1).toFixed(1) + ')');
  const lowAl = alias(m, f0, 20, 5000), lowN = alias(mn, f0, 20, 5000);
  check(dB(lowAl / h1) < -78 && dB(lowAl / lowN) < -40, 'and under 5 kHz, where an alias is plainest: ' + dB(lowAl / h1).toFixed(1) + ' dB (a plain ramp\'s ' + dB(lowN / h1).toFixed(1) + ')');
  const pul = vco('pulse'), mp = spectrum(pul.L, 4096, N), tri = vco('tri'), mt = spectrum(tri.L, 4096, N);
  check(Math.abs(harm(mp, f0, 1) - 4 / Math.PI) < 0.03 && harm(mp, f0, 2) < 0.01 && Math.abs(harm(mp, f0, 3) * 3 / harm(mp, f0, 1) - 1) < 0.1 && dB(alias(mp, f0, 20, 20000) / harm(mp, f0, 1)) < -43,
    'VCO pulse at width 0.5: a square, odd harmonics only (the 2nd ' + harm(mp, f0, 2).toFixed(4) + '), its aliases ' + dB(alias(mp, f0, 20, 20000) / harm(mp, f0, 1)).toFixed(1) + ' dB down');
  check(Math.abs(harm(mt, f0, 1) - 8 / Math.PI ** 2) < 0.02 && Math.abs(harm(mt, f0, 3) * 9 / harm(mt, f0, 1) - 1) < 0.15 && dB(alias(mt, f0, 20, 20000) / harm(mt, f0, 1)) < -60 && Math.max(...tri.L.slice(1000)) < 1.02,
    'VCO triangle: harmonics as 1/n^2 (the 3rd ' + (harm(mt, f0, 3) * 9 / harm(mt, f0, 1)).toFixed(3) + ' of 1/9), its aliases ' + dB(alias(mt, f0, 20, 20000) / harm(mt, f0, 1)).toFixed(1) + ' dB down');
  const mean = x => x.reduce((a, v) => a + v, 0) / x.length;
  const w = [0.1, 0.25, 0.8].map(width => mean(run(G({ v: ['VCO', { hz: 220, width }] }, [['v', 'pulse', 'o', 'L']]), 0.5).L.slice(2400)));
  check(w.every((v, k) => Math.abs(v - (2 * [0.1, 0.25, 0.8][k] - 1)) < 0.02), 'VCO pulse: WIDTH is the part of the cycle it is high (its average at 0.1, 0.25, 0.8: ' + w.map(v => v.toFixed(3)).join(', ') + ')');
  // PITCH in octaves, and a pitch cabled to HZ
  const oct = run(G({ p: ['NUMBER', { v: 1 }], h: ['NUMBER', { v: 220 }], v: ['VCO'] }, [['p', 0, 'v', 'pitch'], ['h', 0, 'v', 'hz'], ['v', 'saw', 'o', 'L']]), 1);
  check(Math.abs(zeroUp(oct.L, 0, SR) - 440) <= 1, 'VCO: HZ cabled at 220 and PITCH at 1 octave plays 440 Hz (' + zeroUp(oct.L, 0, SR) + ' cycles a second)');
  // hard sync: a slave at 1.7 times the master repeats at the master's rate, and still without aliasing
  const fm0 = onBin(212), sy = run(G({ m: ['VCO', { hz: fm0 }], v: ['VCO', { hz: fm0 * 1.7 }] }, [['m', 'saw', 'v', 'sync'], ['v', 'saw', 'o', 'L']]), 1), ms = spectrum(sy.L, 4096, N);
  const free = run(G({ v: ['VCO', { hz: fm0 * 1.7 }] }, [['v', 'saw', 'o', 'L']]), 1), mf = spectrum(free.L, 4096, N);
  check(harm(ms, fm0, 1) > 0.2 && harm(mf, fm0, 1) < 0.01 && dB(alias(ms, fm0, 20, 20000) / harm(ms, fm0, 1)) < -36,
    'VCO hard sync: the slave\'s cycle starts over with the master\'s, so it sounds at the master\'s pitch (' + harm(ms, fm0, 1).toFixed(3) + ' there, ' + harm(mf, fm0, 1).toFixed(4) + ' free), its aliases ' + dB(alias(ms, fm0, 20, 20000) / harm(ms, fm0, 1)).toFixed(1) + ' dB down');
  // a slave that turns over in the very sample it is synced in has two edges there, and each is rounded
  const fh = onBin(3951), two = ['saw', 'pulse'].map(out => { const y = run(G({ m: ['VCO', { hz: fh }], v: ['VCO', { hz: fh * 1.6 }] }, [['m', 'saw', 'v', 'sync'], ['v', out, 'o', 'L']]), 1), mh = spectrum(y.L, 4096, N); return dB(alias(mh, fh, 20, 16000) / harm(mh, fh, 1)); });
  check(two.every(v => v < -45), 'and at ' + fh.toFixed(0) + ' Hz, where the slave may turn over in the sample it is synced in: ' + two.map(v => v.toFixed(1)).join(' dB, a pulse ') + ' dB');
  // through-zero FM: bent past zero the wave runs backwards, at the same pitch; a sine bending it makes sidebands either side
  const back = run(G({ k: ['NUMBER', { v: -2 }], v: ['VCO', { hz: 441 }] }, [['k', 0, 'v', 'fm'], ['v', 'saw', 'o', 'L']]), 0.5).L, fwd = run(G({ v: ['VCO', { hz: 441 }] }, [['v', 'saw', 'o', 'L']]), 0.5).L;
  const falls = x => { let n = 0; for (let i = 4801; i < 24000; ++i) if (x[i] < x[i - 1]) ++n; return n / 19200; };
  check(falls(back) > 0.95 && falls(fwd) < 0.05 && Math.abs(zeroUp(back, 0, 24000) - zeroUp(fwd, 0, 24000)) <= 1, 'VCO through-zero FM: bent to minus its frequency the saw runs backwards at the same pitch (falling ' + (falls(back) * 100).toFixed(0) + '% of the time, ' + (falls(fwd) * 100).toFixed(0) + '% forwards)');
  const tz = run(G({ m: ['LFO', { hz: 300, depth: 1 }], v: ['VCO', { hz: 1000, fmamt: 3 }] }, [['m', 0, 'v', 'fm'], ['v', 'tri', 'o', 'L']]), 1), mz = spectrum(tz.L, 4096, N);
  check([700, 400, 1300, 1600].every(f => harm(mz, f, 1) > 0.02) && tz.L.every(v => Math.abs(v) < 1.3) && dB(alias(mz, 100, 20, 20000) / Math.max(...mz)) < -40, 'VCO FM from a signal, deep enough to pass zero: sidebands every 300 Hz either side of 1000, nothing between them');
  check(saw.cost === 26, 'a VCO\'s saw costs 20 cycles a sample (26 here: 2 for the silence its unused inputs read, 4 to move it to the outputs)');
}

// ---------------------------------------------------------------- LADDER
{
  const ping = new Float32Array(2 * SR); ping[10] = 1;
  const sing = [110, 440, 1000, 4000, 9000].map(hz => { const y = run(G({ f: ['LADDER', { hz, res: 1 }] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L']]), 2, ping).L; return { hz, level: rms(y, SR, 2 * SR), at: zeroUp(y, SR, 2 * SR) }; });
  check(sing.every(s => s.level > 0.05 && s.level < 1.5 && Math.abs(s.at / s.hz - 1) < 0.03), 'LADDER at RES 1 sings on its own after one click, in tune: ' + sing.map(s => s.hz + ' Hz plays ' + s.at + ' (level ' + s.level.toFixed(2) + ')').join(', '));
  const quiet = [110, 1000, 9000].map(hz => rms(run(G({ f: ['LADDER', { hz, res: 0.8 }] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L']]), 2, ping).L, SR, 2 * SR));
  check(quiet.every(v => v < 1e-4), 'and at RES 0.8 the click rings and dies away (' + quiet.map(v => v.toExponential(1)).join(', ') + ')');
  let seed = 5; const noise = new Float32Array(SR); for (let i = 0; i < SR; ++i) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; noise[i] = ((seed >>> 8) / 8388608 - 1) * 0.3; }
  const lp = run(G({ f: ['LADDER', { hz: 500, res: 0 }] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L']]), 1, noise), ml = spectrum(lp.L, 4096, N), mi = spectrum(noise, 4096, N);
  const band = (m, lo, hi) => { let s = 0; for (let i = Math.round(bin(lo)); i < bin(hi); ++i) s += m[i] * m[i]; return Math.sqrt(s); };
  const g = (lo, hi) => dB(band(ml, lo, hi) / band(mi, lo, hi));
  check(Math.abs(g(50, 150)) < 1.5 && g(1900, 2100) < -40 && g(3800, 4200) < -62 && g(3800, 4200) - g(1900, 2100) < -18, 'LADDER at 500 Hz, RES 0: low-pass, 24 dB an octave (' + g(50, 150).toFixed(1) + ' dB at 100 Hz, ' + g(1900, 2100).toFixed(1) + ' at 2 kHz, ' + g(3800, 4200).toFixed(1) + ' at 4 kHz)');
  // HZ takes a signal: a function generator sweeps it
  const sw = run(G({ v: ['VCO', { hz: 110 }], e: ['FUNC', { mode: 1, rise: 0.25, fall: 0.25 }], k: ['NUMBER', { v: 4000 }], x: ['MULT'], f: ['LADDER', { res: 0.3 }] },
    [['v', 'saw', 'f', 'in'], ['e', 0, 'x', 'a'], ['k', 0, 'x', 'b'], ['x', 0, 'f', 'hz'], ['f', 0, 'o', 'L']]), 1);
  const bright = at => { const m = spectrum(sw.L, at, 2048); let s = 0; for (let i = 20; i < 1024; ++i) s += m[i] * m[i]; return Math.sqrt(s); }; // (over 470 Hz)
  check(bright(11000) > 0.05 && bright(11000) > 20 * bright(23000), 'LADDER\'s HZ swept by a FUNC: bright at the top of the sweep, dull at the bottom (' + bright(11000).toFixed(4) + ' against ' + bright(23000).toFixed(5) + ')');
  check(lp.cost === 107, 'a LADDER costs 96 cycles a sample, the dearest block (107 here: 5 for its two settings held as signals, 6 for the silence and the moves to the outputs)');
}

// ---------------------------------------------------------------- FOLD
{
  const sine = (hz, amp, secs = 1) => { const x = new Float32Array(Math.round(secs * SR)); for (let i = 0; i < x.length; ++i) x[i] = amp * Math.sin(2 * Math.PI * hz * i / SR); return x; };
  const fold = (f, x) => run(G({ f: ['FOLD', { fold: f }] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L']]), 1, x);
  const F = onBin(150), x = sine(F, 0.9), one = fold(1, x), m1 = spectrum(one.L, 4096, N), four = fold(4, x), m4 = spectrum(four.L, 4096, N);
  const upper = m => { let s = 0; for (let h = 2; h < 40; ++h) s += harm(m, F, h) ** 2; return Math.sqrt(s); };
  check(Math.abs(harm(m1, F, 1) - 0.9) < 0.01 && upper(m1) < 0.01, 'FOLD at 1, a signal under 1: unchanged (its harmonics ' + upper(m1).toFixed(4) + ')');
  check(upper(m4) > 0.5 && four.L.every(v => Math.abs(v) <= 1.0001), 'FOLD at 4: folded back three times and more, rich in harmonics (' + upper(m4).toFixed(3) + '), never past 1');
  const FH = onBin(1907), hi = sine(FH, 0.9), f8 = fold(8, hi), m8 = spectrum(f8.L, 4096, N); const raw = Float32Array.from(hi, v => { let t = (v * 8 + 1) / 4; t -= Math.floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; }), mr = spectrum(raw, 4096, N);
  check(dB(alias(m8, FH, 20, 12000) / alias(mr, FH, 20, 12000)) < -8, 'FOLD averages over each sample\'s travel: a high note folded hard aliases ' + (-dB(alias(m8, FH, 20, 12000) / alias(mr, FH, 20, 12000))).toFixed(1) + ' dB less than the fold done a sample at a time');
  const dc = run(G({ f: ['FOLD', { fold: 2, bias: 0.5 }] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L']]), 1, x), md = spectrum(dc.L, 4096, N);
  check(harm(md, F, 2) > 0.05 && harm(m4, F, 2) < 0.005, 'FOLD\'s BIAS makes it lopsided: even harmonics (' + harm(md, F, 2).toFixed(3) + '; none without, ' + harm(m4, F, 2).toFixed(4) + ')');
}

// ---------------------------------------------------------------- LPG, FUNC
{
  const n = 2 * SR, gate = new Float32Array(n), tone = new Float32Array(n);
  for (let i = 0; i < n; ++i) { gate[i] = i >= 4800 && i < 5280 ? 1 : 0; tone[i] = 0.5 * (2 * ((i * 220 / SR) % 1) - 1); } // a 10 ms pulse at 0.1 s; a plain saw
  const lpg = mode => run(G({ g: ['LPG', { mode, fall: 250 }] }, [['i', 'L', 'g', 'in'], ['i', 'R', 'g', 'ctl'], ['g', 0, 'o', 'L']]), 2, tone, gate).L;
  const both = lpg(0), open = rms(both, 5000, 5500), t = s => rms(both, Math.round(s * SR), Math.round(s * SR) + 960);
  check(rms(both, 0, 4700) < 1e-6 && open > 0.1 && t(0.3) < open * 0.5 && t(0.3) > t(0.6) && t(0.6) > t(1.2) && t(1.9) < open * 0.004,
    'LPG: shut until the pulse, open at once (' + open.toFixed(3) + '), then the gate closes, quickly at first and slowly at the last (' + [0.3, 0.6, 1.2, 1.9].map(s => t(s).toExponential(1)).join(', ') + ')');
  const hf = (x, at) => { const m = spectrum(x, at, 4096); let lo = 0, hi = 0; for (let i = 8; i < 2048; ++i) { if (i < 60) lo += m[i] * m[i]; else hi += m[i] * m[i]; } return Math.sqrt(hi / lo); };
  const vca = lpg(1);
  check(hf(both, 5000) > 3 * hf(both, 14400) && Math.abs(hf(vca, 5000) / hf(vca, 14400) - 1) < 0.2, 'LPG: the filter closes with the level (the highs ' + hf(both, 5000).toFixed(3) + ' of the lows open, ' + hf(both, 14400).toFixed(3) + ' 0.2 s on); MODE 1, the level alone, keeps its colour (' + hf(vca, 5000).toFixed(3) + ', ' + hf(vca, 14400).toFixed(3) + ')');
  const filt = lpg(2);
  check(rms(filt, 90000, 96000) > 0.001 && rms(filt, 90000, 96000) < rms(filt, 5000, 5500) * 0.5, 'LPG MODE 2, the filter alone: shut, the low end still comes through');
  // FUNC: fired, cycling, held
  const fn = (p, trig) => run(G({ f: ['FUNC', p] }, [['i', 'L', 'f', 'trig'], ['f', 0, 'o', 'L']]), 2, trig || new Float32Array(n)).L;
  const fired = fn({ mode: 0, rise: 0.05, fall: 0.5 }, gate), top = fired.indexOf(Math.max(...fired)), end = fired.findIndex((v, i) => i > top && v === 0);
  check(fired.slice(0, 4800).every(v => v === 0) && Math.abs(top - 4800 - 0.05 * SR) < 4 && Math.abs(Math.max(...fired) - 1) < 1e-6 && Math.abs(end - top - 0.5 * SR) < 4 && fired.slice(end).every(v => v === 0),
    'FUNC fired by a pulse: up to 1 in RISE (' + ((top - 4800) / SR).toFixed(4) + ' s), down in FALL (' + ((end - top) / SR).toFixed(4) + ' s), then at rest');
  const cyc = fn({ mode: 1, rise: 0.02, fall: 0.08 }), tops = []; for (let i = 1; i < n - 1; ++i) if (cyc[i] >= cyc[i - 1] && cyc[i] > cyc[i + 1]) tops.push(i);
  check(tops.length === 20 && tops.every((v, k) => k === 0 || Math.abs(v - tops[k - 1] - 0.1 * SR) <= 2), 'FUNC cycling, nothing cabled: an LFO, RISE + FALL a cycle (' + tops.length + ' in two seconds, ' + ((tops[1] - tops[0]) / SR).toFixed(4) + ' s apart)');
  const held = new Float32Array(n).fill(1, 4800, 48000), h = fn({ mode: 2, rise: 0.01, fall: 0.2 }, held);
  check(h[4800 + 600] === 1 && h[47999] === 1 && h[48000 + 4800] < 0.51 && h[48000 + 4800] > 0.49 && h[48000 + 9700] === 0, 'FUNC held: at the top while the gate is high, falling when it lets go');
  const bent = fn({ mode: 0, rise: 0.1, fall: 0.1, shape: 1 }, gate), slow = fn({ mode: 0, rise: 0.1, fall: 0.1, shape: -1 }, gate), lin = fn({ mode: 0, rise: 0.1, fall: 0.1 }, gate), mid = 4800 + 2400;
  check(bent[mid] > 0.9 && slow[mid] < 0.1 && Math.abs(lin[mid] - 0.5) < 0.01, 'FUNC\'s SHAPE bends it: halfway up, ' + bent[mid].toFixed(3) + ' at 1, ' + lin[mid].toFixed(3) + ' at 0, ' + slow[mid].toFixed(3) + ' at -1');
  const timed = run(G({ r: ['NUMBER', { v: 0.2 }], f: ['FUNC', { mode: 0, fall: 0.5 }] }, [['i', 'L', 'f', 'trig'], ['r', 0, 'f', 'rise'], ['f', 0, 'o', 'L']]), 2, gate).L;
  check(Math.abs(timed.indexOf(Math.max(...timed)) - 4800 - 0.2 * SR) < 80, 'FUNC\'s RISE cabled: 0.2 s from a NUMBER (' + ((timed.indexOf(Math.max(...timed)) - 4800) / SR).toFixed(4) + ' s)');
  // the pluck: a cycling FUNC's pulse into an LPG
  const pl = run(G({ v: ['VCO', { hz: 220 }], c: ['FUNC', { mode: 1, rise: 0.001, fall: 0.004 }], k: ['FUNC', { mode: 1, rise: 0.25, fall: 0.25 }], q: ['GREATER'], g: ['LPG', { fall: 120 }] },
    [['v', 'saw', 'g', 'in'], ['k', 0, 'q', 'a'], ['q', 0, 'g', 'ctl'], ['g', 0, 'o', 'L']]), 1);
  check(pl.cost > 0 && pl.L.every(Number.isFinite), 'a VCO through an LPG opened by a FUNC and a GREATER compiles and plays (' + pl.cost + ' cycles a sample)');
}

// ---------------------------------------------------------------- SH, SLEW, QUANT, the logic, DRIFT
{
  const n = SR, ramp = new Float32Array(n), clock = new Float32Array(n);
  for (let i = 0; i < n; ++i) { ramp[i] = i / n; clock[i] = (i % 4800) < 2400 ? 0 : 1; } // rising every 0.1 s, at 0.05 s first
  const sh = run(G({ s: ['SH'] }, [['i', 'L', 's', 'in'], ['i', 'R', 's', 'trig'], ['s', 0, 'o', 'L']]), 1, ramp, clock).L;
  check(sh[2399] === 0 && sh[2400] === ramp[2400] && sh[7199] === ramp[2400] && sh[7200] === ramp[7200] && new Set(sh).size === 11, 'SH: the signal as it was each time the clock rose, held until the next (' + new Set(sh).size + ' values in a second)');
  const step = new Float32Array(n).fill(1, 4800, 24000), sl = run(G({ s: ['SLEW', { up: 0.1, down: 0.2 }] }, [['i', 'L', 's', 'in'], ['s', 0, 'o', 'L']]), 1, step).L;
  check(Math.abs(sl[4800 + 2400] - 0.5) < 0.001 && sl[4800 + 4800 + 2] === 1 && sl[23999] === 1 && Math.abs(sl[24000 + 4800] - 0.5) < 0.001 && sl[24000 + 9602] === 0, 'SLEW: a step followed at 1 in UP seconds, back at 1 in DOWN (halfway at 0.05 s up, at 0.1 s down)');
  // QUANT: a rising pitch, two octaves, lands on the notes of a scale: its own, then the song's
  const two = Float32Array.from(ramp, v => v * 2 - 0.5), notes = x => [...new Set(Array.from(x, v => Math.round(v * 12)))];
  const major = run(G({ q: ['QUANT', { scale: 2741 }] }, [['i', 'L', 'q', 'in'], ['q', 0, 'o', 'L']]), 1, two).L, inMajor = [0, 2, 4, 5, 7, 9, 11];
  check(notes(major).every(s => inMajor.includes(((s % 12) + 12) % 12)) && notes(major).length === 14 && major.every((v, i) => Math.abs(v - two[i]) <= 1.001 / 12 && Math.abs(v * 12 - Math.round(v * 12)) < 1e-4),
    'QUANT to a scale of its own (2741, MAJOR): only its notes, each the nearest (' + notes(major).join(' ') + ')');
  const dMinorPent = run(G({ q: ['QUANT'] }, [['i', 'L', 'q', 'in'], ['q', 0, 'o', 'L']]), 1, two, two, { scale: 1 | 8 | 32 | 128 | 1024, key: 2 }).L, pent = [0, 3, 5, 7, 10].map(s => (s + 2) % 12);
  check(notes(dMinorPent).every(s => pent.includes(((s % 12) + 12) % 12)) && notes(dMinorPent).length >= 10, 'QUANT at SCALE 0 takes the song\'s key and scale (D minor pentatonic: ' + notes(dMinorPent).join(' ') + ')');
  const chrom = run(G({ q: ['QUANT'] }, [['i', 'L', 'q', 'in'], ['q', 0, 'o', 'L']]), 1, two).L;
  check(notes(chrom).length === 25, 'and with no song, every semitone');
  const a = Float32Array.from(clock), b = new Float32Array(n); for (let i = 0; i < n; ++i) b[i] = (i % 7200) < 3600 ? 0 : 1;
  const logic = T => run(G({ l: [T] }, [['i', 'L', 'l', 'a'], ['i', 'R', 'l', 'b'], ['l', 0, 'o', 'L']]), 1, a, b).L;
  const and = logic('AND'), or = logic('OR'), gt = logic('GREATER');
  check(and.every((v, i) => v === (a[i] && b[i] ? 1 : 0)) && or.every((v, i) => v === (a[i] || b[i] ? 1 : 0)) && gt.every((v, i) => v === (a[i] > b[i] ? 1 : 0)) && and.some(v => v) && gt.some(v => v), 'AND, OR and GREATER: 1 or 0, sample by sample');
  const drift = v => run(G({ d: ['DRIFT', { rate: 4, depth: 0.05 }] }, [['d', 0, 'o', 'L']]), 4, null, null, { voice: v }).L;
  const d0 = drift(0), d1 = drift(1), turns = x => { let t = 0; for (let i = 2; i < x.length; ++i) if ((x[i] - x[i - 1]) * (x[i - 1] - x[i - 2]) < 0) ++t; return t; };
  const corr = (x, y) => { let s = 0, sx = 0, sy = 0; for (let i = 0; i < x.length; ++i) { s += x[i] * y[i]; sx += x[i] * x[i]; sy += y[i] * y[i]; } return s / Math.sqrt(sx * sy + 1e-30); };
  check(d0.every(v => Math.abs(v) <= 0.05) && rms(d0) > 0.005 && turns(d0) < 40 && Math.abs(corr(d0, d1)) < 0.6 && d0.some((v, i) => v !== d1[i]), 'DRIFT: a slow wander within its DEPTH (' + turns(d0) + ' turns in 4 s at RATE 4), another in another voice (correlation ' + corr(d0, d1).toFixed(2) + ')');
  const two2 = run(G({ d: ['DRIFT', { depth: 0.5, rate: 2 }], v: ['VCO', { hz: 440 }] }, [['d', 0, 'v', 'pitch'], ['v', 'saw', 'o', 'L']]), 2);
  const per = []; for (let s = 0; s < 8; ++s) per.push(zeroUp(two2.L, s * 12000, (s + 1) * 12000) * 4);
  check(Math.max(...per) - Math.min(...per) > 20 && per.every(v => v > 300 && v < 640), 'DRIFT into a VCO\'s PITCH: never quite in tune (' + per.join(' ') + ' Hz, quarter second by quarter second)');
}

// ---------------------------------------------------------------- GATE and VELOCITY (KNOTE, microcode version 2)
// The key that plays a voice, read as a control: GATE 1 while held and 0 once let go, VELOCITY 0..1; a machine not
// playing a voice (an insert, the print) reads 1 and 1. And THE RACKS' blocks as FORMULA functions.
{
  const g = G({ k: ['GATE'], v: ['VELOCITY'], e: ['FUNC', { mode: 2, rise: 0.002, fall: 0.02 }], x: ['GAIN'] }, [['k', 0, 'e', 'trig'], ['e', 0, 'x', 'in'], ['v', 0, 'x', 'amt'], ['x', 0, 'o', 'L']]);
  const c = MC.compile(g, 'K'), plain = MC.compile(G({ v: ['VCO'] }, [['v', 'saw', 'o', 'L']]), 'V');
  check(c.ok && c.prog.mc === 2 && plain.ok && plain.prog.mc === 1 && !MC.verify(Object.assign({}, c.prog, { mc: 1 })).ok && /LATER MICROCODE/.test(MC.verify(Object.assign({}, c.prog, { mc: 1 })).error),
    'a design that reads the key is microcode version 2 (refused as version 1); one that does not stays version 1, so an older engine plays it');
  const held = run(g, 0.05, null, null, { gate: 1, vel: 0.5 }).L, off = run(g, 0.05, null, null, { gate: 0, vel: 0.5 }).L, dflt = run(g, 0.05).L, end = held.length - 1;
  check(Math.abs(held[end] - 0.5) < 1e-6 && held[20] > 0 && held[20] < 0.2 && off.every(v => v === 0) && Math.abs(dflt[end] - 1) < 1e-6,
    'GATE into a FUNC held, times VELOCITY: up and held at the velocity (' + held[end].toFixed(3) + '); the key up, nothing; a machine not told (an insert), 1 and 1');
  // let go sample by sample, as a voice is: the core against the engine (voiceRun, a gate a sample)
  const n = 6000, gates = Array.from({ length: n }, (_, i) => i < 3000 ? 1 : 0), m = MC.machine(c.prog, 256), y = [];
  for (let i = 0; i < n; ++i) { m.note(gates[i], 0.8); y.push(m.run([0], [0], [0, 0, 0, 0]).L[0]); }
  const e = call('voiceRun', c.prog, new Array(n).fill(0), 256, [0, 0, 0, 0], gates, 0.8);
  check(!!e && y.every((v, i) => v === Math.fround(e[i])) && Math.abs(y[2999] - 0.8) < 1e-6 && y[3400] < 0.8 && y[3400] > 0.2 && y[4000] === 0,
    'the key let go a sample at a time: the envelope falls over FALL (0.8, ' + y[3400].toFixed(3) + ', ' + y[4000] + '), the core and the engine to the bit');
  // the rack blocks as formulas: the same as their nodes, sample for sample
  const fx = (f, opt) => { const gg = G({ f: ['EXPR'] }, [['i', 'L', 'f', 'a'], ['i', 'R', 'f', 'b'], ['f', 0, 'o', 'L']]); gg.nodes.find(q => q.id === 'f').f = f; const cc = MC.compile(gg, 'F'); if (!cc.ok) return { error: cc.error }; return run(gg, 0.25, src, src2, opt).L; };
  const src = new Float32Array(SR / 4), src2 = new Float32Array(SR / 4);
  for (let i = 0; i < src.length; ++i) { src[i] = Math.fround(0.8 * Math.sin(2 * Math.PI * 110 * i / SR)); src2[i] = (i % 2400) < 1200 ? 1 : 0; }
  const nodes = (ns, ws, opt) => run(G(ns, ws), 0.25, src, src2, opt).L, eq = (a, b) => Array.isArray(a) || a instanceof Float32Array ? a.length === b.length && a.every((v, i) => v === b[i]) && b.some(v => v !== 0) : false;
  const pairs = [
    ['ladder(vco(110), 800, 0.9)', nodes({ v: ['VCO', { hz: 110 }], l: ['LADDER', { hz: 800, res: 0.9 }] }, [['v', 'saw', 'l', 'in'], ['l', 0, 'o', 'L']])],
    ['fold(A, 3, 0.2)', nodes({ f: ['FOLD', { fold: 3, bias: 0.2 }] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L']])],
    ['slew(B, 0.01)', nodes({ s: ['SLEW', { up: 0.01, down: 0.01 }] }, [['i', 'R', 's', 'in'], ['s', 0, 'o', 'L']])],
    ['quant(A * 2, 2741)', nodes({ g: ['GAIN', { amt: 2 }], q: ['QUANT', { scale: 2741 }] }, [['i', 'L', 'g', 'in'], ['g', 0, 'q', 'in'], ['q', 0, 'o', 'L']])],
    ['sh(A, B)', nodes({ h: ['SH'] }, [['i', 'L', 'h', 'in'], ['i', 'R', 'h', 'trig'], ['h', 0, 'o', 'L']])],
    ['lpg(A, B, 100)', nodes({ l: ['LPG', { fall: 100 }] }, [['i', 'L', 'l', 'in'], ['i', 'R', 'l', 'ctl'], ['l', 0, 'o', 'L']])],
    ['func(B, 0.01, 0.02)', nodes({ f: ['FUNC', { rise: 0.01, fall: 0.02 }] }, [['i', 'R', 'f', 'trig'], ['f', 0, 'o', 'L']])],
    ['A * drift(3, 0.5)', nodes({ d: ['DRIFT', { rate: 3, depth: 0.5 }], m: ['MULT'] }, [['i', 'L', 'm', 'a'], ['d', 0, 'm', 'b'], ['m', 0, 'o', 'L']])],
  ];
  const wrong = pairs.filter(([f, want]) => !eq(fx(f), want)).map(([f]) => f + (fx(f).error ? ' (' + fx(f).error + ')' : ''));
  check(!wrong.length, 'THE RACKS\' blocks as FORMULA functions (ladder, fold, slew, quant, sh, lpg, func, drift), each the same as its node to the bit' + (wrong.length ? ': not ' + wrong.join(', ') : ''));
  const key = fx('func(gate(), 0.002, 0.02, 2) * velocity()', { gate: 1, vel: 0.25 });
  check(Math.abs(key[key.length - 1] - 0.25) < 1e-6 && !!MC.formula('vco(1) * velocity()').e && /NO FUNCTION/.test(MC.formula('ladderz(A)').error || ''), 'and gate() and velocity() in a formula: an envelope held at the velocity (' + key[key.length - 1].toFixed(3) + ')');
}

// ---------------------------------------------------------------- the tables, the verifier, THE BLOCKS' sounds
{
  const RACK = ['VCO', 'LADDER', 'FOLD', 'LPG', 'FUNC', 'SH', 'SLEW', 'QUANT', 'AND', 'OR', 'GREATER', 'DRIFT'];
  check(RACK.every(t => MC.NODES[t] && MC.NODES[t].about.length > 20 && MC.NODES[t].outs.length), 'every rack block in the node table, with its help');
  const price = Object.fromEntries(MC.OPS.map(o => [o[0], o[4]]));
  check(['BVCO', 'BLADDER', 'BFOLD', 'BLPG', 'BFUNC', 'BSH', 'BSLEW', 'BQUANT', 'BAND', 'BOR', 'BGT', 'BDRIFT'].every(o => price[o] >= 2), 'every rack instruction priced: ' + ['BVCO', 'BLADDER', 'BFOLD', 'BLPG', 'BFUNC', 'BSH', 'BSLEW', 'BQUANT', 'BAND', 'BDRIFT'].map(o => o + ' ' + price[o]).join(', '));
  const sounds = RACK.map(t => [t, MC.demoSound(t, 16000)]);
  check(sounds.every(([, s]) => s && rms(s.L) > 0.005 && s.L.every(Number.isFinite)), 'every rack block has a sound to hear it by (THE BLOCKS\' HEAR): ' + sounds.map(([t, s]) => t + ' ' + (s ? rms(s.L).toFixed(3) : 'none')).join(', '));
  const P = code => ({ mc: 1, name: 'X', lines: [], init: [], code }), bad = (code, why) => { const v = MC.verify(P(code)), e = call('microRun', P(code), [0], [0], [0, 0, 0, 0], 48000); return !v.ok && why.test(v.error) && e[0][0] === 0; };
  check(bad([['BVCO', 2, 0, 60, 0]], /OUT OF RANGE/) && bad([['BLADDER', 2, 0, 59, 0]], /OUT OF RANGE/) && bad([['BLPG', 2, 0, 58, 0]], /OUT OF RANGE/) && MC.verify(P([['BVCO', 2, 0, 59, 0]])).ok, 'refused: a rack instruction whose memory would run past K63');
  check(bad(Array.from({ length: 49 }, () => ['BVCO', 2, 0, 8, 0]), /48 OSCILLATORS AT MOST/), 'refused: a 49th oscillator');
  check(bad([['BVCO', 2, 0, 8, 65536]], /CONSTANT/) && bad([['BFUNC', 2, 0, 8, 3]], /CONSTANT/) && bad([['BSH', 2, 0, 8, 1.5]], /CONSTANT/) && bad([['BQUANT', 2, 0, 0, -1]], /CONSTANT/) && bad([['BLADDER', 2, 0, 4, 0]], /OUT OF RANGE/), 'refused: a register it names that is not there, a mode that is none, an input for its memory');
}

// ---------------------------------------------------------------- the engine plays them as the core does
{
  const same = (x, y) => (!Number.isFinite(x) && y == null) || x === Math.fround(y); // (the engine's JSON writes a NaN or an infinity as null)
  let bad = '', n = 0;
  for (const k of kept) {
    const o = k.opt || {}, e = call('microRun', k.prog, Array.from(k.l), Array.from(k.r), [50, 50, 50, 50], SR, o.scale == null ? 0xFFF : o.scale, o.key || 0, o.voice || 0, o.gate == null ? 1 : o.gate, o.vel == null ? 1 : o.vel);
    const at = e ? k.out.L.findIndex((v, i) => !same(v, e[0][i]) || !same(k.out.R[i], e[1][i])) : 0;
    if (at >= 0) { bad = MC.listing(k.prog).join(' / ').slice(0, 400) + ' at sample ' + at + ': ' + k.out.L[at] + ' against ' + (e && e[0][at]); break; }
    ++n;
  }
  check(!bad, 'the ' + kept.length + ' patches above play in the engine as in the core, to the last bit' + (bad ? ': ' + bad : ''));
  // random programs of the rack instructions (and a few of the others to feed them), on random blocks (the inserts' later
  // instructions call the engine's maths, musl, which the core's Math is not to the bit: tests/s88micro.cpp holds them)
  let seed = 1988; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  const IDX = Object.fromEntries(MC.OPS.map((o, i) => [o[0], i])), first = IDX.BVCO, last = IDX.KNOTE + 1, feed = ['BNOISE', 'BPHASE', 'BMULI', 'BADD', 'BMUL', 'BSIN', 'BK', 'KMULI', 'KADD'];
  // (and every later instruction the engine computes to the bit: the second batch's, the inserts', the KEY's and the
  // clock's; not BFN, KFN, QBP or the vectors (the engine's maths: tests/microops.test.mjs), nor the frame instructions
  // (tests/s88micro.cpp, tests/micro.test.mjs))
  const later = ['DLOOP', 'BCOMB', 'BSVF', 'BDIODE', 'TREAD', 'BDIV', 'BFLOOR', 'BROUND', 'BSEL', 'BENV', 'BSIDE', 'BCLOCK'].map(x => IDX[x]);
  const immOf = (nm, mx) => nm === 'DLOOP' || nm === 'BCOMB' ? rnd(mx + 1) & ~3 : nm === 'BSVF' ? rnd(256) + 256 * rnd(5) + 2048 * rnd(2) : nm === 'TREAD' ? rnd(mx + 1) & ~3 : mx ? (rnd(8) ? rnd(mx + 1) : 0) : 0;
  let exact = 0; bad = '';
  for (let t = 0; t < 400 && !bad; ++t) {
    const code = [], init = []; for (let k = 0; k < 40; ++k) init.push(rnd(4) ? (rnd(2000) - 1000) / (rnd(2) ? 250 : 25000) : 0);
    const len = 4 + rnd(20), up = rnd(4) ? -1 : rnd(len), upTo = Math.min(len, up + 1 + rnd(4)); // (now and then a stretch between BUP and BDOWN)
    for (let i = 0; i < len; ++i) {
      const arg = k => k === 'B' ? rnd(MC.NBUF) : k === 'K' ? rnd(40) : k === 'W' ? MC.KIN + rnd(30) + (rnd(4) ? 0 : 60) : 0; // (now and then past K63: version 2's registers)
      if (i === up) code.push([IDX.BUP, arg('B'), arg('B'), arg('W'), 0, 0]);
      let op;
      do op = rnd(3) ? (rnd(3) ? first + rnd(last - first) : later[rnd(later.length)]) : IDX[feed[rnd(feed.length)]];
      while (up >= 0 && i >= up && i < upTo && /^(DLOOP|BCOMB|BSIDE|BCLOCK)$/.test(String(MC.OPS[op][0]))); // (refused between UP and DOWN)
      const o = MC.OPS[op], nm = String(o[0]);
      const imm = o[0] === 'BMULI' ? (rnd(4000) - 2000) / 500 : immOf(nm, Number(o[8]) || 0);
      code.push([op, arg(o[1]), arg(o[2]), arg(o[3]), imm, rnd(5) ? 0 : 1]);
      if (up >= 0 && i === upTo - 1) code.push([IDX.BDOWN, arg('B'), arg('B'), arg('W'), 0, 0]);
    }
    const tables = [Array.from({ length: 64 + rnd(64) }, () => (rnd(2000) - 1000) / 1000)];
    const p = { mc: MC.VERSION, name: 'R', lines: [0.002 + rnd(20) / 1000], tables, init, code }, v = MC.verify(p);
    if (!v.ok) { bad = 'a random program refused: ' + v.error; break; }
    const m = 64 + rnd(300), inL = [], inR = []; for (let i = 0; i < m; ++i) { inL.push(Math.fround((rnd(2000) - 1000) / 1000)); inR.push(Math.fround(rnd(3) ? (rnd(2000) - 1000) / 1000 : rnd(2))); }
    const kn = [rnd(101), rnd(101), rnd(101), rnd(101)], sr = [48000, 44100, 256, 96][rnd(4)], scale = rnd(4096), key = rnd(12), voice = rnd(64), gate = rnd(2), vel = rnd(128) / 127;
    const side = rnd(3) ? Array.from({ length: m }, () => Math.fround((rnd(2000) - 1000) / 1000)) : null, note = rnd(3) ? 24 + rnd(80) : -1, running = rnd(4) ? 1 : 0;
    const bpm = 60 + rnd(120), tr = [bpm, rnd(64) + rnd(100) / 100, bpm * 4 / 60 / sr]; // (the clock: bpm, its place, sixteenths a sample)
    const a = MC.machine(p, sr, { scale, key, voice, gate, vel, side, note, running: !!running }).run(inL, inR, kn, tr[0], tr[1], tr[2]);
    const b = call('microRun', p, inL, inR, kn, sr, scale, key, voice, gate, vel, side, note, running, tr);
    const at = b ? a.L.findIndex((x, i) => !same(x, b[0][i]) || !same(a.R[i], b[1][i])) : 0;
    if (at >= 0) bad = JSON.stringify({ list: MC.listing(p), sr, kn, at, core: [a.L[at], a.R[at]], engine: b && [b[0][at], b[1][at]] }).slice(0, 1500); else ++exact;
  }
  check(!bad, exact + ' random programs of the rack instructions and the later exact ones (to BCLOCK) the same to the last bit in the core and the engine' + (bad ? ': ' + bad : ''));
}
// ---------------------------------------------------------------- a rack voice, LIVE (spec 52): the design run per voice
// A VCO at HZ 1 is the note's pitch there (a voice's rate is the samples a cycle), a LADDER's HZ a harmonic, and a time
// is real time. A voice's machine starts afresh at each note, so a NUMBER 1 into a FUNC's TRIG fires it at the note's start.
{
  const b64 = f => { let t = ''; for (let i = 0; i < 256; ++i) t += String.fromCharCode((Math.max(-127, Math.min(127, Math.round(f[i] * 127))) + 256) & 255); return Buffer.from(t, 'latin1').toString('base64'); };
  const g = G({ v: ['VCO', { hz: 1 }], one: ['NUMBER', { v: 1 }], e: ['FUNC', { mode: 0, rise: 0.002, fall: 0.2 }], amt: ['NUMBER', { v: 40 }], x: ['MULT'], lo: ['NUMBER', { v: 1.5 }], a: ['ADD'], f: ['LADDER', { res: 0.3 }] },
    [['one', 0, 'e', 'trig'], ['e', 0, 'x', 'a'], ['amt', 0, 'x', 'b'], ['x', 0, 'a', 'a'], ['lo', 0, 'a', 'b'], ['a', 0, 'f', 'hz'], ['v', 'saw', 'f', 'in'], ['f', 0, 'o', 'L']]);
  const c = MC.compile(g, 'RACK'), w = { mc: 1, name: 'RACK', lines: [], init: c.prog.init, code: c.prog.code };
  const entry = { mc: 1, name: 'RACK', tool: 'VOICE', lines: [], init: [], code: [], wave: w, defaults: [0, 50, 50, 50], gain: MC.voiceGain(w, false, [50, 50, 50]) }, frames = MC.voiceFrames(w, false, [50, 50, 50]).map(b64);
  const song = JSON.stringify({ v: 3, name: 'T', bpm: 120, key: 0, scale: 'MINOR', master: 80, micro: [entry], tables: [{ name: 'RACK', frames, design: 0 }],
    tracks: [{ name: 'A', mode: 0, level: 100, pan: 0, follow: 'OFF', patch: { name: 'P', algo: 11, filter: 0, level: 90, slop: 0, width: 0,
      ops: [{ type: 'TABLE', table: 'RACK', level: 100, pos: 0, unison: 1, vel: 0, live: 1, env: { a: 1, d: 100, s: 100, r: 30 } }], mod: [] },
      patterns: [{ name: 'A', len: 16, notes: [] }] }], scenes: [{ id: 's1', pats: [0] }], sections: [{ scene: 's1', bars: 8 }],
    fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }], mix: { gain: 0, monoBass: 0, comp: 0, glue: 0, tape: 0, limiter: 0, bits: 24, dither: 0 }, machine: { dac: 'CLEAN' } });
  const play = note => { call('setSong', song); for (let b = 0; b < 8; ++b) eng._s88_process(128); call('noteOn', 0, note, 100); const out = [];
    for (let b = 0; b < 375; ++b) { eng._s88_process(128); out.push(...eng.HEAPF32.subarray(eng._s88_out_left() >> 2, (eng._s88_out_left() >> 2) + 128)); }
    call('noteOff', 0, note); for (let b = 0; b < 40; ++b) eng._s88_process(128); return Float32Array.from(out); };
  const y = play(57), hi = play(69), m0 = spectrum(y, 600, 4096), m1 = spectrum(y, 30000, 4096), h = (m, k) => harm(m, 220 * 32768 / 4096, k);
  // (a 4096-point spectrum: 220 Hz at bin 18.8; its harmonics read by the loudest bin near each)
  const top = (m, lo, hi2) => { let s = 0; for (let i = lo; i < hi2; ++i) s += m[i] * m[i]; return Math.sqrt(s); };
  const pk = m => { let b = 1; for (let i = 2; i < 200; ++i) if (m[i] > m[b]) b = i; return b * SR / 4096; };
  check(c.ok && rms(y, 600, 4696) > 0.01 && Math.abs(pk(m1) - 220) < 12 && Math.abs(pk(spectrum(hi, 30000, 4096)) - 440) < 12, 'a rack voice LIVE in the engine: a VCO at HZ 1 plays the note (A3 ' + pk(m1).toFixed(0) + ' Hz, A4 ' + pk(spectrum(hi, 30000, 4096)).toFixed(0) + ')');
  const br0 = top(m0, 60, 2000) / top(m0, 10, 60), br1 = top(m1, 60, 2000) / top(m1, 10, 60);
  check(br0 > 4 * br1 && br1 < 0.2, 'and a FUNC fired at the note\'s start sweeps its LADDER shut: bright at first (' + br0.toFixed(3) + ' of the lows over 700 Hz), dull 0.6 s on (' + br1.toFixed(3) + ')');
  void h;
}
// ---------------------------------------------------------------- a rack voice LIVE lets go with its key (GATE), as loud as it was struck (VELOCITY)
// The operator's own envelope held open (S 100, R a second): what falls at the key's release is the design's FUNC on GATE.
{
  const b64 = f => { let t = ''; for (let i = 0; i < 256; ++i) t += String.fromCharCode((Math.max(-127, Math.min(127, Math.round(f[i] * 127))) + 256) & 255); return Buffer.from(t, 'latin1').toString('base64'); };
  const songOf = g => {
    const c = MC.compile(g, 'KEY'), w = { mc: c.prog.mc, name: 'KEY', lines: [], init: c.prog.init, code: c.prog.code };
    const entry = { mc: MC.VERSION, name: 'KEY', tool: 'VOICE', lines: [], init: [], code: [], wave: w, defaults: [0, 50, 50, 50], gain: MC.voiceGain(w, false, [50, 50, 50]) };
    return JSON.stringify({ v: 3, name: 'T', bpm: 120, key: 0, scale: 'MINOR', master: 80, micro: [entry], tables: [{ name: 'KEY', frames: MC.voiceFrames(w, false, [50, 50, 50]).map(b64), design: 0 }],
      tracks: [{ name: 'A', mode: 0, level: 100, pan: 0, follow: 'OFF', patch: { name: 'P', algo: 11, filter: 0, level: 90, slop: 0, width: 0,
        ops: [{ type: 'TABLE', table: 'KEY', level: 100, pos: 0, unison: 1, vel: 0, live: 1, env: { a: 1, d: 100, s: 100, r: 1000 } }], mod: [] },
        patterns: [{ name: 'A', len: 16, notes: [] }] }], scenes: [{ id: 's1', pats: [0] }], sections: [{ scene: 's1', bars: 8 }],
      fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }], mix: { gain: 0, monoBass: 0, comp: 0, glue: 0, tape: 0, limiter: 0, bits: 24, dither: 0 }, machine: { dac: 'CLEAN' } });
  };
  // 0.3 s held, then 0.3 s let go (128-sample blocks)
  const play = (song, vel) => { call('setSong', song); for (let b = 0; b < 8; ++b) eng._s88_process(128); call('noteOn', 0, 57, vel); const out = [];
    for (let b = 0; b < 225; ++b) { if (b === 113) call('noteOff', 0, 57); eng._s88_process(128); out.push(...eng.HEAPF32.subarray(eng._s88_out_left() >> 2, (eng._s88_out_left() >> 2) + 128)); }
    return Float32Array.from(out); };
  const voice = trig => G(Object.assign({ v: ['VCO', { hz: 1 }], e: ['FUNC', { mode: 2, rise: 0.005, fall: 0.08 }], vel: ['VELOCITY'], x: ['MULT'], y: ['GAIN'] }, trig === 'GATE' ? { k: ['GATE'] } : { k: ['NUMBER', { v: 1 }] }),
    [['k', 0, 'e', 'trig'], ['v', 'saw', 'x', 'a'], ['e', 0, 'x', 'b'], ['x', 0, 'y', 'in'], ['vel', 0, 'y', 'amt'], ['y', 0, 'o', 'L']]);
  const keyed = songOf(voice('GATE')), stuck = songOf(voice('NUMBER'));
  const a = play(keyed, 120), b = play(stuck, 120), soft = play(keyed, 40), at = 113 * 128;
  const heldA = rms(a, 4800, at), goneA = rms(a, at + 6000, at + 12000), heldB = rms(b, 4800, at), goneB = rms(b, at + 6000, at + 12000);
  check(a.every(Number.isFinite) && heldA > 0.02 && goneA < heldA * 0.02 && goneB > heldB * 0.3,
    'a rack voice LIVE lets go with its key: GATE into a held FUNC falls at note-off (' + heldA.toFixed(4) + ' held, ' + goneA.toFixed(5) + ' 0.125 s after); a NUMBER 1 in its place holds on, the operator\'s long release alone falling (' + (goneB / heldB).toFixed(2) + ' of its level)');
  const ratio = rms(soft, 4800, at) / heldA;
  check(Math.abs(ratio - 40 / 120) < 0.03, 'and VELOCITY is how hard the key was struck: velocity 40 against 120 plays ' + ratio.toFixed(3) + ' as loud (' + (40 / 120).toFixed(3) + ')');
}
process.exit(failures ? 1 : 0);
