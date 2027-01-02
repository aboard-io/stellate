// What a room takes only to open (Doc.look, ui/os/doc/store.js): in the song while it is open, gone when it is closed
// untouched, and one step of undo with the first command that writes the song. By cases, and then by a great many commands
// in no order, beside a plain model of what must be there.
//   node tests/doc-look.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ui = new URL('../ui/', import.meta.url);
const all = JSON.parse(readFileSync(new URL('os/packages.json', ui), 'utf8')).packages;
const files = n => { const p = all.find(q => q.name === n); return p.files.map(f => p.dir === '..' ? f : `os/${p.dir}/${f}`); };
const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, performance, TextEncoder, TextDecoder, atob, btoa };
ctx.window = ctx.globalThis = ctx;
ctx.__S88_APP__ = { backend: { addEventListener() {}, emitEvent() {} } };
vm.createContext(ctx);
const wanted = [...files('engine').filter(f => f !== 'web-backend.js'), 'os/host/host.js', ...files('music'), ...files('doc')];
for (const f of wanted) vm.runInContext(readFileSync(new URL(f, ui), 'utf8'), ctx, { filename: f });

const { S88: M, S88Doc: Doc, S88Ops: O, S88Edits: E } = ctx;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const seen = () => JSON.stringify(M.song);
const level = (t, value, more) => Doc.dispatch([O.set(['tracks', t, 'level'], value)], { label: 'LEVEL', ...more });
const newTrack = () => Doc.dispatch(E.addTrack(M.song), { label: 'NEW TRACK' });
const isRack = t => t.name === 'RACK';
const has = () => M.song.tracks.some(isRack);
const takeRack = () => {
  newTrack();
  const t = M.song.tracks.length - 1;
  Doc.dispatch([O.set(['tracks', t, 'name'], 'RACK')], { label: 'NAME' });
  level(t, 0.5);
};
const look = () => Doc.look('RACK', takeRack, has);
const fresh = () => { M.newSong(); Doc.load(M.song); level(0, 0.4); return { song: seen(), n: M.song.tracks.length, steps: Doc.history.length }; };
const all3 = () => JSON.stringify([M.song, Doc.history, Doc.future]);

{
  const was = fresh();
  newTrack(); level(was.n, 0.9); Doc.undo(); Doc.undo(); Doc.undo();
  const before = all3(), song = seen();
  look();
  check(M.song.tracks.length === was.n + 1 && Doc.looked(), 'a look is in the song');
  check(JSON.stringify(Doc.own()) === song, 'the song to keep is without it');
  check(Doc.lookDone() === true && all3() === before, 'closed untouched, the song, the undo and the redo are as they were');
  Doc.redo();
  check(seen() === was.song, 'and what was undone before can be done again');
  Doc.redo(); Doc.redo();
  check(M.song.tracks[was.n].level === 0.9, 'also a track that was where the look had one');
}
{
  const was = fresh();
  look();
  level(was.n, 0.9, { history: false }); level(was.n, 0.5, { history: false });
  check(Doc.lookDone() && seen() === was.song, 'a try that is put back does not keep it');
  look(); level(1, 0.9, { history: false });
  check(!Doc.lookDone() && M.song.tracks[1].level === 0.9 && has(), 'one that is not put back does: nothing is lost');
}
{
  const was = fresh();
  look(); level(was.n, 0.7);
  check(!Doc.looked() && Doc.history.length === was.steps + 1, 'changed, it is kept, with that change, as one step');
  level(was.n, 0.8);
  check(Doc.lookDone() === false && M.song.tracks[was.n].level === 0.8, 'and it stays when the room is closed');
  const now = seen(); Doc.undo(); Doc.undo();
  check(seen() === was.song, 'and undo takes it away');
  Doc.redo(); Doc.redo();
  check(seen() === now, 'and redo brings it back');
}
{
  const was = fresh();
  look(); level(was.n, 0.7); Doc.undo();
  check(Doc.looked() && M.song.tracks[was.n].level === 0.5, 'a change undone in the room: it is a look again');
  Doc.redo();
  check(!Doc.looked() && M.song.tracks.length === was.n + 1 && M.song.tracks[was.n].level === 0.7, 'and done again, it is kept, once');
  Doc.undo();
  check(Doc.lookDone() && seen() === was.song && Doc.canRedo(), 'closed, it goes');
}
for (const [what, write] of [
  ['another track', () => level(1, 0.3)],
  ['a lane', () => Doc.dispatch([O.set(['automation'], [])], { label: 'LANES' }) || level(1, 0.3)],
  ['a note recorded', () => { const s = O.clone(M.song); s.tracks[1].level = 0.3; Doc.engineSong(s, 'RECORDED'); }],
  ['a song put there', () => { M.song = O.apply(M.song, O.set(['tracks', 1, 'level'], 0.3)); }],
]) {
  const was = fresh();
  look(); write();
  check(!Doc.lookDone() && has(), `a command that writes ${what} keeps it`);
  Doc.undo();
  check(seen() === was.song, 'and is one step with it');
}
{
  const was = fresh();
  look(); const from = Doc.history.length;
  level(was.n, 0.7); level(was.n, 0.8, { label: 'B' }); Doc.collapse(from, 'RUN'); Doc.undo();
  check(Doc.looked(), 'a run of commands made one step has the look in it');
  const hand = Doc.provisional(); level(was.n, 0.2); hand.cancel();
  check(Doc.lookDone() && seen() === was.song, 'and a gesture cancelled is no change');
}
{
  const was = fresh();
  try { Doc.look('RACK', () => { newTrack(); throw new Error('no'); }, has); } catch { /* it did not open */ }
  check(seen() === was.song, 'what did not open leaves nothing');
  look(); look();
  check(M.song.tracks.length === was.n + 1, 'one look at a time');
  const back = Doc.checkpoint();
  check(seen() === was.song, 'a song that is borrowed has no look in it');
  Doc.load(M.song); level(0, 0.9); back();
  check(Doc.looked() && Doc.lookDone() && seen() === was.song, 'given back, the room looks again');
}
{
  const was = fresh();
  const other = O.clone(M.song); other.name = 'B';
  Doc.dispatch([O.set([], other)], { label: 'OPEN' }); Doc.undo();
  look(); Doc.redo();
  check(M.song.name === 'B' && Doc.looked(), 'a song opened again under a look: the look is at that one');
  Doc.lookDone(); Doc.undo();
  check(seen() === was.song, 'and undo brings the first one back');
  look(); Doc.dispatch([O.set([], O.clone(other))], { label: 'OPEN' });
  check(!has() && !Doc.lookDone(), 'a song opened over a look ends it');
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
{
  fresh();
  const chosen = { track: 2 }; let engine = 2;
  Doc.here = () => { const { track } = chosen; return () => { chosen.track = track; engine = track; }; };
  look(); chosen.track = engine = M.song.tracks.length - 1;
  Doc.lookDone();
  check(chosen.track === 2 && engine === 2, 'what was chosen is chosen again');
  look(); chosen.track = 3; Doc.undo();
  check(chosen.track === 3, 'an undo in the room leaves what is chosen there');
  Doc.lookDone(); Doc.here = null;
}
{
  // (the song playing by itself, and somebody else at it)
  fresh();
  look();
  const cur = M.song.tracks[0].patterns.length - 1, bpm = M.song.bpm + 7;
  Doc.fromEngine([O.set(['tracks', 0, 'cur'], cur)]);
  check(Doc.looked() && Doc.own().tracks[0].cur === cur, 'a pattern that plays keeps no look, and is not lost with it');
  Doc.dispatch([O.set(['tracks', 0, 'cur'], 0), O.set(['curScene'], 1)], { label: 'SCENE' });
  check(Doc.looked() && Doc.own().curScene === 1 && Doc.own().tracks[0].cur === 0, 'nor does Play, which takes a scene in hand');
  Doc.dispatch(E.addTrack(Doc.own()), { source: 'remote', history: false });
  Doc.dispatch([O.set(['bpm'], bpm)], { source: 'remote', history: false });
  check(Doc.looked() && isRack(M.song.tracks.at(-1)) && Doc.own().bpm === bpm, 'nor does what somebody else does');
  const { song: at, look: seenAt } = Doc.standing();
  Doc.lookDone();
  check(!has() && M.song.bpm === bpm && Doc.standing().look !== seenAt && Doc.standing().song === at, 'and that stays');
  M.newSong(); Doc.load(M.song);
  check(Doc.standing().song !== at, 'the engine can be told one document from another');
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
  check(!Doc.lookDone() && Doc.history.length === was.steps + 3, 'a turn and a recording in what is looked at keep it: what is recorded there cannot go before it');
  Doc.undo(); Doc.undo(); Doc.undo(); check(seen() === was.song, 'and all goes back in order');
}
{
  fresh(); level(0, 0.5); const mark = Doc.mark(), steps = Doc.history.length;
  Doc.undo(); level(1, 0.5); Doc.gather(mark);
  check(Doc.history.length === steps, 'a turn whose beginning was undone takes no older step into it');
}

// ---- a gesture whose beginning is gone
{
  // (some edits, a drag, and undo past where the drag began while it is still held)
  const was = fresh();
  level(0, 0.5); level(1, 0.6);
  const hand = Doc.provisional();
  level(2, 0.7); Doc.undo(); Doc.undo();
  const at = seen();
  hand.cancel();
  check(seen() === at && Doc.history.length === was.steps + 1 && Doc.future.length === 2, 'a drag cancelled after undo went past its beginning takes nothing back');
  const next = Doc.provisional(); level(1, 0.9); Doc.undo(); Doc.undo(); level(2, 0.1); next.cancel();
  check(M.song.tracks[2].level === 0.1 && Doc.history.length === was.steps + 1, 'nor what was done after that');
}
{
  const was = fresh();
  level(1, 0.6); Doc.undo();
  const before = all3(), hand = Doc.provisional();
  level(2, 0.7); Doc.undo(); hand.cancel();
  check(all3() === before && Doc.history.length === was.steps, 'a drag that was undone itself, and is cancelled then, leaves undo and redo as before it');
}
{
  // (a history that is full)
  fresh();
  for (let i = 0; i < 260; ++i) level(1, i / 1000);
  check(Doc.history.length === 200, 'the oldest steps are let go of');
  const mark = Doc.mark();
  Doc.undo(); Doc.undo();
  for (let i = 0; i < 9; ++i) level(2, i / 1000);
  Doc.gather(mark);
  check(Doc.history.length === 200, 'a turn with its beginning undone does not make a full history one step');
  const next = Doc.mark();
  for (let i = 0; i < 250; ++i) level(2, i / 500);
  Doc.gather(next);
  check(Doc.history.length === 1, 'and one longer than the history itself is one step');
  const hand = Doc.provisional(); level(0, 0.9); Doc.undo(); Doc.undo(); hand.cancel();
  check(Doc.history.length === 0 && Doc.future.length === 2, 'cancelled at the very beginning, it takes nothing either');
}
{
  fresh(); const mark = Doc.mark();
  level(1, 0.5); const other = O.clone(M.song); other.name = 'B';
  Doc.dispatch([O.set([], other)], { label: 'OPEN' }); level(1, 0.6);
  const steps = Doc.history.length; Doc.gather(mark);
  check(Doc.history.length === steps, 'a song opened while something is held is no part of the turn');
}

// ---- what is only tried: a stage held in, a knob on its way
{
  const was = fresh(), stage = (t, v) => level(t, v, { history: false, trial: true });
  look(); stage(was.n, 0.9);
  check(JSON.stringify(Doc.own()) === was.song && M.song.tracks[was.n].level === 0.9, 'what is tried in a look is in nothing that is saved');
  Doc.dispatch([O.set(['bpm'], 77)], { source: 'remote', history: false });
  check(Doc.looked() && Doc.own().bpm === 77 && M.song.tracks[was.n].level === 0.9, 'what somebody else does goes under it, and keeps no look');
  Doc.undo(); Doc.redo();
  check(Doc.looked() && !Doc.canRedo() && M.song.tracks[was.n].level === 0.9, 'undo and redo too');
  Doc.tried();
  check(M.song.tracks[was.n].level === 0.5 && Doc.looked(), 'let go, it is as it was');
  stage(was.n, 0.9);
  check(Doc.lookDone() && !has(), 'and closed with it held, all of it goes');
  check(!Doc.tried() && Doc.knows(), 'with nothing left to let go of');
}
{
  const was = fresh(), stage = (t, v) => level(t, v, { history: false, trial: true });
  let told = 0; const f = (_, ops, __, more) => { told += (more?.others || ops).length; }; Doc.listeners.push(f);
  stage(1, 0.9);
  check(JSON.stringify(Doc.own()) === was.song && !told, 'without a look it is not saved either, nor told');
  level(1, 0.7, { label: 'A' }); level(2, 0.8);
  check(told === 2 && Doc.history.length === was.steps + 2, 'what is written meanwhile is');
  stage(2, 0.1); Doc.undo();
  check(M.song.tracks[2].level === 0.1 && Doc.own().tracks[2].level === JSON.parse(was.song).tracks[2].level, 'undone under what is tried');
  Doc.tried(); Doc.undo();
  check(seen() === was.song, 'undo has none of it');
  Doc.listeners.splice(Doc.listeners.indexOf(f), 1);
}

{
  const was = fresh(), stage = (t, v) => level(t, v, { history: false, trial: true });
  const other = O.clone(M.song); other.name = 'OTHER'; other.bpm = 99;
  Doc.dispatch([O.set([], other)], { label: 'OPEN' });
  stage(1, 0.9); Doc.undo();
  check(seen() === was.song && !Doc.tried(), 'another song by undo has nothing of what was tried on the last one');
  Doc.redo(); stage(1, 0.9); Doc.redo(); Doc.load(O.clone(other));
  check(M.song.tracks[1].level === other.tracks[1].level && !Doc.trying(), 'nor has one that is loaded');
}
{
  // (a command that reads the track, and writes all of it again, as an edit of a rack does its design)
  const was = fresh(), stage = (t, v) => level(t, v, { history: false, trial: true });
  const pan = () => Doc.dispatch([O.set(['tracks', 1], { ...O.clone(M.song.tracks[1]), pan: 20 })], { label: 'PAN' });
  const own = JSON.parse(was.song).tracks[1].level;
  stage(1, 0.9); Doc.beneath(pan);
  check(M.song.tracks[1].level === 0.9 && Doc.own().tracks[1].level === own && Doc.own().tracks[1].pan === 20, 'a command is worked out without what is tried, which goes on');
  Doc.tried(); Doc.undo();
  check(seen() === was.song, 'and its undo has none of it');
  stage(1, 0.9);
  await Doc.beneath(async () => { await null; pan(); });
  check(M.song.tracks[1].level === 0.9 && Doc.own().tracks[1].level === own, 'also one that has to wait for something');
  Doc.tried(); Doc.undo(); stage(1, 0.9);
  const wait = Doc.beneath(async () => { await null; pan(); });
  check(Doc.tried(), 'let go meanwhile');
  await wait;
  check(M.song.tracks[1].level === own && !Doc.trying() && Doc.knows(), 'it does not come back');
}

// ---- the same room, however often it takes its look; and a rack that the song has elsewhere
{
  const was = fresh();
  look(); const mine = Doc.room();
  Doc.dispatch([O.set(['bpm'], 91)], { source: 'remote', history: false });
  check(Doc.looked() && Doc.lookDone(mine) && !has(), 'a room that closes late takes with it the look that it took again');
  look(); const old = Doc.room(); look();
  check(!Doc.lookDone(old) && Doc.looked(), 'but not that of the next room');
  Doc.lookDone();
  const other = O.clone(M.song); other.tracks[1].name = 'RACK';
  Doc.dispatch([O.set([], other)], { label: 'OPEN' }); Doc.undo();
  look(); Doc.redo();
  check(M.song.tracks.filter(isRack).length === 1 && !Doc.looked(), 'a song that has the rack elsewhere gets no second one');
  Doc.undo();
  check(Doc.looked() && Doc.lookDone() && M.song.tracks.length === was.n, 'and without it the room looks again');
}

// ---- a song that is borrowed, while others play along
{
  const was = fresh();
  Doc.dispatch([O.set([], O.clone(M.song))], { label: 'OPEN' });
  Doc.dispatch([O.set(['tracks', 1, 'pan'], 33)], { source: 'remote', history: false });
  const back = Doc.checkpoint(), other = O.clone(M.song); other.name = 'HEARD';
  let told = 0; const f = (_, ops, __, more) => { told += (more?.others || ops).length; }; Doc.listeners.push(f);
  Doc.load(other); level(0, 0.9);
  Doc.dispatch([O.set(['tracks', 2, 'pan'], 44)], { source: 'remote', history: false });
  check(M.song.tracks[2].pan !== 44, 'what they do is not done to the song that is heard');
  back();
  Doc.listeners.splice(Doc.listeners.indexOf(f), 1);
  check(M.song.tracks[2].pan === 44 && M.song.tracks[0].level === 0.4 && told === 1, 'but to their own, which is back, and they are told of none of it');
  // As in core-sound-loads, a refused undo stays available. A checkpoint
  // must restore the shared flag as well as the song and history.
  const steps = Doc.history.length, top = Doc.history.at(-1), before = all3();
  check(Doc.undo() === null && was.steps && steps === was.steps + 1 &&
    Doc.history.at(-1) === top && all3() === before &&
    M.song.tracks[1].pan === 33 && M.song.tracks[2].pan === 44,
    'undo keeps the conflicting step and both players’ edits');
}

// ---- a great many commands in no order. The model is a song without the look, and a stack of such songs on either side
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
// (which pattern plays, and the tempo that only somebody else sets, are no steps: they are looked at by themselves)
const plain = song => { const s = O.clone(song); s.bpm = 0; s.tracks.forEach(t => { t.cur = 0; }); return s; };
const same = (a, b) => O.equal(plain(a), plain(b));
let peer = null;
Doc.listeners.push((why, ops, _, more) => {
  if (!peer || why === 'remote') return;
  if (why === 'load') peer = O.clone(M.song);
  else peer = O.applyAll(peer, O.clone(more?.others || ops));
});
function walk(seed, steps) {
  const r = random(seed), n = k => Math.floor(r() * k), pick = list => list[n(list.length)];
  M.newSong();
  // (a small song, with no kits)
  let start = O.clone(M.song);
  const more = () => { const kit = start.tracks.findIndex(t => t.mode === 3); return kit < 0 && start.tracks.length > 4 ? 4 : kit; };
  while (more() >= 0) start = O.applyAll(start, E.removeTrack(start, more()));
  Doc.load(start); level(0, 0.4);
  const full = seed % 3 === 0;
  const before = [M.song];
  if (full) for (let i = 0; i < 195; ++i) { before.push(O.clone(M.song)); level(0, i / 1000); }
  peer = O.clone(M.song);
  /** the songs before each step, and after each step undone. (The first step is not undone) */
  let id = 0;
  let undo = Array.from(Doc.history, (_, i) => ({ song: before[i], key: null, id: ++id })), redo = [], own = O.clone(M.song), room = false, closing = null, done = [];
  const fail = why => { console.error(`FAIL seed ${seed}: ${why}\n  ${done.slice(-14).join(' > ')}`); ++failures; return false; };
  const touched = () => { closing = null; };
  // (what is being tried: a level that nothing else has, on a track, and what is there without it)
  const TRIED = 0.98765;
  let trying = false;
  const real = () => {
    const s = O.clone(M.song);
    if (trying) s.tracks.forEach((q, i) => { if (q.level === TRIED) q.level = own.tracks[i]?.level ?? 0.5; });
    return s;
  };
  /** the oldest steps are let go of, but for as long as a hand holds something */
  const letGo = new Set(), trims = () => { while (undo.length > 200) letGo.add(undo.shift().id); };
  /** COMMAND, a step in the song as it is seen */
  const step = (command, key = null) => {
    const wasLook = Doc.looked(), top = undo.at(-1), h = Doc.history.length, was = M.song, ahead = Doc.future.length;
    if (command() === false) return;
    // (what leaves the song as it is is no step, and takes nothing that was undone away)
    if (Doc.history.length === h && O.equal(was, M.song) && Doc.future.length === ahead) return;
    if (wasLook && top) top.key = null;
    if (!(key && !wasLook && top?.key === key)) undo.push({ song: own, key, id: ++id });
    else if (Doc.history.length !== h) return void fail('a drag made two steps');
    own = real(); redo = []; touched();
  };
  // (a whole song that somebody else has changed since is not undone over what they did. The walk ends there: the steps
  // before it are of another song)
  let others = false, over = false, hands = 0;
  const refused = did => (over = did === null && others);
  const track = () => n(M.song.tracks.length);
  const other = () => { const s = O.clone(Doc.own()); s.name = 'SONG ' + n(99); s.tracks[0].level = n(9) / 10; if (r() < 0.5 && s.tracks.length > 3) return O.applyAll(s, E.removeTrack(s, 1)); return s; };
  const rackAt = () => M.song.tracks.findIndex(isRack);
  const does = {
    level: () => { const t = track(), v = n(1000) / 1000; step(() => level(t, v)); },
    // (one drag to a hand: what it does after a recording is told by the cases above)
    drag: () => { const t = n(2), v = n(1000) / 1000, key = `drag ${t} ${hands}`; step(() => level(t, v, { merge: key }), key); },
    rack: () => { const t = rackAt(); if (t >= 0) step(() => level(t, n(1000) / 1000)); },
    add: () => { if (M.song.tracks.length < 9) step(newTrack); },
    remove: () => { does.letgo(); if (M.song.tracks.length > 3) step(() => Doc.dispatch(E.removeTrack(M.song, track()), { label: 'REMOVE' })); },
    putThere: () => step(() => { M.song = O.apply(M.song, O.set(['tracks', track(), 'level'], n(1000) / 1000)); return Doc.sync(); }),
    recorded: () => step(() => { ++hands; const s = O.clone(M.song); s.tracks[track()].pan = n(60); return Doc.engineSong(s, 'RECORDED'); }),
    tried: () => { if (trying) return; const t = track(), v = M.song.tracks[t].level; level(t, 0.123, { history: false }); level(t, v, { history: false }); },
    plays: () => { const t = n(3); Doc.fromEngine([O.set(['tracks', t, 'cur'], n(M.song.tracks[t].patterns.length))]); touched(); },
    remote: () => { const bpm = 60 + n(100); Doc.dispatch([O.set(['bpm'], bpm)], { source: 'remote', history: false }); peer.bpm = bpm; others = true; touched(); if (Doc.own().bpm !== bpm) fail('what somebody else did is lost'); },
    undo: () => { if (undo.length < 2) return; const did = Doc.undo(), x = undo.pop(); touched(); if (refused(did)) return; redo.push({ ...x, song: own }); own = x.song; },
    redo: () => { const x = redo.pop(); if (!x) return; touched(); if (refused(Doc.redo())) return; undo.push({ ...x, song: own }); own = x.song; },
    look: () => { if (Doc.looked()) does.close(); if (room) Doc.lookDone(); closing = has() || trying ? null : all3(); look(); room = true; },
    close: () => { if (!room) return; const was = Doc.looked(); if (Doc.lookDone() !== was) fail('closing says the wrong thing'); room = false; if (closing && was && all3() !== closing) fail('closed untouched, it is not as it was'); closing = null; },
    use: () => { if (!Doc.looked()) return; undo.at(-1).key = null; undo.push({ song: own, key: null, id: ++id }); Doc.keep(); own = real(); redo = []; touched(); },
    open: () => {
      const s = other();
      if (!Doc.load(O.clone(s), { undoable: true })) { fail('Open was refused'); return; }
      undo.push({ song: own, key: null, id: ++id });
      room = false; own = s; redo = []; touched();
    },
    borrow: () => {
      const back = Doc.checkpoint(); trying = false;
      if (has() && !same(M.song, own)) fail('a look was borrowed with the song');
      if (r() < 0.5) Doc.load(O.clone(M.song)); level(0, n(9) / 10); if (r() < 0.5) Doc.undo();
      const bpm = r() < 0.5 ? 60 + n(100) : 0;
      if (bpm) { Doc.dispatch([O.set(['bpm'], bpm)], { source: 'remote', history: false }); others = true; }
      if (r() < 0.3) Doc.look('RACK', takeRack, has), room = true;
      back(); touched();
      if (bpm) { peer.bpm = bpm; if (Doc.own().bpm !== bpm) fail('what somebody else did to a song put by is lost'); }
    },
    hold: () => { if (trying) return void does.letgo(); const t = track(); if (M.song.tracks[t].level === TRIED) return; level(t, TRIED, { history: false, trial: true }); trying = true; touched(); },
    letgo: () => { if (!trying) return; Doc.tried(); trying = false; touched(); if (M.song.tracks.some(q => q.level === TRIED)) fail('what was tried is still there'); },
    // a hand that holds something, while undo and redo go on under it
    gesture: () => {
      const holds = r() < 0.6, mark = holds ? null : Doc.mark(), hand = holds && Doc.provisional(), after = undo.at(-1)?.id, was = redo.slice(), document = Doc.standing().song;
      if (undo.length) undo.at(-1).key = null;
      const trimmed = () => { if (!holds) trims(); };
      for (let i = 1 + n(6); i > 0 && !over; --i) {
        const k = r();
        if (k < 0.55) does.level(); else if (k < 0.85) does.undo(); else if (k < 0.95) does.redo(); else does.remote();
        trimmed();
      }
      if (over) return void (hand && hand.keep());
      // (another song has come, or gone, under the hand: then nothing is its own any more)
      const i = undo.findIndex(x => x.id === after), from = Doc.standing().song !== document ? -1 : i >= 0 ? i + 1 : after === undefined || letGo.has(after) ? 0 : -1;
      if (holds && r() < 0.7) {
        hand.cancel();
        if (from >= 0) { if (from < undo.length) own = undo[from].song; undo.length = from; redo = was; }
      } else {
        if (holds) { hand.keep(); trims(); } else Doc.gather(mark);
        if (!holds && from >= 0 && undo.length - from > 1) undo.splice(from, undo.length, { ...undo[from], key: null, id: ++id });
      }
      if (undo.length) undo.at(-1).key = null;
      touched();
    },
    hand: () => {
      const was = all3(), looked = Doc.looked(), hand = Doc.provisional();
      for (let i = n(4); i > 0; --i) level(track(), n(1000) / 1000);
      hand.cancel();
      if (Doc.looked() !== looked) fail('a gesture cancelled changed the look');
      if (looked ? JSON.stringify(Doc.future) !== JSON.stringify(JSON.parse(was)[2]) : !trying && !O.equal(JSON.parse(was)[0], M.song)) fail('a gesture cancelled left something');
      const top = undo.at(-1); if (top) top.key = null; // (it is the end of a drag)
      touched();
    },
    run: () => {
      const from = Doc.history.length, before = own, count = n(4), wasLook = Doc.looked();
      Doc.begin(); for (let i = 0; i < count; ++i) level(track(), n(1000) / 1000); Doc.end();
      if (!count) return;
      Doc.collapse(from, 'RUN'); if (wasLook) undo.at(-1).key = null;
      undo.push({ song: before, key: null, id: ++id }); own = real(); redo = []; touched();
    },
  };
  const names = Object.keys(does);
  for (let i = 0; i < steps; ++i) {
    const name = r() < 0.25 ? pick(['look', 'close', 'undo', 'redo']) : pick(names), bad = failures;
    done.push(name);
    try { does[name](); } catch (e) { return fail(name + ' threw ' + e.stack); }
    if (failures > bad) return false;
    if (over) return true;
    trims();
    if (!same(Doc.own(), own)) return fail(name + ': the song is not the one expected');
    if (Doc.history.length !== undo.length || Doc.future.length !== redo.length) return fail(`${name}: ${Doc.history.length} steps back and ${Doc.future.length} forward, not ${undo.length} and ${redo.length}`);
    if (!Doc.knows()) return fail(name + ': the store has lost sight of the song');
    if (name === 'remove' && !has()) { does.close(); room = false; } // (the track of the rack taken away by hand)
    if (room && !has()) return fail(name + ': the room is open on nothing');
    if (!room && Doc.looked()) return fail(name + ': a look with no room');
    if (M.song.tracks.filter(isRack).length > 1) return fail(name + ': two racks');
    if (!same(peer, Doc.own())) return fail(name + ': somebody playing along has another song');
  }
  return true;
}
{
  const seeds = Number(process.env.SEEDS || 20), first = Number(process.env.SEED || 1);
  let good = 0;
  for (let i = 0; i < seeds; ++i) if (walk(first + i, 150)) ++good; else if (failures > 5) break;
  check(good === seeds, `${good} of ${seeds} walks of 150 commands`);
  peer = null;
}

// ---- every way out asks for the song without the look
{
  const outs = /(encodeSongUrl|songWithMedia|exportSong|exportAls|exportProject|exportAbl|fromSong|plan|rangeOf|moreLike)\((JSON\.(stringify|parse\(JSON\.stringify)\()?M\.song\b(?!\w)|M\.songJSON\(/;
  const where = ['daw-files.js', 'daw.js', 'daw-rows.js', 'export-page.js', 'room-export.js', 'os/core/lib.js',
    'os/app/jam.js', 'os/app/note-files.js', 'video-player.js', 'os/app/video-lab.js', 'os/app/shell.js', 'os/app/dj.js', 'os/app/band.js'];
  const bad = where.flatMap(f => readFileSync(new URL(f, ui), 'utf8').split('\n')
    .map((line, i) => outs.test(line) || (/snapshot|createSong|KeptSong\.put/.test(line) && /M\.song\b/.test(line)) ? `${f}:${i + 1}` : '').filter(Boolean));
  check(!bad.length, 'no way out takes M.song by itself ' + bad.join(' '));
}
if (failures) { console.error(`${failures} failed`); process.exit(1); }
