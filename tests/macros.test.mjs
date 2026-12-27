// node tests/macros.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('./headless.js').boot();
await H.ready;
const { S88C: C, S88App: A, S88Doc: D, S88: M, S88Spl: P, S88Scripts: shelf } = window;
const song = () => JSON.stringify(M.song);
const press = (id, args = {}, opts) => {
  const result = C.exec(id, args, opts);
  assert.notEqual(result, false, id + ' ' + C.whyNot(id, args));
  return result;
};
function add(mode) {
  press('track.add', { mode });
  return M.song.tracks.length - 1;
}
function stop(name) {
  const src = press('macro.stop', { name });
  assert.equal(shelf.get(name), src);
  const parsed = P.parse(src);
  assert.ok(parsed.ok, src);
  assert.deepEqual(P.parse(shelf.get(name)).prog, parsed.prog);
  return src;
}
async function replay(name, check, values = {}) {
  const before = song(), n = D.history.length;
  const r = await C.run('macro.run', { name, values });
  assert.ok(r.ok, r.why);
  check();
  assert.equal(D.history.length, n + 1);
  press('edit.undo');
  assert.equal(song(), before);
}

const kit = add(3), next = add(3);
C.front({ track: kit });
press('macro.start');
press('track.select', { t: next });
press('track.select', { t: kit });
for (const [s, pad] of [[0, 0], [4, 1], [8, 0], [12, 1]]) press('drum.hit', { pad, s });
press('drum.hit', { pad: 2, s: 15 });
press('edit.undo');
const beat = stop('Backbeat');
assert.doesNotMatch(beat, /s=15|edit.undo/);
assert.equal(beat.match(/drum.hit/g).length, 4);
assert.match(beat, /here.track/);
console.log(beat);
C.front({ track: next });
await replay('Backbeat', () => assert.deepEqual(C.ctx().pat.notes, M.song.tracks[kit].patterns[0].notes));

const t = add(0), other = add(0);
C.front({ track: t });
const wrong = await C.run('macro.run', { name: 'Backbeat' });
assert.equal(wrong.ok, false);
assert.match(wrong.why, /drum/i);
press('macro.start');
const effects = ['FILTER', 'DRIVE', 'CHOPPER'];
for (const [slot, type] of effects.entries()) {
  press('insert.add', { t, type });
  for (const value of [32, 45, 71 + slot])
    press('insert.param', { t, slot, k: slot === 2 ? 1 : 0, value }, { merge: 'turn' + slot });
}
press('track.level', { t, value: 18 });
press('edit.undo');
const chain = stop('Heat');
console.log(chain);
assert.equal(chain.match(/insert.param/g).length, 3);
assert.doesNotMatch(chain, /track.level|value=32|value=45/);
const controls = A.macroQuestions(chain);
assert.equal(controls.length, 3);
assert.equal(controls[0].value, 71);
C.front({ track: other });
await replay('Heat', () => assert.deepEqual(C.ctx().tr.inserts, M.song.tracks[t].inserts));
await replay('Heat', () => assert.equal(C.ctx().tr.inserts[0].p[0], 22), { [controls[0].key]: 22 });

// A chain goes after the effects that a track has.
press('insert.add', { t: other, type: 'FUZZ' });
await replay('Heat', () => assert.deepEqual(C.ctx().tr.inserts.map(x => x.type), ['FUZZ', ...effects]));

// What cannot be done at the end takes back all that was done before it.
press('macro.edit', { name: 'Heat then not', text: chain + 'insert.add t=chosen slot=0 type="FUZZ"\n' });
press('track.level', { t: other, value: 55 });
press('edit.undo');
const before = song(), history = D.history.slice(), redo = D.future.slice();
const failed = await C.run('macro.run', { name: 'Heat then not' });
assert.equal(failed.ok, false);
assert.match(failed.why, /there is an insert/i);
assert.equal(song(), before);
assert.deepEqual(D.history, history);
assert.deepEqual(D.future, redo);

press('note.add', { notes: [{ s: 0, n: 60 }, { s: 4, n: 65 }] });
press('sel.set', { idxs: [0] });
press('macro.start');
press('sel.velocity', { v: 43 });
press('section.bars', { k: C.front().section, bars: 7 });
press('track.level', { t, value: 55 });
const src = stop('Quiet');
assert.match(src, /here.notes/);
assert.match(src, /here.section/);
assert.ok(src.includes('here.tracks[' + JSON.stringify(M.song.tracks[t].name) + ']'), src);
press('sel.set', { idxs: [1] });
await replay('Quiet', () => assert.equal(C.ctx().pat.notes[1].v, 43));

press('macro.start');
for (const value of [30, 40, 50]) press('track.level', { t, value }, { merge: 'level' });
press('track.pan', { t, value: 25 });
press('edit.undo');
press('edit.undo');
press('edit.redo');
const level = stop('Level');
assert.equal(level.match(/track.level/g).length, 1);
assert.doesNotMatch(level, /track.pan/);
assert.equal(A.macroQuestions(level)[0].value, 50);
const found = await press('library.find', { shelf: 'scripts', text: 'Level' });
assert.ok(found.items.some(x => x.id === 'spl:mine/Level'));

press('sel.set', { idxs: [0] });
press('macro.start');
press('note.edit', { i: 0, n: 64 });
assert.match(stop('Pitch'), /i=chosen_notes\[0\]/);
press('sel.set', { idxs: [1] });
await replay('Pitch', () => assert.equal(C.ctx().pat.notes[1].n, 64));

// Four controls, the last changed most often. Navigation neither becomes
// a step nor breaks a drag. All the turns of the drag undo together.
C.front({ track: other });
press('macro.start');
for (const n of [kit, next, t]) press('track.level', { t: n, value: 51 });
for (const value of [36, 37, 38, 39]) {
  press('track.level', { t: other, value }, { merge: 'fader' });
  press('sel.set', { idxs: [] });
}
const most = stop('Levels');
assert.doesNotMatch(most, /sel.set/);
assert.deepEqual(A.macroQuestions(most).map(c => c.value), [39, 51, 51]);

press('macro.key', { name: 'Level', key: 'L' });
assert.equal(shelf.bound('L'), 'Level');
assert.ok(C.whyNot('macro.key', { name: 'Quiet', key: 'L' }));
press('macro.edit', { name: 'Level', text: beat });
assert.equal(shelf.get('Level'), beat);
press('macro.delete', { name: 'Level' });
assert.equal(shelf.bound('L'), undefined);
assert.equal(shelf.get('Level'), undefined);
assert.ok(C.whyNot('macro.run', { name: 'Level' }));
assert.deepEqual(C.argErrors, []);
console.log('ok   macros');
