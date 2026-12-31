// SPDX-License-Identifier: MIT
// Dense-ensemble headroom & flat-pan stereo seating tests (ui/os/doc/note-score.js: S88Score.balanceEnsemble).
//   node tests/score-balance.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

/**
 * @typedef {{ s: number, n: number, l: number, v: number }} ScoreNote
 * @typedef {{ name: string, len: number, notes: ScoreNote[], lanes?: object[] }} ScorePat
 * @typedef {{ name: string, mode: string, level: number, pan: number, depth?: number, sends?: number[], playsInto?: number, patch?: object, patterns: ScorePat[] }} ScoreTrack
 * @typedef {{ id: string, name: string, pats: number[] }} ScoreScene
 * @typedef {{ scene: string, bars: number }} ScoreSection
 * @typedef {{ type: string, mix: number, p: number[] }} ScoreInsert
 * @typedef {{ name: string, color: string, level: number, inserts: ScoreInsert[] }} ScoreBus
 * @typedef {{ name: string, bpm: number, key: number, scale: string, meter: { num: number, den: number }, tracks: ScoreTrack[], scenes: ScoreScene[], sections: ScoreSection[], buses?: ScoreBus[] }} ScoreSong
 */

const require = createRequire(import.meta.url);
Reflect.set(globalThis, 'window', globalThis);
for (const f of [
  'model.js', 'os/doc/ops.js', 'os/doc/names.js', 'os/music/automata.js',
  'os/doc/sub-life.js', 'os/doc/sub-types.js', 'os/doc/sends-to-buses.js',
  'os/doc/schema.js', 'os/doc/edits.js', 'os/music/tuning-line.js',
  'os/doc/gm-table.js', 'os/doc/score-marks.js', 'os/doc/note-score.js',
  'os/core/spl.js', 'os/doc/song-spl.js',
]) require('../ui/' + f);

/** @type {{ balanceEnsemble(song: ScoreSong, opts?: { ringOut?: boolean }): void }} */
const Score = Reflect.get(globalThis, 'S88Score');
/** @type {{ validate(song: ScoreSong): string[] }} */
const Schema = Reflect.get(globalThis, 'S88Schema');
/** @type {{ build(spec: object): ScoreSong }} */
const SongSpl = Reflect.get(globalThis, 'S88SongSpl');

/** Helper to build a minimal valid song via SongSpl.build. @param {object} spec @returns {ScoreSong} */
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
  /** @type {[number, number][]} */
  const before = song.tracks.map(t => [t.level, t.pan]);
  Score.balanceEnsemble(song);
  assert.deepEqual(song.tracks.map(t => t.level), before.map(x => x[0]), 'levels unchanged');
  // 4 flat-panned tracks gently fan across stereo
  assert.ok((song.tracks[0]?.pan ?? 0) < 0 && (song.tracks[3]?.pan ?? 0) > 0, '4 flat melodic tracks fan across stereo');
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
  const levels = song.tracks.map(t => t.level);
  const pans = song.tracks.map(t => t.pan);
  assert.ok(levels.every(l => l >= 20 && l <= 30), 'levels scaled to 20..30: ' + levels.join(','));
  assert.ok(Math.min(...pans) <= -50, 'leftmost pan <= -50: ' + Math.min(...pans));
  assert.ok(Math.max(...pans) >= 50 || Math.abs(pans[15] ?? 0) < Math.abs(pans[0] ?? 0), 'right side fanned');
  // Bass track (index 15, mean pitch < 48) is pulled closer to center than track 0 (symmetric edge)
  assert.ok(Math.abs(pans[15] ?? 0) < Math.abs(pans[0] ?? 0) * 0.6, `bass track pulled near center: ${pans[15]} vs ${pans[0]}`);
  assert.deepEqual(Schema.validate(song), []);

  // Idempotent on second call
  const snap = JSON.stringify({ levels, pans });
  Score.balanceEnsemble(song);
  assert.deepEqual(
    JSON.stringify({
      levels: song.tracks.map(t => t.level),
      pans: song.tracks.map(t => t.pan),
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
  assert.deepEqual(intentional.tracks.map(t => t.pan), [-40, 0, 0, 0]);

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
  assert.deepEqual(withLane.tracks.map(t => t.pan), [0, 0, 0, 0]);
});

test('respects playsInto: counts routed voices in polyphony without touching follower track', () => {
  /** @type {Partial<ScoreTrack>[]} */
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
  assert.ok((song.tracks[0]?.level ?? 80) < 50, 'target track level scaled down: ' + song.tracks[0]?.level);
  assert.equal(song.tracks[0]?.pan, 0, 'single sounding track stays centered');
  for (let i = 1; i < 16; ++i) {
    assert.equal(song.tracks[i]?.playsInto, 0);
    assert.equal(song.tracks[i]?.level, 80, 'playsInto track level untouched');
    assert.equal(song.tracks[i]?.pan, 0, 'playsInto track pan untouched');
  }
  assert.deepEqual(Schema.validate(song), []);
});

test('dense choral score gets semicircular depth, cathedral VERBLAB, lifted sends, and ring-out tail', () => {
  const genericVb = () => ({
    type: 'VERBLAB',
    mix: 100,
    p: [
      53.899217, 41.5, 12, 100, 18.181818, 50, 30, 0, 71.428571, 0,
      64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0,
      42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0,
      42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 75, 0, 0,
    ],
  });
  const makeChoir = () => makeSong({
    buses: [
      { name: 'Delay', color: 'TEAL', level: 50, inserts: [] },
      { name: 'Mod', color: 'SKY', level: 60, inserts: [] },
      { name: 'Hall', color: 'PURPLE', level: 65, inserts: [genericVb()] },
    ],
    tracks: Array.from({ length: 8 }, (_, i) => ({
      name: 'Choir ' + (i + 1),
      mode: 'POLY',
      level: 79,
      pan: 0,
      sends: [0, 0, 20],
      patch: { name: 'Choir aahs, model', ops: [{ type: 'FORMANT', wave: 4, cons: 127 }] },
      patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 55 + i * 2, l: 16, v: 74 }] }],
    })),
    scenes: [{ id: 's1', name: 'A', pats: Array(8).fill(0) }],
    sections: [{ scene: 's1', bars: 1 }],
  });

  // Default call (without ringOut) upgrades staging & cathedral hall without changing bar count
  const noTail = makeChoir();
  Score.balanceEnsemble(noTail);
  assert.equal(noTail.sections.length, 1, 'default balanceEnsemble does not append extra bars');
  assert.ok((noTail.tracks[3]?.depth ?? 0) > (noTail.tracks[0]?.depth ?? 0), 'middle tracks seated deeper than outer wings');
  assert.ok((noTail.tracks[4]?.depth ?? 0) > (noTail.tracks[7]?.depth ?? 0), 'symmetric semicircular depth');
  assert.ok((noTail.buses?.[2]?.inserts[0]?.p[1] ?? 0) >= 70, 'VERBLAB decay upgraded to cathedral hall');
  assert.ok((noTail.buses?.[2]?.level ?? 0) >= 75, 'VERBLAB bus level lifted');
  assert.ok(noTail.tracks.every(t => (t.sends?.[2] ?? 0) >= 32 && (t.sends?.[2] ?? 0) <= 44), 'depth-graded sends 32..44');
  assert.ok((noTail.tracks[3]?.sends?.[2] ?? 0) > (noTail.tracks[0]?.sends?.[2] ?? 0), 'center arc sends more into hall');
  assert.deepEqual(Schema.validate(noTail), []);

  // With { ringOut: true }, appends a silent REVERB TAIL section and stays idempotent
  const withTail = makeChoir();
  Score.balanceEnsemble(withTail, { ringOut: true });
  assert.equal(withTail.sections.length, 2, 'appends ring-out tail section');
  const tailSec = withTail.sections[1];
  const tailSc = withTail.scenes.find(s => s.id === tailSec?.scene);
  assert.equal(tailSc?.name, 'REVERB TAIL');
  assert.ok((tailSec?.bars ?? 0) >= 2 && (tailSec?.bars ?? 0) <= 4, 'tail is 2..4 bars: ' + tailSec?.bars);
  assert.ok(tailSc?.pats.every(p => p === -1), 'tail scene is silent');
  assert.deepEqual(Schema.validate(withTail), []);

  const snap = JSON.stringify(withTail);
  Score.balanceEnsemble(withTail, { ringOut: true });
  assert.equal(JSON.stringify(withTail), snap, 'balanceEnsemble({ ringOut: true }) is idempotent');
});

test('non-choral 4-part scores keep their original VERBLAB decay', () => {
  const vb = {
    type: 'VERBLAB',
    mix: 100,
    p: [
      53.899217, 41.5, 12, 100, 18.181818, 50, 30, 0, 71.428571, 0,
      64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0,
      42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0,
      42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 75, 0, 0,
    ],
  };
  const strings = makeSong({
    buses: [{ name: 'Hall', color: 'PURPLE', level: 65, inserts: [vb] }],
    tracks: ['Violin 1', 'Violin 2', 'Viola', 'Cello'].map((name, i) => ({
      name,
      mode: 'POLY',
      level: 80,
      pan: 0,
      sends: [20],
      patch: { name: name + ', model', ops: [{ type: 'PHYS', wave: 1 }] },
      patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60 + i * 3, l: 16, v: 80 }] }],
    })),
    scenes: [{ id: 's1', name: 'A', pats: [0, 0, 0, 0] }],
    sections: [{ scene: 's1', bars: 1 }],
  });
  Score.balanceEnsemble(strings, { ringOut: true });
  assert.equal(strings.buses?.[0]?.inserts[0]?.p[1], 41.5, 'non-choral hall decay untouched');
  assert.equal(strings.buses?.[0]?.level, 65, 'non-choral bus level untouched');
  assert.equal(strings.tracks[0]?.sends?.[0], 20, 'non-choral sends untouched');
  assert.equal(strings.sections.length, 1, 'no cathedral ring-out appended for dry/medium room');
});
