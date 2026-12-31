// PUMP (ui/spl/effects/dynamics/pump.spl) in the engine that plays: the dip is at its lowest on the exact sample of the
// beat, at any tempo and note, after a change of tempo and round a loop; a hit of another track sets it off; nothing
// clicks; off, it is not there at all; the same song gives the same sound twice.
//   node tests/pump.test.mjs   (the engine: ui/s88engine.wasm as built)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { resolve } from 'node:path';
import { program } from './dsp-fixtures.mjs';
import { take } from './banks.mjs';
const require = createRequire(import.meta.url), at = f => new URL('../ui/' + f, import.meta.url), ok = t => console.log('ok   ' + t);
const page = vm.createContext({ console }); page.window = page;
for (const f of ['micro.js', 'micro-frame.js', 'spl.js', 'spl-bands.js', 'spl-effect.js']) vm.runInContext(readFileSync(at('os/core/' + f), 'utf8'), page);
await import('../ui/export-core.js');
const engine = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine');
const X = globalThis.S88Export, wasm = readFileSync(engine + '.wasm'), RATE = 48000;
const eng = await X.openEngine(require(engine + '.js'), { wasm: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) }, RATE);
eng.openStems();
const prog = JSON.parse(JSON.stringify(page.S88Effect.from(program('pump').spl).prog)), sheet = page.S88Effect.sheet(prog);
const id = Object.fromEntries(sheet.params.map(q => [q.id, q]));
/** settings by name, in their own units, as the insert's 0..100 */
const P = more => sheet.params.map(q => { const v = more[q.id]; if (v == null) return q.def; if (typeof v === 'string') return +Object.keys(q.marks).find(k => q.marks[k] === v); return q.scale === 'exp' ? 100 * Math.log(v / q.low) / Math.log(q.high / q.low) : 100 * (v - q.low) / (q.high - q.low); });
const real = (key, p) => page.S88Spl.controlNumber(id[key], p[id[key].k] / 100);
const NOTES = { '2 bars': 8, '1 bar': 4, '1/2': 2, '1/4 dot': 1.5, '1/4': 1, '1/8 dot': 0.75, '1/4 trip': 2 / 3, '1/8': 0.5, '1/8 trip': 1 / 3, '1/16': 0.25, '1/32': 0.125 };

/** @param {(time: number, sample: number) => number} f */
const put = f => { const n = RATE * 12, x = new Float32Array(n * 2); for (let i = 0; i < n; ++i) x[i * 2] = x[i * 2 + 1] = f(i / RATE, i); const m = take(eng, x, { rate: RATE, name: 'T' }); assert.ok(m > 0); return m; };
const level = put(() => 0.5), tone = put(t => 0.4 * Math.sin(2 * Math.PI * 55 * t) + 0.1 * Math.sin(2 * Math.PI * 3000 * t));
const TIMES = [0.5, 0.93, 1.4, 1.55, 2.2, 3.1], kick = put(t => { let v = 0; for (const h of TIMES) if (t >= h) v += 0.8 * Math.exp(-(t - h) / 0.09) * Math.sin(2 * Math.PI * 55 * (t - h)); return v; });
/** the song: an audio track with the insert, and one more it can hear */
const song = (inserts, o = {}) => ({ v: 5, name: 'A', bpm: o.bpm || 120, swing: 50, key: 0, scale: 'MINOR', master: 100, seed: 1, micro: [prog], mix: { limiter: 0, consoleOn: 0, gain: 0 },
  tracks: [{ name: 'PAD', mode: 4, level: 100, pan: 0, patterns: [{ name: 'A', len: 16, notes: [] }], inserts, clips: [{ media: o.media || level, at: 0, lock: 0 }] }, { name: 'KICK', mode: 4, level: 100, pan: 0, patterns: [{ name: 'A', len: 16, notes: [] }], clips: o.kick ? [{ media: kick, at: 0, lock: 0 }] : [] }],
  scenes: [{ id: 's1', name: 'A', pats: [0, 0] }], sections: [{ scene: 's1', bars: o.bars || 64 }], buses: [], ...o.song });
const pump = (p, more) => ({ type: 'USER', prog: 0, on: 1, mix: 100, p, ...more });
function play(inserts, secs, o = {}) {
  eng.call('stop'); eng.call('setSong', JSON.stringify(song(inserts, o))); eng.call('transport', { mode: 'SONG', rec: false, metro: false }); eng.call('locate', { bar: o.from || 0 });
  for (let i = 0; i < 400; ++i) eng.process(128); eng.call('play');
  const out = new Float32Array(Math.ceil(secs * RATE / 128) * 128);
  for (let i = 0; i < out.length; i += 128) { o.each?.(i); eng.process(128); out.set(eng.stem(0, 128)[0], i); if (i % 1280 === 0) eng.status(); }
  return out;
}
const first = x => x.findIndex(v => Math.abs(v) > 1e-2);
/** what the level is multiplied by, sample by sample: the song with the insert over the song with a dip of nothing */
const gains = (p, secs, o) => { const dry = play([pump(P({ ...p, DEPTH: 0 }), o?.slot)], secs, o), wet = play([pump(P(p), o?.slot)], secs, o); return { dry, wet, g: wet.map((v, i) => Math.abs(dry[i]) > 1e-3 ? v / dry[i] : 1) }; };
/** the sample each dip is lowest at (the middle of its flat bottom, if it has one: its first) */
const bottoms = (g, floor) => { const at = []; for (let i = 1; i < g.length; ++i) if (g[i] <= floor + 1e-4 && g[i - 1] > floor + 1e-4) { let b = i; while (g[b + 1] < g[b] - 1e-9) ++b; at.push(b); } return at; };

// Switch on during a steady passage. A silent lead-in belongs only at startup.
// The step later in the clip must come through at the new delay on both paths.
const change = 128 * 80, marker = change + 4800;
const passage = put((_, i) => i < marker ? .5 : .25);
const reference = play([], .4, { media: passage });
/** @param {Float32Array} x */
const edge = x => x.findIndex((v, i) => i >= marker && v < .75 * (x[change - 1] ?? NaN));
const ahead = P({ DEPTH: 0, AHEAD: 5 });
const through = { mc: 1, code: [] };
// Silence the wet path to hear only the dry line as its delay changes.
const silent = { mc: 1, late: { k: 0, lo: 0, hi: 10 },
  code: [['BSET', 0, 0, 0, 0], ['BSET', 1, 0, 0, 0]] };
for (const { name, before, after, micro, gain = 1 } of [
  { name: 'enable bypassed Pump', micro: [prog],
    before: pump(ahead, { on: 0 }), after: pump(ahead) },
  { name: 'replace a running zero-latency insert', micro: [prog, through],
    before: pump(ahead, { prog: 1, mix: 50 }), after: pump(ahead, { mix: 50 }) },
  { name: 'raise lookahead from zero', micro: [silent], gain: .5,
    before: pump([0], { mix: 50 }), after: pump([50], { mix: 50 }) },
]) {
  const options = { media: passage, song: { micro } };
  const x = play([before], .4, { ...options, each(/** @type {number} */ i) {
    if (i === change) eng.call('setSong', JSON.stringify(song([after], options)));
  } });
  const level = gain * (reference[change - 1] ?? NaN);
  const worst = Math.max(...x.slice(change - 1, marker).map(v => Math.abs(v / level - 1)));
  assert.ok(worst < .01, name + ' disturbed the steady level by ' + worst);
  assert.equal(edge(x) - edge(reference), 240, name + ' must delay the marker');
  ok(name + ' keeps the level and delays the next sound');
}

// ---- on the beat, on its sample
let far = 0, count = 0;
for (const bpm of [87.5, 120, 133.33, 174]) for (const EVERY of ['1/4', '1/8 trip', '1/16', '1/2', '1/8 dot']) {
  const p = { DEPTH: 80, EVERY, LENGTH: 60, AHEAD: 5 }, { g, dry } = gains(p, 2.5, { bpm }), zero = first(dry), step = NOTES[EVERY] * 60 / bpm * RATE, got = bottoms(g, 0.2).filter(i => i > zero + 400);
  const late = first(dry) - first(play([], 0.2, { bpm })); assert.equal(late, 240, 'the sound waits as long as Ahead says: ' + late);
  for (const b of got) { const k = Math.round((b - zero) / step), off = Math.abs(b - zero - k * step); far = Math.max(far, off); ++count; assert.ok(off <= 1.5, `${EVERY} at ${bpm}: ${off} samples off the beat`); }
  assert.ok(got.length >= Math.floor((g.length - zero - 400) / step) - 1, 'a dip on every one: ' + got.length);
}
ok(`${count} dips at four tempos and five notes, each lowest within ${far.toFixed(2)} samples of its beat`);
// ---- the shape is the one the settings say (and the page draws)
{ const p = { DEPTH: 100, EVERY: '1/4', LENGTH: 50, BEND: 0, HOLD: 20, AHEAD: 10 }, v = P(p), { g, dry } = gains(p, 2), zero = first(dry), at = q => g[Math.round(zero + 24000 + q * 24000)], fall = 480 / 24000, len = real('LENGTH', v) / 100 * (1 - fall), hold = real('HOLD', v) / 100;
  assert.ok(at(-fall - 0.01) > 0.999 && at(-fall / 2) > 0.45 && at(-fall / 2) < 0.55 && at(len * hold * 0.9) < 1e-3); for (const u of [0.25, 0.5, 0.75]) assert.ok(Math.abs(at(len * (hold + (1 - hold) * u)) - u) < 0.01, 'back by ' + u + ': ' + at(len * (hold + (1 - hold) * u))); assert.ok(at(len + 0.01) > 0.999);
  ok('it falls, holds and comes back as Ahead, Hold, Length and Bend say'); }
// ---- the clock: a tempo that changes, a loop, the same twice
{ const p = { DEPTH: 80, EVERY: '1/4', AHEAD: 5 };
  const run = d => play([pump(P({ ...p, DEPTH: d }))], 5, { each: i => { if (i === 128 * 500) { const s = song([pump(P({ ...p, DEPTH: d }))], { bpm: 151 }); eng.call('setSong', JSON.stringify(s)); } } }), a = run(80), b = run(80); assert.deepEqual(a, b);
  // (the engine leans into a new tempo over some beats: the dips lean with it, none left out, none twice)
  const dry = run(0), g = a.map((v, i) => v / (dry[i] || 1)), got = bottoms(g, 0.2), step = 60 / 151 * RATE, gaps = got.slice(1).map((x, i) => x - got[i]); assert.ok(gaps.length >= 9);
  gaps.forEach((d, i) => assert.ok(d < 24002 && d > step - 2 && (!i || d <= gaps[i - 1] + 1), 'after the tempo changed: ' + gaps)); assert.ok(Math.abs(gaps.at(-1) - step) < 2, gaps.at(-1) + ' for ' + step);
  ok('it follows a change of tempo, and the same song gives the same sound'); }
// (the engine counts on through a loop: a dotted note, which does not fit the bar, goes on evenly over it)
for (const [EVERY, from, bars, first0] of [['1/4', 1, 1, 0], ['1/8 trip', 3, 2, 0], ['1/4 dot', 1, 64, 1 / 3], ['1/4 dot', 0, 1, 0]]) {
  const p = { DEPTH: 80, EVERY, AHEAD: 5 }, { g, dry } = gains(p, 6, { bars, from }), step = NOTES[EVERY] * 24000, got = bottoms(g, 0.2); assert.ok(got.length > 5);
  got.forEach((b, i) => assert.ok(Math.abs((b - first(dry)) - (first0 + i) * step) < 2, `${EVERY} from bar ${from + 1}, a loop of ${bars}: ${(b - first(dry)) / step}`)); }
ok('it is in the song\'s place wherever playing starts, and round a loop');
// ---- a hit of another track
{ const p = { DEPTH: 80, ON: 'Hits', EVERY: '1/8', LENGTH: 90, AHEAD: 5 }, o = { kick: true, slot: { key: 1 } }, { g, dry } = gains(p, 4, o), zero = first(dry), got = bottoms(g, 0.2);
  assert.equal(got.length, TIMES.length, 'one dip for each hit: ' + got.map(b => ((b - zero) / RATE).toFixed(3))); let worst = 0; TIMES.forEach((h, i) => { worst = Math.max(worst, Math.abs((got[i] - zero) / RATE - h) * 1000); }); assert.ok(worst < 2.5, 'off the hit by ' + worst + ' ms');
  ok('six hits of another track, six dips, each lowest within ' + worst.toFixed(2) + ' ms of its hit'); const none = gains(p, 2, { kick: true }); assert.ok(none.g.every(v => Math.abs(v - 1) < 1e-6)); ok('with nothing to hear it leaves the sound alone'); }
// ---- one drum of a kit, and not the others
{
  const drum = wave => ({ algo: 11, filter: 0, level: 90, note: 60, ops: [{ type: 'DRUM', wave, level: 100, env: { a: 0, d: 90, s: 0, r: 90 } }] });
  // the first drum strikes at sixteenths 0 and 8, the second at 4, 10 and 12
  const strikes = [[0, 8], [4, 10, 12]], hit = (s, n) => ({ s, n, l: 1, v: 120 });
  const notes = strikes.flatMap((l, n) => l.map(at => hit(at, n)));
  const kit = { name: 'KIT', mode: 3, level: 100, pan: 0, kit: [drum(0), drum(2), ...Array(6).fill(drum(0))], patterns: [{ name: 'A', len: 16, notes }] };
  const pad = song([]).tracks[0], heard = [];
  for (const keyPad of [0, 1]) {
    const slot = { key: 1, keyPad }, inserts = [pump(P({ DEPTH: 80, ON: 'Hits', EVERY: '1/16', LENGTH: 80, AHEAD: 5 }), slot)];
    const still = [pump(P({ DEPTH: 0, ON: 'Hits', EVERY: '1/16', LENGTH: 80, AHEAD: 5 }), slot)];
    const run = inserts => play(inserts, 2, { song: { tracks: [{ ...pad, inserts }, kit] } });
    const dry = run(still), g = run(inserts).map((v, i) => Math.abs(dry[i]) > 1e-3 ? v / dry[i] : 1), zero = first(dry);
    heard.push(bottoms(g, 0.2).map(b => Math.round((b - zero) / 6000)));
  }
  assert.deepEqual(heard, strikes, 'each hears its own drum');
  ok('it hears the one drum it was given, and none of the others');
}
// ---- no click: the level bends, it never steps
for (const [what, p] of [['the fastest', { DEPTH: 100, EVERY: '1/32', LENGTH: 5, AHEAD: 1, BEND: -100 }], ['the slowest bend', { DEPTH: 100, EVERY: '1/16', LENGTH: 100, AHEAD: 1, BEND: 100 }]]) for (const bpm of [120, 240]) {
  const { g, dry } = gains(p, 2, { bpm }), zero = first(dry); let most = 0; for (let i = zero + 500; i < g.length; ++i) most = Math.max(most, Math.abs(g[i] - g[i - 1])); assert.ok(most < 0.036, what + ' moves ' + most + ' in a sample'); if (bpm === 240) ok(`${what} settings: never more than ${(most * 100).toFixed(1)}% in a sample`); }
// ---- a setting that moves while it sounds, and the song stopped in a dip
{ const v = P({ DEPTH: 100, EVERY: '1/4' }), x = play([pump(v)], 3, { each: i => { if (i % 12800 === 0) { const w = v.slice(); w[0] = i % 25600 ? 20 : 100; w[1] = i % 25600 ? 10 : 90; eng.call('setSong', JSON.stringify(song([pump(w)]))); } } }); let most = 0; for (let i = first(x) + 500; i < x.length; ++i) most = Math.max(most, Math.abs(x[i] - x[i - 1])); assert.ok(most < 0.036 * 0.6, 'moved: ' + most); ok('settings turned hard while it plays do not click'); }
// ---- only the lows
{ const p = P({ DEPTH: 100, LOWS: 1, EVERY: '1/2', LENGTH: 100, HOLD: 90, BELOW: 300, AHEAD: 5 }), x = play([pump(p.map((v, k) => k === id.LOWS.k ? 100 : v))], 3, { media: tone }), a = first(x) + 48000 + 4800, n = 9600, part = hz => { let re = 0, im = 0; for (let i = 0; i < n; ++i) { re += x[a + i] * Math.cos(2 * Math.PI * hz * i / RATE); im += x[a + i] * Math.sin(2 * Math.PI * hz * i / RATE); } return 2 * Math.hypot(re, im) / n; };
  const y = play([], 3, { media: tone }), b = first(y) + 52800, whole = hz => { let re = 0, im = 0; for (let i = 0; i < n; ++i) { re += y[b + i] * Math.cos(2 * Math.PI * hz * i / RATE); im += y[b + i] * Math.sin(2 * Math.PI * hz * i / RATE); } return 2 * Math.hypot(re, im) / n; };
  const low = 20 * Math.log10(part(55) / whole(55)), high = 20 * Math.log10(part(3000) / whole(3000)); assert.ok(low < -30 && Math.abs(high) < 0.1, low + ' ' + high); ok(`only the lows: the bass falls ${(-low).toFixed(0)} dB, the top stays within ${Math.abs(high).toFixed(2)} dB`); }
// ---- off, it is not there; and what Listen plays is what was taken away
{ const none = play([], 2, { media: tone }), off = play([pump(P({ DEPTH: 90 }), { on: 0 })], 2, { media: tone }); assert.deepEqual(off, none); ok('off: every bit as without it');
  const p = P({ DEPTH: 90 }), solo = p.map((v, k) => k === id.SOLO.k ? 100 : v), dry = play([pump(P({ DEPTH: 0 }))], 2, { media: tone }), a = play([pump(p)], 2, { media: tone }), b = play([pump(solo)], 2, { media: tone }); let d = 0; for (let i = 12000; i < a.length; ++i) d = Math.max(d, Math.abs(a[i] + b[i] - dry[i])); assert.ok(d < 1e-4, 'Listen: ' + d); ok('what Listen plays and what is left are the whole sound'); }
