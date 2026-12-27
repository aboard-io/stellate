// STELLATE 88 system software: HARMONY, four voices in the old chorale style (docs/STELLATE88.md 54.21). Given four
// voices (bass, tenor, alto, soprano: notes with their times, as a pattern holds them) and the key, it reads the chord
// at each place any voice strikes (its root, quality, inversion and degree in the key) and says what the old harmony
// books would mark: a voice out of its range, voices too far apart, crossed or overlapping, a chord without its third,
// the leading tone doubled, parallel fifths and octaves between any two voices, hidden ones between the outer two, the
// leading tone not rising to the tonic, a seventh not falling a step, a second inversion that is not a cadence's or a
// passing one, and the cadence named (authentic, plagal, half, deceptive). Voices may come from four tracks (a voice
// each) or two (a keyboard score's two staves: tenor and bass below, alto and soprano above): fromTracks splits a
// track into as many voices as it strikes at once. A mark is { at (the step), voice ('cp' the upper track, 'cf' the
// lower, 'both'), rule, text, unit (the chord, from 1), n (the note it is about) }; the text is the house voice, upper
// case. Pure: no song, no engine, no drawing; course(ctx) reads a song's two tracks for COURSES. Defines
// window.S88Harmony.
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number }} HNote */
/** @typedef {{ at: number, voice: 'cp' | 'cf' | 'both', rule: string, text: string, unit: number, n?: number }} HMark */
/** @typedef {{ at: number, notes: (number | null)[], root: number, q: string, inv: number, deg: number, name: string, figure: string, third: boolean, fifth: boolean, seventh: number }} HChord */
const VOICES = ['BASS', 'TENOR', 'ALTO', 'SOPRANO'];
/** each voice's range, as the books give it: bass E2 to C4, tenor C3 to G4, alto G3 to D5, soprano C4 to G5 */
const RANGE = [[40, 62], [48, 67], [55, 74], [60, 79]];
const LETTERS = ['C', 'C#', 'D', 'EB', 'E', 'F', 'F#', 'G', 'AB', 'A', 'BB', 'B'];
/** the chords it knows: intervals above the root, the one a third, the fifth, the seventh */
const SHAPES = /** @type {[string, number[], number, number, number][]} */ ([
  ['MAJ', [0, 4, 7], 4, 7, -1], ['MIN', [0, 3, 7], 3, 7, -1], ['DIM', [0, 3, 6], 3, 6, -1], ['AUG', [0, 4, 8], 4, 8, -1],
  ['7', [0, 4, 7, 10], 4, 7, 10], ['M7', [0, 3, 7, 10], 3, 7, 10], ['MAJ7', [0, 4, 7, 11], 4, 7, 11], ['M7B5', [0, 3, 6, 10], 3, 6, 10], ['DIM7', [0, 3, 6, 9], 3, 6, 9]]);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** the rules it knows, by name (HELP and the cards) */
const RULES = /** @type {Record<string, string>} */ ({
  empty: 'nothing written yet', count: 'four voices in every chord', chord: 'each sound a triad or a seventh chord', key: 'the notes of the key',
  range: 'each voice in its range', spacing: 'the upper voices within an octave of each other', cross: 'the voices keep their order', overlap: 'no voice past where its neighbour was a moment ago',
  doubling: 'the third present, the leading tone never doubled, the root doubled in root position', degree: 'the chords asked for', inv: 'the inversions asked for', root: 'root position',
  parallel: 'no parallel fifths or octaves between any two voices', hidden: 'no hidden fifth or octave between the outer voices', leap: 'smooth voices: no awkward leaps',
  leading: 'the leading tone rises to the tonic', seventh: 'a seventh falls a step', six4: 'a second inversion only at a cadence, or passing', common: 'common tones kept',
  cadence: 'the cadence asked for', need: 'what the phase asks to be used',
});
const BASIC = ['empty', 'count', 'chord', 'key', 'range', 'spacing', 'cross', 'doubling', 'degree', 'inv'];
const MOVING = BASIC.concat(['overlap', 'parallel', 'hidden', 'leap', 'leading', 'seventh']);
/** the sets a course names (check("harmony:NAME")): the rules kept, and what the phase asks for: the degrees, the
 * inversions, the cadences (at a chord, or 0: the last), and what must be used (a first inversion, a seventh) */
const RULESETS = /** @type {Record<string, { rules: string[], degrees?: string, inv?: number[], cadence?: Record<number, string[]>, need?: string[], about: string }>} */ ({
  shapes: { rules: BASIC, about: 'each chord by itself: its notes, ranges, spacing and doubling' },
  moving: { rules: MOVING.concat(['six4']), about: 'every rule of chord to chord' },
  triads: { rules: BASIC, degrees: 'IV IV IV', inv: [0, 1, 2], about: 'the chord on IV in root position, then first, then second inversion' },
  voices: { rules: BASIC.concat(['root']), degrees: 'I IV V I', about: 'four chords, each well spaced and doubled' },
  roots: { rules: MOVING.concat(['root']), degrees: 'I VI IV V I', about: 'root position, the voices moving smoothly' },
  parallels: { rules: MOVING.concat(['root']), degrees: 'I IV V I', about: 'no fifths or octaves in a row' },
  common: { rules: MOVING.concat(['root', 'common']), degrees: 'I IV II V I', about: 'common tones held' },
  inversions: { rules: MOVING.concat(['six4', 'need']), degrees: 'I V I IV V I', need: ['inv1'], about: 'first inversions for a smoother bass' },
  cadences: { rules: MOVING.concat(['six4', 'cadence']), cadence: { 4: ['half'], 0: ['authentic'] }, about: 'a half cadence, then an authentic one' },
  sevenths: { rules: MOVING.concat(['six4', 'need', 'cadence']), need: ['seventh'], cadence: { 0: ['authentic'] }, about: 'a dominant seventh, its seventh falling' },
  melody: { rules: MOVING.concat(['six4', 'cadence']), cadence: { 0: ['authentic', 'plagal'] }, about: 'a tune harmonised' },
});
const pc = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const sgn = (/** @type {number} */ x) => x > 0 ? 1 : x < 0 ? -1 : 0;
const nm = (/** @type {number} */ n) => LETTERS[pc(n)];
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const steps = (/** @type {string | undefined} */ scale) => root.S88?.scaleSteps?.(scale) || (minorish(scale) ? MINOR : MAJOR);
const minorish = (/** @type {string | undefined} */ s) => /MINOR|AEOLIAN|DORIAN|PHRYGIAN/.test(String(s || '').toUpperCase());

/** a chord read from its notes: the root and shape that hold them all, the third, the fifth (if there) and the seventh
 * @param {number[]} ns @param {number} [key] @param {string} [scale] */
const identify = (ns, key = 0, scale = 'MAJOR') => {
  const ps = [...new Set(ns.map(pc))]; if (!ps.length) return null;
  const bass = Math.min(...ns);
  /** @type {{ root: number, q: string, third: boolean, fifth: boolean, seventh: number, score: number } | null} */ let best = null;
  for (const r of ps) for (const [q, iv, th, fi, se] of SHAPES) {
    const rel = ps.map(p => pc(p - r)); if (!rel.every(x => iv.includes(x))) continue;
    const third = rel.includes(th), fifth = rel.includes(fi), seventh = se >= 0 && rel.includes(se);
    if (se >= 0 && !seventh) continue; // (a seventh chord without its seventh is the triad)
    let score = (third ? 4 : 0) + (fifth ? 2 : 0) + (rel.length === iv.length ? 2 : 0) - (se >= 0 ? 1 : 0) - (q === 'AUG' || q === 'DIM7' ? 1 : 0);
    if (q === 'DIM7' && pc(r - key) === 11) score += 1; if (pc(bass) === r) score += 0.5;
    if (!best || score > best.score) best = { root: r, q, third, fifth, seventh: seventh ? pc(r + se) : -1, score };
  }
  if (!best) return null;
  const bp = pc(bass - best.root), sh = /** @type {[string, number[], number, number, number]} */ (SHAPES.find(x => x[0] === best?.q));
  const inv = bp === 0 ? 0 : bp === sh[2] ? 1 : bp === sh[3] ? 2 : 3;
  const sc = steps(scale), rel = pc(best.root - key);
  let deg = sc.indexOf(rel); if (deg < 0 && minorish(scale) && rel === 11) deg = 6; // (the raised seventh's chord in minor)
  const low = best.q === 'MIN' || best.q === 'DIM' || best.q === 'M7' || best.q === 'M7B5' || best.q === 'DIM7';
  const seven = sh[4] >= 0, fig = seven ? ['7', '65', '43', '42'][inv] : ['', '6', '64'][inv] || '';
  const mark = best.q === 'DIM' ? 'o' : best.q === 'DIM7' ? 'o' : best.q === 'M7B5' ? 'h' : best.q === 'AUG' ? '+' : best.q === 'MAJ7' ? 'M' : '';
  const r = deg < 0 || !ROMAN[deg] ? nm(best.root) : low ? ROMAN[deg].toLowerCase() : ROMAN[deg];
  return { root: best.root, q: best.q, inv, deg, third: best.third, fifth: best.fifth, seventh: best.seventh, name: r + mark + fig, figure: fig };
};

/** a track's notes as N voices, low to high: at each place it strikes, its notes given to the voices from the bottom;
 * fewer notes than voices go to the voices whose notes have ended (nearest first) @param {HNote[]} ns @param {number} k */
const split = (ns, k) => {
  /** @type {HNote[][]} */ const out = Array.from({ length: k }, () => []);
  const by = new Map(); for (const x of (ns || []).filter(x => x && typeof x.n === 'number')) { if (!by.has(x.s)) by.set(x.s, []); by.get(x.s).push({ s: x.s, n: x.n, l: x.l || 1 }); }
  for (const t of [...by.keys()].sort((a, b) => a - b)) {
    const g = /** @type {HNote[]} */ (by.get(t)).sort((a, b) => a.n - b.n).slice(0, k);
    if (g.length === k) { g.forEach((x, i) => out[i].push(x)); continue; }
    const last = out.map(v => v[v.length - 1]), free = out.map((v, i) => i).filter(i => !last[i] || last[i].s + last[i].l <= t);
    for (const x of g) {
      const pool = free.length ? free : out.map((v, i) => i), near = (/** @type {number} */ i) => last[i] ? Math.abs(last[i].n - x.n) : 0;
      const i = pool.slice().sort((a, b) => near(a) - near(b) || a - b)[0]; out[i].push(x); const j = free.indexOf(i); if (j >= 0) free.splice(j, 1);
    }
  }
  return out;
};
/** voices from tracks, given low to high: each track split into as many voices as it strikes at once (two staves: two
 * each; four tracks: one each). With two tracks of one voice each above and below, still four in all
 * @param {HNote[][]} tracks */
const fromTracks = tracks => {
  const most = (/** @type {HNote[]} */ ns) => { const c = new Map(); for (const x of ns || []) c.set(x.s, (c.get(x.s) || 0) + 1); return Math.max(1, ...c.values()); };
  const ks = tracks.map(t => tracks.length >= 4 ? 1 : Math.max(most(t), 4 / Math.max(1, tracks.length)));
  /** @type {HNote[][]} */ const out = []; /** @type {number[]} */ const of = [];
  tracks.forEach((t, i) => { for (const v of split(t || [], ks[i])) { out.push(v); of.push(i); } });
  return { voices: out, track: of };
};

/** the chords four voices make, at each place any strikes: what each voice sounds there, read
 * @param {HNote[][]} voices @param {number} key @param {string} scale @returns {HChord[]} */
const chords = (voices, key = 0, scale = 'MAJOR') => {
  const times = [...new Set(voices.flat().map(x => x.s))].sort((a, b) => a - b);
  return times.map(t => {
    const notes = voices.map(v => { const x = v.find(y => t >= y.s && t < y.s + y.l); return x ? x.n : null; });
    const id = identify(/** @type {number[]} */ (notes.filter(n => n != null)), key, scale);
    return Object.assign({ at: t, notes }, id || { root: -1, q: '', inv: 0, deg: -1, third: false, fifth: false, seventh: -1, name: '?', figure: '' });
  });
};
/** how the last two chords close: authentic, plagal, half, deceptive or none @param {HChord} a @param {HChord} b @param {number} key */
const cadenceOf = (a, b, key = 0) => {
  if (!b) return 'none';
  const ra = a ? pc(a.root - key) : -1, rb = pc(b.root - key);
  if (rb === 7 && (b.q === 'MAJ' || b.q === '7')) return 'half';
  if (!a) return 'none';
  if (rb === 0 && (ra === 7 || ra === 11)) return 'authentic';
  if (rb === 0 && ra === 5) return 'plagal';
  if (ra === 7 && (rb === 9 || rb === 8)) return 'deceptive';
  return 'none';
};

/** what the old harmony books would mark in four voices
 * @param {{ voices: HNote[][], key?: number, scale?: string, rules?: string, track?: number[] }} o
 * @returns {{ ok: boolean, marks: HMark[], chords: HChord[], verts: { at: number, num: string, kind: string }[], cadence: string }} */
const check = o => {
  const set = RULESETS[String(o.rules || '')] || null, want = set ? set.rules : null, key = pc(o.key || 0), scale = o.scale || 'MAJOR';
  const vs = (o.voices || []).map(v => (v || []).filter(x => x && typeof x.n === 'number').slice().sort((a, b) => a.s - b.s));
  const track = o.track || [0, 0, 1, 1];
  /** @type {HMark[]} */ const marks = []; const seen = new Set();
  const on = (/** @type {string} */ r) => want ? want.includes(r) : r !== 'root' && r !== 'common';
  const side = (/** @type {number[]} */ ws) => { const ts = [...new Set(ws.map(w => track[w]))]; return /** @type {HMark['voice']} */ (ts.length > 1 ? 'both' : ts[0] ? 'cp' : 'cf'); };
  /** @type {HChord[]} */ let cs = [];
  const mark = (/** @type {number} */ i, /** @type {number[]} */ ws, /** @type {string} */ rule, /** @type {string} */ text) => {
    if (!on(rule)) return; const c = cs[i], at = c ? c.at : 0, k = at + ':' + rule + ':' + ws.join(); if (seen.has(k)) return; seen.add(k);
    /** @type {HMark} */ const m = { at, voice: side(ws), rule, text, unit: i + 1 }; const n = c && ws.length ? c.notes[ws[ws.length - 1]] : null; if (n != null) m.n = n; marks.push(m); };
  const done = () => ({ ok: !marks.length, marks: marks.sort((a, b) => a.at - b.at), chords: cs, cadence: cs.length > 1 ? cadenceOf(cs[cs.length - 2], cs[cs.length - 1], key) : 'none',
    verts: cs.map((c, i) => ({ at: c.at, num: c.name, kind: marks.some(m => m.unit === i + 1) ? 'dissonant' : c.inv === 0 ? 'imperfect' : 'perfect' })) });
  if (vs.length < 4 || vs.every(v => !v.length)) { cs = []; marks.push({ at: 0, voice: 'cp', rule: 'empty', text: 'NOTHING WRITTEN YET: FOUR VOICES, TWO ON EACH TRACK', unit: 1 }); return done(); }
  cs = chords(vs.slice(0, 4), key, scale);
  const sc = steps(scale).map(i => pc(key + i)), LT = pc(key + 11), N = cs.length;
  const V = (/** @type {number} */ i) => VOICES[i];

  // ---- each chord by itself
  cs.forEach((c, i) => {
    const miss = c.notes.map((n, v) => n == null ? v : -1).filter(v => v >= 0);
    for (const v of miss) mark(i, [v], 'count', 'THE ' + V(v) + ' IS SILENT HERE: FOUR VOICES IN EVERY CHORD');
    if (miss.length) return;
    const ns = /** @type {number[]} */ (c.notes);
    if (c.root < 0) { mark(i, [0, 1, 2, 3], 'chord', ns.map(nm).join(', ') + ': NOT A CHORD. EACH SOUND A TRIAD (OR A SEVENTH CHORD)'); return; }
    for (let v = 0; v < 4; ++v) if (!sc.includes(pc(ns[v])) && !(minorish(scale) && pc(ns[v]) === LT) && !(minorish(scale) && pc(ns[v]) === pc(key + 9))) mark(i, [v], 'key', nm(ns[v]) + ' IN THE ' + V(v) + ' IS NOT IN THE KEY');
    for (let v = 0; v < 4; ++v) { const [lo, hi] = RANGE[v]; if (ns[v] < lo) mark(i, [v], 'range', 'THE ' + V(v) + ' IS TOO LOW: KEEP IT ABOVE ' + nm(lo) + (Math.floor(lo / 12) - 1)); else if (ns[v] > hi) mark(i, [v], 'range', 'THE ' + V(v) + ' IS TOO HIGH: KEEP IT BELOW ' + nm(hi) + (Math.floor(hi / 12) - 1)); }
    for (let v = 1; v < 4; ++v) if (ns[v] < ns[v - 1]) mark(i, [v - 1, v], 'cross', 'THE ' + V(v) + ' IS BELOW THE ' + V(v - 1) + ': THE VOICES CROSS. KEEP THEM IN ORDER');
    if (ns[3] - ns[2] > 12) mark(i, [2, 3], 'spacing', 'SOPRANO AND ALTO MORE THAN AN OCTAVE APART: KEEP THE UPPER VOICES CLOSE');
    if (ns[2] - ns[1] > 12) mark(i, [1, 2], 'spacing', 'ALTO AND TENOR MORE THAN AN OCTAVE APART: KEEP THE UPPER VOICES CLOSE');
    if (ns[1] - ns[0] > 19) mark(i, [0, 1], 'spacing', 'TENOR AND BASS MORE THAN A TWELFTH APART');
    const cnt = (/** @type {number} */ p) => ns.filter(n => pc(n) === p).length, third = pc(c.root + (c.q === 'MIN' || c.q === 'DIM' || c.q === 'M7' || c.q === 'M7B5' || c.q === 'DIM7' ? 3 : 4));
    if (!c.third) mark(i, [0, 1, 2, 3], 'doubling', 'NO THIRD: THE CHORD SOUNDS HOLLOW. EVERY CHORD HAS ITS THIRD');
    else if (cnt(LT) > 1 && (pc(c.root - key) === 7 || pc(c.root - key) === 11)) mark(i, ns.map((n, v) => pc(n) === LT ? v : -1).filter(v => v >= 0), 'doubling', 'THE LEADING TONE (' + nm(LT) + ') DOUBLED: IT HAS ONE WAY TO GO, SO TWO VOICES WOULD MOVE IN OCTAVES');
    else if (c.seventh >= 0 && cnt(c.seventh) > 1) mark(i, [0, 1, 2, 3], 'doubling', 'THE SEVENTH DOUBLED: IT MUST FALL, SO TWO VOICES WOULD MOVE IN OCTAVES');
    else if (c.seventh < 0 && c.inv === 0 && cnt(third) > 1 && !(i > 0 && cadenceOf(cs[i - 1], c, key) === 'deceptive')) mark(i, [0, 1, 2, 3], 'doubling', 'THE THIRD (' + nm(third) + ') DOUBLED: IN ROOT POSITION DOUBLE THE ROOT');
    else if (c.seventh < 0 && c.inv === 2 && cnt(pc(ns[0])) < 2) mark(i, [0], 'doubling', 'IN SECOND INVERSION DOUBLE THE BASS (THE FIFTH)');
    if (on('root') && c.inv !== 0) mark(i, [0], 'root', 'THE BASS ON ' + nm(ns[0]) + ', NOT THE ROOT (' + nm(c.root) + '): THIS PHASE IS ROOT POSITION');
  });
  // ---- what the phase asks for
  if (set && set.degrees) {
    const ds = set.degrees.split(' ');
    if (N !== ds.length && on('degree')) marks.push({ at: cs[Math.min(N, ds.length) - 1] ? cs[Math.min(N, ds.length) - 1].at : 0, voice: 'both', rule: 'degree', text: ds.length + ' CHORDS ARE ASKED FOR (' + ds.join(' ') + '); THERE ARE ' + N, unit: Math.min(N, ds.length) });
    cs.forEach((c, i) => { if (ds[i] && c.root >= 0 && ROMAN.indexOf(ds[i]) !== c.deg) mark(i, [0], 'degree', 'THIS IS ' + c.name.toUpperCase() + ': ' + ds[i] + ' IS ASKED FOR'); });
  }
  if (set && set.inv) cs.forEach((c, i) => { const w = /** @type {number[]} */ (set.inv)[i]; if (w != null && c.root >= 0 && c.inv !== w) mark(i, [0], 'inv', ['ROOT POSITION, THE ROOT IN THE BASS', 'FIRST INVERSION, THE THIRD IN THE BASS', 'SECOND INVERSION, THE FIFTH IN THE BASS'][w] + ', IS ASKED FOR'); });
  if (set && set.need) for (const w of set.need) {
    if (w === 'inv1' && !cs.some(c => c.inv === 1)) mark(N - 1, [0], 'need', 'NO FIRST INVERSION YET: PUT THE THIRD OF A CHORD IN THE BASS');
    if (w === 'seventh' && !cs.some(c => c.seventh >= 0 && pc(c.root - key) === 7)) mark(N - 1, [0], 'need', 'NO DOMINANT SEVENTH YET: ADD THE SEVENTH (' + nm(key + 5) + ') TO A V');
  }

  // ---- from chord to chord
  for (let i = 1; i < N; ++i) {
    const a = cs[i - 1], b = cs[i]; if (a.notes.some(n => n == null) || b.notes.some(n => n == null)) continue;
    const p = /** @type {number[]} */ (a.notes), q = /** @type {number[]} */ (b.notes);
    if (a.root === b.root && a.q === b.q && p.every((n, v) => n === q[v])) continue; // (the same chord held)
    for (let v = 0; v < 4; ++v) {
      if (v < 3 && q[v] > p[v + 1] && p[v + 1] !== q[v + 1]) mark(i, [v], 'overlap', 'THE ' + V(v) + ' MOVES ABOVE WHERE THE ' + V(v + 1) + ' WAS A MOMENT AGO: THE VOICES OVERLAP');
      if (v > 0 && q[v] < p[v - 1] && p[v - 1] !== q[v - 1]) mark(i, [v], 'overlap', 'THE ' + V(v) + ' MOVES BELOW WHERE THE ' + V(v - 1) + ' WAS A MOMENT AGO: THE VOICES OVERLAP');
      const d = q[v] - p[v], ad = Math.abs(d);
      if (ad === 6) mark(i, [v], 'leap', 'THE ' + V(v) + ' LEAPS A TRITONE: HARD TO SING');
      else if (ad === 3 && ((pc(p[v]) === pc(key + 8) && pc(q[v]) === LT) || (pc(q[v]) === pc(key + 8) && pc(p[v]) === LT))) mark(i, [v], 'leap', 'THE ' + V(v) + ' LEAPS AN AUGMENTED SECOND: HARD TO SING');
      else if (ad > 12) mark(i, [v], 'leap', 'THE ' + V(v) + ' LEAPS MORE THAN AN OCTAVE');
      else if ((v === 1 || v === 2) && ad > 7) mark(i, [v], 'leap', 'THE ' + V(v) + ' LEAPS ' + (ad === 12 ? 'AN OCTAVE' : 'A SIXTH OR MORE') + ': INNER VOICES MOVE LITTLE');
    }
    // parallels between any two voices
    for (let x = 0; x < 4; ++x) for (let y = x + 1; y < 4; ++y) {
      const i1 = p[y] - p[x], i2 = q[y] - q[x]; if (p[x] === q[x] && p[y] === q[y]) continue; if (p[x] === q[x] || p[y] === q[y]) continue;
      const perfect = (/** @type {number} */ iv) => pc(iv) === 0 ? 8 : pc(iv) === 7 ? 5 : 0, k1 = perfect(i1), k2 = perfect(i2);
      if (k1 && k1 === k2) mark(i, [x, y], 'parallel', 'PARALLEL ' + (k1 === 5 ? 'FIFTHS' : 'OCTAVES') + ', ' + V(x) + ' AND ' + V(y) + (sgn(q[x] - p[x]) !== sgn(q[y] - p[y]) ? ' (EVEN BY CONTRARY MOTION)' : '') + ': THE TWO VOICES SOUND AS ONE');
    }
    // a hidden fifth or octave in the outer voices: into a perfect one by similar motion, the soprano leaping
    { const i2 = q[3] - q[0], ds = q[3] - p[3], db = q[0] - p[0];
      if ((pc(i2) === 0 || pc(i2) === 7) && sgn(ds) === sgn(db) && ds && Math.abs(ds) > 2 && !(pc(p[3] - p[0]) === pc(i2))) mark(i, [0, 3], 'hidden', 'A HIDDEN ' + (pc(i2) === 7 ? 'FIFTH' : 'OCTAVE') + ': SOPRANO AND BASS MOVE THE SAME WAY INTO IT, THE SOPRANO LEAPING. LET THE SOPRANO STEP'); }
    // the leading tone to the tonic
    const ra = pc(a.root - key), rb = pc(b.root - key);
    if ((ra === 7 || ra === 11) && (rb === 0 || rb === 9 || rb === 8)) for (let v = 0; v < 4; ++v) if (pc(p[v]) === LT) {
      const d = q[v] - p[v]; if (d === 1) continue;
      if ((v === 1 || v === 2) && rb === 0 && (d === -3 || d === -4) && pc(q[v]) === pc(key + 7)) continue; // (an inner voice may fall to the fifth)
      mark(i - 1, [v], 'leading', 'THE LEADING TONE (' + nm(LT) + ') IN THE ' + V(v) + ' MUST RISE A HALF STEP TO ' + nm(key));
    }
    // a seventh falls a step (or holds while the chord stays)
    if (a.seventh >= 0) for (let v = 0; v < 4; ++v) if (pc(p[v]) === a.seventh) {
      const d = q[v] - p[v]; if (d === -1 || d === -2) continue; if (d === 0 && b.root === a.root) continue;
      mark(i - 1, [v], 'seventh', 'THE SEVENTH (' + nm(a.seventh) + ') IN THE ' + V(v) + ' MUST FALL A STEP');
    }
    // common tones: kept in the same voice; with none, the upper voices against the bass
    if (on('common') && a.root >= 0 && b.root >= 0) {
      const shared = p.slice(1).filter(n => q.slice(1).some(m => pc(m) === pc(n)) && b.notes.some(m => m != null && pc(m) === pc(n)));
      if (shared.length && !p.slice(1).some((n, v) => q[v + 1] === n)) mark(i, [1, 2, 3], 'common', nm(shared[0]) + ' IS IN BOTH CHORDS: HOLD IT IN THE SAME VOICE, AND MOVE THE OTHERS TO THE NEAREST NOTES');
      const anyShared = p.some(n => q.some(m => pc(m) === pc(n)));
      if (!anyShared) { const db = sgn(q[0] - p[0]); const same = [1, 2, 3].filter(v => sgn(q[v] - p[v]) === db && db); if (same.length) mark(i, same, 'common', 'NO NOTE IN COMMON: MOVE THE UPPER VOICES AGAINST THE BASS'); }
    }
  }
  // ---- a second inversion: before V on the same bass (the cadence's), on a held bass, or passing
  if (on('six4')) cs.forEach((c, i) => {
    if (c.inv !== 2 || c.seventh >= 0 || c.root < 0 || c.notes.some(n => n == null)) return;
    const b0 = /** @type {number} */ (c.notes[0]), prev = cs[i - 1], next = cs[i + 1];
    const pb = prev && prev.notes[0] != null ? /** @type {number} */ (prev.notes[0]) : null, nb = next && next.notes[0] != null ? /** @type {number} */ (next.notes[0]) : null;
    const cadential = !!next && nb === b0 && pc(next.root - key) === 7, pedal = pb === b0 && nb === b0;
    const passing = pb != null && nb != null && Math.abs(b0 - pb) <= 2 && Math.abs(nb - b0) <= 2 && sgn(b0 - pb) === sgn(nb - b0) && b0 !== pb;
    if (!(cadential || pedal || passing)) mark(i, [0], 'six4', c.name.toUpperCase() + ': A SECOND INVERSION ONLY BEFORE V ON THE SAME BASS (THE CADENCE), OR WITH THE BASS PASSING BY STEP');
  });
  // ---- the cadences asked for
  if (set && set.cadence && on('cadence')) for (const [k, types] of Object.entries(set.cadence)) {
    const at = Number(k) || N, b = cs[at - 1], a = cs[at - 2]; if (!b) { mark(N - 1, [0], 'cadence', 'A CADENCE IS WANTED AT CHORD ' + at + ': WRITE THAT FAR'); continue; }
    const got = cadenceOf(a, b, key);
    if (!types.includes(got)) mark(at - 1, [0, 3], 'cadence', (Number(k) ? 'AT CHORD ' + at + ', ' : 'AT THE END, ') + types.map(t => ({ authentic: 'AN AUTHENTIC CADENCE (V TO I)', plagal: 'A PLAGAL CADENCE (IV TO I)', half: 'A HALF CADENCE (ENDING ON V)', deceptive: 'A DECEPTIVE CADENCE (V TO VI)' })[t] || t).join(' OR ') + ' IS ASKED FOR' + (got !== 'none' ? ': THIS IS ' + (got === 'authentic' ? 'AN ' : 'A ') + got.toUpperCase() + ' ONE' : ''));
  }
  return done();
};

/** COURSES (course.js's named checkers): the song's two tracks read as four voices, the line's track the upper staff
 * @param {{ rules: string, cantus: number, line: number, song: any }} ctx */
const course = ctx => {
  const s = ctx.song || {}, notes = (/** @type {number} */ t) => { const tr = s.tracks && s.tracks[t], p = tr && tr.patterns ? tr.patterns[tr.cur || 0] : null; return p ? p.notes.map((/** @type {any} */ x) => ({ s: x.s, n: x.n, l: x.l || 1 })) : []; };
  const f = fromTracks([notes(ctx.cantus), notes(ctx.line)]);
  const r = check({ voices: f.voices.slice(0, 4), track: f.track, key: s.key || 0, scale: s.scale || 'MAJOR', rules: ctx.rules });
  r.marks = r.marks.map(m => Object.assign({}, m, { text: 'CHORD ' + m.unit + ': ' + m.text, unit: 0 })); return r;
};
root.S88Harmony = /** @type {any} */ ({ VOICES, RANGE, RULES, RULESETS, identify, split, fromTracks, chords, cadenceOf, check, course });
})(typeof window !== 'undefined' ? window : globalThis);
