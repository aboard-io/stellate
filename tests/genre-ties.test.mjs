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

// where the chord stays, a held note does say the next syllable
const drone = B.build(null, { genre: 'DRONE', seed: 2 }), lead = drone.tracks[drone.band.members[3]];
/** @type {{ w?: string }[]} */
const sung = lead.patterns.flatMap((/** @type {{ notes: { w?: string }[] }} */ p) => p.notes).filter((/** @type {{ w?: string }} */ n) => n.w);
assert.equal(sung.length, 28, 'over one chord every syllable is sung');
console.log('ok   a held note is said again where the chord stays');

// an instrument that stands in for a singer keeps the singer's octave only where that suits it
/** @type {[string, number, number][]} */
const standIns = [['ARS NOVA', 1, 36], ['WHISPER RAP', 3, 53]];
for (const [genre, seat, low] of standIns) {
  const made = B.build(null, { genre, seed: 1 });
  const lowest = Math.min(...B.flatten(made, made.band.members[seat]).flat().map((/** @type {{ n: number }} */ n) => n.n));
  assert.ok(lowest >= low, `${genre}: its stand-in goes down to ${lowest}, and reaches ${low}`);
}
console.log('ok   stand-ins for singers play where they can');

// half of a 3/4 bar ends inside a beat: what follows the chords changes with them there, as it was written
const hymn = B.build(null, { genre: 'HYMN', seed: 3 });
assert.deepEqual(hymn.progs[0].chords.slice(1, 3).map((/** @type {{ beats: number }} */ c) => c.beats), [1.5, 1.5]);
const bar = B.flatten(hymn, 1)[1].map((/** @type {{ s: number, n: number }} */ n) => [n.s, n.n]);
assert.deepEqual(bar, [[6, 48], [6, 53], [6, 57], [8, 48], [8, 53], [8, 57]], 'the second half of the bar is F, from its first note');
console.log('ok   a chord that changes inside a beat is played from there');
