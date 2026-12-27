// Audio clips as data (ui/os/doc/clips.js) against the engine that plays them, and what a recording says about itself
// (ui/clip-analysis.js).   node tests/clips.test.mjs   (the engine: ui/s88engine.wasm as built)
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {take} from './banks.mjs';
const require = createRequire(import.meta.url), K = require('../ui/os/doc/clips.js'), A = require('../ui/clip-analysis.js');
await import('../ui/export-core.js');
const X = globalThis.S88Export, wasm = readFileSync(new URL('../ui/s88engine.wasm', import.meta.url)), RATE = 48000, ok = t => console.log('ok   ' + t);
const engine = async () => X.openEngine(require('../ui/s88engine.js'), { wasm: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) }, RATE);
const eng = await engine(), rates = new Map(), datas = new Map();
const b64 = f => Buffer.from(f.buffer, f.byteOffset, f.byteLength).toString('base64');
const put = (data, rate) => { const id = take(eng, data, { rate, name: 'T' }); assert.ok(id > 0); rates.set(id, rate); datas.set(id, data); return id; };
const T = { rate: id => rates.get(id), len: id => datas.get(id).length / 2 };
const songOf = (clips, bpm = 120) => ({ v: 4, name: 'A', bpm, swing: 50, key: 0, scale: 'MINOR', master: 100, seed: 1, mix: { limiter: 0, consoleOn: 0, gain: 0 }, tracks: [{ name: 'VOX', mode: 4, level: 100, pan: 0, patterns: [{ name: 'A', len: 16, notes: [] }], clips }], scenes: [{ id: 's1', name: 'A', pats: [0] }], sections: [{ scene: 's1', bars: 32 }], fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] });
/** the track's own sound, left, before the master, over its gain */
let gain = 1; const lay = eng.openStems();
function play(clips, secs, bpm) {
  eng.call('stop'); eng.call('setSong', JSON.stringify(songOf(clips, bpm))); eng.call('transport', { mode: 'SONG', rec: false, metro: false }); eng.call('locate', { bar: 0 }); for (let i = 0; i < 400; ++i) eng.process(128); eng.call('play');
  const out = new Float32Array(Math.ceil(secs * RATE / 128) * 128); for (let i = 0; i < out.length; i += 128) { eng.process(128); out.set(eng.stem(0, 128)[0], i); if (i % 1280 === 0) eng.status(); } return out.map(v => v / gain);
}
const stereo = (secs, rate, f) => { const n = Math.round(secs * rate), x = new Float32Array(n * 2); for (let i = 0; i < n; ++i) { x[i * 2] = f(i / rate); x[i * 2 + 1] = x[i * 2] * 0.5; } return x; };
const rms = (x, a, b) => { let e = 0; for (let i = a; i < b; ++i) e += x[i] * x[i]; return Math.sqrt(e / (b - a)); }, far = (a, b, n) => { let w = 0; for (let i = 0; i < n; ++i) { const d = Math.abs(a[i] - b[i]); if (!(d <= w)) w = d; } return w; };
void lay;
{ const id = put(stereo(1, RATE, () => 0.5), RATE), x = play([{ media: id, at: 0, lock: 0 }], 0.5); gain = x[12000] / 0.5; assert.ok(gain > 0.05 && Number.isFinite(gain), 'the rig makes sound: ' + gain); ok('the rig makes sound (gain ' + gain.toFixed(3) + ')'); }

const sweep = put(stereo(8, RATE, t => 0.4 * Math.sin(2 * Math.PI * (150 + 40 * t) * t)), RATE), C = K.clock({ bpm: 120 });
// ---------------------------------------------------------------- where a clip ends is where the engine ends it
{ let worst = 0;
  for (const c of [{ media: sweep, at: 3.5, lock: 0, from: 1000, len: 50000 }, { media: sweep, at: 2, lock: 1, bpm: 97, len: 70000, mode: 'BEATS' }, { media: sweep, at: 4, lock: 1, bpm: 120, len: 40000, loops: 3 }, { media: sweep, at: 1, lock: 1, mode: 'FULL', from: 5000, len: 90000, marks: [[10000, 2], [40000, 9], [80000, 14.5]] }, { media: sweep, at: 1, lock: 1, rev: 1, mode: 'REPITCH', from: 5000, len: 90000, marks: [[10000, 2], [40000, 9], [80000, 14.5]] }]) {
    const x = play([c], 6), end = K.geo(c, T, C).end * 0.125 * RATE, a = x.findIndex(v => Math.abs(v) > 1e-5); let b = x.length - 1; while (b > 0 && Math.abs(x[b]) < 1e-5) --b;
    assert.ok(a > 0); worst = Math.max(worst, Math.abs(b - end)); assert.ok(Math.abs(a - c.at * 6000) < 60, 'begins at ' + a); assert.ok(Math.abs(b - end) < 60, JSON.stringify(c) + ' ends at ' + b + ', not ' + end); }
  ok('free, locked, looped, marked and reversed clips end where the page draws them, within ' + worst.toFixed(0) + ' samples'); }
// ---------------------------------------------------------------- a cut changes nothing heard
for (const [name, c, bound] of [['free', { media: sweep, at: 2, lock: 0 }, 1e-4], ['looped', { media: sweep, at: 0, lock: 1, len: 24000, loops: 4 }, 1e-4], ['reversed', { media: sweep, at: 0, lock: 0, rev: 1 }, 1e-4], ['warped, by its own speed', { media: sweep, at: 0, lock: 1, mode: 'REPITCH', marks: [[0, 0], [96000, 20], [200000, 40]] }, 2e-3]]) {
  const x = play([c], 4), parts = K.split(c, 9.37, T, C), y = play(parts, 4); assert.ok(parts.length > 1 && rms(x, 24000, 180000) > 0.1);
  const d = far(x, y, 180000); if (process.env.WHERE) { let a = -1, b = 0, n = 0; for (let i = 0; i < 180000; ++i) if (Math.abs(x[i] - y[i]) > bound) { if (a < 0) a = i; b = i; ++n; } console.log(name, 'differs', a, b, n, JSON.stringify(parts)); } assert.ok(d < bound, name + ': ' + d); ok('cut in ' + parts.length + ', a ' + name + ' clip sounds the same (' + (20 * Math.log10(d + 1e-12)).toFixed(0) + ' dB)'); }
{ const c = { media: sweep, at: 4, lock: 0, from: 48000, len: 96000 }, x = play([c], 4), y = play([K.trimStart(c, 8, T, C)], 4), z = play([K.trimEnd(c, 12, T, C)], 4);
  assert.ok(far(x.subarray(48000), y.subarray(48000), 100000) < 1e-6 && rms(y, 0, 47900) < 1e-9 && far(x, z, 71900) < 1e-6 && rms(z, 72100, 150000) < 1e-9); ok('trimmed at either end, the rest stays where it was');
  const s = K.slip(c, 4800, T, C); assert.equal(s.from, 52800); assert.equal(K.geo(s, T, C).end, K.geo(c, T, C).end); assert.equal(K.slip(c, 1e9, T, C).from, 8 * RATE - 96000); ok('slipped: other frames in the same place, no further than the take'); }
{ const [a, b] = K.split({ media: sweep, at: 0, lock: 0, len: 96000 }, 8, T, C), pair = K.crossfade(a, b, 50, T, C), x = play([{ media: sweep, at: 0, lock: 0, len: 96000 }], 2), y = play(pair, 2);
  assert.ok(pair && pair[0].fadeOut === pair[1].fadeIn && Math.abs(pair[0].fadeOut - 2400) <= 1); const d = far(x, y, 95000); assert.ok(d < 1e-3, 'crossfaded with itself: ' + d); ok('a take crossfaded with itself over 50 ms is itself (' + (20 * Math.log10(d)).toFixed(0) + ' dB)');
  assert.equal(K.crossfade(a, { ...b, at: 9 }, 50, T, C), null); ok('clips apart are not crossfaded'); }

// ---------------------------------------------------------------- tape speed: the pitch goes with it, forward or back, looped, and it starts and ends where it is drawn
{ const tone = put(stereo(2, RATE, t => 0.4 * Math.sin(2 * Math.PI * 400 * t)), RATE), hz = (x, a, b) => { let n = 0; for (let i = a; i < b; ++i) if (x[i - 1] < 0 && x[i] >= 0) ++n; return n * RATE / (b - a); };
  for (const [v, rev, loops, at] of [[0.5, 1, 1, 3], [2, 1, 3, 3], [0.25, 0, 1, 0]]) { const c = K.atSpeed({ media: tone, at, rev, loops, lock: 1, bpm: 120 }, v, T, C), g = K.geo(c, T, C), x = play([c], 9), a = at * 6000, b = Math.round(g.end * 6000);
    assert.ok(Math.abs(K.speed(c, T, C) - v) < 1e-9); assert.ok(Math.abs(g.steps - 16 * loops / v) < 1e-6); assert.ok(Math.abs(hz(x, a + 4800, b - 4800) - 400 * v) < 1.5, v + ': ' + hz(x, a + 4800, b - 4800)); assert.ok(rms(x, 0, Math.max(1, a - 60)) < 1e-6 && rms(x, b + 60, b + 9600) < 1e-6 && rms(x, a, b) > 0.2); }
  const free = K.atSpeed({ media: tone, at: 5, lock: 0 }, 0.5, T, K.clock({ bpm: 96 })); assert.ok(Math.abs(K.geo(free, T, C).steps - 25.6) < 1e-6);
  const back = K.atSpeed(K.atSpeed({ media: tone, at: 0, lock: 1, bpm: 120, marks: [[9600, 2], [48000, 7]] }, 0.5, T, C), 1, T, C); assert.ok(Math.abs(K.speed(back, T, C) - 1) < 1e-9 && back.marks.length === 2);
  ok('at half speed, twice and a quarter, backwards and looped, a clip has the pitch and the length of tape'); }
// ---------------------------------------------------------------- a drummer: found, straightened, and heard on the grid
const seed = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9E3779B9 | 0, (s >>> 0) / 4294967296);
const beatOf = (bpm, first, bars, loose, r) => { const at = []; for (let b = 0; b < bars * 8; ++b) at.push({ t: first + b * 30 / bpm + (r() - 0.5) * 2 * loose, k: b % 8 === 0 || b % 8 === 5 ? 'kick' : b % 4 === 2 ? 'snare' : 'hat' }); return at; };
const noise = seed(5), N = Float32Array.from({ length: 65536 }, () => noise() * 2 - 1);
const drum = (hits, secs, rate) => { const x = new Float32Array(Math.round(secs * rate) * 2); for (const h of hits) { const a = Math.round(h.t * rate); for (let i = 0; i < rate * 0.3 && (a + i) * 2 < x.length; ++i) { if (a + i < 0) continue; const t = i / rate, v = h.k === 'kick' ? 0.8 * Math.exp(-t / 0.08) * Math.cos(2 * Math.PI * (50 * t + 2.5 * (1 - Math.exp(-t / 0.02)))) : h.k === 'snare' ? 0.5 * Math.exp(-t / 0.05) * (N[i & 65535] + Math.sin(2 * Math.PI * 190 * t)) : 0.25 * Math.exp(-t / 0.02) * (N[(i + 999) & 65535] - N[(i + 1000) & 65535]); x[(a + i) * 2] += v; x[(a + i) * 2 + 1] += v; } } return x; };
const mono = x => Float32Array.from({ length: x.length / 2 }, (_, i) => (x[i * 2] + x[i * 2 + 1]) / 2);
{ let errs = [], miss = 0, extra = 0, total = 0, tempoOff = 0, downs = 0, tries = 0; const wrong = [], octave = [];
  for (const bpm of [84, 97, 112, 126, 140, 168]) for (const rate of [44100, 48000]) { const r = seed(bpm * 7 + rate), first = 0.2 + r() * 0.5, hs = beatOf(bpm, first, 8, 0.008, r), x = mono(drum(hs, first + 8 * 240 / bpm + 0.5, rate)), a = A.all(x, rate);
    for (const h of hs) { let best = 1; for (const f of a.hits) if (Math.abs(f / rate - h.t) < Math.abs(best)) best = f / rate - h.t; ++total; if (Math.abs(best) > 0.02) ++miss; else errs.push(Math.abs(best) * 1000); }
    extra += Math.max(0, a.hits.length - hs.length); ++tries; const off = Math.abs(a.tempo.bpm / bpm - 1); if (Math.abs(a.tempo.bpm * 2 / bpm - 1) < 0.01 || Math.abs(a.tempo.bpm / 2 / bpm - 1) < 0.01) octave.push(bpm + '->' + a.tempo.bpm.toFixed(1)); else if (off > 0.01) wrong.push(bpm + '->' + a.tempo.bpm.toFixed(1)); else { tempoOff = Math.max(tempoOff, off); const d = (a.tempo.down / rate - first) / (240 / bpm); if (Math.abs(d - Math.round(d)) < 0.03) ++downs; } }
  errs.sort((a, b) => a - b); console.log(`     attacks: ${total - miss} of ${total} found, ${extra} extra; off by ${errs[errs.length >> 1].toFixed(2)} ms (middle), ${errs[Math.floor(errs.length * 0.99)].toFixed(2)} ms (99 in 100). tempo: ${tries - wrong.length - octave.length} of ${tries} right, ${octave.length} at half or double ${octave.join(' ')}, within ${(tempoOff * 100).toFixed(2)}% ${wrong.join(' ')}; the bar's first beat ${downs} of ${tries}`);
  assert.ok(miss / total < 0.03 && extra / total < 0.03 && errs[Math.floor(errs.length * 0.99)] < 5); assert.ok(!wrong.length && octave.length <= 2 && downs >= tries - 3); ok('a loose drummer (8 ms): attacks, tempo and the bar found'); }
{ const r = seed(3), first = 0.31, hs = beatOf(101, first, 6, 0.02, r), data = drum(hs, first + 6 * 240 / 101 + 0.4, RATE), id = put(data, RATE), a = A.all(mono(data), RATE);
  let c = K.fit({ media: id, at: 16, lock: 0, bpm: 120, hits: a.hits }, a.tempo.bpm, a.tempo.down, T, C); const st = K.straighten(c, 2, 1, T, C); assert.ok(st && st.marks.length > 30);
  { const x = play([{ ...c, mode: 'BEATS' }], 14), off = A.onsets(x, RATE).filter(f => f > RATE).map(f => { const q = f / RATE / 0.25; return Math.abs(q - Math.round(q)) * 250; }); const w = Math.max(...off); console.log(`     fitted by its tempo alone, not straightened: ${w.toFixed(1)} ms off at worst`); assert.ok(w > 8, 'the measure sees no looseness'); }
  for (const mode of ['BEATS', 'FULL']) { const x = play([{ ...st, mode }], 14), h = A.onsets(x, RATE).filter(f => f > RATE), off = h.map(f => { const s = f / RATE / 0.125 / 2; return Math.abs(s - Math.round(s)) * 250; }).sort((p, q) => p - q);
    console.log(`     straightened, ${mode}: ${h.length} attacks heard, off the eighths by ${off[off.length >> 1].toFixed(2)} ms (middle), ${off[off.length - 1].toFixed(2)} ms (worst); played 20 ms loose at 101, now 120 BPM`); assert.ok(h.length > 40 && off[Math.floor(off.length * 0.95)] < 4, mode + ' ' + off.slice(-5)); }
  ok('found, fitted and straightened, it is heard on the grid');
  // a marker: added where it is nothing moves; dragged, the others stay
  const g = K.geo(st, T, C), f = Math.round((st.marks[4][0] + st.marks[5][0]) / 2), n = K.addMark(st, f, T, C), at = (z, q) => { const h = K.geo(z, T, C); return z.at + h.beat(q) - h.beat(h.from); };
  assert.equal(n.marks.length, st.marks.length + 1); assert.ok(Math.abs(at(n, f) - at(st, f)) < 1e-9); const k = n.marks.findIndex(m => m[0] === f), m = K.moveMark(n, k, at(n, f) + 0.3, T, C);
  assert.ok(Math.abs(at(m, f) - at(n, f) - 0.3) < 1e-9); for (const i of [0, k - 1, k + 1, n.marks.length - 1]) assert.ok(Math.abs(at(m, n.marks[i][0]) - at(n, n.marks[i][0])) < 1e-9);
  const z = K.moveMark(n, 0, at(n, n.marks[0][0]) + 0.2, T, C); assert.ok(Math.abs(at(z, n.marks[0][0]) - at(n, n.marks[0][0]) - 0.2) < 1e-9 && Math.abs(at(z, n.marks[7][0]) - at(n, n.marks[7][0])) < 1e-9); void g; ok('a marker moves only what is between its neighbours'); }

// ---------------------------------------------------------------- comps
{ const tones = [220, 330, 470], pass = 4 * RATE, x = stereo(12, RATE, t => 0.4 * Math.sin(2 * Math.PI * tones[Math.min(2, Math.floor(t / 4))] * t)), id = put(x, RATE), rec = { media: id, at: 16, lock: 1, bpm: 120, passes: [pass, 2 * pass] };
  const comp = K.compOf(rec, 32, T, C), before = JSON.stringify(comp); assert.equal(comp.lanes.length, 3); assert.deepEqual(comp.parts, [{ lane: 2, q: 0 }]);
  let k = K.choose(comp, 0, 0, 8); k = K.choose(k, 1, 20, 12); assert.deepEqual(k.parts, [{ lane: 0, q: 0 }, { lane: 2, q: 8 }, { lane: 1, q: 12 }, { lane: 2, q: 20 }]); assert.equal(JSON.stringify(comp), before);
  assert.deepEqual(K.choose(k, 2, 12, 20).parts, [{ lane: 0, q: 0 }, { lane: 2, q: 8 }]); ok('parts swiped from lanes; the same lane beside itself is one part');
  const clips = K.compClips(k, T, C), y = play(clips, 7), at = s => Math.round(s * 6000);
  const hz = (a, b) => { let n = 0; for (let i = a + 1; i < b; ++i) if (y[i - 1] < 0 && y[i] >= 0) ++n; return n / ((b - a) / RATE); };
  for (const [a, b, l] of [[0, 8, 0], [8, 12, 2], [12, 20, 1], [20, 32, 2]]) assert.ok(Math.abs(hz(at(16 + a) + 1000, at(16 + b) - 1000) - tones[l]) < 6, 'lane ' + l);
  let jump = 0; for (let i = at(16) + 200; i < at(48) - 200; ++i) jump = Math.max(jump, Math.abs(y[i] - y[i - 1])); assert.ok(jump < 0.4 * 2 * Math.PI * 470 / RATE * 1.6, 'a step of ' + jump); ok('each part is its own pass, and no join clicks (the largest step ' + jump.toFixed(3) + ')');
  const flat = K.flatten(k, T, C, m => datas.get(m)), f2 = put(flat.data, flat.rate), z = play([{ media: f2, at: 16, lock: 1, bpm: 120 }], 7), d = far(y, z, at(48) - 10); assert.ok(rms(z, at(17), at(47)) > 0.2 && d < 1e-5, 'flattened: ' + d); ok('flattened, it is the same sound (' + (20 * Math.log10(d + 1e-12)).toFixed(0) + ' dB)');
  const slow = K.compClips({ ...k, lock: 0 }, T, K.clock({ bpm: 120 })); assert.equal(slow.length, 4); ok('a comp that keeps its own speed too'); }
// ---------------------------------------------------------------- WAVs in
for (const f of ['16', '24', '32f']) { const n = 5000, L = Float32Array.from({ length: n }, (_, i) => 0.7 * Math.sin(i * 0.03)), e = X.encoder(X.FORMATS[f]), h = X.wavHeader({ rate: 96000, ...X.FORMATS[f], frames: n }), d = e.write(L, L.map(v => -v)), b = new Uint8Array(h.length + d.length); b.set(h); b.set(d, h.length);
  const w = K.readWav(b.buffer); assert.ok(w && w.rate === 96000 && w.data.length === n * 2); let worst = 0; for (let i = 0; i < n; ++i) worst = Math.max(worst, Math.abs(w.data[i * 2] - L[i]), Math.abs(w.data[i * 2 + 1] + L[i])); assert.ok(worst < (f === '16' ? 1e-4 : 1e-6)); }
assert.equal(K.readWav(new ArrayBuffer(100)), null); ok('WAVs read back at their own rate; what is not one is refused');
console.log('clips: all passed');
