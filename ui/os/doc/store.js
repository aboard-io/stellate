// STELLATE 88 song kernel: the store. M.song is the song (bridge.js sends it to the engine); every change to it goes
// through dispatch(ops): each op is checked against the schema, applied purely (M.song becomes a new object that
// shares what did not change), and the inverse ops go on the undo stack. Undo and redo apply those ops: there are no
// snapshots. Edits the engine makes (recorded notes, slices to a kit, host automation, the pattern a track plays) come
// in as ops too (from the engine: no undo step unless they are a person's, like recorded notes). Code not yet
// converted to ops may still change M.song in place: sync() finds those changes (a diff against a private copy) and
// makes them ops, one undo step a gesture. Defines window.S88Doc.
(function () {
'use strict';
const M = window.S88, O = window.S88Ops, S = window.S88Schema;
const Doc = window.S88Doc = /** @type {S88DocApi} */ ({});
const LIMIT = 200;
/** @type {Song | null} */ let shadow = null; // a private deep copy of M.song: what sync() compares against
/** @type {HistoryEntry[]} */ const history = [];
/** @type {HistoryEntry[]} */ const future = [];
Doc.history = history; Doc.future = future;
Doc.errors = []; // ops refused, for the tests and the status line
Doc.listeners = [];
// What must hold of a part of the song whoever changed it (nothing on the Tape Table stands in anything else): each rule is
// given the song before (null: a song just loaded), after, and the ops between, and says nothing, the ops that put it right, or {no: why not}
Doc.rules = []; Doc.onRefused = null; // (who says why not)
Doc.log = null; // set by the tests: every dispatch {label, ops, source}
// A listener can associate transient screen state with a recorded operation.
// The forward operations keep their identity through grouping, undo and redo.
// played: the song changed by playing itself (a lane that moves a setting), many times a second, and nothing was done to it.
// look: a room was opened, or closed as it was found (Doc.look below), and nothing was done to the song.
// others: what this is to somebody who plays along, where that is not OPS: nothing of what is only looked at, and all of it
// when it is kept.
/** @param {string} why @param {Op[]} ops @param {Op[]} recorded @param {DocNews} [more] */
const changed = (why, ops = [], recorded = ops, more = {}) => {
  called(why, ops);
  // (what is done to a song that is only borrowed is nobody else's)
  if (away) more = { ...more, others: [] };
  if (M.commit) M.commit();
  for (const f of Doc.listeners) f(why, ops, recorded, more);
};

// ---- who is who. Each track, and each of its patterns, has a number that stays with it when it is moved or renamed, and that
// comes back with it when it is taken away and put back (an undo). What comes late from the engine is for one of them (bridge.js)
/** @typedef {{ id: number, patterns: number[] }} Who */
/** @type {Who[]} */ let whos = [];
let numbers = 0;
/** the song they were last told of @type {Song | null} */ let named = null;
/** what was taken away, as text, and who it was @type {{ text: string, who: any }[]} */ let takenAway = [];
/** a track or a pattern as text (which pattern plays is no part of it) @param {any} x */
const textOf = x => JSON.stringify(x, (k, v) => k === 'cur' ? undefined : v);
/** the numbers of LIST, which was OLD, and had the numbers HAD. SAME: a thing that is another one now, in the place of one
 * @param {any[]} list @param {any[]} old @param {any[]} had @param {(item: any, was: any, who: any) => any} same @param {(item: any) => any} fresh */
function rename(list, old, had, same, fresh) {
  const texts = list.map(textOf), free = old.map((x, i) => ({ text: textOf(x), i })), out = /** @type {any[]} */ ([]);
  texts.forEach((text, i) => {
    let k = free.findIndex(f => f.text === text && f.i === i);
    if (k < 0) k = free.findIndex(f => f.text === text);
    if (k >= 0) out[i] = had[free.splice(k, 1)[0].i];
  });
  for (let i = 0; i < list.length; ++i) {
    if (out[i] !== undefined) continue;
    const back = takenAway.findIndex(q => q.text === texts[i]), k = list.length === old.length ? free.findIndex(f => f.i === i) : -1;
    if (back >= 0) out[i] = takenAway.splice(back, 1)[0].who;
    else if (k >= 0) out[i] = same(list[i], old[i], had[free.splice(k, 1)[0].i]);
    else out[i] = fresh(list[i]);
  }
  for (const f of free) takenAway.unshift({ text: f.text, who: had[f.i] });
  takenAway.length = Math.min(takenAway.length, 60);
  return out;
}
const number = () => ++numbers;
/** @param {any} t @returns {Who} */
const newcomer = t => ({ id: number(), patterns: (t?.patterns || []).map(number) });
/** @param {any} t @param {any} was @param {Who} who @returns {Who} */
const changedTrack = (t, was, who) => ({ id: who.id, patterns: rename(t?.patterns || [], was?.patterns || [], who.patterns, (_, __, n) => n, number) });
/** OPS have been done to the song @param {string} why @param {Op[]} ops */
function called(why, ops) {
  /** @type {any} */ let s = named;
  named = M.song;
  if (!s || why === 'load' || ops.some(whole)) { whos = (M.song?.tracks || []).map(newcomer); takenAway = []; return; }
  /** is it a list of tracks, or of patterns, or a whole track? @param {Path} path */
  const list = path => path[0] === 'tracks' && (path.length < 3 || path.length === 3 && path[2] === 'patterns');
  if (!ops.some(op => list(op.path))) return;
  try { for (const op of ops) {
    const { path } = op, t = Number(path[1]);
    /** @type {any} */ const now = O.apply(s, op);
    if (!list(path)) { s = now; continue; }
    if (path.length === 2) whos[t] = whos[t] ? changedTrack(now.tracks[t], s.tracks[t], whos[t]) : newcomer(now.tracks[t]);
    else {
      const patterns = path.length === 3, was = O.get(s, path) || [], is = O.get(now, path) || [], had = /** @type {any[]} */ (patterns ? whos[t].patterns : whos);
      const same = patterns ? (/** @type {any} */ _, /** @type {any} */ __, /** @type {any} */ n) => n : changedTrack, fresh = /** @type {(x: any) => any} */ (patterns ? number : newcomer);
      let next = had.slice();
      if (op.op === 'move') next.splice(op.to, 0, ...next.splice(op.at, op.n));
      else if (op.op === 'splice') next.splice(op.at, op.n || 0, ...rename(op.items || [], was.slice(op.at, op.at + (op.n || 0)), had.slice(op.at, op.at + (op.n || 0)), same, fresh));
      else next = rename(is, was, had, same, fresh);
      if (patterns) whos[t] = { id: whos[t].id, patterns: next }; else whos = next;
    }
    s = now;
  } } catch (e) { (window.S88Faults || console).error('', e); whos = []; }
  const { tracks } = M.song;
  if (whos.length !== tracks.length || tracks.some((x, i) => x.patterns.length !== whos[i].patterns.length)) whos = tracks.map(newcomer);
}
Doc.whos = () => O.clone(whos);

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
  const song = O.clone(M.song);
  const undo = history.splice(0), redo = future.splice(0), others = shared;
  ++away;
  return () => {
    M.song = song;
    shadow = O.clone(song);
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
// a song in: migrated, the history cleared (or, with undo, one step that puts the old song back)
Doc.load = (song, o = {}) => {
  if (away && o.source === 'remote') { late.push(() => { Doc.load(song, o); }); return true; }
  let s = S.migrate(song);
  if (o.undoable && M.song) return Doc.dispatch([O.set([], s)], { label: o.label || 'OPEN' });
  // A fresh load bypasses dispatch and its checks.
  if (s.theory?.own !== undefined) {
    const errors = S.validate(s).filter(e => e.startsWith('theory.'));
    if (errors.length) return refuse(o, O.set(['theory'], s.theory), errors);
  }
  for (const f of Doc.rules) { const more = f(null, s); if (Array.isArray(more)) for (const op of more) if (!S.checkOp(s, op).length) s = O.apply(s, O.clone(op)); }
  trial = null;
  if (look && !taking) drop();
  if (!away) open = null;
  M.song = s; shadow = O.clone(s);
  if (!o.keepHistory) { history.length = 0; future.length = 0; }
  ++Doc.loads; ++songs; shared = false;
  changed('load'); return true;
};
Doc.ensure = () => { if (!shadow && M.song) { M.song = S.migrate(M.song); shadow = O.clone(M.song); } };

/** A step made while the song plays has nothing in it of what the lanes had moved just then: undone or done again later, that
 *  would stay in the song. OPS are put right where they are, and what undoes them is returned
 *  @param {Song} was the song before them @param {Op[]} ops @param {Op[]} inv @returns {Op[]} */
function ownStep(was, ops, inv) {
  const mine = Doc.atRest?.(was);
  if (!mine || mine === was) return inv;
  let now = was;
  for (const op of ops) {
    const next = O.apply(now, O.clone(op));
    if (op.op === 'set' && op.path.length && op.value && typeof op.value === 'object') {
      // (what this edit itself changed is the person's, wherever it is)
      const own = O.get(/** @type {NonNullable<typeof Doc.atRest>} */ (Doc.atRest)(next, true), op.path), done = O.diff(O.get(now, op.path), op.value);
      if (own !== undefined) op.value = O.applyAll(O.clone(own), O.clone(done));
    }
    now = next;
  }
  // (a place that is there only while a lane plays has nothing to go back to)
  try { return O.invertAll(mine, ops); } catch { return inv; }
}

/** when the song was last held against how it should be: all of it, some ms for a long one */
let lookedAt = -Infinity;
/** is O the next step of a drag, sixty a second, with such a look just before? What was written in place since is found at the next one
 * @param {{ merge?: string | null }} o */
const goesOn = o => !!o.merge && !look && !trial && history.at(-1)?.merge === o.merge && performance.now() - lookedAt < 250;

// ops in: checked, applied, remembered. o: {label, history (default true), source ('user' | 'engine'), merge (a key:
// consecutive dispatches with the same key are one undo step, a drag), trial: it is only tried (see below)}. Returns true
// when applied.
Doc.dispatch = (ops, o = {}) => {
  ops = O.ours(ops);
  if (!ops || !ops.length) return false;
  if (away && o.source === 'remote') { late.push(() => { Doc.dispatch(ops, o); }); return true; }
  if (o.source !== 'engine' && Doc.refuseEdit?.()) return false;
  Doc.ensure(); if (!quiet && !goesOn(o)) Doc.sync();
  // (another song comes: what was only looked at does not go with this one)
  if (!taking && ops.some(whole)) { if (away) out(); else Doc.lookDone(); }
  // (somebody else has not seen it: what they do is done to the song without it)
  else if (look && o.source === 'remote') return without(() => Doc.dispatch(ops, o));
  let d = M.song;
  for (const op of ops) {
    /** @type {string[]} */ const errs = S.checkOp(d, op);
    if (errs.length) return refuse(o, op, errs);
    try { d = O.apply(d, O.clone(op)); } catch (e) { return refuse(o, op, [/** @type {Error} */ (e).message]); }
  }
  if (o.source !== 'engine') for (const f of Doc.rules) {
    const more = f(M.song, d, ops); if (!more) continue;
    if (!Array.isArray(more)) { if (Doc.onRefused) Doc.onRefused(more.no); return false; }
    for (const op of more) { const errs = S.checkOp(d, op); if (errs.length) return refuse(o, op, errs); d = O.apply(d, O.clone(op)); }
    ops = ops.concat(more);
  }
  /** @type {Set<string>} */ const before = new Set(S.invariants(M.song)), after = /** @type {string[]} */ (S.invariants(d)).filter(e => !before.has(e));
  if (after.length) return refuse(o, ops[0], after);
  // (a turn that goes on after something was recorded is still one step: apart, below)
  if (o.merge && o.history !== false && !look) { const on = last(false); if (on >= 0 && on < history.length - 1 && history[on].merge === o.merge) apart(on); }
  const tries = !!o.trial && !taking, base = trial?.base;
  // (a copy: code that is not converted yet may write in the song itself)
  if (tries && !trial) trial = { base: O.clone(M.song), again: new Map() };
  if (tries && trial) trial.again.set(o.again ? String(o.label) : '', o.again);
  // (WAS is the song without what is only tried, and so are the ops that undo these)
  const was = tries ? M.song : under(ops), inv = O.invertAll(was, ops);
  if (ops.some(whole)) ++songs;
  M.song = d; shadow = O.applyAll(/** @type {Song} */ (shadow), O.clone(ops));
  if (trial && O.equal(M.song, trial.base)) trial = null;
  if (taking) taken(ops, inv);
  const hand = !!look && ops.every(inHand);
  const recorded = o.history !== false && !taking && !tries && !hand ? O.clone(ops) : [];
  const step = recorded.length ? ownStep(was, recorded, inv) : inv;
  /** @type {Op[] | undefined} */ let others;
  if (taking || tries) others = [];
  else if (look && !recorded.length) others = hand || o.source === 'engine' || o.played || o.settles ? passing(ops, was) : [];
  // (what was tried is written now after all, and nobody was told of it)
  else if (base && !trial && was !== base) others = O.diff(base, was).concat(ops);
  if (recorded.length) {
    const top = history[history.length - 1];
    if (o.merge && top && !look && top.merge === o.merge) { top.ops = top.ops.concat(recorded); top.inv = O.clone(step).concat(top.inv); }
    else others = record({ label: o.label || 'EDIT', ops: recorded, inv: O.clone(step), merge: o.merge || null, heard: o.source === 'engine' }, was) || others;
    if (o.source === 'engine') for (const l of played) l.push({ label: o.label || 'ENGINE', ops: recorded, step: history[history.length - 1] });
    trim();
    future.length = 0;
  }
  if (o.source === 'remote') shared = true;
  if (Doc.log) Doc.log.push({ label: o.label, ops, source: o.source || 'user' });
  changed(o.source || 'user', ops, recorded, { played: !!o.played, look: taking, others });
  return true;
};
// what belongs to a step already made, and was not ready then (the levels of a song that plays): no step of its own, so
// that step's undo and redo have it too
Doc.settle = (ops, step) => {
  /** @type {Op[]} */ let back = [];
  try { back = O.invertAll(M.song, ops); } catch { /* refused below */ }
  if (!Doc.dispatch(ops, { label: step?.label, history: false, settles: true })) return false;
  if (step && history.includes(step)) { step.ops = step.ops.concat(O.clone(ops)); step.inv = O.clone(back).concat(step.inv); }
  return true;
};
/** @param {DispatchOpts} o @param {Op} op @param {string[]} errs @returns {false} */
function refuse(o, op, errs) {
  const msg = (o.label || 'EDIT') + ' refused: ' + O.describe(op) + ': ' + errs.slice(0, 3).join('; ');
  Doc.errors.push(msg);
  if (typeof console !== 'undefined') (window.S88Faults || console).error(msg);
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
    const next = O.applyAll(base, O.clone(ops));
    if (S.invariants(next).length <= S.invariants(base).length) { trial.base = next; return base; }
  } catch { /* its place is not there */ }
  trial = null;
  return M.song;
}
/** it is taken off, and returned @returns {{ ops: Op[], back: Op[], base: Song, again: (() => unknown)[] | null, who: Who[] } | null} */
function lift() {
  if (!trial) return null;
  const { base } = trial, ops = O.diff(base, M.song), back = O.diff(M.song, base), again = trial.again.has('') ? null : /** @type {(() => unknown)[]} */ ([...trial.again.values()]);
  trial = null;
  M.song = base; shadow = O.applyAll(/** @type {Song} */ (shadow), O.clone(back));
  return { ops, back, base, again, who: O.clone(whos) };
}
/** what is off for as long as a command takes that has to wait for something @type {{ back: Op[], dropped?: boolean } | null} */
let resting = null;
/** all that stands around a place, by name, and which track it is on @param {Song} song @param {Path} path @param {Who[]} who */
const around = (song, path, who) => {
  let x = /** @type {any} */ (song);
  const names = path.map(k => { x = x?.[k]; return Array.isArray(x) ? 0 : x?.id ?? x?.name ?? 0; });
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
  /** @type {any} */ let got;
  try { got = work(); }
  finally {
    if (typeof got?.then === 'function') { resting = l; got.then(again, again); }
    else again();
  }
  return got;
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
  const l = /** @type {NonNullable<typeof look>} */ (look);
  l.ops = l.ops.concat(O.clone(ops)); l.inv = O.clone(inv).concat(l.inv);
};
/** the room that is open takes what it needs */
function take() {
  const top = history[history.length - 1] || null;
  look = { song: O.clone(M.song), ops: [], inv: [], now: M.song, top, merge: top?.merge };
  Doc.seal(); ++looks;
  taking = true;
  let done = false;
  try { const got = /** @type {NonNullable<typeof open>} */ (open).work(); done = true; return got; }
  finally {
    Doc.sync();
    taking = false;
    if (!done || !look.ops.length) drop(); else look.now = M.song;
  }
}
/** the checkpoint is put back */
function drop() {
  const { song, ops, inv, top, merge } = /** @type {NonNullable<typeof look>} */ (look);
  look = null; ++looks;
  if (top) top.merge = merge;
  if (!ops.length) return;
  M.song = song; shadow = O.clone(song);
  changed('undo', inv, [], { look: true, others: [] });
}
/** what is only looked at leaves the song. False: there is nothing, or it is kept */
function out() {
  if (!look || taking) return false;
  Doc.sync();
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
  const l = /** @type {NonNullable<typeof look>} */ (look), done = /** @type {Op[]} */ ([]);
  try { l.now = O.applyAll(l.now, O.clone(ops)); } catch { return done; /* (it was written since: it will be kept) */ }
  for (const op of ops) {
    if (O.equal(O.get(l.song, op.path), O.get(was, op.path)) && !S.checkOp(l.song, op).length) {
      const next = O.apply(l.song, O.clone(op));
      if (S.invariants(next).length <= S.invariants(l.song).length) { l.song = next; done.push(op); }
    }
    was = O.apply(was, op);
  }
  return done;
}
/** all that is new to others when the song NOW is kept: the look, and what was written in it with no step @param {Song} now */
const untold = now => { const l = /** @type {NonNullable<typeof look>} */ (look); return l.ops.concat(O.diff(l.now, now)); };
/** a step of undo, made in the song WAS. It keeps what was only looked at, and has it in it: then all of it is returned
 * @param {HistoryEntry} e @param {Song} was */
const record = (e, was) => {
  const kept = look, others = kept ? untold(was).concat(e.ops) : undefined;
  if (kept) {
    e.label = open?.label || e.label;
    e.ops = kept.ops.concat(e.ops); e.inv = e.inv.concat(kept.inv);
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
    open = { label, work, has, back: Doc.here?.() };
    if (has()) return undefined;
    try { return /** @type {T} */ (take()); }
    finally { if (!look) open = null; }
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
  if (history.length - from < 2) { if (history.length > from) history[history.length - 1].label = label; trim(); return; }
  const { ops, inv } = takeRun(from);
  history.push({ label, ops, inv, merge: null }); trim();
};
// a run of commands (a script, a console line): the song looked at for changes made in place once before and once
// after, not before each command (that look walks the whole song: 89% of a script's time). Nested runs count.
// same: nothing has been changed in place since the last look (one hand still on one knob of a lab), so none is needed
let quiet = 0, held = 0;
/** what is recorded while a hand holds something, for each such hold @type {Set<{ label: string, ops: Op[], step: HistoryEntry }[]>} */
const played = new Set();
/** the steps let go past the limit, and those that are undone @type {WeakSet<HistoryEntry>} */ const gone = new WeakSet(), undone = new WeakSet();
Doc.loads = 0;
Doc.begin = same => { if (!quiet++ && !same) Doc.sync(); };
Doc.end = same => { if (quiet === 1 && !same) Doc.sync(); if (quiet > 0) --quiet; };
// the oldest steps let go past the limit, but never inside a run: a script of 180 commands in a session with a full
// history is still one undo step (Doc.collapse counts from where the run began, and lets go after)
function trim() { if (!quiet && !held) while (history.length > LIMIT) gone.add(/** @type {HistoryEntry} */ (history.shift())); }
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
  const own = apart(from);
  if (own < history.length) Doc.collapse(own, label || history[history.length - 1].label);
};
/** where the last step is that the engine recorded, or that it did not @param {boolean} heard */
function last(heard) { let i = history.length; while (--i >= 0 && !!history[i].heard !== heard); return i; }
/** of the steps since FROM those that the engine recorded are put first: where the others begin. Steps that hang on one another
 * keep their order, and the others are those after the last recorded one @param {number} from */
function apart(from) {
  const all = history.slice(from), heard = all.filter(e => e.heard), own = from + heard.length, order = heard.concat(all.filter(e => !e.heard));
  if (order.every((e, i) => e === all[i])) return own;
  try {
    let song = O.applyAll(still(), all.reverse().flatMap(e => O.clone(e.inv)));
    const back = order.map(e => { const inv = O.invertAll(song, e.ops); song = O.applyAll(song, O.clone(e.ops)); return inv; });
    if (O.equal(song, still())) {
      order.forEach((e, i) => { e.inv = back[i]; });
      history.splice(from, order.length, ...order);
      return own;
    }
  } catch { /* its place is not there without the other */ }
  return last(true) + 1;
}

// changes made in place since the last look, as one undo step
Doc.sync = (label) => {
  if (!M.song) return false;
  if (!shadow) { shadow = O.clone(M.song); return false; }
  const ops = O.diff(shadow, M.song);
  lookedAt = performance.now();
  if (!ops.length) return false;
  const tries = !!trial, inv = O.invertAll(shadow, ops);
  /** @type {string[]} */ const errs = S.validate(M.song);
  if (errs.length) Doc.errors.push('an edit in place left the song invalid: ' + errs.slice(0, 3).join('; '));
  // (UNDER looks at the song as it was)
  const now = M.song;
  M.song = shadow;
  const was = under(ops);
  M.song = now;
  shadow = O.clone(M.song);
  if (taking) { taken(ops, inv); changed('inplace', ops, [], { look: true, others: [] }); return true; }
  const others = record({ label: label || 'EDIT', ops, inv: tries ? O.invertAll(was, ops) : inv, inPlace: true }, was); trim();
  if (ops.some(whole)) ++songs;
  future.length = 0;
  if (Doc.log) Doc.log.push({ label: label || 'EDIT', ops, source: 'inplace' });
  changed('inplace', ops, ops, { others });
  return true;
};

/** @param {Op[]} ops */
const replay = (ops) => { if (ops.some(whole)) ++songs; M.song = O.applyAll(M.song, O.clone(ops)); shadow = O.applyAll(/** @type {Song} */ (shadow), O.clone(ops)); };
// Rewind a failed run before collapse can evict the oldest undo entry.
// Replay the same inverses and notify the same listeners as a grouped undo,
// but keep the redo branch that existed before the first command.
Doc.cancelRun = (from, redo) => {
  if (from<0 || from>=history.length) return;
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
  Doc.onRefused?.('Somebody else has changed this since. It stays as it is');
  return false;
}
Doc.undo = () => {
  if (Doc.refuseEdit?.()) return null;
  Doc.sync();
  if (!history.length) return null;
  return without(() => {
    const e = /** @type {HistoryEntry} */ (history.pop());
    if (!clear(e.inv, e.ops)) return null;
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
    const e = future.pop();
    if (!e || !clear(e.ops, e.inv)) return null;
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
Doc.clearHistory = () => { Doc.sync(); history.length = 0; future.length = 0; };
// the engine's edits: host automation and the pattern playing (no undo step), recorded notes (one)
Doc.fromEngine = (ops, label) => Doc.dispatch(ops, { label: label || 'ENGINE', history: !!label, source: 'engine' });
// the engine's song (after recording or slicing): the difference, as ops
// TAKE: which recording it was. All that is played into one recording is one step, so Undo takes the recording back
Doc.engineSong = (song, label, take) => {
  const next = S.migrate(song);
  const ops = O.diff(M.song, next);
  if (!ops.length) return false;
  return Doc.dispatch(ops, { label: label || 'RECORDED', source: 'engine', merge: take ? 'take+' + take : null });
};
Doc.shadowEquals = () => O.equal(shadow, M.song);
Doc._shadow = () => shadow; // for the tests: what the kernel last saw
})();
