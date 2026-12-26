// What a clip keeps of its music (ui/os/doc/cell-music.js, cells.js): its variants, its dice, the notes that choose each other,
// its lanes and its mute pads; whose it is; and what else a part has, when a clip in it is edited.
//   node tests/cells-music.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { STEPS, hear, moved, parts, played, signs } from './clip-notes.mjs';
const H = createRequire(import.meta.url)('./headless.js').boot(), w = globalThis.window;
await H.ready;
const { S88Cells: K, S88Edits: E, S88Ops: O, S88: M, S88C: C, S88Schema: Z, S88Doc: Doc } = w;
const BLANK = O.clone(M.song);
let failed = 0;
const test = (name, f) => { try { f(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').slice(0, 12).join('\n     ')); } };
const same = (a, b, why) => assert.ok(O.equal(a, b), (why || 'not the same') + '\n' + JSON.stringify(O.diff(a, b)).slice(0, 500));

const note = (s, n, more = {}) => ({ ...M.note({ s, n, l: 1, v: 100 }), ...more });
const pattern = (name, len, notes, more = {}) => ({ ...M.pattern(name, len, []), notes, ...more });
/** what a track plays, from a step of the song to another */
const heard = (s, t = 0, from = 0, to = 1e9) => parts(s, t).flatMap(c => hear(s, t, c)).map(x => x.split(' ')).filter(x => +x[0] >= from && +x[0] < to).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(x => x.join(' '));
const later = (list, by) => list.map(x => x.replace(/^\d+/, n => +n + by));
/** a song: scenes, by what track 0 plays in each, and its parts, as [scene, bars, more] */
function song(patterns, scenes, sections, mode = 0) {
  const s = O.clone(BLANK), tr = s.tracks.splice(0, 1, O.clone(s.tracks.find(q => (q.mode === 3) === (mode === 3))))[0] && s.tracks[0];
  Object.assign(tr, { mode, div: 1, patterns, cur: 0 });
  s.seed = 7; s.bpm = 120; delete s.tempo;
  s.scenes = scenes.map((p, i) => ({ id: 's' + (i + 1), name: 'S' + i, color: 't0', pats: s.tracks.map((_, t) => (t ? -1 : p)), prog: s.progs[0].id }));
  s.sections = sections.map(([k, bars, more]) => ({ scene: 's' + (k + 1), bars, ...more }));
  return s;
}
const done = (s, r) => { assert.ok(r.ops, r.why); const n = O.applyAll(s, r.ops); assert.deepEqual(Z.validate(n), []); same(O.applyAll(n, O.invertAll(s, r.ops)), s, 'it is undone'); return n; };
const load = s => { assert.ok(Doc.load(s), JSON.stringify(Z.validate(s).slice(0, 3))); C.exec('track.select', { t: 0 }); return O.clone(M.song); };
const seen = (s, t = 0) => K.clips(s, t).map(c => [c.from / STEPS[s.tracks[t].div ?? 1], c.to / STEPS[s.tracks[t].div ?? 1]]);
const patOf = (s, k, t = 0) => E.sceneOf(s, k).pats[t];
const chance = (n = 16) => Array.from({ length: n }, (_, i) => note(i, 60 + i % 5, { p: 50 }));

test('the notes of a pattern here are the engine\'s: its dice, conditions, pads, variants and the notes that choose each other', () => {
  for (let seed = 1; seed <= 60; ++seed) {
    let x = seed * 7919; const r = n => { x = (x * 48271) % 2147483647; return x % n; }, drum = seed % 3 === 0, lo = drum ? 0 : 48;
    const s = O.clone(M.song), t = s.tracks.findIndex(q => (q.mode === 3) === drum && q.mode !== 4), tr = s.tracks[t], len = 3 + r(20);
    Object.assign(tr, { human: 0, dynamics: 100, follow: 'OFF', shuffle: 0, div: r(5) });
    s.seed = r(1e6);
    const some = (n, long) => Array.from({ length: n }, (_, i) => ({ s: r(long), n: i, l: 1 + r(3), v: 60 + r(60), p: [100, 100, 50, 20][r(4)], ...r(4) ? {} : { c: 1 + r(5) }, id: i + 1, ...r(2) ? { group: 1 + r(2), place: r(4) } : {}, ...r(3) ? {} : { lines: [{ from: 1 + r(n), when: ['PLAYS', 'RESTS'][r(2)], then: ['PLAY', 'STOP'][r(2)] }] } }));
    const groups = () => [0, 1].map(() => ({ how: ['RANDOM', 'IN TURN', 'SHUFFLE'][r(3)], n: 1 + r(2) })), u = { type: 'LINKS', s: r(3), len: len - 3 || 1, lo, hi: lo + 3, sel: 0, vars: [{ rep: 1 + r(2), notes: [], groups: groups() }] };
    for (let i = r(3); i > 0; --i) u.vars.push({ rep: 1 + r(2), notes: some(4, u.len), groups: groups() });
    tr.patterns[0] = pattern('P', len, some(4, len).map(q => ({ ...q, n: q.n + lo })), { subs: r(5) ? [u] : [], ...drum ? { padSteps: [r(2) * (3 + r(9)), 0, 0, 5] } : {} });
    load(s);
    const long = 20 * STEPS[tr.div], round = (x, o) => { const at = x + o / 100, k = Math.min(long - 1, Math.floor(at + 0.5)); return k + ':' + (at + 0.5 >= long ? 50 : Math.round((at - k) * 100)); };
    const want = H.eng('render', [t, 0, 20]).map(q => [q.s + ':' + q.o, q.n, q.l, q.v, q.c].join(' ')).sort();
    assert.deepEqual(played(M.song, t, M.song.tracks[t].patterns[0], 0, long, { die: { t, p: 0, zero: 0 } }).filter(h => !h.quiet).map(h => [round(h.x, h.q.o || 0), h.q.n, h.q.l, h.q.v, h.q.c > 3 ? h.q.c : 0].join(' ')).sort(), want, 'seed ' + seed);
  }
});

// ---- the dice, the notes that choose each other, LIFE
test('a cut changes nothing of the notes that play by chance, on either side of it', () => {
  const s = song([pattern('A', 16, chance())], [0, -1], [[0, 4], [1, 4]]), n = done(s, K.split(s, 0, 1.5));
  assert.deepEqual(heard(n), heard(s));
  assert.deepEqual(seen(n), [[0, 1.5], [1.5, 4]]);
  // and each end pulled out goes on by the same chances
  const m = done(n, K.trim(n, 0, 2, null, 6)), all = O.clone(s); all.sections[0].bars = 8;
  assert.deepEqual(heard(m), heard(all, 0, 0, 96));
});
test('a pattern made for a clip goes, and what plays by chance in the patterns after it does not change', () => {
  const s = song([pattern('A', 16, [note(0, 60)])], [0, -1, -1], [[0, 4], [1, 4], [2, 4]]), a = done(s, K.move(s, 0, 0, 0.5)); // (written for its two parts)
  assert.equal(a.tracks[0].patterns.length, 3);
  a.tracks[0].patterns.push(pattern('LUCK', 16, chance())); a.scenes[2].pats[0] = 3;
  const n = done(a, K.move(a, 0, 0.5, 0));
  assert.deepEqual(heard(n, 0, 128), heard(a, 0, 128));
  // the place that was left is used again, and nothing grows
  const again = done(n, K.move(n, 0, 0, 0.5));
  assert.equal(again.tracks[0].patterns.length, 4);
  assert.deepEqual(heard(again), heard(a));
});
test('of notes that choose each other one plays, on both sides of a cut between them', () => {
  const pair = how => pattern('A', 16, [note(0, 60, { id: 1, group: 1 }), note(8, 64, { id: 2, group: 1 }), note(12, 67, { id: 3, lines: [{ from: 1, when: 'RESTS', then: 'STOP' }] })], { subs: [{ type: 'LINKS', s: 0, len: 16, lo: 0, hi: 127, sel: 0, vars: [{ rep: 1, notes: [], groups: [{ how, n: 1 }] }] }] });
  for (const how of ['RANDOM', 'IN TURN', 'SHUFFLE']) {
    const s = song([pair(how)], [0, -1], [[0, 4], [1, 4]]), n = done(s, K.split(s, 0, 2.5));
    assert.deepEqual(heard(n), heard(s), how);
    const m = done(s, K.move(s, 0, 0, 1)); // (moved, they choose again, but one of the two it is)
    for (let bar = 1; bar < 5; ++bar) assert.equal(heard(m, 0, bar * 16, bar * 16 + 12).length, 1, how);
    same(done(m, K.move(m, 0, 1, 0)), s);
  }
});
test('a LIFE picture is on the same generation after a clip before it goes, also where it runs over a cut', () => {
  const cells = [5, 6, 7, 21, 22, 40], u = { type: 'LIFE', s: 0, len: 16, lo: 48, hi: 72, sel: 0, vars: [{ rep: 1, notes: [] }], life: { rule: 'B3/S23', keys: 'ALL', cells, fill: 30, seed: 3 } };
  const s = song([pattern('LIVE', 16, [], { subs: [u] }), pattern('B', 16, [note(0, 40)])], [0, 0], [[0, 3], [1, 40]]);
  Object.assign(s.tracks[1], { mode: 0, div: 1, cur: 0, patterns: [pattern('B', 16, [note(0, 40)])] });
  s.scenes[1].pats[1] = 0;
  const a = done(s, K.trim(s, 1, 3, null, 5)); // (which cuts the long part)
  assert.ok(a.sections.length > 2);
  assert.deepEqual(heard(a), heard(s));
  const n = done(a, K.clear(a, 0, 0));
  assert.deepEqual(heard(n), heard(s, 0, 48));
  assert.notDeepEqual(heard(n, 0, 48, 64), heard(n, 0, 64, 80).map(x => x.replace(/^\d+/, q => +q - 16)), 'it does change');
});

// ---- whose a clip is
test('a clip that was made different stays so: trimmed and pulled out again it is not the one it was made from', () => {
  const s = load(song([pattern('A', 16, [note(0, 60), note(8, 62)])], [0, 0], [[0, 4], [1, 4], [0, 4]]));
  C.exec('cell.trim', { t: 0, at: 4, to: 6 });
  Doc.dispatch(E.copyCell(M.song, 1, 0), { label: 'OWN' });
  C.exec('cell.trim', { t: 0, at: 4, to: 8 });
  assert.notEqual(patOf(M.song, 1), patOf(M.song, 0));
  // the same where it was made different while it was whole
  load(s);
  Doc.dispatch(E.copyCell(M.song, 1, 0), { label: 'OWN' });
  C.exec('cell.trim', { t: 0, at: 4, to: 6 }); C.exec('cell.trim', { t: 0, at: 4, to: 8 });
  const p = patOf(M.song, 1);
  assert.notEqual(p, 0);
  const was = heard(M.song, 0, 0, 64);
  Doc.dispatch([O.set(['tracks', 0, 'patterns', p, 'notes', 0, 'n'], 71)], { label: 'NOTE' });
  assert.deepEqual(heard(M.song, 0, 0, 64), was);
  // two copies of a trimmed clip, one of them made different
  load(s);
  C.exec('cell.trim', { t: 0, at: 4, to: 6 }); C.exec('cell.move', { t: 0, at: 4, to: 8, copy: true });
  const k = K.at(M.song, 0, 8).list[0].k;
  Doc.dispatch(E.copyCell(M.song, k, 0), { label: 'OWN' });
  C.exec('cell.trim', { t: 0, at: 8, to: 9 }); C.exec('cell.trim', { t: 0, at: 8, to: 10 });
  assert.notEqual(patOf(M.song, K.at(M.song, 0, 8).list[0].k), patOf(M.song, K.at(M.song, 0, 4).list[0].k));
});
test('a clip trimmed and pulled out is the pattern it was, and so it is on another track and back', () => {
  const s = song([pattern('A', 16, [note(0, 60)]), pattern('A 2', 16, [note(0, 60)])], [1, 0], [[0, 4], [1, 4]]);
  Object.assign(s.tracks[1], { mode: 0, div: 1, cur: 0, patterns: [pattern('OTHER', 16, [])] });
  same(done(done(s, K.trim(s, 0, 0, null, 2)), K.trim(done(s, K.trim(s, 0, 0, null, 2)), 0, 0, null, 4)), s);
  const there = done(s, K.move(s, 0, 0, 0, 1)), cut = done(there, K.trim(there, 1, 0, null, 2));
  same(done(cut, K.trim(cut, 1, 0, null, 4)), there);
  same(done(there, K.move(there, 1, 0, 0, 0)), s);
});

// ---- edited by hand
const threeWays = () => pattern('A', 16, [note(0, 60)], { subs: [{ type: 'NOTES', s: 0, len: 16, lo: 48, hi: 72, sel: 0, vars: [{ rep: 1, notes: [] }, { rep: 1, notes: [{ ...note(4, 60), n: 14 }] }, { rep: 1, notes: [{ ...note(8, 60), n: 16 }] }] }] });
test('a note changed in one variation: the others are still there when the clip is pulled out', () => {
  load(song([threeWays()], [0, -1], [[0, 3], [1, 3]]));
  C.exec('cell.trim', { t: 0, at: 0, to: 1 });
  const p = patOf(M.song, 0);
  Doc.dispatch([O.set(['tracks', 0, 'patterns', p, 'notes', 0, 'n'], 65)], { label: 'NOTE' });
  C.exec('cell.trim', { t: 0, at: 0, to: 6 });
  assert.deepEqual(heard(M.song).map(x => x.match(/^\d+|n\d+/g).join(' ')), ['0 n65', '20 n62', '40 n64', '48 n65', '68 n62', '88 n64']);
});
test('a note that plays every second time, changed by hand, still does', () => {
  load(song([pattern('A', 16, [note(0, 60, { c: 1 }), note(4, 62)])], [0, -1], [[0, 4], [1, 4]]));
  C.exec('cell.trim', { t: 0, at: 0, to: 1 });
  Doc.dispatch([O.set(['tracks', 0, 'patterns', patOf(M.song, 0), 'notes', 0, 'n'], 65)], { label: 'NOTE' });
  C.exec('cell.trim', { t: 0, at: 0, to: 4 });
  assert.deepEqual(heard(M.song).map(x => x.match(/^\d+|n\d+/g).join(' ')), ['0 n65', '4 n62', '20 n62', '32 n65', '36 n62', '52 n62']);
});
test('one time round changed by hand stays as it is, and the others too', () => {
  load(song([threeWays()], [0, -1], [[0, 7], [1, 7]]));
  C.exec('cell.trim', { t: 0, at: 0, from: 0.5 });
  const p = patOf(M.song, 0), i = M.song.tracks[0].patterns[p].notes.findIndex(q => q.s === 48);
  Doc.dispatch([O.set(['tracks', 0, 'patterns', p, 'notes', i, 'v'], 33)], { label: 'NOTE' });
  const was = heard(M.song);
  C.exec('cell.trim', { t: 0, at: 1, to: 10 });
  assert.deepEqual(heard(M.song, 0, 0, 112), was);
  assert.deepEqual(heard(M.song, 0, 112).map(x => x.match(/^\d+|n\d+|v\d+/g).join(' ')), ['116 n62 v100', '136 n64 v100', '144 n60 v100']);
});
test('notes moved up and in time by hand are the same notes of the music', () => {
  load(song([threeWays()], [0, -1], [[0, 6], [1, 6]]));
  C.exec('cell.trim', { t: 0, at: 0, from: 0.25 }); // (B and C twice are heard, and A once)
  const p = patOf(M.song, 0), T = ['tracks', 0, 'patterns', p, 'notes'];
  Doc.dispatch([O.set(T, M.song.tracks[0].patterns[p].notes.map(q => ({ ...q, n: q.n + 12, s: q.s + 1 })))], { label: 'NOTES' });
  C.exec('cell.trim', { t: 0, at: 1, to: 9 });
  assert.deepEqual(heard(M.song).slice(-3).map(x => x.match(/^\d+|n\d+/g).join(' ')), ['97 n72', '117 n74', '137 n76']);
});
const lanes = (l, len = 32) => pattern('A', len, [note(0, 60)], { lanes: l });
test('a lane taken away by hand is away for good, and a lane drawn in another shape has that shape', () => {
  const l = { dst: 'CUTOFF', vals: Array.from({ length: 32 }, (_, i) => i + 1), play: 'LOOP', on: 1 };
  load(song([lanes([l])], [0, -1], [[0, 4], [1, 4]]));
  C.exec('cell.trim', { t: 0, at: 0, to: 1 });
  const T = ['tracks', 0, 'patterns', patOf(M.song, 0), 'lanes'], cut = O.clone(M.song);
  Doc.dispatch([O.set(T, [])], { label: 'LANE' });
  C.exec('cell.trim', { t: 0, at: 0, to: 4 });
  assert.deepEqual(parts(M.song, 0).flatMap(c => moved([c])), []);
  for (const [f, v] of [['shape', 'GLIDE'], ['intensity', 80], ['on', 0]]) {
    load(cut);
    Doc.dispatch([O.set([...T, 0, f], v)], { label: 'LANE' });
    C.exec('cell.trim', { t: 0, at: 0, to: 4 });
    const all = M.song.tracks[0].patterns[patOf(M.song, 0)].lanes;
    assert.deepEqual([all.length, all[0][f], all[0].vals.slice(0, 32)], [1, v, l.vals], f);
  }
});
test('INIT PATTERN leaves nothing of a clip to come back', () => {
  load(song([lanes([{ dst: 'CUTOFF', vals: Array(32).fill(9), play: 'LOOP', on: 1 }])], [0, -1], [[0, 4], [1, 4]]));
  C.exec('cell.trim', { t: 0, at: 0, to: 1 });
  Doc.dispatch(E.clearPattern(M.song, 0, patOf(M.song, 0)), { label: 'INIT' });
  C.exec('cell.trim', { t: 0, at: 0, to: 4 });
  assert.deepEqual([heard(M.song), parts(M.song, 0).flatMap(c => moved([c]))], [[], []]);
});

// ---- the parts a clip is in
test('a transition stays where it is when its part is cut for a clip, and a part that was changed since is not put together again', () => {
  const s = song([pattern('A', 16, [note(0, 60)]), pattern('B', 16, [note(0, 50)])], [0, -1], [[0, 40, { transition: { mode: 'STUTTER', length: '1 BAR', mix: 100, seed: 1, beat: 12 } }], [1, 4]]);
  const a = done(s, K.trim(s, 0, 0, null, 39));
  assert.ok(a.sections.length > 2);
  assert.deepEqual(signs(a), signs(s));
  same(done(a, K.trim(a, 0, 0, null, 40)), s);
  // a sound change that was put on a later piece, and a transition
  for (const more of [{ pc: [0] }, { transition: { mode: 'STUTTER', length: '1 BAR', mix: 100, seed: 2 } }]) {
    const b = O.clone(a); Object.assign(b.sections[1], more);
    const n = done(b, K.trim(b, 0, 0, null, 40));
    assert.deepEqual(signs(n), signs(b));
  }
});
test('a recording that the song cannot be made long enough for is not put there, and it is said why', () => {
  const s = song([pattern('A', 16, [])], [0], Array.from({ length: 512 }, () => [0, 1]));
  Object.assign(s.tracks[1], { mode: 4, patterns: [pattern('A', 16, [])], clips: [] });
  M.takes = [{ id: 9001, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: 192000 }];
  load(s);
  C.exec('track.select', { t: 1 });
  const was = O.clone(M.song), said = [], old = w.S88Host.use({ say: t => said.push(t) });
  C.exec('clip.add', { t: 1, clip: { media: 9001, at: 512 * 16 } });
  w.S88Host.use(old);
  same(M.song, was);
  assert.ok(said.some(t => /512 sections/.test(t)), JSON.stringify(said));
});
test('a recording past the end of a song that slows down: the bars it is given are enough for it', () => {
  const s = song([pattern('A', 16, [])], [0], [[0, 8]]);
  s.tempo = [{ bar: 0, bpm: 30 }, { bar: 4, bpm: 240 }];
  Object.assign(s.tracks[1], { mode: 4, patterns: [pattern('A', 16, [])], clips: [] });
  M.takes = [{ id: 9001, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: 48000 * 16 }];
  load(s);
  C.exec('track.select', { t: 1 });
  C.exec('clip.add', { t: 1, clip: { media: 9001, at: 128, lock: 0, bpm: 120 } });
  const c = M.song.tracks[1].clips[0], end = w.S88Clips.geo(c, { rate: () => 48000, len: () => 48000 * 16 }, w.S88Clips.clock(M.song, M.tempoMap(M.song))).end / 16;
  assert.ok(E.songBars(M.song) >= end - 1 / 16, E.songBars(M.song) + ' bars for one that ends at ' + end);
});

test('a recording trimmed or cut past the end of the song: the song is as long as it needs, one undo gives it back, and there is no cut where it does not play', () => {
  const s = song([pattern('A', 16, [])], [0], [[0, 4]]);
  Object.assign(s.tracks[1], { mode: 4, cur: 0, patterns: [pattern('A', 16, [])], clips: [{ media: 9001, at: 0, lock: 0, bpm: 120, len: 96000 }] });
  M.takes = [{ id: 9001, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: 48000 * 16 }]; // (8 bars, 1 of them shown)
  load(s);
  C.exec('track.select', { t: 1 });
  const was = O.clone(M.song), l = () => M.song.tracks[1].clips;
  C.exec('clip.trim', { k: 0, end: 96 });
  assert.deepEqual([E.songBars(M.song), l().length], [6, 1]);
  C.exec('clip.split', { k: 0, at: 80 });
  assert.deepEqual([E.songBars(M.song), l().map(c => c.at)], [6, [0, 80]]);
  const cut = O.clone(M.song);
  for (const at of [96, 97, 5000]) { C.exec('clip.split', { k: 1, at }); same(M.song, cut, 'nothing to cut at ' + at); }
  C.exec('clip.trim', { k: 1, start: 4000 });
  assert.ok(E.songBars(M.song) <= 8 && l().length === 2, 'its start is not past its end');
  C.exec('edit.undo');
  if (!O.equal(O.clone(M.song), was)) { C.exec('edit.undo'); C.exec('edit.undo'); }
  same(M.song, was);
});

// ---- mute pads
test('a pad that is mute in a clip is mute wherever the clip goes, and one that is heard is heard', () => {
  const kit = pattern('KIT', 16, [note(0, 0), note(4, 1), note(8, 2)]), s = song([kit, pattern('TOM', 16, [note(2, 1)])], [0, -1, 1], [[0, 4], [1, 4], [2, 4]], 3);
  s.scenes[0].padMute = [2];
  const was = heard(s, 0, 0, 64);
  assert.equal(was.length, 8);
  assert.deepEqual(heard(done(s, K.trim(s, 0, 0, null, 8))), [...was, ...later(was, 64), ...heard(s, 0, 128)]); // longer, over a part that rests
  const far = done(s, K.move(s, 0, 0, 14)), mid = done(s, K.move(s, 0, 0, 6.5)), copy = done(s, K.move(s, 0, 0, 4, 0, true));
  assert.deepEqual(heard(far, 0, 192), later(was, 224));
  assert.deepEqual(heard(mid, 0, 104, 168), later(was, 104));
  assert.deepEqual(heard(copy, 0, 64, 128), later(was, 64));
  for (const [n, at] of [[far, 14], [copy, 4]]) assert.equal(patOf(n, K.at(n, 0, at).list[0].k), 0, 'it is still the one pattern');
  // one that is heard, put where that pad is mute
  const tom = heard(s, 0, 128), n = done(s, K.move(s, 0, 8, 1)), q = done(s, K.move(s, 0, 8, 0));
  assert.deepEqual(heard(n, 0, 16, 64), later(tom, -112).filter(x => parseInt(x) < 64));
  assert.deepEqual(heard(q, 0, 0, 64), later(tom, -128));
  // and all of them back again
  same(done(far, K.move(far, 0, 14, 0)), s); 
  const back = done(mid, K.move(mid, 0, 6.5, 0)); // (what it was put over stays cut)
  assert.deepEqual(heard(back, 0, 0, 64), was);
  assert.equal(patOf(back, 0), 0);
});

// ---- what is made for clips does not pile up
test('a clip copied again and again after the end: one scene does for all that play the same', () => {
  let s = song([pattern('A', 16, [note(0, 60)])], [0], [[0, 1]]);
  for (let i = 0; i < 100; ++i) s = done(s, K.move(s, 0, i, i + 1, 0, true));
  assert.deepEqual([E.songBars(s), s.scenes.length <= 3, s.tracks[0].patterns.length], [101, true, 1]);
});
test('notes that REMOVE CLIP kept are never written over', () => {
  let s = song([pattern('A', 16, [note(0, 60)])], Array(30).fill(0), Array.from({ length: 30 }, (_, i) => [i, 1]));
  for (let i = 0; i < 64; ++i) s.tracks[0].patterns[i] ||= pattern('P' + i, 16, []);
  s.tracks[0].patterns.length = 62;
  const cut = done(s, K.trim(s, 0, 0, 0.5, null)), bare = done(cut, K.clear(cut, 0, 0.5)), kept = JSON.stringify(bare.tracks[0].patterns[62]);
  const n = done(bare, K.trim(bare, 0, 1, 1.25, null)), r = K.trim(n, 0, 2, 2.125, null);
  assert.ok(r.why, 'there is no room, and it is said');
  assert.equal(JSON.stringify(n.tracks[0].patterns[62]), kept);
});
if (failed) // ---- a song as it was written before, and one that two people work on
test('a song whose clips say less, as they did before, opens, plays the same and is edited', () => {
  const s = song([pattern('A', 16, [note(0, 60), note(4, 62, { c: 1 }), note(9, 64, { l: 9 })])], [0, -1], [[0, 4], [1, 4]]), n = done(s, K.trim(s, 0, 0, 0.5, 5.75)), old = O.clone(n);
  for (const p of old.tracks[0].patterns) { delete p.id; for (const q of p.spans || []) { delete q.of; delete q.die; delete q.mute; } }
  assert.deepEqual(heard(load(old)), heard(n));
  for (const [id, a] of [['cell.move', { t: 0, at: 1, to: 2 }], ['cell.split', { t: 0, at: 4 }], ['cell.trim', { t: 0, at: 2, to: 3 }]]) assert.ok(C.exec(id, a), id);
  assert.deepEqual(heard(M.song, 0, 32, 48), later(heard(n, 0, 8, 24), 24));
});
test('playing together: undo does not take away what somebody else has written since, and still undoes the rest', () => {
  load(song([pattern('A', 16, [note(0, 60)])], [0, -1], [[0, 4], [1, 4]]));
  C.exec('cell.trim', { t: 0, at: 0, to: 2 });
  C.exec('cell.trim', { t: 0, at: 0, to: 3 });
  const p = patOf(M.song, 0), far = ops => Doc.dispatch(ops, { source: 'remote', history: false });
  far([O.set(['bpm'], 99)]);
  C.exec('edit.undo');
  assert.deepEqual([seen(M.song), M.song.bpm], [[[0, 2]], 99], 'a change somewhere else is not in the way');
  C.exec('edit.redo');
  assert.deepEqual(seen(M.song), [[0, 3]]);
  far([O.insert(['tracks', 0, 'patterns', p, 'notes'], 0, note(3, 72))]);
  const now = O.clone(M.song);
  C.exec('edit.undo');
  same(M.song, now, 'their note is still there');
});

console.log(failed + ' failed');
process.exit(failed ? 1 : 0);
