// DSP-88's second batch of instructions (docs/STELLATE88.md 49.5): DLOOP, BCOMB, BSVF, BDIODE, BUP/BDOWN, TREAD. Each
// does what it says (a filter filters, a comb rings at its pitch, the oversampled drive aliases less, a table reads),
// the verifier refuses what it must, and random programs of them play in the engine (ui/s88engine.wasm, mc::Machine)
// as in the core (ui/os/core/micro.js), to the last bit: a block at a time, and a sample at a time as a voice.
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
vm.createContext(ctx);
vm.runInContext(readFileSync(ui('os/core/micro.js'), 'utf8'), ctx);
const MC = ctx.S88Micro, SR = 48000;
const require = createRequire(import.meta.url);
const S88Engine = require(ui('s88engine.js'));
const eng = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = eng.lengthBytesUTF8(s) + 1, p = eng._malloc(n); eng.stringToUTF8(s, p, n); return p; };
eng._s88_init(48000, 128);
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = eng._s88_call(a, b); eng._free(a); eng._free(b); const t = r ? eng.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
const IDX = Object.fromEntries(MC.OPS.map((o, i) => [o[0], i]));

// a program: code as [name, d, a, b, imm, f], init as { K: value }
const P = (code, init = {}, extra = {}) => {
  const k = new Array(128).fill(0); for (const [i, v] of Object.entries(init)) k[+i] = v;
  return Object.assign({ mc: MC.VERSION, name: 'T', lines: [], init: k, code: code.map(c => [IDX[c[0]], c[1] || 0, c[2] || 0, c[3] || 0, c[4] || 0, c[5] || 0]) }, extra);
};
const sine = (hz, n, amp = 0.5) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin(2 * Math.PI * hz * i / SR));
const both = (p, x, kn = [50, 50, 50, 50]) => {
  const a = MC.machine(p, SR).run(x, x, kn), e = call('microRun', p, Array.from(x), Array.from(x), kn, SR);
  const same = e && a.L.every((v, i) => v === Math.fround(e[0][i]));
  return { y: a.L, same };
};
// the level of a frequency in y (from..to), as a Goertzel filter finds it
const level = (y, hz, from = 0, to = y.length) => { let re = 0, im = 0; for (let i = from; i < to; ++i) { const w = 2 * Math.PI * hz * i / SR; re += y[i] * Math.cos(w); im += y[i] * Math.sin(w); } return 2 * Math.hypot(re, im) / (to - from); };
const db = x => 20 * Math.log10(x + 1e-12);

// ---------------------------------------------------------------- the verifier
{
  const v = (p, why) => { const r = MC.verify(p), e = call('microRun', p, [0.5], [0.5], [0, 0, 0, 0], SR); return !r.ok && why.test(r.error) && e && e[0][0] === 0; };
  check(v(P([['BUP', 2, 0, 8]]), /UP WITHOUT A DOWN/) && v(P([['BDOWN', 2, 0, 8]]), /DOWN WITHOUT/) && v(P([['BUP', 2, 0, 8], ['BABS', 2, 2], ['BUP', 3, 0, 20], ['BDOWN', 2, 2, 40]]), /UP INSIDE/)
    && v(P([['BUP', 2, 0, 8], ['BUP', 3, 0, 20, 1], ['BDOWN', 2, 2, 40]]), /UP INSIDE/) && v(P([['BUP', 2, 0, 8], ['BDOWN', 2, 2, 40], ['BDOWN', 3, 2, 60, 1]]), /ANOTHER RATE/),
    'BUP and BDOWN come in pairs, not nested (the core and the engine refuse the rest alike)');
  // (74.1) UPs side by side, and DOWNs: two signals into one faster part and two out, each as if it went alone
  for (const r of [0, 1, 2]) {
    const both = P([['BUP', 2, 0, 8, r], ['BUP', 3, 1, 20, r], ['BMUL', 4, 2, 3], ['BADD', 5, 2, 3], ['BDOWN', 0, 4, 32, r], ['BDOWN', 1, 5, 45, r]]);
    const x = Array.from({ length: 300 }, (_, i) => Math.fround(Math.sin(i * 0.9))), y = Array.from({ length: 300 }, (_, i) => Math.fround(Math.cos(i * 0.31)));
    const js = MC.machine(both, SR).run(x, y, []), e = call('microRun', both, x, y, [], SR);
    const sum = MC.machine(P([['BADD', 2, 0, 1], ['BUP', 2, 2, 8, r], ['BDOWN', 1, 2, 45, r]]), SR).run(x, y, []);
    check(js.L.every((s, i) => s === Math.fround(e[0][i]) && js.R[i] === Math.fround(e[1][i])) && js.R.every((s, i) => Math.abs(s - sum.R[i]) < 1e-6),
      'two signals share a faster part at X' + (2 << r) + ', the core and the engine to the bit');
  }
  check(v(P([['BUP', 2, 0, 8], ['DTAP', 2, 2, 0], ['BDOWN', 2, 2, 40]], {}, { lines: [0.1] }), /LINE BETWEEN/) && v(P([['DLOOP', 2, 0, 8, 0]]), /LINE IT DID NOT/) && v(P([['TREAD', 2, 0, 1, 0]]), /TABLE IT DID NOT/),
    'no line between UP and DOWN; DLOOP and BCOMB want a line asked for, TREAD a table');
  check(v(P([['TREAD', 2, 0, 1, 0]], {}, { tables: [[1]] }), /TABLE'S SIZE/) && v(P([], {}, { tables: [{ frames: 3, data: [1, 2, 3, 4] }] }), /TABLE'S SIZE/) && v(P([], {}, { tables: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]] }), /TOO MANY TABLES/),
    "a table's size is frames of two points or more; four tables at most");
  const up = MC.verify(P([['BUP', 2, 0, 8], ['BTANH', 2, 2], ['BDOWN', 2, 2, 40]])), flat = MC.verify(P([['BTANH', 2, 0]]));
  check(up.ok && up.cost === 12 + 2 * 8 + 12 && flat.cost === 8, 'between UP and DOWN a block instruction costs twice (UP, TANH, DOWN: ' + up.cost + ' cycles)');
}

// ---------------------------------------------------------------- each does what it says
{
  // BSVF: K8 Hz, K9 resonance into blocks; low passes 100 Hz and stops 8 kHz at 1 kHz, high the other way, band peaks
  const svf = mode => P([['BK', 4, 8], ['BK', 5, 9], ['BSVF', 0, 0, 20, 4 + 16 * 5 + 256 * mode]], { 8: 1000, 9: 0.2 });
  const n = 9600, lo = sine(100, n), hi = sine(8000, n), mid = sine(1000, n);
  const g = (mode, x, hz) => { const r = both(svf(mode), x); return { d: db(level(r.y, hz, 4800) / 0.5), same: r.same }; };
  const L1 = g(0, lo, 100), L2 = g(0, hi, 8000), H1 = g(2, lo, 100), H2 = g(2, hi, 8000), B1 = g(1, mid, 1000), B2 = g(1, hi, 8000);
  check(L1.d > -1 && L2.d < -30 && H1.d < -30 && H2.d > -1 && B1.d > B2.d + 12 && [L1, L2, H1, H2, B1, B2].every(x => x.same),
    'SVF at 1 kHz: LOW passes 100 Hz (' + L1.d.toFixed(1) + ' dB) and stops 8 kHz (' + L2.d.toFixed(1) + '), HIGH the other way (' + H1.d.toFixed(1) + ', ' + H2.d.toFixed(1) + '), BAND peaks; the engine the same');
}
{
  // BDIODE: a low-pass of 24 dB an octave; the resonance rings
  const dio = (hz, res) => P([['BK', 4, 8], ['BK', 5, 9], ['BDIODE', 0, 0, 20, 4 + 16 * 5]], { 8: hz, 9: res, 26: 1 });
  const n = 9600, a = both(dio(500, 0), sine(100, n)), b = both(dio(500, 0), sine(4000, n));
  const imp = new Float32Array(4800); imp[0] = 0.5;
  const r0 = both(dio(1000, 0), imp), r9 = both(dio(1000, 0.9), imp);
  const tail = y => Math.sqrt(y.slice(480, 2400).reduce((s, v) => s + v * v, 0));
  const l1 = db(level(a.y, 100, 4800) / 0.5), l2 = db(level(b.y, 4000, 4800) / 0.5);
  check(l1 > -8 && l2 < -45 && tail(r9.y) > 20 * tail(r0.y) && a.same && b.same && r0.same && r9.same,
    'DIODE at 500 Hz passes 100 Hz (' + l1.toFixed(1) + ' dB), stops 4 kHz (' + l2.toFixed(1) + '); at resonance 0.9 it rings; the engine the same');
}
{
  // BCOMB +: an impulse comes back every 1/Hz; - an octave down (every 2/Hz, the sign turned each time)
  const comb = mode => P([['BK', 4, 8], ['BCOMB', 0, 0, 20, 0 + 16 * 4 + 256 * mode]], { 8: 400, 20: 0, 21: 0.9, 22: 0 }, { lines: [0.05] });
  const imp = new Float32Array(2400); imp[0] = 0.5;
  const p = both(comb(0), imp), m = both(comb(1), imp), f = both(comb(2), imp);
  const peak = (y, from, to) => { let at = from; for (let i = from; i < to; ++i) if (Math.abs(y[i]) > Math.abs(y[at])) at = i; return at; };
  const p1 = peak(p.y, 10, 200), m1 = peak(m.y, 10, 200);
  check(p1 === 120 && p.y[p1] > 0 && m1 === 60 && m.y[m1] < 0 && p.same && m.same && f.same,
    'COMB + at 400 Hz comes back after 120 samples, - after 60 with the sign turned (its pitch the same, odd harmonics); the engine the same');
}
{
  // DLOOP: a plucked string: noise into a line read 109 samples back, fed back damped: its pitch 48000 / 109.5
  const n = 9600, x = new Float32Array(n); let s = 5; for (let i = 0; i < 109; ++i) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; x[i] = (s / 4294967296 - 0.5); }
  const p = P([['BK', 4, 8], ['DLOOP', 0, 0, 20, 0 + 16 * 4]], { 8: 109, 21: 0.995, 22: 0.5 }, { lines: [0.05] });
  const r = both(p, x), y = r.y;
  let best = 0, at = 0; for (let lag = 50; lag < 300; ++lag) { let c = 0; for (let i = 2000; i < 8000; ++i) c += y[i] * y[i + lag]; if (c > best) { best = c; at = lag; } }
  const e1 = Math.sqrt(y.slice(1000, 2000).reduce((q, v) => q + v * v, 0)), e2 = Math.sqrt(y.slice(8000, 9000).reduce((q, v) => q + v * v, 0));
  check(Math.abs(at - 110) <= 1 && e2 < e1 && e2 > 0.05 * e1 && r.same, 'DLOOP plucks a string: its period ' + at + ' samples (a delay of 109 and the damping\'s half), dying away; the engine the same');
}
{
  // BUP / BDOWN: driven hard, an 11 kHz sine's third harmonic (33 kHz) folds to 15 kHz; oversampled, far less
  const n = 9600, x = sine(11000, n, 0.9);
  const flat = both(P([['BMULI', 2, 0, 0, 6], ['BTANH', 0, 2]]), x), os = both(P([['BUP', 2, 0, 8], ['BMULI', 2, 2, 0, 6], ['BTANH', 2, 2], ['BDOWN', 0, 2, 20]]), x);
  const thru = both(P([['BUP', 2, 0, 8], ['BDOWN', 0, 2, 20]]), sine(1000, n)), th = thru.y;
  const a1 = db(level(flat.y, 15000, 2400)), a2 = db(level(os.y, 15000, 2400)), g = db(level(th, 1000, 2400) / 0.5), g2 = db(level(both(P([['BUP', 2, 0, 8], ['BDOWN', 0, 2, 20]]), sine(18000, n)).y, 18000, 2400) / 0.5);
  check(a2 < a1 - 25 && Math.abs(g) < 0.01 && Math.abs(g2) < 0.1 && flat.same && os.same && thru.same,
    'UP and DOWN: the fold at 15 kHz ' + a1.toFixed(0) + ' dB plain, ' + a2.toFixed(0) + ' oversampled; up and down flat (1 kHz ' + g.toFixed(3) + ' dB, 18 kHz ' + g2.toFixed(2) + '); the engine the same');
}
{
  // BCLEAN: a hard curve with no false tones, its loudness and its wait known, what stands still untouched
  const n = 9600, K = 12, clean = k => P([['BMULI', 2, 0, 0, [3, 1.5, 2, 4][k]], ['BCLEAN', 0, 2, K, k]], { [K]: 0.7 });
  const said = [], hard = [];
  for (let k = 0; k < 4; ++k) {
    const low = sine(150, n, 0.8), c = both(clean(k), low); hard.push(c.same);
    const off = db(level(c.y, 150, 3200) / level(both(P(k === 3 ? [['BMULI', 2, 0, 0, 4], ['BK', 3, 13], ['BFOLD', 0, 2, 14, 3]] : [['BMULI', 2, 0, 0, [3, 1.5, 2][k]], [['BTANH', 'BSAT', 'BCLIP'][k], 0, 2, 0, k === 2 ? 0.7 : 0]], { 13: 1, 14: 0, 15: 0 }), low).y, 150, 3200));
    // 5 kHz: the 7th harmonic (35 kHz) folds to 13 kHz
    const hi = both(clean(k), sine(5000, n, 0.8)); hard.push(hi.same, Math.abs(off) < 0.05, db(level(hi.y, 13000, 4800) / level(hi.y, 5000, 4800)) < -40);
    said.push(off.toFixed(3) + ' dB, ' + db(level(hi.y, 13000, 4800) / level(hi.y, 5000, 4800)).toFixed(0));
    const still = both(clean(k), new Float32Array(100).fill(0.25)); hard.push(still.same && still.y.every(v => v === still.y[0])); // (from the first sample)
    const bad = new Float32Array(200).fill(0.1); bad[50] = NaN; bad[51] = Infinity; const b = both(clean(k), bad); hard.push(b.y.slice(75).every(v => Number.isFinite(v) && Math.abs(v - b.y[10]) < 1e-6));
  }
  check(hard.every(Boolean), 'BCLEAN: tanh, cubic, clip and fold (level at 150 Hz against the plain curve, the 7th harmonic of 5 kHz folded): ' + said.join('; ') + '; steady in, steady out; a NaN gone in 24 samples; the engine the same' + (hard.every(Boolean) ? '' : ' ' + JSON.stringify(hard)));
}
{
  // TREAD: a table of a sine cycle played by a phase is a sine; two frames morph; a sample once and looped
  const N = 64, cyc = Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * i / N)), sq = Array.from({ length: N }, (_, i) => i < N / 2 ? 1 : -1);
  const tabs = [{ frames: 2, data: cyc.concat(sq) }, [0, 1, 2, 3, 4, 5, 6, 7]];
  const n = 4800, read = (frame, mode, t, rate) => P(mode === 0 ? [['BPHASE', 2, 8, 9], ['BK', 3, 10], ['TREAD', 0, 2, 3, t + 16 * mode]] : [['BPHASE', 2, 8, 9], ['BMULI', 2, 2, 0, rate], ['TREAD', 0, 2, 3, t + 16 * mode]], { 8: 0, 9: 440 / SR, 10: frame }, { tables: tabs });
  const s0 = both(read(0, 0, 0), new Float32Array(n)), s1 = both(read(1, 0, 0), new Float32Array(n));
  const err = s0.y.reduce((m, v, i) => Math.max(m, Math.abs(v - Math.sin(2 * Math.PI * 440 * (i + 1) / SR))), 0);
  const once = both(P([['BPHASE', 2, 8, 9], ['BMULI', 2, 2, 0, 64], ['TREAD', 0, 2, 0, 1 + 16]], { 8: 0, 9: 1 / 64 }, { tables: tabs }), new Float32Array(64));
  const loop = both(P([['BPHASE', 2, 8, 9], ['BMULI', 2, 2, 0, 64], ['TREAD', 0, 2, 0, 1 + 32]], { 8: 0, 9: 1 / 64 }, { tables: tabs }), new Float32Array(64));
  check(err < 0.005 && level(s1.y, 1320, 0) > 0.3 && level(s0.y, 1320, 0) < 0.01 && Math.abs(once.y[2] - 3) < 1e-6 && once.y[63] === 0 && Math.abs(loop.y[48] - 1) < 1e-6 && [s0, s1, once, loop].every(r => r.same),
    'TREAD plays a cycle (frame 0 a sine within ' + err.toFixed(4) + ', frame 1 a square), a sample once (silent past its end) and looped; the engine the same');
  // a table is the program's: its hash differs, and the engine and the core read the same
}

// ---------------------------------------------------------------- random programs: the core and the engine, to the bit
{
  let seed = 4242; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  const NEW = ['DLOOP', 'BCOMB', 'BSVF', 'BDIODE', 'TREAD', 'BCLEAN', 'BPOLES'], feed = ['BNOISE', 'BPHASE', 'BMULI', 'BADD', 'BMUL', 'BSIN', 'BK', 'BTANH', 'KMULI', 'KADD', 'BLADDER', 'BVCO', 'BQ', 'QLP'];
  const same = (x, y) => (!Number.isFinite(x) && y == null) || x === Math.fround(y);
  // two instructions keeping their memory in the same constants: a voice's decoded copy and the core then part by a few
  // units in the last place, a sample at a time (a block at a time they agree). No compiled graph does this, so not compared
  const KEEPS = { BUP: 12, BDOWN: 13, BSVF: 4, BDIODE: 6, BLADDER: 6, BPOLES: 6, BVCO: 8, BQ: 8, QLP: 8, BNOISE: 2, BPHASE: 2 };
  const shared = p => { const used = []; for (const c of p.code) { const nm = MC.OPS[c[0]][0], w = KEEPS[nm]; if (!w) continue; const at = nm === 'BNOISE' || nm === 'BPHASE' ? c[2] : c[3]; if (used.some(([a, z]) => at < z && a < at + w)) return true; used.push([at, at + w]); } return false; };
  let exact = 0, live = 0, bad = '';
  for (let t = 0; t < 300 && !bad; ++t) {
    const init = []; for (let k = 0; k < 64; ++k) init.push(rnd(4) ? (rnd(2000) - 1000) / (rnd(2) ? 250 : 25000) : rnd(3) ? 0 : 50 + rnd(5000));
    const lineOk = rnd(2) === 0, lines = lineOk ? [0.01 + rnd(10) / 100, 0.02] : [], tables = rnd(2) ? [Array.from({ length: 2 + rnd(300) }, () => (rnd(2000) - 1000) / 1000), { frames: 1 + rnd(4), data: [] }] : [];
    if (tables.length) { const t1 = tables[1]; t1.data = Array.from({ length: t1.frames * (2 + rnd(50)) }, () => (rnd(2000) - 1000) / 1000); }
    const code = [], len = 4 + rnd(20); let inside = false, ups = rnd(3) === 0;
    for (let i = 0; i < len; ++i) {
      if (ups && !inside && rnd(5) === 0) { code.push([IDX.BUP, rnd(16), rnd(16), 8 + rnd(20), 0, rnd(5) ? 0 : 1]); inside = true; continue; }
      if (inside && rnd(4) === 0) { code.push([IDX.BDOWN, rnd(16), rnd(16), 40 + rnd(20), 0, rnd(5) ? 0 : 1]); inside = false; continue; }
      let nm = rnd(2) ? NEW[rnd(NEW.length)] : feed[rnd(feed.length)];
      if ((nm === 'DLOOP' || nm === 'BCOMB') && (!lineOk || inside)) nm = 'BSVF';
      if (nm === 'TREAD' && !tables.length) nm = 'BDIODE';
      const op = IDX[nm], o = MC.OPS[op];
      const arg = k => k === 'B' ? rnd(MC.NBUF) : k === 'K' ? rnd(64) : k === 'W' ? MC.KIN + rnd(40) + (rnd(4) ? 0 : 60) : k === 'Q' ? rnd(16) : 0;
      let imm = o[8] ? (rnd(8) ? rnd(o[8] + 1) : 0) : nm === 'BMULI' ? (rnd(4000) - 2000) / 500 : nm === 'QLP' ? 0.5 + rnd(5) : nm === 'BQ' ? rnd(2) : 0;
      if (nm === 'BCOMB') imm = (imm & 0xFF) + 256 * rnd(3);
      if (nm === 'BSVF') imm = (imm & 0xFF) + 256 * rnd(5) + 2048 * rnd(2); // (+ 2048: clean)
      if (nm === 'DLOOP' || nm === 'BCOMB') imm = (imm & ~3) | rnd(lines.length);
      if (nm === 'TREAD') imm = rnd(2) + 16 * rnd(3);
      code.push([op, arg(o[1]), arg(o[2]), arg(o[3]), imm, rnd(5) ? 0 : 1]);
    }
    if (inside) code.push([IDX.BDOWN, rnd(16), rnd(16), 40, 0, 0]);
    const p = { mc: MC.VERSION, name: 'R', lines, init, code, tables }, v = MC.verify(p);
    if (!v.ok) { bad = 'a random program refused: ' + v.error + ' ' + JSON.stringify(code); break; }
    const m = 64 + rnd(300), inL = [], inR = []; for (let i = 0; i < m; ++i) { inL.push(Math.fround((rnd(2000) - 1000) / 1000)); inR.push(Math.fround(rnd(3) ? (rnd(2000) - 1000) / 1000 : rnd(2))); }
    const kn = [rnd(101), rnd(101), rnd(101), rnd(101)], sr = [48000, 44100, 256, 96000][rnd(4)];
    const a = MC.machine(p, sr).run(inL, inR, kn), b = call('microRun', p, inL, inR, kn, sr);
    const at = b ? a.L.findIndex((x, i) => !same(x, b[0][i]) || !same(a.R[i], b[1][i])) : 0;
    if (at >= 0) { bad = JSON.stringify({ list: MC.listing(p), sr, kn, at, core: [a.L[at], a.R[at]], engine: b && [b[0][at], b[1][at]] }).slice(0, 1500); break; }
    ++exact;
    if (lines.length || shared(p)) continue;
    // a sample at a time, as a voice plays (voiceRun): the gate let go partway
    const gates = inL.map((_, i) => i < m / 2 ? 1 : 0), mm = MC.machine(p, 256), y = [];
    for (let i = 0; i < m; ++i) { mm.note(gates[i], 0.8); y.push(mm.run([inL[i]], [inL[i]], kn).L[0]); }
    const e = call('voiceRun', p, inL, 256, kn, gates, 0.8);
    const at2 = e ? y.findIndex((x, i) => !same(x, e[i])) : 0;
    if (at2 >= 0) { bad = 'a sample at a time: ' + JSON.stringify({ list: MC.listing(p), at: at2, core: y[at2], engine: e && e[at2] }).slice(0, 1500); break; }
    ++live;
  }
  check(!bad, exact + ' random programs of the second batch the same to the last bit in the core and the engine (' + live + ' of them a sample at a time too)' + (bad ? ': ' + bad : ''));
}

// ---------------------------------------------------------------- the inserts' instructions and the vectors (49.3, 49.4)
// in the decoded executor: the core and the engine. Those that call no maths function to the bit (BDIV, BFLOOR, BROUND,
// BSEL, BENV, BSIDE, BCLOCK, KNOTE 2, a block at a time and, without vectors, a sample at a time); those that call one
// (BFN, KFN, QBP, VBANK and the vectors after it: the engine's musl, the core's Math) near, a millionth
{
  let seed = 4949; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  const EXACT = ['BDIV', 'BFLOOR', 'BROUND', 'BSEL', 'BENV', 'BSIDE', 'BCLOCK', 'KNOTE'], feedE = ['BNOISE', 'BPHASE', 'BMULI', 'BADD', 'BMUL', 'BSIN', 'BK', 'BTANH', 'KMULI', 'KADD', 'BQ', 'QLP', 'BGT', 'BSVF'];
  const NEAR = ['BFN', 'KFN', 'QBP', 'BQ'], feedN = ['BMULI', 'BADD', 'BMUL', 'BK', 'KMULI', 'KADD', 'BCLIP', 'BTANH'];
  const exactly = (x, y) => (!Number.isFinite(x) && y == null) || x === Math.fround(y);
  const nearly = (x, y) => (!Number.isFinite(x) && y == null) || (y != null && Math.abs(x - y) <= 1e-6 * (1 + Math.abs(y)));
  const counts = { exact: 0, live: 0, near: 0, vec: 0 }; let bad = '';
  for (let t = 0; t < 400 && !bad; ++t) {
    const near = t % 2 === 1, vec = near && rnd(2) === 0, ops = near ? NEAR : EXACT, feed = near ? feedN : feedE;
    const init = []; for (let k = 0; k < 64; ++k) init.push(rnd(4) ? (rnd(2000) - 1000) / (rnd(2) ? 250 : 25000) : rnd(3) ? 0 : 50 + rnd(5000));
    const code = [], len = 4 + rnd(20);
    for (let i = 0; i < len; ++i) {
      const nm = rnd(2) ? ops[rnd(ops.length)] : feed[rnd(feed.length)], op = IDX[nm], o = MC.OPS[op];
      const arg = k => k === 'B' ? rnd(MC.NBUF) : k === 'K' ? rnd(64) : k === 'W' ? MC.KIN + rnd(40) + (rnd(4) ? 0 : 60) : k === 'Q' ? rnd(16) : 0;
      let imm = o[8] ? (rnd(8) ? rnd(o[8] + 1) : 0) : nm === 'BMULI' ? (rnd(4000) - 2000) / 500 : nm === 'BCLIP' ? rnd(4) : /^Q(LP|BP)$/.test(nm) ? 0.5 + rnd(5) : nm === 'BQ' ? rnd(2) : 0;
      if (nm === 'BSVF') imm = (imm & 0xFF) + 256 * rnd(5) + 2048 * rnd(2);
      code.push([op, arg(o[1]), arg(o[2]), arg(o[3]), imm, rnd(5) ? 0 : 1]);
    }
    if (vec) { // a bank, then what the vectors do with it, into B0, B1
      const n = 1 + rnd(12), at = 8 + rnd(40), kb = (k = 0) => 8 + rnd(40 - k);
      init[at] = 40 + rnd(400); init[at + 1] = 500 + rnd(8000); init[at + 2] = 0.5 + rnd(80) / 10;
      code.push([IDX.VBANK, 0, rnd(16), at, n + (rnd(2) ? 64 : 0), 0]);
      code.push([IDX.VENV, 1, 0, kb(), 0, 0]);
      if (rnd(2)) code.push([IDX.VMUL, 2, 0, 1, 0, 0]); else code.push([IDX.VROT, 2, rnd(2), kb(), 0, 0]);
      code.push([IDX.VLANE, 3 + rnd(12), 2, 0, rnd(n), rnd(2)]);
      code.push(rnd(2) ? [IDX.VMIX, 0, 2, 8 + rnd(64 - 8 - n), 1, 0] : [IDX.VMIX, rnd(2), rnd(3), kb(), 0, rnd(2)]);
    }
    const p = { mc: MC.VERSION, name: 'R', lines: [], init, code }, v = MC.verify(p);
    if (!v.ok) { bad = 'a random program refused: ' + v.error + ' ' + JSON.stringify(code); break; }
    const m = 64 + rnd(300), inL = [], inR = [], side = []; for (let i = 0; i < m; ++i) { inL.push(Math.fround((rnd(2000) - 1000) / 1000)); inR.push(Math.fround(rnd(3) ? (rnd(2000) - 1000) / 1000 : rnd(2))); side.push(Math.fround((rnd(2000) - 1000) / 1000)); }
    const kn = [rnd(101), rnd(101), rnd(101), rnd(101)], sr = [48000, 44100, 96000][rnd(3)], hasSide = rnd(3) > 0, note = rnd(3) ? 36 + rnd(48) : -1, running = rnd(4) > 0;
    const bpm = 60 + rnd(120), pos = rnd(4000) / 7, inc = bpm / 15 / sr;
    const mc = MC.machine(p, sr); mc.setSide(hasSide ? side : null); mc.setTrack(note, running);
    const a = mc.run(inL, inR, kn, bpm, pos, inc), b = call('microRun', p, inL, inR, kn, sr, null, null, null, null, null, hasSide ? side : null, note, running, [bpm, pos, inc]);
    const same = near ? nearly : exactly, at = b ? a.L.findIndex((x, i) => !same(x, b[0][i]) || !same(a.R[i], b[1][i])) : 0;
    if (at >= 0) { bad = JSON.stringify({ near, list: MC.listing(p), sr, kn, at, core: [a.L[at], a.R[at]], engine: b && [b[0][at], b[1][at]] }).slice(0, 1500); break; }
    ++counts[vec ? 'vec' : near ? 'near' : 'exact'];
    if (vec || near) continue;
    // a sample at a time, as a voice plays (voiceRun: no KEY, the track's note -1)
    const gates = inL.map((_, i) => i < m / 2 ? 1 : 0), mm = MC.machine(p, 256), y = [];
    for (let i = 0; i < m; ++i) { mm.note(gates[i], 0.8); y.push(mm.run([inL[i]], [inL[i]], kn).L[0]); }
    const e = call('voiceRun', p, inL, 256, kn, gates, 0.8);
    const at2 = e ? y.findIndex((x, i) => !exactly(x, e[i])) : 0;
    if (at2 >= 0) { bad = 'a sample at a time: ' + JSON.stringify({ list: MC.listing(p), at: at2, core: y[at2], engine: e && e[at2] }).slice(0, 1500); break; }
    ++counts.live;
  }
  check(!bad, counts.exact + ' random programs of the inserts\' instructions the same to the last bit in the core and the engine (' + counts.live + ' a sample at a time too); ' +
    counts.near + ' of the maths functions and ' + counts.vec + ' of the vectors within a millionth' + (bad ? ': ' + bad : ''));
}

// ---------------------------------------------------------------- (spec 72, version 4) SAMPLE regions and sixteen knobs:
// random programs with a region (feedback through registers read before they are written, lines inside), sixteen knobs
// read, in the core and the engine to the last bit; the verifier's refusals and prices the same
{
  const V = p => { const a = MC.verify(p), b = call('microVerify', p); return a.ok === b.ok && a.cost === b.cost && (a.ok || a.error === b.error); };
  const bad = [[['SAMPLE', 0]], [['END', 0]], [['SAMPLE', 0], ['SAMPLE', 0], ['END', 0]], [['SAMPLE', 0], ['BSIDE', 2, 0, 0, 0], ['END', 0]], [['SAMPLE', 0], ['BUP', 2, 0, 8], ['BDOWN', 2, 2, 20], ['END', 0]],
    [['KSET', 130, 0, 0, 1]], [['SAMPLE', 0], ['VBANK', 0, 2, 8, 4], ['END', 0]]];
  const lines = P([['SAMPLE', 0], ['DWRITE', 0, 0], ['END', 0], ['BSET', 2, 0, 0, 1], ['DTAP', 3, 2, 0]], {}, { lines: [0.1] });
  const big = P([['BSET', 2, 0, 0, 0.01], ['DTAP', 3, 2, 0], ['DWRITE', 0, 0]], {}, { lines: [10, 2, 1, 1, 1, 1, 1, 1] });
  const ok = bad.every(c => { const p = P(c); return !MC.verify(p).ok && V(p); }) && !MC.verify(lines).ok && V(lines) && MC.verify(big).ok && V(big) && MC.verify(big).cost === 2 + 10 + 2 + 29;
  check(ok, 'the verifier on SAMPLE regions, knobs written and the priced lines: the core and the engine refuse and price alike');
}
{
  let seed = 7272; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  const OPSR = ['BADD', 'BSUB', 'BMUL', 'BMULI', 'BADDK', 'BMULK', 'BTANH', 'BSAT', 'BMOV', 'BK', 'BCLIP', 'BMIN', 'BLAG', 'BSVF', 'BQ', 'KADD', 'KMULI', 'KLAST', 'BSEL', 'BENV', 'BPHASE', 'KCMP', 'BCMP', 'KSEL'];
  const exactly = (x, y) => (!Number.isFinite(x) && y == null) || x === Math.fround(y);
  let n = 0, bad = '';
  for (let t = 0; t < 150 && !bad; ++t) {
    const init = new Array(192).fill(0); for (let k = 8; k < 128; ++k) init[k] = rnd(4) ? (rnd(2000) - 1000) / (rnd(2) ? 2500 : 250) : rnd(3) ? 0 : 50 + rnd(5000);
    for (let k = 140; k < 192; ++k) init[k] = (rnd(2000) - 1000) / 2500;
    const one = () => {
      const nm = OPSR[rnd(OPSR.length)], op = IDX[nm], o = MC.OPS[op];
      const arg = k => k === 'B' ? rnd(MC.NBUF) : k === 'K' ? (rnd(4) ? rnd(64) : 128 + rnd(12)) : k === 'W' ? (rnd(3) ? MC.KIN + rnd(40) : 140 + rnd(40)) : k === 'Q' ? rnd(16) : 0;
      let imm = o[8] ? rnd(o[8] + 1) : nm === 'BMULI' ? (rnd(4000) - 2000) / 2100 : nm === 'BCLIP' ? 1 + rnd(3) : nm === 'BLAG' ? rnd(100) / 100 : nm === 'BQ' ? rnd(2) : 0;
      if (nm === 'BSVF') imm = (imm & 0xFF) + 256 * rnd(5) + 2048 * rnd(2);
      return [op, arg(o[1]), arg(o[2]), arg(o[3]), imm, rnd(6) ? 0 : 1];
    };
    const code = [[IDX.QLP, 0, 8, 0, 1], [IDX.QLP, 1, 9, 0, 2]];
    for (let i = rnd(4); i > 0; --i) code.push(one());
    code.push([IDX.SAMPLE, 0, 0, 0, 0, 0]);
    const lns = rnd(2) ? [0.01 + rnd(10) / 1000] : [];
    for (let i = 2 + rnd(10); i > 0; --i) code.push(one());
    if (lns.length) { code.push([IDX.BK, 13, 10, 0, 0, 0]); code.push([IDX.DTAP, 14, 13, 0, 0, 0]); code.push([IDX.DWRITE, 0, rnd(16), 0, 0, 0]); init[10] = 1 + rnd(200); if (rnd(2)) code.push([IDX.DLOOP, rnd(16), rnd(16), 150, 0 + 16 * 13, 0]); }
    code.push([IDX.END, 0, 0, 0, 0, 0]);
    for (let i = rnd(4); i > 0; --i) code.push(one());
    if (rnd(2)) { code.push([IDX.SAMPLE, 0, 0, 0, 0, 0]); for (let i = 1 + rnd(5); i > 0; --i) code.push(one()); code.push([IDX.END, 0, 0, 0, 0, 0]); }
    init[150] = 0; init[151] = 0.3 + rnd(60) / 100; init[152] = rnd(10) / 10;
    const p = { mc: 4, name: 'R', lines: lns, init, code }, v = MC.verify(p);
    if (!v.ok) { bad = 'a random program refused: ' + v.error + ' ' + JSON.stringify(code); break; }
    const m = 32 + rnd(300), inL = [], inR = []; for (let i = 0; i < m; ++i) { inL.push(Math.fround((rnd(2000) - 1000) / 1000)); inR.push(Math.fround((rnd(2000) - 1000) / 1000)); }
    const kn = Array.from({ length: 16 }, () => rnd(101)), sr = [48000, 44100][rnd(2)];
    const a = MC.machine(p, sr).run(inL, inR, kn), b = call('microRun', p, inL, inR, kn, sr);
    const at = b ? a.L.findIndex((x, i) => !exactly(x, b[0][i]) || !exactly(a.R[i], b[1][i])) : 0;
    if (at >= 0) { bad = JSON.stringify({ list: MC.listing(p), sr, kn, at, core: [a.L[at], a.R[at]], engine: b && [b[0][at], b[1][at]] }).slice(0, 2000); break; }
    ++n;
  }
  // the factory's own, a sample at a time, on noise: the same
  let s = 9; const noise = Array.from({ length: 3000 }, () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return Math.fround(((s >>> 8) / (1 << 24) - 0.5) * 0.6); });
  const vm2 = { console, Math, Number, Object, Array, Map, Set, String, Error, JSON, Float32Array, Float64Array, Uint8Array }; vm2.window = vm2; vm.createContext(vm2);
  vm.runInContext(readFileSync(ui('os/core/micro.js'), 'utf8'), vm2); vm.runInContext(readFileSync(ui('os/core/micro-ported.js'), 'utf8'), vm2);
  const near = (x, y) => exactly(x, y) || Math.abs(x - y) <= 1e-8; // (node's sine and exponential are its own, the last bit of a sample apart from the engine's)
  const ownBad = Object.keys(vm2.S88Micro.OWN).filter(nm => { const p = vm2.S88Micro.OWN[nm], k = [55, 80, 40, 30], a = vm2.S88Micro.machine(p, SR).run(noise, noise, k), b = call('microRun', p, noise, noise, k, SR); return !(b && a.L.every((x, i) => near(x, b[0][i]) && near(a.R[i], b[1][i]))); });
  check(!bad && !ownBad.length, n + ' random programs with SAMPLE regions (feedback, lines inside, sixteen knobs) the same to the last bit in the core and the engine; the factory\'s own too, to 1e-8 (' + Object.keys(vm2.S88Micro.OWN).length + ')' + (bad ? ': ' + bad : '') + (ownBad.length ? ': not ' + ownBad.join(', ') : ''));
  // (spec 73) the newer instructions' nodes compiled: CLOCK, FEEDBACK, UP .. DOWN, TABLE, the band bank, the same in both
  const G = (nodes, wires) => ({ nodes: Object.entries(nodes).map(([id, [type, p]]) => ({ id, type, p: p || {} })), wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) });
  const o2 = id => [[id, 0, 'o', 'L'], [id, 0, 'o', 'R']];
  const graphs = {
    CLOCK: G({ i: ['IN'], o: ['OUT'], c: ['CLOCK', { beats: 0.5 }], m: ['MULT'] }, [['i', 'L', 'm', 'a'], ['c', 0, 'm', 'b'], ...o2('m')]),
    FEEDBACK: G({ i: ['IN'], o: ['OUT'], f: ['FEEDBACK', { secs: 0.0013, fb: 0.7, damp: 0.3 }] }, [['i', 'L', 'f', 'in'], ...o2('f')]),
    UP: G({ i: ['IN'], o: ['OUT'], u: ['UP'], d: ['FOLD', { fold: 5 }], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'in'], ['d', 0, 'w', 'in'], ...o2('w')]),
    TABLE: G({ i: ['IN'], o: ['OUT'], t: ['TABLE', { mode: 1, wave: 5 }] }, [['i', 'L', 't', 'in'], ...o2('t')]),
    BANK: G({ i: ['IN'], o: ['OUT'], b: ['BANK', { bands: 8 }], e: ['ENVS'], t: ['TURN'], x: ['TIMES'], s: ['SPREAD'] }, [['i', 'L', 'b', 'in'], ['b', 0, 'e', 'bands'], ['e', 0, 't', 'bands'], ['t', 0, 'x', 'a'], ['b', 0, 'x', 'b'], ['x', 0, 's', 'bands'], ['s', 'L', 'o', 'L'], ['s', 'R', 'o', 'R']]),
  };
  const nodeBad = Object.entries(graphs).filter(([nm, g]) => { const c = MC.compile(g); if (!c.ok) return true; const k = [50, 50, 50, 50], a = MC.machine(c.prog, SR).run(noise, noise, k, 120, 0, 120 / 15 / SR), b = call('microRun', c.prog, noise, noise, k, SR, null, null, null, null, null, null, null, null, [120, 0, 120 / 15 / SR]); return !(b && a.L.every((x, i) => exactly(x, b[0][i]) && exactly(a.R[i], b[1][i]))); }).map(([nm]) => nm);
  check(!nodeBad.length, 'the newer instructions\' nodes (CLOCK, FEEDBACK, UP and DOWN, TABLE, BANK) compiled, the same to the last bit in the core and the engine' + (nodeBad.length ? ': not ' + nodeBad.join(', ') : ''));
}

// ---------------------------------------------------------------- (spec 74, plan 1q) the rates: x2, x4, x8, /2, /4 around
// a part, a SAMPLE region inside or not: the verifier's answers and prices the same, random programs the same to the bit;
// a program of block instructions alone the same however the core's runs cut the samples (the half-bands and the
// samples a rate down takes follow the samples run since the start, not the chunk)
{
  const V = p => { const a = MC.verify(p), b = call('microVerify', p); return a.ok === b.ok && a.cost === b.cost && (a.ok || a.error === b.error); };
  const cases = [0, 1, 2, 3, 4].flatMap(r => [P([['BUP', 2, 0, 8, r], ['BTANH', 2, 2], ['BDOWN', 2, 2, 20, r]]), P([['BUP', 2, 0, 8, r], ['SAMPLE', 0], ['BLAG', 2, 2, 40, 0.1], ['END', 0], ['BDOWN', 2, 2, 20, r]])])
    .concat([P([['BUP', 2, 0, 8, 1], ['BDOWN', 2, 2, 20, 3]]), P([['BUP', 2, 0, 8, 2], ['BDOWN', 2, 2, 20, 2]], {}, { mc: 3 }), P([['BUP', 2, 0, 8, 7], ['BDOWN', 2, 2, 20, 7]])]);
  check(cases.every(V) && cases.slice(0, 10).every(p => MC.verify(p).ok) && cases.slice(10).every(p => !MC.verify(p).ok), 'the rates: the verifier\'s answers and prices the same in the core and the engine (each rate, a region inside, a DOWN at another rate, version 3, a rate of 7)');
  let seed = 7474; const rnd = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % k; };
  const OPSB = ['BADD', 'BSUB', 'BMUL', 'BMULI', 'BTANH', 'BSAT', 'BMOV', 'BCLIP', 'BMIN', 'BLAG', 'BFOLD', 'BSVF'], OPSK = ['BK', 'BADDK', 'BQ', 'QLP', 'KLAST', 'KADD', 'BPHASE'];
  const exactly = (x, y) => (!Number.isFinite(x) && y == null) || x === Math.fround(y);
  let n = 0, cut = 0, bad = '';
  for (let t = 0; t < 200 && !bad; ++t) {
    const pool = rnd(2) ? OPSB : OPSB.concat(OPSK);
    const init = new Array(192).fill(0); for (let k = 8; k < 128; ++k) init[k] = rnd(4) ? (rnd(2000) - 1000) / 2500 : rnd(3) ? 0 : 50 + rnd(5000);
    const one = () => {
      const nm = pool[rnd(pool.length)], op = IDX[nm], o = MC.OPS[op];
      const arg = k => k === 'B' ? rnd(MC.NBUF) : k === 'K' ? rnd(64) : k === 'W' ? MC.KIN + 20 + rnd(40) : k === 'Q' ? rnd(16) : 0;
      let imm = o[8] ? rnd(o[8] + 1) : nm === 'BMULI' ? (rnd(4000) - 2000) / 1500 : nm === 'BCLIP' ? 1 + rnd(3) : nm === 'BLAG' ? rnd(100) / 100 : nm === 'BQ' ? rnd(2) : nm === 'QLP' ? 0.5 + rnd(4) : 0;
      if (nm === 'BSVF') imm = (imm & 0xFF) + 256 * rnd(5) + 2048 * rnd(2);
      return [op, arg(o[1]), arg(o[2]), arg(o[3]), imm, rnd(6) ? 0 : 1];
    };
    const code = [];
    for (let i = rnd(3); i > 0; --i) code.push(one());
    for (let pr = 1 + rnd(2); pr > 0; --pr) {
      const r = rnd(5);
      code.push([IDX.BUP, rnd(16), rnd(16), 8 + 13 * pr, r, rnd(6) ? 0 : 1]);
      for (let i = rnd(4); i > 0; --i) code.push(one());
      if (rnd(2)) { code.push([IDX.SAMPLE, 0, 0, 0, 0, 0]); for (let i = 1 + rnd(5); i > 0; --i) code.push(one()); code.push([IDX.END, 0, 0, 0, 0, 0]); }
      for (let i = rnd(3); i > 0; --i) code.push(one());
      code.push([IDX.BDOWN, rnd(16), rnd(16), 40 + 13 * pr, r, rnd(6) ? 0 : 1]);
      for (let i = rnd(3); i > 0; --i) code.push(one());
    }
    const p = { mc: 4, name: 'R', lines: [], init, code }, v = MC.verify(p);
    if (!v.ok) { bad = 'a random program refused: ' + v.error + ' ' + JSON.stringify(code); break; }
    const m = 32 + rnd(400), inL = [], inR = []; for (let i = 0; i < m; ++i) { inL.push(Math.fround((rnd(2000) - 1000) / 1000)); inR.push(Math.fround((rnd(2000) - 1000) / 1000)); }
    const kn = [rnd(101), rnd(101), rnd(101), rnd(101)], sr = [48000, 44100][rnd(2)];
    const a = MC.machine(p, sr).run(inL, inR, kn), b = call('microRun', p, inL, inR, kn, sr);
    const at = b ? a.L.findIndex((x, i) => !exactly(x, b[0][i]) || !exactly(a.R[i], b[1][i])) : 0;
    if (at >= 0) { bad = JSON.stringify({ list: MC.listing(p), sr, kn, at, core: [a.L[at], a.R[at]], engine: b && [b[0][at], b[1][at]] }).slice(0, 2000); break; }
    ++n;
  }
  // a clean chain (each register written before it is read) at each rate, a region inside or not: the core's cut in runs
  // of 1 to 70 samples, the engine's in one
  for (let r = 0; r < 5 && !bad; ++r) for (const reg of [false, true]) {
    const code = [['BUP', 2, 0, 8, r], ['BMULI', 2, 2, 0, 3], ['BTANH', 2, 2], ['BLAG', 3, 2, 40, 0.3]].concat(reg ? [['SAMPLE', 0], ['BMULI', 4, 4, 0, 0.8], ['BMULI', 5, 3, 0, 0.2], ['BADD', 4, 4, 5], ['BMOV', 6, 4], ['END', 0]] : [['BMOV', 6, 3]])
      .concat([['BDOWN', 7, 6, 60, r], ['BMOV', 0, 7], ['BMOV', 1, 7]]);
    const p = P(code);
    const m = 2000, inL = Array.from({ length: m }, () => Math.fround((rnd(2000) - 1000) / 1000)), b = call('microRun', p, inL, inL, [50, 50, 50, 50], SR);
    const mc2 = MC.machine(p, SR), yL = [];
    for (let i0 = 0; i0 < m;) { const k = Math.min(m - i0, 1 + rnd(70)); yL.push(...mc2.run(inL.slice(i0, i0 + k), inL.slice(i0, i0 + k), [50, 50, 50, 50]).L); i0 += k; }
    const at2 = b ? yL.findIndex((x, i) => !exactly(x, b[0][i])) : 0;
    if (at2 >= 0) bad = 'cut: rate ' + r + (reg ? ' (a region)' : '') + ' at ' + at2;
    else ++cut;
  }
  check(!bad, n + ' random programs with rates (x2, x4, x8, /2, /4; a region inside some) the same to the last bit in the core and the engine; ' + cut + ' clean chains at each rate the same cut in runs of 1 to 70' + (bad ? ': ' + bad : ''));
  // a DESIGN: an UP at each rate round a FOLD, and a Z1 loop inside one, compiled the same in both
  const G = (nodes, wires) => ({ nodes: Object.entries(nodes).map(([id, [type, pp]]) => ({ id, type, p: pp || {} })), wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) });
  let s = 11; const noise = Array.from({ length: 2000 }, () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return Math.fround(((s >>> 8) / (1 << 24) - 0.5) * 0.6); });
  const gs = [0, 1, 2, 3, 4].map(r => G({ i: ['IN'], o: ['OUT'], u: ['UP', { rate: r }], d: ['FOLD', { fold: 5 }], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'in'], ['d', 0, 'w', 'in'], ['w', 0, 'o', 'L'], ['w', 0, 'o', 'R']]))
    .concat([G({ i: ['IN'], o: ['OUT'], u: ['UP', { rate: 3 }], a: ['ADD'], z: ['Z1'], g: ['GAIN', { amt: 0.9 }], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'a', 'a'], ['a', 0, 'z', 'in'], ['z', 0, 'g', 'in'], ['g', 0, 'a', 'b'], ['a', 0, 'w', 'in'], ['w', 0, 'o', 'L'], ['w', 0, 'o', 'R']])]);
  const gBad = gs.map((g, i) => { const c = MC.compile(g); if (!c.ok) return i + ' ' + c.error; const want = i === 5 ? 3 : i; const bu = c.prog.code.find(x => x[0] === 'BUP'), bd = c.prog.code.find(x => x[0] === 'BDOWN'); if ((bu[4] || 0) !== want || (bd[4] || 0) !== want || (want > 0) !== (c.prog.mc === 4)) return i + ' rate'; if (i === 5 && !c.prog.code.some(x => x[0] === 'SAMPLE')) return i + ' no region'; const k = [50, 50, 50, 50], a = MC.machine(c.prog, SR).run(noise, noise, k), b = call('microRun', c.prog, noise, noise, k, SR); return b && a.L.every((x, j) => exactly(x, b[0][j])) ? '' : i + ' differs'; }).filter(x => x);
  check(!gBad.length, 'DESIGN: an UP at each rate (its DOWN at the same), and a one-sample loop inside a /2, compiled and the same to the bit in both' + (gBad.length ? ': ' + gBad.join(', ') : ''));
}

if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
console.log('all passed');
