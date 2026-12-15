(() => {
'use strict';
// THE MELODY ROOM (ui/spl/studios/melody.spl): a tune written over a chord bed. Four chords, a bar each, a bass and
// soft keys, go round from the first second; the tune is written on a big grid of the scale's notes, an eighth a cell.
// Each step asks one thing of the tune and is checked from the notes as you write them: a motif, a chord tone on the
// strong beat, the motif again, a variation, an answer that comes home, steps and a leap, one peak, a breath before
// each phrase, eight bars with two endings, another bed under it, the parallel minor. What a step looks at is drawn
// over the grid (os/hires/pages/v-melody.js, os/lores/lo-melody.js): the chord tones of each bar, the motif's outline
// where it comes back, the contour and its peak, the range.
// The song: a band's sounds (BOOM BAP: tines, a flute, a sub bass) with one scene, the bass and keys a 4-bar pattern
// (the bed), the lead a 4-bar or 8-bar pattern (the tune). The bed and its mode are read from the keys pattern's name,
// so an undo puts them back with the notes.
const A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88, Ops = window.S88Ops;
const BASS = 1, KEYS = 2, LEAD = 3, BAR = 16, CELL = 2, CPB = BAR / CELL;
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 11]; // (minor: the harmonic, so V stays major)
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const NUM_MAJ = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], NUM_MIN = ['i', 'ii°', 'III+', 'iv', 'V', 'VI', 'vii°'];
/** the beds: four chords as scale degrees (0 the home chord) */
const BEDS = [[0, 3, 4, 0], [0, 5, 1, 4], [5, 3, 0, 4]];
const LO_DP = -3, HI_DP = 8; // (the grid: G3 to D5 in C, a little over an octave and a half)
const wait = (/** @type {number} */ ms) => new Promise(res => setTimeout(res, ms));
const step = () => /** @type {any} */ (A.roomStep());
/** @typedef {{ s: number, n: number, l: number, dp: number }} TuneNote */
const mel = { heard: 0, at: 0, was: '', sel: -1, rolls: 0, half: 0, demo: 0 };

// ---- reading the song
const on = () => { const r = A.room && A.room(); return !!r && r.surface === 'melody'; };
const leadPat = () => { const tr = M.song.tracks[LEAD]; return tr ? tr.patterns[tr.cur | 0] || tr.patterns[0] : null; };
const keysPat = () => { const tr = M.song.tracks[KEYS]; return tr ? tr.patterns[tr.cur | 0] || tr.patterns[0] : null; };
/** the bed and the mode, from the keys pattern's name ("BED 0 MAJOR") */
const bedOf = () => { const m = /BED (\d) (MAJOR|MINOR)/.exec(String((keysPat() || { name: '' }).name)); return { bed: m ? +m[1] : 0, minor: !!m && m[2] === 'MINOR' }; };
const scaleOf = (/** @type {boolean} */ minor) => minor ? MIN : MAJ;
const key = () => (M.song.key | 0) % 12;
const bars = () => Math.max(4, Math.min(8, ((M.song.sections || [])[0] || { bars: 4 }).bars | 0));
/** a place on the grid (degrees from the home note, 0 C4 in C) as a pitch @param {number} dp @param {boolean} minor */
const pitch = (dp, minor) => { const sc = scaleOf(minor), o = Math.floor(dp / 7), d = ((dp % 7) + 7) % 7; return 60 + key() + 12 * o + sc[d]; };
/** a pitch as a place on the grid: its own, else the nearest @param {number} n @param {boolean} minor */
const dpOf = (n, minor) => { let best = 0, bd = 1e9; for (let dp = -14; dp <= 21; ++dp) { const d = Math.abs(pitch(dp, minor) - n); if (d < bd) { bd = d; best = dp; } } return best; };
const nameOf = (/** @type {number} */ n) => NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
/** the tune: its notes in order, each with its place on the grid @returns {{ s: number, n: number, l: number, dp: number }[]} */
const tune = () => { const p = leadPat(), minor = bedOf().minor; return ((p && p.notes) || []).map((/** @type {Note} */ q) => ({ s: q.s, n: q.n, l: Math.max(1, q.l || 1), dp: dpOf(q.n, minor) })).sort((a, b) => a.s - b.s); };
/** the chord under bar B: its numeral, its name, its pitch classes @param {number} b */
const chordAt = b => {
  const { bed, minor } = bedOf(), sc = scaleOf(minor), d = BEDS[bed % BEDS.length][b % 4];
  const pcs = [0, 2, 4].map(j => (key() + sc[(d + j) % 7]) % 12), third = (pcs[1] - pcs[0] + 12) % 12, fifth = (pcs[2] - pcs[0] + 12) % 12;
  const q = fifth === 6 ? '°' : fifth === 8 ? '+' : third === 3 ? 'm' : '';
  return { d, num: (minor ? NUM_MIN : NUM_MAJ)[d], name: NAMES[pcs[0]] + q, pcs };
};
/** @param {TuneNote[]} ns @param {number} b @returns {TuneNote[]} */
const inBar = (ns, b) => ns.filter(q => q.s >= b * BAR && q.s < (b + 1) * BAR);
const sounding = (/** @type {TuneNote[]} */ ns, /** @type {number} */ s) => ns.find(q => q.s <= s && s < q.s + q.l) || null;
const tonic = (/** @type {number} */ n) => ((n - key()) % 12 + 12) % 12 === 0;
const chordTone = (/** @type {number} */ n, /** @type {number} */ s) => chordAt(Math.floor(s / BAR)).pcs.includes(((n % 12) + 12) % 12);
/** a bar's rhythm (where each note starts in the bar, and how long) and shape (the moves between them, in steps of the scale) */
const rhythm = (/** @type {{ s: number, l: number }[]} */ ns) => ns.map(q => (q.s % BAR) + ':' + q.l).join(' ');
const shape = (/** @type {{ dp: number }[]} */ ns) => ns.slice(1).map((q, i) => q.dp - ns[i].dp).join(' ');
const pitches = (/** @type {{ n: number }[]} */ ns) => ns.map(q => q.n).join(' ');
/** bar B is bar 1's motif again: its rhythm and its shape (from any note) */
const isMotif = (/** @type {TuneNote[]} */ ns, /** @type {number} */ b) => { const m = inBar(ns, 0), x = inBar(ns, b); return m.length >= 2 && x.length === m.length && rhythm(x) === rhythm(m) && shape(x) === shape(m); };

// ---- what a step asks, judged from the notes: so or not, and how far, in words
/** @typedef {{ ok: boolean, have: number, need: number, text: string }} Judged */
/** @param {boolean} ok @param {number} have @param {number} need @param {string} text @returns {Judged} */
const J = (ok, have, need, text) => ({ ok, have: Math.max(0, Math.min(have, need)), need, text });
/** @param {string} what @returns {Judged} */
function judge(what) {
  const ns = tune(), b0 = inBar(ns, 0), phrase = ns.filter(q => q.s < 4 * BAR);
  if (what === 'motif') { const n = b0.length; return J(n >= 2 && n <= 4, n > 4 ? 1 : n, 2, n > 4 ? n + ' NOTES IN BAR 1 · 4 AT MOST' : n + ' NOTES IN BAR 1 · WANT 2 TO 4'); }
  if (what === 'land') {
    if (b0.length < 2 || b0.length > 4) return J(false, 0, 2, 'FIRST 2 TO 4 NOTES IN BAR 1');
    const one = sounding(b0, 0), three = sounding(ns, 8), beats = [one, three].filter(Boolean), good = beats.filter(q => q && chordTone(q.n, q.s)).length;
    if (!one || one.s !== 0) return J(false, good, 2, 'BEAT 1 OF BAR 1 IS EMPTY');
    return J(good === beats.length, good, beats.length, good + ' OF ' + beats.length + ' STRONG BEATS ON ' + chordAt(0).name);
  }
  if (what === 'repeat') {
    const b1 = inBar(ns, 1); if (b0.length < 2) return J(false, 0, 2, 'FIRST A MOTIF IN BAR 1');
    let m = 0; b0.forEach((q, i) => { const x = b1[i]; if (x && x.s % BAR === q.s % BAR && x.l === q.l && (i === 0 || x.dp - b1[i - 1].dp === q.dp - b0[i - 1].dp)) m++; });
    const ok = isMotif(ns, 1);
    return J(ok, ok ? b0.length : Math.min(m, b0.length - 1), b0.length, ok ? 'BAR 2 IS THE MOTIF AGAIN' : b1.length > b0.length ? 'BAR 2 HAS ' + (b1.length - b0.length) + ' NOTES TOO MANY' : m + ' OF ' + b0.length + ' NOTES MATCH THE MOTIF');
  }
  if (what === 'vary') {
    const b2 = inBar(ns, 2); if (!b2.length) return J(false, 0, 2, 'BAR 3 IS EMPTY');
    const sr = b2.length === b0.length && rhythm(b2) === rhythm(b0), sp = pitches(b2) === pitches(b0);
    if (sr && sp) return J(false, 1, 2, 'BAR 3 IS BAR 1 · CHANGE IT');
    if (!sr && !sp) return J(false, 1, 2, 'KEEP THE RHYTHM OR THE NOTES');
    return J(true, 2, 2, sr ? 'SAME RHYTHM, NEW NOTES' : 'SAME NOTES, NEW RHYTHM');
  }
  if (what === 'answer') {
    const b3 = inBar(ns, 3), last = b3[b3.length - 1]; if (!last) return J(false, 0, 2, 'BAR 4 IS EMPTY');
    const home = tonic(last.n), long = b3.every(q => q === last || q.l < last.l) && last.l >= 4;
    if (!home) return J(false, 0, 2, 'BAR 4 ENDS ON ' + nameOf(last.n).replace(/\d+$/, '') + ' · END ON ' + NAMES[key()]);
    return J(long, long ? 2 : 1, 2, long ? 'BAR 4 COMES HOME ON ' + NAMES[key()] : 'MAKE ' + NAMES[key()] + ' THE LONGEST NOTE');
  }
  if (what === 'leap') {
    const mv = phrase.slice(1).map((q, i) => q.dp - phrase[i].dp), leaps = mv.map((d, i) => Math.abs(d) >= 3 ? i : -1).filter(i => i >= 0);
    const back = leaps.filter(i => mv[i + 1] != null && Math.sign(mv[i + 1]) === -Math.sign(mv[i]) && Math.abs(mv[i + 1]) <= 2).length;
    const steps = mv.filter(d => Math.abs(d) <= 1).length, mostly = mv.length > 0 && steps * 2 >= mv.length;
    if (!leaps.length) return J(false, 0, 1, 'NO LEAP OF 4 ROWS YET');
    if (!mostly) return J(false, back, leaps.length + 1, steps + ' OF ' + mv.length + ' MOVES ARE STEPS');
    return J(back === leaps.length, back, leaps.length, back + ' OF ' + leaps.length + (leaps.length === 1 ? ' LEAP STEPS' : ' LEAPS STEP') + ' BACK');
  }
  if (what === 'shape') {
    const c = contour(); if (!c.peak) return J(false, 0, 3, 'WRITE FOUR BARS FIRST');
    const p = c.peak;
    if (c.tops > 1) return J(false, 0, 3, nameOf(p.n) + ' IS THE TOP ' + c.tops + ' TIMES');
    if (c.at < 0.45 || c.at > 0.85) return J(false, 1, 3, 'PEAK ' + nameOf(p.n) + ' AT ' + Math.round(c.at * 100) + '% · AIM FOR 66%');
    const down = phrase[phrase.length - 1].n < p.n;
    return J(down, down ? 3 : 2, 3, down ? 'ONE PEAK, ' + nameOf(p.n) + ', ' + Math.round(c.at * 100) + '% IN' : 'AFTER THE PEAK, COME DOWN');
  }
  if (what === 'breathe') { const b = breaths(); return J(b.need >= 2 && b.have === b.need, b.have, Math.max(2, b.need), b.need < 2 ? 'WRITE PHRASES IN BARS 1 AND 3' : b.have + ' OF ' + b.need + ' PHRASES BREATHE'); }
  if (what === 'eight') {
    if (bars() < 8) return J(false, 0, 3, 'PRESS COPY 1-4 TO 5-8');
    const first = ns.filter(q => q.s < 3 * BAR), again = new Set(ns.filter(q => q.s >= 4 * BAR && q.s < 7 * BAR).map(q => (q.s - 4 * BAR) + ':' + q.n + ':' + q.l));
    const kept = first.filter(q => again.has(q.s + ':' + q.n + ':' + q.l)).length, same = first.length > 0 && kept * 4 >= first.length * 3;
    const end1 = inBar(ns, 3).pop(), end2 = inBar(ns, 7).pop();
    const have = (same ? 1 : 0) + (end2 && tonic(end2.n) ? 1 : 0) + (end1 && !tonic(end1.n) ? 1 : 0);
    const text = !same ? 'BARS 5-7: BARS 1-3 AGAIN' : !end2 || !tonic(end2.n) ? 'END BAR 8 ON ' + NAMES[key()] : !end1 ? 'BAR 4 IS EMPTY' : tonic(end1.n) ? 'BAR 4 COMES HOME · OPEN IT' : 'BAR 4 OPEN, BAR 8 HOME';
    return J(have === 3, have, 3, text);
  }
  if (what === 'bed') { const { bed } = bedOf(), s = Math.floor(mel.heard / 1000); return bed === 0 ? J(false, 0, 8, 'PRESS NEW BED') : J(s >= 8 && ns.length > 0, s, 8, s + ' OF 8 SECONDS ON THE NEW BED'); }
  if (what === 'minor') { const { minor } = bedOf(), s = Math.floor(mel.heard / 1000); return !minor ? J(false, 0, 8, 'PRESS MINOR') : J(s >= 8 && ns.length > 0, s, 8, s + ' OF 8 SECONDS IN ' + NAMES[key()] + ' MINOR'); }
  return J(false, 0, 1, '');
}
/** the bed in numerals: I IV V I */
const bedName = () => [0, 1, 2, 3].map(b => chordAt(b).num).join(' ');
/** the tune's line over its first four bars: its highest note, how many times it comes, and how far in it is */
function contour() {
  const ph = tune().filter(q => q.s < 4 * BAR); if (ph.length < 3) return { peak: null, tops: 0, at: 0, pts: ph };
  const top = Math.max(...ph.map(q => q.n)), tops = ph.filter(q => q.n === top), p = tops[0], span = ph[ph.length - 1].s - ph[0].s;
  return { peak: p, tops: tops.length, at: span ? (p.s - ph[0].s) / span : 0, pts: ph };
}
/** a breath before each phrase (the first note of bars 1, 3, 5, 7): a rest of an eighth or more, round the loop */
function breaths() {
  const ns = tune(), len = bars() * BAR, out = /** @type {{ s: number, ok: boolean }[]} */ ([]);
  for (let b = 0; b < bars(); b += 2) {
    const f = inBar(ns, b)[0]; if (!f) continue;
    const before = ns.filter(q => q !== f), ends = before.map(q => { const e = q.s + q.l; return ((f.s - e) % len + len) % len; }); // (how long before this one each other note ends)
    const gap = before.length ? Math.min(...ends.map((g, i) => before[i].s <= f.s && before[i].s + before[i].l > f.s ? -1 : g)) : len;
    out.push({ s: f.s, ok: gap >= CELL });
  }
  return { list: out, have: out.filter(x => x.ok).length, need: out.length };
}

// ---- writing the tune (one line: a note put in takes the place of what sounded there)
/** @param {{ s: number, n: number, l: number }[]} ns */
const notesOps = ns => [Ops.set(['tracks', LEAD, 'patterns', M.song.tracks[LEAD].cur | 0, 'notes'], ns.slice().sort((a, b) => a.s - b.s).map(q => ({ s: q.s, n: q.n, l: q.l, v: 96 })))];
/** a note put in at S, PITCH N, L steps long: what it covers taken out or cut short */
const put = (/** @type {{ s: number, n: number, l: number }[]} */ ns, /** @type {number} */ s, /** @type {number} */ n, /** @type {number} */ l) => {
  const out = []; for (const q of ns) { if (q.s >= s && q.s < s + l) continue; if (q.s < s && q.s + q.l > s) out.push({ s: q.s, n: q.n, l: s - q.s }); else out.push(q); }
  out.push({ s, n, l }); return out;
};
const touched = () => { if (U.room.phase === 'goal') C.exec('room.try'); U.room.touches++; };
const hear = (/** @type {number} */ n) => { if (A.playing()) return; try { if (M.start) M.start(); M.noteOn(LEAD, n, 96); setTimeout(() => { try { M.noteOff(LEAD, n); } catch (e) { /* no engine */ } }, 260); } catch (e) { /* no engine */ } };
/** the bed's bass and keys, BARS long, as notes: the root low on beats 1 and 3, the chord soft above, voiced close */
const bedOps = (/** @type {number} */ bed, /** @type {boolean} */ minor) => {
  const sc = scaleOf(minor), bass = /** @type {any[]} */ ([]), keys = /** @type {any[]} */ ([]);
  let prev = [52, 55, 60];
  for (let b = 0; b < 4; ++b) {
    const d = BEDS[bed][b], pcs = [0, 2, 4].map(j => (key() + sc[(d + j) % 7]) % 12), root = 36 + pcs[0];
    bass.push({ s: b * BAR, n: root, l: 7, v: 100 }, { s: b * BAR + 8, n: root, l: 7, v: 88 });
    let best = prev, bd = 1e9;
    for (let inv = 0; inv < 3; ++inv) for (const o of [48, 60]) { // (the inversion nearest the chord before: the keys move little)
      const v = [0, 1, 2].map(j => { const pc = pcs[(inv + j) % 3]; return pc; }); const out = []; let last = o - 1;
      for (const pc of v) { let n = o + ((pc - o % 12) + 12) % 12; while (n <= last) n += 12; out.push(n); last = n; }
      if (out[0] < 50 || out[2] > 70) continue; const dist = out.reduce((a, n, j) => a + Math.abs(n - prev[j]), 0); if (dist < bd) { bd = dist; best = out; }
    }
    prev = best;
    for (const half of [0, 8]) for (const n of best) keys.push({ s: b * BAR + half, n, l: 7, v: half ? 54 : 62 });
  }
  return [Ops.set(['tracks', BASS, 'patterns', M.song.tracks[BASS].cur | 0, 'notes'], bass), Ops.set(['tracks', KEYS, 'patterns', M.song.tracks[KEYS].cur | 0, 'notes'], keys),
    Ops.set(['tracks', KEYS, 'patterns', M.song.tracks[KEYS].cur | 0, 'name'], 'BED ' + bed + (minor ? ' MINOR' : ' MAJOR'))];
};
/** the song four or eight bars long: the section, and the tune's pattern @param {number} n */
const barsOps = n => [Ops.set(['sections', 0, 'bars'], n), Ops.set(['tracks', LEAD, 'patterns', M.song.tracks[LEAD].cur | 0, 'len'], n * BAR)];

// ---- the room's good answers, for SHOW ME: a tune built step by step over I IV V I in C (places on the grid, cells)
/** @type {[number, number, number, number][]} bar, cell, place, cells long */
const MODEL = [[0, 0, 2, 2], [0, 2, 4, 2], [0, 4, 2, 2], [1, 0, 3, 2], [1, 2, 5, 2], [1, 4, 3, 2], [2, 0, 8, 2], [2, 2, 7, 2], [2, 4, 6, 2], [3, 0, 5, 1], [3, 1, 6, 1], [3, 2, 7, 4]];
const UPTO = /** @type {Record<string, number>} */ ({ motif: 1, land: 1, repeat: 2, vary: 3, answer: 4, leap: 4, shape: 4, breathe: 4, eight: 8, bed: 4, minor: 4 });
/** the model tune up to bar N, in the mode now @param {number} n */
const model = n => {
  const minor = bedOf().minor, out = MODEL.filter(m => m[0] < Math.min(n, 4)).map(([b, c, dp, l]) => ({ s: b * BAR + c * CELL, n: pitch(dp, minor), l: l * CELL }));
  if (n > 4) { for (const q of out.slice()) if (q.s < 3 * BAR) out.push({ s: q.s + 4 * BAR, n: q.n, l: q.l }); // (bars 5 to 7: 1 to 3 again; bar 4 left open on G, bar 8 home)
    const b4 = out.filter(q => q.s >= 3 * BAR && q.s < 4 * BAR); for (const q of b4) out.splice(out.indexOf(q), 1);
    out.push({ s: 3 * BAR, n: pitch(5, minor), l: 2 * CELL }, { s: 3 * BAR + 2 * CELL, n: pitch(4, minor), l: 4 * CELL });
    for (const [, c, dp, l] of MODEL.filter(m => m[0] === 3)) out.push({ s: 7 * BAR + c * CELL, n: pitch(dp, minor), l: l * CELL }); }
  return out;
};
/** what SHOW ME says while it plays the step's good answer */
const SAYS = /** @type {Record<string, string>} */ ({ motif: 'Three notes in bar 1: E, G, E. Short enough to remember.',
  land: 'Beat 1 lands on E and beat 3 on E: both in the chord of C.', repeat: 'Bar 2 is the motif again, a step higher: up a third, back down.',
  vary: 'Bar 3 keeps the motif\'s rhythm and changes its notes.', answer: 'Bar 4 walks up to C and holds it: the question answered.',
  leap: 'F jumps up to D, then the line steps back down: C, B, A.', shape: 'The tune climbs to one D, two thirds in, then comes down.',
  breathe: 'A rest ends bar 2 and bar 4: room to breathe before each phrase.', eight: 'Bars 5 to 8 are 1 to 4 again: the first ending stays on G, the second comes home.',
  bed: 'The same tune over I vi ii V. Listen to the notes that now lean.', minor: 'The same tune in C minor: E and A a semitone down, the rest kept.' });

/** a motif to start from: two to four notes in bar 1, beat 1 a chord tone, a rhythm from a few that sing @param {number} seed */
function rollMotif(seed) {
  let x = (seed * 2654435761 + 977) >>> 0; const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  const rhythms = [[[0, 2], [2, 2], [4, 2]], [[0, 3], [3, 1], [4, 4]], [[0, 1], [1, 1], [2, 2], [4, 2]], [[0, 2], [2, 1], [3, 1], [4, 2]], [[0, 4], [4, 2]], [[0, 2], [2, 4]]];
  const r = rhythms[Math.floor(rnd() * rhythms.length)], minor = bedOf().minor, ct = [0, 2, 4], out = [];
  let dp = ct[Math.floor(rnd() * 3)];
  for (let i = 0; i < r.length; ++i) {
    if (i) { const mv = [-2, -1, -1, 1, 1, 2, 2][Math.floor(rnd() * 7)]; dp = Math.max(LO_DP + 1, Math.min(HI_DP - 2, dp + mv)); }
    if (r[i][0] === 4 && ![0, 2, 4, 7].includes(((dp % 7) + 7) % 7)) dp = [0, 2, 4, 7].reduce((a, c) => Math.abs(c - dp) < Math.abs(a - dp) ? c : a, 0); // (beat 3 a chord tone too)
    out.push({ s: r[i][0] * CELL, n: pitch(dp, minor), l: r[i][1] * CELL });
  }
  return out;
}

// ---- the room
A.roomKinds.melody = {
  async open(room) {
    const band = /** @type {SongData} */ (JSON.parse(JSON.stringify(await A.bandMake(String(room.sound || 'BOOM BAP'), 1))));
    band.key = 0; band.scale = 'MAJOR'; band.bpm = +(room.tempo || 90); band.swing = 50; band.name = 'MY TUNE';
    band.tracks.forEach((t, i) => { t.patterns = [/** @type {Pattern} */ ({ name: i === LEAD ? 'TUNE' : i === KEYS ? 'BED 0 MAJOR' : 'BED', len: 4 * BAR, notes: [], mangles: [], lanes: [] })]; t.cur = 0; t.mute = 0; });
    band.scenes = [/** @type {any} */ ({ id: 's1', name: 'THE TUNE', color: 'GREEN', pats: band.tracks.map((t, i) => i === 0 ? -1 : 0) })];
    band.sections = [{ scene: 's1', bars: 4 }]; band.progs = []; delete band.band;
    if (band.tracks[LEAD]) band.tracks[LEAD].level = Math.max(78, band.tracks[LEAD].level || 0);
    if (band.tracks[KEYS]) band.tracks[KEYS].level = 40;
    A.setSong(JSON.stringify(band), null, { label: 'THE MELODY ROOM' });
    window.S88Doc.dispatch(bedOps(0, false), { label: 'THE BED' });
    U.room.track = LEAD; if (A.selectTrack) A.selectTrack(LEAD);
    Object.assign(mel, { heard: 0, at: 0, was: '', sel: -1, rolls: 0, half: 0, demo: 0 });
  },
  step() { const st = step(); if (st && st.melody !== 'eight' && bars() < 8) mel.half = 0; },
  begin() { mel.heard = 0; mel.at = 0; mel.was = JSON.stringify(bedOf()); },
  loop() {
    const now = Date.now(), b = JSON.stringify(bedOf());
    if (b !== mel.was) { mel.was = b; mel.heard = 0; } // (another bed or mode: heard from now)
    if (A.playing() && !mel.demo) mel.heard += Math.min(250, now - (mel.at || now)); mel.at = now; // (not U.room.busy: the room holds it while this runs)
    if (!A.playing() && !(A.chart && A.chart().state === 'PLAYING')) C.exec('transport.play');
  },
  close() { mel.demo = 0; },
  met(c) { return c.melody ? judge(String(c.melody)).ok : undefined; },
  score(c) { if (!c.melody) return undefined; const j = judge(String(c.melody)); return { have: j.have, need: j.need, word: '', text: j.text, at: j.need ? j.have / j.need : 1, lo: 1, hi: 1, ok: j.ok }; },
  async act(x) {
    if (x.do !== 'melody') return false;
    const what = String(x.what || 'motif'), n = UPTO[what] || 4;
    U.room.said = SAYS[what] || 'Listen.'; mel.demo = 1;
    try {
      /** @type {any[]} */ const ops = [];
      if (n > 4 && bars() < 8) ops.push(...barsOps(8));
      if (what === 'bed' && bedOf().bed === 0) ops.push(...bedOps(1, bedOf().minor));
      const minor = what === 'minor' || bedOf().minor;
      if (what === 'minor' && !bedOf().minor) ops.push(...bedOps(bedOf().bed, true));
      const ns = model(n).map(q => ({ s: q.s, n: minor && !bedOf().minor ? pitch(dpOf(q.n, false), true) : q.n, l: q.l }));
      ops.push(...notesOps(ns)); window.S88Doc.dispatch(ops, { label: 'SHOWN' });
      if (!A.playing()) C.exec('transport.play');
      mel.half = 0; await wait(n > 4 ? 9000 : 6500);
    } finally { mel.demo = 0; }
    return true;
  },
};

/** what the surfaces draw: the grid's rows, the bars and their chords, the tune, and what the step looks at */
A.roomMelody = () => {
  if (!on()) return null;
  const { bed, minor } = bedOf(), ns = tune(), nb = bars(), st = step(), what = st ? String(st.melody || (st.check && st.check.melody) || '') : '';
  const rows = []; for (let dp = HI_DP; dp >= LO_DP; --dp) { const n = pitch(dp, minor); rows.push({ dp, n, name: nameOf(n), home: tonic(n) }); }
  const ps = A.playStep(LEAD), play = ps == null ? -1 : ps % (nb * BAR);
  const lo = ns.length ? Math.min(...ns.map(q => q.n)) : 0, hi = ns.length ? Math.max(...ns.map(q => q.n)) : 0;
  const motifs = []; for (let b = 1; b < nb; ++b) if (isMotif(ns, b)) motifs.push(b);
  const c = contour(), br = breaths(), j = st && st.check && st.check.melody ? judge(String(st.check.melody)) : null;
  return { bars: nb, half: nb > 4 ? mel.half : 0, rows, notes: ns, chords: [0, 1, 2, 3, 4, 5, 6, 7].slice(0, nb).map(chordAt), bed, bedName: bedName(), minor, play, sel: mel.sel,
    motif: inBar(ns, 0), motifs, peak: c.peak, tops: c.tops, breaths: br.list, range: ns.length ? { lo, hi, span: hi - lo, words: spanWords(dpOf(hi, minor) - dpOf(lo, minor)) } : null,
    what, judged: j, demo: !!mel.demo, key: NAMES[key()], chordTone: (/** @type {number} */ n, /** @type {number} */ s) => chordTone(n, s), tonic, isMotif: (/** @type {number} */ b) => isMotif(ns, b) };
};
/** a span in steps of the scale, in words: A FIFTH, AN OCTAVE AND A THIRD */
const spanWords = (/** @type {number} */ d) => { const w = ['A UNISON', 'A SECOND', 'A THIRD', 'A FOURTH', 'A FIFTH', 'A SIXTH', 'A SEVENTH', 'AN OCTAVE'];
  return d <= 7 ? w[d] : 'AN OCTAVE AND ' + w[Math.min(7, d - 7)]; };
A.melodyCells = { BAR, CELL, CPB };
/** a pitch for a note put in at S where nothing was: the note before's, else the root of the bar's chord @param {number} s */
A.melodyPitchAt = s => { const before = tune().filter(q => q.s < s).pop(); if (before) return before.n; const r = chordAt(Math.floor(s / BAR)).pcs[0]; return 60 + ((r - key() + 12) % 12) + key(); };

C.defs('studios', [
  { id: 'room.melody.tap', args: { s: 'int', n: 'int', l: 'int?' }, label: 'A NOTE', icon: 'pencil', tip: 'Put a note of the tune here, or take it out',
    when: (c, a) => on() && a.s >= 0 && a.s < bars() * BAR && a.n > 0 && a.n < 128 && U.room.phase !== 'show', whyNot: () => 'Open the MELODY studio', gen: () => ({ s: 0, n: 64 }),
    run: (c, a) => {
      const ns = tune(), s = a.s | 0, n = a.n | 0, at = ns.findIndex(q => q.n === n && q.s <= s && s < q.s + q.l);
      touched();
      if (at >= 0 && !(a.l > 0 && (a.l | 0) !== ns[at].l)) { mel.sel = -1; ns.splice(at, 1); return notesOps(ns); }
      const l = Math.max(1, Math.min(bars() * BAR - s, a.l > 0 ? a.l | 0 : CELL)); mel.sel = s; hear(n);
      return notesOps(put(ns, s, n, l)); } },
  { id: 'room.melody.len', args: { d: 'int' }, label: (c, a) => a.d < 0 ? 'SHORTER' : 'LONGER', icon: 'right', tip: (c, a) => a.d < 0 ? 'Shorten the note you put in last by an eighth' : 'Hold the note you put in last an eighth longer',
    when: () => on() && tune().some(q => q.s === mel.sel), whyNot: () => 'Put a note in first', gen: () => ({ d: 1 }),
    run: (c, a) => { const ns = tune(), q = ns.find(x => x.s === mel.sel); if (!q) return null; touched();
      const l = Math.max(1, Math.min(bars() * BAR - q.s, q.l + (a.d < 0 ? -CELL : CELL))); return notesOps(put(ns.filter(x => x !== q), q.s, q.n, l)); } },
  { id: 'room.melody.step', args: { d: 'int' }, label: (c, a) => a.d < 0 ? 'NOTE DOWN' : 'NOTE UP', icon: 'up', tip: (c, a) => a.d < 0 ? 'Move the note you put in last down a row' : 'Move the note you put in last up a row',
    when: (c, a) => on() && (a.d === 1 || a.d === -1) && tune().some(q => q.s === mel.sel && q.dp + a.d >= LO_DP && q.dp + a.d <= HI_DP), whyNot: () => 'Put a note in first', gen: () => ({ d: 1 }),
    run: (c, a) => { const ns = tune(), q = ns.find(x => x.s === mel.sel); if (!q) return null; touched(); const n = pitch(q.dp + (a.d < 0 ? -1 : 1), bedOf().minor); hear(n);
      return notesOps(ns.map(x => x === q ? { s: q.s, n, l: q.l } : x)); } },
  { id: 'room.melody.pick', args: { s: 'int' }, label: 'THIS NOTE', noIcon: 'a note', tip: 'Choose this note, to move or lengthen it',
    when: (c, a) => on() && tune().some(q => q.s === a.s), whyNot: () => 'No note there', gen: () => ({ s: 0 }), run: (c, a) => { mel.sel = a.s | 0; } },
  { id: 'room.melody.clear', args: {}, label: 'CLEAR', icon: 'eraser', tip: 'Take every note of the tune out. UNDO brings them back',
    when: () => on() && tune().length > 0, whyNot: () => 'No tune yet', gen: () => ({}), run: () => { touched(); mel.sel = -1; return notesOps([]); } },
  { id: 'room.melody.roll', args: {}, label: 'ROLL A MOTIF', short: 'ROLL', icon: 'dice', tip: 'Two to four notes for bar 1 to start from. Roll again, or change them',
    when: () => on(), whyNot: () => 'Open the MELODY studio', gen: () => ({}),
    run: () => { touched(); mel.rolls++; const ns = tune().filter(q => q.s >= BAR || q.s + q.l > BAR); mel.sel = -1; return notesOps(ns.filter(q => q.s >= BAR).concat(rollMotif(mel.rolls))); } },
  { id: 'room.melody.copy', args: {}, label: 'COPY 1-4 TO 5-8', icon: 'dup', tip: 'Make the tune eight bars: bars 1 to 4 played again as 5 to 8',
    when: () => on() && tune().some(q => q.s < 4 * BAR), whyNot: () => 'Write bars 1 to 4 first', gen: () => ({}),
    run: () => { touched(); const ns = tune().filter(q => q.s < 4 * BAR), first = ns.map(q => ({ s: q.s, n: q.n, l: Math.min(q.l, 4 * BAR - q.s) })); mel.half = 0;
      return barsOps(8).concat(notesOps(first.concat(first.map(q => ({ s: q.s + 4 * BAR, n: q.n, l: q.l }))))); } },
  { id: 'room.melody.bars', args: { n: 'int' }, label: (c, a) => a.n === 8 ? '8 BARS' : '4 BARS', noIcon: 'its number', tip: (c, a) => a.n === 8 ? 'Make the tune eight bars long' : 'Make the tune four bars long. Bars 5 to 8 are kept',
    when: (c, a) => on() && (a.n === 4 || a.n === 8) && a.n !== bars(), whyNot: () => 'It is that long', on: (c, a) => bars() === a.n, gen: () => ({ n: 8 }),
    run: (c, a) => { touched(); mel.half = 0; return barsOps(a.n | 0); } },
  { id: 'room.melody.half', args: { h: 'int' }, label: (c, a) => a.h ? 'BARS 5-8' : 'BARS 1-4', noIcon: 'its bars', tip: (c, a) => 'Write in bars ' + (a.h ? '5 to 8' : '1 to 4'),
    when: (c, a) => on() && bars() > 4 && (a.h === 0 || a.h === 1), whyNot: () => 'The tune is four bars', on: (c, a) => mel.half === a.h, gen: () => ({ h: 1 }),
    run: (c, a) => { mel.half = a.h | 0; } },
  { id: 'room.melody.bed', args: {}, label: 'NEW BED', icon: 'chord', tip: () => 'Other chords under the same tune: ' + BEDS.map(b => b.map(d => NUM_MAJ[d]).join(' ')).join(', then '),
    when: () => on(), whyNot: () => 'Open the MELODY studio', gen: () => ({}),
    run: () => { touched(); const { bed, minor } = bedOf(); return bedOps((bed + 1) % BEDS.length, minor); } },
  { id: 'room.melody.minor', args: {}, label: () => on() && bedOf().minor ? 'MAJOR' : 'MINOR', icon: 'chord', tip: () => on() && bedOf().minor ? 'The tune and its chords back in major' : 'The tune and its chords in the minor of the same home note',
    when: () => on(), whyNot: () => 'Open the MELODY studio', on: () => on() && bedOf().minor, gen: () => ({}),
    run: () => { touched(); const { bed, minor } = bedOf(); return bedOps(bed, !minor).concat(notesOps(tune().map(q => ({ s: q.s, n: pitch(dpOf(q.n, minor), !minor), l: q.l })))); } },
]);
})();
