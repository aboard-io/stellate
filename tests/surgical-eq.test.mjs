// node tests/surgical-eq.test.mjs
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import create from '../ui/s88engine.js';
import { M } from '../tools/make_fx_pictures.mjs';
import '../ui/kit/fx-shapes.js';

const type = 'SURGICAL EQ', S = globalThis.S88FxShapes;
const flat = M.insert({ type }).p;
const knobs = values => Object.assign(flat.slice(), values);
const hz = f => 100 * Math.log(f / 20) / Math.log(900);
const width = q => 100 * Math.log(q / .35) / Math.log(20 / .35);
const gain = db => 50 + db / .36;
const amplitude = x => 20 * Math.log10(x);
const wave = (n, fn) => Float32Array.from({ length: n }, (_, i) => fn(i));
const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);

for (let i = 0; i < 8; ++i) {
  const p = knobs({ [10 * i + 1]: 80, [80 + i]: 100 });
  const band = S.surgicalBand(p, i, 48000, 5);
  assert.equal(band.active, false);
  assert.equal(S.surgicalCurve([band], 0, 100, 48000)(1000), 0);
  p[80 + i] = 0;
  assert(S.surgicalBand(p, i, 48000).active);
}

for (const mix of [0, 35, 100]) {
  const trim = gain(-6);
  const expected = amplitude(1 + mix / 100 * (10 ** (-6 / 20) - 1));
  assert(Math.abs(S.surgicalCurve([], 0, mix, 48000, trim)(1000) - expected) < 1e-6);
}

// The checked-in wasm still stores both cuts and their slopes in one choice.
// Probe its watched row so the same measurements work after the next wasm build.
const movementStart = row => row.length === 91 ? 83 : 3 + flat.length;
function design(kind) {
  const shape = [0, 17, 33, 50, 50, 50, 67, 67, 67, 83, 100][kind];
  return { 3: shape, 92: kind >= 3 && kind <= 8 ? ((kind - 3) % 3) * 50 : 0 };
}

// The checked-in engine's cuts still use bilinear SVFs. Keep checking those
// measurements against that design until wasm is rebuilt.
function bilinearCut(kind, edge, rate, f) {
  const r = Math.tan(Math.PI * f / rate) / Math.tan(Math.PI * edge / rate);
  const count = 2 ** ((kind - 3) % 3);
  let x = .8, y = 0;
  for (let i = 0; i < count; ++i) {
    const a = 1 - r * r, b = 2 * r * Math.cos(Math.PI * (2 * i + 1) / (4 * count));
    const scale = (kind < 6 ? -r * r : 1) / (a * a + b * b);
    [x, y] = [(x * a + y * b) * scale, (y * a - x * b) * scale];
  }
  return amplitude(Math.hypot(.2 + x, y));
}

for (const rate of [44100, 48000]) for (const kind of [3, 4, 5, 6, 7, 8]) {
  const fc = kind < 6 ? 18000 : 12000;
  const p = knobs({ 0: hz(fc), ...design(kind) });
  const curve = S.surgicalCurve([S.surgicalBand(p, 0, rate)], 0, 100, rate);
  for (const f of [fc, kind < 6 ? 9000 : 18000]) {
    const ratio = kind < 6 ? fc / f : f / fc;
    const loss = 10 * Math.log10(1 + ratio ** (4 << ((kind - 3) % 3)));
    assert(Math.abs(curve(f) + loss) < .1, JSON.stringify({ rate, kind, f, loss, db: curve(f) }));
  }
}
const limited = S.surgicalBand(knobs({ 0: 100, 3: 50, 92: undefined }), 0, 32000);
assert.equal(limited.hz, 15680);
assert(limited.response(Math.PI).every(Number.isFinite));

// S88_SURGICAL_NATIVE points to a freshly built tests/surgical-eq.cpp.
// At half Mix the picture must agree in phase as well as magnitude.
if (process.env.S88_SURGICAL_NATIVE) {
  const rows = execFileSync(process.env.S88_SURGICAL_NATIVE, ['--curves'], { encoding: 'utf8' });
  let worst = 0;
  for (const line of rows.trim().split('\n')) {
    const [rate, kind, knob, f, actual] = line.split(' ').map(Number);
    const p = knobs({ 0: knob, ...design(kind) });
    const curve = S.surgicalCurve([S.surgicalBand(p, 0, rate)], 0, 50, rate);
    worst = Math.max(worst, Math.abs(actual - curve(f)));
  }
  console.log('Native cuts vs picture, worst dB', worst);
  assert(worst < .001);
}

async function open(rate) {
  const m = await create({ wasmBinary: readFileSync('ui/s88engine.wasm'), print() {}, printErr() {} });
  m._s88_init(rate, 128);
  const str = s => {
    const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n);
    m.stringToUTF8(s, p, n);
    return p;
  };
  function call(name, ...args) {
    const a = str(name), b = str(JSON.stringify(args));
    try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); }
    finally { m._free(a); m._free(b); }
  }
  const at = m._s88_stems(1) >> 2, stride = m._s88_stem_layout(3);
  function audio(l, r = l) {
    const x = wave(l.length * 2, i => (i % 2 ? r : l)[i >> 1]);
    const media = call('audioPut', 0, { name: 'Test', rate }, Buffer.from(x.buffer).toString('base64'));
    assert(media > 0);
    return { media, n: l.length };
  }
  function render(input, p, opts = {}) {
    const track = ({ media }, inserts, level) => ({
      mode: 4, level, pan: 0, patterns: [{ len: 16, notes: [] }], inserts,
      clips: [{ media, at: 0, lock: 0 }]
    });
    const first = track(input, p ? [{ type, p, on: 1, mix: 100, key: opts.key ? 1 : -1,
      ...opts.slot }] : [], 100);
    if (opts.eq) first.eq = opts.eq;
    if (opts.lanes) first.patterns[0].lanes = opts.lanes;
    const tracks = [first];
    if (opts.key) tracks.push(track(opts.key, [], 0));
    call('stop');
    call('allOff');
    m._s88_process(128);
    assert.equal(call('setSong', JSON.stringify({
      v: 4, bpm: 120, tracks, mix: { limiter: 0, consoleOn: 0, gain: 0 },
      scenes: [{ id: 'a', pats: tracks.map(() => 0) }], sections: [{ scene: 'a', bars: 32 }]
    })), true);
    call('transport', { mode: 'SONG' });
    call('locate', { bar: 0 });
    for (let i = 0; i < 48; i++) m._s88_process(128);
    call('play');
    const pair = [new Float32Array(input.n), new Float32Array(input.n)];
    const start = performance.now();
    for (let i = 0; i < input.n; i += 128) {
      opts.each?.(i);
      const n = Math.min(128, input.n - i);
      m._s88_process(n);
      for (let j = 0; j < 2; j++) {
        const a = at + stride * j;
        pair[j].set(m.HEAPF32.subarray(a, a + n), i);
      }
    }
    opts.time?.((performance.now() - start) * 1e6 / input.n);
    return pair;
  }
  return { audio, render, call, m };
}

// The analogue specification, independent of both implementations.
function ideal(x, q, db) {
  const g = 10 ** (db / 20), d = (1 - x * x) ** 2;
  return 10 * Math.log10((d + g * (x / q) ** 2) / (d + (x / q) ** 2 / g));
}
function magnitude(signal, f, rate) {
  const t = f * 2 * Math.PI / rate, c = Math.cos(t), s = Math.sin(t);
  let x = 0, y = 0;
  for (let j = signal.length - 1; j >= 0; --j) {
    const next = x * c - y * s + signal[j];
    y = y * c + x * s;
    x = next;
  }
  return Math.hypot(x, y);
}
for (const rate of [44100, 48000]) {
  const { audio, render, m: mForRate } = await open(rate);
  const input = audio(wave(16384, i => i === 1024 ? .2 : 0));
  let legacy;
  render(input, flat, { each(i) {
    if (!i) mForRate._s88_tap_watch(0, 0, 0, 2);
    if (i === 2048) {
      const row = JSON.parse(mForRate.UTF8ToString(mForRate._s88_status(0))).mix.insertNow[0];
      legacy = row.length === 91;
      assert(legacy || row.length === 3 + flat.length + 16);
      mForRate._s88_tap_stop_all();
    }
  } });
  const [dry] = render(input);
  assert(rms(dry) > .0001);
  let worst = 0, picture = 0;
  for (const f of [90, 500, 2400, 8000, 14000, 18000]) {
    for (const [q, db] of [[.35, -18], [.6, -18], [.8, -18], [1, 12], [3, -9], [20, 18]]) {
      if (q === 20 && f < 500) continue;
      const p = knobs([hz(f), gain(db), width(q)]);
      const [out] = render(input, p);
      const curve = S.surgicalCurve([S.surgicalBand(p, 0, rate)], 0, 100, rate);
      const probes = [f, f * .996, 16816,
        ...Array.from({ length: 91 }, (_, i) => 20 * 900 ** (i / 90))];
      for (const x of probes) {
        const actual = amplitude(magnitude(out, x, rate) / magnitude(dry, x, rate));
        const error = Math.abs(actual - ideal(x / f, q, db));
        worst = Math.max(worst, error);
        picture = Math.max(picture, Math.abs(actual - curve(x)));
        assert(error < .1, JSON.stringify({ rate, f, db, q, x, actual, error }));
      }
    }
  }
  for (let kind = 1; kind <= 10; ++kind) {
    const p = knobs({ 0: hz(3200), 1: gain(4), 2: width(.8), ...design(kind) });
    const engine = legacy ? Object.assign(p.slice(), { 3: kind * 10 }) : p;
    const [out] = render(input, engine, { slot: { mix: 80 } });
    const curve = S.surgicalCurve([S.surgicalBand(p, 0, rate)], 0, 80, rate);
    for (const f of [50, 750, 2000, 3200, 5000, 16000, 18000]) {
      const actual = amplitude(magnitude(out, f, rate) / magnitude(dry, f, rate));
      const expected = legacy && kind >= 3 && kind <= 8
        ? bilinearCut(kind, 3200 * 2 ** ((kind < 6 ? -4 : 4) / 12), rate, f) : curve(f);
      picture = Math.max(picture, Math.abs(actual - expected));
    }
  }
  const idealShelf = (f, fc, q, db, kind) => {
    const A = 10 ** (db / (kind === 10 ? 20 : 40)), k = 1 / Math.min(q, 1.5);
    const sA = Math.sqrt(A), x = f / fc, x2 = x * x;
    if (kind === 1) return 10 * Math.log10(((A * A - A * x2) ** 2 + (k * A * sA * x) ** 2)
      / ((1 - A * x2) ** 2 + (k * sA * x) ** 2));
    const v = kind === 10 ? 1 / A : 1;
    return 10 * Math.log10(v * v * ((1 - A * x2) ** 2 + (k * sA * x) ** 2)
      / ((1 - x2 / A) ** 2 + (k * x / sA) ** 2));
  };
  for (const [kind, fc, db] of [[1, 14000, 12], [2, 12000, -18], [2, 14000, 12], [10, 10000, 12]]) {
    const p = knobs({ 0: hz(fc), 1: gain(db), 2: width(.7071), ...design(kind) });
    const [out] = render(input, legacy ? Object.assign(p.slice(), { 3: kind * 10 }) : p);
    const curve = S.surgicalCurve([S.surgicalBand(p, 0, rate)], 0, 100, rate);
    for (const f of [100, 1000, 5000, 10000, 14000, 18000]) {
      const actual = amplitude(magnitude(out, f, rate) / magnitude(dry, f, rate));
      const err = Math.abs(actual - idealShelf(f, fc, .7071, db, kind));
      assert(err < .1, JSON.stringify({ rate, kind, fc, db, f, actual, err }));
      picture = Math.max(picture, Math.abs(actual - curve(f)));
    }
  }
  assert(picture < .1, String(picture));
  console.log(rate, 'Hz worst dB', { analogue: worst, picture });
}

for (const rate of [96000, 192000]) {
  const { audio, render } = await open(rate);
  const impulse = audio(wave(32768, i => i === 1024 ? .05 : 0));
  const [dry] = render(impulse);
  const [out] = render(impulse, knobs([100, gain(12), width(20)]));
  const db = amplitude(magnitude(out, 18000, rate) / magnitude(dry, 18000, rate));
  assert(Math.abs(db - 12) < .1, rate + ' Hz peak ' + db);
}

const rate = 48000, { audio, render, call, m } = await open(rate);
const tone = (f, n = rate) => wave(n, j => .12 * Math.sin(2 * Math.PI * f * j / rate));
const mid = tone(1000), side = tone(3000), stereo = audio(
  mid.map((v, i) => v + side[i]), mid.map((v, i) => v - side[i]));
const dry = render(stereo);
const bell = knobs({ 70: hz(1000), 71: gain(-12), 72: width(2), 74: 25 });
for (const pair of [render(stereo, flat), render(stereo, bell, { slot: { on: 0 } })])
  assert.deepEqual(pair, dry);
for (const ch of [25, 50, 75, 100]) {
  const get = (pair, i) => ch < 75 ? pair[0][i] + (ch === 25 ? -1 : 1) * pair[1][i]
    : pair[ch === 75 ? 1 : 0][i];
  const wet = render(stereo, Object.assign(bell.slice(), { 74: ch, 70: hz(ch === 50 ? 3000 : 1000) }));
  const leak = rms(wave(rate, i => get(wet, i) - get(dry, i)));
  assert(leak < 1e-7 && wet.some((x, j) => rms(x.map((v, i) => v - dry[j][i])) > .01));
  console.log('Untouched component', ch, 'rms error', leak);
}
const voice = audio(mid), key = audio(mid.map((v, i) => i >= 4800 && i < 19200 ? v : 0));
const [ref] = render(voice);
const below = knobs([hz(1000), 50, width(1), 0, 0, 100, gain(-9)]);
assert.deepEqual(render(voice, below)[0], ref, 'still below threshold');
for (const depth of [-9, 9]) {
  const p = knobs([hz(1000), 50, width(1), 0, 0, 50, gain(depth), 50, 50, 100]);
  const [wet] = render(voice, p, { key });
  const level = i => amplitude(rms(wet.subarray(i, i + 48)) / rms(ref.subarray(i, i + 48)));
  const time = (start, fraction, sign) => {
    for (let i = start; i < rate - 48; i += 48)
      if ((level(i) / depth - fraction) * sign >= 0) return (i - start) / 48;
    return Infinity;
  };
  const attack = time(4800, 1 - 1 / Math.E, 1), release = time(19200, 1 / Math.E, -1);
  console.log('Dynamic dB, attack and release ms', level(4000), level(15000), attack, release);
  assert(Math.abs(level(15000) - depth) < .05);
  assert(Math.abs(level(4000)) < .01 && Math.abs(attack - 10) <= 2 && Math.abs(release - 100) <= 12);
  const [own] = render(voice, Object.assign(p.slice(), { 9: 0 }), { key });
  assert(Math.abs(amplitude(rms(own.subarray(40000)) / rms(ref.subarray(40000))) - depth) < .05);
}

// Low-frequency dynamics must not pump at 2*f between half-cycle peaks.
for (const f of [40, 75]) {
  const low = audio(wave(rate, j => .1 * Math.sin(2 * Math.PI * f * j / rate)));
  const p = knobs([hz(f), 50, width(1.2), 0, 0, (-26 + 60) / .6, gain(-12),
    100 * Math.log10(3) / 2, 50, 0]);
  const [out] = render(low, p);
  const seg = out.subarray(rate / 2);
  const f1 = magnitude(seg, f, rate), f3 = magnitude(seg, 3 * f, rate), f5 = magnitude(seg, 5 * f, rate);
  const thd = amplitude(Math.hypot(f3, f5) / f1);
  assert(thd < -80, f + ' Hz dynamic THD ' + thd);
}

// Bypassing clears dynamic state and reported movement; Mix 0 reports no movement.
{
  const slowKey = audio(mid.map((v, i) => i < 12000 ? v : 0));
  const p = knobs([hz(1000), 50, width(1), 0, 0, 50, gain(-12), 10, 90, 100]);
  const movement = () => {
    const row = JSON.parse(m.UTF8ToString(m._s88_status(0))).mix.insertNow[0];
    return row?.[movementStart(row)];
  };
  let whileOff, afterOn;
  const [wet] = render(voice, p, { key: slowKey, each(i) {
    if (!i) m._s88_tap_watch(0, 0, 0, 2);
    if (i === 8192) call('setValues', [[['tracks', 0, 'inserts', 0, 'on'], 0]]);
    if (i === 20480) {
      whileOff = JSON.parse(m.UTF8ToString(m._s88_status(0))).mix.insertNow[0];
      call('setValues', [[['tracks', 0, 'inserts', 0, 'on'], 1]]);
    }
    if (i === 20608) afterOn = movement();
  } });
  m._s88_tap_stop_all();
  assert.equal(whileOff, undefined, 'bypassed slot must not report frozen movement');
  assert(Math.abs(afterOn) < .1, 'unbypassed slot carried stale depth ' + afterOn);
  const levelAfter = amplitude(rms(wet.subarray(20736, 21248)) / rms(ref.subarray(20736, 21248)));
  assert(Math.abs(levelAfter) < .5, 'phantom cut on unbypass ' + levelAfter);
  let atZero;
  render(voice, p, { key: slowKey, slot: { mix: 0 }, each(i) {
    if (!i) m._s88_tap_watch(0, 0, 0, 2);
    if (i === 8192) atZero = movement();
  } });
  m._s88_tap_stop_all();
  assert.equal(atZero, 0, 'Mix 0 must report zero movement');
}

// Clearing the slot to OFF while playing finishes the full fade-out without a click.
{
  const low200 = audio(tone(200, rate / 2));
  const [out] = render(low200, knobs([hz(200), gain(-18), width(1)]), { each(i) {
    if (i === 8192) call('setSong', JSON.stringify({
      v: 4, bpm: 120,
      tracks: [{ mode: 4, level: 100, pan: 0, patterns: [{ len: 16, notes: [] }],
        inserts: [{ type: 'OFF', p: [50, 50, 50, 50], on: 1, mix: 100 }],
        clips: [{ media: low200.media, at: 0, lock: 0 }] }],
      mix: { limiter: 0, consoleOn: 0, gain: 0 },
      scenes: [{ id: 'a', pats: [0] }], sections: [{ scene: 'a', bars: 32 }]
    }));
  } });
  let offClick = 0;
  for (let i = 8000; i < 9000; ++i) offClick = Math.max(offClick, Math.abs(out[i] - 2 * out[i - 1] + out[i - 2]));
  assert(offClick < .015, 'OFF fade click ' + offClick);
}

// A lane on a high-numbered control must reach the engine, not just the menu.
const [automated] = render(voice, knobs({ 70: hz(1000) }), {
  lanes: [{ dst: 'INSERT 1 P72', vals: Array(16).fill(32) }]
});
const change = amplitude(rms(automated.slice(12000)) / rms(ref.slice(12000)));
assert(Math.abs(change - (32 / 127 - .5) * 36) < .05, 'P72 gain ' + change);

// Read the actual depth from the watched insert, including band eight.
const dynamic = knobs({ 70: hz(1000), 75: 50, 76: gain(-9) });
let watched;
render(voice, dynamic, { key, each(i) {
  if (!i) assert(m._s88_tap_watch(0, 0, 0, 2) >= 0);
  if (i === 16384) watched = JSON.parse(m.UTF8ToString(m._s88_status(0))).mix;
} });
m._s88_tap_stop_all();
assert.equal(watched.pdc.tracks[0], 0);
assert(Math.abs(watched.insertNow[0][movementStart(watched.insertNow[0]) + 7] + 9) < .05);

// Hold an M point. Only the centre remains. Release and listen to the
// difference with a flat insert, then release that and check both speakers.
const solo = render(stereo, knobs({ 70: hz(1000), 74: 25 }), { each(i) {
  const mode = { 2048: 9, 16384: 0, 24576: 1, 32768: 0 }[i];
  if (mode !== undefined) assert.equal(call('insertListen', 0, 0, 0, mode), true);
} });
assert(rms(solo[0].subarray(8192, 16384)) > .01);
assert.deepEqual(solo[0].slice(8192, 16384), solo[1].slice(8192, 16384));
for (let c = 0; c < 2; ++c) {
  assert.equal(rms(solo[c].subarray(28672, 32768)), 0);
  assert.deepEqual(solo[c].slice(36864), dry[c].slice(36864));
}

// Difference monitoring includes partial Mix, on both channels.
const partial = render(stereo, bell, { slot: { mix: 65 } });
const difference = render(stereo, bell, { slot: { mix: 65 }, each(i) {
  if (i === 2048) call('insertListen', 0, 0, 0, 1);
  if (i === 32768) call('insertListen', 0, 0, 0, 0);
} });
for (let c = 0; c < 2; ++c) {
  const err = wave(24000, j => {
    const i = j + 8192;
    return difference[c][i] + partial[c][i] - dry[c][i];
  });
  assert(rms(err) < 1e-7);
}

// Move controls on the audio clock, including discontinuous choices and bypass.
const edits = [[1, 96], [2, 98], [0, 100], [0, 40], [4, 50], [4, 75],
  [3, 50], [3, 80], [3, 90], [3, 100], [3, 0], [6, 30], [5, 15],
  [7, 0], [8, 100], [9, 0], ['mix', 10], ['mix', 100], ['on', 0], ['on', 1]];
const moving = render(audio(tone(110), tone(160)), knobs([hz(120), 60]), { each(i) {
  const change = edits[i / 2048 - 1];
  if (!change) return;
  const [k, v] = change;
  const path = ['tracks', 0, 'inserts', 0].concat(typeof k === 'string' ? k : ['p', k]);
  assert.equal(call('setValues', [[path, v]]), true);
} });
let click = 0, where;
for (const out of moving) for (let i = 1024; i < rate - 256; ++i) {
  const d = Math.abs(out[i] - 2 * out[i - 1] + out[i - 2]);
  assert(Number.isFinite(d));
  if (d > click) { click = d; where = i; }
}
console.log('Largest second difference', click, where);
assert(click < .015);
const heavy = flat.map((v, i) => i < 80 && i % 10 === 1 ? 40 : v);
// Interleave equal-length renders. Exclude song loading and the first pass.
const jobs = {
  base: {}, flat: { p: flat },
  strip: { eq: { low: 50, mid: 50, mid2: 50, high: 50 } },
  four: { p: heavy.slice(0, 40) }, eight: { p: heavy },
  dynamic: { p: dynamic }, silentEight: { p: heavy, input: audio(new Float32Array(rate)) }
};
const samples = Object.fromEntries(Object.keys(jobs).map(name => [name, []]));
for (let i = 0; i <= 9; ++i) {
  for (const [name, { p, eq, input }] of Object.entries(jobs)) {
    render(input || stereo, p, { eq, time: t => { if (i) samples[name].push(t); } });
  }
}
const median = a => Math.round(a.sort((x, y) => x - y)[4]);
console.log('Whole track median ns/frame', Object.fromEntries(
  Object.entries(samples).map(([name, a]) => [name, median(a)])));
