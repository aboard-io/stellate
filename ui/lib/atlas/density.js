// @ts-check
// HOW MUCH IS SEEN, AND WHEN IT CHANGES (docs/ZUI-DENSITY.md; the numbers of the sections are its). Things stand along one axis that is zoomed. Each
// has a ladder of states: not there, a mark or a preview, all of it. This says from how close each is in which state and where it stands, so
// that none lies upon another, none jumps, and closer and back is the same way twice; and it says beforehand, from counts alone, how full the window
// will be and how much will change on the way. No page, no clock: numbers in, numbers out. A port gives tests/atlas-density.json the same answers. MIT
/** @typedef {{ id: string, v: number, worth: number, high: number[], since?: number }} Thing its place, what it is worth, and how high it is in each state, the smallest first. `since`: how close one has to be before it is asked for at all, where more is fetched on the way; without it what one sees would depend on what happens to be known already */
/** `away`: how many pixels a place is from the focus, at so many to one of the axis, where that is not simply how far it is (empty stretches may be folded). `opens`: how close one has to be before any goes up a state, so that farther out, where all is looked at together, there is room for as many as can be */
/** @typedef {Thing & { lane: number, from: number[] }} Laid `from`: how close one has to be for each state, in doublings (Infinity: never) */
/** @typedef {{ lanes?: number, room: number, end: number, focus: number, away?: (v: number, s: number) => number, upto: number, least?: number, opens?: number, step?: number, had?: Map<string, number>, limits?: Partial<Limits> | undefined }} Asked */
/** @typedef {{ at: number, high: number, heavy: number }} Box */
/** @typedef {{ mean: number, crowd: number, clump: number, dimension: number }} Level */
/** where one stands in a frame, how high it is, and in which state @typedef {{ id: string, lane: number, y: number, high: number, own: number, there: number, state: number }} Placed */
/** @typedef {typeof LIMITS} Limits */

/** In parts of the window. push: how much farther from its place one that opens may move another. self: how far it may then be from its own. far: how far
 * any may be. near: how near to its place there has to be room for one to come. open: how much may be open side by side. tall: what is higher than
 * this opens only when it is asked for. free: where more than that is open already, one that is no higher than
 * that opens all the same if it stands by its own place and nothing need move farther than this for it: there is room about it that nothing else has (without it: never) */
/** @type {{ push: number, self: number, far: number, near: number, open: number, tall: number, free?: number }} */ const LIMITS = { push: 0.1, self: 0.2, far: 0.24, near: 0.14, open: 0.72, tall: 0.86 };
/** the space under each */ const GAP = 22;
/** a thing begins a little above its place */ const ABOVE = 14;
/** in doublings: how long one takes to come, and to go from one state to the next */ const COMING = 0.3, CHANGING = 0.55;
/** how many changing at once an eye can follow (Pylyshyn and Storm, 1988) */ const FOLLOWED = 4;
/** what is at a place in a list that has one there @template T @param {readonly T[]} l @param {number} i */ const get = (l, i) => /** @type {T} */ (l[i]);
/** the same, of numbers in one block @param {Float64Array} l @param {number} i */ const num = (l, i) => /** @type {number} */ (l[i]);
const clamp = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, x)), smooth = (/** @type {number} */ t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---- 1: what there is
/** From counts in cells, each level halving the cells of the one before. `crowd` is how many are in the cell of a typical thing, itself among them;
 * `clump` how much more uneven than chance (0: like rain); `dimension` how the crowd thins: closer by a doubling keeps 2^-dimension of it (1: even, 0: all
 * in one place) @param {readonly (readonly number[])[]} counts @returns {Level[]} */
function measure(counts) {
  const l = counts.map(c => { let n = 0, s = 0; for (const k of c) { n += k; s += k * k; } const mean = c.length ? n / c.length : 0, crowd = n ? s / n : 0; return { mean, crowd, clump: mean > 0 ? Math.max(0, (crowd - 1) / mean - 1) : 0, dimension: 1 }; });
  l.forEach((q, i) => { const to = l[i + 1] || q, from = l[i + 1] ? q : l[i - 1]; if (from && to.crowd > 0) q.dimension = Math.log2(from.crowd / to.crowd); });
  return l;
}
/** the counts of places in cells @param {readonly number[]} at @param {number} end @param {number} levels @returns {number[][]} */
function counted(at, end, levels) {
  /** @type {number[]} */ let a = new Array(2 ** levels).fill(0); for (const v of at) if (v >= 0 && v <= end) { const i = Math.min(2 ** levels - 1, Math.floor(v / end * 2 ** levels)); a[i] = get(a, i) + 1; }
  const out = [a]; for (let k = levels; k > 0; --k) { const b = a; a = Array.from({ length: b.length / 2 }, (/** @type {undefined} */ _, i) => get(b, 2 * i) + get(b, 2 * i + 1)); out.unshift(a); } return out;
}

// ---- 2: how much of it fits
/** @type {Map<string, { t: Float64Array, full: Float64Array, may: Float64Array }>} */ const tables = new Map();
/** Things of one height come in turn, the most important first, each to its own place or up to `shift` heights from it, and stay out where there is no room (Rényi's cars, which
 * may park a little to the side). Reckoned once for each shift @param {number} shift */
function table(shift) {
  const key = shift.toFixed(3), had = tables.get(key); if (had) return had; const s = clamp(Number(key), 0, 1), n = 2400, t = new Float64Array(n), full = new Float64Array(n), may = new Float64Array(n); let e = 0;
  const one = (/** @type {number} */ x) => -Math.expm1(-x) / x;
  for (let i = 0; i < n; ++i) {
    const x = 1e-4 * 1.0097 ** i, was = i ? num(t, i - 1) : 0, d = x - was; t[i] = x; e += i ? d / 6 * (one(was) + 4 * one(was + d / 2) + one(x)) : d;
    const m = (1 + 2 * s * x) * Math.exp(-2 * s * (x + Math.expm1(-x)) - 2 * e); may[i] = m; full[i] = i ? num(full, i - 1) + d / 2 * (num(may, i - 1) + m) : d;
  }
  const q = { t, full, may }; tables.set(key, q); return q;
}
const read = (/** @type {Float64Array} */ t, /** @type {Float64Array} */ y, /** @type {number} */ x, /** @type {number} */ zero) => { const t0 = num(t, 0); if (x <= t0) return zero + (num(y, 0) - zero) * x / t0; const i = Math.min(t.length - 2, Math.floor(Math.log(x / t0) / Math.log(1.0097) + 1e-9)), p = Math.min(1, (x - num(t, i)) / (num(t, i + 1) - num(t, i))); return num(y, i) + (num(y, i + 1) - num(y, i)) * p; };
/** where things clump the load is not the same everywhere: a gamma law of mean 1 and variance `clump` @type {Map<string, Array<[number, number]>>} */ const laws = new Map();
/** @param {number} clump @returns {Array<[number, number]>} */
function law(clump) {
  if (clump < 1e-3) return [[1, 1]]; const key = clump.toFixed(3), had = laws.get(key); if (had) return had;
  const k = 1 / Number(key), lo = -16 / Math.min(1, k), hi = Math.log((k + 12 * Math.sqrt(k) + 40) / k), n = 1200, /** @type {Array<[number, number]>} */ out = []; let all = 0;
  for (let i = 0; i <= n; ++i) { const u = lo + (hi - lo) * i / n, x = Math.exp(u), w = Math.exp(k * (u - x + 1)); if (w > 1e-14) { out.push([x, w]); all += w; } } for (const q of out) q[1] /= all; laws.set(key, out); return out;
}
/** How full it gets, 0 to 1. @param {number} load the height of all there are, over the room @param {number} [shift] how far one may stand from its place, in its own height (up to 1) @param {number} [clump] */
const fullness = (load, shift = 1, clump = 0) => { if (!(load > 0)) return 0; const q = table(shift); let s = 0; for (const [x, w] of law(clump)) s += w * read(q.t, q.full, load * x, 0); return s; };
/** How likely one is there, when what matters more than it makes up such a load @param {number} load @param {number} [shift] @param {number} [clump] */
const chance = (load, shift = 1, clump = 0) => { if (!(load >= 0)) return 1; const q = table(shift); let s = 0, all = 0; for (const [x, w] of law(clump)) { s += w * x * read(q.t, q.may, load * x, 1); all += w * x; } return s / all; };

// ---- 3: what one will see
/** Before anything is laid out: how many there will be, how many of them open, and how much changes on the way
 * (`changes`: for each doubling. `columns`: beside each other, as many as can be followed at once)
 * @param {{ n: number, small: number, large: number, room: number, clump?: number, limits?: Partial<Limits> | undefined }} q n: how many there are in a window's length; small and large: how high they are, by and large (the short ones open first: for `large` take the mean of the lower third) */
function expect(q) {
  const m = { ...LIMITS, ...q.limits }, { n, room } = q, small = q.small + GAP, large = q.large + GAP, more = Math.max(0, large - small) / room, clump = q.clump || 0, shift = Math.min(1, m.near * room / small);
  // open ones are parked as well, so many together with their distance to the next. One opens where its neighbours can make way, or where there are none
  const some = Math.max(1, Math.floor(m.open * room / large)), most = q.large > m.tall * room ? 0 : some * room / (some * large + 0.35 * room), way = 1 - smooth((more - m.push) / (4 * m.push)), none = Math.exp(-n * Math.max(0, more - 2 * m.push));
  const upTo = most * (way + (1 - way) * none), left = Math.max(small, room * (1 - upTo * more)), there = Math.min(n, fullness(n * small / left, shift, clump) * left / small), open = Math.min(upTo, there);
  // (as one comes closer what is there thins out by ln 2 for each doubling, and as many come, and open, as make up for it. And as many are changing at once as change in a doubling, times how long each takes: Little's law)
  const came = Math.LN2 * there, opened = Math.LN2 * open, atOnce = came * COMING + opened * CHANGING;
  return { there, open, full: Math.min(1, (open * large + (there - open) * small) / room), chance: n > 0 ? there / n : 1, changes: came + opened, atOnce, columns: Math.max(1, Math.round(FOLLOWED / Math.max(0.5, atOnce))) };
}

// ---- 4: from how close each is what
/** the most important first @param {Thing} a @param {Thing} b */ const better = (a, b) => b.worth - a.worth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** in the order of the axis @param {Thing} a @param {Thing} b */ const along = (a, b) => a.v - b.v || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** how hard it is to move: the most important hardly are, the others make way @param {number} worth */ const weigh = worth => Math.exp(Math.min(worth, 900) / 9);
/** Found as one comes closer, from the whole of it inwards. What is there stays, and what is open stays open. As all moves apart there is new room. First it goes to what is there, the most
 * important first: it goes up a state if the others can make way by little and not too much is open already. Then others come, each only where there is room
 * for it as things are: so what comes moves nothing. @param {readonly Thing[]} things @param {Asked} q @returns {Laid[]} */
function ladder(things, q) {
  const m = { ...LIMITS, ...q.limits }, { room, end, focus, upto } = q, away = q.away ?? ((/** @type {number} */ v, /** @type {number} */ s) => Math.abs(v - focus) * s), lanes = q.lanes || 1, least = q.least ?? 4, step = q.step ?? 0.25, /** @type {Laid[]} */ all = [...things].sort(better).map(t => ({ ...t, lane: -1, from: t.high.map(() => Infinity) }));
  for (let k = 0, steps = Math.ceil((upto - least) / step - 1e-9); k <= steps; ++k) {
    const x = least + k * step, s = 2 ** x, here = all.filter(t => away(t.v, s) < room * 2.5), stop = end * s + ABOVE, own = (/** @type {Laid} */ t) => t.v * s - ABOVE, rung = (/** @type {Laid} */ t) => { let r = -1; while (r + 1 < t.from.length && get(t.from, r + 1) <= x) ++r; return r; }, high = (/** @type {Laid} */ t) => get(t.high, Math.max(0, rung(t))) + GAP;
    const put = (/** @type {Laid[]} */ l) => stand(l.map(t => ({ at: own(t), high: high(t), heavy: weigh(t.worth) })), -4, stop), inLane = (/** @type {number} */ lane) => here.filter(t => t.lane === lane).sort(along);
    for (let lane = 0; lane < lanes; ++lane) {
      const l = inLane(lane); let y = put(l); const off = (/** @type {Float64Array} */ y, /** @type {number} */ i) => Math.abs(num(y, i) - own(get(l, i))), most = (/** @type {Float64Array} */ y) => { let n = 0; for (let i = 0; i < l.length; ++i) n = Math.max(n, off(y, i)); return n; };
      if (x >= (q.opens ?? -Infinity)) for (const t of here) if (t.lane === lane) {
        const r = rung(t) + 1, tall = t.high[r]; if (tall === undefined || tall > room * m.tall) continue; const i = l.indexOf(t);
        let open = tall + GAP; const at = num(y, i); l.forEach((b, j) => { if (j !== i && rung(b) > 0 && num(y, j) + high(b) > at - room * 0.35 && num(y, j) < at + tall + room * 0.35) open += high(b); });
        const crowded = open > room * m.open && open > tall + GAP; if (crowded && (m.free === undefined || tall > room * m.open || off(y, i) > room * m.free)) continue;
        t.from[r] = x; const to = put(l), sum = num(to, l.length - 1) + high(get(l, l.length - 1));
        if (num(to, 0) < -5 || sum > stop + 1 || most(to) > Math.max(room * m.far, most(y) + 1) || off(to, i) > room * m.self || l.some((_, j) => off(to, j) > off(y, j) + room * m.push) || crowded && l.some((_, j) => Math.abs(num(to, j) - num(y, j)) > room * /** @type {number} */ (m.free))) t.from[r] = Infinity; else y = to;
      }
    }
    // who comes, and into which lane: the one with most room there
    const lane = Array.from({ length: lanes }, (/** @type {undefined} */ _, i) => { const l = inLane(i), y = put(l); return l.map((t, i) => ({ t, y: num(y, i), to: num(y, i) + high(t) })); });
    for (const t of here) if (t.lane < 0 && !((t.since ?? -Infinity) > x)) {
      const h = get(t.high, 0) + GAP, had = q.had?.get(t.id); let best = -1, at = 0, most = 0, y = 0;
      for (let i = 0; i < lanes; ++i) {
        if (had !== undefined && had < lanes && i !== had) continue; const p = get(lane, i); let j = 0; while (j < p.length && along(get(p, j).t, t) < 0) ++j;
        const from = j ? get(p, j - 1).to : -4, to = j < p.length ? get(p, j).y : stop, put = Math.max(from, Math.min(to - h, own(t)));
        if (to - from >= h && Math.abs(put - own(t)) <= room * m.near && to - from > most) { best = i; at = j; most = to - from; y = put; }
      }
      if (best >= 0) { t.lane = best; t.from[0] = x; get(lane, best).splice(at, 0, { t, y, to: y + h }); q.had?.set(t.id, best); }
    }
  }
  for (const t of all) if (t.lane < 0) t.lane = 0; return all;
}
/** The nearest closeness that way at which something in sight changes, or null: there is nothing to come closer to @param {readonly Laid[]} l @param {number} x @param {number} from @param {number} to @param {1 | -1} [way] */
function nextChange(l, x, from, to, way = 1) { let best = Infinity; for (const t of l) if (t.v >= from && t.v <= to) for (const f of t.from) if (f < Infinity) { const d = (f - x) * way; if (d > 1e-6 && d < best) best = d; } return best < Infinity ? x + best * way : null; }

// ---- 5: between two states
/** how far it is there, 0 to 1 @param {Laid} t @param {number} x */ const there = (t, x) => smooth((x - get(t.from, 0)) / COMING);
/** how far it is in a state above the first @param {Laid} t @param {number} x @param {number} [rung] */ const reached = (t, x, rung = 1) => rung < t.from.length ? smooth((x - get(t.from, rung)) / CHANGING) : 0;
/** Of the way from one state to the next: first there is room, then the next comes over it. So nothing is seen that has no room yet @param {number} p */ const roomOf = p => smooth(p / 0.6);
/** How much of the next is seen, and how much of the one before: always 1 together, or it would blink. (Where the next has a ground of its own, leave the one before under it as it is until the next is whole: it comes to the same) @param {number} p */ const upperSeen = p => smooth((p - 0.6) / 0.4);
/** @param {number} p */ const lowerSeen = p => 1 - upperSeen(p);
/** how high it is now @param {Laid} t @param {number} x */ const heightOf = (t, x) => { let h = get(t.high, 0); for (let r = 1; r < t.high.length; ++r) h += (get(t.high, r) - get(t.high, r - 1)) * roomOf(reached(t, x, r)); return h; };

// ---- 6: where each stands
/** In the order they are in: as near as can be to where each would stand, none upon another, those that press sharing the way by how heavy they are (isotonic regression) @param {readonly Box[]} l @param {number} [least] @param {number} [most] @returns {Float64Array} */
function stand(l, least = -Infinity, most = Infinity) {
  const n = l.length, y = new Float64Array(n), sum = new Float64Array(n), mass = new Float64Array(n), from = new Int32Array(n), off = new Float64Array(n); let b = 0, high = 0;
  for (let i = 0; i < n; ++i) {
    const q = /** @type {Box} */ (l[i]), w = Math.max(1e-6, q.heavy); let s = (q.at - high) * w, m = w; off[i] = high; high += q.high; from[b] = i; ++b;
    while (b > 1 && num(sum, b - 2) / num(mass, b - 2) >= s / m) { s = num(sum, b - 2) + s; m = num(mass, b - 2) + m; --b; } sum[b - 1] = s; mass[b - 1] = m;
  }
  for (let k = 0; k < b; ++k) { const at = Math.max(least, Math.min(most - high, num(sum, k) / num(mass, k))); for (let i = /** @type {number} */ (from[k]), to = k + 1 < b ? /** @type {number} */ (from[k + 1]) : n; i < to; ++i) y[i] = at + num(off, i); }
  return y;
}
/** All of it in one: what a renderer draws, at such a closeness about such a place @param {readonly Laid[]} l @param {{ x: number, focus: number, room: number, end: number }} q @returns {Placed[]} */
function frame(l, q) {
  const s = 2 ** q.x, mid = q.room / 2, y = (/** @type {number} */ v) => (v - q.focus) * s + mid, /** @type {Placed[]} */ out = [], lanes = l.reduce((m, t) => Math.max(m, t.lane + 1), 0);
  for (let lane = 0; lane < lanes; ++lane) {
    const p = l.filter(t => t.lane === lane && there(t, q.x) > 0).sort(along), at = stand(p.map(t => ({ at: y(t.v) - ABOVE, high: roomOf(there(t, q.x)) * (heightOf(t, q.x) + GAP), heavy: Math.max(1e-3, there(t, q.x)) * weigh(t.worth) })), y(0) - 4, y(q.end) + ABOVE);
    p.forEach((t, i) => { let state = 0; for (let r = 1; r < t.from.length; ++r) state += reached(t, q.x, r); out.push({ id: t.id, lane, y: num(at, i), high: heightOf(t, q.x), own: y(t.v), there: there(t, q.x), state }); });
  }
  return out;
}

// ---- 7: how restless it is
/** From frames one after another, each by how close it was: how much of the way things went was to and fro, and how much changed @param {readonly { x: number, things: readonly Placed[] }[]} run @param {number} room */
function unrest(run, room) {
  const /** @type {Map<string, { last: number, first: number, way: number }>} */ m = new Map(); let changed = 0, atOnce = 0, most = 0, back = 0, way = 0; const /** @type {Map<string, [there: number, state: number]>} */ was = new Map();
  for (const f of run) {
    let now = 0; const /** @type {Set<string>} */ seen = new Set();
    for (const t of f.things) if (t.y + t.high > 0 && t.y < room) {
      seen.add(t.id); const part = t.state % 1; if (t.there < 1 || part > 0) ++now; const b = was.get(t.id); if (b) changed += Math.abs(t.there - b[0]) + Math.abs(t.state - b[1]); was.set(t.id, [t.there, t.state]);
      if (t.there < 0.5) continue; const g = m.get(t.id); if (!g) m.set(t.id, { last: t.y, first: t.y, way: 0 }); else { g.way += Math.abs(t.y - g.last); g.last = t.y; }
    }
    for (const id of was.keys()) if (!seen.has(id)) was.delete(id); atOnce += now; most = Math.max(most, now);
  }
  for (const g of m.values()) { way += g.way; back += g.way - Math.abs(g.last - g.first); }
  const long = run.length > 1 ? Math.abs(get(run, run.length - 1).x - get(run, 0).x) : 0; return { back: way ? back / way : 0, each: m.size ? back / m.size : 0, changes: long ? changed / long : 0, atOnce: run.length ? atOnce / run.length : 0, most };
}

export { LIMITS, GAP, ABOVE, COMING, CHANGING, FOLLOWED, measure, counted, fullness, chance, expect, better, along, weigh, ladder, nextChange, there, reached, roomOf, upperSeen, lowerSeen, heightOf, stand, frame, unrest };
