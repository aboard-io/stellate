// Free-Form linear tracks, lifted ceilings (32 tracks / 8 send buses / VCA), schema validation,
// and all 15 undoable commands tested via tests/headless.js.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const FF = require('../ui/os/doc/freeform.js');
const headless = require('./headless.js');

const near = (a, b, eps = 1e-3, msg = '') =>
  assert(Math.abs(a - b) <= eps, `${msg}: expected ${a} ≈ ${b} (eps=${eps})`);

// 1. Pure S88FreeForm helper checks
{
  const song = {
    bpm: 120,
    tempo: [
      { bar: 0, bpm: 60, to: 'LINE' },
      { bar: 4, bpm: 180, to: 'HOLD' },
    ],
  };
  for (const beat of [0, 1.5, 4, 8.25, 16, 23.75]) {
    const sec = FF.beatsToSeconds(beat, song);
    const back = FF.secondsToBeats(sec, song);
    near(back, beat, 1e-3, `tempo ramp round-trip beat=${beat}`);
  }
  assert.equal(FF.formatSmpte(0, 30), '00:00:00:00');
  assert.equal(FF.formatSmpte(61.5, 30), '00:01:01:15');
  assert.equal(FF.formatSeconds(65.25), '1:05.25');
  assert.equal(FF.formatBeats(4.5), '2.1.3');

  // Warp round-trip
  const pts = FF.normalizeWarpPts([[0, 0], [1, 1.8], [2, 2.2], [4, 4]]);
  for (const x of [0, 0.5, 1, 1.5, 2, 3, 4]) {
    const y = FF.warpSrcToDst(pts, x);
    const back = FF.warpDstToSrc(pts, y);
    near(back, x, 1e-4, `warp round-trip x=${x}`);
  }

  // Fade curves
  for (const curve of FF.FADE_CURVES) {
    near(FF.fadeGain(0, 2, 0.5, 0.5, curve), 0, 1e-6, `${curve} start`);
    near(FF.fadeGain(1, 2, 0.5, 0.5, curve), 1, 1e-6, `${curve} mid`);
    near(FF.fadeGain(2, 2, 0.5, 0.5, curve), 0, 1e-6, `${curve} end`);
  }

  // Split & convert
  const clip = FF.tidyClip({
    id: 'c1', start: 1.0, dur: 4.0, offset: 0.5, rate: 1,
    notes: [{ t: 0.5, dur: 0.5, pitch: 60, vel: 100 }, { t: 1.5, dur: 1.0, pitch: 64, vel: 90 }],
    cc: [{ t: 0.2, cc: 1, val: 40 }, { t: 2.5, cc: 1, val: 90 }],
    warpPts: [[0, 0], [2, 2], [4, 4]],
    fadeIn: 0.5, fadeOut: 0.5,
  });
  const [left, right] = FF.splitClip(clip, 3.0);
  near(left.start, 1.0, 1e-6); near(left.dur, 2.0, 1e-6);
  near(right.start, 3.0, 1e-6); near(right.dur, 2.0, 1e-6);
  near(right.offset, 2.5, 1e-6);
  assert.equal(left.notes.length, 2); // second note split across boundary
  assert.equal(right.notes.length, 1);
  assert.equal(left.cc.length, 1);
  assert.equal(right.cc.length, 1);

  const conv = FF.convertClipTimeBase(clip, 'SECONDS', 'BEATS', { bpm: 120, tempo: [] });
  near(conv.start, 2.0, 1e-5); near(conv.dur, 8.0, 1e-5);
  const backSec = FF.convertClipTimeBase(conv, 'BEATS', 'SECONDS', { bpm: 120, tempo: [] });
  near(backSec.start, 1.0, 1e-5); near(backSec.dur, 4.0, 1e-5);
  console.log('freeform helpers: ok');
}

// 2. Schema & commands via headless host
const H = headless.boot();
await H.ready;

const M = H.M;
const C = globalThis.S88C;
const Doc = globalThis.S88Doc;
const Sch = globalThis.S88Schema;

// Backward compatibility: legacy PARAMS 0..272 & 16-track song
assert.equal(M.MAX_TRACKS, 32);
assert.equal(M.MAX_FX, 8);
assert.equal(M.LEGACY_TRACKS, 16);
assert.equal(M.LEGACY_FX, 3);
assert.equal(M.NUM_LEGACY_PARAMS, 273);
assert.equal(M.PARAMS[240].id, 'master');
assert.equal(M.PARAMS[241].id, 'returnA');
assert.equal(M.PARAMS[269].id, 'masterEqLow');
assert.equal(M.PARAMS[272].id, 'masterEqHigh');
assert.equal(M.PARAMS[273].id, 't17_level');

const river = JSON.parse(readFileSync(new URL('../ui/songs/river.json', import.meta.url), 'utf8'));
const migRiver = Sch.migrate(river);
assert.deepEqual(Sch.validate(migRiver), [], 'existing 16-track/3-bus song validates cleanly');

// Lifted ceiling song: 32 tracks, 8 send buses, pre/post sendPre, group VCA
{
  const big = M.initSong(32);
  big.fx = Array.from({ length: 8 }, () => ({ type: 'OFF', p: [50, 50, 50, 50], ret: 70, sync: 0, div: 0, feed: 0 }));
  big.fxOrder = [0, 1, 2, 3, 4, 5, 6, 7];
  big.groups = [{ name: 'DRUMS', level: 85, vca: 125, pan: 0, out: 0, sends: [0, 0, 0, 10, 0, 0, 0, 0], sendPre: [0, 1, 0, 1, 0, 0, 0, 0], mute: 0, solo: 0, inserts: [] }];
  big.tracks[0].vca = 1;
  big.tracks[0].sends = [10, 20, 30, 40, 50, 60, 70, 80];
  big.tracks[0].sendPre = [1, 0, 1, 0, 1, 0, 1, 0];
  big.markers = [
    { id: 'mk1', name: 'INTRO', timeBase: 'SECONDS', at: 0, color: '' },
    { id: 'mk2', name: 'DROP', timeBase: 'BEATS', at: 16, color: '#cf3a1c' },
  ];
  assert.deepEqual(Sch.validate(big), [], '32-track/8-bus/VCA song validates cleanly');

  big.markers.push({ id: 'mk1', name: 'DUP', timeBase: 'SECONDS', at: 2, color: '' });
  assert(Sch.validate(big).some(e => e.includes('twice')), 'duplicate marker ID rejected');
  console.log('schema & ceilings: ok');
}

// Execute all 15 commands + verify undo/redo
const run = (id, args) => {
  assert(C.can(id, args), `cannot run ${id}: ${C.whyNot(id, args)}`);
  assert(C.exec(id, args), `exec failed: ${id}`);
  assert.deepEqual(Sch.validate(M.song), [], `schema valid after ${id}`);
};

const n0 = M.song.tracks.length;

// 1. track.addFree (MIDI & AUDIO)
run('track.addFree', { freeKind: 'MIDI', timeBase: 'SECONDS', name: 'FREE SYNTH' });
assert.equal(M.song.tracks.length, n0 + 1);
const tMidi = n0;
assert.equal(M.song.tracks[tMidi].free, 1);
assert.equal(M.song.tracks[tMidi].freeKind, 'MIDI');
assert.equal(M.song.tracks[tMidi].timeBase, 'SECONDS');
assert(M.song.scenes.every(sc => sc.pats[tMidi] === -1), 'free track rests in session scenes');

run('track.addFree', { freeKind: 'AUDIO', timeBase: 'BEATS', name: 'FREE VOX' });
const tAud = n0 + 1;
assert.equal(M.song.tracks[tAud].freeKind, 'AUDIO');
assert.equal(M.song.tracks[tAud].mode, 4);

// 2. track.setTimeBase (with conversion)
run('free.clipAdd', { t: tMidi, clip: { id: 'fc_test', name: 'Intro', start: 2.0, dur: 4.0, notes: [{ t: 0.5, dur: 0.5, pitch: 60, vel: 100 }] } });
run('track.setTimeBase', { t: tMidi, timeBase: 'BEATS', convert: true });
assert.equal(M.song.tracks[tMidi].timeBase, 'BEATS');
const cConv = M.song.tracks[tMidi].freeClips[0];
assert(Math.abs(cConv.start - FF.secondsToBeats(2.0, M.song)) < 1e-2, 'clip converted to BEATS');
run('track.setTimeBase', { t: tMidi, timeBase: 'SMPTE', fps: 29.97, convert: false });
assert.equal(M.song.tracks[tMidi].timeBase, 'SMPTE');
assert.equal(M.song.tracks[tMidi].fps, 29.97);

// 3. track.autoMode
for (const m of ['TOUCH', 'LATCH', 'WRITE', 'READ']) {
  run('track.autoMode', { t: tMidi, autoMode: m });
  assert.equal(M.song.tracks[tMidi].autoMode, m);
}

// 4-9. clipMove, clipResize, clipSet, clipWarp, clipSplit, clipRemove
run('free.clipMove', { t: tMidi, id: 'fc_test', start: 1.25 });
near(M.song.tracks[tMidi].freeClips[0].start, 1.25, 1e-6);

run('free.clipResize', { t: tMidi, id: 'fc_test', dur: 6.5, offset: 0.25 });
near(M.song.tracks[tMidi].freeClips[0].dur, 6.5, 1e-6);
near(M.song.tracks[tMidi].freeClips[0].offset, 0.25, 1e-6);

run('free.clipSet', { t: tMidi, id: 'fc_test', set: { gainDb: -3.5, fadeIn: 0.4, fadeOut: 0.6, fadeCurve: 'SCURVE', loop: 1, name: 'Lead Take' } });
{
  const cl = M.song.tracks[tMidi].freeClips[0];
  near(cl.gainDb, -3.5, 1e-6);
  assert.equal(cl.fadeCurve, 'SCURVE');
  assert.equal(cl.loop, 1);
  assert.equal(cl.name, 'Lead Take');
}

run('free.clipWarp', { t: tMidi, id: 'fc_test', warpPts: [[0, 0], [2, 2.5], [6.5, 6.5]] });
assert.equal(M.song.tracks[tMidi].freeClips[0].warpPts.length, 3);

// 10-12. noteAdd, noteEdit, noteRemove
run('free.noteAdd', { t: tMidi, id: 'fc_test', note: { t: 1.0, dur: 0.75, pitch: 67, vel: 112, chan: 0, bend: 100 } });
assert.equal(M.song.tracks[tMidi].freeClips[0].notes.length, 2);
run('free.noteEdit', { t: tMidi, id: 'fc_test', i: 1, note: { pitch: 72, vel: 120 } });
assert.equal(M.song.tracks[tMidi].freeClips[0].notes[1].pitch, 72);
assert.equal(M.song.tracks[tMidi].freeClips[0].notes[1].vel, 120);
run('free.noteRemove', { t: tMidi, id: 'fc_test', i: 1 });
assert.equal(M.song.tracks[tMidi].freeClips[0].notes.length, 1);

// Split + Remove
run('free.clipSplit', { t: tMidi, id: 'fc_test', at: 4.0 });
assert.equal(M.song.tracks[tMidi].freeClips.length, 2);
const splitRightId = M.song.tracks[tMidi].freeClips[1].id;
run('free.clipRemove', { t: tMidi, id: splitRightId });
assert.equal(M.song.tracks[tMidi].freeClips.length, 1);

// Undo/redo sanity check
assert(Doc.canUndo());
Doc.undo();
assert.equal(M.song.tracks[tMidi].freeClips.length, 2, 'undo restores removed clip');
Doc.redo();
assert.equal(M.song.tracks[tMidi].freeClips.length, 1, 'redo removes clip again');

// 14-15. marker.add, marker.remove
run('marker.add', { id: 'm_a', name: 'Chorus', timeBase: 'SECONDS', at: 12.34 });
assert.equal(M.song.markers.length, 1);
run('marker.remove', { id: 'm_a' });
assert.equal(M.song.markers.length, 0);
Doc.undo();
assert.equal(M.song.markers.length, 1, 'undo restores marker');

console.log('freeform commands & undo/redo: ok (all 15 commands)');
// a song of 20 tracks opens as it was saved: none folded away; a pad dropped in a scene on track 18 stays dropped; a fifth
// effect is in the order, and a send to it can be taken back
while (M.song.tracks.length < 20) run('track.add', { mode: 0 });
assert.equal(window.S88Schema.migrate(JSON.parse(JSON.stringify(M.song))).tracks.length, 20, 'twenty tracks open as twenty');
run('fx.add', {}); run('fx.add', {});
assert.equal(M.fxOrderOf(M.song).join(), '0,1,2,3,4');
assert(M.song.tracks.every(t => t.sends.length === 5), 'every track has a send to each');
run('track.send', { t: 18, k: 4, value: 40 }); assert.equal(M.song.tracks[18].sends[4], 40);
Doc.undo(); assert.equal(M.song.tracks[18].sends[4], 0);
run('fx.order', { from: 4, to: 0 }); assert.equal(M.fxOrderOf(M.song)[0], 4);
run('group.add', {}); run('track.vca', { t: 18, value: 1 }); run('group.vca', { g: 0, value: 50 });
run('group.remove', { g: 0 }); assert.equal(M.song.tracks[18].vca, 0, 'a removed group is followed by none');
console.log('more than 16 tracks and 3 effects: ok');
process.exit(0);
