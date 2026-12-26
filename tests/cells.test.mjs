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
    if (pat) for (let n = 0; n * pat.len < long; ++n) {
      const subs = pat.subs || [], notes = pat.notes.filter(x => !subs.some(u => E.subInside(u, x))).concat(...subs.map((u, i) => E.variantNotes(pat, i, E.variantAt(u, n)))); // (a part starts the variants again, as the engine does)
      for (const x of notes) if (n * pat.len + x.s < long && !(x.c >= 1 && x.c <= 3 && n % (x.c + 1))) out.push([began + n * pat.len + x.s, x.n, x.l]);
    }
    began += long;
  });
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x.join(':'));
};
/** the steps [from, to) of it, counted from `from` */
const part = (list, from, to) => list.map(x => x.split(':').map(Number)).filter(x => x[0] >= from && x[0] < to).map(x => [x[0] - from, ...x.slice(1)].join(':'));
/** the clips as they are seen, from and to in bars; where: what each part has of them */
const seen = (s, t) => K.clips(s, t).map(c => [c.from / 16, c.to / 16]);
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

// ---- what a review found, each as it was seen
/** the same song, its undo aside */
const same = (a, b, words) => assert.deepEqual(O.clone(a), O.clone(b), words);
test('a clip trimmed in and pulled out again is the clip it was, and further out it goes round as it did', () => {
  const s = song(), a = done(s, K.trim(s, 0, 4, null, 5)), b = done(a, K.trim(a, 0, 4, null, 8));
  same(b, s, 'its end');
  const c = done(s, K.trim(s, 0, 4, 7.5, null)), d = done(c, K.trim(c, 0, 7.5, 4, null));
  same(d, s, 'its start');
  const e = done(a, K.trim(a, 0, 4, null, 12));
  assert.deepEqual(part(heard(e, 0), 64, 192), [...part(heard(s, 0), 0, 64), ...part(heard(s, 0), 0, 64).map(x => x.replace(/^\d+/, n => +n + 64))]);
});
test('a clip put against another stays itself: it is moved again without it', () => {
  const s = song(), n = done(s, K.move(s, 0, 0, 2)); // (it covers the first half of the clip of the second part)
  assert.deepEqual(seen(n, 0), [[2, 6], [6, 8]]);
  const m = done(n, K.move(n, 0, 2, 8));
  assert.deepEqual(seen(m, 0), [[6, 8], [8, 12]]);
  assert.deepEqual(part(heard(m, 0), 96, 128), part(heard(s, 0), 96, 128));
});
/** a pattern of a bar with three variants, in a part of three bars after one of a bar */
function varied() {
  const s = song(), u = { s: 0, len: 16, lo: 0, hi: 127, sel: 0, vars: [{ rep: 1, notes: [] }, { rep: 1, notes: [{ s: 1, n: 71, l: 1, v: 100 }] }, { rep: 1, notes: [{ s: 2, n: 72, l: 1, v: 100 }] }] };
  s.tracks[0].patterns = [{ ...M.pattern('V', 16, [note(0, 70)]), subs: [u] }];
  s.sections = [{ scene: 's1', bars: 1 }, { scene: 's1', bars: 3 }, { scene: 's2', bars: 8 }];
  return s;
}
test('a pattern with variants plays the same ones after a move, a paste, a trim and a split', () => {
  const s = varied(), was = ['0:70:1', '17:71:1', '34:72:1'];
  assert.deepEqual(part(heard(s, 0), 16, 64), was);
  assert.deepEqual(part(heard(done(s, K.move(s, 0, 1, 5)), 0), 80, 128), was);
  assert.deepEqual(part(heard(done(s, K.paste(s, 0, 6, K.kept(s, 0, 1))), 0), 96, 144), was);
  assert.deepEqual(part(heard(done(s, K.trim(s, 0, 1, 2, null)), 0), 32, 64), ['1:71:1', '18:72:1']);
  const cut = done(s, K.split(s, 0, 2));
  assert.deepEqual(heard(cut, 0), heard(s, 0));
  assert.deepEqual(part(heard(done(cut, K.move(cut, 0, 2, 6)), 0), 96, 128), ['1:71:1', '18:72:1']);
  const far = done(s, K.trim(s, 0, 1, null, 6));
  assert.deepEqual(part(heard(far, 0), 64, 96), ['0:70:1', '17:71:1'], 'pulled out it goes on with them');
});
test('a note that plays every second time does so after a move', () => {
  const s = song();
  s.tracks[0].patterns[0] = M.pattern('C', 16, [note(0, 60), note(4, 61)]);
  s.tracks[0].patterns[0].notes[1].c = 1;
  assert.deepEqual(part(heard(done(s, K.move(s, 0, 4, 4.5)), 0), 72, 136), part(heard(s, 0), 64, 128));
});
test('a clip put far past the end is taken: a rest is made up to it, and both go when it is back', () => {
  const s = song(), n = done(s, K.move(s, 0, 4, 600));
  assert.equal(E.songBars(n), 604);
  assert.deepEqual(part(heard(n, 0), 9600, 9664), part(heard(s, 0), 64, 128));
  assert.ok(Z.validate(n).length === 0);
  same(done(n, K.move(n, 0, 600, 4)), s);
});
test('a part too long for one pattern is cut where a clip needs it, and is one part again after', () => {
  const s = song();
  s.sections[0].bars = 40;
  const n = done(s, K.trim(s, 0, 0, null, 33.5));
  assert.deepEqual(seen(n, 0)[0], [0, 33.5]);
  assert.equal(E.songBars(n), 48);
  assert.deepEqual(part(heard(n, 0), 0, 536), part(heard(s, 0), 0, 536));
  same(done(n, K.trim(n, 0, 0, null, 40)), s);
});
test('a note changed by hand in a trimmed clip is changed when it is pulled out', () => {
  const s = song(), n = O.clone(done(s, K.trim(s, 0, 4, null, 6))), pat = n.tracks[0].patterns[E.sceneOf(n, 1).pats[0]];
  pat.notes.find(q => q.n === 60).n = 48;
  const m = done(n, K.trim(n, 0, 4, null, 8));
  assert.deepEqual(part(heard(m, 0), 64, 128).filter(x => /:(48|60):/.test(x)), ['0:48:4', '32:48:4']);
  assert.deepEqual(part(heard(m, 0), 0, 64), part(heard(s, 0), 0, 64), 'the other place it plays is as it was');
});
test('notes in a SUB that choose each other still do after a move', () => {
  const s = song(), u = { type: 'LINKS', s: 0, len: 8, lo: 0, hi: 127, sel: 0, vars: [{ rep: 1, notes: [], groups: [{ how: 'RANDOM', n: 1 }] }] };
  s.tracks[0].patterns[0] = { ...M.pattern('L', 16, [note(0, 60), note(4, 64)]), subs: [u] };
  s.tracks[0].patterns[0].notes.forEach((q, i) => Object.assign(q, { id: i + 1, group: 1 }));
  const n = done(s, K.move(s, 0, 4, 5)), pat = n.tracks[0].patterns[E.sceneOf(n, 1).pats[0]];
  assert.deepEqual(pat.subs.map(x => [x.type, x.s, x.vars[0].groups.length]), [['LINKS', 16, 1], ['LINKS', 32, 1], ['LINKS', 48, 1]]);
  assert.ok(pat.notes.every(q => q.group === 1));
  assert.deepEqual(Z.validate(n), []);
  same(done(n, K.move(n, 0, 5, 4)), s);
});
test('a recording moved past the end is in the song: it is made longer, and short again when the recording is back', () => {
  M.takes = [{ id: 9001, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: 192000 }];
  const s = song(), t = 1;
  Object.assign(s.tracks[t], { mode: 4, patterns: [M.pattern('A', 16, [])], clips: [{ media: 9001, at: 0 }] });
  s.bpm = 120;
  assert.ok(w.S88Doc.load(s));
  const was = O.clone(M.song), ends = () => E.songBars(M.song);
  C.exec('track.select', { t });
  assert.equal(ends(), 12);
  C.exec('clip.move', { k: 0, at: 320 });
  assert.deepEqual([ends(), M.song.tracks[t].clips[0].at], [22, 320]);
  C.exec('clip.move', { k: 0, at: 0 });
  same(M.song, was);
  C.exec('clip.dup', { k: 0 });
  C.exec('edit.undo'); C.exec('edit.undo'); C.exec('edit.undo');
  same(M.song, was);
});
{ // the same by a script, which is one step of undo whatever it runs
  assert.ok(w.S88Doc.load(song()));
  const was = O.clone(M.song), r = await w.S88App.splRun('cell.trim t=0 at=4 to=5\ncell.move t=0 at=4 to=300\ncell.trim t=0 at=300 to=304');
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([seen(M.song, 0), E.songBars(M.song)], [[[0, 4], [300, 304]], 304]);
  assert.deepEqual(part(heard(M.song, 0), 4800, 4864), part(heard(was, 0), 64, 128));
  C.exec('edit.undo');
  same(M.song, was);
  console.log('ok   a script trims a clip, puts it far past the end and pulls it out again: one undo takes all of it back');
}
process.exit(0);
