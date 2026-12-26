// The clips of a track where they are on the bars (ui/os/doc/cells.js): what is heard after a clip is moved, copied, trimmed,
// split and taken away is what was heard there before, and nothing else changes.   node tests/cells.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot(), w = globalThis.window;
await H.ready;
const { S88Cells: K, S88Edits: E, S88Ops: O, S88: M, S88C: C, S88Schema: Z } = w;
const test = (name, f) => { f(); console.log('ok  ', name); };
const note = (s, n, l = 1) => [s, n, l, 100];

/** what a track plays, step by step from the start of the song: 'step:key:length' */
const heard = (s, t) => {
  const out = [], tr = s.tracks[t];
  let began = 0;
  s.sections.forEach((q, k) => {
    const long = q.bars * (q.repeat || 1) * 16, p = E.sceneOf(s, k).pats[t] ?? -1, pat = tr.patterns[p];
    if (pat) for (let n = 0, plays = E.playsBefore(s, t, k); n * pat.len < long; ++n) {
      const subs = pat.subs || [], notes = pat.notes.filter(x => !subs.some(u => E.subInside(u, x))).concat(...subs.map((u, i) => E.variantNotes(pat, i, E.variantAt(u, plays + n))));
      for (const x of notes) if (n * pat.len + x.s < long) out.push([began + n * pat.len + x.s, x.n, x.l]);
    }
    began += long;
  });
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x.join(':'));
};
/** the steps [from, to) of it, counted from `from` */
const part = (list, from, to) => list.map(x => x.split(':').map(Number)).filter(x => x[0] >= from && x[0] < to).map(x => [x[0] - from, ...x.slice(1)].join(':'));
const where = (s, t) => K.of(s, t).map(c => [c.from / 16, c.to / 16]);

/** four parts of four bars. Track 0 plays pattern 0 in the first and third; the second part is the first scene again */
function song() {
  const s = O.clone(M.song), tr = s.tracks[0];
  Object.assign(tr, { mode: 0, div: 1 });
  tr.patterns = [M.pattern('A', 32, [note(0, 60, 4), note(12, 62, 8), note(31, 64)]), M.pattern('B', 16, [note(0, 50), note(8, 52)])];
  s.scenes = [{ id: 's1', name: 'ONE', color: 't0', pats: s.tracks.map((_, i) => i ? -1 : 0), prog: s.progs[0].id }, { id: 's2', name: 'TWO', color: 't1', pats: s.tracks.map(() => -1), prog: s.progs[0].id }];
  s.sections = [{ scene: 's1', bars: 4 }, { scene: 's1', bars: 4 }, { scene: 's2', bars: 4 }];
  return s;
}
const done = (s, r) => { assert.ok(r.ops, r.why); const n = O.applyAll(s, r.ops); assert.deepEqual(O.applyAll(n, O.invertAll(s, r.ops)), s, 'it is undone'); return n; };

test('a clip moved to the start of a part is the same pattern there, and none is made', () => {
  const s = song(), n = done(s, K.move(s, 0, 4, 8));
  assert.deepEqual(where(n, 0), [[0, 4], [8, 12]]);
  assert.equal(n.tracks[0].patterns.length, 2);
  assert.deepEqual(part(heard(n, 0), 128, 192), part(heard(s, 0), 64, 128));
  assert.deepEqual(part(heard(n, 0), 0, 64), part(heard(s, 0), 0, 64), 'the other part of that scene still plays');
});
test('moved by a bar it is heard a bar later, across two parts, as one clip; and back again', () => {
  const s = song(), n = done(s, K.move(s, 0, 4, 5)), c = K.at(n, 0, 6);
  assert.deepEqual([c.from / 16, c.to / 16, c.list.length], [5, 9, 2]);
  assert.deepEqual(part(heard(n, 0), 80, 144), part(heard(s, 0), 64, 128));
  assert.deepEqual(part(heard(n, 0), 64, 80), []);
  const back = done(n, K.move(n, 0, 8, 4));
  assert.deepEqual(heard(back, 0), heard(s, 0));
});
test('a copy leaves the first, and covers what was there', () => {
  const s = song(), n = done(s, K.move(s, 0, 0, 2, 0, true));
  assert.deepEqual(where(n, 0), [[0, 2], [2, 4], [4, 6], [6, 8]]);
  assert.deepEqual(part(heard(n, 0), 32, 96), part(heard(s, 0), 0, 64));
});
test('the end trimmed in is silent there, the start trimmed in keeps the notes where they were, and out goes round again', () => {
  const s = song(), a = done(s, K.trim(s, 0, 4, null, 6.5));
  assert.deepEqual(where(a, 0), [[0, 4], [4, 6.5]]);
  assert.deepEqual(part(heard(a, 0), 64, 104), part(heard(s, 0), 64, 104));
  assert.deepEqual(part(heard(a, 0), 104, 128), []);
  const b = done(s, K.trim(s, 0, 4, 5, null));
  assert.deepEqual(part(heard(b, 0), 80, 128), part(heard(s, 0), 80, 128));
  const c = done(s, K.trim(s, 0, 4, null, 10));
  assert.deepEqual(part(heard(c, 0), 128, 160), part(heard(s, 0), 64, 96));
  assert.equal(K.at(c, 0, 9).from, 64, 'one clip still');
});
test('a note that would run past the end of its clip stops there', () => {
  const s = song(), n = done(s, K.trim(s, 0, 4, null, 5));
  assert.deepEqual(part(heard(n, 0), 64, 80), ['0:60:4', '12:62:4']);
});
test('cut in two, both halves are heard as before, and each moves by itself', () => {
  const s = song(), n = done(s, K.split(s, 0, 6));
  assert.deepEqual(where(n, 0), [[0, 4], [4, 6], [6, 8]]);
  assert.deepEqual(heard(n, 0), heard(s, 0));
  const m = done(n, K.move(n, 0, 6, 8));
  assert.deepEqual(where(m, 0), [[0, 4], [4, 6], [8, 10]]);
  assert.match(K.split(s, 0, 4).why, /inside/);
});
test('taken away, the track rests and the pattern stays', () => {
  const s = song(), n = done(s, K.clear(s, 0, 5));
  assert.deepEqual(where(n, 0), [[0, 4]]);
  assert.equal(n.tracks[0].patterns.length, 2);
});
test('a clip put past the end makes the song longer', () => {
  const s = song(), n = done(s, K.move(s, 0, 0, 14, 0, true));
  assert.equal(E.songBars(n), 18);
  assert.deepEqual(part(heard(n, 0), 224, 288), part(heard(s, 0), 0, 64));
});
test('copied and pasted; and why not, where it cannot be', () => {
  const s = song(), kept = K.kept(s, 0, 4), n = done(s, K.paste(s, 0, 8, kept));
  assert.equal(E.sceneOf(n, 2).pats[0], 0);
  const drum = s.tracks.findIndex(t => t.mode === 3);
  if (drum >= 0) assert.match(K.paste(s, drum, 8, kept).why, /plays notes/);
  assert.match(K.paste(s, 0, 8, null).why, /Copy/);
  assert.match(K.move(s, 0, 9, 2).why, /Choose/);
});
test('a note drawn beside a clip is seen: the whole pattern is shown then', () => {
  const s = song(), n = done(s, K.trim(s, 0, 4, null, 6)), p = E.sceneOf(n, 1).pats[0];
  n.tracks[0].patterns[p].notes.push(M.note({ s: 60, n: 70, l: 1, v: 100 }));
  assert.deepEqual(where(n, 0), [[0, 4], [4, 8]]);
});
test('River road: any clip of any track, moved a bar and back a step at a time, sounds as it did; its variants too', () => {
  const s = JSON.parse(readFileSync(new URL('../ui/songs/band-river-road.json', import.meta.url), 'utf8')), one = s.song || s;
  for (let t = 0; t < one.tracks.length; ++t) for (const c of K.of(one, t).slice(1, 3)) {
    const r = K.move(one, t, c.from / 16, 66);
    if (r.why) { assert.match(r.why, /steps|64/); continue; }
    const n = done(one, r);
    assert.deepEqual(part(heard(n, t), 66 * 16, 66 * 16 + c.to - c.from), part(heard(one, t), c.from, c.to), one.tracks[t].name);
    assert.ok(!Z.check || Z.check(n) !== false);
  }
});
test('the commands: moved, trimmed, split, doubled and taken away, each one step of undo', () => {
  w.S88Doc.dispatch([O.set(['tracks'], song().tracks), O.set(['scenes'], song().scenes), O.set(['sections'], song().sections)], { label: 'A SONG' });
  const first = heard(M.song, 0);
  C.exec('cell.move', { t: 0, at: 4, to: 8 });
  C.exec('cell.trim', { t: 0, at: 8, to: 10 });
  C.exec('cell.repeat', { t: 0, at: 8 });
  C.exec('cell.split', { t: 0, at: 1 });
  C.exec('cell.copy', { t: 0, at: 0 });
  C.exec('cell.paste', { t: 0, at: 5 });
  assert.deepEqual(where(M.song, 0), [[0, 1], [1, 4], [5, 6], [8, 10], [10, 12]]);
  C.exec('cell.clear', { t: 0, at: 5 });
  for (let i = 0; i < 6; ++i) C.exec('edit.undo');
  assert.deepEqual(heard(M.song, 0), first);
});
process.exit(0);
