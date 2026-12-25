// @ts-check
// LOCK AND UNLOCK, as a machine with no page in it (docs/ZUI.md, 4). Events in, a state out; the host does the moving and says when it has
// arrived. One gesture changes the lock at most once: after it has, nothing more happens until the gesture ends. MIT
(function (root) {
'use strict';
/** @typedef {import('./index').LockState} LockState */
/** @typedef {import('./index').LockEvent} LockEvent */
/** @typedef {import('./index').LockTraits} LockTraits */
const LINE = { near: 0.45, away: 0.4, rest: 0.8, during: 0.92, out: 0.6, outOwn: 0.45 };
/** @param {{ traits: (id: string) => LockTraits | null }} o traits: what can lock; null for what cannot */
function create(o) {
  /** @type {LockState} */ let state = 'free';
  /** @type {string | null} */ let id = null;
  let spent = false, by = 'press', pull = 1;
  /** a thing it goes on to once it has left this one @type {string | null} */ let next = null;
  const line = () => { const t = id ? o.traits(id) : null; return t && t.zoom !== 'none' ? LINE.outOwn : LINE.out; };
  const to = (/** @type {LockState} */ s, /** @type {string | null} */ who = id) => { state = s; id = s === 'free' ? null : who; pull = 1; };
  /** @param {LockEvent} e */
  function send(e) {
    const was = state, whom = id;
    if (e.type === 'arrived') { if (state === 'locking') to('locked'); else if (state === 'leaving') { const n = next; next = null; if (n) { by = 'press'; to('locking', n); } else to('free'); } }
    else if (e.type === 'press' || e.type === 'key' && e.key === 'Enter') {
      const want = e.type === 'press' ? e.id : e.id || id;
      if (want && o.traits(want)) { if (state === 'free' || state === 'approach') { by = 'press'; to('locking', want); } else if (want !== id) { if (state === 'leaving') next = want; else { next = want; to('leaving'); } } }
    }
    // (one open thing for another, with no way out and in between them)
    else if (e.type === 'swap') { if (state === 'locked' && e.id !== id && o.traits(e.id)) id = e.id; }
    else if (e.type === 'close' || e.type === 'key') { next = null; if (state === 'locked' || state === 'pulling' || state === 'locking') to('leaving'); }
    else if (e.type === 'zoom') {
      if (!spent) {
        if (state === 'free' || state === 'approach') {
          const can = e.facing && o.traits(e.facing) ? e.facing : null, c = e.cover;
          if (can && e.factor > 1 && (c >= LINE.during || e.ended && c >= LINE.rest)) { by = 'zoom'; to('locking', can); spent = true; }
          else if (can && (c > LINE.near || state === 'approach' && id === can && c >= LINE.away)) to('approach', can);
          else to('free');
        } else if (state === 'locking' || state === 'leaving') { next = null; to('free'); spent = true; } // (a new gesture takes the eye back)
        else if (state === 'locked' || state === 'pulling') {
          const t = id ? o.traits(id) : null, own = !!t && t.zoom !== 'none';
          if (e.factor < 1 && (!own || e.edge)) { pull = e.factor; if (e.ended) { if (e.factor < line()) to('leaving'); else to('locked'); } else { state = 'pulling'; } }
          else if (state === 'pulling') to('locked');
        }
      }
      if (e.ended) spent = false;
    }
    return { state, id, changed: state !== was || id !== whom, by };
  }
  return { send, get state() { return state; }, get id() { return id; }, get by() { return by; }, /** the gesture's scale while it is pulled */ get pull() { return pull; }, /** past the line: letting go leaves */ get goes() { return state === 'pulling' && pull < line(); }, line,
    /** the thing is gone from the space */ lose() { next = null; to('free'); } };
}
const api = { create, LINE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasLock = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
