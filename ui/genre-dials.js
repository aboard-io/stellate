// @ts-nocheck (read through stellate.js, which has its types; this file has none yet)
// STELLATE 88: the dials of a genre, how it is played apart from what is written: trills, hands that trade the tune,
// rubato. A genre has the few that suit it (`dials: {trills: 40, hands: 25}` in its script) and each does one thing:
//   from 0 to 100, or from 0 to 100 about 50, where it does nothing (`mid`)
//   more of it is what there was and more: the places are put in an order once, and a dial takes the first so many of them
//   the dice of one dial are its own, so that turning it moves nothing that another one chose
// play(...) works on the bars the players wrote, before they are cut into patterns; time(...) is the tempo's curve;
// sound(...) is the finished song's mix. No screen and no engine: stellate.js, the genre's page and the tests use it.
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mod = (a, n) => ((a % n) + n) % n;
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
const [DRUMS, BASS, CHORDS, LEAD] = [0, 1, 2, 3], [KICK, SNARE, CLAP, HAT, OPEN, TOM, RIM, BELL] = [0, 1, 2, 3, 4, 5, 6, 7];

/** the dials, by the name a script uses: {about, group, mid, play, time, sound} */
const DIALS = {};
const D = (name, group, about, does) => { DIALS[name] = Object.assign({ name, group, about, label: name.replace(/_/g, ' ').toUpperCase(), rest: does.mid ? 50 : 0 }, does); };

// ---- what a dial works with
/** the first v percent of the places, in an order of the dial's own. The same place in a section that comes back is one place */
function some(c, v, list, key) {
  const names = [...new Set(list.map(key))].map(k => [hash(c.dial + ' ' + c.seed + ' ' + k), k]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)), take = new Set(names.slice(0, Math.ceil(names.length * v / 100)).map(x => x[1]));
  return list.filter(x => take.has(key(x)));
}
const at = (c, b) => { const s = c.secs.find(x => b >= x.start && b < x.start + x.bars) || c.secs[c.secs.length - 1]; return { s, k: b - s.start }; };
/** where a bar is, said the same way each time its section comes back */
const place = (c, b) => { const { s, k } = at(c, b); return s.role + ' ' + k; };
const bar = (c, m, b) => c.bars[m][b] || (c.bars[m][b] = []);
/** every note of a player: {x, b, i} */
const notes = (c, m) => c.bars[m].flatMap((l, b) => (l || []).map((x, i) => ({ x, b, i })));
const spot = c => e => place(c, e.b) + ' ' + e.x.s;
const heard = (c, m, b) => (c.bars?.[m]?.[b] || []).length > 0;
const barsOf = (c, m) => c.bars[m].map((_, b) => b).filter(b => heard(c, m, b));
/** stretches of up to four bars, inside a section: {from, n, i} */
const phrases = c => c.secs.flatMap(s => { const out = []; for (let k = 0; k < s.bars; k += 4) out.push({ from: s.start + k, n: Math.min(4, s.bars - k), s, i: k / 4 }); return out; });
const phraseKey = p => p.s.role + ' ' + p.s.nth + ' ' + p.i;
const inBars = p => Array.from({ length: p.n }, (_, k) => p.from + k);
/** k steps along the scale from a note */
function step(c, n, k) { const up = Math.sign(k); for (let left = Math.abs(k); left; ) { n += up; if (c.scale.includes(mod(n - c.key, 12))) --left; } return n; }
const chord = (c, b, s) => { const h = c.H[b]; if (!h) return [0, 4, 7]; return h.split && s >= c.BN / 2 && h.pc2 ? h.pc2 : h.pc; };
/** the nearest note of the chord */
const onto = (c, n, b, s) => { const pc = chord(c, b, s); for (let d = 0; d < 7; ++d) for (const q of [n - d, n + d]) if (pc.includes(mod(q - c.key, 12))) return q; return n; };
/** a line moved by octaves into a player's range */
function fit(c, m, l) { if (!l.length) return l; const [lo, hi] = c.range(m), ns = l.map(x => x.n), mid = (Math.min(...ns) + Math.max(...ns)) / 2, by = Math.round(((lo + hi) / 2 - mid) / 12) * 12; l.forEach(x => { x.n += by; while (x.n > hi) x.n -= 12; while (x.n < lo) x.n += 12; }); return l; }
const copy = (x, o) => Object.assign({}, x, o), sorted = l => l.sort((a, b) => a.s - b.s || (a.o || 0) - (b.o || 0) || a.n - b.n);
/** a syllable's vowel again, for a note put in where someone sings */
const vowel = x => x.tok ? { tok: (/[aeiouy]+/i.exec(x.tok) || [x.tok.slice(-1)])[0] } : {};
/** the neighbor on the other side, where an ornament would leave what the player can reach */
const within = (c, m, main, n) => {
  const [lo, hi] = c.range(m), out = q => q < lo || q > hi;
  if (!out(n) || out(main)) return n;
  const other = step(c, main, n > main ? -1 : 1);
  return out(other) ? main : other;
};
/** a note in place of itself and more: [step from its start, half steps?, pitch, length, louder] */
const turnInto = (c, e, m, list) => {
  const l = bar(c, m, e.b), i = l.indexOf(e.x), main = e.x.n;
  if (i < 0) return null;
  const made = list.filter(([s]) => e.x.s + s < c.BN).map(([s, o, n, len, v], k) => copy(e.x, {
    s: e.x.s + s, o: clamp((e.x.o || 0) + o, -48, 48), n: within(c, m, main, n), l: len,
    v: clamp(e.x.v + (v || 0), 1, 126), ...(k ? vowel(e.x) : {}),
  }));
  // (no ornament on a key that is already struck in this step)
  const struck = (/** @type {{ s: number, n: number }} */ x) => l.some(q => q !== e.x && q.s === x.s && q.n === x.n);
  const kept = made.filter((x, k) => k === made.length - 1 || !struck(x));
  l.splice(i, 1, ...kept);
  return kept[kept.length - 1];
};
const beats = c => { const out = []; for (let s = 0; s < c.BN; s += c.BT) out.push(s); return out; };
const chordHits = (c, b) => { const m = new Map(); for (const x of c.bars[CHORDS][b] || []) { if (!m.has(x.s)) m.set(x.s, []); m.get(x.s).push(x); } return m; };
/** a chord of three in the middle player's range */
const triad = (c, b, s) => { const [lo, hi] = c.range(CHORDS), from = clamp(Math.round((lo + hi) / 2) - 6, lo, hi), out = []; for (let n = from; n <= hi && out.length < 3; ++n) if (chord(c, b, s).includes(mod(n - c.key, 12))) out.push(n); return out; };
const rootOf = (c, b, s, m) => { const pc = chord(c, b, s)[0], [lo, hi] = c.range(m); let n = lo + mod(pc + c.key - lo, 12); if (n > hi) n -= 12; return n; };
const later = (l, s) => { const n = l.filter(x => x.s > s).map(x => x.s); return n.length ? Math.min(...n) : null; };
/** the tune's notes from a length up, with room for something */
const long = (c, m, least) => notes(c, m).filter(e => e.x.l >= least && e.x.s + least <= c.BN);

// ======================================================================= the tune
D('trills', 'TUNE', 'Notes that shake with the one above', { play(c, v) { for (const e of some(c, v, long(c, LEAD, 2), spot(c))) { const { n, l } = e.x, up = step(c, n, 1), k = Math.min(4, l - 1), out = []; for (let i = 0; i < k; ++i) out.push([i, 0, up, 1, i ? -10 : 0], [i, 48, n, 1, -10]); out.push([k, 0, n, l - k, -4]); turnInto(c, e, LEAD, out); } } });
D('graces', 'TUNE', 'Quick notes from above, before a note', { play(c, v) { for (const e of some(c, v, notes(c, LEAD), spot(c))) { const { n, l } = e.x; turnInto(c, e, LEAD, [[0, 0, step(c, n, 1), 1, -12], [0, 32, n, l, 0]]); } } });
D('turns', 'TUNE', 'Over a note, under it and back, at its end', { play(c, v) { for (const e of some(c, v, long(c, LEAD, 3), spot(c))) { const { n, l } = e.x; turnInto(c, e, LEAD, [[0, 0, n, l - 2, 0], [l - 2, 0, step(c, n, 1), 1, -8], [l - 2, 48, n, 1, -10], [l - 1, 0, step(c, n, -1), 1, -8], [l - 1, 48, n, 1, -8]]); } } });
D('rolls', 'TUNE', 'A note cut from above and tapped from below', { play(c, v) { for (const e of some(c, v, long(c, LEAD, 2), spot(c))) { const { n, l } = e.x, up = step(c, n, 1), dn = step(c, n, -1); turnInto(c, e, LEAD, l > 2 ? [[0, 0, n, 1, 4], [1, 0, up, 1, -14], [1, 30, n, 1, 0], [2, 0, dn, 1, -14], [2, 30, n, l - 2, 0]] : [[0, 0, up, 1, -14], [0, 30, n, 1, 0], [1, 0, dn, 1, -14], [1, 30, n, 1, 0]]); } } });
D('melisma', 'TUNE', 'Long notes broken into steps on the way to the next', { play(c, v) { const all = notes(c, LEAD); for (const e of some(c, v, long(c, LEAD, 3), spot(c))) { const i = all.indexOf(all.find(q => q.x === e.x)), to = all[i + 1]?.x.n ?? e.x.n, way = to > e.x.n ? 1 : -1, l = e.x.l; turnInto(c, e, LEAD, [[0, 0, e.x.n, l - 2, 0], [l - 2, 0, step(c, e.x.n, way), 1, -6], [l - 1, 0, step(c, e.x.n, way * (Math.abs(to - e.x.n) > 3 ? 2 : 0) || -way), 1, -6]]); } } });
D('runs', 'TUNE', 'Quick scales that fill the end of a bar and land on the next', { play(c, v) { const l = barsOf(c, LEAD).filter(b => heard(c, LEAD, b + 1)); for (const b of some(c, v, l, b => place(c, b))) { const to = sorted(c.bars[LEAD][b + 1])[0], row = bar(c, LEAD, b), from = c.BN - Math.min(6, c.BN / 2), last = row.filter(x => x.s < from).pop(), way = last && last.n > to.n ? -1 : 1; if (last) last.l = Math.min(last.l, from - last.s); const n = c.BN - from; c.bars[LEAD][b] = [...row.filter(x => x.s < from), ...Array.from({ length: n }, (_, i) => copy(last || to, Object.assign({ s: from + i, n: step(c, to.n, -way * (n - i)), l: 1, v: clamp(72 + i * 4, 1, 126), o: 0 }, vowel(last || to))))]; } } });
D('slides', 'TUNE', 'Notes slid into from the one below', { play(c, v) { for (const e of some(c, v, notes(c, LEAD), spot(c))) { const { n, l } = e.x, from = step(c, n, -1); if (from < c.range(LEAD)[0]) continue; const x = turnInto(c, e, LEAD, [[0, 0, from, 1, -8], [0, 36, n, l, 0]]); if (x) x.g = 1; } } });
D('bends', 'TUNE', 'Notes that start flat and are pushed up', { play(c, v) { for (const e of some(c, v, long(c, LEAD, 2).concat(notes(c, LEAD).filter(q => q.x.l < 2 && q.x.s % c.BT === 0)), spot(c))) { const { n, l } = e.x; if (n <= c.range(LEAD)[0]) continue; const x = turnInto(c, e, LEAD, [[0, 0, n - 1, 1, 2], [0, 44, n, l, 0]]); if (x) x.g = 1; } } });
D('tremolo', 'TUNE', 'Long notes struck over and over', { play(c, v) { for (const e of some(c, v, long(c, LEAD, 2), spot(c))) turnInto(c, e, LEAD, Array.from({ length: e.x.l }, (_, i) => [i, 0, e.x.n, 1, i ? -10 - (i % 2) * 4 : 0])); } });
D('leaps', 'TUNE', 'Notes thrown up an octave and back', { play(c, v) { const [lo, hi] = c.range(LEAD); for (const e of some(c, v, notes(c, LEAD).filter(e => e.x.s), spot(c))) { if (e.x.n + 12 <= hi) e.x.n += 12; else if (e.x.n - 12 >= lo) e.x.n -= 12; } } });
D('varies', 'TUNE', 'How much a tune changes when it comes back', { play(c, v) { const seen = new Set(); for (const e of some(c, v, notes(c, LEAD).filter(e => { const { s, k } = at(c, e.b); const again = s.nth > 0 || k > 3; return again && e.x.s % (c.BT * 2) !== 0; }), e => e.b + ' ' + e.x.s)) { seen.add(e.b); e.x.n = step(c, e.x.n, hash(c.seed + ' way ' + e.b + ' ' + e.x.s) % 2 ? 1 : -1); } } });
D('room', 'TUNE', 'Notes left out of the tune, the weakest first', { play(c, v) { const weak = e => e.x.s % c.BT === 0 ? 1 : 0, all = notes(c, LEAD).filter(e => e.x.s > 0); for (const group of [0, 1]) { const list = all.filter(e => weak(e) === group), share = clamp(v * 2 - group * 100, 0, 100) * (group ? 0.7 : 1); for (const e of some(c, share, list, spot(c))) { const l = c.bars[LEAD][e.b]; l.splice(l.indexOf(e.x), 1); } } } });
D('thirds', 'TUNE', 'Bars where the middle player goes along a third below', { play(c, v) { for (const b of some(c, v, barsOf(c, LEAD), b => place(c, b))) c.bars[CHORDS][b] = fit(c, CHORDS, c.bars[LEAD][b].map(x => copy(x, { n: step(c, x.n, -2), v: clamp(x.v - 12, 1, 126) }))); } });

// ======================================================================= who plays what
D('hands', 'BAND', 'Phrases where the low part takes the tune and the high part goes under', { play(c, v) { const l = phrases(c).slice(1); for (const p of some(c, v, l, phraseKey)) for (const b of inBars(p)) { const tune = c.bars[LEAD][b] || [], low = c.bars[BASS][b] || []; if (!tune.length) continue; const under = low.length ? low : (c.bars[CHORDS][b] || []); c.bars[BASS][b] = fit(c, BASS, tune.map(x => copy(x))); c.bars[LEAD][b] = fit(c, LEAD, [...new Map(under.map(x => [x.s, x])).values()].map(x => copy(x, { v: clamp(x.v - 10, 1, 126) }))); } } });
D('answers', 'BAND', 'Bars where the tune stops halfway and the others answer it', { play(c, v) { const H = c.BN / 2; for (const b of some(c, v, barsOf(c, LEAD), b => place(c, b))) { const row = c.bars[LEAD][b], call = row.filter(x => x.s < H).map(x => copy(x, { l: Math.min(x.l, H - x.s) })), said = call.length ? call : row.map(x => copy(x, { s: x.s - H })).filter(x => x.s >= 0); c.bars[LEAD][b] = call; if (!call.length) c.bars[LEAD][b] = [copy(row[0], { s: 0, l: 2 })]; c.bars[CHORDS][b] = [...(c.bars[CHORDS][b] || []).filter(x => x.s < H).map(x => copy(x, { l: Math.min(x.l, H - x.s) })), ...fit(c, CHORDS, said.map(x => copy(x, { s: x.s + H, n: onto(c, x.n, b, x.s + H) })))]; } } });
D('imitation', 'BAND', 'Bars where the middle player enters with the bar the tune has just played', { play(c, v) { for (const b of some(c, v, barsOf(c, LEAD).map(b => b + 1).filter(b => b < c.total), b => place(c, b)).sort((a, b) => a - b)) { const was = c.bars[LEAD][b - 1] || []; if (was.length) c.bars[CHORDS][b] = fit(c, CHORDS, was.map(x => copy(x, { n: x.s % c.BT ? step(c, x.n, -4) : onto(c, step(c, x.n, -4), b, x.s) }))); } } });
D('unison', 'BAND', 'Bars where the middle player plays the tune too, each in their own way', { play(c, v) { for (const b of some(c, v, barsOf(c, LEAD), b => place(c, b))) c.bars[CHORDS][b] = fit(c, CHORDS, c.bars[LEAD][b].flatMap((x, i) => x.l > 2 && i % 2 && x.s + x.l <= c.BN ? [copy(x, { l: x.l - 1 }), copy(x, { s: x.s + x.l - 1, n: step(c, x.n, 1), l: 1, v: x.v - 10 })] : [copy(x)])); } });
D('drone', 'BAND', 'Phrases where the low part holds the home note', { play(c, v) { const home = (() => { const [lo, hi] = c.range(BASS); let n = lo + mod(c.key - lo, 12); if (n + 12 <= (lo + hi) / 2) n += 12; return n; })(); for (const p of some(c, v, phrases(c), phraseKey)) for (const b of inBars(p)) c.bars[BASS][b] = [Object.assign({ s: 0, n: home, l: c.BN, v: 78, o: 0 }, c.sung ? { tok: 'ah' } : {})]; } });
D('locked', 'BAND', 'Bars where the bass strikes with the kick and nowhere else', { play(c, v) { for (const b of some(c, v, barsOf(c, BASS).filter(b => (c.bars[DRUMS][b] || []).some(x => x.n === KICK)), b => place(c, b))) { const was = sorted(c.bars[BASS][b]), hits = [...new Set(c.bars[DRUMS][b].filter(x => x.n === KICK).map(x => x.s))].sort((x, y) => x - y); c.bars[BASS][b] = hits.map((s, i) => copy([...was].reverse().find(x => x.s <= s) || was[0], { s, l: Math.max(1, Math.min(3, (hits[i + 1] ?? c.BN) - s)) })); } } });
D('layers', 'BAND', 'Players who come in one after another at the start', { play(c, v) { const who = [0, 1, 2, 3].filter(m => barsOf(c, m).length), order = who.slice().sort((a, b) => (a === LEAD ? 9 : hash(c.seed + ' in ' + a) % 8) - (b === LEAD ? 9 : hash(c.seed + ' in ' + b) % 8)); order.forEach((m, i) => { const till = Math.min(Math.round(i * 8 * v / 100 / 2) * 2 || (i ? 1 : 0), Math.floor(c.total / 2)); if (i) for (let b = 0; b < till; ++b) if ([0, 1, 2, 3].some(q => q !== m && heard(c, q, b))) c.bars[m][b] = []; }); } });
D('dropouts', 'BAND', 'Two bars at a time without the drums, the bass or the chords', { play(c, v) {
  const l = [];
  for (const m of [DRUMS, BASS, CHORDS]) for (let b = 2; b + 1 < c.total; b += 2) if (heard(c, m, b)) l.push([m, b]);
  for (const [m, b] of some(c, v * 0.6, l, x => x.join(' '))) {
    // Keep a section's explicitly staged part playing when its filter is
    // switched off. Returning the sweep to Auto releases it to dropouts.
    const seat = ['drums', 'bass', 'chords'][m];
    const staged = i => {
      const own = at(c, i).s.own;
      return own?.opens?.includes(seat) || own?.sweepBars?.[seat] === -1;
    };
    if (staged(b) || staged(b+1)) continue;
    if ([0, 1, 2, 3].some(q => q !== m && heard(c, q, b))) { c.bars[m][b] = []; c.bars[m][b + 1] = []; }
  }
} });
D('stops', 'BAND', 'Phrases that end with the band silent and the tune alone', { play(c, v) { for (const p of some(c, v, phrases(c).filter(p => p.n > 1), p => p.s.role + ' ' + p.i)) { const b = p.from + p.n - 1, H = c.BN / 2; for (const m of [DRUMS, BASS, CHORDS]) c.bars[m][b] = (c.bars[m][b] || []).filter(x => x.s < H).map(x => m === DRUMS ? x : copy(x, { l: Math.min(x.l, H - x.s) })); } } });
D('fours', 'BAND', 'Phrases where the tune rests and the drummer answers', { play(c, v) { for (const p of some(c, v * 0.5, phrases(c).filter((p, i) => i > 1 && p.i % 2 === 1), phraseKey)) for (const b of inBars(p)) { c.bars[LEAD][b] = []; const row = []; for (let s = 0; s < c.BN; ++s) { const h = hash(c.seed + ' four ' + b % 4 + ' ' + s) % 100; if (s % c.BT === 0 || h < 55) row.push({ s, n: s % c.BT === 0 && h % 3 === 0 ? KICK : h % 5 === 0 ? TOM : SNARE, l: 1, v: s % c.BT === 0 ? 96 : 60 + h % 30, o: 0 }); } c.bars[DRUMS][b] = row; } } });

// ======================================================================= the low part
D('walking', 'LOW', 'Bars where the bass walks, a note to a beat', { play(c, v) { for (const b of some(c, v, barsOf(c, BASS), b => place(c, b))) { const [lo, hi] = c.range(BASS), like = c.bars[BASS][b][0], B = beats(c), n0 = rootOf(c, b, 0, BASS), next = c.H[b + 1] ? rootOf(c, b + 1, 0, BASS) : n0, row = B.map((s, i) => { let n = i === 0 ? n0 : i === B.length - 1 ? step(c, next, next > n0 ? -1 : 1) : onto(c, n0 + [0, 4, 7, 9, 7][i % 5], b, s); while (n > hi) n -= 12; while (n < lo) n += 12; return copy(like, { s, n, l: c.BT, v: i % 2 ? 84 : 92, o: 0 }); }); c.bars[BASS][b] = row; } } });
D('octaves', 'LOW', 'Beats where the bass jumps up an octave on the off-beat', { play(c, v) { const l = barsOf(c, BASS).flatMap(b => beats(c).map(s => ({ b, x: { s } }))), half = c.BT >> 1 || 1, hi = c.range(BASS)[1]; for (const e of some(c, v, l, spot(c))) { const row = c.bars[BASS][e.b], from = [...sorted(row)].reverse().find(x => x.s <= e.x.s) || row[0], s = e.x.s + half; let low = from.n; while (low + 12 > hi) low -= 12; c.bars[BASS][e.b] = sorted([...row.filter(x => x.s < e.x.s || x.s >= e.x.s + c.BT).map(x => x.s < e.x.s ? copy(x, { l: Math.min(x.l, e.x.s - x.s) }) : x), copy(from, { s: e.x.s, n: low, l: half, o: 0 }), copy(from, { s, n: low + 12, l: 1, v: clamp(from.v - 6, 1, 126), o: 0 })]); } } });
D('acid', 'LOW', 'Bass notes that slide into the next and lean', { play(c, v) {
  for (const e of some(c, v, notes(c, BASS), spot(c))) {
    const row = sorted(c.bars[BASS][e.b]), n = row[row.indexOf(e.x) + 1];
    const gx = at(c, e.b).s.gx, line = gx?.g?.tunes?.[0]?.[gx.pt?.[1] || 0];
    if (hash(c.seed + ' lean ' + e.x.s) % 2) {
      if (line?.accent) continue;
      e.x.a = 1; e.x.v = clamp(e.x.v + 14, 1, 126);
    } else if (n) {
      if (line?.slide) continue;
      e.x.l = Math.max(e.x.l, n.s - e.x.s + 1); n.g = 1;
    } else if (!line?.accent) e.x.a = 1;
  }
} });

// ======================================================================= the chords
D('broken', 'CHORDS', 'Bars where the chords are played a note at a time', { play(c, v) { for (const b of some(c, v, barsOf(c, CHORDS), b => place(c, b))) { const hits = chordHits(c, b), like = c.bars[CHORDS][b][0], every = Math.max(1, c.BT >> 1), row = []; for (let s = 0, i = 0; s < c.BN; s += every, ++i) { const at = [...hits.keys()].filter(k => k <= s).sort((x, y) => y - x)[0], own = at == null ? [] : hits.get(at).map(x => x.n).sort((x, y) => x - y), t = own.length > 2 ? own : triad(c, b, s); if (t.length) row.push(copy(like, { s, n: t[[0, t.length - 1, 1, t.length - 1][i % 4]], l: every, v: clamp(like.v - (i % 2 ? 12 : 4), 1, 126), o: 0 })); } if (row.length) c.bars[CHORDS][b] = row; } } });
D('strum', 'CHORDS', 'How far apart the notes of a chord are struck', { play(c, v) { for (let b = 0; b < c.total; ++b) for (const l of chordHits(c, b).values()) if (l.length > 1) l.sort((x, y) => x.n - y.n).forEach((x, i) => { x.o = clamp((x.o || 0) + Math.round(i * 48 * v / 100 / (l.length - 1)), -48, 48); }); } });
D('skank', 'CHORDS', 'Bars where the chords come only on the off-beats, short', { play(c, v) { for (const b of some(c, v, barsOf(c, CHORDS), b => place(c, b))) { const like = c.bars[CHORDS][b][0], half = c.BT >> 1 || 1; c.bars[CHORDS][b] = beats(c).flatMap(s => triad(c, b, s + half).map(n => copy(like, { s: s + half, n, l: 1, o: 0 }))); } } });
D('comping', 'CHORDS', 'Fewer strokes from the chords, or more', { mid: true, play(c, v) { if (v < 50) { const l = c.bars[CHORDS].flatMap((_, b) => [...chordHits(c, b).keys()].filter(s => s).map(s => ({ b, x: { s } }))); for (const e of some(c, (50 - v) * 2, l, spot(c))) c.bars[CHORDS][e.b] = c.bars[CHORDS][e.b].filter(x => x.s !== e.x.s); return; }
  const l = barsOf(c, CHORDS).flatMap(b => { const has = chordHits(c, b); return Array.from({ length: c.BN }, (_, s) => s).filter(s => !has.has(s) && (s % c.BT) !== 0).map(s => ({ b, x: { s } })); }); for (const e of some(c, (v - 50) * 0.9, l, spot(c))) { const has = chordHits(c, e.b), from = [...has.keys()].filter(k => k < e.x.s).sort((x, y) => y - x)[0], own = from == null ? triad(c, e.b, e.x.s).map(n => copy(c.bars[CHORDS][e.b][0], { n })) : has.get(from); own.forEach(x => { if (x.s < e.x.s) x.l = Math.min(x.l, e.x.s - x.s); }); c.bars[CHORDS][e.b].push(...own.map(x => copy(x, { s: e.x.s, l: 1, v: clamp(x.v - 14, 1, 126), o: 0 }))); } } });
D('chugs', 'CHORDS', 'Muted low strokes between the chords', { play(c, v) { const l = barsOf(c, CHORDS).flatMap(b => Array.from({ length: c.BN }, (_, s) => s).filter(s => !c.bars[CHORDS][b].some(x => x.s === s)).map(s => ({ b, x: { s } }))); for (const e of some(c, v, l, spot(c))) { const row = c.bars[CHORDS][e.b], like = row[0]; row.forEach(x => { if (x.s < e.x.s) x.l = Math.min(x.l, e.x.s - x.s); }); row.push(copy(like, { s: e.x.s, n: rootOf(c, e.b, e.x.s, CHORDS), l: 1, v: 66, o: 0 })); } } });
D('gallop', 'CHORDS', 'Beats where chords and bass go long, short, short', { play(c, v) { const l = barsOf(c, CHORDS).flatMap(b => beats(c).filter(s => s + 3 < c.BN).map(s => ({ b, x: { s } }))); for (const e of some(c, v, l, spot(c))) for (const m of [CHORDS, BASS]) { const row = c.bars[m][e.b] || []; if (!row.length) continue; const near = row.filter(x => x.s >= e.x.s && x.s < e.x.s + 4), first = Math.min(...near.map(x => x.s)), own = near.filter(x => x.s === first), hit = own.length ? own : [copy(row[0], { n: rootOf(c, e.b, e.x.s, m) })]; c.bars[m][e.b] = sorted([...row.filter(x => x.s < e.x.s || x.s >= e.x.s + 4).map(x => x.s < e.x.s ? copy(x, { l: Math.min(x.l, e.x.s - x.s) }) : x), ...[[0, 2, 0], [2, 1, -12], [3, 1, -8]].flatMap(([s, n, q]) => hit.map(x => copy(x, { s: e.x.s + s, l: n, v: clamp(x.v + q, 1, 126), o: 0 })))]); } } });
D('rich', 'CHORDS', 'Sevenths in the chords, then ninths', { play(c, v) { const all = c.bars[CHORDS].flatMap((_, b) => [...chordHits(c, b)].filter(([, l]) => l.length > 1).map(([s, l]) => ({ b, x: { s }, l }))); for (const [up, share] of [[6, clamp(v * 2, 0, 100)], [1, clamp(v * 2 - 100, 0, 100)]]) for (const e of some(c, share, all, spot(c))) { const h = c.H[e.b], md = h.mode, r = h.split && e.x.s >= c.BN / 2 ? h.r2 : h.r, pc = md[(r + up) % md.length], [lo, hi] = c.range(CHORDS), top = Math.max(...e.l.map(x => x.n)); let n = top + mod(pc + c.key - top, 12); if (n > hi) n -= 12; if (n >= lo && !e.l.some(x => x.n === n)) c.bars[CHORDS][e.b].push(copy(e.l[0], { n, v: clamp(e.l[0].v - 8, 1, 126) })); } } });
D('clusters', 'CHORDS', 'Chords with the next note of the scale squeezed in', { play(c, v) { const all = c.bars[CHORDS].flatMap((_, b) => [...chordHits(c, b)].map(([s, l]) => ({ b, x: { s }, l }))); for (const e of some(c, v, all, spot(c))) { const low = e.l.reduce((a, x) => x.n < a.n ? x : a), n = step(c, low.n, 1); if (!e.l.some(x => x.n === n)) c.bars[CHORDS][e.b].push(copy(low, { n, v: clamp(low.v - 6, 1, 126) })); } } });
D('pushes', 'CHORDS', 'Chords and bass notes that come half a beat early', { play(c, v) { const early = c.BT >> 1 || 1; for (const m of [CHORDS, BASS]) for (const e of some(c, v, notes(c, m).filter(e => e.x.s && e.x.s % c.BT === 0), spot(c))) { const row = c.bars[m][e.b], s = e.x.s - early; row.forEach(x => { if (x !== e.x && x.s < s) x.l = Math.min(x.l, s - x.s); }); c.bars[m][e.b] = row.filter(x => x === e.x || x.s !== s || x.n !== e.x.n); e.x.s = s; e.x.l += early; } } });

// ======================================================================= the drummer
const free = (c, lanes, test) => barsOf(c, DRUMS).flatMap(b => Array.from({ length: c.BN }, (_, s) => s).filter(s => test(s) && !c.bars[DRUMS][b].some(x => x.s === s && lanes.includes(x.n))).map(s => ({ b, x: { s } })));
const small = [HAT, OPEN, RIM, TOM, BELL];
D('busy', 'DRUMS', 'Fewer small drums and cymbals, or more', { mid: true, play(c, v) { if (v < 50) { for (const e of some(c, (50 - v) * 2, notes(c, DRUMS).filter(e => small.includes(e.x.n) || (e.x.v < 60 && e.x.n !== KICK)), e => spot(c)(e) + ' ' + e.x.n)) { const l = c.bars[DRUMS][e.b]; if (l.length > 1) l.splice(l.indexOf(e.x), 1); } return; }
  const n = [HAT, RIM, BELL, TOM].map(k => [notes(c, DRUMS).filter(e => e.x.n === k).length, k]).sort((a, b) => b[0] - a[0])[0], lane = n[0] ? n[1] : HAT; for (const e of some(c, (v - 50) * 2, free(c, [lane], () => true), spot(c))) c.bars[DRUMS][e.b].push({ s: e.x.s, n: lane, l: 1, v: e.x.s % 2 ? 52 : 68, o: 0 }); } });
D('ghosts', 'DRUMS', 'Very soft snare notes between the loud ones', { play(c, v) { for (const e of some(c, v * 0.8, free(c, [SNARE, CLAP], s => s % c.BT !== 0), spot(c))) c.bars[DRUMS][e.b].push({ s: e.x.s, n: SNARE, l: 1, v: 30 + hash(c.seed + ' g ' + e.x.s) % 12, o: 0 }); } });
D('fills', 'DRUMS', 'Phrases the drummer rolls out of', { play(c, v) { for (const p of some(c, v, phrases(c).filter(p => p.n > 1 && heard(c, DRUMS, p.from + p.n - 1)), p => p.s.role + ' ' + p.i)) { const b = p.from + p.n - 1, from = c.BN - Math.min(8, c.BN / 2), way = hash(c.seed + ' f ' + p.i) % 3; c.bars[DRUMS][b] = c.bars[DRUMS][b].filter(x => x.s < from); for (let s = from; s < c.BN; ++s) if (way !== 1 || s % 3 !== 1) c.bars[DRUMS][b].push({ s, n: s - from < 3 ? SNARE : way === 2 ? SNARE : TOM, l: 1, v: 74 + (s - from) * 5, o: 0 }); } } });
D('hat_rolls', 'DRUMS', 'Hats that stutter in twos, threes and fours', { play(c, v) { for (const e of some(c, v * 0.7, notes(c, DRUMS).filter(e => e.x.n === HAT), spot(c))) e.x.r = 2 + hash(c.seed + ' r ' + e.x.s) % 3; } });
D('claps', 'DRUMS', 'Hands on the beats, then between them', { play(c, v) { const rank = s => s % c.BT === 0 ? (s / c.BT) % 2 ? 0 : 1 : s % 2 === 0 ? 2 : 3, l = c.live.flatMap(b => Array.from({ length: c.BN }, (_, s) => s).filter(s => rank(s) < 3).map(s => ({ b, x: { s } }))); for (let k = 0; k < 3; ++k) for (const e of some(c, clamp(v * 3 - k * 100, 0, 100), l.filter(e => rank(e.x.s) === k), spot(c))) { const row = bar(c, DRUMS, e.b); if (!row.some(x => x.s === e.x.s && x.n === CLAP)) row.push({ s: e.x.s, n: CLAP, l: 1, v: [92, 80, 66][k], o: 0 }); } } });
D('cross', 'DRUMS', 'A bell in threes against the beat', { play(c, v) { const gap = c.BT === 3 || c.BN % 3 === 0 ? 4 : 3, l = barsOf(c, DRUMS).flatMap(b => { const { k } = at(c, b), out = []; for (let s = 0; s < c.BN; ++s) if ((k % 2 * c.BN + s) % gap === 0) out.push({ b, x: { s } }); return out; }); for (const e of some(c, v, l, spot(c))) { const row = c.bars[DRUMS][e.b]; if (!row.some(x => x.s === e.x.s && x.n === BELL)) row.push({ s: e.x.s, n: BELL, l: 1, v: 72, o: 0 }); } } });
D('stomp', 'DRUMS', 'The kick on every beat, or a foot where nobody drums', { play(c, v) { const l = c.live.flatMap(b => beats(c).map(s => ({ b, x: { s } }))); for (const e of some(c, v, l, spot(c))) { const row = bar(c, DRUMS, e.b), k = row.find(x => x.s === e.x.s && x.n === KICK); if (k) k.v = Math.max(k.v, 104); else row.push({ s: e.x.s, n: KICK, l: 1, v: 104, o: 0 }); } } });
D('kicks', 'DRUMS', 'More kicks off the beat', { play(c, v) { for (const e of some(c, v * 0.6, free(c, [KICK, SNARE, CLAP], s => s % c.BT !== 0 && s > 0), spot(c))) c.bars[DRUMS][e.b].push({ s: e.x.s, n: KICK, l: 1, v: 88, o: 0 }); } });
D('half_time', 'DRUMS', 'Phrases where the drummer counts half as fast', { play(c, v) { const mid = Math.round(c.BN / 2 / c.BT) * c.BT; for (const p of some(c, v, phrases(c).filter(p => heard(c, DRUMS, p.from)), phraseKey)) for (const b of inBars(p)) { const was = c.bars[DRUMS][b] || [], back = was.find(x => x.n === CLAP) ? CLAP : SNARE; c.bars[DRUMS][b] = [...was.filter(x => x.n !== SNARE && x.n !== CLAP && (x.n !== KICK || x.s < mid)), { s: mid, n: back, l: 1, v: 112, o: 0 }]; } } });
D('double_time', 'DRUMS', 'Phrases where the drummer counts twice as fast', { play(c, v) { const half = c.BT >> 1 || 1; for (const p of some(c, v, phrases(c).filter(p => heard(c, DRUMS, p.from)), phraseKey)) for (const b of inBars(p)) c.bars[DRUMS][b] = [...(c.bars[DRUMS][b] || []).filter(x => x.n !== SNARE && x.n !== CLAP && x.n !== KICK), ...beats(c).flatMap(s => [{ s, n: KICK, l: 1, v: 104, o: 0 }, { s: s + half, n: SNARE, l: 1, v: 104, o: 0 }])]; } });
D('chops', 'DRUMS', 'Beats of the break cut out and put elsewhere', { play(c, v) { const l = barsOf(c, DRUMS).flatMap(b => beats(c).slice(1).map(s => ({ b, x: { s } }))), was = c.bars[DRUMS].map(r => (r || []).slice()); for (const e of some(c, v, l, spot(c))) { const B = beats(c), from = B[(B.indexOf(e.x.s) + 1 + hash(c.seed + ' cut ' + e.b % 4 + ' ' + e.x.s) % (B.length - 1)) % B.length], cut = was[e.b].filter(x => x.s >= from && x.s < from + c.BT); c.bars[DRUMS][e.b] = [...c.bars[DRUMS][e.b].filter(x => x.s < e.x.s || x.s >= e.x.s + c.BT), ...cut.map(x => copy(x, { s: x.s - from + e.x.s }))]; } } });

// ======================================================================= time
D('lilt', 'TIME', 'A lean in each beat: a waltz\'s second beat early, the second of a pair late', { play(c, v) { const by = Math.round(48 * v / 100), move = c.BN === 12 && c.BT === 4 ? s => s >= 4 && s < 8 ? -by : 0 : c.BT === 3 ? s => s % 3 === 1 ? by : 0 : c.six ? s => s % 6 >= 2 && s % 6 < 4 ? by : 0 : s => s % 4 === 2 ? Math.round(by * 0.7) : s % 2 ? Math.round(by * 0.4) : 0; for (let m = 0; m < 4; ++m) for (const { x } of notes(c, m)) { const d = move(x.s); if (d) x.o = clamp((x.o || 0) + d, -48, 48); } } });
D('pocket', 'TIME', 'The snare, the chords and the tune ahead of the beat, or behind it', { mid: true, play(c, v) { const by = Math.round((v - 50) / 50 * 42); for (let m = 0; m < 4; ++m) for (const { x, b } of notes(c, m)) if (m !== BASS && (m || x.n === SNARE || x.n === CLAP) && (by > 0 || b || x.s)) x.o = clamp((x.o || 0) + (m === LEAD ? by : Math.round(by * 0.7)), -48, 48); } });
D('floats', 'TIME', 'A tune that comes late, and lands with the others on the strong beats', { play(c, v) {
  // (a bar of three, five or seven has one strong beat, its first; the others have their middle too)
  const by = 48 * v / 100, strong = c.BN % (2 * c.BT) ? c.BN : c.BN / 2, line = c.bars[LEAD].flatMap((l, b) => sorted(l || []).map(x => ({ x, b, t: b * c.BN + x.s })));
  line.forEach((e, i) => {
    const { x, b, t } = e; if (!(x.s % strong)) return;
    // a grace and its note share a step, and move together: by as much as the later of them has room for
    const together = line.filter((q, k) => Math.abs(k - i) < 4 && q.t === t).map(q => q.was ?? q.x.o ?? 0), room = 48 - Math.max(...together);
    e.was = x.o || 0;
    x.o = e.was + clamp(Math.round(by * (0.5 + hash(c.seed + ' f ' + place(c, b) + ' ' + x.s) % 50 / 100)), 0, Math.max(0, room));
  });
  // (a note held up to the same key again is let go before it: in the notes, and in a file for another machine, one key sounds one thing at a time)
  line.forEach(({ x, t }, i) => { const next = line.slice(i + 1).find(q => q.x.n === x.n && q.t > t); if (next && t + x.l >= next.t && (x.o || 0) > (next.x.o || 0)) { if (x.l > 1) x.l = Math.max(1, next.t - t - 1); else x.o = next.x.o || 0; } });
} });
D('rubato', 'TIME', 'Phrases that press on and then give the time back', { time(c, v, put) { for (const p of phrases(c)) { const a = v / 100 * (0.8 + hash(c.seed + ' t ' + phraseKey(p)) % 5 / 10); put(p.from, 1 - 0.05 * a); put(p.from + p.n * 0.45, 1 + 0.09 * a); put(p.from + p.n - lastBeat(c), 1 - 0.24 * a); } } });
/** the last beat of a bar, in bars: in a bar of twos and threes, its last group */
const lastBeat = c => (c.last || c.BT) / c.BN;
/** the shape of a pause that adds so many steps to the time: a straight fall over `fall` steps to `to` of the speed, held there
 * for `hold`. All of it falls, where that is enough. A pause goes no slower than 20 beats a minute (a song slower than that, than itself), so a slow song has less
 * far to fall and holds its last steps, or starts a little sooner. least: how slow it may go, most: how many steps it may take */
function drawnOut(adds, span, least, most) {
  const extra = (fall, hold, to) => fall * (Math.log(1 / to) / (1 - to) - 1) + hold * (1 / to - 1);
  for (let all = span; ; ++all) for (let fall = all; fall >= all / 2; --fall) {
    const last = all + 1 > most && fall - 1 < all / 2;
    if (extra(fall, all - fall, Math.min(least, 0.95)) < adds && !last) continue;
    let lo = Math.min(least, 0.95), hi = 0.999; for (let i = 0; i < 30; ++i) { const mid = (lo + hi) / 2; if (extra(fall, all - fall, mid) >= adds) lo = mid; else hi = mid; }
    return { fall, hold: all - fall, to: Math.round(lo * 1000) / 1000 };
  }
}
// A pause: the players slow together over the last beat, hold what they have, and go on in time. A straight fall to a fifth of the
// speed doubles the time it takes, so a pause of two beats is a fall over two. Where the drums play a pause is half as long: they
// have a dance to keep, and a wait of a whole beat there is a stumble. A chant, and music with no beat, breathes for two.
const waits = c => { const [alone, drums] = [].concat(c.wait ?? (c.sung || c.free ? 2 : 1)); return b => heard(c, DRUMS, b) ? drums ?? alone / 2 : alone; };
D('pauses', 'TIME', 'Phrases that stop and wait on their last beat', { time(c, v, put, speed, steps) {
  const wait = waits(c);
  for (const p of some(c, v, phrases(c), phraseKey).filter((_, i, l) => (l.length - 1 - i) % (c.fewer || 1) === 0)) {   // (fewer: one in so many, where a song is too long for them all)
    const end = p.from + p.n, by = wait(Math.ceil(end) - 1) * lastBeat(c) * steps; if (!by) continue;
    const { fall, hold, to } = drawnOut(by, Math.max(2, Math.round(by)), Math.max(0.2, Math.min(1, 20 / speed(end))), p.n * steps / 2);
    put(end - (fall + hold) / steps, 1); if (hold) put(end - hold / steps, to); put(end, to); if (end < c.total) put(end, 1);
  }
} });
D('hurries', 'TIME', 'How much faster it ends than it starts', { time(c, v, put) { put(0, 1 - 0.12 * v / 100); put(c.total, 1 + 0.5 * v / 100); } });
D('slows', 'TIME', 'The last bars drawn out', { time(c, v, put) { const n = Math.min(4, c.total / 2); put(0, 1); put(c.total - n, 1); put(c.total, 1 - 0.5 * v / 100); } });

// ======================================================================= loud and soft
const louder = (x, by) => { x.v = clamp(Math.round(x.v * by), 12, 126); };
D('swells', 'LOUDNESS', 'Phrases that grow to the middle and fall away', { play(c, v) { for (const p of phrases(c)) for (const b of inBars(p)) for (let m = 0; m < 4; ++m) for (const x of c.bars[m][b] || []) { const t = (b - p.from + x.s / c.BN) / p.n; louder(x, 1 - 0.45 * v / 100 * (1 - Math.sin(Math.PI * t))); } } });
D('accents', 'LOUDNESS', 'The first of each group hard, the rest light', { play(c, v) { for (let m = 0; m < 4; ++m) for (const { x } of notes(c, m)) louder(x, x.s === 0 ? 1 + 0.2 * v / 100 : x.s % (c.six ? 6 : c.BT) === 0 ? 1 : 1 - 0.45 * v / 100); } });
D('echoes', 'LOUDNESS', 'Every second pair of bars soft, as an echo', { play(c, v) { for (let m = 0; m < 4; ++m) for (const { x, b } of notes(c, m)) if (at(c, b).k % 4 > 1) louder(x, 1 - 0.55 * v / 100); } });
D('contrast', 'LOUDNESS', 'Quiet sections quieter and loud ones louder', { play(c, v) { for (let m = 0; m < 4; ++m) for (const { x, b } of notes(c, m)) louder(x, (at(c, b).s.level || 60) >= 72 ? 1 + 0.16 * v / 100 : 1 - 0.5 * v / 100); } });
D('touch', 'LOUDNESS', 'Notes cut short, or held into the next', { mid: true, play(c, v) { for (const m of [BASS, CHORDS, LEAD]) for (const { x, b } of notes(c, m)) { const next = later(c.bars[m][b], x.s) ?? c.BN; if (v < 50) x.l = Math.max(1, Math.round(x.l * (1 - (50 - v) / 50 * 0.75))); else x.l = Math.max(x.l, Math.round(x.l + (next - x.s - x.l) * (v - 50) / 50)); } } });

// ======================================================================= the room and the tape
const sends = (song, kinds, f) => { (song.fx || []).forEach((q, i) => { if (kinds.test(q.type)) song.tracks.forEach(t => { if (t.sends) t.sends[i] = clamp(Math.round(f(t.sends[i] || 0)), 0, 100); }); }); };
const ROOMS = /VERBLAB|HALL|PLATE|ROOM|SPRING|SHIMMER|GATED|CAVE|CHURCH/, REPEATS = /PING|ECHO|DELAY/;
D('space', 'SOUND', 'A dry room, or a deep one', { mid: true, sound(song, v) { (song.fx || []).forEach(q => { if (ROOMS.test(q.type)) q.ret = clamp(Math.round((q.ret ?? 60) + (100 - (q.ret ?? 60)) * Math.max(0, v - 50) / 50), 0, 100); }); sends(song, ROOMS, x => v < 50 ? x * v / 50 : x + (Math.max(90, x) - x) * (v - 50) / 50); } });
D('echo', 'SOUND', 'More of the tune and the chords in the echo', { sound(song, v, c) { let k = (song.fx || []).findIndex(q => REPEATS.test(q.type)); if (k < 0) k = (song.fx || []).findIndex(q => ROOMS.test(q.type)); if (k >= 0) song.tracks.forEach((t, i) => { if (i !== c.members[DRUMS] && i !== c.members[BASS] && t.sends) t.sends[k] = clamp(Math.round((t.sends[k] || 0) + 70 * v / 100), 0, 100); }); } });
D('dirt', 'SOUND', 'The bass, the chords and the tune driven', { sound(song, v, c) { song.tracks.forEach((t, i) => { if (i === c.members[DRUMS]) return; const l = t.inserts || (t.inserts = []), has = l.find(x => x.type === 'FUZZLAB' && x.p[9]<5); if (has) { has.p = has.p.slice(); has.p[0] = clamp(Math.round(has.p[0] + (100 - has.p[0]) * 0.7 * v / 100), 0, 100); has.mix = clamp(Math.round((has.mix ?? 100) + (100 - (has.mix ?? 100)) * v / 100), 0, 100); } else if (l.length < 3) l.push(c.warm([Math.round(20 + 0.5 * v), 55, 45, 55], Math.round(20 + 0.6 * v))); }); } });
D('wear', 'SOUND', 'Fewer bits and more tape', { sound(song, v, c) {
  const towards = (from, to) => clamp(Math.round(from + (to - from) * v / 100), 0, 100);
  if (song.mix) song.mix.tape = towards(song.mix.tape || 0, 90);
  song.tracks.forEach((t, i) => {
    if (i !== c.members[DRUMS] && i !== c.members[CHORDS]) return;
    const list = t.inserts || (t.inserts = []);
    const bits = list.find(x => x.type === 'FUZZLAB' && Math.round(x.p[9] * .28) === 10);
    if (bits) bits.mix = towards(bits.mix ?? 100, 100);
    else if (list.length < 3) list.push(c.steps(Math.round(20 + 0.35 * v), Math.round(0.8 * v)));
  });
} });
D('bright', 'SOUND', 'The top of everything closed, or open', { mid: true, sound(song, v) { song.tracks.forEach(t => { if (t.eq) { t.eq.on = 1; t.eq.high = clamp(Math.round((t.eq.high ?? 64) + (v - 50) * 0.7), 0, 127); } }); } });

// ======================================================================= turned
const NAMES = Object.keys(DIALS), GROUPS = [...new Set(NAMES.map(n => DIALS[n].group))];
// who plays what comes first, then what is played, then when and how loud: the order below, whatever order a script says them in
const ORDER = ['half_time', 'double_time', 'chops', 'stomp', 'busy', 'kicks', 'ghosts', 'claps', 'cross', 'varies', 'room', 'leaps', 'drone', 'walking', 'skank', 'broken', 'gallop', 'chugs', 'comping', 'rich', 'clusters', 'pushes', 'locked', 'octaves', 'acid', 'imitation', 'unison', 'thirds', 'answers', 'hands', 'runs', 'melisma', 'turns', 'trills', 'rolls', 'slides', 'bends', 'graces', 'tremolo', 'fours', 'fills', 'hat_rolls', 'dropouts', 'stops', 'layers', 'touch', 'swells', 'accents', 'echoes', 'contrast', 'strum', 'lilt', 'pocket', 'floats', 'rubato', 'pauses', 'hurries', 'slows', 'space', 'echo', 'dirt', 'wear', 'bright'];
const turned = (dials, kind) => ORDER.filter(n => dials && dials[n] !== undefined && dials[n] !== DIALS[n].rest && DIALS[n][kind]).map(n => [n, clamp(+dials[n] || 0, 0, 100)]);
/** What a finger puts into a step, two notes where one was. The man of the SINGERs slides and leans by himself (SingerPlan.cpp):
 * given these too, he slides into a note that is itself a slide, and is on no pitch at all. So his genres are played without
 * them, unless a script turns them */
const FINGERS = ['trills', 'graces', 'turns', 'rolls', 'slides', 'bends', 'tremolo'];
const unfingered = dials => Object.fromEntries(Object.entries(dials || {}).filter(([n]) => !FINGERS.includes(n)));
/** the players' bars, played by the dials (only those of the groups named, for a player beside the four). c: {bars, H, secs, total, key, BN, BT, six, scale, seed, range(m), sung} */
function play(c, dials, groups) {
  const l = turned(dials, 'play').filter(([n]) => !groups || groups.includes(DIALS[n].group)); if (!l.length) return c.bars;
  for (let m = 0; m < 4; ++m) for (let b = 0; b < c.total; ++b) c.bars[m][b] = (c.bars[m][b] || []).map(x => copy(x));   // (bars may be shared where the music repeats)
  c.live = Array.from({ length: c.total }, (_, b) => b).filter(b => [0, 1, 2, 3].some(m => heard(c, m, b)));
  const own = c.strokes && new Set([...c.strokes, ...c.bars[DRUMS].flatMap(row => row.map(x => x.n))]);
  const kept = c.bars[DRUMS].map(row => row.filter(x => c.always?.['KSCHOTRB'[x.n]]?.includes(x.s)).map(x => copy(x)));
  for (const [n, v] of l) { c.dial = n; DIALS[n].play(c, v); }
  // on a tabla or a gong the pads are strokes: a dial plays more of the genre's own, and none it does not use,
  // but for a stamp, a clap and a bell
  if (own) c.bars[DRUMS].forEach((row, b) => { c.bars[DRUMS][b] = row.filter(x => own.has(x.n)); });
  // what the genre says a drum never plays, or always does, a dial does not change
  for (const row of c.bars[DRUMS]) if (row && row.length) for (const [k, steps] of Object.entries(c.never || {})) { const n = 'KSCHOTRB'.indexOf(k); for (let i = row.length; i--; ) if (row[i].n === n && steps.includes(row[i].s)) row.splice(i, 1); }
  c.bars[DRUMS].forEach((row, b) => { if (row.length) for (const x of kept[b]) if (!row.some(y => y.s === x.s && y.n === x.n)) row.push(x); });
  for (let m = 0; m < 4; ++m) { const [lo, hi] = m ? c.range(m) : [0, 127]; for (const row of c.bars[m]) if (row && row.length) { for (const x of row) { if (m) { while (x.n > hi) x.n -= 12; while (x.n < lo) x.n += 12; } x.l = Math.max(1, x.l); } sorted(row); } }
  return c.bars;
}
/** time with no beat in it: it leans on and hangs back by as much as a third, never for the same length twice */
function unmeasured(c) {
  const points = [[0, 0.9]];
  for (let at = 0.4, i = 0; at < c.total; ++i) { const h = hash(c.seed + ' free ' + i); points.push([at, i % 2 ? 1.14 + (h % 20) / 100 : 0.86 - (h % 20) / 100]); at += 0.35 + (h >>> 8) % 90 / 100; }
  return points;
}
/** the tempo's points, {bar, bpm, to} as a song keeps them, or null. steps: a bar's steps as the machine counts them. A curve
 * may have two points at one place, the way in to the first and the way out of the last: a new section's speed, or the return
 * from a pause. Both are kept. With one of them lost, the way in would be a slope from the point before, many bars long */
function time(c, dials, bpm, steps) {
  const l = turned(dials, 'time'), pace = (root.S88Ensemble || require('./generators/ensemble.js')).pace(c.secs); if (!l.length && !pace && !c.free) return null;   // (pace: what the sections say of their own speed)
  // too many points for a song to keep: the slopes go first, then every other pause, whole, then two of three
  for (c.fewer = 1; ; ++c.fewer) {
    const [points, pauses] = curve(c, l, pace, bpm, steps), kept = thinned(points, c.fewer > c.total ? new Set() : pauses);
    if (kept.length <= MOST_POINTS) { delete c.fewer; return kept; }
  }
}
/** the points of all the curves together, and the places that belong to a pause */
function curve(c, l, pace, bpm, steps) {
  const placed = p => p.map(([at, x]) => [Math.round(at * steps), x]), pauses = new Set(), on = [pace, c.free && unmeasured(c)].filter(Boolean).map(placed);
  /** a curve's height at a step, coming to it or (after) leaving it */
  const read = (p, s, after) => {
    const i = p.findIndex(q => after ? q[0] > s : q[0] >= s);
    if (i < 1) return i ? p[p.length - 1][1] : p[0][1];
    const [a, x] = p[i - 1], [b, y] = p[i];
    return x + (y - x) * (s - a) / (b - a);
  };
  // (the pauses come last: how far they may fall depends on how slow everything else has made it there)
  for (const [n, v] of l.slice().sort((a, b) => (a[0] === 'pauses') - (b[0] === 'pauses'))) {
    c.dial = n; const p = [], speed = at => bpm * on.reduce((x, q) => x * read(q, Math.round(at * steps), false), 1);
    DIALS[n].time(c, v, (at, x) => p.push([Math.max(0, at), x]), speed, steps);
    p.sort((a, b) => a[0] - b[0]); if (n === 'pauses') for (const [s] of placed(p)) pauses.add(s / 16); if (!p.length || p[0][0] > 0) p.unshift([0, 1]); on.push(placed(p));
  }
  const ats = [...new Set(on.flat().map(p => p[0]))].filter(s => s <= c.total * steps).sort((a, b) => a - b), out = [];
  for (const s of ats) {
    const [into, away] = [false, true].map(after => Math.round(clamp(bpm * on.reduce((x, p) => x * read(p, s, after), 1), Math.min(20, bpm), root.S88 ? root.S88.BPM_MAX : 1000) * 10) / 10);
    if (s > 0) out.push({ bar: s / 16, bpm: into, to: 'LINE' });
    if (!s || (away !== into && s < c.total * steps)) out.push({ bar: s / 16, bpm: away, to: 'LINE' });
  }
  return [out, pauses];
}
/** a curve of no more points than a song keeps (256), if its slopes are enough to leave out. The place that bends it least goes
 * first. whole: places nobody may take one of, where a pause starts, holds and ends. A pause whose start went would slow down all
 * the way from the point before it. A step stays, and so do the first point and the last */
const MOST_POINTS = 256;
function thinned(points, whole) {
  const at = []; for (const p of points) if (at.length && at[at.length - 1][0].bar === p.bar) at[at.length - 1].push(p); else at.push([p]);
  /** how far the curve moves, in beats a minute, if this place is left out */
  const bend = i => {
    const [a, l, b] = [at[i - 1].at(-1), at[i], at[i + 1][0]], straight = a.bpm + (b.bpm - a.bpm) * (l[0].bar - a.bar) / (b.bar - a.bar);
    return whole.has(l[0].bar) || (whole.size && l.length > 1) ? Infinity : Math.max(...l.map(p => Math.abs(p.bpm - straight))) + (l.length > 1 ? 1000 : 0);
  };
  for (let n = points.length; n > MOST_POINTS && at.length > 2; ) {
    let least = 1; for (let i = 2; i < at.length - 1; ++i) if (bend(i) < bend(least)) least = i;
    if (bend(least) === Infinity) break;
    n -= at.splice(least, 1)[0].length;
  }
  return at.flat();
}
/** the finished song's mix. c: {members} the track of each player */
function sound(song, dials, c) { for (const [n, v] of turned(dials, 'sound')) DIALS[n].sound(song, v, c); return song; }

const API = { DIALS, NAMES, unfingered, GROUPS, ORDER, play, time, sound };
root.S88GenreDials = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
