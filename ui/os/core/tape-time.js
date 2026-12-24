// THE TAPE TABLE in time (docs/TAPE-TABLE.md): the stretches of the loop between what stands along it, as lengths of music. A
// loop by the song's clock is so many sixteenths long, so a stretch of it is its share of them: a head three beats of tape
// after another plays what that one played three beats later, at any tempo and whichever way the tape runs. Nothing here delays
// anything: a length is kept by where a head stands.
//   A head, or a thing that stands beside the tape, may be kept a length from another: after: 'h0' or 't3', gap: sixteenths (less
//   than nothing: before it). What holds the tape stays where it is, and those kept by it go along the tape with it.
//   say(steps) -> '3 beats', '1/8 triplet', '2 bars 1 beat'     LENGTHS: the usual ones, [name, sixteenths]
//   near(steps, grid) -> the nearest length on a grid (0: none)
//   gap(a, b, steps) -> how long the tape runs from the place a to the place b, in sixteenths
//   item(table, id) -> what goes by that name                    placed(x): it stands at a place along the tape
//   stops(table, more) -> the ids the loop is divided at, in order along it
//   keep(table, steps, path) -> { table, off }                   each at its length, or as it was: off, the ids with no room for it
//   free(table, id, s, path) -> whether it could stand at the place s
// Pure. Defines window.S88TapeTime.
(function (root) {
'use strict';
const Path = /** @type {any} */ (root.S88TapePath || (typeof require !== 'undefined' ? require('./tape-path.js') : null));
const LENGTHS = /** @type {[string, number][]} */ ([['1/16', 1], ['1/8 triplet', 4 / 3], ['1/8', 2], ['1/4 triplet', 8 / 3], ['1/8 dotted', 3], ['1 beat', 4], ['1 1/2 beats', 6], ['2 beats', 8], ['3 beats', 12], ['1 bar', 16], ['5 beats', 20], ['7 beats', 28], ['2 bars', 32], ['3 bars', 48], ['4 bars', 64], ['8 bars', 128], ['16 bars', 256]]);
const GRIDS = /** @type {[string, number][]} */ ([['Off', 0], ['1/16', 1], ['1/8 triplet', 4 / 3], ['1/8', 2], ['1/4 triplet', 8 / 3], ['1 beat', 4], ['2 beats', 8], ['1 bar', 16]]);
const same = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b) < 2e-3, one = (/** @type {number} */ s) => { const v = Math.round((s - Math.floor(s)) * 1e10) / 1e10; return v >= 1 ? 0 : v; };
const some = (/** @type {number} */ n, /** @type {string} */ what) => n + ' ' + what + (n === 1 || n === 0.5 ? '' : 's');
/** @param {number} steps */
function say(steps) {
  const sign = steps < -1e-9 ? '\u2212' : '', s = Math.abs(steps), known = LENGTHS.find(l => same(l[1], s)); if (known) return sign + known[0];
  const beats = s / 4, whole = Math.round(beats);
  if (same(whole * 4, s)) { const bars = Math.floor(whole / 4), left = whole % 4; return sign + (!bars ? some(left, 'beat') : some(bars, 'bar') + (left ? ' ' + some(left, 'beat') : '')); }
  if (same(Math.round(s), s)) { const n = Math.floor(beats), q = Math.round(s) % 4, bars = Math.floor(n / 4), part = q === 2 ? '1/2' : q + '/4'; return sign + (bars ? some(bars, 'bar') + ' ' : '') + (n % 4 ? n % 4 + ' ' : '') + part + (n % 4 ? ' beats' : ' beat'); }
  return sign + (beats < 16 ? Math.round(beats * 100) / 100 + ' beats' : Math.round(beats / 4 * 100) / 100 + ' bars');
}
/** @param {number} steps @param {number} grid */
const near = (steps, grid) => (grid > 0 ? Math.round(steps / grid) * grid : steps);
const gap = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ steps) => { const d = b - a; return (d - Math.floor(d)) * steps; };
const item = (/** @type {any} */ t, /** @type {string} */ id) => (id && id[0] === 'h' ? t.heads : id && id[0] === 't' ? t.things : [])[+String(id).slice(1)];
const placed = (/** @type {any} */ x) => !!x && !Path.wraps(x) && !Path.free(x);
const ids = (/** @type {any} */ t) => [...t.heads.map((/** @type {any} */ _x, /** @type {number} */ k) => 'h' + k), ...t.things.map((/** @type {any} */ _x, /** @type {number} */ k) => 't' + k)];
/** @param {any} t @param {string[]} [more] @returns {string[]} */
function stops(t, more = []) {
  const on = new Set(more.filter(id => item(t, id) && !Path.free(item(t, id)) && !item(t, id).off)); for (const id of ids(t)) { const x = item(t, id); if ((id[0] === 'h' && x.kind !== 'OFF') || x.kind === 'MARK') on.add(id); if (x.after && item(t, x.after)) { on.add(id); on.add(x.after); } }
  return [...on].sort((a, b) => item(t, a).at - item(t, b).at);
}
/** @param {any} t @param {string[]} not @param {any} path */
const others = (t, not, path) => ids(t).filter(id => !not.includes(id)).map(id => { const x = item(t, id); return placed(x) ? Path.body(path, x, x.at) : Path.round(x); });
const clear = (/** @type {any} */ b, /** @type {any[]} */ set, /** @type {any} */ path) => set.every(o => Path.between(o, b) >= 0) && (!b.off || Path.nearest(path, b.x0, b.y0, b.z, 999).d >= b.off - 0.02);
/** @param {any} t @param {string} id @param {number} s @param {any} [path] */
const free = (t, id, s, path = Path.solve(t)) => clear(Path.body(path, item(t, id), s), others(t, [id], path), path);

/** @param {any} t @param {number} steps the loop's length @param {any} [path] @param {boolean} [open] nothing is in the way (a hill) */
function keep(t, steps, path, open = false) {
  const kids = new Map(), off = /** @type {string[]} */ ([]); for (const id of ids(t)) { const x = item(t, id); if (x.after && placed(x) && item(t, x.after) && x.after !== id && !Path.free(item(t, x.after))) kids.set(x.after, [...(kids.get(x.after) || []), id]); }
  if (!kids.size) return { table: t, off };
  t = { ...t, heads: t.heads.slice(), things: t.things.slice() }; const set = (/** @type {string} */ id, /** @type {number} */ at) => { const l = id[0] === 'h' ? t.heads : t.things, k = +id.slice(1); if (Math.abs(l[k].at - at) > 1.5e-10) l[k] = { ...l[k], at }; };
  for (const lead of ids(t)) { const x = item(t, lead); if (!kids.has(lead) || (x.after && item(t, x.after) && kids.get(x.after)?.includes(lead))) continue; // (from the one that is kept by none)
    /** @type {{id: string, d: number}[]} */ const all = []; const go = (/** @type {string} */ id, /** @type {number} */ d) => { for (const q of kids.get(id) || []) { const g = item(t, q).gap || 0; if (Math.abs(g) >= steps - 1e-6 || all.some(e => e.id === q)) { off.push(q); continue; } all.push({ id: q, d: d + g / steps }); go(q, d + g / steps); } }; go(lead, 0); if (!all.length) continue;
    if (open) { for (const e of all) set(e.id, one(x.at + e.d)); continue; }
    path = path || Path.solve(t); const moves = placed(x), team = moves ? [{ id: lead, d: 0 }, ...all] : all, out = others(t, team.map(e => e.id), path);
    const fits = (/** @type {number} */ s, /** @type {{id: string, d: number}[]} */ list, /** @type {any[]} */ set_) => { const down = /** @type {any[]} */ ([]); for (const e of list) { const b = Path.body(path, item(t, e.id), one(s + e.d)); if (!down.every(o => Path.between(o, b) >= 0) || !clear(b, set_, path)) return false; down.push(b); } return true; };
    let s = /** @type {number | null} */ (fits(x.at, team, out) ? x.at : null); // (all of them along the tape together, as little as will do)
    if (s == null && moves) { const step = Math.max(0.5, path.length / 1200) / path.length; for (let i = 1; s == null && i * step <= 0.5; ++i) for (const d of [i, -i]) if (fits(x.at + d * step, team, out)) { let lo = (i - 1) * Math.sign(d) * step, hi = d * step; for (let q = 0; q < 10; ++q) { const m = (lo + hi) / 2; if (fits(x.at + m, team, out)) hi = m; else lo = m; } s = one(x.at + hi); break; } }
    if (s != null) { if (s !== x.at) set(lead, s); for (const e of team) if (e.id !== lead) set(e.id, one(s + e.d)); continue; }
    const still = team.filter(e => e.id !== lead); // (not all: as many as can)
    for (const e of still) { const set_ = others(t, [e.id], path); if (fits(x.at, [e], set_)) set(e.id, one(x.at + e.d)); else off.push(e.id); }
  }
  return { table: t, off };
}
root.S88TapeTime = { LENGTHS, GRIDS, say, near, gap, item, placed, ids, stops, free, keep, one };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapeTime;
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
