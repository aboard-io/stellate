// An octave that is not twelve keys (docs/TUNING-OCTAVES.md): which keys chords and scales are on, that the page and the engine
// have the same, and that a song in twelve knows nothing of it. S88_ENGINE_DIR=build/heap for a build of your own.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), H = need('./headless.js').boot(); await H.ready;
const { S88: M, S88TuningLine: T, S88Octave: O, S88Lock: L } = globalThis.window, engine = await need('../tools/spl-engine.js')(48000);
const mod = (x, n) => ((x % n) + n) % n, base = { ...M.newSong(), v: 5 };
const song = (line, o = {}) => ({ ...base, bpm: 120, key: 0, scale: 'MAJOR', tuning: line ? T.read(line).t : null, tracks: [{ ...M.newTrack(0, { mode: 0 }) }], ...o });
const give = s => { assert.ok(engine.call('setSong', JSON.stringify(s)), 'the engine takes the song'); engine.process(128); };
let done = 0; const ok = (name, f) => { f(); ++done; console.log('ok   ' + name); };

ok('twelve keys: nobody asks for more', () => {
  for (const l of ['', '12 equal', 'Werckmeister III', 'rast on the key', '12 equal stretched to 1203']) assert.equal(O.of(song(l)), null, l);
  assert.equal(M.noteName(61), 'C#4'); assert.deepEqual(M.chordOf(60, song(''), 'TRIAD'), [60, 64, 67]);
});
ok('how many keys an octave has', () => {
  for (const [l, per] of [['19 equal', 19], ['31 equal', 31], ['53 equal', 53], ['13 of 3/1', 13], ['88 cents', 14], ['78 cents', 15], ['7 equal', 7], ['24 equal', 24], ['5 equal', 5], ['hexany 1 3 5 7', 6]])
    { const o = O.of(song(l)); assert.equal(o ? o.per : 12, per, l + ' ' + JSON.stringify(T.read(l).t)); }
});
ok('chords and scales, spelt by fifths where a tuning has good ones', () => {
  const spell = (l, c, o) => M.spellChord(c, [], 60, o?.key || 0, o?.scale || 'MAJOR', song(l, o));
  assert.deepEqual(spell('31 equal', { root: 'C', q: 'MAJ' }), [60, 70, 78, 91]);
  assert.deepEqual(spell('31 equal', { root: 'C', q: 'AUG' }).slice(0, 3), [60, 70, 80], 'C E G#, and not A flat');
  assert.deepEqual(spell('31 equal', { root: 'C', q: 'DIM' }).slice(0, 3), [60, 68, 76]);
  assert.deepEqual(spell('31 equal', { root: 'C', q: '0 3.5 7' }).slice(0, 3), [60, 69, 78], 'a third between the two');
  assert.deepEqual(spell('31 equal', { root: 'C#', q: 'MAJ' }).slice(0, 1), [62]); assert.deepEqual(spell('31 equal', { root: 'Db', q: 'MAJ' }).slice(0, 1), [63]);
  assert.deepEqual(spell('31 equal', { root: 'C^', q: 'MAJ' }).slice(0, 3), [61, 71, 79]);
  assert.deepEqual(spell('19 equal', { deg: 'V', q: '7' }).slice(0, 4).map(k => mod(k - 60, 19)), [11, 17, 3, 8]);
  assert.deepEqual(O.of(song('31 equal')).steps, [0, 5, 10, 13, 18, 23, 28]); assert.deepEqual(O.of(song('19 equal', { scale: 'LYDIAN' })).steps, [0, 3, 6, 9, 11, 14, 17]);
  assert.deepEqual(O.of(song('24 equal', { scale: '0 1.5 3.5 5 7 8.5 10.5' })).steps, [0, 3, 7, 10, 14, 17, 21]);
  assert.deepEqual(O.of(song('31 equal', { key: 2, scale: 'MINOR' })).key, mod(65, 31), 'D');
});
ok('what a key is called', () => {
  const names = (l, n, o) => { const x = O.of(song(l, o)); return Array.from({ length: n }, (_, i) => x.name(60 + i, false)).join(' '); };
  assert.equal(names('19 equal', 19), 'C C# Db D D# Eb E E# F F# Gb G G# Ab A A# Bb B Cb'.replace('E#', 'E\u2191').replace('Cb', 'B\u2191'));
  assert.equal(names('31 equal', 7), 'C C\u00bd# C# Db D\u00bdb D D\u00bd#'); assert.equal(names('24 equal', 5), 'C C\u00bd# C# D\u00bdb D');
  const o = O.of(song('31 equal')); assert.equal(o.name(91), 'C5'); assert.equal(o.name(59), 'C\u00bdb4'); assert.equal(o.name(57), 'B3'); assert.equal(o.written(61), 'C^');
  for (const l of ['19 equal', '22 equal', '31 equal', '53 equal', '24 equal', '17 equal', '41 equal']) { const x = O.of(song(l)); for (let k = 0; k < x.per; ++k) if (x.fifth) assert.equal(mod(x.spelt(x.written(60 + k)) - 60 - k, x.per), 0, l + ' reads back ' + x.written(60 + k)); }
});
ok('the page and the engine have the same keys for every chord', () => {
  const TUNINGS = ['', '19 equal', '31 equal', '53 equal', '24 equal', '22 equal', '17 equal', '50 equal', '34 equal', '13 of 3/1', '88 cents', '5 equal', 'Pelog', '228. 484. 728. 960. 1200.', '7 equal', '19 equal on D', '1/1 9/8 5/4 4/3 3/2 5/3 15/8 2/1', 'harmonics 8-16'];
  const CHORDS = [...['I', 'ii', 'bVII', '#iv', 'V', 'vi', 'iii'].flatMap(deg => ['', 'MAJ', 'M7', '7', 'AUG', 'DIM'].map(q => ({ deg, ...q ? { q } : {}, beats: 4 }))), ...['C', 'C#', 'Db', 'F#', 'Bb', 'C^', 'Ev'].map(root => ({ root, q: '9', beats: 4 })),
    { root: 'C', q: 'MAJ', bass: 'E', beats: 4 }, { root: 'G', q: '7', inv: 1, beats: 4 }, { deg: 'IV', q: 'MAJ', tr: 2, beats: 4 }, { deg: 'V', q: '7', tr: -3, inv: 2, beats: 4 }, { root: 'C', q: '0 3.5 7 10.5', beats: 4 }, { root: 'D', q: '0 3 6 9', beats: 4 }, { root: 'D', q: '0 4 7 10 15', beats: 4 }, { root: 'D', q: '0 4 7 10 18', beats: 4 }];
  let n = 0;
  for (const l of TUNINGS) for (const [key, scale] of [[0, 'MAJOR'], [2, 'MINOR'], [6, 'LYDIAN'], [9, 'BLUES'], [4, '0 1.5 3.5 5 7 8.5 10.5']]) {
    const s = song(l, { key, scale }); give(s);
    for (const c of CHORDS) for (const prev of [[], [61, 66, 72]]) { assert.deepEqual(engine.call('spell', c, prev, 48), M.spellChord(c, prev, 48, key, scale, s), [l, key, scale, JSON.stringify(c), prev].join(' ')); ++n; }
  }
  console.log('     ' + n + ' chords');
});
ok('mangles: an octave is the tuning\'s own, and a progression is in its keys', () => {
  const pat = (notes, mangles) => ({ name: 'A', len: 16, notes, lanes: [], mangles }), t = p => [{ ...M.newTrack(0, { mode: 0 }), follow: 'OFF', patterns: [p] }], on = (s, i) => engine.call('render', 0, 0, 1, i ?? 0).map(n => n.n);
  const one = [{ s: 0, n: 60, l: 16, v: 100 }];
  give(song('31 equal', { tracks: t(pat(one, [{ type: 'ARP', on: 1, p: { mode: 0, rate: 1, oct: 2 } }])) })); const arp = new Set(on()); assert.ok(arp.has(60) && arp.has(91) && arp.size === 2, [...arp].join());
  give(song('31 equal', { progs: [{ id: 'p1', name: 'X', chords: [{ root: 'C', q: 'MAJ', beats: 4 }] }], tracks: t(pat([], [{ type: 'PROGRESSION', on: 1, p: { text: 'SONG' } }])) }));
  const chord = [...new Set(on())].map(n => mod(n - 60, 31)).sort((a, b) => a - b); assert.deepEqual(chord, [0, 10, 18]);
});
ok('a track follows the chords in its own keys: the lock says what the engine plays', () => {
  const chords = [{ deg: 'I', q: 'MAJ', beats: 1 }, { deg: 'IV', q: 'MAJ', beats: 1 }, { root: 'C^', q: 'MIN', beats: 1 }, { deg: 'V', q: '7', beats: 1, tr: 2 }], notes = [0, 4, 8, 12].flatMap(s => [55, 60, 65, 70, 74].map(n => ({ s, n, l: 2, v: 100 })));
  let n = 0;
  for (const [line, own] of [['31 equal', null], ['19 equal', null], ['22 equal', null], ['53 equal', null], ['', '31 equal'], ['31 equal', '12 equal'], ['24 equal', '17 equal'], ['13 of 3/1', null], ['12 equal', null]]) for (const follow of ['DEGREE', 'SEMITONE', 'CHORD TONES', 'OFF']) for (const key of [0, 4]) {
    const tr = { ...M.newTrack(0, { mode: 0 }), follow, patterns: [{ name: 'A', len: 16, notes, lanes: [], mangles: [] }] }; if (own) tr.tuning = T.read(own).t || { name: 'EQUAL', scale: T.equal(12, 1200), keyed: 1 };
    const s = song(line, { key, progs: [{ id: 'p1', name: 'X', chords }], tracks: [tr] }); give(s);
    const got = engine.call('render', 0, 0, 1).map(x => Math.round(x.s ?? x.t) + ':' + x.n).sort(), want = notes.map(x => x.s + ':' + Math.max(0, Math.min(127, L.follow(s, tr, x.s, x.n)))).sort();
    assert.deepEqual(got, want, [line, own, follow, key].join(' ')); n += got.length;
  }
  console.log('     ' + n + ' notes');
});
ok('the harmony room: voices, roots between, and the typed line', () => {
  const s = song('31 equal', { key: 0 }), H1 = globalThis.window.S88Chords, l = H1.read('Cmaj7 Am7 Dm7 G7', s).chords;
  const o = M.octave(s), V = H1.voiced(l, s); for (const [i, v] of V.entries()) { const put = o.put(l[i]), want = new Set(put.tones.map(t => mod(put.root + t, 31))); assert.deepEqual(new Set(v.notes.map(k => mod(k, 31))), want, i + ''); assert.ok(v.notes.every(k => o.pitch(k) > 28 && o.pitch(k) < 84), v.notes.join()); }
  const picks = H1.rootChoices(s); assert.equal(picks.length, 31); assert.equal(picks[1].label, 'C\u00bd#'); const r = H1.rootAt(s, picks[1].value); assert.equal(r, 'C^'); assert.equal(H1.rootPlace(r, s), picks[1].value);
  assert.equal(H1.rootChoices(song('')).length, 12);
  const mine = { root: r, q: 'M7', inv: 0, beats: 4 }; assert.equal(H1.name(mine, s), 'C\u00bd#m7'); const again = H1.read(H1.write([mine], s), s).chords[0]; assert.equal(again.root, 'C^'); assert.equal(again.q, 'M7');
  const kept = H1.voicingOf(mine, V[0].notes.map(k => k + 1), s); assert.ok(kept.voicing || kept.inv != null);
  for (const line of ['31 equal', '22 equal', '13 of 3/1', '53 equal']) { const q = song(line), ch = { root: 'D', q: 'MIN', inv: 0, beats: 4 }, notes = [50, 61, 66, 75], v = H1.voicingOf(ch, notes, q); if (v.voicing) assert.deepEqual(H1.voiced([{ ...ch, ...v }], q)[0].tones, notes, line); }
});
ok('a tune from twelve is carried to the tuning and back, and moved by its octaves', () => {
  const C = globalThis.window.S88C, tune = [60, 62, 64, 65, 67, 69, 71, 72, 61, 63, 66, 48, 36];
  for (const line of ['31 equal', '19 equal', '22 equal', '53 equal']) for (const key of [0, 2, 9]) {
    const s = song(line, { key, tracks: [{ ...M.newTrack(0, { mode: 0 }), patterns: [{ name: 'A', len: 16, notes: tune.map((n, i) => ({ s: i, n, l: 1, v: 100 })), lanes: [], mangles: [] }] }] }), o = M.octave(s);
    const over = tune.map(n => o.fromTwelve(n)); over.forEach((k, i) => { const far = Math.abs(((o.pitch(k) - tune[i] + 6) % 12 + 12) % 12 - 6); assert.ok(far < 0.55, [line, key, tune[i], k, far].join(' ')); });
    if (o.fifth && line !== '53 equal') assert.deepEqual(over.slice(0, 11).map(k => o.toTwelve(k)), tune.slice(0, 11), line + key);
    // a tune moved to another key and scale keeps its places
    const to = M.octave({ ...s, key: (key + 7) % 12 }); for (const k of o.steps) assert.ok(to.in(o.moved(o.key + 2 * o.per + k, to)));
  }
  assert.equal(M.octave(song('31 equal')).fromTwelve(72), 91); assert.ok(C.get('tuning.carry'));
});
ok('a chord and an arpeggio drawn by hand are the tuning\'s', () => {
  const s = song('31 equal', { key: 0, scale: 'MAJOR', progs: [{ id: 'p1', name: 'C', chords: [{ deg: 'I', q: 'MAJ', beats: 4 }] }] }), A = globalThis.window.S88App, C = globalThis.window.S88C, was = M.song; M.song = s;
  const c = { ...C.ctx(), s, tr: s.tracks[0], t: 0, k: 0 }, made = A.noteChordAt(0, 60, c).notes; M.song = was;
  assert.deepEqual(made.slice(0, 3), [60, 70, 78]);
});
const { default: labels } = await import('../ui/music-labels.js');
ok('the names on the page are the tuning\'s, as the commands\' are', () => {
  const was = M.song.tuning;
  const twelve = labels.noteName(72, true);
  M.song.tuning = T.read('19 equal').t;
  assert.notEqual(labels.noteName(72, true), twelve);
  M.song.tuning = was;
});
console.log(done + ' passed');
process.exit(0);
