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
/** @param {string} why @param {Op[]} ops @param {Op[]} recorded @param {{ played?: boolean, look?: boolean }} [more] */
const changed = (why, ops = [], recorded = ops, more = {}) => {
  if (M.commit) M.commit();
  for (const f of Doc.listeners) f(why, ops, recorded, more);
};

// A temporary song gets its own undo branches. Detach the entries so even a
// merge cannot change them, and listeners still recognise the recorded ops.
// A checkpoint is already valid. Restore it before notifying any listeners.
Doc.checkpoint = () => {
  Doc.sync();
  const song = O.clone(M.song), open = look;
  look = null;
  const undo = history.splice(0), redo = future.splice(0);
  return () => {
    M.song = song;
    shadow = O.clone(song);
    look = open;
    // Switching songs releases controls and seals the last gesture.
    // Let those listeners finish on the temporary history.
    try { changed('engine', [O.set([], song)], []); }
    finally {
      history.splice(0, history.length, ...undo);
      future.splice(0, future.length, ...redo);
    }
  };
};

let shared = false; // (somebody else has changed this song: see clear)
// a song in: migrated, the history cleared (or, with undo, one step that puts the old song back)
Doc.load = (song, o = {}) => {
  let s = S.migrate(song);
  if (o.undoable && M.song) return Doc.dispatch([O.set([], s)], { label: o.label || 'OPEN' });
  // A fresh load bypasses dispatch and its checks.
  if (s.theory?.own !== undefined) {
    const errors = S.validate(s).filter(e => e.startsWith('theory.'));
    if (errors.length) return refuse(o, O.set(['theory'], s.theory), errors);
  }
  for (const f of Doc.rules) { const more = f(null, s); if (Array.isArray(more)) for (const op of more) if (!S.checkOp(s, op).length) s = O.apply(s, O.clone(op)); }
  M.song = s; shadow = O.clone(s); look = null;
  if (!o.keepHistory) { history.length = 0; future.length = 0; }
  ++Doc.loads; shared = false;
  changed('load'); return true;
};
Doc.ensure = () => { if (!shadow && M.song) { M.song = S.migrate(M.song); shadow = O.clone(M.song); } };

// ops in: checked, applied, remembered. o: {label, history (default true), source ('user' | 'engine'), merge (a key:
// consecutive dispatches with the same key are one undo step, a drag)}. Returns true when applied.
Doc.dispatch = (ops, o = {}) => {
  if (!ops || !ops.length) return false;
  if (o.source !== 'engine' && Doc.refuseEdit?.()) return false;
  Doc.ensure(); if (!quiet) Doc.sync();
  // (another song comes: what was only looked at does not go with this one)
  if (!taking && ops.some(op => !op.path.length)) Doc.lookDone();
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
  if (o.merge && o.history !== false && !taking) { const on = last(false); if (on >= 0 && on < history.length - 1 && history[on].merge === o.merge) apart(on); }
  const inv = O.invertAll(M.song, ops);
  M.song = d; shadow = O.applyAll(/** @type {Song} */ (shadow), O.clone(ops));
  if (taking) taken(ops, inv);
  const recorded = o.history !== false && !taking ? O.clone(ops) : [];
  if (recorded.length) {
    const top = history[history.length - 1];
    if (o.merge && top && top.merge === o.merge) { top.ops = top.ops.concat(recorded); top.inv = O.clone(inv).concat(top.inv); }
    else { record({ label: o.label || 'EDIT', ops: recorded, inv: O.clone(inv), merge: o.merge || null, heard: o.source === 'engine' }); trim(); }
    future.length = 0;
    if (o.source === 'engine') for (const l of played) l.push({ label: o.label || 'ENGINE', ops: recorded });
  }
  if (/** @type {any} */ (o.source) === 'remote') shared = true;
  if (Doc.log) Doc.log.push({ label: o.label, ops, source: o.source || 'user' });
  changed(o.source || 'user', ops, recorded, { played: !!o.played, look: taking });
  return true;
};
// what belongs to a step already made, and was not ready then (the levels of a song that plays): no step of its own, so
// that step's undo and redo have it too
Doc.settle = (ops, step) => {
  if (!Doc.dispatch(ops, { label: step?.label, history: false })) return false;
  if (step && history.includes(step)) step.ops = step.ops.concat(O.clone(ops));
  return true;
};
/** @param {DispatchOpts} o @param {Op} op @param {string[]} errs @returns {false} */
function refuse(o, op, errs) {
  const msg = (o.label || 'EDIT') + ' refused: ' + O.describe(op) + ': ' + errs.slice(0, 3).join('; ');
  Doc.errors.push(msg);
  if (typeof console !== 'undefined') console.error(msg);
  return false;
}
// ======================================================================= a look
// A room (a rack, a studio) may need a track and a sound before there is anything to see. What it takes to open is a LOOK: it
// is in the song, so that it is heard, but it is no step of undo, and Doc.own is the song without it. When the room is closed
// (Doc.lookDone) the song is as it was. The first step that changes a part of what was taken keeps it: at the end all from that
// step on is one step, with the look under it. Doc.keep keeps it with nothing changed (Use), which is a step itself.
/** first: the step that keeps it. before: the last step there was @type {{ entry: HistoryEntry, first: HistoryEntry | null, before: HistoryEntry | null } | null} */
let look = null;
let taking = false;
/** @param {Op[]} ops @param {Op[]} inv */
const taken = (ops, inv) => {
  const e = /** @type {NonNullable<typeof look>} */ (look).entry;
  e.ops = e.ops.concat(O.clone(ops)); e.inv = O.clone(inv).concat(e.inv);
};
/** is path A inside B, or B inside A? @param {Path} a @param {Path} b */
const joined = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); ++i) if (a[i] !== b[i]) return false; return true; };
/** does OP change what WAS changed? A splice changes what is in its list from its place on. @param {Op} was @param {Op} op */
const touches = (was, op) => {
  if (!joined(was.path, op.path)) return false;
  const n = was.path.length;
  return was.op === 'set' || op.path.length <= n || Number(op.path[n]) >= /** @type {number} */ (was.at);
};
/** does the step E change what is only looked at? @param {HistoryEntry} e */
const keeps = e => e.ops.some(op => look?.entry.ops.some(was => touches(was, op)));
/** a step of undo: the first that changes what is only looked at keeps it @param {HistoryEntry} e */
const record = e => {
  if (look && !look.first && keeps(e)) look.first = e;
  history.push(e);
};
/** the step E is gone, or is a part of the step NOW @param {HistoryEntry} e @param {HistoryEntry | null} now */
const gone = (e, now) => { if (look && look.first === e) look.first = now; };
/** WORK takes what a room needs to open: LABEL is its name if it is kept @template T @param {string} label @param {() => T} work @returns {T} */
Doc.look = (label, work) => {
  Doc.lookDone(); Doc.sync(); Doc.seal();
  look = { entry: { label, ops: [], inv: [], merge: null }, first: null, before: history[history.length - 1] || null };
  taking = true;
  let done = false;
  try { const got = work(); Doc.sync(); done = true; return got; }
  finally { taking = false; if (!done) Doc.lookDone(); }
};
/** the room is closed. True: what it took has gone again */
Doc.lookDone = () => {
  if (!look || taking) return false;
  Doc.sync();
  const { entry, first, before } = look, own = Doc.own();
  // (something else in the song uses it by now, a design say, or somebody else has written in it: then it stays)
  const used = !first && (!whole(entry.inv, entry.ops) || S.invariants(own).some((/** @type {string} */ e) => !S.invariants(M.song).includes(e)));
  look = null;
  if (used) history.splice(history.indexOf(/** @type {HistoryEntry} */ (before)) + 1, 0, entry);
  if (first) under(entry, first);
  if (first || used || !entry.ops.length) return false;
  replay(entry.inv);
  // (what was undone of it cannot be done again without it)
  let last = future.length;
  while (last && !future[last - 1].ops.some(op => entry.ops.some(was => touches(was, op)))) --last;
  future.splice(0, last);
  changed('undo', entry.inv, [], { look: true });
  return true;
};
/** the look ENTRY and all from the step FIRST on, one step @param {HistoryEntry} entry @param {HistoryEntry} first */
function under(entry, first) {
  const at = history.indexOf(first);
  if (at < 0) return;
  Doc.collapse(at, entry.label);
  if (first === entry) return;
  const e = history[at];
  e.ops = entry.ops.concat(e.ops); e.inv = e.inv.concat(entry.inv); e.merge = null;
}
/** is there something in the song that is only looked at? */
Doc.looked = () => !!look && !look.first && look.entry.ops.length > 0;
/** it stays, as it is */
Doc.keep = () => {
  Doc.sync();
  if (!look || !Doc.looked()) return false;
  history.push(look.first = look.entry); trim(); future.length = 0;
  changed('user', [], look.entry.ops);
  return true;
};
/** the song without what is only looked at: what is kept of it */
Doc.own = () => look && Doc.looked() && whole(look.entry.inv, look.entry.ops) ? O.applyAll(M.song, O.clone(look.entry.inv)) : M.song;

/** @param {number} from */
function takeRun(from) {
  const entries=history.splice(from);
  const ops=entries.flatMap(e=>e.ops), inv=entries.reverse().flatMap(e=>e.inv);
  return {ops,inv,entries};
}
// (SPL, 53) the undo steps made since history had `from`, made one (a script's RUN: one step, whatever it ran)
Doc.collapse = (from, label) => {
  if (history.length - from < 2) { if (history.length > from) history[history.length - 1].label = label; trim(); return; }
  const { ops, inv, entries } = takeRun(from), e = { label, ops, inv, merge: null };
  for (const x of entries) gone(x, e);
  history.push(e); trim();
};
// a run of commands (a script, a console line): the song looked at for changes made in place once before and once
// after, not before each command (that look walks the whole song: 89% of a script's time). Nested runs count.
// same: nothing has been changed in place since the last look (one hand still on one knob of a lab), so none is needed
let quiet = 0, held = 0;
/** what is recorded while a hand holds something, for each such hold @type {Set<{ label: string, ops: Op[] }[]>} */
const played = new Set();
Doc.loads = 0;
Doc.begin = same => { if (!quiet++ && !same) Doc.sync(); };
Doc.end = same => { if (quiet === 1 && !same) Doc.sync(); if (quiet > 0) --quiet; };
// the oldest steps let go past the limit, but never inside a run: a script of 180 commands in a session with a full
// history is still one undo step (Doc.collapse counts from where the run began, and lets go after)
function trim() { if (!quiet && !held) while (history.length > LIMIT) history.shift(); }
// the end of a gesture: the next dispatch with the same merge key starts a new undo step
Doc.seal = () => { const top = history[history.length - 1]; if (top) top.merge = null; };
// a gesture under one hand (a knob turned): MARK where it starts, GATHER when it is let go, and all the hand did between is one
// step. What the engine recorded meanwhile (notes) is no part of it, and comes under it: undo takes the turn back, then the notes
Doc.mark = () => { Doc.seal(); return history[history.length - 1] || null; };
Doc.gather = mark => {
  const from = mark ? history.indexOf(mark) + 1 : 0;
  // (the step it began after has been undone meanwhile: there is nothing to say which steps are the hand's)
  if (mark && !from && history.length < LIMIT) return;
  const own = apart(from);
  if (own < history.length) Doc.collapse(own, history[history.length - 1].label);
};
/** where the last step is that the engine recorded, or that it did not @param {boolean} heard */
function last(heard) { let i = history.length; while (--i >= 0 && !!history[i].heard !== heard); return i; }
/** of the steps since FROM those that the engine recorded are put first: where the others begin. Steps that hang on one another
 * keep their order, and the others are those after the last recorded one @param {number} from */
function apart(from) {
  const all = history.slice(from), heard = all.filter(e => e.heard), own = from + heard.length, order = heard.concat(all.filter(e => !e.heard));
  if (order.every((e, i) => e === all[i])) return own;
  try {
    let song = O.applyAll(M.song, all.reverse().flatMap(e => O.clone(e.inv)));
    const back = order.map(e => { const inv = O.invertAll(song, e.ops); song = O.applyAll(song, O.clone(e.ops)); return inv; });
    if (O.equal(song, M.song)) {
      order.forEach((e, i) => { e.inv = back[i]; });
      history.splice(from, order.length, ...order);
      if (look?.first && look.first !== look.entry && order.includes(look.first)) look.first = order.find(keeps) || look.first;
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
  if (!ops.length) return false;
  const inv = O.invertAll(shadow, ops);
  /** @type {string[]} */ const errs = S.validate(M.song);
  if (errs.length) Doc.errors.push('an edit in place left the song invalid: ' + errs.slice(0, 3).join('; '));
  shadow = O.clone(M.song);
  if (taking) { taken(ops, inv); changed('inplace', ops, [], { look: true }); return true; }
  record({ label: label || 'EDIT', ops, inv, inPlace: true }); trim();
  future.length = 0;
  if (Doc.log) Doc.log.push({ label: label || 'EDIT', ops, source: 'inplace' });
  changed('inplace', ops);
  return true;
};

/** @param {Op[]} ops */
const replay = (ops) => { M.song = O.applyAll(M.song, O.clone(ops)); shadow = O.applyAll(/** @type {Song} */ (shadow), O.clone(ops)); };
// Rewind a failed run before collapse can evict the oldest undo entry.
// Replay the same inverses and notify the same listeners as a grouped undo,
// but keep the redo branch that existed before the first command.
Doc.cancelRun = (from, redo) => {
  if (from<0 || from>=history.length) return;
  const {ops,inv,entries}=takeRun(from);
  for (const e of entries) gone(e, null);
  replay(inv);
  future.splice(0,future.length,...redo);
  changed('undo',inv,ops);
};
// what a hand does until it is let go: keep it, or cancel it, which leaves both undo and redo as they were before it. No old
// step is let go of meanwhile, so none is missing after a cancel
Doc.provisional = () => {
  Doc.mark();
  const first = history[history.length - 1] || null, redo = future.slice(), song = Doc.loads;
  /** @type {{ label: string, ops: Op[] }[]} */ const heard = [];
  played.add(heard);
  let open = true;
  const shut = () => { open = false; --held; played.delete(heard); trim(); };
  ++held;
  return {
    keep() { if (open) shut(); },
    cancel() {
      if (!open) return;
      Doc.sync();
      // (another song has come since: there is nothing of this one to take back)
      if (song === Doc.loads) Doc.cancelRun(first ? history.indexOf(first) + 1 : 0, redo);
      shut();
      // (what was recorded meanwhile is no part of what the hand did)
      if (song === Doc.loads) for (const { label, ops } of heard) Doc.dispatch(ops, { label, source: 'engine' });
    },
  };
};
// Playing together (app/jam.js), a step may have written the whole of a pattern that somebody else has changed since: to undo
// it would take their notes away. There and back again must be the song as it is now. If it is not, the step stays as it is
/** @param {Op[]} there @param {Op[]} back */
function whole(there, back) {
  if (!shared) return true;
  try { return O.equal(O.applyAll(O.applyAll(M.song, there), back), M.song); } catch { return false; /* its place is not there any more */ }
}
/** @param {Op[]} there @param {Op[]} back */
function clear(there, back) {
  if (whole(there, back)) return true;
  Doc.onRefused?.('Somebody else has changed this since. It stays as it is');
  return false;
}
Doc.undo = () => {
  if (Doc.refuseEdit?.()) return null;
  Doc.sync();
  if (!Doc.canUndo()) return null;
  // (what was kept in a room that is still open is looked at again)
  if (look && history[history.length - 1] === look.entry) { history.pop(); look.first = null; changed('undo'); return look.entry.label; }
  const e = /** @type {HistoryEntry} */ (history.pop());
  gone(e, null);
  if (!clear(e.inv, e.ops)) return null;
  replay(e.inv);
  future.push(e);
  changed('undo', e.inv, e.ops);
  return e.label;
};
Doc.redo = () => {
  if (Doc.refuseEdit?.()) return null;
  Doc.sync();
  const e = future.pop();
  if (!e || !clear(e.ops, e.inv)) return null;
  replay(e.ops);
  record(e);
  changed('redo', e.ops);
  return e.label;
};
// (what was done before a room was opened is not undone under it)
Doc.canUndo = () => history.length > 0 && !(look && !look.first && history[history.length - 1] === look.before);
Doc.canRedo = () => future.length > 0;
Doc.clearHistory = () => { Doc.sync(); history.length = 0; future.length = 0; if (look) look.before = null; };
// the engine's edits: host automation and the pattern playing (no undo step), recorded notes (one)
Doc.fromEngine = (ops, label) => Doc.dispatch(ops, { label: label || 'ENGINE', history: !!label, source: 'engine' });
// the engine's song (after recording or slicing): the difference, as ops
Doc.engineSong = (song, label) => {
  const next = S.migrate(song);
  const ops = O.diff(M.song, next);
  if (!ops.length) return false;
  return Doc.dispatch(ops, { label: label || 'RECORDED', source: 'engine' });
};
Doc.shadowEquals = () => O.equal(shadow, M.song);
Doc._shadow = () => shadow; // for the tests: what the kernel last saw
})();
