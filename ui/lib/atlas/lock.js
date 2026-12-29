// @ts-check
// LOCK AND UNLOCK, as a machine with no page in it (docs/ZUI.md, 4). A state and an event in, a state out; the host does the moving and says
// when it has arrived. One gesture changes the lock at most once: after it has, nothing more happens until the gesture ends. MIT
/** @typedef {import('./index.js').LockState} LockState */
/** @typedef {import('./index.js').LockEvent} LockEvent */
/** @typedef {import('./index.js').LockTraits} LockTraits */
/** @typedef {import('./index.js').Lock} Lock */
/** what can lock; null for what cannot @typedef {(id: string) => LockTraits | null} Traits */
const LINE = { near: 0.45, away: 0.4, rest: 0.8, during: 0.92, out: 0.6, outOwn: 0.45 };
/** next: a thing it goes on to once it has left this one. pull: the gesture's
 * scale while it is pulled. spent: the gesture has done what it does @type {Lock} */
const FREE = Object.freeze({ state: 'free', id: null, by: 'press', pull: 1, spent: false, next: null });
/** below this letting go leaves @param {Lock} l @param {Traits} traits */
const line = (l, traits) => { const t = l.id ? traits(l.id) : null; return t && t.zoom !== 'none' ? LINE.outOwn : LINE.out; };
/** past the line: letting go leaves @param {Lock} l @param {Traits} traits */
const goes = (l, traits) => l.state === 'pulling' && l.pull < line(l, traits);
const held = (/** @type {Lock} */ l) => l.state === 'locked' || l.state === 'pulling', open = (/** @type {Lock} */ l) => l.state === 'free' || l.state === 'approach';

/** @param {Lock} l @param {LockEvent} e @param {Traits} traits @returns {Lock} */
function next(l, e, traits) {
  const to = (/** @type {LockState} */ state, /** @type {Partial<Lock>} */ more = {}) => ({ ...l, state, pull: 1, ...more, ...(state === 'free' && { id: null }) });
  switch (e.type) {
    case 'arrived': return l.state === 'locking' ? to('locked') : l.state !== 'leaving' ? l
      : l.next ? to('locking', { id: l.next, next: null, by: 'press' }) : to('free');
    case 'lost': return to('free', { next: null });
    // (one open thing for another, with no way out and in between them)
    case 'swap': return l.state === 'locked' && e.id !== l.id && traits(e.id) ? { ...l, id: e.id } : l;
    case 'press': case 'key': {
      if (e.type === 'key' && e.key !== 'Enter') return next(l, { type: 'close' }, traits);
      const want = e.type === 'press' ? e.id : e.id || l.id;
      if (!want || !traits(want)) return l;
      if (open(l)) return to('locking', { id: want, by: 'press' });
      return want === l.id ? l : l.state === 'leaving' ? { ...l, next: want } : to('leaving', { next: want });
    }
    case 'close': return open(l) || l.state === 'leaving' ? { ...l, next: null } : to('leaving', { next: null });
    case 'zoom': return { ...l.spent ? l : zoomed(l, e, traits, to), ...(e.ended && { spent: false }) };
  }
}
/** @param {Lock} l @param {Extract<LockEvent, { type: 'zoom' }>} e @param {Traits} traits @param {(s: LockState, more?: Partial<Lock>) => Lock} to @returns {Lock} */
function zoomed(l, e, traits, to) {
  if (open(l)) {
    const id = e.facing && traits(e.facing) ? e.facing : null, c = e.cover;
    if (id && e.factor > 1 && (c >= LINE.during || e.ended && c >= LINE.rest)) return to('locking', { id, by: 'zoom', spent: true });
    return id && (c > LINE.near || l.state === 'approach' && l.id === id && c >= LINE.away) ? to('approach', { id }) : to('free');
  }
  // (a new gesture takes the eye back)
  if (!held(l)) return to('free', { next: null, spent: true });
  const t = l.id ? traits(l.id) : null, own = !!t && t.zoom !== 'none';
  if (e.factor >= 1 || own && !e.edge) return l.state === 'pulling' ? to('locked') : l;
  return e.ended ? to(e.factor < line(l, traits) ? 'leaving' : 'locked') : { ...l, state: 'pulling', pull: e.factor };
}

/** The machine as a thing that keeps its state, for a host that has no other place for it. now: it is kept elsewhere, and is this
 * @param {{ traits: Traits, now?: () => Lock }} o */
function create(o) {
  let own = FREE;
  const now = o.now || (() => own), { traits } = o;
  return {
    /** @param {LockEvent} e */ send(e) { const was = own; own = next(was, e, traits); return { state: own.state, id: own.id, changed: own.state !== was.state || own.id !== was.id, by: own.by }; },
    lose() { own = next(own, { type: 'lost' }, traits); },
    get state() { return now().state; }, get id() { return now().id; }, get by() { return now().by; }, get pull() { return now().pull; },
    get goes() { return goes(now(), traits); }, line: () => line(now(), traits),
  };
}
export { create, FREE, goes, held, line, LINE, next, open };
