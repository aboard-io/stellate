// A setting turned by hand makes no click and no buzz (src/stellate88/Turning.h; tools/turns.mjs measures every one there is). Here, one
// of each road a value takes: an effect of the engine's own, one written in SPL, a level, an EQ, a filter of a voice, of a slot, a
// bus's effect. What is between the held sound's partials that a smooth movement would not put there, in dB under the sound.
//   S88_ENGINE_DIR=build/all node tests/turns.test.mjs
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createRequire } from 'node:module';
import { turn, score, settings, held, song, RATE } from '../tools/turns.mjs';
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
after(() => setTimeout(() => process.exit(), 50));
const M = H.M || globalThis.window.S88, e = await require('../tools/spl-engine.js')(RATE), all = settings(M);

// (before a hand's steps were taken as places on the way: WIDER WIDTH -29, AMP GAIN -16, MULTIBAND SPLIT -19, track LEVEL -35)
const MOST = { 'WIDER WIDTH': -42, 'SPL WIDER WIDTH': -42, 'master WIDER WIDTH': -42, 'AMP GAIN': -42, 'MULTIBAND SPLIT': -42, 'FILTER RESONANCE': -36, 'MULTIMODE LOW 12 CUTOFF': -28,
  'filter LOW 12 cutoff': -28, 'track EQ mid': -42, 'bus EQ mid': -42, 'track LEVEL': -50, 'track PAN': -50, 'sound level': -45, 'bus PHASER DEPTH': -26, 'CONVOLVER LOW CUT': -45, MASTER: -45 };
for (const [name, most] of Object.entries(MOST)) test(`${name}, twenty steps a second`, () => {
  const set = all.find(s => s.name === name); assert(set, 'there is such a setting');
  const got = score(turn(e, set, RATE / 20), turn(e, set, 16, 16)).steps;
  assert(got < most, `${got.toFixed(1)} dB under the sound, at most ${most}`);
});

test('a hand that lets go leaves the setting where it is put', () => {
  const S = song(), at = v => { e.call('stop'); e.call('setSong', JSON.stringify(S)); e.call('transport', { mode: 'SONG' }); e.call('locate', 0); e.call('play'); for (const x of v) { e.call('setValues', [[['tracks', 0, 'level'], x]]); for (let i = 0; i < 19; ++i) e.process(128); }
    for (let i = 0; i < 80; ++i) e.process(128); return Float32Array.from(e.process(128)[0]); };
  S.tracks[0].level = 40; const moved = at([60, 80, 100, 90]); S.tracks[0].level = 90; const stood = at([90, 90, 90, 90]);
  const rms = x => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length); assert(rms(stood) > 0.01); assert(Math.abs(rms(moved) / rms(stood) - 1) < 1e-3, `${rms(moved)} against ${rms(stood)}`);
});

test('the engine knows which of an effect\'s knobs are lists', () => {
  // (and three more that go at once though they are no lists: they set how late the effect is)
  // (and MORTAR's kind, note, key and glue, which its page has as choices and steps)
  const LATE = { MORTAR: [0, 7, 8, 10], LIMITER: [3], 'ADVANCE NOTICE': [0], 'PITCH FIX': [7] };
  M.INSERT_TYPES.forEach((T, i) => {
    if (['USER', 'SURGICAL EQ', 'FURNACE', 'SAWMILL', 'CAMSHAFT'].includes(T.name) || !T.params) return; // (its page's names do not say which are lists)
    const lists = T.params.flatMap((q, k) => q.list || M.LABS[T.name]?.fields[k][3] ? [k] : []), want = [...new Set([...lists, ...LATE[T.name] || []])].sort((a, b) => a - b), has = e.call('knobSteps', i).filter(k => k < T.params.length);
    assert.deepEqual(has, want, T.name);
  });
});

test('the page sends a turned knob of the desk as one value', () => {
  const g = { ...M.newBus(0), eq: { on: 1, mid: 64 }, vca: 100 }, was = song({}, { buses: [g], mix: { ...song().mix, eq: { on: 1, mid: 64 }, inserts: [{ type: 'WIDER', p: [70, 40, 0, 30], mix: 100, on: 1 }] } });
  for (const path of [['mix', 'inserts', 0, 'p', 0], ['mix', 'inserts', 0, 'mix'], ['mix', 'eq', 'mid'], ['buses', 0, 'eq', 'mid'], ['buses', 0, 'vca'], ['buses', 0, 'level'], ['tracks', 0, 'level']]) {
    const now = structuredClone(was); let at = now; for (const k of path.slice(0, -1)) at = at[k]; at[path.at(-1)] = 33;
    assert.deepEqual(M.editsBetween(was, now), [[path, 33]], path.join('.'));
  }
});
