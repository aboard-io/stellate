// A rack keeps time at every sample rate. What a program holds in samples is written for 48 kHz, with a list of which numbers those
// are (`timed`, ui/os/core/micro.js), and a machine reads each at the real rate as it loads. Here each timed module is played through
// the whole engine at 44.1, 48 and 96 kHz and must do the same thing in the same seconds; the core and the engine must be the same to
// the bit at each; and at 48 kHz the list must change nothing.
//   node --test tests/rack-rates.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { Doc, M, MC, R, engine, init, lib } from './hosts-kit.mjs';

const RATES = [44100, 48000, 96000], KEY = 69;
const HEAD = `use "switchback"
track.select track=1
let r = rack("T")
let t = module(r, "TEST")
def made(t, k, kind, set_)
  let n = node(t, k, kind, {}, {}, {})
  for p in keys(set_)
    set(n, p, set_[p])
  end
  return n
end
def fixed_at(t, k, v)
  return made(t, k, "NUMBER", {v: v})
end
def ramp(t, k, f)
  let n = node(t, k, "RAMP", {}, {}, {})
  wire(made(t, k + "h", "HERTZ", {hz: f}), n, 0)
  return n
end
def pulse(t, k, f)
  let p = formula(t, k, "min(1, max(0, (0.5 - A) * 1000000))", {})
  wire(ramp(t, k + "r", f), p, 0)
  return p
end
`;
/** the design BODY makes @param {string} body */
const built = async body => { await init(2); const b = await R.run(HEAD + body + '\nplay(r, 300)\n', { lib }); assert(b.ok, `line ${b.line}: ${b.error}`); assert(!b.built[0].entry.error, b.built[0].entry.error); return b.built[0]; };
/** SECS of it through the engine at RATE, from a fifth of a second into a held A @param {string} body @param {number} rate @param {number} [secs] */
const heard = async (body, rate, secs = 1) => {
  const made = await built(body); Doc.dispatch(R.mountOps(M.song, 1, made), { label: 'x' });
  const e = await engine(M.song, true, 128, false, rate); e.midi(0x91, KEY, 100);
  return e.play(secs + 0.2).subarray(Math.round(rate * 0.2));
};
/** how often it goes up through its middle, a second @param {Float32Array} x @param {number} rate */
const turns = (x, rate) => {
  const mid = x.reduce((a, v) => a + v, 0) / x.length, band = Math.sqrt(x.reduce((a, v) => a + (v - mid) ** 2, 0) / x.length) * 0.1; let on = true, n = 0, first = 0, last = 0;
  x.forEach((v, i) => { if (on && v < mid - band) on = false; else if (!on && v > mid + band) { on = true; if (!n) first = i; last = i; ++n; } });
  return n > 1 ? (n - 1) * rate / (last - first) : 0;
};
/** @type {[string, string, number, number?][]} each, how often it should turn, and how many whole samples a turn may be long by (FUNC's two legs each end on a sample, at 48 kHz too) */
const PITCHED = [
  ['HERTZ at 500', 'let f = formula(t, "f", "A * 2 - 1", {})\nwire(ramp(t, "n", 500), f, 0)\npatch(jack(f, 0), r.out)', 500],
  ['a SLOPE of 1 ms and 1 ms that sets itself off', 'let s = slopes(r, "TWO")\nset("two.a", "rise", 0.001)\nset("two.a", "fall", 0.001)\npatch(s.enda, s.triga)\npatch(s.outa, r.out)', 500],
  ['the same with the key in TIME', 'let k = keyboard(r, "KEYS")\nlet s = slopes(r, "TWO")\nset("two.a", "rise", 0.001)\nset("two.a", "fall", 0.001)\npatch(k.note, s.timea)\npatch(s.enda, s.triga)\npatch(s.outa, r.out)', 500 * 440 / 261.6255653],
  ['FUNC of 1 ms and 1 ms, cycling', 'let f = made(t, "f", "FUNC", {mode: 1, rise: 0.001, fall: 0.001})\npatch(jack(f, 0), r.out)', 500, 2],
  ['FUNC, its times cabled', 'let f = made(t, "f", "FUNC", {mode: 1})\nwire(fixed_at(t, "a", 0.001), f, 1)\nwire(fixed_at(t, "b", 0.001), f, 2)\npatch(jack(f, 0), r.out)', 500, 2],
  // (a flat track, pushed, its brake half on: 16 x gravity x push against 480 x a quarter a second, eight posts a lap)
  ['RIDE, held by its brake', 'let c = made(t, "c", "RIDE", {gravity: 15, drag: 0, chain: 0, h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0, h7: 0, h8: 0})\nwire(fixed_at(t, "p", 200), c, 0)\nwire(fixed_at(t, "b", 0.5), c, 1)\nlet o = formula(t, "o", "sine(A / 8)", {})\ndesign.wire from=c out=3 to=o in=0\npatch(jack(o, 0), r.out)', 16 * 15 * 200 / 120 / 8],
];
for (const [name, body, want, late = 0] of PITCHED) test(name + ': the same at 44.1, 48 and 96 kHz', async () => {
  for (const rate of RATES) { const hz = turns(await heard(body, rate), rate); assert(hz < want * 1.004 && rate / hz < rate / want * 1.004 + late, `${rate}: ${hz.toFixed(1)} Hz for ${want.toFixed(1)}`); }
});

const SHAPED = {
  SLOPE: 'let n = made(t, "n", "SLOPE", {rise: 0.01, fall: 0.03})\nwire(pulse(t, "p", 10), n, 0)',
  SLEW: 'let n = made(t, "n", "SLEW", {up: 0.02, down: 0.04})\nwire(pulse(t, "p", 10), n, 0)',
  'SLEW cabled': 'let n = made(t, "n", "SLEW", {})\nwire(pulse(t, "p", 10), n, 0)\nwire(fixed_at(t, "a", 0.02), n, 1)\nwire(fixed_at(t, "b", 0.04), n, 2)',
  SMOOTH: 'let n = made(t, "n", "SMOOTH", {ms: 15})\nwire(pulse(t, "p", 10), n, 0)',
  FOLLOW: 'let n = made(t, "n", "FOLLOW", {ms: 15})\nwire(pulse(t, "p", 10), n, 0)',
  FUNC: 'let n = made(t, "n", "FUNC", {rise: 0.01, fall: 0.05, shape: 0.3})\nwire(pulse(t, "p", 10), n, 0)',
  LPG: 'let n = made(t, "n", "LPG", {mode: 1, attack: 3, fall: 60})\nwire(fixed_at(t, "one", 1), n, 0)\nwire(pulse(t, "p", 10), n, 1)',
  RIDE: 'let n = made(t, "n", "RIDE", {gravity: 2, drag: 0.5, chain: 3})\nwire(fixed_at(t, "b", 0.1), n, 1)\nwire(pulse(t, "p", 5), n, 2)',
  'a low-pass': 'let n = node(t, "n", "LOWPASS", {}, {}, {})\nwire(pulse(t, "p", 10), n, 0)\nwire(made(t, "hz", "HERTZ", {hz: 30}), n, 1)',
  'a ladder': 'let n = node(t, "n", "LADDER", {}, {}, {})\nwire(pulse(t, "p", 10), n, 0)\nwire(made(t, "hz", "HERTZ", {hz: 30}), n, 1)',
  RING: 'let n = made(t, "n", "RING", {fb: 0.8, tone: 2000})\nwire(pulse(t, "p", 10), n, 0)\nwire(made(t, "hz", "HERTZ", {hz: 60}), n, 1)',
  'RING at its longest': 'let n = made(t, "n", "RING", {fb: 0.5, tone: 8000})\nwire(pulse(t, "p", 5), n, 0)\nwire(made(t, "hz", "HERTZ", {hz: 12.2}), n, 1)',
  CHASE: 'let n = made(t, "n", "CHASE", {lag: 20})\nwire(pulse(t, "p", 30), n, 0)\nwire(made(t, "hz", "HERTZ", {hz: 25}), n, 1)',
  DRIFT: 'let n = made(t, "n", "DRIFT", {rate: 20, depth: 1})',
  'DRIFT, the old one': 'let n = made(t, "n", "DRIFT", {mode: 1, depth: 1})',
};
const core = (/** @type {Parameters<typeof MC.machine>[0]} */ wave, /** @type {number} */ rate, secs = 0.5, hz = 110) => {
  const m = MC.machine(wave, rate / hz, { hz: rate, note: 45 }), n = Math.round(secs * rate), x = new Float32Array(n);
  for (let i = 0; i < n; ++i) { const p = (i * hz / rate) % 1; x[i] = m.run([p], [p], [50, 50, 50, 50], 120, 0, 0).L[0]; }
  return x;
};
test('each of the others: the same shape in the same seconds, and the core and the engine the same to the bit', async () => {
  const e = await engine(M.song, false);
  for (const [name, body] of Object.entries(SHAPED)) {
    const { entry } = await built(body + '\npatch(jack(n, 0), r.out)'), wave = entry.wave;
    assert(wave.timed?.length || name === 'DRIFT, the old one', name + ' names its times');
    const at = RATES.map(rate => core(wave, rate)), mid = at[1] || [];
    RATES.forEach((rate, k) => { // (a hundred places, off the edges by more than a sample; CHASE meets each edge it hears a sample or less late, and moves by it)
      let far = 0, span = 0; for (let i = 3; i < 100; ++i) { const s = (i * 0.005 + 0.0013), y = (at[k] || [])[Math.round(s * rate)] ?? NaN, z = mid[Math.round(s * 48000)] ?? NaN; assert(Number.isFinite(y)); span = Math.max(span, Math.abs(z)); far += Math.abs(y - z) / 97; }
      assert(span > 0.01, name + ' is heard'); assert(far < span * (name === 'CHASE' ? 0.05 : 0.02), `${name} at ${rate}: ${(far / span * 100).toFixed(2)}% off 48 kHz`);
    });
    for (const rate of RATES) {
      const n = 3000, L = Array.from({ length: n }, (_, i) => (i * 110 / rate) % 1), a = MC.machine(wave, rate / 110, { hz: rate }).run(L, L, [50, 50, 50, 50]);
      const b = e.call('microRun', wave, L, L, [50, 50, 50, 50], rate / 110, null, null, null, null, null, null, null, null, null, rate), i = a.L.findIndex((/** @type {number} */ x, /** @type {number} */ j) => x !== Math.fround(b[0][j]));
      // (a biquad is designed with each one's own sine and cosine: near, not the same)
      if (name === 'a low-pass') assert(a.L.every((/** @type {number} */ x, /** @type {number} */ j) => Math.abs(x - b[0][j]) < 1e-5), name); else assert(i < 0, `${name} at ${rate}, sample ${i}: ${a.L[i]} and ${b[0][i]}`);
    }
    assert.equal(MC.atRate(wave, 48000), wave, 'nothing read anew at 48 kHz');
    const bare = { ...wave }; delete bare.timed; assert.deepEqual(core(wave, 48000, 0.1), core(bare, 48000, 0.1), name + ' at 48 kHz as without its list');
  }
});
test('a list that points outside its program is refused, by the core and the engine alike', async () => {
  const e = await engine(M.song, false), { entry } = await built('let n = made(t, "n", "SMOOTH", {ms: 15})\nwire(pulse(t, "p", 10), n, 0)\npatch(jack(n, 0), r.out)');
  /** @type {[number, number, number?][][]} */ const bad = [[[entry.wave.code.length, 1]], [[-300, 1]], [[-5, 1]], [[0, 5]], [[0, 4, 1]]];
  for (const timed of bad) { const p = { ...entry.wave, timed }; assert.equal(MC.verify(p).error, "A TIME'S PLACE"); assert.equal(e.call('microVerify', p).error, "A TIME'S PLACE"); }
});
test('a knob turned under a held note goes to its place at the real rate', async () => {
  const slope = (/** @type {number} */ secs) => `let s = slopes(r, "TWO")\nset("two.a", "rise", ${secs})\nset("two.a", "fall", ${secs})\npatch(s.enda, s.triga)\npatch(s.outa, r.out)`;
  for (const rate of RATES) {
    const to = await built(slope(0.002)), from = await built(slope(0.001));
    Doc.dispatch(R.mountOps(M.song, 1, from), { label: 'x' }); const e = await engine(M.song, true, 128, false, rate); e.midi(0x91, KEY, 100); e.play(0.4);
    Doc.dispatch(R.mountOps(M.song, 1, to), { label: 'x' }); e.call('setSong', JSON.stringify(M.song)); e.play(0.3);
    const hz = turns(e.play(0.6), rate); assert(Math.abs(hz / 250 - 1) < 0.006, `${rate}: ${hz.toFixed(1)} Hz for 250`);
  }
});
