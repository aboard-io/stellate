// @ts-nocheck
// STELLATE 88: how players share the music, where it is not a tune over chords. These work on bars already written, notes
// in and notes out, so any player's part may go through them:
//   varied     one tune at the same time in another player's own way (heterophony)
//   timeline   onsets drawn to a bell's pattern that everyone follows
//   turns      a leader's bars and the group's, in turn (call and response); refrain is what the group sings
//   seated     who is in a section, where it names its players
//   pace       a section's own speed, as points of the song's tempo
//   ringing    plucked strings left to sound until something stops them
//   looped     a part that goes round in a length of its own, whatever the bar has
//   chopped    a held syllable cut and said over
//   rebarred   music written in one bar, set in the bars of another
//   handed     a section's tune given to another player, or shared by several in turn
//   moved      a section's notes in another key, where the player reaches them
(function (root) {
'use strict';
const { dice } = root.S88Generators || require('./core.js');
const mod = (a, n) => ((a % n) + n) % n;
const secAt = (secs, b) => secs.find(s => b >= s.start && b < s.start + s.bars) || secs[0];
const alone = l => (l || []).filter((x, i) => !l.some((y, k) => y.s === x.s && (y.n > x.n || (y.n === x.n && k < i)))).sort((a, b) => a.s - b.s);

/** a tune in another player's way: the strong notes together, the rest left out, filled, turned or a little late, the
 * same way each time the same bar comes back. c: {seed, bars: the tune's bars, N, BT, scale, key, range} */
function varied(c) {
  const [lo, hi] = c.range, all = c.bars.flatMap(b => alone(b)), mean = all.length ? all.reduce((a, x) => a + x.n, 0) / all.length : 60, lift = Math.round(((lo + hi) / 2 - mean) / 12) * 12;
  const fit = n => { while (n < lo) n += 12; while (n > hi) n -= 12; return n; };
  const step = (n, d) => { for (let k = 0; k < 6; ++k) { n += d; if (c.scale.includes(mod(n - c.key, 12))) break; } return n; };
  return c.bars.map(bar => { const l = alone(bar), out = [];
    l.forEach((x, i) => { const r = dice(c.seed + ' vary ' + l.map(y => y.s + '.' + mod(y.n, 12)).join() + i), beat = x.s % c.BT === 0, next = l[i + 1], n = fit(x.n + lift), v = Math.round(x.v * 0.84), way = r();
      const put = (s, len, m, soft = 0) => { if (s < c.N && len > 0) out.push({ s, n: fit(m), l: len, v: Math.max(20, v - soft), o: Math.min(40, 6 + Math.floor(r() * 16)) }); };
      if (!beat && x.l <= 2 && way < 0.3 && i) return;   // (a passing note this player leaves to the other)
      if (x.l >= c.BT && way < 0.45) { const d = Math.max(1, c.BT >> 1), to = next ? next.n + lift : n; put(x.s, x.l - d, n); put(x.s + x.l - d, d, to === n || Math.abs(to - n) > 5 ? step(n, r() < 0.6 ? 1 : -1) : step(n, Math.sign(to - n)), 10); return; }
      if (x.l >= 2 * c.BT && way < 0.75) { const d = Math.max(1, c.BT >> 1); for (let k = 0; k * d < x.l; ++k) put(x.s + k * d, d, k % 4 === 1 ? step(n, 1) : k % 4 === 3 ? step(n, -1) : n, k ? 8 : 0); return; }
      if (x.l >= 2 && way > 0.88) { put(x.s, 1, step(n, 1), 14); put(x.s + 1, x.l - 1, n); return; }
      put(x.s, x.l, n); });
    return out.sort((a, b) => a.s - b.s); });
}
/** a player's bars drawn to a timeline: a note a step from one of its strokes moves onto it, follow times in a hundred */
function timeline(bars, t, c) {
  const steps = t.steps || [], N = c.N, round = Math.max(1, Math.ceil((Math.max(0, ...steps) + 1) / N)), follow = (t.follow ?? 70) / 100, near = c.BT > 3 ? 2 : 1;
  if (!steps.length || !follow) return bars;
  return bars.map((bar, b) => { const own = steps.filter(s => Math.floor(s / N) === b % round).map(s => s % N), moved = new Map(), taken = new Set((bar || []).map(x => x.s).filter(s => own.includes(s)));
    for (const s of [...new Set((bar || []).map(x => x.s))].sort((x, y) => x - y)) { if (own.includes(s)) continue;
      const to = own.filter(q => Math.abs(q - s) <= near && !taken.has(q)).sort((x, y) => Math.abs(x - s) - Math.abs(y - s))[0];
      if (to != null && dice(c.seed + ' line ' + b % (4 * round) + ' ' + s)() < follow) { moved.set(s, to); taken.add(to); } }
    if (!moved.size) return bar;
    const l = bar.map(x => moved.has(x.s) ? { ...x, s: moved.get(x.s) } : x).sort((x, y) => x.s - y.s || x.n - y.n), at = [...new Set(l.map(x => x.s))];
    return l.map(x => { const next = at[at.indexOf(x.s) + 1] ?? N; return { ...x, l: Math.max(1, Math.min(x.l, next - x.s)) }; }); });
}
const TURNED = ['VERSE', 'CHORUS', 'HEAD', 'DROP', 'BRIDGE'];
/** whether bar b is the group's, not the leader's. turns: [the leader's bars, the group's] */
const replying = (turns, secs, b) => { const s = secAt(secs, b); return !!turns && TURNED.includes(s.role) && (b - s.start) % (turns[0] + turns[1]) >= turns[0]; };
/** whether the refrain is sung in bar b: in the group's bars where there are turns; with none, all of a chorus or a drop,
 * and in a song that has neither, two bars in four */
const sings = (turns, secs, b) => turns ? replying(turns, secs, b) : secs.some(s => HOOKED.includes(s.role)) ? HOOKED.includes(secAt(secs, b).role) : replying([2, 2], secs, b);
const HOOKED = ['CHORUS', 'DROP'], THIN = ['INTRO', 'BREAK', 'BUILD', 'TAG', 'OUTRO'];
/** a section that asks for the group by name: one that thins the band, or has nobody else to sing */
const wanted = (secs, b, seat) => { const s = secAt(secs, b); return !!seat && !!s.with?.includes(seat) && (THIN.includes(s.role) || !s.with.includes('lead')); };
/** the group's bars: one short answer, the same each time. Written out (hook: bars of {at, len, deg}), or made once for
 * the song from the leader's first call */
function refrain(c) {
  const [lo, hi] = c.range, own = n => { while (n > hi) n -= 12; while (n < lo) n += 12; return n; };
  const line = c.hook ? written(c) : called(c), len = c.hook ? c.hook.length : Math.max(1, ...line.map(x => x.b + 1));
  const theirs = b => sings(c.turns, c.secs, b), at = (b, k) => line.filter(x => x.b === k % len).map(x => ({ s: x.s, n: x.n > hi ? x.n - 12 : x.n, l: x.l, v: 88 }));
  return c.bars.map((_, b) => {
    const from = b - secAt(c.secs, b).start;
    if (!theirs(b)) return wanted(c.secs, b, c.seat) ? at(b, from) : [];
    // (the song has made it already: this player's own octave of it)
    if (c.made && !c.hook) return c.made[b].map(x => ({ ...x, n: own(x.n) }));
    return at(b, c.turns ? from % (c.turns[0] + c.turns[1]) - c.turns[0] : from);
  });
}
/** a hook's degrees as notes, where the singer sings them best */
function written(c) {
  const [lo, hi] = c.range, L = c.scale.length, mid = (lo + hi) / 2, home = c.key + 12 * Math.round((mid - 4 - c.key) / 12);
  const note = d => home + 12 * Math.floor(d / L) + c.scale[mod(d, L)];
  return c.hook.flatMap((l, b) => l.map(x => { let n = note(x.deg); while (n > hi) n -= 12; while (n < lo) n += 12; return { b, s: x.at, l: x.len, n }; }));
}
/** two bars at most: the first call's rhythm, simpler, falling to the home note */
function called(c) {
  const [lo, hi] = c.range, r = dice(c.seed + ' refrain'), mid = Math.round((lo + hi) / 2), line = [], turns = c.turns || [2, 2];
  const inKey = n => c.scale.includes(mod(n - c.key, 12)), step = (n, by) => { let k = Math.abs(by); const d = Math.sign(by); while (k) { n += d; if (inKey(n)) --k; } return n; };
  let home = mid - mod(mid - c.key, 12); while (home < lo) home += 12;
  const first = c.bars.findIndex((b, i) => alone(b).length > 1 && !replying(turns, c.secs, i)), call = first < 0 ? [] : alone(c.bars[first]);
  const len = Math.min(2, turns[1]), start = [2, 3, 4][Math.floor(r() * 3)];
  for (let b = 0; b < len; ++b) {
    const at = b ? c.starts : [...new Set(call.map(x => x.s).filter(s => s % (c.BT > 3 ? 2 : 1) === 0))].slice(0, 5), l = at.length > 1 ? at : c.starts;
    l.forEach((s, i) => line.push({ b, s, l: (l[i + 1] ?? c.N) - s }));
  }
  const n = line.length; line.forEach((x, i) => { x.n = i === n - 1 ? home : step(home, Math.max(0, Math.round(start * (1 - i / Math.max(1, n - 1)) + (i % 2 ? 1 : 0)))); });
  return line;
}
/** a player's bars with those of the sections it is not in left empty, but for the last bar of one it calls the end of (calls).
 * name: drums, bass, chords, lead or a seat */
const seated = (bars, secs, name) => secs.some(s => s.with || s.calls) ? bars.map((b, i) => { const s = secAt(secs, i), calls = s.calls?.includes(name); return (s.with ? s.with.includes(name) : !calls) || (calls && i === s.start + s.bars - 1) ? b : []; }) : bars;
/** a player who comes in to call the end of a section grows to the loudness of his next bar, where everyone follows him */
function calling(bars, secs, name) {
  const mean = l => (l || []).reduce((sum, x) => sum + x.v, 0) / ((l || []).length || 1), size = l => Math.max(0, ...l.map(x => x.s)) || 1;
  for (const s of secs) if (s.calls?.includes(name) && !s.with?.includes(name)) {
    const b = s.start + s.bars - 1, l = bars[b] || [], by = mean(bars[b + 1]) / (mean(l) || 1);
    if (l.length && by > 1) l.forEach(x => { x.v = Math.min(126, Math.round(x.v * by * (0.75 + 0.25 * x.s / size(l)))); });
  }
}
/** does a band lead into a new speed, over the bar before it, or step to it? A difference nobody would notice is a step. So is
 * one with a plain ratio (twice, half, half as fast again: the old beat counts the new one) and one so large that it is another
 * piece. What lies between sounds like a mistake with nothing to prepare it. ratio: the new speed by the old */
const leadsIn = ratio => { const r = Math.max(ratio, 1 / ratio); return r > 1.08 && r < 1.62 && Math.abs(r / 1.5 - 1) > 0.04; };
/** the sections' own speeds as [bar, factor] points, or null. One speed is kept to the section's end, two are a straight way
 * from the first to the second, and more are a way through them all, evenly spaced: a slow piece that breathes. The next section steps to its own (two points at one bar), or is led into over the last bar
 * before it, or as many bars as its `into` counts (never more than half the section): as its `into` says, or by the size of the change */
function pace(secs) {
  if (!secs.some(s => s.tempo)) return null;
  const ways = secs.map(s => { const l = [].concat(s.tempo || 100).map(x => x / 100); return l.length > 1 ? l : [l[0], l[0]]; });
  return secs.flatMap((s, i) => {
    const way = ways[i], z = way[way.length - 1], end = s.start + s.bars, next = secs[i + 1], to = next && ways[i + 1][0], each = s.bars / (way.length - 1);
    const points = way.map((x, k) => [s.start + k * each, x]);
    const leads = next && to !== z && (next.into ? next.into !== 'steps' : leadsIn(to / z));
    if (!leads) return points;
    const from = s.bars - Math.min(+next.into || 1, s.bars / 2), k = Math.min(way.length - 2, Math.floor(from / each));   // (where it starts to turn, on the way it was going)
    return [...points.filter(p => p[0] < s.start + from), [s.start + from, way[k] + (way[k + 1] - way[k]) * (from / each - k)], [end, to]];
  });
}

/** the strings of what is fingerpicked, low to high as its player holds it, then its frets, by the name of its sound: the
 * engine's own (GuitarTables.h, and tests/ensemble.test.mjs holds them together). A steel guitar's, where it is not here.
 * None: a string to a key, as a harp has */
const COURSES = { steel: [[40, 45, 50, 55, 59, 64], 20], nylon: [[40, 45, 50, 55, 59, 64], 19], ukulele: [[67, 60, 64, 69], 19], sitar: [[36, 43, 48, 55, 60], 20],
  bouzouki: [[48, 53, 57, 62], 26], cavaquinho: [[62, 67, 71, 74], 17], charango: [[67, 72, 76, 69, 76], 18] };
const EVERY = /\b(harp|koto|guzheng|qanun|dulcimer|theorbo)\b/i;
const strung = sound => EVERY.test(sound) ? null : COURSES[Object.keys(COURSES).find(k => String(sound).toLowerCase().includes(k))] || COURSES.steel;
/** the string a key is played on and how far up it, by the fret the hand is at: the engine's own choice (Guitar.cpp placeOf) */
function stopped(neck, n, hand = 0) {
  if (!neck) return { string: n, fret: 0 };
  const [strings, frets] = neck;
  const far = i => Math.abs(n - strings[i] - hand);
  let best = -1; strings.forEach((o, i) => { if (n >= o && n - o <= frets && (best < 0 || far(i) <= far(best))) best = i; });
  if (best < 0 && n > strings[0]) best = strings.length - 1;   // (past the top fret: further up the last string)
  return best < 0 ? { string: 0, fret: n - strings[0] } : { string: best, fret: n - strings[best] };
}
/** the strings of a whole chord under a hand that crosses them: one each, the highest note on the highest string that has it. A
 * note on its own is where the engine has it. notes: low to high; gives the string of each, null where there is none left */
function fingered(neck, notes, hand = 0) {
  if (notes.length < 2) return notes.map(n => stopped(neck, n, hand).string);
  const [strings, frets] = neck, left = strings.map((o, i) => [o, i]).sort((a, b) => b[0] - a[0]);
  return notes.slice().reverse().map(n => { const k = left.findIndex(([o]) => n >= o && n - o <= frets); return k < 0 ? null : left.splice(k, 1)[0][1]; }).reverse();
}
/** notes held for as long as the string would sound: until it is played again, or the fingers leave it for another chord. An
 * open string has no finger on it, and rings on into a chord that has its note. The same key again is let go as it is struck. For
 * another key the finger lands on the string a sixteenth before: two notes that met exactly would cross as soon as a player is a
 * hair late, and the second be a slur and not a pluck. No note is made shorter but for that, and where the hand leaves it.
 * c: {hands: the bars of each hand on the one instrument, sound, N, chord(bar, step): the notes of the chord there, 0..11}
 * strums: the fingers cross all the strings, so a chord has a string for each note, and is let go when the next one is struck.
 * The last hand is the fingers'. It sits at the fret, up to the seventh, where the fewest of its notes in a row share a string
 * (a chord played high and all on the top string cannot ring), and that fret is the answer; a thumb stays at the nut */
function ringing(c) {
  const strings = strung(c.sound), fingers = c.hands[c.hands.length - 1], hand = strings ? seat(strings, fingers) : 0, total = Math.max(...c.hands.map(h => h.length)), all = [], on = new Map();
  const chords = new Map(); if (c.strums && strings) fingers.forEach(l => { for (const s of new Set((l || []).map(x => x.s))) { const own = l.filter(x => x.s === s).sort((p, q) => p.n - q.n); if (own.length > 1) fingered(strings, own.map(x => x.n)).forEach((string, i) => { if (string != null) chords.set(own[i], { string, fret: own[i].n - strings[0][string], whole: true }); }); } });
  for (const bars of c.hands) bars.forEach((l, b) => (l || []).forEach(x => { const at = chords.get(x) || stopped(strings, x.n, bars === fingers ? hand : 0), e = { x, t: b * c.N + x.s, ...at }; all.push(e); if (!on.has(at.string)) on.set(at.string, []); on.get(at.string).push(e); }));
  const plays = Array.from({ length: total }, (_, b) => c.hands.some(h => h[b]?.length)), half = c.N / 2;
  for (const { x, t, string, fret, whole } of all) {
    let end = Math.min(total * c.N, t + 2 * c.N);                       // (by two bars there is little left of it)
    const next = on.get(string).filter(e => e.t > t).sort((a, b) => a.t - b.t || (a.x.n === x.n ? 1 : -1))[0];   // (of two at once, another key)
    const off = next ? Math.max(t + 1, next.t - (next.x.n === x.n || whole && next.whole ? 0 : 1)) : Infinity;
    if (off <= end) end = off;
    const here = c.chord(Math.floor(t / c.N), t % c.N), same = here.join();
    let stop = Infinity;                                                // (and here it is damped, however long it was written)
    for (let u = (Math.floor(t / half) + 1) * half; u < Math.min(stop, total * c.N, Math.max(end, t + x.l)); u += half) {
      const b = Math.floor(u / c.N), next = c.chord(b, u % c.N);
      if (!plays[b] || (next.join() !== same && (fret || !next.includes(mod(x.n, 12))))) stop = u;   // (a bar's rest is a hand laid on the strings)
    }
    x.l = Math.min(Math.max(x.l, end - t), off - t, stop - t);
  }
  return hand;
}
/** the fret a hand is best at: where notes that follow one another in a bar are least often on one string */
function seat(strings, bars) {
  const kinds = [...new Map(bars.filter(l => l?.length).map(l => [l.map(x => x.s + '.' + x.n).join(), l])).values()];
  const clash = at => kinds.reduce((sum, l) => { const seen = new Map(); for (const x of l) { const { string } = stopped(strings, x.n, at); if (seen.has(string) && seen.get(string) !== x.n) ++sum; seen.set(string, x.n); } return sum; }, 0);
  let best = 0, least = clash(0); for (let at = 1; at <= 7; ++at) { const k = clash(at); if (k < least) { least = k; best = at; } }
  return best;
}

/** the first steps of a part in each section, round and round to its end. A section that begins with a rest longer than
 * the loop keeps what it has */
function looped(bars, secs, steps, N) {
  const out = bars.map(() => []);
  for (const s of secs) {
    const all = Array.from({ length: s.bars }, (_, k) => (bars[s.start + k] || []).map(x => ({ ...x, at: k * N + x.s }))).flat(), one = all.filter(x => x.at < steps);
    const put = (x, at) => { const b = Math.floor(at / N); if (b >= s.bars) return; const { at: _, ...note } = x; out[s.start + b].push({ ...note, s: at - b * N }); };
    if (!one.length) { all.forEach(x => put(x, x.at)); continue; }
    for (let from = 0; from < s.bars * N; from += steps) for (const x of one) put({ ...x, l: Math.min(x.l, steps - x.at) }, from + x.at);
  }
  return out;
}
/** held notes cut into quick ones on the same pitch. often: 0 to 100 */
function chopped(bars, often, seed, BT, N) {
  return bars.map((bar, b) => (bar || []).flatMap((x, i) => {
    if (x.l < BT || dice(seed + ' chop ' + b % 8 + ' ' + i)() * 100 >= often) return [x];
    const each = x.l >= 2 * BT ? Math.max(1, BT >> 1) : 1, n = Math.min(8, Math.floor(x.l / each));
    return Array.from({ length: n }, (_, k) => ({ ...x, s: x.s + k * each, l: each, v: Math.max(20, x.v - (k % 2 ? 12 : 4)), ...(k ? { o: 0 } : {}) }));
  }).filter(x => x.s < N));
}
/** bars of one metre as bars of another. of, into: {N: the steps in a bar, T: its sixteenths}; count: the bars wanted.
 * A bar of twelve triplet steps lasts sixteen sixteenths, so its notes fall between the other's steps */
function rebarred(bars, of, into, count) {
  const out = Array.from({ length: count }, () => []), by = (of.T / of.N) / (into.T / into.N);
  bars.forEach((bar, b) => (bar || []).forEach(x => {
    const at = (b * of.N + x.s + (by === 1 ? 0 : (x.o || 0) / 100)) * by, step = Math.round(at), o = by === 1 ? x.o || 0 : Math.round((at - step) * 100), k = Math.floor(step / into.N);
    if (k >= count) return;
    const note = { ...x, s: step - k * into.N, l: Math.max(1, Math.round(x.l * by)) }; if (o) note.o = o; else delete note.o; out[k].push(note);
  }));
  return out;
}
const outside = (notes, [lo, hi], by) => notes.reduce((n, x) => n + (x.n + by < lo || x.n + by > hi ? 1 : 0), 0);
/** how far to move notes so that as many as can be are in reach: by, or by and some octaves */
const reach = (notes, range, by = 0) => [0, -12, 12, -24, 24].map(o => by + o).reduce((a, b) => outside(notes, range, b) < outside(notes, range, a) ? b : a);
/** a section's bars in another key @returns {void} the bars themselves are changed */
function moved(bars, s, by, range) {
  const all = bars.slice(s.start, s.start + s.bars).flatMap(b => b || []), to = reach(all, range, by);
  for (const x of all) { x.n += to; while (x.n > range[1]) x.n -= 12; while (x.n < range[0]) x.n += 12; }
}
/** who has the tune in bar b, where its section says: a player's name, or '' */
const leading = (secs, b) => { const s = secAt(secs, b), l = s.own?.lead; if (!l) return ''; const each = s.bars >= 8 ? 4 : s.bars >= 4 ? 2 : 1; return l[Math.floor((b - s.start) / each) % l.length]; };
/** the tune's bars that a player has, in his own range; null in the others */
function handed(tune, secs, name, range) {
  if (!secs.some(s => s.own?.lead?.includes(name))) return null;
  const mine = tune.map((_, b) => leading(secs, b) === name), out = tune.map(() => null);
  for (const s of secs) {
    const own = Array.from({ length: s.bars }, (_, k) => s.start + k).filter(b => mine[b]), to = reach(own.flatMap(b => tune[b] || []), range);
    for (const b of own) out[b] = (tune[b] || []).map(x => { let n = x.n + to; while (n > range[1]) n -= 12; while (n < range[0]) n += 12; return { ...x, n }; });
  }
  return out;
}

/** a hand that strums a stroke a step on a guitar's neck has more than one stroke: the strong ones are the whole chord, left to
 * ring; of the soft ones between, the left hand chokes those on the way up, a little lighter, and those on the way down brush the
 * top two strings. A bar with nothing to choke is another style, and is left as it is. bars: notes by bar, N steps each, changed
 * as they are. Strong: near the loudest of its own bar and the bars beside it, or the loudest its bar has. A choked stroke's notes
 * are marked (hush), and keep the mark wherever they move until the damping is written for them; gives how many strokes are */
function strummed(bars, N) {
  const loudest = bars.map(l => (l || []).reduce((m, x) => Math.max(m, x.v), 0)), soft = [];
  const at = (b, s) => (bars[b + Math.floor(s / N)] || []).filter(x => x.s === (s + N) % N);
  bars.forEach((bar, b) => { for (const s of new Set((bar || []).map(x => x.s))) {
    const chord = at(b, s), v = Math.max(...chord.map(x => x.v));
    if (v >= 0.8 * Math.max(loudest[b - 1] || 0, loudest[b], loudest[b + 1] || 0) || v === loudest[b]) continue;
    if (chord.length < 2 || chord.some(x => x.l > 1) || ![-1, 1].some(d => at(b, s + d).some(y => chord.some(x => x.n === y.n)))) continue;
    soft.push({ b, s, chord });
  } });
  const chokes = soft.filter(x => x.s % 2), choking = new Set(chokes.map(x => x.b)), drop = new Set();
  for (const { b, s, chord } of soft) {
    if (s % 2) chord.forEach(x => { x.v = Math.round(x.v * 0.85); x.hush = 1; if (x.o < 0) x.o = 0; });   // (no sooner than its step, where the hand comes down)
    else if (choking.has(b)) chord.sort((x, y) => y.n - x.n).forEach((x, i) => { if (i > 1) drop.add(x); else x.v = Math.min(127, Math.round(x.v * 1.1)); });   // (two strings have to be heard beside four)
  }
  bars.forEach((bar, b) => { if (bar) bars[b] = bar.filter(x => !drop.has(x)); });
  return chokes.length;
}
/** the notes of a pattern where they sound, its own and its SUBs': each with its list, and whether another may sound in the same
 * pass. A SUB's way takes the place of the pattern's notes under it, and its notes are written from its own corner */
function placed(p) {
  const under = (u, x) => x.s >= u.s && x.s < u.s + u.len && x.n >= u.lo && x.n <= u.hi, subs = p.subs || [];
  const all = (p.notes || []).map(x => ({ x, s: x.s, n: x.n, u: null, way: null, from: 0 }));
  for (const u of subs) for (const way of u.vars) for (const x of way.notes || []) all.push({ x, s: x.s + u.s, n: x.n + u.lo, u, way, from: u.s });
  const together = (a, b) => a.u && b.u ? a.way === b.way || a.u !== b.u : a.u ? !under(a.u, b) : b.u ? !under(b.u, a) : true;
  return { all, together };
}
/** a swung off-beat written as its beat's last sixteenth moves to the eighth, where the song's swing takes it: a chord whole, or a
 * drum's stroke, and only where the eighth is free every time it is heard. p: a pattern and its SUBs */
function offBeats(p, kit) {
  const { all, together } = placed(p), strokes = new Map(), gone = new Set(), moving = [];
  const list = a => a.way || p;
  for (const a of all) if (Number.isInteger(a.s) && a.s % 4 === 3) {
    const of = strokes.get(list(a)) || strokes.set(list(a), new Map()).get(list(a)), k = a.s + ':' + (kit ? a.n : '');
    of.set(k, [...(of.get(k) || []), a]);
  }
  for (const of of strokes.values()) for (const stroke of of.values()) {
    if (Math.min(...stroke.map(a => Math.abs(a.x.o || 0))) > 20) continue;                  // (further off than a player's touch, it is a third of a beat, or a grace)
    const first = stroke[0], before = all.filter(b => b.s === first.s - 1 && (!kit || b.n === first.n) && stroke.some(a => together(a, b)));
    if (first.s - 1 < first.from) continue;
    // the off-beat is taken: a line's run stays, and the kit's double goes, unless it is taken only in some of the ways
    if (before.length) { if (kit && before.some(b => list(b) === list(first))) stroke.forEach(a => gone.add(a.x)); continue; }
    moving.push(stroke);
  }
  for (const a of moving.flat()) { a.x.s -= 1; if (!kit) a.x.l = (a.x.l || 1) + 1; }
  if (gone.size) for (const l of new Set(all.map(list))) l.notes = l.notes.filter(x => !gone.has(x));
}
/** the damping for the strokes a hand chokes (strummed), where they have come to stand: the steps of a pattern where every way of
 * playing it has a choked stroke and none that rings. null: it has none. The marks are taken off */
function hushed(p) {
  const { all } = placed(p), hush = new Set(all.filter(a => a.x.hush).map(a => a.s));
  for (const a of all) { if (!a.x.hush) hush.delete(a.s); delete a.x.hush; }
  return hush.size ? hush : null;
}

const API = { COURSES, offBeats, hushed, secAt, looped, strummed, chopped, rebarred, moved, leading, handed, varied, timeline, replying, refrain, seated, calling, pace, leadsIn, ringing, stopped, fingered, strung };
root.S88Ensemble = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
