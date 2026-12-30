// MIDI AND MUSICXML IN AND OUT (ui/os/doc/note-score.js, midi-file.js, musicxml.js, ui/os/app/note-files.js): songs of the library
// written, read back and made songs again, their notes, tempo, metre and key compared; small files written here by hand for the
// awkward cases; the order of MusicXML's elements; the command, its undo, and the sound.   node tests/note-files.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { C, M, Doc, root, engine, rms, clone } from './hosts-kit.mjs';
const { S88Score: S, S88MidiFile: MF, S88MusicXml: MX, S88L: L, S88Schema: Schema } = window;
await L.presetsReady('patches'); await L.presetsReady('kits'); const lib = { patches: L.loadPresets('patches'), kits: L.loadPresets('kits') }, ok = t => console.log('ok   ' + t);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, not ${b}`), song = f => Schema.migrate(JSON.parse(readFileSync(new URL('ui/songs/' + f + '.json', root), 'utf8')));

for (const g of S.GM) for (const n of [g.sound, g.light]) assert.ok(lib.patches.some(p => p.name === n), g.name + ' has no sound: ' + n);
ok('each of the 128 programs has a sound in the library');

// ---- there and back. MIDI keeps a note's place to a tick; MusicXML to a 24th of a beat, its length to the page
const parts = sc => sc.parts.filter(p => p.notes.length), sorted = p => p.notes.slice().sort((a, b) => a.n - b.n || a.t - b.t || a.d - b.d);
function same(a, b, tol, what, long = tol) {
  const x = parts(a), y = parts(b); assert.equal(y.length, x.length, what + ': its parts');
  x.forEach((p, i) => { const q = y[i], m = sorted(p), n = sorted(q); assert.equal(q.drums, p.drums, what); assert.equal(n.length, m.length, what + ' ' + p.name + ': its notes');
    m.forEach((k, j) => { near(n[j].t, k.t, tol, `${what} ${p.name} note ${j}, its place`); assert.equal(n[j].n, k.n, `${what} ${p.name} note ${j}, its key`); near(n[j].v, k.v, 1, `${what} ${p.name} note ${j}, its velocity`); near(n[j].d, k.d, long, `${what} ${p.name} note ${j}, its length`); assert.equal(n[j].w || '', k.w && k.w !== '-' && k.w !== '_' ? k.w : '', `${what} ${p.name} note ${j}, its word`); }); });
  assert.equal(b.meters[0].num + '/' + b.meters[0].den, a.meters[0].num + '/' + a.meters[0].den, what); assert.equal(b.keys[0].fifths, a.keys[0].fifths, what); assert.equal(b.keys[0].minor, a.keys[0].minor, what);
  assert.equal(b.tempos.length, a.tempos.length, what + ': its tempos'); a.tempos.forEach((k, j) => { near(b.tempos[j].t, k.t, 0.05, what); near(b.tempos[j].bpm, k.bpm, 0.01, what); });
}
{
  const score = S.fromSong(song('hymn'));
  const low = { t: 0, d: 2, n: 60, v: 100, b: [0, 0, 1, 2] };
  const high = { t: 0, d: 2, n: 64, v: 100 };
  for (const chord of [[high, low], [low, high]]) {
    score.parts = [{ ...score.parts[0], notes: chord }];
    const back = MF.read(MF.write(score), 'bend.mid').parts[0];
    assert(back.notes.find((n = low) => n.n === 60)?.b?.length > 2);
    const events = MF.tracks(score)[0].events;
    assert.deepEqual(events.filter(({ b = [0] }) => ((b[0] ?? 0) >> 4) === 9)
      .map(({ b = [0, 0] }) => b[1]), chord.map(n => n.n));
  }
  score.parts[0].notes = [
    { t: .0004, d: 1.0002, n: 60, v: 40 },
    high,
    { t: .0001, d: 1.0004, n: 60, v: 100 }
  ];
  const back = MF.read(MF.write(score), 'unison.mid').parts[0];
  const keys = sorted(back);
  assert.deepEqual([keys[0].v, keys[0].d * 960, keys[1].v, keys[1].d * 960], [100, 960, 40, 961]);
}
const dir = mkdtempSync(join(tmpdir(), 's88notes-')), lint = text => { const f = join(dir, 'x.musicxml'); writeFileSync(f, text); const r = spawnSync('xmllint', ['--noout', '--nonet', f], { encoding: 'utf8' }); if (!r.error) assert.equal(r.status, 0, r.stderr.slice(0, 400)); };
// the order MusicXML's schema has the elements in
const ORDER = { note: 'chord pitch unpitched rest duration tie instrument voice type dot accidental time-modification stem notehead staff beam notations lyric', attributes: 'divisions key time staves clef transpose', direction: 'direction-type staff sound', 'score-part': 'part-name score-instrument midi-instrument', 'midi-instrument': 'midi-channel midi-program midi-unpitched volume pan', lyric: 'syllabic text', pitch: 'step alter octave', key: 'fifths mode', 'score-partwise': 'work identification part-list part' };
function ordered(text, bar) {
  const stack = [{ tag: '', at: 0 }]; let pos = 0, dur = 0, chord = false;
  for (const m of text.matchAll(/<(\/?)([\w-]+)[^>]*?(\/?)>/g)) {
    if (m[1]) { const x = stack.pop(); assert.equal(x.tag, m[2]); if (x.tag === 'measure') { assert.equal(pos, bar, 'a bar is full'); pos = 0; } continue; }
    const up = stack[stack.length - 1], list = ORDER[up.tag]; if (list) { const i = list.split(' ').indexOf(m[2]); assert.ok(i >= up.at, `${m[2]} is out of its place in ${up.tag}`); up.at = i; } if (!m[3]) stack.push({ tag: m[2], at: 0 });
    if (m[2] === 'note') chord = false; else if (m[2] === 'chord') chord = true; else if (m[2] === 'duration') { dur = +/^<duration>(\d+)/.exec(text.slice(m.index, m.index + 40))[1]; assert.ok(dur > 0); if (!chord) pos += up.tag === 'backup' ? -dur : dur; }
  }
}
for (const f of ['new-river', 'hymn', 'fugue', 'general-midi', 'band-jazz', 'band-afrobeat', 'six-in-a-room', 'river']) {
  const a = S.fromSong(song(f)), midi = MF.read(MF.write(a), f + '.mid'); same(a, midi, 0.0011, f + ', MIDI', 0.0011);
  a.parts.filter(p => p.notes.length).forEach((p, i) => { if (!p.drums) assert.equal(midi.parts[i].program, p.program); assert.equal(midi.parts[i].name, p.name.trim()); });
  // The file keeps both attacks. Import reports exact unisons and plays them once.
  const again = S.toSong(midi, lib), b = S.fromSong(again.song);
  const imported = structuredClone(a);
  let doubles = 0;
  for (const p of imported.parts) {
    const keys = new Map();
    for (const note of p.notes) {
      const key = note.n + '/' + note.t, first = keys.get(key);
      if (!first) keys.set(key, note);
      else {
        doubles++;
        first.v = Math.max(first.v, note.v);
        first.d = Math.max(first.d, note.d);
      }
    }
    p.notes = [...keys.values()];
  }
  assert.equal(doubles, f === 'hymn' ? 12 : f === 'river' ? 62 : 0, f);
  assert.deepEqual(again.report.left.filter((/** @type {string} */ s) => s.includes('doubled note')),
    doubles ? [doubles + ' doubled notes played once'] : []);
  same({ ...imported, tempos: midi.tempos }, b, 0.0025, f + ', MIDI, a song again', 0.0025); assert.deepEqual(Schema.validate(again.song), []);
  const page = MX.write(a); lint(page.text); ordered(page.text, a.meters[0].num * 96 / a.meters[0].den); const back = MX.read(page.text), grid = (await MX.open(new TextEncoder().encode(page.text))).parts.length; assert.equal(grid, back.parts.length); same(a, back, 0.07, f + ', MusicXML', f === 'hymn' || f === 'fugue' ? 0.01 : Infinity);
  assert.deepEqual(Schema.validate(S.toSong(back, lib).song), []);
}
ok('eight songs go out and come back, as MIDI and as MusicXML');
{ const a = S.fromSong(song('band-jazz')), l = MF.split(a); assert.equal(l.length, a.parts.length); l.forEach((f, i) => { const r = MF.read(f.bytes, 'x.mid'); assert.equal(r.parts.length, 1); assert.equal(r.parts[0].notes.length, a.parts[i].notes.length); near(r.tempos[0].bpm, a.tempos[0].bpm, 0.01, 'the tempo'); }); ok('a file for each part'); }

// ---- small MIDI files
const u16 = n => [n >> 8, n & 255], u32 = n => [0, 0, n >> 8, n & 255], str = s => [...new TextEncoder().encode(s)], mid = (format, div, ...tracks) => Uint8Array.from([...str('MThd'), ...u32(6), ...u16(format), ...u16(tracks.length), ...u16(div), ...tracks.flatMap(t => [...str('MTrk'), ...u32(t.length + 4), ...t, 0, 0xFF, 0x2F, 0])]), meta = (k, d) => [0xFF, k, d.length, ...d];
{ // type 0, running status, note-on at velocity 0 to let go, two channels, triplets
  const r = MF.read(mid(0, 96, [0, ...meta(0x51, [0x07, 0xA1, 0x20]), 0, 0xC1, 73, 0, 0x91, 60, 90, 32, 60, 0, 0, 62, 80, 32, 62, 0, 0, 64, 70, 32, 64, 0, 0, 0x99, 38, 100, 48, 38, 0]), 'three.mid');
  assert.equal(r.parts.length, 2); const [flute, drums] = r.parts; assert.equal(flute.name, 'Flute'); assert.equal(flute.program, 73); assert.deepEqual(flute.notes.map(n => [n.n, n.v]), [[60, 90], [62, 80], [64, 70]]); near(flute.notes[1].t, 1 / 3, 1e-9, 'a triplet'); assert.ok(drums.drums); near(r.tempos[0].bpm, 120, 1e-6, 'the tempo');
  const { song: s, report } = S.toSong(r, lib); assert.equal(s.tracks[0].patch.name, 'Flute, model'); assert.equal(s.tracks[1].mode, 3); assert.equal(s.tracks[1].kit[0].name, 'Snare'); near(S.fromSong(s).parts[0].notes[2].t, 2 / 3, 1e-4, 'the third of three'); assert.equal(report.parts.length, 2); assert.equal(s.name, 'three'); ok('type 0, running status and triplets'); }
{ // the pedal, volume by expression, a bend with its range, karaoke words
  const r = MF.read(mid(1, 480, [0, ...meta(3, str('Tempo')), 0, ...meta(0x58, [3, 2, 24, 8]), 0, ...meta(0x59, [0xFD, 1])], [0, ...meta(3, str('Voice')), 0, 0xB0, 7, 100, 0, 11, 64, 0, 101, 0, 0, 100, 0, 0, 6, 12, 0, 64, 127, 0, ...meta(5, str('Hal')), 0, 0x90, 60, 90, 60, 60, 0, 0, 0xE0, 0, 96, 60, 0xB0, 64, 0, 0x78, ...meta(5, str('lo ')), 0, 0x90, 60, 90, 120, 60, 0]), 'x.kar');
  const n = r.parts[0].notes; near(n[0].d, 0.25, 1e-9, 'the pedal holds it'); assert.deepEqual(n.map(x => x.w), ['Hal-', 'lo']); assert.equal(r.parts[0].level, 50); assert.equal(Math.max(...n[0].b.filter((_, i) => i % 2)), 6); assert.deepEqual([r.meters[0].num, r.keys[0].fifths, r.keys[0].minor], [3, -3, true]); const s = S.toSong(r, lib).song; assert.deepEqual([s.key, s.scale, s.meter.num], [0, 'MINOR', 3]); ok('the pedal, expression, bends and words'); }
{ // an upbeat: a bar of one quarter, then 4/4. The bar lines fall on the song's
  const r = MF.read(mid(1, 96, [0, ...meta(0x58, [1, 2, 24, 8]), 96, ...meta(0x58, [4, 2, 24, 8])], [0, 0x90, 67, 90, 96, 67, 0, 0, 72, 90, 0x83, 0, 72, 0]), 'up.mid'), s = S.toSong(r, lib).song; assert.deepEqual(s.tracks[0].patterns[0].notes.map(x => x.s), [12, 16]); assert.equal(s.meter.num, 4); ok('an upbeat ends where a bar begins'); }
{ // twenty parts: like ones joined (same program, then same group/family), and when no room is left it is said; and a broken file
  const note = [0x90, 60, 90, 96, 60, 0], tr = (i, p, k, ch = i % 9) => [0, ...meta(0x21, [i / 9 | 0]), 0, 0xC0 | ch, p, 0, 0x90 | ch, k, 90, 96, k, 0], r = MF.read(mid(1, 96, ...Array.from({ length: 20 }, (_, i) => tr(i, i < 4 ? 40 : 40 + i, 40 + i))), 'many.mid'), { song: s, report } = S.toSong(r, lib); assert.equal(s.tracks.length, 16); assert.match(report.left.join(' '), /is with/); assert.equal(report.notes, 20);
  const full = clone(s); full.tracks.pop(); full.scenes.forEach(sc => sc.pats.pop());
  const tight = S.toSong(MF.read(mid(1, 96, tr(0, 0, 60), tr(1, 56, 62)), 'tight.mid'), { ...lib, into: full }); assert.match(tight.report.left.join(' '), /Left out, for want of room/);
  assert.match(MF.read(mid(1, 96, [0, ...note, 0, 0x45]).slice(0, -6), 'x.mid').left.join(), /damaged/); assert.throws(() => MF.read(new Uint8Array(20)), /not a MIDI file/); ok('too many parts and a damaged file are said'); }

// Two independent channels (also in reverse staff order), their own notes and a single sound.
{
  const staff = (name, ch, program, n) => [0, ...meta(3, str(name)), 0, 0xC0 | ch, program, 0, 0x90 | ch, n, 84, 96, n, 0];
  const pair = (a, b, x = 0, y = x) => MF.read(mid(1, 96, staff(a, 0, x, 48), staff(b, 1, y, 72)));
  for (const [low, high, gm] of [['PIANO L', 'PIANO R', 0], ['L.H.', 'R.H.', 6], ['Lower', 'Upper', 19], ['Bass', 'Treble', 8], ['Harp', 'Harp', 46], ['Left Hand', 'Right Hand', 12]]) {
    const sc = pair(low, high, gm), s = S.toSong(sc, lib).song;
    assert.equal(s.tracks[0].playsInto, 1, low); assert.deepEqual(s.tracks[0].sends, [0, 0, 0]);
    const add = S.toSong(sc, { ...lib, into: s }).song;
    assert.equal(add.tracks[2].playsInto, 3);
    s.tracks[0].patch = song('init').tracks[1].patch; // the instrument's patch, even after a change
    s.tracks[0].name = 'Accompaniment'; s.tracks[1].name = 'Melody';
    const out = S.fromSong(s);
    for (const r of [MF.read(MF.write(out)), MX.read(MX.write(out).text)]) {
      assert.equal(r.parts.length, 2);
      const hand = r.parts.find(p => p.into), owner = r.parts.find(p => !p.into);
      assert.equal(hand.into, owner.id); assert.equal(hand.program, owner.program);
      assert.deepEqual([hand.notes[0].n, owner.notes[0].n], [48, 72]);
    }
  }
  for (const sc of [pair('Piano 1', 'Piano 2'), pair('LH', 'RH', 0, 4), pair('LH', 'RH', 40),
    pair('Pedals', 'Upper', 19), pair('Swell', 'Great', 19), pair('Player 1', 'Player 2', 12)])
    assert(!sc.parts.some(p => p.into), sc.parts.map(p => p.name).join(', '));
  const s = S.toSong(pair('Lower', 'Upper'), lib).song;
  s.tracks.push({ ...clone(s.tracks[1]), name: 'PIANO', patterns: [] });
  s.tracks.forEach((t, i) => { if (i < 2) { t.playsInto = 2; t.name = i ? 'RIGHT HAND' : 'LEFT HAND'; } });
  const page = S.fromSong(s);
  assert.equal(MF.split(page).length, 2);
  assert.equal(page.parts[0].into, page.parts[1].id);
  assert.match(MX.write(page).text, /<staves>2<\/staves>/);
  ok('a shared keyboard keeps two parts through MIDI, MusicXML and adding to another song');
}

// ---- a tempo that moves is written as a player would have it, and played from its points
{
  const notes = Array.from({ length: 12 }, (_, i) => ({ t: i, d: 1, n: 60, v: 80 })), tempos = [{ t: 0, bpm: 100 }, { t: 3, bpm: 90 }, { t: 3.25, bpm: 70 }, { t: 3.5, bpm: 50 }, { t: 3.75, bpm: 30 }, { t: 4, bpm: 100 }, { t: 8, bpm: 60 }];
  const text = MX.write({ name: 'PAUSE', tempos, meters: [{ t: 0, num: 4, den: 4 }], keys: [{ t: 0, fifths: 0, minor: false }], marks: [], parts: [{ id: 't0', name: 'A', program: 0, notes }], end: 12, left: [] }).text;
  assert.deepEqual([...text.matchAll(/<words[^>]*>([^<]*)|<per-minute>([^<]*)/g)].map(m => m[1] || m[2]), ['100', 'rit.', 'a tempo', '60']); assert.equal((text.match(/<sound tempo/g) || []).length, 7);
}
ok('a pause is one "rit." and "a tempo"');
// ---- small MusicXML files
const xml = (body, about = '') => `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd"><score-partwise><work><work-title>A &amp; B</work-title></work><part-list><score-part id="P1"><part-name>Clarinet</part-name>${about}</score-part></part-list><part id="P1">${body}</part></score-partwise>`, attrs = (time = '4,4', more = '', key = 0) => `<attributes><divisions>12</divisions><key><fifths>${key}</fifths></key><time><beats>${time.split(',')[0]}</beats><beat-type>${time.split(',')[1]}</beat-type></time>${more}</attributes>`, nt = (p, d, more = '', pre = '') => `<note>${pre}<pitch><step>${p[0]}</step>${p.length > 2 ? '<alter>1</alter>' : ''}<octave>${p[1]}</octave></pitch><duration>${d}</duration>${more}</note>`, bar = (n, s, at = '') => `<measure number="${n}"${at}>${s}</measure>`;
{
  const part = (i, gm) => `<midi-instrument id="i${i}"><midi-program>${gm}</midi-program></midi-instrument>`;
  const staff = (i, key) => nt(key, 12, `<instrument id="i${i}"/><staff>${i}</staff>`);
  const organ = gm => MX.read(xml(bar(1, attrs('4,4', '<staves>3</staves>') + staff(2, 'C3') + staff(1, 'C5') + staff(3, 'C2')), part(1, 20) + part(2, gm) + part(3, 20)));
  const a = organ(20).parts;
  assert.equal(a[1].into, a[0].id); assert(!a[2].into);
  assert(!organ(17).parts.some(p => p.into));
  ok('upper staff enters later, organ pedal and different stops stay separate');
}
const keysOf = r => r.parts[0].notes.map(x => x.n);
{ const e = (n, type) => `<barline><ending number="${n}" type="${type}"/>${type === 'stop' && n === 1 ? '<repeat direction="backward"/>' : ''}</barline>`, r = MX.read(xml(bar(1, attrs() + nt('C4', 48)) + bar(2, '<barline location="left"><repeat direction="forward"/></barline>' + nt('D4', 48)) + bar(3, e(1, 'start') + nt('E4', 48) + e(1, 'stop')) + bar(4, e(2, 'start') + nt('F4', 48) + e(2, 'stop')) + bar(5, nt('G4', 48))), 'x.xml');
  assert.deepEqual(keysOf(r), [60, 62, 64, 62, 65, 67]); assert.equal(r.end, 24); assert.equal(r.name, 'A & B'); ok('a repeat with two endings is played out');
  const lone = MX.read(xml(bar(1, attrs() + e(2, 'start') + nt('C4', 48) + e(2, 'stop'))), 'lone.xml');
  assert.deepEqual(keysOf(lone), [60]); ok('a lone second ending still plays');
  const dense = S.toSong({
    name: 'Dense marks', tempos: [{ t: 0, bpm: 120 }], meters: [{ t: 0, num: 4, den: 4 }], keys: [{ t: 0, fifths: 0, minor: false }],
    marks: Array.from({ length: 76 }, (_, i) => ({ t: i * 4, text: 'M' + (i + 1) })),
    parts: [{ id: 'p1', name: 'Piano', program: 0, notes: Array.from({ length: 76 }, (_, i) => ({ t: i * 4, d: 4, n: 60, v: 80 })) }],
    end: 304, left: [],
  }, lib);
  assert.equal(S.fromSong(dense.song).parts[0].notes.length, 76); ok('dense rehearsal marks do not truncate a score');
  const extDrums = S.toSong({
    name: 'Marching', tempos: [{ t: 0, bpm: 120 }], meters: [{ t: 0, num: 4, den: 4 }], keys: [{ t: 0, fifths: 0, minor: false }], marks: [],
    parts: [{ id: 'd1', name: 'Tenors', program: 0, drums: true, notes: [{ t: 0, d: 1, n: 24, v: 90 }, { t: 1, d: 1, n: 96, v: 90 }] }],
    end: 4, left: [],
  }, lib);
  assert.deepEqual(S.fromSong(extDrums.song).parts[0].notes.map(x => x.n), [24, 96]); ok('extended drum keys round-trip without shifting'); }
{ const r = MX.read(xml(bar(0, attrs('4,4', '<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>', 2) + '<direction><direction-type><dynamics><p/></dynamics></direction-type><sound tempo="90"/></direction>' + nt('D5', 12), ' implicit="yes"') + bar(1, nt('E5', 48, '<tie type="start"/>')) + bar(2, nt('E5', 12, '<tie type="stop"/>') + nt('G5', 4) + nt('A5', 4) + nt('B5', 4) + '<note><rest/><duration>24</duration></note>')), 'x.xml');
  const n = r.parts[0].notes; assert.deepEqual(n.map(x => x.n), [72, 74, 77, 79, 81]); assert.equal(n[1].d, 5); near(n[3].t, 6 + 1 / 3, 1e-9, 'a triplet'); assert.equal(n[0].v, 54); assert.equal(r.keys[0].fifths, 0); assert.equal(r.tempos[0].bpm, 90); assert.equal(r.parts[0].program, 71);
  const s = S.toSong(r, lib).song; assert.deepEqual(s.tracks[0].patterns[0].notes.slice(0, 2).map(x => [x.s, x.l]), [[9, 3], [12, 15]]); assert.equal(s.tracks[0].div, 3); assert.equal(s.key, 0); ok('an upbeat, a tie across a bar, a triplet and a transposing part'); }
{ // how a bow joins them: under a slur, on their own, lifted; a stress; a turn whose notes are written out hidden is played once
  const no = x => `<notations>${x}</notations>`, slur = t => no(`<slur type="${t}" number="1"/>`), dot = no('<articulations><staccato/></articulations>'), mark = m => `<direction><direction-type><dynamics><${m}/></dynamics></direction-type></direction>`;
  const r = MX.read(xml(bar(1, attrs() + mark('p') + nt('C4', 12, slur('start')) + nt('D4', 12) + nt('E4', 12, slur('stop')) + nt('F4', 12)) + bar(2, nt('G4', 12, dot) + nt('A4', 12, dot) + mark('fz') + nt('B4', 12) + nt('C5', 12))), 'x.xml'), n = r.parts[0].notes;
  assert.equal(n[1].j, 1); assert.equal(n[2].j, 1); assert.notEqual(n[3].j, 1, 'the slur is over'); assert.equal(n[4].j, 3, 'a dot'); assert.ok(n[4].d < 1); assert.ok(n[6].v > n[5].v + 10 && n[7].v === n[5].v, 'fz is one note: ' + n.map(x => x.v));
  const h = MX.read(xml(bar(1, attrs() + nt('A4', 24, '<voice>1</voice>') + nt('C5', 24, '<voice>1</voice>') + '<backup><duration>36</duration></backup>'
    + '<note print-object="no"><pitch><step>A</step><octave>4</octave></pitch><duration>12</duration><voice>2</voice>' + no('<ornaments><turn/></ornaments>') + '</note>')), 'x.xml').parts[0].notes;
  assert.deepEqual(h.map(x => x.n), [69, 71, 69, 67, 69, 72], 'the turn, and no second A: ' + JSON.stringify(h)); ok('slurs, dots, a stress and a turn'); }
{ const lyr = (t, k) => `<lyric number="1"><syllabic>${k}</syllabic><text>${t}</text></lyric>`, r = MX.read(xml(bar(1, attrs('3,4', '<staves>2</staves>') + '<note><grace/><pitch><step>B</step><octave>4</octave></pitch><voice>1</voice><staff>1</staff></note>' + nt('C5', 24, '<voice>1</voice><staff>1</staff>' + lyr('Glo', 'begin')) + nt('E5', 24, '<voice>1</voice><staff>1</staff>', '<chord/>') + nt('D5', 12, '<voice>1</voice><staff>1</staff>' + lyr('ry', 'end')) + '<backup><duration>36</duration></backup>' + nt('C3', 36, '<voice>5</voice><staff>2</staff>')), '<midi-instrument id="i"><midi-program>1</midi-program></midi-instrument>'), 'x.xml');
  assert.equal(r.parts.length, 2); assert.equal(r.parts[1].into, r.parts[0].id); assert.deepEqual(r.parts[0].notes.map(x => x.w || ''), ['', 'Glo-', '', 'ry']); assert.ok(r.parts[0].notes[0].d < 0.2); const s = S.toSong(r, lib).song; assert.equal(s.tracks[1].playsInto, 0); assert.equal(s.meter.num, 3); ok('two staves, a chord, a grace note and words'); }
{ const part = key => ({ id: key + '', name: 'CHOIR ' + key, program: 52, notes: [0, 1].map(t => ({ t, d: 1, n: key, v: 80, w: 'la' })) });
  const { song: s, report } = S.toSong({ name: 'x', parts: [72, 64, 55, 45].map(part), tempos: [{ t: 0, bpm: 90 }], meters: [], keys: [], end: 2 }, lib), low = s.tracks.slice(2);
  assert.deepEqual(s.tracks.map(t => t.patch.name), ['Soprano, sung', 'Contralto, sung', 'Viola, model', 'Cello, model'], 'no man sings unless he is asked for');
  assert.ok(low.every(t => t.patterns[0].notes.every(x => x.w === 'la')), 'the words are kept for him'); assert.match(JSON.stringify(report), /choose .+Baritone, sung/); ok('low sung parts are strings'); }
const zip = files => { const out = [], dirs = []; let at = 0; for (const [name, text, pack] of files) { const n = Buffer.from(name), raw = Buffer.from(text), d = pack ? deflateRawSync(raw) : raw, h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(pack ? 8 : 0, 8); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(pack ? 8 : 0, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42); out.push(h, n, d); dirs.push(c, n); at += 30 + n.length + d.length; } const e = Buffer.alloc(22), size = dirs.reduce((a, b) => a + b.length, 0); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(size, 12); e.writeUInt32LE(at, 16); return new Uint8Array(Buffer.concat([...out, ...dirs, e])); };
{ const z = zip([['META-INF/container.xml', '<container><rootfiles><rootfile full-path="music/a.xml"/></rootfiles></container>', false], ['music/a.xml', xml(bar(1, attrs() + nt('C4', 48))), true]]); assert.ok(MX.is(z)); assert.deepEqual(keysOf(await MX.open(z, 'a.mxl')), [60]); await assert.rejects(MX.open(z.slice(0, 60), 'a.mxl'), /damaged/); ok('a compressed .mxl'); }

// ---- the command: a new song in one step, parts added to it, and the sound
await C.exec('song.init', {}, { confirmed: true }); const before = JSON.stringify(M.song), data = Buffer.from(MF.write(S.fromSong(song('fugue')))).toString('base64'), n0 = Doc.history.length;
const rep = await C.exec('song.import', { data, name: 'fugue.mid' }); assert.equal(rep.parts.length, 3); assert.equal(rep.notes, 233); assert.equal(Doc.history.length, n0 + 1);
const e = await engine(M.song); e.call('transport', { mode: 'SONG', rec: false, metro: false }); e.call('play'); assert.ok(rms(e.play(3)) > 0.005, 'it is heard');
const alone = clone(M.song), more = await C.exec('song.import', { text: xml(bar(1, attrs() + nt('C4', 48)) + bar(2, nt('E4', 48))), name: 'two.musicxml', add: true }); assert.equal(more.added, 1); assert.equal(M.song.tracks.length, 4); const sc = S.fromSong(M.song); assert.deepEqual(sc.parts[3].notes.map(x => [x.t, x.n]), [[0, 60], [4, 64]]); same({ ...S.fromSong(alone) }, { ...sc, parts: sc.parts.slice(0, 3) }, 1e-9, 'the parts it had');
await C.exec('edit.undo'); assert.equal(JSON.stringify(M.song.tracks), JSON.stringify(alone.tracks)); await C.exec('edit.undo'); assert.equal(JSON.stringify(M.song), before); ok('the command, its undo, its parts added, and the sound');
// ---- as it was played: a stroke too short for a tick is still one stroke, and what the engine sends late is taken back
{
  await import('../ui/export-core.js'); const X = globalThis.S88Export, one = { name: 'P', bpm: 120, tracks: [{ name: 'A', mode: 0, patterns: [{ len: 16, notes: [{ s: 1, n: 60, l: 1, v: 90 }] }] }], scenes: [{ id: 's', pats: [0] }], sections: [{ scene: 's', bars: 1 }] };
  const job = { song: one, times: Array.from({ length: 17 }, (_, i) => i / 8), from: 0, to: 16, midi: 'played', mix: false, rate: 48000, format: '24', tail: 0 }, ev = (frame, on) => ({ t: 0, frame, b: [on ? 0x90 : 0x80, 60, on ? 90 : 64] });
  const back = evs => MF.read(X.noteFiles(job, evs).files[0].bytes).parts.flatMap(p => p.notes).map(n => [n.t, n.d].map(x => +x.toFixed(3)));
  const got = back([ev(6000, true), ev(6001, false), ev(6001, true), ev(6002, false), ev(12000, true), ev(18000, false)]);
  assert.ok(got.length === 3 && got.every(n => n[1] > 0 && n[1] < 0.3), JSON.stringify(got)); assert.deepEqual(got[2], [0.5, 0.25]);
  const LATE = 480, still = { rate: 48000, process: n => [new Float32Array(n), new Float32Array(n)], call: () => true, idle() {}, status: () => ({ mix: { latency: LATE, pdc: { total: LATE } } }) }; let at = -48000; at -= (128 - 48000 % 128) % 128;
  const fake = { ...still, process: n => { fake.from = at; at += n; return still.process(n); }, midi: () => [[6000, true], [12000, false]].filter(([f]) => f + LATE >= fake.from && f + LATE < at).map(([f, on]) => ({ port: 1, frame: f + LATE - fake.from, b: ev(0, on).b })) };
  const r = await X.render(fake, job); assert.deepEqual(MF.read(r.notes.find(f => f.name.endsWith('.mid')).bytes).parts[0].notes.map(n => [+n.t.toFixed(3), +n.d.toFixed(3)]), [[0.25, 0.25]], 'on its step, as the stems are');
  ok('played: every stroke has a length, and none is late by the plug-ins\' delay');
  // and through the engine: the stroke in the sound and the one in the file are at one moment, with a plug-in's delay to take back
  const dir = process.env.S88_ENGINE_DIR || 'ui', factory = (await import('node:module')).createRequire(import.meta.url)('../' + dir + '/s88engine.js');
  const program = new Uint8Array(readFileSync(join(dir, 's88engine.wasm'))).buffer, open = () => X.openEngine(factory, { program }, 48000);
  const click = { ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 0, d: 40, s: 0, r: 5 } }], filter: 0, level: 90 }, heard = { ...one, v: 4, swing: 66, swingDiv: 8, mix: { monoBass: 0, limiter: 0 }, tracks: [{ ...one.tracks[0], level: 100, follow: 'OFF', patch: click, inserts: [{ type: 'LIMITER', on: 1, mix: 100, p: [50, 50, 50, 50] }], patterns: [{ len: 16, notes: [{ s: 0, n: 72, l: 1, v: 100, o: -20 }, { s: 6, n: 72, l: 1, v: 100 }, { s: 11, n: 72, l: 1, v: 100, o: 30 }] }] }], fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] };
  const both = await X.render(await open(), { ...job, song: heard, mix: true, format: '32f' }), wavOf = new Uint8Array(await new Blob(both.files[0].parts).arrayBuffer()), x = new Float32Array(wavOf.buffer.slice(wavOf.length - 8 * both.files[0].frames));
  const loud = Array.from({ length: x.length >> 1 }, (_, i) => Math.abs(x[2 * i])), strokes = []; let quiet = 1e9; for (let i = 0; i < loud.length; ++i) { if (loud[i] > 0.01) { if (quiet > 2000) strokes.push(i); quiet = 0; } else ++quiet; }
  const said = MF.read(both.notes.find(f => f.name.endsWith('.mid')).bytes).parts.flatMap(p => p.notes).map(n => Math.round(n.t * 24000)).sort((a, b) => a - b);
  assert.ok(strokes.length === 3 && said.length === 3 && strokes.every((at, i) => Math.abs(at - said[i]) < 150), 'three strokes, heard at ' + strokes + ' and written at ' + said);
  const piano = clone(heard);
  piano.tracks[0].name = 'Right hand';
  piano.tracks.push({ ...clone(piano.tracks[0]), name: 'Left hand', playsInto: 0, patterns: [{ len: 16, notes: [{ s: 4, n: 48, l: 2, v: 90 }] }] });
  piano.scenes[0].pats.push(0);
  const files = (await X.render(await open(), { ...job, song: piano, musicxml: 'played' })).notes;
  for (const sc of [MF.read(files[0].bytes), MX.read(new TextDecoder().decode(files[1].bytes))])
    assert.deepEqual(sc.parts.map(p => p.notes.map(n => n.n)), [[72, 72, 72], [48]]);
  ok('played: the notes in the file are where the sound has them, and the next pass\'s early one is in neither');
}
{ // a tempo under 3.6 does not go into a MIDI file: a beat is so many quarters there, as long as it is in the song, and it reads back as it was
  const score = tempos => ({ name: 'T', end: 16, meters: [{ t: 0, num: 3, den: 4 }], keys: [], marks: [], tempos, parts: [{ t: 0, name: 'P', program: 0, notes: [{ t: 1, d: 1, n: 60, v: 90 }, { t: 7.5, d: 0.25, n: 62, v: 90 }] }] });
  for (const [bpm, wide] of [[1, 4], [3.5, 4], [3.6, 1], [1000, 1]]) {
    const f = MF.write(score([{ t: 0, bpm }, { t: 4, bpm: 1000 }])), at = f.findIndex((x, i) => x === 0xFF && f[i + 1] === 0x51), us = f[at + 3] << 16 | f[at + 4] << 8 | f[at + 5], r = MF.read(f);
    assert.ok(Math.abs(us * wide - 6e7 / bpm) < 4, bpm + ': ' + us); assert.ok(Math.abs(r.tempos[0].bpm / bpm - 1) < 1e-5 && Math.abs(r.tempos[1].bpm - 1000) < 0.1);
    assert.deepEqual([r.end, r.meters[0].num, r.parts[0].notes.map(n => [n.t, n.d])], [16, 3, [[1, 1], [7.5, 0.25]]]);
  }
  ok('tempos from 1 to 1000 in a MIDI file, each as long as it is');
}
{ // what a section's edge cuts off a note, at its start as at its end
  const cut = notes => S.fromSong({ name: 'E', bpm: 120, tracks: [{ name: 'A', mode: 0, patterns: [{ len: 16, notes }] }], scenes: [{ id: 's', pats: [0] }], sections: [{ scene: 's', bars: 1 }] }).parts[0].notes.map(n => [n.t * 4, n.d * 4].map(v => +v.toFixed(3)));
  assert.deepEqual(cut([{ s: 0, n: 60, l: 1, o: -20 }]), [[0, 0.8]]); assert.deepEqual(cut([{ s: 14, n: 60, l: 4 }]), [[14, 2]]);
  const free = clock => S.fromSong({ name: 'F', bpm: 120, tracks: [{ name: 'A', mode: 0, clock, patterns: [{ len: 12, notes: [{ s: 0, n: 60, l: 1 }] }] }], scenes: [{ id: 's', pats: [0] }], sections: [{ scene: 's', bars: 1 }, { scene: 's', bars: 1 }] }).parts[0].notes.map(n => n.t * 4);
  assert.deepEqual([free('RESET'), free('FREE')], [[0, 12, 16, 28], [0, 12, 24]]);
  ok('an early note lasts as long as is left of it, and a track with its own clock keeps it');
}
{ // Fault 7 & 9: explicit arranger in lyricist credit preserved; complementary split bars around a double barline are not padded
  const splitXml = `<?xml version="1.0"?><score-partwise version="4.0">
    <credit><credit-type>lyricist</credit-type><credit-words>Arr. Anders Arnholm</credit-words></credit>
    <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
    <part id="P1">
      <measure number="1"><attributes><divisions>12</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>${nt('C4', 18)}<barline location="right"><bar-style>light-heavy</bar-style></barline></measure>
      <measure number="2">${nt('D4', 6)}</measure>
      <measure number="3">${nt('E4', 24)}</measure>
    </part></score-partwise>`;
  const r = MX.read(splitXml, 'split.musicxml');
  assert.equal(r.meta.arranger, 'Arr. Anders Arnholm');
  assert.deepEqual(r.bars.map(b => b.len), [1.5, 0.5, 2]);
  assert.deepEqual(r.parts[0].notes.map(n => n.t), [0, 1.5, 2]);
  ok('arranger in lyricist credit kept, and split bars around a double barline keep their lengths');
}
rmSync(dir, { recursive: true }); console.log('all passed'); process.exit(0);
