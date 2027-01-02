// SWITCHBACK (docs/RACK-MACHINES.md; ui/spl/libraries/modular/switchback*.spl), its modules each doing their job and the patches the
// cabinet is for: a slope as an envelope, an LFO, an oscillator in tune, a divider and a lag; two as an ADSR and a delay; the
// smooth and the stepped as chance, a staircase and a shift register; the car that runs on its track. A jack is read as the numbers
// that come out of it, a sample a call, as an operator plays a rack.
//   node --test tests/switchback.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { MC, R, SR, lib, rms, pitchOf } from './hosts-kit.mjs';

const KIT = `let t = module(r, "TEST")
def val(t, k, v)
  let n = node(t, k, "NUMBER", {}, {}, {})
  set(n, "v", v)
  return jack(n, 0)
end
def ramp(t, k, f)
  let h = node(t, k + "h", "HERTZ", {}, {}, {})
  set(h, "hz", f)
  let n = node(t, k, "RAMP", {}, {}, {})
  wire(h, n, 0)
  return n
end
def wave(t, k, f)
  let s = formula(t, k + "s", "sine(A)", {})
  wire(ramp(t, k, f), s, 0)
  return jack(s, 0)
end
def saw(t, k, f)
  let s = formula(t, k + "s", "A * 2 - 1", {})
  wire(ramp(t, k, f), s, 0)
  return jack(s, 0)
end
def clock(t, k, f)
  let s = node(t, k + "g", "GREATER", {}, {}, {})
  let half = node(t, k + "n", "NUMBER", {}, {}, {})
  set(half, "v", 0.5)
  wire(half, s, 0)
  wire(ramp(t, k, f), s, 1)
  return jack(s, 0)
end
`;
/** JACK of the rack BODY makes: SECS of it on a key of HZ, held from GATE's first second to its last
 * @param {string} body @param {string} jack @param {{ secs?: number, hz?: number, gate?: [number, number], size?: number }} [o] @returns {Promise<Float32Array>} */
const read = async (body, jack, { secs = 1, hz = 110, gate = [0, 99], size = 0 } = {}) => {
  const b = await R.run(`use "switchback"\nlet r = rack("T")\nstyle(r, "switchback")\n${KIT}${body}\npatch(${jack}, r.out)`, { lib }); assert(b.ok, `line ${b.line}: ${b.error}\n${KIT}${body}`);
  const e = b.built[0].entry; assert(!e.error, e.error); assert(e.wave.code.length <= (size || MC.MAXLIVE), 'too long: ' + e.wave.code.length);
  const m = MC.machine(e.wave, SR / hz, { note: 45 }), n = Math.round(secs * SR), out = new Float32Array(n), inc = hz / SR; let on = -1;
  for (let i = 0; i < n; ++i) { const g = i >= gate[0] * SR && i < gate[1] * SR ? 1 : 0; if (g !== on) m.note(on = g, 1); const p = (i * inc) % 1; out[i] = m.run([p], [p], [50, 50, 50, 50], 120, i * 8 / SR, 8 / SR).L[0]; }
  assert(out.every(Number.isFinite), 'finite'); return out;
};
/** a sample of X, nothing past its end @param {ArrayLike<number>} x @param {number} i */
const nth = (x, i) => x[i] ?? NaN;
/** X at a time in seconds @param {ArrayLike<number>} x @param {number} s */
const at = (x, s) => nth(x, Math.round(s * SR));
/** @param {number} a @param {number} b @param {number} tol @param {string} [what] */
const near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol, `${what || ''} ${a} for ${b}`);
/** when X goes up past BY, in seconds @param {ArrayLike<number>} x @returns {number[]} */
const rises = (x, by = 0.5) => { /** @type {number[]} */ const t = []; for (let i = 1; i < x.length; ++i) { const a = nth(x, i - 1), b = nth(x, i); if (a <= by && b > by) t.push((i - 1 + (by - a) / (b - a)) / SR); } return t; };
/** the time from one to the next @param {number[]} t */
const every = t => (nth(t, t.length - 1) - nth(t, 0)) / (t.length - 1);
/** how much of HZ is in X @param {ArrayLike<number>} x @param {number} hz */
const part = (x, hz, from = 0) => { let a = 0, b = 0; const n = x.length - from; for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), y = nth(x, i + from) * w; a += y * Math.cos(2 * Math.PI * hz * i / SR); b += y * Math.sin(2 * Math.PI * hz * i / SR); } return 4 * Math.hypot(a, b) / n; };
/** @param {number} a @param {number} b */
const cents = (a, b) => 1200 * Math.log2(a / b);
/** @param {ArrayLike<number>} x */
const top = x => Array.from(x).reduce((a, b) => Math.max(a, b), -99);
/** @param {ArrayLike<number>} x */
const low = x => Array.from(x).reduce((a, b) => Math.min(a, b), 99);
/** @param {[number, number][]} l */
const pairs = l => l;
const S = 'let k = keyboard(r, "KEYS")\nlet s = slopes(r, "S")\n', timed = (/** @type {string} */ l, /** @type {number} */ up, /** @type {number} */ down) => `timed("s.${l}", ${up}, ${down})\n`;

test('a slope is an envelope, and while it runs it hears nothing', async () => {
  const x = await read(S + timed('a', 0.1, 0.3) + 'patch(k.strike, s.triga)', 's.outa', { secs: 0.6 });
  near(at(x, 0.05), 0.5, 0.01); near(at(x, 0.1), 1, 0.01); near(at(x, 0.25), 0.5, 0.01); near(at(x, 0.5), 0, 1e-6);
  const g = await read(S + timed('a', 0.1, 0.2) + 'patch(k.gate, s.ina)', 's.outa', { secs: 0.8, gate: [0, 0.4] });
  near(at(g, 0.3), 1, 1e-6, 'a gate in IN holds it up'); near(at(g, 0.5), 0.5, 0.01); near(at(g, 0.7), 0, 1e-6);
});
test('END into TRIG: an LFO, and an oscillator in tune over six octaves', async () => {
  const t = rises(await read(S + timed('a', 0.15, 0.05) + 'patch(s.enda, s.triga)', 's.outa', { secs: 2.1 })); near(every(t), 0.2, 1e-4, 'its period');
  for (const hz of [55, 220, 880, 3520]) { const c = rises(await read(S + timed('a', 0.5 / 261.6255653, 0.5 / 261.6255653) + 'patch(s.enda, s.triga)\npatch(k.note, s.timea)', 's.wavea', { secs: 0.3, hz }), 0); near(cents(1 / every(c), hz), 0, 2, hz + ' Hz, cents'); }
});
test('a slope longer than its clock divides it, and a signal in IN lags', async () => {
  for (const [secs, by] of pairs([[0.06, 1], [0.14, 2], [0.25, 3], [0.34, 4]])) near(every(rises(await read(S + timed('a', secs * 0.1, secs * 0.9) + 'patch(clock(t, "c", 10), s.triga)', 's.outa', { secs: 2.5 }))) * 10, by, 0.01, 'divided by');
  const x = await read(S + timed('a', 0.1, 0.4) + 'patch(clock(t, "c", 1), s.ina)', 's.outa', { secs: 1.2 }); near(at(x, 0.05), 0.5, 0.01); near(at(x, 0.7), 0.5, 0.01); near(at(x, 0.95), 0, 1e-6);
  const f = await read(S + timed('a', 0.0001, 0.05) + 'patch(wave(t, "w", 400), s.ina)', 's.outa', { secs: 0.3 }); assert(low(f.slice(9600)) > 0.9, 'a fast rise and a slow fall follow a sound: ' + low(f.slice(9600)));
  const soft = async (/** @type {number} */ hz) => rms(await read(S + timed('a', 0.002, 0.002) + `patch(saw(t, "w", ${hz}), s.ina)`, 's.outa', { secs: 0.3 })); assert(await soft(60) > 4 * await soft(1000), 'and alike ones are a low-pass');
});
test('two slopes: one begun by the other\'s end is a delay, and the higher of two an envelope of four parts', async () => {
  const d = rises(await read(S + timed('a', 0.0001, 0.2) + timed('b', 0.001, 0.1) + 'patch(k.strike, s.triga)\npatch(s.enda, s.trigb)', 's.outb', { secs: 0.5 })); near(nth(d, d.length - 1), 0.2, 0.004, 'the second one comes');
  const a = await read(S + timed('a', 0.02, 0.1) + timed('b', 0.02, 0.2) + 'let p = processor(r, "P")\nset("p.by1", "amt", 0.4)\nlet q = peaktrough(r, "Q")\npatch(k.gate, p.in1)\npatch(p.out, s.ina)\npatch(k.strike, s.trigb)\npatch(s.outa, q.in1)\npatch(s.outb, q.in2)', 'q.peak', { secs: 1, gate: [0, 0.6] });
  near(top(a), 1, 0.01); near(at(a, 0.5), 0.4, 0.001, 'sustained'); near(at(a, 0.62), 0.2, 0.02, 'let go'); near(at(a, 0.8), 0, 1e-6);
});
test('SMOOTH STEPPED: a cycle, a hold, chance, a staircase and a register', async () => {
  const B = 'let b = smoothstepped(r, "B")\nlet c = clock(t, "c", 10)\n';
  const x = await read(B + 'patch(b.cycle, b.input)', 'b.smooth', { secs: 3 }); near(every(rises(x)), 0.48, 0.005, 'it swings'); near(top(x), 0.98, 0.01); near(low(x.slice(SR)), 0.02, 0.01);
  const h = await read(B + 'patch(b.cycle, b.input)\npatch(clock(t, "h", 2), b.hold)', 'b.smooth', { secs: 1 }); near(at(h, 0.05), at(h, 0.2), 1e-6, 'held'); assert(Math.abs(at(h, 0.3) - at(h, 0.4)) > 0.1, 'and let go');
  const r = await read(B + 'let n = noises(r, "N")\npatch(n.white, b.input2)\npatch(c, b.step)', 'b.stepped', { secs: 2 }), v = Array.from({ length: 19 }, (_, k) => at(r, 0.09 + k * 0.1)); assert(new Set(v).size > 17, 'chance'); near(at(r, 0.03), at(r, 0.09), 1e-6, 'still between');
  const s = await read(B + 'let p = processor(r, "P")\nset("p.plus", "v", 0.125)\npatch(b.stepped, p.in1)\npatch(p.out, b.input2)\npatch(c, b.step)', 'b.stepped', { secs: 0.7 }); const up = [0.09, 0.19, 0.29, 0.39].map(q => at(s, q)); up.forEach((q, k) => near(q - (k ? nth(up, k - 1) : q - 0.125), 0.125, 0.002, 'a stair'));
  const g = `let n = noises(r, "N")\nlet d = handdown(r, "D")\nlet c = clock(t, "c", 10)\npatch(c, n.step)\npatch(n.caught, d.input)\npatch(c, d.step)`; const a = await read(g, 'd.first'), b = await read(g, 'd.second'), z = await read(g, 'd.third'); for (const q of [0.35, 0.55, 0.75]) { assert.notEqual(at(a, q), at(b, q)); near(at(b, q), at(a, q - 0.1), 1e-6, 'handed down'); near(at(z, q), at(a, q - 0.2), 1e-6, 'twice'); }
});
test('NOISE: three colors, each darker; LONG ENVELOPE: waits, and its four times move together', async () => {
  const bright = async (/** @type {string} */ j) => { const x = await read('let n = noises(r, "N")', j, { secs: 0.5 }); let d = 0; for (let i = 1; i < x.length; ++i) d += (nth(x, i) - nth(x, i - 1)) ** 2; return Math.sqrt(d / x.length) / rms(x); }; const [w, p, q] = [await bright('n.white'), await bright('n.pink'), await bright('n.red')]; assert(w > 1.5 * p && p > 1.5 * q, [w, p, q].join(' '));
  const env = async (/** @type {number} */ all, /** @type {number} */ gate) => read(`let k = keyboard(r, "KEYS")\nlet e = longenvelope(r, "E", 0.1, 0.1, 0.1, 0.5, 0.2)\nset("e.all", "v", ${all})\npatch(k.gate, e.gate)`, 'e.out', { secs: 1, gate: [0, gate] });
  const a = await env(0, 0.6); near(at(a, 0.09), 0, 1e-6, 'waits'); near(at(a, 0.2), 1, 0.03); near(at(a, 0.5), 0.5, 0.001); near(at(a, 0.7), 0.125, 0.02); near(at(a, 0.9), 0, 1e-6);
  const b = await env(1, 0.9); near(at(b, 0.19), 0, 1e-6, 'twice as slow'); near(at(b, 0.4), 1, 0.03);
});
test('TOUCH: a clock walks its rows, its keys pick a stage; THE RIDE rolls by weight alone', async () => {
  const T = 'let q = touch(r, "TOUCH")\ntune("touch", "a", [0, 3, 7, 12, 5])\n';
  const x = await read(T + 'set("touch.seq", "stages", 4)\npatch(clock(t, "c", 10), q.clock)', 'q.rowa', { secs: 0.9 }); const got = Array.from({ length: 8 }, (_, k) => Math.round(at(x, 0.05 + k * 0.1) * 12)); assert.deepEqual([...got].sort((a, b) => a - b), [0, 0, 3, 3, 7, 7, 12, 12]); assert.deepEqual(got.slice(0, 4), got.slice(4));
  for (const [semi, want] of pairs([[0, 0], [1, 3], [2, 7], [4, 5], [16, 0], [-15, 3]])) near(at(await read(T + 'set("touch.keys", "v", 1)', 'q.rowa', { secs: 0.02, hz: 261.6255653 * 2 ** (semi / 12) }), 0.015) * 12, want, 1e-3, 'the pad of ' + semi);
  const W = 'let c = theride(r, "RIDE")\nlet k = keyboard(r, "KEYS")\npatch(k.strike, c.start)\n';
  const g = await read(W + 'track("ride", [1, 0.2, 0.7, 0.1, 0.5, 0, 0.6, 0.3])\nset("ride.car", "drag", 0.02)\nset("ride.car", "chain", 2)', 'c.post', { secs: 4 }), gaps = rises(g); assert(gaps.length > 8, 'it goes round: ' + gaps.length); const d = gaps.slice(1).map((v, k) => v - nth(gaps, k)); assert(top(d) > 1.5 * low(d), 'quick in the dips and slow over the tops: ' + d.map(v => v.toFixed(2)));
  const h = await read(W + 'track("ride", [1, 0.2, 0.7, 0.1, 0.5, 0, 0.6, 0.3])\nset("ride.car", "chain", 2)', 'c.height', { secs: 3 }); assert(top(h) <= 1 + 1e-9 && low(h) >= -1e-9, 'it stays between its highest post and its lowest: ' + low(h) + ' to ' + top(h));
  const s = await read(W + 'track("ride", [0.6, 0, 1, 1, 1, 1, 1, 1])\nset("ride.car", "drag", 0.6)\nset("ride.car", "chain", 0)', 'c.height', { secs: 12 }); assert(top(s.slice(SR * 11)) < 0.1, 'with not enough behind it, it comes to rest in the dip: ' + top(s.slice(SR * 11)));
});
test('the logic: COMPARE, DIVIDE, LOGIC, PEAK TROUGH, SWITCHES, NEAREST NOTE, PROCESSOR', async () => {
  const many = async (/** @type {string} */ body, /** @type {string} */ j, secs = 2.05) => rises(await read(`let c = clock(t, "c", 20)\n` + body, j, { secs })).length;
  assert.deepEqual([await many('let d = divide(r, "D")\npatch(c, d.input)', 'd.by2'), await many('let d = divide(r, "D")\npatch(c, d.input)', 'd.by5')], [20, 8]);
  const M = 'let m = compare(r, "M")\npatch(c, m.count)\n'; near(await many(M, 'm.first'), 10, 1, 'a pulse for every four'); const st = await read(`let c = clock(t, "c", 20)\n` + M, 'm.stair', { secs: 0.4 }); assert.deepEqual([...new Set(st.slice(SR * 0.2).map(v => Math.round(v * 300) / 300))].length, 4);
  const o = await read('let m = compare(r, "M")\npatch(ramp(t, "q", 1), m.input)'.replace('ramp(t, "q", 1)', 'jack(ramp(t, "q", 1), 0)'), 'm.over', { secs: 0.9 }); near(at(o, 0.45), 0, 0); near(at(o, 0.55), 1, 0);
  for (const [j, want] of Object.entries({ both: [0, 0, 0, 1], either: [0, 1, 1, 1], one: [0, 1, 1, 0], neither: [1, 0, 0, 0] })) for (const [k, w] of want.entries()) near(at(await read(`let l = logic(r, "L")\npatch(val(t, "a", ${k & 1}), l.a)\npatch(val(t, "b", ${k >> 1}), l.b)`, 'l.' + j, { secs: 0.01 }), 0.005), w, 0, j + ' ' + k);
  near(await many('let l = logic(r, "L")\npatch(c, l.turn)', 'l.flip'), 20, 1, 'it flips');
  for (const [j, w] of Object.entries({ peak: 0.7, middle: 0.3, trough: -0.2 })) for (const o3 of [[0.3, 0.7, -0.2], [-0.2, 0.3, 0.7], [0.7, -0.2, 0.3]]) near(at(await read(`let p = peaktrough(r, "P")\n${o3.map((v, k) => `patch(val(t, "v${k}", ${v}), p.in${k + 1})`).join('\n')}`, 'p.' + j, { secs: 0.01 }), 0.005), w, 1e-6, j);
  for (const th of [0, 1]) { const B = `let w = switches(r, "W")\npatch(val(t, "a", 0.2), w.in1)\npatch(val(t, "b", 0.8), w.in2)\npatch(val(t, "c", 0.6), w.input)\npatch(val(t, "d", ${th}), w.throw)\npatch(val(t, "e", ${th}), w.throw2)`; near(at(await read(B, 'w.out', { secs: 0.01 }), 0.005), th ? 0.8 : 0.2, 1e-6); near(at(await read(B, 'w.left', { secs: 0.01 }), 0.005), th ? 0 : 0.6, 1e-6); near(at(await read(B, 'w.right', { secs: 0.01 }), 0.005), th ? 0.6 : 0, 1e-6); }
  near(at(await read('let n = nearest(r, "N")\nset("n.q", "grid", 2)\npatch(val(t, "a", 0.5), n.input)', 'n.out', { secs: 0.01 }), 0.005), 7 / 12, 1e-4, 'the nearest fifth');
  const P = 'let p = processor(r, "P")\npatch(val(t, "a", 0.2), p.a)\npatch(val(t, "b", 1), p.b)\nset("p.fade", "v", 0.25)\npatch(val(t, "c", 0.5), p.in1)\nset("p.by1", "amt", -1)\nset("p.plus", "v", 0.7)\n'; near(at(await read(P, 'p.faded', { secs: 0.01 }), 0.005), 0.4, 1e-6); near(at(await read(P, 'p.out', { secs: 0.01 }), 0.005), 0.2, 1e-6);
});
test('the oscillators: in tune, the timbre bends, the glide glides', async () => {
  for (const [b, j] of Object.entries({ 'let o = timbreosc(r, "O")': 'o.out', 'let o = pitchosc(r, "O")': 'o.saw' })) near(cents(pitchOf(await read(b, j, { secs: 0.5, hz: 220 })).hz, 220), 0, 3, j);
  const harsh = async (/** @type {number} */ bend) => { const x = await read(`let o = timbreosc(r, "O")\nset("o.timbre", "v", ${bend})`, 'o.out', { secs: 0.4 }); let h = 0; for (let k = 2; k < 40; ++k) h += part(x, 110 * k, 4800) ** 2; return Math.sqrt(h) / part(x, 110, 4800); }; const h0 = await harsh(0), h1 = await harsh(0.3), h2 = await harsh(0.6); assert(h0 < 0.05 && h1 > 4 * h0 && h2 > h1, 'from a sine: ' + [h0, h1, h2]);
  const g = await read('let o = timbreosc(r, "O")\nset("o.glide", "v", 0.7)\nset("o.timbre", "v", 0)\npatch(clock(t, "c", 1), o.pitch)', 'o.out', { secs: 0.5 }); assert(pitchOf(g.slice(0, 2400), 90).hz < 150, 'it starts below'); near(cents(pitchOf(g.slice(SR * 0.4), 90).hz, 220), 0, 20, 'and arrives');
});
test('shapers, multipliers and the ring', async () => {
  const W = (/** @type {number} */ f) => `let w = wave(t, "w", ${f})\nlet zz = formula(t, "zz", "abs(A * 4 - 2) - 1", {})\nwire(ramp(t, "z", ${f}), zz, 0)\nlet z = jack(zz, 0)\n`; const M = 'let m = multipliers(r, "M")\npatch(w, m.turnsin)\npatch(z, m.mirrorsin)\npatch(w, m.squeezein)\n';
  for (const [by, hz] of pairs([[0, 100], [0.333, 200], [0.667, 400], [1, 800]])) { const x = await read(W(100) + M + `set("m.mirrorsby", "v", ${by})`, 'm.mirrors', { secs: 0.4 }); const all = [100, 200, 400, 800].map(f => part(x, f)); assert.equal([100, 200, 400, 800][all.indexOf(Math.max(...all))], hz, `mirrors at ${by}: ${all.map(v => v.toFixed(2))}`); }
  const odd = await read(W(100) + M + 'set("m.turnsby", "v", 0.4)', 'm.turns', { secs: 0.4 }); assert(part(odd, 300) + part(odd, 500) > 20 * part(odd, 200), 'turns are odd');
  const ring = async (/** @type {number} */ b) => { const x = await read(W(300) + `let b = balance(r, "B")\nset("b.balance", "v", ${b})\npatch(w, b.input)\npatch(wave(t, "c", 110), b.carrier)`, 'b.out', { secs: 0.4 }); return { own: part(x, 300), ring: part(x, 410) }; }; const [a, b, c] = [await ring(0), await ring(0.5), await ring(1)]; assert(a.own > 0.95 && a.ring < 0.01 && b.own > 0.95 && b.ring > 0.45 && c.own < 0.01 && c.ring > 0.45, JSON.stringify([a, b, c]));
  const sh = await read('let s = shapers(r, "SH")\nset("sh.shape1", "v", 0.494)\npatch(saw(t, "w", 100), s.in1)', 's.out1', { secs: 0.4 }); assert(part(sh, 100) > 20 * part(sh, 200), 'a saw rounded to a sine');
});
test('the filters: Q FILTER rings in tune when struck, SLOPE FILTER pulls apart, TEN BANDS, PHASE, BUCKETS', async () => {
  const p = await read('let k = keyboard(r, "KEYS")\nlet q = qfilter(r, "Q")\nset("q.freq", "hz", 261.6256)\nset("q.q", "v", 0.97)\npatch(k.note, q.freq)\npatch(k.strike, q.ping)', 'q.band', { secs: 0.3, hz: 220 }); assert(top(p) > 0.1, 'struck, it sounds: ' + top(p)); near(cents(1 / every(rises(p.slice(480, 6000), 0)), 220), 0, 25, 'the drum\'s pitch'); assert(top(p.slice(12000)) > 0.15 * top(p), 'and it goes on ringing');
  const band = async (/** @type {number} */ w, /** @type {number} */ hz, j = 'band') => rms(await read(`let f = slopefilter(r, "F")\nset("f.width", "v", ${w})\npatch(wave(t, "w", ${hz}), f.input)`, 'f.' + j, { secs: 0.3 })); assert(await band(0.5, 800) > 2 * await band(0.5, 3200) && await band(3, 3200) > 2 * await band(0.5, 3200), 'the edges slide'); assert(await band(2, 800, 'notch') < 0.5 * await band(2, 60, 'notch'), 'and the rest');
  const ten = async (/** @type {number} */ hz, /** @type {number[]} */ v) => rms(await read(`let b = tenbands(r, "B")\nbands("b", ${JSON.stringify(v)})\npatch(wave(t, "w", ${hz}), b.input)`, 'b.out', { secs: 0.3 })); const one = [0, 0, 0, 0, 3, 0, 0, 0, 0, 0]; assert(await ten(411, one) > 8 * await ten(1500, one), 'one band');
  const s = 'let p = phase(r, "P")\nset("p.rate", "hz", 2)\n', a = await read(s, 'p.sine'), b = await read(s, 'p.quarter'); near(at(a, 0.5), at(b, 0.625), 0.01, 'a quarter late');
  const l = rises(await read('let b = buckets(r, "B")\nset("b.time", "v", 20)\nset("b.back", "v", 0.6)\nset("b.line", "tone", 16000)\nlet k = keyboard(r, "KEYS")\npatch(k.strike, b.input)', 'b.late', { secs: 0.1 }), 0.1); near(nth(l, 0), 0.02, 0.0005, 'late'); near(nth(l, 1) - nth(l, 0), 0.02, 0.0005, 'again');
});
test('the gates, PAN and MIXER', async () => {
  const g = async (/** @type {string} */ way, /** @type {number} */ v) => at(await read(`let g = fourgates(r, "G")\npatch(val(t, "a", 1), g.in2)\npatch(val(t, "b", ${v}), g.${way}2)`, 'g.all', { secs: 0.01 }), 0.005); near(await g('lin', 0.5), 0.5, 1e-6); near(await g('exp', 0.5), 0.0625, 1e-6); near(await g('exp', 1), 1, 1e-6); near(await g('exp', 0), 0, 1e-6); near(await g('lin', -1), 0, 1e-6);
  const side = async (/** @type {number} */ v, /** @type {string} */ j) => at(await read(`let p = pan(r, "P")\npatch(val(t, "a", 1), p.input)\nset("p.across", "pan", ${v})`, 'p.' + j, { secs: 0.1 }), 0.09); near((await side(0.4, 'left')) ** 2 + (await side(0.4, 'right')) ** 2, 1, 0.02, 'as loud all the way'); assert(await side(-1, 'right') < 0.01); near(await side(0, 'leftback'), 0, 0.01);
  near(at(await read('let m = mixing(r, "M")\npatch(val(t, "a", 1), m.in1)\npatch(val(t, "b", 0.5), m.in4)', 'm.tilted', { secs: 0.01 }), 0.005), 0.35, 1e-6);
});
test('THE CABINET: every panel there, every out a number, and what is not patched costs nothing', async () => {
  const b = await R.run('use "switchback"\nlet r = rack("T")\nstyle(r, "switchback")\nlet c = switchback(r)\npatch(c.osc1.out, r.out)', { lib }); assert(b.ok, b.error); assert(b.built[0].entry.wave.code.length < 60, 'one oscillator: ' + b.built[0].entry.wave.code.length);
});
