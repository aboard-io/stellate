// Bidirectional DAWproject (.dawproject) round-trip test.
// Verifies pure-JS ZIP (stored sync + deflate-raw async + CRC32 tamper detection),
// XML export, re-import, tracks, notes, tempo map, meter, markers, mixer levels/pans/sends,
// Free-Form clips, and embedded WAV audio references.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S88Zip = require('../ui/os/doc/zip.js');
const S88SubTypes = require('../ui/os/doc/sub-types.js');
const M = require('../ui/model.js');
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

  const song = { v: 5,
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
    buses: [
      { name: 'Delaylab', level: 55, inserts: [M.insert({ type: 'DELAYLAB' })] },
      { name: 'Modlab', level: 45, inserts: [M.insert({ type: 'MODLAB' })] },
      { name: 'Verblab', level: 72, inserts: [M.insert({ type: 'VERBLAB' })] },
    ],
    tracks: [
      {
        name: 'DRUMS', color: 'RED', mode: 3, level: 82, pan: 0, sends: [10, 0, 18], div: 1,
        patterns: [{ name: 'BEAT', len: 16, notes: [{ s: 0, n: 0, l: 1, v: 110 }, { s: 4, n: 2, l: 1, v: 98 }, { s: 8, n: 0, l: 1, v: 105 }] }],
      },
      {
        name: 'BASS', patch: { ops: [{type:'OSC'}] }, color: 'SKY', mode: 1, level: 74, pan: -20, sends: [5, 12, 22], div: 1,
        patterns: [{ name: 'LINE', len: 16, notes: [{ s: 0, n: 38, l: 4, v: 104 }, { s: 8, n: 41, l: 4, v: 96 }] }],
      },
      {
        name: 'PIANO', patch: { ops: [{type:'PIANO'}] }, color: 'YELLOW', mode: 0, level: 68, pan: 36, sends: [25, 0, 40], div: 1,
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
  // a bus named for its effect comes back with a Lab the program has, its values filled in
  /** @type {Insert[]} */
  const kept = imp.song.buses.flatMap((/** @type {{ inserts: Insert[] }} */ b) => b.inserts);
  assert(kept.length >= 2 && kept.every(x => M.INSERT_TYPES.some(t => t.name === x.type) && x.p.length > 9), JSON.stringify(kept.map(x => x.type)));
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

// 4. The tempo's slopes to their ends, whole song or part of it; and strings that ring over a section's end
const ringing = { v: 5, name: 'RINGS', bpm: 100, tempo: [{ bar: 0, bpm: 100, to: 'LINE' }, { bar: 4, bpm: 140, to: 'HOLD' }],
  tracks: [{ name: 'GTR', patch: { ops: [{type:'GUITAR'}] }, mode: 0, div: 1, patterns: [{ name: 'A', len: 32, notes: [{ s: 28, n: 40, l: 8, v: 90 }, { s: 24, n: 45, l: 20, v: 90 }] }, { name: 'B', len: 32, notes: [{ s: 6, n: 45, l: 2, v: 90 }, { s: 30, n: 47, l: 8, v: 90 }] }] }],
  scenes: [{ id: 's1', name: 'ONE', pats: [0] }, { id: 's2', name: 'TWO', pats: [1] }, { id: 's3', name: 'REST', pats: [-1] }] };
{
  const of = (song, o) => { const x = S88DawProject.toXml(song, o).projectXml, get = (re) => [...x.matchAll(re)].map(m => m.slice(1).map(Number)); return { tempo: get(/<RealPoint time="([^"]*)" value="([^"]*)"/g), clips: get(/<Clip time="([^"]*)" duration="([^"]*)"/g), notes: get(/<Note time="([^"]*)" duration="([^"]*)" channel="0" key="([^"]*)"/g) }; };
  const song = { ...ringing, sections: [{ scene: 's1', bars: 2 }, { scene: 's2', bars: 2 }] };
  const whole = of(song), part = of(song, { from: 1, to: 3 });
  assert.deepEqual(whole.tempo, [[0, 100], [16, 140]], 'the slope has its far end'); assert.deepEqual(part.tempo, [[0, 110], [8, 130]], 'and a part of it both of its own');
  assert.deepEqual(whole.clips, [[0, 16]], 'one clip, for a string rings from the first section into the second');
  assert.deepEqual(whole.notes, [[7, 2, 40], [6, 3.5, 45], [9.5, 0.5, 45], [15.5, 0.5, 47]], 'it rings as long as it was written to, or until its key is struck again, or to the end');
  const rest = of({ ...ringing, sections: [{ scene: 's2', bars: 2 }, { scene: 's3', bars: 2 }] });
  assert.deepEqual(rest.clips, [[0, 10]], 'before a rest the clip is drawn out'); assert.deepEqual(rest.notes.at(-1), [7.5, 2, 47]);
  // A full project carries the original notes as well as the played notes in XML.
  const full = await S88DawProject.importProject((await S88DawProject.exportProject(song)).bytes);
  assert.deepEqual(full.song.tracks[0].patterns, song.tracks[0].patterns);
  const imp = await S88DawProject.importProject((await S88DawProject.exportProject(song, { devices: 'native' })).bytes);
  assert.deepEqual(imp.song.sections.map(s => s.bars), [2, 2], 'and it comes back as two sections'); assert.deepEqual(imp.song.tracks[0].patterns[0].notes.map(x => [x.s, x.n, x.l]), [[24, 45, 14], [28, 40, 8]]);
  console.log('ok   a slope goes to its end, and a string rings over a section\'s');
  // an early first note of a section sounds before it, in the clip that is there, or in its own drawn out to it
  const early = { ...ringing, tracks: [{ name: 'GTR', patch: { ops: [{type:'GUITAR'}] }, mode: 0, div: 1, patterns: [{ name: 'A', len: 32, notes: [{ s: 4, n: 40, l: 2, v: 90 }] }, { name: 'B', len: 32, notes: [{ s: 0, n: 45, l: 2, v: 90, o: -20 }] }] }] };
  const met = of({ ...early, sections: [{ scene: 's1', bars: 2 }, { scene: 's2', bars: 2 }] }), alone = of({ ...early, sections: [{ scene: 's3', bars: 2 }, { scene: 's2', bars: 2 }] }), first = of({ ...early, sections: [{ scene: 's2', bars: 2 }] });
  assert.deepEqual([met.clips, met.notes], [[[0, 16]], [[1, 0.5, 40], [7.95, 0.5, 45]]]);
  assert.deepEqual([alone.clips, alone.notes], [[[7, 9]], [[0.95, 0.5, 45]]]); assert.deepEqual(first.notes, [[0, 0.45, 45]], 'before the song starts there is nowhere');
  console.log('ok   an early note at a section\'s start is kept');
  // as it is played: the song's swing, the track's shuffle and groove
  const played = (more, notes, song = {}) => of({ ...early, swing: 66, swingDiv: 8, ...song, tracks: [{ ...early.tracks[0], ...more, patterns: [{ name: 'A', len: 16, notes }] }], sections: [{ scene: 's1', bars: 1 }] }).notes.map(x => [x[0] * 4, x[1] * 4].map(v => +v.toFixed(3)));
  const n = (s, l = 1, r = 1) => ({ s, n: 60, l, r, v: 90 });
  assert.deepEqual(played({}, [n(0, 2), n(2, 2), n(4)]), [[0, 2.64], [2.64, 1.36], [4, 1.32]], 'the late eighth, and each note to the next');
  assert.deepEqual(played({ shuffle: 60 }, [n(1), n(2)], { swing: 50 }), [[1.3, 0.7], [2, 1.3]]); assert.deepEqual(played({ groove: 40 }, [n(4)], { swing: 50 }), [[4.2, 1]]);
  assert.deepEqual(played({ div: 3 }, [n(1), n(2)]).map(x => x[0]), [1.333, 2.667], 'triplets as they are written');
  const roll = played({}, [n(2, 0.5, 3)], { swing: 75 }); assert.ok(roll.length === 3 && roll.every((x, i) => x[1] > 0 && (!i || x[0] > roll[i - 1][0])), 'a roll keeps its order: ' + JSON.stringify(roll));
  console.log('ok   swing, shuffle and groove are in the notes');
  // a bent slope and a swell go in as short straight ones
  const four = (tempo, swell) => ({ ...early, tempo, swell, sections: [{ scene: 's1', bars: 2 }, { scene: 's2', bars: 2 }] }), bend = (tempo, swell) => of(four(tempo, swell)).tempo;
  // the seconds from the start to each beat, by the file: its steps and its straight lines, added up a little at a time. And by the engine's rule
  const added = speed => { const out = [0]; let t = 0; for (let i = 0; i < 16 * 4 * 200; ++i) { t += 60 / speed((i + 0.5) / 800) / 800; if (i % 200 === 199) out.push(t); } return out; };
  const byFile = l => added(beat => { let i = -1; while (i + 1 < l.length && l[i + 1].at <= beat) ++i; const a = l[i], b = l[i + 1]; return a.line && b ? a.bpm + (b.bpm - a.bpm) * (beat - a.at) / (b.at - a.at) : a.bpm; });
  const byRule = song => added(beat => { const p = song.tempo.map(x => ({ ...x, at: Math.round(x.bar * 16) / 4 })); let i = -1; while (i + 1 < p.length && p[i + 1].at <= beat) ++i; const a = p[i], b = p[i + 1], x = b ? (beat - a.at) / (b.at - a.at) : 0;
    return (!b || a.to === 'HOLD' ? a.bpm : a.bpm + (b.bpm - a.bpm) * (a.to === 'LATE' ? x * x : a.to === 'EARLY' ? x * (2 - x) : x)) / (1 - (song.swell || 0) / 100 * Math.sin(Math.PI * beat / 2)); });
  const file = song => [...S88DawProject.toXml(song).projectXml.matchAll(/<RealPoint time="([^"]*)" value="([^"]*)" interpolation="([^"]*)"/g)].map(m => ({ at: +m[1], bpm: +m[2], line: m[3] === 'linear' }));
  for (const [what, tempo, swell] of [
    ['one slope bent late', [{ bar: 0, bpm: 100, to: 'LATE' }, { bar: 4, bpm: 200, to: 'HOLD' }]],
    ['four times the speed in a sixteenth', [{ bar: 0, bpm: 60, to: 'HOLD' }, { bar: 1, bpm: 60, to: 'LATE' }, { bar: 1.0625, bpm: 240, to: 'HOLD' }]],
    ['points between the sixteenths, and a line after a bend', [{ bar: 0, bpm: 90, to: 'EARLY' }, { bar: 1.52, bpm: 170, to: 'LINE' }, { bar: 2.97, bpm: 70, to: 'HOLD' }]],
    ['a swell with a step in it', [{ bar: 0, bpm: 100, to: 'HOLD' }, { bar: 2, bpm: 150, to: 'HOLD' }], 20],
    ['a swell faster than a song can be said to be', [{ bar: 0, bpm: 260, to: 'LINE' }, { bar: 3, bpm: 300, to: 'HOLD' }], 50]]) {
    const song = four(tempo, swell), a = byFile(file(song)), b = byRule(song), off = Math.max(...a.map((x, i) => Math.abs(x - b[i])));
    assert.ok(off < 5e-4, what + ': each beat is where the engine has it, ' + (off * 1000).toFixed(2) + ' ms off');
  }
  const fast = S88DawProject.toXml(four([{ bar: 0, bpm: 300, to: 'HOLD' }], 50)).projectXml, top = Math.max(...file(four([{ bar: 0, bpm: 300, to: 'HOLD' }], 50)).map(x => x.bpm)); assert.ok(top > 500 && +/<Tempo [^>]* max="(\d+)"/.exec(fast)[1] >= top, 'the file says how fast it goes');
  // back in a song, whose room is 256 points: the whole song has its tempo, and a beat is where it was
  const long = { ...early, tempo: [{ bar: 0, bpm: 90, to: 'LATE' }, { bar: 30, bpm: 150, to: 'HOLD' }], swell: 10, sections: [{ scene: 's1', bars: 40 }] }, came = (await S88DawProject.importProject((await S88DawProject.exportProject(long, { devices: 'native' })).bytes)).song, secs = l => l.reduce((t, p, i) => t + ((l[i + 1] || { bar: 40 }).bar - p.bar) * 240 / p.bpm, 0);
  const sent = file(long).map(x => ({ bar: x.at / 4, bpm: Math.min(300, x.bpm) }));
  assert.ok(sent.length > 600 && came.tempo.length <= 256 && came.tempo.at(-1).bar > 39 && Math.abs(secs(came.tempo) - secs(sent)) < 0.01, 'a dense map comes back whole: ' + [sent.length, came.tempo.length, came.tempo.at(-1).bar, secs(came.tempo) - secs(sent)]);
  assert.deepEqual(bend([{ bar: 0, bpm: 100, to: 'HOLD' }, { bar: 2, bpm: 150, to: 'HOLD' }]), [[0, 100], [8, 150]]);
  console.log('ok   a bent slope and a swell are kept, and last as long as the engine\'s');
  // a track with a clock of its own goes on through a new section
  const free = more => of({ ...early, tempo: [], swing: 50, tracks: [{ name: 'GTR', patch: { ops: [{type:'GUITAR'}] }, mode: 0, div: 1, ...more, patterns: [{ name: 'A', len: 12, notes: [{ s: 0, n: 40, l: 1, v: 90 }] }] }], sections: [{ scene: 's1', bars: 1 }, { scene: 's1', bars: 1 }] }).notes.map(x => x[0] * 4);
  assert.deepEqual([free({}), free({ clock: 'FREE' })], [[0, 12, 0, 12], [0, 12, 8]], 'twelve steps in bars of sixteen');
  console.log('ok   a FREE track keeps its own time');
}

console.log('dawproject: all checks passed');
