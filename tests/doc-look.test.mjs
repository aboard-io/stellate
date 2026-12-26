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
  ['a change in place', () => { M.song.tracks[1].level = 0.3; }],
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
  // (a small song, with no kits: the store looks all through it for changes made in place)
  let start = O.clone(M.song);
  const more = () => { const kit = start.tracks.findIndex(t => t.mode === 3); return kit < 0 && start.tracks.length > 4 ? 4 : kit; };
  while (more() >= 0) start = O.applyAll(start, E.removeTrack(start, more()));
  Doc.load(start); level(0, 0.4);
  peer = O.clone(M.song);
  /** the songs before each step, and after each step undone. (The first step is not undone) */
  let undo = [{ song: M.song, key: null }], redo = [], own = O.clone(M.song), room = false, closing = null, done = [];
  const fail = why => { console.error(`FAIL seed ${seed}: ${why}\n  ${done.slice(-14).join(' > ')}`); ++failures; return false; };
  const touched = () => { closing = null; };
  /** COMMAND, a step in the song as it is seen */
  const step = (command, key = null) => {
    const wasLook = Doc.looked(), top = undo.at(-1), h = Doc.history.length;
    if (command() === false) return;
    if (wasLook && top) top.key = null;
    if (!(key && !wasLook && top?.key === key)) undo.push({ song: own, key });
    else if (Doc.history.length !== h) return void fail('a drag made two steps');
    own = O.clone(M.song); redo = []; touched();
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
    remove: () => { if (M.song.tracks.length > 3) step(() => Doc.dispatch(E.removeTrack(M.song, track()), { label: 'REMOVE' })); },
    inPlace: () => step(() => { M.song.tracks[track()].level = n(1000) / 1000; return Doc.sync(); }),
    recorded: () => step(() => { ++hands; const s = O.clone(M.song); s.tracks[track()].pan = n(60); return Doc.engineSong(s, 'RECORDED'); }),
    tried: () => { const t = track(), v = M.song.tracks[t].level; level(t, 0.123, { history: false }); level(t, v, { history: false }); },
    plays: () => { const t = n(3); Doc.fromEngine([O.set(['tracks', t, 'cur'], n(M.song.tracks[t].patterns.length))]); touched(); },
    remote: () => { const bpm = 60 + n(100); Doc.dispatch([O.set(['bpm'], bpm)], { source: 'remote', history: false }); peer.bpm = bpm; others = true; touched(); if (Doc.own().bpm !== bpm) fail('what somebody else did is lost'); },
    undo: () => { if (undo.length < 2) return; const did = Doc.undo(), x = undo.pop(); touched(); if (refused(did)) return; redo.push({ song: own, key: x.key }); own = x.song; },
    redo: () => { const x = redo.pop(); if (!x) return; touched(); if (refused(Doc.redo())) return; undo.push({ song: own, key: x.key }); own = x.song; },
    look: () => { if (Doc.looked()) does.close(); if (room) Doc.lookDone(); closing = has() ? null : all3(); look(); room = true; },
    close: () => { if (!room) return; const was = Doc.looked(); if (Doc.lookDone() !== was) fail('closing says the wrong thing'); room = false; if (closing && was && all3() !== closing) fail('closed untouched, it is not as it was'); closing = null; },
    use: () => { if (!Doc.looked()) return; undo.at(-1).key = null; undo.push({ song: own, key: null }); Doc.keep(); own = O.clone(M.song); redo = []; touched(); },
    open: () => { const s = other(); undo.push({ song: own, key: null }); room = false; Doc.dispatch([O.set([], O.clone(s))], { label: 'OPEN' }); own = s; redo = []; touched(); },
    borrow: () => {
      const back = Doc.checkpoint(), mine = peer; peer = null;
      if (has() && !same(M.song, own)) fail('a look was borrowed with the song');
      if (r() < 0.5) Doc.load(O.clone(M.song)); level(0, n(9) / 10); if (r() < 0.5) Doc.undo();
      peer = mine; back(); touched();
    },
    hand: () => {
      const was = all3(), looked = Doc.looked(), hand = Doc.provisional();
      for (let i = n(4); i > 0; --i) level(track(), n(1000) / 1000);
      hand.cancel();
      if (Doc.looked() !== looked) fail('a gesture cancelled changed the look');
      if (looked ? JSON.stringify(Doc.future) !== JSON.stringify(JSON.parse(was)[2]) : !O.equal(JSON.parse(was)[0], M.song)) fail('a gesture cancelled left something');
      const top = undo.at(-1); if (top) top.key = null; // (it is the end of a drag)
      touched();
    },
    run: () => {
      const from = Doc.history.length, before = own, count = n(4), wasLook = Doc.looked();
      Doc.begin(); for (let i = 0; i < count; ++i) level(track(), n(1000) / 1000); Doc.end();
      if (!count) return;
      Doc.collapse(from, 'RUN'); if (wasLook) undo.at(-1).key = null;
      undo.push({ song: before, key: null }); own = O.clone(M.song); redo = []; touched();
    },
  };
  const names = Object.keys(does);
  for (let i = 0; i < steps; ++i) {
    const name = r() < 0.25 ? pick(['look', 'close', 'undo', 'redo']) : pick(names), bad = failures;
    done.push(name);
    try { does[name](); } catch (e) { return fail(name + ' threw ' + e.stack); }
    if (failures > bad) return false;
    if (over) return true;
    if (!same(Doc.own(), own)) return fail(name + ': the song is not the one expected');
    if (Doc.history.length !== Math.min(undo.length, 200) || Doc.future.length !== redo.length) return fail(`${name}: ${Doc.history.length} steps back and ${Doc.future.length} forward, not ${undo.length} and ${redo.length}`);
    if (!Doc.shadowEquals()) return fail(name + ': the store has lost sight of the song');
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
    'os/app/jam.js', 'os/app/note-files.js', 'os/app/render.js', 'os/app/shell.js', 'os/app/dj.js', 'os/app/band.js'];
  const bad = where.flatMap(f => readFileSync(new URL(f, ui), 'utf8').split('\n')
    .map((line, i) => outs.test(line) || (/snapshot|createSong|KeptSong\.put/.test(line) && /M\.song\b/.test(line)) ? `${f}:${i + 1}` : '').filter(Boolean));
  check(!bad.length, 'no way out takes M.song by itself ' + bad.join(' '));
}
if (failures) { console.error(`${failures} failed`); process.exit(1); }
