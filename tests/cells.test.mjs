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
const made = (...a) => M.pattern('N', 64, [note(...a)]).notes[0];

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

test('several clips: moved, copied, put down and taken away together, each one step of undo; or none of them', () => {
  const s = song(), n = O.clone(s.tracks[0]); n.name = 'TWO';
  w.S88Doc.dispatch([O.set(['tracks'], [s.tracks[0], n, ...s.tracks.slice(1)]), O.set(['scenes'], s.scenes.map(x => ({ ...x, pats: [x.pats[0], x.pats[0], ...x.pats.slice(1)] }))), O.set(['sections'], s.sections)], { label: 'A SONG' });
  const first = O.clone(M.song), at0 = where(M.song, 0), steps = w.S88Doc.history.length;
  for (const id of ['cell.clearAll', 'cell.moveAll', 'cell.copyAll']) {
    assert.match(C.whyNot(id, { list: [[0, 0], [1, 99]], by: 1 }), /No clip at \[1, 99\]/);
    for (const list of [[{ t: 0, at: 0 }], [[0.5, 0]]]) {
      assert.equal(C.when(id, { list, by: 1 }), false);
      assert.match(C.whyNot(id, { list, by: 1 }), /\[track, bar\]/);
    }
  }
  assert.deepEqual(at0.slice(0, 2), [[0, 4], [4, 8]]);
  C.exec('cell.moveAll', { list: [[0, 0], [0, 4], [1, 4]], by: 4 });
  assert.equal(w.S88Doc.history.length, steps + 1);
  assert.ok(where(M.song, 0).some(c => c[0] === 4) && where(M.song, 0).some(c => c[0] === 8) && !where(M.song, 0).some(c => c[0] === 0), 'the one behind does not lie down on the one before it');
  assert.ok(!where(M.song, 1).some(c => c[0] === 4));
  C.exec('edit.undo');
  assert.deepEqual(O.clone(M.song), first);
  assert.ok(C.whyNot('cell.moveAll', { list: [[0, 0], [1, 4]], by: -2 }), 'not before the first bar');
  assert.equal(C.when('cell.moveAll', { list: [[0, 0]], by: 0, down: 99 }), false);
  assert.equal(C.when('cell.moveAll', { list: [] , by: 1 }), false);
  C.exec('cell.copyAll', { list: [[0, 4], [1, 0]] });
  C.exec('cell.pasteAll', { t: 0, at: 12 });
  assert.ok(where(M.song, 0).some(c => c[0] === 16) && where(M.song, 1).some(c => c[0] === 12), 'as they stood: ' + JSON.stringify([where(M.song, 0), where(M.song, 1)]));
  C.exec('edit.undo');
  C.exec('cell.clearAll', { list: at0.map(c => [0, c[0]]) });
  assert.deepEqual(where(M.song, 0), []);
  C.exec('edit.undo');
  assert.deepEqual(O.clone(M.song), first);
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
test('a long progression can be cut for a clip, then joined without moving the chords', () => {
  const s=song();
  s.sections[0].bars=40;
  s.progs[0].chords=['I','IV','V'].map(deg=>({deg,q:'MAJ',beats:23}));
  const names=x=>Array.from({length:160},(_,i)=>w.S88Lock.chordAt(x,i*4).symbol.deg);
  const n=done(s,K.trim(s,0,0,null,33.5));
  assert.deepEqual(names(n),names(s));
  const back=done(n,K.trim(n,0,0,null,40));
  assert.deepEqual(names(back),names(s));
  assert.deepEqual(back.sections,s.sections);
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
  // (what it chose is written: one of the two each time round. The SUB is in the music beside it)
  assert.deepEqual(pat.notes.map(q => Math.floor(q.s / 16)), [1, 2, 3]);
  assert.equal(pat.srcs[0].subs[0].type, 'LINKS');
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
  C.exec('clip.duplicate', { k: 0 });
  C.exec('edit.undo'); C.exec('edit.undo'); C.exec('edit.undo');
  same(M.song, was);
});
test('one end or a cut past the end of the song: it is made longer for the clip, and nothing is cut where there is none', () => {
  const s = song();
  s.scenes[1].pats[0] = 1; // (the last part plays B)
  const n = done(s, K.trim(s, 0, 8, null, 15));
  assert.deepEqual([seen(n, 0).at(-1), E.songBars(n)], [[8, 15], 15]);
  assert.deepEqual(part(heard(n, 0), 192, 240), part(heard(s, 0), 128, 176));
  assert.deepEqual(part(heard(n, 0), 0, 192), heard(s, 0));
  same(done(n, K.trim(n, 0, 8, null, 12)), s);
  // both ends out there: the clip keeps some of itself, or it is not one
  assert.ok(K.trim(s, 0, 8, 13, 15).why);
  // a cut past the end of the song, and at its very end
  for (const at of [12, 13, 400]) assert.ok(K.split(s, 0, at).why, 'nothing to cut at bar ' + at);
  // a clip that was pulled out is cut out there, and is one clip to its neighbours still
  const m = done(n, K.split(n, 0, 13.5));
  assert.deepEqual(seen(m, 0).slice(-2), [[8, 13.5], [13.5, 15]]);
  assert.deepEqual(heard(m, 0), heard(n, 0));
});
test('two clips with other mangles in one part: each has its own again where it is alone', () => {
  const s = song(), thin = { ...M.mangle('THIN'), on: 1 }, late = { ...M.mangle('ECHO'), on: 1 };
  s.tracks[0].patterns[0].mangles = [thin];
  s.tracks[0].patterns[1].mangles = [late];
  s.sections = [{ scene: 's1', bars: 4 }, { scene: 's2', bars: 4 }, { scene: 's3', bars: 4 }];
  s.scenes.push({ ...s.scenes[1], id: 's3', name: 'THREE', pats: s.scenes[1].pats.map((p, t) => t ? p : 1) });
  const a = done(s, K.trim(s, 0, 8, null, 9)), b = done(a, K.move(a, 0, 8, 3)), pat = b.tracks[0].patterns[E.sceneOf(b, 0).pats[0]];
  assert.deepEqual(seen(b, 0), [[0, 3], [3, 4]]);
  same(pat.mangles, [thin]); // (a part has one chain: the longest clip's)
  assert.deepEqual(pat.srcs.map(q => (q.mangles || []).map(m => m.type)), [['THIN'], ['ECHO']]);
  assert.deepEqual(Z.validate(b), []);
  // moved out, the second has its own again; the first pulled out again is the pattern it was
  const c = done(b, K.move(b, 0, 3, 8));
  same(c.tracks[0].patterns[E.sceneOf(c, 2).pats[0]].mangles, [late]);
  same(done(c, K.trim(c, 0, 0, null, 4)), a);
});
// ---- what is done to all of a pattern's music is done to what a clip does not show of it
/** the song of the tests in the machine, its second clip a bar long: three of the four quarters of its music are not shown */
const loaded = (make = s => s) => { assert.ok(w.S88Doc.load(make(song()))); C.exec('track.select', { t: 0 }); C.exec('cell.trim', { t: 0, at: 4, to: 5 }); return O.clone(M.song); };
const pulled = () => { C.exec('cell.trim', { t: 0, at: 4, to: 8 }); return part(heard(M.song, 0), 64, 128); };
test('a clip pulled out after the song changed key is in the new key', () => {
  loaded();
  C.exec('song.modulate', { key: ((M.song.key || 0) + 2) % 12 });
  const first = part(heard(M.song, 0), 0, 64);
  assert.notDeepEqual(first, part(heard(song(), 0), 0, 64));
  assert.deepEqual(pulled(), first);
});
test('MORE LIKE moves what a clip does not show to the new scale too, and each variant of a SUB', () => {
  const s = song();
  s.scale = 'MAJOR'; s.key = 0;
  s.tracks[0].patterns[0].notes = [made(0, 64), made(20, 64)];
  s.tracks[0].patterns[0].subs = [{ type: 'NOTES', s: 0, len: 8, lo: 0, hi: 127, sel: 0, vars: [{ rep: 1, notes: [] }, { rep: 1, notes: [made(0, 64)] }] }];
  const n = O.clone(done(s, K.trim(s, 0, 4, null, 5)));
  M.band.modeShift(n, 'MINOR');
  const all = [];
  for (const q of n.tracks[0].patterns.flatMap(p => [p, ...p.srcs || []])) all.push(...q.notes, ...(q.subs || []).flatMap(u => u.vars.flatMap(v => v.notes)));
  assert.ok(all.length > 5 && all.every(q => q.n !== 64), 'no E is left in C minor: ' + all.map(q => q.n));
});
test('an insert taken away or moved takes the lanes a clip does not show with it', () => {
  const s = song();
  s.tracks[0].inserts = [M.insert({ type: 'FILTERLAB' }), M.insert({ type: 'FILTERLAB' })];
  s.tracks[0].patterns[0].lanes = [{ dst: 'INSERT 2 MIX', vals: Array.from({ length: 32 }, (_, i) => i), play: 'LOOP', on: 1 }];
  loaded(() => s);
  C.exec('insert.remove', { t: 0, slot: 0 });
  const dsts = M.song.tracks[0].patterns.flatMap(p => [p, ...p.srcs || []]).flatMap(q => (q.lanes || []).map(l => l.dst));
  assert.ok(dsts.length > 2 && dsts.every(d => d === 'INSERT 1 MIX'), dsts.join());
  C.exec('edit.undo');
  assert.ok(M.song.tracks[0].patterns.flatMap(p => [p, ...p.srcs || []]).flatMap(q => q.lanes || []).every(l => l.dst === 'INSERT 2 MIX'));
});
test('a mangle put on a clip, turned or taken away is so for all of its music, in one step', () => {
  const was = loaded(s => { s.tracks[0].patterns[0].mangles = [M.mangle('THIN'), M.mangle('ECHO')]; s.tracks[0].patterns[0].lanes = [{ dst: 'MANGLE 1 MIX', vals: Array(32).fill(9), play: 'LOOP', on: 1 }]; return s; });
  const p = E.sceneOf(M.song, 1).pats[0], pat = () => M.song.tracks[0].patterns[p];
  assert.ok(pat().srcs?.length === 1);
  const agree = () => { same(pat().srcs[0].mangles, pat().mangles); assert.deepEqual((pat().srcs[0].lanes || []).map(l => l.dst), pat().lanes.map(l => l.dst)); };
  agree();
  assert.ok(w.S88Doc.dispatch(E.removeMangle(M.song, 0, p, 0), { label: 'REMOVE' }));
  assert.deepEqual([pat().mangles.map(m => m.type), pat().lanes.map(l => l.dst)], [['ECHO'], ['MANGLE 0 MIX']]);
  agree();
  assert.ok(w.S88Doc.dispatch(E.addMangle(M.song, 0, p, M.mangle('THIN')), { label: 'ADD' }));
  agree();
  C.exec('edit.undo'); C.exec('edit.undo');
  same(M.song, was);
});
test('a pattern cleared, or given a groove, has nothing of the old music beside it', () => {
  loaded();
  const p = E.sceneOf(M.song, 1).pats[0], n = O.applyAll(M.song, E.clearPattern(M.song, 0, p));
  assert.deepEqual(part(heard(done(n, K.trim(n, 0, 4, null, 8)), 0), 64, 128), []);
  const g = O.applyAll(M.song, E.replacePattern(M.song, 0, p, { len: 16, notes: [made(3, 70)] })).tracks[0].patterns[p];
  assert.deepEqual([g.spans, g.srcs, g.len, g.notes.length], [undefined, undefined, 16, 1]);
});
test('a pattern doubled has its clips twice', () => {
  loaded();
  C.exec('pattern.double', {}, { at: { track: 0, pattern: E.sceneOf(M.song, 1).pats[0] } });
  const pat = M.song.tracks[0].patterns[E.sceneOf(M.song, 1).pats[0]];
  assert.deepEqual([pat.len, K.spans(pat).map(q => [q.s, q.len])], [128, [[0, 16], [64, 16]]]);
});
test('the notes of a clip as they are played, those of a SUB too', () => {
  const s = song();
  s.tracks[0].patterns[0] = { ...M.pattern('A', 16, [note(0, 60), note(8, 61)]), subs: [{ type: 'NOTES', s: 8, len: 4, lo: 0, hi: 127, sel: 0, vars: [{ rep: 1, notes: [] }, { rep: 1, notes: [made(2, 72)] }] }] };
  const list = (n, at) => K.notes(n, 0, K.at(n, 0, at)).map(q => [q.at, q.note.n, q.sub]);
  assert.deepEqual(list(s, 4), [[64, 60, -1], [72, 61, 0], [80, 60, -1], [90, 72, 0], [96, 60, -1], [104, 61, 0], [112, 60, -1], [122, 72, 0]]);
  const n = done(s, K.move(s, 0, 4, 5));
  assert.deepEqual(list(n, 6).map(q => q.slice(0, 2)), list(s, 4).map(q => [q[0] + 16, q[1]]));
});
test('a take put past the end, made longer there or spliced back: the song is as long as it needs', () => {
  M.takes = [{ id: 9001, kind: 'AUDIO', name: 'TAKE', rate: 48000, frames: 192000 }];
  const s = song();
  Object.assign(s.tracks[1], { mode: 4, patterns: [M.pattern('A', 16, [])], clips: [] });
  s.bpm = 120;
  assert.ok(w.S88Doc.load(s));
  const was = O.clone(M.song), ends = () => E.songBars(M.song);
  C.exec('track.select', { t: 1 });
  C.exec('audio.place', { id: 9001, at: 320 });
  assert.deepEqual([ends(), M.song.tracks[1].clips[0].at], [22, 320]);
  C.exec('audio.value', { key: 'loops', value: 3 });
  assert.equal(ends(), 26);
  C.exec('audio.value', { key: 'at', value: 0 });
  assert.equal(ends(), 12);
  for (let i = 0; i < 3; ++i) C.exec('edit.undo');
  same(M.song, was);
  // (a track of its own, as the copier and the notice make one)
  const n = O.applyAll(s, K.fitted(s, [O.insert(['tracks', 1, 'clips'], 0, { media: 9001, at: 192, lock: 0, bpm: 120 })]));
  assert.equal(E.songBars(n), 14);
});
{ // a song with clips in it, written in SPL, is the same song read back
  loaded();
  const was = O.clone(M.song), text = w.S88SongSpl.write(was);
  assert.ok(/srcs/.test(text) && /spans/.test(text));
  assert.ok(w.S88Doc.load(song()));
  const r = await w.S88App.splRun(text);
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  same(M.song.tracks[0].patterns, was.tracks[0].patterns);
  assert.deepEqual(seen(M.song, 0), seen(was, 0));
  console.log('ok   a song with clips written in SPL is the same song read back');
}
{ // the same by a script, which is one step of undo whatever it runs
  assert.ok(w.S88Doc.load(song()));
  const was = O.clone(M.song), r = await w.S88App.splRun('cell.trim track=0 at=4 to=5\ncell.move track=0 at=4 to=300\ncell.trim track=0 at=300 to=304');
  assert.ok(r.ok, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([seen(M.song, 0), E.songBars(M.song)], [[[0, 4], [300, 304]], 304]);
  assert.deepEqual(part(heard(M.song, 0), 4800, 4864), part(heard(was, 0), 64, 128));
  C.exec('edit.undo');
  same(M.song, was);
  console.log('ok   a script trims a clip, puts it far past the end and pulls it out again: one undo takes all of it back');
}
process.exit(0);
