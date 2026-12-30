// Verification suite for ALS 12 (.als) and portable controller (.abl) exporters.
// Exports ui/songs/river.json + multiple genre songs + a synthetic Free-Form + tempo-curve song,
// validating gzip, XML structure, strict als-gate.mjs donor/int-param/ID-uniqueness checks,
// and portable controller invariants (no overlapping/touching pitches, integer MIDI notes).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import vm from 'node:vm';


import S88AlsDonor from '../ui/os/export/donor.js';
import S88AlsDrumRack from '../ui/os/export/drumrack.js';
import S88AlsFxRack from '../ui/os/export/fxrack.js';
import S88AlsFxRack2 from '../ui/os/export/fxrack2.js';
import S88AlsMasterRack from '../ui/os/export/masterrack.js';
import S88AlsDevices from '../ui/os/export/als-devices.js';
import S88Als from '../ui/os/export/als.js';
import S88SubTypes from '../ui/os/doc/sub-types.js';
import S88ToAls from '../ui/os/export/s88-to-als.js';
import S88AblDonor from '../ui/os/export/abl-donor.js';
import S88Abl from '../ui/os/export/abl.js';

Object.assign(globalThis, {
  S88AlsDonor, S88AlsDrumRack, S88AlsFxRack, S88AlsFxRack2, S88AlsMasterRack,
  S88AlsDevices, S88Als, S88SubTypes, S88ToAls, S88AblDonor, S88Abl,
});

// (the tempo's curve is the model's)
const model = { window: {}, console }; model.window = model; vm.createContext(model); vm.runInContext(readFileSync(new URL('../ui/model.js', import.meta.url), 'utf8'), model); assert('S88' in model && model.S88 && typeof model.S88 === 'object' && 'tempoMap' in model.S88 && typeof model.S88.tempoMap === 'function');
Object.assign(globalThis, { S88: model.S88 });

const { runStellateGates } = await import('../tools/als/als-gate.mjs');

const songs = [
  'river.json',
  'band-jazz.json',
  'band-bossa.json',
  'band-afrobeat.json',
  'acid-jam.json',
  'night-shift.json',
];

const donors = await S88ToAls.loadDonorXmls();
assert(donors.donorXml.includes('<Ableton '), 'base donor XML loaded');
assert(donors.drumRack.includes('DrumGroupDevice'), 'drum rack donor loaded');
assert(donors.masterRack.includes('GlueCompressor'), 'master rack donor loaded');

for (const file of songs) {
  const song = JSON.parse(readFileSync(new URL('../ui/songs/' + file, import.meta.url), 'utf8'));
  const res = await S88ToAls.exportAls(song, { donors, devices: 'native' });
  assert(res.bytes.length > 1000, file + ' gzip bytes non-empty');
  assert.equal(res.bytes[0], 0x1f, file + ' gzip magic 0x1f');
  assert.equal(res.bytes[1], 0x8b, file + ' gzip magic 0x8b');
  const round = gunzipSync(res.bytes).toString('utf8');
  const audioCount = song.tracks.filter((/** @type {{mode:number}} */ t) => t.mode === 4).length;
  assert.equal((round.match(/<AudioTrack Id="/g) || []).length, audioCount, file + ' audio tracks');
  assert.equal((round.match(/<MidiTrack Id="/g) || []).length, res.tracks - audioCount, file + ' MIDI tracks');
  assert.equal(round, res.xml, file + ' gzip round-trips XML exactly');

  const expectedNotes = res.score.boxes.reduce((sum, b) => sum + b.lanes.reduce((s, l) => s + l.notes.length, 0), 0);
  const g = await runStellateGates(res.bytes, { expectedTracks: res.tracks, expectedNotes });
  if (!g.ok) {
    console.error('FAIL', file, g.results.filter(r => !r.ok));
    process.exit(1);
  }
  console.log(`ok   ${file} -> .als (${res.tracks} tr, ${res.clips} clips, ${expectedNotes} notes, ${res.bytes.length} B gz, ${g.results.length} gates passed)`);
  if (res.left.length) console.log(`     notes: ${res.left.join('; ')}`);
}

// Verify Free-Form clips + 16-pad drum kit + automation + tempo curve
{
  const kit16 = Array.from({ length: 16 }, (_, i) => ({ name: ['KICK','RIM','SNARE','CLAP','SNARE 2','TOM LO','HAT','TOM MID','PEDAL HAT','TOM HI','OPEN HAT','CONGA','BONGO','CRASH','COWBELL','RIDE'][i] }));
  const modPhase = []; modPhase[9] = 400 / 12; // the Mod Lab's first part set to Phase
  const synthSong = {
    name: 'FREEFORM TEST',
    bpm: 120,
    key: 0,
    scale: 'MINOR',
    meter: { num: 4, den: 4 },
    tempo: [{ bar: 0, bpm: 120, to: 'HOLD' }, { bar: 1.75, bpm: 120, to: 'LINE' }, { bar: 2, bpm: 24, to: 'LINE' }, { bar: 2, bpm: 132, to: 'HOLD' }],
    mix: { consoleDrive: 30, tape: 25, glue: 50, comp: 1, limiter: 1, ceiling: -1, width: 125 },
    fx: [{ type: 'DELAYLAB', ret: 60 }, { type: 'MODLAB', ret: 50 }, { type: 'VERBLAB', ret: 70 }],
    tracks: [
      { name: 'DRUMS', mode: 3, level: 82, pan: 0, sends: [0, 0, 10], kit: kit16, patterns: [{ name: 'A', len: 16, notes: Array.from({ length: 16 }, (_, i) => ({ s: i, n: i, l: 1, v: 95 })) }] },
      { name: 'ACID BASS', mode: 1, level: 78, pan: -10, sends: [15, 0, 10], patch: { cut: 58, res: 72, menv: { a: 4, d: 220, s: 25, r: 180 }, glide: 24 }, inserts: [{ type: 'MODLAB', on: 1, p: modPhase }, { type: 'FUZZLAB', on: 1 }],
        patterns: [{ name: 'B', len: 16, notes: [{ s: 0, n: 36, l: 2, v: 110 }, { s: 4, n: 39, l: 2, v: 100 }], lanes: [{ dst: 'CUTOFF', on: 1, vals: Array.from({ length: 16 }, (_, i) => 40 + i * 5) }] }],
        freeClips: [{ name: 'Solo', at: 64, len: 16, notes: [{ s: 0, n: 48, l: 4, v: 118 }, { s: 8, n: 51, l: 4, v: 112 }] }] },
    ],
    scenes: [{ id: 's1', name: 'INTRO', pats: [0, 0] }, { id: 's2', name: 'DROP', pats: [0, 0] }],
    sections: [{ scene: 's1', bars: 2, repeat: 1 }, { scene: 's2', bars: 2, repeat: 1 }],
    automation: [{ on: 1, target: { module: 'track', track: 1, param: 'cutoff' }, points: [{ bar: 0, val: 0.2 }, { bar: 4, val: 0.9 }] }],
  };
  // Every kind of part in a Mod Lab goes out as the ALS device nearest to it, and a Verb Lab on a bus is the reverb the sends reach
  const lab = (/** @type {string} */ type, /** @type {number[]|undefined} */ p) => ({ buses: [], tracks: [{ inserts: [{ on: 1, type, p }] }] }), kind = (/** @type {number} */ k) => { const p = []; p[9] = k * 100 / 12; return p; };
  const chipsOf = (/** @type {string} */ type, /** @type {number[]|undefined} */ p = undefined) => S88ToAls.chipsFromInsertsAndSends(lab(type, p)).join();
  assert.deepEqual([1, 3, 4, 5, 7, 8, 12].map(k => chipsOf('MODLAB', kind(k))), ['chorus', 'flanger', 'phaser', 'tremolo', 'rotary', 'ringmod', 'sweep']);
  assert.deepEqual(['MODLAB', 'DELAYLAB', 'FUZZLAB', 'FILTERLAB'].map(t => chipsOf(t)), ['chorus', 'echo', 'crunch', 'sweep']);
  assert.deepEqual(S88ToAls.returnsOf({ buses: [{ inserts: [{ on: 1, type: 'DELAYLAB' }] }, { inserts: [{ on: 1, type: 'VERBLAB' }] }] }), { rev: 1, del: 0 });
  const dmap = S88ToAls.drumRackMapOf(synthSong.tracks[0]);
  assert.equal(new Set(dmap.slice(0, 16)).size, 16, '16 distinct Drum Rack pitches');
  assert(dmap.slice(0, 16).every(p => p >= 36 && p <= 51), 'all 16 pads inside C1..D#2 (36..51)');

  const res = await S88ToAls.exportAls(synthSong, { donors, devices: 'native' });
  const expectedNotes = res.score.boxes.reduce((sum, b) => sum + b.lanes.reduce((s, l) => s + l.notes.length, 0), 0);
  const g = await runStellateGates(res.bytes, { expectedTracks: res.tracks, expectedNotes });
  assert(g.ok, 'synthetic Free-Form .als gates failed: ' + JSON.stringify(g.results.filter(r => !r.ok)));
  const beat = (res.score.tempoSegs || []).filter(x => x.at >= 7 && x.at <= 8); assert(beat.length === 5 && beat[3] && beat[3].bpm < 40 && beat[4]?.bpm === 132 && /Time="7.75" Value="3\d/.test(res.xml), 'a pause falls through its last beat, and the old speed is back at once: ' + JSON.stringify(beat));
  assert(res.xml.includes('Free Form'), 'trailing Free-Form section included');
  assert(res.sound.master.length >= 2, 'master devices spliced: ' + JSON.stringify(res.sound.master));
  assert(res.xml.includes('PhaserNew') && res.xml.includes('Amp'), 'inserts spliced PhaserNew + Amp');
  assert(res.xml.includes('<AutomationEnvelope '), 'automation envelopes written');
  assert(res.sound.envelopes >= 1, 'at least one automation envelope emitted, got ' + res.sound.envelopes);
  console.log(`ok   synthetic free-form + 16-pad + automation + master -> .als (${res.tracks} tr, ${res.clips} clips, ${res.sound.devices} devices, ${res.sound.envelopes} envs)`);
}

// In three-four the clips, the tempo and the notes keep one clock; and a string rings over the end of its section
{
  const waltz = { name: 'WALTZ', bpm: 100, meter: { num: 3, den: 4 }, tempo: [{ bar: 0, bpm: 100, to: 'HOLD' }, { bar: 3, bpm: 150, to: 'HOLD' }],
    tracks: [{ name: 'GTR', mode: 0, level: 80, pan: 0, patch: { ops: [{ type: 'GUITAR' }] }, patterns: [{ name: 'A', len: 48, notes: [{ s: 0, n: 52, l: 4, v: 90 }, { s: 44, n: 40, l: 8, v: 90 }] }] }],
    scenes: [{ id: 's1', name: 'ONE', pats: [0] }, { id: 's2', name: 'REST', pats: [-1] }], sections: [{ scene: 's1', bars: 3 }, { scene: 's1', bars: 3 }, { scene: 's2', bars: 3 }, { scene: 's1', bars: 3 }] };
  const res = await S88ToAls.exportAls(waltz, { donors, devices: 'native' }), views = S88Als.paceView(res.score.boxes);
  assert.deepEqual(res.score.tempoSegs, [{ at: 0, bpm: 100 }, { at: 12, bpm: 150 }]);
  assert.deepEqual(views.map((/** @type {{beat0:number,beats:number}} */ v) => [v.beat0, v.beats].map(x => Math.round(Number(x) * 1e3) / 1e3)), [[0, 12], [12, 12], [36, 12]], 'a section begins where its tempo does, after a silent one too');
  const arrangement = [...res.xml.matchAll(/<ArrangerAutomation>\s*<Events>([\s\S]*?)<\/Events>/g)].map(m => m[1]).find(x => x.includes('<MidiClip '));
  const clips = [...arrangement.matchAll(/<CurrentStart Value="([^"]*)" \/>\s*<CurrentEnd Value="([^"]*)"/g)].map(m => [+m[1], +m[2]]);
  assert.deepEqual(clips, [[0, 25], [36, 48]], 'joined where it rings, drawn out before a rest, cut at the end of the song');
  assert.deepEqual([...arrangement.matchAll(/<MidiNoteEvent Time="([^"]*)" Duration="([^"]*)"/g)].map(m => [m[1], m[2]].map(x => Math.round(Number(x) * 1e3) / 1e3)), [[11, 2], [23, 2], [0, 1], [12, 1], [11, 1], [0, 1]]);
  console.log('ok   three-four keeps one clock, and a string rings over a section\'s end');
  // a silent section ends the song: the string rings into it. And an early first note sounds before its section, swung ones late
  const arranged = async (/** @type {object} */ song) => { const { xml } = await S88ToAls.exportAls(song, { donors, devices: 'native' }), a = [...xml.matchAll(/<ArrangerAutomation>\s*<Events>([\s\S]*?)<\/Events>/g)].map(m => m[1]).find(x => x.includes('<MidiClip ')), round = (/** @type {string} */ x) => Math.round(Number(x) * 1e3) / 1e3;
    return { clips: [...a.matchAll(/<CurrentStart Value="([^"]*)" \/>\s*<CurrentEnd Value="([^"]*)"/g)].map(m => [+m[1], +m[2]]), notes: [...a.matchAll(/<MidiNoteEvent Time="([^"]*)" Duration="([^"]*)"/g)].map(m => [m[1], m[2]].map(round)) }; };
  const short = { ...waltz, meter: { num: 4, den: 4 }, tempo: [], tracks: [{ ...waltz.tracks[0], patterns: [{ name: 'A', len: 16, notes: [{ s: 15, n: 52, l: 4, v: 90 }] }, { name: 'B', len: 16, notes: [{ s: 0, n: 40, l: 2, v: 90, o: -20 }, { s: 2, n: 45, l: 2, v: 90 }] }] }], scenes: [...waltz.scenes, { id: 's3', name: 'TWO', pats: [1] }] };
  assert.deepEqual(await arranged({ ...short, sections: [{ scene: 's1', bars: 1 }, { scene: 's2', bars: 1 }] }), { clips: [[0, 5]], notes: [[3.75, 1]] });
  const swung = await arranged({ ...short, swing: 66, swingDiv: 8, sections: [{ scene: 's1', bars: 1 }, { scene: 's3', bars: 1 }] });
  assert.deepEqual(swung.notes.sort((a, b) => Number(a[0]) - Number(b[0])).map(x => x[0]), [3.83, 3.966, 4.66], 'as the engine plays them: ' + JSON.stringify(swung));
  console.log('ok   a string rings into a silent end, an early note is kept, and swing is heard');
  // a scene's own clip has what sounds within it: an early note what is left of it, a roll no stroke past the end. The arrangement has all of it
  const edges = { ...short, tracks: [{ ...waltz.tracks[0], patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 52, l: 1, v: 90, o: -20 }, { s: 15, n: 45, l: 1, r: 4, v: 90, o: 40 }] }] }], sections: [{ scene: 's1', bars: 1 }, { scene: 's1', bars: 1 }, { scene: 's2', bars: 1 }] };
  const box = (await S88ToAls.exportAls(edges, { donors, devices: 'native' })), own = [...box.xml.matchAll(/<ClipSlot>[\s\S]*?<\/ClipSlot>/g)].map(m => [...m[0].matchAll(/<MidiNoteEvent Time="([^"]*)" Duration="([^"]*)"/g)].map(x => [Number(x[1]) * 4, Number(x[2]) * 4].map(v => +v.toFixed(2)))).filter(l => l.length);
  const near = (/** @type {number[][]} */ l, /** @type {number[][]} */ want) => assert.ok(l.length === want.length && l.every((x, i) => x.every((v, k) => Math.abs(v - Number(want[i]?.[k])) < 0.011)), JSON.stringify([l, want]));
  assert.equal(own.length, 2); for (const l of own) near(l.sort((a, b) => Number(a[0]) - Number(b[0])), [[0, 0.8], [15.4, 0.225], [15.65, 0.225], [15.9, 0.1]]);
  const all = await arranged(edges); assert.deepEqual(all.notes.map(x => [Number(x[0]) * 4, Number(x[1]) * 4].map(v => +v.toFixed(2))).sort((a, b) => Number(a[0]) - Number(b[0])).map(x => x[0]), [0, 15.4, 15.65, 15.8, 15.9, 16.15, 31.4, 31.65, 31.9, 32.15]);
  // a track with a clock of its own; and a bend as long as the engine's, which may go faster than 300
  const free = async (/** @type {string} */ clock) => (await arranged({ ...short, tracks: [{ ...waltz.tracks[0], clock, patterns: [{ name: 'A', len: 12, notes: [{ s: 0, n: 52, l: 1, v: 90 }] }] }], sections: [{ scene: 's1', bars: 1 }, { scene: 's1', bars: 1 }] })).notes.map(x => Number(x[0]) * 4);
  assert.deepEqual([await free('RESET'), await free('FREE')], [[0, 12, 0, 12], [0, 12, 8]]);
  const swell = { ...short, bpm: 290, swell: 50, sections: [{ scene: 's1', bars: 4 }], tempo: [{ bar: 0, bpm: 290, to: 'LATE' }, { bar: 3, bpm: 150, to: 'HOLD' }] }, segs = S88ToAls.toAlsScore(swell).tempoSegs, map = model.S88.tempoMap(swell); assert(segs); let t = 0, off = 0;
  for (let s = 0; s < 64; ++s) { off = Math.max(off, Math.abs(t - map.at(s))); t += 15 / Number(segs.filter(x => x.at <= s / 4 + 1e-9).at(-1)?.bpm); } assert.ok(off < 5e-4 && Math.max(...segs.map(x => x.bpm)) > 400, 'every sixteenth where the engine has it: ' + off);
  console.log('ok   what a section\'s edge cuts, a FREE track, and a curve as long as the engine\'s');
}

// portable controller (.abl) smoke test + invariant checks
{
  const donor = await S88Abl.donorJson();
  assert(S88Abl.donorOk(donor), 'ABL donor valid 4x8 shape');
  assert(S88Abl.hasKit(donor), 'ABL donor has drum kit');
  const own = async (/** @type {string} */ clock) => { const r = await S88Abl.exportAbl({ name: 'FREE', bpm: 120, tracks: [{ name: 'GTR', mode: 0, clock, patch: { ops: [{ type: 'GUITAR' }] }, patterns: [{ name: 'A', len: 12, notes: [{ s: 0, n: 52, l: 1, v: 90 }] }] }], scenes: [{ id: 's1', name: 'ONE', pats: [0] }, { id: 's2', name: 'TWO', pats: [0] }], sections: [{ scene: 's1', bars: 1 }, { scene: 's2', bars: 1 }] }, { donor });
    /** @type {{tracks:{clipSlots:{clip:{notes:{startTime:number}[]}|null}[]}[]}} */
    const set = JSON.parse(r.text);
    return set.tracks.flatMap(t => t.clipSlots).flatMap(x => x.clip?.notes.length ? [x.clip.notes.map(n => n.startTime * 4)] : []); };
  assert.deepEqual([await own('RESET'), await own('FREE')], [[[0, 12]], [[0, 12], [8]]], 'a FREE track goes on through a new section');
  for (const file of ['river.json', 'band-jazz.json', 'acid-jam.json']) {
    const song = JSON.parse(readFileSync(new URL('../ui/songs/' + file, import.meta.url), 'utf8'));
    const res = await S88Abl.exportAbl(song, { donor });
    const parsed = JSON.parse(res.text);
    assert.equal(parsed.tracks.length, 4, file + ' ABL has 4 tracks');
    assert.equal(parsed.scenes.length, 8, file + ' ABL has 8 scenes');
    let clipCount = 0, noteCount = 0;
    for (const tr of parsed.tracks) {
      assert.equal(tr.clipSlots.length, 8);
      for (const slot of tr.clipSlots) {
        if (!slot.clip) continue;
        clipCount++;
        const byPitch = new Map();
        for (const n of slot.clip.notes) {
          assert(Number.isInteger(n.noteNumber), `${file} non-integer noteNumber ${n.noteNumber}`);
          assert(n.noteNumber >= 0 && n.noteNumber <= 127, `${file} noteNumber out of range`);
          assert(n.duration > 0, `${file} duration > 0`);
          assert(n.velocity >= 1 && n.velocity <= 127, `${file} velocity 1..127`);
          noteCount++;
          const arr = byPitch.get(n.noteNumber) || [];
          arr.push(n); byPitch.set(n.noteNumber, arr);
        }
        // Strict ABL overlap/touch invariant check
        for (const [pitch, list] of byPitch) {
          list.sort((/** @type {{startTime:number}} */ a, /** @type {{startTime:number}} */ b) => a.startTime - b.startTime);
          for (let i = 0; i + 1 < list.length; i++) {
            assert(list[i].startTime + list[i].duration < list[i + 1].startTime,
              `${file} pitch ${pitch} overlaps/touches in ABL clip`);
          }
        }
      }
    }
    assert(clipCount > 0 && noteCount > 0, file + ' ABL has clips and notes');
    console.log(`ok   ${file} -> .abl (${clipCount} clips, ${noteCount} notes, invariants clean)`);
  }
}

console.log('als-export: all checks passed');
