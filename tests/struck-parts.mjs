// Whole-part comparison. S88_ENGINE_DIR=build/keys-engine node tests/struck-parts.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { engine, db, rms, SR } from './table/harness.mjs';
const require = createRequire(import.meta.url);
require('../tools/genre-effects.js');
const band = require('../ui/stellate.js');
const time = require(require.resolve('../ui/os/doc/freeform.js'));
assert(time && typeof time === 'object' && 'beatsToSeconds' in time && typeof time.beatsToSeconds === 'function');

// Pre-KEYS stereo RMS in dBFS, one complete pass of the score.
// Seed 7 except TRAP, whose eighth seed selects the music box.
const reference = {
  Fugue: -27.0227, 'CLUB R&B': -29.6905, TRAP: -23.0672, MINUET: -26.9749, 'PSYCH POP': -29.3249,
  'BAROQUE POP': -24.6498, NURSERY: -40.2924, 'OPERA SERIA': -26.8287, MODINHA: -35.3730, IDM: -27.9696,
  CONTINUO: -26.2592, CONCERTO: -27.5365, SCOTSFIDDLE: -24.9189, MBIRA: -33.8554,
  MUSETTE: -24.6848, POLONAISE: -24.9007, SARABANDE: -25.1252
};
for (const [genre, original] of Object.entries(reference)) {
  const study = band.studies.find((/** @type {{name:string}} */ s) => s.name === genre);
  const song = genre === 'Fugue' ? require('../ui/songs/fugue-stellate.json') :
    study ? band.playStudy(study, 7) : band.build(null, { genre, seed: genre === 'TRAP' ? 8 : 7 });
  const index = song.tracks.findIndex((/** @type {{patch:{instrument?:{id:string}}}} */ t) => ['harpsichord', 'music-box'].includes(t.patch.instrument?.id ?? ""));
  assert(index >= 0, genre);
  // Retain the score, chord changes, tempo map, level lanes, pan and fader.
  for (const sc of song.scenes) sc.pats = [sc.pats[index]];
  song.tracks = [{ ...song.tracks[index], sends: [], out: 0, inserts: [] }];
  song.mix = { dither: 0, comp: 0, limiter: 0, tape: 0, glue: 0 };
  song.buses = [];
  song.fx = [];
  const frames = Math.round(SR * time.beatsToSeconds(song.sections.reduce((/** @type {number} */ beats, /** @type {{bars:number}} */ s) => beats + 4 * s.bars, 0), song));
  const e = await engine(512);
  assert(e.call('setSong', JSON.stringify(song)));
  e.call('transport', { mode: 'SONG' });
  e.call('play');
  let energy = 0;
  for (let i = 0; i < frames; i += 5 * SR) {
    const n = Math.min(5 * SR, frames - i);
    energy += n * rms(e.render(n / SR)) ** 2;
  }
  const level = db(Math.sqrt(energy / frames));
  console.log(genre, level.toFixed(4), (level - original).toFixed(3));
  assert(Math.abs(level - original) <= 1, genre);
}
