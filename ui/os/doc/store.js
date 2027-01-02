// STELLATE 88 song kernel: the store. M.song is the song (bridge.js sends it to the engine); every change to it goes
// through dispatch(ops): each op is checked against the schema, applied purely (M.song becomes a new object that
// shares what did not change), and the inverse ops go on the undo stack. Undo and redo apply those ops: there are no
// snapshots. Edits the engine makes (recorded notes, slices to a kit, host automation, the pattern a track plays) come
// in as ops too (from the engine: no undo step unless they are a person's, like recorded notes). Defines window.S88Doc.
//
// A song is never written in, not even here. So a song kept (a checkpoint, what is only tried, a look, the song the engine
// was sent) is that song itself and no copy of it, an op shares its value with the songs before and after it, and two
// songs are compared by walking only where they are not the same object. The tests freeze every song that leaves the store
// (window.S88_FROZEN), so a write in one throws there.
(function () {
'use strict';
const M = window.S88, O = window.S88Ops, S = window.S88Schema;
const Doc = window.S88Doc = /** @type {S88DocApi} */ ({});
const LIMIT = 200;
let aside = 0; // (something is done to the song only to see what comes of it: Doc.apart)
/** the song as the store last left it: M.song is another one only when somebody has put it there (Doc.sync)
 * @type {Song | null} */ let known = null;
/** all the way down, as far as it is not frozen already @param {unknown} x */
const freeze = x => {
  if (!x || typeof x !== 'object' || Object.isFrozen(x)) return;
  Object.freeze(x);
  for (const k of Object.keys(x)) freeze(Reflect.get(x, k));
};
const regionLists = new WeakSet();
/** SONG is the song now @param {Song} song */
const put = song => {
  // History holds the very same map as the document. Protect it in release
  // builds too. Row edits replace a single row and share all the others.
  for (const track of song.tracks) {
    // Lab validation can reuse only immutable knob arrays.
    for (const slot of track.inserts || []) {
      if (slot && Object.hasOwn(M.LABS, slot.type)) freeze(slot.p);
    }
    const rows=track.patch?.sampler?.regions;
    if (Array.isArray(rows) && !regionLists.has(rows)) {
      for (const r of rows) freeze(r);
      Object.freeze(rows);
      regionLists.add(rows);
    }
  }
  if (window.S88_FROZEN) freeze(song);
  // (asked of the plug-ins that leave with this change, before the engine hears of it)
  if (M.hosting && known && !aside) M.pluginsLeave?.(known, song);
  M.song = known = song;
};
/** SONG is one that was here before. Its hosted plug-ins come back as they last were: what one of them was asked for is no edit,
 * and is not undone with one @param {Song} song */
const putBack = song => put(M.hosting && M.pluginsBack && !aside ? M.pluginsBack(M.song, song) : song);
// A patch edit can pass back the document's own immutable list. Only lists
// already admitted here can be shared. Clone all caller-owned input.
/** @template T @param {T} value @returns {T} */
function copyValue(value) {
  if (typeof value === 'object' && value !== null) {
    if (regionLists.has(value)) return value;
    if ('regions' in value && typeof value.regions === 'object' && value.regions !== null && regionLists.has(value.regions))
      return {...O.clone({...value,regions:undefined}),regions:value.regions};
    if ('sampler' in value && typeof value.sampler === 'object' && value.sampler !== null
        && 'regions' in value.sampler && typeof value.sampler.regions === 'object' && value.sampler.regions !== null
        && regionLists.has(value.sampler.regions))
      return {...O.clone({...value,sampler:undefined}),sampler:copyValue(value.sampler)};
  }
  return O.clone(value);
}
/** @param {Op} op @returns {Op} */
const copyOp = op => {
  // Copy the JSON containers, retaining immutable frame strings. Going
  // through JSON text here would allocate each HD picture all over again.
  if(op.path[0]==='drawings'){
    /** @param {unknown} v @returns {unknown} */
    const copy=v=>Array.isArray(v)?v.map(copy):v && typeof v==='object'
      ?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,copy(x)])):v;
    const path=op.path.slice();
    if(op.op==='splice') return {...op,path,items:op.items.map(copy)};
    if(op.op==='set') return {...op,path,value:copy(op.value)};
    return {...op,path};
  }
  if (op.op === 'set' && typeof op.value === 'object' && op.value !== null && (
    regionLists.has(op.value)
    || ('regions' in op.value && typeof op.value.regions === 'object' && op.value.regions !== null && regionLists.has(op.value.regions))
    || ('sampler' in op.value && typeof op.value.sampler === 'object' && op.value.sampler !== null
      && 'regions' in op.value.sampler && typeof op.value.sampler.regions === 'object' && op.value.sampler.regions !== null
      && regionLists.has(op.value.sampler.regions))
  ))
    return {...O.clone({...op,value:undefined}),value:copyValue(op.value)};
  return O.clone(op);
};
/** @type {(ops: Op[]) => Op[]} */
const kept = ops => ops.map(copyOp);
/** @type {HistoryEntry[]} */ const history = [];
/** @type {HistoryEntry[]} */ const future = [];
Doc.history = history; Doc.future = future;
Doc.errors = []; // ops refused, for the tests and the status line
Doc.listeners = [];
// Those that only keep what is in front (S88State.U) with the song: which notes are chosen once some are gone. They are told of what is
// only tried too (Doc.apart), since it all goes back; the listeners are not, for they are the engine, the pages and the world
Doc.followers = [];
// What must hold of a part of the song whoever changed it (nothing on the Tape Table stands in anything else): each rule is
// given the song before (null: a song just loaded), after, and the ops between, and says nothing, the ops that put it right, or {no: why not}
Doc.rules = []; Doc.onRefused = null; // (who says why not)
Doc.log = null; // set by the tests: every dispatch {label, ops, source}
// A listener can associate transient screen state with a recorded operation.
// The forward operations keep their identity through grouping, undo and redo.
// One that something hangs on is NOTED, and stays: the others of a gesture give way to those that write the same place after them.
Doc.noted = new WeakSet();
// played: the song changed by playing itself (a lane that moves a setting), many times a second, and nothing was done to it.
// look: a room was opened, or closed as it was found (Doc.look below), and nothing was done to the song.
// others: what this is to somebody who plays along, where that is not OPS: nothing of what is only looked at, and all of it
// when it is kept.
/** @param {string} why @param {Op[]} ops @param {Op[]} recorded @param {DocNews} [more] */
const changed = (why, ops = [], recorded = ops, more = {}) => {
  if (aside) { for (const f of Doc.followers) f(why, ops, recorded, more); return; }
  called(why, ops);
  // (what is done to a song that is only borrowed is nobody else's)
  if (away) more = { ...more, others: [] };
  if (M.commit) M.commit();
  for (const f of Doc.followers) f(why, ops, recorded, more);
  for (const f of Doc.listeners) f(why, ops, recorded, more);
};

// ---- who is who. Each track, and each of its patterns, has a number that stays with it when it is moved or renamed, and that
// comes back with it when it is taken away and put back (an undo). What comes late from the engine is for one of them (bridge.js)
/** @typedef {{ id: number, patterns: number[] }} Who */
/** @type {Who[]} */ let whos = [];
let numbers = 0;
/** the song they were last told of @type {Song | null} */ let named = null;
/** what was taken away, as text, and who it was @type {{ text: string, who: Who | number }[]} */ let takenAway = [];
/** a track or a pattern as text (which pattern plays is no part of it) @param {unknown} x */
const textOf = x => JSON.stringify(x, (k, v) => k === 'cur' ? undefined : v);
/** the numbers of LIST, which was OLD, and had the numbers HAD. SAME: a thing that is another one now, in the place of one
 * @template T @template {Who | number} W
 * @param {readonly T[]} list @param {readonly T[]} old @param {readonly W[]} had
 * @param {(item: T, was: T, who: W) => W} same @param {(item: T) => W} fresh @param {(w: Who | number) => w is W} isWho @returns {W[]} */
function rename(list, old, had, same, fresh, isWho) {
  const texts = list.map(textOf), free = old.map((x, i) => ({ text: textOf(x), i }));
  /** @type {(W | undefined)[]} */
  const out = Array(list.length);
  texts.forEach((text, i) => {
    let k = free.findIndex(f => f.text === text && f.i === i);
    if (k < 0) k = free.findIndex(f => f.text === text);
    if (k >= 0) {
      const hit = free.splice(k, 1)[0];
      if (hit !== undefined) out[i] = had[hit.i];
    }
  });
  /** @type {W[]} */
  const done = [];
  for (let i = 0; i < list.length; ++i) {
    const existing = out[i];
    if (existing !== undefined) { done.push(existing); continue; }
    const item = list[i];
    if (item === undefined) continue;
    const back = takenAway.findIndex(q => q.text === texts[i] && isWho(q.who));
    const k = list.length === old.length ? free.findIndex(f => f.i === i) : -1;
    if (back >= 0) {
      const hit = takenAway.splice(back, 1)[0];
      done.push(hit && isWho(hit.who) ? hit.who : fresh(item));
    } else if (k >= 0) {
      const hit = free.splice(k, 1)[0];
      const was = hit !== undefined ? old[hit.i] : undefined;
      const prev = hit !== undefined ? had[hit.i] : undefined;
      done.push(was !== undefined && prev !== undefined ? same(item, was, prev) : fresh(item));
    } else {
      done.push(fresh(item));
    }
  }
  for (const f of free) {
    const prev = had[f.i];
    if (prev !== undefined) takenAway.unshift({ text: f.text, who: prev });
  }
  takenAway.length = Math.min(takenAway.length, 60);
  return done;
}
const number = () => ++numbers;
/** @param {Who | number} w @returns {w is number} */
const isNumberWho = w => typeof w === 'number';
/** @param {Who | number} w @returns {w is Who} */
const isTrackWho = w => typeof w === 'object' && w !== null;
/** @param {Track | undefined} t @returns {Who} */
const newcomer = t => ({ id: number(), patterns: (t?.patterns || []).map(number) });
/** @param {Track} t @param {Track} was @param {Who} who @returns {Who} */
const changedTrack = (t, was, who) => ({ id: who.id, patterns: rename(t?.patterns || [], was?.patterns || [], who.patterns, (_, __, n) => n, number, isNumberWho) });
/** OPS have been done to the song @param {string} why @param {Op[]} ops */
function called(why, ops) {
  const prev = named;
  named = M.song;
  if (!prev || why === 'load' || ops.some(whole)) { whos = (M.song?.tracks || []).map(newcomer); takenAway = []; return; }
  /** @type {Song} */ let s = prev;
  /** is it a list of tracks, or of patterns, or a whole track? @param {Path} path */
  const list = path => path[0] === 'tracks' && (path.length < 3 || path.length === 3 && path[2] === 'patterns');
  if (!ops.some(op => list(op.path))) return;
  whos = whos.slice();
  try { for (const op of ops) {
    const { path } = op, t = Number(path[1]);
    /** @type {Song} */ const now = O.apply(s, op);
    if (!list(path)) { s = now; continue; }
    if (path.length === 2) {
      const nextTrack = now.tracks[t], prevTrack = s.tracks[t], prevWho = whos[t];
      whos[t] = prevWho && nextTrack && prevTrack ? changedTrack(nextTrack, prevTrack, prevWho) : newcomer(nextTrack);
    } else if (path.length === 3) {
      const prevWho = whos[t];
      const wasRaw = O.get(s, path), isRaw = O.get(now, path);
      /** @type {Pattern[]} */ const was = Array.isArray(wasRaw) ? wasRaw : [];
      /** @type {Pattern[]} */ const is = Array.isArray(isRaw) ? isRaw : [];
      if (prevWho) {
        const had = prevWho.patterns;
        let next = had.slice();
        if (op.op === 'move') next.splice(op.to, 0, ...next.splice(op.at, op.n));
        else if (op.op === 'splice') next.splice(op.at, op.n || 0, ...rename(op.items || [], was.slice(op.at, op.at + (op.n || 0)), had.slice(op.at, op.at + (op.n || 0)), (_, __, n) => n, number, isNumberWho));
        else next = rename(is, was, had, (_, __, n) => n, number, isNumberWho);
        whos[t] = { id: prevWho.id, patterns: next };
      }
    } else {
      const wasRaw = O.get(s, path), isRaw = O.get(now, path);
      /** @type {Track[]} */ const was = Array.isArray(wasRaw) ? wasRaw : [];
      /** @type {Track[]} */ const is = Array.isArray(isRaw) ? isRaw : [];
      const had = whos;
      let next = had.slice();
      if (op.op === 'move') next.splice(op.to, 0, ...next.splice(op.at, op.n));
      else if (op.op === 'splice') next.splice(op.at, op.n || 0, ...rename(op.items || [], was.slice(op.at, op.at + (op.n || 0)), had.slice(op.at, op.at + (op.n || 0)), changedTrack, newcomer, isTrackWho));
      else next = rename(is, was, had, changedTrack, newcomer, isTrackWho);
      whos = next;
    }
    s = now;
  } } catch (e) { (window.S88Faults || console).error('', e); whos = []; }
  const { tracks } = M.song;
  if (whos.length !== tracks.length || tracks.some((x, i) => x.patterns.length !== whos[i]?.patterns.length)) whos = tracks.map(newcomer);
}
/** (never written in: a change makes another list) */
Doc.whos = () => whos;

// A temporary song gets its own undo branches. Detach the entries so even a
// merge cannot change them, and listeners still recognise the recorded ops.
// A checkpoint is already valid. Restore it before notifying any listeners.
// What somebody else does meanwhile is done to the song that was put by, when it is back.
/** @type {(() => void)[]} */ const late = [];
Doc.checkpoint = () => {
  Doc.sync();
  lift();
  // (what is only looked at is not copied with the song. Its room takes it again when the song is back)
  const here = Doc.here?.();
  out();
  const { song } = M;
  const undo = history.splice(0), redo = future.splice(0), others = shared;
  ++away;
  return () => {
    putBack(song);
    look = null; trial = null;
    ++songs;
    // Switching songs releases controls and seals the last gesture.
    // Let those listeners finish on the temporary history.
    try { changed('engine', [O.set([], song)], []); }
    finally {
      history.splice(0, history.length, ...undo);
      future.splice(0, future.length, ...redo);
      shared = others;
      --away;
      if (again()) here?.();
      if (!away) for (const f of late.splice(0)) f();
    }
  };
};

let shared = false; // (somebody else has changed this song: see clear)
// A section override may need extra slots in the engine copy. Refuse
// the edit before committing it, including on direct and undoable Open.
/** @param {Song} s */
function singLimit(s) {
  if (!s.sections?.some(sec => sec.vowel?.length)) return '';
  try { M.vowelPlayed(s, true); return ''; }
  catch (error) { return error instanceof Error ? error.message : String(error); }
}
Doc.readSong = (song, quiet = false, reportVideo = !quiet) => {
  try {
    const read=S.readSong(song);
    const message=S.videoNotice(read);
    if(message && reportVideo) Doc.onVideoNotice?.(message);
    return read;
  }
  catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    Doc.errors.push(why);
    if (!quiet) Doc.onRefused?.(why);
    return null;
  }
};
// a song in: checked and filled, the history cleared (or, with undo, one step that puts the old song back)
Doc.load = (song, o = {}) => {
  let s = Doc.readSong(song, o.quiet, o.reportVideo);
  if (!s) return false;
  if (o.source === 'remote') return Doc.receive([O.set([],s)]);
  // Document loads start a performance unless the caller is editing in place.
  const opening = o.opening !== false;
  o.beforeLoad?.();
  if (o.undoable && M.song) {
    // (a song written by hand may leave a sound out: it is the plain one)
    const plain = (/** @type {Track} */ t) => t.patch || t.kit || t.mode === 3 ? t : { ...t, patch: M.patch({}) };
    s = { ...s, name: o.name || s.name, tracks: s.tracks.map(plain) };
    const forget = S.openSounds(s, true), opened = Doc.dispatch([O.replaceSound([], s)], { label: o.label || 'OPEN', merge: o.merge || null });
    if (!opened) forget();
    else if (opening) M.openPerformance?.();
    return opened;
  }
  for (const f of Doc.rules) { const more = f(null, s); if (Array.isArray(more)) for (const op of more) if (!S.checkOp(s, op).length) s = O.apply(s, O.clone(op)); }
  trial = null;
  if (look && !taking) drop();
  if (!away) open = null;
  S.openSounds(s);
  put(s);
  if (!o.keepHistory) { history.length = 0; future.length = 0; }
  blocked = null;
  ++Doc.loads; ++songs; shared = false;
  if (opening) M.openPerformance?.();
  changed('load'); return true;
};
Doc.ensure = () => { if (!known && M.song) put(S.readSong(M.song)); };

/** A step made while the song plays has nothing in it of what the lanes had moved just then: undone or done again later, that
 *  would stay in the song. OPS are put right where they are, and what undoes them is returned
 *  @param {Song} was the song before them @param {Op[]} ops @param {Op[]} inv @returns {Op[]} */
function ownStep(was, ops, inv) {
  const atRest = Doc.atRest;
  const mine = atRest?.(was);
  if (!mine || mine === was || !atRest) return inv;
  let now = was;
  for (const op of ops) {
    const next = O.apply(now, op);
    if (op.op === 'set' && op.path.length && op.value && typeof op.value === 'object') {
      // (what this edit itself changed is the person's, wherever it is)
      const own = O.get(atRest(next, true), op.path), done = O.diff(O.get(now, op.path), op.value);
      if (own !== undefined) op.value = O.applyAll(copyValue(own), O.clone(done));
    }
    now = next;
  }
  // (a place that is there only while a lane plays has nothing to go back to)
  try { return O.invertAll(mine, ops); } catch { return inv; }
}

// ops in: checked, applied, remembered. o: {label, history (default true), source ('user' | 'engine'), merge (a key:
// consecutive dispatches with the same key are one undo step, a drag), trial: it is only tried (see below)}. Returns true
// when applied.
Doc.dispatch = (ops, o = {}) => dispatch(o.source === 'remote' ? O.clone(ops) : O.ours(ops), o);

/** WORK, done to the song only to see what comes of it, and all of it put back: the song, undo and redo, what is looked at and what is
 * tried. Nobody is told but Doc.followers, and the engine hears nothing (the commands' own engine tries them so: ui/os/core/commands.js)
 * @template T @param {() => T} work @returns {T} */
Doc.apart = work => {
  Doc.ensure(); Doc.sync();
  const was = { song: M.song, trial, look, open, away, songs, looks, shared, blocked, resting, quiet, held, whos, named, takenAway, loads: Doc.loads, errors: Doc.errors.length, log: Doc.log, past: history.slice(), ahead: future.slice() };
  // (a gesture that goes on writes in the last step: here in a copy of it)
  const copies = (/** @type {HistoryEntry[]} */ l) => l.map(e => ({ ...e }));
  history.splice(0, history.length, ...copies(history)); future.splice(0, future.length, ...copies(future));
  trial = look = open = null; takenAway = takenAway.slice(); Doc.log = null;
  ++aside;
  try { return work(); } finally {
    M.song = known = was.song;
    ({ trial, look, open, away, songs, looks, shared, blocked, resting, quiet, held, whos, named, takenAway } = was);
    Doc.loads = was.loads; Doc.log = was.log; Doc.errors.length = Math.min(Doc.errors.length, was.errors);
    history.splice(0, history.length, ...was.past); future.splice(0, future.length, ...was.ahead);
    --aside;
  }
};
/** another song stands here, as it is, while something is only tried @param {Song} song */
Doc.stand = song => { if (!aside) throw new Error('another song may stand only apart'); M.song = known = song; };

// JSON carries no authority. Rebuild each set through the same boundary
// check as local loaders. The schema checks the sound in its song.
Doc.receive = (ops,label = 'EDIT') => {
  if (!Array.isArray(ops)) return false;
  try {
    const edits = O.clone(ops).map(op => op?.op === 'set' && Array.isArray(op.path)
      ? O.replaceSound(op.path,op.value) : op);
    return dispatch(edits,{source:'remote', history:false, label});
  } catch { return false; }
};

/** @param {Op[]} ops @param {DispatchOpts} o @returns {boolean} */
function dispatch(ops, o) {
  if (!ops?.length || (o.source === 'remote' && ops.some(op => !Array.isArray(op?.path)))) return false;
  if (away && o.source === 'remote') { late.push(() => { dispatch(ops, o); }); return true; }
  if (o.source !== 'engine' && Doc.refuseEdit?.()) return false;
  Doc.ensure(); Doc.sync();
  // (another song comes: what was only looked at does not go with this one)
  if (look && o.source === 'remote') return without(() => dispatch(ops, o));
  if (!taking && ops.some(whole)) { if (away) out(); else Doc.lookDone(); }
  let d = M.song;
  // (OPS are the ones given, which a rule may know. MINE are the store's own)
  /** @type {Op[]} */
  const mine = [];
  for (const op of ops) {
    /** @type {string[]} */ const errs = S.checkOp(d, op, M.song);
    if (errs.length) return refuse(o, op, errs);
    const own = copyOp(op);
    try { d = O.apply(d, own); } catch (e) { return refuse(o, op, [e instanceof Error ? e.message : String(e)]); }
    mine.push(own);
  }
  // Check the peer's whole batch before local rules can discard a bad
  // rack unit. Check again only if the rules produced another song.
  const received = d;
  if (o.source === 'remote' && ops[0]) {
    const errs = S.checkRemote(d,M.song);
    if (errs.length) return refuse(o,ops[0],errs);
  }
  if (o.source !== 'engine') for (const f of Doc.rules) {
    const more = f(M.song, d, ops, o); if (!more) continue;
    if (!Array.isArray(more)) { if (Doc.onRefused) Doc.onRefused(more.no); return false; }
    for (const op of more) { const errs = S.checkOp(d, op, M.song); if (errs.length) return refuse(o, op, errs); const own = O.clone(op); d = O.apply(d, own); mine.push(own); }
    ops = ops.concat(more);
  }
  if (d !== received && o.source === 'remote' && ops[0]) {
    const errs = S.checkRemote(d,M.song);
    if (errs.length) return refuse(o,ops[0],errs);
  }
  if (d.sections !== M.song.sections || d.scenes !== M.song.scenes || d.tracks !== M.song.tracks) {
    const problem = singLimit(d);
    if (problem) { Doc.onRefused?.(problem); return false; }
  }
  // (what was wrong before is not this edit's)
  let wrong = S.holds(d);
  if (wrong.length) { const before = new Set(S.holds(M.song)); wrong = wrong.filter(e => !before.has(e)); }
  const firstOp = ops[0];
  if (wrong.length && firstOp) return refuse(o, firstOp, wrong);
  // (what leaves the song as it is is no step of undo. Another song, opened, is one though it be the same)
  if (o.source !== 'remote' && o.source !== 'engine' && !taking && !ops.some(whole) && O.equal(M.song, d)) return true;
  // (a turn that goes on after something was recorded is still one step: apart, below)
  if (o.merge && o.history !== false && !look) { const on = last(false); if (on >= 0 && on < history.length - 1 && history[on]?.merge === o.merge) apart(on); }
  const tries = !!o.trial && !taking, base = trial?.base;
  if (tries && !trial) trial = { base: M.song, again: new Map() };
  if (tries && trial) trial.again.set(o.again ? String(o.label) : '', o.again);
  // (WAS is the song without what is only tried, and so are the ops that undo these)
  const was = tries ? M.song : under(mine), inv = O.invertAll(was, mine);
  if (ops.some(whole)) ++songs;
  put(d);
  if (trial && O.equal(M.song, trial.base)) trial = null;
  if (taking) taken(mine, inv);
  const hand = !!look && ops.every(inHand);
  const recorded = o.history !== false && !taking && !tries && !hand ? mine.map(op => ({ ...op })) : [];
  const step = recorded.length ? ownStep(was, recorded, inv) : inv;
  /** @type {Op[] | undefined} */ let others;
  if (taking || tries) others = [];
  else if (look && !recorded.length) others = hand || o.source === 'engine' || o.played || o.settles ? passing(ops, was) : [];
  // (what was tried is written now after all, and nobody was told of it)
  else if (base && !trial && was !== base) others = O.diff(base, was).concat(ops);
  if (recorded.length) {
    blocked = null;
    const top = history[history.length - 1];
    if (o.merge && top && !look && top.merge === o.merge) goesOn(top, recorded, step);
    else others = record({ label: o.label || 'EDIT', ops: recorded, inv: step, merge: o.merge || null, heard: o.source === 'engine' }, was) || others;
    const latest = history[history.length - 1];
    if (o.source === 'engine' && latest) for (const l of played) l.push({ label: o.label || 'ENGINE', ops: recorded, step: latest });
    trim();
    future.length = 0;
  }
  if (o.source === 'remote') shared = true;
  if (Doc.log) Doc.log.push({ ...(o.label !== undefined ? { label: o.label } : {}), ops, source: o.source || 'user' });
  changed(o.source || 'user', ops, recorded, { played: !!o.played, look: taking, ...(others !== undefined ? { others } : {}) });
  return true;
}
/** a gesture that goes on: RECORDED, and STEP which undoes it, are part of the step TOP. Where they write the very places that the
 * last ones wrote, they take their place, and what undoes the first ones undoes them all: a long turn of a knob is one operation
 * forward and one back @param {HistoryEntry} top @param {Op[]} recorded @param {Op[]} step */
function goesOn(top, recorded, step) {
  const { ops, inv } = top, from = ops.length - recorded.length, last = ops.slice(Math.max(0, from));
  const again = from >= 0 && ops.length === inv.length && step.length === recorded.length && last.every((op, i) => {
    const rec = recorded[i];
    return !!rec && !Doc.noted.has(op) && samePlace(op, rec);
  });
  top.ops = (again ? ops.slice(0, from) : ops).concat(recorded);
  if (!again) top.inv = step.concat(inv);
}
/** @param {Op} a @param {Op} b */
const samePlace = (a, b) => a.op === 'set' && b.op === 'set' && a.value !== undefined && b.value !== undefined
  && a.path.length === b.path.length && a.path.every((k, i) => k === b.path[i]);
// what belongs to a step already made, and was not ready then (the levels of a song that plays): no step of its own, so
// that step's undo and redo have it too
Doc.settle = (ops, step) => {
  /** @type {Op[]} */ let back = [];
  try { back = O.invertAll(M.song, ops); } catch { /* refused below */ }
  if (!Doc.dispatch(ops, { ...(step?.label !== undefined ? { label: step.label } : {}), history: false, settles: true })) return false;
  if (step && history.includes(step)) { step.ops = step.ops.concat(kept(ops)); step.inv = back.concat(step.inv); }
  return true;
};
/** @param {DispatchOpts} o @param {Op} op @param {string[]} errs @returns {false} */
function refuse(o, op, errs) {
  const msg = (o.label || 'EDIT') + ' refused: ' + O.describe(op) + ': ' + errs.slice(0, 3).join('; ');
  Doc.errors.push(msg);
  if (!aside && typeof console !== 'undefined') (window.S88Faults || console).error(msg);
  return false;
}
// ======================================================================= what is only tried
// A knob on its way, a stage of a sequencer held in: it is in the song, so that it is heard, but it is no step, nobody else is
// told of it and it is in nothing that is saved. BASE is the song without it. All else that is done meanwhile is done to both.
// Doc.tried takes it off. Undo, redo, a look that comes or goes and another song take it off first, and it is tried again after
// them if what it was tried on is still there.
// AGAIN: how each is done again, by its label, where it is a command: what it was worked out from may be another thing by then
/** @type {{ base: Song, again: Map<string, (() => unknown) | undefined> } | null} */ let trial = null;
/** the song without what is only tried */
const still = () => trial ? trial.base : M.song;
/** OPS are written, and what is tried stays on them. The song before them is returned, without what is tried. (Where they
 * cannot be done without it, it is no trial any more) @param {Op[]} ops */
function under(ops) {
  if (!trial) return M.song;
  const { base } = trial;
  try {
    const next = O.applyAll(base, ops);
    if (S.holds(next).length <= S.holds(base).length) { trial.base = next; return base; }
  } catch { /* its place is not there */ }
  trial = null;
  return M.song;
}
/** it is taken off, and returned @returns {{ ops: Op[], back: Op[], base: Song, again: (() => unknown)[] | null, who: Who[] } | null} */
function lift() {
  if (!trial) return null;
  const { base } = trial, ops = O.diff(base, M.song), back = O.diff(M.song, base);
  /** @type {(() => unknown)[] | null} */
  let again = null;
  if (!trial.again.has('')) {
    again = [];
    for (const fn of trial.again.values()) if (fn) again.push(fn);
  }
  trial = null;
  putBack(base);
  return { ops, back, base, again, who: whos };
}
/** what is off for as long as a command takes that has to wait for something @type {{ back: Op[], dropped?: boolean } | null} */
let resting = null;
/** all that stands around a place, by name, and which track it is on @param {Song} song @param {Path} path @param {Who[]} who */
const around = (song, path, who) => {
  /** @type {unknown} */ let x = song;
  const names = path.map(k => {
    x = x !== null && typeof x === 'object' ? Reflect.get(x, k) : undefined;
    if (Array.isArray(x) || x === null || typeof x !== 'object') return 0;
    const id = Reflect.get(x, 'id'), name = Reflect.get(x, 'name');
    return id ?? name ?? 0;
  });
  return JSON.stringify([names, typeof x, path[0] === 'tracks' && who[Number(path[1])]?.id]);
};
/** WORK, done to the song without what is tried @template T @param {() => T} work @returns {T} */
function lifted(work) {
  /** @type {(ReturnType<typeof lift> & { dropped?: boolean }) | null} */ const l = lift();
  const at = songs;
  if (!l) return work();
  const again = () => {
    if (resting === l) resting = null;
    // (another song has come: what was tried went with its own)
    if (at !== songs) return;
    const same = (/** @type {Path} */ path) => around(l.base, path, l.who) === around(M.song, path, whos);
    const there = (/** @type {Op} */ op) => l.again ? same(op.path.slice(0, 2)) : same(op.path) && !S.checkOp(M.song, op).length;
    if (!trial && !l.dropped && l.ops.every(there)) {
      if (l.again) for (const f of l.again) f(); else Doc.dispatch(l.ops, { label: 'TRY', trial: true });
    }
    // (it was on the screen until now)
    if (!trial && !l.dropped) changed('user', l.back, [], { others: [] });
  };
  /** @type {T | undefined} */ let got;
  let hasGot = false;
  const before = resting; resting = l; // (what the work itself does with it: a command that takes it off: Doc.tried)
  try {
    const res = work();
    got = res;
    hasGot = true;
    return res;
  } finally {
    const thenFn = hasGot && got !== null && typeof got === 'object' ? Reflect.get(got, 'then') : null;
    if (typeof thenFn === 'function') { resting = l; thenFn.call(got, again, again); }
    else { resting = before; again(); }
  }
}
Doc.trying = () => !!trial;
/** a command that is written while something is tried is worked out, too, on the song without it */
Doc.beneath = lifted;
Doc.tried = () => {
  Doc.sync();
  const l = resting && !resting.dropped ? resting : lift();
  if (resting) resting.dropped = true;
  if (l) changed('user', l.back, [], { others: [] });
  return !!l;
};
// ======================================================================= a look
// A room (a rack, an effect) may need a track and a sound before there is anything to see. What it takes to open is a LOOK: it
// is in the song, so that it is heard, but it is no step of undo. Opening one is a checkpoint of the whole document:
//   as long as no command has written the song, closing the room (Doc.lookDone) puts that checkpoint back, as it was;
//   ANY command that writes the song keeps the look, whatever it wrote, and the two are one step of undo. (Play writes which
//   scene is in hand. That is no change of the song.) So does Doc.keep (Use);
//   undo, redo and what other people do are done to the checkpoint, and then the room that is still open takes its look again;
//   another document (a song opened, heard or borrowed) ends the look first.
// So undo and redo never change while there is a look. Doc.own is the song without it: what is saved, sent and exported.
/** the room that is open. has: is what it needs there already? back: chooses what was chosen before
 * @type {{ label: string, work: () => unknown, has: () => boolean, back?: () => void } | null} */
let open = null;
/** what it took, OPS, and the song without it. now: the song as the look left it. top: the last step, and its merge key then
 * @type {{ song: Song, ops: Op[], inv: Op[], now: Song, top: HistoryEntry | null, merge: string | null | undefined } | null} */
let look = null;
let taking = false, away = 0, songs = 0, looks = 0;
Doc.here = null; // set by the page: () => (() => void), what is chosen now, and the way to choose it again
Doc.atRest = null; // set by the page: a song without what plays has moved in it (with true, what a lane brought stays, at its first values)
/** @param {Op} op */
const whole = op => !op.path.length;
/** which scene and which patterns are in hand: Play moves them, and a rack may be heard with the song @param {Op} op */
const inHand = ({ op, path }) => op === 'set' && (path[0] === 'curScene' || path[0] === 'tracks' && path[2] === 'cur' && path.length === 3);
/** @param {Op[]} ops @param {Op[]} inv */
const taken = (ops, inv) => {
  if (!look) return;
  look.ops = look.ops.concat(ops); look.inv = inv.concat(look.inv);
};
/** the room that is open takes what it needs */
function take() {
  const room = open;
  if (!room) return undefined;
  const top = history[history.length - 1] || null;
  const curLook = look = { song: M.song, ops: [], inv: [], now: M.song, top, merge: top?.merge };
  Doc.seal(); ++looks;
  taking = true;
  let done = false;
  try { const got = room.work(); done = true; return got; }
  finally {
    taking = false;
    if (!done || !curLook.ops.length) drop(); else curLook.now = M.song;
  }
}
/** the checkpoint is put back */
function drop() {
  if (!look) return;
  const { song, ops, inv, top, merge } = look;
  look = null; ++looks;
  if (top) top.merge = merge ?? null;
  if (!ops.length) return;
  putBack(song);
  changed('undo', inv, [], { look: true, others: [] });
}
/** what is only looked at leaves the song. False: there is nothing, or it is kept */
function out() {
  if (!look || taking) return false;
  return lifted(() => {
    // (written, with no step of undo to show for it: when in doubt, nothing is lost)
    if (look && !O.equal(M.song, look.now)) Doc.keep();
    if (!look) return false;
    drop();
    return true;
  });
}
/** the room that is still open takes its look again, if what it needs is not there. True if it did */
function again() {
  if (!open || look || away || open.has()) return false;
  try { take(); } catch (e) { (window.S88Faults || console).error('', e); }
  return !!look;
}
/** WORK, done to the song without what is only looked at @template T @param {() => T} work @returns {T} */
function without(work) {
  return lifted(() => {
    const here = open && Doc.here?.();
    out();
    try { return work(); }
    finally { if (again()) here?.(); }
  });
}
/** what the song does as it plays (its patterns take turns, a lane moves a setting) keeps no look. It is done to the checkpoint
 * too, where the look has changed nothing, and that is returned @param {Op[]} ops @param {Song} was the song before them */
function passing(ops, was) {
  /** @type {Op[]} */ const done = [];
  if (!look) return done;
  const l = look;
  try { l.now = O.applyAll(l.now, kept(ops)); } catch { return done; /* (it was written since: it will be kept) */ }
  for (const op of ops) {
    if (O.equal(O.get(l.song, op.path), O.get(was, op.path)) && !S.checkOp(l.song, op).length) {
      const next = O.apply(l.song, O.clone(op));
      if (S.holds(next).length <= S.holds(l.song).length) { l.song = next; done.push(op); }
    }
    was = O.apply(was, op);
  }
  return done;
}
/** all that is new to others when the song NOW is kept: the look, and what was written in it with no step @param {Song} now */
const untold = now => look ? look.ops.concat(O.diff(look.now, now)) : [];
/** a step of undo, made in the song WAS. It keeps what was only looked at, and has it in it: then all of it is returned
 * @param {HistoryEntry} e @param {Song} was */
const record = (e, was) => {
  const keptLook = look, others = keptLook ? untold(was).concat(e.ops) : undefined;
  if (keptLook) {
    e.label = open?.label || e.label;
    e.ops = keptLook.ops.concat(e.ops); e.inv = e.inv.concat(keptLook.inv);
    look = null;
  }
  history.push(e);
  return others;
};
/** WORK takes what a room needs to open, unless it HAS it. LABEL is its name if it is kept. A room that turns to another track
 * calls this again, and what it took on the last one is gone first
 * @template T @param {string} label @param {() => T} work @param {() => boolean} has @returns {T | undefined} */
Doc.look = (label, work, has) => {
  Doc.lookDone(); Doc.sync();
  return lifted(() => {
    const back = Doc.here?.();
    open = { label, work, has, ...(back !== undefined ? { back } : {}) };
    if (has()) return undefined;
    const top = history[history.length - 1] || null;
    const curLook = look = { song: M.song, ops: [], inv: [], now: M.song, top, merge: top?.merge };
    Doc.seal(); ++looks;
    taking = true;
    let done = false;
    try { const got = work(); done = true; return got; }
    finally {
      taking = false;
      if (!done || !curLook.ops.length) drop(); else curLook.now = M.song;
      if (!look) open = null;
    }
  });
};
/** which room it is that is open: the same however often it takes its look again */
Doc.room = () => open;
/** the room is closed. True: what it took has gone again. ROOM: only if it is that one still @param {unknown} [room] */
Doc.lookDone = room => {
  if (taking || room !== undefined && room !== open) return false;
  const back = open?.back, went = out();
  open = null;
  if (went) back?.();
  return went;
};
/** is there something in the song that is only looked at? */
Doc.looked = () => !!look && look.ops.length > 0;
/** it stays, as it is: a step of undo */
Doc.keep = () => {
  Doc.sync();
  if (!look || taking || !look.ops.length) return false;
  const { ops, inv } = look, others = untold(still());
  look = null;
  history.push({ label: open?.label || 'EDIT', ops, inv, merge: null }); trim();
  future.length = 0;
  changed('user', [], ops, { others });
  return true;
};
/** the song to save, send or export: without what is only looked at, and without what plays has moved in it. The song as it
 * is, M.song, is for the ear and the eye */
Doc.own = () => {
  const now = still(), song = look && (taking || O.equal(now, look.now)) ? look.song : now;
  return Doc.atRest ? Doc.atRest(song) : song;
};
// (the engine's bridge, which knows the model and not the document, asks by these)
M.ownSong = () => Doc.own();
/** is something heard that is not the song's own? */
M.heardOnly = () => Doc.looked() || Doc.trying();
/** which document this is, and which look at it: what comes late from the engine was made for one of them (bridge.js) */
Doc.standing = () => ({ song: songs, look: looks });

/** @param {number} from */
function takeRun(from) {
  const entries=history.splice(from);
  const ops=entries.flatMap(e=>e.ops), inv=entries.reverse().flatMap(e=>e.inv);
  return {ops,inv};
}
// (SPL, 53) the undo steps made since history had `from`, made one (a script's RUN: one step, whatever it ran)
Doc.collapse = (from, label) => {
  if (history.length - from < 2) { const top = history[history.length - 1]; if (history.length > from && top) top.label = label; trim(); return; }
  const { ops, inv } = takeRun(from);
  history.push({ label, ops, inv, merge: null }); trim();
};
// a run of commands (a script, a console line): no step of undo is let go of until it ends. Nested runs count
let quiet = 0, held = 0;
/** what is recorded while a hand holds something, for each such hold @type {Set<{ label: string, ops: Op[], step: HistoryEntry }[]>} */
const played = new Set();
/** the steps let go past the limit, and those that are undone @type {WeakSet<HistoryEntry>} */ const gone = new WeakSet(), undone = new WeakSet();
Doc.loads = 0;
Doc.begin = () => { ++quiet; };
Doc.end = () => { if (quiet > 0) --quiet; };
// the oldest steps let go past the limit, but never inside a run: a script of 180 commands in a session with a full
// history is still one undo step (Doc.collapse counts from where the run began, and lets go after)
function trim() { if (!quiet && !held) while (history.length > LIMIT) { const oldest = history.shift(); if (oldest) gone.add(oldest); } }
// the end of a gesture: the next dispatch with the same merge key starts a new undo step. (A key let go is not the end of a recording)
Doc.seal = () => { const top = history[history.length - 1]; if (top && !top.merge?.startsWith('take+')) top.merge = null; };
// a gesture under one hand (a knob turned): MARK where it starts, GATHER when it is let go, and all the hand did between is one
// step. What the engine recorded meanwhile (notes) is no part of it, and comes under it: undo takes the turn back, then the notes
Doc.mark = () => { Doc.seal(); return { songs, after: history[history.length - 1] || null }; };
/** where the steps since MARK begin. -1: the step it was made after has been undone meanwhile, or another song has come. Then nothing
 * says which steps are the hand's, and none is taken for it @param {Mark | null | undefined} mark */
function since(mark) {
  if (!mark || mark.songs !== songs) return -1;
  if (!mark.after) return 0;
  const i = history.indexOf(mark.after);
  return i >= 0 ? i + 1 : gone.has(mark.after) ? 0 : -1;
}
Doc.gather = (mark, label) => {
  const from = since(mark);
  if (from < 0) return;
  const own = apart(from), top = history[history.length - 1];
  if (own < history.length) Doc.collapse(own, label || top?.label || 'EDIT');
};
/** where the last step is that the engine recorded, or that it did not @param {boolean} heard */
function last(heard) { let i = history.length; while (--i >= 0 && !!history[i]?.heard !== heard); return i; }
/** of the steps since FROM those that the engine recorded are put first: where the others begin. Steps that hang on one another
 * keep their order, and the others are those after the last recorded one @param {number} from */
function apart(from) {
  const all = history.slice(from), heard = all.filter(e => e.heard), own = from + heard.length, order = heard.concat(all.filter(e => !e.heard));
  if (order.every((e, i) => e === all[i])) return own;
  try {
    let song = O.applyAll(still(), all.reverse().flatMap(e => e.inv));
    const back = order.map(e => { const inv = O.invertAll(song, e.ops); song = O.applyAll(song, e.ops); return inv; });
    if (O.equal(song, still())) {
      order.forEach((e, i) => { const inv = back[i]; if (inv) e.inv = inv; });
      history.splice(from, order.length, ...order);
      return own;
    }
  } catch { /* its place is not there without the other */ }
  return last(true) + 1;
}

// Another song has been put in M.song, by something that is no command (a page that starts, a test): what is not the same in it
// comes in as ops, one step of undo. This is asked at the store's own doors only, and costs nothing when the song is the store's
Doc.sync = label => {
  const { song } = M;
  if (!song || song === known) return false;
  if (!known) { put(song); return false; }
  const old = known, ops = O.diff(old, song);
  if (!ops.length) { put(old); return false; }
  const tries = !!trial, inv = O.invertAll(old, ops);
  /** @type {string[]} */ const errs = S.validate(song);
  if (errs.length) Doc.errors.push('the song that was put here is invalid: ' + errs.slice(0, 3).join('; '));
  // (UNDER looks at the song as it was)
  M.song = old;
  const was = under(ops);
  put(song);
  if (taking) { taken(ops, inv); changed('inplace', ops, [], { look: true, others: [] }); return true; }
  const others = record({ label: label || 'EDIT', ops, inv: tries ? O.invertAll(was, ops) : inv, inPlace: true }, was); trim();
  if (ops.some(whole)) ++songs;
  future.length = 0;
  if (Doc.log) Doc.log.push({ label: label || 'EDIT', ops, source: 'inplace' });
  changed('inplace', ops, ops, others !== undefined ? { others } : {});
  return true;
};

/** @param {Op[]} ops */
const replay = ops => { if (ops.some(whole)) ++songs; putBack(O.applyAll(M.song, ops)); };
// Rewind a failed run before collapse can evict the oldest undo entry.
// Replay the same inverses and notify the same listeners as a grouped undo,
// but keep the redo branch that existed before the first command.
Doc.cancelRun = (from, redo) => {
  if (from<0 || from>=history.length) return;
  blocked=null;
  // (a step of the run may have kept what a room took. That goes too, and the room takes it again)
  without(() => {
    const {ops,inv}=takeRun(from);
    replay(inv);
    future.splice(0,future.length,...redo);
    changed('undo',inv,ops);
  });
};
// what WORK does is made ready for something that may come, and is no step until it does. under(step): it is the beginning of that
// step, and is undone with it. back(): it did not come, and undo and redo are as they were
Doc.ready = work => {
  const last = history[history.length - 1], later = future.slice(), song = songs;
  Doc.seal();
  Doc.begin();
  /** @type {{ ops: Op[], inv: Op[] }} */ let run;
  try {
    const from = history.length;
    work();
    run = takeRun(from);
  } finally { Doc.end(); }
  if (!run.ops.length) return null;
  let open = true;
  return {
    under(step) {
      if (!open || !history.includes(step)) return;
      open = false;
      step.ops = run.ops.concat(step.ops);
      step.inv = step.inv.concat(run.inv);
    },
    back() {
      if (!open || song !== songs) return;
      open = false;
      const still = history[history.length - 1] === last && !future.length;
      if (Doc.dispatch(run.inv, { label: 'NOT NEEDED', history: false }) && still) future.push(...later);
    },
  };
};
// what a hand does until it is let go: keep it, or cancel it, which leaves both undo and redo as they were before it. No old
// step is let go of meanwhile, so none is missing after a cancel
Doc.provisional = () => {
  const mark = Doc.mark(), redo = future.slice();
  /** @type {{ label: string, ops: Op[], step: HistoryEntry }[]} */ const heard = [];
  played.add(heard);
  let open = true;
  const shut = () => { open = false; --held; played.delete(heard); trim(); };
  ++held;
  return {
    keep() { if (open) shut(); },
    cancel() {
      if (!open) return;
      Doc.sync();
      const from = since(mark), some = from >= 0 && from < history.length;
      if (some) Doc.cancelRun(from, redo);
      // (all that it did is undone already: that is not to be done again)
      else if (from >= 0) future.splice(0, future.length, ...redo);
      shut();
      // (what was recorded meanwhile is no part of what the hand did)
      if (some) for (const { label, ops, step } of heard) if (!undone.has(step)) Doc.dispatch(ops, { label, source: 'engine' });
    },
  };
};
// Playing together (app/jam.js), a step may have written the whole of a pattern that somebody else has changed since: to undo
// it would take their notes away. There and back again must be the song as it is now. If it is not, the step stays as it is
/** @param {Op[]} there @param {Op[]} back */
function clear(there, back) {
  if (!shared) return true;
  try { if (O.equal(O.applyAll(O.applyAll(M.song, there), back), M.song)) return true; } catch { /* its place is not there any more */ }
  return false;
}
/** @type {HistoryEntry | null} the step that was refused last */
let blocked = null;
/** @type {WeakSet<HistoryEntry>} the steps that made something which a step put aside may still use: they stay */
const stays = new WeakSet();
const parts = (/** @type {Op} */ op) => op.path[0] === 'micro' || op.path[0] === 'tables';
/** The last step of LIST that can be taken, or null. One that somebody else has written over is refused, and stays. Asked again
 *  at once, it is put aside for the one before it: but not a step that moves the places of the others
 *  @param {HistoryEntry[]} list @param {(e: HistoryEntry) => boolean} can */
function lastOf(list, can) {
  const goes = (/** @type {HistoryEntry} */ e) => can(e) && !(list === history && stays.has(e));
  const passable = (/** @type {HistoryEntry} */ e) => e.ops.every(op => parts(op) || op.op === 'set' && op.path.length);
  let e = list.at(-1);
  if (e && e === blocked && list.length > 1 && !goes(e) && passable(e)) {
    list.pop();
    if (list === history) for (const h of history) if (h.ops.some(parts)) stays.add(h);
    e = list.at(-1);
  }
  blocked = null;
  if (!e || goes(e)) return e || null;
  blocked = e;
  const more = passable(e) && list.length > 1 ? '. Again: the step before it' : '';
  Doc.onRefused?.('Somebody else has changed this since. It stays as it is' + more);
  return null;
}
Doc.undo = () => {
  if (Doc.refuseEdit?.()) return null;
  Doc.sync();
  if (!history.length) return null;
  return without(() => {
    const e = lastOf(history, x => clear(x.inv, x.ops));
    if (!e) return null;
    history.pop();
    replay(e.inv);
    future.push(e);
    undone.add(e);
    changed('undo', e.inv, e.ops);
    return e.label;
  });
};
Doc.redo = () => {
  if (Doc.refuseEdit?.()) return null;
  Doc.sync();
  if (!future.length) return null;
  return without(() => {
    const e = lastOf(future, x => clear(x.ops, x.inv));
    if (!e) return null;
    future.pop();
    replay(e.ops);
    history.push(e);
    undone.delete(e);
    trim();
    changed('redo', e.ops);
    return e.label;
  });
};
Doc.canUndo = () => history.length > 0;
Doc.canRedo = () => future.length > 0;
Doc.clearHistory = () => { Doc.sync(); history.length = 0; future.length = 0; blocked = null; };
// the engine's edits: host automation and the pattern playing (no undo step), recorded notes (one)
Doc.fromEngine = (ops, label) => Doc.dispatch(ops, { label: label || 'ENGINE', history: !!label, source: 'engine' });
// the engine's song (after recording or slicing): the difference, as ops
// TAKE: which recording it was. All that is played into one recording is one step, so Undo takes the recording back
Doc.engineSong = (song, label, take) => {
  const next = S.readSong(song);
  const ops = O.diff(M.song, next);
  if (!ops.length) return false;
  return Doc.dispatch(ops, { label: label || 'RECORDED', source: 'engine', merge: take ? 'take+' + take : null });
};
/** is the song the one the store left there? (for the tests) */
Doc.knows = () => M.song === known;
})();
