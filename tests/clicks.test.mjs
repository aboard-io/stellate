// A blown note tongued on the breath of the one before it does not click, whatever the leap between them (src/stellate88/Flue.cpp,
// Reed.cpp): the pipe answers to how fast its air changes, so nothing of a new note may be there from one sample to the next.
// tools/click_sweep.mjs hears the whole theory room.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clicks, play } from '../tools/clicks.mjs';

const all = JSON.parse(fs.readFileSync(new URL('../ui/presets/patches.json', import.meta.url), 'utf8'));
const named = (/** @type {string} */ n) => { const p = (all.patches || all).find((/** @type {any} */ q) => q.name === n); assert.ok(p, n); return structuredClone(p.patch || p); };
/** @param {string} sound @param {number} bpm @param {number[][]} notes step, key, length @param {number} v @param {number} mode */
const song = (sound, bpm, notes, v = 100, mode = 0) => ({
  v: 4, name: 'T', bpm, seed: 2, tracks: [{ name: 'P', mode, level: 80, patch: named(sound), patterns: [{ name: 'A', len: 32, notes: notes.map(([s, n, l]) => ({ s, n, l, v })) }] }],
  scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 2 }],
});
const TUNE = [[0, 74, 3], [3, 76, 1], [4, 74, 2], [6, 77, 2], [8, 79, 3], [11, 81, 1], [12, 79, 4], [16, 77, 2], [18, 79, 1], [19, 77, 1], [20, 76, 4], [24, 74, 1], [25, 76, 1], [26, 74, 6]];
const LEAPS = [[0, 72, 4], [4, 81, 4], [8, 74, 4], [12, 86, 4], [16, 72, 4], [20, 79, 4], [24, 72, 8]];
const TURNS = [[0, 67, 3], [3, 68, 1], [4, 67, 2], [6, 71, 2], [8, 72, 3], [11, 71, 1], [12, 72, 4], [16, 71, 2], [18, 72, 1], [19, 71, 1], [20, 68, 2], [22, 67, 2], [24, 68, 1], [25, 67, 7]];

for (const [what, s] of /** @type {[string, any][]} */ ([
  ['a flute turns round a tune', song('Flute, model', 84, TUNE)],
  ['a flute leaps', song('Flute, model', 92, LEAPS, 92)],
  ['a clarinet turns round a tune', song('Clarinet, model', 80, TURNS, 100, 1)],
])) test(what, async () => { assert.equal(clicks(await play(s, 18)), 0, 'clicks'); });
