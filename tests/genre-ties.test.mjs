// A note that is held over a barline is not said again there where the line follows the chords: it would move with them.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });

const song = B.build(null, { genre: 'FRANCO-FLEMI', seed: 1 });
const altus = song.band.added.find((/** @type {{ seat?: string }} */ a) => a.seat === 'counter');
const heard = B.flatten(song, altus.track);
assert.equal(song.tracks[altus.track].follow, 'DEGREE');
assert.deepEqual(heard[39].filter((/** @type {{ s: number }} */ n) => n.s === 0), [], 'bar 40 begins with a note that was held from bar 39');
const held = heard[38].at(-1);
assert.ok(held.s + held.l > 16, 'the note of bar 39 is held to its end');
console.log('ok   a held note keeps its pitch over the barline');
