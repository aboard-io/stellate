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
if (!root.S88TapePath && typeof require !== 'undefined') require('./tape-path.js');
const Path = root.S88TapePath;
/** @type {[string, number][]} */
const LENGTHS = [['1/16', 1], ['1/8 triplet', 4 / 3], ['1/8', 2], ['1/4 triplet', 8 / 3], ['1/8 dotted', 3], ['1 beat', 4], ['1 1/2 beats', 6], ['2 beats', 8], ['3 beats', 12], ['1 bar', 16], ['5 beats', 20], ['7 beats', 28], ['2 bars', 32], ['3 bars', 48], ['4 bars', 64], ['8 bars', 128], ['16 bars', 256]];
/** @type {[string, number][]} */
const GRIDS = [['Off', 0], ['1/16', 1], ['1/8 triplet', 4 / 3], ['1/8', 2], ['1/4 triplet', 8 / 3], ['1 beat', 4], ['2 beats', 8], ['1 bar', 16]];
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
/** @param {TapeTableState} t @param {string} id @returns {TapeHeadItem | TapeThingItem | undefined} */
const item = (t, id) => (id && id[0] === 'h' ? t.heads : id && id[0] === 't' ? t.things : [])[+String(id).slice(1)];
/** @param {TapeHeadItem | TapeThingItem | null | undefined} x */
const placed = x => !!x && !Path.wraps(x) && !Path.free(x);
/** @param {TapeTableState} t */
const ids = t => [...t.heads.map((_x, k) => 'h' + k), ...t.things.map((_x, k) => 't' + k)];
/** @param {TapeTableState} t @param {string[]} [more] @returns {string[]} */
function stops(t, more = []) {
  const on = new Set(more.filter(id => { const x = item(t, id); return !!x && !Path.free(x) && !x.off; }));
  for (const id of ids(t)) { const x = item(t, id); if (!x) continue; if ((id[0] === 'h' && x.kind !== 'OFF') || x.kind === 'MARK') on.add(id); if (x.after && item(t, x.after)) { on.add(id); on.add(x.after); } }
  return [...on].sort((a, b) => (item(t, a)?.at ?? 0) - (item(t, b)?.at ?? 0));
}
/** @param {TapeTableState} t @param {string[]} not @param {TapeSolvedPath} path @returns {TapeBody[]} */
const others = (t, not, path) => ids(t).filter(id => !not.includes(id)).flatMap(id => { const x = item(t, id); return x ? [placed(x) ? Path.body(path, x, x.at) : Path.round(x)] : []; });
/** @param {TapeBody} b @param {TapeBody[]} set @param {TapeSolvedPath} path */
const clear = (b, set, path) => set.every(o => Path.between(o, b) >= 0) && (!b.off || Path.nearest(path, b.x0, b.y0, b.z, 999).d >= b.off - 0.02);
/** @param {TapeTableState} t @param {string} id @param {number} s @param {TapeSolvedPath} [path] */
const free = (t, id, s, path = Path.solve(t)) => { const x = item(t, id); if (!x) throw new TypeError('Missing tape item'); return clear(Path.body(path, x, s), others(t, [id], path), path); };

/** @param {TapeTableState} t @param {number} steps the loop's length @param {TapeSolvedPath} [path] */
function keep(t, steps, path) {
  /** @type {Map<string, string[]>} */
  const kids = new Map();
  /** @type {string[]} */
  const off = [];
  for (const id of ids(t)) { const x = item(t, id), ax = x?.after ? item(t, x.after) : undefined; if (x && x.after && placed(x) && ax && x.after !== id && !Path.free(ax)) kids.set(x.after, [...(kids.get(x.after) || []), id]); }
  if (!kids.size) return { table: t, off };
  t = { ...t, heads: t.heads.slice(), things: t.things.slice() };
  /** @param {string} id @param {number} at */
  const set = (id, at) => { const k = +id.slice(1); if (id[0] === 'h') { const c = t.heads[k]; if (c && Math.abs(c.at - at) > 1.5e-10) t.heads[k] = { ...c, at }; } else { const c = t.things[k]; if (c && Math.abs(c.at - at) > 1.5e-10) t.things[k] = { ...c, at }; } };
  for (const lead of ids(t)) {
    const x = item(t, lead); if (!x || !kids.has(lead) || (x.after && item(t, x.after) && kids.get(x.after)?.includes(lead))) continue; // (from the one that is kept by none)
    /** @type {{ id: string, d: number }[]} */
    const all = [];
    /** @param {string} id @param {number} d */
    const go = (id, d) => { for (const q of kids.get(id) || []) { const qx = item(t, q), g = qx?.gap || 0; if (!qx || Math.abs(g) >= steps - 1e-6 || all.some(e => e.id === q)) { off.push(q); continue; } all.push({ id: q, d: d + g / steps }); go(q, d + g / steps); } };
    go(lead, 0); if (!all.length) continue;
    const p = path || Path.solve(t); path = p;
    const moves = placed(x), team = moves ? [{ id: lead, d: 0 }, ...all] : all, out = others(t, team.map(e => e.id), p);
    /** @param {number} s @param {{ id: string, d: number }[]} list @param {TapeBody[]} set_ */
    const fits = (s, list, set_) => {
      /** @type {TapeBody[]} */
      const down = [];
      for (const e of list) { const ex = item(t, e.id); if (!ex) return false; const b = Path.body(p, ex, one(s + e.d)); if (!down.every(o => Path.between(o, b) >= 0) || !clear(b, set_, p)) return false; down.push(b); }
      return true;
    };
    /** @type {number | null} */
    let s = fits(x.at, team, out) ? x.at : null; // (all of them along the tape together, as little as will do)
    if (s == null && moves) { const step = Math.max(0.5, p.length / 1200) / p.length; for (let i = 1; s == null && i * step <= 0.5; ++i) for (const d of [i, -i]) if (fits(x.at + d * step, team, out)) { let lo = (i - 1) * Math.sign(d) * step, hi = d * step; for (let q = 0; q < 10; ++q) { const m = (lo + hi) / 2; if (fits(x.at + m, team, out)) hi = m; else lo = m; } s = one(x.at + hi); break; } }
    if (s != null) { if (s !== x.at) set(lead, s); for (const e of team) if (e.id !== lead) set(e.id, one(s + e.d)); continue; }
    const still = team.filter(e => e.id !== lead); // (not all: as many as can)
    for (const e of still) { const set_ = others(t, [e.id], p); if (fits(x.at, [e], set_)) set(e.id, one(x.at + e.d)); else off.push(e.id); }
  }
  return { table: t, off };
}
root.S88TapeTime = { LENGTHS, GRIDS, say, near, gap, item, placed, ids, stops, free, keep, one };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapeTime;
})(typeof window !== 'undefined' ? window : globalThis);
