// STELLATE 88: the Stellate band composer (docs/STELLATE88.md section 8).
//
// A port to JavaScript of Stellate's band, the composer of the stellate-lilguys firmware (aboard-io/stellate-lilguys
// firmware/src: stellate_form.c the form, stellate_phrase.c the sentence, the answer and the ladders,
// stellate_pitch.c and stellate_render.c each member's bar in key, stellate_drums.c the drummer, stellate_music.c the
// chords), used with Paul's permission; the firmware renders a bar at a time into a step sequencer, this writes the
// whole song into STELLATE 88 patterns, clips and scenes. Its data is ui/genres.json (the 516 genres; see
// tools/make_genres.py).
//
// A genre and four one-bar themes (drums, bass, keys, lead) become a song: a form of sections, the chord changes,
// and in every bar each member playing its theme the way the section asks (the words: THEME AGAIN GROWS LANDS
// CARRIES UP SLOW HEAD FLIPPED ANSWER PADS PEDAL WALKS EIGHTHS RINGS CHUGS PICKS FILL HATS BUSIER HALF RIDE STOPS ...).
// The result is a version 5 song: a scene per section (a repeated section a ghost of its scene), its chord
// sequence (song.progs, one per kind of section), a pattern per section per member (the same
// pattern used again where the music repeats), the clips in the arranger, a scene per section, the tempo, swing, key
// and scale, and the sounds (each genre sound mapped to a preset in ui/presets/). song.band keeps the source: the
// genre, themes, form and chords, so a member can be added later (addMember) from any genre.
//
// A classic script (window.S88.band); also a node module (module.exports), for tools/test_band.js:
//   const band = require('./ui/stellate.js'); band.setGenres(require('./ui/genres.json'));
//   band.usePresets({ patches: require('./ui/presets/patches.json'), kits: require('./ui/presets/kits.json') });
//
//   band.genres()            -> [{ name, family, bpm, x, y, year, place }]   (year: when it began; negative is BC)
//   band.genre(name)         -> the full genre record (a copy)
//   band.parseTheme(text)    -> { len, notes: [{ s, d, l }] }   (drums: { len, drums: true, lanes: { K: [{ s, acc }] } })
//   band.themeText(theme)    -> text
//   band.build(song, { genre, themes: [drums, bass, keys, lead] (texts, each optional), members: [4 track indices,
//              -1 none, 'new' a new track], seed, bars, lyric }) -> a NEW song
//   band.addMember(song, { role: 'drums'|'bass'|'keys'|'lead', genre, track: index | 'new', seed, theme })
//              -> a NEW song with that member written across the song's own form and chords, from any genre
//   band.describe(song, bars) -> text: the first bars, member by member (to read what was made)
//   band.castOf(genre)       -> its cast: kit, sounds, the singer's vocal style (ui/cast.json, docs/STELLATE88.md 27)
//   band.tagOf(genre)        -> its style tag (what kind of music; the composer casts from it, never the family)
//   band.productionStyleOf(genre) -> its coarse production style (cast.json productionStyle; the genre evaluation keys on it)
(function (root) {
'use strict';
const S88 = /** @type {Partial<S88Model>} */ (root.S88 = root.S88 || /** @type {S88Model} */ ({}));
const B = S88.band = S88.band || /** @type {BandApi} */ ({});

// A period instrument can be recorded centuries later. Weight only the desk
// toward the later date. Cap the odds at 5:1 so both endpoints remain reachable.
B.productionShare = (from, to, amount) => {
  if (!from || !to || from === to || !amount || amount === 100) return amount;
  const odds = 1 + Math.min(4, Math.abs(to - from) / 20);
  const newer = to > from ? amount : 100 - amount;
  const share = Math.round(100 * newer * odds / (100 - newer + newer * odds));
  return to > from ? share : 100 - share;
};

// ======================================================================= music
/** @type {BandTable<BandModeName, number[]>} */
const MODES = {
  HIJAZ: [0, 1, 4, 5, 7, 8, 10], SHUR: [0, 1, 3, 5, 7, 8, 10], HOMAYUN: [0, 1, 4, 5, 7, 8, 10],
  CHAHARGAH: [0, 1, 4, 5, 7, 8, 11], PELOG: [0, 1, 3, 7, 8],
  ION: [0, 2, 4, 5, 7, 9, 11], DOR: [0, 2, 3, 5, 7, 9, 10], PHR: [0, 1, 3, 5, 7, 8, 10], LYD: [0, 2, 4, 6, 7, 9, 11],
  MIX: [0, 2, 4, 5, 7, 9, 10], AEO: [0, 2, 3, 5, 7, 8, 10], HAR: [0, 2, 3, 5, 7, 8, 11],
  PENT: [0, 3, 5, 7, 10], BLUES: [0, 3, 5, 6, 7, 10], PMAJ: [0, 2, 4, 7, 9],
};
/** @type {BandTable<BandModeName, string>} */
const SCALE_NAME = { ION: 'MAJOR', DOR: 'DORIAN', PHR: 'PHRYGIAN', LYD: 'LYDIAN', MIX: 'MIXOLYDIAN', AEO: 'MINOR',
  HAR: 'HARMONIC MIN', PENT: 'PENTA MINOR', BLUES: 'BLUES', PMAJ: 'PENTA MAJOR',
  HIJAZ: 'HIJAZ', SHUR: 'SHUR', HOMAYUN: 'HOMAYUN', CHAHARGAH: 'CHAHARGAH', PELOG: 'PELOG' };
// the scales with names of their own, and those a genre writes out (generators/scales.js): learnt as the genres come in
const scales88 = () => { const W = /** @type {any} */ (typeof window !== 'undefined' ? window : {}); return W.S88Scales || require('./generators/scales.js'); };
const shelf88 = () => { const W = /** @type {any} */ (typeof window !== 'undefined' ? window : {}); return W.S88TheoryShelf || require('./generators/shelf.js'); };
const world88 = () => { const W = /** @type {any} */ (typeof window !== 'undefined' ? window : {}); return /** @type {S88WorldApi} */ (W.S88World || require('./os/music/world.js')); };
/** @type {Record<string, string>} */
const STAND = {};
/** @param {BandGenre} g */
const learnScales = g => { for (const id of [g?.mode, g?.subj, ...(g?.sections || []).map(s => s.own?.scale)]) learnScale(id); };
/** @param {unknown} id */
function learnScale(id) {
  if (typeof id !== 'string' || id[0] !== '=' || id in MODES) return;
  const keys = /** @type {number[] | null} */ (scales88().keys(id)); if (!keys) return;
  // the machine's own name for it, or for the one nearest: the song's scale (its notes are then written as they sound)
  const far = (/** @type {number[]} */ l) => keys.reduce((n, k) => n + Math.min(...l.map(x => Math.abs(x - k))), 0) + Math.abs(l.length - keys.length) * 0.5;
  /** @type {any} */ (MODES)[id] = keys; /** @type {any} */ (SCALE_NAME)[id] = world88().nearest(scales88().record(id), /** @type {Record<string, number[]>} */ (S88.SCALES || SCALE_STEPS));
  // (chords count seven degrees: a shorter scale stands on the church mode that holds most of it)
  if (keys.length !== 7) STAND[id] = /** @type {BandModeName[]} */ (['ION', 'AEO', 'DOR', 'MIX', 'PHR', 'LYD', 'HAR']).reduce((a, b) => far(MODES[b]) < far(MODES[a]) ? b : a);
}
/** what people call a scale @param {string} id */
B.scaleLabel = id => scales88().label(id) || SCALE_NAME[/** @type {BandModeName} */ (id)] || id;
/** @type {Record<string, string>} */
const SCALE_MODE = { MAJOR: 'ION', DORIAN: 'DOR', PHRYGIAN: 'PHR', LYDIAN: 'LYD', MIXOLYDIAN: 'MIX', MINOR: 'AEO', 'HARMONIC MIN': 'HAR',
  'PENTA MINOR': 'AEO', 'PENTA MAJOR': 'ION', BLUES: 'MIX' };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** @param {number} a @param {number} n */
const mod = (a, n) => ((a % n) + n) % n;
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** @template T @param {T} o @returns {T} */
const clone = o => JSON.parse(JSON.stringify(o));
/** @param {number} a @param {number} b */
const idiv = (a, b) => Math.floor(a / b);
B.MODES = MODES; B.SCALE_NAME = SCALE_NAME;
const MAX_TRACKS = 16; // the machine's (M.MAX_TRACKS)

// the dice: a hash for the decisions that must come out the same each time round, and a seeded stream
/** @param {...number} _ the values @returns {number} */
function hash(..._) {
  let h = 2166136261;
  for (let i = 0; i < _.length; ++i) { const x = _[i] | 0; h = Math.imul(h ^ (x & 0xffff), 16777619); h = Math.imul(h ^ (x >>> 16), 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0;
}
/** @param {number} seed @returns {BandRng} */
function rng(seed) {
  let a = (seed >>> 0) || 0x9E3779B9;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** @param {BandRng} r @param {number} pct */
const coin = (r, pct) => r() * 100 < pct;

// ======================================================================= the genres and the presets
// A genre is some 3 KB, and there are hundreds: what is on its drawer (its name, kind, tempo, scale, drums, place) is here for every
// one, and the rest is unpacked when one is asked for (ui/drawers.js). GENRES: them all, as they came. BY.get(name): one,
// whole, as it is while the man is good in a few only (withoutHim). The last few asked for are kept
let GENRES = /** @type {BandGenre[]} */ ([]), NAMES = /** @type {Map<string, BandGenre>} */ (new Map());
const LAST = /** @type {Map<string, BandGenre>} */ (new Map());
const whole = (/** @type {any} */ g) => (typeof S88Drawers === 'undefined' ? g : S88Drawers.whole(g));
const BY = {
  has: (/** @type {string} */ name) => NAMES.has(name),
  /** @param {string | null | undefined} name @returns {BandGenre | undefined} */
  get(name) {
    const n = /** @type {string} */ (name); let g = LAST.get(n);
    if (!g) { const as = NAMES.get(n); if (!as) return undefined; g = /** @type {BandGenre} */ (withoutHim(whole(as))); if (LAST.size > 31) LAST.delete(/** @type {string} */ (LAST.keys().next().value)); }
    else LAST.delete(n);
    LAST.set(n, g); return g;
  },
};
// the factory's genres (ui/genres.json), then yours (GENRE DESIGN's, kept as presets): one list, a factory name never
// taken by one of yours
// WRITTEN: the Studio's genre scripts (ui/genre-book.js), new ones and factory ones you have changed
let FACTORY = /** @type {BandGenre[]} */ ([]), OWN = /** @type {BandGenre[]} */ ([]), WRITTEN = /** @type {BandGenre[]} */ ([]);
// Compose uses the list identity to invalidate its genre and player previews.
const genreRows = () => GENRES.map(g => ({ name: g.name, family: g.family, tradition: g.tradition, tags: g.tags, practice: g.practice, meter: g.meter, tuning: g.tuning, mode: g.mode, subj: g.subj, tag: B.tagOf(g), bpm: g.bpm, x: g.x, y: g.y, year: g.year, place: g.place }));
let listedGenres = /** @type {ReturnType<typeof genreRows> | null} */ (null);
// a genre's cycle from the theory shelf (g.theory), ready to play: each stroke's step and drum, a drum a lane of the kit. A
// drum that is a pad of the genre's own kit keeps that pad's lane; the others take lanes the genre writes nothing on
/** @param {BandGenre} g @returns {BandCycle | null} */
function cycleOf(g) {
  const r = /** @type {WorldThing | null} */ (shelf88().get(g.theory?.rhythm)); if (!r || (r.kind === 'timeline' && !g.theory?.player)) return null;
  const W = world88(), line = r.kind === 'timeline', kit88 = (r.kit || []).slice(0, line ? 1 : 8), meter = W.meter(r); if (g.theory?.step && !r.triple) { meter.step = g.theory.step; meter.den = [16, 16, 8, 8, 4][g.theory.step] || 4; } if (r.ends) meter.turned = 1;
  const x = W.fit(r, meter), by = g.theory?.player && g.theory.player !== 'drums' ? g.theory.player : '', kit = by ? (g.extras || []).find(q => q.name.toLowerCase() === by)?.sound || '' : B.kitFor(g), pads = (named(PRESETS.kits, kit)?.kit || []).map((/** @type {any} */ p) => String(p.name).toUpperCase());
  const taken = new Set([...(by ? Object.keys((g.extras || []).find(q => q.name.toLowerCase() === by)?.lanes || {}) : Object.entries(g.drums || {}).filter(([, t]) => /[^.]/.test(String(t))).map(([k]) => k).concat((g.then || []).flatMap(b => Object.keys(b))))].map(k => LANES.indexOf(k)));
  const lanes = /** @type {number[]} */ ([]), at = kit88.map(d => { const [k, pad] = d.from.split('/'), i = k.toUpperCase() === kit.toUpperCase() ? pads.indexOf(pad.toUpperCase()) : -1; return i < 8 ? i : -1; });
  kit88.forEach((d, i) => { if (at[i] >= 0 && !d.by && !lanes.includes(at[i])) lanes[i] = at[i]; });
  kit88.forEach((d, i) => { if (lanes[i] == null) lanes[i] = [...Array(8).keys()].reverse().find(k => !taken.has(k) && !Object.values(lanes).includes(k)) ?? 7; });
  return { id: r.id, name: line ? '' : W.trackName(r), by, meter: line ? null : meter, steps: W.steps(x), hits: W.hits(x).filter(h => kit88[h.n]).map(h => ({ s: h.s, n: lanes[h.n], v: h.v, o: h.o })), kit: kit88.map((d, i) => ({ lane: lanes[i], name: d.name, from: d.from, by: d.by || 0 })) };
}
/** a cycle in a player's bars, round and round from each section's first, over what he plays of his own
 * @param {BandNote[][]} bars @param {BandCycle} c @param {BandSection[]} secs @param {number} N */
function cycled(bars, c, secs, N) {
  return secs.flatMap(s => Array.from({ length: s.bars }, (_, k) => { const own = (bars[s.start + k] || []).slice(), from = k * N;
    for (const h of c.hits) for (let p = (((h.s - from) % c.steps) + c.steps) % c.steps; p < N; p += c.steps) { const was = own.findIndex(x => x.s === p && x.n === h.n); if (was >= 0) own.splice(was, 1); own.push({ s: p, n: h.n, l: 1, v: h.v, ...(h.o ? { o: h.o } : {}) }); }
    return own.sort((a, b) => a.s - b.s || a.n - b.n); }));
}
/** the cycle's drums in the kit @param {BandTrack} tr @param {BandCycle} c */
function cycleKit(tr, c) {
  for (const d of c.kit) { const [kit, pad] = d.from.split('/'), p = (named(PRESETS.kits, kit)?.kit || []).find((/** @type {any} */ x) => String(x.name).toUpperCase() === pad.toUpperCase()); if (!p || !tr.kit) continue;
    tr.kit[d.lane] = Object.assign(clone(p), { name: d.name, note: clamp((p.note == null ? 36 + d.lane : p.note) + d.by, 0, 127) }); }
}
const mergeGenres = () => {
  listedGenres = null; LAST.clear();
  const all = new Map([...OWN, ...FACTORY, ...WRITTEN].map(g => [g && g.name, g])), order = [...FACTORY, ...OWN, ...WRITTEN].map(g => g && g.name);
  GENRES = /** @type {BandGenre[]} */ ([...new Set(order)].filter(Boolean).map(n => all.get(n))); NAMES = new Map(GENRES.map(g => [g.name, g])); return GENRES.length;
};
B.studies = [];
/** the program's genres as setGenres takes them, from their drawer */
B.genreBook = () => ({ genres: S88Drawers.list('genres'), scales: S88Drawers.about('genres').scales, studies: S88Drawers.list('studies') });
/** its sounds, as usePresets takes them */
B.fromDrawers = () => ({ get patches() { return S88Drawers.list('patches'); }, get kits() { return S88Drawers.list('kits'); } });
B.setGenres = doc => {
  FACTORY = Array.isArray(doc) ? doc : doc?.genres || [];
  // (a scale is learnt by its name. What the drawer says of them saves a look into every genre)
  if (!Array.isArray(doc) && doc?.scales) doc.scales.forEach(learnScale); else FACTORY.forEach(learnScales);
  B.studies = Array.isArray(doc) ? [] : doc?.studies || [];
  return mergeGenres();
};
// the name its idioms go by: a genre of yours keeps those of the one it came from (`as`)
/** @param {BandGenreRef} g @returns {string} */
const idiom = g => /** @type {{ as?: string }} */ (g).as || g.name || '';
B.setOwnGenres = list => { OWN = (list || []).map(g => Object.assign({}, g, { own: 1 })); OWN.forEach(learnScales); mergeGenres(); return OWN.length; };
B.setWrittenGenres = list => { WRITTEN = list || []; WRITTEN.forEach(learnScales); mergeGenres(); return WRITTEN.length; };
B.isFactoryGenre = name => FACTORY.some(g => g.name === name);
/** where a genre's script is, by its file's name: house, genres/house/house */
B.genreFile = id => { const g = FACTORY.find(x => x.name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-') === id); return g && g.folder ? 'genres/' + g.folder + '/' + id : ''; };
B.genres = () => listedGenres || (listedGenres = genreRows());
B.genre = name => BY.has(/** @type {string} */ (name)) ? deepen(clone(/** @type {BandGenre} */ (BY.get(/** @type {string} */ (name))))) : null;   // (with what the arranger derives for it: section 28)
B.stellateGenre = name => BY.has(name) ? clone(/** @type {BandGenre} */ (BY.get(name))) : null;   // (as Stellate made it)
/** the drums it is written with, without unpacking it @param {string} name */
B.drumsOf = name => NAMES.get(name)?.drums || {};
/** @type {BandPresets} */
let PRESETS = { patches: [], kits: [] };
// (asked for when a sound is: a page need not have them to play a song)
B.usePresets = p => { PRESETS = { get patches() { return (p && p.patches) || []; }, get kits() { return (p && p.kits) || []; } }; NAMED.clear(); };
B.presets = () => PRESETS;
// a preset by name, in any case (the same rule as ui/library.js, which this file does without so that it can be loaded alone)
/** @type {Map<unknown, Map<string, any>>} */ const NAMED = new Map();
const named = (/** @type {any[]} */ list, /** @type {unknown} */ name) => {
  let m = NAMED.get(list); if (!m) { m = new Map(); for (const p of list) m.set(p.name.toLowerCase(), p); NAMED.set(list, m); }
  return m.get(String(name || '').trim().toLowerCase());
};

// ======================================================================= themes
const LANES = 'KSCHOTRB';           // kick, snare, clap, hat, open hat, tom, rim, bell: pads 0..7 of a band kit
const LK = 1, LS = 2, LC = 4, LH = 8, LO = 16, LT = 32, LR = 64;
B.LANES = LANES;
// (a theme may run past one bar, to four (THEME_BARS): bar is its steps a bar, 12 or 16, where the meter says; without
// it, 12 or 24 cells are bars of 12, anything else bars of 16)
const THEME_BARS = 4;
B.THEME_BARS = THEME_BARS;
// Steps are local to a track. The 12/8 grid is triplets, the others sixteenths.
// block is the smallest whole count of musical bars on the transport grid.
// an uneven metre is named by how its beats are counted: 2+2+2+3/8 beside the even 9/8
/** @param {BandMeter} id @param {number} beat @param {number[]} groups @param {string} [name] @returns {BandPulse} */
function pulse(id, beat, groups, name) {
  let steps = 0;
  const starts = groups.map(n => { const at = steps; steps += n; return at; });
  const transport = id === '128' ? 16 : steps;
  let block = 1;
  while ((block * transport) % 16) ++block;
  return { id, name: name || id.slice(0, -1) + '/' + id.slice(-1), steps, beat, starts, block, transport };
}
B.meters = [
  pulse('44', 4, [4,4,4,4]), pulse('34', 4, [4,4,4]), pulse('128', 3, [3,3,3,3]),
  pulse('24', 4, [4,4]), pulse('68', 6, [6,6]), pulse('54', 4, [4,4,4,4,4]),
  pulse('58', 2, [4,6]), pulse('78', 2, [4,4,6]), pulse('98', 6, [6,6,6]), pulse('38', 2, [2,2,2]),
  pulse('322', 2, [6,4,4], '3+2+2/8'), pulse('2223', 2, [4,4,4,6], '2+2+2+3/8'), pulse('3223', 2, [6,4,4,6], '3+2+2+3/8'),
  pulse('22322', 2, [4,4,6,4,4], '2+2+3+2+2/8')
];
// any other uneven bar is its groups with a plus between them: 2+3+2+3 is ten eighths
const PULSES = /** @type {Map<string, BandPulse>} */ (new Map());
B.pulse = meter => {
  const known = B.meters.find(p => p.id === meter) || PULSES.get(String(meter));
  if (known || !/^\d+(\+\d+)+$/.test(String(meter))) return known || B.meters[0];
  const p = pulse(/** @type {BandMeter} */ (meter), 2, String(meter).split('+').map(n => 2 * Number(n)), meter + '/8');
  PULSES.set(String(meter), p); return p;
};
B.parseTheme = (text, bar) => {
  const t = String(text || '').replace(/\s+/g, '');
  if (t && LANES.includes(t[0])) {                       // drums: a lane letter, then its steps
    const lanes = /** @type {Record<string, BandThemeHit[]>} */ ({}), n = /** @type {Record<string, number>} */ ({}); let cur = /** @type {string | null} */ (null), len = 0;
    for (const c of t) {
      if (LANES.includes(c)) { cur = c; lanes[cur] = lanes[cur] || []; n[cur] = 0; continue; }
      if (!cur || !'.xX'.includes(c)) continue;
      const s = n[cur]++;
      if (c !== '.') lanes[cur].push({ s, acc: c === 'X' ? 1 : 0 });
      len = Math.max(len, s + 1);
    }
    return { len: bar || (len > 0 && len <= 12 ? 12 : 16), drums: true, lanes };
  }
  const all = t, n = bar || (all.length === 12 || all.length === 24 ? 12 : 16);
  const cells = all.slice(0, n * THEME_BARS), notes = /** @type {BandLineTheme['notes']} */ ([]);
  for (let i = 0; i < cells.length; ++i) {
    const c = cells[i];
    if (c >= '1' && c <= '9') notes.push({ s: i, d: c.charCodeAt(0) - 49, l: 1 });
    else if (c >= 'a' && c <= 'i') notes.push({ s: i, d: -(c.charCodeAt(0) - 96), l: 1 });
    else if (c === '-' && notes.length) { const x = notes[notes.length - 1]; if (x.s + x.l === i) x.l++; }
  }
  return { len: n, bars: Math.max(1, Math.min(THEME_BARS, Math.ceil(cells.length / n))), notes };
};
B.themeText = th => {
  if (!th) return '';
  if (th.drums) return LANES.split('').filter(k => th.lanes[k] && th.lanes[k].length).map(k => {
    const a = Array(th.len).fill('.'); th.lanes[k].forEach(h => { if (h.s < th.len) a[h.s] = h.acc ? 'X' : 'x'; }); return k + a.join('');
  }).join('');
  const a = Array((th.len || 16) * (th.bars || 1)).fill('.');
  (th.notes || []).forEach(x => {
    if (x.s >= a.length) return;
    a[x.s] = x.d >= 0 ? String.fromCharCode(49 + Math.min(8, x.d)) : String.fromCharCode(96 + Math.min(9, -x.d));
    for (let k = 1; k < x.l && x.s + k < a.length; ++k) a[x.s + k] = '-';
  });
  return a.join('');
};
/** @param {Record<string, string> | null | undefined} lanes */
const lanesText = lanes => LANES.split('').filter(k => lanes && lanes[k] && /[xX]/.test(lanes[k])).map(k => k + /** @type {Record<string, string>} */ (lanes)[k]).join('');
B.drumText = lanesText;

// ---- a theme's variations (GENRE DESIGN, section 49): each a theme made from it, worked out from its text each time
// (UP n degrees, SHIFT n steps later, THIN to the beats, ORN a neighbour after each note, REV backwards) or written by
// hand (EDIT, its own text). A genre's `vars[t]` lists theme t's; `vary` is how often (percent) a section plays one,
// each by its weight `w`; `sections` is a form of its own (role, bars, reps, keep: the chance it is in; use: per theme,
// -1 any, 0 the theme, k its variation k).
const VAR_KINDS = ['UP', 'SHIFT', 'THIN', 'ORN', 'REV', 'EDIT'];
B.VAR_KINDS = VAR_KINDS;
/** @param {string} c @returns {number | null} */
const degOfCell = c => c >= '1' && c <= '9' ? c.charCodeAt(0) - 49 : c >= 'a' && c <= 'i' ? -(c.charCodeAt(0) - 96) : null;
/** @param {number} d */
const cellOfDeg = d => { d = clamp(d, -9, 8); return d >= 0 ? String.fromCharCode(49 + d) : String.fromCharCode(96 - d); };
/** a variation's text, from its theme's @param {string} text @param {BandVar} v @param {number} N steps a bar @returns {string} */
B.varText = (text, v, N) => {
  // (a hold after a rest holds nothing: a rest)
  const tidy = (/** @type {string} */ x) => { let on = false; return [...x].map(c => { if (degOfCell(c) != null) { on = true; return c; } if (c === '-') return on ? c : '.'; on = false; return c; }).join(''); };
  return tidy(varRaw(text, v, N));
};
/** @param {string} text @param {BandVar} v @param {number} N */
const varRaw = (text, v, N) => {
  const t = String(text || ''), a = [...t], n = v ? Number(v.n) | 0 : 0, L = a.length;
  if (!v || !L) return t;
  switch (v.kind) {
    case 'EDIT': return (String(v.text || '') + '.'.repeat(L)).slice(0, L);
    case 'UP': return a.map(c => { const d = degOfCell(c); return d == null ? c : cellOfDeg(d + n); }).join('');
    case 'SHIFT': { const k = ((n % L) + L) % L; const o = a.slice(L - k).concat(a.slice(0, L - k)); if (o[0] === '-') o[0] = '.'; return o.join(''); }
    case 'THIN': { const beat = (N || 16) / 4 * Math.max(1, Math.min(4, n || 1)); let keep = false;
      return a.map((c, i) => { if (degOfCell(c) != null) { keep = i % beat === 0; return keep ? c : '.'; } if (c === '-') return keep ? c : '.'; keep = false; return c; }).join(''); }
    case 'ORN': { const o = a.slice(), every = Math.max(1, n || 1); let k = 0;
      for (let i = 0; i + 1 < L; ++i) { const d = degOfCell(a[i]); if (d == null) continue; if ((k++ % every) === 0 && (o[i + 1] === '.' || o[i + 1] === '-') && (i + 2 >= L || o[i + 2] === '.' || o[i + 2] === '-' || degOfCell(o[i + 2]) != null)) o[i + 1] = cellOfDeg(d + 1); }
      return o.join(''); }
    case 'REV': { const notes = /** @type {{ at: number, len: number, c: string }[]} */ ([]);
      a.forEach((c, i) => { if (degOfCell(c) != null) notes.push({ at: i, len: 1, c }); else if (c === '-' && notes.length && notes[notes.length - 1].at + notes[notes.length - 1].len === i) notes[notes.length - 1].len++; });
      const o = Array(L).fill('.'); notes.forEach(x => { const at = L - x.at - x.len; o[at] = x.c; for (let k = 1; k < x.len; ++k) o[at + k] = '-'; }); return o.join(''); }
  }
  return t;
};
/** a variation's name as the screen says it @param {BandVar} v */
B.varName = v => { const n = Number(v.n) | 0; return v.kind === 'EDIT' ? (v.name || 'EDIT') : v.kind + (v.kind === 'UP' || v.kind === 'SHIFT' ? ' ' + n : v.kind === 'THIN' || v.kind === 'ORN' || v.kind === 'FILL' ? ' ' + Math.max(1, n) : ''); };
// the drums' variations (g.vars[3]): SHIFT n steps later, THIN to every nth beat, FILL the last n beats a snare and tom
// roll, REV backwards, EDIT their own lanes; a drum text is lanes (K S C H O T R B, each its steps: B.drumText's)
const DRUM_KINDS = ['SHIFT', 'THIN', 'FILL', 'REV', 'EDIT'];
B.DRUM_KINDS = DRUM_KINDS;
/** lanes from a drum text @param {string} text @returns {Record<string, string>} */
const lanesOfText = text => { const o = /** @type {Record<string, string>} */ ({}); for (const m of String(text || '').matchAll(/([KSCHOTRB])([.xX]+)/g)) o[m[1]] = m[2]; return o; };
B.lanesOf = lanesOfText;
/** a drum variation's text from the drums' @param {string} text @param {BandVar} v @param {number} N steps a bar @returns {string} */
B.varDrums = (text, v, N) => {
  const L = lanesOfText(text), n = v ? Number(v.n) | 0 : 0, out = /** @type {Record<string, string>} */ ({});
  if (!v) return lanesText(L);
  if (v.kind === 'EDIT') { const E = lanesOfText(v.text || ''); for (const k of LANES) if (E[k]) out[k] = (E[k] + '.'.repeat(N)).slice(0, N); return lanesText(out); }
  const beat = Math.max(1, N / 4);
  for (const k of Object.keys(L)) {
    const a = [...(L[k] + '.'.repeat(N)).slice(0, N)];
    if (v.kind === 'SHIFT') { const q = ((n % N) + N) % N; out[k] = a.slice(N - q).concat(a.slice(0, N - q)).join(''); }
    else if (v.kind === 'THIN') { const e = beat * Math.max(1, Math.min(4, n || 1)); out[k] = a.map((c, i) => i % e === 0 ? c : '.').join(''); }
    else if (v.kind === 'REV') out[k] = a.slice().reverse().join('');
    else if (v.kind === 'FILL') { const from = N - beat * Math.max(1, Math.min(4, n || 1)); out[k] = a.map((c, i) => i >= from && (k === 'H' || k === 'O') ? '.' : c).join(''); }
    else out[k] = a.join('');
  }
  if (v.kind === 'FILL') { const from = N - beat * Math.max(1, Math.min(4, n || 1)), s = [...(out.S || '.'.repeat(N))], t = [...(out.T || '.'.repeat(N))];
    for (let i = from; i < N; ++i) { if ((i - from) % 2 === 0) s[i] = i + 1 === N ? 'X' : 'x'; else t[i] = 'x'; }
    out.S = s.join(''); out.T = t.join(''); }
  return lanesText(out);
};
/** a drum text as the drummer reads it: a hit mask and an accent mask a step @param {string} t @param {number} N */
const drumMasks = (t, N) => {
  const th = B.parseTheme(t || 'K', N), hit = new Array(N).fill(0), acc = new Array(N).fill(0);
  if (th.drums) for (const k in th.lanes) th.lanes[k].forEach(h => { if (h.s < N) { hit[h.s] |= 1 << LANES.indexOf(k); if (h.acc) acc[h.s] |= 1 << LANES.indexOf(k); } });
  return { hit, acc };
};

// ---- THE LIBRARY (docs/STELLATE88.md 50): the factory's drum patterns (each once: the first genre that plays it names
// it, the others that share it listed) and its themes, three a genre (BASS, KEYS, LEAD), each a one-bar pattern ready for
// a track: a drum pattern's lanes on pads 0..7 (X an accent), a theme's degrees in the song's key and scale, each member
// in its register (bass from G1, keys from F3, lead from D4: the composer's, section 28). Cached by key and scale.
const LIB_ROLE = ['BASS', 'KEYS', 'LEAD'];
/** @param {number} s @param {number} n @param {number} l @param {number} v */
const libNote = (s, n, l, v) => ({ s, n, l, v, p: 100, c: 0, r: 1, o: 0 });
B.drumPattern = (lanes, name, bar) => {
  const th = /** @type {BandDrumTheme} */ (B.parseTheme(lanesText(lanes), bar)), notes = /** @type {ReturnType<typeof libNote>[]} */ ([]);
  LANES.split('').forEach((k, pad) => (th.lanes[k] || []).forEach(h => notes.push(libNote(h.s, pad, 1, h.acc ? 120 : 96))));
  notes.sort((a, b) => a.s - b.s || a.n - b.n);
  return { name: name || '', len: th.len, notes };
};
B.themePattern = (text, role, key, scale, name, bar) => {
  const th = /** @type {BandLineTheme} */ (B.parseTheme(text, bar)), sc = scale && scale.length ? scale : MODES.AEO, low = ST_LOW[clamp(role, 1, 3)];
  const tonic = low + mod((key | 0) - low, 12), len = sc.length, bars = /** @type {{ bars?: number }} */ (th).bars || 1;
  const notes = (th.notes || []).map(x => { const o = Math.floor(x.d / len); return libNote(x.s, clamp(tonic + 12 * o + sc[x.d - len * o], 0, 127), x.l, role === 1 ? 104 : 96); });
  return { name: name || '', len: th.len * bars, notes };
};
// (its feel, to browse by: IN 3 a genre in 3/4, 6/8, 9/8 or 12/8, SWUNG one that swings, STRAIGHT the rest; and its tempo: SLOW
// below 95 BPM, FAST above 125, MID between; its member's colour, trim and tone as the genre sets them)
/** @param {BandGenre} g */
const libFeel = g => ({ feel: ['34', '38', '68', '98', '128'].includes(g.meter) ? 'IN 3' : g.swing > 0 ? 'SWUNG' : 'STRAIGHT', tempo: g.bpm < 95 ? 'SLOW' : g.bpm > 125 ? 'FAST' : 'MID' });
/** @param {BandGenre} g @param {number} m */
const libLook = (g, m) => { const c = (g.colour || [])[m]; return { colour: Array.isArray(c) && typeof c[0] === 'string' ? c[0] : '', trim: (g.trim || [])[m] || 0, tone: (g.tone || [])[m] || 0 }; };
B.LIB_FEELS = ['STRAIGHT', 'SWUNG', 'IN 3', 'SLOW', 'MID', 'FAST'];
let LIB = /** @type {{ at: string, list: BandLibRec[] } | null} */ (null);
B.library = (key, scale) => {
  const at = (key | 0) + ':' + (scale || []).join(',') + ':' + GENRES.length;
  if (LIB && LIB.at === at) return LIB.list;
  const list = /** @type {BandLibRec[]} */ ([]), drums = /** @type {Map<string, BandLibRec>} */ (new Map());
  GENRES.forEach(({ name: called }) => {
    const g = /** @type {BandGenre} */ (BY.get(called)), txt = lanesText(g.drums);
    if (txt) {
      const signature = g.meter + ':' + txt, had = drums.get(signature);
      if (had) /** @type {string[]} */ (had.genres).push(g.name);
      else { const r = /** @type {BandLibRec} */ (Object.assign({ name: g.name + ' DRUMS', cat: 'DRUMS', kind: 'DRUMS', family: g.tradition || g.family, genre: g.name, genres: [g.name], text: txt, mode: 3, bpm: g.bpm, meter: g.meter, own: g.own ? 1 : 0 }, libFeel(g), libLook(g, 0), { pattern: B.drumPattern(g.drums, g.name + ' DRUMS', B.pulse(g.meter).steps) })); drums.set(signature, r); list.push(r); }
    }
    sketched(g).forEach((t, i) => { if (!t || i > 2 || !/[1-9a-i]/.test(t)) return; const name = g.name + ' ' + LIB_ROLE[i];
      list.push(Object.assign({ name, cat: LIB_ROLE[i], kind: LIB_ROLE[i], family: g.tradition || g.family, genre: g.name, genres: [g.name], text: t, mode: i ? 0 : 1, bpm: g.bpm, meter: g.meter, own: g.own ? 1 : 0 }, libFeel(g), libLook(g, i + 1), { pattern: B.themePattern(t, i + 1, key, scale, name, B.pulse(g.meter).steps) })); });
  });
  LIB = { at, list };
  return list;
};

// ======================================================================= sounds: each genre's instruments as presets
// The genre names an ENGINE:PRESET per member (Stellate's DRUM ANALOG FM6 PHYS VOICE WHEEL TRIO LOFI SAMPLE) and who
// sits in chairs 1..3; the guitarist's amp is the instrument. Every name the 516 genres use has a preset here.
B.SOUNDS = {
  'PHYS:PLUCK': 'Plucked string, synth', 'VOICE:VOX LEAD': 'Lead singer, sung', 'ANALOG:SOFT PAD': 'Soft saw pad', 'ANALOG:ENSEMBLE': 'String machine',
  'SAMPLE:PIANO': 'Grand piano, model', 'TRIO:FAT BASS': 'Fat saw bass', 'VOICE:CHOIR AAH': 'Soprano quartet, sung', 'ANALOG:ACID': 'Acid bass',
  'FM6:FLUTE': 'Flute, model', 'WHEEL:FULL ORGAN': 'Tonewheel organ, model', 'ANALOG:VIOLIN': 'Violin, model', 'FM6:TINE EP': 'Tine piano, model',
  'FM6:TRUMPET': 'Trumpet, model', 'FM6:SAX': 'Tenor sax, model', 'ANALOG:SQR BASS': 'Square bass', 'ANALOG:SUB BASS': 'Sub bass',
  'ANALOG:POLY SYNTH': 'Poly synth', 'FM6:BELL': 'FM bell', 'ANALOG:ACCORDION': 'Accordion, model', 'ANALOG:SAW LEAD': 'Saw lead',
  'VOICE:WHISPER': 'Baritone, sung', 'ANALOG:POLY BRASS': 'Poly brass', 'FM6:FM BASS': 'FM bass', 'ANALOG:LADDER BASS': 'Ladder bass',
  'ANALOG:CLARINET': 'Clarinet, model', 'VOICE:WOW BASS': 'Talking bass', 'FM6:BRASS': 'Brass, FM', 'ANALOG:PWM STR': 'Pulse-width strings',
  'WHEEL:JAZZ PERC': 'Tonewheel organ, model', 'ANALOG:WIND': 'Breath and sine', 'PHYS:HARP': 'Harp, model', 'TRIO:SYNC LEAD': 'Sync lead',
  'WHEEL:ROCK DRIVE': 'Tonewheel organ, model', 'FM6:PLUCK': 'FM pluck', 'LOFI:ARP 8BIT': 'Crushed arp pluck', 'ANALOG:CHORUS PAD': 'Chorus pad',
  'PHYS:BOWED METAL': 'Bowed metal, sampled', 'FM6:ORGAN': 'FM organ', 'ANALOG:PLUCK': 'Synth pluck', 'FM6:VIBES': 'Vibraphone, model',
  'PHYS:DRONE STRING': 'Swelling string drone', 'PHYS:BELL TREE': 'Bell tree, sampled', 'LOFI:PULSE LD': 'Pulse lead', 'WHEEL:GOSPEL': 'Tonewheel organ, model',
  'ANALOG:RAVE': 'Rave chord stab', 'ANALOG:BRASS': 'Synth brass, sampled', 'FM6:PAD': 'FM pad', 'LOFI:WAVE BASS': 'Digital wave bass',
  'TRIO:RING BELL': 'Ring-mod bell', 'PHYS:MARIMBA': 'Marimba, model',
};
// who sits in the chair, where that names an instrument (the chair names a generic job: the sound decides)
B.WHO = {
  UPRIGHT: 'Upright bass, model', STRINGS: 'String section, sampled', PIANO: 'Grand piano, model', TINES: 'Tine piano, model', 'E.PIANO': 'FM piano, sampled',
  FLUTE: 'Flute, model', SAX: 'Tenor sax, model', TRUMPET: 'Trumpet, model', TRUMPETS: 'Brass section, model', HORNS: 'Brass section, model', BRASS: 'Brass section, model',
  CHOIR: 'Soprano quartet, sung', SITAR: 'Sitar, model', FIDDLE: 'Violin, model', VIOLIN: 'Violin, model', VIOLA: 'Viola, model', CELLO: 'Cello, model',
  CLARINET: 'Clarinet, model', HARP: 'Harp, model', HARPSI: 'Harpsichord, model', HARPSICH: 'Harpsichord, model', RECORDER: 'Recorder, model',
  HARMONIUM: 'Harmonium, model', TUBA: 'Tuba, model', SHAKU: 'Shakuhachi, model', BANJO: 'Banjo, model', VIBES: 'Vibraphone, model', KOTO: 'Koto, model',
  SHAMISEN: 'Shamisen, sampled', OBOE: 'Oboe, model', COR: 'French horn, model', PANPIPE: 'Pan pipes, model', PANS: 'Steel pan, model', SQUEEZE: 'Accordion, model',
  BANDO: 'Bandoneon, model', 'ACID': 'Acid bass', 'BOOM': 'Boom sub bass', SUB: 'Sub bass', BARITONE: 'Baritone sax, model', BASSES: 'Double bass, model',
  OUD: 'Oud, model', LUTE: 'Lute, synth', VIHUELA: 'Nylon guitar, model', ERHU: 'Erhu, model', SHENAI: 'Shehnai, sampled', DULCIMER: 'Dulcimer, model',
  MELODICA: 'Melodica, model', WHISTLE: 'Tin whistle, model', GLASS: 'Glass harmonica', SARON: 'Saron, model', BONANG: 'Kenong, model',
  'LOG DRUM': 'Log drum, sampled', GONG: 'Gong, sampled', BELLS: 'Tubular bells, model', TANPURA: 'Tanpura, synth', DRONE: 'Swelling string drone',
  REEDS: 'Clarinet, model', CANTE: 'Lead singer, sung', MC: 'Robot, spoken', POLY: 'Poly synth', ARP: 'Crushed arp pluck', SQUARE: 'Square lead',
  'LEAD GTR': 'Gliding lead guitar', TRIANGLE: 'Bell tree, sampled', VOX: 'Lead singer, sung', CHORDS: null, MELODY: null, LEAD: null, LEFT: null,
};
B.AMPS = { CLEAN: 'Electric guitar, model', CRUNCH: 'Crunch guitar, sampled', DRIVE: 'Driven guitar, sampled', FUZZ: 'Fuzz guitar, sampled', JAZZ: 'Electric guitar, model',
  NYLON: 'Nylon guitar, model', WAH: 'Wah guitar, sampled', WASH: 'Guitar wall' };
// where the STELLATE 88 has no such instrument, the nearest it can make (the test lists these)
B.APPROX = { OUD: 'PLUCK model + mandolin sample', LUTE: 'PLUCK model + nylon guitar', ERHU: 'bowed PLUCK model + STRINGS table, glide',
  TANPURA: 'two long-decay PLUCK strings', SARON: 'FM bell + balafon (GAMELAN)', BONANG: 'FM bell + balafon (GAMELAN)', GLASS: 'wine glass sample',
  PANS: 'sampled steel drums', MC: 'robot formant voice', TRIANGLE: 'bell tree sample', MELODICA: 'harmonica sample + REED table',
  HARMONIUM: 'reed organ sample + ACCORDION table', 'PHYS:BELL TREE': 'bell tree + wind chimes samples', 'PHYS:DRONE STRING': 'bowed PLUCK + STRINGS table',
  'VOICE:WOW BASS': 'formant bass voice, vowel LFO', 'TRIO:RING BELL': 'RING algorithm sines', 'WHEEL:*': 'drawbar table + organ samples',
  CHANT: 'formant choir: basses on the final, a fifths drone, a cantor' };
B.KITS = { STD: 'Standard kit, sampled', TIGHT: 'Club kit', DEEP: 'Boom kit', '80': 'Twelve-bit kit, sampled', '10': 'Electro kit', PERC: 'Hand drum kit, sampled' };
// chant: the voices are the band, modal, no drummer, a Latin text
// chant: the voices are the band; no drummer. Plain (one line), organum (a parallel voice below), or over an ison (a drone)
// what a genre says of it (its script's `chant`: how the voices stand, the plan it is sung to and its words), or null
/** @param {BandGenreRef | string | null | undefined} x @returns {BandChant | null} */
const chantOf = x => { const g = /** @type {any} */ (typeof x === 'string' ? BY.get(x) : x); return g ? g.chant?.kind ? g.chant : BY.get(g.as || (g.sounds ? '' : g.name))?.chant || null : null; };
B.isChant = x => !!chantOf(x);
B.chantKind = x => chantOf(x)?.kind || null;
B.MACHINE_KITS = ['Boom kit', 'Club kit', 'Twelve-bit kit, sampled', 'Electro kit', 'Electronic kit, sampled', 'Rhythm box kit', 'Boom kit, sampled'];
// MODELLED: a recording or an older synthesis of an instrument, and the model of that instrument. A genre plays the model
// wherever there is one (tests/genre-models.test.mjs reads every genre). What is not here has no model yet: a string section, a slapped
// bass, a guitar through an amp, a shamisen. A genre of your own may still name a recording.
/** @type {Record<string, string>} */
B.MODELLED = { 'Grand piano, sampled': 'Grand piano, model', 'Layered grand, sampled': 'Grand piano, model', 'Felt piano, sampled': 'Grand piano, model', 'Upright piano, sampled': 'Upright piano, model',
  'Honky-tonk piano': 'Upright piano, model', 'Tine piano, FM': 'Tine piano, model', 'Tine piano, sampled': 'Tine piano, model', 'Clav, sampled': 'Clav, model',
  'Harpsichord, sampled': 'Harpsichord, model', 'Accordion, sampled': 'Accordion, model', 'Harmonium, sampled': 'Harmonium, model', 'Melodica, sampled': 'Melodica, model',
  'Jazz organ, synth': 'Tonewheel organ, model', 'Gospel organ, sampled': 'Tonewheel organ, model', 'Rock organ, sampled': 'Tonewheel organ, model', 'Church organ, sampled': 'Pipe organ, model',
  'Nylon guitar, sampled': 'Nylon guitar, model', 'Ringing nylon guitar': 'Nylon guitar, model', 'Steel guitar, sampled': 'Steel guitar, model', 'Clean guitar, sampled': 'Electric guitar, model',
  'Jazz guitar, sampled': 'Electric guitar, model', 'Sitar, sampled': 'Sitar, model', 'Banjo, sampled': 'Banjo, model', 'Mandolin, sampled': 'Mandolin, model',
  'Oud, sampled': 'Oud, model', 'Harp, sampled': 'Harp, model', 'Koto, sampled': 'Koto, model', 'Dulcimer, sampled': 'Dulcimer, model',
  'Upright bass, sampled': 'Upright bass, model', 'Finger bass, sampled': 'Finger bass, model', 'Picked bass, sampled': 'Picked bass, model', 'Violin, sampled': 'Violin, model',
  'Fiddle, sampled': 'Violin, model', 'Cello, sampled': 'Cello, model', 'Low cello, sampled': 'Double bass, model', 'Trumpet, sampled': 'Trumpet, model',
  'Muted trumpet, sampled': 'Muted trumpet, model', 'Trombone, sampled': 'Trombone, model', 'French horn, sampled': 'French horn, model', 'Tuba, sampled': 'Tuba, model',
  'Brass section, sampled': 'Brass section, model', 'Flute, sampled': 'Flute, model', 'Recorder, sampled': 'Recorder, model', 'Pan flute, sampled': 'Pan pipes, model',
  'Shakuhachi, sampled': 'Shakuhachi, model', 'Clarinet, sampled': 'Clarinet, model', 'Oboe, sampled': 'Oboe, model', 'Alto sax, sampled': 'Alto sax, model',
  'Scooped alto, sampled': 'Alto sax, model', 'Tenor sax, sampled': 'Tenor sax, model', 'Scooped tenor, sampled': 'Tenor sax, model', 'Baritone sax, sampled': 'Baritone sax, model',
  'Vibraphone, FM': 'Vibraphone, model', 'Marimba, sampled': 'Marimba, model', 'Tubular bells, sampled': 'Tubular bells, model', 'Music box, sampled': 'Music box, model',
  'Kalimba, sampled': 'Kalimba, model', 'Steel pans, sampled': 'Steel pan, model', 'Tin whistle, sampled': 'Tin whistle, model', 'Erhu, synth': 'Erhu, model' };
// the kit a genre names; one that names none has hand drums where its drummer has them, else a plain kit
/** whether a kit's pads are a drum set's: the second a snare. A drummer's fills, crashes and bridges are written for those,
 * by pad: on a tabla, a gamelan or a washboard the same pads are other strokes @param {BandGenre} g */
B.drumSet = g => { const k = named(PRESETS.kits, B.kitFor(g)); return !k || /SNARE/.test(k.kit[1]?.name || 'SNARE'); };
/** on such a kit, the pads a dial may add to the genre's own strokes: the low one a foot stamps, and claps and a bell where
 * the kit has them where a drum set does @param {BandGenre} g */
const strokesOf = g => {
  const kit = named(PRESETS.kits, B.kitFor(g))?.kit;
  return B.drumSet(g) ? null : [0, ...(/CLAP/.test(kit?.[2]?.name || '') ? [2] : []), ...(/BELL|AGOGO/.test(kit?.[7]?.name || '') ? [7] : [])];
};
B.kitFor = g => (g.sounds?.[0]?.startsWith('KIT:') ? g.sounds[0].slice(4) : g.kit === 'PERC' || g.sounds?.[0] === 'DRUM:PERC KIT' ? 'Hand drum kit, sampled' : 'Standard kit, sampled');
// a chair's sound: the one the genre names (PATCH:), else what its player and its older sound words stand for
/** @param {BandGenre} g @param {number} m */
const patchOf = (g, m) => m > 0 && g.sounds[m]?.startsWith('PATCH:') ? g.sounds[m].slice(6) : '';
B.soundFor = (g, member) => patchOf(g, member) || baseSound(g, member);
/** @param {BandGenre} g @param {number} member @returns {string} */
function baseSound(g, member) {
  if (member === 0) return B.kitFor(g);
  if (B.isChant(g)) return String(g.sounds[member] || '').startsWith('PATCH:') ? String(g.sounds[member]).slice(6) : ['', B.chantKind(g) === 'organum' ? 'Organum pair, sung' : 'Low chant, sung', 'Schola, sung', 'Cantor, sung'][member];
  const who = (g.who || [])[member - 1], snd = g.sounds[member] || '';
  if (member === 2 && g.amp && g.amp !== 'NONE' && B.AMPS[g.amp]) return B.AMPS[g.amp];
  // LEADGTR (the lead is a guitar) unless the chair names its instrument: TAQSIM's OUD, RAGA's SITAR, GUQIN's KOTO,
  // BLUEGRASS's BANJO and ESTAMPIE's DULCIMER were played on a distorted LEAD GUITAR ("the oud sounds like an angry cat")
  if (member === 3 && (g.flags || []).includes('LEADGTR') && !(who && B.WHO[who] && who !== 'LEAD GTR')) return g.amp === 'NYLON' ? 'Nylon guitar, model' : g.flags.includes('TREM') ? 'Tremolo guitar, sampled' : 'Gliding lead guitar';
  if (who && B.WHO[who]) return B.WHO[who];
  if (snd === 'PHYS:PLUCK') return member === 1 ? (who === 'BASS' ? 'Finger bass, model' : 'Upright bass, model') : who === 'GUITAR' ? 'Steel guitar, model' : 'Plucked string, synth';
  if (who === 'SINGER' && snd.startsWith('VOICE:')) return snd === 'VOICE:CHOIR AAH' ? 'Soprano quartet, sung' : 'Lead singer, sung';
  return B.SOUNDS[snd] || (member === 1 ? 'Fat saw bass' : member === 2 ? 'Soft saw pad' : 'Saw lead');
}
// what the singers sing: a text per kind of genre (a word a note)
B.lyricFor = (g, member) => {
  const n = kindName(g), v = B.vocalStyleFor(g);
  if (v && v.delivery === 'RAP' && member === 3) return 'check it out now we on the beat tonight rock the mic and say what we got';
  if (B.isChant(g)) return member === 3 ? 'kyrie eleison christe eleison kyrie eleison agnus dei' : 'ah men ah men';
  if (/GOSPEL|SPIRITUAL|JUBILEE|SACRED|HYMN/.test(n)) return 'glory glory hallelujah lift me higher home';
  if (/CHORALE|REQUIEM|ORATORIO|MOTET|POLYCHORAL|BAROQUE|CONTINUO/.test(n)) return 'gloria in excelsis deo et in terra pax';
  if (/BLUES|HOLLER/.test(n)) return 'woke up this morning rain on my door';
  if (/HOUSE|DISCO|GARAGE/.test(n)) return 'feel the music move your body all night';
  if (/TECHNO|ELECTRO|SYNTH|ROBOT/.test(n)) return 'we are the machine we are the sound';
  if (/REGGAE|DUB|SKA/.test(n)) return 'one love one heart come together';
  if (/PUNK|METAL|ROCK|GRUNGE/.test(n)) return 'no no no we go we go';
  if (/AMBIENT|DRONE|NEW AGE/.test(n)) return 'ooh ah ooh ah';
  return member === 3 ? 'listen to the river in the night' : 'ooh ah ooh ah';
};

// ======================================================================= casting (docs/STELLATE88.md 27)
// Who plays and sings each genre, an overlay on Stellate's genre data (ui/cast.json; genres.json is not touched): a
// vocal style per genre (the singer's voice type, register, colour, vibrato, breath, choir and harmony, and named
// targets for the singing voice's controls of section 21), and instrument and kit rules that go before the composer's
// own. B.setCast(doc) sets it; in node it loads itself from beside this file, in a browser B.ready fetches it.
let CAST = /** @type {BandCast | null} */ (null);
// a genre's style tag (cast.json styles: what kind of music it is); without the overlay, Stellate's family
B.tagOf = g => (g && /** @type {{ tag?: string }} */ (g).tag) || (g && g.family) || '';
// a genre's coarse production style (cast.json: the genre's own where its records sound unlike its tag's, else the tag's);
// null without the overlay
B.productionStyleOf = g => (g && (g.style || (CAST?.productionStyle || {})[B.tagOf(g)])) || null;
// what the producer's patterns read: the genre's name and its kind (never the family's lineage)
/** @param {BandGenreRef} g */
function kindName(g) { return idiom(g) + ' ' + B.tagOf(g); }
B.setCast = doc => { CAST = doc || null; mergeGenres(); return !!CAST; };
B.cast = () => CAST;
// the genre's vocal style: { style, about, range, op, solo, backing, legacy, speech, patch, sing } (null: no overlay)
// (a woman's part by name: these presets are THE SINGER)
const HER_SOUND = /^(Mezzo-soprano|Contralto|Soprano), sung$/;
// The cast file groups leads by register. A named solo keeps the singer in its patch.
/** @param {BandGenreRef} g @param {any} v @param {string} snd its sound: a second voice has its own @returns {'' | 'man' | 'woman'} */
function singerFor(g, v, snd) {
  if (/^(Tenor|Baritone|Bass), sung$/.test(snd)) return 'man';
  const type = v.op?.voiceType ?? 1, [low, high] = v.range || [48, 69];
  const says = (/** @type {any} */ (g).flags || []), named = HER_SOUND.test(snd);
  if (named && snd !== B.soundFor(/** @type {any} */ (g), 3)) return 'woman'; // (whoever sings the lead, and however)
  if (type === 4) return '';
  if (says.includes('HIS')) return 'man';   // (a genre that says so, or whose lead is by name a woman's)
  if (says.includes('HERS') || named) return 'woman';
  const his = Math.min(high, 64) - Math.max(low, 38) + 1;   // (as M.isHis has it: half his range or more)
  return [0, 1, 5].includes(type) && his * 2 >= high - low + 1 ? 'man' : 'woman';
}
B.vocalStyleFor = (g, snd) => {
  if (!CAST || !CAST.voices || !g) return null;
  const name = g.voice && CAST.voices[g.voice] ? g.voice : B.isChant(g) ? 'CHANT' : (CAST.singerStyles || {})[B.tagOf(g)] || 'LEAD';
  const v = CAST.voices[name] || CAST.voices.LEAD;
  if (!v) return null;
  return Object.assign({ style: CAST.voices[name] ? name : 'LEAD', by: singerFor(g, v, snd || B.soundFor(/** @type {any} */ (g), 3)) }, clone(v));
};
// the sounds a style casts: a solo singer (Lead singer, sung) or a choir; a whisper, a robot, a vocoder or a formant bass is
// the genre's own choice of instrument and stays as it is
const CAST_SOLO = /^(Lead singer|Soprano|Mezzo-soprano|Contralto|Tenor|Baritone|Bass|Cantor), sung$/, CAST_CHOIR = /^(Tenor duet|Alto trio|Soprano quartet|Wide choir|Fifths choir|Bass choir|Chorus|Chorus of (?:men|women)), sung$/;
/** @param {string | null | undefined} snd */
const castable = snd => CAST_SOLO.test(snd || '') || CAST_CHOIR.test(snd || '');
B.singsWords = castable;
// where the genre's lead sings, its line in the singer's register (else the instrument's own range)
/** @param {BandGenre} g @param {number} m @returns {number[]} */
B.castRange = (g, m) => { if (g.extra) return extraRange(g, m); const o = 12 * (g.octaves?.[m] || 0), r = registerOf(g, m); return o ? r.map(n => clamp(n + o, 0, 127)) : r; };   // (an octave up or down, where the genre says so)
/** Is this one of the arrangements written in a low key? @param {BandGenre} g @param {string} snd */
const lowArrangement = (g, snd) => /^(Bass choir|Fifths choir|Low chant|Schola|Organum pair|Cantor|Chorus of men), sung$/.test(snd) || (snd === 'Lead singer, sung' && B.vocalStyleFor(g, snd)?.by === 'man');
/** does an instrument reach more of a seat's notes with them moved by an octave or two? @param {string} snd @param {number} m @param {number} by */
function betterWith(snd, m, by) {
  const [from = 0, to = 127] = RANGE[m] || [], [low = from, high = to] = B.RANGES[snd] || B.REACH[snd] || [];
  const shared = (/** @type {number} */ up) => Math.min(high, to + up) - Math.max(low, from + up);
  return shared(by) > shared(0);
}
/** A genre as it is while the man is good in a few only (cast.json, `him`): elsewhere an instrument that suits the style has his
 * part, or a woman, and no group of men sings. @param {BandGenre | undefined} g @returns {BandGenre | undefined} */
function withoutHim(g) {
  const him = CAST?.him;
  if (!CAST || !him || !g?.sounds || !B.isFactoryGenre(g.name)) return g;   // (a genre of one's own is cast as it was written)
  const voices = CAST.voices || {}, style = voices[g.voice || ''] ? /** @type {string} */ (g.voice) : (CAST.singerStyles || {})[B.tagOf(g)] || 'LEAD', named = him.genres[g.name], usual = him.instead[style];
  const [lead, player, own] = named || usual || him.instead.LEAD, seat = own || usual?.[2] || him.seat, leads = him.leads.includes(g.name), hers = g.chant || him.hers.includes(g.name);
  const isHe = (/** @type {string} */ snd) => /^(Lead singer|Cantor), sung$/.test(snd) && (snd.startsWith('Cantor') || singerFor(g, voices[style] || voices.LEAD, snd) === 'man');
  /** what a seat has instead of men @param {string} snd @param {boolean} first the one who leads */
  const instead = (snd, first) => {
    if (him.groups.includes(g.name)) return snd;
    if (isHe(snd)) return first ? leads ? snd : hers ? 'Contralto, sung' : lead : hers ? 'Contralto, sung' : seat;
    return him.sounds[snd] || (/^(Tenor duet|Chorus of men), sung$/.test(snd) ? hers ? him.seat : seat : snd);
  };
  // (a copy of what is changed below, and no more: there are hundreds of genres, and a whole copy of each was as much again)
  const part = (/** @type {any} */ x) => Array.isArray(x) ? x.slice() : x && { ...x };
  const out = { ...g, sounds: part(g.sounds) };
  if (g.choose) out.choose = { ...g.choose, ...(g.choose.sounds && { sounds: part(g.choose.sounds) }) };
  if (g.extras) out.extras = g.extras.map(x => ({ ...x }));
  if (hers && isHe(B.soundFor(g, 3))) out.flags = [...(g.flags || []).filter(f => f !== 'HIS'), 'HERS'];
  for (const m of [1, 2, 3]) {
    const was = B.soundFor(g, m), now = instead(was, m === 3);
    if (now === was) continue;
    out.sounds[m] = 'PATCH:' + now;
    // (a singer's octave goes with the singer, unless the instrument reaches more of the seat's notes with it)
    if (g.octaves?.[m] && !/, sung$/.test(now) && !betterWith(now, m, 12 * g.octaves[m])) { out.octaves = { ...out.octaves }; delete out.octaves[m]; }
    if (m === 3 && !hers) { out.who = [...(g.who || ['', '', ''])]; out.who[2] = player; out.flags = (g.flags || []).filter(f => f !== 'HARM'); }
    if (out.choose?.sounds?.[m]) delete out.choose.sounds[m];
  }
  for (const x of out.extras || []) if (x.sound) x.sound = instead(x.sound, false);
  return out;
}
const HIS_MIDDLE = 48;   // C3: no more than half of what he sings is over it
/** the note half of a tune's time is under, each held until the next, for a bar at the most @param {BandNote[][]} bars @param {number} N */
const middleOf = (bars, N) => {
  const all = bars.flatMap((l, b) => (l || []).map(x => ({ n: x.n, at: b * N + x.s, l: 0 }))).sort((a, b) => a.at - b.at);
  all.forEach((x, i) => { x.l = Math.min(N, (all[i + 1]?.at ?? x.at + N) - x.at); });
  let left = all.reduce((sum, x) => sum + x.l, 0) / 2;
  return all.sort((a, b) => a.n - b.n).find(x => (left -= x.l) <= 0)?.n ?? 0;
};
/** A man's part kept where his voice is open, D2 to G3, when a key change or a section in another key has carried it out:
 * all of it an octave down (or up) if that serves it best, or else a section, or a phrase, or a note. No wide leaps either.
 * @param {BandNote[][]} bars @param {BandSection[]} secs @param {number} N a bar's steps @returns {void} */
function keepLow(bars, secs, N) {
  const LOW = 38, HIGH = 55, all = bars.flatMap((l, b) => (l || []).map(x => ({ x, at: b * N + x.s }))).sort((p, q) => p.at - q.at);
  const out = (/** @type {number} */ n) => Math.max(0, n - HIGH) + Math.max(0, LOW - n);
  const settle = (/** @type {typeof all} */ part) => {
    const cost = (/** @type {number} */ by) => part.reduce((sum, { x }) => sum + out(x.n + by) * x.l, 0), was = cost(0);
    if (!was) return;
    const by = [-12, 12, -24, 24].reduce((a, b) => cost(b) < cost(a) ? b : a, 0);
    if (by) for (const { x } of part) x.n += by;
  };
  settle(all);
  for (const s of secs) settle(all.filter(p => p.at >= s.start * N && p.at < (s.start + s.bars) * N));
  let phrase = /** @type {typeof all} */ ([]), end = 0;
  for (const p of all) { if (p.at - end >= 2) { settle(phrase); phrase = []; } phrase.push(p); end = Math.max(end, p.at + p.x.l); }
  settle(phrase);
  for (const p of all) settle([p]);
  // (no step wider than a fifth, where an octave mends it)
  all.forEach((p, i) => {
    const far = i && p.at - all[i - 1].at <= all[i - 1].x.l + 2 ? p.x.n - all[i - 1].x.n : 0, other = p.x.n - 12 * Math.sign(far);
    if (Math.abs(far) > 7 && Math.abs(far) !== 12 && other >= LOW && other <= HIGH) p.x.n = other;
  });
}
/** Where a style asks for slides (its dial at half or more, as dhrupad's is), the man slides from a held note to one near it:
 * he holds, moves slowly, and holds (SingerPlan.cpp, straight). Quick notes are left as they are
 * @param {BandNote[][]} bars @param {number} N a bar's steps @param {number} held how many steps is a held note @returns {void} */
function slidForHim(bars, N, held) {
  const all = bars.flatMap((l, b) => (l || []).map(x => ({ x, at: b * N + x.s }))).sort((p, q) => p.at - q.at);
  all.forEach((p, i) => {
    const was = all[i - 1], far = was ? Math.abs(p.x.n - was.x.n) : 0;
    if (far && far < 5 && was.x.l >= held && p.x.l >= held && p.at - was.at <= was.x.l + 0.5) p.x.g = 1;
  });
}
// instruments with one note at a time
const ONE_NOTE = /^(?:.*trumpet|Cornett?|Flugelhorn|French horn|Trombone|Tuba|.*sax|.*clarinet|Oboe|.*[Bb]assoon|Flute|Piccolo|Recorder|Tin whistle|Quena|Ney|Kaval|Shakuhachi|Tumbi|Erhu)\b/i;
/** a bar's notes for a player who has one at a time: the top one, or the lowest on a low horn. TRUMPETS, HORNS and REEDS are
 * several players, and share a chord @param {BandNote[][]} bars @param {string} sound @param {string} name @returns {BandNote[][]} */
function oneAtATime(bars, sound, name) {
  if (!ONE_NOTE.test(sound) || /S$/i.test(name)) return bars;
  const low = /^(?:Tuba|Trombone|Baritone|Bass|Contrabass)/.test(sound);
  return bars.map(l => l.filter((x, i) => !l.some((y, k) => y.s === x.s && (y.n === x.n ? k < i : low === y.n < x.n))));
}
// An extra player stays inside the instrument, in the part of it that suits the seat: low for a drone, high for a voice.
// The seat's octave moves that window, and never takes the instrument past its own notes. Where window and instrument
// hardly meet, the end of the instrument that is nearer. A sound with no range of its own goes where the seat is.
const ROOM = [0, 14, 19, 19];   // (the least a seat needs: a drone a ninth, a tune an octave and a half)
/** @param {BandGenre} g @param {number} m @returns {number[]} */
function extraRange(g, m) {
  const snd = B.soundFor(g, m), by = 12 * (g.octaves?.[m] || 0), seat = RANGE[m].map(n => clamp(n + by, 0, 127));
  const own = lowArrangement(g, snd) ? [38, 58] : B.RANGES[snd] || B.REACH[snd];
  if (!own) return seat;
  if (B.SIZES.has(snd)) return own.map(n => n + by);
  const lo = Math.max(own[0], seat[0]), hi = Math.min(own[1], seat[1]), room = Math.min(ROOM[m], own[1] - own[0]);
  if (hi - lo >= room) return [lo, hi];
  return seat[0] + seat[1] < own[0] + own[1] ? [own[0], own[0] + room] : [own[1] - room, own[1]];
}
const registerOf = (/** @type {BandGenre} */ g, /** @type {number} */ m) => {
  const snd = B.soundFor(g, m), own = B.rangeFor(snd, m);
  if (m !== 3 || !castable(snd) || /^(Soprano|Mezzo-soprano|Contralto|Tenor|Baritone|Bass), sung$/.test(snd)) return own;
  const v = B.vocalStyleFor(g);
  if (!v || v.keep) return own;
  const r = CAST_CHOIR.test(snd) ? (v.backing && v.backing.range) || null : v.range;
  if (r && singsHimself(g)) { const by = g.down ?? toHim(g, r).down; return [Math.max(r[0], RANGE[3][0]) - by, r[1] - by]; }
  return r ? r.slice() : own;
};
/** How far a tune comes down to the man, and the key that puts the song in. His voice is open from D2 to about F3, and squeezed
 * higher (docs/SINGER.md, "The man"). So the song is taken to him as a band takes one to its singer: the same tune, all of
 * it lower, with its middle a little under C3, and the key moved as little as that allows.
 * @param {BandGenre} g @param {number[]} r where the style's tunes lie @param {boolean} [kept] the key was asked for, and stays
 * @returns {{ down: number, key: number }} */
const toHim = (g, r, kept) => {
  const over = (Math.max(r[0], RANGE[3][0]) + r[1]) / 2 - 47;
  if (kept) return { down: 12 * Math.round((over + 2) / 12), key: g.key };
  const down = [0, 1, 2, 3, 4].map(n => Math.ceil(over) + n), far = (/** @type {number} */ n) => Math.abs(mod(n + 6, 12) - 6);
  const least = down.reduce((a, b) => far(b) < far(a) ? b : a);
  return { down: least, key: mod(g.key - least, 12) };
};
// the singing voice's controls the engine has (section 21: model.js M.SING_DEFAULTS), [] before they land
const singKeys = () => { const M = (typeof window !== 'undefined' && window.S88) || S88; return M && M.SING_DEFAULTS ? Object.keys(M.SING_DEFAULTS) : []; };
// a style onto a patch's VOICE operators: member 3 the singer (solo or a choir), member 2 a choir behind it
/** @param {Patch | null | undefined} P @param {BandVocalStyle | null} v @param {number} m @param {string | undefined} snd */
function castVoice(P, v, m, snd) {
  if (!P || !v || v.keep) return false;
  const vops = (P.ops || []).filter(o => o && o.type === 'VOICE');
  if (!vops.length) return false;
  // (SUNG may be THE SINGER now, a woman or a man, who sings what one person sang, an alto alone too. A choir keeps the old voice)
  const M = (typeof window !== 'undefined' && window.S88) || S88, group = CAST_CHOIR.test(snd || '') || vops[0].choir > 1;
  const given = m === 3 && !!v.by && !group && !!M?.sungIsNew?.();
  // (a group of THE SINGERs is who its sound says; the style only says how they phrase)
  if (!given && vops.every(o => o.engine === 6)) {
    for (const o of vops) o.phraseAs = B.phrasingOf(/** @type {string} */ (v.style));
    return true;
  }
  const keys = singKeys(), lead = m === 3, choir = group && !given;
  vops.forEach(o => {
    // (the alto and the soprano are THE SINGER, who has learned no speech and no growl: those are SUNG's)
    if (lead && !given && HER_SOUND.test(snd || '')) Object.assign(o, M?.SING_DEFAULTS);
    const op = Object.assign({}, v.op || {});
    if (!lead) delete op.voiceType; // (a choir behind the singer keeps its own voices unless the style says)
    Object.assign(o, op, lead && !choir ? v.solo || {} : v.backing ? (({ range, ...b }) => b)(v.backing) : {});
    if (!keys.length && lead && !choir && v.legacy) Object.assign(o, v.legacy);
    if (o.engine === 6 && 'style' in v) o.phraseAs = B.phrasingOf(/** @type {string} */ (v.style));
    if (keys.length && v.sing) for (const k of Object.keys(v.sing)) if (keys.includes(k)) o[k] = v.sing[k];
  });
  if (v.speech) P.speech = Object.assign({ rate: 100, size: 100, vib: 30, glide: 35 }, P.speech || {}, lead ? v.speech : { vib: v.speech.vib == null ? (P.speech || {}).vib : v.speech.vib });
  if (lead && v.patch) Object.assign(P, v.patch);
  if (given && M?.castSinger) {
    const named = (M.SINGERS || []).findIndex(x => snd === x.name + ', sung');
    M.castSinger(P, B.phrasingOf(/** @type {string} */ (v.style)), named >= 0 ? named : v.by === 'man' ? 4 : 0);
  }
  return true;
}
B.castVoice = castVoice;
/** whether the lead is the man of THE SINGERs, who slides and leans as he sings, and needs none of it written @param {BandGenre} g */
const singsHimself = g => {
  const snd = B.soundFor(g, 3), M = (typeof window !== 'undefined' && window.S88) || S88;
  return /^(Lead singer|Cantor), sung$/.test(snd) && B.vocalStyleFor(g, snd)?.by === 'man' && !!M?.sungIsNew?.();
};
// THE SINGER's phrasing (docs/SINGER.md, How singers phrase): a vocal style's, as its place in PHRASINGS (the engine's order)
B.PHRASINGS = ['SONG', 'FOLK', 'PATTER', 'POPULAR'];
B.phrasingOf = voice => { const at = B.PHRASINGS.indexOf((CAST && CAST.phrasing && CAST.phrasing[voice || '']) || ''); return at < 0 ? 1 : at; };
// the member's cast on its track (after the producer: the style's vibrato and breath are the singer's own)
/** @param {BandSong} song @param {number} t @param {number} m @param {BandGenre} g @param {BandGx} gx */
function castTrack(song, t, m, g, gx) {
  const tr = song.tracks[t];
  if (!m || gx.chant || !tr || !tr.patch || !castable(tr.sound)) return;
  const style = B.vocalStyleFor(g, tr.sound), her = m !== 3 && HER_SOUND.test(tr.sound || '') && tr.patch.ops?.find(o => o.type === 'VOICE');
  if (her) her.phraseAs = B.phrasingOf(style?.style);       // (a second voice phrases as the first does)
  if (m !== 3 && !(m === 2 && CAST_CHOIR.test(/** @type {string} */ (tr.sound)))) return;   // (castable: a sound)
  castVoice(tr.patch, style, m, tr.sound);
}
// the guitarist's amp follows the guitar the cast hands them (the amp drives the playing: power chords, CHUGS and PICKS,
// the amp's chain, a strum): a distorted guitar cast where Stellate had a pluck plays as a distorted guitar
/** @type {Record<string, string>} */
const AMP_OF = { 'Clean guitar, sampled': 'CLEAN', 'Crunch guitar, sampled': 'CRUNCH', 'Driven guitar, sampled': 'DRIVE', 'Fuzz guitar, sampled': 'FUZZ', 'Jazz guitar, sampled': 'JAZZ',
  'Nylon guitar, sampled': 'NYLON', 'Ringing nylon guitar': 'NYLON', 'Nylon guitar, model': 'NYLON', 'Wah guitar, sampled': 'WAH', 'Guitar wall': 'WASH' };
B.castAmp = g => {
  const own = g.amp && g.amp !== 'NONE' ? g.amp : null;
  if (!CAST && !patchOf(g, 2)) return own;
  const snd = B.soundFor(g, 2);
  return AMP_OF[snd] || (own && snd === B.AMPS[own] ? own : snd === 'Electric guitar, model' ? 'CLEAN' : null); // (one model, clean or jazz as the genre says)
};
// a rock kit's clap pad becomes a crash, struck on each section's downbeat (cast.json crash): the sample, or null
B.crashOf = g => {
  const c = CAST && CAST.crash;
  if (!c || B.isChant(g) || (g.flags || []).includes('NOKIT') || /x/i.test((g.drums || {}).C || '')) return null;
  return (c.styles || []).includes(B.tagOf(g)) ? (c.kits || {})[B.kitFor(g)] || null : null;
};
/** @param {BandTrack} tr @param {BandGenre} g */
function castKit(tr, g) {
  const smp = B.crashOf(g), kit = tr.kit;
  if (!smp || kit?.[2]?.ops?.[0]?.type !== 'SAMPLE') return;
  const p = clone(kit[2]), ride = kit[7] || kit[2];
  if (!p.ops) return;
  p.name = 'CRASH'; p.ops[0].sample = smp; p.ops[0].env = { a: 0, d: 2500, s: 0, r: 2500 };
  if (ride.gain != null) p.gain = Math.round((ride.gain - 1) * 100) / 100;
  if (ride.level != null) p.level = ride.level;
  kit[2] = p;
}
// how the cast plays what the composer wrote: a rapper's line spoken on the rhythm (little pitch movement, a chord tone
// near a reciting note, the long notes cut into syllables), and a crash on each section's downbeat of a rock kit
/** @param {BandNote[][][]} bars @param {BandForm} form @param {BandHarm[]} H @param {BandSongCtx} K */
function castPlaying(bars, form, H, K) {
  const BN = K.BN;
  form.secs.forEach((s, si) => {
    const g = s.gx.g;
    if (si > 0 && s.role !== 'BREAK' && B.crashOf(g) && !s.gx.flags.has('CYCLE') && B.drumSet(g)) {
      const d = bars[0][s.start];
      if (d && d.length && !d.some(x => x.s === 0 && x.n === 2)) d.push({ s: 0, n: 2, l: 1, v: 112 });
    }
    const v = B.vocalStyleFor(g);
    if (!v || v.delivery !== 'RAP' || !castable(B.soundFor(g, 3))) return;
    const r = B.castRange(g, 3);
    for (let b = s.start; b < s.start + s.bars && b < bars[3].length; ++b) {
      const ns = (bars[3][b] || []).slice().sort((x, y) => x.s - y.s), h = H[b];
      if (!ns.length || !h) continue;
      const recite = ns.map(x => x.n).sort((x, y) => x - y)[ns.length >> 1], out = /** @type {BandNote[]} */ ([]);
      ns.forEach((x, i) => {
        const pcs = x.s >= BN / 2 && h.split ? h.pc2 : h.pc, want = recite + (x.n - recite) * 0.25;
        let best = Math.round(want), bd = 99;
        for (let p = r[0]; p <= r[1]; ++p) if (pcs.includes(mod(p - K.key, 12)) && Math.abs(p - want) < bd) { bd = Math.abs(p - want); best = p; }
        const next = i + 1 < ns.length ? ns[i + 1].s : BN, end = Math.min(x.s + x.l, next, BN);
        if (x.l >= 4) for (let k = x.s; k < end; k += 2) out.push(Object.assign({}, x, { s: k, n: best, l: Math.min(2, end - k), v: k === x.s ? x.v : clamp(x.v - 12, 1, 126) }));
        else out.push(Object.assign({}, x, { n: best, l: Math.max(1, Math.min(x.l, 2)) }));
      });
      bars[3][b] = out;
    }
  });
}
// a genre's whole cast, as the band will dress it: the kit and sounds, the singer's style (what tests and tools read)
B.castOf = g => {
  g = typeof g === 'string' ? B.genre(g) : g;
  if (!g) return null;
  const v = B.vocalStyleFor(g), sounds = [0, 1, 2, 3].map(m => B.soundFor(g, m));
  const sings = sounds.map((s, m) => m > 1 && castable(s) && !B.isChant(g));
  return { genre: g.name, family: g.family, kit: sounds[0], sounds, amp: g.amp || 'NONE',
    voice: v && (sings[3] || sings[2]) ? { style: v.style, about: v.about, range: B.castRange(g, 3), op: v.op || {}, sing: v.sing || {} } : null };
};

// ======================================================================= a genre, ready to play
/** @param {BandGenre} g @param {(string | null | undefined)[] | null | undefined} given @param {number} N @returns {BandGx} */
function genreCtx(g, given, N) {
  const flags = new Set(g.flags || []), chant = B.isChant(g);
  if (chant) { flags.delete('LEAN'); flags.delete('HARM'); }
  const modeName = STAND[g.mode] ? STAND[g.mode] : MODES[g.mode]?.length === 5 ? 'ION' : (MODES[g.mode] ? g.mode : 'AEO');
  const mode = /** @type {number[]} */ (MODES[modeName]), subj = MODES[g.subj] || mode;
  given = given || [];
  const P = B.genreParts(g), bpb = barBeats(g.meter);   // (its named parts: the progressions, the themes a chair, the drum bars)
  const texts = [lanesText(P.beats[0].lanes), P.tunes[0][0].text, P.tunes[1][0].text, P.tunes[2][0].text].map((t, i) => given[i] != null && String(given[i]).trim() ? String(given[i]).trim() : t || '');
  const { TH, VT } = themesOf(g, texts, N);
  const secs = Array.isArray(g.sections) && g.sections.length ? g.sections : null;
  const PB = P.progs.map(p => progBars(p, bpb)), tune = g.melody && !chant && !(/** @type {any} */ (g.tunes?.[2]?.length) > 1) && texts[3] === g.themes[2] ? g.melody : null,
    made = (/** @type {'bassline' | 'comping'} */ k, /** @type {number} */ i) => g[k] && !chant && !(/** @type {any} */ (g.tunes?.[i]?.length) > 1) && texts[i + 1] === g.themes[i] ? g[k] : null;   // (a line someone typed plays in its place)
  return { g, given, written: g.written ? writtenBars(g.written, N) : null, tune, bassline: made('bassline', 0), comping: made('comping', 1), beat: chant || (given[0] != null && String(given[0]).trim()) ? null : g.beat, name: g.name, N, VT, line: (/** @type {string} */ t) => lineOf(t, N), vary: clamp(g.vary == null ? 50 : g.vary | 0, 0, 100), each: clamp(Number(g.each) | 0, 0, 8), secs, rules: null, flags, chant, modeName, mode, subj, follow: chant ? 'NONE' : g.follow || 'DEG', chord: g.chord || 'PLAIN',
    plan: g.plan || 'SONG', walk: !!g.walk, sent: ['VARY', 'LONG', 'HOLD', 'AABB'].indexOf(g.sent), amp: B.castAmp(g),
    stab: g.keys !== 'LINE', anchor: !!g.anchor, swing: g.swing | 0, texts, TH, cycles: PB.map(x => x.degs), cyc2: PB.map(x => x.r2), cycq: PB.map(x => x.q), cyca: PB.map(x => x.a), parts: P, hold: g.hold,
    ...styleCtx(g, chant) };
}
// a line played as written, a bar each: its notes by degrees from 0, and how far each lies outside the scale
/** @param {[number, number | string, number][]} line @param {number} N @returns {BandLineNote[][]} */
function writtenBars(line, N) {
  const end = Math.max(...line.map(([s, , l]) => s + l)), bars = /** @type {any[][]} */ (Array.from({ length: Math.max(1, Math.ceil(end / N)) }, () => []));
  for (const [s, d, l] of line) { const n = /** @type {any} */ (/^[#b]/.exec(String(d))), deg = n ? +String(d).slice(1) : +d; if (deg) bars[idiv(s, N)].push({ at: s % N, len: l, deg: deg > 0 ? deg - 1 : deg, alt: !n ? 0 : n[0] === '#' ? 1 : -1 }); }
  return bars;
}
// a bar of drums as the genre's own is kept: strokes in text, and how often those play that do not always
/** @param {Record<string, BandHit[]>} own @param {number} N */
function lanesOf(own, N) {
  const drums = /** @type {Record<string, string>} */ ({}), chance = /** @type {Record<string, Record<number, number>>} */ ({});
  for (const [ln, hits] of Object.entries(own)) {
    const a = Array(N).fill('.');
    for (const h of hits) { const x = typeof h === 'number' ? { at: h } : h; a[x.at] = /** @type {any} */ (x).hard ? 'X' : 'x'; if (/** @type {any} */ (x).chance) (chance[ln] ||= {})[x.at] = /** @type {any} */ (x).chance; }
    drums[ln] = a.join('');
  }
  return { drums, chance };
}
// the genre as a section has it that says something of its own (own: genre-spl.js SECTION): its bar, scale, chords, drums
// and the styles its players take. What it does not say stays the genre's; what was written for another bar is cut to this one
/** @param {BandGx} gx @param {BandOwnMusic | undefined} own @param {string | number} id @returns {BandGx} */
function ownMusic(gx, own, id) {
  if (!own) return gx;
  const memo = gx.owned || (gx.owned = new Map()), key = String(id); if (memo.has(key)) return memo.get(key);
  const g = /** @type {BandGenre} */ ({ ...gx.g }), meter = own.meter || g.meter, N = B.pulse(meter).steps, was = B.pulse(g.meter).steps;
  let given = gx.given ? gx.given.slice() : [];
  if (own.meter && N !== was) {
    const refit = (/** @type {string} */ t) => Array.from({ length: Math.max(1, Math.ceil(t.length / was)) }, (_, k) => t.slice(k * was, (k + 1) * was).padEnd(N, '.').slice(0, N)).join('');
    g.meter = meter; g.themes = g.themes.map(t => refit(t || '')); g.drums = Object.fromEntries(Object.entries(g.drums).map(([k, t]) => [k, refit(t)]));
    for (const k of /** @type {const} */ (['then', 'beats', 'tunes', 'always', 'never', 'cycle', 'timeline', 'choose', 'vars', 'written'])) delete g[k];
    given = [];
  }
  const styleOf = (/** @type {any} */ x) => typeof x === 'string' ? { style: x } : { ...x };
  if (own.scale) { g.mode = own.scale; g.subj = own.scale; delete g.scale; delete g.blues; delete g.majorTonic; }
  if (own.chords) { delete g.progs; const c = own.chords; g.changes = [c, c, c]; g.cycles = [0, 1, 2].map(() => c.map(x => typeof x === 'number' ? x : x.d)); g.hold = 0; }
  if (own.comping) g.comping = styleOf(own.comping);
  if (own.bassline) g.bassline = styleOf(own.bassline);
  if (own.melody) { g.melody = styleOf(own.melody); delete g.written; }
  if (own.groove) { const l = lanesOf(own.groove, N); g.drums = l.drums; g.chance = l.chance; delete g.then; delete g.beat; delete g.beats; delete g.vars; given[0] = null; }
  const d = genreCtx(g, given, N); d.key = gx.name + '/' + key; d.rules = gx.rules; d.own = true; d.forceKit = gx.forceKit;
  if (own.line) d.line1 = writtenBars(own.line, N);
  memo.set(key, d); return d;
}
// a theme's text as lines, a bar each (a note held over the bar line cut there; n the first bar's)
/** @param {string} t @param {number} N */
const lineOf = (t, N) => { const th = /** @type {BandLineTheme} */ (B.parseTheme(t, N)); const bars = Array.from({ length: th.bars || 1 }, (_, k) => th.notes.filter(x => x.s >= k * N && x.s < (k + 1) * N).map(x => ({ at: x.s - k * N, len: Math.min(x.l, (k + 1) * N - x.s), deg: x.d }))); return { n: bars[0], bars }; };
// the drums' and the three themes' texts parsed (TH), and their variations (VT): what a section plays
// the drummer's bars where they go round (then: the bars after the first, each the lanes that differ, with how often a
// hit plays): bars, or nothing where every bar is the first
/** @param {BandGenre} g @param {string} text @param {number} N */
function round(g, text, N) {
  if (!g.then?.length || text !== lanesText(g.drums)) return null;
  const own = /** @type {BandDrumTheme} */ (B.parseTheme(text || 'K', N));
  return { bars: [{}, ...g.then].map(d => {
    const hit = new Array(N).fill(0), acc = new Array(N).fill(0), p = /** @type {Record<string, Record<number, number>>} */ ({});
    for (const [k, ln] of [...LANES].entries()) {
      const l = d[ln] || (own.lanes[ln] || []).map(h => ({ at: h.s, hard: !!h.acc, chance: g.chance?.[ln]?.[h.s] }));
      for (const h of l) { hit[h.at] |= 1 << k; if (h.hard) acc[h.at] |= 1 << k; if (h.chance) (p[ln] ||= {})[h.at] = h.chance; }
    }
    return { hit, acc, p };
  }) };
}
/** @param {BandGenre} g @param {string[]} texts @param {number} N @returns {{ TH: BandThemes, VT: { w: number, th: any }[][] }} */
function themesOf(g, texts, N) {
  const TH = /** @type {BandThemes} */ (texts.map((t, i) => {
    const th = B.parseTheme(i === 0 ? t || 'K' : t, N);
    if (i === 0) {                                     // drums: a hit mask and an accent mask a step
      const hit = new Array(N).fill(0), acc = new Array(N).fill(0);
      if (th.drums) for (const k in th.lanes) th.lanes[k].forEach(h => { if (h.s < N) { hit[h.s] |= 1 << LANES.indexOf(k); if (h.acc) acc[h.s] |= 1 << LANES.indexOf(k); } });
      return Object.assign({ hit, acc }, round(g, t, N));
    }
    // (a theme of two bars: each bar its own notes, a note held over the bar line cut there; n is the first bar's)
    const bars = th.drums ? [[]] : Array.from({ length: th.bars || 1 }, (_, k) => th.notes.filter(x => x.s >= k * N && x.s < (k + 1) * N).map(x => ({ at: x.s - k * N, len: Math.min(x.l, (k + 1) * N - x.s), deg: x.d })));
    return { n: bars[0], bars };
  }));
  const wOf = (/** @type {BandVar} */ v) => clamp(v.w == null ? 1 : Number(v.w) | 0, 0, 9);
  const VT = /** @type {{ w: number, th: any }[][]} */ ([((g.vars || [])[3] || []).map(v => ({ w: wOf(v), th: drumMasks(B.varDrums(texts[0], v, N), N) }))])
    .concat([0, 1, 2].map(t => ((g.vars || [])[t] || []).map(v => ({ w: wOf(v), th: lineOf(B.varText(texts[t + 1], v, N), N) }))));
  return { TH, VT };
}
// the genre as a section plays it with other named parts: drum bar bt, theme tn[c] of each chair (0 each: the genre's
// own context). Its variations are worked from those parts. pt is [bt, ...tn], kept with the song (keepBand)
/** @param {BandGx} gx @param {number[]} tn @param {number} bt @returns {BandGx} */
function sectionGx(gx, tn, bt) {
  const P = gx.parts; if (!P) return gx;
  bt = bt > 0 && bt < P.beats.length ? bt : 0; tn = [0, 1, 2].map(c => tn[c] > 0 && tn[c] < P.tunes[c].length ? tn[c] : 0);
  if (!bt && tn.every(x => !x)) return gx;
  const key = bt + '/' + tn.join(), memo = gx.pgx || (gx.pgx = new Map()); if (memo.has(key)) return memo.get(key);
  const texts = [bt ? lanesText(P.beats[bt].lanes) : gx.texts[0]].concat(tn.map((k, c) => k ? P.tunes[c][k].text || '' : gx.texts[c + 1]));
  const d = /** @type {BandGx} */ (Object.create(gx)), N = gx.N || 16, T = themesOf(gx.g, texts, N);
  Object.assign(d, { texts, TH: T.TH, VT: T.VT, pt: [bt].concat(tn) });
  memo.set(key, d); return d;
}
// the style's part in a genre's context (section 28): its drummer, its form, rap, its groove offsets
/** @param {BandGenre} g @param {boolean} chant */
function styleCtx(g, chant) {
  const style = chant ? 'chant' : g.styleTag || styleOfG(g), dr = clone(drummerOf(style)), nf = NAME_OFF.find(([re]) => re.test(idiom(g)));
  if (nf) dr.off = Object.assign({}, dr.off, nf[1]);
  const lead = (g.who || [])[2] || '';
  const blue = g.blues ? { blue: true, leadStill: true, subjM: { 1: MODES.MIX, 2: MODES.MIX } } : g.majorTonic ? { majorTonic: true } : {};
  return Object.assign({ style, dr, form: g.form || null, rap: RAP_STYLES.has(style) && /SINGER|MC|VOX|^$/.test(lead), feel: g.feel || null }, blue);
}
/** @param {string | null} a */
const DRIVEN = a => a === 'CRUSH' || a === 'CRUNCH' || a === 'DRIVE' || a === 'FUZZ';

// ======================================================================= the form (stellate_form.c)
const PART_NAMES = ['DRUMS', 'BASS', 'KEYS', 'LEAD'];
// Roles describe how a musician plays. Names identify separate players in a score.
B.players = (list, steps) => {
  if (!Array.isArray(list)) throw Error('players() needs a list of musicians');
  if (list.length > MAX_TRACKS - PART_NAMES.length) throw Error('Sixteen tracks is the most, including the four starting players');
  const names = new Set(PART_NAMES);
  return list.map((p, i) => {
    const name = String(p?.name || '').trim().toUpperCase(), role = String(p?.role || '').trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]{0,11}$/.test(name)) throw Error('Player ' + (i + 1) + ' needs a name of 1 to 12 letters, digits or underscores');
    if (names.has(name)) throw Error('Two players named ' + name + '. Give each a different name.');
    names.add(name);
    if (!PART_NAMES.includes(role)) throw Error(name + ' needs a role of DRUMS, BASS, KEYS or LEAD');
    const want = String(p.sound || '').trim(), theme = String(p.theme || '').trim();
    const drums = role === 'DRUMS';
    const sound = want && named(drums ? PRESETS.kits : PRESETS.patches, want)?.name;   // (as the library spells it)
    if (want && !sound) throw Error(name + ' needs a ' + (drums ? 'kit' : 'patch') + ' from Sounds. Could not find ' + want);
    if (theme && !!B.parseTheme(theme, steps).drums !== drums) throw Error('Check the ' + role + ' theme for ' + name);
    return { name, role: /** @type {BandMemberRole} */ (role.toLowerCase()), theme, sound };
  });
};
/** @type {BandRole[]} */
const ROLES = ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'BUILD', 'DROP', 'BREAK', 'HEAD', 'SOLO', 'TAG', 'OUTRO'];
const RI = Object.fromEntries(ROLES.map((r, i) => [r, i]));
/** @type {Partial<Record<BandSectionRole, number>>} */
const CHG = { CHORUS: 1, BRIDGE: 2, DROP: 1, SOLO: 1 };              // the changes a role plays: verse 0, chorus 1, bridge 2
// ======================================================================= a genre's named parts (section 49)
// A genre is a sketch song: any number of named progressions (each chord a degree of the mode, a quality or none for
// the genre's CHORDS, its beats), of named themes for each chair (bass, keys, lead) and of named drum bars; each section
// of its own form says which of them it plays (an index; -1 or none the default, -2 ANY: the dice choose). A genre
// without them, every factory genre, has its three cycles as the progressions VERSE CHORUS BRIDGE, its themes as theme
// A of each chair and its drums as bar A. B.genreParts gives every genre that whole view; a section that names nothing
// plays progression CHG[role] (verse 0, chorus 1, bridge 2), theme A and bar A, as genres always have.
const PROG_NAMES = ['VERSE', 'CHORUS', 'BRIDGE'];
B.PROG_NAMES = PROG_NAMES; B.PART_DEFAULT = -1; B.PART_ANY = -2;
// a chord quality's pitch classes over its root (as M.CHORD_TONES)
/** @type {Record<string, number[]>} */
const QTONES = { MAJ: [0, 4, 7], MIN: [0, 3, 7], 7: [0, 4, 7, 10], MAJ7: [0, 4, 7, 11], M7: [0, 3, 7, 10], DIM: [0, 3, 6], M7B5: [0, 3, 6, 10],
  AUG: [0, 4, 8], SUS2: [0, 2, 7], SUS4: [0, 5, 7], 6: [0, 4, 7, 9], M6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], ADD9: [0, 4, 7, 14], MIN9: [0, 3, 7, 10, 14],
  11: [0, 4, 7, 10, 14, 17], 13: [0, 4, 7, 10, 14, 21], 5: [0, 7] };
const chordSteps = (/** @type {string} */ q) => QTONES[q] || (S88.chordTones || require('./model.js').chordTones)(q);
B.QUALITIES = ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'DIM', 'M7B5', 'AUG', 'SUS2', 'SUS4', '6', 'M6', '9', 'ADD9', 'MIN9', '11', '13', '5'];
// a bar's beats (quarter notes) in a meter: a chord's beats default to a bar
/** @param {BandMeter | undefined} meter */
const barBeats = meter => B.pulse(/** @type {BandMeter} */ (meter)).transport / 4;
B.barBeats = barBeats;
/** @param {any} x @param {number} n */
const partIx = (x, n) => { const v = Number(x); return Number.isInteger(v) && (v === -2 || (v >= 0 && v < n)) ? v : -1; };
// a genre's changes as chords: a bar's degree, or {d, q, d2, q2}: its quality, and another chord from the bar's middle
/** @param {BandChange[]} l @param {number} bpb @returns {{ deg: number, q: string, beats: number, alt?: number }[]} */
const changesOf = (l, bpb) => l.flatMap(x => typeof x === 'number' ? [{ deg: x, q: '', beats: bpb }] : x.d2 == null ? [{ deg: x.d, q: x.q || '', beats: bpb, alt: x.a }] : [{ deg: x.d, q: x.q || '', beats: bpb / 2, alt: x.a }, { deg: x.d2, q: x.q2 || '', beats: bpb / 2, alt: x.a2 }]);   // (alt: a root outside the scale, a half step from its degree)
B.genreParts = g => {
  const bpb = barBeats(g.meter), mine = (/** @type {unknown} */ x) => Array.isArray(x) && x.length > 0;
  /** @type {BandGenreParts['progs']} */
  const progs = mine(g.progs) ? /** @type {BandGenreProg[]} */ (g.progs).map((p, i) => ({ name: String(p && p.name || PROG_NAMES[i] || 'P' + (i + 1)),
    chords: (p && mine(p.chords) ? p.chords : [{ deg: 0 }]).map(c => ({ deg: clamp(Number(c.deg) | 0, 0, 6), q: c.q && chordSteps(c.q) ? String(c.q) : '', beats: Number(c.beats) > 0 ? Number(c.beats) : bpb, ...(c.alt ? { alt: Number(c.alt) } : {}) })) }))
    : (mine(g.cycles) ? /** @type {number[][]} */ (g.cycles) : [[0]]).map((c, i) => ({ name: (g.cycleNames || [])[i] || PROG_NAMES[i] || 'P' + (i + 1), chords: changesOf(g.changes?.[i] || (c && c.length ? c : [0]), bpb) }));
  const T = /** @type {(BandGenreTune[] | undefined)[]} */ (g.tunes || []);
  const tunes = [0, 1, 2].map(c => { const l = T[c]; return mine(l) ? /** @type {BandGenreTune[]} */ (l).map((x, k) => ({ ...(x?.accent && {accent:x.accent}), ...(x?.slide && {slide:x.slide}), name: String(x && x.name || String.fromCharCode(65 + k)), text: String(x && x.text || '') })) : [{ name: 'A', text: String((g.themes || [])[c] || '') }]; });
  const beats = mine(g.beats) ? /** @type {BandGenreBeat[]} */ (g.beats).map((x, k) => ({ name: String(x && x.name || String.fromCharCode(65 + k)), lanes: Object.assign({}, x && x.lanes || {}) }))
    : [{ name: 'A', lanes: Object.assign({}, g.drums || {}) }];
  return { progs, tunes, beats };
};
// what a section of a genre's own form plays: its progression, each chair's theme and its drum bar, as indices of the
// genre's named parts; -2 where the dice choose (ANY), the default filled in where it names none
B.sectionParts = (g, sec, P) => {
  P = P || B.genreParts(g);
  const role = /** @type {BandSectionRole} */ (String(sec && sec.role || 'VERSE').toUpperCase()), t = sec && Array.isArray(sec.tunes) ? sec.tunes : [];
  const p = partIx(sec && sec.prog, P.progs.length), ix = (/** @type {any} */ x, /** @type {number} */ n) => { const v = partIx(x, n); return v === -1 ? 0 : v; };
  return { prog: p === -1 ? Math.min(CHG[role] || 0, P.progs.length - 1) : p, tunes: [0, 1, 2].map(c => ix(t[c], P.tunes[c].length)), beat: ix(sec && sec.beat, P.beats.length) };
};
// a progression a bar at a time: each bar's degree (degs, what the cycles always were), and only where its chords are
// not a bar each of the genre's own kind: the degree from the bar's middle (r2, null where the same) and the qualities
// ([first half, second half], '' the genre's)
/** @param {BandGenreParts['progs'][number]} p @param {number} bpb @returns {{ degs: number[], r2: (number | null)[] | null, q: string[][] | null, a: number[][] | null }} */
function progBars(p, bpb) {
  if (p.chords.every(c => !c.q && !c.alt && c.beats === bpb)) return { degs: p.chords.map(c => c.deg), r2: null, q: null, a: null };
  const halves = /** @type {{ deg: number, q: string, alt?: number }[]} */ ([]);
  for (const c of p.chords) for (let k = Math.max(1, Math.round(c.beats * 2 / bpb)); k > 0; --k) halves.push(c);
  if (halves.length % 2) halves.push(halves[halves.length - 1]);
  const degs = [], r2 = [], q = [], alt = [], kind = (/** @type {{ q: string, alt?: number }} */ c) => c.q || (c.alt ? 'MAJ' : '');   // (a chord from outside the scale is major, unless it says)
  for (let k = 0; k < halves.length; k += 2) { const a = halves[k], b = halves[k + 1]; degs.push(a.deg); r2.push(b.deg !== a.deg ? b.deg : null); q.push([kind(a), kind(b)]); alt.push([a.alt || 0, b.alt || 0]); }
  return { degs, r2: r2.some(x => x != null) ? r2 : null, q: q.some(x => x[0] || x[1]) ? q : null, a: alt.some(x => x[0] || x[1]) ? alt : null };
}
// a progression a bar at a time, as the composer plays it (what GENRE DESIGN keeps as the cycles)
B.progBars = (p, meter) => { const bpb = barBeats(/** @type {BandMeter | undefined} */ (meter)), l = p && Array.isArray(p.chords) && p.chords.length ? p.chords : [{ deg: 0 }];
  return progBars({ name: String(p && p.name || ''), chords: l.map(c => ({ deg: clamp(Number(c.deg) | 0, 0, 6), q: c.q && chordSteps(c.q) ? String(c.q) : '', beats: Number(c.beats) > 0 ? Number(c.beats) : bpb })) }, bpb); };
/** @type {Record<BandRole, number>} */
const LEVEL = { INTRO: 30, VERSE: 50, CHORUS: 82, BRIDGE: 36, BUILD: 58, DROP: 85, BREAK: 30, HEAD: 55, SOLO: 70, TAG: 40, OUTRO: 25 };
// a plan's sections: [role, length: 4 bars, F the genre's, H half, 2F twice; the coin (percent) that keeps it in, 0 always, -1 with the one before]
/** @type {Record<string, [BandRole, number | 'F' | 'H' | '2F', number][]>} */
const FORMS = {
  SONG: [['INTRO', 4, 0], ['VERSE', 'F', 0], ['VERSE', 'F', 30], ['CHORUS', 'F', 0], ['VERSE', 'F', 0], ['CHORUS', 'F', 0],
    ['BRIDGE', 'F', 78], ['SOLO', 'F', 62], ['CHORUS', 'F', 0], ['CHORUS', 'F', 35], ['OUTRO', 4, 0]],
  DANCE: [['INTRO', 'H', 0], ['VERSE', 'F', 25], ['BUILD', 'H', 75], ['DROP', 'F', 0], ['BREAK', 'H', 85], ['VERSE', 'F', 70],
    ['BUILD', 'H', 0], ['DROP', 'F', 0], ['DROP', 'F', 55], ['OUTRO', 'H', 0]],
  HEAD: [['INTRO', 4, 0], ['HEAD', '2F', 0], ['SOLO', '2F', 0], ['SOLO', '2F', 0], ['HEAD', '2F', 0], ['TAG', 4, 0]],
  BLUES: [['INTRO', 4, 0], ['VERSE', 'F', 0], ['VERSE', 'F', 0], ['SOLO', 'F', 0], ['SOLO', 'F', 50], ['VERSE', 'F', 0], ['TAG', 4, 0]],
  DUB: [['INTRO', 4, 0], ['VERSE', 'F', 0], ['BREAK', 'F', 0], ['VERSE', 'F', 0], ['BREAK', 'F', 50], ['VERSE', 'F', -1], ['OUTRO', 4, 0]],
  ARC: [['INTRO', 4, 0], ['VERSE', 'F', 0], ['VERSE', 'F', 0], ['BRIDGE', 'F', 80], ['CHORUS', 'F', 0], ['SOLO', 'F', 70],
    ['VERSE', 'F', 0], ['OUTRO', 4, 0]],
};
B.FORMS = FORMS;
/** @param {BandGx} gx @param {number} c */
const cycLen = (gx, c) => gx.cycles[c].length;
/** @param {BandGx} gx @param {number} c */
const holdOf = (gx, c) => { const cy = gx.cycles[c]; return gx.hold && !(gx.cyc2 && gx.cyc2[c]) && !(gx.cycq && gx.cycq[c]) && cy.length > 1 && cy.every((d, i) => !i || d !== cy[i - 1]) ? 2 : 1; };
/** @param {BandGx} gx @param {number} seed @param {number | 'LOOP' | undefined} maxBars @returns {BandSection[]} */
function sectionsOf(gx, seed, maxBars) {
  const r = rng(seed), g = gx.g, full = g.secbars || 8, half = full === 12 ? 4 : Math.max(4, full >> 1), RS = gx.rules && gx.rules.secs && gx.rules.secs.length ? gx.rules.secs : null;
  const alone = gx.flags.has('NOKIT') && !/[1-9a-i]/.test(gx.texts[1] || '');   // (no drums and no bass: nobody to play an intro, or under a solo)
  /** @param {string} role @param {number} bars @param {number[] | null | undefined} use @returns {BandSection} */
  const mk = (role, bars, use) => { const ro = /** @type {BandRole} */ (ROLES.includes(/** @type {BandRole} */ (role)) ? role : 'VERSE'); return /** @type {BandSection} */ ({ role: (gx.chant || alone) && ro === 'SOLO' ? 'VERSE' : ro, bars: clamp(bars | 0 || full, 1, 64), gx, use: (use || []).slice(0, 4) }); };
  // (a section of the genre's own form plays the named parts it says, the dice choosing where it says ANY)
  let nk = 0;
  /** @param {BandSection} s @param {BandGenreSection} q @param {number} gi */
  const withParts = (s, q, gi) => {
    s.gi = gi; const P = gx.parts; if (!P || (q.prog == null && q.tunes == null && q.beat == null)) return s;
    const sp = B.sectionParts(g, q, P), k = ++nk, any = (/** @type {number} */ v, /** @type {number} */ n, /** @type {number} */ salt) => v === -2 ? hash(seed >>> 0, k, salt) % n : v;
    if (q.prog != null && Number(q.prog) !== -1) s.prog = any(sp.prog, P.progs.length, 71);
    s.gx = sectionGx(gx, sp.tunes.map((v, c) => any(v, P.tunes[c].length, 72 + c)), any(sp.beat, P.beats.length, 75));
    return s;
  };
  // every section the form might have (on: the dice kept it), in order: the rules' (a genre's code chose them), the
  // genre's own form (GENRE DESIGN's SONG: each kept by its chance, repeated), else its plan's
  const cand = /** @type {{ s: BandSection, on: boolean }[]} */ ([]); let inn = true;
  if (RS) for (const q of RS) cand.push({ s: Object.assign(mk(String(q.role || '').toUpperCase(), q.bars | 0, q.use), { parts: q.parts, roots: q.roots }), on: true });
  else if (gx.secs) gx.secs.forEach((q, gi) => { const on = coin(r, q.keep == null ? 100 : q.keep); for (let k = 0; k < clamp(q.reps | 0 || 1, 1, 8); ++k) { const s = withParts(mk(q.role, q.bars | 0, q.use), q, gi); if (q.name) s.label = q.name.toUpperCase(); if (q.with) s.with = q.with; if (q.calls) s.calls = q.calls; if (q.tempo) s.tempo = q.tempo; if (q.into || g.into) s.into = q.into || g.into; if (q.own) { s.own = q.own; s.home = g.meter; s.gx = ownMusic(s.gx, q.own, gi); } cand.push({ s, on }); } });
  const own = cand.some(c => c.on);
  if (!own) { cand.length = 0; for (const [role, len, c] of FORMS[gx.form || gx.plan] || FORMS.SONG) {
    if (c >= 0) inn = !c || coin(r, c);
    cand.push({ s: mk(role, len === 'F' ? full : len === 'H' ? half : len === '2F' ? full * 2 : len, null), on: inn });   // (shapeForm the rest)
  } }
  cand.forEach((c, i) => { c.s.ci = i; });
  gx.own = own;
  const secs = cand.filter(c => c.on).map(c => c.s);
  // the style's intro and outro (section 28): a cold start has none, a count-in is a bar of it; a fade plays the chorus out
  const ir = gx.dr && !gx.chant && !own ? gx.dr.intro : null, or = gx.dr && !gx.chant && !own ? gx.dr.outro : null;
  if (ir === 'COLD' && secs.length > 2 && secs[0].role === 'INTRO') secs.shift();
  else if (ir === 'COUNT' && secs[0] && secs[0].role === 'INTRO') secs[0].bars = 1;
  if (!own && alone && secs.length > 2 && secs[0].role === 'INTRO') secs.shift();
  const last = secs[secs.length - 1];
  if (or === 'FADE' && last && last.role === 'OUTRO') { last.fade = true; last.bars = Math.max(last.bars, 4); }
  // the genre's rules for a song (GENRE DESIGN's RULES): the sections it must have, none twice running, its length
  const must = (g.must || []).filter(x => ROLES.includes(/** @type {BandRole} */ (x))), norep = !!g.norep, lo = clamp(Number(g.barsLo) | 0, 0, 999), hi = clamp(Number(g.barsHi) | 0, 0, 999);
  if (!gx.chant && (must.length || norep || lo || hi)) {
    const total = () => secs.reduce((a, x) => a + x.bars, 0), pool = cand.filter(c => !c.on).map(c => c.s);
    const twice = (/** @type {number} */ k) => norep && ((k > 0 && secs[k - 1].role === secs[k].role) || (k + 1 < secs.length && secs[k + 1].role === secs[k].role));
    /** in its place by the form's order; false (and out again) where it would play twice running @param {BandSection} q */
    const put = q => { let k = secs.findIndex(x => /** @type {number} */ (x.ci) > /** @type {number} */ (q.ci)); if (k < 0) k = secs.length; secs.splice(k, 0, q); if (twice(k)) { secs.splice(k, 1); return false; } return true; };
    for (const role of must) if (!secs.some(x => x.role === role)) {
      const k = pool.findIndex(x => x.role === role);
      const q = k >= 0 ? pool.splice(k, 1)[0] : mk(role, full, null);
      if (k < 0) q.ci = secs.length > 1 ? (/** @type {number} */ (secs[secs.length - 2].ci) + /** @type {number} */ (secs[secs.length - 1].ci)) / 2 : secs.length;
      if (!put(q)) secs.splice(Math.max(0, secs.length - 1), 0, q);   // (a must is in, twice running or not)
    }
    if (norep) for (let i = secs.length - 1; i > 0; --i) if (secs[i].role === secs[i - 1].role && (secs.filter(x => x.role === secs[i].role).length > 1)) secs.splice(i, 1);
    for (let guard = 0; lo && total() < lo && guard < 64; ++guard) {   // too short: the sections the dice left out, then the middle again
      let done = false;
      for (let k = 0; k < pool.length && !done; ++k) if (put(pool[k])) { pool.splice(k, 1); done = true; }
      if (done) continue;
      const mids = secs.length > 2 ? secs.slice(1, -1) : secs.slice(); if (!mids.length) break;
      for (let j = 0; j < mids.length && !done; ++j) { const src = mids[(guard + j) % mids.length], at = Math.max(1, secs.length - 1), q = Object.assign({}, src);
        q.ci = (/** @type {number} */ (secs[at - 1] ? secs[at - 1].ci : 0) + /** @type {number} */ (secs[at] ? secs[at].ci : at)) / 2; secs.splice(at, 0, q); if (twice(at)) secs.splice(at, 1); else done = true; }
      if (!done) break;
    }
    for (let guard = 0; hi && total() > hi && guard < 64; ++guard) {   // too long: a middle whose role plays elsewhere too, from the end; then any middle not a must; then shorter
      let k = -1;
      for (let i = secs.length - 2; i > 0 && k < 0; --i) if (secs.filter(x => x.role === secs[i].role).length > 1) k = i;
      for (let i = secs.length - 2; i > 0 && k < 0; --i) if (!must.includes(secs[i].role)) k = i;
      if (k >= 0) { const q = secs.splice(k, 1)[0]; if (norep && k < secs.length && k > 0 && secs[k].role === secs[k - 1].role) { secs.splice(k, 0, q); k = -1; } }
      if (k < 0) { const big = secs.reduce((b, x) => x.bars > b.bars ? x : b, secs[0]); if (!big || big.bars <= 2) break; big.bars = Math.max(2, big.bars >> 1); }
    }
  }
  if (maxBars === 'LOOP') {                            // a loop: the song's peak alone (COMPOSE's LENGTH LOOP)
    const pk = secs[peakOf(secs)] || secs[0];
    return [Object.assign({}, pk, { bars: pk.bars })];
  }
  if (maxBars) {                                       // fewer bars asked for: the optional middles go first
    const total = () => secs.reduce((a, s) => a + s.bars, 0);
    for (let guard = 0; total() > maxBars && guard < 24; ++guard) {
      let k = -1;
      for (let i = secs.length - 2; i > 0; --i) if (secs.filter(x => x.role === secs[i].role).length > 1) { k = i; break; }
      if (k < 0) break;
      secs.splice(k, 1);
    }
  }
  return secs;
}
/** @param {{ role: string }[]} secs */
const peakOf = secs => { let v = -1; for (let i = secs.length - 1; i >= 0; --i) { const r = secs[i].role; if (r === 'CHORUS' || r === 'DROP' || r === 'HEAD') return i; if (r === 'VERSE' && v < 0) v = i; } return v < 0 ? secs.length - 1 : v; };
// the bars a multiple of the changes, each section's count of its kind, its level; then the clock broken, the stops, the fills
// a section in a metre of its own: its bars counted in that metre (inner), and as many of the song's bars as they fill
/** @param {BandSection} s @param {BandPulse} song */
function inOwnBar(s, song) {
  const T = B.pulse(/** @type {BandMeter} */ (s.own?.meter)).transport, whole = song.transport * song.block; let n = s.bars;
  while (n * T % whole) ++n;
  s.inner = n; s.bars = n * T / song.transport;
}
/** @param {BandSection[]} secs @param {number} seed @param {boolean} square @returns {BandForm} */
function shapeForm(secs, seed, square) {
  const cnt = /** @type {Record<string, number>} */ ({}); let solos = 0;
  const levelOf = (/** @type {BandSection} */ s, /** @type {number} */ i) => Math.min(97, LEVEL[/** @type {BandRole} */ (s.role)] + idiv(10 * i, Math.max(1, secs.length - 1)) + 7 * Math.min(s.nth, 2));
  secs.forEach((s, i) => {
    const c = s.prog != null && s.prog >= 0 && s.prog < s.gx.cycles.length ? s.prog : Math.min(CHG[s.role] || 0, s.gx.cycles.length - 1), len = cycLen(s.gx, c) * holdOf(s.gx, c);
    if (s.own?.meter) { inOwnBar(s, B.pulse(/** @type {BandMeter} */ (s.home))); s.cyc = c; s.nth = cnt[s.role] = (cnt[s.role] || 0) + 1; s.nth--; if (s.role === 'SOLO') s.solo = solos++; s.level = levelOf(s, i); return; }
    const block = B.pulse(s.gx.g.meter).block;
    if (s.bars >= 8 && len > 1 && s.bars % len) s.bars = Math.ceil(s.bars / len) * len;
    // Round once here, never independently in each scene.
    s.bars = Math.ceil(s.bars / block) * block;
    s.cyc = c; s.nth = cnt[s.role] = (cnt[s.role] || 0) + 1; s.nth--;
    if (s.role === 'SOLO') s.solo = solos++;
    s.level = levelOf(s, i);
  });
  for (let i = secs.length - 1; i >= 0; --i) if (['CHORUS', 'DROP', 'HEAD'].includes(secs[i].role)) { secs[i].level = 100; break; }
  const cv = secs.length && secs[0].gx.g ? CURVES.indexOf(String(secs[0].gx.g.curve || 'AUTO')) : 0;
  if (cv > 0) secs.forEach((s, i) => { s.level = curveAt(cv, secs.length > 1 ? i / (secs.length - 1) : 1, i); });   // (the genre's energy curve, GENRE DESIGN's RULES)
  const peak = peakOf(secs);
  const rb = rng(hash(seed, 1, 31)), rs = rng(hash(seed, 2, 31)), rf = rng(hash(seed, 3, 31));
  let seen = false;
  secs.forEach((s, i) => {                             // breaking the clock: only where a band plays a song
    const roll = rb() * 100, nx = secs[i + 1] ? secs[i + 1].role : 'OUTRO'; let b = /** @type {BandBend | null} */ (null), p = 0;
    if (['INTRO', 'OUTRO', 'TAG'].includes(s.role)) {}
    else if (i === peak) { b = 'LONG'; p = 35; }
    else if (s.role === 'VERSE' && seen) { b = 'SHORT'; p = 30; }
    else if ((s.role === 'CHORUS' || s.role === 'SOLO') && nx === 'VERSE') { b = 'TURN'; p = 30; }
    seen = seen || s.role === 'VERSE';
    if (!square && s.gx.plan === 'SONG' && !s.gx.own && !s.gx.flags.has('SQUARE') && b && roll < p) { s.bend = b; s.bars += b === 'SHORT' ? -2 : b === 'TURN' ? 2 : 4; }
  });
  const used = new Set(); let last = -99;
  secs.forEach((s, i) => {                             // the stops: never twice running, never the same kind twice
    const roll = rs() * 100, draw = rs();
    if (['INTRO', 'OUTRO', 'TAG'].includes(s.role) || i === peak || i + 1 >= secs.length) return;
    let pool = /** @type {BandStop[] | null} */ (null), p = 0;
    if (i + 1 === peak) { pool = ['DROP', 'HUSH', 'CUT']; p = 70; }
    else if (s.role === 'BRIDGE' || s.role === 'BUILD') { pool = ['BREAK', 'TAIL', 'CUT']; p = 55; }
    else if (['VERSE', 'CHORUS', 'SOLO'].includes(s.role)) { pool = ['HUSH', 'TAIL', 'BREAK']; p = 18; }
    if (!pool || roll >= p || i - last < 2) return;
    const free = pool.filter(k => !used.has(k)); if (!free.length) return;
    s.stop = free[Math.floor(draw * free.length)]; used.add(s.stop); last = i;
  });
  secs.forEach((s, i) => {                             // the fills: into something arriving, always into the peak
    if (i + 1 >= secs.length) { s.fill = false; return; }
    const nx = secs[i + 1].role;
    let p = ['CHORUS', 'DROP', 'HEAD'].includes(nx) ? 62 : nx === 'SOLO' || nx === 'BRIDGE' ? 50 : nx === 'OUTRO' || nx === 'TAG' ? 30 : 18;
    if (['BRIDGE', 'BUILD', 'SOLO'].includes(s.role)) p = idiv(p * 135, 100);
    s.fill = rf() * 100 < Math.min(90, p) || i + 1 === peak;
  });
  let bar = 0; secs.forEach(s => { s.start = bar; bar += s.bars; });
  secs.forEach((s, i) => {
    s.vars = [1, 2, 3, 0].map(m => varOf(s, i, m, seed, 0));
    const each = Number(s.gx.each) | 0, R = s.gx.rules;
    if (each > 0 && s.bars > each) s.vb = [1, 2, 3, 0].map(m => Array.from({ length: s.bars }, (_, b) => varOf(s, i, m, seed, idiv(b, each))));   // (a variation each bar, or each few)
    const pk = R && R.pick ? R.pick[i] : null, tx = R && R.text ? R.text[i] : null;
    if (pk) s.vb = [0, 1, 2, 3].map(t => Array.from({ length: s.bars }, (_, b) => { const v = pk[t] ? pk[t][b] : null; return v != null && v >= 0 ? v | 0 : s.vb ? s.vb[t][b] : /** @type {number[]} */ (s.vars)[t]; }));
    if (tx) s.tx = [0, 1, 2, 3].map(t => Array.from({ length: s.bars }, (_, b) => { const x = tx[t] ? tx[t][b] : null; return typeof x === 'string' && x ? (t === 3 ? drumMasks(x, s.gx.N || 16) : /** @type {NonNullable<BandGx['line']>} */ (s.gx.line)(x)) : null; }));
  });
  return { secs, peak, total: bar };
}
// the energy curves: AUTO (the roles'), RISE, FALL, ARC, WAVE, FLAT; a section's level 25..100 at p (0 the first, 1 the last)
const CURVES = ['AUTO', 'RISE', 'FALL', 'ARC', 'WAVE', 'FLAT'];
B.CURVES = CURVES;
/** @param {number} cv @param {number} p @param {number} i */
const curveAt = (cv, p, i) => Math.round(cv === 1 ? 30 + 70 * p : cv === 2 ? 100 - 70 * p : cv === 3 ? 30 + 70 * Math.sin(Math.PI * p) : cv === 4 ? (i % 2 ? 90 : 40) : 70);
B.curveAt = curveAt;
// Integrate the manual control between section boundaries on a normalized timeline.
// Linear segments give the same level at any drawing resolution.
/** @param {number[]} line @param {{bars:number}[]} sections */
B.sectionLevels = (line,sections) => {
  if(line.length<2 || !line.every(Number.isFinite))return [];
  const total=sections.reduce((n,s)=>n+s.bars,0);
  const last=line.length-1;
  let bar=0;
  return sections.map(s=>{
    const start=bar*last/total, end=(bar+=s.bars)*last/total;
    let area=0;
    for(let i=Math.floor(start);i<Math.ceil(end);i++){
      const a=Math.max(i,start)-i,b=Math.min(i+1,end)-i;
      area+=(b-a)*(line[i]+(line[i+1]-line[i])*(a+b)/2);
    }
    return Math.round(100*clamp(area/(end-start),0,1));
  });
};
/** @param {BandForm} form @param {string|number[]|undefined} curve */
function setSectionLevels(form,curve){
  if(!Array.isArray(curve))return;
  B.sectionLevels(curve,form.secs).forEach((level,i)=>{form.secs[i].level=level;});
}
// the theme (or drums) a member plays in a bar of a section: what the rules wrote for that bar, else its variation, else the theme
/** @param {BandSection} s @param {number} m @param {number} inn */
const seqAt = (s, m, inn) => {
  const t = m ? m - 1 : 3, gx = s.gx, x = s.tx && s.tx[t] ? s.tx[t][inn] : null; if (x) return x;
  const k = s.vb ? s.vb[t][inn] | 0 : s.vars ? s.vars[t] | 0 : 0, V = gx.VT ? gx.VT[m] : null;
  return k && V && V[k - 1] ? V[k - 1].th : gx.TH[m];
};
// which of its theme's variations a member plays in a section: the one the section names, or by the dice (vary, then
// the weights); 0 the theme itself
/** @param {BandSection} s @param {number} si @param {number} m @param {number} seed @param {number} ch the chunk of bars (0 the section's first) */
function varOf(s, si, m, seed, ch) {
  const V = s.gx.VT ? s.gx.VT[m] : null; if (!V || !V.length) return 0;
  const u = s.use ? s.use[m ? m - 1 : 3] : -1;
  if (u != null && u >= 0) return u <= V.length ? u | 0 : 0;
  if ((ch ? hash(seed, si, 50 + m, ch) : hash(seed, si, 50 + m)) % 100 >= (s.gx.vary == null ? 50 : s.gx.vary)) return 0;
  const tot = V.reduce((a, v) => a + v.w, 0); if (!tot) return 0;
  let r = (ch ? hash(seed, si, 60 + m, ch) : hash(seed, si, 60 + m)) % tot; for (let k = 0; k < V.length; ++k) { r -= V[k].w; if (r < 0) return k + 1; }
  return 0;
}

// ======================================================================= the composer
// K: the song being written: its bar (BN steps, BT a beat, E8 an eighth), key, the form, the chords
/** @param {BandMeter} meter @param {number} key @param {boolean} [free] no beat to it @returns {BandSongCtx} */
function songCtx(meter, key, free = false) {
  const { steps: BN, beat: BT } = B.pulse(meter);
  return { meter, BN, BT, E8: meter === '128' ? 3 : 2, key: key | 0, free };
}
// A fixed tonal centre. An explicit score change or key change still wins.
/** @param {BandGx} gx */
const stationary = gx => gx.follow === 'NONE' && gx.cycles.every(c => c.every(x => x === 0));
// the chords, a bar at a time: its root (or the next chord's dominant, leaning), a second from the bar's middle
/** @param {BandSongCtx} K @param {BandForm} form @param {number} seed @returns {BandHarm[]} */
function harmonise(K, form, seed) {
  const { secs, total } = form;
  /** @param {number} b */
  const secAt = b => { let i = 0; b = mod(b, total); while (i + 1 < secs.length && b >= secs[i + 1].start) i++; return i; };
  /** @param {number} b */
  const cycRoot = b => { b = mod(b, total); const s = secs[secAt(b)], cy = s.gx.cycles[s.cyc], h = holdOf(s.gx, s.cyc); return cy[idiv(b - s.start, h) % cy.length]; };
  // (a progression's chord from the bar's middle, and its qualities, where it has them: null where it has none)
  /** @param {number} b @param {'cyc2' | 'cycq' | 'cyca'} f */
  const cycMore = (b, f) => { b = mod(b, total); const s = secs[secAt(b)], l = s.gx[f] && /** @type {any[]} */ (s.gx[f])[s.cyc]; return l ? l[(b - s.start) % l.length] : null; };
  /** @param {BandGx} gx */
  const minor = gx => ['AEO', 'HAR', 'PHR'].includes(gx.modeName);
  /** @param {number} b @param {number} h2 */
  const rootHalf = (b, h2) => {
    const s = secs[secAt(b)], inn = mod(b, total) - s.start, gx = s.gx; const r = cycRoot(b);
    // A stationary modal cycle cannot acquire a turnaround from the form.
    if (stationary(gx)) return r;
    if (s.bend === 'TURN' && inn + 2 >= s.bars) return inn + 2 === s.bars ? (h2 ? 5 : 0) : h2 ? 4 : minor(gx) ? 3 : 1;
    if (gx.flags.has('SPLIT') && r === 4 && K.BN % 4 === 0) {
      const p = b ? cycRoot(b - 1) : -1, n1 = cycRoot(b + 1), n2 = cycRoot(b + 2), ii = minor(gx) ? 3 : 1;
      if (p !== 1 && p !== 4 && n1 === 4 && n2 !== 4) return ii;
      if (p !== 1 && p !== 4 && n1 !== 4 && !h2) return ii;
    }
    if (h2) { const r2 = cycMore(b, 'cyc2'); if (r2 != null) return r2; }
    return r;
  };
  /** @param {number} b */
  const rootAt = b => rootHalf(b, 0);
  /** @param {number} b */
  const lean = b => {
    if (b + 1 >= total) return false;
    const s = secs[secAt(b)], inn = b - s.start; if (!s.gx.flags.has('LEAN')) return false;
    const r = rootAt(b), rn = rootAt(b + 1);
    if (rn === r || mod(r - rn, 7) === 4 || !['VERSE', 'CHORUS', 'HEAD', 'BRIDGE', 'SOLO'].includes(s.role)) return false;
    return hash(seed, RI[s.role] * 64 + inn, 13) % 100 < 45;
  };
  /** @param {BandGx} gx @param {number} d @param {boolean} dom @returns {number[]} */
  const pcs = (gx, d, dom) => {
    const m = gx.mode;
    // Chord anchoring must not import a major third into a five-note pelog line.
    if (gx.follow === 'NONE' && !gx.stab && !d && gx.subj.length === 5)
      return m.filter((pc, i) => (i === 0 || i === 2 || i === 4) && gx.subj.includes(pc));
    if (gx.majorTonic && !dom && mod(d, 7) === 0) return [m[0], (m[0] + 4) % 12, m[4]];   // (flamenco's major I in the Phrygian, section 28)
    if (gx.chant) return [m[d % 7], m[(d + 4) % 7]];   // chant: the open fifth of the drone, no third
    if (dom || gx.chord === 'DOM7' || (gx.chord === 'JAZZ' && d === 4)) { d &= 7; return [0, 4, 7, 10].map(i => (m[d] + i) % 12); }
    const n = gx.chord === 'PLAIN' ? 3 : gx.chord === 'NINE' ? 5 : 4;
    return Array.from({ length: n }, (_, i) => m[(d + 2 * i) % 7]);
  };
  /** @param {BandGx} gx @param {number} d @param {string} q @param {number} alt @returns {number[]} */
  const qpcs = (gx, d, q, alt) => (chordSteps(q) || QTONES.MAJ).map((/** @type {number} */ i) => mod(gx.mode[mod(d, 7)] + alt + i, 12));
  const H = /** @type {BandHarm[]} */ ([]);
  for (let b = 0; b < total; ++b) {
    const section = secs[secAt(b)], gx = section.gx, lr = mod(rootAt(b + 1) + 4, 7);
    let ln = lean(b);
    let r = rootAt(b), r2 = rootHalf(b, 1);
    if (ln) r = r2 = lr;
    // Apply the score after the genre's turnarounds. The old root anchors linked
    // notes, so a change on beat one moves them as well as the following bars.
    const degree = section.roots?.[b - section.start];
    const home = degree ? { r, lean: ln } : undefined;
    if (degree) { r = r2 = degree - 1; ln = false; }
    // (a progression's own chord quality, where its chord is the one that plays)
    const cq = degree || ln ? null : /** @type {string[] | null} */ (cycMore(b, 'cycq')), q1 = cq && cq[0] && r === cycRoot(b) ? cq[0] : '', q2 = cq && cq[1] && r2 === (cycMore(b, 'cyc2') ?? cycRoot(b)) ? cq[1] : '';
    const alt = q1 || q2 ? /** @type {number[] | null} */ (cycMore(b, 'cyca')) : null, a1 = q1 && alt ? alt[0] : 0, a2 = q2 && alt ? alt[1] : 0;
    const hb = /** @type {BandHarm} */ ({ home, r, r2, lean: ln, split: r2 !== r || q1 !== q2 || a1 !== a2, pc: q1 ? qpcs(gx, r, q1, a1) : pcs(gx, r, ln), pc2: q2 ? qpcs(gx, r2, q2, a2) : pcs(gx, r2, false), mode: gx.mode });
    if (a1) hb.a = a1; if (a2) hb.a2 = a2;
    if (q1) hb.q = q1; if (q2) hb.q2 = q2;
    H.push(hb);   // (the next bar's below)
  }
  return leadOn(H);
}
/** each bar's chord told of the next @param {BandHarm[]} H */
function leadOn(H) { H.forEach((h, b) => { const n = H[b + 1] || H[0]; h.rn = n.r; h.pcn = n.pc; h.an = n.a || 0; }); return H; }
/** a section in its own metre as a song of its own, and the song's chords in those bars taken from it, half a bar at a time
 * @param {BandSongCtx} K @param {BandSection} s @param {BandHarm[]} H @param {number} seed @returns {BandRegion} */
function regionOf(K, s, H, seed) {
  const meter = /** @type {BandMeter} */ (s.own?.meter), own = songCtx(meter, K.key), of = B.pulse(meter), into = B.pulse(K.meter);
  const form = { secs: [Object.assign({}, s, { start: 0, bars: s.inner })], total: /** @type {number} */ (s.inner), peak: -1 }, mine = harmonise(own, form, seed);
  const at = (/** @type {number} */ t) => { const h = mine[Math.min(mine.length - 1, idiv(t, of.transport))], two = h.split && t % of.transport >= of.transport / 2; return two ? { r: h.r2, a: h.a2, q: h.q2, pc: h.pc2 } : { r: h.r, a: h.a, q: h.q, pc: h.pc }; };
  for (let k = 0; k < s.bars; ++k) {
    const x = at(k * into.transport), y = at((k + 0.5) * into.transport), h = /** @type {BandHarm} */ ({ r: x.r, r2: y.r, lean: false, split: JSON.stringify(x) !== JSON.stringify(y), pc: x.pc, pc2: y.pc, mode: s.gx.mode });
    if (x.a) h.a = x.a; if (y.a) h.a2 = y.a; if (x.q) h.q = x.q; if (y.q) h.q2 = y.q;
    H[s.start + k] = h;
  }
  return { s, K: own, form, H: mine, of: { N: own.BN, T: of.transport }, into: { N: K.BN, T: into.transport } };
}
// ---- the sentence, the answer and the ladders (stellate_phrase.c), on lines: [{ at, len, deg }]
/** @param {BandLineNote[]} l @param {number} BN @returns {number[]} */
const maskOf = (l, BN) => { const m = new Array(BN).fill(0); l.forEach(e => { if (e.at < BN) m[e.at] = 1; }); return m; };
/** @param {number[]} m */
const firstOf = m => { const i = m.indexOf(1); return i < 0 ? m.length : i; };
/** @param {number[]} m */
const lastOf = m => { const i = m.lastIndexOf(1); return i < 0 ? 0 : i; };
/** @param {number[]} m */
const countOf = m => m.reduce((a, b) => a + b, 0);
const SN = { STATE: 0, RESTATE: 1, DEVELOP: 2, LAND: 3, CARRY: 4 };
/** @param {number[]} c @returns {number[]} */
function restate(c) {
  c = c.slice(); const l = lastOf(c), BN = c.length;
  if (countOf(c) < 1) return c;
  for (let i = l + 1; i < BN; ++i) if (!c[i]) { c[l] = 0; c[i] = 1; return c; }
  for (let i = l - 1; i >= 0; --i) if (!c[i]) { c[l] = 0; c[i] = 1; return c; }
  return c;
}
/** @param {number[]} c @param {number} role @returns {number[]} */
function derive(c, role) {
  const BN = c.length, f = firstOf(c), n = countOf(c);
  if (!n) return c;
  if (role === SN.RESTATE) return restate(c);
  if (role === SN.DEVELOP) { c = c.slice(); let k = 0, mid = 0; for (let i = 0; i < BN; ++i) if (c[i] && k++ === idiv(n, 2)) mid = i; if (f + 1 < BN) c[f + 1] = 1; if (mid + 1 < BN) c[mid + 1] = 1; return c; }
  if (role === SN.LAND) { const o = new Array(BN).fill(0); o[f] = 1; return o; }
  if (role === SN.CARRY) { c = restate(c); if (countOf(c) > 1) c[firstOf(c)] = 0; return c; }
  return c;
}
const SENT = [[0, 1, 2, 3, 1, 2, 4, 3], [3, 0, 1, 2, 3, 1, 2, 4], [0, 4, 2, 4, 1, 4, 2, 3], [0, 0, 2, 2, 0, 1, 2, 3]];
/** @param {BandLineNote[]} src @param {number[]} c @param {number} BN @returns {BandLineNote[]} */
function fit(src, c, BN) {                             // the theme's contour stretched over the onsets of c
  const n = countOf(c), m = src.length, out = /** @type {BandLineNote[]} */ ([]); let k = 0;
  for (let i = 0; i < BN; ++i) {
    if (!c[i]) continue;
    const s = src[m < 2 || n < 2 ? 0 : idiv(k * (m - 1) + idiv(n - 1, 2), n - 1)] || { deg: 0, len: 1 };
    out.push({ at: i, deg: s.deg, len: s.len }); k++;
  }
  const lastSrc = src[m - 1];
  out.forEach((e, i) => { const room = (i + 1 < out.length ? out[i + 1].at : BN) - e.at; if (e.len > room || (i + 1 === out.length && lastSrc && lastSrc.at + lastSrc.len >= BN)) e.len = room; });
  return out;
}
/** @param {BandLineNote[]} l @param {number} d */
const up = (l, d) => l.forEach(e => e.deg += d);
/** @param {BandLineNote[]} l */
const inv = l => { const p = l.length ? l[0].deg : 0; l.forEach(e => e.deg = 2 * p - e.deg); };
/** @param {BandLineNote[]} src @param {number} p @param {number} BN @returns {BandLineNote[]} */
function aug(src, p, BN) { const H2 = BN / 2, h = (p % 2) * H2; return src.filter(e => e.at >= h && e.at < h + H2).map(e => ({ ...e, at: 2 * (e.at - h), len: 2 * e.len })); }
/** @param {BandLineNote[]} src @param {number} p @param {number} BN @returns {BandLineNote[]} */
function frag(src, p, BN) { if (p) return []; const out = src.filter(e => e.at < BN / 2).map(e => ({ ...e })); if (out.length) out[out.length - 1].len = BN + BN / 2 - out[out.length - 1].at; return out; }
/** @param {BandLineNote[]} a @param {number} BN @param {number} BT @returns {BandLineNote[]} */
function answer(a, BN, BT) {
  const H2 = BN / 2; let call = a.filter(e => e.at < H2).map(e => ({ ...e }));
  if (!call.length) call = a.map(e => ({ ...e, at: e.at - H2 }));
  if (!call.length) return [];
  const out = call.map(e => ({ ...e, len: e.at + e.len > H2 ? H2 - e.at : e.len }));
  let hi = Math.max(...out.map(e => e.deg)); const n0 = out.length, piv = call[call.length - 1].deg;
  if (call.length === 1) { out.push({ at: H2, len: BT, deg: hi + 1 }); if (H2 + BT < BN) out.push({ at: H2 + BT, len: BN - H2 - BT, deg: 0 }); return out; }
  call.forEach(e => { const at = e.at + H2; out.push({ at, len: at + e.len > BN ? BN - at : e.len, deg: 2 * piv - e.deg }); });
  let top = n0; for (let i = n0 + 1; i + 1 < out.length; ++i) if (out[i].deg > out[top].deg) top = i;
  if (top + 1 < out.length) { hi = -99; out.forEach((e, i) => { if (i !== top && e.deg > hi) hi = e.deg; }); out[top].deg = hi + 1; }
  const last = out[out.length - 1]; last.deg = 0; last.len = BN - last.at;
  return out.map(e => { let d = e.deg; while (d < -14) d += 7; while (d > 21) d -= 7; return { ...e, deg: d }; });
}
/** @param {BandLineNote[]} src @param {number} rung @param {number} BN @param {number} BT @returns {BandLineNote[]} */
function ladder(src, rung, BN, BT) {                   // the solo ladder: four wheels at four rates
  const SHAPE = ['NONE', 'ROT2', 'EX8', 'INV', 'PIT4', 'REV', 'GAT2'], COLOUR = ['NONE', 'WIDE', 'NONE', 'TIGHT', 'EX4', 'NONE', 'ROT5'];
  const DENS = ['NONE', 'REP2', 'THIN3', 'DENS4'], LEVEL = ['NONE', 'TRP1', 'TRM2'];
  let g = new Array(BN).fill(0), d = new Array(BN).fill(0);
  for (let i = 0, j = 0; i < BN; ++i) { if (j < src.length && src[j].at === i) { g[i] = 1; j++; } d[i] = j ? src[j - 1].deg : src.length ? src[0].deg : 0; }
  /** @param {string} o */
  const op = o => {
    const g2 = g.slice(), d2 = d.slice();
    for (let i = 0; i < BN; ++i) switch (o) {
      case 'ROT2': g[i] = g2[(i + 2) % BN]; d[i] = d2[(i + 2) % BN]; break;
      case 'ROT5': g[i] = g2[(i + 5) % BN]; d[i] = d2[(i + 5) % BN]; break;
      case 'EX8': g[i] = g2[i % (BN / 2)]; d[i] = d2[i % (BN / 2)]; break;
      case 'EX4': g[i] = g2[i % BT]; d[i] = d2[i % BT]; break;
      case 'INV': d[i] = 4 - d2[i]; break;
      case 'PIT4': d[i] = d2[(i + BT) % BN]; break;
      case 'REV': g[i] = g2[BN - 1 - i]; d[i] = d2[BN - 1 - i]; break;
      case 'GAT2': g[i] = g2[(i + 2) % BN]; break;
      case 'WIDE': d[i] = d2[i] * 2; break;
      case 'TIGHT': d[i] = Math.trunc(d2[i] / 2); break;
      case 'REP2': if (!g2[i] && i >= 2 && g2[i - 2] && (i + 1 >= BN || !g2[i - 1])) g[i] = 1; break;
      case 'THIN3': if ((i + 1) % 3 === 0) g[i] = 0; break;
      case 'DENS4': if ((i + 1) % BT === 0) g[i] = 1; break;
      case 'TRP1': d[i] = d2[i] + 1; break;
      case 'TRM2': d[i] = d2[i] - 2; break;
    }
  };
  op(SHAPE[idiv(rung, 2) % SHAPE.length]); op(COLOUR[idiv(rung, 8) % COLOUR.length]); op(DENS[rung % DENS.length]); op(LEVEL[idiv(rung, 4) % LEVEL.length]);
  const out = /** @type {BandLineNote[]} */ ([]); for (let i = 0; i < BN; ++i) if (g[i]) out.push(/** @type {BandLineNote} */ ({ at: i, deg: d[i] }));   // (its len below)
  out.forEach((e, i) => { const room = (i + 1 < out.length ? out[i + 1].at : BN) - e.at; e.len = Math.min(4, room); });
  return out;
}
// DEVELOP: the devices a figure comes back with (same .34, shorter .13, later .12, longer .11, doubled .09, pickup .07, no pickup .06)
const DEV = /** @type {BandDevice[]} */ (['SAME', 'SHORTER', 'LATER', 'LONGER', 'DOUBLED', 'PICKUP', 'NOPICK']), DEVW = [34, 13, 12, 11, 9, 7, 6];
/** @param {number} seed @param {number} si @param {number} m */
function device(seed, si, m) { let r = hash(seed, si, m) % 92, d = 0; while (d < 6 && r >= DEVW[d]) r -= DEVW[d++]; return DEV[d]; }
/** @param {BandLineNote[]} l @param {BandDevice} dev @param {number} BN @returns {[string, BandLineNote[]]} */
function develop(l, dev, BN) {
  const o = l.map(e => ({ ...e })), p = clamp(o.slice(1).reduce((a, e, i) => Math.min(a, e.at - o[i].at), BN), 1, BN / 2), mask = maskOf(o, BN);
  switch (dev) {
    case 'SHORTER': if (o.length < 3) return ['THEME', l]; o.pop(); o[o.length - 1].len = BN - o[o.length - 1].at; return ['SHORTER', o];
    case 'NOPICK': if (o.length < 3) return ['THEME', l]; return ['NO PICK', o.slice(1)];
    case 'LONGER': for (let i = 1; i <= p; ++i) { const last = o[o.length - 1], at = last.at + i; if (at < BN && !mask[at]) { last.len = i; o.push({ ...last, at, len: BN - at }); return ['LONGER', o]; } } return ['THEME', l];
    case 'PICKUP': for (const at of [o.length ? o[0].at - p : -1, o.length ? o[0].at - 1 : -1]) if (at >= 0 && !mask[at]) return ['PICKUP', [{ at, deg: o[0].deg - 1, len: o[0].at - at }].concat(o)]; return ['THEME', l];
    case 'LATER': { let q = p; const even = o.slice(2).every((e, i) => e.at - o[i + 1].at === o[1].at - o[0].at); if (even && q > 1) q = idiv(q, 2); const n = o.map(e => ({ ...e, at: (e.at + q) % BN })).sort((a, b) => a.at - b.at); n.forEach((e, i) => { const room = (i + 1 < n.length ? n[i + 1].at : BN) - e.at; if (e.len > room) e.len = room; }); return ['LATER', n]; }
    case 'DOUBLED': { const n = /** @type {BandLineNote[]} */ ([]); o.forEach(e => { for (let k = 0; k < 2; ++k) n.push({ ...e, at: idiv(e.at, 2) + BN / 2 * k, len: Math.max(1, idiv(e.len, 2)) }); }); n.sort((a, b) => a.at - b.at); return ['DOUBLED', n]; }
  }
  return ['THEME', l];
}

// ---- a member's whole part across the song: per bar, notes { s, n, l, v, a, g, r } and a word
const ST_LOW = [36, 31, 53, 62];
const RANGE = [[0, 127], [28, 64], [40, 88], [52, 84]];   // each member's notes, by default, folded by octaves into these
// each instrument's natural range (MIDI notes), where it is not its chair's default: no lead above C6 but a flute, a bell and the like
B.RANGES = {
  'Flute, sampled': [60, 96], 'Pan flute, sampled': [55, 91], 'Recorder, sampled': [60, 93], 'Tin whistle, sampled': [62, 96], 'Shakuhachi, sampled': [55, 88], 'Breath and sine': [55, 88],
  'FM bell': [55, 96], 'Ring-mod bell': [55, 96], 'Tubular bells, sampled': [55, 84], 'Glass harmonica': [55, 96], 'Vibraphone, FM': [53, 89], 'Marimba, sampled': [45, 96], 'Music box, sampled': [60, 100],
  'Bell tree, sampled': [60, 100], 'Gamelan, FM': [55, 91], 'Steel pans, sampled': [55, 89], 'Crushed arp pluck': [48, 96], 'Violin, sampled': [55, 91], 'Fiddle, sampled': [55, 88], 'Oboe, sampled': [58, 88],
  'Saw lead': [48, 88], 'Square lead': [50, 88], 'Sync lead': [48, 88], 'Pulse lead': [50, 88], 'Gliding lead guitar': [52, 88], 'Tremolo guitar, sampled': [47, 84],
  'Tenor sax, sampled': [44, 75], 'Alto sax, sampled': [49, 80], 'Baritone sax, sampled': [36, 69], 'Clarinet, sampled': [50, 86], 'Trumpet, sampled': [54, 82],
  'Brass section, sampled': [46, 82], 'French horn, sampled': [41, 77], 'Tuba, sampled': [28, 58], 'Trombone, sampled': [40, 72], 'Cello, sampled': [36, 76], 'Low cello, sampled': [28, 55], 'Shehnai, sampled': [55, 84], 'Erhu, synth': [55, 86], 'Melodica, sampled': [53, 84],
  'Lead singer, sung': [48, 74], 'Baritone, sung': [43, 64], 'Bass, sung': [38, 60], 'Tenor, sung': [48, 69], 'Mezzo-soprano, sung': [53, 74], 'Cantor, sung': [38, 58], 'Schola, sung': [38, 58], 'Low chant, sung': [36, 52], 'Organum pair, sung': [38, 58], 'Contralto, sung': [50, 71], 'Tenor duet, sung': [48, 69], 'Alto trio, sung': [50, 71],
  'Chorus, sung': [53, 79], 'Wide choir, sung': [53, 79], 'Chorus of women, sung': [53, 79], 'Chorus of men, sung': [38, 58],
  'Soprano quartet, sung': [55, 79], 'Soprano, sung': [55, 76], 'Robot, spoken': [45, 72], 'Bass choir, sung': [36, 55], 'Talking bass': [28, 55],
  'Nylon guitar, sampled': [40, 84], 'Steel guitar, sampled': [40, 84], 'Clean guitar, sampled': [40, 84], 'Jazz guitar, sampled': [40, 84], 'Crunch guitar, sampled': [40, 84], 'Driven guitar, sampled': [40, 84],
  'Fuzz guitar, sampled': [40, 84], 'Wah guitar, sampled': [40, 84], 'Guitar wall': [40, 84], 'Sitar, sampled': [48, 84], 'Banjo, sampled': [48, 84], 'Oud, sampled': [43, 79], 'Lute, synth': [43, 79], 'Koto, sampled': [48, 88],
  'Shamisen, sampled': [48, 84], 'Harp, sampled': [36, 96], 'Grand piano, sampled': [36, 96], 'Tine piano, FM': [40, 88], 'FM piano, sampled': [40, 88], 'Harpsichord, sampled': [41, 89], 'Accordion, sampled': [48, 84], 'Harmonium, sampled': [45, 84],
};
for (const [as, of] of [['Scooped tenor, sampled', 'Tenor sax, sampled'], ['Scooped alto, sampled', 'Alto sax, sampled'], ['Ringing nylon guitar', 'Nylon guitar, sampled']]) B.RANGES[as] = B.RANGES[of];
// the instruments of docs/HANDS.md and docs/MORE-INSTRUMENTS.md: where a player of each one stays
Object.assign(B.RANGES, {
  'Ney, model': [57, 84], 'Kaval, model': [62, 91], 'Quena, model': [67, 93], 'Tin whistle, model': [74, 97],
  'Uilleann pipes, model': [62, 86], 'Cornett, model': [57, 82], 'Khaen, model': [57, 86], 'Sho, model': [69, 90],
  'Qanun, model': [45, 88], 'Bouzouki, model': [48, 86], 'Saz, model': [50, 86], 'Theorbo, model': [31, 69],
  'Resonator guitar, model': [43, 80], 'Pedal steel, model': [47, 88], 'Cavaquinho, model': [62, 88], 'Charango, model': [67, 93],
  'Tres, model': [55, 84], 'Tumbi, model': [62, 76], 'Jaw harp, model': [60, 88], 'Plucked cello, model': [36, 69],
  'Biwa, model': [40, 76], 'Pipa, model': [45, 88], 'Guqin, model': [36, 74], 'Guzheng, model': [38, 86],
  'Erhu, model': [62, 88], 'Jinghu, model': [69, 91], 'Sarangi, model': [48, 81], 'Bass viol, model': [38, 76],
  'Bassoon, model': [34, 74], // (two songs have it for their bass, and sent it under its lowest note)
  'Plunger trumpet, model': [54, 82], 'Plunger trombone, model': [40, 72],
  'Saron, model': [60, 79], 'Kenong, model': [55, 76], 'Gong ageng, model': [31, 55],
});
// one model that stands for several sizes, or sounds an octave up in its harmonics: a seat's octave is the next size
B.SIZES = new Set(['Saron, model', 'Kenong, model', 'Guqin, model']);
// more instruments an extra player holds (the four keep to their chairs' ranges with these)
B.REACH = {
  'Viola, model': [48, 84], 'Viola section, model': [48, 84], 'Violin section, model': [55, 91], 'Cello section, model': [36, 76],
  'Bass section, model': [28, 55], 'Fiddle, model': [55, 88], 'Mandolin, model': [55, 88], 'Twelve-string, model': [40, 84],
  'Ukulele, model': [60, 88], 'Dulcimer, model': [48, 88], 'Tanpura, synth': [36, 60], 'Buzzing lyre, synth': [36, 64], 'Harmonica, model': [60, 93],
  'Soprano sax, model': [56, 87], 'Growl tenor sax, model': [44, 75], 'Funk alto sax, model': [49, 80],
  'Muted trumpet, model': [54, 82], 'Flugelhorn, model': [52, 82], 'Piccolo, model': [74, 102],
  'Bass clarinet, model': [34, 75], 'Contrabassoon, model': [22, 55], 'Bandoneon, model': [48, 88],
  'Glockenspiel, model': [72, 103], 'Celesta, model': [60, 100], 'Kettle drum, built': [36, 60],
};
B.RANGES['Layered grand, sampled'] = [21, 108];
B.RANGES['Upright piano, sampled'] = B.RANGES['Grand piano, sampled'];
for (const [was, now] of Object.entries(B.MODELLED)) if (B.RANGES[was]) B.RANGES[now] ||= B.RANGES[was]; // (the instrument is the same, and so is its range)
B.HIGH = new Set(Object.keys(B.RANGES).filter(k => B.RANGES[k][1] > 86));
B.rangeFor = (sound, m) => B.RANGES[sound] || RANGE[m];
// a bar into the range: the whole bar by octaves first (the contour kept), then any note still outside
/** @param {BandNote[]} notes @param {number[]} r */
function foldBar(notes, r) {
  if (!notes.length) return;
  let mx = Math.max(...notes.map(x => x.n)), mn = Math.min(...notes.map(x => x.n));
  while (mx > r[1] && mn - 12 >= r[0]) { notes.forEach(x => x.n -= 12); mx -= 12; mn -= 12; }
  while (mn < r[0] && mx + 12 <= r[1]) { notes.forEach(x => x.n += 12); mx += 12; mn += 12; }
  notes.forEach(x => { while (x.n > r[1]) x.n -= 12; while (x.n < r[0]) x.n += 12; });
}   // each member's notes, folded by octaves into these                       // each member's register: its tonic the first at or above
/** @param {BandSongCtx} K @param {BandForm} form @param {BandHarm[]} H @param {number} seed */
function composer(K, form, H, seed) {
  const { secs } = form, BN = K.BN, BT = K.BT, E8 = K.E8, total = form.total;
  /** @param {number} b */
  const secAt = b => { let i = 0; while (i + 1 < secs.length && b >= secs[i + 1].start) i++; return i; };
  /** @param {number} m */
  const tonic = m => ST_LOW[m] + mod(K.key - ST_LOW[m], 12);
  /** @param {number[]} sc @param {number} d */
  const degPitch = (sc, d) => { const l = sc.length, o = Math.floor(d / l); return 12 * o + sc[d - l * o]; };
  /** @param {BandGx} gx @param {number} m */
  const subjOf = (gx, m) => (gx.subjM && gx.subjM[m]) || gx.subj;   // (a member's own scale: the blues bass and chords in mixolydian under a blues-scale lead, section 28)
  /** @param {BandGx} gx @param {number} m @param {number} d */
  const degNote = (gx, m, d) => clamp(tonic(m) + degPitch(subjOf(gx, m), d), 0, 127);
  /** @param {number} s */
  const near6 = s => { s = mod(s, 12); return s > 5 ? s - 12 : s; };
  /** @param {BandGx} gx @param {number} m @param {number} deg @param {number} r */
  const onChord = (gx, m, deg, r) => (m === 3 && gx.leadStill) ? degNote(gx, m, deg) : gx.follow === 'DEG' ? degNote(gx, m, deg + (r > 3 ? r - 7 : r)) : gx.follow === 'SEMI' ? degNote(gx, m, deg) + near6(gx.mode[r]) : degNote(gx, m, deg);
  /** @param {number} n */
  const pcOf = n => mod(n - K.key, 12);
  /** @param {number} n @param {number[]} pc */
  const inChord = (n, pc) => pc.includes(pcOf(n));
  /** @param {BandGx} gx @param {number} n @param {number} m */
  const inScale = (gx, n, m) => subjOf(gx, m).includes(pcOf(n));
  /** @param {number} n @param {number[]} pc */
  const anchor = (n, pc) => { for (let d = 1; d <= 2; ++d) { if (inChord(n - d, pc)) return n - d; if (inChord(n + d, pc)) return n + d; } return n; };
  const accents = B.pulse(K.meter).starts;
  /** @param {number} at */
  const stress = at => K.free ? 0 : at === 0 ? 16 : BT === 2 ? (accents.includes(at) ? 10 : at % 2 ? -8 : 0) : at === BN / 2 && (BN / BT) % 2 === 0 ? 10 : at % BT === 0 ? 5 : BT === 4 && at % 2 ? -8 : BT === 3 ? -4 : 0;
  /** @param {BandGx} gx @param {BandSection} s */
  const trade = (gx, s) => (s.own?.lead || s.role !== 'SOLO' || /** @type {number} */ (s.solo) < 1 || s.bars < 8) ? 0 : gx.plan === 'HEAD' ? 2 : gx.walk ? 1 : 0;
  /** @param {BandGx} gx @param {BandSection} s @param {number} inn */
  const answers = (gx, s, inn) => s.role === 'CHORUS' || (s.role === 'DROP' && inn >= s.bars / 2) || (s.role === 'HEAD' && s.bars >= 8 && inn >= s.bars / 2 && inn < s.bars * 3 / 4) || (s.role === 'VERSE' && gx.plan === 'BLUES' && s.bars === 12 && inn >= 8);
  const pad = [0, 0, 0];

  const SEATED = ['drums', 'bass', 'chords', 'lead'];
  // an intro, a break or an ending thins the band. In a genre's own form a player that the section names plays all of its
  // part there, and so does one with a line written out: the section is then written as it plays
  /** @param {BandSection} s @param {number} m */
  const asWritten = (s, m) => !!s.gx.own && (m === 3 && !!s.own?.lead || (['INTRO', 'BREAK', 'TAG', 'OUTRO'].includes(s.role) || s.role === 'BUILD' && m > 0 && !!s.with) && (s.with ? m === 3 || s.with.includes(SEATED[m]) : (m === 1 || m === 2) && !(m === 1 ? s.gx.bassline : s.gx.comping)));
  // a pitched member's bar (stellate_render.c st_pitched): what it plays, the section's treatment, then its notes
  /** @param {BandPitched} m @param {number} bar @param {((at: number) => Set<number>) | null} sounding @returns {BandPart} */
  function pitched(m, bar, sounding) {
    const si = secAt(bar), s0 = secs[si], gx = s0.gx, inn = bar - s0.start, hm = H[bar];
    // the style's intro (section 28): a drum intro or a count-in alone, a riff intro the third chair's theme alone (the
    // bass in on its last bar); a fading outro plays the chorus out
    const ir = s0.role === 'INTRO' && gx.dr && !gx.chant && !gx.own ? gx.dr.intro : null, full = asWritten(s0, m);
    if ((ir === 'DRUMS' || ir === 'COUNT') && !(gx.flags.has('NOKIT') && !gx.forceKit)) return { notes: [], w: 'OUT' };
    const riff = ir === 'RIFF' && gx.TH[2].n.length;
    if (riff && (m === 3 || (m === 1 && inn + 1 < s0.bars))) return { notes: [], w: 'OUT' };
    const s = s0.fade || full || (riff && m === 2) ? Object.assign({}, s0, { role: s0.fade ? 'CHORUS' : 'VERSE' }) : s0;
    const TM = /** @type {{ n: BandLineNote[], bars?: BandLineNote[][] }} */ (seqAt(s0, m, inn));   // (the bar's variation of the theme, or the theme)
    const tb = TM.bars, th = tb && tb.length > 1 ? tb[inn % tb.length] : TM.n;   // (a theme of two bars: the bar of it this is)
    /** @type {{ m: number, w: string, stab: boolean, pad: boolean, picked: boolean, soloing: boolean, r: number, a: number, l: BandLineNote[], answering: boolean, rap?: boolean, pedal?: boolean }} */
    const c = { m, w: 'THEME', stab: false, pad: false, picked: false, soloing: false, r: hm.r, a: hm.a || 0, l: th.map(e => ({ ...e })), answering: false };
    if (m === 3 || gx.g.writes === m) { const line = asLine(m, s0, s, inn); if (line) return line; }
    if (!th.length) return { notes: [], w: 'OUT' };
    // rap: the MC's verses are a flow on the bar, the pitch near one note (the hook is sung)
    if (m === 3 && gx.rap && ['VERSE', 'BRIDGE'].includes(s.role)) { c.l = rapped(gx, s, inn).map((/** @type {BandLineNote} */ e) => ({ ...e })); c.w = 'RAPS'; c.rap = true; }
    if (s.role === 'SOLO') {                           // the soloist: the keys first, then the lead, in turn
      const tr = trade(gx, s), turn = idiv(inn, 4) % 2;
      if (tr === 2 && turn) return { notes: [], w: 'OUT' };
      c.soloing = s.own?.lead ? m === 3 : tr === 1 ? (turn === 0) === (m === 2) : (/** @type {number} */ (s.solo) % 2 === 0) === (m === 2);
    }
    if (gx.chant && m < 3) {                           // chant: the basses hold the final (the ison), the drone its fifth
      const r0 = onChord(gx, m, 0, 0), notes = m === 1 ? [{ s: 0, n: r0, l: BN, v: 70 }] : [r0, r0 + 7, r0 + 12].map(n => ({ s: 0, n, l: BN, v: 64 }));
      return { notes: s.role === 'INTRO' && m === 1 && inn < 2 ? [] : notes, w: m === 1 ? 'PEDAL' : 'DRONE' };
    }
    if (gx.tune && (m === 3 || c.soloing) && !c.rap) return m === 3 && s.role === 'SOLO' && !c.soloing ? { notes: [], w: 'OUT' } : tuned(m, bar, sounding);
    const walking = gx.walk && (s.role === 'SOLO' || s.role === 'BRIDGE' || (s.role === 'HEAD' && s.nth));
    if (m === 1 && gx.bassline && !walking && !['INTRO', 'BREAK', 'TAG', 'OUTRO', 'BUILD'].includes(s.role)) return laid(1, bar, s);
    if (m === 2 && gx.comping && !c.soloing && !['INTRO', 'BREAK', 'OUTRO', 'BUILD'].includes(s.role)) return laid(2, bar, s);
    if (m === 1) {                                     // the bass: a pedal, eighths, the walk
      if (['INTRO', 'BREAK', 'TAG', 'OUTRO'].includes(s.role)) {   // the pedal: the tonic, or the chord's root where the chord has no tonic in it
        c.w = 'PEDAL'; c.l = [{ at: 0, len: BN / 2 - 1, deg: 0 }, { at: BN / 2, len: BN / 2 - 1, deg: 0 }];
        if (hm.pc.includes(0) && hm.pc2.includes(0)) c.r = c.a = 0; c.pedal = true;
      }
      else if (s.role === 'BUILD') { c.w = 'EIGHTHS'; c.l = []; for (let i = 0; i < BN / E8; ++i) c.l.push({ at: E8 * i, len: 1, deg: 0 }); }
      else if (walking) {
        const root = onChord(gx, 1, 0, hm.r) + (hm.a || 0), nr = onChord(gx, 1, 0, hm.rn) + (hm.an || 0), pc = hm.pc;
        let a = 0; for (let i = 1; i < pc.length; ++i) if (pc[i] !== pc[0]) { a = i; break; }
        const b = pc.length > 3 && inn % 2 ? 3 : 2, nn = [root, root + mod((pc[inn % 2 ? 2 : a] ?? pc[a]) - pc[0], 12),
          hm.split ? onChord(gx, 1, 0, hm.r2) + (hm.a2 || 0) : root + mod((pc[b] ?? pc[0]) - pc[0], 12), nr - 1];
        if (!inScale(gx, nn[3], 1) && !gx.mode.includes(pcOf(nn[3]))) nn[3] = nr - 2;      // (a step under, when a semitone would leave the key)
        while (nn[3] < nn[2] - 6) nn[3] += 12; while (nn[3] > nn[2] + 6) nn[3] -= 12;
        const notes = /** @type {BandNote[]} */ ([]);
        for (let i = 0; i < BN / BT; ++i) { let y = BN / BT === 3 && i === 2 ? nn[3] : nn[i % nn.length]; y = y < 28 ? y + 12 : y > 62 ? y - 12 : y; notes.push({ s: BT * i, n: y, l: BT, v: clamp(Math.round((i ? 80 : 100) * (0.75 + s.level / 400)), 1, 126) }); }
        return { notes, w: 'WALKS' };
      }
    } else if (m === 2 && !c.soloing) {                // the third chair: the guitarist's jobs, or the keys' chords
      if (gx.amp) {
        c.stab = true;
        if ((s.role === 'INTRO' && DRIVEN(gx.amp)) || s.role === 'BUILD') { c.w = 'CHUGS'; c.picked = true; }
        else if (s.role === 'BRIDGE') { c.w = 'PICKS'; c.picked = true; }
        else if (['INTRO', 'BREAK', 'OUTRO'].includes(s.role)) { c.w = 'RINGS'; c.pad = true; }
      } else {
        c.stab = gx.stab;
        if (['INTRO', 'BRIDGE', 'BREAK', 'OUTRO'].includes(s.role)) { c.w = 'PADS'; c.pad = true; }
      }
    }
    if ((m === 3 || c.soloing) && !c.rap) {            // the lead (or the keys' solo): the sentence, the return ladder; a solo
      if (c.soloing) { const base = /** @type {number} */ (s.solo) * (s.bars > 4 ? s.bars - 4 : 1); c.l = ladder(th, base + inn, BN, BT); c.w = 'SOLO'; }
      else {
        let src = th;
        if (answers(gx, s, inn)) { src = answer(th, BN, BT); c.answering = true; }
        let back;
        switch (s.role) {
          case 'INTRO': case 'BUILD': case 'SOLO': return { notes: [], w: 'OUT' };
          case 'BRIDGE': back = 4; break;
          case 'BREAK': case 'TAG': back = 3; break;
          case 'OUTRO': back = 2; break;
          default: back = s.nth === 0 ? 0 : s.nth === 1 ? 1 : s.nth % 2 ? 2 : 1;
        }
        if (back === 2) { c.l = aug(src, inn, BN); c.w = 'SLOW'; }
        else if (back === 3) { c.l = frag(src, inn % 4, BN); c.w = inn % 4 ? 'OUT' : 'HEAD'; }
        else {
          const sr = SENT[mod(gx.sent, 4)][inn % 8];
          c.l = fit(src, derive(maskOf(src, BN), sr), BN);
          c.w = sr === 0 ? (c.answering ? 'ANSWER' : 'THEME') : ['THEME', 'AGAIN', 'GROWS', 'LANDS', 'CARRIES'][sr];
          if (sr === SN.LAND && c.l.length) { c.l[0].deg = 0; c.l[0].len = BN - c.l[0].at; }
          if (inn % 4 === 1 && c.l.length) c.l[c.l.length - 1].deg = 4;    // the question's last note: the fifth
          if (back === 1) { up(c.l, 1); c.w = 'UP'; } else if (back === 4) { inv(c.l); c.w = 'FLIPPED'; }
        }
      }
    }
    if (c.picked) {                                    // written whole: the guitarist's eighths from the chord
      const ARP = [0, 1, 2, 1, 2, 3, 2, 1], chugs = c.w === 'CHUGS', root = onChord(gx, 2, 0, c.r) + c.a - (chugs ? 12 : 0), notes = /** @type {BandNote[]} */ ([]);
      for (let i = 0; i < BN / E8; ++i) {
        const two = hm.split && E8 * i >= BN / 2, pp = two ? hm.pc2 : hm.pc, t = chugs ? 0 : ARP[i % 8] % pp.length;
        let n = (two ? onChord(gx, 2, 0, hm.r2) + (hm.a2 || 0) - (chugs ? 12 : 0) : root) + mod(pp[t] - pp[0], 12) + (c.w === 'PICKS' && ARP[i % 8] >= pp.length ? 12 : 0);
        if (n < 40) n += 12;
        notes.push({ s: E8 * i, n, l: chugs ? 1 : E8, v: clamp(62 + idiv(s.level, 3) + (chugs && i % 2 ? -14 : 0) + stress(E8 * i), 1, 126) });
      }
      return { notes, w: c.w };
    }
    if (c.pad) {                                       // written whole: one chord held, voice-led from the last
      const notes = /** @type {BandNote[]} */ ([]);
      for (let half = 0; half < 1 + (hm.split ? 1 : 0); ++half) {
        const pp = half ? hm.pc2 : hm.pc, nn = /** @type {number[]} */ ([]);
        if (m === 2 && DRIVEN(gx.amp)) {               // a driven amp rings a power chord, never a muddy triad
          let rt = pad[0] || 55; while (rt > 40 && pcOf(rt) !== pp[0]) rt--; while (rt < 40) rt += 12;
          while (rt > 56) rt -= 12;
          nn.push(rt, rt + 7); pad[0] = rt; pad[1] = rt + 7; pad[2] = rt + 12;
        } else {
          for (let i = 0; i < 3; ++i) {
            const cur = pad[i] || 55 + 4 * i; let best = cur, bd = 99;
            for (let k = cur - 6; k <= cur + 6; ++k) { const d = Math.abs(k - cur); if (!nn.some(q => mod(k - q, 12) === 0) && inChord(k, pp) && d < bd) { bd = d; best = k; } }
            nn.push(best); pad[i] = best;
          }
        }
        nn.forEach(n => notes.push({ s: half * BN / 2, n, l: hm.split ? BN / 2 : BN, v: clamp(60 + idiv(s.level, 3), 1, 126) }));
      }
      return { notes, w: c.w };
    }
    // comping under a busy lead: on the beats only
    if (m === 2 && c.stab && c.w === 'THEME' && !c.soloing && ['VERSE', 'CHORUS', 'HEAD'].includes(s.role) && gx.TH[3].n.length >= 7) {
      const kept = c.l.filter((e, j) => e.at % BT === 0); if (kept.length < c.l.length) { c.l = kept.length ? kept : c.l.slice(-1); c.w = 'SPARSER'; }
    }
    // the pickup into a section the lead states its theme in
    if (m === 3 && !c.soloing && inn + 1 === s.bars && si + 1 < secs.length) {
      const nx = secs[si + 1], nt = nx.gx.TH[3].n;
      if (['VERSE', 'CHORUS', 'HEAD'].includes(nx.role) && nt.length && nt[0].at === 0 && (!c.l.length || c.l[c.l.length - 1].at + c.l[c.l.length - 1].len <= BN - BT) && hash(bar, 3, 31) % 3) {
        const a = BN - BT + (BT === 4 ? 2 : 1);
        c.l.push({ at: a, len: 1, deg: nt[0].deg - 2 }, { at: a + 1, len: BN - a - 1, deg: nt[0].deg - 1 });
        if (['LANDS', 'CARRIES', 'THEME', 'OUT'].includes(c.w)) c.w = 'PICKUP';
      }
    }
    // the figure back, developed every other bar
    if ((m === 1 || m === 2) && c.w === 'THEME' && !c.soloing && s.nth && inn % 2 === 1 && ['VERSE', 'CHORUS', 'HEAD', 'DROP'].includes(s.role)) [c.w, c.l] = develop(c.l, device(seed, si, m), BN);
    // the notes onto the chords: the guard, the ear, the voicing
    const vel0 = 58 + idiv(s.level * 2, 5), top = Math.max(-99, ...c.l.map(e => e.deg)), notes = /** @type {BandNote[]} */ ([]);
    c.l.forEach((e, i) => {
      const two = hm.split && e.at >= BN / 2, beat = e.at % BT === 0 || idiv(e.at, BT) !== idiv(e.at + e.len - 1, BT);
      let rr = two ? hm.r2 : c.r, n = onChord(gx, m, e.deg, rr) + (two ? hm.a2 || 0 : c.a), pp = two ? hm.pc2 : hm.pc;
      if (m === 1 && i + 1 === c.l.length && e.at >= BN - BT && hm.rn !== rr && gx.follow !== 'NONE' && hash(bar, 1, 3) % 2 === 0) n = onChord(gx, 1, -1, hm.rn) + (hm.an || 0);  // leaning in
      if (c.stab && e.at + E8 >= BN && hm.rn !== rr && gx.follow !== 'NONE') { n = onChord(gx, m, e.deg, hm.rn) + (hm.an || 0); pp = hm.pcn; }                          // a push
      if (gx.chant) {}                                 // (the cantor sings the mode, free over the drone)
      else if (gx.blue && m === 3 && inScale(gx, n, m)) {}   // (the blues: the lead's blue notes stay, a b3 over the major I7 is the point)
      else if ((gx.anchor || hm.lean) && e.len > (hm.lean ? (m === 3 ? 1 : 0) : 2) && !inChord(n, pp)) n = anchor(n, pp);
      else if (!inChord(n, pp) && (!inScale(gx, n, m) || (e.len >= 2 && (e.at % BT === 0 || e.len >= BT)) || (beat && (inChord(n + 1, pp) || inChord(n - 1, pp))))) n = anchor(n, pp);
      if (m === 1) n = n < 28 ? n + 12 : n > 64 ? n - 12 : n;
      if (m === 3 && beat && sounding && !(gx.blue && [3, 6, 10].includes(pcOf(n)))) {               // the ear: off a semitone clash with the bass and the keys
        const at = e.at % BT ? (idiv(e.at, BT) + 1) * BT : e.at, pcs = sounding(at);
        /** @param {number} x */
        const semi = x => pcs.has(mod(x + 1, 12)) || pcs.has(mod(x + 11, 12));
        if (semi(n)) { let best = n, bd = 99; for (let cand = n - 2; cand <= n + 2; ++cand) { const d = Math.abs(cand - n); if (inChord(cand, pp) && !semi(cand) && d < bd) { bd = d; best = cand; } } n = best; }
      }
      let v = vel0 + stress(e.at) + (e.deg === top && m === 3 && !c.rap ? 8 : 0) + (c.rap && BT === 4 && (e.at === BT || e.at === 3 * BT) ? 10 : 0);
      const nn = [clamp(n, 0, 127)];
      if (c.stab && m === 2 && DRIVEN(gx.amp)) {      // a driven amp: the power chord on the chord's root
        let rt = nn[0]; while (rt > 0 && pcOf(rt) !== pp[0]) rt--; if (nn[0] - rt > 7) rt += 12;
        nn[0] = rt; nn.push(rt + 7);   // (a power chord: the root and a perfect fifth, whatever the chord's own fifth: section 28)
      } else if (c.stab) {                             // the note on top, chord tones under it
        const most = m === 2 && gx.amp ? 2 : 3;
        if (!inChord(n, pp)) nn[0] = anchor(n, pp);
        for (let k = nn[0] - 1; k > nn[0] - 12 && nn.length < most; --k) if (inChord(k, pp) && mod(k - nn[0], 12)) nn.push(k);
      }
      if (m === 3 && nn.length === 1 && gx.flags.has('HARM') && !gx.blue && (s.role === 'CHORUS' || s.role === 'DROP' || (s.role === 'HEAD' && s.nth)) && c.w !== 'SOLO' && hash(bar, e.at, 21) % 10 < 6) {
        let h = nn[0] + 3; while (h < nn[0] + 6 && !inChord(h, pp)) h++;
        if (inChord(h, pp)) { nn.push(h); v -= v > 20 ? 10 : 0; }
      }
      v = clamp(v, 1, 126);
      for (let k = 0; k < nn.length; ++k) { while (nn[k] > RANGE[m][1]) nn[k] -= 12; while (nn[k] < RANGE[m][0]) nn[k] += 12; }   // (a solo climbs: kept in the member's range)
      if (m === 3 && gx.flags.has('TREM') && e.len >= 2) { for (let k = 0; k < e.len && e.at + k < BN; ++k) notes.push({ s: e.at + k, n: nn[0], l: 1, v: v - (k ? 10 : 0), r: 2 }); return; }
      nn.forEach(x => notes.push({ s: e.at, n: x, l: Math.max(1, e.len), v, .../** @type {any} */ (e).o ? { o: /** @type {any} */ (e).o } : {} }));
      if (m === 1 && gx.flags.has('ACID')) {           // the acid line: into the next note a slide (now and then), the beats accented
        const nx = c.l[i + 1], me = notes[notes.length - 1];
        if (nx && nx.at === e.at + e.len && hash(bar, e.at, 37) % 3) me.slideNext = 1;
        if (e.at % BT === 0 && hash(bar, e.at, 39) % 2 === 0) me.a = 1;
      }
    });
    notes.forEach((x, i) => { if (x.slideNext) { const nx = notes[i + 1]; if (nx) { nx.g = 1; x.l = Math.max(x.l, nx.s - x.s); } delete x.slideNext; } });
    return { notes, w: c.l.length ? c.w : 'OUT' };
  }

  // a line played as it is written: the section's own, or the genre's where its lead plays as written. Nothing in it is
  // varied, drawn to the chord or cut; it keeps one octave from its first note to its last
  /** @param {number} m @param {BandSection} s0 @param {BandSection} s as it plays @param {number} inn @returns {BandPart | null} */
  function asLine(m, s0, s, inn) {
    const gx = s0.gx, line = gx.line1 || (gx.written && !['INTRO', 'BUILD', 'SOLO', 'BREAK'].includes(s.role) ? gx.written : null);
    if (!line) return null;
    const pitch = (/** @type {any} */ e) => degNote(gx, 3, e.deg) + (e.alt || 0), [by] = once('line/' + (gx.key || gx.name), () => {
      const range = B.castRange(gx.g, m), all = line.flat().map(pitch), out = (/** @type {number} */ o) => all.filter(n => n + o < range[0] || n + o > range[1]).length;
      return [[0, -12, 12, -24, 24].reduce((a, b) => out(b) < out(a) ? b : a)]; });
    const vel = 62 + idiv(s.level * 2, 5), notes = line[inn % line.length].map(e => /** @type {BandNote} */ ({ s: e.at, n: clamp(pitch(e) + by, 0, 127), l: e.len, v: clamp(vel + stress(e.at), 1, 126) }));
    return { notes, w: notes.length ? 'WRITTEN' : 'OUT' };
  }

  // the bass line, the chords, the groove and the flow, from their generators: made once for a kind of section, four bars that go round
  const rowsMade = /** @type {Map<string, any[]>} */ (new Map());
  /** @param {string} key @param {() => any[]} make @returns {any[]} */
  const once = (key, make) => { let l = rowsMade.get(key); if (!l) rowsMade.set(key, l = make()); return l; };
  /** @param {BandSection} s */
  const kindOf = s => phraseKind(s.role);
  /** @param {BandGx} gx @param {BandSection} s @param {number} inn */
  const rapped = (gx, s, inn) => once('flow/' + (gx.key || gx.name) + s.role + s.nth, () => generators().flow.compose(gx.g.flow || {}, { seed: gx.g.flow?.seed ?? seed, nth: s.nth + (s.role === 'BRIDGE' ? 9 : 0), N: BN, BT }))[inn % 8];
  /** @param {BandGx} gx @param {BandDrumMask} t @param {BandSection} s @param {number} inn @returns {{ hit: number[], soft: number[] }} */
  function grooved(gx, t, s, inn) {
    const key = 'beat/' + (gx.key || gx.name) + '/' + kindOf(s) + '/' + t.hit.join(), rows = once(key, () => {
      return beatPhrase(gx.beat, t, seed, kindOf(s), BN, BT).map((/** @type {any} */ b) => { const hit = Array(BN).fill(0); for (const ln in b) if (ln !== 'soft') for (const i of b[ln]) hit[i] |= 1 << LANES.indexOf(ln); return { hit, soft: b.soft }; }); });
    return rows[inn % 4];
  }
  /** a degree over a chord's root, as a note: the chord's own third, fifth and seventh where it has them @param {BandGx} gx @param {BandPitched} m @param {number} deg @param {number} r @param {number[] | null} pp */
  function overRoot(gx, m, deg, r, pp) {
    const n = tonic(m) + degPitch(gx.mode, (r > 3 ? r - 7 : r) + deg), k = mod(deg, 7), pc = !pp ? null : k === 0 ? pp[0] : pp.length < 3 ? (k === 4 ? pp[1] : null) : k === 2 ? pp[1] : k === 4 ? pp[2] : k === 6 && pp.length > 3 ? pp[3] : null;
    const mine = (/** @type {number} */ x) => { if (!stationary(gx)) return x; for (const d of [0, 1, -1, 2, -2]) if (inScale(gx, x + d, m)) return x + d; return x; };   // (a mode with no changes keeps to its own notes)
    if (pc != null) return mine(n + near6(pc - pcOf(n)));
    if (stationary(gx)) return mine(n);
    if (gx.subj.length === 5 && !inScale(gx, n, m)) return inScale(gx, n - 1, m) ? n - 1 : n + 1;   // (a tradition of five notes passes through those)
    return n;
  }
  /** @param {1 | 2} m @param {number} bar @param {BandSection} s @returns {BandPart} */
  function laid(m, bar, s) {
    const gx = s.gx, hm = H[bar], inn = bar - s.start, G = m === 1 ? generators().bassline : generators().comping, how = m === 1 ? gx.bassline : gx.comping, still = gx.follow === 'NONE', driven = m === 2 && DRIVEN(gx.amp);
    const row = once(m + '/' + (gx.key || gx.name) + '/' + kindOf(s), () => G.compose(how, { seed: how?.seed ?? seed, kind: kindOf(s), N: BN, BT, starts: accents, kick: gx.TH[0].hit.flatMap((/** @type {number} */ x, /** @type {number} */ i) => x & LK && i < BN ? [i] : []) }))[inn % 4];
    const vel = 58 + idiv(s.level * 2, 5), notes = /** @type {BandNote[]} */ ([]), riffs = driven && G.params(how, BN).top?.root >= 4;
    row.forEach((/** @type {any} */ e, /** @type {number} */ i) => {
      const next = e.next && !still, two = hm.split && e.at >= BN / 2, r = still ? 0 : next ? hm.rn : two ? hm.r2 : hm.r, pp = next ? hm.pcn : two ? hm.pc2 : hm.pc, v = clamp(vel + stress(e.at) - (e.single ? 4 : 0), 1, 126);
      const add = (/** @type {number} */ n) => { const x = /** @type {BandNote} */ ({ s: e.at, n: clamp(n, 0, 127), l: Math.max(1, Math.min(e.len, BN - e.at)), v }); if (e.o) x.o = e.o; notes.push(x); return x; };
      const n = overRoot(gx, m, e.deg, r, still && hm.r !== 0 ? null : pp);
      if (m === 1) { const x = add(n), nx = row[i + 1]; if (gx.flags.has('ACID')) { if (nx && nx.at === e.at + e.len && hash(bar, e.at, 37) % 3) x.slideNext = 1; if (e.at % BT === 0 && hash(bar, e.at, 39) % 2 === 0) x.a = 1; } return; }
      if (e.single) { add(n); return; }
      if (driven) { let rt = riffs ? n : n; if (!riffs) while (rt > 0 && pcOf(rt) !== pp[0]) rt--; while (rt > 57) rt -= 12; while (rt < 40) rt += 12; add(rt); add(rt + 7); return; }
      const top = inChord(n, pp) || [1, 3, 5].includes(mod(e.deg, 7)) || !inScale(gx, n, m) || stationary(gx) ? n : anchor(n, pp), most = gx.amp ? 2 : 3; let have = 1; add(top);
      for (let k = top - (inChord(top, pp) ? 1 : 3); k > top - 14 && have < most; --k) if (inChord(k, pp) && mod(k - top, 12) && (!stationary(gx) || inScale(gx, k, m))) { add(k); ++have; }
    });
    if (m === 1 && notes.length) { const low = Math.min(...notes.map(x => x.n)), high = Math.max(...notes.map(x => x.n)); if (low < 28) notes.forEach(x => { x.n += high + 12 <= 64 || x.n < 28 ? 12 : 0; }); else if (high > 60 && low - 12 >= 28) notes.forEach(x => { x.n -= 12; }); }
    notes.forEach((x, i) => { if (x.slideNext) { const nx = notes[i + 1]; if (nx) { nx.g = 1; x.l = Math.max(x.l, nx.s - x.s); } delete x.slideNext; } });
    return { notes, w: notes.length ? 'THEME' : 'OUT' };
  }

  // the melody engine's bar: a section's tune is made once, over its chords, in what the player can reach
  const tunesMade = /** @type {Map<string, { bars: any[][], oct: number }>} */ (new Map());
  /** @param {BandPitched} m @param {BandGx} gx @param {BandSection} s @param {number} si @param {number} inn */
  function tuneBar(m, gx, s, si, inn) {
    const key = m + '/' + si; let t = tunesMade.get(key);
    if (!t) {
      const M = melody88(), scale = subjOf(gx, m), L = scale.length, T = M.params(gx.tune, BN), [lo, top] = B.castRange(gx.g, m), hi = m === 3 && !B.HIGH.has(B.soundFor(gx.g, 3)) ? Math.min(top, 84) : top;
      let a = -21, z = 21; while (a < 21 && degNote(gx, m, a) < (m === 3 && gx.g.down ? lo : Math.max(lo, RANGE[m][0]))) ++a; while (z > a && degNote(gx, m, z) > Math.min(hi, RANGE[m][1])) --z;
      const [r0, r1] = T.range.map((/** @type {number} */ d) => M.inScale(d, scale)), fit = (/** @type {number} */ o) => Math.min(r1 + o * L, z) - Math.max(r0 + o * L, a) - Math.abs(o) * 0.1, oct = [0, 1, -1, 2, -2].reduce((x, y) => fit(y) > fit(x) ? y : x, 0);
      const kind = (/** @type {string} */ c) => c === 'CHORUS' || c === 'DROP' ? 'chorus' : c === 'BRIDGE' ? 'bridge' : c === 'SOLO' ? 'solo' : 'verse';
      t = { oct, bars: M.compose(gx.tune, { seed: gx.tune?.seed ?? seed, kind: kind(s.role), nth: s.role === 'SOLO' ? m + '.' + (s.solo || 0) : s.nth || 0, bars: s.bars, N: BN, BT, starts: accents, scale, lim: [a - oct * L, z - oct * L], free: !!gx.blue || stationary(gx),
        chord: (/** @type {number} */ b, /** @type {number} */ at) => { const h = H[s.start + b]; return h.split && at >= BN / 2 ? h.pc2 : h.pc; } }) };
      tunesMade.set(key, t);
    }
    return { notes: t.bars[inn], oct: t.oct * subjOf(gx, m).length };
  }
  /** @param {BandPitched} m @param {number} bar @param {((at: number) => Set<number>) | null} sounding @returns {BandPart} */
  function tuned(m, bar, sounding) {
    const si = secAt(bar), s = secs[si], gx = s.gx, inn = bar - s.start, hm = H[bar], role = s.fade ? 'CHORUS' : asWritten(s, m) ? 'VERSE' : s.role;
    if (role === 'INTRO' || role === 'BUILD' || ((role === 'BREAK' || role === 'TAG') && inn % 4 > 1)) return { notes: [], w: 'OUT' };
    const { notes: made, oct } = tuneBar(m, gx, s.fade ? { ...s, role: 'CHORUS' } : s, si, inn), l = role === 'OUTRO' ? made.filter((x, i) => !i || accents.includes(x.at)) : made, free = !!gx.blue || stationary(gx);
    const vel = 58 + idiv(s.level * 2, 5), top = Math.max(-99, ...l.map(x => x.deg)), notes = /** @type {BandNote[]} */ ([]);
    for (const e of l) {
      let n = degNote(gx, m, e.deg + oct) + (e.alt || 0); const pp = hm.split && e.at >= BN / 2 ? hm.pc2 : hm.pc, beat = e.at % BT === 0 || e.len >= BT;
      const settle = hm.lean ? 2 : gx.anchor ? Math.min(3, 2 * BT) : 2 * BT;
      if (!free && !e.exact && !e.alt && !inChord(n, pp) && e.len >= settle) n = anchor(n, pp);
      if (beat && sounding && !free && !e.exact) { const pcs = sounding(e.at), semi = (/** @type {number} */ x) => pcs.has(mod(x + 1, 12)) || pcs.has(mod(x + 11, 12)); if (semi(n)) { const to = [n - 1, n + 1, n - 2, n + 2].find(q => inChord(q, pp) && !semi(q)); if (to != null) n = to; } }
      const v = clamp(vel + stress(e.at) + (e.deg === top ? 8 : 0), 1, 126), x = /** @type {BandNote} */ ({ s: e.at, n: clamp(n, 0, 127), l: Math.max(1, e.len), v }); if (e.o) x.o = e.o;
      if (m === 3 && gx.flags.has('TREM') && e.len >= 2) { for (let k = 0; k < e.len && e.at + k < BN; ++k) notes.push({ ...x, s: e.at + k, l: 1, v: v - (k ? 10 : 0), r: 2 }); continue; }
      notes.push(x);
      if (m === 3 && gx.flags.has('HARM') && !gx.blue && (role === 'CHORUS' || role === 'DROP' || (role === 'HEAD' && s.nth)) && hash(bar, e.at, 21) % 10 < 6) { let h = x.n - 3; while (h > x.n - 6 && !inChord(h, pp)) h--; if (inChord(h, pp) && h >= B.castRange(gx.g, m)[0]) notes.push({ ...x, n: h, v: v - 10 }); }
    }
    return { notes, w: l.length ? role === 'SOLO' ? 'SOLO' : l[0].w : 'OUT' };
  }

  // the drummer's bar (stellate_drums.c), played the style's way (section 28: its fills, its bridge, intro and outro, accents, ghosts, where it sits, the crash)
  /** @param {number} bar @param {number} bassCount @returns {BandPart} */
  function drums(bar, bassCount) {
    const si = secAt(bar), s0 = secs[si], gx = s0.gx, inn = bar - s0.start, last = inn + 1 === s0.bars && si + 1 < secs.length;
    const s = s0.fade || asWritten(s0, 0) ? Object.assign({}, s0, { role: s0.fade ? 'CHORUS' : 'VERSE' }) : s0;   // (a fading outro plays the chorus out)
    if (gx.flags.has('NOKIT') && !gx.forceKit) return { notes: [], w: 'OUT' };
    const D = gx.dr || drummerOf('pop');
    const t0 = /** @type {BandDrumMask} */ (seqAt(s0, 0, inn)), tw = t0.bars ? t0.bars[inn % t0.bars.length] : t0, gr = gx.beat && !gx.flags.has('CYCLE') && ['VERSE', 'CHORUS', 'HEAD', 'DROP', 'SOLO', 'BRIDGE'].includes(s.role) ? grooved(gx, t0, s, inn) : null, t = gr ? { ...tw, hit: gr.hit } : tw, hit = t.hit.slice(0, BN), acc = t.acc.slice(0, BN), rat = new Array(BN).fill(null);   // (the bar's drum variation, or the drums)
    while (hit.length < BN) { hit.push(0); acc.push(0); }
    if (!hit.some(Boolean)) return { notes: [], w: 'OUT' };
    // (hands on drums, sticks on gongs: the genre's strokes and no others, with a silent break and one stroke to end on)
    const set = B.drumSet(gx.g);
    if (!set) {
      const own = (t0.bars || [t0]).reduce((/** @type {number} */ all, /** @type {BandDrumMask} */ b) => b.hit.reduce((x, h) => x | h, all), 0);
      for (let i = 0; i < BN; ++i) { hit[i] &= own; if (s.role === 'OUTRO' && inn + 1 >= s.bars && i && !gx.flags.has('CYCLE')) hit[i] = 0; }
      if (gr && !(own & LS)) gr.soft = [];
      if (s.role === 'BREAK' && !gx.flags.has('CYCLE')) return { notes: [], w: 'OUT' };
    }
    const cycle = gx.flags.has('CYCLE') || K.free || !set;   // (a cycle is played as it is written, whatever the section: no fill, no crash, no other feel)
    let fill = !cycle && last && (s.fill || s.stop === 'BREAK'), w = 'GROOVE', ghosts = !cycle;
    /** @param {string} c */
    const L = c => 1 << LANES.indexOf(c);
    if (!cycle) switch (s.role) {
      case 'INTRO':
        if (D.intro === 'DRUMS') break;                // a drum intro: the groove alone
        if (D.intro === 'COUNT') { w = 'COUNT'; hit.fill(0); for (let i = 0; i < BN; i += BT) hit[i] = LR; fill = false; ghosts = false; break; }
        if (D.intro === 'RIFF' && gx.TH[2].n.length && !last) { w = 'OUT'; hit.fill(0); ghosts = false; break; }
        if (D.intro === 'RIFF' && last) { fill = true; break; }
        // falls through: the hats
      case 'BUILD':
        w = 'HATS'; ghosts = false; for (let i = 0; i < BN; ++i) hit[i] &= LH | LO | LR;
        if (s.role === 'BUILD' && inn + 2 >= s.bars) for (let i = 0; i < BN; i += inn + 1 >= s.bars ? 1 : 2) hit[i] |= DANCE_STYLES.has(gx.style) ? LC : LS;
        break;
      case 'BREAK': w = 'OUT'; hit.fill(0); break;
      case 'CHORUS': case 'DROP':
        w = 'BUSIER'; for (let i = 0; i < BN; ++i) if ((t.hit[i] & LH) || (i % 2 === 0 && (t.hit[(i + 1) % BN] & LH))) hit[i] |= LH;
        break;
      case 'BRIDGE': {                                 // the bridge's feel, the style's
        const fb = D.bridge; w = fb === 'SAME' ? 'GROOVE' : fb;
        if (fb === 'HALF') for (let i = 0; i < BN; ++i) { hit[i] &= ~(LK | LS | LC); if (i === 0 || i === 6) hit[i] |= LK; if (i === BN / 2) hit[i] |= LS; }
        else if (fb === 'SKANK') for (let i = 0; i < BN; ++i) { hit[i] = (i % BT === 0 ? LK : 0) | (i % BT === BT / 2 ? LS : 0) | (i % 2 === 0 ? LH : 0); }
        else if (fb === 'BLAST') for (let i = 0; i < BN; ++i) { hit[i] = (i % 2 === 0 ? LK | LH : LS); }
        else if (fb === 'TWO') for (let i = 0; i < BN; ++i) { hit[i] &= ~(LK | LS | LC | LH); if (i === 0 || i === BN / 2) hit[i] |= LK; if (i % BT === 0) hit[i] |= LH; }
        else if (fb === 'ONEDROP') for (let i = 0; i < BN; ++i) { hit[i] &= LH | LO; if (i === BN / 2) hit[i] |= LK | LR; }
        else if (fb === 'BREAKDOWN') for (let i = 0; i < BN; ++i) hit[i] &= ~LK;
        else if (fb === 'DROP') for (let i = 0; i < BN; ++i) hit[i] &= LH | LO;
        else if (fb === 'BREAK') for (let i = 0; i < BN; ++i) hit[i] &= LK | LS | LC;
        else if (fb === 'RIM') for (let i = 0; i < BN; ++i) { if (hit[i] & LS) hit[i] = (hit[i] & ~LS) | LR; }
        else if (fb === 'TOMS') for (let i = 0; i < BN; ++i) { if (hit[i] & LS) hit[i] = (hit[i] & ~LS) | LT; if (i % BT === BT / 2) hit[i] |= LT; }
        else if (fb === 'CASCARA') for (let i = 0; i < BN; ++i) { hit[i] &= LK | LT; if ([0, 2, 3, 5, 7, 8, 10, 12, 13, 15].includes(Math.floor(i * 16 / BN))) hit[i] |= LR; }
        break;
      }
      case 'SOLO':
        if (trade(gx, s) === 2 && idiv(inn, 4) % 2) {
          w = 'SOLO'; for (let i = 0; i < BN; ++i) { const r = (i + inn * 5) % 8; hit[i] = (i % BT === 0 ? LK : 0) | (r === 2 || r === 5 ? LS : 0) | (r === 3 || r === 7 || (inn % 2 && r === 6) ? LT : 0) | (i % 2 ? 0 : LH); }
          if (inn % 4 === 3) hit[BN - 1] |= LS | LT; fill = false; break;
        }
        w = 'RIDE'; for (let i = 0; i < BN; ++i) { hit[i] &= ~(LH | LO); if (i % BT === 0 || i % BT === BT - 1 - (gx.swing || BT === 3 ? 0 : 1)) hit[i] |= LH; }
        {                                              // the drummer listens to the soloist: busy or high, it opens up
          const who = trade(gx, s) === 1 ? (idiv(inn, 4) % 2 ? 3 : 2) : /** @type {number} */ (s.solo) % 2 === 0 ? 2 : 3;
          const ln = ladder(gx.TH[who].n, /** @type {number} */ (s.solo) * (s.bars > 4 ? s.bars - 4 : 1) + inn, BN, BT), tp = Math.max(0, ...ln.map(e => e.deg));
          if (ln.length >= 6 || tp >= 7) { w = 'BUSIER'; for (let i = 0; i < BN; ++i) if (hash(bar, i, 23) % 4 === 0 && i % BT) hit[i] |= LS; hit[BN - BT / 2 - 1 | 0] |= LK; if (inn % 4 === 0) hit[0] |= LO | LK; }
        }
        break;
      case 'TAG': case 'OUTRO':
        w = 'SPARSER'; for (let i = 0; i < BN; ++i) if (i % BT) hit[i] &= ~LH;
        if (D.outro === 'HATS') for (let i = 0; i < BN; ++i) hit[i] &= inn + 2 >= s.bars ? LH | LO : ~0;
        if (inn + 1 >= s.bars && s.role === 'OUTRO' && D.outro !== 'HATS') for (let i = 0; i < BN; ++i) hit[i] = i ? 0 : LK | LO;
        break;
    }
    if (gx.flags.has('LOCK') && w === 'GROOVE' && set && bassCount <= 3) { for (let i = 0; i < BN; i += 2) hit[i] |= LH; w = 'BUSIER'; }
    // the crash: on a section's downbeat where the band arrives (the open hat's lane; BUILD picks the kit's crash pad for it)
    const arrives = inn === 0 && !['INTRO', 'BREAK', 'BUILD', 'TAG'].includes(s0.role) && (si > 0 || s0.role !== 'INTRO');
    const crash = !cycle && D.crash && arrives && w !== 'OUT' && (D.crash > 0 || s.role === 'CHORUS' || s.role === 'DROP');
    if (!cycle && (s.role === 'CHORUS' || s.role === 'DROP') && inn === 0 && !D.crash) hit[0] |= LO;
    /** @param {string} name */
    const fillOf = name => { const f = FILLS[name]; if (!f) return null; return f; };
    /** @param {BandFill} f @param {number} from */
    const layFill = (f, from) => {                      // a fill's lanes over the steps from `from` to the bar's end (8 a half bar)
      const n = BN - from;
      for (let i = from; i < BN; ++i) { if (f.clear) hit[i] = 0; else hit[i] &= LK | LH; }
      for (const ln in f) {
        if (ln === 'clear' || !LANES.includes(ln)) continue;
        const row = /** @type {string} */ (f[/** @type {BandLane} */ (ln)]);
        for (let j = 0; j < n; ++j) {
          const c = row[Math.floor(j * 8 / (BN / 2)) + (8 - Math.round(n * 8 / (BN / 2)))];
          if (!c || c === '.') { if (ln === 'K' || ln === 'H') hit[from + j] &= ~L(ln); continue; }
          hit[from + j] |= L(ln); if (/\d/.test(c)) (rat[from + j] = rat[from + j] || {})[ln] = +c;
        }
      }
    };
    if (fill && s.role !== 'BREAK' && !(s.role === 'OUTRO' && inn + 1 >= s.bars)) {
      const names = D.fills || ['ROCK'], f = fillOf(names[hash(bar, si, 41) % names.length]);
      w = 'FILL'; ghosts = false;
      if (f) layFill(f, BN / 2);
      else for (let i = BN / 2; i < BN; ++i) { const r = i - BN / 2; hit[i] &= LK | LH; if (BN === 16 ? (0xDD >> r) & 1 : (0x2D >> r) & 1) hit[i] |= LS; if (r === 1 || r === BN / 2 - 3) hit[i] |= LT; }
    } else if (inn % 4 === 3 && t0.bars?.length !== 4 && !cycle && D.answer !== 'NONE' && !gx.flags.has('STEADY') && ['VERSE', 'CHORUS', 'HEAD', 'DROP'].includes(s.role)) {
      w = 'ANSWER'; const f = D.answer !== 'DEFAULT' ? fillOf(D.answer) : null;
      if (f) layFill(f, BN - BT);
      else { const lb = BN - BT; hit[lb - 2] |= LK; hit[lb] &= ~LS; hit[lb] |= LT; if (lb + 2 < BN) hit[lb + 2] |= LT; }
    }
    // what the genre says always and never happens, and how often a hit of its groove plays
    const G = gx.g, plays = w !== 'OUT' && w !== 'COUNT', often = t.p || G.chance;
    if (plays && G.always) for (const ln in G.always) for (const i of G.always[ln]) hit[i] |= L(ln);
    if (G.never) for (const ln in G.never) for (const i of G.never[ln]) hit[i] &= ~L(ln);
    const notes = /** @type {BandNote[]} */ ([]), vel = D.vel || [104, 88, 72];
    for (let i = 0; i < BN; ++i) {
      if (!hit[i]) continue;
      const base = K.free ? vel[1] : (BT === 2 ? accents.includes(i) : i % BT === 0) ? vel[0] : BT === 4 && i % 2 === 0 ? vel[1] : vel[2];
      const v = idiv(base * (60 + idiv(s.level * 2, 5)), 100) + hash(i, 7) % 9;   // (the same each bar: a bar's variation is its fill, its answer and the SUB that carries them)
      for (let k = 0; k < 8; ++k) if (hit[i] & (1 << k)) {
        const ln = LANES[k], back = (ln === 'S' || ln === 'C') && BT === 4 && (i === BT || i === 3 * BT) ? D.back || 0 : 0;
        const off = (ln === 'H' || ln === 'O') && i % 4 === 2 ? D.hatOff || 0 : 0;
        const n = /** @type {BandNote} */ ({ s: i, n: k, l: 1, v: clamp(v + back + off + (acc[i] & (1 << k) ? 14 : 0) + (k === 3 && i % BT ? -8 : 0), 1, 126) });
        if (acc[i] & hit[i] & (1 << k)) n.a = 1;
        if (often?.[ln]?.[i] && t.hit[i] & (1 << k) && !G.always?.[ln]?.includes(i)) n.p = often[ln][i];
        if (gx.flags.has('ROLLS') && k === 3 && i >= BN - BT && hash(bar, i, 4) % 3 === 0) n.r = 3 + hash(bar, i, 6) % 2;
        if (rat[i] && rat[i][ln]) n.r = rat[i][ln];
        if (D.off && D.off[ln]) n.o = D.off[ln];
        if (crash && i === 0 && k === 4) n.crash = 1;
        notes.push(n);
      }
      if (crash && i === 0 && !(hit[0] & LO)) notes.push({ s: 0, n: 4, l: 1, v: clamp(v + 10, 1, 126), crash: 1 });
    }
    if (crash && !hit[0]) notes.push({ s: 0, n: 4, l: 1, v: 100, crash: 1 });
    if (gr && ['GROOVE', 'BUSIER', 'ANSWER', 'RIDE'].includes(w)) for (const i of gr.soft) if (!(hit[i] & LS) && !(w === 'ANSWER' && i >= BN - BT) && !G.never?.S?.includes(i)) notes.push(/** @type {BandNote} */ ({ s: i, n: LANES.indexOf('S'), l: 1, v: 30 + hash(i, 9) % 12, ghost: 1 }));
    // ghost notes: soft, the style's steps, now and then (a chance, or one loop in two)
    if (ghosts && ['GROOVE', 'BUSIER', 'ANSWER', 'RIDE'].includes(w)) for (const [ln, steps, gv, p, c] of D.ghosts || []) {
      const k = LANES.indexOf(ln);
      for (const st0 of steps) {
        const st = Math.floor(st0 * BN / 16); if (st >= BN || (w === 'ANSWER' && st >= BN - BT) || notes.some(x => x.s === st && x.n === k)) continue;
        const g = /** @type {BandNote} */ ({ s: st, n: k, l: 1, v: clamp(gv + hash(st, 9) % 6, 1, 60), ghost: 1 });
        if (p) g.p = p; if (c) g.c = c; if (D.off && D.off[ln]) g.o = D.off[ln];
        notes.push(g);
      }
    }
    notes.sort((a, b) => a.s - b.s || a.n - b.n);
    return { notes, w };
  }

  // the stops, on a section's last bar (a section that is followed)
  /** @param {number} bar @param {number} m @param {BandPart} part @returns {BandPart} */
  function stop(bar, m, part) {
    const si = secAt(bar), s = secs[si], inn = bar - s.start;
    if (inn + 1 !== s.bars || si + 1 >= secs.length || !s.stop || s.gx.flags.has('CYCLE')) return part;
    const st = s.stop;
    if (st === 'HUSH' || (st === 'DROP' && (m === 0 || m === 2)) || (st === 'BREAK' && m !== 0) || (st === 'TAIL' && m === 0)) {
      return { notes: st === 'HUSH' && m === 0 && B.drumSet(s.gx.g) && !(s.gx.flags.has('NOKIT') && !s.gx.forceKit) ? [{ s: BN - 1, n: 4, l: 1, v: 100 }] : [], w: 'STOPS' };
    }
    if (st === 'CUT') return { notes: part.notes.filter(x => x.s < BN - BT).map(x => ({ ...x, l: Math.min(x.l, BN - BT - x.s) })), w: 'STOPS' };
    return part;
  }

  // The hats can follow the actual bass rhythm, including generated variations.
  // Bass generation uses the written kick mask, so there is no circular dependency.
  /** @param {number[]} want @param {(BandNote[][] | null)[]} [listenTo] @param {boolean} [guest] one beside the four @returns {BandPlayed} */
  return function play(want, listenTo, guest = false) {
    const out = /** @type {BandNote[][][]} */ ([[], [], [], []]), words = /** @type {string[][]} */ ([]);
    pad[0] = pad[1] = pad[2] = 0;
    for (let bar = 0; bar < total; ++bar) {
      const parts = /** @type {BandPart[]} */ ([]);
      for (const m of /** @type {const} */ ([1, 0, 2, 3])) {
        if (!want.includes(m)) { parts[m] = { notes: (listenTo && listenTo[m] && listenTo[m][bar]) || [], w: '' }; continue; }
        const gx = secs[secAt(bar)].gx;
        let p;
        if (m === 0) p = drums(bar, want.includes(1) || listenTo?.[1] ? parts[1].notes.length : gx.TH[1].n.length);
        else {
          const sounding = m === 3 ? /** @param {number} at */ at => { const set = /** @type {Set<number>} */ (new Set()); [1, 2].forEach(k => (parts[k].notes || []).forEach(x => { if (x.s <= at && x.s + x.l > at) set.add(mod(x.n, 12)); })); return set; } : null;
          p = pitched(m, bar, sounding);
        }
        // Explicit player roles operate on the chosen events, before range
        // folding and pattern sharing. A silent part always stays silent.
        const practice = gx.g.practice;
        if (m === 1 && practice === 'DRONE' && p.notes.length) {
          p.notes = [{ ...p.notes[0], s: 0, n: tonic(1), l: BN }];
          p.w = 'PEDAL';
        }
        if (m >= 2 && practice === 'RESPONSE' && bar % 2 !== (m === 3 ? 0 : 1)) p.notes = [];
        if (m >= 2 && practice === 'INTERLOCK') {
          const slot = m === 2 ? 0 : 1, eighth = K.meter === '128' ? 1 : 2;
          p.notes = p.notes.filter(x => Math.floor(x.s / eighth) % 2 === slot);
          p.notes.forEach(x => { x.l = Math.min(x.l, eighth - x.s % eighth); });
        }
        if (m && practice === 'FLEXIBLE') {
          // A shared displacement at each onset keeps simultaneous voices together.
          p.notes.forEach(x => { if (x.s) x.o = clamp((x.o || 0) + hash(seed, bar, x.s) % 25 - 12, -48, 48); });
        }
        const up = 12 * (gx.g.octaves?.[m] || 0); if (m && up) p.notes.forEach(x => { x.n += up; });
        if (m) foldBar(p.notes, B.castRange(gx.g, m));
        parts[m] = stop(bar, m, p);
      }
      for (const m of want) out[m][bar] = parts[m].notes;
      words[bar] = parts.map(p => p.w);
    }
    // how they share it, where the genre says so: the turns, the timeline, one tune in two players' ways, who is seated
    const G0 = secs[0].gx.g, E = generators().ensemble, near = { N: BN, BT, seed };
    // (the group's bars are empty for the leader, and hold the refrain for whoever listens)
    const turned = !guest && want.includes(3) && G0.turns ? E.refrain({ ...near, bars: out[3], turns: G0.turns, secs, total, starts: B.pulse(K.meter).starts, scale: secs[0].gx.subj, key: K.key, range: B.castRange(G0, 3) }) : null, all = turned && out[3].map((l, bar) => turned[bar].length ? turned[bar] : l);
    if (turned) out[3] = out[3].map((l, bar) => E.replying(G0.turns, secs, bar) ? [] : l);
    if (G0.cycle && !G0.cycle.by && !guest && want.includes(0)) out[0] = cycled(out[0], G0.cycle, secs, BN);
    if (G0.timeline?.steps?.length) for (const m of want) if (m) out[m] = E.timeline(out[m], G0.timeline, near);
    if (!guest && want.includes(2) && G0.practice === 'HETEROPHONY') { const tune = want.includes(3) ? all || out[3] : (listenTo && listenTo[3]) || []; const own = out[2]; if (tune.some((/** @type {any} */ l) => l?.length)) out[2] = E.varied({ ...near, bars: own.map((_, bar) => tune[bar] || []), scale: secs[0].gx.subj, key: K.key, range: B.castRange(G0, 2) }).map((/** @type {BandNote[]} */ l, /** @type {number} */ bar) => l.length || secs[secAt(bar)].role !== 'SOLO' ? l : own[bar]); }
    const whole = !guest && (all || secs.some(s => s.with)) ? out.map((l, m) => m === 3 && all || l) : null;   // (what each would play: who listens to them hears it, seated or not)
    if (!guest) for (const m of want) out[m] = E.seated(out[m], secs, SEATED[m]);
    // a long note rings into the next bar through its rests, never over the member's next note
    for (const m of want) {
      for (let bar = 0; bar < total; ++bar) (out[m][bar] || []).forEach(x => {
        if (x.s + x.l <= BN) return;
        let room = x.l; const nb = out[m][bar + 1] || [];
        const firstNext = nb.length ? Math.min(...nb.map(y => y.s)) : BN;
        room = Math.min(room, BN + firstNext - x.s); x.l = Math.max(1, room);
      });
    }
    return { bars: out, words, whole };
  };
}

// ======================================================================= into the song: patterns, clips, scenes
/** @param {BandSong} song @param {Partial<BandTrack>} [o] @returns {number} */
function newTrack(song, o) {
  const i = song.tracks.length;
  // In Node the first track can precede the first chord that loads the model.
  const base = (S88.newTrack || require('./model.js').newTrack)(i, {});
  const t = Object.assign(base, B.initTrack(i, {}), o || {});
  t.midiCh = i + 1;
  song.tracks.push(t);
  return i;
}
/** @param {BandSong} song @param {number | 'new' | null | undefined} want @param {number} m @returns {number} */
function trackFor(song, want, m) {
  if (want === 'new' || want == null || want >= song.tracks.length) { if (song.tracks.length >= MAX_TRACKS) return -1; return newTrack(song, { name: ['DRUMS', 'BASS', 'KEYS', 'LEAD'][m] }); }
  return want;
}
// write member m's bars as a pattern per section on track t (for the sections whose index is in which): the shortest
// stretch the section repeats (a bar, two, four ... up to 64 steps), the same pattern for the same music. Returns the
// pattern index per section (-1: the member rests there).
// opt (section 28): sub, a section's bars as one bar and a SUB of its second halves where that is the same music; whole, the
// sections written whole (a pattern the section long, its own: they carry lanes); rings, a note may last past the end of its pattern,
// as a string rings into what follows
/** @param {BandSong} song @param {BandSongCtx} K @param {BandUnits} form @param {number} t @param {BandNote[][]} bars
 *  @param {((si: number) => boolean) | null} [which] @param {string | null} [namePre] @param {{ sub?: boolean, rings?: boolean, whole?: Set<number>, drum?: boolean, part?: keyof BandPatternNames, cycle?: BandCycle }} [opt]
 *  @returns {number[]} */
function writeMember(song, K, form, t, bars, which, namePre, opt = {}) {
  const tr = song.tracks[t], BN = K.BN, out = form.secs.map(() => -1);
  /** @param {unknown[]} notes @param {number} len @param {unknown[] | null | undefined} subs */
  const keyOf = (notes, len, subs) => len + ':' + JSON.stringify(notes) + (subs && subs.length ? JSON.stringify(subs) : '');
  // A named part belongs to this instrument. A later use refers to the same
  // editable pattern even if the new section has different chords.
  const named = new Map();
  const known = new Map(tr.patterns.map((p, i) => /** @type {[string, number]} */ ([keyOf(p.notes, p.len, p.subs), i])));
  const round = Math.max(1, Math.ceil((opt.cycle?.meter ? opt.cycle.steps : 0) / BN));   // (a cycle's bars stay together in a pattern)
  form.secs.forEach((s, si) => {
    if (which && !which(si)) return;
    const alias = opt.part && s.parts?.[opt.part];
    if (alias === 'REST') return;
    if (alias && named.has(alias)) { out[si] = named.get(alias); return; }
    const chunk = /** @type {BandNote[][]} */ ([]);
    for (let k = 0; k < s.bars; ++k) chunk.push(bars[s.start + k] || []);
    if (chunk.every(b => !b.length)) return;
    const sig = chunk.map(b => JSON.stringify(b.map(x => [x.s, x.n, x.l, x.v, x.r, x.g, x.a, x.o, x.c, x.p, x.hush])));
    const whole = opt.whole && opt.whole.has(si);
    let per = s.bars, sub = /** @type {BandSub | null} */ (null);
    for (let q = 1; q < s.bars && !whole; ++q) {
      if (s.bars % q || q * BN > (round > 1 ? 256 : 64) || q % round) continue;
      if (!sig.every((x, i) => x === sig[i % q])) continue;
      if (!opt.rings && chunk.slice(0, q).some((b, k) => b.some(x => k * BN + x.s + x.l > q * BN))) continue; // (a note ringing over the end)
      per = q; break;
    }
    // unitsOf already bounds the stretch. Eight 7/8 bars need 112 steps.
    if (opt.sub && !whole && per > 1 && round === 1) { const q = subOf(chunk, BN, !!opt.drum); if (q) { sub = q.sub; per = 1; } }
    const len = per * BN, notes = /** @type {BandPatternNote[]} */ ([]);
    for (let k = 0; k < per; ++k) chunk[k].forEach(x => {
      const n = /** @type {BandPatternNote} */ ({ s: k * BN + x.s, n: x.n, l: opt.rings ? x.l : Math.max(Math.min(1, x.l), Math.min(x.l, len - k * BN - x.s)), v: x.v | 0 || 90, p: x.p == null ? 100 : x.p, c: /** @type {number} */ (x.c) | 0, r: x.r || 1, o: /** @type {number} */ (x.o) | 0 });
      if (x.g) n.g = 1; if (x.a) n.a = 1; if (x.hush) n.hush = x.hush;
      notes.push(n);
    });
    notes.sort((a, b) => a.s - b.s || (a.o || 0) - (b.o || 0) || a.n - b.n);
    const key = keyOf(notes, len, sub ? [sub] : null) + (alias ? '|named:' + alias : whole ? '|own' + si : '');
    let pi = known.get(key);
    if (pi == null) {
      const nm = (namePre ? namePre + ' ' : '') + s.role + (form.secs.filter(x => x.role === s.role).length > 1 ? ' ' + (s.nth + 1) : '');
      tr.patterns.push(Object.assign({ name: alias || nm.slice(0, 16), len, notes, mangles: [], lanes: [] }, sub ? { subs: [sub] } : {}));
      pi = tr.patterns.length - 1; known.set(key, pi);
    }
    if (alias) named.set(alias, pi);
    out[si] = pi;
  });
  return out;
}
// ---- following the chords: what the engine does to a written note (src/stellate88/Mangles.cpp followTrack), and back
/** @type {BandTable<'MAJOR', number[]>} */
const SCALE_STEPS = { MAJOR: MODES.ION, MINOR: MODES.AEO, DORIAN: MODES.DOR, PHRYGIAN: MODES.PHR, LYDIAN: MODES.LYD,
  MIXOLYDIAN: MODES.MIX, 'HARMONIC MIN': MODES.HAR, 'PENTA MAJOR': MODES.PMAJ, 'PENTA MINOR': MODES.PENT, BLUES: MODES.BLUES,
  HIJAZ: MODES.HIJAZ, SHUR: MODES.SHUR, HOMAYUN: MODES.HOMAYUN, CHAHARGAH: MODES.CHAHARGAH, PELOG: MODES.PELOG,
  CHROMATIC: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
/** a scale's keys over the key: one of these, or the song's own way of writing any other @param {string} scale @returns {number[] | undefined} */
const stepsOf = scale => /** @type {any} */ (SCALE_STEPS)[scale] || (S88.scaleSteps || require('./model.js').scaleSteps)(scale) || undefined;
/** @param {number} key @param {string} scale */
function scaleOps(key, scale) {
  const sc = stepsOf(scale) || SCALE_STEPS.MAJOR, L = sc.length, fdiv = /** @param {number} a @param {number} b */ (a, b) => Math.floor(a / b);
  /** @param {number} n */
  const degOf = n => { const rel = n - key, oct = fdiv(rel, 12), pc = rel - oct * 12; let k = 0; for (let i = 0; i < L; ++i) if (sc[i] <= pc) k = i; return { g: oct * L + k, rem: pc - sc[k] }; };
  /** @param {number} d */
  const note = d => { const oct = fdiv(d, L); return key + oct * 12 + sc[d - oct * L]; };
  /** @param {number} n @param {number} d */
  const shift = (n, d) => { const x = degOf(n); return note(x.g + d) + x.rem; };
  /** @param {BandChordRoot} ch */
  const rootDegree = ch => { const a = degOf(mod(ch.root - ch.lift, 12) + 60), b = degOf(key + 60), d = mod(a.g - b.g, L); return { d: d > Math.floor(L / 2) ? d - L : d, in: a.rem === 0 }; };
  /** @param {number} x */
  const near6 = x => { x = mod(x, 12); return x > 5 ? x - 12 : x; };
  /** @param {number} n @param {BandChordRoot} ch @param {BandChordRoot} home */
  const follow = (n, ch, home) => { // DEGREE
    const liftD = ch.lift - home.lift, a = rootDegree(ch), b = rootDegree(home);
    if (a.in && b.in) return shift(n, a.d - b.d) + liftD;
    return n + near6(mod(ch.root - ch.lift, 12) - mod(home.root - home.lift, 12)) + liftD;
  };
  /** @param {number} n @param {BandChordRoot} ch @param {BandChordRoot} home */
  const unfollow = (n, ch, home) => {
    const liftD = ch.lift - home.lift, a = rootDegree(ch), b = rootDegree(home);
    const w = a.in && b.in ? shift(n - liftD, b.d - a.d) : n - liftD - near6(mod(ch.root - ch.lift, 12) - mod(home.root - home.lift, 12));
    return w >= 0 && w <= 127 && follow(w, ch, home) === n ? w : -1;
  };
  return { follow, unfollow };
}
// a version 3 chord's root and lift (as the engine reads {deg, tr} in the song's scale)
/** @param {{ deg?: string, tr?: number }} c @param {number} key @param {string} scale @returns {BandChordRoot} */
function chordRoot(c, key, scale) {
  const own = stepsOf(scale), sc = /** @type {number[]} */ (own && own.length === 7 ? own : SCALE_STEPS.MAJOR);
  const d = ROMAN.indexOf(/** @type {string} */ (c.deg).toUpperCase().replace(/[^IV]/g, '')), tr = /** @type {number} */ (c.tr) | 0;
  return { root: mod(key + sc[d] + tr, 12), lift: tr };
}
// Aim for 64 steps per scene, extending when the smallest aligned group
// of whole bars is longer. Keep the form section's role, label and genre.
/** @param {BandSongCtx} K @param {BandForm} form @returns {BandUnits} */
function unitsOf(K, form) {
  const block = B.pulse(K.meter).block;
  const per = block * Math.max(1, Math.floor(64 / (K.BN * block))), secs = /** @type {BandUnit[]} */ ([]);
  form.secs.forEach((s, si) => {
    if (s.bars <= per) { secs.push(Object.assign({}, s, { si })); return; }
    for (let c = 0, k = 0; c < s.bars; c += per, ++k)
      secs.push(Object.assign({}, s, { si, start: s.start + c, bars: Math.min(per, s.bars - c), label: ((s.label || (s.role + (form.secs.filter(x => x.role === s.role).length > 1 ? ' ' + (s.nth + 1) : ''))) + '/' + (k + 1)).slice(0, 16) }));
  });
  return { secs, total: form.total, peak: form.peak };
}
/** @param {BandSong} song @returns {{ start: number, bars: number }[]} */
const unitsOfBand = song => (song.band && (song.band.units || song.band.form)) || [];
/** @param {BandSongCtx} K @param {BandUnits} form @param {BandHarm[]} H @param {BandProg[]} progs @param {string[]} ofSec @param {BandNote[][]} bars
 *  @param {number} key @param {string} scale @param {string} how @param {string} part @param {boolean} [cued] @returns {BandNote[][] | null} */
function againstHome(K, form, H, progs, ofSec, bars, key, scale, how, part, cued = false) {
  const ops0 = scaleOps(key, scale), out = /** @type {BandNote[][]} */ ([]), BN = K.BN;
  /** @param {number} n @param {BandChordRoot} ch @param {BandChordRoot} home */
  const semi = (n, ch, home) => { const w = n - (ch.lift - home.lift) - near6s(mod(ch.root - ch.lift, 12) - mod(home.root - home.lift, 12)); return w >= 0 && w <= 127 ? w : -1; };
  const ops = how === 'SEMITONE' ? { unfollow: semi } : ops0;
  // An unused improvisation must never switch chord following off for a written part.
  const heard = new Set();
  for (let si = 0; si < form.secs.length; ++si) {
    const name = form.secs[si].parts?.[part];
    if (name === 'REST' || (cued && !name) || (name && heard.has(name))) continue;
    const s = form.secs[si], pr = progs.find(p => p.id === ofSec[si]);
    if (!pr) return null;
    const home = chordRoot(pr.home || pr.chords[0], key, scale);
    for (let b = s.start; b < s.start + s.bars; ++b) {
      const h = H[b] || H[0];
      if (!bars[b]) continue;
      /** @param {number} st */
      const atStep = st => { const two = h.split && st >= BN / 2, r = two ? h.r2 : h.r; return chordRoot({ deg: ROMAN[r], tr: (s.tr || 0) + offScale(s, scale, r, two ? h.a2 : h.a) }, key, scale); };
      const row = /** @type {BandNote[]} */ ([]);
      for (const x of bars[b]) {
        const w = ops.unfollow(x.n, atStep(x.s), home);
        if (w < 0) return null;
        row.push(Object.assign({}, x, { n: w }));
      }
      out[b] = row;
      if (name && row.length) heard.add(name);
    }
  }
  return out;
}
/** Ringing notes a semitone apart may be written on one key, where the chord under them moves by that much. In the notes and in a
 * score one key sounds one thing at a time, so there the first ends where the next is written
 * @param {BandNote[][] | null} bars @param {number} BN */
function onePerKey(bars, BN) {
  const last = new Map();
  (bars || []).forEach((l, b) => [...(l || [])].sort((x, y) => x.s - y.s).forEach(x => {
    const t = b * BN + x.s, was = last.get(x.n); if (was && was.t < t && was.t + was.x.l > t) was.x.l = t - was.t;
    last.set(x.n, { x, t });
  }));
  return bars;
}
// a chord of the harmony (a degree of the mode, as numeral() spells it) as a version 3 chord
/** @param {number[]} mode @param {string} chord @param {number} d @param {boolean} dom @param {number} beats @param {boolean | number} [majorI] @param {string} [q0] a progression's own quality @returns {BandSeqChord} */
function chordOf(mode, chord, d, dom, beats, majorI, q0) {
  if (q0) {
    const tones = chordSteps(q0);
    return { deg: tones?.includes(3) && !tones.includes(4) ? ROMAN[d].toLowerCase() : ROMAN[d], q: q0, inv: 0, beats };
  }
  const r0 = mode[d], third = majorI && d % 7 === 0 ? 4 : mod(mode[(d + 2) % 7] - r0, 12), fifth = mod(mode[(d + 4) % 7] - r0, 12);
  if (chord === 'DOM7') dom = true;   // (every chord a dominant seventh, whatever the mode's third: the blues' I7 IV7 V7, section 28)
  const minor = third !== 4, sev = dom || chord === 'SEVENS' || chord === 'JAZZ' || chord === 'DOM7', nine = !dom && chord === 'NINE';
  let q = dom ? '7' : fifth === 6 ? (sev ? 'M7B5' : 'DIM') : fifth === 8 ? 'AUG' : nine ? (minor ? 'MIN9' : '9') : sev ? (minor ? 'M7' : '7') : minor ? 'MIN' : 'MAJ';
  return { deg: dom || !minor ? ROMAN[d] : ROMAN[d].toLowerCase(), q, inv: 0, beats };
}
// how far a chord's root lies from its degree of the song's scale: a chord from outside it, or a section in a scale of its own
/** @param {BandSection} s @param {string} scale @param {number} d @param {number} [alt] */
function offScale(s, scale, d, alt = 0) {
  if (!s.own?.scale && !s.own?.meter) return alt;
  const steps = stepsOf(scale), song = steps?.length === 7 ? steps : SCALE_STEPS.MAJOR;
  return alt + (s.own?.scale ? near6s(s.gx.mode[mod(d, 7)] - song[mod(d, 7)]) : 0);
}
// the chord sequences: one per kind of section (its own harmony), the lifted ones transposed; returns {progs, ofSec}
/** @param {BandSongCtx} K @param {BandUnits} form @param {BandHarm[]} H @param {BandLift | null} lift @param {string} scale the song's @returns {{ progs: BandProg[], ofSec: string[] }} */
function progsOf(K, form, H, lift, scale) {
  const beatsPerBar = B.pulse(K.meter).transport / 4, progs = /** @type {BandProg[]} */ ([]), byKey = /** @type {Map<string, string>} */ (new Map()), ofSec = /** @type {string[]} */ ([]);
  form.secs.forEach((s, si) => {
    const chords = /** @type {Chord[]} */ ([]);
    /** @param {Chord} c */
    const push = c => { const last = chords[chords.length - 1]; if (last && last.deg === c.deg && last.q === c.q && last.tr === c.tr) last.beats += c.beats; else chords.push(c); };
    for (let b = s.start; b < s.start + s.bars; ++b) {
      const h = H[b] || H[0];
      const at = (/** @type {number} */ d, /** @type {number | undefined} */ a, /** @type {Chord} */ c) => { const off = offScale(s, scale, d, a); return off ? Object.assign(c, { tr: off }) : c; };
      if (h.split) { push(at(h.r, h.a, chordOf(s.gx.mode, s.gx.chord, h.r, h.lean, beatsPerBar / 2, s.gx.majorTonic, h.q))); push(at(h.r2, h.a2, chordOf(s.gx.mode, s.gx.chord, h.r2, false, beatsPerBar / 2, s.gx.majorTonic, h.q2))); }
      else push(at(h.r, h.a, chordOf(s.gx.mode, s.gx.chord, h.r, h.lean, beatsPerBar, s.gx.majorTonic, h.q)));
    }
    const tr = (lift && s.start >= lift.bar ? lift.by : 0) + (s.own?.key || 0); s.tr = tr;
    if (tr) chords.forEach(c => { c.tr = (c.tr || 0) + tr; });
    // the shortest repeating stretch of it (a 4-chord loop, not 16 bars of it)
    let n = chords.length;
    /** @param {Chord} a @param {Chord} b */
    const same = (a, b) => a.deg === b.deg && a.q === b.q && a.beats === b.beats && a.tr === b.tr;
    for (let q = 1; q < chords.length; ++q) if (chords.length % q === 0 && chords.every((c, i) => same(c, chords[i % q]))) { n = q; break; }
    const seq = chords.slice(0, n);
    if (seq.length === 1) seq[0].beats = beatsPerBar; // (one chord all through: a bar of it, looped)
    const anchor = H[s.start]?.home;
    /** @type {Chord} */
    const home = anchor ? chordOf(s.gx.mode, s.gx.chord, anchor.r, anchor.lean, beatsPerBar, s.gx.majorTonic) : { ...seq[0] };
    if (tr) home.tr = tr;
    const key = JSON.stringify([seq, home.deg, home.q, home.tr]);
    if (!byKey.has(key)) {
      const sameRole = form.secs.filter(x => x.role === s.role).length > 1 && progs.some(p => p.role === s.role);
      const id = 'p' + (progs.length + 1);
      progs.push({ id, home, name: (s.role + (sameRole ? ' ' + (progs.filter(p => p.role === s.role).length + 1) : '') + (tr ? ' +' + tr : '')).slice(0, 16), chords: seq, role: s.role });
      byKey.set(key, id);
    }
    ofSec[si] = /** @type {string} */ (byKey.get(key));
  });
  progs.forEach(p => { delete p.role; });
  return { progs, ofSec };
}
// the song's scenes and sections from each track's pattern per section: a scene per section, a repeated section (the
// same patterns over the same chords) a ghost of the first; sections in arranger bars
/** @param {BandSong} song @param {BandSongCtx} K @param {BandUnits} form @param {Map<number, number[]>} perTrack @param {(string | undefined)[]} ofSec */
function scenesAndSections(song, K, form, perTrack, ofSec) {
  /** @type {Partial<Record<BandSectionRole, string>>} */
  const COL = { INTRO: 'SKY', VERSE: 'GREEN', CHORUS: 'ORANGE', BRIDGE: 'PURPLE', BUILD: 'YELLOW', DROP: 'RED', BREAK: 'TEAL', HEAD: 'GREEN', SOLO: 'PINK', TAG: 'SKY', OUTRO: 'SKY' };
  const n = song.tracks.length, scenes = /** @type {Scene[]} */ ([]), sections = /** @type {Section[]} */ ([]), byKey = /** @type {Map<string, string>} */ (new Map());
  const stepsPerBar = B.pulse(K.meter).transport;
  form.secs.forEach((s, si) => {
    const pats = Array.from({ length: n }, (_, t) => perTrack.has(t) ? /** @type {number[]} */ (perTrack.get(t))[si] : -1);
    const key = JSON.stringify(pats) + '|' + ofSec[si];
    if (!byKey.has(key)) {
      const id = 's' + (scenes.length + 1);
      scenes.push({ id, name: (s.label || (s.role + (form.secs.filter(x => x.role === s.role).length > 1 ? ' ' + (s.nth + 1) : ''))).slice(0, 16), color: COL[s.role] || 'GREEN', pats, prog: ofSec[si] });
      byKey.set(key, id);
    }
    sections.push({ scene: /** @type {string} */ (byKey.get(key)), bars: Math.max(1, Math.round(s.bars * stepsPerBar / 16)) });
  });
  song.scenes = scenes; song.sections = sections;
}
// Give a generated part one fixed trim. The two mechanical plucks used
// to follow speed = .06 ** (1 - velocity/127). Match their mean energy
// against the fixed stroke at 90, counting repeats and skipping rests.
// Only at composition time, so edits and live playing keep the same gain.
/** @param {Patch | null | undefined} patch @param {{v:number, l:number}[][]} bars */
function balancePluck(patch, bars) {
  if (!patch) return;
  const id = patch.instrument?.id;
  if (id !== 'harpsichord' && id !== 'music-box') return;
  let energy = 0, count = 0;
  for (const bar of bars) for (const note of bar || []) {
    // The comb rings free. Give longer held strings some extra weight
    // as they decay, without counting a long hold as repeated attacks.
    const weight = id === 'music-box' ? 1 : Math.sqrt(note.l);
    energy += weight * .06 ** (2 * (90 - note.v) / 127);
    count += weight;
  }
  if (count) patch.gain = clamp((patch.gain || 0) + 10 * Math.log10(energy / count), -24, 24);
}
// Each pattern carries its own mangles and lanes.
/** @param {BandSong} out */
function finishPatterns(out) {
  delete out.prog; delete out.curScene;
  out.tracks.forEach(tr => {
    const mg = tr.mangles || [];
    (tr.patterns || []).forEach(p => { // (dress puts a member's mangles on the track: they go onto each of its patterns)
      p.mangles = (p.mangles || []).concat(mg.filter(m => !(p.mangles || []).some(x => x.type === m.type)).map(m => JSON.parse(JSON.stringify(m))));
      if (!p.lanes) p.lanes = [];
    });
    delete tr.mangles;
    if (!tr.inserts) tr.inserts = [];
  });
}
// a member's sound, mix and colour (the genre's per-member colour: insert, sends, LFO, pan)
/** @param {BandSong} song @param {number} t @param {number} m @param {BandGenre} g @param {BandGx} gx @param {{ lyric?: string } | null} [o] @param {string} [sound] */
function dress(song, t, m, g, gx, o, sound) {
  const tr = song.tracks[t], snd = sound || B.soundFor(g, m), col = (g.colour || [])[m];
  if (!tr) throw Error('Missing track for ' + snd);
  tr.name = (m === 0 ? 'DRUMS' : (gx.chant ? ['', B.chantKind(gx.g) === 'organum' ? 'ORGANALIS' : 'ISON', 'SCHOLA', 'CANTOR'][m] : ((g.who || [])[m - 1] || ['', 'BASS', 'KEYS', 'LEAD'][m]))).slice(0, 12);
  tr.color = ['RED', 'ORANGE', 'YELLOW', 'GREEN'][m];
  tr.mode = m === 0 ? 3 : gx.chant ? 1 : m === 2 ? 0 : m === 3 && gx.flags.has('HARM') ? 0 : 1;   // (chant: every voice MONO, legato)
  // Even a single pedal line needs separate pipes. Mono legato retunes the previous sounding bore.
  if (m !== 0 && snd === 'Pipe organ, model') tr.mode = 0;
  tr.human = gx.flags.has('HUMAN') ? 18 : 0; tr.groove = 0;
  // the mix (measured over the demo songs, tools/mix_check.cpp): the bass sat 8 to 16 dB over the others, the drums 10
  // by role, measured over a dozen built genres (s88level, docs/STELLATE88.md 16): a sustained third chair (a pad, an
  // organ, strings) sits 5 dB under comping keys; a bass 2 dB over where it was; a brushed or hand kit 1.4 dB up
  // (a kit through a drive insert: the insert's own level is down, so nothing clips before the fader; the fader makes it up)
  const padChair = m === 2 && isPad(snd) && !gx.chant, softKit = m === 0 && /^(Jazz|Brush|Hand drum|World) kit/.test(snd), c0 = (g.colour || [])[0];
  const drumDrive = m === 0 && c0 && ['SOFT', 'HARD', 'FUZZ', 'FOLD'].includes(c0[0]) && !gx.chant ? 1.5 : 1;
  const archD = B.classifyArchetype(g);
  const softArch = archD === 'JAZZ_BOSSA' || archD === 'FOLK_COUNTRY_BLUES' || archD === 'CLASSICAL_ORCH' || archD === 'AMBIENT_DREAM';
  const clubArch = archD === 'HOUSE_ACID' || archD === 'TECHNO_RAVE' || archD === 'HIPHOP_LOFI' || archD === 'BREAKS_DNB';
  const drumBase = softArch ? 0.56 : (clubArch ? 0.66 : 0.62);
  tr.level = 78 * 10 ** (((g.trim || [])[m] || 0) / 40) * [drumBase * drumDrive, 0.55, padChair ? 0.55 : 1, 1][m];   // (as asked, whole: settleLevel sets the fader)
  tr.sound = snd;
  // The kit plays the pads' patches. Lowering the track patch alone leaves
  // every hit unchanged, as does moving cutoff with the filter bypassed.
  const dark = g.tone?.[m] || 0;
  /** @param {Patch} patch */
  const closeTop = patch => {
    if (!dark) return;
    if (g.own && !patch.filter) { patch.filter = 1; patch.res = Math.min(patch.res || 0, 10); }
    patch.cut = clamp((patch.cut ?? 110) - 8 * dark, 20, 127);
  };
  if (m === 0) {
    const kit = named(PRESETS.kits, snd);
    if (kit) tr.kit = clone(kit.kit);
    castKit(tr, g); if (gx.g.cycle && !gx.g.cycle.by) { cycleKit(tr, gx.g.cycle); tr.name = gx.g.cycle.name || tr.name; }
    // Keep drum pads clean below 0 dBFS without slamming the track fader to 100!
    if (tr.kit) {
      const padScale = softKit ? 0.78 : (clubArch ? 0.76 : 0.74);
      tr.kit.forEach(p => {
        if (!p) return;
        p.level = Math.round((p.level ?? 90) * padScale);
        if (g.own) closeTop(p);
      });
    }
    tr.patch = tr.patch || (tr.kit && tr.kit[0]) || null;
  } else {
    const pr = named(PRESETS.patches, snd);
    if (!pr && patchOf(g, m)) throw Error(g.name + ' needs the ' + snd + ' preset');
    if (pr) tr.patch = clone(pr.patch);
    if (tr.patch && g.mutes?.[m]) muffle(tr.patch);
    if (tr.patch) closeTop(tr.patch);
    if (m === 1 && gx.flags.has('ACID') && tr.patch) { tr.patch.glideMode = 2; tr.patch.glide = tr.patch.glide || 60; tr.patch.accent = Math.max(tr.patch.accent || 0, 70); }
    if ((tr.patch && (S88.layers?.(tr.patch) || tr.patch.ops || []).some(op => op.type === 'VOICE')) || /, (sung|spoken)$|^Talking bass$|choir/i.test(snd)) tr.lyric = (o && o.lyric && m === 3) ? o.lyric : B.lyricFor(g, m);
  }
  delete tr.insert; tr.inserts = [];
  tr.sends = [0, 0, 0];
  if (col) {
    const [ins, ia, imix, cho, dly, rev, lfo, amt, sync, pan] = col;
    if (['SOFT', 'HARD', 'FUZZ', 'FOLD'].includes(ins)) tr.inserts = [warm([clamp(ins === 'SOFT' ? ia >> 1 : ia, 0, 100), 55, ins === 'FUZZ' ? 80 : 40, m === 0 ? 40 : 70], clamp(imix,0,100))];
    else if (ins === 'CRUSH') tr.inserts = [steps(clamp(ia, 0, 100), clamp(imix,0,100))];
    // (who sings words has a touch of it at most: at a guitar's strength the words go, heard blind, from nine in ten to two)
    if (tr.lyric && (S88.layers?.(tr.patch) || tr.patch?.ops || []).some(op => op.type === 'VOICE' && (op.engine || 0) >= 5)) for (const x of tr.inserts) { x.p[0] = Math.min(x.p[0], vocalDrive); x.mix = Math.min(x.mix ?? 100, 25); }
    tr.sends = [clamp(Math.round(rev * 0.9), 0, 60), clamp(dly, 0, 60), clamp(cho + (['PHASR', 'FLANG', 'CHOR'].includes(ins) ? 25 : 0), 0, 70)];
    tr.pan = clamp(pan | 0, -100, 100);
    if (tr.patch && m && lfo !== 'NONE' && tr.patch.lfo && tr.patch.mod) {
      /** @type {Record<string, number>} */
      const SY = { FREE: 0, '4BAR': 17, '2BAR': 15, '1': 14, '2': 12, '4': 9, '8': 6 }; // (M.LFO_DIVS)
      // VIB: a singer's or a player's vibrato, about 5.5 Hz (rate 86: the LFO is 0.02 Hz x 2^(rate/127 x 12)) and 8, 12 or
      // 16 cents each way for the colour's 1, 2, 3 (a PITCH route is 24 semitones at 100). It was rate 70 (2 Hz) and
      // amount 1-12 (24 to 288 cents), on top of the patch's own vibrato: Paul's "endless pitch wobble". A patch that
      // has a vibrato keeps its own.
      const vib = lfo === 'VIB', hasVib = tr.patch.mod.some(r => (/** @type {string | number} */ (r.dst) === 1 || r.dst === 'PITCH') && (r.src === 2 || r.src === 3) && r.amt);
      if (!(vib && hasVib)) {
        tr.patch.lfo[1] = Object.assign({}, tr.patch.lfo[1], { shape: 0, rate: vib ? 86 : 55, div: vib ? 0 : SY[sync] || 0, delay: vib ? 350 : 0 });
        const dst = lfo === 'TREM' ? 'VOICE VOLUME' : vib ? 'PITCH' : 'CUTOFF', a = vib ? Math.round((4 + 4 * clamp(amt, 1, 3)) / 24 * 100) / 100 : clamp(amt, 5, 60);
        route(tr.patch, 3, dst, a); // (by name, section 15; not where the patch cannot hear it: a WOB on a patch without a filter)
      }
    }
  }
  if (gx.chant && m) { tr.sends = [55, 0, 20]; delete tr.insert; tr.inserts = []; }
  const nm = kindName(g);
  if (/TRANCE|ACID HOUSE|EURODANCE|^HOUSE$/.test(nm) && m === 2 && !tr.inserts.length)
    tr.inserts = [/TRANCE/.test(nm) ? {"type":"BEATLAB","p":[50,33.333333333333336,100,10,25,48.387097,0,7,0,25,85,15,72,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,100,100,100,100,100,100,100],"mix":90,"on":1,"rows":[". 100 100 . 100 100 . 100 100 . 100 100 . 100 100 ."]} : {"type":"BEATLAB","p":[50,33.333333333333336,100,10,25,48.387097,0,7,0,25,85,15,72,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,100,100,100,100,100,100,100],"mix":55,"on":1,"rows":[". 100 100 100 . 100 100 100 . 100 100 100 . 100 100 100"]}];
  if (/ACID/.test(nm) && m === 1 && !tr.inserts.length) tr.inserts = [warm([45, 60, 50, 65], 70)];
  if (/BREAKBEAT|BIG BEAT|DRUM\+BASS|JUNGLE/.test(nm) && m === 0 && !tr.inserts.length) tr.inserts = [{"type":"BEATLAB","p":[50,33.333333333333336,25,10,25,48.387097,0,7,0,16.666666666666668,100,50,50,50,20,10,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,0,100,50,50,50,30,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,50,100,100,100,100,100,100,100],"mix":100,"on":1}];
  tr.mangles = (tr.mangles || []).filter(x => x.type !== 'STRUM');
  if (m === 2 && gx.amp && !DRIVEN(gx.amp)) tr.mangles.push({ type: 'STRUM', on: 1, p: { time: gx.amp === 'NYLON' ? 14 : 9, dir: 2 } });   // (dir: an index, 2 ALTERNATE)
  produceTrack(song, t, m, g, gx);
  tr.role = roleOf(tr, m).toUpperCase(); // (MXA-88's role: the engine need not guess from the name)
  castTrack(song, t, m, g, gx);
  profileTrack(song, t, m, g, gx);
  settleLevel(tr);
  dynTrack(song, t, m, g, gx);
}
// ======================================================================= the producer (docs/STELLATE88.md 16)
// What Stellate decides around the notes, per genre and member (the lilguys firmware's genre rows and the web desk's
// role rules): the sends and their effects, the inserts, the filter and envelopes, the EQ, the modulation, glide,
// a singer's vibrato and breath, the master. Deterministic: only the genre and the member.
/** @type {Record<string, RegExp>} */
const KINDS = {
  amb: /AMBIENT|DRONE|NEW AGE|DREAM|SHOEGAZE|CHORALE|GREGORIAN|ORGANUM|HYMN|REQUIEM|ANTIPHON|PLAINSONG/,
  dub: /\bDUB\b|\bREGGAE\b|ROCKSTEADY|LOVERS/,
  dance: /HOUSE|TECHNO|TRANCE|RAVE|EURODANCE|GARAGE|ELECTRO|IDM|BREAKBEAT|BIG BEAT|DRUM\+BASS|JUNGLE|DISCO|HI-NRG|ITALO|SYNTHWAVE/,
  rock: /ROCK|PUNK|METAL|GRUNGE|KRAUT|SURF|ROCKABILLY/,
  jazz: /JAZZ|SWING|BEBOP|BOSSA|BLUES|EXOTICA/,
  soul: /SOUL|GOSPEL|TAMBOURINE|R&B|FUNK|NEW JACK|DOO-WOP/,
  dark: /\bDUB\b|TRIP HOP|LO-FI|LOFI|BOOM BAP|VAPOR/,
  worn: /LO-FI|LOFI|BOOM BAP|VAPOR|TRIP HOP|\bDUB\b/,
};
/** @param {BandGenreRef} g @returns {BandKinds} */
const kindsOf = g => { const n = kindName(g), k = /** @type {Record<string, boolean | string>} */ ({}); for (const x in KINDS) k[x] = KINDS[x].test(n); k.n = n; return /** @type {BandKinds} */ (/** @type {unknown} */ (k)); };   // (each kind, and n)
B.kindsOf = kindsOf;
// the strip EQ's 0..127 (14.1): a gain in dB, a frequency in Hz (model.js M.eqLowHz ... inverted)
/** @param {number} db */
const eqDb = db => clamp(Math.round((64 + (db >= 0 ? db / 15 * 63 : db / 15 * 64)) * 10) / 10, 0, 127);
/** @param {number} hz */
const eqLowF = hz => clamp(Math.round((hz <= 100 ? 64 * Math.log(hz / 20) / Math.log(5) : 64 + 63 * Math.log(hz / 100) / Math.log(5)) * 10) / 10, 0, 127);
/** @param {number} hz */
const eqMidF = hz => clamp(Math.round((hz <= 1000 ? 55 * Math.log(hz / 200) / Math.log(5) : 55 + 72 * Math.log(hz / 1000) / Math.log(8)) * 10) / 10, 0, 127);
const EQ_FLAT = () => ({ on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 });
/** @param {number} hz */
const eqHighF = hz => clamp(Math.round((hz <= 8000 ? 90 * Math.log(hz / 1500) / Math.log(8000 / 1500) : 90 + 37 * Math.log(hz / 8000) / Math.log(2)) * 10) / 10, 0, 127);
/** @param {number} q */
const eqQ = q => clamp(Math.round((q <= 1 ? 51 * Math.log(q / 0.3) / Math.log(1 / 0.3) : 51 + 76 * Math.log(q) / Math.log(6)) * 10) / 10, 0, 127);
// a strip's EQ from the genre's lean (B.MIX_PROFILES' eq) for a role: the owners' weight (a low shelf), the others'
// low end cleared under 150 Hz, the lead's and the voice's presence (a bell), air or darkness (the high shelf). Small:
// SMART MIX (src/stellate88/SmartEq.h) works from the notes and the sound, and leaves what is already right
/** @param {BandMixProfile | null} P @param {BandMixRole} role @param {EqSettings | undefined} cur @param {{ scoop?: boolean, dark?: boolean, chant?: boolean }} [o] @returns {EqSettings} */
function eqIntentFor(P, role, cur, o) {
  const q = /** @type {BandEqLean} */ ((P && P.eq) || {}), e = Object.assign(EQ_FLAT(), cur || {}), at = /** @param {'low' | 'lowHz' | 'air' | 'airHz' | 'presence' | 'clear'} k @param {number} d @returns {number} */ (k, d) => { const v = q[k]; return v == null ? d : typeof v === 'number' ? v : v[role] != null ? v[role] : d; };
  const low = at('low', 0), clear = at('clear', role === 'pad' ? 4 : role === 'keys' ? 3 : 0);
  if ((role === 'drums' || role === 'bass') && Math.abs(low) >= 0.5) { e.low = eqDb(low); e.lowF = eqLowF(at('lowHz', 80)); }
  if ((role === 'keys' || role === 'pad') && clear >= 0.5) { e.low = eqDb(-clear); e.lowF = eqLowF(150); }
  const pres = at('presence', 0);
  if ((role === 'lead' || role === 'voice') && pres >= 0.5) { e.mid = eqDb(pres); e.midF = eqMidF(role === 'voice' ? 3000 : 2500); e.midQ = 51; }
  if (o && o.scoop) { e.mid = eqDb(-4); e.midF = eqMidF(640); e.midQ = 51; }
  let air = at('air', 0);
  if (o && o.dark && !(P && P.eq && P.eq.air)) air = Math.min(air, -2); // (a dark genre without a lean of its own: its keys and lead darker)
  if (Math.abs(air) >= 0.5) { e.high = eqDb(air); e.highF = eqHighF(at('airHz', role === 'voice' || role === 'drums' ? 10000 : 8000)); }
  return e;
}
// what a patch can hear of a destination (model.js M.DESTS need: here the ones the producer routes to)
B.canHear = (patch, dst) => {
  if (!patch) return false;
  const ops = S88.layers?.(patch) || patch.ops || [];
  if (dst === 'CUTOFF' || dst === 'RESONANCE') return (patch.filter | 0) > 0;
  const m = /^OP ([ABCD]) TABLE [XYZ]$/.exec(dst);
  if (m) { const o = ops['ABCD'.indexOf(m[1])]; return !!o && o.type === 'TABLE'; }
  if (dst === 'LFO 3 AMOUNT' || dst === 'LFO 4 AMOUNT') return true;
  return true;
};
/** @param {string | null | undefined} snd */
/** a group of voices */ const CHOIRS = /^(Tenor duet|Alto trio|Soprano quartet|Wide choir|Fifths choir|Robot choir|Schola|Organum pair|Chorus|Chorus of (?:men|women)), sung$/;
const isPad = (/** @type {string | undefined} */ snd) => /\bpad\b|strings|string machine|choir|organ|drone|chant|schola|(duet|trio|quartet), sung|^alto, sung|wall/i.test(snd || '');
/** @param {string | null | undefined} snd */
const isWind = snd => /sax|scooped|flute|trumpet|clarinet|oboe|recorder|whistle|shakuhachi|shehnai|pan pipes|trombone|tuba|melodica|harmonica|brass|horn/i.test(snd || '');
/** @param {Patch | null | undefined} patch */
const voiceOp = patch => (S88.layers?.(patch) || patch?.ops || []).find(o => o.type === 'VOICE');
// a route by name into the first free slot (sixteen at most); a route the patch cannot hear is not made
/** @param {Patch | null | undefined} patch @param {number} src @param {string} dst @param {number} amt */
function route(patch, src, dst, amt) {
  if (!patch || !B.canHear(patch, dst)) return false;
  if (!patch.mod) patch.mod = [];
  const free = patch.mod.findIndex(r => !r || !r.src || !r.dst || r.dst === 'OFF' || /** @type {string | number} */ (r.dst) === 0);
  const r = /** @type {Route} */ ({ src, dst, amt });   // (via: the engine's default)
  if (free >= 0) patch.mod[free] = r; else if (patch.mod.length < 16) patch.mod.push(r); else return false;
  return true;
}
/** @param {Patch} patch @param {number} k @param {Partial<Lfo>} o */
const lfoAt = (patch, k, o) => {
  if (!patch.lfo) patch.lfo = [];
  while (patch.lfo.length < 4) patch.lfo.push(/** @type {Lfo} */ ({ shape: patch.lfo.length === 1 ? 7 : 0, rate: patch.lfo.length === 1 ? 30 : 50, div: 0, delay: 0, retrig: 1, uni: 0 }));   // (the rest: the engine's defaults)
  patch.lfo[k] = Object.assign({}, patch.lfo[k], o);
};
/** @param {Patch} patch @param {number} src */
const usesSrc = (patch, src) => (patch.mod || []).some(r => r && r.src === src && r.amt && r.dst && r.dst !== 'OFF');
// the guitarist's amp (the firmware's ST_AMP): its insert, chorus and reverb (0..100 here)
// Band settings are lab controls. A compressor and punch can share a strip.
/** @typedef {[number, number, number, number]} BandControls */
/** @param {string} type @param {Record<number, number>} values @param {number} mix
 * @returns {BandInsert} */
function setting(type, values, mix) {
  /** @type {S88Model} */
  const M = packM() || require('./model.js');
  const p = M.insert({ type }).p;
  Object.assign(p, values);
  return packPreset(type, p, mix);
}
/** @type {(controls: BandControls, mix: number) => BandInsert} */
const compress = ([threshold, ratio, rise, fall],mix) =>
  setting('LIMITLAB',[threshold,ratio*Math.log(20)/Math.log(16),.1*1000**(rise/100),100**(fall/100)],mix);
/** @type {typeof compress} */
const punch = (p,mix) => setting('LIMITLAB',{...p,9:43},mix);
const driveLevel = (/** @type {number} */ amount) => (12 + 20 * Math.log10(1 + .24 * amount)) / .48;
const vocalDrive = driveLevel(25);
/** @type {typeof compress} */
const warm = ([drive,tone,bias,level],mix) => setting('FUZZLAB',{
  0:driveLevel(drive),1:tone,2:50,3:50,9:3.571429,
  12:50+.2*bias,15:50+20*Math.log10(.016*level)/.36,57:0,58:0
},mix);
/** @param {number} depth @param {number} mix */
const steps = (depth, mix) => ({gain: 2, ...setting('FUZZLAB',{
  0:25,1:44,2:50,3:50,9:35.714286,11:depth*.38,14:90,57:0,58:0
},mix)});
/** @type {(controls: [number, number], mix: number) => BandInsert} */
const cut = ([freq, res], mix) => ({
  ...setting('FILTERLAB',{0:freq,1:res,9:mix?6:4,16:0},mix),gain: mix ? -1.7 : 0, band:mix?'':'hp'
});
/** @type {Record<string, (mix: number) => BandInsert>} */
const colours = {
  'bbd': mix => setting('MODLAB',{"0":63.660779,"1":26,"2":85,"9":8.333333,"11":24,"12":52,"14":67,"16":0,"17":100},mix),
  'cloud': mix => setting('DELAYLAB',{"0":66.666667,"1":50,"2":61,"3":0,"5":100},mix),
  'diode-clip': mix => setting('FUZZLAB',{"0":36.5,"1":60,"2":50,"3":50,"9":75,"11":12.5,"14":90,"57":0,"58":0},mix),
  'fir-echo': mix => setting('DELAYLAB',{"0":66.666667,"1":50,"2":61,"3":0,"5":17},mix),
  'hall-16': mix => setting('VERBLAB',{"0":65,"1":70,"2":0,"3":55,"4":72.727273,"8":71.428571,"9":0,"14":0,"49":50,"51":100,"52":0},mix),
  'tank': mix => setting('VERBLAB',{"0":55,"1":50,"2":0,"3":60,"4":81.818182,"8":71.428571,"9":0,"14":0,"49":40,"51":100,"52":0},mix),
  'tape': mix => setting('FUZZLAB',{"0":26,"1":48,"2":50,"3":50,"9":7.142857,"11":4,"14":90,"57":0,"58":0},mix),
  'vhs': mix => setting('FUZZLAB',{"0":34,"1":30,"2":50,"3":50,"9":100,"11":10,"14":90,"57":0,"58":0},mix),
  'vinyl': mix => setting('FUZZLAB',{"0":24,"1":30,"2":50,"3":50,"9":100,"14":90,"57":0,"58":0},mix),
  'spring': mix => setting('VERBLAB',{"0":55,"1":50,"2":0,"3":92,"4":54.545455,"8":71.428571,"9":0,"14":0,"49":85,"50":45,"51":100,"52":0},mix),
  'wah10': mix => setting('FILTERLAB',{"0":1,"1":10,"3":85,"16":0},mix),
  'wah15': mix => setting('FILTERLAB',{"0":1,"1":15,"3":85,"16":0},mix),
  'tremolo': mix => setting('MODLAB',{"0":78,"1":60,"2":60,"9":41.666667,"11":0,"16":0},mix),
  'exciter': mix => setting('FUZZLAB',{"0":39,"1":40,"2":50,"3":50,"9":67.857143,"11":15,"14":25,"57":0,"58":0},mix),
  'deEsser': mix => setting('LIMITLAB',{"0":54.166667,"1":50,"2":1,"3":6,"9":57.142857},mix),
  'space': mix => setting('MODLAB',{"0":38.074433,"1":26,"2":85,"9":8.333333,"11":24,"12":52,"14":67},mix),
  'fast': mix => setting('MODLAB',{"0":39.442328,"1":40,"2":75,"9":58.333333,"11":68,"12":20,"16":0},mix),
  'slow': mix => setting('MODLAB',{"0":38.074433,"1":40,"2":60,"9":58.333333,"11":68,"12":20,"16":0},mix),
};
/** @param {string} name @param {number} mix */
const colour = (name, mix) => {
  if (!Object.hasOwn(colours,name)) throw Error('Unknown band colour ' + name);
  const slot = colours[name](mix);
  if (name === 'tape') slot.gain = -1.5;
  return slot;
};

/** @type {Record<string, { ins?: () => BandInsert, also?: () => BandInsert,
 *   cho?: number, rev: number, scoop?: number }>} */
const AMP_FX = {
  CLEAN: { cho: 16, rev: 28 }, CRUNCH: { ins: () => warm([59, 55, 40, 70], 100), rev: 20 }, DRIVE: { ins: () => warm([55, 50, 40, 70], 100), rev: 20, scoop: 1 },
  FUZZ: { ins: () => warm([71, 45, 80, 65], 100), rev: 16, scoop: 1 }, JAZZ: { rev: 28 }, NYLON: { cho: 10, rev: 28 },
  WAH: { ins: () => cut([60, 25], 90), also: () => warm([35, 55, 40, 70], 55), rev: 12 }, WASH: { ins: () => warm([55, 50, 80, 65], 55), cho: 47, rev: 80 },
};


/** @param {BandSong} song @param {number} t @param {number} m @param {BandGenre} g @param {BandGx} gx */
function produceTrack(song, t, m, g, gx) {
  const tr = song.tracks[t], P = tr.patch, k = kindsOf(g), snd = tr.sound || '', col = (g.colour || [])[m];
  const pad = m === 2 && (isPad(snd) || k.amb), lead = m === 3, vop = voiceOp(P);
  // ---- sends: the colour's floors (reverb capped at 45 of 127, as the firmware's), drums half, pads a touch more
  if (col && !gx.chant) {
    const rev = col[5] | 0;
    let a = Math.round(Math.min(rev, 45) * 0.9);
    if (m === 0) a = Math.min(30, Math.round(a * 0.5));
    if (pad) a += 12;
    tr.sends[0] = clamp(a, 0, 70);
  }
  // ---- the guitarist's amp (the third chair)
  const amp = m === 2 && gx.amp ? AMP_FX[gx.amp] : null;
  if (amp) {
    if (amp.ins && !tr.inserts.length) { tr.inserts.push(amp.ins()); if (amp.also) tr.inserts.push(amp.also()); }
    if (amp.cho) tr.sends[2] = clamp(Math.max(tr.sends[2], amp.cho), 0, 70);
    if (amp.rev) tr.sends[0] = clamp(gx.amp === 'WASH' ? amp.rev : Math.max(tr.sends[0], amp.rev), 0, 85);
  }
  // ---- the EQ: the genre's lean (B.eqProfile: weight for the owners of the low end, presence and air by role, the
  // others' low end cleared), a driven guitar scooped. SMART MIX then works from each track's notes and sound (17.3)
  tr.eq = eqIntentFor(B.eqProfile(g), roleOf(tr, m), tr.eq, { scoop: !!(amp && amp.scoop), dark: k.dark && (m === 2 || lead), chant: gx.chant });
  if (!P || m === 0) return;
  // ---- envelopes: a drifting genre's keys come in slowly and ring; a choir lets go slowly
  if (m === 2 && k.amb) (P.ops || []).forEach(o => { if (o.env && o.type !== 'OFF') { o.env.a = Math.max(o.env.a || 0, 300); o.env.r = Math.min(60000, Math.max(o.env.r || 0, 1500)); } });
  if (vop && CHOIRS.test(snd) && vop.env) vop.env.r = Math.max(vop.env.r || 0, 700);
  // ---- modulation: a wind's late vibrato; a drifting genre's pad moving slowly
  const hasVib = (P.mod || []).some(r => r && r.amt && [2, 3, 12, 13].includes(r.src) && (r.dst === 'PITCH' || /** @type {string | number} */ (r.dst) === 1));
  if (isWind(snd) && !hasVib) { // (a patch with a vibrato of its own keeps it)
    lfoAt(P, 2, { shape: 0, rate: 85, div: 0, delay: 400, retrig: 1, uni: 0 });
    route(P, 12, 'PITCH', 0.5); // (12 cents each way: a PITCH route is 24 semitones at 100)
  }
  if (pad && !gx.chant && (k.amb || k.dub) && !usesSrc(P, 13)) {
    lfoAt(P, 3, { shape: 0, rate: 20, div: 0, delay: 0, retrig: 0, uni: 0 });
    route(P, 13, 'CUTOFF', 8);
    route(P, 13, 'VOICE PAN', 20);
    if (P.ops?.[0]?.type === 'TABLE') route(P, 13, 'OP A TABLE X', 10);
  }
  // ---- glide: an acid bass slides; the gliding genres' leads; a fretless lead always
  if (lead) {
    const G = /TRANCE/.test(k.n) ? [50, 0] : /SYNTHWAVE/.test(k.n) ? [45, 0] : /G-FUNK/.test(k.n) ? [60, 0] : /ITALO/.test(k.n) ? [30, 0]
      : /EURODANCE/.test(k.n) ? [70, 2] : /HI-NRG/.test(k.n) ? [80, 2] : /ELECTRO/.test(k.n) ? [100, 2] : /^(Oud|Erhu)\b/.test(snd) ? [/^Oud/.test(snd) ? 160 : 90, 1] : null;
    if (G) { P.glide = G[0]; P.glideMode = G[1]; }
  }
  // ---- a singer's vibrato and breath (the web's MOUTHS)
  if (vop) {
    if (!P.speech) P.speech = { rate: 100, size: 100, vib: 30, glide: 35 };
    P.speech.vib = gx.chant ? 0 : k.soul || k.jazz ? 60 : k.amb ? 20 : 35;
    vop.breath = Math.max(vop.breath || 0, CHOIRS.test(snd) || (vop.choir | 0) > 1 ? 22 : 12);
  }
}
B.produceTrack = produceTrack;
// the song's: the echo's character, the reverb budget against density, the master
/** @param {BandSong} out @param {BandGenre} g */
function produceSong(out, g) {
  const k = kindsOf(g), members = (out.band && out.band.members) || [];
  // the echo takes its character from the member that sends most to it (the firmware's ECHO: time, feedback)
  const echo = out.fx && out.fx[1];
  if (echo && echo.type === 'DELAYLAB') {
    const e = Math.min(10, Math.round(Math.max(0, ...out.tracks.map(t => (t.sends || [])[1] || 0)) / 6));

    echo.div = (g.swing | 0) > 20 ? 2 : e <= 3 ? 2 : e <= 6 ? 3 : e <= 8 ? 5 : 6;
    echo.p[0] = [33.333333,40.25,50,59.749375,56.92,66.666667,76.416,83.33,100][echo.div]; delete echo.div;
    echo.p[1] = (echo.p[5]===67?.9:1)*Math.min(80, Math.round((60 + 5.5 * e) / 127 * 100));
  }
  // the reverb budget (the web desk's): the busier the drums, the less wash the sends may add up to
  const drums = members[0];
  const secs = out.sections || [], scenes = out.scenes || [];
  let withDrums = 0;
  secs.forEach(s => { const sc = scenes.find(x => x.id === s.scene); if (drums != null && drums >= 0 && sc && sc.pats && sc.pats[drums] >= 0) withDrums += s.bars * (s.repeat || 1); });
  const total = secs.reduce((a, s) => a + s.bars * (s.repeat || 1), 0) || 1, density = withDrums / total;
  const cap = 2.2 - 1.9 * density, ret = out.fx && out.fx[0] ? (out.fx[0].ret || 0) / 100 : 0.7;
  const sum = out.tracks.reduce((a, t) => a + ((t.sends || [])[0] || 0) / 100, 0) * ret * 0.75;
  const scale = sum > cap && !B.mixProfile(g) ? Math.max(0.55, cap / sum) : 1; // (a genre with a mix profile has its space by design)
  if (scale < 1) out.tracks.forEach(t => { if (t.sends) t.sends[0] = Math.round(t.sends[0] * scale); });
  out.band = Object.assign(out.band || {}, { produced: { density: Math.round(density * 100) / 100, reverbScale: Math.round(scale * 100) / 100 } });
  // the master: glue from the genre's (0..10), tape by family
  const glue = clamp(10 + (g.glue == null ? 4 : g.glue) * 9, 10, 100);
  const tape = k.worn ? 50 : k.soul ? 40 : k.jazz ? 25 : k.dance ? 20 : 15;
  out.mix = Object.assign({ gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 }, out.mix || {},
    { glue, tape });
}
B.produceSong = produceSong;
// Only an explicit deviation from the source should override the console.
B.userGlue = genre => {
  const g = typeof genre === 'string' ? BY.get(genre) : genre;
  const parent = g?.own && g.as && BY.get(g.as);
  return parent && g.glue != null && g.glue !== parent.glue ? clamp(10 + g.glue * 9, 10, 100) : undefined;
};
// Capture this take before the asynchronous mix. The desk evens out level
// and resets pan and sends. Give only the changed controls back to the
// composer, matching returns by effect (the desk renumbers or drops them).
B.userMix = name => {
  const g = BY.get(name);
  if (!g?.own || !g.as) return;
  const parent = BY.get(g.as);
  if (!parent) return;
  return (before, mixed) => {
    const buses = mixed.buses || [];
    /** @param {Track} tr @param {string} type @param {number} amount */
    function send(tr, type, amount) {
      const match = (/** @type {Bus} */ b) => b.inserts?.[0]?.type === type;
      let i = buses.findIndex(match);
      if (i < 0 && amount && buses.length < 16) {
        const old = before.buses?.find(match);
        if (!old) return;
        // The old chain fed different bus numbers. Restore only this return.
        i = buses.push({ ...old, sends: [], sendPre: [] }) - 1;
        mixed.buses = buses;
      }
      if (i < 0) return;
      const sends = tr.sends ||= [];
      while (sends.length <= i) sends.push(0);
      sends[i] = Math.round(amount * 100 / 127);
    }
    /** @type {number[]} */
    const members = mixed.band?.members || [];
    members.forEach((t, m) => {
      const tr = mixed.tracks[t], col = g.colour?.[m], original = parent.colour?.[m];
      if (!tr || !col || !original) return;
      const trim = (g.trim?.[m] || 0) - (parent.trim?.[m] || 0);
      if (trim) tr.level = clamp(Math.round((tr.level ?? 80) * 10 ** (trim / 40) * 10) / 10, 0, 100);
      if (col[9] !== original[9]) tr.pan = col[9];
      if (col[4] !== original[4]) send(tr, 'DELAYLAB', col[4]);
      if (col[5] !== original[5]) send(tr, 'VERBLAB', col[5]);
    });
  };
};
// ======================================================================= the genre's mix character
// A genre's mix as data (docs/STELLATE88.md 16.1): who is up front (roleDb, dB against the role's own level; SMART MIX
// takes these as its targets' offsets), the drums' treatment (their own space on send C: its type, size, pre-delay and
// how much they send; parallel compression, transient punch and tape when the engine has those inserts; their width
// and the toms' and cymbals' prominence), the space (the reverb and the delay, how wet each role is) and the master.
// Where Stellate has a rule it is quoted (src); the rest are ours (src 'ours'), from how these records are made.
// The first profile whose match fits the genre's name or family is the genre's; none: DEFAULT (no change).
/** @type {BandMixRole[]} */
const ROLES5 = ['drums', 'bass', 'keys', 'pad', 'lead', 'voice'];
// <spl mixes> made by tools/content.mjs from ui/spl/band/mixes.spl: change it there
B.MIX_PROFILES = [
  { id: 'POST-ROCK', match: /POST-ROCK|SPACE ROCK|POST-METAL|MATH ROCK/, src: 'ours', note: 'huge drums and walls of guitars up front, the bass full under them, the voice sitting in; everything in one big hall', roleDb: { drums: 3, bass: 1.5, keys: 2, pad: 1, lead: 1, voice: -2 }, drums: { space: { type: 'VERBLAB', p: [64.168734, 74.4, 18, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, ret: 75, name: 'Hall' }, send: 48, parallel: 55, punch: 45, tape: 10, width: 1.6, toms: 3, cymbals: 2 }, space: { reverb: { type: 'VERBLAB', p: [63.828654, 73, 30, 100, 18.181818, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, ret: 80, name: 'Hall' }, delay: { type: 'DELAYLAB', p: [59.749375, 60, 64.25, 0, 100, 33, 0, 0, 0, 100, 50, 18.75, 100, 50, 0, 50, 12.5, 100, 50, 0, 50, 18.75, 100, 50, 0, 50, 25, 100, 50, 0, 50, 31.25, 100, 50, 0, 50, 37.5, 100, 50, 0, 50, 43.75, 100, 50, 0, 50, 50, 100, 50, 0, 50, 56.25, 100, 50, 0, 50, 62.5, 100, 50, 0, 50, 68.75, 100, 50, 0, 50, 75, 100, 50, 0, 50, 81.25, 100, 50, 0, 50, 87.5, 100, 50, 0, 50, 93.75, 100, 50, 0, 50, 100, 100, 50, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 50, 30], mix: 100, ret: 55, name: 'Tape echo' }, wet: { bass: 4, keys: 38, pad: 45, lead: 34, voice: 30 } }, master: { glue: 60, tape: 30 }, eq: { lowOwner: 'kick', low: { drums: 2.5, bass: 1 }, lowHz: { drums: 70, bass: 90 }, air: { drums: 2, keys: 0, pad: -1, lead: 1, voice: 1.5 }, presence: { lead: 1, voice: 1.5 } }, dyn: { comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1, lead: 1 }, ring: { drums: 6 } } },
  { id: 'SHOEGAZE', match: /SHOEGAZE|DREAM POP|AMBIENT POP|NOISE POP/, src: 'ours + Stellate (the WASH amp: fuzz into a long reverb, 110)', note: 'the guitars a wall, the voice buried in it, the drums steady and roomy under the wash', roleDb: { drums: 1, bass: 0, keys: 3, pad: 2, lead: 0, voice: -1 }, drums: { space: { type: 'VERBLAB', p: [29.886932, 59.649123, 4, 100, 0, 50, 30, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -0.5, ret: 75, name: 'Room' }, send: 30, parallel: 40, punch: 20, tape: 15, width: 1.3, toms: 1, cymbals: -1 }, space: { reverb: { type: 'VERBLAB', p: [85, 85, 0, 55, 36.363636, 50, 35, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 100, 8, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -3, ret: 75, name: 'Shimmer' }, delay: { type: 'DELAYLAB', p: [59.749375, 55, 70.75, 0, 100, 33, 0, 0, 0, 100, 50, 18.75, 100, 50, 0, 50, 12.5, 100, 50, 0, 50, 18.75, 100, 50, 0, 50, 25, 100, 50, 0, 50, 31.25, 100, 50, 0, 50, 37.5, 100, 50, 0, 50, 43.75, 100, 50, 0, 50, 50, 100, 50, 0, 50, 56.25, 100, 50, 0, 50, 62.5, 100, 50, 0, 50, 68.75, 100, 50, 0, 50, 75, 100, 50, 0, 50, 81.25, 100, 50, 0, 50, 87.5, 100, 50, 0, 50, 93.75, 100, 50, 0, 50, 100, 100, 50, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 50, 30], mix: 100, ret: 50, name: 'Tape echo' }, wet: { bass: 0, keys: 55, pad: 55, lead: 45, voice: 55 } }, master: { glue: 55, tape: 40 }, eq: { lowOwner: 'kick', low: { drums: 1 }, lowHz: { drums: 80 }, air: { drums: 1, keys: 1, pad: 0, lead: 0.5, voice: -1 }, presence: { voice: 0 } }, dyn: { comp: { bass: 1, voice: 1 }, add: { bass: 1 } } },
  { id: '80S POP', match: /SYNTHPOP|NEW WAVE|POWER BALLAD|HI-NRG|MINNEAPOLIS|ELECTROPOP|SYNTHDUO|TEEN POP|FM POP|ITALO|SYNTHWAVE|ARENA/, src: 'ours', note: 'the gated reverb snare (a big room cut off short), punchy compressed drums, the voice and the hook in front, bright and wide', roleDb: { drums: 2, bass: 0, keys: 0, pad: -1, lead: 1, voice: 1.5 }, drums: { space: { type: 'VERBLAB', p: [70, 70, 0, 70, 27.272727, 50, 35, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 80, 8, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: 3, ret: 75, name: 'Gated' }, send: 45, parallel: 50, punch: 50, tape: 0, width: 1.4, toms: 2, cymbals: 0 }, space: { reverb: { type: 'VERBLAB', p: [49.79856, 14, 15, 100, 9.090909, 50, 36, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, ret: 70, name: 'Plate' }, delay: { type: 'DELAYLAB', p: [59.749375, 36, 85, 0, 0, 67, 0, 0, 0, 100, 10, 18.75, 100, 50, 0, 50, 12.5, 100, 50, 0, 50, 18.75, 100, 50, 0, 50, 25, 100, 50, 0, 50, 31.25, 100, 50, 0, 50, 37.5, 100, 50, 0, 50, 43.75, 100, 50, 0, 50, 50, 100, 50, 0, 50, 56.25, 100, 50, 0, 50, 62.5, 100, 50, 0, 50, 68.75, 100, 50, 0, 50, 75, 100, 50, 0, 50, 81.25, 100, 50, 0, 50, 87.5, 100, 50, 0, 50, 93.75, 100, 50, 0, 50, 100, 100, 50, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 50, 30], mix: 100, gain: -0.4, ret: 55, name: 'Ping-pong' }, wet: { bass: 0, keys: 25, pad: 30, lead: 28, voice: 24 } }, master: { glue: 55, tape: 15 }, eq: { lowOwner: 'kick', low: { drums: 1.5, bass: -3 }, lowHz: { drums: 70, bass: 70 }, air: { drums: 2, keys: 1, pad: 0, lead: 2, voice: 2.5 }, presence: { lead: 2, voice: 2.5 } }, dyn: { comp: { bass: 1, voice: 1, lead: 1 }, add: { bass: 1, voice: 1, lead: 1, keys: 1 } } },
  { id: 'HIP-HOP', match: /BOOM BAP|TRAP|HIP-HOP|HIP HOP|JAZZ RAP|CRUNK|INSTR HIP|DRILL|GRIME|LO-FI|LOFI/, src: 'Stellate (boom bap: tape warm/worn, glue squash, no space) + ours', note: 'the kick and the bass rule; the drums dry, crushed and up front; the sample under the voice; little space', roleDb: { drums: 3, bass: 3, keys: -3, pad: -4, lead: 0, voice: 1 }, drums: { space: { type: 'VERBLAB', p: [16.14222, 24.561404, 4, 100, 0, 50, 30, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -0.5, ret: 75, name: 'Room' }, send: 8, parallel: 60, punch: 40, tape: 45, width: 1, toms: 0, cymbals: -2 }, space: { reverb: { type: 'VERBLAB', p: [19.806704, 31.578947, 5, 100, 0, 50, 28, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 60, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -3, ret: 45, name: 'Room' }, delay: { type: 'DELAYLAB', p: [59.749375, 30, 86, 0, 0, 0, 0, 0, 0, 100, 50, 18.75, 100, 50, 0, 50, 12.5, 100, 50, 0, 50, 18.75, 100, 50, 0, 50, 25, 100, 50, 0, 50, 31.25, 100, 50, 0, 50, 37.5, 100, 50, 0, 50, 43.75, 100, 50, 0, 50, 50, 100, 50, 0, 50, 56.25, 100, 50, 0, 50, 62.5, 100, 50, 0, 50, 68.75, 100, 50, 0, 50, 75, 100, 50, 0, 50, 81.25, 100, 50, 0, 50, 87.5, 100, 50, 0, 50, 93.75, 100, 50, 0, 50, 100, 100, 50, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 50, 30], mix: 100, gain: -0.4, ret: 35, name: 'Echo' }, wet: { bass: 0, keys: 12, pad: 15, lead: 12, voice: 8 } }, master: { glue: 70, tape: 50 }, eq: { lowOwner: 'bass', low: { drums: 2, bass: 2 }, lowHz: { drums: 80, bass: 55 }, air: { drums: 0, keys: -2, pad: -2, lead: 0, voice: 2 }, presence: { voice: 2 } }, dyn: { comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1 } } },
  { id: 'AMBIENT', match: /AMBIENT|DRONE|NEW AGE|NEOCLASSICAL|DRAMASCORE|NORDIC SCORE|TAPEMUSIC|MINIMAL/, src: 'Stellate (drift: hall/cavern, wide; the reverb budget keeps a beatless wash) + ours', note: 'pads and drones forward, the drums small and far away, everything wet and wide, a gentle master', roleDb: { drums: -6, bass: -1, keys: 1, pad: 0, lead: 0, voice: -1 }, drums: { space: { type: 'VERBLAB', p: [64.667633, 76.5, 40, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, ret: 75, name: 'Hall' }, send: 55, parallel: 0, punch: 0, tape: 0, width: 1.5, toms: -2, cymbals: -3 }, space: { reverb: { type: 'VERBLAB', p: [64.667633, 76.5, 40, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 100, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, ret: 85, name: 'Hall' }, delay: { type: 'DELAYLAB', p: [76.416042, 65, 74, 0, 100, 33, 0, 0, 0, 100, 50, 18.75, 100, 50, 0, 50, 12.5, 100, 50, 0, 50, 18.75, 100, 50, 0, 50, 25, 100, 50, 0, 50, 31.25, 100, 50, 0, 50, 37.5, 100, 50, 0, 50, 43.75, 100, 50, 0, 50, 50, 100, 50, 0, 50, 56.25, 100, 50, 0, 50, 62.5, 100, 50, 0, 50, 68.75, 100, 50, 0, 50, 75, 100, 50, 0, 50, 81.25, 100, 50, 0, 50, 87.5, 100, 50, 0, 50, 93.75, 100, 50, 0, 50, 100, 100, 50, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 50, 30], mix: 100, ret: 50, name: 'Tape echo' }, wet: { bass: 15, keys: 55, pad: 60, lead: 50, voice: 50 } }, master: { glue: 25, tape: 15 }, eq: { air: { drums: -2, keys: 0, pad: 0, lead: 0, voice: 1 }, clear: { keys: 2, pad: 2 }, scale: 0.7 }, dyn: { comp: { voice: 1 }, add: {  }, squeeze: { voice: 0.6 } } },
  { id: 'JAZZ', match: /JAZZ|BEBOP|SWING|BOSSA|COOL|HARD BOP/, src: 'Stellate (jazz: glue soft, space room, tape warm) + ours', note: 'natural: the band as it stands in a room, little processing, the bass clear, the drums not compressed', roleDb: { drums: 0, bass: 1, keys: 0, pad: 0, lead: 0, voice: 0 }, drums: { space: { type: 'VERBLAB', p: [24.239047, 42.105263, 4, 100, 0, 50, 30, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -0.5, ret: 75, name: 'Room' }, send: 18, parallel: 0, punch: 0, tape: 10, width: 1.1, toms: 0, cymbals: 1 }, space: { reverb: { type: 'VERBLAB', p: [24.239047, 42.105263, 4.75, 100, 0, 50, 30, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 70, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -0.5, ret: 55, name: 'Room' }, delay: null, wet: { bass: 4, keys: 20, pad: 22, lead: 22, voice: 20 } }, master: { glue: 25, tape: 25 }, eq: { lowOwner: 'bass', air: { drums: 0.5, keys: 0, pad: 0, lead: 0.5, voice: 1 }, presence: { lead: 0, voice: 1 }, clear: { keys: 1.5, pad: 2 }, scale: 0.5 }, dyn: { comp: { voice: 1 }, add: { voice: 1 }, squeeze: { bass: 0.6, voice: 0.7 } } },
  { id: 'CHANT', eqOnly: true, match: /GREGORIAN|ORGANUM|ANTIPHON|STICHERON|WINCHESTER|SEQUENCE|ZEMA|CHAZZANUT|BYZANTINE|PLAINSONG/, src: 'ours', note: 'the voices with air over a drone, compressed gently, nothing else touched', eq: { air: { voice: 3, pad: 1.5 }, airHz: { voice: 10000 }, presence: { voice: 1 }, clear: { pad: 0, keys: 0 }, scale: 0.8 }, dyn: { drums: { parallel: 0, punch: 0 }, comp: { voice: 1 }, add: { voice: 1 }, squeeze: { voice: 0.6 } } },
  { id: 'DUB', eqOnly: true, match: /\bDUB\b|\bREGGAE\b|ROCKSTEADY|LOVERS|SKA/, src: 'ours', note: 'the bass deep and owning the bottom, the highs dark, the drums dry and unsquashed', eq: { lowOwner: 'bass', low: { bass: 3 }, lowHz: { bass: 80 }, air: { drums: -1, bass: -2, keys: -2.5, pad: -3, lead: -2, voice: 0 }, presence: { voice: 1 }, clear: { keys: 4, pad: 5 } }, dyn: { drums: { parallel: 0, punch: 20 }, comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1 } } },
  { id: 'HOUSE', eqOnly: true, match: /HOUSE|TECHNO|TRANCE|RAVE|EURODANCE|GARAGE|ELECTRO|DISCO|HI-NRG|IDM|BREAKBEAT|BIG BEAT|DRUM\+BASS|JUNGLE/, src: 'ours', note: 'the kick owns the bottom and punches (the bass -3 dB under 70 Hz: what ROOM did), the hats bright, the pads out of the way', eq: { lowOwner: 'kick', low: { drums: 2, bass: -3 }, lowHz: { drums: 60, bass: 70 }, air: { drums: 3, keys: 0.5, pad: -1, lead: 1.5, voice: 2 }, presence: { lead: 1.5, voice: 2 }, clear: { keys: 4, pad: 5 } }, dyn: { drums: { parallel: 40, punch: 45 }, comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1, lead: 1 } } },
  { id: 'ROCK', eqOnly: true, match: /ROCK|PUNK|METAL|GRUNGE|KRAUT|SURF|ROCKABILLY/, src: 'ours', note: 'the kick and the snare up front, the guitars bright, the voice over them', eq: { lowOwner: 'kick', low: { drums: 1.5 }, lowHz: { drums: 75 }, air: { drums: 1.5, keys: 0, pad: -1, lead: 1, voice: 2 }, presence: { lead: 2, voice: 2 } }, dyn: { drums: { parallel: 40, punch: 30 }, comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1 } } },
  { id: 'SOUL', eqOnly: true, match: /SOUL|GOSPEL|TAMBOURINE|R&B|FUNK|NEW JACK|DOO-WOP/, src: 'ours', note: 'the bass round and the voice forward, the drums tight', eq: { lowOwner: 'bass', air: { drums: 1, voice: 2, lead: 1 }, presence: { voice: 2 } }, dyn: { drums: { parallel: 30, punch: 25 }, comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1 } } },
  { id: 'DEFAULT', eqOnly: true, match: /./, src: 'ours', note: 'the defaults: SMART MIX\'s own leans', eq: {  }, dyn: { drums: { parallel: 0, punch: 0 }, comp: { bass: 1, voice: 1 }, add: { bass: 1, voice: 1, lead: 1 } } },
];
// </spl>
B.MIX_PROFILES.forEach(p => { p.roleTargetsDb = p.roleDb; }); // (SMART MIX reads roleTargetsDb)
B.mixProfile = g => { const n = typeof g === 'string' ? g : kindName(g); return /** @type {BandFullProfile | undefined} */ (B.MIX_PROFILES.find(p => !p.eqOnly && p.match.test(n))) || null; };   // (not eqOnly: a full profile)
// the genre's EQ and dynamics lean: its mix profile's, or the first eq-only profile that fits (DEFAULT at the end)
B.eqProfile = g => { const n = typeof g === 'string' ? g : kindName(g); return B.MIX_PROFILES.find(p => p.eq && p.match.test(n)) || null; };
// what SMART MIX takes for a genre (src/stellate88/SmartMix.h opts.profile): the places (roleDb), the EQ lean and the
// dynamics (SmartEq.h: punch and ring by role for TRANSIENT, add and squeeze for the COMPRESSOR)
B.smartProfile = g => {
  const P = B.mixProfile(g), E = B.eqProfile(g);
  if (!P && !E) return undefined;
  const out = /** @type {BandSmartProfile} */ ({});
  if (P && P.roleDb) out.roleDb = P.roleDb;
  if (E && E.eq) out.eq = E.eq;
  if (E && E.dyn) {
    const D = /** @type {{ punch?: number }} */ ((P && P.drums) || E.dyn.drums || {});
    out.dyn = Object.assign({}, E.dyn.add ? { add: E.dyn.add } : {}, E.dyn.squeeze ? { squeeze: E.dyn.squeeze } : {}, E.dyn.ring ? { ring: E.dyn.ring } : {}, { punch: { drums: D.punch || 0 } });
  }
  return out;
};
// what a scene is called (ui/os/doc/names.js: loaded after this file on the screen, beside it in node)
/** the melody engine (generators/melody.js): what a genre's `melody` calls */
const generators = () => { const W = /** @type {any} */ (typeof window !== 'undefined' ? window : {}); return { bassline: W.S88Bassline || require('./generators/bassline.js'), comping: W.S88Comping || require('./generators/comping.js'), beat: W.S88Beat || require('./generators/beat.js'), flow: W.S88Flow || require('./generators/flow.js'), ensemble: W.S88Ensemble || require('./generators/ensemble.js'), company: W.S88Company || require('./generators/company.js'), played: W.S88Played || require('./generators/played.js'), returns: W.S88Returns || require('./generators/returns.js') }; };
const melody88 = () => (typeof window !== 'undefined' && /** @type {any} */ (window).S88Melody) || require('./generators/melody.js');
/** the genres' dials (genre-dials.js) */
const dials88 = () => (typeof window !== 'undefined' && /** @type {any} */ (window).S88GenreDials) || require('./genre-dials.js');
const buses88 = () => (typeof window !== 'undefined' && window.S88SendsToBuses) || require('./os/doc/sends-to-buses.js');
const names88 = () => (typeof window !== 'undefined' && window.S88Names) || require('./os/doc/names.js');
// the engine's inserts (model.js M.INSERT_TYPES): COMPRESSOR and TRANSIENT when the mix engineer's land
const insertNames = () => { const M = (typeof window !== 'undefined' && window.S88) || (typeof global !== 'undefined' && global.window && global.window.S88) || null; return M && M.INSERT_TYPES ? M.INSERT_TYPES.map(x => x.name) : []; };
B.hasInsert = name => insertNames().includes(name);
B.hasColour = (type, part) => Object.hasOwn(colours, part) && colour(part, 0).type === type;
/** @param {BandTrack} tr @param {number} m @returns {BandMixRole} */
const roleOf = (tr, m) => m === 0 ? 'drums' : m === 1 ? 'bass' : m === 3 ? (voiceOp(tr.patch) ? 'voice' : 'lead') : isPad(tr.sound) ? 'pad' : 'keys';
B.roleOfMember = roleOf;
// a track's loudness as it was asked for, onto the machine: the fader goes to 100 at most, and what is left over goes into
// the instrument's own gain, as far as 18 dB. A soft model asked for louder is louder
const MOST_GAIN = 18;
/** @param {BandTrack} tr */
function settleLevel(tr) {
  const over = clamp(20 * Math.log10(Math.max(tr.level, 1e-3) / 100), 0, MOST_GAIN);
  if (over > 0.1) for (const p of tr.mode === 3 && tr.kit ? tr.kit : [tr.patch]) if (p) p.gain = Math.round(clamp((p.gain || 0) + over, -24, 24) * 10) / 10;
  tr.level = clamp(Math.round(tr.level), 1, 100);
}
/** @param {BandSong} song @param {number} t @param {number} m @param {BandGenre} g @param {BandGx} gx */
function profileTrack(song, t, m, g, gx) {
  const P = B.mixProfile(g);
  const tr = song.tracks[t];
  if (!gx.chant) {
    const rawTrim = soundTrim(tr.sound, m);
    const safeTrim = m === 0 ? clamp(rawTrim, -8, 3.5) : clamp(rawTrim, -12, 12);
    tr.level *= Math.pow(10, safeTrim / 20);
  }
  if (!P || gx.chant) return;
  const role = roleOf(tr, m);
  tr.level *= Math.pow(10, (P.roleDb[role] || 0) / 20);
  if (m === 0) {
    const D = P.drums;
    tr.sends = [Math.round((tr.sends[0] || 0) * (D.space.name === P.space.reverb.name ? 1 : 0.5)), tr.sends[1] || 0, D.send];
    // parallel compression and punch: the engine's COMPRESSOR and TRANSIENT if it has them; without, a little drive for glue
    const ins = /** @type {BandInsert[]} */ ([]);
    if (D.parallel > 0) {
      if (B.hasInsert('LIMITLAB')) ins.push(compress([60, 70, 40, 60], D.parallel));

    }
    // (the MXA-88 desk, section 35: the drum track is the kit's bus, its COMPRESSOR the glue; the punch goes on the
    // kick's and the snare's own strips, a TRANSIENT each, and where the room is GATED the snare's tail is gated tight
    // before it reaches the room. Without the desk, the TRANSIENT on the whole kit as before)
    const kick = B.padOf(tr, /KICK|BD|BASS ?DRUM/, 0), snare = B.padOf(tr, /SNARE|SD/, 1);
    if (D.punch > 0 && B.hasInsert('LIMITLAB') && Array.isArray(tr.kit) && tr.kit[kick] && tr.kit[snare]) {
      /** @param {number} k @param {BandInsert} insert */
      const strip = (k, insert) => { /** @type {Patch[]} */ (tr.kit)[k] = Object.assign({}, /** @type {Patch[]} */ (tr.kit)[k], { strip: Object.assign({ level: 100, pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], eq: null }, /** @type {Patch[]} */ (tr.kit)[k].strip || {}, { inserts: [insert] }) }); };   // (a kit: the if's)
      strip(kick, punch([Math.round(50 + D.punch * 0.8), 45, 50, 50], 100));
      strip(snare, D.space.name === 'Gated' ? {"type":"LIMITLAB","p":[26.666666666666668,70,0.19905358527674866,3.0170881682725814,0,39,50,50,60,14.285714285714286,0,50,50,50,100,50,0,0,50,50,50,100,50,0,0,50,50,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,90],"mix":100,"on":1}
        : punch([Math.round(50 + D.punch * 0.6), 55, 50, 50], 100));
    } else if (D.punch > 0 && B.hasInsert('LIMITLAB')) ins.push(punch([D.punch, 50, 50, 50], 100));
    if (D.tape > 0 && !tr.inserts.some(x => x.type === 'FUZZLAB' && Math.round(x.p[9] * .28) === 10) && ins.length + tr.inserts.length < 3 && D.tape >= 40) ins.push(steps(10, Math.round(D.tape * 0.6)));
    tr.inserts = tr.inserts.concat(ins).slice(0, 3);
    // the kit's width (hats, toms, ride spread) and its toms' and cymbals' prominence
    (tr.kit || []).forEach((pad, k) => {
      if (!pad) return;
      const spread = /** @type {Record<number, number>} */ ({ 3: 18, 4: 22, 5: -28, 7: 32 })[k];
      if (spread && pad.ops) pad.ops.forEach(o => { if (o && o.type !== 'OFF') o.pan = clamp(Math.round((o.pan || 0) + spread * D.width), -100, 100); });
      const db = k === 5 ? D.toms : k === 3 || k === 4 || k === 7 ? D.cymbals : 0;
      if (db) pad.level = clamp(Math.round((pad.level == null ? 90 : pad.level) * Math.pow(10, db / 20)), 10, Math.max(pad.level == null ? 90 : pad.level, 92)); // (up a little at most: nothing over 0 dBFS before the fader)
    });
  } else {
    const w = P.space.wet[role];
    if (w != null) tr.sends[0] = w;
    if (tr.sends[2] && P.drums.space.type !== 'MODLAB') tr.sends[2] = 0; // (send C is the drums' space now)
  }
}
B.profileTrack = profileTrack;
// a kit's pad by its name (the kick, the snare), else the GROOVE mangle's own place for it
B.padOf = (tr, re, def) => { const k = (tr.kit || []).findIndex(p => p && re.test(String(p.name || ''))); return k >= 0 ? k : def; };
// the dynamics by role and genre (B.eqProfile's dyn): the drums' parallel COMPRESSOR and TRANSIENT where the genre wants
// weight and attack (a full mix profile's own drums: profileTrack's); a COMPRESSOR on the bass, the voice, the lead
// where the genre says. Pads and keys nothing. Two inserts at most on a member (a kit with its colour's: as it was).
// SMART MIX sets their thresholds and times from each track's notes (src/stellate88/SmartEq.h)
/** @type {Record<string, BandControls>} */
const COMP_P = { bass: [55, 46, 45, 45], voice: [58, 30, 40, 50], lead: [58, 37, 45, 45], keys: [60, 23, 50, 50] };
/** @param {BandSong} song @param {number} t @param {number} m @param {BandGenre} g @param {BandGx} gx */
function dynTrack(song, t, m, g, gx) {
  const E = B.eqProfile(g), P = B.mixProfile(g), tr = song.tracks[t], D = /** @type {BandDyn} */ ((E && E.dyn) || {});
  if (!B.hasInsert('LIMITLAB')) return;
  if (!tr.inserts) tr.inserts = [];

  const has = (/** @type {number} */ k) => tr.inserts.some(x => x.type === 'LIMITLAB' && Math.round(x.p[9]*.07) === k);
  if (m === 0) {
    if (P && P.drums && !gx.chant) return; // (profileTrack has given the drums theirs)
    const dd = /** @type {{ parallel: number, punch: number }} */ (D.drums || {});   // (none: undefined, never > 0)
    if (dd.parallel > 0 && !has(2) && tr.inserts.length < 2) tr.inserts.push(compress([40, 70, 30, 35], dd.parallel));
    if (dd.punch > 0 && !has(3) && tr.inserts.length < 2 && B.hasInsert('LIMITLAB')) tr.inserts.push(punch([Math.round(50 + dd.punch * 0.6), 50, 50, 50], 100));
    return;
  }
  // Reserve the composer's slot before optional dynamics and automation.
  if (g.own && g.colour?.[m]?.[3] && tr.inserts.length) return;
  const role = roleOf(tr, m);
  if ((D.comp || {})[role] && !has(2) && tr.inserts.length < 2) tr.inserts.push(compress(COMP_P[role] || COMP_P.lead, 100));
}
B.dynTrack = dynTrack;
/** @param {BandSong} out @param {BandGenre} g */
function profileSong(out, g) {
  const P = B.mixProfile(g);
  if (!P || !out.fx) return;
  const D = P.drums, sp = P.space;
  out.fx[0] = clone(sp.reverb);
  if (sp.delay) out.fx[1] = clone(sp.delay);
  out.fx[2] = clone(D.space);

  out.mix = Object.assign({}, out.mix || {}, P.master);
  out.band = Object.assign(out.band || {}, { mixProfile: P.id });
}
B.profileSong = profileSong;
// ======================================================================= the genre's sound style (docs/STELLATE88.md 25)
// g.family is the genre row's template lineage, not how it sounds (COUNTRY holds QAWWALI and MAMBO; BLUES holds HEAVY
// METAL). A style says how a genre's records sound: how driven, wet, wide, dense and loud. A curated tag wins (an overlay,
// B.setStyles({NAME: style}), g.style in the row, or the casting overlay's tag, section 27); without one, a guess from the name, then the family. The
// genre evaluation (tools/genre_targets.json) keys its targets on it, and the space, layering and dynamics rules below.
B.STYLES = ['extreme-metal', 'metal', 'hard-rock', 'punk', 'grunge', 'goth', 'rock', 'shoegaze', 'post-rock', 'pop', 'dance-pop',
  'synthpop', 'house', 'techno', 'trance', 'breakbeat', 'hip-hop', 'trap', 'chill', 'reggae', 'dub', 'soul', 'gospel', 'funk',
  'blues', 'jazz', 'vintage', 'folk', 'latin', 'world', 'classical', 'orchestral', 'opera', 'choral', 'chant', 'ambient',
  'minimalism', 'chip', 'early'];
B.STYLE_RULES = [
  ['chant', /GREGORIAN|ORGANUM|ANTIPHON|STICHERON|ZEMA|^SEQUENCE$|WINCHESTER|CHAZZANUT|PLAINSONG/],
  ['early', /HOHLEFELS|JIAHU|URLYRE|HURRIAN|DELPHIC|OXYRHYNCHUS|SKOLION|^CARMEN$|ESTAMPIE|CONTENANCE|QIYAN|ABBASID/],
  ['extreme-metal', /DEATH METAL|BLACK METAL|GRIND|THRASH|SPEED METAL|METALCORE|SLUDGE|DOOM METAL|SCREAMO|INDUS METAL|NU METAL|^HARDCORE$/],
  ['metal', /METAL|NWOBHM/],
  ['shoegaze', /SHOEGAZE|DREAM POP|NOISE POP|AMBIENT POP|SLOWCORE/],
  ['post-rock', /POST-ROCK|SPACE ROCK|MATH ROCK/],
  ['grunge', /GRUNGE/],
  ['goth', /GOTH|DEATHROCK|COLD WAVE|BATCAVE|POST-PUNK/],
  ['punk', /PUNK|^EMO$|GREBO|SKATE/],
  ['hard-rock', /HARD ROCK|GLAM|ARENA|STADIUM|BLUES ROCK|BOOGIE ROCK|ACID ROCK|HEAVY PROG|STHN ROCK|RAP ROCK|GARAGE ROCK|INDUS ROCK/],
  ['synthpop', /SYNTH|NEW WAVE|ELECTROPOP|TECHNO-POP|ROBOT POP|OUTRUN|ITALO|MINNEAPOLIS|INDIETRONICA|ANALOGUE|COPSHOW|CHASE THEME|HORROR SYNTH|RETRO HORROR|VERSAILLES|NEW POP|FM POP|FM SOUL|DUSSELDORF|HYPERPOP/],
  ['techno', /TECHNO|^INDUS$|ELECTRO BODY|HARDCORERAVE|ELECTRO-INDU|INDUS DANCE/],
  ['trance', /TRANCE|EURODANCE|BIGROOM|HI-NRG/],
  ['breakbeat', /DRUM\+BASS|JUNGLE|BREAKBEAT|BIG BEAT|AMENBREAK|DUBSTEP|^IDM$|^ELECTRO$|MIAMI BASS|FUNK CARIOCA/],
  ['trap', /TRAP|DRILL|MAHRAGANAT|WITCH HOUSE/],
  ['chill', /TRIP HOP|LO-FI|DOWNTEMPO|CHILL|TORCH BREAKS|BRISTOL|VAPORWAVE|WHISPER RAP|NOIR-HOP|BALEARIC|VIENNA|NU JAZZ/],
  ['hip-hop', /HIP-HOP|HIP HOP|BOOM BAP|RAP|CRUNK|INSTR HIP|GRIME|G-FUNK|CHOPPED|BLOCKPARTY|CONSCIOUS/],
  ['house', /HOUSE|GARAGE$|AMAPIANO|KWAITO|GQOM|FOOTWORK|ALT DANCE|^MELODIC$|TROMSO|MADCHESTER|BAGGY|COUPE-DECALE/],
  ['dub', /^DUB$|SOUNDSYSTEM/],
  ['reggae', /REGGAE|ROCKSTEADY|SKA|DANCEHALL|LOVERS|MENTO|CALYPSO|SOCA|REGGAETON|KIZOMBA/],
  ['gospel', /GOSPEL|SPIRITUALS|WORSHIP|^CCM$|JUBILEE/],
  ['dance-pop', /DISCO|DANCE-POP|BOOGIE$|DANCE-ROCK|K-POP|J-POP|TEEN POP|BOY BAND|GIRL GROUP|LATIN POP|PUNJABI|AL JEEL|CANTOPOP|MANDOPOP|CITY POP|AFROBEATS|MANILA/],
  ['funk', /FUNK|GO-GO|AFROBEAT|ACID JAZZ|NEW ORLEANS/],
  ['soul', /SOUL|R&B|TAMBOURINE|NEW JACK|QUIET STORM|DOO-WOP|POWER BALLAD|CROONER/],
  ['jazz', /JAZZ|BEBOP|BOSSA|COOL|MODAL|FUSION|EXOTICA|SMOOTH|GYPSY|SPY/],
  ['vintage', /SWING|BIG BAND|SWEET BAND|JUMP BLUES|TERRITORY|RAGTIME|BOOGIEWOOGIE|NEWORLEANS|TIN PAN|MUSIC HALL|MUSIC-HALL|SHOW TUNE|PHOTOPLAY|PARLOUR|^MARCH$|SHIDAIQU|CHRISTMAS|SITCOM/],
  ['blues', /BLUES|ZYDECO|HAMBONE|FIELD HOLLER/],
  ['opera', /OPERA|BEL CANTO|VERISMO|ORATORIO|OPERETTA|MUSIKDRAMA|SECONDA PRAT|^LIED$/],
  ['choral', /CHORALE|HYMN|REQUIEM|POLYCHORAL|BARBERSHOP|ARS NOVA|FRANCO-FLEMI|ISORHYTHM|COUNTERPOINT|FUGUE|SACRED|MBUBE|PYGMY|GEORGIAN/],
  ['orchestral', /SYMPH|ORCHESTRAL|SCORE|TRAILER|EPIC|FANTASY|SPACEOPERA|WEST FILM|SPAGHETTI|SUSPENSE|GOLDEN AGE|NATIONALISM|BALLET|NEWS/],
  ['ambient', /AMBIENT|DRONE|NEW AGE|NEOCLASSICAL|TAPEMUSIC|BERLINSCHOOL|ZODIAK|DUNGEONSYNTH|FURNITURE/],
  ['minimalism', /^MINIMAL$|SERIAL/],
  ['classical', /CLASSICAL|SONATA|NOCTURNE|ETUDE|STRING QT|CONCERTO|CONTINUO|MINUET|WALTZ|VARIATIONS|ROMANTIC|IMPRESSIONIS|BARCAROLLE|CHARACTER|^CONCERT$|PAVANE|^PIANO$|CONTRADANZA|BAL-MUSETTE/],
  ['chip', /CHIP/],
  ['latin', /SALSA|MAMBO|SON CUBANO|CUMBIA|MERENGUE|BACHATA|SAMBA|BOLERO|TANGO|HABANERA|DANZON|DESCARGA|RUMBA|VALLENATO|FORRO|CHORO|LUNDU|MAXIXE|MODINHA|MARIACHI|CORRIDOS|NORTENO|BANDA|TROPICALIA|NUEVACANCION/],
  ['folk', /COUNTRY|CTRY|FOLK|BLUEGRASS|OLD-TIME|HONKY|CAJUN|APPALACHIAN|SHANTY|SKIFFLE|IRISH|SCOTS|^JIG$|NASHVILLE|TROUBADOUR|HARDINGFELE|^BALLAD$|NURSERY|CHANSON|FADO|SONGWRITER|POLKA|SCHLAGER|PIZZICA|ISKELMA|SEANNOS|BULGARIAN|ALT COUNTRY|AMERICANA/],
  ['world', /RAGA|KHYAL|DHRUPAD|THUMRI|TAPPA|KRITI|VARNAM|CARNATIC|QAWWALI|GAMELAN|TARAB|TAQSIM|DASTGAH|OTTOMAN|MUWASHSHAH|NUBA|ANDALUSI|ZAJAL|GUQIN|PIPA|SIZHU|KUNQU|PEKING|QINQIANG|YAYUE|GAGAKU|KLEZMER|LAUTARI|DOINA|REBETIKO|SHAABI|ARABESQUE|FIRQA|BEIRUT|TASNIF|HIGHLIFE|HIPLIFE|SOUKOUS|BENGA|MAKOSSA|MANDE|CONGORUMBA|PALM-WINE|KWELA|MARABI|MBAQANGA|TSABA|BHANGRA|FILMI|DANGDUT|ENKA|TROT|LUK THUNG|KRONCONG|NHAC VANG|AFGHAN|RAI|HUAYNO|FLAMENCO|KHMER|ANADOLU|IRANIAN|CATALAN|WORLD/],
  ['rock', /ROCK|BRITPOP|POWER POP|JANGLE|BEAT GROUP|MERSEYBEAT|SURF|KRAUT|MOTORIK|PROG|PSYCH|COLLEGE|AOR|ROCKABILLY|HEARTLAND|JAM BAND/],
];
B.FAMILY_STYLES = { HOUSE: 'house', TECHNO: 'techno', DISCO: 'dance-pop', FUNK: 'funk', 'BOOM BAP': 'hip-hop', ROCK: 'rock', PUNK: 'punk',
  BLUES: 'rock', JAZZ: 'jazz', AMBIENT: 'ambient', COUNTRY: 'folk', SYNTHPOP: 'synthpop', GOSPEL: 'soul', 'CITY POP': 'pop', CHORALE: 'choral',
  FADO: 'classical', GAMELAN: 'world', BARBERSHOP: 'choral', RAGTIME: 'vintage', 'YACHT ROCK': 'pop', 'PROG ROCK': 'rock', SWING: 'vintage',
  'TRIP HOP': 'chill', 'BIG BEAT': 'breakbeat', 'DREAM POP': 'shoegaze', AFROBEAT: 'funk', MERENGUE: 'latin', POLKA: 'folk', TANGO: 'latin',
  KLEZMER: 'world', BALLAD: 'folk', 'G-FUNK': 'hip-hop', GRUNGE: 'grunge', 'NEW JACK': 'soul', CHIP: 'chip', DUB: 'dub', KRAUT: 'rock' };
// names the rules would miss
B.STYLE_NAMES = { SPACEOPERA: 'orchestral', 'ROCK OPERA': 'rock', DUNGEONSYNTH: 'ambient', 'POWER BALLAD': 'pop', COLOGNE: 'ambient', 'SYNTH PROG': 'rock' };
/** @type {Record<string, string>} */
let STYLE_OVERLAY = {};
B.setStyles = map => { STYLE_OVERLAY = Object.assign({}, map || {}); };
B.guessStyle = g => {
  const n = g.name || '';
  if (B.isChant(g)) return 'chant';
  if (B.STYLE_NAMES[n]) return B.STYLE_NAMES[n];
  const r = B.STYLE_RULES.find(([, re]) => re.test(n));
  return r ? r[0] : B.FAMILY_STYLES[/** @type {string} */ (g.family)] || 'pop';
};
B.styleOf = g => {
  if (typeof g === 'string') g = BY.get(g) || { name: g };
  const tag = g.style || STYLE_OVERLAY[g.name] || B.productionStyleOf(g); // (the casting overlay's curated tag, ui/cast.json productionStyle: section 27)
  return tag && B.STYLES.includes(tag) ? tag : B.guessStyle(g);
};
// ======================================================================= the style's production (docs/STELLATE88.md 25)
// What the genre evaluation found missing, by style (B.styleOf): the sends were set from the colour rows' floors and
// came out dry (direct to reverberant 20 to 30 dB where a shoegaze record sits near 3 and a hall near 6), the band
// stood near mono (side 28 dB under mid) and SMART MIX put every style at -14 LUFS with 3 dB of limiting. Three rules,
// each a function of its own:
//   spaceSong:    the reverb by style (its type and size where no mix profile chose one), each role's send to it, the
//                 chorus on send C where a drive sat there, the keys and lead apart
//   layerSong:    the chordal chair doubled where the style is double-tracked (metal's guitars, shoegaze's wall, a trance
//                 stack): a second track playing the same part, the two panned apart, a little late and detuned; only
//                 within the budget (22)
//   smartMixOpts: what BUILD hands SMART MIX: the style's loudness, how hard the limiter may work, the wet against the
//                 dry (its `space`), the singer's place
// tail: the reverb's T60 (s) its records have; rev: [type, p] (its size set for the tail); wet: send A by role; spread: the keys' pan (the lead's, not a singer, 0.7 of it); ens: send C where it
// is a chorus; dbl: the double's pan (0 none); lufs, limit (dB the limiter may take), drr (dB dry over wet), voice (dB). The master's glue stays the genre row's and the mix profile's (16, 16.1)
// <spl spaces> made by tools/content.mjs from ui/spl/band/spaces.spl: change it there
B.STYLE_SOUND = {
  'extreme-metal': { tail: 0.8, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [41.104972, 19.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [41.104972, 19.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [10, 0, 12, 15, 14, 14], spread: 30, ens: 0, dbl: 90, lufs: -10, limit: 6, drr: 16, voice: -2 },
  metal: { tail: 1.1, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [46.95881, 27.5, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [46.95881, 27.5, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [12, 0, 16, 18, 18, 18], spread: 35, ens: 0, dbl: 85, lufs: -10, limit: 5, drr: 14 },
  'hard-rock': { tail: 1.1, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [46.95881, 27.5, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [46.95881, 27.5, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [14, 0, 18, 20, 20, 20], spread: 40, ens: 0, dbl: 75, lufs: -11, limit: 4, drr: 13 },
  punk: { tail: 0.8, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [41.104972, 19.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [41.104972, 19.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [8, 0, 10, 12, 12, 12], spread: 35, ens: 0, dbl: 80, lufs: -10, limit: 5, drr: 16 },
  grunge: { tail: 1, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [45.201829, 24.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [45.201829, 24.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [12, 0, 14, 16, 16, 16], spread: 35, ens: 0, dbl: 80, lufs: -11, limit: 4, drr: 14 },
  goth: { tail: 2.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [60.249766, 59.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [57.640964, 14, 10, 100, 9.090909, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [22, 0, 35, 40, 35, 35], spread: 50, ens: 35, dbl: 60, lufs: -12, limit: 3, drr: 8 },
  rock: { tail: 1.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [48.566071, 30.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [48.566071, 30.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [16, 0, 22, 26, 22, 22], spread: 45, ens: 15, dbl: 60, lufs: -12, limit: 3.5, drr: 13 },
  shoegaze: { tail: 3.5, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [65.470899, 80, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [100, 100, 0, 55, 36.363636, 50, 35, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 100, 8, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -3, name: 'Shimmer' }, wet: [30, 8, 75, 80, 65, 75], spread: 55, ens: 40, dbl: 95, lufs: -12, limit: 3, drr: 3, voice: -6 },
  'post-rock': { tail: 3.5, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [65.470899, 80, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [65.470899, 80, 30, 100, 18.181818, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [30, 6, 55, 60, 50, 45], spread: 55, ens: 25, dbl: 85, lufs: -13.5, limit: 2.5, drr: 6 },
  pop: { tail: 1.4, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [51.420392, 35.9, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [51.427694, 14, 10, 100, 9.090909, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [14, 0, 22, 28, 22, 20], spread: 40, ens: 20, dbl: 0, lufs: -11, limit: 4, drr: 11.5 },
  'dance-pop': { tail: 1.3, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [49.79856, 14, 10, 100, 9.090909, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [10, 0, 18, 24, 20, 18], spread: 45, ens: 25, dbl: 0, lufs: -10, limit: 5, drr: 12.5 },
  synthpop: { tail: 1.6, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [54.187374, 42.2, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [54.124195, 14, 10, 100, 9.090909, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [18, 0, 26, 30, 24, 22], spread: 50, ens: 35, dbl: 0, lufs: -11, limit: 4, drr: 10.5 },
  house: { tail: 1.1, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [46.95881, 27.5, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [46.340272, 14, 12.5, 100, 9.090909, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [6, 0, 18, 24, 16, 16], spread: 45, ens: 25, dbl: 0, lufs: -10, limit: 5, drr: 15 },
  techno: { tail: 0.9, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [43.264343, 21.9, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [41.733877, 14, 12.5, 100, 9.090909, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [5, 0, 14, 18, 12, 12], spread: 40, ens: 15, dbl: 0, lufs: -10, limit: 5, drr: 17 },
  trance: { tail: 2.4, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [61.840088, 65.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [57.640964, 14, 12.5, 100, 9.090909, 50, 34, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [10, 0, 35, 40, 35, 30], spread: 60, ens: 40, dbl: 85, lufs: -9, limit: 6, drr: 8 },
  breakbeat: { tail: 1, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [45.201829, 24.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [44.177257, 14, 12.5, 100, 9.090909, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [6, 0, 18, 22, 16, 16], spread: 45, ens: 20, dbl: 0, lufs: -9, limit: 6, drr: 15 },
  'hip-hop': { tail: 0.7, rev: { type: 'VERBLAB', p: [16.14222, 24.561404, 5, 100, 0, 50, 28, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 60, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -3, name: 'Room' }, wet: [4, 0, 10, 14, 10, 8], spread: 40, ens: 15, dbl: 0, lufs: -10, limit: 5, drr: 18 },
  trap: { tail: 1, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [45.201829, 24.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [44.177257, 14, 12.5, 100, 9.090909, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [4, 0, 16, 20, 16, 14], spread: 45, ens: 20, dbl: 0, lufs: -9, limit: 6, drr: 15 },
  chill: { tail: 1.8, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [56.346745, 47.8, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [56.483169, 14, 12.5, 100, 9.090909, 50, 28, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [16, 0, 30, 34, 28, 26], spread: 45, ens: 25, dbl: 0, lufs: -12.5, limit: 3, drr: 9.5 },
  reggae: { tail: 1.3, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [49.79856, 14, 5, 100, 9.090909, 50, 20, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [12, 0, 24, 28, 22, 22], spread: 45, ens: 15, dbl: 0, lufs: -12, limit: 3.5, drr: 11.5 },
  dub: { tail: 2.5, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [62.587668, 68.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [57.640964, 14, 5, 100, 9.090909, 50, 20, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 80, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [22, 4, 40, 45, 40, 38], spread: 55, ens: 20, dbl: 0, lufs: -12, limit: 3, drr: 5 },
  soul: { tail: 1.5, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [53.00737, 39.4, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [52.720239, 14, 10, 100, 9.090909, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 93.02326, 8, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Plate' }, wet: [14, 0, 22, 26, 22, 22], spread: 45, ens: 20, dbl: 0, lufs: -13, limit: 3, drr: 11 },
  gospel: { tail: 2.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [60.249766, 59.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [60.249766, 59.7, 20, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [18, 0, 30, 35, 30, 32], spread: 55, ens: 30, dbl: 0, lufs: -12, limit: 3, drr: 8 },
  funk: { tail: 0.9, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [43.264343, 21.9, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [43.264343, 21.9, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [6, 0, 10, 14, 12, 12], spread: 45, ens: 15, dbl: 0, lufs: -12, limit: 3.5, drr: 16 },
  blues: { tail: 1.3, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [14, 0, 20, 24, 20, 20], spread: 40, ens: 10, dbl: 0, lufs: -13.5, limit: 2.5, drr: 12.5 },
  jazz: { tail: 1.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [48.566071, 30.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [48.566071, 30.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [16, 4, 22, 24, 22, 22], spread: 45, ens: 10, dbl: 0, lufs: -15.5, limit: 1.5, drr: 14.5 },
  vintage: { tail: 1.3, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [16, 4, 20, 22, 20, 20], spread: 12, ens: 0, dbl: 0, lufs: -14.5, limit: 2, drr: 11.5 },
  folk: { tail: 1.3, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [50.047138, 33.1, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [12, 0, 18, 22, 18, 18], spread: 40, ens: 10, dbl: 0, lufs: -14.5, limit: 2, drr: 12.5 },
  latin: { tail: 1.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [48.566071, 30.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [48.566071, 30.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [12, 0, 18, 22, 18, 18], spread: 45, ens: 10, dbl: 0, lufs: -12.5, limit: 3, drr: 12.5 },
  world: { tail: 1.6, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [54.187374, 42.2, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [54.187374, 42.2, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [14, 0, 22, 26, 22, 22], spread: 45, ens: 10, dbl: 0, lufs: -14.5, limit: 2, drr: 11 },
  classical: { tail: 2.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [60.249766, 59.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [60.249766, 59.7, 20, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [20, 10, 30, 32, 30, 30], spread: 45, ens: 0, dbl: 0, lufs: -19, limit: 1, drr: 7 },
  orchestral: { tail: 2.4, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [61.840088, 65.3, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [61.840088, 65.3, 25, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [24, 12, 34, 36, 34, 34], spread: 50, ens: 0, dbl: 0, lufs: -17, limit: 1.5, drr: 6 },
  opera: { tail: 2.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [60.249766, 59.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [60.249766, 59.7, 20, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [20, 10, 30, 32, 30, 30], spread: 45, ens: 0, dbl: 0, lufs: -18, limit: 1, drr: 7 },
  choral: { tail: 3.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [65.470899, 80, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [65.470899, 80, 30, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 95, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [24, 12, 42, 45, 42, 42], spread: 50, ens: 0, dbl: 0, lufs: -18, limit: 1, drr: 3.5 },
  chant: { tail: 4.5, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [65.470899, 80, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [65.470899, 80, 35, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 100, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [30, 20, 55, 55, 55, 55], spread: 35, ens: 0, dbl: 0, lufs: -18, limit: 1, drr: 0 },
  ambient: { tail: 5, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [65.470899, 80, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [65.470899, 80, 40, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 100, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [35, 18, 60, 65, 55, 55], spread: 60, ens: 30, dbl: 0, lufs: -17, limit: 1.5, drr: 0 },
  minimalism: { tail: 2.2, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [60.249766, 59.7, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [60.249766, 59.7, 20, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [14, 6, 24, 26, 24, 24], spread: 50, ens: 0, dbl: 0, lufs: -16, limit: 1.5, drr: 8 },
  chip: { tail: 0.3, rev: { type: 'VERBLAB', p: [5.580078, 10.526316, 5.5, 100, 0, 50, 26, 0, 71.428571, 11, 64, 42, 47, 85, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 70, 0, 20, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, gain: -8, name: 'Room' }, wet: [0, 0, 0, 0, 0, 0], spread: 0, ens: 0, dbl: 0, lufs: -11, limit: 4, drr: 30 },
  early: { tail: 2.6, hall: { type: 'VERBLAB', name: 'Hall', mix: 100, p: [63.482334, 71.6, 15, 100, 18.181818, 50, 30, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 85, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0] }, rev: { type: 'VERBLAB', p: [63.482334, 71.6, 30, 100, 18.181818, 50, 32, 0, 71.428571, 0, 64, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 0, 42, 42, 47, 100, 88.37209, 16, 90, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 46, 0, 0, 24, 58, 24, 58, 30, 46, 50, 50, 0, 0, 0, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0, 0, 50, 0], mix: 100, name: 'Hall' }, wet: [20, 14, 34, 36, 34, 34], spread: 40, ens: 0, dbl: 0, lufs: -18, limit: 1, drr: 5.5 },
};
// </spl>
B.styleSound = g => B.STYLE_SOUND[B.styleOf(g)] || B.STYLE_SOUND.pop;
/** @type {Record<BandMixRole, number>} */
const ROLE_I = { drums: 0, bass: 1, keys: 2, pad: 3, lead: 4, voice: 5 };
// the space: the reverb by style, each role's send, send C a chorus (not a drive), the keys and lead apart
/** @param {BandGenre} g */
function singleSpace(g) {
  if (g.own) return false; // Personal scores keep their explicit colour sends.
  return ['classical', 'early', 'chant', 'choral', 'opera'].includes(B.styleOf(g)) ||
    ['SYMPHONIC', 'BALLET', 'HINDUSTANI', 'CARNATIC', 'CHINESE', 'CHINESE OPERA', 'ARAB MAQAM',
      'JAPANESE COURT', 'STRING BAND', 'CELTIC DANCE', 'IRISH', 'IBERIAN', 'BALKAN'].includes(g.tradition || '') ||
    ['GAMELAN', 'DASTGAH', 'TASNIF', 'SEA SHANTY', 'POLKA', 'TANGO', 'CHORO', 'SON CUBANO',
      'KLEZMER', 'HARDINGFELE', 'SCOTSFIDDLE', 'NORDIC FOLK', 'MENTO', 'FURNITURE'].includes(idiom(g));
}
/** @param {BandBuiltSong} out @param {BandGenre} g */
function spaceSong(out, g) {
  const S = B.styleSound(g), prof = B.mixProfile(g), members = (out.band && out.band.members) || [], chant = B.isChant(g);
  if (!out.fx || !out.fx[0]) return;
  const room = out.fx[0];
  const space = !prof && !chant ? S.rev :
    room.type === 'VERBLAB' && room.p[4] === 0 ? S.hall : null;
  if (space) out.fx[0] = { ...clone(space), ret: room.ret };

  if (!prof && out.fx[2] && out.fx[2].type === 'FUZZLAB' && S.ens > 0) out.fx[2] = {type: "MODLAB",p: [57.679282,26,85,50,100,0,50,50,50,8.333333,0,24,52,50,67,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 14.358,ret: 60,name: "Ensemble"};
  // the sends a little over the style's wet (SMART MIX brings the return down to it: a return cannot go past 100), a ROOM
  // more (it gives back 5 dB less than a hall or a plate)
  const roomy = (out.fx[0].name === 'Room' ? 1.7 : 1) * 2;
  if (out.fx[0].type === 'VERBLAB') out.fx[0].ret = Math.max(out.fx[0].ret || 0, 90);
  members.forEach((t, m) => {
    const tr = out.tracks[t];
    if (t < 0 || !tr || !tr.sends) return;
    const role = roleOf(tr, m), want = Math.round(S.wet[ROLE_I[role]] * roomy);
    // a wet style lifts each send to its own; a dry one keeps them under it (a mix profile's own sends are kept as its floor)
    tr.sends[0] = clamp(Math.round(S.drr <= 9 ? Math.max(tr.sends[0] || 0, want) : prof ? Math.max(tr.sends[0] || 0, want) : want), 0, 100);
    if (m > 0 && !prof && /** @type {BandFx[]} */ (out.fx)[2] && /** @type {BandFx[]} */ (out.fx)[2].type === 'MODLAB' && S.ens > 0 && role !== 'bass') tr.sends[2] = Math.max(tr.sends[2] || 0, S.ens);
    const placed = (g.colour || [])[m]?.[9];   // (where the genre itself puts a player)
    if (m === 2) tr.pan = placed || -S.spread;
    if (m === 3) tr.pan = placed || (role === 'voice' ? 0 : Math.round(S.spread * 0.7));
  });
  // Give acoustic ensembles one shared space. The other two slots cost DSP
  // even when their sends are zero, so leave them available for the player.
  // What it takes away is kept (band.space: the two slots and each track's sends to them, as written here, before the
  // slots move), so a member of a genre with a space of its own brings it back (B.addMember: CHANT + BEAT).
  if (!prof && singleSpace(g)) {
    out.band = Object.assign(out.band || {}, { space: { fx: [out.fx[1], out.fx[2]], was: out.tracks.map(tr => [tr.sends[1] || 0, tr.sends[2] || 0]) } });
    for (const tr of out.tracks) tr.sends[1] = tr.sends[2] = 0;
    for (const i of [1, 2]) out.fx[i] = { type: 'OFF', p: [0, 0, 0, 0], ret: 0, sync: 0 };
  }
  out.band = Object.assign(out.band || {}, { style: B.styleOf(g) });
}
B.spaceSong = spaceSong;
// the chordal chair doubled (a track of its own, the same part), the two apart; out if the budget will not have it
/** @param {BandBuiltSong} out @param {BandGenre} g */
function layerSong(out, g) {
  const S = B.styleSound(g), members = (out.band && out.band.members) || [], t = members[2];
  if (!S.dbl || B.isChant(g) || t == null || t < 0 || out.tracks.length >= 8) return;
  const src = out.tracks[t];
  if (PIANO.test(src?.sound || '')) return; // (one piano, not two a little apart)
  if (!src || !src.patch || !(src.patterns || []).some(p => (p.notes || []).length)) return;
  const peak0 = B.budget(out).peak;
  const dbl = clone(src), n = out.tracks.length;
  dbl.name = (src.name.slice(0, 10) + ' 2').slice(0, 12);
  dbl.color = 'TEAL';
  dbl.human = Math.max(dbl.human || 0, 14);                    // (played again: a little late here and there)
  (/** @type {Patch} */ (dbl.patch).ops || []).forEach(o => { if (o && o.type !== 'OFF') o.fine = clamp((o.fine || 0) + 7, -100, 100); }); // (7 cents sharp)
  src.pan = -S.dbl; dbl.pan = S.dbl;
  dbl.band = { layer: { of: t, role: roleOf(src, 2) } };
  out.tracks.push(dbl);
  (out.scenes || []).forEach(sc => { if (sc.pats) sc.pats[n] = sc.pats[t] == null ? -1 : sc.pats[t]; });
  if (B.budget(out).peak > Math.max(B.POOL, peak0)) { out.tracks.pop(); (out.scenes || []).forEach(sc => { if (sc.pats) sc.pats.length = n; }); src.pan = -S.spread; return; }
  out.band.layers = (out.band.layers || []).concat([{ track: n, of: t }]);
}
B.layerSong = layerSong;
// one piano: the bass, the chords and the tune on one acoustic keyboard are one player's hands, so they play one
// instrument (PLAYS INTO), the chords' chair's, in the middle and with nothing cut from its bass. The piano is as loud
// as its hands were asked to be between them, and one asked for louder strikes harder, as far as 30 in 127. (A doubled chair is a second take, not a hand.)
const KEYBOARD = /^(Grand piano|Layered grand|Upright piano|Felt piano|Honky-tonk piano|Harpsichord|Double harpsichord)/;
// A written line can be outside the four main chairs (the PARLOUR piano's right hand, for
// instance). Only group the parts of a single player. A patch can stand for several instruments.
/** @param {BandTrack} tr @param {boolean} main */
function keyboardPlayer(tr, main) {
  const sound = tr.sound || '', name = tr.name;
  if (KEYBOARD.test(sound) && (main || /^(RIGHT HAND|LEFT HAND|PIANO)$/.test(name))) return sound;
  if (sound === 'Accordion, model' && /^(ACCORDION( R)?|ACORDEON|SANFONA|RIGHT HAND)$/.test(name)) return sound;
  if (sound === 'Harmonium, model' && /^(REED ORGAN|ORGAN TUNE)$/.test(name)) return sound;
  if (sound === 'Pipe organ, model' && /^(RIGHT HAND|LEFT HAND|INNER PART|ANSWER|COUNTERLINE)$/.test(name)) return sound;
  if (sound === 'Kalimba, model' && /^(LEFT THUMB|KUSHAURA)$/.test(name)) return sound;
  if (sound === 'Harp, model') {
    if (name === 'CITHARA') return name;
    if (/^(HARP(, LOW)?|LYRE|HIGH STRINGS|LOW STRINGS)$/.test(name)) return sound;
  }
  return '';
}
/** @param {BandBuiltSong} song */
function oneKeyboard(song) {
  if (!song.band) return;
  const takes = (song.band.layers || []).flatMap(x => [x.track, x.of]), chairs = song.band.members.slice(1);
  const players = song.tracks.map((tr, t) => tr.mode < 3 && !takes.includes(t) ? keyboardPlayer(tr, chairs.includes(t)) : '');
  for (const player of new Set(players)) {
    if (!player) continue;
    const hands = players.flatMap((p, t) => p === player ? [t] : []); if (hands.length < 2) continue;
    const upper = hands.find(t => /^(RIGHT HAND|ACCORDION R|ORGAN TUNE|HIGH STRINGS|HARP|LYRE|KUSHAURA)$/.test(song.tracks[t].name));
    // In CARMEN, ISKELMA and LAUTARI the two lines have the same title.
    // The bass or chords come first, then the higher strings or running line.
    const last = hands[hands.length - 1], same = /^(CITHARA|ACCORDION|ACORDEON)$/.test(song.tracks[last].name);
    const at = upper ?? (same ? last : hands.includes(song.band.members[2]) ? song.band.members[2] : hands[0]), its = song.tracks[at];
    its.mode = 0; its.pan = 0; if (its.eq) Object.assign(its.eq, { low: 64, lowF: 64 });
    // (how loud the piano is: the middle of what its hands were asked for. How far each is from that is in its touch)
    const loud = (/** @type {BandTrack} */ tr) => 20 * Math.log10(Math.max(1, tr.level)) + (tr.patch?.gain || 0), middle = hands.reduce((a, t) => a + loud(song.tracks[t]), 0) / hands.length;
    const touch = hands.map(t => clamp(Math.round((loud(song.tracks[t]) - middle) / 0.12), -30, 30)), own = its.patch?.gain || 0;
    its.level = 10 ** ((middle - own) / 20); settleLevel(its);
    hands.forEach((t, k) => {
      const tr = song.tracks[t];
      for (const p of tr.patterns) p.notes.forEach(n => { n.v = clamp(n.v + touch[k], 1, 127); });
      if (t !== at) Object.assign(tr, { playsInto: at, level: 80, pan: 0, sends: [0, 0, 0], inserts: [], patch: clone(its.patch) });
    });
  }
}
B.oneKeyboard = oneKeyboard;
// A piano is three tracks: a LEFT HAND and a RIGHT HAND, and the PIANO they both play into, which holds the instrument, its
// strip and its lanes and has no notes of its own. Whatever the genre gave the piano, its bass, its chords or its tune,
// is shared between the hands as it sounds, bar by bar. A piano with only a tune gets a left hand under it: the bass
// line in a classical piece, the chords elsewhere.
const PIANO = /^(Grand|Upright) piano, model$/;
/** @param {BandBuiltSong} song @param {BandGenre} g @param {BandSongCtx} K @param {BandUnits} form */
function pianoHands(song, g, K, form) {
  const scenes = song.scenes || [], secs = song.sections || [], sceneOf = /** @param {number} si */ si => scenes.find(x => x.id === secs[si].scene);
  for (let at = 0; at < song.tracks.length; ++at) {
    const its = song.tracks[at], n = song.tracks.length; if (!PIANO.test(its.sound || '') || its.mode === 3 || (its.playsInto ?? -1) >= 0) continue;
    const group = song.tracks.map((_, t) => t).filter(t => t === at || song.tracks[t].playsInto === at), chair = /** @param {number} m */ m => group.includes(song.band.members[m]) ? song.band.members[m] : -1;
    const bass = chair(1), tune = chair(3), chords = group.filter(t => t !== bass && t !== tune); if (n + 3 - group.length > MAX_TRACKS) continue;
    const heard = /** @param {number} t */ t => barsOfTrack(song, K, t, true), join = /** @param {number[]} ts */ ts => ts.map(heard).reduce((a, b) => Array.from({ length: form.total }, (_, i) => [...(a[i] || []), ...(b[i] || [])]), /** @type {BandNote[][]} */ ([]));
    let left = /** @type {BandNote[][]} */ ([]), right = /** @type {BandNote[][]} */ ([]);
    if (bass >= 0 && tune >= 0) { // (all of it: the chords where they lie, above middle C or below)
      const mid = join(chords); left = join([bass]).map((b, i) => [...b, ...(mid[i] || []).filter(x => x.n < 60)]); right = join([tune]).map((b, i) => [...b, ...(mid[i] || []).filter(x => x.n >= 60)]); }
    else if (bass >= 0 && chords.length) { left = heard(bass); right = join(chords); }
    else if (tune >= 0 && chords.length) { left = join(chords); right = heard(tune); }
    else if (tune >= 0) { // the tune alone: something under it, only while it plays
      right = heard(tune); const from = song.band.members[g.family === 'CLASSICAL' ? 1 : 2], under = from >= 0 ? from : song.band.members[1];
      if (under >= 0) left = heard(under).map((ns, b) => (right[b] || []).length ? (ns || []).map(x => { let k = x.n; while (k < 36) k += 12; while (k > 64) k -= 12; return { ...x, n: k, v: clamp(x.v - 14, 1, 127) }; }) : []);
    } else { // chords, a riff or a line: the lower notes to the left, at middle C or, where all of it is to one side, at its middle
      const all = join(group), ns = all.flatMap(b => b || []).map(x => x.n).sort((a, b) => a - b); if (!ns.length) continue;
      const split = ns[0] < 60 && ns[ns.length - 1] >= 60 ? 60 : ns[ns.length >> 1];
      left = all.map(b => (b || []).filter(x => x.n < split)); right = all.map(b => (b || []).filter(x => x.n >= split));
    }
    const base = clone(its), hands = [bass >= 0 && (tune >= 0 || chords.length) ? bass : tune >= 0 && chords.length ? chords[0] : -1];
    hands.push(group.find(t => t !== hands[0] && (tune < 0 || t === tune)) ?? at); if (hands[0] < 0) hands[0] = newTrack(song, {});
    const spare = group.filter(t => !hands.includes(t)), piano = spare.length ? /** @type {number} */ (spare.shift()) : newTrack(song, {});
    const old = scenes.map(sc => (sc.pats || [])[at] ?? -1), human = (base.patterns.find(p => (p.mangles || []).length) || {}).mangles;
    [left, right].forEach((bars, h) => {
      const tr = /** @type {BandTrack} */ (song.tracks[hands[h]] = /** @type {any} */ ({ ...clone(base), name: h ? 'RIGHT HAND' : 'LEFT HAND', mode: 0, follow: 'OFF', patterns: [], cur: 0, inserts: [], level: 80, pan: 0, sends: [0, 0, 0], playsInto: piano }));
      const same = /** @type {Set<string>} */ (new Set()); bars.forEach(b => { if (b) { same.clear(); b.splice(0, b.length, ...b.filter(x => { const k = x.s + ':' + x.n; return !same.has(k) && !!same.add(k); })); } }); // (a key is struck once)
      const mine = writeMember(song, K, form, hands[h], bars);
      if (human) tr.patterns.forEach(p => { p.mangles = clone(human); });
      if (!tr.patterns.length) tr.patterns.push({ name: 'REST', len: K.BN, notes: [], mangles: [], lanes: [] });
      scenes.forEach(sc => { (sc.pats || (sc.pats = []))[hands[h]] = -1; }); mine.forEach((p, si) => { const sc = sceneOf(si); if (sc) sc.pats[hands[h]] = p; });
    });
    song.tracks[piano] = { ...base, name: 'PIANO', mode: 0, cur: 0, patterns: base.patterns.map(p => { const q = { ...p, notes: [], mangles: [] }; delete q.subs; return q; }) };
    delete song.tracks[piano].playsInto;
    scenes.forEach((sc, i) => { sc.pats[piano] = old[i]; });
    if (chair(1) >= 0) song.band.members[1] = hands[0];
    if (chair(2) >= 0) song.band.members[2] = tune >= 0 && bass >= 0 ? -1 : tune >= 0 ? hands[0] : hands[1];
    if (tune >= 0) song.band.members[3] = hands[1];
    for (const a of song.band.added || []) if (group.includes(a.track)) a.track = hands[1];
    if (song.band.space) while (song.band.space.was.length < song.tracks.length) song.band.space.was.push([...(song.band.space.was[at] || [0, 0])]);
    // side by side, the hands and then the piano
    const mine = [...hands, piano], first = Math.min(...mine), rest = song.tracks.map((_, t) => t).filter(t => !mine.includes(t));
    orderTracks(song, [...rest.filter(t => t < first), ...mine, ...rest.filter(t => t > first)]);
    at = first + 2;
  }
}
// the tracks in another order (order[k]: the track that comes k-th), and everything that names one by its number
/** @param {BandBuiltSong} song @param {number[]} order */
function orderTracks(song, order) {
  const to = /** @param {number} t */ t => t < 0 ? t : order.indexOf(t), row = /** @template T @param {T[]} a @param {T} none */ (a, none) => order.map(t => a[t] ?? none), b = song.band;
  song.tracks = order.map((t, k) => { const tr = song.tracks[t]; tr.midiCh = k + 1; if ((tr.playsInto ?? -1) >= 0) tr.playsInto = to(/** @type {number} */ (tr.playsInto)); if (tr.band?.layer) tr.band.layer.of = to(tr.band.layer.of); (tr.inserts || []).forEach(x => { if (/** @type {number} */ (x.key ?? -1) >= 0) x.key = to(/** @type {number} */ (x.key)); }); return tr; });
  (song.scenes || []).forEach(sc => { sc.pats = row(sc.pats || [], -1); if (sc.padMute) sc.padMute = row(sc.padMute, 0); });
  (song.sections || []).forEach(x => { if (Array.isArray(x.pc)) x.pc = row(x.pc, -1); });
  b.members = b.members.map(to); (b.added || []).forEach(x => { x.track = to(x.track); }); (b.layers || []).forEach(x => { x.track = to(x.track); x.of = to(x.of); });
  if (b.space) b.space.was = row(b.space.was, [0, 0]);
}
// a layer plays its source's part again (after MORE LIKE moved the source's notes)
/** @param {BandSong} song */
function relayer(song) {
  ((song.band && song.band.layers) || []).forEach(L => {
    const a = song.tracks[L.of], b = song.tracks[L.track];
    if (!a || !b) return;
    b.patterns = clone(a.patterns || []); b.follow = a.follow; b.cur = a.cur;
    (song.scenes || []).forEach(sc => { if (sc.pats) sc.pats[L.track] = sc.pats[L.of] == null ? -1 : sc.pats[L.of]; });
  });
}
B.relayer = relayer;
// ======================================================================= the effects pack in the band's songs
// (docs/STELLATE88.md 37) What each style asks of the new effects, each a function of its own (other branches edit
// this file): a spring and a tape machine for dub and surf, a wah and a tremolo for funk and surf, a harmonizer on trance
// and pop leads, a rotary speaker on the organ in gospel and jazz, a vocoder on synth-pop and electro (its key the
// singer, or the drums), an exciter where the genre evaluation found the style too dark, a de-esser on every singer,
// a SPACE chorus on the 80s' pop. Only where the engine has the insert, a track has room (three at most) and the DSP-88's
// budget holds: what would push an insert off is taken back, the last added first.
const ECHO_TYPES = ['DELAYLAB'];
const packM = () => (typeof window !== 'undefined' && window.S88) || (typeof global !== 'undefined' && global.window && global.window.S88) || null;
/** @param {string} type @param {number[]} p @param {number} mix @returns {BandInsert} */
const packPreset = (type, p, mix) => ({ type, p: p.slice(), mix, on: 1 });
// add an insert to a member's track (at the end of its chain, or first), and to its double (layerSong's: the same chain);
// remembered so the budget can take it back. light: a touch, not the style's sound (an exciter, a de-esser, a
// SPACE, a tape): only on a track with no insert yet, so few members carry two or more
/** @param {BandBuiltSong} out @param {number} t @param {BandInsert} ins @param {boolean} [first] @param {boolean} [light] */
function packAdd(out, t, ins, first, light) {
  const tr = out.tracks[t];
  if (t == null || t < 0 || !tr || !B.hasInsert(ins.type)) return false;
  tr.inserts = Array.isArray(tr.inserts) ? tr.inserts : [];
  if (tr.inserts.length >= 3 || (light && tr.inserts.length) || tr.inserts.some(x => x && x.type === ins.type && x.p[9] === ins.p[9])) return false;
  const to = [t].concat(((out.band && out.band.layers) || []).filter(L => L.of === t).map(L => L.track));
  for (const u of to) {
    const x = out.tracks[u];
    if (!x || (x.inserts || []).length >= 3) continue;
    x.inserts = Array.isArray(x.inserts) ? x.inserts : [];
    if (first) x.inserts.unshift(clone(ins)); else x.inserts.push(clone(ins));
    (out.band.pack = out.band.pack || []).push({ t: u, type: ins.type });
  }
  return true;
}
/** @param {BandGenre} g */
const packStyle = g => B.styleOf(g) || '';
/** @param {BandSong} out @param {number} m */
const packMember = (out, m) => { const t = out.band?.members?.[m] ?? -1, tr = t >= 0 ? out.tracks[t] : null; return !tr ? -1 : (tr.playsInto ?? -1) >= 0 ? /** @type {number} */ (tr.playsInto) : t; }; // (parts that share an instrument sound through it: its strip, not theirs)
/** @param {BandSong} out @param {number} t */
const packSound = (out, t) => (out.tracks[t] && out.tracks[t].sound) || '';
/** @param {BandSong} out */
const packSinger = out => out.tracks.findIndex(tr => voiceOp(tr && tr.patch));
// dub and surf: the spring on the space's slot, a tape machine on the chords (dub) or a short tank on the guitar (surf)
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packDubSurf(out, g) {
  const k = kindsOf(g), surf = /SURF/.test(k.n), dub = k.dub || packStyle(g) === 'dub';
  if (!surf && !dub) return;
  const r0 = out.fx?.[0];
  if (out.fx && r0 && r0.type === 'VERBLAB')
    out.fx[0] = { ...(surf ? {type: "VERBLAB",p: [55,50,0,92,54.545455,50,35,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,85,45,100,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,gain: 2.923,name: "Spring"} : {type: "VERBLAB",p: [70,100,0,92,54.545455,50,35,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,70,60,100,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,gain: 2.923,name: "Spring"}), ret:r0.ret };
  const keys = packMember(out, 2);
  if (dub) packAdd(out, keys, colour('tape', 100), false, true);
  if (surf) packAdd(out, keys, colour('spring', 40));
}
// funk and surf: the auto-wah on funk's chords (a clav, a guitar) and the bass when it slaps; surf's guitar trembles
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packWahTrem(out, g) {
  const k = kindsOf(g), st = packStyle(g), keys = packMember(out, 2);
  if (st === 'funk' || /FUNK/.test(k.n)) {
    if (/GUITAR|CLAV|EP|TINE/.test(packSound(out, keys))) packAdd(out, keys, colour('wah10', 100), true);
    const bass = packMember(out, 1);
    if (/SLAP|FUNK|SYNTH BASS/.test(packSound(out, bass))) packAdd(out, bass, colour('wah15', 60), true);
  }
  if (/SURF/.test(k.n)) packAdd(out, keys, colour('tremolo', 100), true);
}
// trance and pop leads: a fifth stacked on trance's, a third in the key on pop's (a singer's line is left alone)
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packHarmonizer(out, g) {
  const st = packStyle(g), lead = packMember(out, 3);
  if (lead < 0 || voiceOp(out.tracks[lead].patch)) return;
  if (st === 'trance') packAdd(out, lead, setting('PITCHLAB',{7:20,9:33,10:79.167,13:50},35));
  else if (st === 'pop' || st === 'dance-pop') packAdd(out, lead, setting('PITCHLAB',{7:40,9:22,10:66.667,13:50},35));
}
// gospel and jazz organ: the rotary speaker, fast in church, slow in the club
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packRotary(out, g) {
  const st = packStyle(g), gospel = st === 'gospel' || /GOSPEL/.test(kindsOf(g).n), jazz = st === 'jazz' || st === 'blues';
  if (!gospel && !jazz) return;
  out.tracks.forEach((tr, t) => { if (/\borgan\b/i.test((tr && tr.sound) || '') && !/church|chant|, model$/i.test(/** @type {string} */ (tr.sound))) packAdd(out, t, colour(gospel ? 'fast' : 'slow', 100), true); });
}
// synth-pop and electro: the chords speak through a vocoder, its key the singer (else the drums)
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packVocoder(out, g) {
  const st = packStyle(g), n = kindsOf(g).n;
  if (st !== 'synthpop' && !/ELECTRO|ROBOT|VOCODER|TECHNO-POP/.test(n)) return;
  const keys = packMember(out, 2), singer = packSinger(out), drums = packMember(out, 0), key = singer >= 0 ? singer : drums;
  if (keys < 0 || key < 0 || key === keys) return;
  packAdd(out, keys, Object.assign(setting('PITCHLAB', {8:singer>=0?50:0,9:67,13:100,14:singer>=0?25:15,15:singer>=0?40:10},60), { key }), true);
}
// air on the lead or the singer, and on the chords, where the genre asks for it (its script's style.air)
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packExciter(out, g) {
  if (!(g.own ? g : g.as && BY.get(g.as) || g).air) return;
  // The authored exciter is part of the sound. A de-esser on a voice
  // shouldn't prevent it, nor should the console replace it with drive.
  const air = colour('exciter', 100);
  if (g.own) air.band = 'air';
  for (const m of [3, 2]) packAdd(out, packMember(out, m), air, false, !g.own);
}
// every singer: a de-esser, first in its chain
/** @param {BandBuiltSong} out */
function packDeEsser(out) {
  out.tracks.forEach((tr, t) => { if (tr && voiceOp(tr.patch)) packAdd(out, t, colour('deEsser', 100), true); });
}
// the 80s' pop: the SPACE chorus on the chords and the pads
/** @param {BandBuiltSong} out @param {BandGenre} g */
function packSpace(out, g) {
  if (!/NEW WAVE|NEWWAVE|SYNTHPOP|SYNTH-POP|ITALO|CITY POP|SOPHISTI|NEW POP|FM POP|TECHNO-POP|EURODISCO|HI-NRG|SYNTHWAVE|OUTRUN/.test(kindsOf(g).n)) return;
  packAdd(out, packMember(out, 2), colour('space', 100), false, true);
}
// The pack prepends devices and may then remove them for DSP cost. Resolve by
// identity once the chain is final. The doubled part has its own copy of each slot.
/** @param {BandTrack} tr @param {BandInsert[]} before */
function followInserts(tr, before) {
  /** @param {{dst: string}} route */
  const move = route => {
    const match = route && /^INSERT (\d+) (P\d+|MIX|KEY HP)$/.exec(route.dst);
    if (!match) return;
    const slot = tr.inserts.indexOf(before[Number(match[1]) - 1]);
    if (slot >= 0) route.dst = 'INSERT ' + (slot + 1) + ' ' + match[2];
  };
  for (const p of tr.patterns) (p.lanes || []).forEach(move);
  (tr.patch?.mod || []).forEach(move);
}

// Translate the part's existing automation to wet mix. Keep a multi-pattern
// sweep continuous by using the same endpoints across the whole track.
/** @param {BandTrack} tr @param {string} from @param {string} to @param {number} low @param {number} high */
function followLane(tr, from, to, low, high) {
  /** @param {BandPattern} p */
  const read = p => (p.lanes || []).find(l => l.dst === from && l.on !== 0);
  let min = 128, max = -1;
  for (const p of tr.patterns) for (const v of read(p)?.vals || []) {
    if (v >= 0) { min = Math.min(v, min); max = Math.max(v, max); }
  }
  if (min >= max) return;
  for (const p of tr.patterns) {
    const src = read(p);
    if (!src || p.lanes.some(l => l.dst === to)) continue;
    const values = src.vals.map(v => v < 0 ? -1 : clamp(Math.round(low + (high - low) * (v - min) / (max - min)), 0, 127));
    setLane(p, to, values);
  }
}
// A part with no automation of its own to follow swells once in each pattern, from low to high and back, so that it goes round.
/** @param {BandTrack} tr @param {string} to @param {number} low @param {number} high */
function swellLane(tr, to, low, high) {
  if (low >= high || tr.patterns.some(p => (p.lanes || []).some(l => l.dst === to && new Set(l.vals).size > 1))) return;
  for (const p of tr.patterns) {
    const vals = Array.from({ length: p.len }, (_, i) => Math.round(low + (high - low) * Math.sin(Math.PI * i / p.len) ** 2));
    setLane(p, to, vals);
  }
}
/** @param {BandBuiltSong} out @param {BandGenre} g */
function mixMotion(out, g) {
  const st = packStyle(g), delay = out.fx?.[1];
  const echo = delay?.ret && ECHO_TYPES.includes(delay.type);
  const dance = DANCE_STYLES.has(st), space = ['shoegaze', 'post-rock', 'ambient'].includes(st);
  const lead = packMember(out, 3);
  const pct = (/** @type {number} */ v) => Math.round(v * 1.27);
  out.tracks.forEach((tr, t) => {
    const original = tr.band?.layer?.of ?? t, m = out.band.members.indexOf(original);
    const spec = g.motion?.find(x => x.m === m || packMember(out, x.m) === original);
    if (spec) {
      const i = tr.inserts.findIndex(x => x.band === 'motion' && x.type === spec.type);
      if (i >= 0) {
        const dst = 'INSERT ' + (i + 1) + ' MIX';
        followLane(tr, 'CUTOFF', dst, pct(spec.low), pct(spec.high));
        followLane(tr, 'LEVEL', dst, pct(spec.low), pct(spec.high));
        swellLane(tr, dst, pct(spec.low), pct(spec.high));
      }
    }
    if (dance && (m === 1 || m === 3) && tr.patch?.filter && tr.sound !== 'Sub bass') {
      const res = tr.patch.res ?? 10;
      followLane(tr, 'CUTOFF', 'RESONANCE', Math.max(0, res - 6), Math.min(100, res + (tr.sound === 'Acid bass' ? 18 : 9)));
    }
    if (m !== 2 && m !== 3) return;
    if (echo && (dance || st === 'synthpop' || space)) {
      const base = tr.sends[1];
      if (base > 0) {
        followLane(tr, 'CUTOFF', 'SEND B', pct(base * 0.55), pct(Math.min(80, base + 18)));
        followLane(tr, 'LEVEL', 'SEND B', pct(base * 0.65), pct(Math.min(80, base + (space ? 14 : 8))));
      }
    }
    if (space && tr.sends[0] && out.fx?.[0]?.ret && out.fx[0].type === 'VERBLAB')
      followLane(tr, 'LEVEL', 'SEND A', pct(tr.sends[0] * 0.65), pct(tr.sends[0]));
    // FX moves add across tracks. Only the original lead controls feedback.
    if (echo && t === lead && (st === 'dub' || st === 'chill' || kindsOf(g).dub))
      followLane(tr, 'SEND B', 'FX B P2', pct(Math.min(64, delay.p[1])), pct(Math.min(80, delay.p[1] + 12)));
  });
}
/** @param {BandBuiltSong} out @param {BandGenre} g */
function fxPackSong(out, g) {
  if (!out || !out.tracks || B.isChant(g)) return;
  out.band = out.band || /** @type {BandBuiltSong['band']} */ ({});
  const before = out.tracks.map(tr => (tr.inserts || []).slice());
  for (const x of g.motion || []) {
    const device = packM()?.INSERT_TYPES?.find(d => d.name === x.type);
    if (!device || x.type === 'OFF' || x.type === 'USER') continue;
    const ins = x.part ? colour(x.part,x.low) : packPreset(x.type, device.params.map(p => p.def), x.low);
    ins.band = 'motion';
    packAdd(out, packMember(out, x.m), ins);
  }
  // A profile can repurpose send C for drums, and a console replaces
  // the returns entirely. Keep a composer's chorus on the instrument.
  if (g.own) g.colour?.forEach((col, m) => {
    if (!(col?.[3] > 0)) return;
    const chorus = colour('space', Math.round(col[3] * 100 / 127));
    chorus.band = 'chorus';
    packAdd(out, packMember(out, m), chorus);
  });
  if (g.own) packExciter(out, g);
  packDeEsser(out); packDubSurf(out, g); packWahTrem(out, g); packHarmonizer(out, g); packRotary(out, g); packVocoder(out, g);
  if (!g.own) packExciter(out, g);
  packSpace(out, g);
  // the DSP-88's budget: what would push an insert off goes, the last added first
  const M = packM(), added = out.band.pack || [];
  const buses = buses88().buildReturns({ fx: out.fx }).buses; // (its shared effects as the song will have them)
  while (added.length && M && M.dspLoad && M.dspLoad(/** @type {any} */ ({ ...out, buses })).bypassed > 0) {
    const a = /** @type {{ t: number, type: string }} */ (added.pop()), tr = out.tracks[a.t], i = tr ? tr.inserts.findIndex(x => x && x.type === a.type) : -1;
    if (i >= 0) tr.inserts.splice(i, 1);
  }
  if (!added.length) delete out.band.pack;
  if (out.fx?.[2]?.type === 'MODLAB') for (const tr of out.tracks)
    if (tr.inserts?.some(x => x.band === 'chorus')) tr.sends[2] = 0;
  out.tracks.forEach((tr, t) => followInserts(tr, before[t]));
  mixMotion(out, g);
}
B.fxPackSong = fxPackSong;
// what BUILD hands SMART MIX (src/stellate88/SmartMix.h): the style's loudness and limiting, the wet against the dry, the
// roles' places (the genre's mix profile, the style's singer on top)
const MOST_ASKED = 9;
B.smartMixOpts = name => {
  const g = typeof name === 'string' ? (BY.get(name) || { name }) : name, S = B.styleSound(g);
  const profile = Object.assign({}, (B.smartProfile && B.smartProfile(g)) || {}, { space: -S.drr }); // (the genre's places, EQ and dynamics: s88-smarteq's)
  // (and what the genre's own levels ask of the four: a bass written louder stays louder)
  const asked = /** @type {Partial<Record<BandMixRole, number>>} */ ({}), add = (/** @type {BandMixRole} */ role, /** @type {number} */ db) => { if (db) asked[role] = (asked[role] || 0) + db; };
  /** @type {BandMixRole[][]} */ ([['drums'], ['bass'], ['keys', 'pad'], ['lead', 'voice']]).forEach((roles, m) => { for (const role of roles) add(role, clamp((/** @type {BandGenre} */ (g).trim?.[m] || 0) / 2, -MOST_ASKED, MOST_ASKED)); });
  if (S.voice) add('voice', S.voice);
  const roleDb = profile.roleDb = Object.assign({}, profile.roleDb || {});
  for (const [role, db] of /** @type {[BandMixRole, number][]} */ (Object.entries(asked))) roleDb[role] = (roleDb[role] || 0) + db;
  return { target: S.lufs, limit: S.limit, profile };
};
// a sound's own trim in its role (tools/band_trims.js measures them; B.useTrims replaces them, {} for none)
// BEGIN TRIMS (tools/band_trims.js: dB per sound, KIT <name> a kit; measured over 200 genres)
B.SOUND_TRIMS = {"Accordion, model":-2, "Acid bass":2.8, "Alto sax, model":-1.3, "Bass choir, sung":3.7, "Boom sub bass":3.5, "Bowed metal, sampled":-8, "Brass section, model":-2.3, "Cello, model":-2.3, "Chorus pad":5.2, "Clav, model":-1.8, "Combo organ, synth":1.8, "Crunch guitar, sampled":-7.2, "Double bass, model":-1, "Driven guitar, sampled":-4.1, "Electric guitar, model":-4.7, "FM piano, sampled":-2, "Fat saw bass":6.1, "Finger bass, model":-4.4, "Flute, model":1.2, "French horn, model":1.4, "Fuzz guitar, sampled":-3.4, "Glass pad":4.3, "Gliding lead guitar":-4.5, "Grand piano, model":-1.4, "Guitar wall":-3, "Hand drum kit, sampled":4.8, "Harmonium, model":2.4, "Harp, model":-1.8, "KIT Acoustic kit, sampled":1.7, "KIT Boom kit, sampled":1.8, "KIT Brush kit, sampled":6.3, "KIT Club kit":-1.7, "KIT Electro kit":2.8, "KIT Hand drum kit, sampled":4.8, "KIT Jazz kit, sampled":2.6, "KIT Orchestral kit, sampled":2.7, "KIT Power kit, sampled":2.6, "KIT Rhythm box kit":2, "KIT Room kit, sampled":1.7, "KIT Standard kit, sampled":1.1, "Ladder bass":2.3, "Lute, synth":-3.7, "Muted trumpet, model":2.3, "Nylon guitar, model":-5.2, "Orchestral kit, sampled":5.8, "Picked bass, model":-1.6, "Pipe organ, model":1.6, "Poly brass":-3.2, "Poly synth":-1.1, "Rave chord stab":-8, "Ring-mod bell":-1.3, "Saw lead":-3.9, "Sitar, model":7.6, "Slap bass, sampled":-2.1, "Soft saw pad":1.7, "Soprano quartet, sung":-1.3, "Square bass":6.8, "String machine":7.2, "String section, sampled":-3.7, "Sub bass":6.1, "Swelling string drone":-1.4, "Sync lead":-3.1, "Synth bass, sampled":4.3, "Synth pluck":-7.1, "Tenor sax, model":-5.5, "Trombone, model":1, "Trumpet, model":1.9, "Tuba, model":-2, "Tubular bells, model":-2.7, "Twelve-string, model":-2.8, "Upright bass, model":-2.5, "Violin, model":-1.1};
// END TRIMS
let trimsNow = /** @type {Record<string, number> | null} */ (null);
B.useTrims = t => { trimsNow = t; };
/** @param {string | undefined} snd @param {number} m */
const soundTrim = (snd, m) => { const T = trimsNow || B.SOUND_TRIMS || {}; return T[(m === 0 ? 'KIT ' : '') + snd] || 0; };

// ======================================================================= the budget (docs/STELLATE88.md 22)
// The ISD-88's pool of operator slots, shared by the whole machine; what each operator kind costs (ui/model.js has the
// same: M.OP_COST, M.BUDGET). The band plans within it as a careful programmer would: it reckons the slots each section
// can ask for at once (each track's notes sounding together, their release tails included, times what a note of its
// sound costs) and, where the busiest section asks for more than the pool, thins the dearest sounds first (a unison
// halved, a choir of four down to two) until it fits.
B.OP_COST = { OFF: 0, OSC: 1, FM: 1, TABLE: 3, PD: 1, PLUCK: 2, SAMPLE: 2, VOICE: 6, DRUM: 6, PHYS: 4, ADD: 6, SPECTRA: 12, VECTOR: 4, SPLICE: 3, SHAPER: 2, FORMANT: 6, CHAOS: 2, FM6: 4, FM4: 3, PIANO: 6, WIND: 3, BRASS: 3, BUILT: 8, GUITAR: 4, STRUCK: 4, NET: 8, WILD: 6, HAND: 6 };
B.POOL = 256;
// a kind's models that take unison (spec 57.2), one flag a model: the engine's table (Kinds.cpp; tests/s88kinds holds the
// line to it, tests/ui/kinds.js to M.KINDS)
B.KIND_UNI = { PHYS: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ADD: [0, 0], SPECTRA: [0, 0, 0, 0, 0, 0, 0, 0], VECTOR: [0, 1, 1], SPLICE: [1, 1, 1, 1, 1], SHAPER: [1, 1, 1], FORMANT: [1, 1, 0, 0, 0], CHAOS: [0, 0, 0, 0], FM6: [0, 0], FM4: [0, 0], PIANO: [0], WIND: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], BRASS: [0, 0, 0, 0, 0, 0], BUILT: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], GUITAR: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], STRUCK: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], NET: [0, 0, 0, 0, 0, 0, 0, 0, 0], WILD: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], HAND: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
// the voices an operator sounds (Model.cpp unisonOf, M.unisonOf): its unison, doubled by CHORUS; 1 for those without
/** @param {Operator} o */
B.unisonOf = o => {
  if (o.type === 'VOICE' || o.type === 'PLUCK' || o.type === 'DRUM' || (o.type === 'OSC' && o.wave >= 29 && o.wave <= 38)) return 1;   // (a noise wave: W_NOISE0..W_NOISE1)
  const u = B.KIND_UNI[o.type];
  if (u && !u[clamp(o.wave | 0, 0, u.length - 1)]) return 1;
  const n = clamp(o.unison || 1, 1, 8);
  return /** @type {number} */ (o.chorus) > 0 && n < 2 ? 2 : n;
};
// one operator's slots a voice (Model.cpp opCost): an OSC's SUPERSAW 3, ADDITIVE 2
/** @param {Operator} o */
B.BUILT_SLOTS = [20, 10, 32, 11, 26, 20, 22, 14, 28, 15, 13, 10, 23, 17, 35];
B.opCost = o => o.type === 'BUILT' ? Math.max(B.OP_COST.BUILT, o.inst ? (o.inst.slots | 0) : B.BUILT_SLOTS[Math.min(o.wave | 0, B.BUILT_SLOTS.length - 1)] | 0) : o.type === 'OSC' ? (o.wave === 27 ? 3 : o.wave === 28 ? 2 : 1) : B.OP_COST[o.type];
// each filter type's slots (model.js M.FILTER_LIB's third field, FilterLib.h's FILTER_INFO; tests/ui/kinds.js checks)
B.FILTER_COST = [0, 1, 1, 1, 1, 1, 6, 1, 3, 3, 1, 1, 4, 3, 3, 3, 2, 3, 1, 2, 3, 2, 3, 3, 2, 3, 1, 1, 1, 2, 6, 3, 3, 1, 3, 2, 1, 4, 3, 4, 2];
// the slots one note of a patch takes (Model.cpp patchCost, M.patchCost: the same number, tests/ui/kinds.js)
/** @param {Partial<Patch> | null | undefined} p */
B.patchCost = p => {
  const c = (p && Array.isArray(p.ops) ? p.ops : []).reduce((a, o) => {
    if (!o || !B.OP_COST[o.type]) return a;
    const n = o.type === 'VOICE' ? clamp(o.choir || 1, 1, 4) : B.unisonOf(o);
    return a + B.opCost(o) * n + (o.sync || o.ring ? 1 : 0);   // (section 24: sync and ring read another operator, off the SIMD lanes)
  }, 0) + (p && p.drv ? 1 : 0);   // (a driven voice ticks a voice at a time)
  if (!p || c <= 0) return 0;
  return c + (B.FILTER_COST[/** @type {number} */ (p.filter) | 0] || 0) + (B.FILTER_COST[/** @type {number} */ (p.filter2) | 0] || 0) + (/** @type {number} */ (p.drive) > 0 ? 1 : 0) + (p.bits != null && p.bits < 16 ? 1 : 0) + (/** @type {number} */ (p.rate) > 0 ? 1 : 0) + (/** @type {number} */ (p.crush) > 0 ? 1 : 0) + (/** @type {number} */ (p.age) > 0 ? 1 : 0);   // (the voice's own parts: Model.cpp's voiceCost; an operator alone has none)
};
/** @param {BandTrack} tr @param {number} prog @returns {{ patch: Patch | null | undefined, kit: Patch[] | null | undefined }} */
const soundOf = (tr, prog) => { const g = prog > 0 && tr.sounds ? tr.sounds[prog - 1] : null; return g ? { patch: g.patch || tr.patch, kit: g.kit || tr.kit } : { patch: tr.patch, kit: tr.kit }; };
/** @param {Patch | null | undefined} p */
const releaseMs = p => Math.max(0, ...((p && p.ops) || []).filter(o => o && o.type !== 'OFF').map(o => (o.env && o.env.r) || 0));
// the operators' MANGLE chains (docs/STELLATE88.md 30): an operator that sounds (not on drums) with a chain of its own is
// lifted out and plays the chain's notes on its own voices: [{ op }] (ui/model.js M.opLayers, Model.cpp readLayers)
B.opLayers = (p, mode) => {
  const ops = (p && p.ops) || [], out = /** @type {{ op: number }[]} */ ([]);
  if (mode === 3) return out;
  for (let k = 0; k < ops.length && k < 4; ++k) { const o = ops[k]; if (o && o.type && o.type !== 'OFF' && Array.isArray(o.mangles) && o.mangles.length) out.push({ op: k }); }
  return out;
};
// how many of a layer's notes sound at once when `most` of the track's do, from its chain, its release tails included
// (tail in sixteenths). ARP: a note a step (its rate), each its gate and its tail long, whatever is held (CHORD mode: every
// held note in every octave at once); ECHO: each note and its repeats; ROLL: each note and its ratchets, as often as its
// chance; CHORD, HARMONY: the notes they add; a generator: one more. At most the layer's eight voices. Never fewer than
// the plain count, so a plan does not come in under what plays
B.ARP_STEPS = [2, 1, 0.5, 4 / 3, 2 / 3]; // an ARP's rate in sixteenths (Model.cpp DIV_STEPS)
B.layerNotes = (chain, most, tail) => {
  let n = most;
  for (const m of chain || []) {
    if (!m || m.on === 0) continue;
    const p = m.p || {}, v = /** @param {string} k @param {number} d @returns {number} */ (k, d) => (typeof p[k] === 'number' ? p[k] : d);
    switch (m.type) {
      case 'ARP': { const step = B.ARP_STEPS[clamp(v('rate', 1) | 0, 0, 4)], oct = clamp(v('oct', 1) | 0, 1, 4);
        n = (v('mode', 0) | 0) === 5 ? n * oct : Math.ceil(clamp(v('gate', 60), 5, 100) / 100 + tail / step); break; }
      case 'ECHO': n *= 1 + clamp(v('repeats', 2) | 0, 1, 8); break;
      case 'ROLL': n *= 1 + (clamp(v('count', 3) | 0, 2, 8) - 1) * clamp(v('chance', 25), 0, 100) / 100; break;
      case 'CHORD': n *= 3; break;
      case 'HARMONY': n *= 1 + clamp(v('chance', 100), 0, 100) / 100; break;
      case 'EUCLID': case 'ACID': case 'THEME': case 'PROGRESSION': case 'GROOVE': n += 1; break;
      default: break;
    }
  }
  return Math.min(8, Math.max(1, Math.ceil(n - 1e-9)));
};
// the slots a song's sections ask for at once, at their busiest: [{ si, slots }], and the peak
B.budget = song => {
  const secs = song.sections || [], scenes = song.scenes || [], bpm = song.bpm || 120, msStep = 60000 / bpm / 4;
  const progNow = (song.tracks || []).map(() => 0), out = /** @type {BandBudget['sections']} */ ([]);
  secs.forEach((x, si) => {
    (x.pc || []).forEach((v, t) => { if (v >= 0 && t < progNow.length) progNow[t] = v; });
    const sc = scenes.find(q => q.id === x.scene); let slots = 0;
    (song.tracks || []).forEach((tr, t) => {
      const p = sc && sc.pats ? sc.pats[t] : -1, pat = p >= 0 ? (tr.patterns || [])[p] : null;
      if (!pat || !(pat.notes || []).length) return;
      const snd = soundOf(tr, progNow[t]);
      if (tr.mode === 3) { const pads = new Set(pat.notes.map(n => S88.padOf ? S88.padOf(tr, n.n) : ((n.n % 8) + 8) % 8)); pads.forEach(k => { slots += B.patchCost((snd.kit || [])[k]); }); return; }
      const tail = releaseMs(snd.patch) / msStep, len = pat.len || 16; let most = 0;
      for (let st = 0; st < len; ++st) {
        let n = 0;
        for (const q of pat.notes) { const a = q.s, b = q.s + (q.l || 1) + tail; if ((st >= a && st < b) || (st + len >= a && st + len < b)) ++n; }
        most = Math.max(most, n);
      }
      const layers = B.opLayers(snd.patch, tr.mode), lifted = new Set(layers.map(l => l.op)), own = Math.min(tr.mode === 1 ? 2 : 8, most);
      const voices = snd.patch?.ops;
      if (!voices || !layers.length) { slots += B.patchCost(snd.patch) * own; return; } // (a MONO track: its note, and the one fading as the next starts)
      // MANGLE chains: the track's own operators for its notes, each layer's operator for the layer's notes
      slots += B.patchCost({ ops: voices.filter((o, k) => !lifted.has(k)) }) * own;   // (a patch: it has layers)
      layers.forEach(l => { const o = voices[l.op]; slots += B.patchCost({ ops: [o] }) * B.layerNotes(o.mangles, Math.min(8, most), ((o.env && o.env.r) || 0) / msStep); });
    });
    out.push({ si, slots });
  });
  return { sections: out, peak: out.reduce((a, x) => Math.max(a, x.slots), 0) };
};
// thin the dearest sounds until the busiest section fits the pool; what was thinned goes into song.band.budget
B.fitBudget = (song, pool) => {
  pool = pool || B.POOL;
  let b = B.budget(song); const thinned = [];
  for (let guard = 0; guard < 64 && b.peak > pool; ++guard) {
    let best = /** @type {{ o: Operator, save: number, t: number, name: string, k: number } | null} */ (null); // the dearest operator anywhere the busiest section plays
    (song.tracks || []).forEach((tr, t) => [tr.patch].concat(tr.kit || [], ...(tr.sounds || []).map(g => [g.patch].concat(g.kit || []))).forEach(p => (p && p.ops || []).forEach((o, k) => {
      if (!o || !B.OP_COST[o.type]) return;
      const voice = o.type === 'VOICE', n = voice ? o.choir || 1 : B.unisonOf(o), own = voice ? n : o.unison || 1;   // (the voices it sounds, and what halving takes)
      if (n <= 1 || own <= 1) return;
      const save = B.opCost(o) * (n - (voice ? Math.ceil(n / 2) : B.unisonOf(Object.assign({}, o, { unison: Math.ceil(own / 2) }))));
      if (!best || save > best.save) best = { o, save, t, name: tr.name, k };
    })));
    if (!best) break;
    if (best.o.type === 'VOICE') best.o.choir = Math.ceil(best.o.choir / 2); else best.o.unison = Math.ceil(best.o.unison / 2);
    thinned.push(best.name + ' ' + 'ABCD'[best.k] + ' ' + best.o.type);
    b = B.budget(song);
  }
  if (thinned.length || b.peak > pool) song.band = Object.assign({}, song.band || {}, { budget: { peak: b.peak, pool, thinned } });
  return song;
};
// B.smartMix(song): set by whoever has the engine's SMART MIX (s88-smartmix); BUILD and a path call it last
B.smartMix = B.smartMix || null;

// the band's source kept with the song, so a member can be added later
// THE LIFT: now and then a pop song's last chorus goes up a step (or a half step) and stays there to the end
/** @param {BandGx} gx @param {BandForm} form @param {number} seed @returns {BandLift | null} */
function liftOf(gx, form, seed) {
  const r = rng(hash(seed, 4, 31)), pk = form.secs[form.peak], up = gx.g ? Number(gx.g.lift) | 0 : 0;
  if (up < 0) return null;                              // (the genre's KEY CHANGE: NONE; UP 1, 2 or 3 at the peak, always)
  if (up > 0) return pk && form.peak > 0 ? { bar: pk.start, by: clamp(up, 1, 3) } : null;
  if (gx.g.practice === 'DRONE' || stationary(gx) || gx.plan !== 'SONG' || gx.flags.has('SQUARE') || !pk || pk.role !== 'CHORUS' || !coin(r, 40)) return null;
  return { bar: pk.start, by: coin(r, 70) ? 2 : 1 };
}
/** @param {BandNote[][][]} bars @param {BandLift} lift @param {number[]} members @param {(m: number) => number[]} rangeOf */
function applyLift(bars, lift, members, rangeOf) {
  for (const m of members) for (let b = lift.bar; b < bars[m].length; ++b) if (bars[m][b]) { bars[m][b].forEach(x => x.n += lift.by); foldBar(bars[m][b], rangeOf(m)); }
}
/** @param {BandSong} song @param {BandSongCtx} K @param {BandForm} form @param {BandHarm[]} H @param {BandRecord} [extra] @returns {asserts song is BandBuiltSong} */
function keepBand(song, K, form, H, extra) {
  song.band = Object.assign({ meter: K.meter, key: K.key, bars: form.total,
    form: form.secs.map(s => ({ role: s.role, start: s.start, bars: s.bars, nth: s.nth, solo: s.solo, level: s.level, stop: s.stop || null, fill: !!s.fill, bend: s.bend || null, genre: s.gx.name, cyc: s.cyc, vars: s.vars ? (s.vars[3] ? s.vars.slice() : s.vars.slice(0, 3)) : [0, 0, 0], ...(s.label && !s.gx.chant ? { label: s.label } : {}), ...(s.with ? { with: s.with } : {}), ...(s.own ? { own: clone(s.own) } : {}), ...(s.inner ? { inner: s.inner } : {}), ...(s.gx.pt ? { pt: s.gx.pt.slice() } : {}) })),   // (the drums' only when they vary; pt: the named parts a section plays, where not the first)
    harm: H.map(h => /** @type {BandKept['harm'][number]} */ (h.a || h.a2 ? [h.r, h.r2, h.lean ? 1 : 0, h.a || 0, h.a2 || 0] : [h.r, h.r2, h.lean ? 1 : 0])),
    chords: H.map(h => h.pc.join('.') + (h.split ? '|' + h.pc2.join('.') : '')) }, song.band || {}, extra || {});
}
/** @param {BandGenre} g @returns {BandFx[]} */
function fxFor(g) {
  const n = kindName(g);
  const amb = /AMBIENT|DRONE|NEW AGE|DREAM|SHOEGAZE|CHORALE|GREGORIAN|ORGANUM|HYMN|REQUIEM|ANTIPHON|PLAINSONG/.test(n);
  const dub = g.plan === 'DUB' || /\bDUB\b|\bREGGAE\b|ROCKSTEADY|LOVERS/.test(n);
  const dance = g.plan === 'DANCE' || /HOUSE|TECHNO|TRANCE|RAVE|EURODANCE|GARAGE|ELECTRO|IDM|BREAKBEAT|BIG BEAT|DRUM\+BASS|JUNGLE/.test(n);
  const rock = /ROCK|PUNK|METAL|GRUNGE|KRAUT|SURF|ROCKABILLY/.test(n);
  const jazz = /JAZZ|SWING|BEBOP|BOSSA|BLUES|EXOTICA/.test(n);
  if (amb) return [{type: "VERBLAB",p: [64.168734,74.4,35,100,18.181818,50,32,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,88.37209,16,95,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 85,name: "Hall"}, {type: "DELAYLAB",p: [76.416042,55,61,0,100,33,0,0,0,100,50,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,ret: 45,name: "Tape echo"},
    {type: "VERBLAB",p: [70,70,0,50,36.363636,50,35,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,100,8,60,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,gain: -3,ret: 40,name: "Shimmer"}];
  if (dub) return [{type: "VERBLAB",p: [42.464848,14,5,100,9.090909,50,20,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,93.02326,8,80,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 70,name: "Plate"},                  // short and bright: a spring
    {type: "DELAYLAB",p: [59.749375,72,61,0,100,33,0,0,0,100,50,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,ret: 80,name: "Tape echo"}, {type: "MODLAB",p: [57.679282,60,50,50,100,0,50,50,50,33.333333,0,49,60,65,50,45,0,0,75,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,37.5],mix: 100,gain: 10.021,ret: 35,name: "Phaser"}];
  if (dance) return [{type: "VERBLAB",p: [45.747143,14,12.5,100,9.090909,50,32,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,93.02326,8,80,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 60,name: "Plate"}, {type: "DELAYLAB",p: [59.749375,40.5,85,0,0,67,0,0,0,100,12.5,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: -0.4,ret: 55,name: "Ping-pong"},
    {type: "MODLAB",p: [59.421725,55,50,50,100,0,50,50,50,25,0,20,24,62.5,33,45,0,0,48,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,25],mix: 100,gain: 10.021,ret: 30,name: "Flanger"}];
  if (rock) return [{type: "VERBLAB",p: [24.239047,42.105263,4.5,100,0,50,34,0,71.428571,11,64,42,47,85,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,70,0,70,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,gain: -0.5,ret: 65,name: "Room"}, {type: "DELAYLAB",p: [50,30,86,0,0,0,0,0,0,100,50,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: -0.4,ret: 35,name: "Echo"},
    {type: "FUZZLAB",p: [54.12404,51.25,50,50,0,39,50,50,60,3.571429,0,0,50,100,100,44.61611,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0],mix: 100,gain: 3.258,ret: 20,name: "Drive"}];
  if (jazz) return [{type: "VERBLAB",p: [21.402633,35.087719,5,100,0,50,28,0,71.428571,11,64,42,47,85,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,70,0,60,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,gain: -3,ret: 55,name: "Room"}, {type: "VERBLAB",p: [49.79856,14,10,100,9.090909,50,34,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,93.02326,8,70,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 40,name: "Plate"},
    {type: "MODLAB",p: [55.698043,26,85,50,100,0,50,50,50,8.333333,0,24,52,50,67,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 14.358,ret: 25,name: "Ensemble"}];
  return [{type: "VERBLAB",p: [48.542297,14,10,100,9.090909,50,34,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,93.02326,8,70,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 80,name: "Plate"}, {type: "DELAYLAB",p: [59.749375,36,85,0,0,67,0,0,0,100,15,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: -0.4,ret: 70,name: "Ping-pong"},
    {type: "MODLAB",p: [57.679282,26,85,50,100,0,50,50,50,8.333333,0,24,52,50,67,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 14.358,ret: 60,name: "Ensemble"}];
}

// ======================================================================= plainchant
// The chant genres are not a band playing themes: a cantor intones, the schola answers (the antiphon), the cantor sings
// the psalm verses on the mode's reciting tone, the antiphon comes back between them, a doxology, and an Amen that
// comes home to the final. Each line follows the shape of the genre's own lead line. Rites that go another way have a
// plan of their own (its script's chant.plan and chant.words). Free rhythm on the grid: a syllable a neume, longer on the stressed vowels (two to four notes:
// pes, clivis, torculus, porrectus), a melisma on an Alleluia's last vowel (the jubilus), each line falling to the final.
// The voices are men's (the final between D3 and A3). ORGANUM adds the vox organalis a fourth below (a fifth where the
// fourth would leave the mode), meeting the chant in unison at the start and the end of each line; the Byzantine and
// Ethiopian kinds hold an ison (a drone on the final) under the singing. A word a note in the lyric: each note of a
// melisma sings its syllable's vowel again.
const CHANT_TEXTS = [
  { ant: ['Kyrie eleison', 'Christe eleison', 'Kyrie eleison'], ps: ['Dixit Dominus Domino meo | sede a dextris meis', 'Donec ponam inimicos tuos | scabellum pedum tuorum', 'Gloria Patri et Filio | et Spiritui Sancto'] },
  { ant: ['Agnus Dei qui tollis peccata mundi', 'miserere nobis', 'dona nobis pacem'], ps: ['Laudate Dominum omnes gentes | laudate eum omnes populi', 'Quoniam confirmata est super nos | misericordia eius', 'Gloria Patri et Filio | et Spiritui Sancto'] },
  { ant: ['Alleluia', 'Alleluia', 'Alleluia'], ps: ['Dies sanctificatus illuxit nobis | venite gentes et adorate Dominum', 'Quia hodie descendit lux magna | super terram', 'Gloria Patri et Filio | et Spiritui Sancto'], jubilus: true },
  { ant: ['Salve Regina mater misericordiae', 'vita dulcedo et spes nostra salve', 'O clemens o pia o dulcis Virgo Maria'], ps: ['Ad te clamamus exsules filii Hevae | ad te suspiramus gementes et flentes', 'Eia ergo advocata nostra | illos tuos misericordes oculos ad nos converte', 'Gloria Patri et Filio | et Spiritui Sancto'] },
];
B.CHANT_TEXTS = CHANT_TEXTS;
// Latin into syllables: vowel nuclei (ae oe au ei one), a consonant between two vowels goes with the second, of two the
// second (a stop with l or r, ch ph th qu together); the stress on the penult when it is long (a diphthong, or two
// consonants after), else on the antepenult; of two syllables, the first
/** @param {string} word @returns {BandSyllable[]} */
function latin(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, ''), V = 'aeiouy', parts = /** @type {{ v?: string, c?: string }[]} */ ([]);
  /** @param {number} i */
  const isV = i => V.includes(w[i]) && !(w[i] === 'u' && w[i - 1] === 'q');
  for (let i = 0; i < w.length;) {
    if (isV(i)) { const n = ['ae', 'oe', 'au', 'ei'].includes(w.slice(i, i + 2)) ? 2 : 1; parts.push({ v: w.slice(i, i + n) }); i += n; }
    else { let j = i; while (j < w.length && !isV(j)) j++; parts.push({ c: w.slice(i, j) }); i = j; }
  }
  const syl = /** @type {BandSyllable[]} */ ([]); let onset = '';
  parts.forEach((p, k) => {   // (a part not a vowel is consonants: p.c)
    if (p.v) { syl.push({ t: onset + p.v, v: p.v[0], long: p.v.length > 1 }); onset = ''; return; }
    if (!syl.length) { onset = /** @type {string} */ (p.c); return; }
    if (!parts[k + 1]) { syl[syl.length - 1].t += p.c; return; }
    let keep = /** @type {string} */ (p.c).length - 1;
    if (/** @type {string} */ (p.c).length >= 2 && /^([bcdfgpt][lr]|ch|ph|th|qu)$/.test(/** @type {string} */ (p.c).slice(-2))) keep = /** @type {string} */ (p.c).length - 2;
    if (/** @type {string} */ (p.c).length >= 2) syl[syl.length - 1].long = true;
    syl[syl.length - 1].t += /** @type {string} */ (p.c).slice(0, Math.max(0, keep)); onset = /** @type {string} */ (p.c).slice(Math.max(0, keep));
  });
  const n = syl.length, st = n <= 2 ? 0 : (syl[n - 2].long ? n - 2 : n - 3);
  syl.forEach((x, i) => { x.stress = i === st && n > 1; });
  if (n) syl[n - 1].end = true;
  return syl;
}
B.latin = latin;
/** @param {BandSongCtx} K @param {BandGx} gx @param {number} seed */
function chantCompose(K, gx, seed) {
  const BN = K.BN, r = rng(hash(seed, 77)), text = CHANT_TEXTS[seed % CHANT_TEXTS.length], kind = B.chantKind(gx.g), W = chantOf(gx.g);
  // the genre's own lead line, for the shape of each line sung: [where in the line, the degree]
  const shape = [...(gx.texts[3] || '')].flatMap((c, i, a) => /[1-9]/.test(c) ? [[i / a.length, +c - 1]] : /[a-i]/.test(c) ? [[i / a.length, 96 - c.charCodeAt(0)]] : []);
  const m7 = gx.mode, tdeg = gx.modeName === 'PHR' ? 5 : 4;
  let F = 50 + mod(K.key - 50, 12); if (F > 57) F -= 12; if (F < 50) F += 12; if (/SOPRANO/i.test(B.soundFor(gx.g, 3))) F += 12;   // the final: D3..A3, men's voices, or an octave up
  /** @param {number} d */
  const pitch = d => { const o = Math.floor(d / 7); return F + 12 * o + m7[d - 7 * o]; };
  /** @param {string} line */
  const syls = line => line.split(/\s+/).filter(Boolean).flatMap(latin);
  /** @param {string} line @param {boolean | undefined} [jubilus] @param {{ plain?: boolean, up?: number, turn?: number }} [o] plain: a note a syllable; up: how much higher; turn: how often a note breaks into a turn @returns {BandChantNote[]} */
  function neumatic(line, jubilus, o = {}) {                  // an antiphon line as neumes: [{ d, l, tok, stress }]
    const S = syls(line), n = S.length, out = /** @type {BandChantNote[]} */ ([]); let prev = 0;
    const peak = tdeg + (r() < 0.5 ? 0 : 1), up = o.up || 0, top = Math.min(6, Math.max(tdeg, ...shape.map(x => x[1])) + up);
    const goal = (/** @type {number} */ f) => { let d = peak * Math.sin(Math.PI * Math.min(1, f * 1.15)); if (shape.length) { d = shape[0][1]; for (const [at, x] of shape) if (at <= f) d = x; } return d + up; };
    S.forEach((x, i) => {
      const last = i === n - 1, f = n < 2 ? 1 : i / (n - 1);
      let t = last ? 0 : Math.round(goal(f) + (r() < 0.3 ? (r() < 0.5 ? -1 : 1) : 0));
      t = i ? clamp(clamp(t, prev - 2, prev + 2), -2, top) : clamp(t, -2, top);   // (the line stays under its own top but for its neumes)
      /** @type {{ d: number, l: number }[]} */
      let notes;
      if (o.plain) notes = [{ d: last && !up ? 0 : t, l: last ? 6 : 2 }];
      else if (o.turn && !last && r() < o.turn) notes = [{ d: t, l: 1 }, { d: t + 1, l: 1 }, { d: t, l: 1 }, { d: t - 1, l: 1 }, { d: t, l: x.stress ? 4 : 2 }];
      else if (last && jubilus) {                         // the jubilus: a long melisma up round the tenor and home
        notes = []; let d = prev; const len = 8 + Math.floor(r() * 7);
        for (let k = 0; k < len; ++k) { const goal = k < len / 2 ? tdeg : 0; d = clamp(d + (d < goal ? 1 : d > goal ? -1 : (r() < 0.5 ? -1 : 1)), -1, tdeg + 1); notes.push({ d, l: k % 3 === 2 ? 2 : 1 }); }
        notes.push({ d: 1, l: 1 }, { d: 0, l: 6 });
      } else if (last) notes = prev > 1 ? [{ d: 1, l: 2 }, { d: 0, l: 6 }] : prev < 0 ? [{ d: -1, l: 2 }, { d: 0, l: 6 }] : [{ d: 0, l: 6 }];
      else if (x.stress) {                            // a neume on the accent: pes, torculus, clivis, porrectus, scandicus
        const shape = [[0, 1], [0, 1, 0], [1, 0], [1, 0, 1], [-1, 0, 1]][Math.floor(r() * 5)];
        notes = shape.map((o, k) => ({ d: t + o, l: k === 0 || k === shape.length - 1 ? 2 : 1 }));
      } else notes = r() < 0.15 ? [{ d: t, l: 1 }, { d: t + (t > prev ? -1 : 1), l: 1 }] : [{ d: t, l: x.end ? 3 : 2 }];
      notes.forEach((nt, k) => out.push({ d: nt.d, l: nt.l, tok: k ? x.v : x.t, stress: x.stress && !k }));
      prev = notes[notes.length - 1].d;
    });
    return out;
  }
  /** @param {string} verse @returns {BandChantNote[]} */
  function psalm(verse) {                             // the psalm tone: initium, recitation, mediant (a pause), recitation, termination
    const [a, b] = verse.split('|').map(h => syls(h.trim())), out = /** @type {BandChantNote[]} */ ([]);
    /** @param {BandSyllable} x @param {number} d @param {number} l @param {number} [k] */
    const put = (x, d, l, k) => out.push({ d, l, tok: k ? x.v : x.t, stress: x.stress && !k });
    a.forEach((x, i) => {
      if (i === 0) put(x, tdeg - 2, 2); else if (i === 1) { put(x, tdeg - 1, 1); put(x, tdeg, 1, 1); }
      else if (i === a.length - 1) put(x, tdeg, 4);
      else if (i === a.length - 2 && x.stress) put(x, tdeg + 1, 2);
      else put(x, tdeg, 2);
    });
    out[out.length - 1].pause = 2;
    b.forEach((x, i) => {
      const fromEnd = b.length - 1 - i;
      if (fromEnd >= 4) put(x, tdeg, 2);
      else if (fromEnd === 0) put(x, 0, 6);
      else if (x.stress) { put(x, fromEnd, 2); put(x, fromEnd - 1, 1, 1); }
      else put(x, Math.min(tdeg, fromEnd), 2);
    });
    return out;
  }
  const amen = [{ d: 2, l: 2, tok: 'a' }, { d: 3, l: 1, tok: 'a' }, { d: 2, l: 1, tok: 'a' }, { d: 1, l: 2, tok: 'a' }, { d: 1, l: 2, tok: 'men' }, { d: 0, l: 8, tok: 'en' }];
  const ant0 = neumatic(text.ant[0], text.jubilus);
  /** @type {[BandChantRole, number, BandChantNote[]][]} */
  let plan = [['INTONATION', 3, ant0], ['ANTIPHON', 2, ant0], ['PSALM', 3, psalm(text.ps[0])], ['ANTIPHON', 2, neumatic(text.ant[1], text.jubilus)],
    ['PSALM', 3, psalm(text.ps[1])], ['ANTIPHON', 2, neumatic(text.ant[2], text.jubilus)], ['DOXOLOGY', 3, psalm(text.ps[2])], ['AMEN', 2, amen]];
  const lines = W?.lines || [];
  if (W?.way === 'frame') { const b = neumatic(text.ant[1]), frame = [...ant0, ...b];   // the tune, a psalm by half choirs, the same tune again
    plan = [['ANTIPHON', 2, frame], ['PSALM', 3, psalm(text.ps[0])], ['PSALM', 2, psalm(text.ps[1])], ['ANTIPHON', 2, frame], ['DOXOLOGY', 3, psalm(text.ps[2])], ['ANTIPHON', 2, frame], ['AMEN', 2, amen]]; }
  if (W?.way === 'couplets') plan = [...lines.flatMap((x, i) => { const l = neumatic(x, false, { plain: true, up: [0, 0, 2, 3, 0][i] }); return /** @type {typeof plan} */ ([['PSALM', 3, l], ['PSALM', 2, l]]); }), ['AMEN', 2, amen]];   // every line twice, by each side
  if (W?.way === 'verses') plan = [...lines.map((x, i) => /** @type {(typeof plan)[0]} */ (['PSALM', i % 2 ? 2 : 3, neumatic(x, false, { turn: 0.25 })])), ['AMEN', 2, amen]];
  if (W?.way === 'grows') { const l = lines.flatMap(x => neumatic(x)); plan = [['INTONATION', 3, l], ['ANTIPHON', 2, l], ['ANTIPHON', 2, l], ['ANTIPHON', 2, l], ['AMEN', 2, amen]]; }   // one chant again and again
  if (W?.way === 'solo') plan = lines.map((x, i) => /** @type {(typeof plan)[0]} */ ([i === lines.length - 1 ? 'AMEN' : 'PSALM', 3, neumatic(x, i % 2 === 1, { turn: 0.4 }).map((n, k, a) => k === a.length - 1 ? { ...n, d: i % 2 ? 0 : 2, l: 8, pause: 4 } : n)]));   // rests on the third, then home
  if (W?.way === 'organum') plan = [['INTONATION', 3, ant0], ['ANTIPHON', 2, neumatic(text.ant[0])], ['PSALM', 3, neumatic(text.ant[1], false, { plain: true })], ['ANTIPHON', 2, neumatic(text.ant[1])], ['PSALM', 3, neumatic(text.ant[2], false, { plain: true }).slice(-9)], ['AMEN', 2, amen]];
  const secs = /** @type {BandSection[]} */ ([]), bars = /** @type {BandNote[][][]} */ ([[], [], [], []]), words = /** @type {string[][]} */ ([]), toks = /** @type {string[][]} */ ([[], [], [], []]), cnt = /** @type {Record<string, number>} */ ({});
  let bar = 0;
  const drums = !gx.flags.has('NOKIT');
  plan.forEach(([role, who, line], pass) => {
    let st = 0;
    const florid = W?.way === 'organum' && role === 'PSALM', chant = line;   // the chant held a bar to a note, and a quick voice over it in long and short
    if (florid) { let d = 4; line = chant.flatMap((x, i) => { const out = /** @type {BandChantNote[]} */ ([]), end = i === chant.length - 1;
      for (let at = 0; at < BN; at += 3) { const to = Math.min(6, x.d + (r() < 0.5 ? 4 : 5)), close = at + 3 >= BN; d = close && end ? x.d + 4 : d + clamp(to - d, -1, 1) || d + 1; out.push(close ? { d, l: 3, tok: x.tok.slice(-1) } : { d, l: 2, tok: at ? x.tok.slice(-1) : x.tok }); if (!close) out.push({ d: d + (r() < 0.6 ? 1 : -1), l: 1, tok: x.tok.slice(-1) }); }
      return out; }); }
    const notes = line.map(x => { const n = /** @type {{ s: number, n: number, l: number, v: number, tok: string, pause?: number }} */ ({ s: st, n: pitch(x.d), l: x.l, v: 78 + (x.stress ? 10 : 0) + (who === 2 ? 6 : 0), tok: x.tok, pause: x.pause }); st += x.l + (x.pause || 0); return n; });
    // legato: on a MONO track a note that overlaps the next sings straight on into it (the next syllable, or the
    // melisma's vowel again) without a new attack; a line breathes only at its pauses and its end
    notes.forEach((x, i) => { if (i + 1 < notes.length && !x.pause) x.l += 1; delete x.pause; });
    // a section fills whole blocks of the transport (four bars in 6/8): its last note is held to the end of them
    const own = Math.max(1, Math.ceil(st / BN)), block = B.pulse(K.meter).block, nb = Math.ceil(own / block) * block;
    if (nb > own && notes.length) { const x = notes[notes.length - 1]; x.l = own * BN - x.s + 1; for (let k = own; k < nb; ++k) notes.push({ s: k * BN, n: x.n, l: BN + (k + 1 < nb ? 1 : 0), v: x.v - 6, tok: x.tok.slice(-1) }); }
    cnt[role] = (cnt[role] || 0) + 1;
    secs.push({ role, bars: nb, start: bar, nth: cnt[role] - 1, gx, cyc: 0, level: role === 'AMEN' ? 90 : who === 2 ? 75 : 60, fill: false, stop: null,
      label: role + (role === 'PSALM' || role === 'ANTIPHON' ? ' ' + cnt[role] : '') });
    /** @param {number} m @param {{ s: number, n: number, l: number, v: number, tok: string }[]} ns */
    const lay = (m, ns) => ns.forEach(x => { const b = bar + Math.floor(x.s / BN); (bars[m][b] = bars[m][b] || []).push({ s: x.s % BN, n: x.n, l: x.l, v: clamp(x.v, 1, 126), tok: x.tok }); toks[m].push(x.tok); });
    const sing = role === 'AMEN' ? [2, 3] : [who];
    sing.forEach(m => lay(m, notes.map(x => Object.assign({}, x, { v: x.v - (m === 3 && sing.length > 1 ? 8 : 0) }))));
    if (florid) lay(1, chant.map((x, i) => ({ s: i * BN, n: pitch(x.d), l: BN, v: 74, tok: x.tok })).concat(Array.from({ length: Math.max(0, nb - chant.length) }, (_, i) => ({ s: (chant.length + i) * BN, n: pitch(chant[chant.length - 1].d), l: BN, v: 70, tok: chant[chant.length - 1].tok.slice(-1) }))));
    else if (kind === 'organum' && W?.way !== 'organum' && role !== 'INTONATION') {   // the vox organalis: a fourth below, then it stops on a note while the chant comes down to it
      let last = /** @type {number | null} */ (null); const inMode = /** @param {number} p */ p => m7.includes(mod(p - K.key, 12));
      lay(1, notes.map((x, i) => {
        const p = i === 0 || i === notes.length - 1 ? x.n : last != null && i > notes.length * 0.55 && last <= x.n && x.n - last < 8 ? last : inMode(x.n - 5) ? x.n - 5 : inMode(x.n - 7) ? x.n - 7 : last == null ? x.n - 5 : last;
        last = p; return Object.assign({}, x, { n: p, v: x.v - 10 });
      }));
    }
    if (kind === 'ison') for (let k = role === 'INTONATION' ? 1 : 0; k < nb; ++k) lay(1, [{ s: k * BN, n: F - 12, l: BN, v: 64, tok: 'ah' }]);
    if (drums && (W?.way !== 'grows' || pass > 1)) for (let k = 0; k < nb; ++k) [...LANES].forEach((lane, n) => [...(gx.g.drums?.[lane] || '')].forEach((c, s) => {   // (the genre's drums, once the voices have sung it alone)
      if (c === '.' || r() * 100 >= (gx.g.chance?.[lane]?.[s] ?? 100)) return; (bars[0][bar + k] = bars[0][bar + k] || []).push({ s, n, l: 1, v: (c === 'X' ? 100 : 82) - (role === 'AMEN' ? 20 : 0) }); }));
    for (let k = 0; k < nb; ++k) words[bar + k] = [drums && (W?.way !== 'grows' || pass > 1) ? 'GROOVE' : '', kind === 'organum' && role !== 'INTONATION' ? 'ORGANUM' : kind === 'ison' ? 'ISON' : '',
      role === 'AMEN' ? 'AMEN' : who === 2 ? 'ANTIPHON' : '', role === 'AMEN' ? 'AMEN' : role === 'INTONATION' ? 'INTONES' : who === 3 ? 'TONE' : ''];
    bar += nb;
  });
  for (let m = 0; m < 4; ++m) for (let b = 0; b < bar; ++b) bars[m][b] = bars[m][b] || [];
  const pc = [m7[0], m7[4]];
  const H = Array.from({ length: bar }, () => ({ r: 0, r2: 0, lean: false, split: false, pc, pc2: pc, rn: 0, pcn: pc, mode: m7 }));
  return { form: { secs, total: bar, peak: secs.length - 1 }, H, res: { bars, words }, lyrics: toks.map(t => t.join(' ')), text };
}

// ======================================================================= build, addMember
// a whole new song for the genre: its band (exactly), their sounds, mix and effects, its tempo, key and mode, the
// scenes, sections and chord sequences. Nothing of `song` is kept (the sample library is not the song's).
// the tempo of a song: the genre's, or one in its range (bpmLo..bpmHi) by the seed
B.bpmOf = (g, seed) => { const lo = Number(g.bpmLo) | 0, hi = Number(g.bpmHi) | 0; return lo >= 20 && hi > lo ? lo + hash(seed >>> 0, 9, 31) % (hi - lo + 1) : g.bpm; };
// a song's form for the genre at the seed, without its notes (GENRE DESIGN's SONG shows it): each section's role,
// bars, and the variation each theme plays (0 the theme)
B.formOf = (g0, seed, rules, curve) => {
  let g = typeof g0 === 'string' ? B.genre(g0) : g0 ? deepen(Object.assign(clone(g0), B.isFactoryGenre(g0.name) && !g0.own ? {} : { own: 1 })) : null; if (!g) return null;   // (as B.build will have it: one not the factory's, yours)
  const sd = (seed == null ? 1 : seed) >>> 0; g = B.rollGenre(g, sd);
  const K = songCtx(g.meter, g.key), gx = genreCtx(g, null, K.BN);
  if (gx.chant) return null;
  if(typeof curve==='string' && CURVES.includes(curve))g.curve=curve;
  gx.rules = rules || null;
  const form = shapeForm(sectionsOf(gx, sd, undefined), sd, g.meter !== '44'), lift = liftOf(gx, form, sd);
  setSectionLevels(form,curve ?? g.contour);
  return { bpm: B.bpmOf(g, sd), total: form.total, lift, secs: form.secs.map(s => ({ role: s.role, start: s.start, bars: s.bars, level: s.level, roots: s.roots, parts: s.parts, gi: s.gi, prog: s.cyc, pt: s.gx.pt ? s.gx.pt.slice() : [0, 0, 0, 0], vars: s.vars ? (s.vars[3] ? s.vars.slice() : s.vars.slice(0, 3)) : [0, 0, 0], ...(s.label && !s.gx.chant ? { label: s.label } : {}), ...(s.with ? { with: s.with } : {}), vb: s.vb ? s.vb.map(l => l.slice()) : null })) };
};
// the instrument two written hands play into: a track after them, with the sound and no notes
/** @param {BandSong} song */
function pianoUnder(song) { const its = clone(song.tracks[0]); delete its.playsInto; newTrack(song, { ...its, name: 'PIANO', patterns: its.patterns.slice(0, 1).map(p => ({ ...p, notes: [] })) }); }
// a printed score as it opens: a piano's as two hands on one piano, anything else (a fiddle, one hand alone) on a track
/** @param {Parameters<typeof B.playStudy>[0]} study @param {number} seed @param {number} [staff] */
B.openStudy = (study, seed, staff) => {
  const song = B.playStudy(study, seed, staff); if (staff != null || !PIANO.test(study.instrument)) return song;
  const [left, right] = [1, 0].map(h => B.playStudy(study, seed, h).tracks[0]); song.tracks = [];
  [left, right].forEach((tr, h) => song.tracks.push({ ...tr, name: h ? 'RIGHT HAND' : 'LEFT HAND', midiCh: h + 1, playsInto: 2 })); pianoUnder(song);
  song.tracks[2].sends = [song.tracks[2].sends[2] || 0];
  song.scenes.forEach(sc => { sc.pats = [sc.pats[0], sc.pats[0], -1]; }); if (song.band) song.band.members = [-1, 0, -1, 1];
  return song;
};
// One instrument, even when two hands play. Repeated sections reference
// the same editable scene. A seed changes the reading of a printed score.
B.playStudy = (study, seed, staff) => {
  const sound = study.instrument, patch = named(PRESETS.patches, sound);
  if (!patch) throw Error('Missing ' + sound);
  const song = B.initSong(0), pulse = B.pulse(study.meter), names = Object.keys(study.parts);
  const take = rng(hash(seed, study.year)), touch = rng(hash(seed, study.key));
  song.name = study.name;
  song.key = study.key;
  song.scale = SCALE_NAME[study.mode];
  song.bpm = study.bpm + (seed === 1 ? 0 : Math.round(take() * 12 - 6));
  const room = Math.max(0, Math.min(100, (study.room ?? 24) + (seed === 1 ? 0 : Math.round(take() * 14 - 7))));
  const contrast = 0.85 + take() * 0.35;
  const patterns = names.map(name => {
    const part = study.parts[name];
    // Phrase-level touch travels with the line. A chord shares one
    // gesture and isolating a staff never changes the other's dynamics.
    const lead = study.melody?.[name] ?? 0, pickup = study.pickup || 0;
    const shape = Array.from({ length: part.bars }, () => touch() * 5 - 2.5);
    const notes = part.notes.filter(e => staff == null || e[3] === staff).map(([at, n, l, hand, accent]) => {
      const s = Math.ceil(at - 0.5), o = Math.round((at - s) * 10000) / 100;
      const phase = (at + pulse.steps - pickup) % pulse.steps;
      const bar = Math.max(0, Math.floor((at - pickup) / pulse.steps));
      const beat = pulse.starts.indexOf(phase);
      const weight = accent ? 10 : at < pickup ? -7 : beat < 0 ? -4 : study.accents[beat];
      const marking = part.dynamics?.[bar] ?? 83;
      const v = Math.round(80 + (marking - 80 + weight) * contrast + shape[bar] - (hand === lead ? 0 : 8));
      return { s, n, l, v: Math.max(1, Math.min(127, v)), p: 100, c: 0, r: 1, o };
    });
    return { name, len: part.bars * pulse.steps, notes, mangles: [], lanes: [] };
  });
  newTrack(song, { name: sound, mode: 0, sound, patch: clone(patch.patch), level: 74, sends: [0, 0, room], follow: 'OFF', patterns });
  song.scenes = names.map((name, i) => ({ name, id: 's' + (i + 1), color: i % 2 ? 'SKY' : 'ORANGE', pats: [i] }));
  let bars = 0;
  const units = study.order.map(name => {
    const unit = { start: bars, bars: study.parts[name].bars, si: names.indexOf(name) };
    bars += unit.bars;
    return unit;
  });
  song.sections = units.map(u => ({ scene: song.scenes[u.si].id, bars: u.bars * pulse.transport / 16 }));
  const { title, author, edition, url, encoding, source } = study;
  song.band = { genre: study.name, seed, meter: study.meter, members: [-1, -1, -1, 0], bars, units, study: { title, author, edition, url, encoding, source, staff } };
  song.fx = [{ type: 'OFF', p: [0, 0, 0, 0] }, { type: 'OFF', p: [0, 0, 0, 0] }, {type: "VERBLAB",p: [50.399932,33.8,8,100,18.181818,50,30,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,88.37209,16,75,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100,ret: 62,name: "Hall"}];
  finishPatterns(song);
  balancePluck(song.tracks[0]?.patch, units.map(u => patterns[u.si]?.notes ?? []));
  B.chainFx(song);
  return buses88().buildReturns(song);
};
// Curve boundaries are shared with the visual and spoken previews.
const energyBases=/** @type {Record<string, string>} */ ({ELECTRONIC:'SYNTHWAVE',DANCE:'HOUSE',ROCK:'ROCK',JAZZ:'JAZZ',AMBIENT:'AMBIENT',WORLD:'WORLD FOLK'});
B.energyBase = profile => profile?.base && BY.has(profile.base) ? profile.base : energyBases[profile?.family || ''] || 'SYNTHWAVE';
B.studyDynamics = (study, genre, seed, profile, entries) => {
  const g=B.genre(profile ? B.energyBase(profile) : genre);
  if(!g) throw Error('no genre '+genre);
  const hasBass=Object.values(study.parts).some(p=>p.notes.some(n=>n[3]===1));
  /** @type {BandMember[]} */
  const voices=hasBass ? [3,1,2] : [3,2];
  const entry=.57+rng(hash(seed,study.year))()*.12;
  const threshold=clamp((entries?.keys??profile?.keys??entry*100)/100,0,1);
  const drumEntry=clamp((entries?.drums??profile?.drums??entry*100)/100,0,1);
  const transitions=clamp((profile?.transitions??50)/50,0,2);
  const kit=Object.keys(g.drums||{}).length && !g.flags?.includes('NOKIT') ? B.kitFor(g) : null;
  const drums=profile?.cast?.[0]?.kit || (kit && named(PRESETS.kits, kit));
  if(drums)voices.push(0);
  const sounds=voices.map(m=>profile?.cast?.[m]?.name || B.soundFor(g,m));
  return {base:g.name,voices,threshold,drumEntry,transitions,sounds,drums:!!drums};
};
B.studyTransition = (a,b,{threshold,drums,drumEntry,transitions},seed) => {
  const crosses = (/** @type {number} */ x) => (a<x)!==(b<x);
  const crossing = crosses(threshold) || (drums && crosses(drumEntry));
  const delta = Math.abs(b-a);
  if(transitions>0 && (delta>.16 || (crossing && delta>.04)))
    return {mode:b>a?'BUILD':'ECHO OUT',length:'1 BAR',mix:clamp(Math.round(transitions*(25+40*delta)),1,100),seed};
};
// Arrange a printed score from the bundled historical repertoire. Each visit
// gets a pattern of its own so a return can have a different orchestration.
B.arrangeStudy = (name, genre, seed, contour, profile, entries) => {
  if(profile)genre=B.energyBase(profile);
  const study = B.studies.find(s => s.name === name && s.year <= 1899);
  const g = B.genre(genre);
  if (!study || !g || !Array.isArray(contour) || !contour.length || !contour.every(Number.isFinite)) throw Error('Choose a score and genre');
  const gx = genreCtx(g, null, B.pulse(g.meter).steps);
  const song = B.playStudy(study, seed);
  const left = B.playStudy(study, seed, 1).tracks[0].patterns;
  const right = B.playStudy(study, seed, 0).tracks[0].patterns;
  const dynamics=B.studyDynamics(study,genre,seed,profile,entries);
  const {voices,threshold,drumEntry}=dynamics;
  const record = song.band, units = record?.units;
  if (!record || !units) throw Error('no record of '+study.name);
  const total = record.bars || 1;
  function energy(/** @type {number} */ bar) {
    const x = clamp(bar/total,0,1)*(contour.length-1), i = Math.floor(x);
    return clamp(contour[i]+((contour[i+1]??contour[i])-contour[i])*(x-i),0,1);
  }
  record.genre = genre;
  record.energy = contour.slice();
  if(profile) record.energyProfile=clone(profile);
  if(entries) record.energyEntries={keys:entries.keys,drums:entries.drums};
  record.members = /** @type {BandMember[]} */ ([0,1,2,3]).map(m=>voices.indexOf(m));
  song.bpm = clamp(Math.round(song.bpm*.55 + (g.bpm||song.bpm)*.45),30,240);
  if(profile?.bpm)song.bpm=clamp(Math.round(profile.bpm),55,200);
  song.swing = gx.feel?.swing ?? clamp(50+Math.round(gx.swing/4),50,75);
  song.swingDiv = gx.feel?.div || (gx.walk?8:16);
  song.fx = fxFor(g);
  const pulse = B.pulse(study.meter);
  const sustained = /AMBIENT|DREAM|CHORALE|STRINGS/.test(kindName(g));
  song.scenes = units.map((u,i)=>{
    const a = energy(u.start), b = energy(u.start+u.bars);
    const section = song.sections[i];
    section.scene = 's'+(i+1);
    const transition = i+1<units.length && B.studyTransition(a,b,dynamics,seed);
    if(transition)section.transition=transition;
    const part = study.order[i];
    u.si = i;
    return {id:section.scene,name:part,color:b>threshold?'ORANGE':'SKY',pats:voices.map(()=>i)};
  });
  const names = Object.keys(study.parts);
  for (const [t,m] of voices.entries()) {
    if(t) newTrack(song,{patch:clone(song.tracks[0].patch)});
    const tr = song.tracks[t];
    tr.patterns = units.map((u,i)=>{
      const partIndex=names.indexOf(study.order[i]);
      const base = (m===1?left:right)[partIndex];
      const pat = clone(base);
      if(m===0){
        // Orchestrate attacks already printed in the score. One strike per
        // onset per staff, regardless of the number of notes in a chord.
        pat.notes=[];
        for(const [staff,part] of [left[partIndex],right[partIndex]].entries()){
          const seen=new Set();
          for(const note of part.notes){
            const e=energy(u.start+note.s/pulse.steps);
            if(e<drumEntry || seen.has(note.s))continue;
            seen.add(note.s);
            const strong=pulse.starts.includes(note.s%pulse.steps);
            const pad=staff===0?0:strong?1:3;
            pat.notes.push({...note,n:pad,l:1,v:clamp(Math.round(note.v*Math.max(.25,e-.35)),1,95)});
          }
        }
        pat.notes.sort((a,b)=>a.s-b.s);
        return pat;
      }
      pat.notes = pat.notes.filter(note=>{
        const e = energy(u.start+note.s/pulse.steps);
        // Thin the printed bass at low energy. Bring the keys in as a
        // doubling of the printed treble, keeping its pitches and onsets.
        if(m===1 && e<.3 && note.s%pulse.steps!==0)return false;
        if(m===2 && e<threshold)return false;
        note.v = clamp(Math.round(note.v*(.56+e*.66)*(m===2 ? .64 : 1)),1,127);
        if(!sustained)note.l = Math.max(1,Math.round(note.l*(1-.32*e)));
        return true;
      });
      return pat;
    });
    dress(song,t,m,g,gx,{});
    const instrument=profile?.cast?.[m];
    if(instrument){
      if(m===0 && instrument.kit)tr.kit=clone(instrument.kit);
      if(m!==0 && instrument.patch)tr.patch=clone(instrument.patch);
      tr.sound=instrument.name;
      tr.name=instrument.name.slice(0,12);
    }
    tr.mode=m===0?3:0;
    tr.follow='OFF';
    tr.midiCh=t+1;
  }
  finishPatterns(song);
  B.chainFx(song);
  return buses88().buildReturns(song);
};

// the broad kind of band a genre has, by its production style: how hard the kit, the faders and the master are pushed
const BAND_KINDS = Object.fromEntries(Object.entries({
  AMBIENT_DREAM: 'ambient shoegaze post-rock chill', BREAKS_DNB: 'breakbeat', CLASSICAL_ORCH: 'classical orchestral opera choral chant early minimalism',
  DUB_REGGAE_LATIN: 'dub reggae latin', FOLK_COUNTRY_BLUES: 'folk blues', HIPHOP_LOFI: 'hip-hop trap', HOUSE_ACID: 'house', JAZZ_BOSSA: 'jazz vintage',
  ROCK_INDIE_METAL: 'extreme-metal metal hard-rock punk grunge goth rock', SOUL_FUNK_RNB: 'soul gospel funk', SYNTH_POP_WAVE: 'pop dance-pop synthpop chip', TECHNO_RAVE: 'techno trance',
}).flatMap(([kind, styles]) => styles.split(' ').map(st => [st, kind])));
B.classifyArchetype = g => BAND_KINDS[g.style || styleOfG(g)] || 'WORLD_TRAD';

/** the first of these players who only answers the lead or sings under him, where none of them has the tune in his own way
 * @param {BandGenre} g @param {string[]} names @param {number} BN */
function follower(g, names, BN) {
  const here = (g.extras || []).map((/** @type {any} */ x) => ({ seat: B.players([x], BN)[0], plays: x.plays || '' })).filter((/** @type {any} */ p) => ['LEAD', 'KEYS'].includes(p.seat.role) && names.includes(p.seat.name.toLowerCase()));
  if (here.some((/** @type {any} */ p) => p.seat.theme || ['unison', 'varied', 'running', 'skeleton', 'own', 'as written'].includes(p.plays))) return undefined;
  return here.find((/** @type {any} */ p) => p.seat.role === 'LEAD' && ['answers', 'thirds', 'sixths'].includes(p.plays))?.seat.name.toLowerCase();
}
const SEATED4 = ['drums', 'bass', 'chords', 'lead'];
/** the steps in a quarter note @param {BandSongCtx} K */
const beatOf = K => K.meter === '128' ? 3 : 4;
/** whether a sound is struck or plucked and rings on: the hand can stop it @param {string} sound */
const rings = sound => /guitar|bass|banjo|mandolin|oud|lute|sitar|koto|harp|pluck|twelve|dulcimer|kalimba|shamisen|ukulele|steel|pizzicato|clav/i.test(sound) && !/bowed|bassoon|bass (section|clarinet)/i.test(sound);
/** what is fingerpicked on open wood and rings; an electric guitar's length is the writer's, a drone's and a melody's too */
const PICKED = /\b(nylon|steel) guitar, model|twelve-string|\b(lute|harp|theorbo|sitar|ukulele|charango|cavaquinho|bouzouki|dulcimer|koto|guzheng|qanun)\b|ringing nylon/i, FREE = /\b(harp|dulcimer|koto|guzheng|qanun)\b/i;
/** the hand is in the notes, or the genre has it strike all at once: either way the playback does not strum it again @param {BandTrack} tr */
function handedOver(tr) { tr.mangles = (tr.mangles || []).filter(x => x.type !== 'STRUM'); }
/** the strokes the left hand chokes (ensemble.js, strummed): a stroke there is a dull knock, its highs gone first. In a pattern that has
 * them, a lane of the strings' damping: written last, when every stroke is where it will be played @param {BandTrack} tr */
function handChokes(tr) {
  const open = Math.round((tr.patch?.ops?.[0]?.damp ?? 50) * 1.27);
  for (const p of tr.patterns) { const steps = generators().ensemble.hushed(p); if (steps) setLane(p, 'OP A DAMP', Array.from({ length: p.len }, (_, s) => steps.has(s) ? CHOKED : open)); }
}
const CHOKED = 14;
/** what a hand strums and chokes on the neck, in a style that has it do so: funk, disco, a skank. An electric guitar has only its strings
 * to be heard, and a choked one is a tick; a cavaquinho or a nylon guitar has a box, which a damped string knocks like a wood block,
 * so its strokes are left as they are written. A recorded sound is as it was recorded */
const NECK = /electric guitar, model$/i, chops = (/** @type {string} */ sound, /** @type {any} */ comping, /** @type {number} */ N) => !!comping && NECK.test(sound) && generators().comping.params(comping, N).held <= 50;
/** a broken or strummed chord on such an instrument, left to ring as its strings do. Where the bass is the same instrument it is
 * the player's thumb, on the same strings. A style that holds its notes for less of their time is a hand that stops them, and
 * is left alone. Says whether there is a thumb, and
 * the fret the hand sits at (null: nothing rings) @param {BandGenre} g @param {BandNote[][][]} hands bass, chords @param {number} N @param {(b: number, s: number) => number[]} chord */
function letRing(g, hands, N, chord, strums = false) {
  const G = generators(), bass = B.soundFor(g, 1).replace('PATCH:', ''), sound = B.soundFor(g, 2).replace('PATCH:', ''); if (!g.comping || !PICKED.test(sound) || g.mutes?.[2]) return null;
  const how = G.comping.params(g.comping, N), ways = typeof how.by === 'string' ? [how.by] : Object.keys(how.by);
  if (!ways.every(w => w === 'broken' || w === 'strokes') || how.held < (FREE.test(sound) ? 60 : 80)) return null;
  const thumb = !!g.bassline && bass === sound && !g.mutes?.[1] && G.bassline.params(g.bassline, N).held >= 60;
  return { thumb, hand: G.ensemble.ringing({ hands: thumb ? hands : [hands[1]], sound, N, chord, strums }) };
}
/** a hand at a fret of its instrument's neck @param {Patch | null | undefined} patch @param {number} fret @param {string} [sound] */
function handAt(patch, fret, sound = '') {
  const frets = generators().ensemble.strung(sound)?.[1]; if (!fret || !frets) return;
  const at = Math.round(127 * fret / frets), its = /** @type {any} */ (patch)?.instrument;
  if (its && /guitar/.test(its.id)) { its.controls = { ...its.controls, position: at }; return; }
  for (const o of /** @type {any[]} */ (patch?.ops || [])) if (o.type === 'GUITAR') o.posZ = at;
}
/** a mute on a sound: in the bell of a horn it is the muted trumpet's (ui/presets), on anything else a darker tone @param {Patch} patch */
function muffle(patch) {
  const its = /** @type {any} */ (patch).instrument, bell = its && ({ 'french-horn': 'hand', trumpet: 'mute', cornett: 'mute', flugelhorn: 'mute', trombone: 'mute', tuba: 'mute' })[/** @type {'trumpet'} */ (its.id)];
  if (bell) {
    its.controls = { ...its.controls, breath: 106, brass: 44, tongue: 55, [bell]: 90 };
    patch.gain = clamp((patch.gain || 0) + 5, -24, 24);
    return;
  }
  const horn = (patch.ops || []).filter(o => /** @type {any} */ (o).type === 'BRASS');
  for (const o of /** @type {any[]} */ (horn)) { o.pos = 106; o.damp = 44; o.snap = 90; o.cons = 55; }
  if (horn.length) { patch.gain = clamp((patch.gain || 0) + 5, -24, 24); return; }
  if (!patch.filter) { patch.filter = 1; patch.res = Math.min(patch.res || 0, 10); }
  // A fixed ceiling alone has no effect on already dark patches.
  patch.cut = Math.min(Math.round((patch.cut ?? 110) * 0.85), 80);
}
// A written articulation row replaces the automatic gestures for that
// pattern only. Follow note attacks through the rhythmic transformations.
/** @param {BandGenre} g @param {BandForm} form @param {BandNote[][][]} bars @param {number} N */
function applyMarks(g, form, bars, N) {
  for (const s of form.secs) for (const m of [1,2,3]) {
    const t = m - 1, line = g.tunes?.[t]?.[s.gx.pt?.[m] || 0];
    if (!line?.accent && !line?.slide) continue;
    const L = line.text.length;
    for (let b = 0; b < s.bars; b++) {
      const v = g.vars?.[t]?.[(s.vb?.[t]?.[b] ?? s.vars?.[t] ?? 0) - 1];
      if (v?.kind === 'EDIT') continue;
      const notes = bars[m]?.[s.start + b] || [];
      for (const x of notes) {
        let step = (b * N + x.s) % L;
        if (v?.kind === 'SHIFT') step = mod(step - (v.n || 0), L);
        if (v?.kind === 'REV') {
          step = L - 1 - step;
          while (step > 0 && line.text[step] === '-') --step;
        }
        if (line.accent) { if (line.accent[step] === 'x') x.a = 1; else delete x.a; }
        if (line.slide) {
          if (line.slide[step] === 'x') {
            x.g = 1;
            const prev = notes.filter(n => n.s < x.s).pop();
            if (prev) prev.l = Math.max(prev.l, x.s - prev.s);
          } else delete x.g;
        }
      }
    }
  }
}
/** a player's filter opening over so many bars, again and again, or over each section that says so
 * @param {BandBuiltSong} out @param {BandUnits} units @param {number} t @param {string} who @param {number | undefined} bars @param {number} BN @param {BandForm} form */
function openFilter(out, units, t, who, bars, BN, form) {
  const patch = out.tracks[t].patch; if (!patch) return;
  if (!patch.filter) patch.filter = 1;
  const top = clamp((patch.cut == null ? 110 : patch.cut) + 14, 70, 127), low = clamp(top - 74, 14, 60);
  units.secs.forEach((u, i) => {
    const s = form.secs[u.si], own = s.own?.opens?.includes(who); if (s.own?.sweepBars?.[who] === -1 || (!own && !bars)) return;
    const round = (own ? s.own?.sweepBars?.[who] || s.bars : /** @type {number} */ (bars)) * BN, from = (u.start - s.start) * BN, pat = ownPattern(out, i, t); if (!pat) return;
    setLane(pat, 'CUTOFF', Array.from({ length: pat.len }, (_, k) => Math.round(low + (top - low) * (((from + k) % round) / round) ** 1.3)));
  });
}
/** a rising noise under each section that asks for one: a note as long as the section, its filter and level climbing
 * @param {BandBuiltSong} out @param {BandSongCtx} K @param {BandUnits} units @param {BandGenre} g @param {BandGx} gx @param {any} o @returns {number[]} */
function risers(out, K, units, g, gx, o) {
  const t = newTrack(out, { name: 'RISER' }), tr = out.tracks[t], bars = /** @type {BandNote[][]} */ (Array.from({ length: units.total }, () => []));
  tr.patterns = []; tr.div = K.meter === '128' ? 3 : 1;
  units.secs.forEach(u => { if (u.own?.riser) for (let b = 0; b < u.bars; ++b) if (!b) bars[u.start] = [{ s: 0, n: 60, l: u.bars * K.BN, v: 100 }]; });
  const line = writeMember(out, K, units, t, bars, null, null, { whole: new Set(units.secs.keys()) });
  dress(out, t, 2, { ...g, trim: [0, 0, -20, 0], tone: [0, 0, 0, 0], mutes: {} }, gx, o, 'Riser');
  tr.name = 'RISER'; tr.follow = 'OFF'; tr.cur = Math.max(0, line.find(p => p >= 0) || 0);
  if (tr.patch) tr.patch.mod = (tr.patch.mod || []).filter(r => !['CUTOFF', 'PITCH'].includes(String(r.dst)));
  return line;
}
/** the climb itself, over the whole of the section however many patterns it is cut into @param {BandBuiltSong} out @param {BandUnits} units @param {BandForm} form */
function raise(out, units, form) {
  const t = out.tracks.findIndex(tr => tr.name === 'RISER'); if (t < 0) return;
  units.secs.forEach((u, i) => {
    if (!u.own?.riser) return;
    const s = form.secs[u.si], pat = ownPattern(out, i, t); if (!pat) return;
    const a = (u.start - s.start) / s.bars, b = a + u.bars / s.bars, level = clamp(Math.round((out.tracks[t].level || 60) * 1.27), 1, 127);
    setLane(pat, 'CUTOFF', ramp(pat.len, 18 + 96 * a, 18 + 96 * b)); setLane(pat, 'LEVEL', ramp(pat.len, level * (0.15 + 0.85 * a), level * (0.15 + 0.85 * b)));
  });
}

/** what a player's hand is told (generators/played.js) @param {BandGenre} g @param {BandSongCtx} K @param {BandForm} form @param {BandHarm[]} H @param {{ seat: string, m: number, sound: string, seed: number, bpm: number, range: number[], tune: BandNote[][], [k: string]: any }} o */
const handed88 = (g, K, form, H, o) => {
  const pcs = (/** @type {number} */ b, /** @type {number} */ s) => { const h = H[b]; return !h ? [] : h.split && s >= K.BN / 2 && h.pc2 ? h.pc2 : h.pc; }, root = (/** @type {number} */ b, /** @type {number} */ s) => mod((pcs(b, s)[0] || 0) + K.key, 12);
  return { N: K.BN, BT: K.BT, starts: B.pulse(K.meter).starts, secs: form.secs, key: K.key, kept: generators().played.kept({ practice: g.practice, cycle: (g.flags || []).includes('CYCLE') || !!g.cycle, ...o }), ms: (K.meter === '128' ? 20000 : 15000) / o.bpm, chord: (/** @type {number} */ b, /** @type {number} */ s) => pcs(b, s).map(n => mod(n + K.key, 12)), root,
    fine: K.BT === 4 && g.feel?.div === 8 && g.feel.swing > 52 ? 2 : 1, scale: (/** @type {BandSection} */ s) => s.gx.subj, drums: !o.m, kit: !o.m && B.drumSet(g), always: g.always, never: g.never, ...o };
};

// The groove is cut once, after the returns. Putting the same surface on
// each track would multiply the noise and leave the reverbs unprocessed.
/** @type {MicroProg | null} */
let vinyl = null;
B.finishProduction = (song, g, strength = 100, dials = g.dials || {}) => {
  const disc = g.motion?.find(x => x.part === 'vinyl');
  if (!disc || !strength || !vinyl || song.mix?.inserts?.length || song.mix?.joins?.length) return;
  const program = vinyl, programs = song.micro || [];
  let prog = programs.findIndex(x => x.name === program.name && JSON.stringify(x) === JSON.stringify(program));
  if (prog < 0) {
    if (programs.length >= 64) return;
    prog = programs.length;
    song.micro = [...programs, clone(vinyl)];
  }
  // The genre dial already drives tape and bit depth on the band. Keep
  // those tonal changes separate from the stylus noise. Scratch (>50)
  // remains available by hand on the insert.
  const age = clamp(Math.round((dials.wear ?? disc.high) * strength / 100), 0, 100);
  const surface = Math.round(.16 * age);
  const shade = clamp(50 - (dials.bright ?? 50), 0, 50);
  const filter = setting('FILTERLAB', {0: 84 - shade * .45, 1: 8, 2: 4, 3: 50, 9: 2, 16: 0}, Math.round(.72 * age));
  // Keep the needle wet. Parallel dry signal combs against the moving stylus.
  const groove = {type: 'USER', prog, p: [0, surface, Math.round(.04 * age), 0], mix: 100, on: 1, mode: 0};
  song.mix = {...song.mix, inserts: [{...filter, mode: 0}, groove]};
};

B.build = (song, o) => {
  o = o || {};
  const found = B.genre(o.genre);
  if (!found) throw new Error('no genre ' + o.genre);
  const baseG = B.rollGenre(found, (o.seed == null ? 1 : o.seed) >>> 0, o.takes);
  const g = Object.assign({}, baseG);
  if (typeof o.curve==="string" && CURVES.includes(o.curve)) g.curve = o.curve;
  const palette = o.palette || 'classic';
  if (o.key != null && Number.isFinite(Number(o.key))) g.key = ((Math.round(Number(o.key)) % 12) + 12) % 12;
  const his = singsHimself(g) && !B.isChant(g) && B.vocalStyleFor(g);
  const comes = his && !his.keep && his.range;
  if (comes) { Object.assign(g, toHim(g, comes, o.key != null)); if (o.lower) { g.down = (g.down || 0) + o.lower; g.key = mod(g.key - o.lower, 12); } }
  if (o.mode && MODES[o.mode]) { g.mode = o.mode; g.subj = o.mode; delete g.scale; }
  if (o.chord && ['PLAIN', 'SEVENS', 'NINE', 'JAZZ', 'DOM7'].includes(o.chord)) g.chord = o.chord;
  if (o.plan && ['SONG', 'DANCE', 'ARC', 'HEAD', 'BLUES', 'DUB'].includes(o.plan)) { g.plan = o.plan; delete g.form; }
  if (o.swing != null && Number.isFinite(Number(o.swing))) { g.swing = clamp(Math.round(Number(o.swing)), 0, 100); if (g.feel) g.feel = { swing: clamp(50 + Math.round(g.swing / 4), 50, 75), div: g.feel.div }; }
  if (o.cycleRot && Array.isArray(baseG.cycles) && baseG.cycles.length > 1) {
    const r = ((Math.round(Number(o.cycleRot)) % baseG.cycles.length) + baseG.cycles.length) % baseG.cycles.length;
    g.cycles = baseG.cycles.slice(r).concat(baseG.cycles.slice(0, r));
    if (Array.isArray(baseG.cycleNames) && baseG.cycleNames.length === baseG.cycles.length) {
      g.cycleNames = baseG.cycleNames.slice(r).concat(baseG.cycleNames.slice(0, r));
    }
  }
  const seed = (o.seed == null ? 1 : o.seed) >>> 0;
  const K = songCtx(g.meter, g.key, !!g.free);
  const gx = genreCtx(g, o.themes, K.BN);
  gx.rules = o.rules || null;   // (what a genre's code chose for this seed: its sections, variations and bars, GENRE DESIGN's CODE)
  const ch = gx.chant ? chantCompose(K, gx, seed) : null;   // (chant is not a band: its own composer, above)
  const form = ch ? ch.form : shapeForm(sectionsOf(gx, seed, o.whole === false ? 'LOOP' : o.bars), seed, g.meter !== '44');
  if(!ch)setSectionLevels(form,o.curve ?? g.contour);
  const H = ch ? ch.H : harmonise(K, form, seed);
  // (what a part does when it comes back: generators/returns.js)
  const returns = ch ? null : o.returns || g.returns, Returns = generators().returns;
  if ((returns?.turn || returns?.harmony) && !stationary(gx)) leadOn(Returns.harmonised(H, form.secs, returns));
  const want = membersWanted(o.members);   // (COMPOSE's members: who plays)
  // (a section that leaves the lead out and names a player who follows him: the tune is that player's there)
  if (!ch) for (const s of form.secs) if (s.with && !s.with.includes('lead') && !s.own?.lead) { const next = follower(g, s.with, K.BN); if (next) s.own = { ...s.own, lead: [next] }; }
  // (a section in a metre of its own is a song of its own while it is written)
  const regions = ch ? [] : form.secs.filter(s => s.inner).map(s => regionOf(K, s, H, seed)); if (regions.length) leadOn(H);
  const E = generators().ensemble, res = /** @type {BandPlayed} */ (ch ? ch.res : composer(K, form, H, seed)(want));
  /** a region's bars into the song's @param {BandNote[][]} bars @param {BandRegion} r @param {BandNote[][]} mine */
  const lay = (bars, r, mine) => { E.rebarred(mine, r.of, r.into, r.s.bars).forEach((/** @type {BandNote[]} */ l, /** @type {number} */ k) => { bars[r.s.start + k] = l; }); };
  const heard = regions.map(r => { const own = composer(r.K, r.form, r.H, seed)(want); for (const m of want) lay(res.bars[m], r, own.bars[m]); if (res.whole) for (let m = 0; m < 4; ++m) lay(res.whole[m], r, (own.whole || own.bars)[m]); return own.bars.map((l, m) => l.map((b, i) => b?.length ? b : own.whole?.[m]?.[i] || [])); });
  if (!ch) for (let m = 0; m < 4; ++m) if (res.bars[m]?.length) {
    if (m === 3 && g.chop) res.bars[m] = E.chopped(res.bars[m], g.chop, seed, K.BT, K.BN);
    if (g.loops?.[m]) res.bars[m] = E.looped(res.bars[m], form.secs, Math.round(g.loops[m] * beatOf(K)), K.BN);
  }
  if (ch) for (let m = 0; m < 4; ++m) if (!want.includes(m)) res.bars[m] = [];
  if (!ch) crashOnPad(res.bars[0], g);
  const lift = ch ? null : liftOf(gx, form, seed);
  // the genre's dials (genre-dials.js): how these players play what they wrote, before the key change and the patterns
  const turning = dials88(), dials = Object.assign({}, singsHimself(g) ? turning.unfingered(g.dials) : g.dials, o.dials);
  /** @param {BandNote[][][]} bars @param {(m: number) => number[]} range */
  const dialled = (bars, range) => ({ bars, H, secs: form.secs, total: form.total, key: K.key, BN: K.BN, BT: K.BT, free: K.free, six: ['68', '98', '38'].includes(g.meter), scale: ch ? gx.mode : gx.subj, seed, range, sung: !!ch, last: K.BN - (B.pulse(K.meter).starts.at(-1) || 0), always: g.always, never: g.never, strokes: strokesOf(g), wait: g.wait });
  /** a player's range, and no lead above C6 but the high ones, the key change to come counted @param {BandGenre} g @returns {(m: number) => number[]} */
  const reach = g => m => { const [lo, hi] = B.castRange(g, m); return [lo, m === 3 && !B.HIGH.has(B.soundFor(g, m)) ? Math.min(hi, 84 - Math.max(0, lift?.by || 0)) : hi]; };
  // (the dials work on what this makes. first: the tune before it)
  let first = /** @type {BandNote[][] | null} */ (null);
  if (returns) {
    const range = reach(g), bpm0 = o.bpm || B.bpmOf(g, seed), near = { secs: form.secs, total: form.total, N: K.BN, BT: K.BT, starts: B.pulse(K.meter).starts, key: K.key, scale: gx.subj };
    const company = (/** @type {string} */ way, /** @type {BandNote[][][]} */ bars, /** @type {number[]} */ range) => generators().company.compose('LEAD', way, { ...near, seed, bars, range, seat: '', chords: H.map(h => [h.pc, h.split ? h.pc2 : h.pc]) });
    // (a tune the lead hands to another player is the tune all the same: it changes with the rest, and goes back out of his own part)
    const with3 = (g.extras || []).filter(x => /** @type {string} */ (x.role) === 'LEAD').map(x => x.name.toLowerCase()), given = form.secs.filter(s => s.own?.lead || s.with?.some(w => with3.includes(w)));
    const whole = res.whole?.[3], tune = res.bars[3].map((l, b) => l.length || !whole || !given.some(s => b >= s.start && b < s.start + s.bars) ? l : whole[b] || []);
    first = tune.map(l => l.map(x => ({ ...x })));
    const music = [res.bars[0], res.bars[1], res.bars[2], tune], rests = res.bars[3].map(l => !l.length);
    Returns.play(music, returns, { ...near, H, range, company, ms: (K.meter === '128' ? 20000 : 15000) / bpm0 });
    if (whole) tune.forEach((l, b) => { if (l.length) whole[b] = l; });
    tune.forEach((l, b) => { res.bars[3][b] = rests[b] ? [] : l; });
  }
  turning.play(dialled(res.bars, reach(g)), dials);
  for (const m of want) E.calling(res.bars[m] || [], form.secs, SEATED4[m]);
  // (which strokes are choked goes by the loudness as it is written, so before a hand shapes it; and a strummer whose strokes are
  // told apart here has his variety: the hand adds none of its own)
  const chokes = !ch && !g.mutes?.[2] && res.bars[2] && chops(B.soundFor(g, 2), g.comping, K.BN) ? E.strummed(res.bars[2], K.BN) : 0;
  // what each player's hand does with it, the tune first, so that the others hear it as it is played (generators/played.js)
  const Hands = generators().played, bpm = (o.bpm != null && Number.isFinite(Number(o.bpm))) ? clamp(Math.round(Number(o.bpm)), 48, 210) : B.bpmOf(g, seed), record = g.style || styleOfG(g), by = (/** @type {string} */ seat, /** @type {string} */ sound, /** @type {string} */ who = '') => Hands.hands(g.played, record, seat, sound, who, ['india', 'arab', 'persia', 'turkey', 'east-asia', 'southeast-asia', 'ancient'].includes(g.folder || ''));
  /** what is known of one of the four before a hand touches it (played.js, kept). A line in the script and no style to make one
   * is the genre's own writing @param {number} m */
  const four = m => ({ seat: SEATED4[m], m, sound: B.soundFor(g, m).replace('PATCH:', ''), who: g.who?.[m - 1] || '', written: m === 3 && !!g.written || m > 0 && !(/** @type {any} */ (g))[['', 'bassline', 'comping', 'melody'][m]] && /[^.\- ]/.test(g.themes?.[m - 1] || ''), loop: g.loops?.[m], strokes: m === 2 && !!chokes });
  if (!ch) for (const m of [3, 2, 1, 0]) if (want.includes(m) && res.bars[m]) {
    const sound = B.soundFor(g, m).replace('PATCH:', ''), taken = (g.extras || []).some(x => ['answers', 'refrain'].includes(x.plays || '')) || !!g.turns || !!g.practice || (dials.answers || 0) > 20;
    // (kept bar by bar: a line written for one section, and a bass that the locked dial has put on the kick)
    const still = new Set(form.secs.flatMap(s => m === 3 && s.gx.line1 ? Array.from({ length: s.bars }, (_, k) => s.start + k) : []));
    if (m === 1 && (dials.locked || 0) > 0) res.bars[1].forEach((l, b) => { const at = (/** @type {BandNote[]} */ l) => [...new Set(l.map(x => x.s))].sort((x, y) => x - y).join(); if (l?.length && at(l) === at((res.bars[0]?.[b] || []).filter(x => x.n === 0))) still.add(b); });
    Hands.play(res.bars[m], handed88(g, K, form, H, { ...four(m), seed, bpm, range: reach(g)(m), tune: res.bars[3] || [], line: m === 3, poly: gx.flags.has('HARM'), still, reply: m === 2 && !taken && !isPad(sound) && !DRIVEN(gx.amp) }), by(SEATED4[m], sound, g.who?.[m - 1]));
  }
  if (ch) ch.lyrics = res.bars.map(rows => rows.flat().map(x => x.tok).filter(Boolean).join(' '));
  // (whose tune it is where the lead rests: the keys, in a solo of their own)
  const soloing = ch ? [] : form.secs.flatMap(s => Array.from({ length: s.bars }, (_, k) => s.role === 'SOLO' && !res.bars[3]?.[s.start + k]?.length ? (res.bars[2]?.[s.start + k] || []).map(x => ({ ...x })) : []));
  const whole = res.whole, before = res.bars.map((l, m) => l.map((b, i) => (b?.length ? b : whole?.[m]?.[i] || []).map(x => ({ ...x }))));   // (what the players beside the four listen to: company.js)
  // the tune of a section that says who has it: the lead's, given to another of the four, or kept for a player beside them
  const tunes = ch || !form.secs.some(s => s.own?.lead) ? null : res.bars[3].map((l, b) => l.length ? l : res.whole?.[3]?.[b] || []);
  if (tunes) for (const m of [1, 2, 3]) if (want.includes(m)) {
    const mine = E.handed(tunes, form.secs, SEATED4[m], B.castRange(g, m));
    form.secs.forEach(s => { for (let b = s.start; b < s.start + s.bars; ++b) if (mine?.[b]) res.bars[m][b] = mine[b]; else if (m === 3 && s.own?.lead) res.bars[3][b] = []; });
  }
  if (g.tunes) applyMarks(g, form, res.bars, K.BN);
  if (lift) applyLift(res.bars, lift, [1, 2, 3], m => B.castRange(g, m));
  /** the sections in another key @param {BandNote[][]} bars @param {number[]} range */
  const inKeys = (bars, range) => { for (const s of form.secs) if (s.own?.key) E.moved(bars, s, s.own.key, range); };
  if (!ch) for (const m of [1, 2, 3]) if (res.bars[m]) inKeys(res.bars[m], B.castRange(g, m));
  for (const m of [1, 2, 3]) if (res.bars[m] && lowArrangement(g, B.soundFor(g, m))) keepLow(res.bars[m], form.secs, K.BN);
  if (comes && res.bars[3] && (g.dials?.slides ?? 0) >= 50) slidForHim(res.bars[3], K.BN, 0.5 * bpm / 15);
  // (a tune may lie at the top of what his style reaches, and stay there: then the song is written again, in a key as much
  // lower. Not for a tone)
  const high = comes && o.key == null && o.lower == null && res.bars[3] ? middleOf(res.bars[3], K.BN) - HIS_MIDDLE : 0;
  if (high > 2) return B.build(song, { ...o, lower: high });
  /** how a muted player holds a note: a plucked string stops under the hand @param {BandNote[][]} bars @param {number} m @param {string} sound */
  const damped = (bars, m, sound) => { if (rings(sound)) for (const x of bars.flat()) x.l = Math.min(x.l, Math.max(1, K.BT >> 1)); };
  if (!ch) for (const m of [1, 2, 3]) if (g.mutes?.[m]) damped(res.bars[m], m, B.soundFor(g, m));
  if (!ch) castPlaying(res.bars, form, H, K);
  const shift = Array.from({ length: form.total }, (_, b) => K.key + (lift && b >= lift.bar ? lift.by : 0) + (E.secAt(form.secs, b).own?.key || 0));   // (the key each bar sounds in)
  const chordAt = (/** @type {number} */ b, /** @type {number} */ s) => { const h = H[b], pc = !h ? [] : h.split && s >= K.BN / 2 && h.pc2 ? h.pc2 : h.pc; return pc.map(n => mod(n + shift[b], 12)).sort((x, y) => x - y); };   // (as it sounds: in the section's own key)
  /** the strings under a hand: whole chords, and then how it crosses them @param {any} who seat, sound and what is kept of the part @param {boolean} [muted] */
  const across = (who, muted) => {
    const { seat, sound } = who, how = by(seat, sound).strums, range = B.RANGES[sound] || B.REACH[sound] || [40, 88];
    return { how, c: handed88(g, K, form, H, { ...who, seed, bpm, tune: [], range: [Math.max(43, range[0]), range[1]], chord: chordAt, root: (/** @type {number} */ b, /** @type {number} */ s) => { const h = H[b], r = !h ? 0 : h.split && s >= K.BN / 2 && h.pc2 ? h.pc2[0] : h.pc[0]; return mod(r + shift[b], 12); }, driven: DRIVEN(gx.amp) || muted, dial: dials.strum }) };
  };
  const strings = ch || !res.bars[2] ? null : across(four(2), !!g.mutes?.[2]);
  if (strings?.how === 'strummed') Hands.voiced(res.bars[2], strings.c);
  const ringing = ch ? null : letRing(g, [res.bars[1], res.bars[2]], K.BN, chordAt, strings?.how === 'strummed');
  if (ringing) for (const m of [1, 2]) if (res.bars[m]) Hands.oneKey(res.bars[m], K.BN);
  if (res.bars[2]?.some(b => b?.length)) res.bars[2] = oneAtATime(res.bars[2], B.soundFor(g, 2).replace('PATCH:', ''), g.who?.[1] || '');
  if (strings) Hands.strummed(res.bars[2], Object.assign(strings.c, { hand: ringing?.hand, others: ringing?.thumb && res.bars[1] ? [res.bars[1]] : [] }), strings.how);
  const out = B.initSong(0);
  out.tables = [];
  const T = g.theory, onTuning = T?.tuning && shelf88().get(T.tuning), tuned = g.tuning || (onTuning ? world88().tuning(onTuning) : null) || scales88().tuning(g.subj) || scales88().tuning(g.mode);   // (a scale with steps between the keys brings its own)
  if (tuned) out.tuning = clone(tuned);
  const scale = g.scale || B.scaleOfGenre(g.name) || SCALE_NAME[gx.modeName] || 'MINOR'; // (the genre's mode on the machine: B.scaleOfGenre)
  const units = unitsOf(K, form); units.BN = K.BN;
  const { progs, ofSec } = progsOf(K, units, H, lift, scale);
  const lanesAt = ch ? /** @type {Set<number>} */ (new Set()) : laneUnits(units, gx);
  const all = new Set(units.secs.keys()), opening = (/** @type {string} */ who, /** @type {number | undefined} */ bars) => !ch && (!!bars || form.secs.some(s => s.own?.opens?.includes(who)));   // (whose filter opens: their patterns are written whole)
  // every pitched member written against the home chord of its section, following (DEGREE): change the chords and it
  // moves with them; where the genre's mode is not the song's scale (or a note will not go back) it is written as it sounds
  const sameScale = JSON.stringify(stepsOf(scale) || []) === JSON.stringify(gx.mode);
  const members = [-1, -1, -1, -1], perTrack = /** @type {Map<number, number[]>} */ (new Map());
  for (let m = 0; m < 4; ++m) {
    if (!(res.bars[m] || []).some(b => b && b.length)) continue;
    const part = PART_NAMES[m];
    const t = newTrack(out, { name: part });
    members[m] = t;
    const tr = out.tracks[t]; tr.patterns = []; tr.cur = 0; tr.div = g.meter === '128' ? 3 : 1;
    // (the blues, section 28: the bass and the chords follow by semitone, the lead on the blues scale as it sounds)
    const how = m === 1 && g.practice === 'DRONE' ? null : gx.blue ? (m === 1 || m === 2 ? 'SEMITONE' : null) : sameScale ? 'DEGREE' : null;
    const written = m > 0 && how && !o.literal ? againstHome(K, units, H, progs, ofSec, res.bars[m], K.key, scale, how, part) : null;
    tr.follow = written ? /** @type {string} */ (how) : 'OFF';   // (written: a how)
    if (ringing) onePerKey(written, K.BN);
    perTrack.set(t, writeMember(out, K, units, t, written || res.bars[m], null, null, { sub: !ch && m < 3, rings: !!ringing && (m === 2 || (m === 1 && ringing.thumb)), whole: opening(SEATED4[m], g.opens?.[m]) ? all : lanesAt, drum: m === 0, part, cycle: m || g.cycle?.by ? undefined : g.cycle }));
    if (!tr.patterns.length) { out.tracks.pop(); perTrack.delete(t); members[m] = -1; continue; }
    dress(out, t, m, g, gx, o); if (m === 1 && ringing?.thumb) tr.mode = 0; if (m === 2 && ringing) handAt(tr.patch, ringing.hand, B.soundFor(g, 2));   // (a string under the thumb rings over the next one)
    balancePluck(tr?.patch, res.bars[m] ?? []);
    if (m === 2 && strings) handedOver(tr);
    if (ch) tr.lyric = ch.lyrics[m];
    tr.cur = Math.max(0, /** @type {number[]} */ (perTrack.get(t)).find(p => p >= 0) || 0);
  }
  const added = /** @type {NonNullable<BandRecord['added']>} */ ([]), tracks = new Map(members.map((t, m) => [SEATED4[m], [t, g.opens?.[m]]]));   // (each player's track, and the bars its filter takes to open)
  const extras = ch ? [] : (g.extras || []).map((x, i) => ({ ...B.players([x], K.BN)[0], who: x.who, octave: x.octave, pan: x.pan, echo: x.echo, reverb: x.reverb, mute: x.mute, loop: x.loop, opens: x.opens, written: x.written, pattern: x.lanes ? { lanes: x.lanes, bars: x.round } : null, trim: x.trim ?? (x.theme ? 0 : generators().company.SEATS[x.name.toLowerCase()]?.level ?? 0), plays: x.plays || '' }));   // (a texture, another voice)
  // (whoever a script adds plays where the leader of the family plays, unless a section names them itself)
  for (const guest of gx.rules?.players || []) {
    const name = guest.name.toLowerCase(), leader = SEATED4[PART_NAMES.indexOf(guest.role.toUpperCase())];
    if (form.secs.some(s => s.with?.includes(name))) continue;
    const led = form.secs.some(s => s.with?.includes(leader));
    for (const s of form.secs) if (s.with && (!led || s.with.includes(leader))) s.with = [...s.with, name];
  }
  for (const player of [...extras, .../** @type {(BandPlayer & { trim?: number, plays?: string, who?: string, octave?: number, pan?: number, echo?: number, reverb?: number, mute?: number, loop?: number, opens?: number, written?: any, pattern?: any })[]} */ (gx.rules?.players || [])]) {
    const m = PART_NAMES.indexOf(player.role.toUpperCase());
    if (!want.includes(m)) continue;
    // Each player gets a separate theme and random stream. Adding one leaves earlier lines intact.
    const sd = [...player.name].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, seed);
    const themes = gx.texts.slice(); if (player.theme) themes[m] = player.theme;
    const pg = player.sound ? { ...g, sounds: g.sounds.map((x, i) => i === m ? (m ? 'PATCH:' : 'KIT:') + player.sound : x) } : { ...g };   // (written for its own sound's range)
    const keeps = g.cycle?.by && g.cycle.by === player.name.toLowerCase() ? { ...g.cycle, by: '' } : undefined; pg.cycle = keeps; pg.extra = true;
    pg.written = player.written; pg.writes = player.written ? m : undefined;   // (his own line, note for note; the leader's is not his)
    pg.octaves = m && player.octave ? { [m]: player.octave } : undefined;
    const company = generators().company, seat = company.SEATS[player.name.toLowerCase()], way = seat && (!player.theme || player.plays === 'refrain') ? player.plays || (player.pattern || keeps ? 'timeline' : seat.plays) : '', listens = way && !['own', 'as written'].includes(way) && company.WAYS[player.role.toUpperCase()][way];
    if (way && !listens && m === 2) pg.comping = { style: way, seed: sd };
    const own = genreCtx(pg, themes, K.BN); own.own = gx.own;
    if (!m) { own.forceKit = true; own.flags.delete('NOKIT'); }
    const seatName = player.name.toLowerCase(), alone = (/** @type {BandSection} */ s) => !s.with?.includes(seatName) ? {} : { with: [SEATED4[m]], role: s.role === 'SOLO' ? /** @type {const} */ ('VERSE') : s.role };   // (to himself he is one of the four: where a section names him, he plays)
    /** all that one who listens is told @param {BandSongCtx} K @param {BandForm} form @param {BandHarm[]} H @param {BandNote[][][]} before @param {BandNote[][]} soloing */
    const heardBy = (K, form, H, before, soloing) => ({ seat: seatName, seed: sd, bars: before, secs: form.secs, total: form.total, N: K.BN, BT: K.BT, starts: B.pulse(K.meter).starts, key: K.key, scale: form.secs.length === 1 ? form.secs[0].gx.subj : gx.subj, chords: H.map(h => [h.pc, h.split ? h.pc2 : h.pc]),
        range: reach(pg)(m), timeline: g.timeline, turns: g.turns, soloing, hook: way === 'refrain' && player.theme ? lineOf(player.theme, K.BN).bars : null, pattern: player.pattern || (keeps && !player.plays ? { lanes: {} } : null) });
    /** what this player plays: over the song, or over one section in its own metre @param {BandSongCtx} K @param {BandForm} form @param {BandHarm[]} H @param {BandNote[][][]} before @param {any} own @param {BandNote[][]} soloing */
    const playing = (K, form, H, before, own, soloing) => {
      if (!listens) return composer(K, { ...form, secs: form.secs.map(s => ({ ...s, ...alone(s), gx: s.own?.scale || s.own?.chords ? ownMusic(own, { scale: s.own.scale, chords: s.own.chords }, s.start) : own, vars: [0, 0, 0, 0], vb: undefined, tx: undefined })) }, H, sd)([m], before, true).bars[m];
      return company.compose(player.role.toUpperCase(), way, heardBy(K, form, H, before, soloing));
    };
    const music = { bars: [0, 1, 2, 3].map(i => i === m ? playing(K, form, H, before, own, soloing) : []) };
    // (the second time, another of the ways he knows: returns.js)
    if (returns?.[seatName]) {
      const c = { secs: form.secs.filter(s => !s.with || s.with.includes(seatName)), total: form.total, N: K.BN, BT: K.BT, starts: B.pulse(K.meter).starts, key: K.key, scale: gx.subj, H, range: reach(pg), ms: (K.meter === '128' ? 20000 : 15000) / (o.bpm || B.bpmOf(g, seed)) };
      music.bars[m] = Returns.beside(music.bars[m], returns[seatName], c, m, listens ? (/** @type {string} */ other) => company.compose(player.role.toUpperCase(), other, heardBy(K, form, H, before, soloing)) : null, listens && m === 3 ? first : null);
    }
    regions.forEach((r, i) => { const mine = genreCtx({ ...pg, meter: r.K.meter }, null, r.K.BN); mine.forceKit = own.forceKit; mine.own = own.own; lay(music.bars[m], r, playing(r.K, r.form, r.H, heard[i], mine, [])); });
    // (a player who listens walks the scale of a section that has its own)
    if (listens) for (const s of form.secs) if (s.own?.scale && !s.inner) {
      const cut = (/** @type {any[]} */ l) => l.slice(s.start, s.start + s.bars), only = { secs: [{ ...s, start: 0 }], total: s.bars, peak: -1 };
      playing(K, only, cut(H), before.map(cut), own, cut(soloing)).forEach((/** @type {BandNote[]} */ l, /** @type {number} */ k) => { music.bars[m][s.start + k] = l; });
    }
    if (m === 2) music.bars[2] = oneAtATime(music.bars[2], player.sound || '', player.who || player.name);
    if (keeps && !m && listens) music.bars[0] = cycled(music.bars[0], keeps, form.secs, K.BN);
    music.bars[m] = generators().ensemble.seated(music.bars[m], form.secs, player.name.toLowerCase());
    if (!listens) turning.play(dialled([0, 1, 2, 3].map(i => i === m ? music.bars[m] : []), reach(pg)), dials, ['TIME', 'LOUDNESS']);
    E.calling(music.bars[m], form.secs, player.name.toLowerCase());
    const chordal = m === 2 && !['unison', 'skeleton', 'running', 'fifths', 'held'].includes(way), told = player.sound || B.soundFor(pg, m).replace('PATCH:', '');
    // (a drum with a skin, whose figure is written, keeps every stroke of it and adds light ones between: iron, wood, glass, a loop and a cycle add nothing)
    const skin = !m && !!player.pattern && !player.plays && !keeps && /hand drum|world kit|samba|salsa|tabla|dhol/i.test(told) && /conga|djembe|tabla\b|tablas|darbuka|derbouka|dholak|dhol\b|ghatam|kpanlogo|atabaque|tombak|bongo|goema|tamburello|tabor|tbel|hand drums|\b(riq|tar|toms?|timbales)\b/i.test(player.name + ' ' + (player.who || '')) && !/loop/i.test(player.name + ' ' + (player.who || '')), manner = by(seatName, told, player.who || player.name);
    if (skin && manner.repeats !== 'exact') manner.repeats = 'close';
    // (one who listens has a way of his own to break a chord, whatever the chords' player does)
    const breaks = listens ? (way === 'arpeggio' ? { style: 'arpeggio' } : undefined) : pg.comping;
    const choked = m === 2 && !player.mute && chops(player.sound || B.soundFor(g, 2), breaks, K.BN) ? E.strummed(music.bars[2], K.BN) : 0;
    /** what is known of him before a hand touches it (played.js, kept) */
    const self = { seat: seatName, m, sound: told, who: player.who || player.name, way: skin ? '' : way, written: !!player.written || !m && !!player.pattern && !skin, loop: player.loop, strokes: !!choked };
    if (m > 1 || (!m && (skin || !player.pattern))) Hands.play(music.bars[m], handed88(g, K, form, H, { ...self, seed: sd, bpm, range: reach(pg)(m), tune: res.bars[3] || [], line: !!m && !chordal, reply: false, skin: !m }), manner);
    if (player.loop) music.bars[m] = E.looped(music.bars[m], form.secs, Math.round(player.loop * beatOf(K)), K.BN);
    const tune = tunes && m ? E.handed(tunes, form.secs, player.name.toLowerCase(), B.castRange(pg, m)) : null; if (tune) tune.forEach((/** @type {BandNote[] | null} */ l, /** @type {number} */ b) => { if (l) music.bars[m][b] = l; });
    if (lift && m) applyLift(music.bars, lift, [m], () => B.castRange(pg, m));
    if (m) { inKeys(music.bars[m], B.castRange(pg, m)); if (lowArrangement(pg, player.sound || B.soundFor(pg, m))) keepLow(music.bars[m], form.secs, K.BN); if (player.mute) damped(music.bars, m, player.sound || B.soundFor(g, m)); }
    const hand = chordal ? across(self, !!player.mute) : null; if (hand?.how === 'strummed') Hands.voiced(music.bars[2], hand.c);
    // (last, when he has the notes, the rests and the key he will play in)
    const held = m !== 2 || player.mute ? null : letRing({ ...pg, comping: breaks || undefined, bassline: undefined, mutes: undefined }, [[], music.bars[2]], K.BN, chordAt, hand?.how === 'strummed');
    if (held) Hands.oneKey(music.bars[2], K.BN);
    if (hand) Hands.strummed(music.bars[2], Object.assign(hand.c, { hand: held?.hand }), hand.how);
    const cued = units.secs.some(s => s.parts?.[player.name] != null);
    const t = newTrack(out, { name: player.name }), tr = out.tracks[t];
    tr.patterns = []; tr.div = g.meter === '128' ? 3 : 1;
    const how = sameScale && !gx.blue && m && !(m === 1 && g.practice === 'DRONE') && !o.literal ? 'DEGREE' : null;
    const written = how && againstHome(K, units, H, progs, ofSec, music.bars[m], K.key, scale, how, player.name, cued);
    if (held) onePerKey(written || null, K.BN);
    const line = writeMember(out, K, units, t, written || music.bars[m], cued ? i => !!units.secs[i].parts?.[player.name] : null, null, { part: player.name, rings: !!held, drum: !m, cycle: keeps, whole: opening(player.name.toLowerCase(), player.opens) ? all : undefined });
    if (!tr.patterns.length) { out.tracks.pop(); continue; }
    if (t >= MAX_TRACKS) throw Error('Sixteen tracks is the most');
    perTrack.set(t, line);
    const mix = { 4: player.echo, 5: player.reverb, 9: player.pan }, mutes = { [m]: player.mute || 0 };
    dress(out, t, m, { ...g, mutes, trim: g.trim.map((x, i) => i === m ? player.trim ?? x : x), colour: g.colour.map((c, i) => i === m ? /** @type {any} */ (c.map((x, k) => /** @type {Record<number, any>} */ (mix)[k] ?? x)) : c) }, own, o, player.sound); if (held) handAt(tr.patch, held.hand, player.sound || B.soundFor(g, 2));
    balancePluck(tr?.patch, music.bars[m] ?? []);
    if (hand) handedOver(tr);
    if (player.reverb != null) tr.sends[0] = Math.round(player.reverb * 0.8); if (player.echo != null) tr.sends[1] = Math.round(player.echo * 0.8);   // (asked of this player alone: no ceiling but the slider's)
    tracks.set(player.name.toLowerCase(), [t, player.opens]);
    tr.name = keeps && keeps.name || player.who || player.name; tr.follow = written ? 'DEGREE' : 'OFF'; if (way === 'fifths') tr.mode = 0; if (seat && !tr.pan && player.pan == null) tr.pan = seat.pan;
    tr.cur = Math.max(0, line.find(p => p >= 0) || 0);
    added.push({ role: player.role, genre: g.name, track: t, seed: sd, seat: seatName, ...(way === 'fifths' ? { plays: way } : {}) });
  }
  if (form.secs.some(s => s.own?.riser)) perTrack.set(out.tracks.length, risers(/** @type {BandBuiltSong} */ (out), K, units, g, gx, o));
  if (!out.tracks.length) throw Error('Every part is silent. Give at least one player a phrase.');
  out.progs = progs;
  scenesAndSections(out, K, units, perTrack, ofSec);
  out.bpm = (o.bpm != null && Number.isFinite(Number(o.bpm))) ? clamp(Math.round(Number(o.bpm)), 48, 210) : B.bpmOf(g, seed);
  out.swing = clamp(50 + Math.round(gx.swing / 4), 50, 75); out.swingDiv = gx.walk || g.plan === 'HEAD' || g.plan === 'BLUES' || g.meter === '128' ? 8 : 16;
  if (gx.feel && !ch) { out.swing = gx.feel.swing; out.swingDiv = gx.feel.div; }   // (the style's swing, section 28)
  // long and short eighths come nearer to even as they get faster (Friberg and Sundstrom, 2002): a hundredth for every ten beats
  // a minute that the seed took the song from the middle of the genre's own tempo. A swing someone asked for is left as it is
  if (out.swingDiv === 8 && out.swing > 54 && o.swing == null) out.swing = clamp(out.swing - Math.round((out.bpm - g.bpm) / 10), 53, 75);
  // One swing for the whole band (Paul, 2026-12-14: "The swingy drums on Hot Swing 1 are just all over the place"). The
  // lanes and the ride write a swung off-beat as the beat's last sixteenth, a dotted figure. Where the song swings its
  // eighths the engine moves the third sixteenth and leaves the last alone, so the kit sat at three quarters of the
  // beat while the band sat near three fifths. Such a note moves to the off-beat eighth, where the song's swing takes it.
  if (out.swingDiv === 8 && out.swing > 50 && (g.meter === '44' || g.meter === '34')) for (const tr of out.tracks) {
    const kit = Array.isArray(tr.kit) || tr.mode === 3;
    for (const p of tr.patterns) E.offBeats(p, kit);
  }
  for (const tr of out.tracks) handChokes(tr);
  out.key = K.key; out.scale = scale;
  // where it is on the theory shelf: the note editor, the drum ruler, the guide and "This song" go by it
  const line = T?.rhythm && shelf88().get(T.rhythm)?.kind === 'timeline' ? T.rhythm : '', on = { rhythm: !line && g.cycle?.id || '', scale: T?.scale || scales88().on(g.subj) || scales88().on(g.mode), tuning: T?.tuning || '', guide: line };
  if (on.scale && !on.scale.startsWith('scale/')) { on.tuning ||= on.scale; on.scale = ''; }
  if (g.cycle?.meter) out.meter = clone(g.cycle.meter);
  if (Object.values(on).some(Boolean)) out.theory = on;
  out.name = (o.name || (g.name + ' ' + (seed % 100))).toUpperCase().slice(0, 16);
  out.fx = fxFor(g);
  out.band = null;
  keepBand(out, K, form, H, Object.assign({ genre: g.name, themes: gx.texts, members, seed, ...(o.takes && Object.keys(o.takes).length ? { takes: clone(o.takes) } : {}), words: res.words, lift }, ch ? { text: ch.text } : {}));
  if (K.free) out.band.free = 1;
  { const c = B.castOf(g); if (c && c.voice) out.band.cast = { voice: c.voice.style, sing: c.voice.sing }; } // (the singer's style and its targets: section 27)
  out.band.units = units.secs.map(u => ({ start: u.start, bars: u.bars, si: u.si, ...u.gi!=null&&{gi:u.gi} }));
  out.band.style = gx.style;
  out.band.palette = palette;
  if (added.length) out.band.added = added;
  finishPatterns(out);
  if (!ch) { wordsOfBuild(out, g, gx, units, o); fillOnCall(out, gx, units); }
  produceSong(out, g);
  profileSong(out, g);
  spaceSong(out, g);   // (the style's production, docs/STELLATE88.md 25: its space and its doubled chair; its loudness goes to SMART MIX)
  const arch = B.classifyArchetype(g);
  // the master's hand on each production style: light on acoustic music, firm on the dance floor
  if (out.mix) {
    if (arch === 'JAZZ_BOSSA' || arch === 'CLASSICAL_ORCH' || arch === 'FOLK_COUNTRY_BLUES') {
      out.mix.glue = Math.min(out.mix.glue || 20, 24);
      out.mix.tape = Math.min(out.mix.tape || 14, 18);
      out.mix.monoHz = 95;
    } else if (arch === 'AMBIENT_DREAM') {
      out.mix.glue = Math.min(out.mix.glue || 22, 24);
      out.mix.tape = Math.max(out.mix.tape || 20, 24);
      out.mix.monoHz = 85;
    } else if (arch === 'HOUSE_ACID' || arch === 'TECHNO_RAVE' || arch === 'BREAKS_DNB') {
      out.mix.monoBass = 1;
      out.mix.monoHz = 118;
      out.mix.glue = Math.max(out.mix.glue || 46, 46);
    }
  }
  // A profile supplies the factory mix. Preserve it for untouched controls,
  // but honour the musician's own sends before automation and bus routing.
  const parent = g.own && g.as && BY.get(g.as);
  if (parent) {
    if (out.mix) out.mix.glue = B.userGlue(g) ?? out.mix.glue;
    members.forEach((t,m) => {
      const col = g.colour?.[m], original = parent.colour?.[m], sends = out.tracks[t]?.sends;
      if (!col || !original || !sends) return;
      if (col[5] !== original[5]) sends[0] = Math.round(col[5] * 100 / 127);
      if (col[4] !== original[4]) sends[1] = Math.round(col[4] * 100 / 127);
    });
  }
  if (!ch) arrangeSong(out, g, gx, units, lanesAt);   // (the arrangement on the machine, section 28: lanes, throws, mangles)
  if (!ch) { for (const [who, [t = -1, bars]] of tracks) if (t >= 0 && opening(who, bars)) openFilter(out, units, t, who, bars, K.BN, form); if (form.secs.some(s => s.own?.riser)) raise(out, units, form); }
  for (const seat of g.silent || []) {
    const track = tracks.get(seat)?.[0];
    if (track != null && track >= 0) out.tracks[track].mute = 1;
  }
  layerSong(out, g);
  oneKeyboard(out);
  fxPackSong(out, g);  // (the effects pack, section 37)
  B.moveSlots(out, B.BAND_SLOTS); // (after the style's space: the reverb to C, the chain A B C)
  B.chainFx(out);     // (it feeds the echo, nothing else)
  const curve = turning.time(dialled(res.bars, reach(g)), dials, out.bpm, B.pulse(g.meter).transport);
  if (curve) out.tempo = curve;
  turning.sound(out, dials, { members, warm, steps });
  B.finishProduction(out, g, 100, dials);
  pianoHands(out, g, K, units);
  B.fitBudget(out);
  buses88().buildReturns(out);
  // A worn record needs audible repeats behind the harmonic parts.
  // Work on the actual returns after the style has reordered the buses.
  if (!g.own && g.motion?.some(x => x.part === 'vinyl')) {
    const Q = buses88();
    (out.buses || []).forEach((bus, k) => {
      const kind = Q.kindOf(bus);
      if (kind !== 'echo' && kind !== 'space') return;
      if (kind === 'echo') bus.level = Math.max(bus.level ?? 0, 70);
      members.forEach((t, m) => {
        const sends = out.tracks[t]?.sends;
        if (!sends || m < 2) return;
        const floor = kind === 'echo' ? (m === 2 ? 28 : 39) : 23;
        sends[k] = Math.max(sends[k] || 0, floor);
      });
    });
  }
  if (g.transform?.steps?.length) {
    const intel=root.S88GenreIntel||(typeof require==='function'&&require('./genre-intel.js'));
    const tiles=root.S88Transforms||(typeof require==='function'&&require('./os/music/transforms.js'));
    intel?.transform(out,g,tiles);
  }
  writeScore(out,g);
  if (S88.performGenre && (g.actions?.length || units.secs.some(u=>u.own?.transition||u.role==='DROP'||u.role==='BUILD')))
    Object.assign(out,S88.performGenre({...out,name:out.name??g.name,buses:out.buses??[],mix:out.mix??{},progs:out.progs??[]},g,units.secs));
  if (typeof B.smartMix === 'function') B.smartMix(out); // (SMART MIX, when the engine has it: the levels refined by measure)
  return out;
};

// rebuild the song's form and chords from song.band, each section's genre its own (or the one named)
/** @param {BandSong} song @returns {{ K: BandSongCtx, form: BandForm, H: BandHarm[] }} */
function fromBand(song) {
  const b = /** @type {BandBuiltSong['band'] | null | undefined} */ (song.band);   // (with a form: keepBand's)
  if (!b || !b.form || !b.harm) throw new Error('Not a band song. Build one first');
  const K = songCtx(b.meter || '44', b.key == null ? song.key : b.key, !!b.free);
  const ctx = /** @type {Map<string, BandGx>} */ (new Map());
  /** @param {string} name @returns {BandGx} */
  const gxOf = name => { if (!ctx.has(name)) { const g = /** @type {BandGenre} */ (B.genre(name) || B.genre(b.genre)); ctx.set(name, genreCtx(name === b.genre ? B.rollGenre(g, b.seed >>> 0, b.takes) : g, name === b.genre ? b.themes : null, K.BN)); } return /** @type {BandGx} */ (ctx.get(name)); };
  const secs = b.form.map((/** @type {any} */ f) => ({ role: f.role, start: f.start, bars: f.bars, nth: f.nth | 0, solo: /** @type {number} */ (f.solo) | 0, level: f.level, stop: f.stop, fill: f.fill, bend: f.bend, cyc: f.cyc | 0, ...(f.label ? { label: f.label } : {}), ...(f.with ? { with: f.with } : {}), ...(f.own ? { own: f.own } : {}), ...(f.inner ? { inner: f.inner } : {}), gx: ownMusic(f.pt ? sectionGx(gxOf(f.genre || b.genre), f.pt.slice(1), f.pt[0]) : gxOf(f.genre || b.genre), f.own, f.start) }));
  const form = { secs, total: b.bars, peak: peakOf(secs) };
  const H = b.harm.map((h, i) => {
    const s = secs.find((x, k) => i >= x.start && (k + 1 >= secs.length || i < secs[k + 1].start)) || secs[0], gx = s.gx;
    /** @param {string} t */
    const parse = t => t.split('.').map(Number);
    const [c1, c2] = (b.chords[i] || '').split('|');
    return /** @type {BandHarm} */ ({ r: h[0], r2: h[1], a: h[3] || 0, a2: h[4] || 0, lean: !!h[2], split: h[0] !== h[1] || !!c2, pc: parse(c1), pc2: c2 ? parse(c2) : parse(c1), mode: gx.mode });   // (the next bar's below)
  });
  return { K, form, H: leadOn(H) };
}
/** A track's own step in steps of the bar (B.pulse): 1 where it keeps the meter's, 2 for eighths in 4/4
 * @param {{ div?: number }} tr @param {{ steps: number, transport: number }} pulse */
const stepIn = (tr, pulse) => { const r = (B.ARP_STEPS[tr.div ?? 1] || 1) * pulse.steps / pulse.transport; return Math.abs(r - 1) < 1e-9 ? 1 : r; };
/** a chord's beats as the engine reads them: a sixteenth at least (Chords.cpp) @param {{ beats?: number }} c */
const beatsOf = c => clamp(c.beats ?? 4, .25, 256);
/** the chord at a beat of a sequence that goes round @template {{ beats?: number }} C @param {C[]} chords @param {number} beat @returns {C | undefined} */
const chordAtBeat = (chords, beat) => {
  let x = mod(beat, chords.reduce((sum, c) => sum + beatsOf(c), 0));
  return chords.find(c => { if (x < beatsOf(c) - 1e-9) return true; x -= beatsOf(c); return false; }) || chords[chords.length - 1];
};
// the notes a track plays, bar by bar of the band's song (to listen to): its pattern in each section's scene, looped. Times
// and lengths are in steps of the bar, whatever the track's own step is
/** @param {BandSong} song @param {BandSongCtx} K @param {number | null | undefined} t @param {boolean} [whole] with each note's timing, slide, accent and chance too @returns {BandNote[][]} */
function barsOfTrack(song, K, t, whole = false) {
  const out = /** @type {BandNote[][]} */ ([]), BN = K.BN;
  if (t == null || t < 0 || !song.tracks[t]) return out;
  const tr = song.tracks[t], form = unitsOfBand(song);
  const follows = (tr.follow === 'DEGREE' || tr.follow === 'SEMITONE') && tr.mode !== 3, ops0 = follows ? scaleOps(song.key, song.scale) : null;
  const ops = tr.follow === 'SEMITONE' ? { follow: /** @param {number} n @param {BandChordRoot} ch @param {BandChordRoot} home */ (n, ch, home) => n + (ch.lift - home.lift) + near6s(mod(ch.root - ch.lift, 12) - mod(home.root - home.lift, 12)) } : ops0;
  const pulse = B.pulse(K.meter), sixteenths = pulse.transport / BN, own = stepIn(tr, pulse), D = own * sixteenths;
  (song.sections || []).forEach((sec, si) => {
    const sc = (song.scenes || []).find(x => x.id === sec.scene), f = form[si];
    if (!sc || !f) return;
    const pat = tr.patterns[(sc.pats || [])[t]]; if (!pat || !(pat.len > 0)) return;
    const pr = (song.progs || []).find(p => p.id === sc.prog) || (song.progs || [])[0];
    const home = follows && pr?.chords.length ? chordRoot(pr.home || pr.chords[0], song.key, song.scale) : null;
    const start = f.start * BN, steps = f.bars * BN;
    const at = { song, tr, drum: tr.mode === 3, before: (pat.subs || []).some(u => u.life) && root.S88Edits ? root.S88Edits.playsBefore(/** @type {any} */ (song), t, si) : 0 };
    for (let pass = 0; pass * pat.len * own < steps - 1e-6; ++pass) B.notesAtPass(pat, pass, at).forEach(n => {
      const k = pass * pat.len + n.s, step = k * own;
      if (step >= steps - 1e-6) return;
      const abs = start + step, bar = Math.floor(abs / BN + 1e-9);
      let pitch = n.n;
      if (home && ops && pr) { // as it sounds: moved from the home chord to the chord it is struck over, in its own bar of the engine's
        const q = k * D, from = Math.floor(q / 16 + 1e-9) * 16, struck = Math.floor(q + clamp(n.o || 0, -100, 100) / 100 * D + 1e-6);
        const c = chordAtBeat(pr.chords, clamp(struck, from, from + 15) / 4);
        if (c) pitch = /** @type {{ follow: (n: number, ch: BandChordRoot, home: BandChordRoot) => number }} */ (ops).follow(n.n, chordRoot(c, song.key, song.scale), home);
      }
      (out[bar] = out[bar] || []).push({ ...(whole ? n : {}), ...(whole && own !== 1 && n.o ? { o: n.o * own } : {}), s: abs - bar * BN, n: pitch, l: n.l * own, v: n.v });
    });
  });
  return out;
}
B.flatten = (song, t, whole = false) => barsOfTrack(song, songCtx((song.band && song.band.meter) || '44', song.key), t, whole);
// The effects spaceSong took away for one shared space, and each track's sends to them, put back on buses of their own. In place.
/** @param {BandBuiltSong} out */
function restoreSpace(out) {
  const sp = out.band && out.band.space, Q = buses88(), list = out.buses;
  if (!sp || !list) return;
  sp.fx.forEach((f, i) => {
    if (!f || !Q.NAMES[f.type] || list.length >= 16 || list.some(b => Q.kindOf(b) === (i ? 'colour' : 'echo'))) return;
    const k = list.push({ name: Q.NAMES[f.type] || f.type, level: f.ret || 0, inserts: [{ mode: 0, on: 1, ...Q.effect(f, f.type) }] }) - 1;
    sp.was.forEach((w, t) => { const tr = out.tracks[t]; if (tr) { tr.sends = Array.from({ length: list.length }, (_, q) => (tr.sends || [])[q] || 0); tr.sends[k] = w[i] || 0; } });
  });
  delete out.band.space;
}
/** @param {BandSong} song @returns {song is BandBuiltSong} */
function hasArrangement(song) { return !!(song.band?.form && song.band.harm); }
B.addMember = (song, o) => {
  o = o || {};
  const m = typeof o.role === 'number' ? o.role : ['drums', 'bass', 'keys', 'lead'].indexOf(String(o.role || 'drums').toLowerCase());
  if (m < 0) throw new Error('Choose drums, bass, keys or lead');
  const out = clone(song);
  if (!hasArrangement(out)) throw new Error('Not a band song. Build one first');
  const { K, form, H } = fromBand(out);
  let g = B.genre(o.genre || out.band.genre); if (g && !o.genre) g = B.rollGenre(g, out.band.seed >>> 0, out.band.takes);
  if (!g) throw new Error('no genre ' + o.genre);
  const themes = /** @type {(string | null)[]} */ ([null, null, null, null]); if (o.theme) themes[m] = o.theme;
  const gx = genreCtx(g, themes, K.BN);
  gx.forceKit = true; gx.flags.delete('NOKIT');        // (a drummer asked for plays, whatever the genre says)
  const seed = (o.seed == null ? 1 : o.seed) >>> 0;
  // the new member plays its genre's part over the song's own sections: the song's roles and chords, its themes
  const secs = form.secs.map(s => Object.assign({}, s, { gx: Object.assign({}, gx, { mode: s.gx.mode, modeName: s.gx.modeName, subj: m === 0 ? gx.subj : s.gx.subj,
    follow: s.gx.chant && m !== 0 ? 'NONE' : gx.follow, cycles: s.gx.cycles, plan: s.gx.plan }) }));
  const form2 = { secs, total: form.total, peak: form.peak };
  const lift = out.band.lift || null;
  const listen = [0, 1, 2, 3].map(k => { if (k === m) return null; const L = barsOfTrack(out, K, (out.band.members || [])[k]); if (lift) L.forEach((ns, b) => { if (b >= lift.bar && ns) ns.forEach(x => x.n -= lift.by); }); return L; });
  const res = composer(K, form2, H, seed)([m], listen);
  // the ear: a member joining a song it was not written with keeps to the song's scale and steps off a semitone
  // clash with what the others sound on the beat (they were there first)
  if (m) {
    const [low = 0, high = 127] = B.castRange(g, m);
    const BN = K.BN, BT = K.BT, secOf = /** @param {number} b */ b => form.secs.find((x, k) => b >= x.start && (k + 1 >= form.secs.length || b < form.secs[k + 1].start)) || form.secs[0];
    res.bars[m] = res.bars[m].map((ns, bar) => (ns || []).map(x => {
      const sgx = secOf(bar).gx, h = H[bar], pc = x.s >= BN / 2 && h.split ? h.pc2 : h.pc;
      /** @param {number} p */
      const ok = p => { const q = mod(p - K.key, 12); return sgx.mode.includes(q) || sgx.subj.includes(q) || pc.includes(q); };
      const beats = /** @type {number[]} */ ([]); for (let st = x.s; st < Math.min(BN, x.s + x.l); ++st) if (st % BT === 0) beats.push(st);
      const others = /** @type {Set<number>} */ (new Set()); beats.forEach(st => listen.forEach(L => ((L && L[bar]) || []).forEach(y => { if (y.s <= st && y.s + y.l > st) others.add(mod(y.n, 12)); })));
      /** @param {number} p */
      const bad = p => p < low || p > high || !ok(p) || others.has(mod(p + 1, 12)) || others.has(mod(p + 11, 12));
      if ((m === 1 && g.practice === 'DRONE') || !bad(x.n)) return x;
      for (let d = 1; d <= 3; ++d) for (const c of [x.n - d, x.n + d]) if (!bad(c) && pc.includes(mod(c - K.key, 12))) return Object.assign({}, x, { n: c });
      for (let d = 1; d <= 3; ++d) for (const c of [x.n - d, x.n + d]) if (!bad(c)) return Object.assign({}, x, { n: c });
      return x;
    }));
  }
  if (lift && m) applyLift(res.bars, lift, [m], () => B.castRange(g, m));
  if (m && lowArrangement(g, B.soundFor(g, m))) keepLow(res.bars[m], form.secs, K.BN);
  const t = trackFor(out, o.track == null ? 'new' : o.track, m);
  if (t < 0) throw new Error('Sixteen tracks is the most');
  const tr = out.tracks[t];
  tr.patterns = []; tr.cur = 0; tr.div = K.meter === '128' ? 3 : 1;
  const units = out.band.units ? { secs: out.band.units.map(u => Object.assign({}, form2.secs[u.si], { start: u.start, bars: u.bars, si: u.si })), total: form.total } : unitsOf(K, form2);
  const mine = writeMember(out, K, units, t, res.bars[m]);
  dress(out, t, m, g, gx, o);
  { const pr = out.band && out.band.produced; if (pr && pr.reverbScale < 1 && tr.sends) tr.sends[0] = Math.round(tr.sends[0] * pr.reverbScale); } // (the song's reverb budget)
  if (singleSpace(g)) tr.sends[1] = tr.sends[2] = 0;
  if (!singleSpace(g)) restoreSpace(out); // (one shared space was for an acoustic ensemble: this member is not one)
  { const Q = buses88(), list = out.buses || [], was = tr.sends || [], at = ['space', 'echo', 'colour'].map(kind => list.findIndex(b => Q.kindOf(b) === kind)); tr.sends = Q.sent(was, at, list.length); } // (written as the band writes them, the reverb first: to the song's buses)
  tr.follow = 'OFF'; // (written as it sounds over the song's chords)
  tr.cur = Math.max(0, mine.find(p => p >= 0) || 0);
  // every track's pattern per section (from the scenes the sections play), the new one's in: the scenes made again
  const perTrack = /** @type {Map<number, number[]>} */ (new Map()), ofSec = /** @type {(string | undefined)[]} */ ([]);
  (out.sections || []).forEach((sec, si) => { const sc = /** @type {Partial<Scene>} */ ((out.scenes || []).find(x => x.id === sec.scene) || {}); ofSec[si] = sc.prog; });
  for (let u = 0; u < out.tracks.length; ++u)
    perTrack.set(u, u === t ? mine : (out.sections || []).map(sec => { const sc = (out.scenes || []).find(x => x.id === sec.scene); return sc && sc.pats && sc.pats[u] != null ? sc.pats[u] : -1; }));
  scenesAndSections(out, K, units, perTrack, ofSec);
  out.band.units = units.secs.map(u => ({ start: u.start, bars: u.bars, si: u.si }));
  finishPatterns(out);
  out.band.members = (out.band.members || [-1, -1, -1, -1]).slice();
  out.band.added = (out.band.added || []).concat([{ role: /** @type {BandMemberRole[]} */ (['drums', 'bass', 'keys', 'lead'])[m], genre: g.name, track: t, seed }]);
  if (out.band.members[m] < 0 || o.replace) out.band.members[m] = t;
  if (out.band.words && out.band.members[m] === t) out.band.words = out.band.words.map((w, bar) => { const x = (w || []).slice(); x[m] = res.words[bar] ? res.words[bar][m] : ''; return x; });
  return out;
};
// ======================================================================= reading a song back
// Compare structural variation at matching musical positions. A longer intro
// should never make every bar of the verse look different. Compare written
// attacks after SUB expansion and following, before probability and audio FX.
/** @param {BandNote[]} notes */
function attacks(notes) {
  return [...new Set(notes.map(x => x.s))].sort((a, b) => a - b);
}
/** Top note per onset, relative to the first one. A key change alone leaves
 * the shape intact. One attack has no interval to measure. @param {BandNote[]} notes */
function lineShape(notes) {
  const top = new Map();
  for (const x of notes) top.set(x.s, Math.max(top.get(x.s) ?? -1, x.n));
  if (top.size < 2) return null;
  const ns = [...top.keys()].sort((a, b) => a - b).map(s => /** @type {number} */ (top.get(s)));
  return strHash(ns.map(n => n - ns[0]).join(','));
}
B.seedProfile = song => {
  const b = song.band;
  const [drums, bass, keys, lead] = b.members.map(t => B.flatten(song, t));
  const rows = /** @type {BandSeedProfile['rows']} */ (new Map());
  const occurrences = /** @type {Map<string, number>} */ (new Map());
  for (const f of b.form) {
    const nth = occurrences.get(f.role) || 0;
    occurrences.set(f.role, nth + 1);
    for (let k = 0; k < f.bars; k++) {
      const i = f.start + k, d = drums[i] || [], l = lead[i] || [];
      const parts = [bass[i] || [], keys[i] || [], l];
      const grid = parts.map(p => attacks(p).join(','));
      rows.set([f.role, nth, k].join('/'), {
        drums: d.length ? strHash(d.map(x => x.s * 128 + x.n).sort((a, b) => a - b).join(',')) : null,
        rhythm: grid.some(Boolean) ? strHash(grid.join('/')) : null,
        harmony: strHash(b.harm[i].join(',') + '/' + b.chords[i]),
        bass: grid[0] ? strHash(grid[0]) : null,
        lead: grid[2] ? strHash(grid[2]) : null,
        shape: lineShape(l),
        texture: [d, ...parts].reduce((mask, p, j) => mask | (p.length ? 1 << j : 0), 0)
      });
    }
  }
  return { rows, genre: b.genre, meter: b.meter, seed: b.seed, form: b.form.map(f => f.role + '/' + f.bars).join(' ') };
};
B.seedDifference = (before, after) => {
  if (before.genre !== after.genre || before.meter !== after.meter) return null;
  /** @param {keyof BandBarPrint} field */
  const changes = field => {
    let compared = 0, changed = 0;
    for (const [slot, row] of after.rows) {
      const a = before.rows.get(slot)?.[field], b = row[field];
      if (a == null || b == null) continue;
      compared++;
      if (a !== b) changed++;
    }
    return { compared, changed };
  };
  const texture = changes('texture');
  if (!texture.compared) return null;
  return { form: before.form !== after.form, texture, drums: changes('drums'), rhythm: changes('rhythm'),
    harmony: changes('harmony'), bass: changes('bass'), lead: changes('lead'), shape: changes('shape') };
};
B.chordInfo = song => {
  const b = song.band, BN = B.pulse(b.meter).steps;
  return (bar, step) => { const c = (b.chords[bar] || b.chords[0]).split('|'); return (step >= BN / 2 && c[1] ? c[1] : c[0]).split('.').map(Number); };
};
B.describe = (song, bars, from) => {
  const b = song.band, K = songCtx(b.meter, b.key), BN = K.BN, b0 = from || 0, nb = Math.min(b0 + (bars || 8), b.bars);
  /** @param {number} n */
  const nm = n => NOTE[mod(n, 12)] + (Math.floor(n / 12) - 1);
  const lines = ['# ' + b.genre + '  (' + song.bpm + ' BPM, ' + NOTE[song.key] + ' ' + song.scale + ', ' + (B.pulse(b.meter).name) + ', swing ' + song.swing + ', seed ' + b.seed + ')',
    'form: ' + b.form.map(f => f.role + ' ' + f.bars + (f.stop ? ' (' + f.stop + ')' : '') + (f.genre && f.genre !== b.genre ? ' [' + f.genre + ']' : '')).join(', ') + '  = ' + b.bars + ' bars',
    b.text ? 'text: ' + b.text.ant.join(' / ') + ' // ' + b.text.ps.map(p => p.replace(' |', ' *')).join(' / ') : 'themes: ' + (b.themes || []).join('  |  '), 'progs: ' + (song.progs || []).map(p => p.name + ' ' + p.chords.map(c => c.deg + (c.q && !['MAJ', 'MIN'].includes(c.q) ? c.q.toLowerCase() : '') + (c.beats !== 4 ? '(' + c.beats + ')' : '')).join(' ')).join(' | '),
    'sounds: ' + [0, 1, 2, 3].map(m => b.members[m] >= 0 ? song.tracks[b.members[m]].name + '=' + song.tracks[b.members[m]].sound : '-').join(', ')];
  const per = [0, 1, 2, 3].map(m => barsOfTrack(song, K, b.members[m]));
  if (b0) lines.length = 0, lines.push('  ...from bar ' + (b0 + 1) + ' (' + /** @type {{ role?: string }} */ (b.form.find(f => f.start === b0) || {}).role + '):');
  for (let bar = b0; bar < nb; ++bar) {
    const w = (b.words && b.words[bar]) || [];
    lines.push('bar ' + (bar + 1) + ': ' + (b.chords[bar] || ''));
    const hits = per[0][bar] || [];
    if (b.members[0] >= 0) lines.push('  drums ' + (w[0] || '').padEnd(8) + LANES.split('').map((k, i) => { const a = Array(BN).fill('.'); hits.forEach(x => { if (x.n === i) a[Math.floor(x.s)] = x.v > 100 ? 'X' : 'x'; }); return a.includes('x') || a.includes('X') ? k + a.join('') : ''; }).filter(Boolean).join(' '));
    ['bass', 'keys', 'lead'].forEach((who, i) => {
      const m = i + 1; if (b.members[m] < 0) return;
      const ns = (per[m][bar] || []).slice().sort((x, y) => x.s - y.s || x.n - y.n), byS = /** @type {Map<number, BandNote[]>} */ (new Map());
      ns.forEach(x => { if (!byS.has(x.s)) byS.set(x.s, []); /** @type {BandNote[]} */ (byS.get(x.s)).push(x); });
      lines.push('  ' + who.padEnd(5) + ' ' + (w[m] || '').padEnd(8) + [...byS].map(([s, xs]) => s + ':' + xs.map(x => nm(x.n)).join('+') + '/' + xs[0].l).join(' '));
    });
  }
  return lines.join('\n') + '\n';
};

// ======================================================================= an empty song to build into
// The DSP-88's chain (docs/STELLATE88.md 3.1) on a song the band made: the slots run A, B, C, as they are, and the echo
// feeds what follows it when that is a reverb (a delay slot with no feed of its own gets B.ECHO_FEED). In place.
B.ECHO_FEED = 30;
B.chainFx = song => {
  if (!song || !Array.isArray(song.fx)) return song;
  const fx = /** @type {BandFx[]} */ (song.fx);   // (fxFor's: three)
  const o = song.fxOrder, order = Array.isArray(o) && o.length === 3 && [0, 1, 2].every(k => o.includes(k)) ? o : [0, 1, 2];
  order.forEach((k, i) => {
    const f = fx[k]; if (!f || f.feed != null || !ECHO_TYPES.includes(f.type)) return;
    const next = order.slice(i + 1).map(q => fx[q]).find(x => x && x.type && x.type !== 'OFF');
    f.feed = next?.type === 'VERBLAB' ? B.ECHO_FEED : 0;
  });
  return song;
};
// The send slots moved: slot i becomes what slot from[i] was, and everything that names a slot follows it (the sends of
// every track, group and pad, their pre-fader switches, and the lanes and routes to SEND, FEED, FX and PAD n SEND); the
// chain then runs A, B, C (no fxOrder). In place.
/** @param {any} song @param {number[]} from */
B.moveSlots = (song, from) => {
  if (!song || !Array.isArray(song.fx) || song.fx.length !== 3) return song;
  const L = 'ABC', to = [0, 1, 2].map(k => from.indexOf(k)), perm = (/** @type {any[]} */ a) => from.map(k => a[k]);
  const NAMED = /^(SEND|FEED|FX|PAD [1-8] SEND) ([ABC])( P[1-4])?$/, SKIP = ['name', 'lyric', 'words', 'text', 'about'];
  /** @param {any} x @returns {any} */
  const walk = x => {
    if (Array.isArray(x)) { for (let i = 0; i < x.length; ++i) x[i] = walk(x[i]); return x; }
    if (x && typeof x === 'object') {
      for (const k of Object.keys(x)) {
        if (SKIP.includes(k)) continue;
        if ((k === 'sends' || k === 'sendPre') && Array.isArray(x[k]) && x[k].length === 3) x[k] = perm(x[k]);
        x[k] = walk(x[k]);
      }
      return x;
    }
    if (typeof x === 'string') { const m = NAMED.exec(x); if (m) return m[1] + ' ' + L[to[L.indexOf(m[2])]] + (m[3] || ''); }
    return x;
  };
  const fx = song.fx; delete song.fx;
  walk(song);
  song.fx = perm(fx);
  delete song.fxOrder; delete song.fxPin;
  return song;
};
// The band writes its slots as A the reverb, B the delay, C the colour; a song it hands over has them as the chain
// plays them, the reverb last: A the delay, B the colour, C the reverb
B.BAND_SLOTS = [1, 2, 0];
B.initTrack = (i, o) => Object.assign({ name: 'TRACK ' + (i + 1), color: ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'TEAL', 'SKY', 'PURPLE', 'PINK'][i % 8],
  mode: 0, patch: null, kit: null, lyric: '', level: 80, pan: 0, sends: [0, 0, 0], mute: 0, solo: 0,
  patterns: [{ name: 'A', len: 16, notes: [], mangles: [], lanes: [] }], cur: 0, div: 1, groove: 0, human: 0, midiCh: i + 1,
  inserts: [] }, o);
B.initSong = n => {
  const song = buses88().buildReturns({ v: 5, name: 'NEW SONG', bpm: 120, swing: 50, swingDiv: 16, key: 0, scale: 'MINOR', master: 85,
  tracks: Array.from({ length: n == null ? 4 : n }, (_, i) => B.initTrack(i)), scenes: [], sections: [], progs: [], fx: [
    {"type":"DELAYLAB","p":[59.749375,36,85,0,0,67,0,0,0,100,15,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],"mix":100,"gain":1.5,"ret":70,"feed":30},
    {"type":"MODLAB","p":[57.679282,26,85,50,100,0,50,50,50,8.333333,0,24,52,50,67,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],"mix":100,"gain":14.358,"ret":60,"feed":0},
    {"type":"VERBLAB","p":[60.041212,59,25,100,18.181818,50,30,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,88.37209,16,80,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],"mix":100,"ret":80,"feed":0}],
  limits: {}, perform: { smooth: 'STEP' }, tables: [] });
  const buses = song.buses.map(bus => ({ ...bus, inserts: (bus.inserts || []).map(slot => ({
    ...slot, type: slot.type ?? 'OFF', p: slot.p ?? [], mix: slot.mix ?? 100, mode: slot.mode ?? 0, on: slot.on ?? 1
  })) }));
  return { ...song, buses };
};
B.defaultMembers = song => {
  const T = song.tracks || [], used = /** @type {number[]} */ ([]);
  /** @param {RegExp} re */
  const find = re => { const i = T.findIndex((t, k) => re.test(t.name || '') && !used.includes(k)); if (i >= 0) used.push(i); return i >= 0 ? i : 'new'; };
  const d = T.findIndex(t => t.mode === 3); if (d >= 0) used.push(d);
  return [d >= 0 ? d : 'new', find(/BASS/), find(/KEY|PIANO|ORGAN|GUITAR|PAD|CHORD|EP\b/), find(/LEAD|SING|VOX|VOICE|MELOD|CHOIR/)];
};

// ======================================================================= the browser: the genres and presets load themselves

// ======================================================================= MORE LIKE (docs/STELLATE88.md 18)
// A song moved toward another genre by an AMOUNT, its identity kept (its chord sequences' roots and functions, its
// themes' contours, its sections, its lyrics). What the target genre is comes from a song the band builds in it (the
// same seed): its tempo, swing, members' velocities, note lengths, register, rhythm and density, its drum lanes, its
// chord vocabulary, its instruments and its production. Continuous things move by AMOUNT; each discrete choice flips
// when its own hash falls under AMOUNT. (JOURNEYs, a section a genre, were removed: docs/STELLATE88.md 34.)
/** @param {...number} a */
const h01 = (...a) => hash(...a) / 4294967296;
/** @param {number[]} a */
const median = a => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
/** @param {number[]} a */
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
/** @param {number[]} a */
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))) || 1; };
// a song's members: the band's, or by what the tracks are (a DRUMS track; the lowest line the bass; the highest, or a
// singer, the lead; the rest keys)
/** @param {BandSong} song @returns {number[]} */
function membersOf(song) {
  const n = song.tracks.length, mem = new Array(n).fill(-1);
  const b = /** @type {BandRecord} */ (song.band || {});
  (b.members || []).forEach((t, m) => { if (t >= 0 && t < n) mem[t] = m; });
  (b.added || []).forEach(x => { const m = ['drums', 'bass', 'keys', 'lead'].indexOf(x.role); if (x.track >= 0 && x.track < n && m >= 0 && mem[x.track] < 0) mem[x.track] = m; });
  (b.layers || []).forEach(x => { if (x.track >= 0 && x.track < n && mem[x.track] < 0) mem[x.track] = -2; }); // (a doubled chair is no member)
  const pitch = song.tracks.map(t => median(/** @type {number[]} */ ([]).concat(...(t.patterns || []).map(p => (p.notes || []).map(x => x.n)))));
  const free = song.tracks.map((t, i) => i).filter(i => mem[i] === -1);
  free.forEach(i => { if (song.tracks[i].mode === 3) mem[i] = 0; });
  const pitched = free.filter(i => mem[i] === -1 && (song.tracks[i].patterns || []).some(p => (p.notes || []).length));
  if (pitched.length) {
    const lo = pitched.reduce((a, i) => pitch[i] < pitch[a] ? i : a, pitched[0]);
    if (!mem.includes(1)) mem[lo] = 1;
    const sing = pitched.find(i => mem[i] < 0 && voiceOp(song.tracks[i].patch));
    const hi = sing != null ? sing : pitched.filter(i => mem[i] < 0).reduce((a, i) => a < 0 || pitch[i] > pitch[a] ? i : a, -1);
    if (hi >= 0 && !mem.includes(3)) mem[hi] = 3;
    pitched.forEach(i => { if (mem[i] < 0) mem[i] = 2; });
  }
  return mem.map(m => m === -2 ? -1 : m);
}
B.membersOf = membersOf;
// which genre a song is: its own (song.band.genre), else the nearest by tempo, swing, kit, scale and instruments
B.inferGenre = song => {
  const own = song.band && song.band.genre && BY.has(song.band.genre) ? song.band.genre : null;
  if (own) return { name: own, inferred: false, why: 'the band built it' };
  const mem = membersOf(song), kitTrack = mem.indexOf(0), kit = kitTrack >= 0 ? song.tracks[kitTrack].sound || '' : '';
  const sounds = new Set(/** @type {(string | null | undefined)[]} */ ([]).concat(...song.tracks.map(t => [t.sound, t.patch && t.patch.name].filter(Boolean))));
  const scale = song.scale || 'MINOR', bpm = song.bpm || 120, swing = (song.swing || 50) - 50;
  let best = /** @type {{ s: number, g: BandGenre } | null} */ (null);
  for (const { name } of GENRES) {
    const g = /** @type {BandGenre} */ (BY.get(name)); let s = Math.abs(bpm - g.bpm) / 12 + Math.abs(swing * 4 - (g.swing | 0)) / 40;
    if ((SCALE_NAME[g.mode] || 'MINOR') !== scale) s += 1.2;
    const nokit = (g.flags || []).includes('NOKIT') || B.isChant(g);
    if (kit && B.kitFor(g) === kit) s -= 1.5;
    if (kitTrack >= 0 && nokit) s += 3; else if (kitTrack < 0 && !nokit) s += 0.8;
    for (let m = 1; m < 4; ++m) if (sounds.has(B.soundFor(g, m))) s -= 1.2;
    if (!best || s < best.s) best = { s, g };
  }
  const g = /** @type {{ s: number, g: BandGenre }} */ (best).g;   // (the genres are there)
  return { name: g.name, inferred: true, why: 'its tempo ' + bpm + ' (' + g.name + ' ' + g.bpm + '), ' + scale.toLowerCase() + (kit ? ', the ' + kit + ' kit' : '') + ', its instruments' };
};
// a genre's place in Stellate's genre space (x, y in genres.json): the target's neighbourhood
/** @param {string} name @returns {number[]} */
const posOf = name => { const g = NAMES.get(name); return g ? [g.x || 0, g.y || 0] : [0, 0]; };
// what a genre's member plays: from a song the band builds in it
/** @param {BandPatternNote[]} notes @returns {Omit<BandStats, 'perBar'>} */
function statsOf(notes) {
  return { n: notes.length, v: notes.map(x => x.v || 100), l: notes.map(x => x.l || 1), p: notes.map(x => x.n), on: notes.map(x => mod(x.s, 16)) };
}
/** @param {BandSong} song @param {number} t @returns {(BandPatternNote & { len: number })[]} */
function memberNotes(song, t) { return /** @type {(BandPatternNote & { len: number })[]} */ ([]).concat(...(/** @type {Partial<BandTrack>} */ (song.tracks[t] || {}).patterns || []).map(p => (p.notes || []).map(x => Object.assign({ len: p.len }, x)))); }
/** @param {string} name @param {number} seed @param {Map<string, BandRef>} cache @returns {BandRef} */
function refOf(name, seed, cache) {
  const key = name + '/' + seed;
  if (cache.has(key)) return /** @type {BandRef} */ (cache.get(key));
  const R = B.build(null, { genre: name, seed });
  const mem = membersOf(R), byM = [-1, -1, -1, -1];
  mem.forEach((m, t) => { if (m >= 0 && byM[m] < 0) byM[m] = t; });
  const bars = (R.sections || []).reduce((a, s) => a + s.bars * (s.repeat || 1), 0) || 1;
  const stats = byM.map(t => t < 0 ? null : Object.assign(statsOf(memberNotes(R, t)), { perBar: memberNotes(R, t).length / Math.max(1, (R.tracks[t].patterns || []).reduce((a, p) => a + p.len / 16, 0)) }));
  // the drums' main pattern: the one the longest section plays
  let drum = /** @type {BandPattern | null} */ (null);
  if (byM[0] >= 0) {
    const counts = /** @type {Map<number, number>} */ (new Map());
    (R.sections || []).forEach(s => { const sc = (R.scenes || []).find(x => x.id === s.scene); const p = sc && sc.pats ? sc.pats[byM[0]] : -1; if (p >= 0) counts.set(p, (counts.get(p) || 0) + s.bars * (s.repeat || 1)); });
    const p = [...counts].sort((a, b) => b[1] - a[1])[0];
    drum = p ? R.tracks[byM[0]].patterns[p[0]] : null;
  }
  const vocab = new Set(/** @type {string[]} */ ([]).concat(...(R.progs || []).map(p => (p.chords || []).map(c => c.q))));
  const out = { R, g: /** @type {BandGenre} */ (BY.get(name)), byM, stats, drum, vocab, bars };
  cache.set(key, out);
  return out;
}
// a chord in the target's vocabulary over the same root (its function kept): the target's way of voicing a triad
/** @param {string} q @param {string} style @param {boolean} dom */
function respell(q, style, dom) {
  if (q && !QTONES[q] && chordSteps(q)) return q;
  const minor = ['MIN', 'M7', 'MIN9', 'M6'].includes(q), dim = q === 'DIM' || q === 'M7B5';
  if (style === 'PLAIN') return dim ? 'DIM' : q === 'AUG' ? 'AUG' : q === '5' ? '5' : minor ? 'MIN' : 'MAJ';
  if (style === 'NINE') return dim ? 'M7B5' : minor ? 'MIN9' : dom ? '9' : 'ADD9';
  return dim ? 'M7B5' : minor ? 'M7' : dom || style === 'DOM7' ? '7' : 'MAJ7'; // SEVENS, JAZZ, DOM7
}
// a pitched pattern moved toward the target member's playing (amount a), its contour kept
/** @param {BandPattern} p @param {BandStats | null} S @param {BandStats | null} T @param {number} a @param {number} seed @param {number} salt @returns {BandPattern} */
function movePattern(p, S, T, a, seed, salt) {
  if (!S || !T || !T.n || !S.n || !a) return p;
  const q = clone(p);
  const vm = mean(S.v), vs = sd(S.v), tm = mean(T.v), ts = sd(T.v);
  const lr = clamp(mean(T.l) / Math.max(0.25, mean(S.l)), 0.25, 4);
  // the register: whole octaves toward the target's (the contour as it is)
  const dc = median(T.p) - median(S.p), oct = Math.abs(dc) >= 7 && h01(seed, salt, 1) < a ? Math.round(dc / 12) * 12 : 0;
  // the rhythm: the target's onsets (a step histogram), a note moving to a neighbouring step the target uses
  const hist = new Array(16).fill(0); T.on.forEach(o => hist[o]++);
  const used = new Set(q.notes.map(x => x.s));
  const dens = T.perBar / Math.max(0.25, S.perBar);
  q.notes = q.notes.filter((x, i) => !(dens < 0.7 && mod(x.s, 4) !== 0 && h01(seed, salt, 2, i) < a * (1 - dens)));
  q.notes.forEach((x, i) => {
    x.v = clamp(Math.round(x.v + ((tm + ((x.v || 100) - vm) * ts / vs) - x.v) * a), 1, 127);
    x.l = clamp(Math.round(x.l * (1 + (lr - 1) * a) * 4) / 4, 0.25, 256); // (a note at most 256 steps, the schema's: MORE LIKE again and again stretched past it)
    x.n = clamp(x.n + oct, 0, 127);
    const st = mod(x.s, 16);
    if (!hist[st] && h01(seed, salt, 3, i) < a) for (const d of [1, -1]) {
      const to = x.s + d;
      if (to >= 0 && to < q.len && hist[mod(to, 16)] && !used.has(to)) { used.delete(x.s); x.s = to; used.add(to); break; }
    }
  });
  // busier: a long note re-struck on the target's next onset (the same pitch)
  if (dens > 1.4) {
    const add = /** @type {BandPatternNote[]} */ ([]);
    q.notes.forEach((x, i) => {
      if (x.l < 2 || h01(seed, salt, 4, i) >= a * Math.min(1, dens - 1)) return;
      for (let d = 1; d < x.l; ++d) { const st = x.s + d; if (hist[mod(st, 16)] && !used.has(st)) { const half = Object.assign({}, x, { s: st, l: x.l - d }); x.l = d; add.push(half); used.add(st); break; } }
    });
    q.notes = q.notes.concat(add);
  }
  q.notes.sort((x, y) => x.s - y.s || x.n - y.n);
  // its SUBs (section 19) come along: each moves by the register, and its variants' notes take the same velocity and
  // length (their rhythm is their own: the variation)
  (q.subs || []).forEach(u => {
    u.lo = clamp(u.lo + oct, 0, 127); u.hi = clamp(u.hi + oct, u.lo, 127);
    u.vars.forEach(v => v.notes.forEach(x => { x.v = clamp(Math.round(x.v + ((tm + ((x.v || 100) - vm) * ts / vs) - x.v) * a), 1, 127); x.l = clamp(Math.round(x.l * (1 + (lr - 1) * a) * 4) / 4, 0.25, 256); }));
  });
  return q;
}
// the drums: each lane (kick, snare, hats ...) the target's when its hash falls under the amount (a SUB comes along as it
// is: the lane's new hits that land in it are its shown variant)
/** @param {BandPattern} p @param {BandPattern | null} D @param {number} a @param {number} seed @param {number} salt @returns {BandPattern} */
function moveDrums(p, D, a, seed, salt) {
  if (!D || !a) return p;
  const q = clone(p), RL = D.len || 16;
  for (let lane = 0; lane < 8; ++lane) {
    if (h01(seed, salt, 5, lane) >= a) continue;
    const theirs = (D.notes || []).filter(x => x.n === lane);
    q.notes = q.notes.filter(x => x.n !== lane);
    for (let s = 0; s < q.len; ++s) theirs.filter(x => x.s === mod(s, RL)).forEach(x => q.notes.push(Object.assign({}, x, { s })));
  }
  q.notes.sort((x, y) => x.s - y.s || x.n - y.n);
  return q;
}
// MIX IN can replace a chain independently of the patch or the sends. Keep
// the player's curve, but switch it off if the new device has no matching control.
/** @param {BandSong} before @param {BandSong} after */
function matchMixLanes(before, after) {
  after.tracks.forEach((tr, t) => {
    const src = before.tracks[tr.band?.layer?.of ?? t];
    if (!src) return;
    const slots = tr.inserts || [], used = new Set();
    const to = (src.inserts || []).map(old => {
      const i = slots.findIndex((x, k) => !used.has(k) && x && old && x.type === old.type && (x.mode || 0) === (old.mode || 0));
      used.add(i);
      return i;
    });
    for (const p of tr.patterns || []) for (const l of [p, .../** @type {any} */ (p).srcs || []].flatMap(q => q.lanes || [])) {
      const slot = /^INSERT (\d+) (.+)$/.exec(l.dst);
      if (slot) {
        const i = to[Number(slot[1]) - 1];
        if (i >= 0) l.dst = 'INSERT ' + (i + 1) + ' ' + slot[2];
        else l.on = 0;
      }
      if (['CUTOFF', 'RESONANCE'].includes(l.dst) && src.patch?.filter && !tr.patch?.filter) l.on = 0;
      const bus = /^(FX|SEND) ([A-P])/.exec(l.dst);
      if (!bus) continue;
      const i = 'ABCDEFGHIJKLMNOP'.indexOf(bus[2]), a = before.buses?.[i]?.inserts?.[0]?.type, b = after.buses?.[i]?.inserts?.[0]?.type;
      if (!a || a === b) continue;
      const sameDelay = ECHO_TYPES.includes(a) && !!b && ECHO_TYPES.includes(b);
      const sameSpace = packM()?.isReverbFx(a) && packM()?.isReverbFx(b);
      if (!((sameDelay && (l.dst.endsWith(' P2') || bus[1] === 'SEND')) || (sameSpace && bus[1] === 'SEND'))) l.on = 0;
    }
  });
}
B.moreLike = (song0, o) => {
  o = o || {};
  const song = clone(song0), a = clamp(Number(o.amount) || 0, 0, 100) / 100, seed = (Number(o.seed) | 0) || 1;
  const to = String(o.genre || '').toUpperCase();
  if (!BY.has(to)) throw new Error('no genre ' + to);
  const src = B.inferGenre(song);
  const info = /** @type {BandMoreLikeInfo} */ ({ from: src.name, inferred: src.inferred, why: src.why, to, amount: Math.round(a * 100), seed, sections: [] });
  if (!a) { song.band = Object.assign({}, song.band || {}, { moreLike: info }); return song; }
  const cache = new Map();
  let secs = song.sections || [];
  info.sections = secs.map(() => ({ genre: to }));
  // ---- members the song lacks (a chant's drums and bass): the target's, when their own flip falls under the amount
  const added = /** @type {[number, number][]} */ ([]);
  const Tt = refOf(to, seed, cache), gainEnd0 = a >= 0.5 ? ((Tt.R.mix && Tt.R.mix.gain) || 0) : ((song.mix && song.mix.gain) || 0);
  if (song.band && song.band.form) for (const m of [0, 1]) {
    const have = membersOf(song);
    if (have.includes(m) || Tt.byM[m] < 0 || h01(seed, 31, m) >= a) continue;
    try {
      const before = song.tracks.length, out = B.addMember(song, { genre: to, role: m, seed, track: 'new' });
      if (out.tracks.length <= before) continue;
      Object.keys(song).forEach(k => delete /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (song))[k]); Object.assign(song, out);
      const t = song.tracks.length - 1;
      song.tracks[t].level = clamp(Math.round(song.tracks[t].level * Math.pow(10, -gainEnd0 / 20) * 10) / 10, 1, 100);
      added.push([m, t]);
      info.added = (info.added || []).concat([['drums', 'bass'][m]]);
    } catch (e) { info.addFailed = /** @type {Error} */ (e).message; }
  }
  const mem = membersOf(song);
  const S = refOf(src.name, seed, cache), T0 = Tt;
  // the song's own playing, a member at a time (what it is moved from)
  const own = [0, 1, 2, 3].map(m => { const ts = mem.map((x, t) => x === m ? t : -1).filter(t => t >= 0); const ns = /** @type {BandPatternNote[]} */ ([]).concat(...ts.map(t => memberNotes(song, t))); return ns.length ? Object.assign(statsOf(ns), { perBar: ns.length / Math.max(1, ts.reduce((acc, t) => acc + (song.tracks[t].patterns || []).reduce((x, p) => x + p.len / 16, 0), 0)) }) : null; });
  // ---- the notes, a section at a time: each (track, pattern, genre) moved once, the scenes pointing at the moved ones
  secs = song.sections || [];
  const moved = /** @type {Map<string, number>} */ (new Map()), scenes = song.scenes || [];
  // a scene whose name says nothing (SCENE 3, PART C, A) is named for what it does first (names.js), then the genre goes on
  const vague = scenes.filter(sc => names88().generic(sc.name)), fn = /** @type {Map<string, string>} */ (new Map());
  if (vague.length) names88().sceneNames(Object.assign({}, song, { scenes: scenes.map(sc => vague.includes(sc) ? Object.assign({}, sc, { name: '' }) : sc) }), vague.map(sc => sc.id)).forEach((n, i) => fn.set(vague[i].id, n));
  secs.forEach((sec, si) => {
    const g = to, T = refOf(g, seed, cache), sc = scenes.find(x => x.id === sec.scene);
    if (!sc) return;
    const ga = g === src.name ? 0 : a;
    const pats = (sc.pats || []).map((p, t) => {
      if (p < 0 || !song.tracks[t] || ga === 0) return p;
      const key = t + '/' + p + '/' + g;
      if (moved.has(key)) return /** @type {number} */ (moved.get(key));
      const tr = song.tracks[t], m = mem[t], pat = tr.patterns[p];
      if (!pat || m < 0) return p;
      const salt = hash(t, p, ...g.split('').map(c => c.charCodeAt(0)));
      const np = m === 0 ? moveDrums(pat, T.drum, ga, seed, salt) : movePattern(pat, own[m], T.stats[m], ga, seed, salt);
      let idx = p;
      if (np !== pat) tr.patterns[p] = np; // (in place)
      moved.set(key, idx);
      return idx;
    });
    // the section's genre on its scene's name (ARRANGE shows it): the scene's own name, then the genre and the amount
    const label = g.slice(0, 8).trim() + (ga && g !== src.name ? ' ' + Math.round(ga * 100) : '');
    /** @param {string | undefined} nm */
    const named = nm => { const room = 16 - label.length - 1; return (room > 0 ? (nm || '').slice(0, room).trim() + ' ' : '') + label; };
    const scName = fn.get(sc.id) || sc.name;
    if (!/** @type {Scene & { _moved?: boolean }} */ (sc)._moved) { sc.pats = pats; /** @type {Scene & { _moved?: boolean }} */ (sc)._moved = true; sc.name = named(scName).trim().slice(0, 16); }
    info.sections[si].label = label;
  });
  scenes.forEach(sc => delete /** @type {Scene & { _moved?: boolean }} */ (sc)._moved);
  // ---- the members' instruments, kits and production (each its own flip), and their feel
  const T = T0, lerp = /** @param {number} x @param {number} y */ (x, y) => x + (y - x) * a;
  // the target's neighbourhood's instruments for each member (its family and the ten genres nearest it on the map: a
  // song with more tracks than the band's four takes them from here)
  const tp = posOf(T.g.name), near10 = GENRES.slice().sort((x, y) => Math.hypot(x.x - tp[0], x.y - tp[1]) - Math.hypot(y.x - tp[0], y.y - tp[1])).slice(0, 10);
  const fam = GENRES.filter(x => B.tagOf(x) === B.tagOf(T.g) || x.name === T.g.name || near10.includes(x));
  const famSounds = [0, 1, 2, 3].map(m => [...new Set(fam.map(x => B.soundFor(/** @type {BandGenre} */ (BY.get(x.name)), m)))].filter(n => m === 0 ? named(PRESETS.kits, n) : named(PRESETS.patches, n)));
  info.family = B.tagOf(T.g);
  const firstOf = [0, 1, 2, 3].map(m => mem.indexOf(m));
  // the levels: a song's faders sit against its master gain (the leveller's); the target's against its own
  const gainNow = (song.mix && song.mix.gain) || 0, gainEnd = a >= 0.5 ? ((T.R.mix && T.R.mix.gain) || 0) : gainNow;
  /** @param {number} lv */
  const toEnd = lv => clamp(Math.round(lv * Math.pow(10, -gainEnd / 20) * 10) / 10, 1, 100); // (a target level into the song's domain)
  song.tracks.forEach((tr, t) => { if (mem[t] < 0 || gainEnd === gainNow) return; tr.level = clamp(Math.round(tr.level * Math.pow(10, (gainNow - gainEnd) / 20) * 10) / 10, 1, 100); });
  // the sends' effects: its own in place of the ones that do the same work, or the tracks' sends to those there are
  const ends = T.R, sendsFlip = h01(seed, 23) < a, into = sendsFlip ? buses88().takeReturns(song, ends) : buses88().like(ends, song);
  song.tracks.forEach((tr, t) => {
    const m = mem[t] ?? -1; if (m < 0) return;
    let rt = /** @type {BandTrack} */ (T.byM[m] >= 0 ? T.R.tracks[T.byM[m]] : null); if (!rt) return;   // (none: back)
    const extra = firstOf[m] !== t;
    if (extra && famSounds[m].length) { // another of the member's tracks: the family's other instruments, its own inserts kept
      const name = famSounds[m][hash(seed, t, 14) % famSounds[m].length];
      const pr = m === 0 ? named(PRESETS.kits, name) : named(PRESETS.patches, name);   // (famSounds: presets that are there)
      rt = Object.assign({}, rt, m === 0 ? { kit: /** @type {BandKitPreset} */ (pr).kit, patch: /** @type {BandKitPreset} */ (pr).kit[0], sound: name } : { patch: /** @type {BandPatchPreset} */ (pr).patch, sound: name, inserts: tr.inserts || [] });
    }
    tr.human = Math.round(lerp(tr.human || 0, rt.human || 0)); tr.groove = Math.round(lerp(tr.groove || 0, rt.groove || 0));
    const sings = !!voiceOp(tr.patch) || !!tr.lyric;
    if (h01(seed, t, 11) < a && !(sings && !voiceOp(rt.patch))) { // the instrument (a singer stays a singer)
      if (m === 0) { tr.kit = clone(rt.kit); tr.patch = clone(rt.patch); } else { tr.patch = clone(rt.patch); if (tr.mode !== 3) tr.mode = rt.mode; }
      const base = T.R.tracks[T.byM[m]], trimD = soundTrim(rt.sound, m) - soundTrim(base.sound, m);
      tr.level = toEnd(base.level * Math.pow(10, trimD / 20)); // (the new instrument at the target's level for it)
      tr.sound = rt.sound;
    } else if (sings && !voiceOp(rt.patch) && h01(seed, t, 11) < a && castable(tr.sound)) castVoice(tr.patch, B.vocalStyleFor(T.g, tr.sound), m === 3 ? 3 : 2, tr.sound); // (a singer the target has no singer for: its voice cast the target's way, section 27)
    if (h01(seed, t, 12) < a) {
      tr.sends = buses88().sent(ends.tracks[T.byM[m] ?? -1]?.sends, into, (song.buses || []).length);
      delete tr.sendPre;
      const inserts = (rt.inserts || []).map(x => ({ ...x, mode: x.mode ?? 0 }));
      Object.assign(tr, clone((packM() || require('./model.js')).gridOf({ inserts, joins: rt.joins })));
      if (rt.eq) tr.eq = clone(rt.eq); else delete tr.eq;
      if (!extra) tr.pan = rt.pan;
    }
    if (h01(seed, t, 13) < a && !extra && tr.sound !== rt.sound) tr.level = Math.round(lerp(tr.level, toEnd(rt.level)) * 10) / 10; // (the member's other tracks keep their balance)
  });
  // ---- the song: tempo and swing between, the chords respelled, scale, effects, master
  const tg = T.g, sg = /** @type {BandGenre} */ (BY.get(src.name));
  song.bpm = Math.round(lerp(song.bpm || sg.bpm, tg.bpm));
  song.swing = clamp(Math.round(lerp(song.swing || 50, T.R.swing || 50)), 50, 75);
  (song.progs || []).forEach((pr, pi) => (pr.chords || []).forEach((c, ci) => {
    if (h01(seed, 21, pi, ci) >= a) return;
    const dom = c.q === '7' || c.q === '9' || /^V$/i.test(c.deg || '');
    c.q = respell(c.q, tg.chord || 'PLAIN', dom && c.q !== 'MAJ' ? true : c.q === '7');
  }));
  // the scale: the target's from half way (the song more it than itself), below that a mode of the same colour by the
  // dice; the notes and chords moved degree for degree (B.modeShift)
  const tScale = B.scaleOfGenre(tg.name) || 'MINOR', sScale = song.scale || 'MINOR', minorish = /** @param {string} s */ s => /MINOR|DORIAN|PHRYGIAN|HARMONIC|BLUES|PELOG/.test(s);
  if ((a >= 0.5 || (h01(seed, 22) < a && minorish(tScale) === minorish(sScale)))) B.modeShift(song, tScale);
  info.scale = song.scale;
  if (a >= 0.5) {
    // A USER program number is local to its song. Bind it in the destination.
    /** @type {SongMix} */
    const master = { ...T.R.mix };
    delete master.inserts; delete master.joins;
    Object.assign(song.mix || (song.mix = {}), master);
    B.finishProduction(song, T.g);
  }
  song.band = Object.assign({}, song.band || {}, { moreLike: info });
  if (!song.band.genre) song.band.genre = src.name;
  // (MORE LIKE again and again can stretch a note past what a song holds, 256 steps: the kernel refused the song)
  for (const tr of song.tracks || []) for (const q of tr.patterns || []) for (const n of q.notes || []) if (n.l > 256) n.l = 256;
  relayer(song); // (a doubled chair plays its source's moved part)
  for (const tr of song.tracks) { const to = /** @type {number} */ (tr.playsInto ?? -1); if (to >= 0 && song.tracks[to]?.sound !== tr.sound) delete tr.playsInto; } // (a hand given another instrument plays it)
  matchMixLanes(song0, song);
  B.fitBudget(song);
  if (typeof B.smartMix === 'function') B.smartMix(song);
  return song;
};


// ======================================================================= the arranger: a style's own (docs/STELLATE88.md 28)
// Each genre's script says its own tune, colour, changes, form and swing (ui/spl/genres, ui/genre-spl.js). What follows
// is what every genre of a style shares: its drummer, its longer forms and its words, keyed on the style (B.styleOf).
/** @param {string} s */
const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; return Math.imul(h, 0x5bd1e995) >>> 0; };
/** @param {BandGenreRef} g @returns {string} */
const styleOfG = g => { try { return typeof B.styleOf === 'function' ? B.styleOf(g) : 'pop'; } catch (e) { return 'pop'; } };

// One chord stays where it is the music: a drone, a raga or a maqam, chant, techno and its kin. A script says so: harmony.follow "stay"
B.oneIsRight = g => g.follow === 'NONE' || B.isChant(g) || ['techno', 'funk'].includes(B.styleOf(g));

// ---- 5. the feel: swing (the song's 50..75) and what it swings (8ths or 16ths), by style, then by name
/** @type {Record<string, [number, number]>} */
const STYLE_FEEL = { 'hip-hop': [57, 16], chill: [56, 16], trap: [52, 16], reggae: [56, 16], dub: [55, 16], soul: [54, 16], gospel: [58, 8], funk: [54, 16],
  jazz: [64, 8], vintage: [62, 8], blues: [64, 8], house: [53, 16], 'dance-pop': [51, 16], latin: [52, 16], folk: [52, 8], world: [52, 16] };
/** @type {[RegExp, [number, number]][]} */
const NAME_FEEL = [[/SHUFFLE|SLOW BLUES|JUMP|BOOGIE(?:WOOGIE| ROCK)|HONKY|CHICAGO|TEXAS|DELTA|ELECTRIC BLUES/, [66, 8]], [/SKA/, [56, 8]], [/ROCKSTEADY|LOVERS|REGGAE|ONE DROP/, [57, 16]],
  [/SWING|BIG BAND|BEBOP|HARD BOP|GYPSY|TRAD JAZZ|DIXIE|TERRITORY|SWEET BAND/, [64, 8]], [/RAGTIME|STRIDE/, [58, 8]], [/NEO-SOUL|BOOM BAP|LO-FI|CHILLHOP|INSTR HIP|JAZZ RAP|G-FUNK/, [58, 16]],
  [/UK GARAGE|2-STEP|SPEED GARAGE/, [58, 16]], [/SHANTY|JIG|IRISH/, [56, 8]], [/SAMBA|BOSSA/, [53, 16]], [/NEW ORLEANS|ZYDECO|CAJUN|SECOND LINE/, [60, 8]]];

// ---- 3. the drummer: fills (lanes over the bar's last half, 8 steps: x a hit, 3 or 4 a roll of that many), the bridge's
// feel, the intro and the outro, the accents (beat, eighth, sixteenth; the backbeat's lift, an offbeat hat's), ghost
// notes (the lane, its steps, velocity, and how often: p a chance, c a condition: 1 one in two), where it sits (o: a
// lane's notes early or late, hundredths of a step), a crash on each section's downbeat
// <spl fills> made by tools/content.mjs from ui/spl/band/fills.spl: change it there
/** @type {Record<string, BandFill>} */
const FILLS = {
  SNARE8: { S: 'xxxxxxxx', K: 'x.......' },
  TOMS: { S: 'xx......', T: '..xxxxxx', K: 'x.......' },
  ROCK: { S: 'x.x.x.xx', T: '....x.x.', K: 'x...x...' },
  JAZZ: { S: '..x..x.x', K: '.....x..', T: '......x.' },
  BRUSH: { S: 'x..x..x.' },
  BLAST: { S: 'xxxxxxxx', K: 'xxxxxxxx' },
  DOUBLEKICK: { K: 'xxxxxxxx', S: 'x...x.xx', T: '..x.....' },
  REGGAE: { R: 'x.x.x...', T: '....x.xx' },
  LATIN: { R: 'x.xx.x.x', T: 'x..x..xx', K: '...x....' },
  DROP: { clear: 1, K: '.......x' },
  TRAP: { H: '3.3.4444', S: '.......x', clear: 1 },
  CLAPROLL: { C: 'x.x.xxxx' },
  DNB: { S: 'x.xxx.xx', K: '..x.....' },
  FUNK: { S: '.x.xx.x.', K: 'x..x....' },
  MARCH: { S: 'x.xxx.xx' },
  PERC: { T: 'x.x.xx.x', R: '..x...x.' },
  HOUSE: { C: '....x.xx', O: '..x...x.' },
  SNAREROLL: { S: '33334444' },
};
// </spl>
B.FILLS = FILLS;
/** @param {Partial<BandDrummer>} o @returns {BandDrummer} */
const DR = (o) => Object.assign({ fills: ['ROCK'], answer: 'DEFAULT', bridge: 'HALF', intro: 'HATS', outro: 'HIT', vel: [104, 88, 72], back: 0, hatOff: 0, ghosts: [], off: {}, crash: 1 }, o);
// <spl drummers> made by tools/content.mjs from ui/spl/band/drummers.spl: change it there
/** @type {Record<string, BandDrummer>} */
const DRUMMERS = {
  'extreme-metal': DR({ fills: ['BLAST', 'DOUBLEKICK', 'TOMS'], bridge: 'BLAST', intro: 'RIFF', vel: [112, 104, 98], back: 6 }),
  metal: DR({ fills: ['DOUBLEKICK', 'TOMS', 'ROCK'], bridge: 'HALF', intro: 'RIFF', vel: [110, 98, 88], back: 8 }),
  'hard-rock': DR({ fills: ['ROCK', 'TOMS', 'SNARE8'], intro: 'RIFF', back: 10 }),
  punk: DR({ fills: ['SNARE8', 'ROCK'], bridge: 'SKANK', intro: 'COUNT', vel: [110, 100, 90], back: 6 }),
  grunge: DR({ fills: ['TOMS', 'ROCK'], intro: 'RIFF', back: 10, ghosts: [['S', [7], 34, 0, 1]] }),
  goth: DR({ fills: ['TOMS'], bridge: 'TOMS', back: 6 }),
  rock: DR({ fills: ['ROCK', 'TOMS', 'SNARE8'], intro: 'RIFF', back: 10, ghosts: [['S', [7, 15], 32, 0, 1]] }),
  shoegaze: DR({ fills: ['TOMS', 'SNARE8'], back: 6 }),
  'post-rock': DR({ fills: ['TOMS', 'SNARE8'], bridge: 'TOMS', outro: 'FADE' }),
  pop: DR({ fills: ['ROCK', 'SNARE8'], outro: 'FADE', back: 8 }),
  'dance-pop': DR({ fills: ['CLAPROLL', 'SNARE8'], bridge: 'BREAKDOWN', outro: 'FADE', vel: [104, 92, 80], hatOff: 8 }),
  synthpop: DR({ fills: ['SNARE8', 'TOMS'], bridge: 'BREAKDOWN', outro: 'FADE', vel: [100, 92, 86] }),
  house: DR({ answer: 'NONE', fills: ['CLAPROLL', 'HOUSE'], bridge: 'BREAKDOWN', outro: 'HATS', vel: [104, 92, 78], hatOff: 12 }),
  techno: DR({ answer: 'NONE', fills: ['CLAPROLL', 'DROP'], bridge: 'BREAKDOWN', outro: 'HATS', vel: [104, 96, 86], hatOff: 10, crash: 0 }),
  trance: DR({ answer: 'NONE', fills: ['SNAREROLL', 'CLAPROLL'], bridge: 'BREAKDOWN', outro: 'HATS', vel: [104, 94, 84], hatOff: 10 }),
  breakbeat: DR({ fills: ['DNB', 'SNARE8', 'DROP'], bridge: 'DROP', intro: 'DRUMS', off: { H: -6 }, ghosts: [['S', [7, 10], 36, 0, 1]] }),
  trap: DR({ answer: 'NONE', fills: ['TRAP', 'DROP', 'SNAREROLL'], bridge: 'DROP', intro: 'HATS', vel: [100, 88, 80], off: { H: -2 }, crash: 0 }),
  'hip-hop': DR({ answer: 'NONE', fills: ['DROP', 'FUNK'], bridge: 'DROP', intro: 'DRUMS', vel: [106, 86, 70], off: { S: 8, C: 8 }, ghosts: [['S', [7, 14], 30, 70, 0]], crash: 0 }),
  chill: DR({ answer: 'NONE', fills: ['DROP', 'BRUSH'], bridge: 'DROP', outro: 'FADE', vel: [96, 80, 66], off: { S: 10, C: 10, H: 4 }, ghosts: [['S', [7], 28, 60, 0]], crash: 0 }),
  dub: DR({ fills: ['REGGAE', 'DROP'], answer: 'REGGAE', bridge: 'ONEDROP', intro: 'DRUMS', outro: 'FADE', off: { S: 4, R: 4 } }),
  reggae: DR({ fills: ['REGGAE'], answer: 'REGGAE', bridge: 'ONEDROP', intro: 'DRUMS', outro: 'FADE', off: { S: 4, R: 4 }, ghosts: [['R', [6, 14], 40, 0, 1]] }),
  soul: DR({ fills: ['FUNK', 'ROCK'], intro: 'DRUMS', outro: 'FADE', back: 8, ghosts: [['S', [3, 10, 15], 30, 0, 1]] }),
  gospel: DR({ fills: ['SNARE8', 'TOMS', 'FUNK'], outro: 'FADE', back: 10, ghosts: [['S', [3, 7, 15], 32, 0, 1]] }),
  funk: DR({ fills: ['FUNK', 'DROP'], bridge: 'BREAK', intro: 'DRUMS', outro: 'FADE', vel: [106, 90, 70], back: 8, ghosts: [['S', [3, 6, 10, 15], 30, 0, 1], ['S', [9], 26, 60, 0]] }),
  jazz: DR({ fills: ['JAZZ', 'BRUSH'], answer: 'JAZZ', bridge: 'TWO', intro: 'RIFF', vel: [92, 84, 76], ghosts: [['S', [5, 11], 34, 60, 0]] }),
  vintage: DR({ fills: ['JAZZ', 'MARCH'], answer: 'JAZZ', bridge: 'TWO', intro: 'RIFF', vel: [96, 86, 74] }),
  blues: DR({ fills: ['ROCK', 'JAZZ'], bridge: 'TWO', intro: 'RIFF', back: 6, ghosts: [['S', [7], 30, 0, 1]] }),
  latin: DR({ fills: ['LATIN', 'PERC'], answer: 'LATIN', bridge: 'CASCARA', intro: 'DRUMS', outro: 'FADE' }),
  folk: DR({ fills: ['BRUSH', 'MARCH'], bridge: 'RIM', intro: 'COLD', vel: [96, 84, 72], crash: 0 }),
  world: DR({ answer: 'NONE', fills: ['PERC', 'TOMS'], bridge: 'TOMS', intro: 'DRUMS', vel: [100, 86, 74], crash: 0 }),
  classical: DR({ answer: 'NONE', fills: ['MARCH', 'TOMS'], intro: 'COLD', crash: 0 }),
  orchestral: DR({ fills: ['TOMS', 'SNAREROLL'], bridge: 'TOMS' }),
  opera: DR({ answer: 'NONE', fills: ['TOMS'], intro: 'COLD', crash: 0 }),
  choral: DR({ answer: 'NONE', fills: ['TOMS'], intro: 'COLD', crash: 0 }),
  ambient: DR({ answer: 'NONE', fills: ['TOMS'], bridge: 'SAME', outro: 'FADE', crash: 0 }),
  minimalism: DR({ answer: 'NONE', fills: ['PERC'], bridge: 'SAME', crash: 0 }),
  early: DR({ answer: 'NONE', fills: ['PERC'], bridge: 'TOMS', intro: 'COLD', crash: 0 }),
  chip: DR({ fills: ['SNARE8', 'TOMS'], intro: 'COUNT', crash: 0 }),
};
// </spl>
B.DRUMMERS = DRUMMERS;
/** @param {string} st */
const drummerOf = st => DRUMMERS[st] || DR({});
B.drummerOf = g => drummerOf(styleOfG(typeof g === 'string' ? B.genre(g) || { name: g } : g));
// the groove offsets that belong to a genre more than its style
/** @type {[RegExp, Record<string, number>][]} */
const NAME_OFF = [[/NEO-SOUL|LO-FI|CHILLHOP|INSTR HIP|JAZZ RAP|BOOM BAP/, { S: 12, C: 12, H: 6 }], [/DRUM\+BASS|JUNGLE|AMEN/, { H: -6, S: -2 }]];

// ---- forms beyond Stellate's six, for the styles that need them (a plan's sections as FORMS has them)
Object.assign(FORMS, {
  AABA: [['INTRO', 4, 0], ['HEAD', 'F', 0], ['HEAD', 'F', 0], ['BRIDGE', 'F', 0], ['HEAD', 'F', 0], ['SOLO', '2F', 0], ['SOLO', '2F', 45], ['HEAD', 'F', 0], ['BRIDGE', 'F', 0], ['HEAD', 'F', 0], ['TAG', 4, 0]],
  STROPHIC: [['INTRO', 4, 0], ['VERSE', 'F', 0], ['CHORUS', 'H', 0], ['VERSE', 'F', 0], ['CHORUS', 'H', 0], ['SOLO', 'F', 40], ['VERSE', 'F', 0], ['CHORUS', 'H', 0], ['CHORUS', 'H', 30], ['OUTRO', 4, 0]],
  RAP: [['INTRO', 4, 0], ['VERSE', '2F', 0], ['CHORUS', 'F', 0], ['VERSE', '2F', 0], ['CHORUS', 'F', 0], ['BRIDGE', 'F', 50], ['VERSE', 'F', 40], ['CHORUS', 'F', 0], ['OUTRO', 4, 0]],
  PUNK: [['INTRO', 2, 0], ['VERSE', 'F', 0], ['CHORUS', 'F', 0], ['VERSE', 'F', 0], ['CHORUS', 'F', 0], ['BRIDGE', 'H', 60], ['CHORUS', 'F', 0], ['CHORUS', 'F', 40], ['OUTRO', 2, 0]],
  RONDO: [['INTRO', 4, 0], ['VERSE', 'F', 0], ['BRIDGE', 'F', 0], ['VERSE', 'F', 0], ['SOLO', 'F', 0], ['VERSE', 'F', 0], ['CHORUS', 'F', 50], ['OUTRO', 4, 0]],
  EDM: [['INTRO', 'F', 0], ['BUILD', 'H', 0], ['DROP', 'F', 0], ['BREAK', 'F', 0], ['BUILD', 'F', 0], ['DROP', 'F', 0], ['DROP', 'F', 40], ['OUTRO', 'H', 0]],
});
const DANCE_STYLES = new Set(['house', 'techno', 'trance', 'breakbeat']);
const RAP_STYLES = new Set(['hip-hop', 'trap']);

// ---- a genre of yours that says no swing takes its style's (one made from another genre carries that genre's own)
/** @param {BandGenre} g @returns {BandGenre} */
const deepen = g => {
  g.styleTag = styleOfG(g);
  g.themes = sketched(g);
  return g;
};
// what a song at a seed takes where the genre gives a choice: its sounds, plan, key, swing, changes, lines and groove, each
// from dice of its own (a choice added to one leaves the others where they fell)
/** the start of the tune the melody engine makes at a seed, as a line: what lists show @param {BandGenre} g @param {number} seed @returns {string} */
const tuneSketch = (g, seed) => { const p = B.pulse(g.meter); return melody88().sketch(g.melody, seed >>> 0, { N: p.steps, BT: p.beat, starts: p.starts, scale: MODES[g.subj] || MODES[g.mode] || MODES.ION }); };
/** @type {['bassline' | 'comping', number][]} */
const PARTS = [['bassline', 0], ['comping', 1]];
/** @param {BandGenre} g @param {'bassline' | 'comping'} k @param {number} seed @returns {string} */
const partSketch = (g, k, seed) => { const p = B.pulse(g.meter); return generators()[k].sketch(g[k], seed >>> 0, { N: p.steps, BT: p.beat, starts: p.starts }); };
/** its three lines as lists show them: what is written, or a first one from its generators @param {BandGenre} g @returns {string[]} */
function sketched(g) { const l = (g.themes || []).slice(); if (g.melody) l[2] = tuneSketch(g, 1); for (const [k, i] of PARTS) if (g[k]) l[i] = partSketch(g, k, 1); return l; }
/** @param {string} role */
function phraseKind(role) {
  return role === 'CHORUS' || role === 'DROP' ? 'chorus' : role === 'BRIDGE' ? 'bridge' : role === 'SOLO' ? 'solo' : 'verse';
}
/** @param {BandGx['beat']} beat @param {BandDrumMask} t @param {number} seed @param {string} kind @param {number} BN @param {number} BT */
function beatPhrase(beat, t, seed, kind, BN, BT) {
  const bars = (t.bars || [t]).map(b => Object.fromEntries(LANES.split('').map((ln, k) => [ln, b.hit.flatMap((x, i) => i < BN && x & (1 << k) ? [i] : [])]).filter(x => x[1].length)));
  return generators().beat.compose(beat, { seed: beat?.seed ?? seed, kind, N: BN, BT, bars });
}
// A generated drum motif is the first bar of the actual phrase. The other
// bars remain the drummer's to vary until a musician writes a pattern.
B.beatSketch = (g, seed, role = 'VERSE') => {
  if (!g.beat || g.flags?.includes('CYCLE') || !['VERSE','CHORUS','HEAD','DROP','SOLO','BRIDGE'].includes(role)) return g.drums || {};
  const {steps,beat} = B.pulse(g.meter);
  const t = themesOf(g, [lanesText(g.drums), ...g.themes], steps).TH[0];
  const kind = phraseKind(role);
  const first = beatPhrase(g.beat, t, seed, kind, steps, beat)[0];
  return Object.fromEntries(Object.keys(first).filter(lane => lane !== 'soft').map(lane => [lane,
    Array.from({length:steps}, (_, i) => first[lane].includes(i) ? (g.drums?.[lane]?.[i] === 'X' ? 'X' : 'x') : '.').join('')]));
};
// Project controls from the same field definitions used by the generators.
/** @param {number} t */
function playerModel(t) {
  const models = generators();
  return [models.bassline, models.comping, melody88(), models.beat][t];
}
B.playerStyles = t => {
  const styles = playerModel(t)?.STYLES || {};
  return Object.keys(styles).map(value => ({value,label:value+' · '+styles[value].about}));
};
B.playerControls = (g, t) => {
  const spec = [g.bassline, g.comping, g.melody, g.beat][t];
  if (!spec) return [];
  const model = playerModel(t);
  const params = model.params(spec, B.pulse(g.meter).steps);
  return Object.keys(model.FIELDS).flatMap(field => {
    const [type, label] = model.FIELDS[field];
    const value = params[field];
    return type === 'percent' && Number.isFinite(value) ? [{field, label, value}] : [];
  });
};
B.rollGenre = (g, seed, takes) => {
  const source = g;
  g = chosen(g, seed, takes);
  // Adding B to one player's palette stores A for every player. The stored
  // A of an untouched generator is a placeholder. Its actual A is the
  // sketch at this seed, including when another player has a named part.
  if (source !== g && g.tunes) {
    for (const [i, list] of g.tunes.entries()) {
      const [only] = list, theme = g.themes[i];
      if (only && list.length === 1 && theme !== undefined && theme !== source.themes[i]) only.text = theme;
    }
  }
  const T = g.theory, r = T?.rhythm ? shelf88().get(T.rhythm) : null; if (!r) return g;   // (a rhythm of the theory shelf: a timeline all keep to, or a cycle)
  g = Object.assign({}, g, { cycle: cycleOf(g) || undefined }); if (r.kind !== 'timeline') return g;
  const W = world88(), each = T?.step || r.step || 1; return Object.assign({}, g, { timeline: { follow: 70, ...g.timeline, steps: g.timeline?.steps || W.line(r, W.rows(r)[0]).map((/** @type {number} */ p) => p * each) } });
};
/** @param {BandGenre} g @param {number} seed @param {BandTakes} [takes] @returns {BandGenre} */
const chosen = (g, seed, takes) => {
  if (takes) { g = clone(g); for (const k of /** @type {['melody', 'bassline', 'comping', 'beat', 'flow']} */ (['melody', 'bassline', 'comping', 'beat', 'flow'])) if (takes[k] != null) { const how = g[k] ||= {}; if (k === 'flow' || how.style) how.seed = takes[k] >>> 0; } }   // (another tune, or bass line, under the same song)
  if (PARTS.some(([k]) => g[k])) { g = clone(g); for (const [k, i] of PARTS) if (g[k]) g.themes[i] = partSketch(g, k, g[k]?.seed ?? seed); }
  if (g.melody) { g = clone(g); g.themes[2] = tuneSketch(g, g.melody?.seed ?? seed); }
  const c = g.choose; if (!c) return g;
  g = clone(g); delete g.choose;
  const die = (/** @type {number} */ k) => hash(seed >>> 0, 411 + k, 97) % 10000 / 10000;
  /** @template T @param {[T, number][]} list @param {number} k @returns {T} */
  const pick = (list, k) => { let x = die(k) * list.reduce((a, [, w]) => a + w, 0); for (const [v, w] of list) if ((x -= w) < 0) return v; return list[list.length - 1][0]; };
  /** @template T @param {T[]} list @param {number} k @returns {T} */
  const one = (list, k) => list[Math.floor(die(k) * list.length)];
  for (const [m, l] of Object.entries(c.sounds || {})) g.sounds[+m] = (+m ? 'PATCH:' : 'KIT:') + pick(l, +m);
  if (c.plan) { const [plan, form] = B.PLAN_WORDS[pick(c.plan, 4)]; g.plan = plan; if (form) g.form = form; else delete g.form; }
  if (c.key) g.key = one(c.key, 5);
  if (c.swing && g.feel) g.feel.swing = Math.round(c.swing[0] + die(6) * (c.swing[1] - c.swing[0]));
  for (const [i, l] of Object.entries(c.cycles || {})) { const x = one(l, 7 + +i); g.cycles[+i] = x.map((/** @type {any} */ c) => typeof c === 'number' ? c : c.d); if (x.some(c => typeof c !== 'number')) (g.changes ||= [])[+i] = x; else if (g.changes) g.changes[+i] = null; g.cycleNames[+i] = null; }
  for (const [i, l] of Object.entries(c.themes || {})) g.themes[+i] = one(l, 10 + +i);
  if (c.drums) { let x = die(13) * 100; for (const { chance, lanes } of c.drums) if ((x -= chance) < 0) { const n = B.pulse(g.meter).steps;
    for (const [name, steps] of Object.entries(lanes)) { const k = B.LANE_WORDS[name], a = Array(n).fill('.'); if (g.chance) delete g.chance[k]; for (const h of steps) { const at = typeof h === 'number' ? h : h.at; a[at] = typeof h !== 'number' && h.hard ? 'X' : 'x'; if (typeof h !== 'number' && h.chance) ((g.chance ||= {})[k] ||= {})[at] = h.chance; } if (steps.length) g.drums[k] = a.join(''); else delete g.drums[k]; } break; } }
  return g;
};
// (the words a script says them in: ui/genre-spl.js)
B.PLAN_WORDS = { song: ['SONG'], arc: ['ARC'], dance: ['DANCE'], head: ['HEAD'], blues: ['BLUES'], dub: ['DUB'], aaba: ['HEAD', 'AABA'], strophic: ['SONG', 'STROPHIC'], rap: ['SONG', 'RAP'], punk: ['SONG', 'PUNK'], rondo: ['SONG', 'RONDO'], edm: ['DANCE', 'EDM'] };
B.LANE_WORDS = { kick: 'K', snare: 'S', clap: 'C', hat: 'H', open_hat: 'O', tom: 'T', rim: 'R', bell: 'B' };

// ---- SUBs (section 19) for the fills and turnarounds: a section whose bars share their first half and differ only in
// the second (a fourth bar's answer, a last bar's fill, the bass's turnaround) is one bar with a SUB over its second
// half, a variant a kind of bar in a chain as the bars come (A three times, B once ...): the same music, one bar to edit
/** @param {BandNote[][]} chunk @param {number} BN @param {boolean} drum @param {boolean} [whole] @returns {BandSubOf | null} */
function subOf(chunk, BN, drum, whole) {
  if (!whole) return subOf1(chunk, BN, drum, false) || subOf1(chunk, BN, drum, true);   // (the second half; else the whole bar: a crash on the first)
  return subOf1(chunk, BN, drum, true);
}
/** @param {BandNote[][]} chunk @param {number} BN @param {boolean} drum @param {boolean} whole @returns {BandSubOf | null} */
function subOf1(chunk, BN, drum, whole) {
  const n = chunk.length, b0 = whole ? 0 : BN / 2;
  if (n < 2 || n > 64) return null;
  /** @param {BandNote[]} b */
  const front = b => JSON.stringify(b.filter(x => x.s < b0).map(x => [x.s, x.n, x.l, x.v, x.r, x.g, x.a, x.o, x.c, x.p, x.hush]));
  const f0 = front(chunk[0]);
  if (chunk.some(b => b.some(x => x.s + (x.l || 1) > BN || (x.s < b0 && x.s + (x.l || 1) > b0)) || front(b) !== f0)) return null;
  /** @param {BandNote[]} b */
  const box = b => b.filter(x => x.s >= b0);
  const kinds = /** @type {string[]} */ ([]), ids = chunk.map(b => { const k = JSON.stringify(box(b).map(x => [x.s, x.n, x.l, x.v, x.r, x.g, x.a, x.o, x.c, x.p, x.hush])); let i = kinds.indexOf(k); if (i < 0) { kinds.push(k); i = kinds.length - 1; } return i; });
  if (kinds.length < 2) return null;
  const chain = /** @type {{ id: number, rep: number, bar: number }[]} */ ([]); ids.forEach((id, i) => { const last = chain[chain.length - 1]; if (last && last.id === id && last.rep < 16) last.rep++; else chain.push({ id, rep: 1, bar: i }); });
  if (chain.length > 16) return null;
  const all = /** @type {BandNote[]} */ ([]).concat(...chunk.map(box));
  const lo = drum ? 0 : Math.min(...all.map(x => x.n)), hi = drum ? 7 : Math.max(...all.map(x => x.n));
  /** @param {BandNote} x */
  const nt = x => { const o = /** @type {BandPatternNote & { g?: number, a?: number }} */ ({ s: x.s - b0, n: x.n - lo, l: x.l || 1, v: x.v | 0 || 90, p: x.p == null ? 100 : x.p, c: /** @type {number} */ (x.c) | 0, r: x.r || 1, o: /** @type {number} */ (x.o) | 0 }); if (x.g) o.g = 1; if (x.a) o.a = 1; if (x.hush) o.hush = x.hush; return o; };
  const vars = chain.map((e, k) => ({ rep: e.rep, notes: k === 0 ? [] : box(chunk[e.bar]).map(nt) }));
  return { sub: { s: b0, len: BN - b0, lo, hi, sel: 0, vars }, bar: chunk[0] };
}
B.subOf = subOf;

// ---- the arrangement on the song (after its scenes are made): the machine's features as RIVER uses them (22.6)
// a section's own pattern on a track (and its own scene), so a lane or a word on it is that section's alone
/** @param {BandSong} song @param {number} si @param {number} t @returns {BandPattern | null} */
function ownPattern(song, si, t) {
  const sec = song.sections[si], sc = song.scenes.find(x => x.id === sec.scene), tr = song.tracks[t];
  if (!sc || !tr) return null;
  const p = sc.pats[t];
  if (p == null || p < 0) return null;
  const sharedScene = song.sections.some((x, i) => i !== si && x.scene === sec.scene);
  const sharedPat = song.scenes.some(x => x !== sc && x.pats[t] === p) || sharedScene;
  if (!sharedPat) return tr.patterns[p];
  if (tr.patterns.length >= 64) return null;
  let own = sc;
  if (sharedScene) { own = clone(sc); own.id = 's' + (Math.max(0, ...song.scenes.map(x => +String(x.id).slice(1) || 0)) + 1); song.scenes.push(own); sec.scene = own.id; }
  const q = clone(tr.patterns[p]);
  tr.patterns.push(root.S88Edits ? root.S88Edits.ownPattern(/** @type {any} */ (song), q) : q); own.pats[t] = tr.patterns.length - 1;
  return tr.patterns[tr.patterns.length - 1];
}
B.ownPattern = ownPattern;
/** @param {number} n @param {number} a @param {number} b @param {number} [curve] */
const ramp = (n, a, b, curve) => Array.from({ length: n }, (_, i) => clamp(Math.round(a + (b - a) * Math.pow(n > 1 ? i / (n - 1) : 1, curve || 1)), 0, 127));
/** @param {BandPattern} pat @param {string} dst @param {number[]} vals */
const setLane = (pat, dst, vals) => { pat.lanes = (pat.lanes || []).filter(l => l.dst !== dst); pat.lanes.push({ dst, vals: vals.slice(0, pat.len), play: 'LOOP', on: 1 }); };
B.buildSweep = section => section.role === 'BUILD';
// the sections that will carry lanes (written whole: a pattern the length of the section, no SUB): the builds, the
// stretch before the peak, a fading outro
/** @param {BandUnits} units @param {BandGx} gx @returns {Set<number>} */
function laneUnits(units, gx) {
  const out = /** @type {Set<number>} */ (new Set()), secs = units.secs, peak = units.peak;
  secs.forEach((u, i) => {
    if (B.buildSweep(u)) out.add(i);
    if (u.role === 'OUTRO' && gx.dr && gx.dr.outro === 'FADE') out.add(i);
    if (i + 1 < secs.length && secs[i + 1].si === peak && u.si !== peak && !gx.chant) out.add(i);
  });
  return out;
}
/** @param {BandBuiltSong} out @param {BandGenre} g @param {BandGx} gx @param {BandUnits} units @param {Set<number>} lanesAt */
function arrangeSong(out, g, gx, units, lanesAt) {
  if (gx.chant) return;
  const members = out.band.members, st = gx.style, D = gx.dr, done = { lanes: 0, throws: 0, mangles: 0, hp: 0 };
  /** @param {number} i */
  const unitAt = i => units.secs[i];
  // builds: the filter opens (CUTOFF), the low end is taken away and given back (a HIGH PASS: the FILTER insert as a high
  // pass, its mix up only here), the drums' hats brighten (EQ HIGH); a build of two stretches rises over both
  const builds = /** @type {number[]} */ ([]); units.secs.forEach((u, i) => { if (lanesAt.has(i) && B.buildSweep(u)) builds.push(i); });
  const span = /** @type {Map<number, [number, number]>} */ (new Map()); builds.forEach(i => { const u = unitAt(i), same = builds.filter(j => unitAt(j).si === u.si); span.set(i, [same.indexOf(i), same.length]); });
  builds.forEach(i => {
    const [k, n] = /** @type {[number, number]} */ (span.get(i));
    members.forEach((t, m) => {
      if (t < 0) return;
      // A local swell would split a pattern the score explicitly links.
      if (units.secs[i].parts?.[PART_NAMES[m]]) return;
      // An explicit off also overrides the automatic BUILD cutoff and high pass.
      if (units.secs[i].own?.sweepBars?.[SEATED4[m]] === -1) return;
      const tr = out.tracks[t], pat = ownPattern(out, i, t); if (!pat) return;
      const L = pat.len, a = k / n, b = (k + 1) / n;
      if (m > 0 && tr.patch && tr.patch.filter > 0) {
        const top = clamp((tr.patch.cut == null ? 110 : tr.patch.cut) + 6, 40, 127), low = clamp(top - 64, 18, 127);
        setLane(pat, 'CUTOFF', ramp(L, low + (top - low) * a, low + (top - low) * b, 1.6)); done.lanes++;
      }
      if (m === 0) { const e = (tr.eq && tr.eq.high) || 64; setLane(pat, 'EQ HIGH', ramp(L, e - 10 + 14 * a, e - 10 + 14 * b)); done.lanes++; }
      if (m === 1 || m === 2) {
        let q = (tr.inserts || []).findIndex(x => x.type === 'FILTERLAB' && x.band);
        if (q < 0 && (tr.inserts || []).length >= 3) return;
        if (q < 0) { tr.inserts = (tr.inserts || []).concat([cut([0, 10], 0)]); q = tr.inserts.length - 1; }
        setLane(pat, 'INSERT ' + (q + 1) + ' P1', ramp(L, 70 * a, 70 * b, 1.4)); setLane(pat, 'INSERT ' + (q + 1) + ' MIX', new Array(L).fill(127)); done.hp++;
      }
    });
  });
  // the swell into the peak: the chords and the pad come up over the stretch before it (a LEVEL lane from under the
  // track's level to it); a fading outro goes down (all of it)
  units.secs.forEach((u, i) => {
    if (!lanesAt.has(i) || u.role === 'BUILD') return;
    const fade = u.role === 'OUTRO';
    members.forEach((t, m) => {
      if (t < 0 || (!fade && m !== 2 && m !== 3)) return;
      // A local swell would split a pattern the score explicitly links.
      if (units.secs[i].parts?.[PART_NAMES[m]]) return;
      const tr = out.tracks[t], pat = ownPattern(out, i, t); if (!pat) return;
      const lv = clamp(Math.round((tr.level || 80) * 1.27), 1, 127);
      setLane(pat, 'LEVEL', fade ? ramp(pat.len, lv, Math.round(lv * 0.12), 0.8) : ramp(pat.len, Math.round(lv * 0.62), lv, 1.5)); done.lanes++;
    });
  });
  // echo throws (dub, reggae, chill: the delay on send B thrown up at a phrase's end, for a beat), on the lead and the
  // keys' last beat of a section's patterns, the snare's on a fourth bar
  if ((st === 'dub' || st === 'chill' || kindsOf(g).dub) && out.fx?.[1] && ECHO_TYPES.includes(out.fx[1].type)) {
    units.secs.forEach((u, i) => {
      if (!['VERSE', 'CHORUS', 'BREAK', 'DROP', 'HEAD'].includes(u.role)) return;
      [3, 2].forEach(m => {
        const t = members[m]; if (t < 0) return;
        const tr = out.tracks[t], sc = out.scenes.find(x => x.id === out.sections[i].scene), p = sc ? sc.pats[t] : -1, pat = p >= 0 ? tr.patterns[p] : null;
        if (!pat || (pat.lanes || []).some(l => l.dst === 'SEND B')) return;
        const base = clamp(Math.round(((tr.sends || [])[1] || 0) * 1.27), 0, 127), L = pat.len, beat = B.pulse(out.band.meter).beat;
        const vals = new Array(L).fill(base); for (let s = Math.max(0, L - beat); s < L; ++s) vals[s] = st === 'dub' ? 120 : 100;
        setLane(pat, 'SEND B', vals); done.throws++;
      });
    });
  }
  // mangles where they are the style's: ECHO on dub's chords, a ROLL in trap's hats (its drum patterns'), HUMANIZE on a
  // played kit where the track has no human of its own
  /** @param {number} t @param {BandMangle} mg @param {string[]} [roles] */
  const addMg = (t, mg, roles) => { if (t < 0) return; const tr = out.tracks[t]; out.sections.forEach((x, i) => { const u = unitAt(i), sc = out.scenes.find(q => q.id === x.scene), p = sc ? sc.pats[t] : -1; if (p < 0 || (roles && !roles.includes(u.role))) return; const pat = tr.patterns[p]; if (!pat.mangles.some(q => q.type === mg.type)) { pat.mangles.push(clone(mg)); done.mangles++; } }); };
  if (st === 'dub') addMg(members[2], { type: 'ECHO', on: 1, p: { time: 3, repeats: 2, decay: 55, pitch: 0 } }, ['VERSE', 'BREAK', 'CHORUS']);
  if (st === 'trap') addMg(members[0], { type: 'ROLL', on: 1, p: { chance: 14, count: 3, decay: 25 } }, ['VERSE', 'CHORUS', 'DROP']);
  // (a played band whose genre has no HUMAN of its own: its drums and bass a little like people)
  if (['jazz', 'vintage', 'blues', 'folk', 'world', 'latin', 'soul', 'gospel', 'funk', 'classical', 'rock', 'hard-rock', 'metal', 'punk', 'grunge', 'goth', 'shoegaze', 'post-rock', 'pop'].includes(st))
    [0, 1].forEach(m => { if (members[m] >= 0 && !out.tracks[members[m]].human) addMg(members[m], { type: 'HUMANIZE', on: 1, p: { time: st === 'jazz' || st === 'vintage' ? 9 : m ? 4 : 6, vel: m ? 5 : 8 } }); });
  out.band.arranged = done;
}
B.arrangeSong = arrangeSong;
// a groove's pattern on a drum track: a FILL the player can call (the FILL button: the notes marked FILL play, the
// hats marked NOT FILL rest) over the last beat of the verses and choruses
/** @param {BandBuiltSong} out @param {BandGx} gx @param {BandUnits} units */
function fillOnCall(out, gx, units) {
  const t = out.band.members[0]; if (t < 0 || gx.chant || gx.flags.has('CYCLE') || !B.drumSet(gx.g)) return;
  const tr = out.tracks[t], BN = /** @type {number} */ (units.BN), seen = new Set(), f = FILLS[(gx.dr.fills || ['SNARE8'])[0]] || FILLS.SNARE8;
  out.sections.forEach((x, i) => {
    const u = units.secs[i]; if (!['VERSE', 'CHORUS', 'DROP', 'HEAD'].includes(u.role)) return;
    const sc = out.scenes.find(q => q.id === x.scene), p = sc ? sc.pats[t] : -1; if (p < 0 || seen.has(p)) return; seen.add(p);
    const pat = tr.patterns[p]; if ((pat.subs || []).length || pat.notes.some(n => /** @type {number} */ (n.c) >= 4)) return;
    const from = pat.len - BN / 4;
    pat.notes.forEach(n => { if (n.s >= from && (n.n === 3 || n.n === 4)) n.c = 5; });
    const H = BN / 2;
    for (const ln of 'STKC') { const row = f[/** @type {BandLane} */ (ln)]; if (!row) continue; for (let j = 0; j < 8; ++j) { const s = H + Math.floor(j * H / 8); if (s < BN - BN / 4 || '.'.includes(row[j]) || gx.g.never?.[/** @type {BandLane} */ (ln)]?.includes(s)) continue;
      const at = pat.len - BN + s; if (pat.notes.some(n => n.s === at && n.n === LANES.indexOf(ln))) continue;
      pat.notes.push({ s: at, n: LANES.indexOf(ln), l: 1, v: 96, p: 100, c: 4, r: /\d/.test(row[j]) ? +row[j] : 1, o: 0 }); } }
    pat.notes.sort((a, b) => a.s - b.s || a.n - b.n);
  });
}
B.fillOnCall = fillOnCall;

// ---- 6. the words: a bank by style and language (our own lines), sung a syllable a note (note.w, section 21.x); a
// pattern a section sings its own words, and where its pattern loops within a section a SUB carries the lines that follow
// (verse 2 and 3 on the loops of one pattern). A hyphen joins a word's syllables over notes ("mor-ning").
// <spl lyrics> made by tools/content.mjs from ui/spl/band/lyrics.spl: change it there
/** @type {Record<string, Record<string, BandLyricText>>} */
const LYRICS = {
  rock: { EN: { verse: ['street-lights burn a-long the line we drove all night', 'the en-gine hums a song we used to know', 'no-bod-y waits for us be-yond the bend', 'we keep the wheels in mo-tion, we keep the faith'], chorus: ['run, run, the night is ours, run un-til the morn-ing comes'], bridge: ['hold on, hold on, the road is long'] } },
  metal: { EN: { verse: ['i-ron sky and burn-ing ground, the ham-mer falls with-out a sound', 'cold steel ris-ing from the deep, the oath we swore we will not keep', 'through the fire the ar-my marches on'], chorus: ['rise up, rise up, the storm is here, no more fear'], bridge: ['in-to the dark we ride'] } },
  punk: { EN: { verse: ['no time no mon-ey no-where to go, stand-ing on the cor-ner in the rain and snow', 'they tell us wait they tell us pray, we tear it down and walk a-way'], chorus: ['hey hey we will not stay, hey hey we go our way'], bridge: ['one two three four'] } },
  pop: { EN: { verse: ['your voice a-cross the ra-di-o, a sum-mer that we used to know', 'we wrote our names a-long the shore, i nev-er want-ed some-thing more', 'the cit-y lights are com-ing on, i hear the ech-o of our song'], chorus: ['oh oh you light me up, oh oh i can-not get e-nough'], bridge: ['and if the night should fall a-part, i hold the piec-es of your heart'] } },
  dance: { EN: { verse: ['lights go low, bod-ies move, feel the floor, feel the groove', 'hands up high, here we go, all night long, nev-er slow'], chorus: ['dance, dance, lose your mind, leave the world be-hind'], bridge: ['up, up, high-er, high-er'] } },
  soul: { EN: { verse: ['ba-by when the morn-ing breaks, i will be there by your side', 'ev-ery little thing you do, keeps on turn-ing me to you', 'sweet love, car-ry me home to-night'], chorus: ['oh my love, my love, you are the one, my sun'], bridge: ['hold me now, hold me close'] } },
  gospel: { EN: { verse: ['lift your voice up to the light, morn-ing comes af-ter the night', 'walk with me down by the riv-er, lay your bur-den down'], chorus: ['glo-ry, glo-ry, we are go-ing home, glo-ry, glo-ry'], bridge: ['high-er, high-er, take me high-er'] } },
  blues: { EN: { verse: ['woke up this morn-ing, the rain was on my door, woke up this morn-ing, the rain was on my door, my ba-by left me, don\'t love me no more', 'got a long road walk-ing, got the blues in-side my shoes, got a long road walk-ing, got the blues in-side my shoes, that sun go-ing down, bring no-bod-y good news', 'hear that train a-com-ing, com-ing down the line, hear that train a-com-ing, com-ing down the line, took a-way my ba-by, left the blues be-hind'], chorus: ['lord i got the blues, i got the low down blues'], bridge: ['tell me why, ba-by, you had to go a-way, tell me why, ba-by, you had to go a-way, been sit-ting here cry-ing, since the break of day'] } },
  jazz: { EN: { verse: ['blue lights and a qui-et street, the night is play-ing slow', 'you and me and a mel-o-dy, the on-ly thing we know'], chorus: ['moon-light, and the cit-y sings, soft and low', 'stay with me, till the last train goes, nice and slow'], bridge: ['may-be to-night, may-be to-night'] } },
  folk: { EN: { verse: ['come all you sail-ors young and bold, i sing of the sea and the win-ter cold', 'we left the har-bour at break of day, the wind was blow-ing the old north way', 'my fa-ther built a house of stone, be-side the hill where the wheat has grown'], chorus: ['heave a-way, haul a-way, we are bound for home to-day'], bridge: ['far a-way, far a-way'] } },
  latin: { EN: { verse: ['un-der the moon the mu-sic plays, danc-ing on through sum-mer days', 'come with me to the square to-night, ev-ery-bod-y shin-ing bright'], chorus: ['bai-la, bai-la, all night long, bai-la to the song'], bridge: ['move your feet, feel the heat'] } },
  reggae: { EN: { verse: ['sun come up on the hill-side, chil-dren play-ing by the sea', 'one heart beat-ing in the rhy-thm, one love com-ing to set us free'], chorus: ['rise up, peo-ple, rise up, let the mu-sic play'], bridge: ['eas-y now, eas-y now'] } },
  rap: { EN: { verse: ['came up from the bot-tom with the beat in-side my chest, ev-ery sin-gle day i put the pres-sure to the test', 'pen on the pa-per and the cit-y in my head, writ-ing ev-ery word like it is some-thing that i said', 'from the cor-ner to the stage, turn-ing ev-ery page, nev-er gon-na fade, ev-ery move is made'], chorus: ['we up, we up, nev-er com-ing down, we up'], bridge: ['say it loud, say it proud'] } },
  dream: { EN: { verse: ['slow-ly drift-ing, sleep-ing sea', 'ech-oes call-ing, wait for me', 'soft-er now the light de-scends'], chorus: ['float a-way, float a-way'], bridge: ['ooh, ooh'] } },
  world: { EN: { verse: ['o-ver the moun-tain, the wind is sing-ing, o-ver the val-ley, the bells are ring-ing', 'car-ry the wa-ter, and car-ry the song, the road is old and the night is long'], chorus: ['sing, sing, the morn-ing comes, sing'], bridge: ['ah ah ah'] } },
  sacred: { LA: { verse: ['lux in te-ne-bris lu-cet', 'et te-ne-brae e-am non com-pre-hen-de-runt', 'glo-ri-a in ex-cel-sis de-o'], chorus: ['al-le-lu-ia al-le-lu-ia'], bridge: ['sanc-tus sanc-tus'] } },
  early: { EN: { verse: ['sing of the gods and the riv-er, sing of the field and the vine', 'the lyre is strung and the fire is burn-ing'], chorus: ['ah ah ah ah'], bridge: ['oh oh'] } },
  japan: { JA: { verse: ['yo-ru no ma-chi ni hi-ka-ri ga fu-ru', 'ki-mi no ko-e ga ki-ko-e-ru', 'a-o-i so-ra o mi-a-ge-te'], chorus: ['ha-shi-re ha-shi-re a-shi-ta e'], bridge: ['ra ra ra'] } },
};
// </spl>
B.LYRICS = LYRICS;
/** @type {Record<string, string>} */
const LYRIC_OF_STYLE = { rock: 'rock', 'hard-rock': 'rock', grunge: 'rock', goth: 'rock', 'post-rock': 'dream', shoegaze: 'dream', metal: 'metal', 'extreme-metal': 'metal', punk: 'punk',
  pop: 'pop', 'dance-pop': 'pop', synthpop: 'pop', house: 'dance', techno: 'dance', trance: 'dance', breakbeat: 'dance', trap: 'rap', 'hip-hop': 'rap', chill: 'dream',
  dub: 'reggae', reggae: 'reggae', soul: 'soul', gospel: 'gospel', funk: 'soul', jazz: 'jazz', vintage: 'jazz', blues: 'blues', folk: 'folk', latin: 'latin', world: 'world',
  classical: 'sacred', orchestral: 'sacred', opera: 'sacred', choral: 'sacred', chant: 'sacred', ambient: 'dream', minimalism: 'dream', early: 'early', chip: 'pop' };
const JAPAN = /J-POP|CITY POP|ENKA|SHIBUYA|VISUAL|ANIME|KAYO|J JAZZ|VERSAILLES|GROUP SOUNDS/;
B.lyricBankOf = g => { if (g.words) return { key: 'own', ...g.words }; const st = styleOfG(g), key = JAPAN.test(idiom(g)) ? 'japan' : LYRIC_OF_STYLE[st] || 'pop', bank = LYRICS[key]; const lang = Object.keys(bank)[0]; return { key, lang, text: bank[lang] }; };
// a text into syllables, one a note: 'mor-ning' is 'mor-' then 'ning'
/** @param {string | null | undefined} text */
const sylls = text => String(text || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z' \-]/g, ' ').split(/\s+/).filter(Boolean).flatMap(w => { const p = w.split('-').filter(Boolean); return p.map((x, i) => i + 1 < p.length ? x + '-' : x); });
B.syllables = sylls;
// THE WORDS ON THE NOTES, as a singer would lay them. A line of the text (up to its comma) begins where a phrase of the
// tune does, after a rest. What is over goes on in the next phrase, whole words at a time. With more notes than
// syllables, some syllables have two notes or more; with a syllable or two too many, a long note is said twice. No
// syllable comes so soon after another that it could not be said.
const SAYS = 0.19, QUICK = 0.13;   // s from a syllable to the next: as fast as one goes on, and as fast as two may come
/** the notes that begin together (a grace and its note), first to last @param {BandPatternNote[]} notes @returns {BandPatternNote[][]} */
function startsOf(notes) {
  const when = (/** @type {BandPatternNote} */ n) => n.s + (n.o || 0) / 100, at = /** @type {Map<number, BandPatternNote[]>} */ (new Map());
  for (const n of notes) at.set(n.s, (at.get(n.s) || []).concat([n]));
  return [...at.keys()].sort((a, b) => a - b).map(s => /** @type {BandPatternNote[]} */ (at.get(s)).sort((a, b) => when(a) - when(b)));
}
/** @typedef {(a: number, b: number) => boolean} SameChord */
/** For a pass of a pattern that begins `at` of the track's steps into its section: do two of its steps have one chord? Always,
 * for a track that does not follow the chords. The time is counted as it is when it plays (barsOfTrack)
 * @param {BandSong} song @param {BandTrack} tr @param {Partial<Scene> | undefined} scene @param {number} at
 * @returns {SameChord} */
function sameChord(song, tr, scene, at) {
  const chords = (song.progs || []).find(p => p.id === scene?.prog)?.chords || [], D = B.ARP_STEPS[tr.div ?? 1] || 1;
  if (!tr.follow || tr.follow === 'OFF' || !chords.length) return () => true;
  const under = (/** @type {number} */ s) => {
    const { root, lift } = chordRoot(chordAtBeat(chords, Math.floor((at + s) * D + 1e-6) / 4) || { deg: 'I' }, song.key, song.scale);
    return root + ' ' + lift;
  };
  return (a, b) => under(a) === under(b);
}
/** One pass of a pattern: its notes with their words, taken from the lines. q: { lines, i: the line, at: its syllable }.
 * @param {BandPatternNote[]} notes @param {{ lines: string[][], i: number, at: number }} q @param {number} step seconds
 * @param {SameChord} [same] whether two steps have one chord: a note said again after a change of chord would move with it
 * @returns {BandPatternNote[]} */
function layLines(notes, q, step, same = () => true) {
  const stays = (/** @type {BandPatternNote} */ n) => same(n.s, n.s + n.l - (n.l >> 1));
  const out = notes.map(n => { const c = Object.assign({}, n); delete c.w; return c; }), all = startsOf(out), phrases = /** @type {BandPatternNote[][][]} */ ([]);
  const endOf = (/** @type {BandPatternNote[]} */ k) => Math.max(...k.map(n => n.s + n.l));
  let end = -9;
  for (const k of all) {   // (a note or two are no phrase, unless the rest is a long one)
    const rest = k[0].s - end, before = phrases[phrases.length - 1];
    if (!before || rest >= (before.length < 3 ? 4 : 1.5)) phrases.push([k]); else before.push(k);
    end = Math.max(k[0].s + 1, endOf(k));
  }
  // (one note at the end, after a short rest, ends the line before it: it has no line of its own to begin)
  const tail = phrases[phrases.length - 1], line = phrases[phrases.length - 2];
  const alone = tail?.length === 1 ? tail[0]?.[0] : undefined;
  if (line && tail && alone && alone.s - Math.max(...line.map(endOf)) < 4) { line.push(...tail); phrases.pop(); }
  for (const ph of phrases) {
    // where a syllable can be said
    let slots = /** @type {BandPatternNote[][]} */ ([]), last = -99, hurried = 0;
    for (const k of ph) {
      const gap = (k[0].s - last) * step;
      if (gap < QUICK || (gap < SAYS && hurried >= 2)) { if (slots.length < 2 || endOf(k) - k[0].s < 3) continue; slots.pop(); hurried = 0; }   // (a long note has its word, and the short one before it goes without)
      else hurried = gap < SAYS ? hurried + 1 : 0;
      slots.push(k); last = k[0].s;
    }
    // the lines this phrase has room for
    const say = /** @type {string[]} */ ([]);
    for (;;) {
      if (q.at >= q.lines[q.i].length) { q.i = (q.i + 1) % q.lines.length; q.at = 0; }
      const rest = q.lines[q.i].slice(q.at), room = slots.length - say.length;
      if (say.length && rest.length > room) break;
      // a syllable or two too many: a long note is said twice, the last one last
      for (let over = rest.length - room; !say.length && over > 0 && over <= 2; --over) {
        const long = slots.map((k, i) => ({ k: k[k.length - 1], i })).filter(x => stays(x.k) && (x.k.l >> 1) * step >= QUICK && (x.k.l - (x.k.l >> 1)) * step >= SAYS && (x.i + 1 < slots.length || x.k.l >= 8)).sort((a, b) => b.k.l - a.k.l || a.i - b.i)[0];
        if (!long) break;
        const half = long.k.l >> 1, second = Object.assign({}, long.k, { s: long.k.s + long.k.l - half, l: half, o: 0 });
        long.k.l -= half; out.push(second); slots.splice(long.i + 1, 0, [second]);
      }
      let n = Math.min(rest.length, slots.length - say.length);
      if (n < rest.length) while (n > 1 && rest[n - 1].endsWith('-')) --n;   // (no word is cut in two by a breath)
      say.push(...rest.slice(0, n)); q.at += n;
      if (n < rest.length || slots.length - say.length < 2) break;
    }
    // more notes than syllables: the first note and the longest have them
    if (say.length < slots.length) {
      const long = (/** @type {number} */ i) => (i + 1 < slots.length ? slots[i + 1][0].s : slots[i][0].s + 8) - slots[i][0].s + (slots[i][0].s % 4 ? 0 : 0.5);
      const kept = new Set([0, ...slots.map((_, i) => i).slice(1).sort((a, b) => long(b) - long(a) || a - b).slice(0, say.length - 1)]);
      slots = slots.filter((_, i) => kept.has(i));
    }
    slots.forEach((k, i) => { k[0].w = say[i]; });
  }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
}
/** One who sings with the lead has the lead's words where they sing together; one who answers or throws the line back has its
 * own words, from the same lines. @param {BandPatternNote[]} notes @param {BandPatternNote[]} lead @param {{ lines: string[][], i: number, at: number }} q @param {number} step @param {SameChord} [same] @returns {BandPatternNote[]} */
function layWith(notes, lead, q, step, same = () => true) {
  const out = notes.map(n => { const c = Object.assign({}, n); delete c.w; return c; }), ks = startsOf(out), said = new Map(startsOf(lead).map(k => [k[0].s, k[0].w]));
  if (ks.filter(k => said.has(k[0].s)).length < ks.length * 0.6) return layLines(notes, q, step, same);
  for (const k of ks) k[0].w = said.get(k[0].s);
  // (the lead says a word inside a long note: so do they)
  // (not where the chord has changed under a line that follows it: what is said again would move to the new one)
  const holds = (/** @type {BandPatternNote} */ x, /** @type {number} */ s) => x.s < s && x.s + x.l > s && same(x.s, s);
  for (const [s, w] of said) if (w && !out.some(n => n.s === s)) for (const n of out.filter(x => holds(x, s))) { out.push(Object.assign({}, n, { s, l: n.s + n.l - s, o: 0, w })); n.l = s - n.s; }
  for (const n of out) if (!n.w) delete n.w;
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
}
// The existing low lead arrangements keep a note per syllable: several notes on one vowel are where he slides about. A word
// keeps the note of its own that lasts longest, for as long as they all did, and a small word is short, just before the word
// that it leads to
const SMALL = new Set("a an the and or but nor so if as at by for from in into of off on onto over to up with than that this these those i you he she it we they me him her us them my your his its our their is are was were be been am do does did has have had will would can could shall should may might must not no there what who when".split(' '));
const SMALL_LASTS = 0.3;   // s
/** @param {BandPatternNote[]} notes one pass, with its words @param {number} step seconds @param {SameChord} [same] @returns {BandPatternNote[]} */
function plainly(notes, step, same = () => true) {
  const out = /** @type {BandPatternNote[]} */ ([]), end = (/** @type {BandPatternNote} */ n) => n.s + n.l;
  let longest = 0;
  for (const n of notes) {
    const last = out.at(-1);
    if (n.w || !last) { if (last) last.l = Math.min(last.l, Math.max(1, n.s - last.s)); out.push({ ...n }); longest = n.l; continue; }
    if (n.s - end(last) > 1 && !last.w?.endsWith('-')) continue;   // (no rest in the middle of a word)
    if (n.l > longest) { last.n = n.n; longest = n.l; }
    last.l = Math.max(last.l, end(n) - last.s);
  }
  out.forEach((n, i) => {
    const before = out[i - 1], after = out[i + 1], least = Math.max(1, Math.round(SMALL_LASTS / step)), over = n.l - least;
    if (!SMALL.has(n.w || '') || over <= 0 || !after || after.s - end(n) > 1 || !same(n.s, n.s + over)) return;
    if (before && n.s - end(before) <= 1 && !SMALL.has(before.w || '')) before.l += n.s + over - end(before);
    n.s += over; n.l = least;
  });
  return out;
}
// the words onto the singer's notes (a track that sings): each section its text (the verses in turn, the chorus the same
// each time, the bridge), a pattern its own where two sections sing it differently, its loops a SUB of the lines after.
// chop, rap: a word a note, whatever the phrases. laid: what each section's passes became; after: the lead's, for one who
// sings behind it
/** @param {BandSong} out @param {number} t @param {BandUnits} units @param {{ lang: string, text: BandLyricText }} bank @param {string | null} custom @param {boolean} [chop] @param {boolean} [rap]
 * @param {BandPatternNote[][][]} [laid] @param {BandPatternNote[][][] | null} [after] @returns {number} */
function singWords(out, t, units, bank, custom, chop = false, rap = false, laid = [], after = null) {
  const tr = out.tracks[t]; if (!tr) return 0;
  const txt = bank.text, sungBy = /** @type {Map<number, string>} */ (new Map()), plain = /** @type {Map<number, { notes: BandPatternNote[], subs: any }>} */ (new Map()), step = 15 / (out.bpm || 120);
  const M = (typeof window !== 'undefined' && window.S88) || S88, heSings = tr.sound === 'Lead singer, sung' && M?.singerOn?.(tr) === 'Baritone';
  let verses = 0, notesSung = 0, lastSi = -1, q = { lines: [['ah']], i: 0, at: 0 };   // (a section's first unit sets it)
  /** @param {string} role */
  const kindOf = role => ['CHORUS', 'DROP', 'HEAD', 'TAG', 'OUTRO'].includes(role) ? 'chorus' : role === 'BRIDGE' ? 'bridge' : 'verse';
  /** @param {'verse' | 'chorus' | 'bridge'} kind @param {number} n @param {string} [own] the section's own words @returns {string[][]} */
  const linesOf = (kind, n, own) => { const l = String(custom || own || (kind === 'verse' ? txt.verse[n % txt.verse.length] + ', ' + txt.verse[(n + 1) % txt.verse.length] : (txt[kind] || txt.chorus).join(', '))).split(/[,.;:!?\n]+/).map(sylls).filter(x => x.length); return l.length ? l : [['ah']]; };
  /** a word a note @param {BandPatternNote[]} notes @returns {BandPatternNote[]} */
  const each = notes => {
    const cur = q.lines.flat(), res = notes.map(n => { const c = Object.assign({}, n); delete c.w; return c; }), ks = startsOf(res);
    ks.forEach((k, j) => { const a = j && chop ? ks[j - 1][0] : null, b = k[0], again = !!a && a.n === b.n && a.l <= 2 && b.l <= 2 && a.s + a.l === b.s; b.w = cur[(again ? q.at - 1 : q.at++) % cur.length]; });   // (a syllable cut and said over)
    return res;
  };
  out.sections.forEach((x, i) => {
    const u = units.secs[i]; if (!u) return;
    const sc = out.scenes.find(k => k.id === x.scene), p = sc ? sc.pats[t] : -1; if (p < 0) return;
    if (u.si !== lastSi) { const kind = kindOf(u.role); if (kind === 'verse' && u.role === 'VERSE') verses++; q = { lines: linesOf(kind, kind === 'verse' ? Math.max(0, verses - 1) : 0, u.own?.words), i: 0, at: 0 }; lastSi = u.si; }
    let pat = out.tracks[t].patterns[p];
    const loops = Math.max(1, Math.round(u.bars * /** @type {number} */ (units.BN) / pat.len)), was = plain.get(p) || { notes: clone(pat.notes), subs: clone(pat.subs || []) };
    if (!was.notes.length) return;
    const same = (/** @type {number} */ k) => sameChord(out, tr, sc, k * pat.len);
    const passes = /** @type {BandPatternNote[][]} */ ([]); for (let k = 0; k < Math.min(16, loops); ++k) { const lead = after?.[i]?.[k]; passes.push(lead ? layWith(was.notes, lead, q, step, same(k)) : (chop || rap) && !after ? each(was.notes) : layLines(was.notes, q, step, same(k))); }
    if (heSings && !chop && !rap) passes.forEach((p, k) => { passes[k] = plainly(p, step, same(k)); });
    laid[i] = passes;
    const sig = JSON.stringify(passes);
    if (sungBy.has(p) && sungBy.get(p) !== sig) { const own = ownPattern(out, i, t); if (!own) return; pat = own; }
    const pi = out.tracks[t].patterns.indexOf(pat); sungBy.set(pi, sig); plain.set(pi, was);
    pat.notes = passes[0]; notesSung += passes.flat().filter(n => n.w).length;
    if (!was.subs.length) {
      const every = passes.flat().map(n => n.n), lo = Math.min(...every), hi = Math.max(...every);
      pat.subs = passes.length < 2 ? was.subs : [{ s: 0, len: pat.len, lo, hi, sel: 0, vars: passes.map((ns, k) => ({ rep: k + 1 === passes.length ? clamp(loops - passes.length + 1, 1, 16) : 1, notes: k ? ns.map(n => Object.assign({}, n, { n: n.n - lo })) : [] })) }];
    }
  });
  tr.lang = bank.lang; delete tr.lyric; tr.lyric = '';
  return notesSung;
}
B.singWords = singWords;
// ---- rap: the MC's line is rhythm (a flow of sixteenths on the bar, the accents on two and four), the pitch held near a
// speaking note, moving a step at a phrase's ends
const FLOWS = ['1.1.1.111.1.1.1.', '11.1.11.1.11.11.', '1.111.1.1.111.1.', '.1.1.1111.1.1.1.', '1.1.11.1.1.11.1.', '111.1.1.111.1.1.'];
/** @param {number} bar @param {number} inn @param {number} BN @returns {BandLineNote[]} */
function rapBar(bar, inn, BN) {
  const f = FLOWS[(hash(bar, 5, 61) + idiv(inn, 2)) % FLOWS.length], out = /** @type {BandLineNote[]} */ ([]);
  for (let i = 0; i < BN; ++i) { const c = f[Math.floor(i * 16 / BN)]; if (c !== '1' || (BN === 12 && i % 3 === 2 && out.length > 8)) continue; out.push({ at: i, len: 1, deg: i >= BN - 2 && inn % 2 ? 1 : i === 0 && inn % 4 === 3 ? -1 : 0 }); }
  return out;
}
B.rapBar = rapBar;

// ---- 8. COMPOSE's choices: which members play (o.members: four entries, a track, 'new' or true to play, -1, false or
// null to leave out; or a list of roles), the length (o.whole false: a loop of the peak; o.bars: at most so many)
/** @param {BandMembersWanted} ms @returns {number[]} */
function membersWanted(ms) {
  if (!ms) return [0, 1, 2, 3];
  if (ms.length && typeof ms[0] === 'string' && ['drums', 'bass', 'keys', 'lead'].includes(String(ms[0]).toLowerCase())) return ['drums', 'bass', 'keys', 'lead'].map((r, m) => ms.map(x => String(x).toLowerCase()).includes(r) ? m : -1).filter(m => m >= 0);
  const out = [0, 1, 2, 3].filter(m => ms[m] != null && ms[m] !== -1 && ms[m] !== false);
  return out.length ? out : [0, 1, 2, 3];
}
B.membersWanted = membersWanted;
// the crash on a section's downbeat: the kit's crash (or cymbal) pad where it has one, else its open hat
/** @param {(BandNote[] | null | undefined)[]} bars @param {BandGenre} g */
function crashOnPad(bars, g) {
  if (B.crashOf && B.crashOf(g)) { (bars || []).forEach((b, i) => { if (b) bars[i] = b.filter(x => !x.crash); }); (bars || []).forEach(b => (b || []).forEach(x => { delete x.ghost; })); return; }   // (the casting overlay's crash pad and its hits: s88-casting owns the kit, section 27)
  const kit = named(PRESETS.kits, B.soundFor(g, 0)), pad = kit ? kit.kit.findIndex((/** @type {any} */ p) => /CRASH|CYMBAL/.test(p.name || '')) : -1;
  (bars || []).forEach(b => (b || []).forEach(x => { if (x.crash) { if (pad >= 0) x.n = pad; delete x.crash; } delete x.ghost; }));
  (bars || []).forEach((b, i) => { if (b) bars[i] = b.filter((x, k) => !b.some((y, j) => j < k && y.s === x.s && y.n === x.n)); });
}
// the words of a built song: its singer's (the lead, else a singing third chair), from the style's bank or COMPOSE's lyric
/** @param {BandBuiltSong} out @param {BandGenre} g @param {BandGx} gx @param {BandUnits} units @param {{ lyric?: string } | null} [o] */
function wordsOfBuild(out, g, gx, units, o) {
  const members = out.band.members, sings = /** @param {number} t */ t => { const tr = out.tracks[t]; return tr && ((tr.patch && (S88.layers?.(tr.patch) || tr.patch.ops || []).some(op => op && op.type === 'VOICE')) || (tr.lyric || '').length); };
  const behind = out.tracks.findIndex((tr, i) => sings(i) && castable(tr.sound)), t = [3, 2].map(m => members[m]).find(x => x >= 0 && sings(x)) ?? (behind < 0 ? null : behind);   // (an instrument leads: whoever sings behind it has the words)
  if (t == null) return;
  const bank = B.lyricBankOf(g);
  // An extra can be the only singer. Honour its own text in either role.
  const wordsFor = (/** @type {number} */ i) => {
    const seat = out.band.added?.find(a => a.track === i)?.seat;
    return !o?.lyric && g.extras?.find(x => x.name.toLowerCase() === seat)?.words;
  };
  const own = o?.lyric ? String(o.lyric) : wordsFor(t) || null, laid = /** @type {BandPatternNote[][][]} */ ([]), n = singWords(out, t, units, bank, own, !!g.chop, !!gx.rap, laid);
  // whoever sings behind the singer sings of the same thing (one who has only OOH and AH keeps them)
  out.tracks.forEach((tr, i) => {
    if (i === t || !sings(i) || !castable(tr.sound)) return;
    const theirs = wordsFor(i);
    if (theirs) singWords(out, i, units, bank, theirs);
    else if (!/^((ooh?|a+h|mm+|la|men)( |$))+$/.test(tr.lyric || '')) singWords(out, i, units, bank, own, false, false, [], laid);
  });
  out.band.sung = { track: t, bank: o && o.lyric ? 'COMPOSE' : bank.key, lang: bank.lang, notes: n, rap: !!gx.rap };
}

// Read the actual scene assignments, including rests and SUB variations.
// An address is a source section, repeat, player and musical bar. Scene,
// pattern and track numbers can all change when the band is recast.
B.scoreBars = (song, meter) => {
  /** @type {BandRecord | null | undefined} */
  const band=song.band;
  const steps=B.pulse(meter).steps;
  /** @type {GenreBar[]} */
  const cells=[];
  if (!band?.units || !band.form) return cells;
  const scenes=new Map(song.scenes.map(s=>[s.id,s]));
  /** @type {Map<Pattern,number>} */
  const passes=new Map();
  const seats=song.tracks.map((_,t)=>{
    const member=band.members?.indexOf(t)??-1;
    return ['drums','bass','chords','lead'][member] || band.added?.find(q=>q.track===t)?.seat || '@'+t;
  });
  band.units.forEach((u,k)=>{
    const form=band.form?.[u.si], scene=scenes.get(song.sections[k]?.scene??'');
    if(!form||!scene)return;
    const source=u.gi??-1;
    const repeat=source<0?0:new Set(band.units?.slice(0,k).filter(v=>v.gi===source&&v.si!==u.si).map(v=>v.si)).size;
    song.tracks.forEach((tr,t)=>{
      const pi=scene.pats[t]??-1,pat=tr.patterns[pi],seat=seats[t]??'@'+t;
      const rows=Array.from({length:u.bars},(_,local)=>{
        /** @type {GenreBar} */
        const cell={source,section:u.si,repeat,seat,bar:u.start-form.start+local,absolute:u.start+local,
          k,t,pi,steps,notes:[]};
        cells.push(cell);
        return cell;
      });
      if(!pat?.len)return;
      const before=passes.get(pat)||0,loops=Math.ceil(u.bars*steps/pat.len);
      // Imported patterns may omit duration and velocity. The performer
      // expects the same defaults as generated notes.
      /** @param {Note} n */
      const fill=n=>({...n,l:n.l??1,v:n.v??90});
      /** @type {BandPattern} */
      const played={...pat,notes:pat.notes.map(fill),subs:(pat.subs||[]).map(({life,vars,...sub})=>({
        ...sub,...life&&{life},vars:vars.map(v=>({...v,notes:v.notes.map(fill)}))
      }))};
      for(let pass=0;pass<loops;pass++){
        const notes=B.notesAtPass(played,pass,{song,tr,drum:tr.mode===3,before});
        for(const note of notes){
          const s=pass*pat.len+note.s;
          rows[Math.floor(s/steps)]?.notes.push({...note,s:s%steps});
        }
      }
      passes.set(pat,before+loops);
    });
  });
  return cells;
};

// Keep the compact generated patterns unless a command writes a bar.
// Realize only that unit, forking a shared scene or pattern on first write.
/** @param {BandBuiltSong} song @param {BandGenre} genre */
function writeScore(song,genre){
  if(!genre.writtenBars?.length&&!genre.sections?.some(q=>q.writtenBars?.length))return;
  /** @type {Map<string,GenreBar[]>} */
  const groups=new Map();
  for(const cell of B.scoreBars(song,genre.meter)){
    const id=cell.k+'/'+cell.t;
    const rows=groups.get(id)||[];
    rows.push(cell);groups.set(id,rows);
  }
  for(const rows of groups.values()){
    const first=rows[0];if(!first)continue;
    const {k,t,pi,source,section,seat,repeat,steps}=first,tr=song.tracks[t];
    const owner=genre.sections?.[source];
    if(owner?.with && !owner.with.includes(seat))continue;
    const edits=source<0?genre.writtenBars?.filter(q=>q.section===section):owner?.writtenBars;
    if(!edits?.length)continue;
    let changed=false;
    for(const row of rows){
      const edit=edits.find(q=>q.seat===seat&&q.repeat===repeat&&q.bar===row.bar);
      if(!edit)continue;
      changed=true;
      row.notes=edit.notes;
    }
    if(!changed)continue;
    const unit=song.sections[k];if(!unit||!tr)continue;
    let scene=song.scenes.find(s=>s.id===unit.scene);
    if(!scene)continue;
    if(song.sections.some((u,j)=>j!==k&&u.scene===unit.scene)){
      scene={...scene,id:'s'+(song.scenes.length+1),pats:scene.pats.slice()};
      song.scenes.push(scene);unit.scene=scene.id;
    }
    const pat=tr.patterns[pi],len=steps*rows.length;
    const notes=rows.flatMap((row,i)=>row.notes.filter(n=>n.s>=0&&n.s<steps).map(n=>({...n,s:n.s+i*steps,l:n.l??1,v:n.v??90})));
    const lanes=(pat?.lanes||[]).map(l=>!l.vals.length||l.vals.length>=len?l:
      {...l,vals:Array.from({length:len},(_,i)=>l.vals[i%l.vals.length]??0)});
    const next={...pat,name:pat?.name??(scene.name||'BAR'),mangles:pat?.mangles??[],len,notes,lanes};
    delete next.subs;
    if(!pat||song.scenes.some(s=>s!==scene&&s.pats[t]===pi)){
      scene.pats[t]=tr.patterns.push(next)-1;
    }else tr.patterns[pi]=next;
  }
}

// a pattern's notes on a pass of it: each SUB's variant for the pass in place of the notes in its box (the engine's buildBar)
// at: {song, tr, drum, before (its passes in the sections before)}, for a SUB that makes its own notes
B.notesAtPass = (pat, pass, at) => {
  const subs = pat.subs || []; if (!subs.length) return pat.notes;
  let notes = pat.notes;
  subs.forEach(u => {
    const own = root.S88SubTypes && root.S88SubTypes.of(u); if (own && own.own) { notes = notes.concat(own.notes(at && at.song, !!(at && at.drum), u, ((at && at.before) || 0) + pass, at?.tr)); return; }
    const tot = u.vars.reduce((a, v) => a + (v.rep || 1), 0); let k = tot > 0 ? pass % tot : 0, vi = 0;
    for (let i = 0; i < u.vars.length; ++i) { if (k < (u.vars[i].rep || 1)) { vi = i; break; } k -= u.vars[i].rep || 1; }
    if (vi === (u.sel || 0)) return;
    /** @param {BandPatternNote} n */
    const inside = n => n.s >= u.s && n.s < u.s + u.len && n.n >= u.lo && n.n <= u.hi;
    notes = notes.filter(n => !inside(n)).concat(u.vars[vi].notes.map(n => Object.assign({}, n, { s: n.s + u.s, n: n.n + u.lo })));
  });
  return (notes === pat.notes ? notes.slice() : notes).sort((a, b) => a.s - b.s || a.n - b.n);
};

// a feel's swing by name (a groove's 'BLUES', 'HIP HOP'): the genre's where one is called so, else the name's, else the style's
B.feelOf = name => {
  const n = String(name || '').toUpperCase(), g = BY.has(n) ? B.genre(n) : null;
  if (g && g.feel) return clone(g.feel);
  if (g && g.swing) return { swing: clamp(50 + Math.round(g.swing / 4), 50, 75), div: g.walk || g.plan === 'HEAD' || g.plan === 'BLUES' ? 8 : 16 };
  const nf = NAME_FEEL.find(([re]) => re.test(n)), f = nf ? nf[1] : STYLE_FEEL[styleOfG({ name: n === 'HIP HOP' ? 'HIP-HOP' : n })];
  return f ? { swing: f[0], div: f[1] } : { swing: 50, div: 16 };
};

// 7. the band's words and the DEVELOP mangle's (ui/model.js M.DEVELOP_WORDS): every word that is a change of one bar is
// both; these are not, and why
B.NOT_DEVELOP = { THEME: 'the theme as written', GROOVE: 'the drummer\'s theme as written', SOLO: 'the solo ladder: four wheels turning over a section, not one bar\'s change',
  RAPS: 'a flow on the bar from the MC\'s bank of rhythms', COUNT: 'a count-in: the sticks on the beats', SKANK: 'a bridge feel (the kit\'s lanes redrawn)',
  BLAST: 'a bridge feel', TWO: 'a bridge feel', ONEDROP: 'a bridge feel', BREAKDOWN: 'a bridge feel', DROP: 'a bridge feel', BREAK: 'a bridge feel', RIM: 'a bridge feel',
  TOMS: 'a bridge feel', CASCARA: 'a bridge feel', DRONE: 'chant', ORGANUM: 'chant', ISON: 'chant', TONE: 'chant', INTONES: 'chant', ANTIPHON: 'chant', AMEN: 'chant' };

// ======================================================================= the song's scale, and the chords of its genres
// A genre's scale: its mode's name on the machine (SCALE_NAME: every mode genres.json uses; PMAJ, which the composer
// writes as ION, is PENTA MAJOR). A song's genres: what it was built as (song.band.genre), MORE LIKE's target.
B.scaleOfGenre = name => {
  const g = NAMES.get(name); if (!g) return null;
  return g.scale || SCALE_NAME[g.mode] || SCALE_NAME.AEO;
};
// the seven degrees a chord's numeral counts in (the engine's, src/stellate88/Chords.cpp: the scale's own when it has
// seven, else the major scale's), and the seven-note mode a scale's notes come from (its colour: MORE LIKE's moves)
/** @param {string} scale */
const degreesOf = scale => { const sc = stepsOf(scale); return sc && sc.length === 7 ? sc : SCALE_STEPS.MAJOR; };
/** @type {Record<string, string>} */
const PARENT7 = { 'PENTA MAJOR': 'MAJOR', 'PENTA MINOR': 'MINOR', BLUES: 'MINOR', PELOG: 'PHRYGIAN', CHROMATIC: 'MAJOR' };
/** @param {string} scale @returns {number[]} */
const colourOf = scale => { const sc = stepsOf(scale); return sc && sc.length === 7 ? sc : /** @type {number[]} */ (SCALE_STEPS[PARENT7[scale] || 'MAJOR']); };   // (each parent is a scale)
// each song section's genre (null where it has none); the song's genres, the section `at`'s first
B.sectionGenres = song => {
  const b = /** @type {BandRecord} */ ((song && song.band) || {}), secs = (song && song.sections) || [], ml = b.moreLike;
  if (ml && ml.amount > 0) return secs.map(() => ml.to);
  return secs.map(() => b.genre || null);
};
B.songGenres = (song, at) => {
  const per = B.sectionGenres(song), b = /** @type {BandRecord} */ ((song && song.band) || {}), out = /** @type {string[]} */ ([]);
  /** @param {string | null | undefined} g */
  const add = g => { if (g && BY.has(g) && !out.includes(g)) out.push(g); };
  add(per[clamp(/** @type {number} */ (at) | 0, 0, Math.max(0, per.length - 1))]);
  per.forEach(add); if (b.moreLike && b.moreLike.amount > 0) add(b.moreLike.from); add(b.genre);
  return out;
};
// a genre's harmonic style (the progressions its players reach for): read from its name; else from its sound style
// (B.styleOf, docs/STELLATE88.md 25: how its records sound, so coarser: FLAMENCO and RAGA are both 'world'); else
// from its family
/** @type {[string, RegExp][]} */
const STYLE_RX = [['METAL', /METAL|DOOM|SLUDGE|DJENT|GRIND|THRASH|METALCORE/], ['FLAMENCO', /FLAMENCO|RUMBA|SEVILLAN|BULERIA|ANDALU/], ['LATIN', /REGGAETON|DEMBOW/],
  ['REGGAE', /REGGAE|\bDUB\b|SKA|ROCKSTEADY|DANCEHALL|LOVERS/], ['BLUES', /BLUES|BOOGIE(?:WOOGIE| ROCK)|SHUFFLE/], ['GOSPEL', /GOSPEL|SPIRITUAL/], ['RAGTIME', /RAGTIME|STRIDE|DIXIE|TRAD JAZZ|MARABI|BARBERSHOP/],
  ['JAZZ', /JAZZ|BEBOP|\bBOP\b|SWING|BIG BAND/], ['FUNK', /FUNK|DISCO/], ['SOUL', /SOUL|TAMBOURINE|R&B|RNB|NEW JACK/], ['DOOWOP', /DOO-?WOP/],
  ['CITYPOP', /CITY POP|YACHT|SMOOTH|AOR/], ['PUNK', /PUNK|GRUNGE|EMO\b|HARDCORE/], ['ROCK', /ROCK|SURF|PSYCH|KRAUT|GARAGE ROCK|SHOEGAZE|SPY/],
  ['HIPHOP', /HIP|RAP|TRAP|DRILL|GRIME|BOOM BAP|LO-FI|TRIP HOP|PHONK/], ['DANCE', /HOUSE|TECHNO|TRANCE|RAVE|GARAGE|DRUM|JUNGLE|BREAK|DUBSTEP|EDM|ELECTRO|IDM|EURO|BIG BEAT|FOOTWORK|GQOM|KWAITO|AMAPIANO|SYNTHWAVE/],
  ['TANGO', /TANGO|FADO|KLEZMER|REBETIKO/], ['LATIN', /BOSSA|SAMBA|SALSA|CUMBIA|MERENGUE|BACHATA|MAMBO|\bSON\b|CHA|LATIN|SOCA|CALYPSO|MARIACHI/],
  ['AFRO', /AFRO|HIGHLIFE|JUJU|SOUKOUS|MBAQANGA|ETHIO|KWASSA|COUPE/], ['MODAL', /AMBIENT|DRONE|NEW AGE|RAGA|GAMELAN|TARAB|MAQAM|ARABESQUE|GAGAKU|RAI\b|MAHRAGANAT/],
  ['CLASSICAL', /CHORALE|MINUET|BAROQUE|CLASSICAL|ORCHESTRAL|BALLAD|MARCH|WALTZ/], ['COUNTRY', /COUNTRY|BLUEGRASS|FOLK|HONKY|WESTERN|POLKA|JIG|REEL/]];
/** @type {Record<string, string>} */
const BY_SOUND = { 'extreme-metal': 'METAL', metal: 'METAL', 'hard-rock': 'ROCK', rock: 'ROCK', grunge: 'ROCK', goth: 'ROCK', shoegaze: 'ROCK', 'post-rock': 'ROCK',
  punk: 'PUNK', pop: 'POP', 'dance-pop': 'POP', synthpop: 'POP', chip: 'POP', house: 'DANCE', techno: 'DANCE', trance: 'DANCE', breakbeat: 'DANCE',
  'hip-hop': 'HIPHOP', trap: 'HIPHOP', chill: 'HIPHOP', reggae: 'REGGAE', dub: 'REGGAE', soul: 'SOUL', gospel: 'GOSPEL', funk: 'FUNK', blues: 'BLUES',
  jazz: 'JAZZ', vintage: 'RAGTIME', folk: 'COUNTRY', latin: 'LATIN', world: 'MODAL', ambient: 'MODAL', chant: 'CHANT', classical: 'CLASSICAL',
  orchestral: 'CLASSICAL', opera: 'CLASSICAL', choral: 'CLASSICAL', minimalism: 'CLASSICAL', early: 'CLASSICAL' };
/** @param {string | null | undefined} s @returns {string | null} */
const styleBy = s => { for (const [st, rx] of STYLE_RX) if (rx.test(s || '')) return st; return null; };
/** @param {BandGenre} g @returns {string} */
const styleOfGenre = g => { let snd = /** @type {string | null} */ (null); try { snd = typeof B.styleOf === 'function' ? B.styleOf(g.name) : null; } catch (e) { snd = null; }
  return (B.isChant(g) ? 'CHANT' : styleBy(g.name)) || BY_SOUND[/** @type {string} */ (snd)] || styleBy(g.family) || 'POP'; };
// the idioms: [name, numerals (degrees of the MAJOR scale, flats and sharps as written: bVII is a whole step under the
// tonic whatever the mode), bars a chord, for a major genre (M), a minor one (m) or either]
// <spl progressions> made by tools/content.mjs from ui/spl/band/progressions.spl: change it there
/** @type {Record<string, [string, string, number, string][]>} */
const IDIOMS = {
  BLUES: [['12-BAR BLUES', 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7', 1, 'M'], ['QUICK CHANGE', 'I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7', 1, 'M'], ['8-BAR BLUES', 'I7 V7 IV7 IV7 I7 V7 I7 V7', 1, 'M'], ['MINOR BLUES', 'i7 i7 i7 i7 iv7 iv7 i7 i7 bVI7 V7 i7 V7', 1, 'm'], ['BLUES TURNAROUND', 'I7 IV7 I7 V7', 1, '']],
  JAZZ: [['II-V-I', 'ii7 V7 Imaj7 Imaj7', 1, 'M'], ['RHYTHM CHANGES', 'Imaj7 vi7 ii7 V7 iii7 VI7 ii7 V7', 0.5, 'M'], ['RHYTHM BRIDGE', 'III7 III7 VI7 VI7 II7 II7 V7 V7', 1, 'M'], ['TURNAROUND', 'Imaj7 VI7 ii7 V7', 1, 'M'], ['BACKDOOR', 'iv7 bVII7 Imaj7 Imaj7', 1, 'M'], ['MINOR II-V-I', 'ii7b5 V7 i7 i7', 1, 'm'], ['CYCLE OF FIFTHS', 'ii7 V7 Imaj7 IVmaj7 vii7b5 III7 vi7 vi7', 1, '']],
  METAL: [['i bVI bVII', 'i5 bVI5 bVII5 i5', 1, ''], ['PHRYGIAN RIFF', 'i5 bII5 i5 bII5', 1, ''], ['GALLOP', 'i5 bVI5 bIII5 bVII5', 1, ''], ['CHROMATIC DOOM', 'i5 bII5 bIII5 bII5', 1, ''], ['EPIC', 'i bVI bIII bVII', 1, '']],
  FLAMENCO: [['ANDALUSIAN', 'iv bIII bII I', 1, ''], ['ANDALUSIAN (MINOR)', 'i bVII bVI V', 1, ''], ['PHRYGIAN CADENCE', 'bII I', 2, ''], ['RUMBA', 'i iv V7 i', 1, '']],
  REGGAE: [['ONE DROP', 'I IV', 2, 'M'], ['ONE DROP (MINOR)', 'i iv', 2, 'm'], ['ROCKERS', 'i bVII', 2, 'm'], ['RIDDIM', 'I vi IV V', 1, 'M'], ['SKANK', 'I IV V IV', 1, 'M']],
  GOSPEL: [['GOSPEL TURNAROUND', 'I I7 IV #ivo I vi7 ii7 V7', 0.5, ''], ['CHURCH I-vi-ii-V', 'I vi7 ii7 V7', 1, ''], ['THREE-SIX-TWO-FIVE', 'iii7 VI7 ii7 V7', 1, ''], ['PLAGAL AMEN', 'I IV I IV', 1, ''], ['SEVEN-THREE', 'I iii7 IV V', 1, '']],
  RAGTIME: [['RAGTIME CIRCLE', 'III7 VI7 II7 V7', 1, ''], ['I-VI-II-V', 'I VI7 II7 V7', 1, ''], ['MINOR PLAGAL', 'I I7 IV iv', 1, ''], ['STRAIN', 'I I V7 V7 V7 V7 I I', 1, '']],
  FUNK: [['ONE-CHORD VAMP', 'i7', 4, 'm'], ['ONE-CHORD (DOMINANT)', 'I9', 4, 'M'], ['DORIAN TWO', 'i7 IV7', 2, 'm'], ['TWO-CHORD', 'I7 IV7', 2, 'M'], ['DISCO', 'ii7 V7 Imaj7 vi7', 1, '']],
  SOUL: [['FIFTIES', 'I vi IV V', 1, 'M'], ['SOUL TWO', 'ii7 V7', 2, ''], ['SIXTIES', 'I IV I V', 1, 'M'], ['MINOR SOUL', 'i7 iv7 bVII7 bIIImaj7', 1, 'm']],
  DOOWOP: [['DOO-WOP', 'I vi IV V', 1, ''], ['I-vi-ii-V', 'I vi ii V', 1, '']],
  CITYPOP: [['CITY DESCENT', 'IVmaj7 III7 vi7 v7 I7', 1, ''], ['ii-V-iii-vi', 'ii7 V7 iii7 vi7', 1, ''], ['ROYAL ROAD', 'IVmaj7 V7 iii7 vi7', 1, '']],
  PUNK: [['THREE CHORDS', 'I IV V IV', 1, 'M'], ['I-V-vi-IV', 'I V vi IV', 1, 'M'], ['MINOR PUNK', 'i bVI bIII bVII', 1, 'm'], ['POWER', 'I5 bVII5 IV5 I5', 1, '']],
  ROCK: [['I-IV-V', 'I IV V I', 1, 'M'], ['MIXOLYDIAN', 'I bVII IV I', 1, ''], ['I-V-IV', 'I V IV IV', 1, 'M'], ['AEOLIAN', 'i bVII bVI bVII', 1, 'm'], ['SURF', 'i bVI V7 i', 1, 'm']],
  HIPHOP: [['TWO-CHORD LOOP', 'i bVI', 2, ''], ['MINOR LOOP', 'i iv', 2, ''], ['LO-FI', 'ii7 V7 Imaj7 vi7', 1, ''], ['DARK', 'i bII', 2, '']],
  DANCE: [['ANTHEM', 'i bVI bIII bVII', 1, ''], ['POP DROP', 'vi IV I V', 1, 'M'], ['MINOR VAMP', 'i bVII bVI bVII', 1, 'm'], ['DEEP', 'i7 iv7', 2, ''], ['HOUSE', 'ii7 V7 Imaj7 vi7', 1, 'M']],
  TANGO: [['TANGO', 'i V7 V7 i', 1, ''], ['MINOR CADENCE', 'i iv V7 i', 1, ''], ['LAMENT', 'i bVII bVI V7', 1, ''], ['RELATIVE', 'i bIII bVII i', 1, '']],
  LATIN: [['BOSSA', 'Imaj7 II7 ii7 V7', 1, 'M'], ['MONTUNO', 'I IV V IV', 0.5, 'M'], ['MINOR MONTUNO', 'i iv V7 iv', 0.5, 'm'], ['CUMBIA', 'I V7', 2, ''], ['REGGAETON', 'i bVI bIII bVII', 1, 'm']],
  AFRO: [['HIGHLIFE', 'I IV I V', 1, ''], ['AFROBEAT VAMP', 'i7 iv7', 2, ''], ['AMAPIANO', 'ii7 V7 Imaj7 vi7', 1, ''], ['PALMWINE', 'I V7 I IV', 1, '']],
  MODAL: [['DRONE', 'I', 4, ''], ['TWO-CHORD DRIFT', 'Imaj7 IVmaj7', 2, ''], ['LYDIAN DRIFT', 'I II', 2, ''], ['MAQAM TURN', 'I bII I bVII', 1, '']],
  CHANT: [['DRONE', 'I', 4, ''], ['FIFTH', 'I5', 4, '']],
  CLASSICAL: [['CADENCE', 'I IV V I', 1, ''], ['CANON', 'I V vi iii IV I IV V', 1, 'M'], ['CIRCLE', 'I IV viio iii vi ii V I', 1, 'M'], ['LAMENT', 'i bVII bVI V', 1, 'm'], ['MINOR CADENCE', 'i iv V i', 1, 'm']],
  COUNTRY: [['I-IV-V', 'I IV V I', 1, ''], ['TWO-STEP', 'I I IV I V V I I', 1, ''], ['TEXAS', 'I II7 V7 I', 1, ''], ['WALTZ', 'I V7 V7 I', 1, '']],
  POP: [['I-V-vi-IV', 'I V vi IV', 1, 'M'], ['vi-IV-I-V', 'vi IV I V', 1, 'M'], ['FIFTIES', 'I vi IV V', 1, 'M'], ['MINOR POP', 'i bVI bIII bVII', 1, 'm'], ['ROYAL ROAD', 'IV V iii vi', 1, '']],
};
// </spl>
const MAJ_STEPS = [0, 2, 4, 5, 7, 9, 11];
// a numeral (on the major scale) as a pitch class over the tonic and a quality
/** @param {string} tok @returns {{ pc: number, q: string, acc: string } | null} */
function numeral(tok) {
  const m = /^(b|#)?([ivIV]+)(o|\+)?(maj7|7b5|7|9|6|5)?$/.exec(tok); if (!m) return null;
  const d = ROMAN.indexOf(m[2].toUpperCase()); if (d < 0) return null;
  const minor = m[2] === m[2].toLowerCase(), x = m[4] || '';
  let q = m[3] === 'o' ? 'DIM' : m[3] === '+' ? 'AUG' : minor ? 'MIN' : 'MAJ';
  if (x === '7') q = minor ? 'M7' : '7'; else if (x === 'maj7') q = 'MAJ7'; else if (x === '7b5') q = 'M7B5'; else if (x === '9') q = minor ? 'MIN9' : '9'; else if (x === '6') q = minor ? 'M6' : '6'; else if (x === '5') q = '5';
  return { pc: mod(MAJ_STEPS[d] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0), 12), q, acc: m[1] || '' };
}
// a pitch class over the tonic as a degree of the song's scale: its own, else a flat or a sharp of one
// (the way it was written first: a raised fourth stays sharp)
/** @param {number} pc @param {number[]} steps @param {string} acc */
const degreeIn = (pc, steps, acc) => { const k = steps.indexOf(pc); if (k >= 0) return ROMAN[k];
  const flat = steps.indexOf(mod(pc + 1, 12)), sharp = steps.indexOf(mod(pc - 1, 12));
  return acc === '#' && sharp >= 0 ? '#' + ROMAN[sharp] : flat >= 0 ? 'b' + ROMAN[flat] : sharp >= 0 ? '#' + ROMAN[sharp] : 'I'; };
const MINQ = new Set(['MIN', 'M7', 'M6', 'MIN9', 'DIM', 'M7B5']);
/** @type {Record<string, string>} */
const QSUF = { MAJ: '', MIN: '', 7: '7', M7: '7', MAJ7: 'maj7', DIM: 'o', M7B5: '7b5', AUG: '+', 9: '9', MIN9: '9', 6: '6', M6: '6', 5: '5' };
/** @param {BandSeqChord[]} chords */
const libText = chords => chords.map(c => { const m = /** @type {RegExpExecArray} */ (/^([b#]?)(.+)$/.exec(c.deg)); return m[1] + (MINQ.has(c.q) ? m[2].toLowerCase() : m[2]) + (QSUF[c.q] != null ? QSUF[c.q] : ''); }).join(' ');
// chords [{pc, q, bars}] as a sequence in the song (degrees of its scale, beats of its bar), the same in a row joined
/** @param {{ pc: number, q: string, acc?: string, bars: number }[]} list @param {number[]} steps @param {number} bpb @returns {BandSeqChord[]} */
const inSong = (list, steps, bpb) => {
  const out = /** @type {BandSeqChord[]} */ ([]);
  list.forEach(c => { const deg = degreeIn(c.pc, steps, /** @type {string} */ (c.acc)), beats = Math.max(1, Math.round(c.bars * bpb)), last = out[out.length - 1];
    if (last && last.deg === deg && last.q === c.q) last.beats += beats; else out.push({ deg, q: c.q, inv: 0, beats }); });
  return out;
};
// a genre's sequences, in the song's key and scale: the changes the composer plays it (verse, chorus, bridge; their
// names) and its style's idioms. [{name, text, chords, bars}]
B.genreSequences = (name, song) => {
  const g = BY.get(name); if (!g) return [];
  const steps = degreesOf((song && song.scale) || 'MINOR'), bpb = B.pulse(g.meter).transport / 4, out = /** @type {BandSequence[]} */ ([]), seen = new Set();
  const mode = MODES[MODES[g.mode]?.length === 5 ? 'ION' : g.mode] || MODES.AEO, minorG = mod(mode[2] - mode[0], 12) === 3;
  /** @param {string} nm @param {{ pc: number, q: string, acc?: string, bars: number }[]} list */
  const push = (nm, list) => { const chords = inSong(list, steps, bpb), key = JSON.stringify(chords.map(c => [c.deg, c.q, c.beats])); if (!chords.length || seen.has(key)) return; seen.add(key);
    out.push({ name: nm.slice(0, 24), text: libText(chords), chords, bars: chords.reduce((a, c) => a + c.beats, 0) / bpb, genre: name }); };
  (g.cycles || []).forEach((cy, i) => {
    if (!cy || !cy.length) return;
    const hold = g.hold && cy.length > 1 && cy.every((d, k) => !k || d !== cy[k - 1]) ? 2 : 1;
    let n = cy.length; for (let q = 1; q < cy.length; ++q) if (cy.length % q === 0 && cy.every((d, k) => d === cy[k % q])) { n = q; break; }
    const role = ['VERSE', 'CHORUS', 'BRIDGE'][i] || 'PART ' + (i + 1), cn = (g.cycleNames || [])[i];
    push((cn && cn !== 'ONE' ? cn + ' · ' : '') + role, cy.slice(0, n).map(d => { const dd = mod(d, 7), dom = g.chord === 'DOM7' || (g.chord === 'JAZZ' && dd === 4); // (as the composer sounds it: harmonise's pcs)
      return { pc: mode[dd], q: chordOf(mode, g.chord || 'PLAIN', dd, dom, 4).q, bars: n === 1 ? 1 : hold }; }));
  });
  (IDIOMS[styleOfGenre(g)] || IDIOMS.POP).filter(x => !x[3] || (x[3] === 'm') === minorG)
    .forEach(([nm, text, bars]) => { const list = text.split(/\s+/).map(numeral).filter(Boolean).map(c => Object.assign(/** @type {{ pc: number, q: string, acc: string }} */ (c), { bars })); push(nm, list); });
  return out;
};
// the CHORDS page's library, the song's own genres first: [{genre, style, scale, items}] (the section `at`'s first)
B.chordLibrary = (song, at) => B.songGenres(song, at).map(n => ({ genre: n, style: styleOfGenre(/** @type {BandGenre} */ (BY.get(n))), scale: B.scaleOfGenre(n), items: B.genreSequences(n, song) }));
B.sectionScales = song => B.sectionGenres(song).map(n => (n && B.scaleOfGenre(n)) || (song && song.scale) || null);
B.styleOfGenre = n => BY.has(n) ? styleOfGenre(/** @type {BandGenre} */ (BY.get(n))) : null;
// a song moved from one scale to another, degree for degree (MORE LIKE's mode): the pitched notes on a degree of the
// old scale to that degree of the new one; a chord whose quality was its degree's own takes the new one
// a note in `from` moved to `to`, degree for degree of their colours (a note off the scale stays)
B.modeNote = (key, from, to) => { const a = colourOf(from), b = colourOf(to); return n => { const d = a.indexOf(mod(n - key, 12)); return d >= 0 ? clamp(n + b[d] - a[d], 0, 127) : n; }; };
B.modeShift = (song, to) => {
  const from = song.scale || 'MINOR'; if (from === to) return song;
  const a = colourOf(from), b = colourOf(to), da = degreesOf(from), db = degreesOf(to), key = song.key | 0;
  song.scale = to;
  const move = B.modeNote(key, from, to);
  // (every variant of a SUB, and the music a clip has beside its notes: ui/os/doc/cells.js)
  /** @param {any} p @returns {any[]} */
  const all = p => [...(p.notes || []), ...(p.subs || []).flatMap((/** @type {any} */ u) => (u.vars || []).flatMap((/** @type {any} */ v) => v.notes || [])), ...(p.srcs || []).flatMap(all)];
  if (JSON.stringify(a) !== JSON.stringify(b)) (song.tracks || []).forEach(tr => { if (tr.mode !== 3) (tr.patterns || []).forEach(p => all(p).forEach(n => { n.n = move(n.n); })); });
  // the chords keep their numerals (their functions); one whose quality was its degree's own takes the new one
  /** @param {number[]} st @param {number} d @param {string} q */
  const own = (st, d, q) => { const c = chordOf(st, 'PLAIN', d, false, 4).q, s7 = chordOf(st, 'SEVENS', d, false, 4).q; return q === c ? 'T' : q === s7 ? 'S' : null; };
  (song.progs || []).forEach(pr => (pr.chords || []).forEach(c => {
    if (c.root || !c.deg || /^[b#]/.test(c.deg)) return;
    const d = ROMAN.indexOf(String(c.deg).toUpperCase()), k = d < 0 ? null : own(da, d, c.q);
    if (k) c.q = chordOf(db, k === 'T' ? 'PLAIN' : 'SEVENS', d, false, 4).q;
  }));
  return song;
};

/** @param {number} x */
const near6s = x => { x = mod(x, 12); return x > 5 ? x - 12 : x; };

if (typeof module !== 'undefined' && module.exports) module.exports = B;

if (typeof module !== 'undefined' && module.exports) {
  module.exports = B;
  try { vinyl = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'micro/vinyl.json'), 'utf8')); } catch { /* composer without the microcode library */ }
  try { B.setCast(JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'cast.json'), 'utf8'))); } catch (e) { /* no overlay: Stellate's casting alone */ }
}
else if (typeof fetch === 'function') {
  const here = (typeof document !== 'undefined' && document.currentScript && /** @type {HTMLScriptElement} */ (document.currentScript).src) ? /** @type {HTMLScriptElement} */ (document.currentScript).src.replace(/[^/]*$/, '') : '';
  // (a file is read once for the whole page: the same shelf as L.fetchJSON, ui/os/core/lib.js)
  const page = /** @type {any} */ (window), shelf = page.S88Files = page.S88Files || {};
  const file = (/** @type {string} */ f) => shelf[f] || (shelf[f] = fetch(here + f).then(r => r.ok ? r.json() : null).catch(() => null));
  B.usePresets(B.fromDrawers());
  // (the page has read them before this file is used: ui/os/app/ready.js)
  if (page.S88?.castRead) { B.setCast(page.S88.castRead); B.setGenres(B.genreBook()); B.ready = Promise.resolve(); } else B.ready = Promise.all([
    Promise.all(['genres', 'studies'].map(S88Drawers.labels)).then(() => B.setGenres(B.genreBook())),
    file('cast.json').then((/** @type {any} */ v) => v && B.setCast(v)),
  ]).catch(() => 0);
  if (S88.vinylRead) vinyl = S88.vinylRead;
  else B.ready = Promise.all([B.ready, file('micro/vinyl.json')]).then(([, program]) => { vinyl = program; });
}
})(typeof window !== 'undefined' ? window : globalThis);
