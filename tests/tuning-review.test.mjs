// Regressions across the song, a track with its own tuning and the engine that plays it.
import assert from 'node:assert/strict';
import { M, engine, hear, KINDS } from './tuning-kit.mjs';
import '../ui/music-labels.js';
const { S88TuningLine: T, S88Octave: O, S88Chords: H, S88L: L, S88SubLife: life } = window;
const tuning = line => line === '12 equal' ? { scale: T.equal(12, 1200), keyed: 1 } : line ? T.read(line).t : null;
const song = (line, own, chords = [{ root: 'C', beats: 4 }]) => ({
  ...M.newSong(), v: 5, key: 0, scale: 'MAJOR', seed: 1, tuning: tuning(line),
  scenes: [{ id: 's1', pats: [0], prog: 'p1' }], sections: [{ scene: 's1', bars: 1 }],
  progs: [{ id: 'p1', chords }], tracks: [{ ...M.newTrack(0, { mode: 0 }), tuning: tuning(own), follow: 'OFF',
    patterns: [{ name: 'A', len: 16, notes: [], lanes: [], mangles: [] }] }]
});
const pattern = s => s.tracks[0].patterns[0];
const give = s => { assert.ok(engine.call('setSong', JSON.stringify(s))); engine.process(128); };
const keys = notes => notes.map(x => x.n).sort((a, b) => a - b);
const render = s => { give(s); return keys(engine.call('render', 0, 0, 1)); };
function mangle(s, type, p, n = 60) {
  Object.assign(pattern(s), { mangles: [{ type, p, on: 1 }], notes: n == null ? [] : [{ n, s: 0, l: 1, v: 100 }] });
  return s;
}
let failures = 0;
function check(name, test) {
  try { test(); console.log('ok   ' + name); }
  catch (e) { console.log(name, e.message); failures++; }
}
const edo = '31 equal', bp = '13 of 3/1', twelve = '12 equal';
for (const [type, p, n, want] of [
  ['HARMONY', { interval: 9 }, 60, [60, 91]], ['CHORD', { kind: 0 }, 73, [73, 83, 91]],
  ['CHORD', { kind: 5 }, 60, [60, 78]], ['CHORD', { inversion: 1 }, 60, [70, 78, 91]],
  ['CHORD', { spread: 1 }, 60, [60, 70, 109]], ['ECHO', { pitch: 7, repeats: 1 }, 60, [60, 78]]
]) check(type + ' ' + JSON.stringify(p), () => {
  const s = mangle(song(null, edo), type, p, n);
  assert.deepEqual(render(s), want);
  assert.deepEqual(keys(L.localBake(s, 0, 0)), want);
});
for (const type of ['CHORD', 'HARMONY']) check(type + ' octave in five equal', () => {
  assert.deepEqual(render(mangle(song('5 equal'), type, { kind: 4, interval: 9 })), [60, 65]);
});
for (const [line, own, bass, key] of [[bp, twelve, 4, 64], [null, bp, 11, 63]]) {
  for (const c of [{ bass: 'E' }, { pedal: { note: 'E', span: 1 } }]) check('bring ' + JSON.stringify(c) + ' to ' + own, () => {
    const chord = { root: 'C', beats: 4, ...c }, s = song(line, own, [chord]), tr = s.tracks[0];
    tr.mode = 1;
    const p = O.chord(chord, s, tr);
    assert.deepEqual([c.bass ? p.bass : p.pedal, ...render(mangle(s, 'PROGRESSION', { text: 'SONG', low: 60 }, null))], [bass, key]);
  });
}
const peak = a => Math.max(...a.map(Math.abs));
check('13 of 3/1 class 8 is C4, the resonator sees C E G', () => {
  // The insert listens to the song chord on a track that always uses twelve keys.
  const on = (line, root) => {
    const s = song(line, twelve, [{ root, beats: 4 }]); delete s.tracks;
    const track = { tuning: tuning(twelve), inserts: [M.insert({ type: 'PITCHLAB', p: Object.assign(M.labPart('PITCHLAB',4),{14:70}), mix: 100 })] };
    return hear(KINDS.wave, 60, s, { track, skip: 0, secs: 0.1 });
  };
  const a = on(null, 'C'), b = on(bp, 'C'), c = on(null, 'Ab'), distance = x => peak(a.map((v, i) => v - x[i]));
  assert.ok(peak(a) > 0.001 && distance(c) > 0.001 && distance(b) < 0.0001, [peak(a), distance(c), distance(b)].join());
});
for (const [line, own, lo, hi, mode, want] of [[null, edo, 48, 72, 'SCALE', [52, 57, 60, 65, 70]], ['5 equal', null, 60, 64, 'FIVE', [60, 61, 62, 63, 64]]]) check('LIFE ' + mode, () => {
  const s = song(line, own), u = { type: 'LIFE', vars: [{ rep: 1, notes: [] }], lo, hi, s: 0, len: 16, life: { rule: 'B3/S23', keys: mode, cells: want.map((_, i) => 257 * i) } };
  pattern(s).subs = [u];
  assert.deepEqual([keys(life.notesOf(s, false, u, 0, s.tracks[0])), render(s)], [want, want]);
});
check('carry by pitch across a twelfth', () => {
  const s = song(bp);
  assert.deepEqual([O.of(s).fromTwelve(72), O.of({ ...s, key: 2 }).fromTwelve(60)], [68, 60]);
});
check('smooth in 31 equal', () => {
  const s = song(edo);
  assert.deepEqual(window.S88ChordWhy.smooth(H.read('C G Am F', s).chords, s).map(c => c.inv), [0, 1, 0, 1]);
});
check('twelve-key track keeps its keyboard and names', () => {
  const s = song(edo, twelve), tr = s.tracks[0], was = M.song; M.song = s;
  try { assert.deepEqual([!!M.octave(s, tr), M.noteName(61, tr), window.S88MusicLabels.noteName(61, true, tr)], [false, 'C#4', 'C#4']); }
  finally { M.song = was; }
});
check('piano attack at 61.368 semitones, including when the register rounds back to the key', () => {
  const piano = { ops: [M.op({ type: 'PIANO', level: 60, env: { a: 5, d: 1000, s: 100, r: 60 } })] };
  const strike = (per, key) => hear(piano, key, { key: 0, seed: 1, tuning: tuning(per + ' equal on D') }, { skip: 0, secs: 0.1 });
  const a = strike(19, 61), b = strike(38, 60), diff = peak(a.map((x, i) => x - b[i]));
  assert.ok(peak(a) > 0.001 && diff < peak(a) / 1000, diff + ' of ' + peak(a));
});
for (const [name, chord, want] of [['ii', { deg: 'ii' }, 64], ['bV', { deg: 'bV' }, 76], ['#IV', { deg: '#IV' }, 75], ['C#', { root: 'C#' }, 62], ['C/E^', { root: 'C', bass: 'E^' }, 71]]) check('spelt ' + name, () => {
  const s = song(edo); if (name === 'ii') s.scale = '0 1.5 3.5 5 7 8.5 10.5';
  s.tracks[0].mode = 1;
  const notes = render(mangle(s, 'PROGRESSION', { text: name, low: 60 }, null));
  assert.deepEqual([M.spellChord(chord, [], 60, 0, s.scale, s)[0], engine.call('spell', name, [], 60)[0], ...notes], [want, want, want]);
});
for (const [line, low, bass, want] of [[edo, 115, 'Av', 113], ['100 equal', 48, 'C' + 'v'.repeat(20), 40]]) check('high bass ' + line, () => {
  const s = song(line), c = { root: 'C', bass }; give(s);
  const notes = M.spellChord(c, [], low, 0, s.scale, s);
  assert.deepEqual(engine.call('spell', c, [], low), notes);
  assert.equal(notes[0], want);
});
check('distinct chord tones inside one semitone', () => {
  const s = song(edo), c = { root: 'C', q: '0 0.4 4 7' }; give(s);
  assert.deepEqual([engine.call('spell', c, [], 60), M.spellChord(c, [], 60, 0, s.scale, s)], [[60, 61, 70, 78, 91], [60, 61, 70, 78, 91]]);
});
check('adopt follows G in the track’s keys', () => {
  const s = song(null, edo, [{ root: 'C', beats: 2 }, { root: 'G', beats: 2 }]);
  pattern(s).notes = [{ s: 8, l: 1, n: 60, v: 100 }];
  const out = engine.call('adoptFollow', JSON.stringify(s), 1);
  assert.deepEqual([pattern(out).notes[0].n, ...render(out)], [73, 60]);
});
check('KBM reference outside the playing range', () => {
  const s = song('12 equal only keys 48-60'); s.ref = { n: 69, hz: 415 };
  const data = window.S88App.keyMapText(s).split('\n').filter(x => !x.startsWith('!')).map(Number);
  assert.deepEqual(data.slice(1, 6), [48, 60, 60, 69, 415]);
});
check('KBM reference on an unmapped key survives export, zero Hz is invalid', () => {
  const s = song(null), t = { scale: [100, 200, 300], root: 60, ref: 60, hz: 415, size: 4, map: [-1, 0, 1, 2] };
  const text = window.S88App.keyMapText(s, { tuning: t });
  const read = text => engine.call('scala', { format: 'kbm', tuning: t, text }).tuning;
  assert.deepEqual([read(text)?.hz, read(text.replace(/\n[0-9]+\.\d+\n/, '\n0\n'))?.hz], [415, undefined]);
});
check('a key map moves by any number of steps, on the page and in the engine', () => {
  for (const line of ['12 equal keys 0 2 4 turning 6', '12 equal keys 0 . 1 2 . turning 24', '5 equal keys 0 2 4 turning 6', '19 equal keys 0 . 1 . 2 turning 7 key 45 = 200', '88 cents keys 0 . 1 . 2', '9/8 5/4 4/3 3/2 5/3 15/8 keys . 9 1 turning 5', '9/8 5/4 4/3 3/2 5/3 15/8 white keys key 61 = 300']) {
    const t = tuning(line), r = engine.call('scala', { tuning: t, key: 0 }); assert.ok(r.notes, line + ': ' + r.problem);
    for (let k = 0; k < 128; ++k) { const p = T.keyPitch(t, 0, k); if (p != null) assert.ok(Math.abs(p - r.notes[k]) < 0.001, `${line}: key ${k} is ${p} on the page, ${r.notes[k]} in the engine`); }
  }
});
check('slash bass in the gaps', () => {
  const s = song(edo);
  for (const [word, k] of [['C/E½#', 71], ['C/E½b', 69], ['C/E↑', 71], ['C/E↓', 69], ['C^/E', 70]]) {
    const [c] = H.read(word, s).chords; assert.ok(c, word);
    assert.equal(O.chord(c, s).bass, k % 31, word);
    assert.equal(O.chord(H.read(H.symbol(c, s), s).chords[0], s).bass, k % 31);
  }
});
check('slash bass keeps its written place before a lift and across a twelfth', () => {
  const s = song(bp), [c] = H.read('C/B↑', s).chords;
  assert.deepEqual([H.symbol({ root: 'C', inv: 1, tr: 2 }, song(edo)), O.chord(c, s).bass, O.chord(H.read(H.symbol(c, s), s).chords[0], s).bass], ['C/E', 69 % 13, 69 % 13]);
});
check('local SCALE, CHORD and ACID on a 31-key track', () => {
  const bake = (type, p, n) => keys(L.localBake(mangle(song(null, edo), type, p, n), 0, 0));
  assert.deepEqual(bake('SCALE', {}, 64), [65]);
  assert.deepEqual(bake('SCALE', { how: 1 }, 64), []);
  assert.deepEqual(bake('CHORD', { kind: 0 }, 73), [73, 83, 91]);
  const s = mangle(song(null, edo), 'ACID', { range: 2, density: 100, note: 36 }, null);
  s.tracks[0].mode = 1;
  const acid = keys(L.localBake(s, 0, 0));
  assert.deepEqual(acid, render(s));
  assert.ok(acid[0] < 60 && acid.at(-1) >= 60 && acid.every(k => O.of(song(edo)).in(k)), acid.join());
});
check('empty rhythm row begins at C3 on the track', () => {
  const s = song(null, edo);
  assert.equal(window.S88App.rhythmRow({ s, tr: s.tracks[0], pat: pattern(s) }).row, 29);
});
check('implicit tonic on a five-key octave', () => {
  const s = song('5 equal', null, []);
  assert.deepEqual(window.S88Lock.chordAt(s, 0).chord.tones, [0, 2, 3]);
});
check('PICKS uses a repeat and a fifth in 13 of 3/1', () => {
  assert.deepEqual(render(mangle(song(bp), 'DEVELOP', { word: 26, every: 1, on: 1 })), [60, 65, 65, 65, 73, 73, 73, 78]);
});
check('JOIN NEAR measures a tone and WALKS approaches by a half step', () => {
  const s = mangle(song(edo), 'JOIN', { pitch: 1 });
  pattern(s).notes.push({ s: 1, n: 65, v: 100, l: 1 });
  assert.deepEqual([render(s), render(mangle(song(edo), 'DEVELOP', { word: 11, every: 1, on: 1 }))], [[60], [60, 70, 78, 88]]);
});
check('large-period mono progression keeps its bass class', () => {
  const s = song('100 equal', null, [{ root: 'C', bass: 'C' + 'v'.repeat(20), beats: 4 }]);
  s.tracks[0].mode = 1;
  assert.deepEqual(render(mangle(s, 'PROGRESSION', { text: 'SONG', low: 48 }, null)), [40]);
});
check('wide written voicing stays on its own keys', () => {
  const c = { root: 'C', voicing: [0, 4, 31], beats: 4 }, s = song(edo, null, [c]);
  const want = [60, 70, 109]; // 60 + 2 * 31 + 18 = 140, brought down one repeat
  assert.deepEqual([H.spell(c, s), render(mangle(s, 'PROGRESSION', { text: 'SONG', low: 60 }, null))], [want, want]);
});
check('audition uses track scale rows', () => {
  const s = song(null, edo);
  assert.deepEqual(window.S88App.audition.scaleOf(s, s.tracks[0]).filter(n => n >= 48 && n <= 72), [52, 57, 60, 65, 70]);
});
check('the note interpreters snap, move degrees and find chord tones in track keys', () => {
  const N = window.S88Note, s = song(edo), o = M.octave(s), c = { root: 29, tones: [0, 10, 18] };
  for (const [op, a, b, want] of [['SNAP', 64, 0, 65], ['DEG', 60, 7, 91], ['TONE', 60, 3, 91], ['SEMIS', 60, 7, 78]]) {
    const prog = { kind: 'REW', nm: [[N.OPS.findIndex(x => x[0] === op), 0, 0, 16, b]] }, args = [prog, [a, 100, 0, 12], 1, o.key, o.steps, c];
    assert.deepEqual([N.run(...args, o)[0], engine.call('noteEval', ...args, s.tuning)[0]], [want, want]);
  }
});
process.exit(failures ? 1 : 0);
