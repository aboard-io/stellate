// A tuning typed as a line (ui/os/music/tuning-line.js): what each way of writing one gives, that what is written reads back, what is
// said of a word that is wrong, and the commands that put it in a song. node tests/tuning-line.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88: M, S88C: C, S88D: D, S88Doc: Doc, S88TuningLine: T, S88State: { U } } = globalThis.window, ok = s => console.log('ok   ' + s);
const get = (x, o) => { const r = T.read(x, o); assert.equal(r.error, undefined, x + ': ' + r.error); return r; }, near = (x, want, o) => { const sc = get(x, o).t.scale; assert.equal(sc.length, want.length, x + ': ' + sc); want.forEach((c, i) => assert.ok(Math.abs(sc[i] - c) < 0.06, x + ', step ' + (i + 1) + ': ' + sc[i] + ', not ' + c)); };
{ // the ways to write one
  assert.equal(get('12 equal').t, null); assert.equal(get('equal').t, null); for (const x of ['19 equal', '19edo', '19-tet', 'edo 19', '19 of 2/1']) assert.equal(get(x).t.scale.length, 19, x);
  assert.ok(Math.abs(get('13 of 3/1').t.scale[12] - 1901.955) < 1e-3); near('88 cents', [88]);
  const major = [203.91, 386.31, 498.04, 701.96, 884.36, 1088.27, 1200]; near('1/1 9/8 5/4 4/3 3/2 5/3 15/8 2/1', major); near('9/8 5/4 4/3 3/2 5/3 15/8', major);
  near('204. 386.3 3/2', [204, 386.3, 701.96, 1200]); near('204 386 702', [204, 386, 702, 1200]); near('0 2 3.5 5 7 9 10.5', [200, 350, 500, 700, 900, 1050, 1200]); near('5/4 3/2 2', [386.31, 701.96, 1200]);
  near('5 5 3 5 5 5 3 of 31', [193.55, 387.1, 503.23, 696.77, 890.32, 1083.87, 1200]); near('9 4 9 9 4 9 9 commas', [203.77, 294.34, 498.11, 701.89, 792.45, 996.23, 1200]);
  near('harmonics 4-8', [386.31, 701.96, 968.83, 1200]); near('subharmonics 4-8', [231.17, 498.04, 813.69, 1200]); near('4:5:6', [386.31, 701.96, 1200]); near('hexany 1 3 5 7', [266.87, 386.31, 653.18, 884.36, 968.83, 1200]);
  near('fifths x7', [203.91, 407.82, 498.04, 701.96, 905.87, 1109.78, 1200]); near('1/4 comma meantone', [76.05, 193.16, 310.26, 386.31, 503.42, 579.47, 696.58, 772.63, 889.74, 1006.84, 1082.89, 1200]);
  near('9/8 5/4 3/2 repeats at 3/1', [203.91, 386.31, 701.96, 1901.96]); assert.equal(get('19 equal stretched to 1203').t.scale[18], 1203); near('hz 200 250 300 400', [386.31, 701.96, 1200]); assert.deepEqual(get('hz 200 250 300 400').ref, { n: 55, hz: 200 });
  assert.deepEqual(get('19 equal on D3').t.root, 50); assert.deepEqual(get('9/8 5/4 4/3 3/2 5/3 15/8 white keys').t.map, [0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6]); assert.equal(get('PIPES: 9/8 3/2').t.name, 'PIPES');
  ok('equal steps, ratios, cents, half steps, steps of an equal division, harmonics, chains, products and measured pitches');
}
{ // the reference
  for (const [x, n, hz] of [['A=415', 69, 415], ['a 432', 69, 432], ['A432', 69, 432], ['430 Hz', 69, 430], ['C 256', 60, 256], ['D4 = 288 Hz', 62, 288], ['C 256 1/4 comma meantone', 60, 256], ['31 equal, A=442', 69, 442]]) assert.deepEqual(get(x).ref, { n, hz }, x);
  assert.equal(get('A=415').only, true); assert.match(T.read('A2=440').error, /A2 is near 110 Hz/); ok('a note and its pitch, alone or beside a tuning');
}
{ // files
  const scl = '! x.scl\n!\nA test: five\n 5\n!\n 240.0\n 3/2 fifth\n 7/4\n 1000.\n 2\n', kbm = '! map\n12\n0\n127\n60\n69\n432.0\n5\n0\nx\n1\nx\n2\n';
  near(scl, [240, 701.96, 968.83, 1000, 1200]); const t = get(kbm, { now: get('5 equal').t }).t; assert.deepEqual([t.map.slice(0, 6), t.octave, t.ref, t.hz], [[0, -1, 1, -1, 2, -1], undefined, 69, 432]); ok('the text of a scale file and of a keyboard map');
}
{ // what is written reads back
  for (const x of ['19 equal', '13 of 3/1', '88 cents', '9/8 5/4 4/3 3/2 5/3 15/8', '204 386.35 3/2', 'fifths 696.6 x12', 'harmonics 8-16', '31 equal stretched to 1203', '5 equal keys 0 . 1 . 2 3 . 4 . . . .', '7 equal white keys on D3', '19 equal only keys 36-96', '17 equal key 69 = 415', 'NAME: 9/8 3/2 on C#4', '99.27 366.91 repeats at 833.09c', '9/8 5/4 repeats at 3/2'])
    { const t = get(x).t; assert.deepEqual(get(T.write(t)).t, t, x + ' as ' + T.write(t)); }
  const round = t => t && { ...t, octave: t.octave ?? (t.map ? t.scale.length : undefined), scale: t.scale.map(c => Math.round(c * 100) / 100) }; for (const b of D.TUNINGS) { assert.deepEqual(round(get(T.write(b.t)).t), round(b.t), b.name); if (b.t) for (const n of [b.name, b.name.toLowerCase()]) assert.deepEqual(round(get(n).t), round(b.t), n); assert.equal(D.tuningIndex(b.t), D.TUNINGS.indexOf(b), b.name); } ok('every one of them, and the library, is written and read back');
}
{ // the drone lab lists its pitches as ratios over several octaves; where the shelf has the same tuning, they are the same numbers
  const DT = globalThis.window.S88DroneTunings, L = globalThis.window.S88TheoryShelf, same = { ptolemy: 'europe/just', septimal: 'new/sevens', partch: 'new/partch-43', shruti: 'north-india/shruti', welltuned: 'new/well-tuned-piano', slendro: 'java/slendro-one-set', pelog: 'java/pelog', meantone: 'europe/meantone', et19: 'europe/nineteen', et31: 'europe/thirty-one', et24: 'arab/quarter-tones', et7: 'thailand/seven-equal', bohlen: 'new/bohlen-pierce-just' };
  for (const [id, at] of Object.entries(same)) { const x = L.get('tuning/' + at), turn = x.period || 1200, own = DT.get(id).pitches.map(([, r]) => 1200 * Math.log2(r)).filter(c => c > -0.6 && c < turn - 0.6); assert.equal(own.length, x.steps.length, id); x.steps.slice().sort((a, b) => a - b).forEach((c, i) => assert.ok(Math.abs(own[i] - c) < 0.6, id + ', step ' + i + ': ' + own[i] + ', not ' + c)); }
  for (const b of D.TUNINGS) assert.ok(b.name.length <= 24 && b.group && (!b.t || b.t.name.length <= 24), b.name); assert.equal(new Set(D.TUNINGS.map(b => b.name)).size, D.TUNINGS.length); assert.equal(D.tuningNamed('nothing at all'), undefined); assert.equal(D.tuningNamed('equal'), null); ok(D.TUNINGS.length + ' tunings by name, and the drone lab has the same numbers');
}
{ // a name as people write it out is read, and nothing is taken for a tuning that it is not
  for (const [x, is] of [['24-EDO (Quarter-tone)', '24 equal'], ['Pythagorean 12-tone', 'pythagorean'], ['Slendro (Javanese Gamelan, typical)', 'slendro'], ['Wendy Carlos Alpha (78.0 cents/step)', 'carlos alpha'], ['Bohlen-Pierce equal temperament (13-EDT)', '13 of 3/1'], ['5-limit just major (9/8 5/4 4/3 3/2 5/3 15/8 2/1)', 'just major']]) assert.deepEqual(get(x).t, get(is).t, x);
  for (const x of ['7-Limit Just Intonation (7-note)', 'nobody\'s equal', 'Harry Partch 43-tone just intonation']) assert.ok(T.read(x).error, x); ok('a name as people write it out');
}
{ // what is wrong is named, and changes nothing
  const was = M.song; for (const [x, word, why] of [['9/8 fish 3/2', 'fish', /not a tuning step\. Type a ratio like/], ['bolen pierce', 'bolen pierce', /Did you mean/], ['19', '19', /type 19 equal\./], ['300 equal', '300', /1 to 256/], ['5 5 5 5 5 5 5 of 31', '5 5 5 5 5 5 5', /add up to 35/]])
    { const r = T.read(x); assert.equal(r.word, word); assert.match(r.error, why); assert.equal(C.exec('tuning.write', { text: x }), false); assert.equal(M.song, was); } ok('a wrong word is named and the song is as it was');
}
{ // the commands
  C.exec('tuning.write', { text: '19 equal A=415' }); assert.equal(M.song.tuning.scale.length, 19); assert.deepEqual(M.song.ref, { n: 69, hz: 415 }); C.exec('edit.undo'); assert.equal(M.song.tuning ?? null, null); assert.equal(M.song.ref ?? null, null);
  C.exec('song.ref', { n: 69, hz: 432 }); assert.ok(Math.abs(T.pitchOf(M.song, null, 69) - (69 + 12 * Math.log2(432 / 440))) < 1e-9); C.exec('song.ref', { n: 69, hz: 440 }); assert.equal(M.song.ref, null);
  assert.equal(C.exec('song.ref', { n: 69, hz: 200 }), false); C.exec('tuning.write', { text: '19 equal' }); C.exec('song.ref', { n: 69, hz: 440 }); const a = T.keyNear(M.song.tuning, 0, 69); assert.ok(Math.abs(T.pitchOf(M.song, null, a) - 69) < 1e-9, 'the key nearest A is 440 exactly');
  const t = M.song.tracks.findIndex(x => x.mode === 0), at = { track: t }; C.exec('tuning.write', { text: 'just A=415', where: 'track' }, { at }); const own = M.song.tracks[t]; assert.ok(Math.abs(440 * 2 ** ((T.pitchOf(M.song, own, 69) - 69) / 12) - 415) < 1e-6);
  C.exec('tuning.write', { text: 'harmonics 8-16', where: 'lock' }, { at }); assert.equal(M.song.tracks[t].lock.steps.length, 8); assert.equal(M.song.tracks[t].lock.to, 'typed');
  assert.match(window.S88App.keyMapText(M.song), /440\.000000/); assert.deepEqual(Doc.errors, []); void U; ok('put on the song, a track or the lock, each one step to undo');
}
{ // what a review found: each failed before
  const N = globalThis.window.S88Score, clear = () => { while (Doc.canUndo()) C.exec('edit.undo'); };
  const r = T.read('hz 268 308 357 401 465 538 key 60 = 268'); assert.ok(!r.error, r.error); assert.deepEqual([r.t.ref, r.t.hz], [60, 268]); ok('pitches measured in hertz, with a key named for one of them');
  for (const [text, name] of [['just', /JUST/], ['1/4 comma meantone', /./], ['19 equal on the key', /19 EQUAL/]]) { clear(); C.exec('tuning.write', { text, where: 'song' }); const t = M.song.tuning; assert.match(t.name, name); C.exec('scale.write', { text: 'D dorian' }); assert.deepEqual(M.song.tuning?.scale, t.scale, text + ' and a new scale'); C.exec('theory.clear', { what: 'scale' }); assert.deepEqual(M.song.tuning?.scale, t.scale, text + ' and no scale'); C.exec('theory.clear', { what: 'tuning' }); assert.equal(M.song.tuning ?? null, null); }
  ok('a tuning that was chosen stays when the scale is changed or let go of');
  clear(); const tr = M.song.tracks.findIndex(x => x.mode === 0), at = { track: tr }, hz = k => 440 * 2 ** ((T.pitchOf(M.song, M.song.tracks[tr], k) - 69) / 12);
  C.exec('tuning.write', { text: '19 equal key 69 = 220', where: 'track' }, { at }); const a = T.keyNear({ ...M.song.tracks[tr].tuning, ref: -1 }, 0, 69); C.exec('tuning.write', { text: 'A=432', where: 'track' }, { at }); assert.ok(Math.abs(hz(a) - 432) < 1e-6, 'A is at ' + hz(a)); ok('a track that has a reference takes another on the same key');
  clear(); const tuned = () => N.fromSong(M.song).tuned ?? 0, near = (x, y, why) => assert.ok(Math.abs(x - y) < 1e-6, why + ': ' + x + ', not ' + y);
  C.exec('tuning.write', { text: '19 equal key 69 = 415' }); { const t = M.song.tuning; near(tuned(), T.pitchOf(M.song, null, 60) - T.pitchOf({ ...M.song, tuning: { ...t, ref: -1 } }, null, 60), 'a tuning with a reference of its own'); assert.ok(Math.abs(tuned()) > 0.1); }
  clear(); C.exec('tuning.write', { text: '19 equal A=415' }); near(tuned(), T.shift(M.song, null), '19 equal at 415'); clear(); C.exec('song.ref', { n: 69, hz: 415 }); near(tuned(), 12 * Math.log2(415 / 440), 'twelve at 415'); clear(); assert.equal(N.fromSong(M.song).tuned, undefined); C.exec('tuning.write', { text: '19 equal key 69 = 415', where: 'track' }, { at }); { const p = N.fromSong(M.song).parts.find(x => x.t === tr); near(p.tuned, T.moved(M.song, M.song.tracks[tr]), 'a track by itself'); const h = (globalThis.window.S88MidiFile || N).heads(N.fromSong(M.song)).find(x => x.t === tr); assert.ok(h.events.some(e => e.b[1] === 100 && e.b[2] === 1), 'and its channel says it'); } ok('a MIDI file says how far the keys are moved, in any tuning');
}
process.exit(0);
