// What a room takes only to open (Doc.look, ui/os/doc/store.js): in the song while it is open, gone when it is closed
// untouched, and one step of undo when a part of it was changed.
//   node tests/doc-look.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = new URL('../ui/', import.meta.url);
const all = JSON.parse(readFileSync(new URL('os/packages.json', ui), 'utf8')).packages;
const files = n => { const p = all.find(q => q.name === n); return p.files.map(f => p.dir === '..' ? f : `os/${p.dir}/${f}`); };
const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, performance, TextEncoder, TextDecoder, atob, btoa };
ctx.window = ctx.globalThis = ctx;
ctx.__JUCE__ = { backend: { addEventListener() {}, emitEvent() {} } };
vm.createContext(ctx);
const wanted = [...files('engine').filter(f => f !== 'web-backend.js'), 'os/host/host.js', ...files('music'), ...files('doc')];
for (const f of wanted) vm.runInContext(readFileSync(new URL(f, ui), 'utf8'), ctx, { filename: f });

const { S88: M, S88Doc: Doc, S88Ops: O, S88Edits: E } = ctx;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const seen = () => JSON.stringify(M.song);
const level = (t, value, more) => Doc.dispatch([O.set(['tracks', t, 'level'], value)], { label: 'LEVEL', ...more });
const newTrack = () => Doc.dispatch(E.addTrack(M.song), { label: 'NEW TRACK' });
const look = () => Doc.look('RACK', () => { newTrack(); level(M.song.tracks.length - 1, 0.5); });
const fresh = () => { M.newSong(); Doc.load(M.song); level(0, 0.4); return { song: seen(), n: M.song.tracks.length, steps: Doc.history.length }; };

{
  const was = fresh();
  Doc.undo(); const before = seen(), redo = Doc.future.length;
  look();
  check(M.song.tracks.length === was.n + 1, 'a look is in the song');
  check(!Doc.canUndo() && Doc.undo() === null, 'and there is nothing to undo');
  check(JSON.stringify(Doc.own()) === before, 'the song to keep is without it');
  check(Doc.lookDone() === true && seen() === before, 'closed untouched, the song is as it was');
  check(Doc.history.length === 0 && Doc.future.length === redo, 'with the same steps of undo and redo');
  Doc.redo();
  check(seen() === was.song, 'and what was undone before can be done again');
}
{
  const was = fresh();
  look();
  level(was.n, 0.9, { history: false }); level(was.n, 0.5, { history: false });
  check(Doc.lookDone() && seen() === was.song, 'a try that leaves no step does not keep it');
}
{
  const was = fresh();
  look(); level(was.n, 0.7); level(was.n, 0.8);
  check(Doc.lookDone() === false && M.song.tracks[was.n].level === 0.8, 'changed, it stays');
  check(Doc.history.length === was.steps + 1, 'as one step');
  const now = seen(); Doc.undo();
  check(seen() === was.song, 'and one undo takes it away');
  Doc.redo();
  check(seen() === now, 'and redo brings it back');
}
{
  const was = fresh();
  look(); level(was.n, 0.7); Doc.undo();
  check(M.song.tracks.length === was.n + 1 && !Doc.canUndo(), 'a change undone in the room: the room keeps its track, and it is a look again');
  Doc.redo(); Doc.undo();
  check(Doc.lookDone() && seen() === was.song && !Doc.canRedo(), 'closed, it goes, and there is nothing of it to redo');
}
{
  const was = fresh();
  look(); level(1, 0.3);
  check(Doc.lookDone() && M.song.tracks.length === was.n && M.song.tracks[1].level === 0.3, 'a change of another track stays, and does not keep the look');
  Doc.undo();
  check(seen() === was.song, 'and is undone as before');
}
{
  const was = fresh();
  look(); const from = Doc.history.length;
  level(was.n, 0.7); level(was.n, 0.8, { label: 'B' }); Doc.collapse(from, 'RUN'); Doc.undo();
  check(M.song.tracks.length === was.n + 1, 'a run of commands made one step leaves the look out of it');
  const hand = Doc.provisional(); level(was.n, 0.2); hand.cancel();
  check(Doc.lookDone() && seen() === was.song, 'and a gesture cancelled is no change');
}
{
  const was = fresh();
  try { Doc.look('RACK', () => { newTrack(); throw new Error('no'); }); } catch { /* it did not open */ }
  check(seen() === was.song, 'what did not open leaves nothing');
  look(); look();
  check(M.song.tracks.length === was.n + 1, 'one look at a time');
  const back = Doc.checkpoint(); Doc.load(M.song); back();
  check(Doc.lookDone() && seen() === was.song, 'and a song heard meanwhile does not end it');
}
{
  const was = fresh();
  look();
  check(Doc.looked() && Doc.keep() && !Doc.looked(), 'used, it is kept as it is');
  Doc.undo();
  check(M.song.tracks.length === was.n + 1 && Doc.looked(), 'and undone while it is open, it is a look again');
  Doc.keep(); level(was.n, 0.7); Doc.undo();
  check(!Doc.lookDone() && Doc.history.length === was.steps + 1, 'a change undone after that leaves it used, as one step');
  Doc.undo();
  check(seen() === was.song, 'and one undo takes it away');
}
// ---- a turn while something is recorded (Doc.gather)
const heard = (t, value) => Doc.dispatch([O.set(['tracks', t, 'pan'], value)], { label: 'RECORDED', source: 'engine' });
{
  const was = fresh(), mark = Doc.mark();
  level(0, 0.5); heard(0, 5); level(0, 0.6); heard(0, 6); level(0, 0.7); Doc.gather(mark);
  check(Doc.history.length === was.steps + 3, 'a turn is one step, and what was recorded under it keeps its own');
  Doc.undo(); check(M.song.tracks[0].level === 0.4 && M.song.tracks[0].pan === 6, 'the turn goes back first');
  Doc.undo(); Doc.undo(); check(seen() === was.song, 'and then what was recorded');
  Doc.redo(); Doc.redo(); Doc.redo(); check(M.song.tracks[0].level === 0.7 && M.song.tracks[0].pan === 6, 'and all of it can be done again');
}
{
  const was = fresh();
  level(0, 0.5, { merge: 'turn' }); heard(0, 5); level(0, 0.6, { merge: 'turn' });
  check(Doc.history.length === was.steps + 2, 'steps that are one by their merge word are one with something recorded between them');
  Doc.undo(); check(M.song.tracks[0].level === 0.4 && M.song.tracks[0].pan === 5, 'and it is not taken with them');
}
{
  const was = fresh(), mark = Doc.mark();
  newTrack(); heard(was.n, 5); level(was.n, 0.7); const end = seen(); Doc.gather(mark);
  check(seen() === end && Doc.history.length === was.steps + 3, 'what was recorded on what the hand made stays after it');
  Doc.undo(); Doc.undo(); Doc.undo(); check(seen() === was.song, 'and all goes back in order');
}
{
  const was = fresh();
  look(); const mark = Doc.mark();
  level(was.n, 0.6); heard(was.n, 5); level(was.n, 0.7); Doc.gather(mark);
  check(!Doc.lookDone() && Doc.history.length === was.steps + 1, 'a turn and a recording in what is looked at keep it, as one step');
  Doc.undo(); check(seen() === was.song, 'which one undo takes away');
}
{
  fresh(); level(0, 0.5); const mark = Doc.mark(), steps = Doc.history.length;
  Doc.undo(); level(1, 0.5); Doc.gather(mark);
  check(Doc.history.length === steps, 'a turn whose beginning was undone takes no older step into it');
}
if (failures) { console.error(`${failures} failed`); process.exit(1); }
