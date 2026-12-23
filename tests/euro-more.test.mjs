// The modules in euro-tools.spl and euro-sound.spl (docs/EURORACK.md), each doing its job. A module is built in an empty case
// with cords, its jack read as the numbers that come out of it, a sample a call as an operator plays a rack.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MC, R, SR, lib, rms, peak, pitchOf } from './hosts-kit.mjs';

// numbers, waves and gates to try them with
const KIT = `let t = unit(r, "TEST", "UTILITY", 25, 1, 1, "")
def val(t, k, v)
  return jack(steady(t, k, v), 0)
end
def wave(t, k, shape, f)
  let h = node(t, k + "h", "HERTZ", {}, {}, {})
  set(h, "hz", f)
  let n = node(t, k, "RAMP", {}, {}, {})
  wire(h, n, 0)
  if shape == "SINE"
    n = of1(t, k + "s", "sine(A)", n)
  end
  return jack(n, 0)
end
def beats(t, k, b)
  let n = node(t, k, "CLOCK", {}, {}, {})
  set(n, "beats", b)
  return jack(two(t, k + "g", "GREATER", steady(t, k + "n", 0.5), n), 0)
end
`;
/** JACK of the rack BODY makes: SECS of it on a key of HZ, held from GATE's first second to its last */
const read = async (body, jack, { secs = 1, hz = 110, gate = [0, 99], side = 0, bpm = 120 } = {}) => {
  const b = await R.run(`use "euro-systems"\nlet r = eurorack("T", 3, 126)\n${KIT}${body}\npatch(${jack}, r.out)`, { lib }); assert(b.ok, `line ${b.line}: ${b.error}\n${KIT}${body}`);
  const e = b.built[0].entry; assert(!e.error, e.error); assert(e.wave.code.length <= MC.MAXLIVE);
  const m = MC.machine(e.wave, SR / hz, { note: 45 }), n = Math.round(secs * SR), out = new Float32Array(n), inc = hz / SR; let on = -1;
  for (let i = 0; i < n; ++i) { const g = i >= gate[0] * SR && i < gate[1] * SR ? 1 : 0; if (g !== on) m.note(on = g, 1); const p = (i * inc) % 1; out[i] = m.run([p], [p], [50, 50, 50, 50], bpm, i * bpm / 60 * 4 / SR, bpm / 60 * 4 / SR).L[0]; }
  assert(out.every(Number.isFinite), 'finite'); return out;
};
const at = (x, s) => x[Math.round(s * SR)], near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol, `${what || ''} ${a} for ${b}`);
/** the seconds at which a gate comes up */
const rises = x => { const t = []; for (let i = 1; i < x.length; ++i) if (x[i - 1] <= 0.5 && x[i] > 0.5) t.push(i / SR); return t; };
/** the size of the part of X at HZ */
const part = (x, hz) => { let a = 0, b = 0; const n = x.length; for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); a += x[i] * w * Math.cos(2 * Math.PI * hz * i / SR); b += x[i] * w * Math.sin(2 * Math.PI * hz * i / SR); } return 4 * Math.hypot(a, b) / n; };
const each = (x, step, n, from = 0) => Array.from({ length: n }, (_, k) => +at(x, from + (k + 0.5) * step).toFixed(3));

test('MANY TO ONE and ONE TO MANY: the one PLACE says, its CV, the clock round STEPS', async () => {
  const eight = 'let m = manytoone(r, "M")\nfor k in range(8)\n  patch(val(t, "n" + str(k), (k + 1) / 10), m["in" + str(k + 1)])\nend\n';
  near(at(await read(eight + 'set("m.place", "v", 5)', 'm.out', { secs: 0.1 }), 0.09), 0.5, 1e-3); near(at(await read(eight + 'patch(val(t, "c", 0.25), m.cv)', 'm.out', { secs: 0.1 }), 0.09), 0.3, 1e-3);
  assert.deepEqual(each(await read(eight + 'set("m.steps", "v", 3)\npatch(beats(t, "c", 0.25), m.clock)', 'm.out', { secs: 0.9 }), 0.125, 7), [0.1, 0.2, 0.3, 0.1, 0.2, 0.3, 0.1]);
  const one = 'let m = onetomany(r, "M")\npatch(val(t, "v", 0.7), m.input)\npatch(beats(t, "c", 0.25), m.clock)'; assert.deepEqual(each(await read(one, 'm.out2', { secs: 0.4 }), 0.125, 3), [0, 0.7, 0]);
});
test('HAND DOWN: each step of a voltage comes out of the next jack a clock later', async () => {
  const b = 'let s = sequencer8(r, "S")\nfor k in range(8)\n  set("s.cv", "v" + str(k + 1), k * 0.1)\nend\nlet h = handdown(r, "H")\npatch(beats(t, "c", 0.25), h.clock)\npatch(beats(t, "d", 0.25), s.clock)\npatch(s.cv, h.input)\n';
  const a = each(await read(b, 'h.out1', { secs: 1 }), 0.125, 8), c = each(await read(b, 'h.out3', { secs: 1 }), 0.125, 8); assert(new Set(a).size >= 7, a.join()); for (let k = 3; k < 7; ++k) near(c[k + 1], a[k - 1], 1e-3, a + ' | ' + c);
});
test('DIRECTOR: forward, back, there and back, at random, and where a voltage says, over the stretch chosen', async () => {
  const b = way => `let d = director(r, "D")\nfor k in range(8)\n  set("d.cv", "v" + str(k + 1), (k + 1) / 10)\nend\nset("d.first", "v", 2)\nset("d.last", "v", 5)\nset("d.way", "v", ${way})\npatch(beats(t, "c", 0.25), d.clock)\n`, go = async (way, more = '', jack = 'd.cv') => each(await read(b(way) + more, jack, { secs: 1.2 }), 0.125, 9);
  assert.deepEqual(await go(0), [0.2, 0.3, 0.4, 0.5, 0.2, 0.3, 0.4, 0.5, 0.2]); assert.deepEqual(await go(1), [0.5, 0.4, 0.3, 0.2, 0.5, 0.4, 0.3, 0.2, 0.5]);
  assert.deepEqual(await go(2), [0.2, 0.3, 0.4, 0.5, 0.4, 0.3, 0.2, 0.3, 0.4]); const q = await go(3); assert(q.every(v => v >= 0.2 && v <= 0.5) && new Set(q).size > 1, q.join());
  assert.deepEqual(new Set(await go(4, 'patch(val(t, "p", 0.6), d.place)')), new Set([0.4])); const s = rises(await read(b(0), 'd.start', { secs: 1.2 })); near(s[0], 0.5, 0.01);
});
test('CHORD FINDER: the nearest note of its grid, held at a clock, and one by chance', async () => {
  const b = (grid, v) => `let q = chordfinder(r, "Q")\nset("q.q", "grid", ${grid})\nset("q.q2", "grid", 3)\npatch(val(t, "v", ${v}), q.input)\npatch(beats(t, "c", 0.25), q.clock)\n`, get = async (g, v) => 12 * at(await read(b(g, v), 'q.out', { secs: 0.05 }), 0.04);
  near(await get(1, 0.4), 0, 0.01); near(await get(2, 0.5), 7, 0.01); near(await get(3, 0.3), 4, 0.01); near(await get(4, 0.3), 3, 0.01); near(await get(7, 0.09), 1, 0.01);
  const d = each(await read(b(3, 0), 'q.dice', { secs: 2 }), 0.125, 15); for (const v of d) assert([0, 4, 7, 12].some(n => Math.abs(v * 12 - n) < 0.02), d.join()); assert(new Set(d).size > 1);
});
test('RATCHET and DIVIDER: a beat split, a clock divided', async () => {
  const r1 = async (t, odds) => rises(await read(`let q = ratchet(r, "Q")\nset("q.times", "v", ${t})\nset("q.odds", "v", ${odds})`, 'q.out', { secs: 0.99 })).length + 1;
  near(await r1(3, 1), 12, 0.1); near(await r1(3, 0), 4, 0.1); near(await r1(5, 1), 20, 0.1);
  const d = async (by, out, form = 0) => read(`let q = divider(r, "Q")\nset("q.by", "v", ${by})\nset("q.form", "v", ${form})\npatch(beats(t, "c", 0.125), q.clock)`, 'q.out' + out, { secs: 1.6 });
  for (const [by, out, n] of [[0, 1, 2], [0, 2, 4], [0, 3, 8], [1, 1, 3], [1, 3, 7], [1, 4, 11], [2, 4, 6]]) { const t = rises(await d(by, out)); near(t[1] - t[0] || t[0], n * 0.0625, 0.002, by + ' ' + out); }
  const mean = x => x.reduce((a, v) => a + v, 0) / x.length; assert(mean(await d(0, 1, 1)) < mean(await d(0, 1, 0)) * 0.7);
});
test('GATE TOOLS: up, down, toggle, latch, late and over', async () => {
  const b = 'let g = gatetools(r, "G")\npatch(beats(t, "c", 1), g.a)\n', go = (j, more = '') => read(b + more, j, { secs: 2.2 });
  const up = rises(await go('g.up')), dn = rises(await go('g.down')); near(up[1] - up[0], 0.5, 0.002); near(dn[0], 0.25, 0.003); near(dn[1], 0.75, 0.003);
  const t = rises(await go('g.toggle')); near(t[1] - t[0], 1, 0.003); const l = rises(await go('g.late')); near(l[1] - l[0], 0.5, 0.003); near(l[1] % 0.5, 0.2, 0.01);
  const x = await go('g.latch', 'let q = quarters(r, "Q")\nset("q.rate", "hz", 2)\npatch(q.out3, g.b)\n'), n = rises(x); near(n[1] - n[0], 0.5, 0.01); assert(at(x, n[1] + 0.02) === 1 && at(x, n[1] + 0.4) === 0, 'cleared by B');
  near(rises(await read('let g = gatetools(r, "G")\npatch(wave(t, "w", "RAMP", 1), g.a)\n', 'g.over', { secs: 0.99 }))[0], 0.6, 0.01);
});
test('MOST AND LEAST, QUARTERS, LATE LFO, CV ENVELOPE, GLIDE', async () => {
  const m = 'let m = mostleast(r, "M")\npatch(val(t, "a", 0.3), m.in1)\npatch(val(t, "b", -0.2), m.in2)\npatch(val(t, "c", 0.8), m.in3)\n', g = async (b, j, s = 0.05, o = {}) => at(await read(b, j, { secs: s + 0.01, ...o }), s);
  near(await g(m, 'm.most'), 0.8, 1e-3); near(await g(m, 'm.least'), -0.2, 1e-3); near(await g(m, 'm.middle'), 0.3, 1e-3);
  const q = 'let q = quarters(r, "Q")\nset("q.rate", "hz", 1)\n', w = await Promise.all([1, 2, 3, 4].map(k => read(q, 'q.out' + k, { secs: 0.3 }))); for (const s of [0.05, 0.2]) { near(at(w[0], s), -at(w[2], s), 1e-3); near(at(w[1], s), -at(w[3], s), 1e-3); near(at(w[0], s) ** 2 + at(w[1], s) ** 2, 1, 1e-3); }
  const l = await read('let l = latelfo(r, "L")\nset("l.depth", "v", 1)', 'l.sine', { secs: 1.5 }); assert(peak(l.subarray(0, SR * 0.29)) < 1e-3); assert(peak(l.subarray(SR * 0.4, SR * 0.6)) < 0.75); assert(peak(l.subarray(SR)) > 0.95);
  const e = (more, o = {}) => read('let e = cvenvelope(r, "E")\nset("e.a", "v", 50)\nset("e.d", "v", 100)\nset("e.r", "v", 100)\n' + more, 'e.out', { secs: 0.8, gate: [0, 0.4], ...o }), x = await e('');
  assert(peak(x.subarray(0, SR * 0.1)) > 0.95); near(at(x, 0.38), 0.6, 0.02); assert(at(x, 0.6) < 0.01); const y = await e('patch(val(t, "t", 1), e.time)'); assert(at(y, 0.05) < at(x, 0.05) - 0.2, 'twice as long'); near(at(await e('patch(val(t, "s", 0.3), e.scv)'), 0.38), 0.9, 0.02);
  const gl = more => read('let g = glide(r, "G")\nset("g.up", "v", 0.2)\npatch(val(t, "v", 1), g.input)\n' + more, 'g.out', { secs: 0.5 }), a = await gl(''), b = await gl('patch(val(t, "c", 1), g.upcv)'); assert(at(b, 0.1) < at(a, 0.1) * 0.75, at(a, 0.1) + ' ' + at(b, 0.1)); near(at(a, 0.45), 1, 0.02);
});
test('ENDLESS climbs and stays where it is; MIXTURE and SUB OCTAVES go under', async () => {
  const x = await read('let e = endless(r, "E")\nset("e.hz", "hz", 1)', 'e.out', { secs: 3.1 }), y = x.subarray(SR, SR * 2), z = x.subarray(SR * 2, SR * 3); assert(rms(x) > 0.05); near(rms(y), rms(z), rms(y) * 0.1, 'round again as loud');
  const m = async (row, k) => pitchOf(await read(`let m = mixture(r, "M")\nset("m.row", "v", ${row})`, 'm.out' + k, { secs: 0.4, hz: 440 })).hz; near(await m(0, 1), 440, 3); near(await m(0, 3), 440 / 3, 1); near(await m(3, 4), 440 / 9, 0.5);
  for (const [k, n] of [[1, 2], [2, 4], [3, 8]]) near(pitchOf(await read('let s = suboctaves(r, "S")\npatch(wave(t, "w", "SINE", 440), s.input)', 's.out' + k, { secs: 0.5 })).hz, 440 / n, 0.5);
});
test('CHASER finds the pitch of what goes in, and twice it; DIGITAL NOISE and its three jacks', async () => {
  for (const type of [1, 2]) near(pitchOf((await read(`let c = chaser(r, "C")\nset("c.q", "type", ${type})\nset("c.q", "lag", 10)\npatch(wave(t, "w", "SINE", 170), c.input)`, 'c.square', { secs: 1.5 })).subarray(SR)).hz, 170, 4);
  { const x = (await read('let c = chaser(r, "C")\nset("c.q", "times", 2)\nset("c.q", "lag", 10)\npatch(wave(t, "w", "SINE", 90), c.input)', 'c.square', { secs: 2.2 })).subarray(SR); near(rises(x).length / (x.length / SR), 180, 4); }
  const n = async (j, hz) => read(`let n = digitalnoise(r, "N")\nset("n.hz", "hz", ${hz})`, 'n.' + j, { secs: 0.5 }), turns = x => { let k = 0; for (let i = 1; i < x.length; ++i) if (x[i] !== x[i - 1]) ++k; return k / (x.length / SR); };
  near(turns(await n('steps', 200)), 200, 12); assert(new Set(await n('bits', 200)).size <= 2); assert(rms(await n('metal', 200)) > 0.1);
});
test('POLE MIXER is each of its filters; THREE PEAKS lets three through; PHASER notches, and rings', async () => {
  const f = async (side, kind, hz) => { const x = await read(`let p = polemixer(r, "P")\nset("p.cut", "v", 1)\nset("p.res", "v", 0)\nset("p.f", "drive", 0.1)\nset("p.f", "${side ? 'two' : 'one'}", ${kind})\nset("p.morph", "v", ${side})\npatch(wave(t, "w", "SINE", ${hz}), p.input)`, 'p.out', { secs: 0.3, hz: 1000 }); return 20 * Math.log10(part(x.subarray(SR * 0.1), hz) + 1e-9); };
  const far = async (s, k) => [await f(s, k, 100), await f(s, k, 6000)]; const [ll, lh] = await far(0, 0), [hl, hh] = await far(1, 0), [bl, bh] = await far(0, 5); assert(ll - lh > 45, ll + ' ' + lh); assert(hh - hl > 45, hl + ' ' + hh); const b = await f(0, 5, 1000); assert(b - bl > 12 && b - bh > 9, [bl, b, bh].join());
  const p = async (hz) => part((await read(`let p = threepeaks(r, "P")\nfor k in ["1", "2", "3"]\n  set("p.d" + k, "b", 0)\nend\npatch(wave(t, "w", "SINE", ${hz}), p.input)`, 'p.mix', { secs: 0.4 })).subarray(SR * 0.1), hz); const [a, c, d] = [await p(350), await p(620), await p(1100)]; assert(a > c * 1.5 && d > c * 1.5, [a, c, d].join());
  const ph = fb => read(`let p = phaser(r, "P")\nset("p.fb", "v", ${fb})\nlet n = noises(r, "N")\npatch(n.white, p.input)`, 'p.wet', { secs: 1 }); assert(rms(await ph(0.9)) > rms(await ph(0)) * 1.3);
});
test('BUCKETS is as late as TIME says, and a string at the key with KEYS on', async () => {
  const b = 'let b = buckets(r, "B")\nset("b.dep", "b", 0)\nset("b.mix", "x", 1)\n', x = await read(b + 'set("b.time", "v", 20)\nset("b.fb", "v", 0)\nlet g = gatetools(r, "G")\npatch(beats(t, "c", 1), g.a)\npatch(g.up, b.input)', 'b.out', { secs: 0.9 }), up = rises(x).filter(s => s > 0.3); near(up[0], 0.52, 0.002);
  const s = await read(b + 'set("b.keys", "v", 1)\nset("b.fb", "v", 0.98)\nlet g = gatetools(r, "G")\npatch(beats(t, "c", 4), g.a)\npatch(g.up, b.input)', 'b.out', { secs: 0.6, hz: 220 }), p = pitchOf(s.subarray(SR * 0.1)); near(p.hz, 220, 2); assert(p.sure > 0.9);
});
test('FOUR FADES, WAVE CLOUD, TOP AND BOTTOM, CRUSHER\'s BITS', async () => {
  const f = async more => at(await read('let f = fourfades(r, "F")\nfor k in range(4)\n  patch(val(t, "n" + str(k), (k + 1) / 10), f["in" + str(k + 1)])\n  set("f.l" + str(k + 1), "amt", 1)\nend\n' + more, 'f.out', { secs: 0.05 }), 0.04);
  near(await f(''), 0.1, 1e-3); near(await f('set("f.place", "v", 2.5)'), 0.25, 1e-3); near(await f('patch(val(t, "c", 1), f.cv)'), 0.4, 1e-3); near(await f('set("f.all", "v", 1)'), 1, 1e-3);
  const c = await read('let c = wavecloud(r, "C")\nlet o = oscillator(r, "O", 1)\npatch(o.saw, c.input)', 'c.out', { secs: 1 }); assert(peak(c) < 1.6 && rms(c) > 0.2, peak(c) + ' ' + rms(c)); near(pitchOf(c).hz, 110, 1.5);
  const t = async (more, j) => read('let t2 = topbottom(r, "T2")\npatch(wave(t, "w", "SINE", 200), t2.input)\n' + more, 't2.' + j, { secs: 0.2 }), hi = x => x.reduce((m, v) => Math.max(m, v), -9), lo = x => x.reduce((m, v) => Math.min(m, v), 9), top = await t('set("t2.topc", "v", 0.4)', 'top'), low = await t('', 'low');
  near(hi(top), 0.4, 1e-3); near(lo(top), 0, 1e-3); near(lo(low), -1.5, 0.01); near(hi(low), 0, 1e-3); const o = await t('', 'out'); assert(Math.abs(o.subarray(SR * 0.1).reduce((a, v) => a + v, 0) / (SR * 0.1)) < 0.05, 'level again');
  const k = await read('let c = crusher(r, "C")\nset("c.bits", "v", 3)\npatch(wave(t, "w", "SINE", 200), c.input)', 'c.out', { secs: 0.2 }); assert(new Set(k.map(v => Math.round(v * 1e4))).size <= 9, 'eight steps');
});
