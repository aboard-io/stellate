// node tests/macros.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
/** @type {{ ready: Promise<void> }} */
const H = Object(createRequire(import.meta.url)('./headless.js')).boot();
await H.ready;
/** @param {string} k */
const winGet = k => Reflect.get(globalThis.window, k);
/** @type {S88CApi} */ const C = winGet('S88C');
/** @type {S88AppApi} */ const A = winGet('S88App');
/** @type {S88DocApi} */ const D = winGet('S88Doc');
/** @type {S88Model} */ const M = winGet('S88');
/** @type {S88SplApi} */ const P = winGet('S88Spl');
/** @type {Window['S88Scripts']} */ const shelf = winGet('S88Scripts');
const song = () => JSON.stringify(M.song);
/** @param {string} id @param {CommandArgs} [args] @param {ExecOpts} [opts] */
const press = (id, args = {}, opts) => {
  const result = C.exec(id, args, opts);
  assert.notEqual(result, false, id + ' ' + C.whyNot(id, args));
  return result;
};
/** @param {number} mode */
function add(mode) {
  press('track.add', { mode });
  return M.song.tracks.length - 1;
}
/** @param {string} name */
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
press('track.rename', { t: kit, value: 'Drums Kit' });
press('track.rename', { t: next, value: 'Drums Next' });
C.front({ track: kit });
press('macro.start');
press('track.select', { t: next });
press('track.select', { t: kit });
for (const [s, pad] of [[0, 0], [4, 1], [8, 0], [12, 1]]) press('drum.hit', { pad, s });
press('drum.hit', { pad: 2, s: 15 });
press('edit.undo');
const beat = stop('Backbeat');
assert.doesNotMatch(beat, /step=15|edit.undo/);
assert.equal(beat.match(/drum.hit/g).length, 4);
assert.match(beat, /here.track/);
console.log(beat);
C.front({ track: next });
await replay('Backbeat', () => assert.deepEqual(C.ctx().pat.notes, M.song.tracks[kit].patterns[0].notes));

const t = add(0), other = add(0);
press('track.rename', { t, value: 'Synth One' });
press('track.rename', { t: other, value: 'Synth Two' });
C.front({ track: t });
const wrong = await C.run('macro.run', { name: 'Backbeat' });
assert.equal(wrong.ok, false);
assert.match(wrong.why, /drum/i);
press('macro.start');
const effects = ['FILTERLAB', 'FUZZLAB', 'MODLAB'];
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
press('insert.add', { t: other, type: 'DELAYLAB' });
await replay('Heat', () => assert.deepEqual(C.ctx().tr.inserts.map(x => x.type), ['DELAYLAB', ...effects]));

// What cannot be done at the end takes back all that was done before it.
press('macro.edit', { name: 'Heat then not', text: chain + 'insert.add track=chosen slot=0 type="DELAYLAB"\n' });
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
assert.match(stop('Pitch'), /note=chosen_notes\[0\]/);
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
press('macro.remove', { name: 'Level' });
assert.equal(shelf.bound('L'), undefined);
assert.equal(shelf.get('Level'), undefined);
assert.ok(C.whyNot('macro.run', { name: 'Level' }));

// Record, rewind to the very same song, then compare the entire result.
async function roundTrip(name, edit) {
  const front = C.front(), n = D.history.length;
  press('macro.start');
  edit();
  const src = stop(name), expected = JSON.parse(song());
  while (D.history.length > n) press('edit.undo');
  C.front(front);
  await replay(name, () => assert.deepEqual(M.song, expected, src));
  return src;
}

C.front({ track: other });
const voice = await roundTrip('Voice', () => {
  for (const [key, value] of [['cut', 63], ['res', 51], ['width', 79]])
    press('patch.value', { key, value });
});
assert.deepEqual(A.macroQuestions(voice).map(q => q.label), ['Cutoff', 'Resonance', 'Width']);

C.front({ track: kit });
const pads = await roundTrip('Two pads', () => {
  for (const [pad, value] of [[2, 76], [3, 24]])
    press('patch.value', { key: 'cut', value }, { at: { track: kit, pad } });
  press('drum.hit', { pad: 5, s: 1 }, { at: { track: kit } });
  press('patch.value', { key: 'res', value: 73 }, { at: { track: kit, pad: 2 } });
});
assert.equal(A.macroQuestions(pads).length, 3);
C.front({ track: next, pad: 1 });
const mixBefore = structuredClone(A.U.mix);
await replay('Two pads', () => {
  assert.equal(C.ctx().tr.kit[2].cut, 76);
  assert.equal(C.ctx().tr.kit[3].cut, 24);
  assert.equal(C.ctx().tr.kit[2].res, 73);
  assert.equal(C.front().pad, 1);
  assert.deepEqual(A.U.mix, mixBefore);
});

C.front({ track: t });
const removed = await roundTrip('Replace', () => {
  press('insert.param', { t, slot: 0, k: 0, value: 25 });
  press('insert.remove', { t, slot: 0 });
  press('insert.add', { t, type: 'DELAYLAB' });
  press('insert.mix', { t, slot: 2, value: 48 });
});
assert.match(A.macroQuestions(removed)[0].label, /filter/i);
await roundTrip('Slot left open', () => {
  press('insert.remove', { t, slot: 1, keep: true });
  press('insert.add', { t, type: 'DELAYLAB' });
  press('insert.param', { t, slot: 1, k: 0, value: 36 });
});

C.front({ track: other, notes: [0] });
const changeNote = await roundTrip('Two fields', () => {
  press('note.edit', { i: 0, n: 77 });
  press('note.edit', { i: 0, l: 3 });
  press('notes.set', { to: [[0, { v: 27 }]] });
});
assert.match(changeNote, /chosen_notes/);
C.front({ notes: [1] });
await replay('Two fields', () => {
  const n = C.ctx().pat.notes[1];
  assert.deepEqual([n.n, n.l, n.v], [77, 3, 27]);
});
await roundTrip('Selections', () => {
  press('sel.velocity', { v: 25 });
  press('sel.velocity', { v: 62 }, { at: { track: kit, notes: [1] } });
  press('sel.velocity', { v: 37 });
});

// The next edit follows the copies, even on a destination with more notes.
C.front({ track: other, notes: [0] });
await roundTrip('Copies', () => {
  press('sel.duplicate');
  press('sel.velocity', { v: 46 });
});
C.front({ track: t });
press('note.add', { notes: [0, 3, 6].map(s => ({ s, n: 61 })) });
C.front({ notes: [1] });
await replay('Copies', () => assert.deepEqual(C.ctx().pat.notes.map(n => n.v), [100, 100, 100, 46]));
press('edit.undo');

C.front({ track: other });
await roundTrip('Send B', () => press('track.send', { t: other, k: 1, value: 31 }));
assert.doesNotMatch(shelf.get('Send B'), /send=here.tracks/);
await roundTrip('Sidechain', () => {
  press('insert.add', { t: other, type: 'LIMITLAB' });
  const at = { t: other, slot: 1 };
  const value = A.keyChoices(M.song, at).findIndex(q => q.key === kit && q.keyPad === 2);
  press('insert.key', { ...at, value });
});
press('track.move', { from: kit, to: next });
C.front({ track: other });
await replay('Sidechain', () => {
  const fx = C.ctx().tr.inserts.at(-1);
  assert.deepEqual([fx.key, fx.keyPad], [next, 2]);
});
press('edit.undo');

const quoted = 'Bell "L" \\ R';
press('track.rename', { t, value: quoted });
C.front({ track: other });
const places = await roundTrip('Places', () => {
  for (const track of [t, other])
    press('place.value', { key: 'az', value: track === t ? -40 : 30 }, { at: { track } });
  press('track.rename', { t, value: 'New "L"' });
  press('track.level', { t, value: 24 });
});
assert.ok(places.includes(JSON.stringify(quoted)), places);
assert.equal(A.macroQuestions(places)[0].value, -40);

await roundTrip('New tracks', () => {
  const fresh = add(0);
  press('track.level', { t: fresh, value: 23 });
  press('patch.value', { key: 'res', value: 28 });
  press('track.duplicate');
  press('track.pan', { t: fresh + 1, value: 49 });
  press('edit.undo');
  press('edit.undo');
  press('edit.redo');
  press('edit.redo');
});
await roundTrip('Reorder', () => {
  press('track.move', { from: other, to: kit });
  press('track.level', { t: kit, value: 39 });
  press('track.pan', { t: kit + 1, value: -39 });
  press('track.remove', { t: kit + 1 });
  press('track.level', { t, value: 59 });
});
await roundTrip('Remove the selection', () => {
  press('track.select', { t });
  press('track.remove');
  press('track.level', { t, value: 62 });
});
await roundTrip('Branch', () => {
  const fresh = add(3);
  press('drum.hit', { pad: 1, s: 1 });
  press('edit.undo');
  press('edit.undo');
  assert.equal(add(0), fresh);
  press('track.level', { t: fresh, value: 35 });
});

C.front({ track: other });
const pump = await roundTrip('Make room', () => {
  press('insert.makeRoom', { t: other, key: kit });
});
assert.ok(pump.includes('here.tracks[' + JSON.stringify(M.song.tracks[kit].name) + ']'), pump);
press('track.move', { from: kit, to: next });
C.front({ track: other });
await replay('Make room', () => assert.equal(M.song.tracks[other].inserts.at(-1).key, next));
press('edit.undo');

// A nested run is refused, including recursion. The outer edits roll back.
for (const child of ['Voice', 'Again']) {
  press('macro.edit', { name: 'Again', text: 'track.level track=here.track value=12\nmacro.run name=' + JSON.stringify(child) });
  const prior = song(), undo = D.history.slice(), future = D.future.slice();
  const result = await C.run('macro.run', { name: 'Again' });
  assert.equal(result.ok, false);
  assert.match(result.why, /macro.run/i);
  assert.doesNotMatch(result.why, /did you mean macro.run/i);
  assert.equal(song(), prior);
  assert.deepEqual(D.history, undo);
  assert.deepEqual(D.future, future);
}
// Playing a saved script during recording never records its commands.
press('macro.start');
assert.ok((await C.run('macro.run', { name: 'Voice' })).ok);
assert.equal(A.macroRecording(), 'REC 0');
press('macro.cancel');
press('edit.undo');

// New coverage: C.front clip/comp, relative here.clip/chosen_clip bindings, song.name,
// pattern.clear, song.edit (resolved through C.settersOf + fallback), choice/bool questions,
// and saved macros exposed across reloads/resets.
const audioTrack = add(4);
const sampleData = new Float32Array(96000).fill(0.1);
const media = await M.call('audioPut', 0, { rate: 48000, name: 'ClipRec' }, Buffer.from(sampleData.buffer).toString('base64'));
assert.ok(media > 0);
await M.refreshTakes();
press('clip.add', { clip: { media, at: 0, lock: 0, passes: [24000] } }, { at: { track: audioTrack } });
C.front({ track: audioTrack, clip: 0 });
assert.equal(C.front().clip, 0);
press('macro.start');
press('clip.reverse', { k: 0 });
const clipMacro = stop('FlipClip');
assert.match(clipMacro, /let chosen_clip = here\.clip/);
assert.match(clipMacro, /clip\.reverse .*clip=chosen_clip/);
assert.equal(M.song.tracks[audioTrack].clips[0].rev, 1);
press('clip.reverse', { k: 0 });
await replay('FlipClip', () => assert.equal(M.song.tracks[audioTrack].clips[0].rev, 1));

// Comp binding in C.front() and macro recording
press('comp.make', { k: 0, len: 4 }, { at: { track: audioTrack } });
const compId = M.song.tracks[audioTrack].comps[0].id;
assert.equal(C.front().comp, compId);
// (another take first: what is chosen already is no edit)
press('comp.choose', { id: compId, lane: M.song.tracks[audioTrack].comps[0].parts[0].lane ? 0 : 1 });
assert.equal(M.song.tracks[audioTrack].comps[0].parts[0].lane, 1);
press('macro.start');
press('comp.choose', { id: compId, lane: 0 });
const compMacro = stop('PickLane0');
assert.match(compMacro, /let chosen_comp = here\.comp/);
assert.match(compMacro, /id=chosen_comp/);

// song.name, pattern.clear, and song.edit (setter resolution + raw fallback with track substitution)
C.front({ track: other });
press('macro.start');
press('song.name', { value: 'MACRO SONG' });
press('pattern.clear');
press('song.edit', { ops: [{ op: 'set', path: ['tracks', other, 'level'], value: 44 }] });
press('song.edit', { ops: [{ op: 'set', path: ['tracks', other, 'customNote'], value: 'keep' }] });
const miscMacro = stop('MiscEdits');
assert.match(miscMacro, /song\.name value="MACRO SONG"/);
assert.match(miscMacro, /pattern\.clear/);
assert.match(miscMacro, /track\.level .*value=44|value=level1\.value/);
assert.match(miscMacro, /song\.edit ops=/);
assert.match(miscMacro, /"tracks",\s*chosen,\s*"customNote"/, 'song.edit raw fallback substitutes chosen track instead of hardcoded 0');
C.front({ track: t });
delete M.song.tracks[0].customNote;
delete M.song.tracks[t].customNote;
await replay('MiscEdits', () => {
  assert.equal(M.song.tracks[t].customNote, 'keep', 'song.edit writes chosen track');
  assert.equal(M.song.tracks[0].customNote, undefined, 'song.edit does not clobber track 0');
});

// Choice & boolean parameterization in A.macroQuestions() AND live toggle() execution via controls.spl
const choiceSrc = 'use "controls"\nlet m = choice("m", "Mode", ["Off", "On"], 1)\nlet k = choice("k", "Kind", ["A", "B", "C"], 2)\nlet b = toggle("b", "Bypass", false)\n';
const qs = A.macroQuestions(choiceSrc);
assert.deepEqual(qs.map(q => [q.kind, q.key, q.value]), [['choice', 'm', 1], ['choice', 'k', 2], ['toggle', 'b', false]]);
assert.deepEqual(qs[0].options, ['Off', 'On']);
press('macro.edit', { name: 'Toggle Arm', text: 'use "controls"\nlet b = toggle("b", "Arm", true)\nio.track.arm track=here.track value=b.value\n' });
C.front({ track: other });
await replay('Toggle Arm', () => assert.equal(M.song.tracks[other].arm, 1));
await replay('Toggle Arm', () => assert.equal(M.song.tracks[other].arm, 0), { b: false });

// Boolean recording produces a choice question and parses cleanly
C.front({ track: other });
press('macro.start');
press('io.track.arm', { t: other, value: true });
const armMacro = stop('ArmIt');
assert.ok(A.macroQuestions(armMacro).some(q => q.kind === 'choice'));

// Saved macros remain visible across console resets (reloads) and A.splOpen('macros/...') — including names with spaces
A.consoleReset();
assert.ok(A.macroNames().includes('FlipClip'));
assert.equal(A.macroSource('FlipClip'), clipMacro);
const opened = await A.splOpen('macros/flipclip');
assert.equal(opened.ok, true);
assert.equal(opened.src, clipMacro);
assert.equal(A.splFind('macros/Toggle Arm'), 'macros/Toggle Arm', 'splFind accepts macro names with spaces');
const openedSpaced = await A.splOpen('macros/Toggle Arm');
assert.equal(openedSpaced.ok, true);
assert.match(openedSpaced.src, /toggle\("b"/);

assert.deepEqual(C.argErrors, []);
console.log('ok   macros');
