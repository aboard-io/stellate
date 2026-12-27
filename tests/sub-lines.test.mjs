// The lines and groups of a SUB as the song keeps them (docs/machine/song.md 19.1): the edits, the commands, the console,
// a song written as SPL and read back, and what becomes of them when a variant is copied, hidden or dissolved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { H, engine, rms, SR } from './hosts-kit.mjs';
await H.ready;
const w = window, { S88: M, S88Edits: E, S88Doc: Doc, S88C: C, S88Schema: S, S88Ops: O } = w;
const T = M.song.tracks.findIndex(t => t.mode === 1), pat = () => M.song.tracks[T].patterns[0], plain = x => JSON.parse(JSON.stringify(x)), at = i => [pat().notes[i].s, pat().notes[i].n];
const read = async text => { let data; const r = await w.S88Spl.run(text, { song: () => M.song, here: () => ({}), has: () => true, check: () => [], whyNot: () => '', lib: () => null, exec: (c, q) => { data = q.value; return true; } }, { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }); assert.ok(r.ok, r.error); return data; };
const fresh = () => { Doc.dispatch([O.set(['tracks', T, 'patterns', 0, 'subs'], undefined), O.set(['tracks', T, 'patterns', 0, 'notes'], [[0, 60], [4, 64], [8, 67], [12, 72]].map(([s, n]) => M.note({ s, n })))]); C.exec('track.select', { t: T }); assert.equal(C.exec('sub.add', { s: 0, len: 16, lo: 60, hi: 72 }), true); };
const ok = (id, args) => { assert.equal(C.exec(id, args), true, id + ' ' + JSON.stringify(args)); assert.deepEqual([...S.validate(M.song)], []); };

test('a line: made, changed, taken away; the chance of the note it plays', () => {
  fresh(); ok('sub.line', { k: 0, from: at(0), to: at(1) });
  assert.deepEqual(plain(pat().notes[1].lines), [{ from: pat().notes[0].id, when: 'PLAYS', then: 'PLAY' }]); assert.equal(pat().notes[1].p, 0);
  ok('sub.line', { k: 0, from: at(0), to: at(1), when: 'RESTS', then: 'STOP' }); assert.equal(pat().notes[1].lines.length, 1, 'one line between two notes'); assert.equal(pat().notes[1].p, 100);
  ok('sub.line', { k: 0, from: at(2), to: at(1), then: 'PLAY' }); assert.equal(pat().notes[1].lines.length, 2); assert.notEqual(pat().notes[2].id, pat().notes[0].id);
  ok('sub.unline', { k: 0, from: at(0), to: at(1) }); assert.equal(pat().notes[1].lines.length, 1); ok('sub.unline', { k: 0, to: at(1) }); assert.equal(pat().notes[1].lines, undefined); assert.equal(pat().notes[1].p, 100);
  const was = JSON.stringify(M.song); assert.notEqual(C.exec('sub.line', { k: 0, from: [1, 1], to: at(1) }), true); assert.notEqual(C.exec('sub.line', { k: 0, from: at(0), to: at(1), when: 'SOMETIMES' }), true); assert.equal(JSON.stringify(M.song), was);
});
test('a group: its notes in order, how it picks; a note goes from one to another', () => {
  fresh(); ok('sub.group', { k: 0, notes: [at(3), at(0), at(1)], how: 'IN TURN', n: 2 });
  let g = plain(E.subGroups(pat(), 0)); assert.deepEqual([g[0].how, g[0].n, g[0].notes.map(n => n.n)], ['IN TURN', 2, [72, 60, 64]]);
  ok('sub.group', { k: 0, g: 1, how: 'SHUFFLE' }); ok('sub.group', { k: 0, notes: [at(1), at(2)] }); g = plain(E.subGroups(pat(), 0)); assert.deepEqual(g.map(x => [x.g, x.how, x.n, x.notes.map(n => n.n)]), [[1, 'SHUFFLE', 2, [72, 60]], [2, 'RANDOM', 1, [64, 67]]]);
  ok('sub.ungroup', { k: 0, g: 1 }); assert.deepEqual(plain(E.subGroups(pat(), 0)).map(x => x.g), [2]);
});
test('they go with their variant, into the SPL of the song and back, and out with the SUB', async () => {
  fresh(); ok('sub.group', { k: 0, notes: [at(0), at(1)], how: 'IN TURN' }); ok('sub.line', { k: 0, from: at(1), to: at(2) }); const one = plain(pat().notes);
  ok('sub.duplicateVar', { k: 0 }); assert.deepEqual(plain(E.subGroups(pat(), 0))[0].how, 'IN TURN', 'a copy has them'); ok('sub.addVar', { k: 0 }); assert.equal(E.subLines(pat(), 0).length, 0, 'a new variant has none');
  ok('sub.show', { k: 0, v: 0 }); assert.deepEqual(plain(pat().notes), one, 'shown again as it was');
  const X = w.S88SongSpl, text = X.write(M.song); assert.match(text, /IN TURN/);
  const back = X.build(await read(text)); assert.deepEqual(plain(back.tracks[T].patterns[0].subs), plain(pat().subs)); assert.deepEqual([...S.validate(back)], []);
  ok('sub.dissolve', { k: 0 }); assert(pat().notes.every(n => !n.id && !n.lines && !n.group && !n.place)); Doc.undo(); assert.equal(E.subLines(pat(), 0).length, 1, 'one undo');
});
test('the browser\'s engine plays them: a group takes turns, and one note brings another', async () => {
  const all = [[0, 60], [4, 64], [8, 67], [12, 72]];
  fresh(); Doc.dispatch([O.set(['bpm'], 120), O.set(['tracks', T, 'patterns', 0, 'lanes'], []), O.set(['tracks', T, 'patterns', 0, 'len'], 16)]); assert.equal(pat().len, 16);
  // the beats that sound in each of three passes of that track alone
  const heard = async () => { const s = JSON.parse(M.songForEngine(M.song)); s.tracks.forEach((t, i) => { if (i !== T) t.level = 0; }); const e = await engine(s); e.call('transport', { mode: 'PATTERN' }); e.call('play');
    const x = e.play(6), v = Array.from({ length: 12 }, (_, b) => rms(x.slice(Math.round((b * .5 + .02) * SR), Math.round((b * .5 + .1) * SR)))), top = Math.max(...v); return [0, 4, 8].map(p => v.slice(p, p + 4).map(y => (y > top / 4 ? 'x' : '.')).join('')); };
  assert.deepEqual(await heard(), ['xxxx', 'xxxx', 'xxxx']);
  ok('sub.group', { k: 0, notes: all.slice(0, 3), how: 'IN TURN' }); ok('sub.line', { k: 0, from: all[2], to: all[3] });
  assert.deepEqual(await heard(), ['x...', '.x..', '..xx']);
});
