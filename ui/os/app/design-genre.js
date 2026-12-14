// STELLATE 88 core: GENRE DESIGN (docs/STELLATE88.md section 49), a genre of your own: no drawing. Open any of the
// factory's 516 genres (ui/genres.json) or one of yours, change its drum lanes, its three themes, its chord cycles,
// its tempo, mode, form and sounds, hear it as a new song, and save it beside the factory's: yours are kept as presets
// ('genres') and the band (ui/stellate.js, setOwnGenres) composes from them as from any other, on COMPOSE too.
// HI-RES draws it in hires/pages/v-design-genre.js.
(function () {
'use strict';
const Host = window.S88Host;
const A = window.S88App, U = window.S88State.U, C = window.S88C, L = window.S88L;
const clamp = Host.clamp;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const band = () => L.band();
/** a factory genre as Stellate made it (none without the band) @param {string} n @returns {BandGenre | null} */
const factory = n => { const b = band(); return b.stellateGenre ? b.stellateGenre(n) : null; };
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));

// ======================================================================= what a genre is made of
const LANES = 'KSCHOTRB', LANE_NAMES = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN HAT', 'TOM', 'RIM', 'BELL'];
const THEMES = ['BASS', 'KEYS', 'LEAD'], MEMBERS = ['DRUMS', 'BASS', 'KEYS', 'LEAD'];
// a theme's step: rest, hold, a degree up (1..9) or down (a..c: -1..-3); the grid's rows, top to bottom
const ROWS = ['9', '8', '7', '6', '5', '4', '3', '2', '1', 'a', 'b', 'c'];
const NOTE_CHARS = new Set(['.', '-', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const SECTIONS = ['VERSE', 'CHORUS', 'BRIDGE'];
// the choices, as genres.json describes them (its "fields")
const PRACTICES = [
  { label: 'AUTO', tip: 'Use the usual parts for this style' },
  { label: 'DRONE', tip: 'The lowest part holds the home note' },
  { label: 'RESPONSE', tip: 'Lead and keys take turns a bar at a time' },
  { label: 'INTERLOCK', tip: 'Lead and keys divide the eighth notes between them' },
  { label: 'FLEXIBLE', tip: 'Players lean ahead or behind the beat together' }
];
/** @type {{ f: string, label: string, list: string[], names?: string[], tip: string }[]} */
const CHOICES = [
  { f: 'meter', label: 'METER', get list() { return band().meters.map((/** @type {BandPulse} */ p) => p.id); }, get names() { return band().meters.map((/** @type {BandPulse} */ p) => p.name); }, tip: 'Meter' },
  { f: 'key', label: 'KEY', list: KEYS, tip: 'Key' },
  { f: 'mode', label: 'MODE', list: ['ION', 'DOR', 'PHR', 'LYD', 'MIX', 'AEO', 'HAR', 'PMAJ', 'HIJAZ', 'SHUR', 'HOMAYUN', 'CHAHARGAH', 'PELOG'], tip: 'Chords\' mode' },
  { f: 'subj', label: 'SCALE', list: ['ION', 'DOR', 'PHR', 'LYD', 'MIX', 'AEO', 'HAR', 'PMAJ', 'HIJAZ', 'SHUR', 'HOMAYUN', 'CHAHARGAH', 'PELOG', 'PENT', 'BLUES'], tip: 'Themes\' scale' },
  { f: 'follow', label: 'FOLLOW', list: ['DEG', 'SEMI', 'NONE'], tip: 'Themes follow chords: by degree, semitone, or not' },
  { f: 'chord', label: 'CHORDS', list: ['PLAIN', 'SEVENS', 'NINE', 'DOM7', 'JAZZ'], tip: 'Chord richness' },
  { f: 'plan', label: 'FORM', get list() { return Object.keys(band().FORMS); }, tip: 'Song form' },
  { f: 'secbars', label: 'SECTION', list: ['8', '12', '16'], names: ['8 BARS', '12 BARS', '16 BARS'], tip: 'Bars a section' },
  { f: 'keys', label: 'KEYS', list: ['STAB', 'LINE'], tip: 'Keys: chords or a line' },
  { f: 'sent', label: 'LEAD', list: ['VARY', 'LONG', 'HOLD', 'AABB'], tip: 'Lead phrasing' },
  { f: 'kit', label: 'KIT', list: ['10', 'TIGHT', 'DEEP', '80', 'STD', 'PERC'], tip: 'Drum kit' },
  { f: 'amp', label: 'AMP', list: ['NONE', 'CLEAN', 'WAH', 'JAZZ', 'DRIVE', 'CRUNCH', 'FUZZ', 'NYLON', 'WASH'], tip: 'Lead amp' },
];
// the rest of a genre, set by typed commands (a genre's script: ui/spl/libraries/genres.spl): the band's rules and habits, a
// member's colour, when and where the genre began
const RULES = { hold: { label: 'HOLD', min: 0, max: 1, tip: '1: chords that change every bar are each held two bars' }, anchor: { label: 'ANCHOR', min: 0, max: 1, tip: '1: a long note off the chord is moved onto it' },
  walk: { label: 'WALK', min: 0, max: 1, tip: '1: the bass walks in solos' }, glue: { label: 'GLUE', min: 0, max: 9, tip: 'How hard the band is pressed together, 0 to 9' } };
const FLAGS = ['ACID', 'HARM', 'HUMAN', 'LOCK', 'SQUARE', 'LEADGTR', 'LEAN', 'SPLIT', 'NOKIT', 'TREM', 'ROLLS'];
const COL_INSERTS = ['OFF', 'SOFT', 'HARD', 'FUZZ', 'CRUSH', 'CHOR', 'PHASR', 'FLANG'], COL_LFOS = ['NONE', 'TREM', 'WOB', 'VIB'], COL_SYNCS = ['FREE', '8', '4', '2', '1', '2BAR', '4BAR'];
const COL_NONE = ['OFF', 0, 0, 0, 0, 0, 'NONE', 0, 'FREE', 0];
const YEAR_SOURCES = ['stellate', 'common', 'parent'];
/** chords typed as numerals of the mode (II V I VI) or as 1..7: degrees from 0, or null @param {string} text @returns {number[] | null} */
const degreesOf = text => { const out = []; for (const w of String(text).trim().toUpperCase().split(/[\s,]+/).filter(Boolean)) { const i = DEGREES.indexOf(w), d = i >= 0 ? i : /^[1-7]$/.test(w) ? +w - 1 : -1; if (d < 0) return null; out.push(d); } return out.length ? out : null; };
const choiceOf = (/** @type {string} */ f) => CHOICES.find(q => q.f === f) || null;
const NUMS = { bpm: { label: 'TEMPO', min: 40, max: 240, tip: 'BPM' }, swing: { label: 'SWING', min: 0, max: 90, tip: 'Swing' } };

/** track steps per musical bar @param {Partial<BandGenre> | null | undefined} g */
const stepsOf = g => band().pulse(g?.meter).steps;
/** a lane or theme fitted to n steps @param {string} s @param {number} n */
const fit = (s, n) => (String(s || '') + '.'.repeat(n)).slice(0, n);
// Count against the original meter before resizing a theme.
const barsOf = (/** @type {string | undefined} */ s, n = stepsOf(draft())) => String(s || '').length > n ? 2 : 1;
/** a theme fitted to its bars at the genre's steps @param {BandGenre} g @param {string | undefined} s */
const fitT = (g, s) => fit(s || '', stepsOf(g) * barsOf(s, stepsOf(g)));
/** the steps of chair t's theme @param {number} t */
const themeSteps = t => { const g = draft(); return g ? stepsOf(g) * barsOf(g.themes[t]) : 16; };
// the sounds each member has had in the factory's genres: the choices for each
/** @type {string[][] | null} */
let SOUNDS = null;
const soundsOf = (/** @type {number} */ m) => {
  if (!SOUNDS) { const b = band(), s = [new Set(), new Set(), new Set(), new Set()]; for (const g of b.genres()) { const r = factory(g.name); ((r && r.sounds) || []).forEach((x, i) => { if (s[i]) s[i].add(x); }); }
    SOUNDS = s.map(x => /** @type {string[]} */ ([...x]).sort()); if (!SOUNDS[0].length) SOUNDS = null; }
  return SOUNDS ? SOUNDS[m] || [] : [];
};

// ======================================================================= the genre being designed, and yours
const D = () => U.design;
/** @returns {BandGenre | null} */
/** a section first (or two, to move one), when there is a draft: the walk's way in @type {(n: number) => () => [string, object] | null} */
const needSecs = n => () => { const g = draft(); return g && secsOf(g).length < n ? ['design.genre.sec.add', { role: 'VERSE' }] : null; };
/** a variation first (one with an AMOUNT, when ranged), when there is a draft: the walk's way in @type {(ranged: boolean) => () => [string, object] | null} */
const needVar = ranged => () => { const g = draft(), ok = (/** @type {string} */ k) => !ranged || (!!VAR_N[k] && VAR_N[k][1] > VAR_N[k][0]); if (!g || [0, 1, 2, 3].some(t => varsOf(g, t).some(q => ok(q.kind)))) return null;
  for (let t = 0; t < 4; ++t) { const k = kindsOf(t).find(ok); if (k && varsOf(g, t).length < VAR_MAX) return ['design.genre.var.add', { t, kind: k }]; } return null; };
const draft = () => /** @type {BandGenre | null} */ (D().g || null);
/** your saved genres, as the presets keep them @returns {BandGenre[]} */
const own = () => (L.user.genres || []).map(p => { try { return /** @type {BandGenre} */ (typeof p.json === 'string' ? JSON.parse(p.json) : p.json); } catch (e) { return null; } }).filter(g => !!g && !!g.name).map(g => /** @type {BandGenre} */ (g));
const isOwn = (/** @type {string} */ name) => own().some(g => g.name === name);
const isFactory = (/** @type {string} */ name) => { const b = band(); return b.isFactoryGenre ? b.isFactoryGenre(name) : false; };
// the band told of yours (and of the one being designed, once heard), and COMPOSE's list made again
/** @param {BandGenre | null} [extra] */
const sync = extra => {
  const b = band(); if (!b.setOwnGenres) return;
  const list = own().filter(g => !extra || g.name !== extra.name);
  b.setOwnGenres(extra ? list.concat([extra]) : list);
  const P = A.genreParts; if (P) P.GS.G0 = null;
};
A.designGenreSync = () => L.refreshUser('genres').then(() => sync(null), () => null);
// (at start: yours, once the band is there)
Promise.resolve(/** @type {any} */ (band()).ready).then(() => A.designGenreSync(), () => null);

/** a name of your own from a genre's: never a factory genre's @param {string} name */
const mine = name => { let n = String(name || 'GENRE').toUpperCase().slice(0, 19) + ' MINE', k = 2; while (isFactory(n)) n = String(name).toUpperCase().slice(0, 17) + ' MINE ' + k++; return n; };
const BLANK = () => /** @type {BandGenre} */ ({ name: 'MY GENRE', family: 'YOURS', bpm: 120, swing: 0, key: 0, meter: '44', mode: 'AEO', subj: 'AEO', follow: 'DEG', chord: 'PLAIN', plan: 'SONG',
  secbars: 16, hold: 0, anchor: 0, keys: 'STAB', walk: 0, sent: 'VARY', kit: 'STD', cycles: [[0, 5, 3, 4], [3, 4, 0, 0], [5, 3, 0, 4]], cycleNames: [null, null, null],
  sounds: ['DRUM:DRUM KIT', 'ANALOG:SUB BASS', 'FM6:ORGAN', 'ANALOG:PLUCK'], who: ['BASS', 'KEYS', 'SYNTH'], look: ['KEYS', 'SYNTH'], amp: 'NONE', flags: [],
  drums: { K: 'x...x...x...x...', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, themes: ['1-..1-..5-..1-..', '..3-..3-..3-..3-', '5-3-1---5-6-5---'],
  glue: 4, trim: [0, 0, 0, 0], tone: [0, 0, 0, 0], colour: [], x: 0.5, y: 0.5, placed: 'map', order: 0, parent: null, kin: [], year: new Date().getFullYear(), place: '', yearSource: 'common' });
/** @param {BandGenre} g */
const open = g => { const d = /** @type {BandGenre} */ (clone(g)); const n = stepsOf(d); d.themes = [0, 1, 2].map(i => fit((d.themes || [])[i], n * barsOf((d.themes || [])[i], n))); d.drums = Object.assign({}, d.drums || {}); d.cycles = (d.cycles || [[0, 0, 0, 0]]).slice(0, 3).map(c => c.slice()); while (d.cycles.length < 3) d.cycles.push(d.cycles[0].slice());
  D().g = d; D().gdirty = 0; D().gv = 0; if (!(D().gt >= 0 && D().gt < 3)) D().gt = 0; D().gsec = 0; };
/** change the genre being designed @param {(g: BandGenre) => void} f */
const edit = f => { const g = draft(); if (!g) return; f(g); D().gdirty = 1; };
const has = () => !!draft();

// the genres to open: yours, then the factory's in the band's order, those the search finds
A.designGenreList = () => {
  const q = String(D().gq || '').toUpperCase(), b = band(), mineL = own().map(g => g.name), mset = new Set(mineL);
  const all = mineL.concat(b.genres().map(g => g.name).filter(n => !mset.has(n)));
  return all.filter(n => !q || n.includes(q)).map(n => ({ name: n, own: mset.has(n) }));
};
// THE LIBRARY (spec 50) for a chair: 0 the drums, 1..3 a theme (any of the library's themes, whatever chair it was
// written for); the suggestions: the genre's own family first, then those of its feel and tempo, at most 8 a chair
const LIB_KIND = ['DRUMS', 'THEME', 'THEME', 'THEME'];
/** @param {number} t */
const libFor = t => A.patternLibrary().filter(r => typeof r.text === 'string' && (t === 0 ? r.kind === 'DRUMS' : r.kind !== 'DRUMS'));
/** @param {number} t @param {string} name */
const libRec = (t, name) => libFor(t).find(r => r.name === name) || null;
/** @param {BandGenre} g @param {number} t */
const libSuggest = (g, t) => {
  const all = libFor(t), b = /** @type {any} */ (band()), lf = b.LIB_FEELS ? { feel: g.meter === '34' || g.meter === '128' ? 'IN 3' : g.swing > 0 ? 'SWUNG' : 'STRAIGHT', tempo: g.bpm < 95 ? 'SLOW' : g.bpm > 125 ? 'FAST' : 'MID' } : null;
  const fam = all.filter(r => r.family === (g.tradition || g.family) && r.genre !== g.name && (t === 0 || r.kind === ['', 'BASS', 'KEYS', 'LEAD'][t]));
  const near = lf ? all.filter(r => r.feel === lf.feel && r.tempo === lf.tempo && r.family !== (g.tradition || g.family) && (t === 0 || r.kind === ['', 'BASS', 'KEYS', 'LEAD'][t])) : [];
  return fam.concat(near).slice(0, 8);
};
/** a drum pattern's text (lane letters, then its steps) as lanes @param {string} text */
const lanesOf = text => { /** @type {Record<string, string>} */ const o = {}; for (const m of String(text).matchAll(/([KSCHOTRB])([.xX]+)/g)) o[m[1]] = m[2]; return o; };
A.designGenreLibItems = () => { const g = draft(); if (!g) return []; /** @type {MenuItem[]} */ const items = [];
  MEMBERS.forEach((nm, t) => { const l = libSuggest(g, t); items.push(/** @type {MenuItem} */ ({ label: 'INTO ' + nm, disabled: true }));
    l.forEach(r => items.push({ cmd: 'design.genre.take', args: { t, name: r.name }, hint: r.feel + ' · ' + r.tempo }));
    if (!l.length) items.push({ label: 'NONE NEAR IT', disabled: true }); if (t < 3) items.push({ sep: true }); });
  return items; };
A.DESIGN_GENRE = { LANES, LANE_NAMES, THEMES, MEMBERS, ROWS, KEYS, DEGREES, SECTIONS, CHOICES, NUMS, stepsOf, soundsOf, isOwn };
// ======================================================================= the genre cube (docs/HIG.md 13, docs/CUBE.md "Genre")
// A genre's feel is a place: TEMPO, SWING and DENSITY (drum hits a bar of 16 steps). The factory's genres are marks in
// it; a genre's tradition, by year, is a path through it, and a set list (a lesson order) is a path of the song's PATHS
// library standing on them. Tempo and swing are the genre's own numbers; DENSITY is its own drum bar thinned or filled a
// hit at a time (sweep, below).
const D16 = 48; // DENSITY's top
/** drum hits a bar of 16 steps @param {Partial<BandGenre> | null | undefined} g */
const density = g => { if (!g) return 0; const n = stepsOf(g); let h = 0; for (const k of Object.keys(g.drums || {})) h += (fit(String((/** @type {Record<string, string>} */ (g.drums))[k]), n).match(/[xX]/g) || []).length; return Math.round(h * 16 / n); };
/** @type {GenrePlace[] | null} */
let PLACES = null;
/** the factory's genres as places (made once) @returns {GenrePlace[]} */
const places = () => { if (PLACES) return PLACES; /** @type {GenrePlace[]} */ const out = [];
  for (const x of band().genres()) { const r = factory(x.name); if (r) out.push({ name: r.name, bpm: +r.bpm || 120, swing: +r.swing || 0, dens: density(r), steps: stepsOf(r), year: +(/** @type {any} */ (r).year) || 0, fam: String(r.tradition || r.family || '') }); }
  if (out.length) PLACES = out; return out; };
/** the factory genre nearest a place; wd weighs DENSITY, steps (if given) the steps a bar it must have
 * @param {number} bpm @param {number} swing @param {number} dens @param {number} [wd] @param {number} [steps] */
const nearest = (bpm, swing, dens, wd = 1, steps = 0) => { let best = /** @type {GenrePlace | null} */ (null), bd = Infinity;
  for (const p of places()) { if (steps && p.steps !== steps) continue; const d = ((p.bpm - bpm) / 200) ** 2 + ((p.swing - swing) / 90) ** 2 + wd * ((p.dens - dens) / D16) ** 2; if (d < bd) { bd = d; best = p; } }
  return best; };
// DENSITY is the genre's own drum bar swept by rank (the rhythm cube's RANK read, ui/os/music/rhythm.js): each lane's
// steps ranked by S88Rhythm.fromHits (its hits first, in metric order, then its empty steps, the strongest first), every
// cell of every lane in one order: the bar's own hits first, the weakest last (an off-beat hat before the kick on the
// one), then the steps it leaves empty, a hat's long before a kick's. Density d plays the d lowest, so a move of one
// adds or takes away one hit and the bar comes back as it was. The ranking is of the drums as they were when the sweep
// began (U.design.gdref), kept while only DENSITY changes them: drums edited any other way are the next sweep's bar.
const LANE_KEEP = 'KSCTRBOH', LANE_ADD = /** @type {Record<string, number>} */ ({ H: 1, O: 2, R: 3, B: 3, C: 4, T: 5, S: 6, K: 8 });
/** every cell of the bar's lanes, lowest rank first @param {Record<string, string>} drums @param {number} n @returns {{ l: string, i: number, ch: string }[]} */
const sweepOrder = (drums, n) => {
  const R = window.S88Rhythm, m = R.metric(n), cells = /** @type {{ l: string, i: number, ch: string, k: number[] }[]} */ ([]);
  for (const l of Object.keys(drums)) { const s = fit(String(drums[l]), n), hits = []; for (let i = 0; i < n; ++i) if (/[xX]/.test(s[i])) hits.push(i);
    if (!hits.length) continue; const rk = R.fromHits(hits, n), cnt = hits.length, p = LANE_KEEP.indexOf(l);
    for (let i = 0; i < n; ++i) cells.push(rk[i] < cnt ? { l, i, ch: s[i], k: [0, m[i], p] } : { l, i, ch: 'x', k: [1, (rk[i] - cnt + 1) * (LANE_ADD[l] || 4), -p] }); }
  return cells.sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.i - b.i);
};
/** the drums at a density (hits a bar of 16), swept from the reference bar @param {BandGenre} g @param {number} v */
const sweep = (g, v) => {
  const n = stepsOf(g), now = JSON.stringify(g.drums || {}), ref0 = D().gdref;
  const ref = ref0 && ref0.key === now && ref0.n === n ? ref0 : { key: now, n, drums: /** @type {Record<string, string>} */ (clone(g.drums || {})) };
  const cells = sweepOrder(ref.drums, n), d = clamp(Math.round(clamp(v, 0, D16) * n / 16), 0, cells.length);
  /** @type {Record<string, string[]>} */ const lanes = {};
  cells.slice(0, d).forEach(c => { (lanes[c.l] = lanes[c.l] || Array(n).fill('.'))[c.i] = c.ch; });
  /** @type {Record<string, string>} */ const out = {}; for (const l of Object.keys(ref.drums).concat(LANES.split(''))) if (lanes[l] && !out[l]) out[l] = lanes[l].join(''); // (the lanes in the bar's own order)
  D().gdref = Object.assign(ref, { key: JSON.stringify(out) }); return out;
};
/** a genre's place in the cube, 0..127 on each axis (TEMPO, SWING, DENSITY) @param {{ bpm: number, swing: number, dens: number }} p */
const cubeAt = p => [(p.bpm - NUMS.bpm.min) / (NUMS.bpm.max - NUMS.bpm.min) * 127, (p.swing - NUMS.swing.min) / (NUMS.swing.max - NUMS.swing.min) * 127, p.dens / D16 * 127].map(v => clamp(v, 0, 127));
const far3 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// a set list's places: each genre where it stands, eight bars of it (at its own tempo) to reach the next
const SET_BARS = 8;
/** @param {GenrePlace[]} list @returns {CubePlace[]} */
const setPlaces = list => list.map((p, i) => { const [x, y, z] = cubeAt(p); return { x, y, z, time: i ? Math.round(SET_BARS * 4 * 60000 / Math.max(40, list[i - 1].bpm)) : 0, smooth: 1 }; });
const setRoom = (/** @type {Song} */ s) => (s.paths || []).length < window.S88.LIB_PATHS;
let wanders = 0;
/** a set list into the song's PATHS library (one undo step), chosen on the cube @param {Song} s @param {GenrePlace[]} list @param {string} name0 */
const setList = (s, list, name0) => { const M = window.S88, all = s.paths || [], base = name0.toUpperCase().slice(0, 12); let name = base, k = 1; while (all.some(q => q.name === name)) name = base + ' ' + ++k;
  D().gset = name; U.pathSel = all.length; Host.say(name + ': ' + list.map(p => p.name).join(', '));
  return [window.S88Ops.set(['paths'], all.concat([M.libPath({ name, col: all.length % 8, places: setPlaces(list), loop: -1 })]))]; };
A.designGenreCube = { D16, density, places, nearest, sweep, cubeAt };

// ======================================================================= themes and their variations; the song's rules
// A sequence is a theme (v 0) or one of its variations (v k: vars[t][k - 1]). A variation worked out from the theme
// (UP SHIFT THIN ORN REV) follows the theme; one edited on the grid becomes EDIT, its own text.
const VIEWS = ['PARTS', 'THEMES', 'SONG', 'RULES', 'CODE', 'ABOUT'];
// the sequences: the three themes (t 0..2) and the drums (t 3)
const SEQS = ['BASS', 'KEYS', 'LEAD', 'DRUMS'];
const VAR_KINDS = ['UP', 'SHIFT', 'THIN', 'ORN', 'REV', 'EDIT'], DRUM_KINDS = ['SHIFT', 'THIN', 'FILL', 'REV', 'EDIT'], VAR_MAX = 6;
const kindsOf = (/** @type {number} */ t) => t === 3 ? DRUM_KINDS : VAR_KINDS;
const VAR_N = /** @type {Record<string, [number, number, number]>} */ ({ UP: [-7, 7, 2], SHIFT: [0, 31, 2], THIN: [1, 4, 2], ORN: [1, 4, 1], FILL: [1, 4, 1], REV: [0, 0, 0], EDIT: [0, 0, 0] }); // (n's range, its start)
// the rules a song keeps (RULES): how often the variations change, the energy curve, the key change
const EACH = [0, 1, 2, 4], EACH_NAMES = ['SECTION', 'BAR', '2 BARS', '4 BARS'];
const CURVES = ['AUTO', 'RISE', 'FALL', 'ARC', 'WAVE', 'FLAT'], LIFTS = ['AUTO', 'NONE', 'UP 1', 'UP 2', 'UP 3'];
const ROLES = ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'BUILD', 'DROP', 'BREAK', 'HEAD', 'SOLO', 'TAG', 'OUTRO'];
const SEC_BARS = [0, 1, 2, 4, 8, 12, 16, 24, 32], SEC_REPS = [1, 2, 3, 4], SEC_KEEP = [100, 75, 50, 25], SEC_MAX = 24;
/** @param {BandGenre} g @param {number} t @returns {BandVar[]} */
const varsOf = (g, t) => (g.vars || [])[t] || [];
/** @param {number} t @param {number} v */
const hasSeq = (t, v) => { const g = draft(); return !!g && t >= 0 && t < 4 && v >= 0 && v <= varsOf(g, t).length; };
/** the drums as a text (lanes, each its steps) @param {BandGenre} g */
const drumText = g => { const n = stepsOf(g); return LANES.split('').filter(k => g.drums && /[xX]/.test(g.drums[k] || '')).map(k => k + fit(g.drums[k], n)).join(''); };
/** a sequence's text: a theme's steps, or the drums' lanes @param {BandGenre} g @param {number} t @param {number} v */
const seqText = (g, t, v) => { const q = v ? varsOf(g, t)[v - 1] : null, b = /** @type {any} */ (band());
  if (t === 3) { const d = drumText(g); return q && b.varDrums ? b.varDrums(d, q, stepsOf(g)) : d; }
  const th = fitT(g, g.themes[t]); return q && b.varText ? b.varText(th, q, stepsOf(g)) : th; };
/** its name @param {BandGenre} g @param {number} t @param {number} v */
const seqName = (g, t, v) => { const q = v ? varsOf(g, t)[v - 1] : null, b = /** @type {any} */ (band()); return !q ? SEQS[t] : b.varName ? b.varName(q) : q.kind; };
/** a drum text's lanes, each fitted to n steps (a lane with no hit left out) @param {string} text @param {number} n */
const lanesFit = (text, n) => { /** @type {Record<string, string>} */ const o = {}, l = lanesOf(text); for (const k of Object.keys(l)) { const x = fit(l[k], n); if (/[xX]/.test(x)) o[k] = x; } return o; };
/** change a sequence's text: a worked-out variation is written down first (EDIT) @param {BandGenre} g @param {number} t @param {number} v @param {(s: string) => string} f */
const setSeq = (g, t, v, f) => {
  const s = seqText(g, t, v);
  if (!v) { if (t === 3) g.drums = lanesFit(f(s), stepsOf(g)); else g.themes[t] = f(s); return; }
  const q = varsOf(g, t)[v - 1]; if (q.kind !== 'EDIT') { q.name = seqName(g, t, v); q.kind = 'EDIT'; delete q.n; } q.text = f(s);
};
/** every EDIT variation of theme t fitted again to the theme's steps @param {BandGenre} g @param {number} t */
const refitVars = (g, t) => { if (t === 3) { for (const q of varsOf(g, 3)) if (q.kind === 'EDIT') q.text = Object.entries(lanesFit(String(q.text || ''), stepsOf(g))).map(([k, x]) => k + x).join(''); return; }
  const L = fitT(g, g.themes[t]).length; for (const q of varsOf(g, t)) if (q.kind === 'EDIT') { const x = String(q.text || ''); q.text = x.length < L && x.length * 2 === L ? x + x : fit(x, L); } };
/** the genre's own form, made from its FORM's when it has none @param {BandGenre} g */
const secsOf = g => g.sections || [];
/** the FORM's sections as a start (its chances kept) @param {BandGenre} g @returns {BandGenreSection[]} */
const formSecs = g => { const b = /** @type {any} */ (band()), F = (b.FORMS || {})[g.plan] || (b.FORMS || {}).SONG || [], full = g.secbars || 8, half = full === 12 ? 4 : Math.max(4, full >> 1); let last = 100;
  return F.map((/** @type {[string, number | string, number]} */ [role, len, c]) => { const keep = c > 0 ? c : c < 0 ? last : 100; last = keep; return { role, bars: len === 'F' ? 0 : len === 'H' ? half : len === '2F' ? full * 2 : +len, reps: 1, keep, use: [-1, -1, -1, -1] }; }); };
/** the song HEAR IT makes at the seed, its sections and what each theme plays (memoised on the genre as it stands) */
let FORM_MEMO = { key: '', form: /** @type {any} */ (null) };
// (a genre with code: its rules for the seed, worked out (async: SPL) and kept; the form shown with them once they are)
const RUL = { key: '', rules: /** @type {BandRules | null} */ (null), busy: /** @type {Promise<any> | null} */ (null) };
/** the genre's rules at the seed, worked out again when the genre or the seed changed */
A.designGenreRules = () => { const g = draft(); if (!g || !g.code) return Promise.resolve(null); const key = JSON.stringify(g) + '/' + D().gseed;
  if (RUL.key === key && !RUL.busy) return Promise.resolve(RUL.rules);
  if (RUL.busy && RUL.key === key) return RUL.busy;
  RUL.key = key; RUL.rules = null; const p = A.genreRules(clone(g), D().gseed).catch(e => ({ error: String(e && e.message || e), line: 0 }));
  RUL.busy = p.then(r => { if (RUL.key === key) { RUL.rules = r; RUL.busy = null; } return r; }); return RUL.busy; };
/** what the code said last: its error and line, or none; busy while it runs */
A.designGenreCodeState = () => ({ players: RUL.rules?.players || [], error: RUL.rules && RUL.rules.error ? RUL.rules.error : '', line: RUL.rules && RUL.rules.line ? RUL.rules.line : 0, busy: !!RUL.busy, out: RUL.rules && RUL.rules.out ? RUL.rules.out : [] });
A.designGenreForm = () => { const g = draft(), b = /** @type {any} */ (band()); if (!g || !b.formOf) return null; const key = JSON.stringify(g) + '/' + D().gseed;
  let rules = null; if (g.code) { A.designGenreRules(); if (RUL.busy || RUL.rules?.error) return null; rules = RUL.rules; }
  const mk = key + (rules ? '/r' : '');
  if (FORM_MEMO.key !== mk) { let f = null; try { f = b.formOf(clone(g), D().gseed, rules); } catch (e) { f = null; } FORM_MEMO = { key: mk, form: f }; } return FORM_MEMO.form; };
A.designGenreSeq = { VIEWS, SEQS, VAR_KINDS, DRUM_KINDS, kindsOf, VAR_N, ROLES, SEC_BARS, SEC_REPS, SEC_KEEP, EACH, EACH_NAMES, CURVES, LIFTS, varsOf, seqText, seqName, secsOf };

// ======================================================================= a genre's rules as code (CODE)
// SPL the generator calls (spec 49): sections(form) the sections, from the ones the dice chose; variation(part, section,
// bar, now) what a part plays in a bar (0 the theme, k a variation; none: what the dice chose, now); bar(part, section,
// bar, steps) the bar's steps changed. part BASS, KEYS, LEAD or DRUMS; section {i, role, bars, level, start}. Each a
// def of the genre's code; worked out before the song is built, the same for the same seed (rand() is seeded by it).
// The editor and the rule runner agree on which callbacks the band calls.
A.genreHooks = { players: [], sections: ['form'], variation: ['part', 'section', 'bar', 'now'], bar: ['part', 'section', 'bar', 'steps'] };
const HOOKS = Object.keys(A.genreHooks);
const CODE_EXAMPLE = [
  'def sections(form)', '  let out = []', '  for s in form', '    push(out, s)', '    if s.role == "CHORUS" and rand() < 0.5', '      push(out, {role: "BREAK", bars: 4})', '    end', '  end', '  return out', 'end', '',
  'def variation(part, section, bar, now)', '  if part == "LEAD" and bar % 4 == 3', '    return 1', '  end', '  return now', 'end', '',
  'def bar(part, section, bar, steps)', '  if part == "BASS" and section.role == "OUTRO" and bar == section.bars - 1', '    return "1---------------"', '  end', '  return none', 'end', ''].join('\n');
/** @param {unknown} parts @param {number} section @param {BandPlayer[]} [players] @returns {BandPatternNames | undefined} */
function partNames(parts, section, players = []) {
  if (parts == null) return;
  if (typeof parts !== 'object' || Array.isArray(parts)) throw Error('Section ' + section + ' needs a map of parts');
  const result = /** @type {BandPatternNames} */ ({});
  for (const [key, value] of Object.entries(parts)) {
    const part = key.toUpperCase();
    if (!SEQS.includes(part) && !players.some(p => p.name === part))
      throw Error('Section ' + section + ' has no ' + key + ' part. Choose ' + SEQS.concat(players.map(p => p.name)).join(', ') + '.');
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 16)
      throw Error('Section ' + section + ' needs a pattern name of 1 to 16 characters for ' + part);
    result[part] = value.trim().toUpperCase();
  }
  return result;
}
/** One scale degree per bar. Zero leaves the genre's chord and any half-bar changes intact.
 * @param {unknown} roots @param {number} section @param {number} bars */
function sectionRoots(roots, section, bars) {
  if (roots == null) return;
  if (!Array.isArray(roots) || !roots.length || roots.length > (bars || 64))
    throw Error('Section ' + section + ' needs a list of up to ' + (bars || 64) + ' chord roots, one per bar.');
  return roots.map((degree, i) => {
    if (!Number.isInteger(degree) || degree < 0 || degree > 7)
      throw Error('Section ' + section + ', bar ' + (i + 1) + ' needs a scale degree from 1 to 7, or 0 to keep the original chord.');
    return degree;
  });
}
/** a genre's rules for a seed: what its code chose (null: no code; error and line: it failed) @param {BandGenre | null} g @param {number} seed @param {boolean} [playersOnly] @returns {Promise<BandRules | null>} */
A.genreRules = async (g, seed, playersOnly = false) => {
  const S = window.S88Spl, b = /** @type {any} */ (band()); if (!S || !g || !g.code || !String(g.code).trim() || !b.formOf) return null;
  /** @type {SplHost} */ const host = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => 'No commands in rules', lib: name => L.fetchText('spl/libraries/' + name + '.spl') };
  /** @type {SplSession} */ const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: (seed | 0) || 1 };
  let r = await S.run(String(g.code), host, sess); if (!r.ok) return { error: String(r.error), line: r.line | 0 };
  const out = r.out.slice(-20), has = (/** @type {string} */ n) => !!sess.defs[n];
  /** a hook called: its value, or an error @param {string} src */
  const call = async (src) => { const x = await S.run(src, host, sess); if (!x.ok) throw Object.assign(new Error(String(x.error)), { line: x.line }); return sess.vars.get('__r'); };
  /** @type {BandRules} */ const rules = { secs: null, pick: null, text: null, out };
  if (!HOOKS.some(has)) return rules;
  const N = stepsOf(g), base = b.formOf(clone(g), seed, null); if (!base) return rules;
  try {
    if (has('players')) rules.players = b.players(await call('let __r = players()'), N);
    if (playersOnly) return rules;
    if (has('sections')) {
      sess.vars.set('__a', base.secs.map((/** @type {any} */ x) => ({ role: x.role, bars: x.bars })));
      const l = await call('let __r = sections(__a)');
      if (Array.isArray(l)) rules.secs = l.slice(0, 64).flatMap((item, i) => {
        const x = typeof item === 'string' ? { role: item } : item;
        if (!x || typeof x !== 'object') return [];
        const role = String(x.role || 'VERSE').toUpperCase(), bars = clamp(Number(x.bars) | 0, 0, 64);
        const roots = sectionRoots(x.roots, i + 1, bars);
        const parts = partNames(x.parts, i + 1, rules.players);
        const use = Array.isArray(x.use) ? x.use.slice(0, 4).map((/** @type {any} */ u) => Number(u) | 0) : undefined;
        return ROLES.includes(role) ? [{ role, bars, roots, parts, use }] : [];
      });
      if (rules.secs && !rules.secs.length) rules.secs = null;
    }
    const form = rules.secs ? b.formOf(clone(g), seed, rules) : base;
    if (has('variation') || has('bar')) {
      const pick = /** @type {number[][][]} */ ([]), text = /** @type {(string | null)[][][]} */ ([]);
      for (const [i, x] of form.secs.entries()) {
        const sec = { i, role: x.role, bars: x.bars, level: x.level | 0, start: x.start };
        pick.push([]); text.push([]);
        for (let t = 0; t < 4; ++t) {
          const n = varsOf(g, t).length, P = /** @type {number[]} */ ([]), T = /** @type {(string | null)[]} */ ([]);
          for (let k = 0; k < x.bars; ++k) {
            let now = x.vb ? x.vb[t][k] | 0 : x.vars[t] | 0;
            if (has('variation')) { sess.vars.set('__a', SEQS[t]); sess.vars.set('__b', Object.assign({}, sec)); sess.vars.set('__c', k); sess.vars.set('__d', now);
              const v = await call('let __r = variation(__a, __b, __c, __d)'); if (typeof v === 'number' && v >= 0 && v <= n) now = v | 0; }
            P.push(now);
            if (has('bar')) { const full = seqText(g, t, now), steps = t === 3 ? full : full.slice((k % Math.max(1, Math.round(full.length / N))) * N).slice(0, N);
              sess.vars.set('__a', SEQS[t]); sess.vars.set('__b', Object.assign({}, sec)); sess.vars.set('__c', k); sess.vars.set('__d', steps);
              const v = await call('let __r = bar(__a, __b, __c, __d)');
              T.push(typeof v === 'string' && v !== steps ? (t === 3 ? Object.entries(lanesFit(v, N)).map(([q, y]) => q + y).join('') : fit([...v].filter(ch => NOTE_CHARS.has(ch)).join(''), N)) : null); }
          }
          pick[i].push(P); text[i].push(T);
        }
      }
      rules.pick = pick; if (has('bar')) rules.text = text;
    }
  } catch (e) { return { error: String(/** @type {any} */ (e).message), line: /** @type {any} */ (e).line | 0 }; }
  return rules;
};

// ======================================================================= a genre as its script (spec 54, step 6)
// The genre said in SPL, in the words of ui/spl/libraries/genres.spl: what tools/genres.js --port wrote the factory's scripts
// with (ui/spl/genres/NAME.spl), and what SCRIPT shows for a genre of yours. Run, it makes the genre again.
const Q = (/** @type {any} */ s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
/** a genre's script file: its name in small letters, a space a hyphen, anything else an underscore @param {string} name */
const fileOf = name => String(name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-');
const LANE_WORDS = /** @type {Record<string, string>} */ ({ 'x...x...x...x...': 'four()', '....x.......x...': 'backbeat()', '..x...x...x...x.': 'offbeats()', 'x.x.x.x.x.x.x.x.': 'eighths()', 'xxxxxxxxxxxxxxxx': 'sixteenths()' });
const spreadOf = (/** @type {number} */ steps, /** @type {number} */ n) => Array.from({ length: steps }, (_, j) => Math.floor(j * n / steps) !== Math.floor((j - 1) * n / steps) ? 'x' : '.').join('');
/** a lane as a script says it: a drummer's word, an even spread, or its line @param {string} s */
const laneWord = s => { if (LANE_WORDS[s]) return LANE_WORDS[s]; const n = (s.match(/x/g) || []).length; return !/X/.test(s) && n >= 3 && n * 2 < s.length && s.length % n && spreadOf(s.length, n) === s ? 'spread(' + n + ', ' + s.length + ', 0)' : Q(s); };
/** @param {Record<string, string>} d */
const drumsWord = d => '{' + Object.keys(d).map(k => k + ': ' + laneWord(d[k])).join(', ') + '}';
/** @param {number[]} c */
const numerals = c => Q(c.map(d => DEGREES[d] || 'I').join(' '));
/** @param {BandGenre} g @param {{ drums?: string, themes?: string, cycles?: boolean, run?: string }} [o] drums, themes: a grooves function that says them; cycles: named changes are the grooves library's; run: how to run it */
const scriptOf = (g, o = {}) => {
  const own = !g.family || g.family === g.name || g.family === 'YOURS', c = g.colour || [], m = band().pulse(g.meter).name;
  const ch = (/** @type {number} */ i) => { const nm = (g.cycleNames || [])[i], nu = numerals(g.cycles[i] || [0]); return nm ? (o.cycles ? 'cycle(' + Q(nm) + ')' : 'named(' + Q(nm) + ', ' + nu + ')') : nu; };
  const n4 = (/** @type {number[] | undefined} */ l, /** @type {number} */ i) => (l || [])[i] | 0;
  return [
    '# ' + g.name + (g.tradition ? (g.name === g.tradition ? '' : ', ' + g.tradition) : own ? ', a family of its own' : ', of the ' + g.family + ' family') + ' · ' + g.bpm + ' BPM, ' + (g.swing ? 'swung ' + g.swing : 'straight') + ', ' + m + ', in ' + KEYS[g.key | 0] + ' ' + g.mode + '.',
    '# ' + (o.run || 'A genre as a program: RUN makes it again, to HEAR and SAVE on GENRE DESIGN.'),
    'use "genres"', 'use "grooves"', '',
    'genre(' + Q(g.name) + ', ' + Q(own ? '' : g.family) + ')',
    ...(g.tradition ? ['tradition(' + Q(g.tradition) + ')'] : []),
    'tempo(' + g.bpm + ', ' + g.swing + ')',
    'meter(' + Q(m) + ')',
    ...(g.motion || []).map(x => 'motion_insert(' + [x.m, Q(x.type), x.low, x.high].join(', ') + ')'),
    ...(g.score ? ['dice_score(' + Q(g.score) + ')'] : []),
    ...(g.tuning ? ['temperament(' + Q(g.tuning.name) + ')'] : []),
    ...(g.practice ? ['practice(' + Q(g.practice) + ')'] : []),
    'key(' + Q(KEYS[g.key | 0]) + ', ' + Q(g.mode) + ', ' + Q(g.subj) + ')',
    'harmony(' + Q(g.chord) + ', ' + Q(g.follow) + ')',
    'form(' + Q(g.plan) + ', ' + g.secbars + ')',
    'verse(' + ch(0) + ')', 'chorus(' + ch(1) + ')', 'bridge(' + ch(2) + ')', '',
    'drums(' + (o.drums ? o.drums + '()' : drumsWord(g.drums || {})) + ')',
    'themes(' + (o.themes ? o.themes + '()' : '[' + g.themes.map(Q).join(', ') + ']') + ')', '',
    'drummer(' + [Q(g.sounds[0]), Q(g.kit), n4(g.trim, 0), n4(g.tone, 0)].join(', ') + ')',
    'bass(' + [Q(g.sounds[1]), Q((g.who || [])[0] || 'BASS'), g.walk | 0, n4(g.trim, 1), n4(g.tone, 1)].join(', ') + ')',
    'keyplayer(' + [Q(g.sounds[2]), Q((g.who || [])[1] || 'KEYS'), Q((g.look || [])[0] || 'KEYS'), Q(g.keys), n4(g.trim, 2), n4(g.tone, 2)].join(', ') + ')',
    'lead(' + [Q(g.sounds[3]), Q((g.who || [])[2] || 'SYNTH'), Q((g.look || [])[1] || 'SYNTH'), Q(g.sent), Q(g.amp), n4(g.trim, 3), n4(g.tone, 3)].join(', ') + ')',
    ...c.map((r, i) => 'colour(' + [/** @type {any} */ (i)].concat(/** @type {any[]} */ (r).map(v => typeof v === 'string' ? Q(v) : v)).join(', ') + ')'),
    'rules(' + [g.hold | 0, g.anchor | 0, g.glue | 0, '[' + (g.flags || []).map(Q).join(', ') + ']'].join(', ') + ')', '',
    'began(' + [g.year | 0, Q(g.place || ''), Q(g.yearSource || 'common')].join(', ') + ')',
    'placed(' + [+g.x || 0, +g.y || 0, Q(g.placed || 'map'), '[' + (g.kin || []).map(Q).join(', ') + ']'].join(', ') + ')',
    ...(g.notes ? ['notes(' + Q(g.notes) + ')'] : []), ...(g.tags && g.tags.length ? ['tags([' + g.tags.map(Q).join(', ') + '])'] : []),
    ...(g.bpmLo || g.bpmHi ? ['tempos(' + (g.bpmLo | 0) + ', ' + (g.bpmHi | 0) + ')'] : []),
    ...[0, 1, 2, 3].flatMap(t => varsOf(g, t).map(q => q.kind === 'EDIT' ? 'edited(' + [t, Q(q.text || ''), q.w == null ? 1 : q.w, Q(q.name || 'EDIT')].join(', ') + ')' : 'variation(' + [t, Q(q.kind), q.n | 0, q.w == null ? 1 : q.w].join(', ') + ')')),
    ...(g.vary != null ? ['vary(' + (g.vary | 0) + ')'] : []),
    ...secsOf(g).map(q => { const u = [0, 1, 2, 3].map(t => (q.use || [])[t] == null ? -1 : (q.use || [])[t] | 0); return (u[3] >= 0 ? 'sectiondrums(' : 'section(') + [Q(q.role), q.bars | 0, q.reps | 0, q.keep | 0].concat(u[3] >= 0 ? u : u.slice(0, 3)).join(', ') + ')'; }),
    ...(g.each ? ['each(' + (g.each | 0) + ')'] : []), ...(g.barsLo || g.barsHi ? ['songlength(' + (g.barsLo | 0) + ', ' + (g.barsHi | 0) + ')'] : []),
    ...(g.must && g.must.length ? ['must([' + g.must.map(Q).join(', ') + '])'] : []), ...(g.norep ? ['norepeat()'] : []),
    ...(g.curve ? ['energy(' + Q(g.curve) + ')'] : []), ...(g.lift ? ['keychange(' + (g.lift | 0) + ')'] : []),
    ...(g.code ? ['rulescode(' + Q(g.code).replace(/\n/g, '\\n').replace(/\t/g, '\\t') + ')'] : [])].join('\n') + '\n';
};
A.designGenreScript = scriptOf; A.designGenreFile = fileOf;
/** the script to show for the genre being designed: the factory's own file while it is the factory's genre unchanged, else the genre as it stands */
const scriptShown = async () => {
  const g = /** @type {BandGenre} */ (draft()), p = g.parent && !D().gdirty && D().gsel === g.parent && isFactory(g.parent) && g.own ? g.parent : '';
  const text = p ? await L.fetchText('spl/genres/' + fileOf(p) + '.spl').catch(() => null) : null;
  return typeof text === 'string' && text ? text : scriptOf(g);
};

C.defs('design', [
  { id: 'design.genre.open', args: { name: 'str' }, label: 'OPEN A GENRE', icon: 'pBand', when: (c, a) => !!factory(String(a.name)) || isOwn(String(a.name)),
    tip: (c, a) => isOwn(String(a.name)) ? 'Open ' + a.name : 'Copy ' + (a.name || 'a genre') + ' as yours',
    gen: (c, r) => { const l = band().genres(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const n = String(a.name), o = own().find(g => g.name === n), f = o || factory(n); if (!f) return; open(f); const d = /** @type {BandGenre} */ (draft()); if (!o) { d.name = mine(n); d.parent = n; d.own = 1; } D().gsel = n; } },
  { id: 'design.genre.blank', args: {}, label: 'A NEW GENRE', icon: 'plus', tip: 'Blank genre', gen: () => ({}), run: () => { open(BLANK()); D().gsel = ''; } },
  { id: 'design.genre.search', args: { value: 'str' }, label: 'FIND A GENRE', noIcon: 'text', tip: 'Find a genre',
    gen: (c, r) => ({ value: ['HOUSE', 'DUB', 'JAZZ', ''][rnd(r, 4)] }), run: (c, a) => { D().gq = String(a.value || '').toUpperCase().slice(0, 24); } },
  { id: 'design.genre.drum', args: { lane: 'str', step: 'int' }, label: 'A DRUM STEP', noIcon: 'a grid cell', when: (c, a) => has() && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(draft()),
    tip: (c, a) => (a.lane === undefined ? 'Hit, accent, nothing' : (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', step ' + ((a.step | 0) + 1)),
    gen: (c, r) => has() ? { lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(draft())) } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g), l = String(a.lane), s = fit(g.drums[l], n), i = a.step | 0, ch = s[i], nx = ch === 'x' ? 'X' : ch === 'X' ? '.' : 'x';
      const t = s.slice(0, i) + nx + s.slice(i + 1); if (/^\.+$/.test(t)) delete g.drums[l]; else g.drums[l] = t; }) },
  { id: 'design.genre.note', args: { t: 'int', step: 'int', value: 'str' }, label: 'A THEME STEP', noIcon: 'a grid cell', when: (c, a) => has() && a.t >= 0 && a.t < 3 && a.step >= 0 && a.step < themeSteps(a.t | 0) && NOTE_CHARS.has(String(a.value)),
    tip: (c, a) => a.value === undefined ? 'Note, again a rest' : (String(a.value) === '-' ? 'Hold' : String(a.value) === '.' ? 'Rest' : 'Degree ' + String(a.value).toUpperCase()) + ', step ' + ((a.step | 0) + 1),
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 3); return { t, step: rnd(r, themeSteps(t)), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g => { const s = fitT(g, g.themes[a.t | 0]), i = a.step | 0, v = String(a.value); g.themes[a.t | 0] = s.slice(0, i) + (s[i] === v ? '.' : v) + s.slice(i + 1); }) },
  { id: 'menu.genreLibrary', args: { open: 'fn?' }, label: 'FROM THE LIBRARY', short: 'LIBRARY', icon: 'pPattern', tip: 'Drums or a theme from THE LIBRARY', when: () => has(), gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.genre.take', args: { t: 'int', name: 'str' }, label: (c, a) => a.name ? String(a.name) : 'FROM THE LIBRARY', icon: 'pPattern', when: (c, a) => has() && a.t >= 0 && a.t < 4 && !!libRec(a.t | 0, String(a.name)),
    tip: (c, a) => { const r = libRec(a.t | 0, String(a.name)); return r ? 'Take ' + r.name + ' as the ' + ['drums', 'bass theme', 'keys theme', 'lead theme'][a.t | 0] + ': ' + r.text : 'A pattern of THE LIBRARY'; },
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 4), l = libFor(t); return l.length ? { t, name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const r = libRec(a.t | 0, String(a.name)); if (!r) return; const t = a.t | 0;
      edit(g => { const n = stepsOf(g); if (t === 0) { const o = lanesOf(String(r.text)); g.drums = {}; for (const k of Object.keys(o)) { const s = fit(o[k], n); if (/[xX]/.test(s)) g.drums[k] = s; } }
        else g.themes[t - 1] = fitT(g, String(r.text)); });
      Host.say('Took ' + r.name); } },
  { id: 'design.genre.type', args: { t: 'int', value: 'str' }, label: (c, a) => a.t === undefined ? 'TYPE A THEME' : 'TYPE THE ' + (THEMES[a.t | 0] || 'THEME'), icon: 'rename', when: (c, a) => has() && a.t >= 0 && a.t < 3,
    tip: 'Theme as text: 1-9, a-c, . rest, - hold',
    prompt: { title: 'TYPE A THEME', text: 'A step a character: 1-9, a-c, . or -', value: (c, a) => (draft() || { themes: [] }).themes[a.t | 0] || '', max: 40 },
    gen: (c, r) => ({ t: rnd(r, 3), value: '1-..5-..3-..1---' }),
    run: (c, a) => edit(g => { const v = [...String(a.value || '')].filter(ch => NOTE_CHARS.has(ch)).join(''), n = stepsOf(g); g.themes[a.t | 0] = fit(v, n * clamp(Math.ceil(v.length / n), 1, 2)); refitVars(g, a.t | 0); }) },
  // a theme of one bar or two: two repeats the first, one keeps the first
  { id: 'design.genre.length', args: { t: 'int' }, label: (c, a) => a.t === undefined ? 'A THEME\'S BARS' : (barsOf((draft() || { themes: [] }).themes[a.t | 0]) > 1 ? 'ONE BAR' : 'TWO BARS'), icon: 'steps', when: (c, a) => has() && a.t >= 0 && a.t < 3,
    tip: (c, a) => barsOf((draft() || { themes: [] }).themes[a.t | 0]) > 1 ? 'One bar' : 'Two bars', gen: (c, r) => has() ? { t: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g), s = fitT(g, g.themes[a.t | 0]); g.themes[a.t | 0] = barsOf(s) > 1 ? s.slice(0, n) : s + s; refitVars(g, a.t | 0); }) },
  { id: 'design.genre.cycle', args: { c: 'int', bar: 'int', value: 'int' }, label: (c, a) => (a.c === undefined ? 'A SECTION\'S' : SECTIONS[a.c | 0] || 'A') + ' CHORD', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.c >= 0 && a.c < 3 && a.bar >= 0 && a.bar < g.cycles[a.c | 0].length; },
    tip: (c, a) => a.c === undefined ? 'A bar\'s chord' : (SECTIONS[a.c | 0] || '') + ', bar ' + ((a.bar | 0) + 1),
    get: (c, a) => { const g = draft(); return g ? (g.cycles[a.c | 0] || [])[a.bar | 0] | 0 : 0; }, opts: () => DEGREES.map((d, i) => ({ label: d, tip: 'The chord on degree ' + (i + 1) })),
    gen: (c, r) => has() ? { c: rnd(r, 3), bar: 0, value: rnd(r, 7) } : null,
    run: (c, a) => edit(g => { g.cycles[a.c | 0][a.bar | 0] = clamp(a.value | 0, 0, 6); g.cycleNames = [null, null, null]; }) },
  { id: 'design.genre.bars', args: { c: 'int', value: 'int' }, label: (c, a) => (a.c === undefined ? 'A SECTION\'S' : SECTIONS[a.c | 0] || 'A') + ' CYCLE', noIcon: 'a choice', when: (c, a) => has() && a.c >= 0 && a.c < 3,
    tip: 'Chord cycle length',
    get: (c, a) => { const g = draft(); return g ? [2, 4, 8].indexOf(g.cycles[a.c | 0].length) : 1; }, opts: () => [2, 4, 8].map(n => ({ label: n + ' BARS', tip: n + ' chords' })),
    gen: (c, r) => has() ? { c: rnd(r, 3), value: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const n = [2, 4, 8][clamp(a.value | 0, 0, 2)], cy = g.cycles[a.c | 0]; g.cycles[a.c | 0] = Array.from({ length: n }, (_, i) => cy[i % cy.length]); }) },
  { id: 'design.genre.pick', args: { f: 'str', value: 'int' }, label: (c, a) => (choiceOf(String(a.f)) || { label: 'A SETTING' }).label, noIcon: 'a choice', when: (c, a) => has() && !!choiceOf(String(a.f)),
    tip: (c, a) => (choiceOf(String(a.f)) || { tip: 'A setting' }).tip,
    get: (c, a) => { const q = choiceOf(String(a.f)), g = /** @type {Record<string, any> | null} */ (draft()); if (!q || !g) return 0; const v = q.f === 'key' ? KEYS[g.key | 0] : String(g[q.f]); return Math.max(0, q.list.indexOf(v)); },
    opts: (c, a) => { const q = choiceOf(String(a.f)); return q ? q.list.map((v, i) => ({ label: q.names ? q.names[i] : v, tip: q.tip })) : []; },
    gen: (c, r) => { const q = CHOICES[rnd(r, CHOICES.length)]; return has() ? { f: q.f, value: rnd(r, q.list.length) } : null; },
    run: (c, a) => edit(g => { const q = /** @type {NonNullable<ReturnType<typeof choiceOf>>} */ (choiceOf(String(a.f))), v = q.list[clamp(a.value | 0, 0, q.list.length - 1)], G = /** @type {Record<string, any>} */ (g);
      const old = stepsOf(g);
      if (q.f === 'key') g.key = KEYS.indexOf(v); else if (q.f === 'secbars') g.secbars = +v; else G[q.f] = v;
      if (q.f === 'meter') { const n = stepsOf(g); g.themes = g.themes.map(t => Array.from({ length: barsOf(t, old) }, (_, i) => fit(t.slice(i * old, (i + 1) * old), n)).join('')); for (const l of Object.keys(g.drums)) g.drums[l] = fit(g.drums[l], n); [0, 1, 2].forEach(t => refitVars(g, t)); } }) },
  { id: 'design.genre.num', args: { f: 'str', value: 'num' }, label: (c, a) => (/** @type {Record<string, { label: string }>} */ (NUMS)[String(a.f)] || { label: 'TEMPO AND SWING' }).label, noIcon: 'a number',
    when: (c, a) => has() && String(a.f) in NUMS, tip: (c, a) => (/** @type {Record<string, { tip: string }>} */ (NUMS)[String(a.f)] || { tip: 'Tempo, swing' }).tip,
    get: (c, a) => { const g = /** @type {Record<string, any> | null} */ (draft()); return g ? +g[String(a.f)] || 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'bpm' : 'swing', value: 60 + rnd(r, 80) } : null,
    run: (c, a) => edit(g => { const q = /** @type {Record<string, { min: number, max: number }>} */ (NUMS)[String(a.f)]; /** @type {Record<string, any>} */ (g)[String(a.f)] = Math.round(clamp(+a.value || 0, q.min, q.max)); }) },
  { id: 'design.genre.density', args: { value: 'int' }, label: 'DENSITY', noIcon: 'a place in the genre cube', when: has, whyNot: () => 'Open a genre first',
    tip: 'Drum hits a bar: the genre\'s own bar, its weakest hits taken away first, its strongest empty steps filled first',
    get: () => density(draft()),
    gen: (c, r) => has() ? { value: rnd(r, D16 + 1) } : null,
    run: (c, a) => edit(g => { g.drums = sweep(g, +a.value || 0); }) },
  // ---- a set list (or a lesson order): a path of the song's PATHS library standing on the factory's genres in the
  // cube, a genre a place, eight bars of each (docs/HIG.md 13). WANDER walks one from here; REC and RETRACE take the
  // genres the point passed; a click on a genre in the cube adds it (paths.save, the page's)
  { id: 'design.genre.wander', args: { seed: 'int?' }, label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => has() && setRoom(c.s),
    whyNot: (c, a) => has() ? 'The library holds ' + window.S88.LIB_PATHS + ' paths' : 'Open a genre first',
    tip: 'A set list walked from this genre: six genres, each one of the nearest not yet played. Again: another',
    gen: (c, r) => has() ? { seed: rnd(r, 9999) } : null,
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : ++wanders * 7919) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const g = /** @type {BandGenre} */ (draft()), all = places(), from = nearest(g.bpm, g.swing, density(g)); if (!from) return [];
      const list = [from]; while (list.length < 6) { const last = cubeAt(list[list.length - 1]), near = all.filter(p => !list.includes(p)).sort((p, q) => far3(cubeAt(p), last) - far3(cubeAt(q), last)).slice(0, 4);
        if (!near.length) break; list.push(near[Math.floor(r() * near.length)]); }
      return setList(c.s, list, 'SET ' + from.name.split(' ')[0]); } },
  { id: 'design.genre.record', args: { places: 'list' }, label: 'A SET LIST FROM A GESTURE', short: 'RETRACE', icon: 'rec', when: (c, a) => has() && setRoom(c.s) && Array.isArray(a.places) && a.places.length >= 2,
    whyNot: (c, a) => !has() ? 'Open a genre first' : 'Move the point first: the genres it passed are the set list',
    tip: 'The genres the point passed, in order, a set list in the library',
    gen: (c, r) => has() ? { places: [{ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 500 }] } : null,
    run: (c, a) => { const all = places(), list = /** @type {GenrePlace[]} */ ([]);
      for (const q of /** @type {any[]} */ (a.places)) { const at = [+q.x || 0, +q.y || 0, +q.z || 0], p = all.reduce((b, o) => !b || far3(cubeAt(o), at) < far3(cubeAt(b), at) ? o : b, /** @type {GenrePlace | null} */ (null));
        if (p && list[list.length - 1] !== p) list.push(p); }
      return list.length >= 2 ? setList(c.s, list.slice(0, window.S88.PATH_MAX), 'SET') : []; } },
  { id: 'design.genre.sound', args: { m: 'int', value: 'int' }, label: (c, a) => a.m === undefined ? 'A MEMBER\'S SOUND' : MEMBERS[a.m | 0] || 'A SOUND', noIcon: 'a choice', when: (c, a) => has() && a.m >= 0 && a.m < 4 && soundsOf(a.m | 0).length > 0,
    tip: (c, a) => (a.m === undefined ? 'A member\'s' : ['The drums\'', 'The bass\'s', 'The keys\'', 'The lead\'s'][a.m | 0] || 'A member\'s') + ' sound: the engine, then its preset',
    get: (c, a) => { const g = draft(); return g ? Math.max(0, soundsOf(a.m | 0).indexOf(g.sounds[a.m | 0])) : 0; },
    opts: (c, a) => soundsOf(a.m | 0).map(s => ({ label: s, tip: s.startsWith('PATCH:') ? 'Use the ' + s.slice(6) + ' preset' : 'The ' + s.split(':')[0] + ' engine\'s ' + (s.split(':')[1] || '') })),
    gen: (c, r) => has() ? { m: rnd(r, 4), value: rnd(r, Math.max(1, soundsOf(0).length)) } : null,
    run: (c, a) => edit(g => { const l = soundsOf(a.m | 0); const v = l[clamp(a.value | 0, 0, l.length - 1)]; if (v) { g.sounds = g.sounds.slice(); g.sounds[a.m | 0] = v; } }) },
  // ---- the whole of a genre by plain arguments (roadmap 5, spec 54 step 6): what a genre's script says (ui/spl/libraries/genres.spl,
  // ui/spl/genres/*.spl; tools/genres.js writes ui/genres.json from them). A script and the screen share these.
  { id: 'design.genre.score', args: { value: 'str' }, label: 'HISTORICAL SCORE', noIcon: 'typed', tip: 'Play a printed historical score in place of the genre\'s own writing',
    when: (c, a) => has() && ['', 'waltz-1793'].includes(String(a.value)), whyNot: () => 'Choose a score from the scores folder',
    gen: () => ({ value: 'waltz-1793' }), run: (c, a) => edit(g => { if (a.value) g.score = String(a.value); else delete g.score; }) },
  { id: 'design.genre.tuning', args: { value: 'int' }, label: 'GENRE TUNING', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first',
    tip: 'Tune the whole song using a preset from Chords',
    get: () => Math.max(0, window.S88D.tuningIndex(draft()?.tuning || null)),
    opts: () => window.S88D.TUNINGS.map(t => ({ label: t.name, tip: t.tip })),
    gen: (c, r) => has() ? { value: rnd(r, window.S88D.TUNINGS.length) } : null,
    run: (c, a) => edit(g => { const t = window.S88D.TUNINGS[a.value | 0]?.t; if (t) g.tuning = clone(t); else delete g.tuning; }) },
  { id: 'design.genre.practice', args: { value: 'int' }, label: 'ENSEMBLE', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first',
    tip: 'How the players share space',
    get: () => Math.max(0, PRACTICES.findIndex(p => p.label === draft()?.practice)), opts: () => PRACTICES,
    gen: (c, r) => has() ? { value: rnd(r, PRACTICES.length) } : null,
    run: (c, a) => edit(g => { const v = PRACTICES[a.value | 0]?.label; if (!v || v === 'AUTO') delete g.practice; else g.practice = v; }) },
  { id: 'design.genre.tradition', args: { value: 'str' }, label: 'MUSICAL TRADITION', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'Group related music in the catalogue', gen: () => ({ value: 'JAZZ' }),
    run: (c, a) => edit(g => { const v = String(a.value).trim().toUpperCase(); if (v) g.tradition = v; else delete g.tradition; }) },
  { id: 'design.genre.name', args: { value: 'str', family: 'str?' }, label: 'THE GENRE\'S NAME', noIcon: 'typed', when: (c, a) => has() && !!String(a.value || '').trim(), whyNot: () => 'Open a genre first',
    tip: 'The genre\'s name and its family (none, and it is a family of its own)', gen: (c, r) => has() ? { value: 'MINE ' + rnd(r, 99) } : null,
    run: (c, a) => edit(g => { g.name = String(a.value).toUpperCase().trim().slice(0, 24); const f = String(a.family || '').toUpperCase().trim().slice(0, 24); g.family = f || g.name; g.parent = f || null; }) },
  { id: 'design.genre.drums', args: { value: 'str' }, label: 'THE DRUMS, TYPED', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'The drum pattern as text: lane letters K S C H O T R B, x a hit, X an accent',
    gen: (c, r) => has() ? { value: ['Kx...x...x...x... S....x.......x...', 'Kx.....x...x..... S....x.......x... Hx.x.x.x.x.x.x.x.', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g); g.drums = {}; for (const m of String(a.value).matchAll(/([KSCHOTRB])\s*([.xX]+)/g)) { const s = fit(m[2], n); if (/[xX]/.test(s)) g.drums[m[1]] = s; } }) },
  { id: 'design.genre.lane', args: { lane: 'str', value: 'str' }, label: (c, a) => a.lane === undefined ? 'A DRUM LANE, TYPED' : 'THE ' + (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', TYPED', noIcon: 'typed',
    when: (c, a) => has() && String(a.lane).length === 1 && LANES.includes(String(a.lane)) && /^[.xX]*$/.test(String(a.value)),
    tip: 'One drum\'s bar as text: x a hit, X an accent, a dot a rest. Empty, no drum', gen: (c, r) => has() ? { lane: LANES[rnd(r, 8)], value: ['x...x...x...x...', '..x...x...x...x.', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { const l = String(a.lane), s = fit(String(a.value), stepsOf(g)); if (/[xX]/.test(s)) g.drums[l] = s; else delete g.drums[l]; }) },
  { id: 'design.genre.chords', args: { c: 'int', value: 'str', name: 'str?' }, label: (c, a) => (a.c === undefined ? 'A SECTION\'S' : SECTIONS[a.c | 0] || 'A') + ' CHORDS, TYPED', noIcon: 'typed',
    when: (c, a) => { const d = degreesOf(String(a.value)); return has() && a.c >= 0 && a.c < 3 && !!d && d.length >= 1 && d.length <= 16; },
    tip: (c, a) => 'The chords of ' + (a.c === undefined ? 'a section' : 'the ' + (SECTIONS[a.c | 0] || 'section').toLowerCase()) + ', a bar each, as numerals of the mode: II V I VI',
    gen: (c, r) => has() ? { c: rnd(r, 3), value: ['I VI IV V', 'II V I I', 'I I IV IV I I V V'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { g.cycles[a.c | 0] = /** @type {number[]} */ (degreesOf(String(a.value))); g.cycleNames = [0, 1, 2].map(i => i === (a.c | 0) ? (a.name ? String(a.name).toUpperCase() : null) : (g.cycleNames || [])[i] || null); }) },
  { id: 'design.genre.member', args: { m: 'int', sound: 'str?', who: 'str?', look: 'str?', trim: 'int?', tone: 'int?' }, label: (c, a) => a.m === undefined ? 'A MEMBER' : ['THE DRUMMER', 'THE BASS', 'THE KEYS', 'THE LEAD'][a.m | 0] || 'A MEMBER', noIcon: 'typed',
    when: (c, a) => {
      const sound = String(a.sound || '');
      if (!has() || a.m < 0 || a.m >= 4 || (a.who !== undefined && a.m < 1) || (a.look !== undefined && a.m < 2)) return false;
      if (sound.startsWith('PATCH:')) return a.m > 0 && band().presets().patches.some((/** @type {{name:string}} */ p) => p.name === sound.slice(6));
      return a.sound === undefined || /^[A-Z0-9]+:\S/.test(sound);
    },
    tip: 'A band member: its sound, its chair, its look, its level trim and its tone',
    gen: (c, r) => has() ? { m: rnd(r, 4), trim: rnd(r, 12) - 6, tone: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const m = a.m | 0, four = (/** @type {number[] | undefined} */ l) => [0, 1, 2, 3].map(i => (l || [])[i] | 0);
      if (a.sound !== undefined) { g.sounds = g.sounds.slice(); g.sounds[m] = String(a.sound); }
      if (a.who !== undefined) { g.who = (g.who || []).slice(); g.who[m - 1] = String(a.who).toUpperCase(); }
      if (a.look !== undefined) { g.look = (g.look || []).slice(); g.look[m - 2] = String(a.look).toUpperCase(); }
      if (a.trim !== undefined) { g.trim = four(g.trim); g.trim[m] = clamp(a.trim | 0, -60, 60); }
      if (a.tone !== undefined) { g.tone = four(g.tone); g.tone[m] = clamp(a.tone | 0, 0, 3); } }) },
  { id: 'design.genre.motion', args: { m: 'int', type: 'str', low: 'int', high: 'int' }, label: 'INSERT MOTION', noIcon: 'typed',
    when: (c, a) => has() && a.m >= 0 && a.m < 4 && a.low >= 0 && a.low <= 100 && a.high >= 0 && a.high <= 100 &&
      a.type !== 'USER' && band().hasInsert(String(a.type)),
    whyNot: () => 'Choose a member from 0 to 3, a built-in insert and two mix amounts from 0 to 100',
    tip: 'The insert mix follows this part\'s filter sweep or level. OFF removes it',
    gen: () => ({ m: 2, type: 'BBD', low: 8, high: 24 }),
    run: (c, a) => edit(g => {
      const motion = (g.motion || []).filter(x => x.m !== a.m);
      if (a.type !== 'OFF') motion.push({ m: a.m, type: String(a.type), low: a.low, high: a.high });
      if (motion.length) g.motion = motion; else delete g.motion;
    }) },
  { id: 'design.genre.colour', args: { m: 'int', insert: 'str', amount: 'int', mix: 'int', chorus: 'int', delay: 'int', reverb: 'int', lfo: 'str', depth: 'int', sync: 'str', pan: 'int' },
    label: (c, a) => (a.m === undefined ? 'A MEMBER\'S' : ['THE DRUMS\'', 'THE BASS\'S', 'THE KEYS\'', 'THE LEAD\'S'][a.m | 0] || 'A MEMBER\'S') + ' COLOUR', noIcon: 'typed',
    when: (c, a) => has() && a.m >= 0 && a.m < 4 && COL_INSERTS.includes(String(a.insert)) && COL_LFOS.includes(String(a.lfo)) && COL_SYNCS.includes(String(a.sync)),
    tip: 'A member\'s colour: its insert, sends, LFO and place left to right',
    gen: (c, r) => has() ? { m: rnd(r, 4), insert: COL_INSERTS[rnd(r, COL_INSERTS.length)], amount: rnd(r, 90), mix: 100, chorus: rnd(r, 40), delay: rnd(r, 40), reverb: rnd(r, 60), lfo: COL_LFOS[rnd(r, COL_LFOS.length)], depth: rnd(r, 30), sync: 'FREE', pan: rnd(r, 30) - 15 } : null,
    run: (c, a) => edit(g => { const rows = [0, 1, 2, 3].map(i => (g.colour || [])[i] || /** @type {BandColour} */ (COL_NONE.slice()));
      rows[a.m | 0] = /** @type {BandColour} */ ([String(a.insert), clamp(a.amount | 0, 0, 100), clamp(a.mix | 0, 0, 100), clamp(a.chorus | 0, 0, 127), clamp(a.delay | 0, 0, 127), clamp(a.reverb | 0, 0, 127), String(a.lfo), clamp(a.depth | 0, 0, 100), String(a.sync), clamp(a.pan | 0, -64, 64)]); g.colour = rows; }) },
  { id: 'design.genre.rule', args: { f: 'str', value: 'int' }, label: (c, a) => (/** @type {Record<string, { label: string }>} */ (RULES)[String(a.f)] || { label: 'A RULE OF THE BAND' }).label, noIcon: 'a number', when: (c, a) => has() && String(a.f) in RULES,
    tip: (c, a) => (/** @type {Record<string, { tip: string }>} */ (RULES)[String(a.f)] || { tip: 'A rule the band plays by: hold, anchor, walk or glue' }).tip,
    get: (c, a) => { const g = /** @type {Record<string, any> | null} */ (draft()); return g ? g[String(a.f)] | 0 : 0; },
    gen: (c, r) => has() ? { f: Object.keys(RULES)[rnd(r, 4)], value: rnd(r, 2) } : null,
    run: (c, a) => edit(g => { const q = /** @type {Record<string, { min: number, max: number }>} */ (RULES)[String(a.f)]; /** @type {Record<string, any>} */ (g)[String(a.f)] = clamp(a.value | 0, q.min, q.max); }) },
  { id: 'design.genre.flag', args: { name: 'str', on: 'bool?' }, label: (c, a) => a.name ? String(a.name) : 'A HABIT OF THE BAND', noIcon: 'a switch', when: (c, a) => has() && FLAGS.includes(String(a.name)),
    tip: 'A band habit: ' + FLAGS.join(' '), get: (c, a) => { const g = draft(); return !!g && (g.flags || []).includes(String(a.name)); },
    gen: (c, r) => has() ? { name: FLAGS[rnd(r, FLAGS.length)] } : null,
    run: (c, a) => edit(g => { const n = String(a.name), had = (g.flags || []).includes(n), on = a.on === undefined ? !had : !!a.on; if (on !== had) g.flags = on ? (g.flags || []).concat([n]) : g.flags.filter(f => f !== n); }) },
  { id: 'design.genre.origin', args: { year: 'int', place: 'str?', source: 'str?' }, label: 'WHEN AND WHERE IT BEGAN', noIcon: 'typed', when: (c, a) => has() && (a.source === undefined || YEAR_SOURCES.includes(String(a.source))),
    tip: 'When and where the genre began, and whose date: ' + YEAR_SOURCES.join(' '), gen: (c, r) => has() ? { year: 1900 + rnd(r, 88) } : null,
    run: (c, a) => edit(g => { g.year = a.year | 0; if (a.place) g.place = String(a.place); else delete g.place; g.yearSource = String(a.source || 'common'); }) },
  { id: 'design.genre.map', args: { x: 'num', y: 'num', placed: 'str?' }, label: 'ITS PLACE ON THE MAP', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'The genre\'s place on COMPOSE\'s map, 0 to 1 across and up, and how it got there', gen: (c, r) => has() ? { x: rnd(r, 100) / 100, y: rnd(r, 100) / 100 } : null,
    run: (c, a) => edit(g => { g.x = clamp(+a.x || 0, 0, 1); g.y = clamp(+a.y || 0, 0, 1); g.placed = String(a.placed || 'map'); }) },
  { id: 'design.genre.kin', args: { value: 'str' }, label: 'ITS KIN', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'The genres nearest this one, their names with commas between', gen: (c, r) => has() ? { value: ['HOUSE, TECHNO', 'DUB', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { g.kin = String(a.value).split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 64); }) },
  // ---- the views, the themes and their variations, the song's rules, what it is (section 49)
  { id: 'design.genre.view', args: { value: 'int' }, label: (c, a) => a.value === undefined ? 'GENRE VIEW' : VIEWS[a.value | 0] || 'GENRE VIEW', noIcon: 'tabs', when: (c, a) => has() && a.value >= 0 && a.value < VIEWS.length,
    tip: (c, a) => ['Drums, themes, chords, settings', 'Themes and variations', 'Form, chance, seed', 'Length, energy, key', 'Rules as SPL', 'Date, place, notes, tags'][a.value | 0] || 'A view of the genre', get: () => D().gview | 0,
    opts: () => VIEWS.map(v => ({ label: v })), gen: (c, r) => has() ? { value: rnd(r, VIEWS.length) } : null, run: (c, a) => { D().gview = a.value | 0; } },
  { id: 'design.genre.seq', args: { t: 'int', v: 'int' }, label: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) ? seqName(g, a.t | 0, a.v | 0) : 'OPEN A THEME'; }, icon: 'magnifier', when: (c, a) => hasSeq(a.t | 0, a.v | 0),
    tip: (c, a) => a.t === undefined ? 'Open a theme or variation' : 'Open ' + (a.v ? 'this variation' : 'the ' + (SEQS[a.t | 0] || '').toLowerCase()),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4); return { t, v: rnd(r, varsOf(g, t).length + 1) }; },
    run: (c, a) => { D().gt = a.t | 0; D().gv = a.v | 0; D().gview = 1; } },
  { id: 'design.genre.zoom', args: { value: 'int' }, label: (c, a) => (a.value | 0) < 0 ? 'ZOOM OUT' : 'ZOOM IN', icon: 'magnifier', when: (c, a) => has() && (a.value === 1 ? D().gz < 3 : a.value === -1 && D().gz > 0),
    tip: (c, a) => (a.value | 0) < 0 ? 'Smaller' : 'Larger', gen: (c, r) => has() ? { value: rnd(r, 2) ? 1 : -1 } : null, run: (c, a) => { D().gz = clamp(D().gz + (a.value | 0), 0, 3); } },
  { id: 'design.genre.cell', args: { t: 'int', v: 'int', step: 'int', value: 'str' }, label: 'A STEP', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && (a.t | 0) < 3 && hasSeq(a.t | 0, a.v | 0) && a.step >= 0 && a.step < seqText(g, a.t | 0, a.v | 0).length && NOTE_CHARS.has(String(a.value)); },
    tip: (c, a) => a.value === undefined ? 'Note, drag to paint' : String(a.value) === '.' ? 'Rest' : String(a.value) === '-' ? 'Hold' : 'Degree ' + String(a.value).toUpperCase(),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 3), v = rnd(r, varsOf(g, t).length + 1); return { t, v, step: rnd(r, seqText(g, t, v).length), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g => setSeq(g, a.t | 0, a.v | 0, s => s.slice(0, a.step | 0) + String(a.value) + s.slice((a.step | 0) + 1))) },
  // a drum step of the drums (v 0) or of one of their variations: exactly the value given
  { id: 'design.genre.hit', args: { v: 'int', lane: 'str', step: 'int', value: 'str' }, label: 'A DRUM STEP', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && hasSeq(3, a.v | 0) && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(g) && ['.', 'x', 'X'].includes(String(a.value)); },
    tip: (c, a) => a.lane === undefined ? 'Hit, accent, nothing' : (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', step ' + ((a.step | 0) + 1),
    gen: (c, r) => { const g = draft(); if (!g) return null; return { v: rnd(r, varsOf(g, 3).length + 1), lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(g)), value: ['.', 'x', 'X'][rnd(r, 3)] }; },
    run: (c, a) => edit(g => setSeq(g, 3, a.v | 0, s => { const n = stepsOf(g), l = lanesOf(s), k = String(a.lane), x = [...fit(l[k] || '', n)]; x[a.step | 0] = String(a.value); l[k] = x.join(''); return LANES.split('').filter(q => l[q]).map(q => q + fit(l[q], n)).join(''); })) },
  { id: 'menu.genreVar', args: { t: 'int', open: 'fn?' }, label: 'ADD A VARIATION', short: '', icon: 'plus', tip: 'Add a variation', when: (c, a) => { const g = draft(); return !!g && a.t >= 0 && a.t < 4 && varsOf(g, a.t | 0).length < VAR_MAX; },
    whyNot: () => 'Six at most', gen: (c, r) => has() ? { t: rnd(r, 4) } : null, run: (c, a) => { if (a.open) a.open(); } },
  { id: 'design.genre.var.add', args: { t: 'int', kind: 'str', n: 'int?', w: 'int?', text: 'str?', name: 'str?' }, label: (c, a) => a.kind ? 'ADD ' + String(a.kind) : 'ADD A VARIATION', icon: 'plus',
    when: (c, a) => { const g = draft(); return !!g && a.t >= 0 && a.t < 4 && kindsOf(a.t | 0).includes(String(a.kind)) && varsOf(g, a.t | 0).length < VAR_MAX; }, whyNot: () => 'Six at most',
    tip: (c, a) => ({ UP: 'Transposed', SHIFT: 'Displaced', THIN: 'Thinned to the beats', ORN: 'Ornamented', FILL: 'A fill at the end', REV: 'Backwards', EDIT: 'A copy to edit' })[String(a.kind)] || 'A variation of the theme',
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 4), l = kindsOf(t); return { t, kind: l[rnd(r, l.length)] }; },
    run: (c, a) => edit(g => { const t = a.t | 0, k = String(a.kind), q = /** @type {BandVar} */ ({ kind: k });
      if (k === 'EDIT') { q.text = a.text != null ? (t === 3 ? String(a.text).replace(/[^KSCHOTRB.xX]/g, '') : [...String(a.text)].filter(ch => NOTE_CHARS.has(ch)).join('')) : seqText(g, t, D().gt === t ? D().gv : 0); q.name = String(a.name || 'EDIT').toUpperCase().slice(0, 12); }
      else if (k !== 'REV') q.n = clamp(a.n == null ? VAR_N[k][2] : a.n | 0, VAR_N[k][0], VAR_N[k][1]);
      q.w = clamp(a.w == null ? 1 : a.w | 0, 0, 9);
      g.vars = [0, 1, 2, 3].map(i => varsOf(g, i).slice()); g.vars[t].push(q); if (q.text != null) refitVars(g, t);
      D().gt = t; D().gv = g.vars[t].length; }) },
  { id: 'design.genre.var.remove', needs: needVar(false), args: { t: 'int', v: 'int' }, label: 'DELETE THE VARIATION', icon: 'trash', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0, whyNot: () => 'Pick a variation',
    tip: 'Delete this variation', gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0; g.vars = [0, 1, 2, 3].map(i => varsOf(g, i).slice()); g.vars[t].splice((a.v | 0) - 1, 1);
      for (const q of secsOf(g)) if ((q.use[t] | 0) >= (a.v | 0) && q.use[t] != null) q.use[t] = q.use[t] === (a.v | 0) ? -1 : q.use[t] - 1;
      if (g.vars.every(l => !l.length)) delete g.vars; if (D().gt === t && D().gv >= (a.v | 0)) D().gv = Math.max(0, D().gv - 1); }) },
  { id: 'design.genre.var.kind', needs: needVar(false), args: { t: 'int', v: 'int', value: 'int' }, label: 'HOW', noIcon: 'a choice', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0,
    tip: 'How it varies', get: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) && a.v ? Math.max(0, kindsOf(a.t | 0).indexOf(varsOf(g, a.t | 0)[(a.v | 0) - 1].kind)) : 0; },
    opts: (c, a) => kindsOf(a.t | 0).map(k => ({ label: k })), gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, kindsOf(t).length) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0, q = varsOf(g, t)[(a.v | 0) - 1], KS = kindsOf(t), k = KS[clamp(a.value | 0, 0, KS.length - 1)]; if (q.kind === k) return;
      if (k === 'EDIT') { setSeq(g, t, a.v | 0, x => x); return; }
      q.kind = k; delete q.text; delete q.name; if (k === 'REV') delete q.n; else q.n = VAR_N[k][2]; }) },
  { id: 'design.genre.var.n', needs: needVar(true), args: { t: 'int', v: 'int', value: 'int' }, label: 'AMOUNT', noIcon: 'a number',
    when: (c, a) => { const g = draft(); if (!g || !hasSeq(a.t | 0, a.v | 0) || !a.v) return false; const k = varsOf(g, a.t | 0)[(a.v | 0) - 1].kind; return VAR_N[k][1] > VAR_N[k][0]; },
    tip: 'Degrees up, steps later, or every how many', get: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) && a.v ? varsOf(g, a.t | 0)[(a.v | 0) - 1].n | 0 : 0; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, 8) - 2 } : null; },
    run: (c, a) => edit(g => { const q = varsOf(g, a.t | 0)[(a.v | 0) - 1], R = VAR_N[q.kind]; q.n = clamp(a.value | 0, R[0], R[1]); }) },
  { id: 'design.genre.var.w', needs: needVar(false), args: { t: 'int', v: 'int', value: 'int' }, label: 'WEIGHT', noIcon: 'a number', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0,
    tip: 'How often, beside the others: 0 never', get: (c, a) => { const g = draft(); if (!g || !hasSeq(a.t | 0, a.v | 0) || !a.v) return 0; const q = varsOf(g, a.t | 0)[(a.v | 0) - 1]; return q.w == null ? 1 : q.w; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, 10) } : null; },
    run: (c, a) => edit(g => { varsOf(g, a.t | 0)[(a.v | 0) - 1].w = clamp(a.value | 0, 0, 9); }) },
  { id: 'design.genre.vary', args: { value: 'int' }, label: 'VARY', noIcon: 'a number', when: has, whyNot: () => 'Open a genre first', tip: 'Chance a section plays a variation',
    get: () => { const g = draft(); return g && g.vary != null ? g.vary : 50; }, gen: (c, r) => has() ? { value: rnd(r, 101) } : null, run: (c, a) => edit(g => { g.vary = clamp(a.value | 0, 0, 100); }) },
  { id: 'design.genre.sec.add', args: { role: 'str?', bars: 'int?', reps: 'int?', keep: 'int?', bass: 'int?', keys: 'int?', lead: 'int?', drums: 'int?' }, label: 'ADD A SECTION', icon: 'plus',
    when: (c, a) => { const g = draft(); return !!g && secsOf(g).length < SEC_MAX && (a.role === undefined || ROLES.includes(String(a.role).toUpperCase())); }, whyNot: () => 'Open a genre first',
    tip: 'A section at the end', gen: (c, r) => has() ? { role: ROLES[rnd(r, ROLES.length)] } : null,
    run: (c, a) => edit(g => { const sec = secsOf(g), prev = sec[sec.length - 1];
      g.sections = sec.concat([{ role: a.role ? String(a.role).toUpperCase() : prev ? prev.role : 'VERSE', bars: clamp(a.bars == null ? 0 : a.bars | 0, 0, 64), reps: clamp(a.reps == null ? 1 : a.reps | 0, 1, 8), keep: clamp(a.keep == null ? 100 : a.keep | 0, 0, 100),
        use: [a.bass, a.keys, a.lead, a.drums].map(u => clamp(u == null ? -1 : u | 0, -1, VAR_MAX)) }]); }) },
  { id: 'design.genre.sec.fill', args: {}, label: 'FROM THE FORM', icon: 'scene', when: has, whyNot: () => 'Open a genre first', tip: () => 'The ' + ((draft() || { plan: 'SONG' }).plan) + ' form, to change',
    gen: () => ({}), run: () => edit(g => { g.sections = formSecs(g); D().gsec = 0; }) },
  { id: 'design.genre.sec.clear', args: {}, label: 'CLEAR THE FORM', icon: 'trash', when: () => { const g = draft(); return !!g && secsOf(g).length > 0; }, whyNot: () => 'No sections', tip: () => 'Back to the ' + ((draft() || { plan: 'SONG' }).plan) + ' form',
    gen: () => ({}), run: () => edit(g => { delete g.sections; D().gsec = 0; }) },
  { id: 'design.genre.sec.remove', needs: needSecs(1), args: { i: 'int' }, label: 'DELETE THE SECTION', icon: 'trash', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Delete this section',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; },
    run: (c, a) => edit(g => { g.sections = secsOf(g).filter((_, i) => i !== (a.i | 0)); if (!g.sections.length) delete g.sections; }) },
  { id: 'design.genre.sec.move', needs: needSecs(2), args: { i: 'int', by: 'int' }, label: (c, a) => (a.by | 0) < 0 ? 'MOVE UP' : 'MOVE DOWN', icon: 'up',
    when: (c, a) => { const g = draft(), n = g ? secsOf(g).length : 0, j = (a.i | 0) + (a.by | 0); return !!g && a.i >= 0 && a.i < n && (a.by === 1 || a.by === -1) && j >= 0 && j < n; },
    tip: (c, a) => (a.by | 0) < 0 ? 'Earlier' : 'Later', gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n > 1 ? { i: 1 + rnd(r, n - 1), by: -1 } : null; },
    run: (c, a) => edit(g => { const l = secsOf(g).slice(), i = a.i | 0, j = i + (a.by | 0); [l[i], l[j]] = [l[j], l[i]]; g.sections = l; }) },
  { id: 'design.genre.sec.role', args: { i: 'int', value: 'int' }, label: 'ROLE', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Section',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, ROLES.indexOf(q.role)) : 0; }, opts: () => ROLES.map(r => ({ label: r })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, ROLES.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].role = ROLES[clamp(a.value | 0, 0, ROLES.length - 1)]; }) },
  { id: 'design.genre.sec.bars', args: { i: 'int', value: 'int' }, label: 'BARS', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Bars',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_BARS.indexOf(q.bars)) : 0; }, opts: () => SEC_BARS.map(b => ({ label: b ? String(b) : 'FULL' })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_BARS.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].bars = SEC_BARS[clamp(a.value | 0, 0, SEC_BARS.length - 1)]; }) },
  { id: 'design.genre.sec.reps', args: { i: 'int', value: 'int' }, label: 'TIMES', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Times in a row',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_REPS.indexOf(q.reps)) : 0; }, opts: () => SEC_REPS.map(n => ({ label: 'X' + n })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_REPS.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].reps = SEC_REPS[clamp(a.value | 0, 0, SEC_REPS.length - 1)]; }) },
  { id: 'design.genre.sec.keep', needs: needSecs(1), args: { i: 'int', value: 'int' }, label: 'CHANCE', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Chance it plays',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_KEEP.indexOf(q.keep)) : 0; }, opts: () => SEC_KEEP.map(n => ({ label: n + '%' })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_KEEP.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].keep = SEC_KEEP[clamp(a.value | 0, 0, SEC_KEEP.length - 1)]; }) },
  // (what a theme plays in a section: 0 ANY, 1 THE THEME, k + 1 its variation k)
  { id: 'design.genre.sec.use', args: { i: 'int', t: 'int', value: 'int' }, label: (c, a) => a.t === undefined ? 'PLAYS' : SEQS[a.t | 0] || 'PLAYS', noIcon: 'a choice',
    when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length && a.t >= 0 && a.t < 4; }, tip: 'Any, the theme, or one variation',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? clamp((q.use[a.t | 0] == null ? -1 : q.use[a.t | 0] | 0) + 1, 0, varsOf(/** @type {BandGenre} */ (g), a.t | 0).length + 1) : 0; },
    opts: (c, a) => { const g = draft(); return ['ANY', 'THEME'].concat(g ? varsOf(g, a.t | 0).map((_, k) => seqName(g, a.t | 0, k + 1)) : []).map(l => ({ label: l })); },
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), t: rnd(r, 4), value: rnd(r, 2) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0, u = secsOf(g)[a.i | 0].use; while (u.length < 4) u.push(-1); u[t] = clamp((a.value | 0) - 1, -1, varsOf(g, t).length); }) },
  // ---- the rules a song keeps (RULES): variations each bar or so, its length, the sections it must have, none twice
  // running, the energy curve, the key change
  { id: 'design.genre.each', args: { value: 'int' }, label: 'CHANGE', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first', tip: 'How often variations change',
    get: () => { const g = draft(); return g ? Math.max(0, EACH.indexOf(g.each | 0)) : 0; }, opts: () => EACH_NAMES.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, EACH.length) } : null, run: (c, a) => edit(g => { const v = EACH[clamp(a.value | 0, 0, EACH.length - 1)]; if (v) g.each = v; else delete g.each; }) },
  { id: 'design.genre.span', args: { f: 'str', value: 'int' }, label: (c, a) => a.f === 'hi' ? 'MOST BARS' : 'LEAST BARS', noIcon: 'a number', when: (c, a) => has() && (a.f === 'lo' || a.f === 'hi'),
    tip: (c, a) => a.f === 'hi' ? 'Longest song, in bars' : 'Shortest song, in bars', get: (c, a) => { const g = draft(); return g ? (a.f === 'hi' ? g.barsHi : g.barsLo) | 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'lo' : 'hi', value: rnd(r, 3) * 40 } : null,
    run: (c, a) => edit(g => { const k = a.f === 'hi' ? 'barsHi' : 'barsLo', v = clamp(a.value | 0, 0, 512); if (v) g[k] = v; else delete g[k];
      if (g.barsLo && g.barsHi && g.barsHi < g.barsLo) { if (k === 'barsHi') g.barsLo = g.barsHi; else g.barsHi = g.barsLo; } }) },
  { id: 'design.genre.must', args: { role: 'str', on: 'bool?' }, label: (c, a) => a.role ? String(a.role) : 'MUST HAVE', noIcon: 'a switch', when: (c, a) => has() && ROLES.includes(String(a.role)),
    tip: (c, a) => 'Always ' + (a.role ? 'a ' + String(a.role).toLowerCase() : 'this section'), get: (c, a) => { const g = draft(); return !!g && (g.must || []).includes(String(a.role)); },
    gen: (c, r) => has() ? { role: ROLES[rnd(r, ROLES.length)] } : null,
    run: (c, a) => edit(g => { const n = String(a.role), had = (g.must || []).includes(n), on = a.on === undefined ? !had : !!a.on; if (on === had) return; g.must = on ? (g.must || []).concat([n]) : (g.must || []).filter(x => x !== n); if (!g.must.length) delete g.must; }) },
  { id: 'design.genre.norep', args: { on: 'bool?' }, label: 'NO REPEATS', noIcon: 'a switch', when: has, whyNot: () => 'Open a genre first', tip: 'No section twice running',
    get: () => { const g = draft(); return !!g && !!g.norep; }, gen: () => has() ? {} : null,
    run: (c, a) => edit(g => { const on = a.on === undefined ? !g.norep : !!a.on; if (on) g.norep = 1; else delete g.norep; }) },
  { id: 'design.genre.curve', args: { value: 'int' }, label: 'ENERGY', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first', tip: 'Energy across the song',
    get: () => { const g = draft(); return g ? Math.max(0, CURVES.indexOf(String(g.curve || 'AUTO'))) : 0; }, opts: () => CURVES.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, CURVES.length) } : null, run: (c, a) => edit(g => { const v = CURVES[clamp(a.value | 0, 0, CURVES.length - 1)]; if (v === 'AUTO') delete g.curve; else g.curve = v; }) },
  { id: 'design.genre.lift', args: { value: 'int' }, label: 'KEY CHANGE', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first', tip: 'Key change at the peak',
    get: () => { const g = draft(), l = g ? g.lift | 0 : 0; return l < 0 ? 1 : l > 0 ? l + 1 : 0; }, opts: () => LIFTS.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, LIFTS.length) } : null, run: (c, a) => edit(g => { const v = clamp(a.value | 0, 0, LIFTS.length - 1); if (!v) delete g.lift; else g.lift = v === 1 ? -1 : v - 1; }) },
  // ---- CODE: the rules as SPL (A.genreRules)
  { id: 'design.genre.code', args: { value: 'str' }, label: 'CODE', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'Rules as SPL',
    get: () => (draft() || { code: '' }).code || '', gen: (c, r) => has() ? { value: ['', CODE_EXAMPLE][rnd(r, 2)] } : null,
    run: (c, a) => edit(g => { const v = String(a.value || '').slice(0, 8000); if (v.trim()) g.code = v; else delete g.code; }) },
  { id: 'design.genre.codeExample', args: { river: 'bool?' }, label: 'EXAMPLE', icon: 'shText', when: has, whyNot: () => 'Open a genre first', tip: 'Example rules',
    gen: () => has() ? {} : null, run: (c, a) => {
      if (!a.river) return edit(g => { g.code = CODE_EXAMPLE; });
      const current = draft(), before = current?.code;
      return L.fetchText('spl/libraries/river-form.spl').then(src => {
        if (!src) { Host.say('Could not open the River form'); return; }
        if (current === draft() && current?.code === before) edit(g => { g.code = src; });
      });
    } },
  // (LO-RES's grid shows seven degrees at a time and HOLD: which seven)
  { id: 'design.genre.rows', args: { by: 'int' }, label: (c, a) => (a.by | 0) < 0 ? 'HIGHER' : 'LOWER', icon: (c, a) => (a.by | 0) < 0 ? 'up' : 'down', when: (c, a) => has() && (a.by === -1 ? D().grow > 0 : a.by === 1 && D().grow < ROWS.length - 7),
    tip: (c, a) => (a.by | 0) < 0 ? 'Higher degrees' : 'Lower degrees', gen: (c, r) => has() ? { by: rnd(r, 2) ? 1 : -1 } : null, run: (c, a) => { D().grow = clamp((D().grow | 0) + (a.by | 0), 0, ROWS.length - 7); } },
  // ---- one sequence heard on its own, once, on its member's track (the song's, else the selected one)
  { id: 'design.genre.listen', args: { t: 'int', v: 'int' }, label: 'HEAR', icon: 'speaker', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && !!A.hearPattern, whyNot: () => 'Open a genre first',
    tip: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) ? 'Hear ' + seqName(g, a.t | 0, a.v | 0) : 'Hear it alone'; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4); return { t, v: rnd(r, varsOf(g, t).length + 1) }; },
    run: (c, a) => { const g = /** @type {BandGenre} */ (draft()), t = a.t | 0, b = /** @type {any} */ (band()), text = seqText(g, t, a.v | 0), M = window.S88;
      const p = t === 3 ? b.drumPattern(lanesOf(text), 'DRUMS', stepsOf(g)) : b.themePattern(text, t + 1, g.key | 0, (b.MODES || {})[g.subj] || (b.MODES || {})[g.mode] || null, SEQS[t], stepsOf(g));
      const tracks = M.song.tracks, mem = ((M.song.band || {}).members || [])[t === 3 ? 0 : t + 1];
      let tr = mem != null && mem >= 0 && tracks[mem] ? mem : tracks.findIndex(x => t === 3 ? x.mode === 3 : x.name === SEQS[t] && x.mode !== 3);
      if (tr < 0) tr = U.track; A.hearPattern(tr, { len: p.len, notes: p.notes }); } },
  { id: 'design.genre.seed', args: { value: 'int' }, label: 'SEED', noIcon: 'a number', when: has, whyNot: () => 'Open a genre first', tip: 'Same seed, same song',
    get: () => D().gseed, gen: (c, r) => has() ? { value: 1 + rnd(r, 9999) } : null, run: (c, a) => { D().gseed = clamp(a.value | 0, 1, 9999); } },
  { id: 'design.genre.reseed', args: {}, label: 'NEW SEED', icon: 'dice', when: has, whyNot: () => 'Open a genre first', tip: 'Another seed, heard',
    gen: () => ({}), run: () => { D().gseed = D().gseed % 9999 + 1; return C.exec('design.genre.hear'); } },
  { id: 'design.genre.notes', args: { value: 'str' }, label: 'NOTES', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'Notes', get: () => (draft() || { notes: '' }).notes || '',
    gen: (c, r) => has() ? { value: ['', 'LATE NIGHTS'][rnd(r, 2)] } : null, run: (c, a) => edit(g => { const v = String(a.value || '').trim().slice(0, 400); if (v) g.notes = v; else delete g.notes; }) },
  { id: 'design.genre.tags', args: { value: 'str' }, label: 'TAGS', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'Tags, commas between', get: () => ((draft() || { tags: [] }).tags || []).join(', '),
    gen: (c, r) => has() ? { value: ['', 'DARK, SLOW'][rnd(r, 2)] } : null,
    run: (c, a) => edit(g => { const l = String(a.value || '').split(',').map(x => x.trim().toUpperCase().slice(0, 24)).filter(Boolean).slice(0, 12); if (l.length) g.tags = l; else delete g.tags; }) },
  { id: 'design.genre.year', args: { value: 'int' }, label: 'YEAR', noIcon: 'a number', when: has, whyNot: () => 'Open a genre first', tip: 'Year it began', get: () => (draft() || { year: 0 }).year | 0,
    gen: (c, r) => has() ? { value: 1900 + rnd(r, 120) } : null, run: (c, a) => edit(g => { g.year = clamp(a.value | 0, -3000, 3000); }) },
  { id: 'design.genre.place', args: { value: 'str' }, label: 'PLACE', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'Where it began', get: () => (draft() || { place: '' }).place || '',
    gen: (c, r) => has() ? { value: ['', 'A PORT CITY'][rnd(r, 2)] } : null, run: (c, a) => edit(g => { const v = String(a.value || '').trim().toUpperCase().slice(0, 32); if (v) g.place = v; else delete g.place; }) },
  { id: 'design.genre.range', args: { f: 'str', value: 'int' }, label: (c, a) => a.f === 'hi' ? 'FASTEST' : 'SLOWEST', noIcon: 'a number', when: (c, a) => has() && (a.f === 'lo' || a.f === 'hi'),
    tip: 'Slowest or fastest tempo', get: (c, a) => { const g = draft(); return g ? (a.f === 'hi' ? g.bpmHi : g.bpmLo) | 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'lo' : 'hi', value: 80 + rnd(r, 80) } : null,
    run: (c, a) => edit(g => { const k = a.f === 'hi' ? 'bpmHi' : 'bpmLo', v = a.value | 0; if (!v) { delete g.bpmLo; delete g.bpmHi; return; } g[k] = clamp(v, 40, 240); if (!g.bpmLo) g.bpmLo = g.bpm; if (!g.bpmHi) g.bpmHi = g.bpm; if (g.bpmHi < g.bpmLo) { if (k === 'bpmHi') g.bpmLo = g.bpmHi; else g.bpmHi = g.bpmLo; } }) },
  { id: 'design.genre.script', args: {}, label: 'AS A SCRIPT', short: 'SCRIPT', icon: 'shText', when: has, whyNot: () => 'Open a genre first',
    tip: 'The genre as SPL', gen: () => ({}),
    run: () => scriptShown().then(text => { U.spl.src = text.slice(0, 20000); U.spl.err = ''; U.spl.line = 0; const k = (A.DESIGN_TOOLS || []).findIndex(t => t.name === 'SCRIPT'); if (k >= 0) return C.exec('design.tool', { value: k }); return null; }) },
  { id: 'design.genre.hear', args: {}, label: 'HEAR IT', icon: 'play', when: has, whyNot: () => 'Open a genre first',
    tip: () => 'A song at seed ' + D().gseed + ', played', gen: () => ({}),
    run: () => { const g = /** @type {BandGenre} */ (draft()); if (isFactory(g.name)) g.name = mine(g.name); sync(clone(g)); U.band.seed = D().gseed; return C.exec('band.newSong', { genre: g.name }); } },
  { id: 'design.genre.save', args: {}, label: 'SAVE THE GENRE…', icon: 'save', when: has, whyNot: () => 'Open a genre first', tip: 'Save as yours',
    prompt: { title: 'SAVE A GENRE', text: 'Its name:', value: () => { const n = (draft() || { name: '' }).name || 'GENRE'; return (isFactory(n) ? mine(n) : n).slice(0, 24); }, max: 24 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const g = /** @type {BandGenre} */ (draft()), name = String(a.value || '').toUpperCase().trim().slice(0, 24);
      if (!name) return; if (isFactory(name)) { Host.say(name + ' is taken'); return; }
      g.name = name; g.own = 1; D().gsel = name; D().gdirty = 0;
      return L.saveUser('genres', name, g).then(() => { sync(null); Host.say('Saved ' + name); return null; }); } },
  { id: 'design.genre.remove', args: { name: 'str' }, label: 'DELETE THE GENRE', icon: 'trash', when: (c, a) => isOwn(String(a.name)), whyNot: () => 'Only a genre of yours can go',
    tip: (c, a) => 'Delete ' + (a.name || 'the genre'), gen: () => { const o = own(); return o.length ? { name: o[0].name } : null; },
    confirm: { title: (c, a) => 'DELETE ' + a.name, text: (c, a) => 'Delete ' + a.name + '?', ok: 'DELETE' },
    run: (c, a) => L.api('deletePreset', 'genres', String(a.name)).then(() => L.refreshUser('genres')).then(() => { sync(null); Host.say('Deleted ' + a.name); if (D().gsel === a.name) D().gsel = ''; return null; }) },
]);
})();
