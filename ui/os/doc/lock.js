// The lines a pitch is drawn to: none, every key, the song's scale, the chord of the moment, or any scale or tuning of the
// theory shelf at its exact cents. One lock, a track's own, for the sheet of the Handwriting room and for the note editor.
// Pitch is in cents here (6000 is C4) and time in sixteenths from the start of the song. Pure: no engine, no drawing.
//   song.tracks[t].lock   { to, pull, grid, time, name, steps, period, names, up, down }
//     to      'free' | 'semi' | 'key' | 'chord' | the id of a scale or tuning of the shelf, whose cents are kept with it (so
//             a song needs no shelf to sound the same)
//     pull    0..100: how strongly a pitch is drawn to the lines. grid, time: the same for when notes start
// Defines window.S88Lock.
(function (root) {
'use strict';
const Tune = root.S88TuningLine || require('../music/tuning-line.js');
const M = () => root.S88, mod = (x, n) => ((x % n) + n) % n, TOP = 12700;
const GRIDS = [4, 2, 4 / 3, 1, 2 / 3, .5]; // sixteenths: 1/4, 1/8, 1/8 triplets, 1/16, 1/16 triplets, 1/32
/** a track's lock, whole. A track from before there was one: the scale where SNAP TO SCALE is on */
const of = tr => ({ to: tr?.snap === 0 ? 'free' : 'key', pull: 100, grid: 1, time: 0, ...tr?.lock });

// ======================================================================= the chord of the moment
/** the scale's own triad on the key, where a song has no chords */
/** where the octave is not twelve keys (ui/os/music/octave.js): a song's, or a track's */
const octave = (s, tr) => (s.tuning || tr?.tuning) && M().octave ? M().octave(s, tr) : null;
const tonic = s => {
  const o = octave(s), l = M().scaleSteps(s.scale) || M().SCALES.MAJOR, key = o ? o.key : s.key || 0;
  const steps = o ? o.steps : l, at = i => steps[i % steps.length] + (o?.per || 12) * Math.floor(i / steps.length);
  const tones = o && steps.length !== 7 ? [0, l.includes(3) && !l.includes(4) ? 3 : 4, 7].map(t => o.over(key, t)) : [0, at(2), at(4)];
  return { root: key, bass: key, tones, lift: 0 };
};
const progOf = (s, sc) => (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0];
const seen = new WeakMap(); // (a list of parts never changes: another song has another)
/** every stretch of the song with its chord: [{ from, to, chord, home }]. After the end the last part goes on */
function chords(s) {
  const key = [s.scenes, s.progs, s.key, s.scale, s.tuning], read = c => (s.tuning ? M().chordKeyed(c, s.key || 0, s.scale, s) : M().chordPcs(c, s.key || 0, s.scale)), was = seen.get(s.sections);
  if (was && was.key.every((x, i) => x === key[i])) return was.list;
  const list = [], put = (from, to, chord, home, id) => { const q = list.at(-1); if (q && q.id === id && q.to === from) q.to = to; else if (to > from) list.push({ from, to, chord, home, id }); };
  let start = 0;
  const parts = s.sections.length ? s.sections : [{ scene: s.scenes[0]?.id, bars: 1 }];
  parts.forEach((sec, k) => {
    const last = k === parts.length - 1, long = sec.bars * (sec.repeat || 1) * 16, end = start + long + (last ? 4096 : 0);
    const prog = progOf(s, s.scenes.find(x => x.id === sec.scene)), l = (prog?.chords || []).map(c => ({ c, beats: c.beats || 4, pcs: read(c) })).filter(q => q.pcs);
    if (!l.length) { const q = tonic(s); put(start, end, q, q, JSON.stringify(q)); start += long; return; }
    const home = prog.home && read(prog.home) || l[0].pcs;
    for (let at = start, i = 0; at < end; i = (i + 1) % l.length) { const to = Math.min(end, at + l[i].beats * 4); put(at, to, l[i].pcs, home, JSON.stringify([l[i].pcs, home])); at = to; }
    start += long;
  });
  seen.set(s.sections, { key, list });
  return list;
}
const chordAt = (s, step) => { const l = chords(s); return l.find(q => step < q.to) || l.at(-1); };

// ======================================================================= FOLLOW: what a written key sounds as (Mangles.cpp, followTrack)
const near6 = (x, per = 12) => { const v = mod(x, per); return v > (per - 1 >> 1) ? v - per : v; };
/** the key and the scale of a song in a track's keys, and how many make an octave */
const laid = (s, tr) => { const o = octave(s, tr); return o ? { key: o.key, l: o.steps, per: o.per } : { key: s.key || 0, l: M().scaleSteps(s.scale) || M().SCALES.MAJOR, per: 12 }; };
function shift({ key, l, per }, n, d) {
  const rel = n - key, o = Math.floor(rel / per), pc = rel - per * o, i = l.filter(x => x <= pc).length - 1;
  const g = o * l.length + i + d, u = Math.floor(g / l.length);
  return key + per * u + l[g - u * l.length] + pc - l[i];
}
/** which step of the scale a chord stands on, -3 to 3; null: on none of them */
function degree({ key, l, per }, ch) {
  const i = l.indexOf(mod(ch.root - ch.lift - key, per));
  return i < 0 ? null : i > Math.floor(l.length / 2) ? i - l.length : i;
}
/** the key a note of a track sounds as at a step: a track that follows the chords moves with them */
function follow(s, tr, step, n) {
  const how = tr.mode === 3 ? 'OFF' : tr.follow || 'DEGREE';
  if (how === 'OFF') return n;
  const q = chordAt(s, step), own = tr.tuning ? root.S88Octave.of(s, tr) : null, brought = c => (own ? root.S88Octave.bring(c, octave(s), own) : c), ch = brought(q.chord), home = brought(q.home), at = laid(s, tr), { per } = at;
  if (how === 'CHORD TONES') {
    for (let d = 0; d <= per >> 1; ++d) for (const sign of [-1, 1]) if (ch.tones.some(x => mod(x, per) === mod(n + sign * d - ch.root, per))) return n + sign * d;
    return n;
  }
  const lift = ch.lift - home.lift, a = degree(at, ch), b = degree(at, home);
  if (how === 'DEGREE' && a != null && b != null) return shift(at, n, a - b) + lift;
  return n + near6(ch.root - ch.lift - home.root + home.lift, per) + lift;
}
/** where a key of a track stands on the lines, in cents, in the song's tuning or its own (its note, whatever pitch the song's A is at); null: it plays nothing */
const tuned = (s, tr, n) => { const p = Tune.placeOf(s, tr, n); return p == null ? null : p * 100; };
/** the key to write on a track for a pitch at a step, and how far the pitch is from it in cents: { n, off } */
function write(s, tr, step, cents) {
  const guess = Math.round(cents / 100), t = tr?.tuning || s.tuning;
  let best = null;
  const reach = t?.scale?.length ? 128 : 14;
  for (let n = Math.max(0, guess - reach); n <= Math.min(127, guess + reach); ++n) {
    const p = tuned(s, tr, follow(s, tr, step, n));
    if (p == null) continue;
    const off = cents - p, far = Math.abs(off) + Math.abs(n - guess) * .001;
    if (!best || far < best.far) best = { n, off, far };
  }
  return best && { n: best.n, off: Math.round(best.off * 100) / 100 };
}

// ======================================================================= the lines
const named = (n, s, tr) => { const o = s && octave(s, tr); return o ? o.name(n) : M().noteName(n, tr); };
/** a note of a chord by its own letter: over B the third is D sharp, and not E flat. (Where notes have other names than letters, theirs) */
const LETTERS = 'CDEFGAB', PLACE = [0, 2, 4, 5, 7, 9, 11], STEP = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
function spelt(ch, n, s, tr) {
  const root0 = /^([A-G])[#b]?-?\d*$/.exec(named(mod(ch.root, 12), s, tr)), up = mod(n - ch.root, 12), name = named(n, s, tr);
  if (!root0 || !/^[A-G]/.test(name) || !ch.tones.some(x => mod(x, 12) === up)) return name;
  const l = (LETTERS.indexOf(root0[1]) + STEP[up]) % 7, by = near6(mod(n, 12) - PLACE[l]);
  return Math.abs(by) > 1 ? name : LETTERS[l] + (by > 0 ? '#' : by < 0 ? 'b' : '') + (Math.floor((n - by) / 12) - 1);
}
const kept = new Map(), keep = (id, make) => { let v = kept.get(id); if (!v) { if (kept.size > 80) kept.clear(); kept.set(id, v = make()); } return v; };
/** the lines of the keys that KEEP lets through, as they are tuned */
function ofKeys(s, tr, id, keepIt, main, name = n => named(n, s, tr)) {
  const tune = tr?.tuning || s.tuning;
  return keep(JSON.stringify([id, s.key, s.scale, tune || 0, tune && s.ref || 0]), () => {
    const l = [];
    for (let n = 0; n < 128; ++n) if (keepIt(n)) { const c = tuned(s, tr, n); if (c != null && c >= 0 && c <= TOP) l.push({ c, name: name(n), main: main(n) }); }
    return l.sort((a, b) => a.c - b.c);
  });
}
/** the lines of a scale by its cents, from the song's key */
function ofSteps(s, k) {
  return keep(JSON.stringify([k.to, k.steps, k.period, s.key]), () => {
    const l = [], period = k.period || 1200, start = 6000 + (s.key || 0) * 100, has = (way, d) => !way?.length || way.some(q => mod(q - 1, k.steps.length) === d);
    for (let o = -Math.ceil(start / period) - 1; start + o * period <= TOP; ++o) k.steps.forEach((x, d) => {
      const c = start + o * period + x;
      if (c >= 0 && c <= TOP) l.push({ c, name: k.names?.[d] || String(d + 1), main: d === 0, ...!has(k.up, d) ? { up: false } : {}, ...!has(k.down, d) ? { down: false } : {} });
    });
    return l;
  });
}
/** the lines a lock has, and where they change: [{ from, to, lines }] between two steps. Free has none */
function spans(s, tr, k, from, to) {
  const { key, per } = laid(s, tr), o = octave(s, tr), pc = n => mod(n - key, per) === 0, heard = c => (tr?.tuning ? root.S88Octave.bring(c, octave(s), root.S88Octave.of(s, tr)) : c);
  if (k.to === 'chord') return chords(s).filter(q => q.to > from && q.from < to).map(q => ({ from: Math.max(from, q.from), to: Math.min(to, q.to), id: q.id,
    lines: (c => ofKeys(s, tr, 'chord' + JSON.stringify(c), n => c.tones.some(x => mod(x + c.root - n, per) === 0) || mod(n - c.bass, per) === 0, n => mod(n - c.root, per) === 0, n => (o ? named(n, s, tr) : spelt(c, n, s, tr))))(heard(q.chord)) }));
  const lines = k.to === 'free' ? [] : k.to === 'semi' ? ofKeys(s, tr, 'semi', () => true, pc) : k.steps?.length ? ofSteps(s, k) : ofKeys(s, tr, 'key', n => M().inScale(n, s, tr), pc);
  return [{ from, to, id: k.to, lines }];
}
const linesAt = (s, tr, k, step) => spans(s, tr, k, step, step + 1e-6)[0].lines;
/** the last line at or below a pitch, -1 none */
function below(lines, c) { let a = 0, b = lines.length; while (a < b) { const m = (a + b) >> 1; if (lines[m].c <= c) a = m + 1; else b = m; } return a - 1; }
/** the nearest line to a pitch: its place in the list, -1 when there are none */
function nearest(lines, c) { const i = below(lines, c); return i < 0 ? (lines.length ? 0 : -1) : i + 1 < lines.length && lines[i + 1].c - c < c - lines[i].c ? i + 1 : i; }
const ways = new WeakMap();
/** only the lines that a scale uses on the way up (dir 1), or down (-1) */
function going(lines, dir) {
  if (!dir || !lines.some(q => q.up === false || q.down === false)) return lines;
  let w = ways.get(lines);
  if (!w) ways.set(lines, w = { up: lines.filter(q => q.up !== false), down: lines.filter(q => q.down !== false) });
  const l = dir > 0 ? w.up : w.down;
  return l.length ? l : lines;
}
/** a pitch drawn to the lines by 0..100. It is a smooth staircase: between two lines it still goes from one to the other, only
 * later and faster, so a glide stays one at any strength */
function pull(lines, c, amount) {
  const a = amount / 100;
  if (!lines.length || a <= 0) return c;
  const i = below(lines, c), lo = lines[i], hi = lines[i + 1];
  if (!lo || !hi) return c + ((lo || hi).c - c) * a;
  const gap = hi.c - lo.c, u = gap ? Math.max(0, Math.min(1, ((c - lo.c) / gap - .12) / .76)) : 0, x = u ** 9, y = (1 - u) ** 9;
  return c + (lo.c + gap * x / (x + y) - c) * a;
}
/** a time drawn to the grid by 0..100 */
const quantise = (at, grid, amount) => at + (Math.round(at / grid) * grid - at) * amount / 100;

/** what a record of the shelf is, as a lock keeps it */
const kept1 = x => ({ to: x.id, name: String(x.name).slice(0, 60), steps: x.steps.slice(0, 128), ...x.period && Math.abs(x.period - 1200) > .01 ? { period: x.period } : {},
  ...(x.ratios || x.names)?.length ? { names: (x.id.startsWith('tuning/') && x.ratios || x.names || x.ratios).slice(0, 128).map(v => String(v).slice(0, 16)) } : {}, ...x.up ? { up: x.up } : {}, ...x.down ? { down: x.down } : {} });

// ======================================================================= WHO FOLLOWS, by what is written
/** Every note of a track's patterns wherever it is heard: fn(note, pattern, its place in it, step). False: it cannot be read (mangled, or tuned apart) */
function heard(s, t, fn) {
  const tr = s.tracks[t], by = M()._internal.DIV_STEPS[tr.div ?? 1] || 1;
  let start = 0, seen = 0;
  if (tr.tuning || !s.progs?.length) return false;
  for (const sec of s.sections) {
    const long = sec.bars * (sec.repeat || 1) * 16, pi = s.scenes.find(x => x.id === sec.scene)?.pats[t] ?? -1, p = tr.patterns[pi];
    if (p && (p.mangles?.length || p.subs?.length)) return false;
    if (p?.notes.length && p.len > 0) for (let at = 0; at < long; at += p.len * by) for (let j = 0; j < p.notes.length; ++j) {
      const step = at + p.notes[j].s * by; if (step >= long) continue;
      if (++seen > 6000) return true; // (enough to know by)
      fn(p.notes[j], pi, j, start + step);
    }
    start += long;
  }
  return true;
}
/** Whether a track's notes make the changes of the chords themselves: over the chords that are not the home chord they fit as they are
 *  written, and would not once they were moved. Moved as well, they would go twice as far */
function written(s, t) {
  const tr = { ...s.tracks[t], follow: 'DEGREE' }; let all = 0, still = 0, moved = 0;
  const ok = heard(s, t, (n, _p, _j, step) => {
    const { chord: c, home } = chordAt(s, step), { per } = laid(s, tr), fits = k => mod(k - c.bass, per) === 0 || c.tones.some(x => mod(x + c.root - k, per) === 0);
    const to = follow(s, tr, step, n.n); if (to === n.n && c.root === home.root) return;
    const w = Math.min(16, n.l || 1); all += w; if (fits(n.n)) still += w; if (fits(to)) moved += w;
  });
  return ok && all > 0 && still / all >= 0.7 && (still - moved) / all >= 0.25;
}
/** A track that follows and sounds as it does with its notes as they stand, as edits; null where it cannot be so. A part of whole
 *  chords, all of them in the song's, goes to the nearest notes of each chord, and stays as it is written. Another is written
 *  against the home chord. scale: only that */
function keeps(s, t, scale) {
  const tr = s.tracks[t], tones = { ...tr, follow: 'CHORD TONES' }, led = { ...tr, follow: 'DEGREE' }, want = new Map(), known = new Map();
  let stays = tr.mode !== 1, can = true;
  const ok = heard(s, t, (n, pi, j, step) => {
    if (stays && follow(s, tones, step, n.n) !== n.n) stays = false;
    if (!can) return;
    const id = JSON.stringify([chordAt(s, step).id, n.n]), k = pi + '/' + j;
    if (!known.has(id)) { let to = null; for (let d = 0; d < 15 && to == null; ++d) for (const x of [n.n - d, n.n + d]) if (to == null && x >= 0 && x < 128 && follow(s, led, step, x) === n.n) to = x; known.set(id, to); }
    const to = known.get(id);
    if (to == null || want.has(k) && want.get(k) !== to) can = false; else want.set(k, to);
  });
  if (!ok || !want.size) return null;
  const at = ['tracks', t], set = (path, value) => ({ op: 'set', path: at.concat(path), value });
  const whole = tr.patterns.some(p => { const n = new Map(); for (const x of p.notes) n.set(x.s, (n.get(x.s) || 0) + 1); return [...n.values()].some(v => v > 2); });
  if (stays && whole && !scale) return [set(['follow'], 'CHORD TONES')];
  if (!can || tr.patterns.some(p => p.srcs?.length)) return null;
  return [set(['follow'], 'DEGREE'), ...[...want].flatMap(([k, n]) => { const [pi, j] = k.split('/').map(Number); return tr.patterns[pi].notes[j].n === n ? [] : [set(['patterns', pi, 'notes', j, 'n'], n)]; }),
    ...s.progs.flatMap((q, k) => (q.home || !q.chords?.length ? [] : [{ op: 'set', path: ['progs', k, 'home'], value: { ...q.chords[0] } }]))];
}
/** The edits that make a track follow the chords as its notes ask for: those that make the changes sound as written, the rest are moved */
const fit = (s, t, scale) => written(s, t) && keeps(s, t, scale) || [{ op: 'set', path: ['tracks', t, 'follow'], value: 'DEGREE' }];

root.S88Lock = { written, keeps, fit, GRIDS, of, chords, chordAt, follow, tuned, write, spans, linesAt, nearest, below, going, pull, quantise, keep: kept1 };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Lock;
})(typeof window !== 'undefined' ? window : globalThis);
