// STELLATE 88: the generators, and what they share. A generator writes one thing a band needs: melody.js the tunes,
// bassline.js the bass, comping.js how the chords are struck, beat.js what a drummer does with the groove, flow.js a rapper's
// words; company.js the players beside the four, over what those wrote. Each is a model of its own with the same shape, so that one can be made better without touching the rest, or a genre:
//   STYLES    the ways it knows by name; a genre names one and says only what it does differently
//   FIELDS    its parameters: {name: [kind, about, words]}. The genre's script, its page and completion are made from these
//   params(m, N)     a genre's words over its style over PLAIN, for a bar of N steps
//   check(name, v, N)     what is wrong with a value, or ''
//   compose(m, place)     the music. The same seed gives the same music, and its dice are its own
// No screen, no engine, no song: notes in, notes out.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
/** dice with a name: the same name, the same numbers from 0 to 1
 * @param {string} name
 * @returns {GenRng}
 */
function dice(name) { let h = 2166136261; for (let i = 0; i < name.length; ++i) h = Math.imul(h ^ name.charCodeAt(i), 16777619); let a = h >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r(); return r; }
/** one of a list of [what, how often]
 * @template T
 * @param {GenRng} r
 * @param {ReadonlyArray<readonly [T, number]>} list
 * @returns {T}
 */
const pick = (r, list) => { let x = r() * list.reduce((a, [, w]) => a + w, 0); for (const [v, w] of list) if ((x -= w) < 0) return v; const last = list[list.length - 1]; if (!last) throw new Error('pick: empty list'); return last[0]; };
/** a word, or several and how often, as such a list
 * @param {unknown} v
 * @param {string} [other]
 * @returns {Array<[string, number]>}
 */
const some = (v, other) => isMap(v) ? Object.entries(v).map(([k, w]) => [k, Number(w)]) : [[String(v ?? other ?? ''), 1]];
/** @template T @param {GenRng} r @param {readonly T[]} l @returns {T} */
const one = (r, l) => { const v = l[Math.floor(r() * l.length)]; if (v === undefined) throw new Error('one: empty list'); return v; };
const all = Object.keys;

/** @type {Record<string, (v: unknown, words: readonly [number, number] | Record<string, unknown> | undefined, N: number, name: string) => string>} */
const KINDS = {
  percent: v => typeof v === 'number' && v >= 0 && v <= 100 ? '' : 'needs a number from 0 to 100',
  pair: (v, lim) => { const [lo, hi] = Array.isArray(lim) ? [lim[0] ?? 0, lim[1] ?? 0] : [0, 0]; return ints(v, lo, hi) && v.length === 2 && (v[0] ?? 0) <= (v[1] ?? 0) ? '' : 'needs [fewest, most], from ' + lo + ' to ' + hi; },
  degrees: (v, _, _N, name) => ints(v, -14, 16) && !v.includes(0) && (name !== 'range' || (v.length === 2 && (v[1] ?? 0) - (v[0] ?? 0) > 1)) ? '' : name === 'range' ? 'needs [lowest, highest] degree, such as [-3, 8]' : 'needs degrees such as [1, 5], with -1 for the note below 1',
  cells: (v, _, N) => Array.isArray(v) && v.length > 0 && v.every(l => Array.isArray(l) && l.length > 0 && l.every((x, i) => typeof x === 'number' && x >= 0 && x < 2 * N && snapped(x) !== null && (!i || x > Number(l[i - 1])))) ? '' : 'needs lists of steps going up, from 0 to ' + (2 * N - 1) + ' over two bars. Three notes in a beat of four steps are 0, 1.33 and 2.67',
  figures: v => Array.isArray(v) && v.length > 0 && v.every(l => ints(l, -9, 9)) ? '' : 'needs lists of numbers from -9 to 9, such as [[1, 1, -2]]',
  phrases: v => { const l = said(v); return !l ? 'needs a word such as "aaba", or several with how often each comes' : l.every(x => /^[a-d-]{1,8}$/.test(x) && /[a-d]/.test(x)) ? '' : 'needs letters a to d, and - for a bar\'s rest'; },
  words: (v, words) => { const map = isMap(words) ? words : {}; const l = said(v); if (!l) return 'needs one of ' + all(map).join(', ') + ', or several with how often each comes'; const no = l.find(x => !Object.hasOwn(map, x)); return no ? 'has no ' + no + '. Use ' + all(map).join(', ') : ''; },
};
/** a step, or a third of a beat of four steps written to two places: the exact place, or null where it is neither
 * @param {number} x
 * @returns {number | null}
 */
const snapped = x => Number.isInteger(x) ? x : Math.abs(x - Math.round(x * 0.75) / 0.75) < 0.05 ? Math.round(x * 0.75) / 0.75 : null;
/** @param {unknown} l @param {number} lo @param {number} hi @returns {l is number[]} */
const ints = (l, lo, hi) => Array.isArray(l) && l.length > 0 && l.every(x => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi);
/** @param {unknown} v @returns {string[] | null} */
const said = v => typeof v === 'string' ? [v] : isMap(v) && all(v).length > 0 && Object.values(v).every(w => typeof w === 'number' && w > 0) ? all(v) : null;

/** two bars of a generator's lines as a line's text, for lists and small pictures
 * @param {ReadonlyArray<ReadonlyArray<GenBarNote>>} bars
 * @param {number} N
 * @returns {string}
 */
const textOf = (bars, N) => bars.map(b => { const t = /** @type {string[]} */ (Array(N).fill('.')); b.forEach((x, i) => { const d = x.deg > 8 ? x.deg - 7 : x.deg; t[x.at] = d < 0 ? String.fromCharCode(96 - d) : String(d + 1); for (let k = 1; k < x.len && x.at + k < (b[i + 1]?.at ?? N); ++k) t[x.at + k] = '-'; }); return t.join(''); }).join('');
/** a generator from its parts. A style's rhythms are for a bar of `bar` steps, 16 unless it says so: in another metre it makes its own
 * @template {Record<string, unknown>} TParams
 * @template TPlace
 * @template TOut
 * @template {Record<string, unknown>} TMore
 * @param {string} name
 * @param {{ STYLES: Record<string, Partial<TParams> & { about?: string; bar?: number }>; FIELDS: Record<string, GenFieldDef>; PLAIN: TParams; compose: (m: Partial<TParams> & { style?: string } | null | undefined, place: TPlace) => TOut } & TMore} spec
 * @returns {GenModel<TParams, TPlace, TOut> & TMore}
 */
function generator(name, spec) {
  const { STYLES, FIELDS, PLAIN, compose, ...more } = spec;
  const first = all(STYLES)[0] ?? '';
  /** @param {Partial<TParams> & { style?: string } | null | undefined} m @param {number} N @returns {TParams} */
  const params = (m, N) => {
    const key = String(m?.style || first).toLowerCase();
    const S = /** @type {Record<string, unknown>} */ (STYLES[key] || STYLES[first] || {});
    const T = /** @type {Record<string, unknown>} */ (Object.assign({}, PLAIN, S, m));
    const mRec = /** @type {Record<string, unknown> | null | undefined} */ (m);
    const bar = typeof S['bar'] === 'number' ? S['bar'] : 16;
    if (!mRec?.['rhythms'] && S['rhythms'] && bar !== N) {
      delete T['rhythms'];
      if (!mRec?.['notes'] && Array.isArray(T['notes'])) T['notes'] = T['notes'].map(x => Math.max(1, Math.round(Number(x) * N / bar)));
    }
    return /** @type {TParams} */ (T);
  };
  /** @param {string} k @param {unknown} v @param {number} N @returns {string} */
  const check = (k, v, N) => {
    if (k === 'style') return typeof v === 'string' && Object.hasOwn(STYLES, v.toLowerCase()) ? '' : 'has no style called ' + v;
    const field = FIELDS[k];
    const fn = field ? KINDS[field[0]] : undefined;
    return fn && field ? fn(v, field[2], N, k) : '';
  };
  return /** @type {GenModel<TParams, TPlace, TOut> & TMore} */ (/** @type {unknown} */ ({ name, STYLES, FIELDS: { style: /** @type {GenFieldDef} */ (['style', 'Which kind, by name: the rest is what this genre does its own way', STYLES]), ...FIELDS }, PLAIN, params, check, compose, ...more }));
}
// ---- rhythms: a cell is the moments a bar's notes start, in steps (thirds of a beat fall between steps), of one bar or two
/** a rhythm nobody wrote: so many notes, more of them where the beat is
 * @param {GenRng} r
 * @param {GenRhythmParams} T
 * @param {GenRhythmChar} C
 * @param {GenPlace} c
 * @param {number} fill
 * @returns {number[]}
 */
function freshCell(r, T, C, c, fill) {
  const [lo, hi] = T.notes ?? [1, 4], n = Math.max(1, Math.round((lo + (hi - lo) * fill) * (0.85 + 0.3 * r())));
  /** @type {number[]} */
  const w = [];
  for (let s = 0; s < c.N; ++s) { const beat = s % c.BT === 0, half = c.BT % 2 === 0 && s % (c.BT / 2) === 0; w.push(s === 0 ? 3 : c.starts.includes(s) ? 1.8 : beat ? 1.3 : half ? 0.25 + C.offbeat / 60 : 0.04 + C.offbeat / 260 + (n > c.N / 2 ? 0.7 : 0)); }
  /** @type {Set<number>} */
  const out = new Set(); while (out.size < Math.min(n, c.N)) { const s = pick(r, w.map((x, i) => /** @type {const} */ ([i, out.has(i) ? 0 : x]))); out.add(s); }
  return [...out].sort((a, b) => a - b);
}
/** a rhythm the genre wrote, or that one with one thing changed
 * @param {GenRng} r
 * @param {number[]} cell
 * @param {Pick<GenPlace, 'N' | 'BT'>} c
 * @param {number} how
 * @returns {number[]}
 */
function changed(r, cell, c, how) {
  const l = cell.slice(); if (!l.every(Number.isInteger)) return l; const end = c.N * (Math.max(0, ...l) >= c.N ? 2 : 1); if (r() * 100 >= how || l.length < 2) return l;
  const k = 1 + Math.floor(r() * (l.length - 1)), half = Math.max(1, c.BT >> 1), x = r();
  const cur = l[k] ?? 0, prev = l[k - 1] ?? -Infinity, next = l[k + 1] ?? end;
  if (x < 0.3 && l.length > 3) l.splice(k, 1);
  else if (x < 0.65) { const gap = next - cur; if (gap >= 2) l.splice(k + 1, 0, cur + (gap >= 2 * half ? half : 1)); }
  else { const to = cur + (r() < 0.5 ? -1 : 1) * (r() < 0.5 ? 1 : half); if (to > prev && to < next) l[k] = to; }
  return l;
}
/** a beat's notes as three
 * @param {GenRng} r
 * @param {number[]} cell
 * @param {Pick<GenPlace, 'N' | 'BT'>} c
 * @param {number} how
 * @returns {number[]}
 */
const threes = (r, cell, c, how) => { if (c.BT !== 4 || r() * 100 >= how) return cell; const b = Math.floor(r() * (c.N / c.BT)) * c.BT; return cell.filter(s => s < b || s >= b + 4).concat([b, b + 4 / 3, b + 8 / 3]).sort((x, y) => x - y); };
/** @param {number[]} cell @param {Pick<GenPlace, 'N' | 'starts'>} c @param {number} keep @returns {number[]} */
const thin = (cell, c, keep) => { const l = cell.filter((s, i) => i === 0 || c.starts.includes(s % c.N) || i % 2 === 0); return l.length > keep ? l.filter((_, i) => i % 2 === 0) : l; };
/** @param {GenRng} r @param {number[]} cell @param {Pick<GenPlace, 'N' | 'BT'>} c @param {number} by @returns {number[]} */
const thick = (r, cell, c, by) => { const l = new Set(cell), step = Math.max(1, c.BT >> 1), two = Math.max(...cell) >= c.N ? 2 : 1; for (let s = 0; s < c.N * two; s += step) if (r() < by) l.add(s); if (by > 0.6) for (let s = 1; s < c.N * two; s += 2) if (r() < by - 0.55) l.add(s); return [...l].sort((a, b) => a - b); };
/** the rhythms of a kind of section: a for its main figure, b c d for the others
 * @param {GenRhythmParams} T
 * @param {GenRhythmChar} C
 * @param {GenPlace} c
 * @param {string} name
 * @returns {GenCellSet}
 */
function cells(T, C, c, name) {
  const r = dice(c.seed + ' rhythm ' + name);
  /** @type {GenCellSet} */
  const out = { a: [], b: [], c: [], d: [] };
  const own = T.rhythms?.length ? T.rhythms : null; let was = -1;
  for (const k of /** @type {const} */ (['a', 'b', 'c', 'd'])) {
    /** @type {number[]} */
    let cell;
    if (own && (c.steady || r() < 0.8 || !T.notes)) {
      let i = Math.floor(r() * own.length); if (i === was && own.length > 1) i = (i + 1) % own.length; was = i;
      const picked = (own[i] ?? []).map(snapped).filter(/** @returns {s is number} */ s => s !== null && s < 2 * c.N);
      cell = changed(r, picked, c, c.steady ? 0 : k === 'a' ? 45 : 60);
    } else cell = freshCell(r, T, C, c, C.full);
    out[k] = threes(r, cell, c, T.triplets ?? 0);
  }
  return out;
}

root.S88Generators = { dice, pick, some, one, isMap, generator, cells, threes, thick, thin, textOf };
if (typeof module !== 'undefined') module.exports = root.S88Generators;
})(typeof window !== 'undefined' ? window : globalThis);
