// A jump names its step: a song in 3/4 goes round after two of its own bars, and starts at the one that is asked for.
// S88_ENGINE_DIR=build/NAME node tests/loop-steps.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url), H = require('./headless.js').boot();
await H.ready;
const C = window.S88C, X = (require('../ui/export-core.js'), window.S88Export);
const base = resolve(process.env.S88_ENGINE_DIR || new URL('../ui', import.meta.url).pathname, 's88engine'), rate = 48000, BLOCK = 128;
await C.run('score.begin', { meter: '3/4', key: 'G', bars: 8, bpm: 120 });
await C.run('score.under', { bars: '1-8', chords: 'G C D G G C D G' });
const song = JSON.stringify(window.S88.song), eng = await X.openEngine(require(base + '.js'), { wasm: readFileSync(base + '.wasm') }, rate);
const at = () => { const q = eng.status(); return (q.transport || q).posSteps; }, step = 60 / 120 / 4 * rate;
/** where it is after so many steps have been played @param {number} steps */
const play = steps => { for (let n = 0; n < steps * step; n += BLOCK) eng.process(BLOCK); return at(); };
assert.equal(eng.call('setSong', song), true);
eng.call('transport', { mode: 'SONG', rec: false, metro: false });

// bar 3 of 3/4 begins at step 24: a bar and a half of sixteen
eng.call('locate', { bar: 1.5 }); eng.call('play');
let p = play(2);
assert(Math.abs(p - 26) < 0.3, 'it starts at step 24: ' + p);
// round bars 3 and 4: it leaves at 48 and goes on from 24
eng.call('locate', { bar: 1.5, at: 3 });
p = play(20); assert(Math.abs(p - 46) < 0.4, 'not before its end: ' + p);
p = play(4); assert(Math.abs(p - 26) < 0.5, 'at its end it is at the start again: ' + p);
// an end that is no sixteen-step line
eng.call('locate', { bar: 1.5, at: 2.25 });
p = play(8); assert(Math.abs(p - 34) < 0.6, 'on: ' + p); p = play(4); assert(Math.abs(p - 26) < 0.7, 'round at step 36: ' + p);
// with no end said it waits for the bar, as it did
eng.call('locate', { bar: 0 });
p = play(4); assert(Math.abs(p - 30) < 0.8, 'waits: ' + p); p = play(4); assert(Math.abs(p - 2) < 0.9, 'from the top at step 32: ' + p);
console.log('loop-steps: a jump leaves and lands on the step it is told');
process.exit(0);
