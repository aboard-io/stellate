// SPDX-License-Identifier: MIT
// Dense-ensemble headroom & flat-pan stereo seating tests (ui/os/doc/note-score.js: S88Score.balanceEnsemble).
//   node tests/score-balance.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const g = /** @type {any} */ (globalThis);
g.window = g;
for (const f of [
  'model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js',
  'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/sends-to-buses.js',
  'os/doc/schema.js', 'os/doc/edits.js', 'os/music/tuning-line.js',
  'os/doc/gm-table.js', 'os/doc/score-marks.js', 'os/doc/note-score.js',
  'os/core/spl.js', 'os/doc/song-spl.js',
]) require('../ui/' + f);

const { S88Score: Score, S88Schema: Schema, S88SongSpl: SongSpl } = g;

/** Helper to build a minimal valid song via SongSpl.build. @param {any} spec */
const makeSong = (spec) => SongSpl.build({
  name: 'TEST',
  bpm: 120,
  key: 0,
  scale: 'MAJOR',
  meter: { num: 4, den: 4 },
  ...spec,
});

test('1-4 voice ensemble is left completely untouched', () => {
  const song = makeSong({
    tracks: [0, 1, 2, 3].map(i => ({
      name: 'V' + (i + 1),
      mode: 'POLY',
      level: 80,
      pan: 0,
      patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 48 + i * 7, l: 16, v: 80 }] }],
    })),
    scenes: [{ id: 's1', name: 'A', pats: [0, 0, 0, 0] }],
    sections: [{ scene: 's1', bars: 1 }],
  });
  const before = song.tracks.map((/** @type {any} */ t) => [t.level, t.pan]);
  Score.balanceEnsemble(song);
  assert.deepEqual(song.tracks.map((/** @type {any} */ t) => t.level), before.map(x => x[0]), 'levels unchanged');
  // 4 flat-panned tracks gently fan across stereo
  assert.ok(song.tracks[0].pan < 0 && song.tracks[3].pan > 0, '4 flat melodic tracks fan across stereo');
  assert.deepEqual(Schema.validate(song), []);
});

test('16-track 40-voice uniform flat-pan score scales headroom and fans stereo', () => {
  // 16 tracks holding 39 simultaneous notes (like Spem in alium: 7 tracks with 3 notes, 9 with 2 = 39)
  const counts = [2, 2, 2, 4, 2, 3, 3, 2, 2, 2, 4, 2, 2, 4, 2, 2];
  const tracks = counts.map((cnt, i) => ({
    name: 'T' + (i + 1),
    mode: 'POLY',
    level: 79,
    pan: 0,
    patterns: [{
      name: 'TUTTI',
      len: 16,
      notes: Array.from({ length: cnt }, (_, k) => ({
        s: 0,
        n: i === 15 ? 38 + k * 2 : 52 + ((i + k * 3) % 24),
        l: 16,
        v: 74,
      })),
    }],
  }));
  const song = makeSong({
    tracks,
    scenes: [{ id: 's1', name: 'TUTTI', pats: tracks.map(() => 0) }],
    sections: [{ scene: 's1', bars: 1 }],
  });

  Score.balanceEnsemble(song);
  const levels = song.tracks.map((/** @type {any} */ t) => t.level);
  const pans = song.tracks.map((/** @type {any} */ t) => t.pan);
  assert.ok(levels.every((/** @type {number} */ l) => l >= 20 && l <= 30), 'levels scaled to 20..30: ' + levels.join(','));
  assert.ok(Math.min(...pans) <= -50, 'leftmost pan <= -50: ' + Math.min(...pans));
  assert.ok(Math.max(...pans) >= 50 || Math.abs(pans[15]) < Math.abs(pans[0]), 'right side fanned');
  // Bass track (index 15, mean pitch < 48) is pulled closer to center than track 0 (symmetric edge)
  assert.ok(Math.abs(pans[15]) < Math.abs(pans[0]) * 0.6, `bass track pulled near center: ${pans[15]} vs ${pans[0]}`);
  assert.deepEqual(Schema.validate(song), []);

  // Idempotent on second call
  const snap = JSON.stringify({ levels, pans });
  Score.balanceEnsemble(song);
  assert.deepEqual(
    JSON.stringify({
      levels: song.tracks.map((/** @type {any} */ t) => t.level),
      pans: song.tracks.map((/** @type {any} */ t) => t.pan),
    }),
    snap,
    'balanceEnsemble is idempotent'
  );
});

test('preserves intentional panning and PAN lanes', () => {
  const intentional = makeSong({
    tracks: [0, 1, 2, 3].map((i) => ({
      name: 'P' + i,
      mode: 'POLY',
      level: 80,
      pan: i === 0 ? -40 : 0,
      patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60 + i, l: 16, v: 80 }] }],
    })),
    scenes: [{ id: 's1', name: 'A', pats: [0, 0, 0, 0] }],
    sections: [{ scene: 's1', bars: 1 }],
  });
  Score.balanceEnsemble(intentional);
  assert.deepEqual(intentional.tracks.map((/** @type {any} */ t) => t.pan), [-40, 0, 0, 0]);

  const withLane = makeSong({
    tracks: [0, 1, 2, 3].map((i) => ({
      name: 'L' + i,
      mode: 'POLY',
      level: 80,
      pan: 0,
      patterns: [{
        name: 'A',
        len: 16,
        notes: [{ s: 0, n: 60 + i, l: 16, v: 80 }],
        ...(i === 1 ? { lanes: [{ dst: 'PAN', vals: Array(16).fill(10), play: 'LOOP', on: 1 }] } : {}),
      }],
    })),
    scenes: [{ id: 's1', name: 'A', pats: [0, 0, 0, 0] }],
    sections: [{ scene: 's1', bars: 1 }],
  });
  Score.balanceEnsemble(withLane);
  assert.deepEqual(withLane.tracks.map((/** @type {any} */ t) => t.pan), [0, 0, 0, 0]);
});

test('respects playsInto: counts routed voices in polyphony without touching follower track', () => {
  const tracks = [];
  // 1 sounding track + 15 playsInto tracks = 16 simultaneous voices on track 0
  tracks.push({
    name: 'CHOIR',
    mode: 'POLY',
    level: 80,
    pan: 0,
    patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60, l: 16, v: 80 }] }],
  });
  for (let i = 1; i < 16; ++i) {
    tracks.push({
      name: 'V' + i,
      mode: 'POLY',
      playsInto: 0,
      patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 50 + i, l: 16, v: 80 }] }],
    });
  }
  const song = makeSong({
    tracks,
    scenes: [{ id: 's1', name: 'A', pats: tracks.map(() => 0) }],
    sections: [{ scene: 's1', bars: 1 }],
  });
  Score.balanceEnsemble(song);
  assert.ok(song.tracks[0].level < 50, 'target track level scaled down: ' + song.tracks[0].level);
  assert.equal(song.tracks[0].pan, 0, 'single sounding track stays centered');
  for (let i = 1; i < 16; ++i) {
    assert.equal(song.tracks[i].playsInto, 0);
    assert.equal(song.tracks[i].level, 80, 'playsInto track level untouched');
    assert.equal(song.tracks[i].pan, 0, 'playsInto track pan untouched');
  }
  assert.deepEqual(Schema.validate(song), []);
});
