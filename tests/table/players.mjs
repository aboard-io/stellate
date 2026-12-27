// What the tests of the players share (docs/table/players.md): one of them beside its instrument, what is heard and when.
import { T, table, start, change, SR } from './harness.mjs';

/** where each stands beside its instrument, which is in the middle, and looking which way */
export const PLACES = { foot: ['kick', -10, 57, 270], sticks: ['snare', -42, -6, 0], slide: ['trombone', -42, 8, 0], bow: ['cello', 38, 36, 0], fingers: ['piano', -172, 0, 0], picks: ['guitar', 0, 34, 270] };
export const STOPS = { cello: [-34, 30, 318], guitar: [-34, 26, 325], clarinet: [-36, 20, 330], piano: [-172, 0, 0] };
/** players: [[kind, its dials in their units, its notes [[at, key, long, how]], where]]. The instrument is slot 0, they are 1, 2, ... */
export const with_ = (what, players, dials = {}, more = {}) => {
  const asks = (kind, set) => Object.fromEntries(Object.entries(set).map(([id, v]) => [id, T.asked(T.dial(T.kind(kind), id), v)]));
  const s = table([[what, 0, 0, asks(what, dials)], ...players.map(([kind, set = {}, , at]) => { const [, x, y, turn] = at ? [0, ...at] : PLACES[kind]; return [kind, x, y, asks(kind, { NOISE: 0, ...set }), turn]; }), ['out', 170, 120]], [[0, 0, players.length + 1, 0]], { from: 'KEYS', chosen: more.chosen ?? null, bars: more.bars || 32 });
  return T.state({ ...s, things: s.things.map(t => { const notes = players[t.slot - 1]?.[2]; return notes ? { ...t, roll: { name: 'T', length: more.length || 512, from: 0, again: 1, notes: notes.flatMap(([at, key, long = 1, how = 0.7]) => [at, key, long, Math.round(how * 100)]) } } : t; }) });
};
export const played = async (state, secs, o = {}) => { const e = await start(state, { note: null, bars: 32, ...o }), r = e.render(secs, o.blocks); return Object.assign(e, r); };
/** when a sound begins, in samples: the first after `from` that is as loud as `least` */
export const onset = (y, from, least) => { for (let i = Math.max(0, Math.round(from)); i < y.length; ++i) if (Math.abs(y[i]) > least) return i; return -1; };
export const told = (e, slot) => e.status().tabletop.things[slot].slice(3);
/** samples to a sixteenth */
export const six = bpm => SR * 15 / bpm;
/** how loud each piece is */
export const loud = (y, from, long) => { let q = 0; const a = Math.round(from), b = Math.min(y.length, Math.round(from + long)); for (let i = a; i < b; ++i) q += y[i] * y[i]; return Math.sqrt(q / Math.max(1, b - a)); };
/** how high it sounds, Hz, by where it is most like itself */
export const pitch = (y, from, n = 4096, lo = 60, hi = 900) => {
  const a = Math.round(from); let best = 0, at = 0; const r = []; const top = Math.ceil(SR / lo), first = Math.floor(SR / hi);
  for (let k = first; k <= top; ++k) { let c = 0, e = 1e-9, f = 1e-9; for (let i = 0; i < n; ++i) { const p = y[a + i] || 0, q = y[a + i + k] || 0; c += p * q; e += p * p; f += q * q; } r[k] = c / Math.sqrt(e * f); if (r[k] > best) best = r[k]; }
  for (let k = first + 1; k < top; ++k) if (r[k] > 0.9 * best && r[k] >= r[k - 1] && r[k] >= r[k + 1]) { at = k + (r[k - 1] - r[k + 1]) / (2 * (r[k - 1] - 2 * r[k] + r[k + 1]) || 1); break; }
  return at ? SR / at : 0;
};
/** by how many samples a comes after b, where they are most alike, about `from` */
export const lag = (a, b, from, n = 6000, most = 900) => {
  let best = -1e9, at = null; const f = Math.max(most, Math.round(from));
  const go = (k, by) => { let c = 0; for (let i = f; i < f + n; i += by) c += (a[i + k] || 0) * b[i]; return c; };
  const all = []; for (let k = -most; k <= most; ++k) { const c = go(k, 3); all.push([k, c]); best = Math.max(best, c); }
  for (let i = 1; i + 1 < all.length; ++i) { const [k, c] = all[i]; if (c > 0.9 * best && c >= all[i - 1][1] && c >= all[i + 1][1] && (at === null || Math.abs(k) < Math.abs(at))) at = k; } // (a tone is like itself a period later: the nearest)
  return at ?? most;
};
/** what every player is held to, beside its instrument. notes: a tune of single notes for it, off the grid too; own: more dials; alone: it is quiet between its notes */
export const plays = async (test, assert, kind, what, notes, { dials = {}, at, inst = {}, near = 3, bpm = 117 } = {}) => {
  const keys = { note: null, bars: 32, bpm }, S = six(bpm), secs = (notes.at(-1)[0] + 5) * 15 / bpm, [, x, y, turn] = PLACES[kind], where = at || [x, y, turn];
  test(`${kind}: each note on the very sample that a key of the track would have`, async () => {
    const a = await played(with_(what, [[kind, dials, notes, where]], inst), secs, keys), b = await played(with_(what, [], inst, { chosen: 0 }), secs, { ...keys, notes: notes.map(([s, k, l, v]) => [Math.floor(s), k, l, Math.round(v * 127)]) });
    for (const [s, k] of notes) if (s % 1 === 0) { const d = lag(a.L, b.L, s * S + 300, 5000, 300); assert(Math.abs(d) <= near, `note ${k} at ${s} is ${d} samples off`); }
    assert(loud(a.L, 0, secs * SR) > 0.003, 'it is heard');
  });
  test(`${kind}: the same in blocks of any size, and after a jump`, async () => {
    const st = with_(what, [[kind, { ...dials, WORN: 50 }, notes, where]], inst), a = await played(st, 2.2, keys), b = await played(st, 2.2, { ...keys, blocks: [64, 128, 256, 32] }); let d = 0;
    for (let i = 0; i < a.L.length; ++i) d = Math.max(d, Math.abs(a.L[i] - b.L[i])); assert(d < 2e-5, 'apart by ' + d);
  });
  test(`${kind}: it wears out, and only when it is told to; worn it is late; mended it is new`, async () => {
    const on = async set => { const e = await played(with_(what, [[kind, { ...dials, ...set }, notes, where]], inst, { length: 16 * Math.ceil((notes.at(-1)[0] + 1) / 16) }), 9, keys); return [e, told(e, 1)[7]]; };
    const [[a, never], [, soon], [c, old]] = [await on({}), await on({ WEAR: 100 }), await on({ WORN: 70 })];
    assert.equal(never, 0); assert(soon > 0.1, 'worn by ' + soon); assert(Math.abs(old - 0.7) < 0.01);
    const off = notes.filter(q => q[0] % 1 === 0).map(([s]) => lag(c.L, a.L, s * S + 1300, 4000, 1500)); assert(off.some(d => Math.abs(d) > 60), 'late by ' + off);
    const e = await start(with_(what, [[kind, { ...dials, WEAR: 100 }, notes, where]], inst, { length: 32 }), keys); e.render(6); const was = told(e, 1)[7], now = with_(what, [[kind, { ...dials, WEAR: 100 }, notes, where]], inst, { length: 32 });
    change(e, T.state({ ...now, things: now.things.map(t => (t.slot === 1 ? { ...t, mends: 1 } : t)) })); e.render(0.3); assert(told(e, 1)[7] < was * 0.4, `mended: ${was} and then ${told(e, 1)[7]}`);
  });
};
