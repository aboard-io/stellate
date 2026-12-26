// Bidirectional DAWproject (.dawproject) round-trip test.
// Verifies pure-JS ZIP (stored sync + deflate-raw async + CRC32 tamper detection),
// XML export, re-import, tracks, notes, tempo map, meter, markers, mixer levels/pans/sends,
// Free-Form clips, and embedded WAV audio references.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S88Zip = require('../ui/os/export/zip.js');
const S88SubTypes = require('../ui/os/doc/sub-types.js');
const S88DawProject = require('../ui/os/export/dawproject.js');

Object.assign(globalThis, { S88Zip, S88SubTypes, S88DawProject });

// 1. ZIP stored + deflate-raw + CRC32 tamper detection
{
  const entries = [
    { name: 'hello.txt', data: 'Hello DAWproject! '.repeat(20) },
    { name: 'audio/bin.wav', data: new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4, 5, 6]) },
  ];
  const syncZip = S88Zip.write(entries);
  assert(S88Zip.isZip(syncZip));
  const rSync = S88Zip.read(syncZip);
  assert.equal(new TextDecoder().decode(rSync.get('hello.txt')), 'Hello DAWproject! '.repeat(20));
  assert.deepEqual([...rSync.get('audio/bin.wav')], [82, 73, 70, 70, 1, 2, 3, 4, 5, 6]);

  const asyncZip = await S88Zip.writeAsync(entries);
  assert(asyncZip.length < syncZip.length, 'deflate-raw actually compressed repetitive text');
  const rAsync = await S88Zip.readAsync(asyncZip);
  assert.equal(new TextDecoder().decode(rAsync.get('hello.txt')), 'Hello DAWproject! '.repeat(20));
  assert.deepEqual([...rAsync.get('audio/bin.wav')], [82, 73, 70, 70, 1, 2, 3, 4, 5, 6]);

  // Corrupt one byte inside stored file data and confirm CRC mismatch throws
  const bad = syncZip.slice();
  bad[45] ^= 0xFF;
  assert.throws(() => S88Zip.read(bad), /CRC32 mismatch/);
  console.log('ok   S88Zip stored + deflate-raw + CRC32 tamper detection');
}

// 2. Full multi-track round-trip with tempo map, mixer levels/pans/sends, markers, Free-Form & WAV take
{
  const fakeWav = new Uint8Array(64);
  fakeWav.set(new TextEncoder().encode('RIFF'), 0);
  fakeWav.set(new TextEncoder().encode('WAVE'), 8);

  const song = {
    name: 'ROUNDTRIP DEMO',
    bpm: 118,
    key: 2,
    scale: 'DORIAN',
    meter: { num: 3, den: 4 },
    tempo: [
      { bar: 0, bpm: 118, to: 'HOLD' },
      { bar: 3.75, bpm: 118, to: 'LINE' },
      { bar: 4, bpm: 24, to: 'LINE' },
      { bar: 4, bpm: 128, to: 'LINE' },
    ],
    master: 90,
    fx: [
      { type: 'PING-PONG', ret: 55 },
      { type: 'ENSEMBLE', ret: 45 },
      { type: 'HALL', ret: 72 },
    ],
    tracks: [
      {
        name: 'DRUMS', color: 'RED', mode: 3, level: 82, pan: 0, sends: [10, 0, 18], div: 1,
        patterns: [{ name: 'BEAT', len: 16, notes: [{ s: 0, n: 0, l: 1, v: 110 }, { s: 4, n: 2, l: 1, v: 98 }, { s: 8, n: 0, l: 1, v: 105 }] }],
      },
      {
        name: 'BASS', color: 'SKY', mode: 1, level: 74, pan: -20, sends: [5, 12, 22], div: 1,
        patterns: [{ name: 'LINE', len: 16, notes: [{ s: 0, n: 38, l: 4, v: 104 }, { s: 8, n: 41, l: 4, v: 96 }] }],
      },
      {
        name: 'PIANO', color: 'YELLOW', mode: 0, level: 68, pan: 36, sends: [25, 0, 40], div: 1,
        patterns: [{ name: 'CHORD', len: 16, notes: [{ s: 0, n: 62, l: 8, v: 90 }, { s: 0, n: 65, l: 8, v: 88 }, { s: 0, n: 69, l: 8, v: 92 }] }],
        freeClips: [{ name: 'TAIL', at: 64, len: 16, notes: [{ s: 0, n: 74, l: 8, v: 85 }] }],
      },
    ],
    scenes: [
      { id: 's1', name: 'INTRO', color: 'GREEN', pats: [0, 0, 0] },
      { id: 's2', name: 'VERSE', color: 'BLUE', pats: [0, 0, 0] },
    ],
    sections: [
      { scene: 's1', bars: 4, repeat: 1 },
      { scene: 's2', bars: 4, repeat: 1 },
    ],
  };

  const exp = await S88DawProject.exportProject(song, {
    audio: [{ name: 'vocal.wav', bytes: fakeWav, track: 2, rate: 48000, frames: 48000, time: 0, duration: 4 }],
  });
  assert(exp.entries.includes('metadata.xml'));
  assert(exp.entries.includes('project.xml'));
  assert(exp.entries.includes('audio/vocal.wav'));

  const imp = await S88DawProject.importProject(exp.bytes);
  assert.equal(imp.song.name, 'ROUNDTRIP DEMO');
  assert.equal(imp.song.bpm, 118);
  assert.deepEqual(imp.song.meter, { num: 3, den: 4 });
  // a pause goes out as it is and comes back as it was, in three-four too: its fall is a slope, its end a step at one place
  assert.deepEqual(imp.song.tempo, song.tempo);

  assert.equal(imp.song.tracks.length, 3);
  assert.equal(imp.song.tracks[0].name, 'DRUMS');
  assert.equal(imp.song.tracks[0].mode, 3);
  assert.equal(imp.song.tracks[1].name, 'BASS');
  assert(Math.abs(imp.song.tracks[1].level - 74) <= 1, 'bass level round-trips');
  assert(Math.abs(imp.song.tracks[1].pan - (-20)) <= 1, 'bass pan round-trips');
  assert.deepEqual(imp.song.tracks[1].sends, [5, 12, 22]);
  assert(Math.abs(imp.song.tracks[2].pan - 36) <= 1, 'piano pan round-trips');
  assert.deepEqual(imp.song.tracks[2].sends, [25, 0, 40]);

  // Verify notes preserved (piano arranged + free clip note!)
  const pianoNotes = imp.song.tracks[2].patterns.flatMap(p => p.notes);
  assert(pianoNotes.some(n => n.n === 74), 'free-form clip note round-tripped');
  assert(pianoNotes.filter(n => n.n === 62).length >= 8, 'arranged piano chords round-tripped');
  assert(imp.song.tracks[0].patterns.flatMap(p => p.notes).every(n => n.n >= 0 && n.n <= 15), 'drum pad indices round-tripped');
  assert.equal(imp.audioFiles.length, 1);
  assert.deepEqual([...imp.audioFiles[0].bytes], [...fakeWav]);
  assert.equal(imp.song.scenes[0].name, 'INTRO');
  assert.equal(imp.song.scenes[1].name, 'VERSE');
  console.log(`ok   multi-track DAWproject round-trip (${imp.report.notes} notes, ${imp.song.tracks.length} tracks, ${imp.audioFiles.length} audio file)`);
}

// 3. Round-trip real ui/songs/river.json
{
  const river = JSON.parse(readFileSync(new URL('../ui/songs/river.json', import.meta.url), 'utf8'));
  const exp = await S88DawProject.exportProject(river);
  const imp = await S88DawProject.importProject(exp.bytes);
  assert.equal(imp.song.name, river.name);
  assert.equal(imp.song.bpm, river.bpm);
  assert.equal(imp.song.tracks.length, river.tracks.length);
  assert(imp.report.notes > 100, 'river has >100 notes round-tripped: ' + imp.report.notes);
  console.log(`ok   river.json -> .dawproject -> song (${imp.song.tracks.length} tracks, ${imp.report.notes} notes, ${exp.bytes.length} B zip)`);
}

console.log('dawproject: all checks passed');
