// The microcode's compiler in the core (docs/STELLATE88.md section 49; ui/os/core/micro.js, S88Micro.compile): a graph
// of nodes (DESIGN's patch) to a program the engine runs. What it refuses and why, what it leaves out, the order it
// keeps (a delay read before it is written), its price as the engine's; and, through the browser's engine
// (ui/s88engine.wasm), a song with compiled USER inserts: IN to OUT plays the song bit for bit as without it, a GAIN of
// 0 silences the tracks, a filter and a delay are heard.
//   node tests/micro.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { programs } from '../tools/micro-programs.mjs';
import { banks } from './banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = (/** @type {string} */ f) => join(root, 'ui', f);
let failures = 0;
/** @param {boolean} ok @param {string} what */
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const ctx = { console, Math, Number, Object, Array, Map, Set, String, Error, JSON };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(ui('os/core/micro.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(ui('os/core/micro-frame.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(ui('os/core/micro-ported.js'), 'utf8'), ctx);
const MC = ctx.S88Micro;
for (const name of ['spl', 'spl-bands', 'spl-effect'])
  vm.runInContext(readFileSync(ui('os/core/' + name + '.js'), 'utf8'), ctx);
{
  const rows=MC.instructionRows({code:[['KSET',8,0,0,20],['KSET',9,0,0,60],
    ['KCMP',10,0,1,1],['KSEL',8,9,10],['BK',0,8]]});
  check(rows[2].args[3]==='<=' && rows[3].sources.slice().sort().join(',')==='0,1,2' && rows[4].sources.join(',')==='3',
    'selection traces the fallback, alternative and condition before writing its result');
}
{
  const rows = MC.instructionRows({ code: [
    ['KSET', 9, 0, 0, 4], ['KMUL', 9, 9, 9], ['KADD', 10, 9, 1], ['KSET', 9, 0, 0, 1], ['KSUB', 11, 10, 9]
  ] });
  check(JSON.stringify(rows.map(r => r.sources)) === '[[],[0],[1],[],[2,3]]', 'listing tracks direct register inputs across in-place edits and overwrites');
}

// a graph from a short form: nodes { id: [type, params] }, wires [[from, out, to, in]]
const G = (nodes, wires) => ({ nodes: Object.entries(nodes).map(([id, [type, p]]) => ({ id, type, p: p || {} })), wires: wires.map(([from, out, to, inp]) => ({ from, out, to, in: inp })) });
const thru = () => G({ i: ['IN'], o: ['OUT'] }, [['i', 'L', 'o', 'L'], ['i', 'R', 'o', 'R']]);

// ---- (49.6) the frame instructions: spectra and convolution, the core's as the engine's (tests/s88micro.cpp the same)
{
  const FR = ctx.S88MicroFrame, SR = 48000;
  const noise = (n, seed) => { let s = seed >>> 0; const x = new Float32Array(n); for (let i = 0; i < n; ++i) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; x[i] = Math.fround(((s >>> 8) / (1 << 23) - 1) * 0.5); } return x; };
  const dbErr = (y, ref, from) => { let e = 0, r = 0; for (let i = from; i < y.length; ++i) { e += (y[i] - ref[i]) ** 2; r += ref[i] ** 2; } return 10 * Math.log10(e / r + 1e-300); };
  for (const N of FR.SIZES) {
    const p = { mc: 3, name: 'RT', lines: [], init: [], frames: [N], code: [['FFT', 0, 0, 0], ['IFFT', 0, 0, 0]] };
    const v = MC.verify(p), mm = MC.machine(p, SR), x = noise(8 * N, 7), y = mm.run(x, x, [0, 0, 0, 0]).L, ref = new Float32Array(x.length);
    for (let i = N; i < x.length; ++i) ref[i] = x[i - N];
    const e = dbErr(y, ref, 2 * N);
    check(v.ok && v.latency === N && mm.latency === N && e < -90, 'FFT then IFFT at ' + N + ': the input a frame late (' + e.toFixed(0) + ' dB; ' + v.cost + ' cycles, ' + v.latency + ' samples late)');
  }
  const refusedP = (p, why, what) => { const v = MC.verify({ mc: 3, name: 'X', lines: [], init: [], ...p }); check(!v.ok && why.test(v.error), what + ' (' + v.error + ')'); };
  refusedP({ frames: [1024], code: [['IFFT', 0, 0, 0]] }, /READ BEFORE/i, 'refused: a spectrum heard before it is made');
  refusedP({ frames: [1024, 512], code: [['FFT', 0, 0, 0], ['FBLUR', 1, 0, 8]] }, /TWO SIZES/i, 'refused: spectra of two sizes');
  refusedP({ frames: [1000], code: [] }, /256, 512/, 'refused: a spectrum of 1000');
  refusedP({ irs: [['@SHEET', 0.5]], code: [['CONV', 0, 0, 0, 0]] }, /50 MS/, 'refused: an impulse over 50 ms');
  // CONV against the impulse's direct form: the factory's and a sample's
  const direct = (x, h) => { const y = new Float64Array(x.length); for (let i = 0; i < x.length; ++i) { let a = 0; for (let j = 0; j < h.length && j <= i; ++j) a += h[j] * x[i - j]; y[i] = a; } return y; };
  const sample = noise(2400, 99);
  for (const [nm, secs, what] of [['@BOX 1X12', 0.02, 'the factory\'s BOX 1X12'], ['THUD', 0.05, 'a sample\'s 50 ms']]) {
    const p = { mc: 3, name: 'C', lines: [], init: [], irs: [[nm, secs]], code: [['CONV', 0, 0, 0, 0]] };
    const v = MC.verify(p), mm = MC.machine(p, SR, { impulse: n => n === 'THUD' ? { data: sample, rate: 48000 } : null });
    const h = nm[0] === '@' ? FR.factoryImpulse(FR.impulseIndex(nm), 0, SR, secs) : FR.sampleImpulse(sample, 48000, SR, secs);
    const x = noise(12000, 3), y = mm.run(x, x, [0, 0, 0, 0]).L, ref = direct(x.map(Math.fround), h);
    const e = dbErr(y, ref, 0);
    check(v.ok && v.latency === 0 && e < -80, 'CONV through ' + what + ': its direct form (' + e.toFixed(0) + ' dB; ' + v.cost + ' cycles, none late)');
  }
  // the CONVOLVER's partitions (64, 512, 4096), stereo, against the direct form of 0.3 s
  {
    const n = Math.floor(0.3 * SR), hl = FR.factoryImpulse(1, 0, SR, 0.3), hr = FR.factoryImpulse(1, 1, SR, 0.3);
    const cv = FR.makeConvolver([hl, hr], 2, [64, 512, 4096], [1024, 8192, 1 << 30]), xl = noise(n + 4000, 5), xr = noise(n + 4000, 6);
    const yl = new Float64Array(xl.length), yr = new Float64Array(xl.length), xi = [0, 0], yo = [0, 0];
    for (let i = 0; i < xl.length; ++i) { xi[0] = xl[i]; xi[1] = xr[i]; cv.tick(xi, yo); yl[i] = yo[0]; yr[i] = yo[1]; }
    const el = dbErr(yl, direct(xl, hl), 0), er = dbErr(yr, direct(xr, hr), 0);
    check(Math.max(el, er) < -80, 'the CONVOLVER\'s partitions, stereo, 0.3 s: the direct form at once (' + el.toFixed(0) + ', ' + er.toFixed(0) + ' dB)');
  }
  check(MC.nativeCost('VERBLAB') === 392 && MC.nativeCost('WEATHER') === 224, 'native blocks at their own prices');
  check(MC.nativeCost('VOCODER') < 0 && MC.nativeCost('TRANCE GATE') < 0 && MC.nativeCost('FIR ECHO') < 0 && MC.nativeCost('BBD') < 0, 'retired blocks have no price');
}

// ---- refused, and why
const refused = (g, why, what) => { const r = MC.compile(g); check(!r.ok && why.test(r.error), what + ' (' + r.error + ')'); };
refused(G({ i: ['IN'] }, []), /NO OUT/i, 'refused: no OUT');
refused(G({ i: ['IN'], o: ['OUT'], x: ['WOBBLE'] }, []), /NO KNOWN TYPE/i, 'refused: a node of no known type');
refused(G({ i: ['IN'], o: ['OUT'], a: ['GAIN'], b: ['GAIN'] }, [['i', 'L', 'a', 'in'], ['a', 0, 'b', 'in'], ['b', 0, 'a', 'in'], ['b', 0, 'o', 'L']]), /TWO CABLES/i, 'refused: two cables into one socket');
refused(G({ i: ['IN'], o: ['OUT'], a: ['ADD'], b: ['GAIN'] }, [['i', 'L', 'a', 'a'], ['a', 0, 'b', 'in'], ['b', 0, 'a', 'b'], ['b', 0, 'o', 'L']]), /LOOP WITHOUT A DELAY/i, 'refused: a loop without a delay');
refused(G({ i: ['IN'], o: ['OUT'], g: ['GAIN'] }, [['i', 'L', 'g', 'amt'], ['g', 0, 'o', 'L']]), /TAKES A CONTROL/i, 'refused: a signal into a control');
refused(G({ i: ['IN'], o: ['OUT'], g: ['GAIN'] }, [['i', 'L', 'g', 'gain'], ['g', 0, 'o', 'L']]), /SOCKET THAT IS NOT THERE/i, 'refused: a socket that is not there');
{
  const nodes = { i: ['IN'], o: ['OUT'] }, wires = [];
  let last = ['i', 'L'];
  for (let k = 0; k < 9; ++k) { nodes['d' + k] = ['DELAY', { max: 0.5 }]; wires.push([last[0], last[1], 'd' + k, 'in']); last = ['d' + k, 0]; }
  wires.push([last[0], last[1], 'o', 'L']);
  refused(G(nodes, wires), /EIGHT DELAYS/i, 'refused: nine delays');
  const many = { i: ['IN'], o: ['OUT'] }, w2 = [];
  last = ['i', 'L'];
  for (let k = 0; k < 160; ++k) { many['f' + k] = ['LOWPASS']; w2.push([last[0], last[1], 'f' + k, 'in']); last = ['f' + k, 0]; }
  w2.push([last[0], last[1], 'o', 'L']);
  refused(G(many, w2), /AT MOST|OVER BUDGET|TOO LONG/i, 'refused: 160 filters');
}

// ---- what it makes
{
  const r = MC.compile(thru());
  check(r.ok && r.prog.code.length === 0 && r.cost === 0, 'IN to OUT: no instructions, no cost');
  const sw = MC.compile(G({ i: ['IN'], o: ['OUT'] }, [['i', 'L', 'o', 'R'], ['i', 'R', 'o', 'L']]));
  check(sw.ok && sw.prog.code.length === 3, 'left and right crossed: through a spare register (' + MC.listing(sw.prog).join(' / ') + ')');
  const dead = MC.compile(G({ i: ['IN'], o: ['OUT'], n: ['NOISE'], f: ['LOWPASS'] }, [['i', 'L', 'o', 'L'], ['i', 'R', 'o', 'R'], ['n', 0, 'f', 'in']]));
  check(dead.ok && dead.prog.code.length === 0, 'a NOISE into a LOWPASS that goes nowhere: left out');
  const fb = MC.compile(G({ i: ['IN'], o: ['OUT'], d: ['DELAY', { secs: 0.3, max: 1 }], g: ['GAIN', { amt: 0.6 }], a: ['ADD'] },
    [['i', 'L', 'a', 'a'], ['g', 0, 'a', 'b'], ['a', 0, 'd', 'in'], ['d', 0, 'g', 'in'], ['a', 0, 'o', 'L'], ['a', 0, 'o', 'R']]));
  const names = fb.ok ? fb.prog.code.map(c => c[0]) : [];
  check(fb.ok && names.indexOf('DTAP') < names.indexOf('DWRITE') && names.lastIndexOf('DWRITE') > names.indexOf('BADD'), 'a feedback loop through a DELAY: read, then the sum, then written (' + names.join(' ') + ')');
  check(fb.ok && fb.prog.lines.length === 1 && fb.prog.lines[0] === 1, 'its line as long as its MAX');
  const v = MC.verify(fb.prog);
  check(v.ok && v.cost === fb.cost && v.cost > 0, 'the core prices it as the engine would: ' + v.cost + ' cycles');
  const echo = JSON.parse(readFileSync(ui('micro/echo.json'), 'utf8'));
  check(MC.verify(echo).ok && MC.verify(echo).cost === 140, 'the factory ECHO, verified in the core at the engine\'s price (140)');
  const library = JSON.parse(readFileSync(ui('library-index.json'), 'utf8')).micro;
  const live = [...Object.keys(MC.PORTED), ...Object.keys(MC.OWN)].sort();
  check(JSON.stringify(live) === JSON.stringify(library.map(x => x.name).sort()),
    'the compiled microcode matches the effects in the library');
  // (49.3) the inserts written in microcode: each the file tests/s88micro.cpp holds to its C++, verified, its knobs the
  // insert's four, where it starts each 0..100, and the core's machine playing it heard and finite
  // Rebuild the archived programs from source as make_micro_ports does.
  /** @param {boolean} insert */
  function compiled(insert) {
    const bank = programs(insert);
    for (const name of Object.keys(bank)) {
      const p = ctx.S88Effect.from(bank[name].spl, true).prog;
      while (p.init.length > 8 && p.init.at(-1) === 0) p.init.pop();
      bank[name] = p;
    }
    return bank;
  }
  const ports = { ...compiled(true), ...MC.PORTED };
  const designs = { ...compiled(false), ...MC.OWN };
  const files = Object.keys(ports).map(n => [n, JSON.parse(readFileSync(ui('micro/' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json'), 'utf8'))]);
  const sig = Float32Array.from({ length: 9600 }, (_, i) => 0.4 * Math.sin(i * 0.05) + (i % 2400 < 200 ? 0.3 * Math.sin(i * 1.7) : 0));
  const wrong = files.filter(([n, f]) => { const v = MC.verify(f); if (JSON.stringify(ports[n]) !== JSON.stringify(f) || !v.ok || !f.spl || f.knobs.length !== 4 || f.defaults.length !== 4 || f.defaults.some(d => !(d >= 0 && d <= 100))) return true;
    // A delay can outlast the test input. Feed silence through its tail.
    const input = f.lines.length ? new Float32Array(48000) : sig;
    if (input!==sig) input.set(sig);
    const r = MC.machine(f, 48000).run(input, input, f.defaults, 120, 0, 120 / 15 / 48000); let e = 0; for (let i = 0; i < r.L.length; ++i) { if (!Number.isFinite(r.L[i]) || !Number.isFinite(r.R[i])) return true; e += r.L[i] * r.L[i]; } return e < 1; });
  check(files.length === 22 && !wrong.length, 'the ' + files.length + ' inserts in microcode (S88Micro.PORTED): each its file, verified, four knobs and where they start, heard in the core' + (wrong.length ? ': not ' + wrong.map(w => w[0]).join(', ') : '') + ' (' + files.map(([n, f]) => n + ' ' + MC.verify(f).cost).join(', ') + ')');
  // (49.4) the factory's own (S88Micro.OWN): each its file, verified within the cap with room, heard with a KEY and
  // without; the core's BCLOCK, BSIDE and band bank as the engine's (tests/s88micro.cpp holds the engine's)
  const own = Object.keys(designs).map(n => [n, JSON.parse(readFileSync(ui('micro/' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json'), 'utf8'))]);
  const key = Float32Array.from({ length: 9600 }, (_, i) => 0.3 * (((i * 110 / 48000) % 1) * 2 - 1));
  const deaf = own.filter(([n, f]) => { const v = MC.verify(f); if (JSON.stringify(designs[n]) !== JSON.stringify(f) || !v.ok || !f.spl || v.cost > 1200 || f.knobs.length < 4 || f.knobs.length > 16 || f.defaults.length !== f.knobs.length) return true;
    return [key, null].some(k => { const m = MC.machine(f, 48000); m.setSide(k); m.setTrack(57, true); const r = m.run(sig, sig, f.defaults, 120, 0, 120 / 15 / 48000); let e = 0; for (let i = 0; i < r.L.length; ++i) { if (!Number.isFinite(r.L[i] + r.R[i])) return true; e += r.L[i] * r.L[i]; } return e < 1; }); });
  check(own.length === 18 && !deaf.length, 'the factory\'s own (S88Micro.OWN): ' + own.map(([n, f]) => n + ' ' + MC.verify(f).cost).join(', ') + ', each verified under 1200 cycles, heard on a KEY and without' + (deaf.length ? ': not ' + deaf.map(w => w[0]).join(', ') : ''));
  {
    const p = { mc: 2, code: [['KSET', 8, 0, 0, 4], ['BCLOCK', 2, 0, 8, 0], ['BSIDE', 3, 0, 0, 0], ['BMOV', 0, 2], ['BMOV', 1, 3]] }, m = MC.machine(p, 48000), inc = 120 / 15 / 48000, z = new Float32Array(1000);
    m.setSide(Float32Array.from({ length: 1000 }, (_, i) => i / 1000));
    const r = m.run(z, z, [0, 0, 0, 0], 120, 16 - 300 * inc, inc);
    check(r.L[299] > 0.99 && r.L[302] < 1e-3 && Math.abs(r.R[500] - 0.5) < 1e-6, 'BCLOCK: a bar\'s phase wraps on the downbeat; BSIDE reads the KEY');
    const b = { mc: 2, code: [['KSET', 8, 0, 0, 100], ['KSET', 9, 0, 0, 1600], ['KSET', 10, 0, 0, 4], ['VBANK', 0, 0, 8, 5], ['VLANE', 2, 0, 0, 2], ['BMOV', 0, 2], ['BMOV', 1, 2]] };
    const x = Float32Array.from({ length: 24000 }, (_, i) => Math.sin(2 * Math.PI * 400 * i / 48000)), y = MC.machine(b, 48000).run(x, x, [0, 0, 0, 0]).L;
    let e = 0; for (let i = 12000; i < 24000; ++i) e += y[i] * y[i];
    check(MC.verify(b).cost === 57 && Math.abs(Math.sqrt(e / 6000) - 1) < 0.02 && !MC.verify({ mc: 2, code: [['VENV', 0, 1, 8]] }).ok, 'VBANK: a sine in its band at its level, at the engine\'s price; a vector not yet written refused');
  }
  check(!MC.verify(Object.assign({}, echo, { mc: MC.VERSION + 1 })).ok && !MC.verify(Object.assign({}, echo, { code: [['KSET', 2, 0, 0, 1]] })).ok, 'and refused as the engine refuses: a newer version, a write to an input');
}

// ---- (spec 73) the newer instructions as nodes: CLOCK, FEEDBACK, UP and DOWN, TABLE, the band bank
{
  const SR = 48000, out1 = (id, o = 0) => [[id, o, 'o', 'L'], [id, o, 'o', 'R']];
  const imp = new Float32Array(4800); imp[0] = 1;
  // CLOCK: a ramp over two beats at 120 (a second), on the song's place
  const ck = MC.compile(G({ i: ['IN'], o: ['OUT'], c: ['CLOCK', { beats: 2 }] }, out1('c')));
  const ckr = ck.ok && MC.machine(ck.prog, SR).run(new Float32Array(48000), new Float32Array(48000), [0, 0, 0, 0], 120, 0, 120 / 15 / SR).L;
  check(ck.ok && ck.prog.code.some(c => c[0] === 'BCLOCK') && Math.abs(ckr[24000] - 0.5) < 1e-3 && ckr[47999] > 0.99, 'CLOCK: BCLOCK, a ramp over its beats on the song\'s place');
  // FEEDBACK: an impulse comes back every 2 ms, times FB each time
  const fb = MC.compile(G({ i: ['IN'], o: ['OUT'], f: ['FEEDBACK', { secs: 0.002, fb: 0.8 }] }, [['i', 'L', 'f', 'in'], ...out1('f')]));
  const fr = fb.ok && MC.machine(fb.prog, SR).run(imp, imp, [0, 0, 0, 0]).L;
  check(fb.ok && fb.prog.code.some(c => c[0] === 'DLOOP') && Math.abs(fr[96] - 0.8) < 1e-6 && Math.abs(fr[192] - 0.64) < 1e-6, 'FEEDBACK: DLOOP, the signal back every SECS times FB (' + (fr && [fr[96], fr[192]].join(', ')) + ')');
  // UP .. DOWN: the drive between them at twice the rate, priced twice; the signal in and out only through them
  const up = MC.compile(G({ i: ['IN'], o: ['OUT'], u: ['UP'], d: ['DRIVE', { drive: 8 }], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'in'], ['d', 0, 'w', 'in'], ...out1('w')]));
  const flat = MC.compile(G({ i: ['IN'], o: ['OUT'], d: ['DRIVE', { drive: 8 }] }, [['i', 'L', 'd', 'in'], ...out1('d')]));
  const tone = Float32Array.from({ length: 9600 }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 11000 * i / SR));
  const fold = p => { const y = MC.machine(p, SR).run(tone, tone, [0, 0, 0, 0]).L; let re = 0, im = 0; for (let i = 2400; i < 9600; ++i) { const w = 2 * Math.PI * 15000 * i / SR; re += y[i] * Math.cos(w); im += y[i] * Math.sin(w); } return Math.hypot(re, im) / 3600; };
  check(up.ok && flat.ok && up.cost > flat.cost && fold(up.prog) < 0.2 * fold(flat.prog), 'UP and DOWN: BUP .. BDOWN, the 33 kHz harmonic folding to 15 kHz less (' + (up.ok && [fold(up.prog), fold(flat.prog)].map(v => v.toFixed(4)).join(' against ')) + '), at ' + up.cost + ' cycles');
  refused(G({ i: ['IN'], o: ['OUT'], u: ['UP'], d: ['ADD'], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'a'], ['i', 'R', 'd', 'b'], ['d', 0, 'w', 'in'], ...out1('w')]), /NOT THROUGH ITS UP/i, 'refused: a signal into twice the rate not through its UP');
  refused(G({ i: ['IN'], o: ['OUT'], u: ['UP'], d: ['DRIVE'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'in'], ...out1('d')]), /WITHOUT A DOWN/i, 'refused: an UP without a DOWN');
  refused(G({ i: ['IN'], o: ['OUT'], u: ['UP'], d: ['DELAY'], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'in'], ['d', 0, 'w', 'in'], ...out1('w')]), /DELAY BETWEEN UP AND DOWN/i, 'refused: a line between UP and DOWN');
  // TABLE: a sine played by a ramp; the TANH curve: 0 to 0, 1 to 1
  const tb = MC.compile(G({ i: ['IN'], o: ['OUT'], r: ['RAMP', { hz: 1000 }], t: ['TABLE'], c: ['TABLE', { mode: 1, wave: 1 }] }, [['r', 0, 't', 'in'], ['i', 'L', 'c', 'in'], ['t', 0, 'o', 'L'], ['c', 0, 'o', 'R']]));
  const xin = Float32Array.from({ length: 96 }, (_, i) => i < 48 ? 0 : 1), tr = tb.ok && MC.machine(tb.prog, SR).run(xin, xin, [0, 0, 0, 0]);
  check(tb.ok && tb.prog.tables.length === 2 && Math.max(...tr.L.slice(0, 48)) > 0.999 && Math.min(...tr.L.slice(0, 48)) < -0.999 && Math.abs(tr.R[10]) < 1e-6 && Math.abs(tr.R[60] - 1) < 1e-6, 'TABLE: TREAD on its own tables, a wave by a phase, a curve by the signal');
  // the band bank: a vocoder from nodes (the track's bands' levels on the KEY's bands), and refusals
  const vg = G({ i: ['IN'], o: ['OUT'], k: ['KEY'], b1: ['BANK'], e: ['ENVS'], b2: ['BANK'], x: ['TIMES'], s: ['SPREAD'] },
    [['i', 'L', 'b1', 'in'], ['b1', 0, 'e', 'bands'], ['k', 'key', 'b2', 'in'], ['e', 0, 'x', 'a'], ['b2', 0, 'x', 'b'], ['x', 0, 's', 'bands'], ['s', 'L', 'o', 'L'], ['s', 'R', 'o', 'R']]);
  const vc = MC.compile(vg), key = Float32Array.from({ length: 24000 }, (_, i) => 0.3 * (((i * 110 / SR) % 1) * 2 - 1)), sig = Float32Array.from({ length: 24000 }, (_, i) => 0.4 * Math.sin(2 * Math.PI * 600 * i / SR));
  let ve = 0; if (vc.ok) { const m = MC.machine(vc.prog, SR); m.setSide(key); const r = m.run(sig, sig, [0, 0, 0, 0]); for (let i = 12000; i < 24000; ++i) ve += r.L[i] * r.L[i] + r.R[i] * r.R[i]; }
  check(vc.ok && vc.cost < 1000 && ve > 1e-3 && ['VBANK', 'VENV', 'VMUL', 'VMIX'].every(o => vc.prog.code.some(c => c[0] === o)), 'BANK, ENVS, TIMES, SPREAD: a vocoder from nodes, heard on a KEY (' + vc.cost + ' cycles)');
  const sum = MC.compile(G({ i: ['IN'], o: ['OUT'], b: ['BANK', { bands: 5, lo: 100, hi: 1600 }], s: ['SUM'], l: ['BAND', { band: 2 }], t: ['TURN'] }, [['i', 'L', 'b', 'in'], ['b', 0, 't', 'bands'], ['t', 0, 's', 'bands'], ['b', 0, 'l', 'bands'], ['s', 0, 'o', 'L'], ['l', 0, 'o', 'R']]));
  check(sum.ok && ['VROT', 'VLANE'].every(o => sum.prog.code.some(c => c[0] === o)), 'TURN, SUM, BAND: VROT, VMIX, VLANE');
  refused(G({ i: ['IN'], o: ['OUT'], s: ['SUM'] }, [['i', 'L', 's', 'bands'], ...out1('s')]), /TAKES BANDS/i, 'refused: a signal into a bank\'s socket');
  refused(G({ i: ['IN'], o: ['OUT'], b: ['BANK'], g: ['GAIN'] }, [['i', 'L', 'b', 'in'], ['b', 0, 'g', 'in'], ...out1('g')]), /TAKES NO BANDS/i, 'refused: bands into a signal\'s socket');
  refused(G({ i: ['IN'], o: ['OUT'], z: ['Z1'], u: ['UP'], w: ['DOWN'], a: ['ADD'] }, [['i', 'L', 'a', 'a'], ['z', 0, 'u', 'in'], ['u', 0, 'w', 'in'], ['w', 0, 'a', 'b'], ['a', 0, 'z', 'in'], ...out1('a')]), /UP ON A ONE-SAMPLE/i, 'refused: twice the rate on a one-sample loop');
}

// ---- (spec 73) the library's factory designs, a sample at a time: each does what it says, within its price
{
  // Retain the instruction tests on their original programs, including
  // designs that have since moved out of the factory menu.
  const OWN = { ...MC.OWN };
  OWN['STIFF STRING'] = JSON.parse(readFileSync(
    new URL('fixtures/dsp/stiff-string.json', import.meta.url), 'utf8'));
  for (const id of ['ota-filter', 'zdf-ladder', 'fuzz-2x', 'diode-wdf', 'folder', 'smoother', 'diffuser', 'line-enhancer'])
    OWN[id.replaceAll('-', ' ').toUpperCase()] = JSON.parse(readFileSync(ui('micro/' + id + '.json'), 'utf8'));
  const SR = 48000, run = (nm, x, k, xr = x) => MC.machine(OWN[nm], SR).run(x, xr, k);
  const sin = (hz, n, a = 0.5) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * hz * i / SR));
  const lev = (y, hz, a = 0, b = y.length) => { let re = 0, im = 0; for (let i = a; i < b; ++i) { const w = 2 * Math.PI * hz * i / SR; re += y[i] * Math.cos(w); im += y[i] * Math.sin(w); } return 2 * Math.hypot(re, im) / (b - a); };
  const en = (y, a = 0, b = y.length) => { let e = 0; for (let i = a; i < b; ++i) e += y[i] * y[i]; return e; };
  const imp = n => { const x = new Float32Array(n); x[0] = 1; return x; };
  const fixed = v => v.toFixed(4);
  // the same program with its UP .. DOWN taken out (each a move): the oversampling's worth
  const flatOf = nm => { const p = JSON.parse(JSON.stringify(OWN[nm])), I = MC.OPS.findIndex(o => o[0] === 'BMOV'); p.code = p.code.map(c => c[0] === 'BUP' || c[0] === 'BDOWN' ? ['BMOV', c[1], c[2], 0] : c); return p; };
  // filters at 316 Hz (CUTOFF 40): 100 Hz through, 5 kHz stopped; RES rings
  for (const [nm, k] of [['OTA FILTER', [40, 0, 0, 0]], ['ZDF LADDER', [40, 0, 0, 100]]]) {
    const lo = lev(run(nm, sin(100, 9600), k).L, 100, 4800), hi = lev(run(nm, sin(5000, 9600), k).L, 5000, 4800);
    const kr = k.slice(); kr[1] = 100; const ring = en(run(nm, imp(24000), kr).L, 12000), dry = en(run(nm, imp(24000), k).L, 12000);
    check(OWN[nm].mc === 4 && lo > 0.15 && hi < 1e-3 * lo && ring > 1e3 * dry + 1e-6, nm + ' (' + MC.verify(OWN[nm]).cost + ' cycles): 100 Hz ' + fixed(lo) + ', 5 kHz ' + hi.toExponential(1) + ' at 316 Hz; RES 100 rings');
  }
  const l12 = lev(run('ZDF LADDER', sin(2000, 9600), [40, 0, 0, 0]).L, 2000, 4800), l24 = lev(run('ZDF LADDER', sin(2000, 9600), [40, 0, 0, 100]).L, 2000, 4800);
  check(l12 > 10 * l24, 'ZDF LADDER: POLES 0 (12 dB) lets more of 2 kHz through than POLES 100 (' + l12.toExponential(1) + ', ' + l24.toExponential(1) + ')');
  // FUZZ 2X and FOLDER: a 5 kHz sine's 45 kHz harmonic folds to 3 kHz; at twice the rate far less of it
  for (const [nm, k] of [['FUZZ 2X', [100, 100, 0, 60]], ['FOLDER', [100, 50, 100, 60]]]) {
    const x = sin(5000, 9600), os = run(nm, x, k).L, fl = MC.machine(flatOf(nm), SR).run(x, x, k).L;
    const a = lev(os, 3000, 2400) / lev(os, 5000, 2400), b = lev(fl, 3000, 2400) / lev(fl, 5000, 2400);
    check(a < b / 3, nm + ' (' + MC.verify(OWN[nm]).cost + ' cycles): the alias at 3 kHz ' + (20 * Math.log10(a)).toFixed(0) + ' dB under the tone, ' + (20 * Math.log10(b)).toFixed(0) + ' dB without UP and DOWN');
  }
  const e2 = b => { const y = run('FUZZ 2X', sin(200, 9600, 0.3), [40, 100, b, 60]).L; return lev(y, 400, 2400) / lev(y, 200, 2400); };
  check(e2(100) > 5 * e2(0), 'FUZZ 2X: BIAS brings the second harmonic (' + fixed(e2(0)) + ' to ' + fixed(e2(100)) + ')');
  const h = f => { const y = run('FOLDER', sin(200, 9600, 0.5), [f, 50, 100, 60]).L; return (lev(y, 600, 2400) + lev(y, 1000, 2400)) / lev(y, 200, 2400); };
  check(h(100) > 2 * h(0), 'FOLDER: more FOLD, more harmonics');
  // DIODE WDF: quiet, nearly as it went in; loud, held near the diodes' voltage, symmetric (odd harmonics)
  {
    const q = run('DIODE WDF', sin(100, 9600, 0.1), [0, 100, 70, 100]).L, qg = lev(q, 100, 4800) / 0.1;
    const y = run('DIODE WDF', sin(100, 9600, 0.9), [100, 100, 70, 100]).L; let pk = 0, sum = 0; for (let i = 4800; i < 9600; ++i) { pk = Math.max(pk, Math.abs(y[i])); sum += y[i]; }
    check(qg > 0.7 && qg < 1.2 && pk < 1.2 && Math.abs(sum / 4800) < 1e-3 && lev(y, 300, 4800) > 20 * lev(y, 200, 4800), 'DIODE WDF (' + MC.verify(OWN['DIODE WDF']).cost + ' cycles): quiet, a gain of ' + fixed(qg) + '; loud, at most ' + fixed(pk) + ', odd harmonics only');
  }
  // DIFFUSER: RING 0, allpasses only: all the energy kept, smeared over many samples
  {
    const y = run('DIFFUSER', imp(24000), [50, 60, 0, 100]).L, n = y.filter(v => Math.abs(v) > 1e-4).length;
    check(Math.abs(en(y) - 1) < 0.01 && n > 50, 'DIFFUSER (' + MC.verify(OWN['DIFFUSER']).cost + ' cycles): allpasses alone keep the energy (' + fixed(en(y)) + '), spread over ' + n + ' samples');
  }
  // STIFF STRING: at its pitch either way; stiff, its sixth partial sharp
  {
    const peak = (y, lo, hi) => { let best = 0, at = lo; for (let f = lo; f <= hi; f += 0.5) { const v = lev(y, f, 2400, 2400 + 32768); if (v > best) { best = v; at = f; } } return at; };
    const f0 = 440 * Math.pow(2, (28 + 60 * 0.6 - 69) / 12), x = imp(48000);
    const soft = run('STIFF STRING', x, [60, 90, 0, 0]).L, stiff = run('STIFF STRING', x, [60, 90, 100, 0]).L;
    const p0 = peak(soft, f0 * 0.95, f0 * 1.05), p1 = peak(stiff, f0 * 0.95, f0 * 1.05), s6 = peak(soft, f0 * 5.8, f0 * 6.4) / p0, t6 = peak(stiff, f0 * 5.8, f0 * 6.6) / p1;
    check(Math.abs(p0 / f0 - 1) < 0.01 && Math.abs(p1 / f0 - 1) < 0.01 && t6 > s6 + 0.05, 'STIFF STRING (' + MC.verify(OWN['STIFF STRING']).cost + ' cycles): at ' + f0.toFixed(1) + ' Hz (' + p0 + ', stiff ' + p1 + '); its sixth partial at ' + s6.toFixed(3) + ' x, stiff ' + t6.toFixed(3) + ' x');
  }
  // SMOOTHER: a step followed sooner with SENSE than without
  {
    const st = Float32Array.from({ length: 9600 }, (_, i) => i < 100 ? 0 : 0.5), t90 = k => run('SMOOTHER', st, k).L.findIndex(v => v > 0.45 * (0.7 * 1.4));
    check(t90([20, 100, 100, 70]) < t90([20, 0, 100, 70]) / 3, 'SMOOTHER (' + MC.verify(OWN['SMOOTHER']).cost + ' cycles): a step at 90% in ' + t90([20, 100, 100, 70]) + ' samples with SENSE, ' + t90([20, 0, 100, 70]) + ' without');
  }
  // LINE ENHANCER: a tone in noise: TONES keeps the tone and loses noise, NOISE loses the tone
  {
    let s = 5; const nz = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) / (1 << 24) - 0.5; };
    const x = Float32Array.from({ length: 48000 }, (_, i) => 0.3 * Math.sin(2 * Math.PI * 1000 * i / SR) + 0.3 * nz());
    const snr = y => { const t = lev(y, 1000, 24000); return t * t / 2 / (en(y, 24000) / 24000 - t * t / 2); };
    const tones = run('LINE ENHANCER', x, [70, 0, 100, 70]).L, noise = run('LINE ENHANCER', x, [70, 100, 100, 70]).L;
    check(snr(tones) > 1.5 * snr(x) && lev(noise, 1000, 24000) < 0.3 * lev(x, 1000, 24000), 'LINE ENHANCER (' + MC.verify(OWN['LINE ENHANCER']).cost + ' cycles): the tone to noise ' + snr(x).toFixed(2) + ' in, ' + snr(tones).toFixed(2) + ' as TONES; NOISE leaves ' + (lev(noise, 1000, 24000) / lev(x, 1000, 24000)).toFixed(3) + ' of the tone');
  }
}

// ---- native blocks: the machine's own inserts in a design (NATIVE)
{
  const fx = n => MC.NATIVES.findIndex(x => x[0] === n);
  const ph = MC.compile(G({ i: ['IN'], o: ['OUT'], n: ['NATIVE', { fx: fx('WEATHER'), p1: 30 }] }, [['i', 'L', 'n', 'L'], ['i', 'R', 'n', 'R'], ['n', 'L', 'o', 'L'], ['n', 'R', 'o', 'R']]));
  check(ph.ok && ph.prog.natives && ph.prog.natives[0] === 'WEATHER' && ph.prog.code.some(c => c[0] === 'NATIVE'), 'a WEATHER as a native block: declared and called (' + (ph.ok ? MC.listing(ph.prog).join(' / ') : ph.error) + ')');
  check(ph.ok && ph.cost >= 224 && ph.cost < 224 + 10, 'at the WEATHER\'s price, and a few moves (' + ph.cost + ')');
  check(ph.ok && MC.listing(ph.prog).some(l => /NATIVE\s+B\d+, B0, K\d+, WEATHER/i.test(l)), 'the listing names the block');
  const crossed = MC.compile(G({ i: ['IN'], o: ['OUT'], n: ['NATIVE', { fx: fx('WEATHER') }] }, [['i', 'R', 'n', 'L'], ['i', 'L', 'n', 'R'], ['n', 'L', 'o', 'L'], ['n', 'R', 'o', 'R']]));
  check(crossed.ok && crossed.prog.code.filter(c => c[0] === 'BMOV').length >= 2, 'its two inputs not side by side: moved into a pair first');
  const chain = {}, wires = [];
  chain.i = ['IN']; chain.o = ['OUT'];
  let last = 'i', lo = 'L', ro = 'R';
  for (let k = 0; k < 5; ++k) { chain['n' + k] = ['NATIVE', { fx: fx('WEATHER') }]; wires.push([last, lo, 'n' + k, 'L'], [last, ro, 'n' + k, 'R']); last = 'n' + k; lo = 'L'; ro = 'R'; }
  wires.push([last, 'L', 'o', 'L'], [last, 'R', 'o', 'R']);
  refused(G(chain, wires), /FOUR MACHINE BLOCKS/i, 'refused: five native blocks');
  check(!MC.verify({ mc: 1, natives: ['USER'], code: [] }).ok && !MC.verify({ mc: 1, natives: ['WOBBLE'], code: [] }).ok, 'refused as the engine refuses: a program calling USER, a block that is none');
  check(!MC.verify({ mc: 1, natives: ['WEATHER'], code: [['NATIVE', 15, 0, 8, 0]] }).ok && !MC.verify({ mc: 1, natives: ['WEATHER'], code: [['NATIVE', 2, 0, 8, 1]] }).ok, 'and a pair past B15, a block not declared');
}

// ---- EXPR (roadmap 5): a formula, compiled as the nodes it stands for, sounds as they do patched by hand
{
  const E = (f, more = {}, w = []) => ({ nodes: [{ id: 'i', type: 'IN', p: {} }, { id: 'o', type: 'OUT', p: {} }, { id: 'e', type: 'EXPR', f, p: {} }, ...Object.entries(more).map(([id, [type, p]]) => ({ id, type, p: p || {} }))],
    wires: [{ from: 'i', out: 'L', to: 'e', in: 'a' }, { from: 'e', out: 0, to: 'o', in: 'L' }, { from: 'e', out: 0, to: 'o', in: 'R' }, ...w.map(([from, out, to, inp]) => ({ from, out, to, in: inp }))] });
  const n = 4096, inL = new Float32Array(n), inR = new Float32Array(n);
  let seed = 7; for (let i = 0; i < n; ++i) { seed = (seed * 1103515245 + 12345) >>> 0; inL[i] = inR[i] = (seed / 4294967296 - 0.5) * 0.8 + 0.3 * Math.sin(i * 0.05); }
  const play = (g, p = [30, 70, 50, 50]) => { const r = MC.compile(g); return r.ok ? MC.machine(r.prog, 48000).run(inL, inR, p).L : null; };
  const same = (f, g, what) => { const a = play(E(f)), b = play(g); let d = a && b ? 0 : 1; if (a && b) for (let i = 0; i < n; ++i) d = Math.max(d, Math.abs(a[i] - b[i])); check(d < 1e-6, 'EXPR ' + f + ': as ' + what + ' patched (' + d.toExponential(1) + ')'); };
  same('a * 0.5', G({ i: ['IN'], o: ['OUT'], g: ['GAIN', { amt: 0.5 }] }, [['i', 'L', 'g', 'in'], ['g', 0, 'o', 'L']]), 'a GAIN');
  same('lowpass(in, 800, 2)', G({ i: ['IN'], o: ['OUT'], l: ['LOWPASS', { hz: 800, q: 2 }] }, [['i', 'L', 'l', 'in'], ['l', 0, 'o', 'L']]), 'a LOWPASS');
  same('a * (1 + lfo(5) * k2)', G({ i: ['IN'], o: ['OUT'], l: ['LFO', { hz: 5 }], k: ['KNOB', { knob: 1, lo: 0, hi: 1 }], m: ['GAIN'], one: ['NUMBER', { v: 1 }], s: ['ADD'], x: ['MULT'] },
    [['l', 0, 'm', 'in'], ['k', 0, 'm', 'amt'], ['one', 0, 's', 'a'], ['m', 0, 's', 'b'], ['i', 'L', 'x', 'a'], ['s', 0, 'x', 'b'], ['x', 0, 'o', 'L']]), 'a tremolo');
  same('drive(a - a / 2, 4) * -1', G({ i: ['IN'], o: ['OUT'], h: ['GAIN', { amt: 0.5 }], d: ['DRIVE', { drive: 4 }], g: ['GAIN', { amt: -1 }] },
    [['i', 'L', 'h', 'in'], ['h', 0, 'd', 'in'], ['d', 0, 'g', 'in'], ['g', 0, 'o', 'L']]), 'a drive (A - A / 2 is A x 0.5 in the end)');
  const lp = MC.compile(E('lowpass(a, 200 + k1 * 4000)')), deep = lp.ok && lp.prog;
  check(lp.ok && !!deep, 'a knob steering a filter in a formula compiles (' + (lp.ok ? lp.cost : lp.error) + ')');
  const two = E('a * b', { n: ['NOISE'] }, [['n', 0, 'e', 'b']]);
  const ring = play(two), none = play(E('a * b'));
  check(!!ring && ring.some(x => Math.abs(x) > 0.01) && !!none && none.every(x => x === 0), 'A times B: a ring modulator with NOISE in B; nothing in B is 0, silence');
  for (const [f, why] of [['foo(a)', /NO FUNCTION CALLED FOO/i], ['a +', /STOPS SHORT/i], ['a * x', /NO NAME X/i], ['a / k1', /DIVIDE ONLY BY A NUMBER/i], ['lowpass()', /WANTS 1/i], ['clip(a, k1)', /LEVEL IS A NUMBER/i], ['(a', /\) WANTED/i], ['a $ 2', /WHAT IS \$/i], ['', /EMPTY/i]])
    refused(E(f), why, 'refused: the formula "' + f + '"');
  const blk = G({ i: ['IN'], o: ['OUT'], b: ['BLOCK', { K1: 1 }] }, [['i', 'L', 'b', 'L'], ['b', 'L', 'o', 'L']]);
  blk.nodes[2].block = { name: 'HALF', graph: E('a * k1 * 0.5') };
  const inBlock = play(blk), half = play(E('a * 0.5'));
  check(!!inBlock && !!half && inBlock.every((x, i) => Math.abs(x - half[i]) < 1e-6), 'a formula inside a block, its K1 turned by the block: as written out');
}

// ---- THE STUDIOS' two nodes (roadmap 1b): RAMP, and TAPE, a line with four heads whose times are signals
{
  const run = (g, x) => { const c = MC.compile(g); if (!c.ok) throw new Error(c.error); return { c, y: MC.machine(c.prog, 48000).run(x, x, [50, 50, 50, 50], 120, 0, 0).L }; };
  const click = new Float32Array(48000); click[0] = 1;
  // an impulse into a TAPE with heads at 0.1 s and 0.25 s: one at 4800, one at 12000, nothing else; the heads not cabled cost nothing
  const two = run(G({ i: ['IN'], o: ['OUT'], t: ['TAPE', { t1: 0.1, t2: 0.25, max: 1 }], a: ['ADD'] }, [['i', 'L', 't', 'in'], ['t', 'h1', 'a', 'a'], ['t', 'h2', 'a', 'b'], ['a', 0, 'o', 'L']]), click);
  const at = [...two.y].map((v, i) => Math.abs(v) > 0.5 ? i : -1).filter(i => i >= 0);
  check(JSON.stringify(at) === '[4800,12000]' && two.c.prog.lines.length === 1 && two.c.prog.code.filter(c => c[0] === 'DTAP').length === 2, 'a TAPE: one line, a click heard at each cabled head (0.1 s and 0.25 s), two taps for two heads');
  // a loop through it: the head fed back at half, an echo every 0.1 s, each half the last
  const loop = run(G({ i: ['IN'], o: ['OUT'], t: ['TAPE', { t1: 0.1, max: 1 }], g: ['GAIN', { amt: 0.5 }], a: ['ADD'] }, [['i', 'L', 'a', 'a'], ['g', 0, 'a', 'b'], ['a', 0, 't', 'in'], ['t', 'h1', 'g', 'in'], ['t', 'h1', 'o', 'L']]), click);
  check(Math.abs(loop.y[4800] - 1) < 1e-6 && Math.abs(loop.y[9600] - 0.5) < 1e-6 && Math.abs(loop.y[14400] - 0.25) < 1e-6, 'a loop through a TAPE: read, summed, then written (1, 1/2, 1/4 at 0.1 s apart)');
  // a head moving away at half speed (its time a RAMP's): a 440 Hz sine comes back near 220 Hz
  const sine = Float32Array.from({ length: 48000 }, (_, i) => Math.sin(2 * Math.PI * 440 * i / 48000));
  const slow = run(G({ i: ['IN'], o: ['OUT'], r: ['RAMP', { hz: 1 }], k: ['GAIN', { amt: 0.5 }], b: ['ADD'], n: ['NUMBER', { v: 0.01 }], t: ['TAPE', { max: 1 }] },
    [['r', 0, 'k', 'in'], ['k', 0, 'b', 'a'], ['n', 0, 'b', 'b'], ['b', 0, 't', 't1'], ['i', 'L', 't', 'in'], ['t', 'h1', 'o', 'L']]), sine);
  let zc = 0; for (let i = 12001; i < 36000; ++i) if (slow.y[i - 1] < 0 && slow.y[i] >= 0) ++zc;
  check(Math.abs(zc / 0.5 - 220) < 4, 'a head moving away at half the tape\'s speed: 440 Hz comes back as ' + (zc / 0.5) + ' Hz');
  refused(G({ i: ['IN'], o: ['OUT'], t: ['TAPE'], g: ['GAIN'] }, [['t', 'h1', 'g', 'in'], ['g', 0, 't', 't2'], ['t', 'h2', 'o', 'L']]), /LOOP WITHOUT A DELAY/i, 'refused: a head\'s time from the tape\'s own head (its time is read before it plays)');
  // a DELAY timed by a KNOB (the DELAY first in the list, as a design drawn that way has it): it delays by the knob's
  // value, not by whatever the knob's register held before the knob was made (the order once left the knob after it)
  for (const v of [50, 80]) {
    const kd = MC.compile(G({ i: ['IN'], o: ['OUT'], d: ['DELAY', { max: 1 }], k: ['KNOB', { knob: 0, lo: 0.05, hi: 0.25 }] }, [['i', 'L', 'd', 'in'], ['k', 0, 'd', 'secs'], ['d', 0, 'o', 'L']]));
    const y = kd.ok ? MC.machine(kd.prog, 48000).run(click, click, [v, 50, 50, 50], 120, 0, 0).L : new Float32Array(0), want = Math.round((0.05 + 0.2 * v / 100) * 48000);
    const hit = [...y].findIndex(x => Math.abs(x) > 0.5);
    check(kd.ok && Math.abs(hit - want) <= 1, 'a DELAY timed by a KNOB at ' + v + ': the click ' + hit + ' samples late (' + want + ')');
  }
  const ramp = run(G({ i: ['IN'], o: ['OUT'], r: ['RAMP', { hz: 100, phase: 0.5 }] }, [['r', 0, 'o', 'L']]), click);
  check(Math.abs(ramp.y[0] - (0.5 + 100 / 48000)) < 1e-6 && ramp.y[239] > 0.99 && ramp.y[240] < 0.01, 'a RAMP: from its phase, up by hz / rate a sample, wrapped at 1');
  check(MC.demoSound('TAPE', 32000) && MC.demoSound('RAMP', 32000), 'TAPE and RAMP each have a sound to hear them by');
}

// ---- through the engine: a song with compiled USER inserts
const require = createRequire(import.meta.url);
const S88Engine = require(ui('s88engine.js'));
const sr = 48000, block = 128, secs = 2.5;
async function render(song) {
  const m = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  banks(m, S88Engine);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', JSON.stringify(song));
  call('transport', { mode: 'PATTERN' });
  call('play');
  const out = new Float32Array(secs * sr * 2);
  for (let done = 0, k = 0; done < secs * sr; done += block) {
    m._s88_process(block);
    const L = m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + block), R = m.HEAPF32.subarray(m._s88_out_right() >> 2, (m._s88_out_right() >> 2) + block);
    for (let i = 0; i < block; ++i) { out[k++] = L[i]; out[k++] = R[i]; }
  }
  return out;
}
const M = require(ui('model.js'));
const base = JSON.parse(readFileSync(ui('songs/acid-jam.json'), 'utf8'));
const withUser = (graph, p = [50, 50, 50, 50]) => {
  const s = JSON.parse(JSON.stringify(base)), c = MC.compile(graph);
  if (!c.ok) throw new Error(c.error);
  s.micro = [c.prog];
  for (const t of s.tracks) {
    const insert = { on: 1, type: 'USER', prog: 0, p, mix: 100 };
    Object.assign(t, M.gridOf(t, [...(t.inserts || []), insert]));
  }
  return s;
};
const rms = (x, from) => { let e = 0; for (let i = from * 2; i < x.length; ++i) e += x[i] * x[i]; return Math.sqrt(e / (x.length - from * 2)); };
const plain = await render(base);
const same = await render(withUser(thru()));
check(plain.every((x, i) => x === same[i]) && rms(plain, 0) > 0.01, 'IN to OUT on every track: ACID JAM bit for bit as without it');
const silent = await render(withUser(G({ i: ['IN'], o: ['OUT'], g: ['GAIN', { amt: 0 }], h: ['GAIN', { amt: 0 }] }, [['i', 'L', 'g', 'in'], ['i', 'R', 'h', 'in'], ['g', 0, 'o', 'L'], ['h', 0, 'o', 'R']])));
const db = x => (20 * Math.log10(x + 1e-12)).toFixed(1);
check(rms(silent, sr / 2) < rms(plain, sr / 2) * 0.01, 'a GAIN of 0 on every track: silence (' + db(rms(silent, sr / 2)) + ' dB against ' + db(rms(plain, sr / 2)) + ')');
const dark = await render(withUser(G({ i: ['IN'], o: ['OUT'], k: ['KNOB', { knob: 0, lo: 100, hi: 10000, curve: 1 }], l: ['LOWPASS'], r: ['LOWPASS'] },
  [['k', 0, 'l', 'hz'], ['k', 0, 'r', 'hz'], ['i', 'L', 'l', 'in'], ['i', 'R', 'r', 'in'], ['l', 0, 'o', 'L'], ['r', 0, 'o', 'R']]), [0, 50, 50, 50]));
let d = 0; for (let i = 0; i < plain.length; ++i) d = Math.max(d, Math.abs(plain[i] - dark[i]));
check(d > 0.05 && rms(dark, sr / 2) < rms(plain, sr / 2), 'a LOWPASS at 100 Hz (KNOB 1 at 0): darker and quieter (' + db(rms(dark, sr / 2)) + ' dB)');
const nat = G({ i: ['IN'], o: ['OUT'], n: ['NATIVE', { fx: MC.NATIVES.findIndex(x => x[0] === 'VERBLAB'), p1: 50, p2: 30, p3: 0 }] },
  [['i', 'L', 'n', 'L'], ['i', 'R', 'n', 'R'], ['n', 'L', 'o', 'L'], ['n', 'R', 'o', 'R']]);
const high = await render(withUser(nat));
d = 0; for (let i = 0; i < plain.length; ++i) d = Math.max(d, Math.abs(plain[i] - high[i]));
check(d > 0.05 && rms(high, sr / 2) < rms(plain, sr / 2), 'the machine\'s VERBLAB as a native block on every track: quieter (' + db(rms(high, sr / 2)) + ' dB)');
const again = await render(withUser(nat));
check(high.every((x, i) => x === again[i]), 'and the same, bit for bit, played again');
// (49.6) the frame instructions in the core and the engine (microRun): every SPECTRAL node's example, to the last bit
{
  const m = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(48000, 128);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m._s88_call(a, b); m._free(a); m._free(b); const t = r ? m.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
  let s = 5; const inL = [], inR = [];
  for (let i = 0; i < 6000; ++i) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; inL.push(Math.fround(((s >>> 8) % 2000 - 1000) / 2000 + 0.3 * Math.sin(i * 0.05))); inR.push(Math.fround(0.4 * Math.sin(i * 0.013))); }
  const types = Object.keys(MC.NODES).filter(t => MC.NODES[t].group === 'SPECTRAL'), off = [];
  for (const t of types) {
    const c = MC.compile(MC.demo(t), t);
    if (!c.ok) { off.push(t + ' (' + c.error + ')'); continue; }
    const a = MC.machine(c.prog, 48000).run(inL, inR, [60, 50, 50, 50]), b = call('microRun', c.prog, inL, inR, [60, 50, 50, 50], 48000);
    if (!b || a.L.some((x, i) => x !== Math.fround(b[0][i])) || a.R.some((x, i) => x !== Math.fround(b[1][i]))) off.push(t); // (the engine's JSON: a float to ten figures, the same float read back)
  }
  check(!off.length, 'the frame instructions (' + types.join(', ') + ') the same to the last bit in the core and the engine' + (off.length ? ': not ' + off.join(', ') : ''));
}
// ---- (49.6) the frame instructions' prices, the core's (micro-frame.js PRICE, convPrice) as the engine's (MicroFrame.cpp
// FRAME_PRICE, convPrice): each instruction at each size, CONV at each length, verified by both
{
  const FR = ctx.S88MicroFrame, bad = [];
  const m = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(48000, 128);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m._s88_call(a, b); m._free(a); m._free(b); const t = r ? m.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
  const ops = { IFFT: ['IFFT', 2, 0, 0, 0], FBAND: ['FBAND', 2, 0, 8, 0], FCURVE: ['FCURVE', 2, 0, 0, 0], FFREEZE: ['FFREEZE', 2, 0, 8, 0], FBLUR: ['FBLUR', 2, 0, 8, 0],
    FSHIFT: ['FSHIFT', 2, 0, 8, 0], FMORPH: ['FMORPH', 2, 0, 8, 1], FKEEP: ['FKEEP', 2, 0, 8, 0], FROBOT: ['FROBOT', 2, 0, 0, 1], FVOCODE: ['FVOCODE', 2, 0, 8, 1] };
  let n = 0;
  for (const N of FR.SIZES) for (const [nm, ins] of Object.entries(ops)) {
    const base = [['FFT', 0, 0, 0, 0], ['FFT', 1, 1, 0, 0]], f = nm === 'IFFT' ? [N, N] : [N, N, N];
    const p = { mc: 3, name: 'P', lines: [], init: [], frames: f, code: base.concat([ins]) }, q = { ...p, frames: [N, N], code: base };
    const a = MC.verify(p), b = call('microVerify', p), a0 = MC.verify(q), b0 = call('microVerify', q);
    if (!a.ok || !b || !b.ok || a.cost !== b.cost || a0.cost !== b0.cost || a.latency !== b.latency) bad.push(nm + ' at ' + N + ': ' + a.cost + ' against ' + (b && b.cost) + (a.error || (b && b.error) ? ' (' + (a.error || b.error) + ')' : ''));
    else ++n;
  }
  for (const secs of [0.0005, 0.00133, 0.0014, 0.005, 0.02, 0.0333, 0.05]) {
    const p = { mc: 3, name: 'C', lines: [], init: [], irs: [['@HOLLOW ROOM', secs]], code: [['CONV', 0, 0, 0, 0]] }, a = MC.verify(p), b = call('microVerify', p);
    if (!a.ok || !b || !b.ok || a.cost !== b.cost) bad.push('CONV at ' + secs + ' s: ' + a.cost + ' against ' + (b && b.cost)); else ++n;
  }
  check(!bad.length && n > 40, n + ' frame instructions priced the same in the core and the engine' + (bad.length ? ': ' + bad.join('; ') : ''));
}

// ---- (spec 72) Z1: a loop through one sample, the nodes on it compiled into a SAMPLE region; a knob past P4 (K128 on)
{
  const g = G({ i: ['IN'], o: ['OUT'], a: ['ADD'], g: ['GAIN', { amt: 0.5 }], z: ['Z1'], h: ['GAIN', { amt: 2 }] },
    [['i', 'L', 'a', 'a'], ['a', 0, 'g', 'in'], ['g', 0, 'z', 'in'], ['z', 0, 'a', 'b'], ['a', 0, 'h', 'in'], ['h', 0, 'o', 'L'], ['z', 0, 'o', 'R']]);
  const r = MC.compile(g), x = Float32Array.from({ length: 300 }, (_, i) => Math.fround(Math.sin(i * 0.3)));
  const y = r.ok ? MC.machine(r.prog, 48000).run(x, x, [50, 50, 50, 50]) : null;
  let v = 0, same = !!y; for (let i = 0; y && i < 300; ++i) { const was = v; v = x[i] + 0.5 * v; same = same && Math.abs(y.L[i] - 2 * v) < 1e-5 && Math.abs(y.R[i] - 0.5 * was) < 1e-5; }
  const names = r.ok ? r.prog.code.map(c => c[0]) : [];
  check(r.ok && r.prog.mc === 4 && names.filter(n => n === 'SAMPLE').length === 1 && names.indexOf('END') > names.indexOf('SAMPLE') && same,
    'Z1: a loop through one sample compiles into a SAMPLE region (version 4) and plays y = x + y/2 a sample late; what it feeds outside reads it after');
  refused(G({ i: ['IN'], o: ['OUT'], a: ['ADD'], n: ['NATIVE'], z: ['Z1'] }, [['i', 'L', 'a', 'a'], ['a', 0, 'n', 'L'], ['a', 0, 'n', 'R'], ['n', 0, 'z', 'in'], ['z', 0, 'a', 'b'], ['a', 0, 'o', 'L']]), /NATIVE ON A ONE-SAMPLE LOOP/i, 'refused: a machine block on a one-sample loop');
  const k = MC.compile(G({ i: ['IN'], o: ['OUT'], k: ['KNOB', { knob: 15, lo: 0, hi: 1 }], g: ['GAIN'] }, [['i', 'L', 'g', 'in'], ['k', 0, 'g', 'amt'], ['g', 0, 'o', 'L']]));
  const ky = k.ok ? MC.machine(k.prog, 48000).run([1], [1], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 25]) : null;
  check(k.ok && k.prog.mc === 4 && ky && Math.abs(ky.L[0] - 0.25) < 1e-6 && /P16/.test(MC.listing(k.prog).join(' ')), 'KNOB 16: P16 read in K139 (version 4): ' + (ky && ky.L[0]));
}

// ---- (spec 74) the library's rest as blocks: BUTTER and ELLIPTIC of any order, XOVER, the sound field (ENCODE, ROTATE,
// DECODE), SHIFT in Hz and BLUR in ms, UP at a rate, LOOK COMP; each does what it says
{
  const SR = 48000, sine = (hz, n, a = 0.5) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * hz * i / SR));
  const lvl = (y, from = 4800) => { let e = 0; for (let i = from; i < y.length; ++i) e += y[i] * y[i]; return Math.sqrt(e / (y.length - from)) / (0.5 / Math.SQRT2); };
  const db = x => 20 * Math.log10(x + 1e-12);
  const filt = (T, p) => MC.compile(G({ i: ['IN'], o: ['OUT'], f: [T, Object.assign({ hz: 1000 }, p)] }, [['i', 'L', 'f', 'in'], ['f', 0, 'o', 'L'], ['f', 0, 'o', 'R']]));
  const at = (c, hz) => db(lvl(MC.machine(c.prog, SR).run(sine(hz, 14400), sine(hz, 14400), [50, 50, 50, 50]).L));
  // Butterworth: 3 dB down at HZ for every order, an octave past it 6 dB an order down (low and high)
  const bw = [1, 2, 3, 4, 5, 6, 7, 8].map(N => [N, filt('BUTTER', { order: N }), filt('BUTTER', { order: N, high: 1 })]);
  const bwBad = bw.filter(([N, lo, hi]) => !lo.ok || !hi.ok || Math.abs(at(lo, 1000) + 3.01) > 0.3 || Math.abs(at(hi, 1000) + 3.01) > 0.3 || Math.abs(at(lo, 4000) + 12.3 * N) > 1 + 0.7 * N || Math.abs(at(hi, 250) + 12.3 * N) > 1 + 0.7 * N || at(lo, 200) < -0.5 || at(hi, 5000) < -0.5).map(x => x[0]);
  check(!bwBad.length, 'BUTTER: orders 1 to 8, low and high: 3 dB down at HZ, two octaves on 12 dB an order down, flat in the pass band (' + bw.map(([N, lo]) => N + ': ' + lo.cost).join(', ') + ' cycles)' + (bwBad.length ? ': not ' + bwBad.join(', ') : ''));
  // elliptic: the prototype (S88Micro.ellipticOf) and, played, the ripple to HZ and STOP down from its edge (HZ x ws)
  const el = [[2, 0.5, 40], [3, 0.5, 60], [4, 0.5, 60], [5, 1, 70], [6, 0.1, 60], [8, 0.5, 60]];
  const elBad = el.filter(([N, rp, st]) => {
    const c = filt('ELLIPTIC', { order: N, ripple: rp, stop: st }), h = filt('ELLIPTIC', { order: N, ripple: rp, stop: st, high: 1 }), ws = MC.ellipticOf(N, rp, st).ws;
    if (!c.ok || !h.ok) return true;
    const pass = [100, 300, 600, 900].map(f => at(c, f)), passH = [1100, 2000, 5000].map(f => at(h, f));
    return pass.some(v => v > 0.15 || v < -rp - 0.25) || passH.some(v => v > 0.15 || v < -rp - 0.25) || at(c, 1000 * ws * 1.02) > -st + 1 || at(c, 1000 * ws * 2) > -st + 1 || at(h, 1000 / ws / 1.02) > -st + 1;
  }).map(x => x[0]);
  const sharp = filt('ELLIPTIC', { order: 8, ripple: 3, stop: 30 });
  check(!elBad.length && !sharp.ok && /TOO SHARP/i.test(sharp.error), 'ELLIPTIC: orders 2 to 8, low and high: within RIPPLE to HZ, STOP down past its edge; one whose sections ring past Q 40 refused (' + el.map(([N, rp, st]) => N + ' ' + rp + '/' + st + ': edge x' + MC.ellipticOf(N, rp, st).ws.toFixed(3)).join(', ') + ')' + (elBad.length ? ': not ' + elBad.join(', ') : ''));
  // XOVER: LOW and HIGH add back flat at every slope; each 6 dB down at HZ; LOW gone two octaves up
  const xo = [0, 1, 2].map(sl => MC.compile(G({ i: ['IN'], o: ['OUT'], x: ['XOVER', { hz: 1000, slope: sl }], a: ['ADD'] }, [['i', 'L', 'x', 'in'], ['x', 0, 'a', 'a'], ['x', 1, 'a', 'b'], ['a', 0, 'o', 'L'], ['x', 'low', 'o', 'R']])));
  const xoBad = xo.map((c, sl) => { if (!c.ok) return sl + ' ' + c.error; const r = f => { const y = MC.machine(c.prog, SR).run(sine(f, 14400), sine(f, 14400), [50, 50, 50, 50]); return [db(lvl(y.L)), db(lvl(y.R))]; };
    const [s1, l1] = r(1000), [s2, l2] = r(200), [s3, l3] = r(4000); return Math.abs(s1) < 0.1 && Math.abs(s2) < 0.1 && Math.abs(s3) < 0.1 && Math.abs(l1 + 6.02) < 0.3 && Math.abs(l2) < 0.5 && l3 < -20 * (sl + 1) ? '' : sl + ' ' + [s1, l1, s2, s3, l3].map(v => v.toFixed(1)).join('/'); }).filter(x => x);
  check(!xoBad.length, 'XOVER: LOW and HIGH add back flat at 12, 24 and 48 dB (Linkwitz-Riley), 6 dB down each at HZ (' + xo.map(c => c.cost).join(', ') + ' cycles)' + (xoBad.length ? ': not ' + xoBad.join(', ') : ''));
  // the sound field: a sound at 90 (left) decoded to cardioids at 90: all in L; turned by -90, in front: L and R alike; behind: alike
  const amb = (az, yaw, tilt = 0, el = 0) => MC.compile(G({ i: ['IN'], o: ['OUT'], e: ['ENCODE', { az, el }], r: ['ROTATE', { yaw, tilt }], d: ['DECODE', { width: 90, shape: 0.5 }] },
    [['i', 'L', 'e', 'in'], ...[0, 1, 2, 3].map(k => ['e', k, 'r', k]), ...[0, 1, 2, 3].map(k => ['r', k, 'd', k]), ['d', 'l', 'o', 'L'], ['d', 'r', 'o', 'R']]));
  const lr = c => { const y = MC.machine(c.prog, SR).run(sine(500, 9600), sine(500, 9600), [50, 50, 50, 50]); return [lvl(y.L, 0), lvl(y.R, 0)]; };
  const [a1, a2, a3, a4, a5] = [amb(90, 0), amb(-90, 0), amb(90, -90), amb(0, 0, 0, 90), amb(0, 0, 90)].map(lr);
  check(Math.abs(a1[0] - 1) < 1e-3 && a1[1] < 1e-3 && a2[0] < 1e-3 && Math.abs(a2[1] - 1) < 1e-3 && Math.abs(a3[0] - 0.5) < 1e-3 && Math.abs(a3[1] - 0.5) < 1e-3 && Math.abs(a4[0] - 0.5) < 1e-3 && Math.abs(a5[0] - a4[0]) < 1e-3 && Math.abs(a5[1] - a4[1]) < 1e-3,
    'ENCODE, ROTATE, DECODE: at 90 all left, at -90 all right, turned to the front even (' + a3.map(v => v.toFixed(3)).join('/') + '); overhead, and the front tilted up to it, alike (' + a4.map(v => v.toFixed(3)).join('/') + ')');
  // SHIFT by HZ: a 1 kHz tone moved up 500 Hz (in whole bins); BLUR over MS: a tone's tail lasts longer than with AMT 0
  const sh = MC.compile(G({ i: ['IN'], o: ['OUT'], f: ['FFT', { size: 1024 }], s: ['SHIFT', { bins: 0, hz: 500 }], v: ['IFFT'] }, [['i', 'L', 'f', 'in'], ['f', 0, 's', 'spec'], ['s', 0, 'v', 'spec'], ['v', 0, 'o', 'L'], ['v', 0, 'o', 'R']]));
  const gz = (y, hz, from) => { let re = 0, im = 0; for (let i = from; i < y.length; ++i) { const w = 2 * Math.PI * hz * i / SR; re += y[i] * Math.cos(w); im += y[i] * Math.sin(w); } return 2 * Math.hypot(re, im) / (y.length - from); };
  const sy = sh.ok ? MC.machine(sh.prog, SR).run(sine(1031.25, 19200), sine(1031.25, 19200), [50, 50, 50, 50]).L : new Float32Array(1);
  const bl = ms => { const c = MC.compile(G({ i: ['IN'], o: ['OUT'], f: ['FFT', { size: 512 }], s: ['BLUR', { amt: 0, ms }], v: ['IFFT'] }, [['i', 'L', 'f', 'in'], ['f', 0, 's', 'spec'], ['s', 0, 'v', 'spec'], ['v', 0, 'o', 'L'], ['v', 0, 'o', 'R']])); const x = sine(1000, 24000); x.fill(0, 9600); const y = MC.machine(c.prog, SR).run(x, x, [50, 50, 50, 50]).L; let e = 0; for (let i = 14400; i < 19200; ++i) e += y[i] * y[i]; return Math.sqrt(e / 4800); };
  const [b0, b1] = [bl(0), bl(400)];
  check(sh.ok && gz(sy, 1031.25 + 515.625, 4800) > 0.2 && gz(sy, 1031.25, 4800) < 0.05 && b0 < 1e-4 && b1 > 0.01, 'SHIFT by HZ (500 Hz: 11 bins of 1024 at 48 kHz) moves a tone up; BLUR over 400 ms holds a tone 100 ms after it stops (' + b1.toFixed(3) + ', ' + b0.toExponential(1) + ' without)');
  // UP at a rate: its DOWN at the same, the price by it; x8 folds less than x2; /4 a quarter the price inside
  const upr = r => MC.compile(G({ i: ['IN'], o: ['OUT'], u: ['UP', { rate: r }], d: ['DRIVE', { drive: 8 }], w: ['DOWN'] }, [['i', 'L', 'u', 'in'], ['u', 0, 'd', 'in'], ['d', 0, 'w', 'in'], ['w', 0, 'o', 'L'], ['w', 0, 'o', 'R']]));
  const ups = [0, 1, 2, 3, 4].map(upr), fold = c => { const y = MC.machine(c.prog, SR).run(sine(11000, 9600, 0.9), sine(11000, 9600, 0.9), [50, 50, 50, 50]).L; return gz(y, 15000, 2400); };
  check(ups.every((c, r) => c.ok && c.prog.code.filter(x => x[0] === 'BUP' || x[0] === 'BDOWN').every(x => (x[4] || 0) === r) && (r === 0 ? c.prog.mc < 4 : c.prog.mc === 4)) && ups[1].cost > ups[0].cost && ups[2].cost > ups[1].cost && ups[3].cost < ups[0].cost && ups[4].cost < ups[0].cost && fold(ups[2]) < fold(ups[0]),
    'UP at RATE 0 to 4: BUP and BDOWN at it (version 4 past x2), priced ' + ups.map(c => c.cost).join(', ') + '; x8 folds 33 kHz to 15 kHz less than x2 (' + fold(ups[2]).toFixed(5) + ' against ' + fold(ups[0]).toFixed(5) + ')');
  // LOOK COMP: a step from quiet to loud: the gain is down by the time the loud part comes out (LOOK later), and the quiet untouched
  const lc = JSON.parse(readFileSync(ui('micro/look-comp.json'), 'utf8'));
  const x = Float32Array.from({ length: 24000 }, (_, i) => (i < 12000 ? 0.02 : 0.9) * Math.sin(2 * Math.PI * 200 * i / SR));
  const delay = MC.lateSamples(lc, [60, 100, 30, 50], SR), y = MC.machine(lc, SR).run(x, x, [60, 100, 30, 50]).L;
  let pk = 0, q = 0; for (let i = 12000 + delay; i < 12000 + delay + 480; ++i) pk = Math.max(pk, Math.abs(y[i])); for (let i = 6000; i < 11000; ++i) q = Math.max(q, Math.abs(y[i]));
  const thr = Math.pow(10, (-40 + 40 * 0.6) / 20);
  check(MC.verify(lc).ok && pk < 0.9 * 0.5 && Math.abs(q - 0.02) < 0.002, 'LOOK COMP: the loud part already ' + (20 * Math.log10(pk / 0.9)).toFixed(1) + ' dB down as it comes out (' + delay + ' samples late), the quiet part untouched (' + q.toFixed(4) + '); threshold ' + thr.toFixed(3) + ', ' + MC.verify(lc).cost + ' cycles');
  // (spec 69) its delay declared (late: P4, 1.5 to 10 ms): an impulse comes out that many samples late, at each LOOK
  const lateOk = [0, 30, 77, 100].every(k => { const imp = new Float32Array(2400); imp[1000] = 0.5; const o = MC.machine(lc, SR).run(imp, imp, [100, 0, 30, k]).L; let at = 0; for (let i = 0; i < o.length; ++i) if (Math.abs(o[i]) > Math.abs(o[at])) at = i; return at - 1000 === MC.lateSamples(lc, [100, 0, 30, k], SR) && Math.abs(o[at] - 0.5) < 1e-6; });
  check(lc.late && lc.late.k === 3 && lateOk, 'LOOK COMP declares its delay (late: P4): an impulse out ' + [0, 100].map(k => MC.lateSamples(lc, [100, 0, 30, k], SR)).join(' to ') + ' samples late, as declared');
}
// ---- (spec 69) a declared latency (late), the core's (lateOf, lateSamples, verify) as the engine's (fromJson, lateSamples, verify)
{
  const m = await S88Engine({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(48000, 128);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m._s88_call(a, b); m._free(a); m._free(b); const t = r ? m.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
  const lates = [undefined, null, 0, 5, 50, 51, -1, true, '5', [3], { k: 3, lo: 1.5, hi: 10 }, { k: 3, lo: 10, hi: 0 }, { k: 15, lo: 0, hi: 20 }, { k: 4, lo: 0, hi: 5 }, { k: 1.5, lo: 0, hi: 5 }, { k: 0 }, { lo: 1, hi: 2 }, { k: 2, lo: 0, hi: 50.5 }];
  const bad = []; let n = 0;
  for (const mc of [1, 4]) for (const late of lates) for (const [knobs, sr] of [[[10, 20, 30, 40], 48000], [[0, 100, 33.3, 77.7, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 91], 44100], [[100, 100, 100, 100], 96000]]) {
    const p = { mc, name: 'L', lines: [], init: [], code: [['BMOV', 0, 0], ['BMOV', 1, 1]] };
    if (late !== undefined) p.late = late;
    const a = MC.verify(p), b = call('microVerify', p, knobs, sr), al = a.ok ? MC.lateSamples(p, knobs, sr) : 0;
    if (!b || a.ok !== b.ok || a.error !== b.error || al !== b.late) bad.push(mc + ' ' + JSON.stringify(late) + ' at ' + sr + ': ' + a.ok + '/' + al + ' against ' + (b && b.ok) + '/' + (b && b.late)); else ++n;
  }
  check(!bad.length, n + ' declared latencies read, checked and counted the same in the core and the engine' + (bad.length ? ': ' + bad.join('; ') : ''));
}

process.exit(failures ? 1 : 0);
