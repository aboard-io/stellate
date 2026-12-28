// STELLATE 88 core: GENRE DESIGN (docs/STELLATE88.md section 49), a genre of your own: no drawing. Open any of the
// factory's 516 genres (ui/genres.json) or one of yours, change its drum lanes, its three themes, its chord cycles,
// its tempo, mode, form and sounds, hear it in place of the song (which comes back after), make it a new song, start
// one from the open song, and save it beside the factory's: yours are kept as presets
// ('genres') and the band (ui/stellate.js, setOwnGenres) composes from them as from any other, on COMPOSE too.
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
  { key: 'AUTO', label: S88L10n.t('ui-design-genre-auto-label'), tip: S88L10n.t('ui-design-genre-use-the-usual-parts-for-this-tip') },
  { key: 'DRONE', label: S88L10n.t('ui-design-genre-drone-label'), tip: S88L10n.t('ui-design-genre-the-lowest-part-holds-the-home-tip') },
  { key: 'RESPONSE', label: S88L10n.t('ui-design-genre-response-label'), tip: S88L10n.t('ui-design-genre-lead-and-keys-take-turns-a-tip') },
  { key: 'INTERLOCK', label: S88L10n.t('ui-design-genre-interlock-label'), tip: S88L10n.t('ui-design-genre-lead-and-keys-divide-the-eighth-tip') },
  { key: 'FLEXIBLE', label: S88L10n.t('ui-design-genre-flexible-label'), tip: S88L10n.t('ui-design-genre-players-lean-ahead-or-behind-the-tip') }
];
/** @type {{ f: string, label: string, list: string[], names?: string[], tip: string }[]} */
const CHOICES = [
  { f: 'meter', label: S88L10n.t('ui-design-genre-meter-label'), get list() { return band().meters.map((/** @type {BandPulse} */ p) => p.id); }, get names() { return band().meters.map((/** @type {BandPulse} */ p) => p.name); }, tip: S88L10n.t('ui-design-genre-meter-tip') },
  { f: 'key', label: S88L10n.t('ui-design-genre-key-label'), list: KEYS, tip: S88L10n.t('ui-design-genre-key-tip') },
  { f: 'mode', label: S88L10n.t('ui-design-genre-mode-label'), list: ['ION', 'DOR', 'PHR', 'LYD', 'MIX', 'AEO', 'HAR', 'PMAJ', 'HIJAZ', 'SHUR', 'HOMAYUN', 'CHAHARGAH', 'PELOG'], tip: S88L10n.t('ui-design-genre-chords-mode-tip') },
  { f: 'subj', label: S88L10n.t('ui-design-genre-scale-label'), list: ['ION', 'DOR', 'PHR', 'LYD', 'MIX', 'AEO', 'HAR', 'PMAJ', 'HIJAZ', 'SHUR', 'HOMAYUN', 'CHAHARGAH', 'PELOG', 'PENT', 'BLUES'], tip: S88L10n.t('ui-design-genre-themes-scale-tip') },
  { f: 'follow', label: S88L10n.t('ui-design-genre-follow-label'), list: ['DEG', 'SEMI', 'NONE'], tip: S88L10n.t('ui-design-genre-themes-follow-chords-by-degree-semitone-tip') },
  { f: 'chord', label: S88L10n.t('ui-design-genre-chords-label'), list: ['PLAIN', 'SEVENS', 'NINE', 'DOM7', 'JAZZ'], tip: S88L10n.t('ui-design-genre-chord-richness-tip') },
  { f: 'plan', label: S88L10n.t('ui-design-genre-form-label'), get list() { return Object.keys(band().FORMS); }, tip: S88L10n.t('ui-design-genre-song-form-tip') },
  { f: 'secbars', label: S88L10n.t('ui-design-genre-section-label'), list: ['8', '12', '16'], names: ['8 BARS', '12 BARS', '16 BARS'], tip: S88L10n.t('ui-design-genre-bars-a-section-tip') },
  { f: 'keys', label: S88L10n.t('ui-design-genre-keys-label'), list: ['STAB', 'LINE'], tip: S88L10n.t('ui-design-genre-keys-chords-or-a-line-tip') },
  { f: 'sent', label: S88L10n.t('ui-design-genre-lead-label'), list: ['VARY', 'LONG', 'HOLD', 'AABB'], tip: S88L10n.t('ui-design-genre-lead-phrasing-tip') },
  { f: 'kit', label: S88L10n.t('ui-design-genre-kit-label'), list: ['10', 'TIGHT', 'DEEP', '80', 'STD', 'PERC'], tip: S88L10n.t('ui-design-genre-drum-kit-tip') },
  { f: 'amp', label: S88L10n.t('ui-design-genre-amp-label'), list: ['NONE', 'CLEAN', 'WAH', 'JAZZ', 'DRIVE', 'CRUNCH', 'FUZZ', 'NYLON', 'WASH'], tip: S88L10n.t('ui-design-genre-lead-amp-tip') },
];
// the rest of a genre, set by typed commands (a genre's script: ui/spl/libraries/genres.spl): the band's rules and habits, a
// member's colour, when and where the genre began
const RULES = { hold: { label: S88L10n.t('ui-design-genre-hold-label'), min: 0, max: 1, tip: S88L10n.t('ui-design-genre-1-chords-that-change-every-bar-tip') }, anchor: { label: S88L10n.t('ui-design-genre-anchor-label'), min: 0, max: 1, tip: S88L10n.t('ui-design-genre-1-a-long-note-off-the-tip') },
  walk: { label: S88L10n.t('ui-design-genre-walk-label'), min: 0, max: 1, tip: S88L10n.t('ui-design-genre-1-the-bass-walks-in-solos-tip') }, glue: { label: S88L10n.t('ui-design-genre-glue-label'), min: 0, max: 9, tip: S88L10n.t('ui-design-genre-how-hard-the-band-is-pressed-tip') } };
const FLAGS = ['ACID', 'HARM', 'HUMAN', 'LOCK', 'SQUARE', 'LEADGTR', 'LEAN', 'SPLIT', 'NOKIT', 'TREM', 'ROLLS'];
const COL_INSERTS = ['OFF', 'SOFT', 'HARD', 'FUZZ', 'CRUSH', 'CHOR', 'PHASR', 'FLANG'], COL_LFOS = ['NONE', 'TREM', 'WOB', 'VIB'], COL_SYNCS = ['FREE', '8', '4', '2', '1', '2BAR', '4BAR'];
const COL_NONE = ['OFF', 0, 0, 0, 0, 0, 'NONE', 0, 'FREE', 0];
const YEAR_SOURCES = ['stellate', 'common', 'parent'];
/** chords typed as numerals of the mode (II V I VI) or as 1..7: degrees from 0, or null @param {string} text @returns {number[] | null} */
const degreesOf = text => { const out = []; for (const w of String(text).trim().toUpperCase().split(/[\s,]+/).filter(Boolean)) { const i = DEGREES.indexOf(w), d = i >= 0 ? i : /^[1-7]$/.test(w) ? +w - 1 : -1; if (d < 0) return null; out.push(d); } return out.length ? out : null; };
const choiceOf = (/** @type {string} */ f) => CHOICES.find(q => q.f === f) || null;
const NUMS = { bpm: { label: S88L10n.t('ui-design-genre-tempo-label'), min: 40, max: 240, tip: S88L10n.t('ui-design-genre-bpm-tip') }, swing: { label: S88L10n.t('ui-design-genre-swing-label'), min: 0, max: 90, tip: S88L10n.t('ui-design-genre-swing-tip') } };

/** track steps per musical bar @param {Partial<BandGenre> | null | undefined} g */
const stepsOf = g => band().pulse(g?.meter).steps;
/** a lane or theme fitted to n steps @param {string} s @param {number} n */
const fit = (s, n) => (String(s || '') + '.'.repeat(n)).slice(0, n);
// Count against the original meter before resizing a theme.
const barsOf = (/** @type {string | undefined} */ s, n = stepsOf(draft())) => Math.max(1, Math.min(4, Math.ceil(String(s || '').length / n)));   // (a line runs up to four bars)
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
const open = g => { const d = /** @type {BandGenre} */ (clone(g)); const n = stepsOf(d), fitN = (/** @type {string} */ t) => fit(t, n * barsOf(t, n)); d.themes = [0, 1, 2].map(i => fitN((d.themes || [])[i])); d.drums = Object.assign({}, d.drums || {}); d.cycles = (d.cycles || [[0, 0, 0, 0]]).slice(0, 3).map(c => c.slice()); while (d.cycles.length < 3) d.cycles.push(d.cycles[0].slice());
  if (d.tunes) d.tunes.forEach(l => l.forEach(x => { x.text = fitN(x.text); }));
  if (d.changes) { if (!d.progs) d.progs = band().genreParts(d).progs.map(p => ({ name: p.name, chords: p.chords.map(c => keptChord(c, bpbOf(d))) })); delete d.changes; }   // (a chord's quality and a bar's second chord are a progression's)
  if (d.progs || d.tunes || d.beats) settle(d, null);
  D().g = d; D().gdirty = 0; D().gv = 0; if (!(D().gt >= 0 && D().gt < 3)) D().gt = 0; D().gsec = 0; D().gundo = []; D().gredo = []; D().gsi = -1; };
// ---- a genre's named parts (section 49): any number of progressions, themes a chair and drum bars, and what each of
// its sections plays. The draft keeps them (g.progs, g.tunes, g.beats) only where it has more than its cycles, themes
// and drums say; the first three progressions, each chair's first theme and the first drum bar are kept in those too
// (settle), so a genre without more is exactly as it was, and what reads the cycles, themes and drums reads them still.
const PROG_NAMES = ['VERSE', 'CHORUS', 'BRIDGE'], CHAIRS = ['bass', 'keys', 'lead'], PART_MAX = 16;
/** every genre's parts, filled in @param {BandGenre} g */
const partsOf = g => band().genreParts(g);
const bpbOf = (/** @type {BandGenre} */ g) => band().barBeats(g.meter);
/** a chord as kept: its degree, its quality and beats only where not the genre's own and a bar @param {{ deg: number, q?: string, beats?: number }} c @param {number} bpb @returns {BandGenreChord} */
const keptChord = (c, bpb) => Object.assign({ deg: clamp(c.deg | 0, 0, 6) }, c.q ? { q: String(c.q) } : {}, c.beats && Math.abs(c.beats - bpb) > 1e-9 ? { beats: c.beats } : {});
/** the draft's parts written out, to change @param {BandGenre} g */
const ownParts = g => { const P = partsOf(g), bpb = bpbOf(g);
  if (!g.progs) g.progs = P.progs.map(p => ({ name: p.name, chords: p.chords.map(c => keptChord(c, bpb)) }));
  if (!g.tunes) g.tunes = P.tunes; if (!g.beats) g.beats = P.beats; return /** @type {Required<BandGenre>} */ (g); };
const J = (/** @type {any} */ x) => JSON.stringify(x === undefined ? null : x);
/** the old fields as they were before an edit @param {BandGenre} g */
const oldOf = g => ({ cy: J(g.cycles), cn: J(g.cycleNames), th: J(g.themes), dr: J(g.drums) });
/** after an edit: what a command wrote to the cycles, themes or drums goes to the first parts; the first parts are
 * written back to them; parts no more than those are dropped; a section's default left unsaid @param {BandGenre} g @param {ReturnType<typeof oldOf> | null} was */
const settle = (g, was) => {
  const bpb = bpbOf(g);
  if (was) {
    for (const [k, i] of /** @type {['melody' | 'bassline' | 'comping', number][]} */ ([['bassline', 0], ['comping', 1], ['melody', 2]])) if (g[k] && J((g.themes || [])[i]) !== J((JSON.parse(was.th) || [])[i])) delete g[k];   // (a tune written by hand plays in place of the engine's)
    const cy0 = JSON.parse(was.cy) || [], cn0 = JSON.parse(was.cn) || [], th0 = JSON.parse(was.th) || [];
    if (g.progs) for (let i = 0; i < 3 && i <= g.progs.length; ++i) { const c = (g.cycles || [])[i], nm = (g.cycleNames || [])[i];
      if (c && J(c) !== J(cy0[i])) g.progs[i] = { name: nm || (g.progs[i] && g.progs[i].name) || PROG_NAMES[i], chords: c.map(d => ({ deg: d })) };
      else if (nm && J(nm) !== J(cn0[i]) && g.progs[i]) g.progs[i].name = nm; }
    if (g.tunes) [0, 1, 2].forEach(c => { if (J(g.themes[c]) !== J(th0[c])) g.tunes[c][0].text = g.themes[c]; });
    if (g.beats && J(g.drums) !== was.dr) g.beats[0].lanes = clone(g.drums || {});
  }
  if (g.progs) { g.cycleNames = g.cycleNames || [null, null, null];
    for (let i = 0; i < 3; ++i) { const p = g.progs[i] || g.progs[0], degs = band().progBars(p, g.meter).degs;
      if (J(g.cycles[i]) !== J(degs)) g.cycles[i] = degs;
      if ((g.cycleNames[i] || PROG_NAMES[i]) !== p.name) g.cycleNames[i] = p.name === PROG_NAMES[i] ? null : p.name; } }
  for (const [k, i] of /** @type {['melody' | 'bassline' | 'comping', number][]} */ ([['bassline', 0], ['comping', 1], ['melody', 2]])) if (g[k] && g.tunes?.[i]?.length > 1) delete g[k];
  if (g.tunes) g.themes = [0, 1, 2].map(c => g.tunes[c][0].text);
  if (g.beats && J(g.drums) !== J(g.beats[0].lanes)) g.drums = clone(g.beats[0].lanes);
  if (g.progs && g.progs.length === 3 && g.progs.every((p, i) => p.name === ((g.cycleNames || [])[i] || PROG_NAMES[i]) && p.chords.every(c => !c.q && (c.beats == null || Math.abs(c.beats - bpb) < 1e-9)))) delete g.progs;
  if (g.tunes && g.tunes.every(l => l.length === 1 && l[0].name === 'A')) delete g.tunes;
  if (g.beats && g.beats.length === 1 && g.beats[0].name === 'A') delete g.beats;
  for (const q of g.sections || []) { if (q.prog != null && q.prog === -1) delete q.prog; if (q.beat != null && q.beat === -1) delete q.beat; if (q.tunes && q.tunes.every(x => x === -1)) delete q.tunes; }
};
/** change the genre being designed: one step of its own undo, or of the drag that made the last (key) @param {(g: BandGenre) => void} f @param {string} [key] */
const edit = (f, key) => { const g = draft(); if (!g) return; const u = D().gundo = D().gundo || [], last = u[u.length - 1];
  if (!key || !last || last.key !== key) { u.push({ key: key || '', g: JSON.stringify(g) }); if (u.length > 100) u.shift(); }
  D().gredo = [];
  const was = g.progs || g.tunes || g.beats ? oldOf(g) : null; f(g);
  if (g.progs || g.tunes || g.beats || (g.sections || []).some(q => q.prog != null || q.tunes != null || q.beat != null)) settle(g, was);
  D().gdirty = 1; };
const has = () => !!draft();
/** a dial of the players (ui/genre-dials.js), by its name @returns {any} */
const dialOf = (/** @type {unknown} */ name) => (/** @type {any} */ (window).S88GenreDials?.DIALS || {})[String(name)] || null;

// THE LIBRARY (spec 50) for a chair: 0 the drums, 1..3 a theme (any of the library's themes, whatever chair it was
// written for); the suggestions: the genre's own family first, then those of its feel and tempo, at most 8 a chair
const LIB_KIND = ['DRUMS', 'THEME', 'THEME', 'THEME'];
/** @param {number} t */
const libFor = t => A.patternLibrary().filter(r => typeof r.text === 'string' && (t === 0 ? r.kind === 'DRUMS' : r.kind !== 'DRUMS'));
/** @param {number} t @param {string} name */
const libRec = (t, name) => libFor(t).find(r => r.name === name) || null;
/** a drum pattern's text (lane letters, then its steps) as lanes @param {string} text */
const lanesOf = text => { /** @type {Record<string, string>} */ const o = {}; for (const m of String(text).matchAll(/([KSCHOTRB])([.xX]+)/g)) o[m[1]] = m[2]; return o; };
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
  D().gset = name; Host.say(name + ': ' + list.map(p => p.name).join(', '));
  return [window.S88Ops.set(['paths'], all.concat([M.libPath({ name, col: all.length % 8, places: setPlaces(list), loop: -1 })]))]; };

// ======================================================================= themes and their variations; the song's rules
// A sequence is a theme (v 0) or one of its variations (v k: vars[t][k - 1]). A variation worked out from the theme
// (UP SHIFT THIN ORN REV) follows the theme; one edited on the grid becomes EDIT, its own text.
const VIEWS = ['SKETCH', 'VARY', 'CAST', 'FEEL', 'RULES', 'CODE', 'ABOUT'];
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
A.designGenreForm = () => { const g = draft(), b = /** @type {any} */ (band()); if (!g || !b.formOf) return null; const key = JSON.stringify(g) + '/' + D().gseed;
  let rules = null; if (g.code) { A.designGenreRules(); if (RUL.busy || RUL.rules?.error) return null; rules = RUL.rules; }
  const mk = key + (rules ? '/r' : '');
  if (FORM_MEMO.key !== mk) { let f = null; try { f = b.formOf(clone(g), D().gseed, rules); } catch (e) { f = null; } FORM_MEMO = { key: mk, form: f }; } return FORM_MEMO.form; };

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
  if (typeof parts !== 'object' || Array.isArray(parts)) throw Error(S88L10n.t('ui-design-genre-section-section-needs-a-map-of-error', { section: String(section) }));
  const result = /** @type {BandPatternNames} */ ({});
  for (const [key, value] of Object.entries(parts)) {
    const part = key.toUpperCase();
    if (!SEQS.includes(part) && !players.some(p => p.name === part))
      throw Error(S88L10n.t('ui-design-genre-section-section-has-no-key-part-error', { section: String(section), key: String(key), value: String(SEQS.concat(players.map(p => p.name)).join(', ')) }));
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 16)
      throw Error(S88L10n.t('ui-design-genre-section-section-needs-a-pattern-name-error', { section: String(section), part: String(part) }));
    result[part] = value.trim().toUpperCase();
  }
  return result;
}
/** One scale degree per bar. Zero leaves the genre's chord and any half-bar changes intact.
 * @param {unknown} roots @param {number} section @param {number} bars */
function sectionRoots(roots, section, bars) {
  if (roots == null) return;
  if (!Array.isArray(roots) || !roots.length || roots.length > (bars || 64))
    throw Error(S88L10n.t('ui-design-genre-section-section-needs-a-list-of-error', { section: String(section), value: String((bars || 64)) }));
  return roots.map((degree, i) => {
    if (!Number.isInteger(degree) || degree < 0 || degree > 7)
      throw Error(S88L10n.t('ui-design-genre-section-section-bar-value-needs-a-error', { section: String(section), value: String((i + 1)) }));
    return degree;
  });
}
/** a genre's rules for a seed: what its code chose (null: no code; error and line: it failed) @param {BandGenre | null} g @param {number} seed @param {boolean} [playersOnly] @returns {Promise<BandRules | null>} */
A.genreRules = async (g, seed, playersOnly = false) => {
  const S = window.S88Spl, b = /** @type {any} */ (band()); if (!S || !g || !g.code || !String(g.code).trim() || !b.formOf) return null;
  /** @type {SplHost} */ const host = { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => S88L10n.t('ui-design-genre-no-commands-in-rules-why-1'), lib: name => L.fetchText('spl/libraries/' + name + '.spl') };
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
// with, and what SCRIPT shows for a genre of yours. The factory's are maps now (ui/spl/genres, ui/genre-spl.js).
// Run, it makes the genre again.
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
/** a genre's named parts beyond its cycles, themes and drums, as its script says them (none for a genre without) @param {BandGenre} g @returns {string[]} */
const partLines = g => {
  const out = /** @type {string[]} */ ([]), bpb = bpbOf(g);
  if (g.progs) { g.progs.forEach((p, i) => out.push('prog(' + [i, Q(p.name), Q(chordsText(p.chords, bpb))].join(', ') + ')')); for (let i = 2; i >= g.progs.length; --i) out.push('dropprog(' + i + ')'); }
  if (g.tunes) g.tunes.forEach((l, c) => l.forEach((x, k) => out.push('theme(' + [Q(CHAIRS[c]), k, Q(x.name), Q(x.text)].join(', ') + ')')));
  if (g.beats) g.beats.forEach((b, k) => out.push('drumbar(' + [k, Q(b.name), drumsWord(b.lanes)].join(', ') + ')'));
  return out.length ? out.concat(['']) : out;
};
/** what a section plays, by name, where it says: sectionplays(progression, bass, keys, lead, drums), "" the default @param {BandGenre} g @param {BandGenreSection} q @returns {string[]} */
const playsLine = (g, q) => { if (q.prog == null && q.tunes == null && q.beat == null) return [];
  const P = partsOf(g), nm = (/** @type {number | undefined} */ v, /** @type {{ name: string }[]} */ l) => { if (v == null || v === -1) return Q(''); if (v === -2) return Q('ANY');
    const x = (l[v] || { name: '' }).name; return Q(l.findIndex(p => p.name === x) === v && x !== 'ANY' && x !== 'DEFAULT' && !/^\d+$/.test(x) ? x : String(v)); };
  return ['sectionplays(' + [nm(q.prog, P.progs), nm((q.tunes || [])[0], P.tunes[0]), nm((q.tunes || [])[1], P.tunes[1]), nm((q.tunes || [])[2], P.tunes[2]), nm(q.beat, P.beats)].join(', ') + ')']; };
/** @param {BandGenre} g @param {{ drums?: string, themes?: string, cycles?: boolean, run?: string }} [o] drums, themes: a grooves function that says them; cycles: named changes are the grooves library's; run: how to run it */
// what a genre keeps of the one it came from that GENRE DESIGN has no control for
const IDIOM = ['theory', 'plan', 'mode', 'feel', 'form', 'scale', 'blues', 'majorTonic', 'style', 'tag', 'air', 'chant', 'voice', 'extras', 'chance', 'always', 'never', 'contour', 'choose', 'dials', 'melody', 'bassline', 'comping', 'beat', 'flow', 'then', 'timeline', 'turns', 'octaves', 'free', 'written', 'mutes', 'loops', 'opens', 'chop',
  'played', 'returns', 'words', 'into', 'wait'];
// the fields only `field` can write, for a genre changed from the one it came from
const FIELD_KEYS = ['free', 'written', 'mutes', 'loops', 'opens', 'chop'];
const FIELD_ONLY = ['drums.loop', 'lead.phrases', 'lead.line', 'lead.chop', ...['bass', 'chords', 'lead'].flatMap(m => [m + '.mute', m + '.loop', m + '.opens']),
  ...['repeats', 'dynamics', 'accents', 'strums', 'room'].map(k => 'played.' + k),
  ...['lead', 'bass', 'chords', 'drums', 'last', 'harmony', 'turn'].map(k => 'returns.' + k)];
/** a genre as the fields of its script, whatever a sketch of one leaves out @param {BandGenre} g */
const fieldsOf = g => { const S = window.S88GenreSpl, plain = S.make(Object.assign(clone(S.PLAIN), { name: 'PLAIN' }), {}).genre; return S.read(Object.assign({}, plain, g, { colour: (g.colour || []).length ? g.colour : plain.colour })); };
/** @param {BandGenre} g @returns {string[]} */
const fieldLines = g => {
  const S = window.S88GenreSpl, as = factory(String(/** @type {any} */ (g).as || '')); if (!S) return [];
  const own = (g.sections || []).some(q => /** @type {any} */ (q).own), now = fieldsOf(g), was = as ? fieldsOf(as) : S.PLAIN;
  return FIELD_ONLY.concat(own ? ['form.sections'] : []).filter(p => (p !== 'lead.line' || /** @type {any} */ (g).written) && S.get(now, p) !== undefined && JSON.stringify(S.get(now, p)) !== JSON.stringify(S.get(was, p))).map(p => 'field(' + Q(p) + ', ' + JSON.stringify(S.get(now, p)) + ')');
};
/** a genre with one field of its script changed, and what is wrong with the value, or '' @param {BandGenre} g @param {string} path @param {any} value @returns {[BandGenre | null, string]} */
const withField = (g, path, value) => {
  const S = window.S88GenreSpl, f = S.FIELD(path); if (!f) return [null, S88L10n.t('ui-design-genre-no-field-is-called-path-notice', { path: String(path) })];
  const whole = fieldsOf(g); S.set(whole, path, value === null ? S.get(S.PLAIN, path) : value);
  const made = S.make(whole, { tuning: (/** @type {string} */ n) => window.S88D.tuningNamed(n) || undefined });
  return made.genre ? [made.genre, ''] : [null, (made.errors || []).map((/** @type {{ path: string, say: string }} */ e) => e.say || e.path).join('. ')];
};
/** a genre a script made as a map, opened as a draft; what is wrong with it, or '' @param {any} map */
A.designGenreMap = map => {
  const S = window.S88GenreSpl, b = band(), whole = (/** @type {string} */ n) => { const g = factory(n); return g ? S.read(g) : null; };
  let made; try { made = S.make(S.resolve(map, whole), { tuning: (/** @type {string} */ n) => window.S88D.tuningNamed(n) || undefined }); } catch (e) { return String(/** @type {Error} */ (e).message); }
  if (!made.genre) return (made.errors || []).map((/** @type {{ path: string, say: string }} */ e) => e.path + ' ' + e.say).join('. ');
  const g = /** @type {Record<string, any>} */ (made.genre), was = isFactory(g.name) ? g.name : ''; Object.assign(g, { family: g.tag || g.name, own: 1, x: 0.5, y: 0.5, placed: 'map', order: 0, kin: [] });
  if (was) { g.as = was; g.parent = was; g.name = mine(was); } else if (!g.as && g.parent && isFactory(g.parent)) g.as = g.parent;
  open(/** @type {BandGenre} */ (g)); D().gsel = was || g.name; return '';
};
const scriptOf = (g, o = {}) => {
  const own = !g.family || g.family === g.name || g.family === 'YOURS', c = g.colour || [], m = band().pulse(g.meter).name;
  const ch = (/** @type {number} */ i) => { const nm = (g.cycleNames || [])[i], nu = numerals(g.cycles[i] || [0]); return nm ? (o.cycles ? 'cycle(' + Q(nm) + ')' : 'named(' + Q(nm) + ', ' + nu + ')') : nu; };
  const n4 = (/** @type {number[] | undefined} */ l, /** @type {number} */ i) => (l || [])[i] | 0;
  return [
    '# ' + g.name + (g.tradition ? (g.name === g.tradition ? '' : ', ' + g.tradition) : own ? ', a family of its own' : ', of the ' + g.family + ' family') + ' · ' + g.bpm + ' BPM, ' + (g.swing ? 'swung ' + g.swing : 'straight') + ', ' + m + ', in ' + KEYS[g.key | 0] + ' ' + g.mode + '.',
    '# ' + (o.run || 'A genre as a program: RUN makes it again, to HEAR and SAVE on GENRE DESIGN.'),
    'use "genres"', 'use "grooves"', '',
    'genre(' + Q(g.name) + ', ' + Q(own ? '' : g.family) + ')',
    ...(/** @type {any} */ (g).as && isFactory(/** @type {any} */ (g).as) ? ['idiom(' + Q(/** @type {any} */ (g).as) + ')'] : []),
    ...(g.tradition ? ['tradition(' + Q(g.tradition) + ')'] : []),
    'tempo(' + g.bpm + ', ' + g.swing + ')',
    ...(g.feel ? ['feel(' + g.feel.swing + ', ' + g.feel.div + ')'] : []),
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
    ...partLines(g),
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
    ...secsOf(g).flatMap(q => { const u = [0, 1, 2, 3].map(t => (q.use || [])[t] == null ? -1 : (q.use || [])[t] | 0); return [(u[3] >= 0 ? 'sectiondrums(' : 'section(') + [Q(q.role), q.bars | 0, q.reps | 0, q.keep | 0].concat(u[3] >= 0 ? u : u.slice(0, 3)).join(', ') + ')'].concat(playsLine(g, q)); }),
    ...(g.each ? ['each(' + (g.each | 0) + ')'] : []), ...(g.barsLo || g.barsHi ? ['songlength(' + (g.barsLo | 0) + ', ' + (g.barsHi | 0) + ')'] : []),
    ...(g.must && g.must.length ? ['must([' + g.must.map(Q).join(', ') + '])'] : []), ...(g.norep ? ['norepeat()'] : []),
    ...(g.curve ? ['energy(' + Q(g.curve) + ')'] : []), ...(g.lift ? ['keychange(' + (g.lift | 0) + ')'] : []),
    ...fieldLines(g),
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
  { id: 'design.genre.open', args: { name: 'str' }, copyKeys: 'l', icon: 'pBand', when: (c, a) => !!factory(String(a.name)) || isOwn(String(a.name)),
    tip: (c, a) => isOwn(String(a.name)) ? S88L10n.t('command-design-genre-open-tip', { name: String(a.name) }) : S88L10n.t('command-design-genre-open-tip-2', { value: String((a.name || S88L10n.t('ui-design-genre-a-genre-tip'))) }),
    gen: (c, r) => { const l = band().genres(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const n = String(a.name), o = own().find(g => g.name === n), f = o || factory(n); if (!f) return; open(f); const d = /** @type {BandGenre} */ (draft()); if (!o) { d.name = mine(n); d.parent = n; d.own = 1; d.as = n; } D().gsel = n; } },
  { id: 'design.genre.blank', args: {}, copyKeys: 'lt', icon: 'plus', gen: () => ({}), run: () => { open(BLANK()); D().gsel = ''; } },
  { id: 'design.genre.search', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'text',
    gen: (c, r) => ({ value: ['HOUSE', 'DUB', 'JAZZ', ''][rnd(r, 4)] }), run: (c, a) => { D().gq = String(a.value || '').toUpperCase().slice(0, 24); } },
  { id: 'design.genre.drum', args: { lane: 'str', step: 'int' }, copyKeys: 'l', noIcon: 'a grid cell', when: (c, a) => has() && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(draft()),
    tip: (c, a) => (a.lane === undefined ? S88L10n.t('command-design-genre-drum-tip') : S88L10n.t('command-design-genre-drum-tip-2', { value: String((LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE')), value2: String(((a.step | 0) + 1)) })),
    gen: (c, r) => has() ? { lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(draft())) } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g), l = String(a.lane), s = fit(g.drums[l], n), i = a.step | 0, ch = s[i], nx = ch === 'x' ? 'X' : ch === 'X' ? '.' : 'x';
      const t = s.slice(0, i) + nx + s.slice(i + 1); if (/^\.+$/.test(t)) delete g.drums[l]; else g.drums[l] = t; }) },
  { id: 'design.genre.note', args: { t: 'int', step: 'int', value: 'str' }, copyKeys: 'l', noIcon: 'a grid cell', when: (c, a) => has() && a.t >= 0 && a.t < 3 && a.step >= 0 && a.step < themeSteps(a.t | 0) && NOTE_CHARS.has(String(a.value)),
    tip: (c, a) => a.value === undefined ? S88L10n.t('command-design-genre-note-tip') : S88L10n.t('command-design-genre-note-tip-2', { value: String(String(a.value) === '-' ? 'Hold' : String(a.value) === '.' ? 'Rest' : 'Degree ' + String(a.value).toUpperCase()), value2: String(((a.step | 0) + 1)) }),
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 3); return { t, step: rnd(r, themeSteps(t)), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g => { const s = fitT(g, g.themes[a.t | 0]), i = a.step | 0, v = String(a.value); g.themes[a.t | 0] = s.slice(0, i) + (s[i] === v ? '.' : v) + s.slice(i + 1); }) },
  { id: 'design.genre.take', args: { t: 'int', name: 'str' }, label: (c, a) => a.name ? String(a.name) : S88L10n.t('command-design-genre-take-label'), icon: 'pPattern', when: (c, a) => has() && a.t >= 0 && a.t < 4 && !!libRec(a.t | 0, String(a.name)),
    tip: (c, a) => { const r = libRec(a.t | 0, String(a.name)); return r ? S88L10n.t('command-design-genre-take-tip', { name: String(r.name), value: String(['drums', S88L10n.t('ui-design-genre-bass-theme-tip'), S88L10n.t('ui-design-genre-keys-theme-tip'), S88L10n.t('ui-design-genre-lead-theme-tip')][a.t | 0]), text: String(r.text) }) : S88L10n.t('command-design-genre-take-tip-2'); },
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 4), l = libFor(t); return l.length ? { t, name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const r = libRec(a.t | 0, String(a.name)); if (!r) return; const t = a.t | 0;
      edit(g => { const n = stepsOf(g); if (t === 0) { const o = lanesOf(String(r.text)); g.drums = {}; for (const k of Object.keys(o)) { const s = fit(o[k], n); if (/[xX]/.test(s)) g.drums[k] = s; } }
        else g.themes[t - 1] = fitT(g, String(r.text)); });
      Host.say(S88L10n.t('ui-design-genre-took-name-notice', { name: String(r.name) })); } },
  { id: 'design.genre.type', args: { t: 'int', value: 'str' }, label: (c, a) => a.t === undefined ? S88L10n.t('command-design-genre-type-label') : S88L10n.t('command-design-genre-type-label-2', { value: String((THEMES[a.t | 0] || 'THEME')) }), icon: 'rename', when: (c, a) => has() && a.t >= 0 && a.t < 3,
    copyKeys: 't',
    prompt: { title: S88L10n.t('ui-design-genre-type-a-theme-title'), text: S88L10n.t('ui-design-genre-a-step-a-character-1-9-text'), value: (c, a) => (draft() || { themes: [] }).themes[a.t | 0] || '', max: 40 },
    gen: (c, r) => ({ t: rnd(r, 3), value: '1-..5-..3-..1---' }),
    run: (c, a) => edit(g => { const v = [...String(a.value || '')].filter(ch => NOTE_CHARS.has(ch)).join(''), n = stepsOf(g); g.themes[a.t | 0] = fit(v, n * clamp(Math.ceil(v.length / n), 1, 2)); refitVars(g, a.t | 0); }) },
  // a theme of one bar or two: two repeats the first, one keeps the first
  { id: 'design.genre.length', args: { t: 'int' }, label: (c, a) => a.t === undefined ? S88L10n.t('command-design-genre-length-label') : (barsOf((draft() || { themes: [] }).themes[a.t | 0]) > 1 ? S88L10n.t('command-design-genre-length-label-2') : S88L10n.t('command-design-genre-length-label-3')), icon: 'steps', when: (c, a) => has() && a.t >= 0 && a.t < 3,
    tip: (c, a) => barsOf((draft() || { themes: [] }).themes[a.t | 0]) > 1 ? S88L10n.t('command-design-genre-length-tip') : S88L10n.t('command-design-genre-length-tip-2'), gen: (c, r) => has() ? { t: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g), s = fitT(g, g.themes[a.t | 0]); g.themes[a.t | 0] = barsOf(s) > 1 ? s.slice(0, n) : s + s; refitVars(g, a.t | 0); }) },
  { id: 'design.genre.cycle', args: { c: 'int', bar: 'int', value: 'int' }, label: (c, a) => S88L10n.t('command-design-genre-cycle-label', { value: String(a.c === undefined ? S88L10n.t('ui-design-genre-a-section-s-label') : SECTIONS[a.c | 0] || S88L10n.t('ui-design-genre-a-label')) }), noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.c >= 0 && a.c < 3 && a.bar >= 0 && a.bar < g.cycles[a.c | 0].length; },
    tip: (c, a) => a.c === undefined ? S88L10n.t('command-design-genre-cycle-tip') : S88L10n.t('command-design-genre-cycle-tip-2', { value: String((SECTIONS[a.c | 0] || '')), value2: String(((a.bar | 0) + 1)) }),
    get: (c, a) => { const g = draft(); return g ? (g.cycles[a.c | 0] || [])[a.bar | 0] | 0 : 0; }, opts: () => DEGREES.map((d, i) => ({ label: d, tip: S88L10n.t('ui-design-genre-the-chord-on-degree-value-tip', { value: String((i + 1)) }) })),
    gen: (c, r) => has() ? { c: rnd(r, 3), bar: 0, value: rnd(r, 7) } : null,
    run: (c, a) => edit(g => { g.cycles[a.c | 0][a.bar | 0] = clamp(a.value | 0, 0, 6); g.cycleNames = [null, null, null]; }) },
  { id: 'design.genre.bars', args: { c: 'int', value: 'int' }, label: (c, a) => S88L10n.t('command-design-genre-bars-label', { value: String(a.c === undefined ? S88L10n.t('ui-design-genre-a-section-s-label') : SECTIONS[a.c | 0] || S88L10n.t('ui-design-genre-a-label')) }), noIcon: 'a choice', when: (c, a) => has() && a.c >= 0 && a.c < 3,
    copyKeys: 't',
    get: (c, a) => { const g = draft(); return g ? [2, 4, 8].indexOf(g.cycles[a.c | 0].length) : 1; }, opts: () => [2, 4, 8].map(n => ({ label: S88L10n.t('ui-design-genre-n-bars-label', { n: String(n) }), tip: S88L10n.t('ui-design-genre-n-chords-tip', { n: String(n) }) })),
    gen: (c, r) => has() ? { c: rnd(r, 3), value: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const n = [2, 4, 8][clamp(a.value | 0, 0, 2)], cy = g.cycles[a.c | 0]; g.cycles[a.c | 0] = Array.from({ length: n }, (_, i) => cy[i % cy.length]); }) },
  { id: 'design.genre.pick', args: { f: 'str', value: 'int' }, label: (c, a) => (choiceOf(String(a.f)) || { label: S88L10n.t('ui-design-genre-a-setting-label') }).label, noIcon: 'a choice', when: (c, a) => has() && !!choiceOf(String(a.f)),
    tip: (c, a) => (choiceOf(String(a.f)) || { tip: S88L10n.t('ui-design-genre-a-setting-tip') }).tip,
    get: (c, a) => { const q = choiceOf(String(a.f)), g = /** @type {Record<string, any> | null} */ (draft()); if (!q || !g) return 0; const v = q.f === 'key' ? KEYS[g.key | 0] : String(g[q.f]); return Math.max(0, q.list.indexOf(v)); },
    opts: (c, a) => { const q = choiceOf(String(a.f)); return q ? q.list.map((v, i) => ({ label: q.names ? q.names[i] : v, tip: q.tip })) : []; },
    gen: (c, r) => { const q = CHOICES[rnd(r, CHOICES.length)]; return has() ? { f: q.f, value: rnd(r, q.list.length) } : null; },
    run: (c, a) => edit(g => { const q = /** @type {NonNullable<ReturnType<typeof choiceOf>>} */ (choiceOf(String(a.f))), v = q.list[clamp(a.value | 0, 0, q.list.length - 1)], G = /** @type {Record<string, any>} */ (g);
      const old = stepsOf(g);
      if (q.f === 'key') g.key = KEYS.indexOf(v); else if (q.f === 'secbars') g.secbars = +v; else { if (G[q.f] !== v) { if (q.f === 'plan') delete g.form; if (q.f === 'mode') delete g.scale; } G[q.f] = v; }
      if (q.f === 'meter') { const n = stepsOf(g), refit = (/** @type {string} */ t) => Array.from({ length: barsOf(t, old) }, (_, i) => fit(t.slice(i * old, (i + 1) * old), n)).join('');
        g.themes = g.themes.map(refit); for (const l of Object.keys(g.drums)) g.drums[l] = fit(g.drums[l], n); [0, 1, 2].forEach(t => refitVars(g, t));
        (g.tunes || []).forEach(l => l.forEach(x => { x.text = refit(x.text); })); for (const b of g.beats || []) for (const l of Object.keys(b.lanes)) b.lanes[l] = fit(b.lanes[l], n); } }) },
  { id: 'design.genre.num', args: { f: 'str', value: 'num' }, label: (c, a) => (/** @type {Record<string, { label: string }>} */ (NUMS)[String(a.f)] || { label: S88L10n.t('ui-design-genre-tempo-and-swing-label') }).label, noIcon: 'a number',
    when: (c, a) => has() && String(a.f) in NUMS, tip: (c, a) => (/** @type {Record<string, { tip: string }>} */ (NUMS)[String(a.f)] || { tip: S88L10n.t('ui-design-genre-tempo-swing-tip') }).tip,
    get: (c, a) => { const g = /** @type {Record<string, any> | null} */ (draft()); return g ? +g[String(a.f)] || 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'bpm' : 'swing', value: 60 + rnd(r, 80) } : null,
    run: (c, a) => edit(g => { const q = /** @type {Record<string, { min: number, max: number }>} */ (NUMS)[String(a.f)]; /** @type {Record<string, any>} */ (g)[String(a.f)] = Math.round(clamp(+a.value || 0, q.min, q.max)); if (a.f === 'bpm') { delete g.bpmLo; delete g.bpmHi; } if (a.f === 'swing' && g.feel) g.feel = { swing: clamp(50 + Math.round(g.swing / 4), 50, 75), div: g.feel.div }; }) },
  { id: 'design.genre.density', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a place in the genre cube', when: has, whyNot: () => S88L10n.t('command-design-genre-density-why-1'),

    get: () => density(draft()),
    gen: (c, r) => has() ? { value: rnd(r, D16 + 1) } : null,
    run: (c, a) => edit(g => { g.drums = sweep(g, +a.value || 0); }) },
  // ---- a set list (or a lesson order): a path of the song's PATHS library standing on the factory's genres in the
  // cube, a genre a place, eight bars of each (docs/HIG.md 13). WANDER walks one from here; REC and RETRACE take the
  // genres the point passed; a click on a genre in the cube adds it (paths.save, the page's)
  { id: 'design.genre.wander', args: { seed: 'int?' }, copyKeys: 'lLt', icon: 'random', when: (c, a) => has() && setRoom(c.s),
    whyNot: (c, a) => has() ? S88L10n.t('command-design-genre-wander-why-1', { LIB_PATHS: String(window.S88.LIB_PATHS) }) : S88L10n.t('command-design-genre-wander-why-2'),

    gen: (c, r) => has() ? { seed: rnd(r, 9999) } : null,
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : ++wanders * 7919) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const g = /** @type {BandGenre} */ (draft()), all = places(), from = nearest(g.bpm, g.swing, density(g)); if (!from) return [];
      const list = [from]; while (list.length < 6) { const last = cubeAt(list[list.length - 1]), near = all.filter(p => !list.includes(p)).sort((p, q) => far3(cubeAt(p), last) - far3(cubeAt(q), last)).slice(0, 4);
        if (!near.length) break; list.push(near[Math.floor(r() * near.length)]); }
      return setList(c.s, list, 'SET ' + from.name.split(' ')[0]); } },
  { id: 'design.genre.record', args: { places: 'list' }, copyKeys: 'lst', icon: 'rec', when: (c, a) => has() && setRoom(c.s) && Array.isArray(a.places) && a.places.length >= 2,
    whyNot: (c, a) => !has() ? S88L10n.t('command-design-genre-record-why-1') : S88L10n.t('command-design-genre-record-why-2'),

    gen: (c, r) => has() ? { places: [{ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), t: 500 }] } : null,
    run: (c, a) => { const all = places(), list = /** @type {GenrePlace[]} */ ([]);
      for (const q of /** @type {any[]} */ (a.places)) { const at = [+q.x || 0, +q.y || 0, +q.z || 0], p = all.reduce((b, o) => !b || far3(cubeAt(o), at) < far3(cubeAt(b), at) ? o : b, /** @type {GenrePlace | null} */ (null));
        if (p && list[list.length - 1] !== p) list.push(p); }
      return list.length >= 2 ? setList(c.s, list.slice(0, window.S88.PATH_MAX), 'SET') : []; } },
  { id: 'design.genre.sound', args: { m: 'int', value: 'int' }, label: (c, a) => a.m === undefined ? S88L10n.t('command-design-genre-sound-label') : MEMBERS[a.m | 0] || S88L10n.t('command-design-genre-sound-label-2'), noIcon: 'a choice', when: (c, a) => has() && a.m >= 0 && a.m < 4 && soundsOf(a.m | 0).length > 0,
    tip: (c, a) => S88L10n.t('command-design-genre-sound-tip', { value: String(a.m === undefined ? S88L10n.t('ui-design-genre-a-member-s-tip') : [S88L10n.t('ui-design-genre-the-drums-tip'), S88L10n.t('ui-design-genre-the-bass-s-tip'), S88L10n.t('ui-design-genre-the-keys-tip'), S88L10n.t('ui-design-genre-the-lead-s-tip')][a.m | 0] || S88L10n.t('ui-design-genre-a-member-s-tip')) }),
    get: (c, a) => { const g = draft(); return g ? Math.max(0, soundsOf(a.m | 0).indexOf(g.sounds[a.m | 0])) : 0; },
    opts: (c, a) => soundsOf(a.m | 0).map(s => ({ label: s, tip: s.startsWith('PATCH:') ? S88L10n.t('ui-design-genre-use-the-value-preset-tip', { value: String(s.slice(6)) }) : S88L10n.t('ui-design-genre-the-value-engine-s-value2-tip', { value: String(s.split(':')[0]), value2: String((s.split(':')[1] || '')) }) })),
    gen: (c, r) => has() ? { m: rnd(r, 4), value: rnd(r, Math.max(1, soundsOf(0).length)) } : null,
    run: (c, a) => edit(g => { const l = soundsOf(a.m | 0); const v = l[clamp(a.value | 0, 0, l.length - 1)]; if (v) { g.sounds = g.sounds.slice(); g.sounds[a.m | 0] = v; } }) },
  // ---- the whole of a genre by plain arguments (roadmap 5, spec 54 step 6): what a genre's script says (ui/spl/libraries/genres.spl,
  // ui/spl/genres/*.spl; tools/genres.js writes ui/genres.json from them). A script and the screen share these.
  { id: 'design.genre.score', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed',
    when: (c, a) => has() && ['', 'waltz-1793'].includes(String(a.value)), whyNot: () => S88L10n.t('command-design-genre-score-why-1'),
    gen: () => ({ value: 'waltz-1793' }), run: (c, a) => edit(g => { if (a.value) g.score = String(a.value); else delete g.score; }) },
  { id: 'design.genre.tuning', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: has, whyNot: () => S88L10n.t('command-design-genre-tuning-why-1'),

    get: () => Math.max(0, window.S88D.tuningIndex(draft()?.tuning || null)),
    opts: () => window.S88D.TUNINGS.map(t => ({ label: t.name, tip: t.tip })),
    gen: (c, r) => has() ? { value: rnd(r, window.S88D.TUNINGS.length) } : null,
    run: (c, a) => edit(g => { const t = window.S88D.TUNINGS[a.value | 0]?.t; if (t) g.tuning = clone(t); else delete g.tuning; }) },
  { id: 'design.genre.practice', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: has, whyNot: () => S88L10n.t('command-design-genre-practice-why-1'),

    get: () => Math.max(0, PRACTICES.findIndex(p => p.key === draft()?.practice)), opts: () => PRACTICES,
    gen: (c, r) => has() ? { value: rnd(r, PRACTICES.length) } : null,
    run: (c, a) => edit(g => { const v = PRACTICES[a.value | 0]?.key; if (!v || v === 'AUTO') delete g.practice; else g.practice = v; }) },
  { id: 'design.genre.tradition', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-tradition-why-1'),
    gen: () => ({ value: 'JAZZ' }),
    run: (c, a) => edit(g => { const v = String(a.value).trim().toUpperCase(); if (v) g.tradition = v; else delete g.tradition; }) },
  { id: 'design.genre.name', args: { value: 'str', family: 'str?' }, copyKeys: 'lt', noIcon: 'typed', when: (c, a) => has() && !!String(a.value || '').trim(), whyNot: () => S88L10n.t('command-design-genre-name-why-1'),
    gen: (c, r) => has() ? { value: 'MINE ' + rnd(r, 99) } : null,
    run: (c, a) => edit(g => { g.name = String(a.value).toUpperCase().trim().slice(0, 24); const f = String(a.family || '').toUpperCase().trim().slice(0, 24); g.family = f || g.name; g.parent = f || null; }) },
  { id: 'design.genre.feel', args: { swing: 'int', on: 'int' }, copyKeys: 'lt', noIcon: 'typed', when: (c, a) => has() && (a.on === undefined || a.on === 8 || a.on === 16), whyNot: () => S88L10n.t('command-design-genre-feel-why-1'),
    gen: (c, r) => has() ? { swing: 50 + rnd(r, 20), on: rnd(r, 2) ? 8 : 16 } : null,
    run: (c, a) => edit(g => { g.feel = { swing: clamp(a.swing | 0, 50, 75), div: a.on === 8 ? 8 : 16 }; }) },
  { id: 'design.genre.idiom', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: (c, a) => has() && (a.value === undefined || isFactory(String(a.value))), whyNot: () => S88L10n.t('command-design-genre-idiom-why-1'),
    gen: () => has() ? { value: 'HOUSE' } : null,
    run: (c, a) => edit(g => { const f = /** @type {Record<string, any>} */ (factory(String(a.value))), G = /** @type {Record<string, any>} */ (g); for (const k of IDIOM) if (f[k] === undefined) delete G[k]; else G[k] = clone(f[k]); G.as = f.name; }) },
  { id: 'design.genre.field', args: { path: 'str', value: 'any' }, copyKeys: 'l', noIcon: 'typed', when: (c, a) => has() && !!window.S88GenreSpl && (a.path === undefined || !!window.S88GenreSpl.FIELD(String(a.path))), whyNot: () => S88L10n.t('command-design-genre-field-why-1'),
    tip: (c, a) => (a.path && window.S88GenreSpl?.FIELD(String(a.path)) || { about: S88L10n.t('ui-design-genre-any-field-a-genre-s-script-about') }).about,
    gen: (c, r) => has() ? [{ path: 'lead.chop', value: 'often' }, { path: 'bass.loop', value: 6 }, { path: 'chords.opens', value: 8 }, { path: 'lead.mute', value: true }][rnd(r, 4)] : null,
    run: (c, a) => { const [made, wrong] = withField(/** @type {BandGenre} */ (draft()), String(a.path), a.value ?? null); if (!made) { Host.say(wrong); return; }
      edit(g => { const G = /** @type {Record<string, any>} */ (g), M = /** @type {Record<string, any>} */ (made); Object.assign(G, M); for (const k of FIELD_KEYS.concat(IDIOM)) if (!(k in M)) delete G[k]; }); } },
  { id: 'design.genre.drums', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-drums-why-1'),

    gen: (c, r) => has() ? { value: ['Kx...x...x...x... S....x.......x...', 'Kx.....x...x..... S....x.......x... Hx.x.x.x.x.x.x.x.', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g); g.drums = {}; for (const m of String(a.value).matchAll(/([KSCHOTRB])\s*([.xX]+)/g)) { const s = fit(m[2], n); if (/[xX]/.test(s)) g.drums[m[1]] = s; } }) },
  { id: 'design.genre.lane', args: { lane: 'str', value: 'str' }, label: (c, a) => a.lane === undefined ? S88L10n.t('command-design-genre-lane-label') : S88L10n.t('command-design-genre-lane-label-2', { value: String((LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE')) }), noIcon: 'typed',
    when: (c, a) => has() && String(a.lane).length === 1 && LANES.includes(String(a.lane)) && /^[.xX]*$/.test(String(a.value)),
    copyKeys: 't', gen: (c, r) => has() ? { lane: LANES[rnd(r, 8)], value: ['x...x...x...x...', '..x...x...x...x.', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { const l = String(a.lane), s = fit(String(a.value), stepsOf(g)); if (/[xX]/.test(s)) g.drums[l] = s; else delete g.drums[l]; }) },
  { id: 'design.genre.chords', args: { c: 'int', value: 'str', name: 'str?' }, label: (c, a) => S88L10n.t('command-design-genre-chords-label', { value: String(a.c === undefined ? S88L10n.t('ui-design-genre-a-section-s-label') : SECTIONS[a.c | 0] || S88L10n.t('ui-design-genre-a-label')) }), noIcon: 'typed',
    when: (c, a) => { const d = degreesOf(String(a.value)); return has() && a.c >= 0 && a.c < 3 && !!d && d.length >= 1 && d.length <= 16; },
    tip: (c, a) => S88L10n.t('command-design-genre-chords-tip', { value: String(a.c === undefined ? S88L10n.t('ui-design-genre-a-section-tip') : S88L10n.t('ui-design-genre-the-value-tip', { value: String((SECTIONS[a.c | 0] || 'section').toLowerCase()) })) }),
    gen: (c, r) => has() ? { c: rnd(r, 3), value: ['I VI IV V', 'II V I I', 'I I IV IV I I V V'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { g.cycles[a.c | 0] = /** @type {number[]} */ (degreesOf(String(a.value))); g.cycleNames = [0, 1, 2].map(i => i === (a.c | 0) ? (a.name ? String(a.name).toUpperCase() : null) : (g.cycleNames || [])[i] || null); }) },
  { id: 'design.genre.member', args: { m: 'int', sound: 'str?', who: 'str?', look: 'str?', trim: 'int?', tone: 'int?' }, label: (c, a) => a.m === undefined ? S88L10n.t('command-design-genre-member-label') : [S88L10n.t('command-design-genre-member-label-2'), S88L10n.t('command-design-genre-member-label-3'), S88L10n.t('command-design-genre-member-label-4'), S88L10n.t('command-design-genre-member-label-5')][a.m | 0] || S88L10n.t('command-design-genre-member-label'), noIcon: 'typed',
    when: (c, a) => {
      const sound = String(a.sound || '');
      if (!has() || a.m < 0 || a.m >= 4 || (a.who !== undefined && a.m < 1) || (a.look !== undefined && a.m < 2)) return false;
      if (sound.startsWith('PATCH:')) return a.m > 0 && !!window.S88Library.named(band().presets().patches, sound.slice(6));
      return a.sound === undefined || /^[A-Z0-9]+:\S/.test(sound);
    },
    copyKeys: 't',
    gen: (c, r) => has() ? { m: rnd(r, 4), trim: rnd(r, 12) - 6, tone: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const m = a.m | 0, four = (/** @type {number[] | undefined} */ l) => [0, 1, 2, 3].map(i => (l || [])[i] | 0);
      if (a.sound !== undefined) { g.sounds = g.sounds.slice(); g.sounds[m] = String(a.sound); }
      if (a.who !== undefined) { g.who = (g.who || []).slice(); g.who[m - 1] = String(a.who).toUpperCase(); }
      if (a.look !== undefined) { g.look = (g.look || []).slice(); g.look[m - 2] = String(a.look).toUpperCase(); }
      if (a.trim !== undefined) { g.trim = four(g.trim); g.trim[m] = clamp(a.trim | 0, -60, 60); }
      if (a.tone !== undefined) { g.tone = four(g.tone); g.tone[m] = clamp(a.tone | 0, 0, 3); } }) },
  { id: 'design.genre.motion', args: { m: 'int', type: 'str', low: 'int', high: 'int' }, copyKeys: 'lt', noIcon: 'typed',
    when: (c, a) => has() && a.m >= 0 && a.m < 4 && a.low >= 0 && a.low <= 100 && a.high >= 0 && a.high <= 100 &&
      a.type !== 'USER' && band().hasInsert(String(a.type)),
    whyNot: () => S88L10n.t('command-design-genre-motion-why-1'),

    gen: () => ({ m: 2, type: 'BBD', low: 8, high: 24 }),
    run: (c, a) => edit(g => {
      const motion = (g.motion || []).filter(x => x.m !== a.m);
      if (a.type !== 'OFF') motion.push({ m: a.m, type: String(a.type), low: a.low, high: a.high });
      if (motion.length) g.motion = motion; else delete g.motion;
    }) },
  { id: 'design.genre.colour', args: { m: 'int', insert: 'str', amount: 'int', mix: 'int', chorus: 'int', delay: 'int', reverb: 'int', lfo: 'str', depth: 'int', sync: 'str', pan: 'int' },
    label: (c, a) => S88L10n.t('command-design-genre-colour-label', { value: String(a.m === undefined ? S88L10n.t('ui-design-genre-a-member-s-label') : [S88L10n.t('ui-design-genre-the-drums-label'), S88L10n.t('ui-design-genre-the-bass-s-label'), S88L10n.t('ui-design-genre-the-keys-label'), S88L10n.t('ui-design-genre-the-lead-s-label')][a.m | 0] || S88L10n.t('ui-design-genre-a-member-s-label')) }), noIcon: 'typed',
    when: (c, a) => has() && a.m >= 0 && a.m < 4 && COL_INSERTS.includes(String(a.insert)) && COL_LFOS.includes(String(a.lfo)) && COL_SYNCS.includes(String(a.sync)),
    copyKeys: 't',
    gen: (c, r) => has() ? { m: rnd(r, 4), insert: COL_INSERTS[rnd(r, COL_INSERTS.length)], amount: rnd(r, 90), mix: 100, chorus: rnd(r, 40), delay: rnd(r, 40), reverb: rnd(r, 60), lfo: COL_LFOS[rnd(r, COL_LFOS.length)], depth: rnd(r, 30), sync: 'FREE', pan: rnd(r, 30) - 15 } : null,
    run: (c, a) => edit(g => { const rows = [0, 1, 2, 3].map(i => (g.colour || [])[i] || /** @type {BandColour} */ (COL_NONE.slice()));
      rows[a.m | 0] = /** @type {BandColour} */ ([String(a.insert), clamp(a.amount | 0, 0, 100), clamp(a.mix | 0, 0, 100), clamp(a.chorus | 0, 0, 127), clamp(a.delay | 0, 0, 127), clamp(a.reverb | 0, 0, 127), String(a.lfo), clamp(a.depth | 0, 0, 100), String(a.sync), clamp(a.pan | 0, -64, 64)]); g.colour = rows; }) },
  { id: 'design.genre.rule', args: { f: 'str', value: 'int' }, label: (c, a) => (/** @type {Record<string, { label: string }>} */ (RULES)[String(a.f)] || { label: S88L10n.t('ui-design-genre-a-rule-of-the-band-label') }).label, noIcon: 'a number', when: (c, a) => has() && String(a.f) in RULES,
    tip: (c, a) => (/** @type {Record<string, { tip: string }>} */ (RULES)[String(a.f)] || { tip: S88L10n.t('ui-design-genre-a-rule-the-band-plays-by-tip') }).tip,
    get: (c, a) => { const g = /** @type {Record<string, any> | null} */ (draft()); return g ? g[String(a.f)] | 0 : 0; },
    gen: (c, r) => has() ? { f: Object.keys(RULES)[rnd(r, 4)], value: rnd(r, 2) } : null,
    run: (c, a) => edit(g => { const q = /** @type {Record<string, { min: number, max: number }>} */ (RULES)[String(a.f)]; /** @type {Record<string, any>} */ (g)[String(a.f)] = clamp(a.value | 0, q.min, q.max); }) },
  { id: 'design.genre.flag', args: { name: 'str', on: 'bool?' }, label: (c, a) => a.name ? String(a.name) : S88L10n.t('command-design-genre-flag-label'), noIcon: 'a switch', when: (c, a) => has() && FLAGS.includes(String(a.name)),
    tip: S88L10n.t('command-design-genre-flag-tip', { value: String(FLAGS.join(' ')) }), get: (c, a) => { const g = draft(); return !!g && (g.flags || []).includes(String(a.name)); },
    gen: (c, r) => has() ? { name: FLAGS[rnd(r, FLAGS.length)] } : null,
    run: (c, a) => edit(g => { const n = String(a.name), had = (g.flags || []).includes(n), on = a.on === undefined ? !had : !!a.on; if (on !== had) g.flags = on ? (g.flags || []).concat([n]) : g.flags.filter(f => f !== n); }) },
  { id: 'design.genre.origin', args: { year: 'int', place: 'str?', source: 'str?' }, copyKeys: 'l', noIcon: 'typed', when: (c, a) => has() && (a.source === undefined || YEAR_SOURCES.includes(String(a.source))),
    tip: S88L10n.t('command-design-genre-origin-tip', { value: String(YEAR_SOURCES.join(' ')) }), gen: (c, r) => has() ? { year: 1900 + rnd(r, 88) } : null,
    run: (c, a) => edit(g => { g.year = a.year | 0; if (a.place) g.place = String(a.place); else delete g.place; g.yearSource = String(a.source || 'common'); }) },
  { id: 'design.genre.map', args: { x: 'num', y: 'num', placed: 'str?' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-map-why-1'),
    gen: (c, r) => has() ? { x: rnd(r, 100) / 100, y: rnd(r, 100) / 100 } : null,
    run: (c, a) => edit(g => { g.x = clamp(+a.x || 0, 0, 1); g.y = clamp(+a.y || 0, 0, 1); g.placed = String(a.placed || 'map'); }) },
  { id: 'design.genre.kin', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-kin-why-1'),
    gen: (c, r) => has() ? { value: ['HOUSE, TECHNO', 'DUB', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { g.kin = String(a.value).split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 64); }) },
  // ---- the views, the themes and their variations, the song's rules, what it is (section 49)
  { id: 'design.genre.view', args: { value: 'int' }, label: (c, a) => a.value === undefined ? S88L10n.t('command-design-genre-view-label') : VIEWS[a.value | 0] || S88L10n.t('command-design-genre-view-label'), noIcon: 'tabs', when: (c, a) => has() && a.value >= 0 && a.value < VIEWS.length,
    tip: (c, a) => [S88L10n.t('command-design-genre-view-tip'), S88L10n.t('command-design-genre-view-tip-2'), S88L10n.t('command-design-genre-view-tip-3'), S88L10n.t('command-design-genre-view-tip-4'), S88L10n.t('command-design-genre-view-tip-5'), S88L10n.t('command-design-genre-view-tip-6'), S88L10n.t('command-design-genre-view-tip-7')][a.value | 0] || S88L10n.t('command-design-genre-view-tip-8'), get: () => D().gview | 0,
    opts: () => VIEWS.map(v => ({ label: v })), gen: (c, r) => has() ? { value: rnd(r, VIEWS.length) } : null, run: (c, a) => { D().gview = a.value | 0; } },
  { id: 'design.genre.seq', args: { t: 'int', v: 'int' }, label: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) ? seqName(g, a.t | 0, a.v | 0) : S88L10n.t('command-design-genre-seq-label'); }, icon: 'magnifier', when: (c, a) => hasSeq(a.t | 0, a.v | 0),
    tip: (c, a) => a.t === undefined ? S88L10n.t('command-design-genre-seq-tip') : S88L10n.t('command-design-genre-seq-tip-2', { value: String(a.v ? S88L10n.t('ui-design-genre-this-variation-tip') : S88L10n.t('ui-design-genre-the-value-tip', { value: String((SEQS[a.t | 0] || '').toLowerCase()) })) }),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4); return { t, v: rnd(r, varsOf(g, t).length + 1) }; },
    run: (c, a) => { D().gt = a.t | 0; D().gv = a.v | 0; D().gview = 1; } },
  { id: 'design.genre.zoom', args: { value: 'int' }, label: (c, a) => (a.value | 0) < 0 ? S88L10n.t('command-design-genre-zoom-label') : S88L10n.t('command-design-genre-zoom-label-2'), icon: 'magnifier', when: (c, a) => has() && (a.value === 1 ? D().gz < 3 : a.value === -1 && D().gz > 0),
    tip: (c, a) => (a.value | 0) < 0 ? S88L10n.t('command-design-genre-zoom-tip') : S88L10n.t('command-design-genre-zoom-tip-2'), gen: (c, r) => has() ? { value: rnd(r, 2) ? 1 : -1 } : null, run: (c, a) => { D().gz = clamp(D().gz + (a.value | 0), 0, 3); } },
  { id: 'design.genre.cell', args: { t: 'int', v: 'int', step: 'int', value: 'str' }, copyKeys: 'l', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && (a.t | 0) < 3 && hasSeq(a.t | 0, a.v | 0) && a.step >= 0 && a.step < seqText(g, a.t | 0, a.v | 0).length && NOTE_CHARS.has(String(a.value)); },
    tip: (c, a) => a.value === undefined ? S88L10n.t('command-design-genre-cell-tip') : String(a.value) === '.' ? S88L10n.t('command-design-genre-cell-tip-2') : String(a.value) === '-' ? S88L10n.t('command-design-genre-cell-tip-3') : S88L10n.t('command-design-genre-cell-tip-4', { value: String(String(a.value).toUpperCase()) }),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 3), v = rnd(r, varsOf(g, t).length + 1); return { t, v, step: rnd(r, seqText(g, t, v).length), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g => setSeq(g, a.t | 0, a.v | 0, s => s.slice(0, a.step | 0) + String(a.value) + s.slice((a.step | 0) + 1))) },
  // a drum step of the drums (v 0) or of one of their variations: exactly the value given
  { id: 'design.genre.hit', args: { v: 'int', lane: 'str', step: 'int', value: 'str' }, copyKeys: 'l', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && hasSeq(3, a.v | 0) && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(g) && ['.', 'x', 'X'].includes(String(a.value)); },
    whyNot: () => has() ? S88L10n.t('command-design-genre-hit-why-1') : S88L10n.t('command-design-genre-hit-why-2'),
    tip: (c, a) => a.lane === undefined ? S88L10n.t('command-design-genre-hit-tip') : S88L10n.t('command-design-genre-hit-tip-2', { value: String((LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE')), value2: String(((a.step | 0) + 1)) }),
    gen: (c, r) => { const g = draft(); if (!g) return null; return { v: rnd(r, varsOf(g, 3).length + 1), lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(g)), value: ['.', 'x', 'X'][rnd(r, 3)] }; },
    run: (c, a) => edit(g => setSeq(g, 3, a.v | 0, s => { const n = stepsOf(g), l = lanesOf(s), k = String(a.lane), x = [...fit(l[k] || '', n)]; x[a.step | 0] = String(a.value); l[k] = x.join(''); return LANES.split('').filter(q => l[q]).map(q => q + fit(l[q], n)).join(''); })) },
  { id: 'design.genre.var.add', args: { t: 'int', kind: 'str', n: 'int?', w: 'int?', text: 'str?', name: 'str?' }, label: (c, a) => a.kind ? S88L10n.t('command-design-genre-var-add-label', { value: String(String(a.kind)) }) : S88L10n.t('command-design-genre-var-add-label-2'), icon: 'plus',
    when: (c, a) => { const g = draft(); return !!g && a.t >= 0 && a.t < 4 && kindsOf(a.t | 0).includes(String(a.kind)) && varsOf(g, a.t | 0).length < VAR_MAX; }, whyNot: () => S88L10n.t('command-design-genre-var-add-why-1'),
    tip: (c, a) => ({ UP: S88L10n.t('command-design-genre-var-add-tip-2'), SHIFT: S88L10n.t('command-design-genre-var-add-tip-3'), THIN: S88L10n.t('command-design-genre-var-add-tip-4'), ORN: S88L10n.t('command-design-genre-var-add-tip-5'), FILL: S88L10n.t('command-design-genre-var-add-tip-6'), REV: S88L10n.t('command-design-genre-var-add-tip-7'), EDIT: S88L10n.t('command-design-genre-var-add-tip-8') })[String(a.kind)] || S88L10n.t('command-design-genre-var-add-tip'),
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 4), l = kindsOf(t); return { t, kind: l[rnd(r, l.length)] }; },
    run: (c, a) => edit(g => { const t = a.t | 0, k = String(a.kind), q = /** @type {BandVar} */ ({ kind: k });
      if (k === 'EDIT') { q.text = a.text != null ? (t === 3 ? String(a.text).replace(/[^KSCHOTRB.xX]/g, '') : [...String(a.text)].filter(ch => NOTE_CHARS.has(ch)).join('')) : seqText(g, t, D().gt === t ? D().gv : 0); q.name = String(a.name || 'EDIT').toUpperCase().slice(0, 12); }
      else if (k !== 'REV') q.n = clamp(a.n == null ? VAR_N[k][2] : a.n | 0, VAR_N[k][0], VAR_N[k][1]);
      q.w = clamp(a.w == null ? 1 : a.w | 0, 0, 9);
      g.vars = [0, 1, 2, 3].map(i => varsOf(g, i).slice()); g.vars[t].push(q); if (q.text != null) refitVars(g, t);
      D().gt = t; D().gv = g.vars[t].length; }) },
  { id: 'design.genre.var.remove', needs: needVar(false), args: { t: 'int', v: 'int' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0, whyNot: () => S88L10n.t('command-design-genre-var-remove-why-1'),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0; g.vars = [0, 1, 2, 3].map(i => varsOf(g, i).slice()); g.vars[t].splice((a.v | 0) - 1, 1);
      for (const q of secsOf(g)) if ((q.use[t] | 0) >= (a.v | 0) && q.use[t] != null) q.use[t] = q.use[t] === (a.v | 0) ? -1 : q.use[t] - 1;
      if (g.vars.every(l => !l.length)) delete g.vars; if (D().gt === t && D().gv >= (a.v | 0)) D().gv = Math.max(0, D().gv - 1); }) },
  { id: 'design.genre.var.kind', needs: needVar(false), args: { t: 'int', v: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0,
    get: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) && a.v ? Math.max(0, kindsOf(a.t | 0).indexOf(varsOf(g, a.t | 0)[(a.v | 0) - 1].kind)) : 0; },
    opts: (c, a) => kindsOf(a.t | 0).map(k => ({ label: k })), gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, kindsOf(t).length) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0, q = varsOf(g, t)[(a.v | 0) - 1], KS = kindsOf(t), k = KS[clamp(a.value | 0, 0, KS.length - 1)]; if (q.kind === k) return;
      if (k === 'EDIT') { setSeq(g, t, a.v | 0, x => x); return; }
      q.kind = k; delete q.text; delete q.name; if (k === 'REV') delete q.n; else q.n = VAR_N[k][2]; }) },
  { id: 'design.genre.var.n', needs: needVar(true), args: { t: 'int', v: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a number',
    when: (c, a) => { const g = draft(); if (!g || !hasSeq(a.t | 0, a.v | 0) || !a.v) return false; const k = varsOf(g, a.t | 0)[(a.v | 0) - 1].kind; return VAR_N[k][1] > VAR_N[k][0]; },
    get: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) && a.v ? varsOf(g, a.t | 0)[(a.v | 0) - 1].n | 0 : 0; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, 8) - 2 } : null; },
    run: (c, a) => edit(g => { const q = varsOf(g, a.t | 0)[(a.v | 0) - 1], R = VAR_N[q.kind]; q.n = clamp(a.value | 0, R[0], R[1]); }) },
  { id: 'design.genre.var.w', needs: needVar(false), args: { t: 'int', v: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0,
    get: (c, a) => { const g = draft(); if (!g || !hasSeq(a.t | 0, a.v | 0) || !a.v) return 0; const q = varsOf(g, a.t | 0)[(a.v | 0) - 1]; return q.w == null ? 1 : q.w; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, 10) } : null; },
    run: (c, a) => edit(g => { varsOf(g, a.t | 0)[(a.v | 0) - 1].w = clamp(a.value | 0, 0, 9); }) },
  { id: 'design.genre.vary', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: has, whyNot: () => S88L10n.t('command-design-genre-vary-why-1'),
    get: () => { const g = draft(); return g && g.vary != null ? g.vary : 50; }, gen: (c, r) => has() ? { value: rnd(r, 101) } : null, run: (c, a) => edit(g => { g.vary = clamp(a.value | 0, 0, 100); }) },
  { id: 'design.genre.sec.add', args: { role: 'str?', bars: 'int?', reps: 'int?', keep: 'int?', bass: 'int?', keys: 'int?', lead: 'int?', drums: 'int?' }, copyKeys: 'lt', icon: 'plus',
    when: (c, a) => { const g = draft(); return !!g && secsOf(g).length < SEC_MAX && (a.role === undefined || ROLES.includes(String(a.role).toUpperCase())); }, whyNot: () => S88L10n.t('command-design-genre-sec-add-why-1'),
    gen: (c, r) => has() ? { role: ROLES[rnd(r, ROLES.length)] } : null,
    run: (c, a) => edit(g => { const sec = secsOf(g), prev = sec[sec.length - 1];
      g.sections = sec.concat([{ role: a.role ? String(a.role).toUpperCase() : prev ? prev.role : 'VERSE', bars: clamp(a.bars == null ? 0 : a.bars | 0, 0, 64), reps: clamp(a.reps == null ? 1 : a.reps | 0, 1, 8), keep: clamp(a.keep == null ? 100 : a.keep | 0, 0, 100),
        use: [a.bass, a.keys, a.lead, a.drums].map(u => clamp(u == null ? -1 : u | 0, -1, VAR_MAX)) }]); }) },
  { id: 'design.genre.sec.fill', args: {}, copyKeys: 'l', icon: 'scene', when: has, whyNot: () => S88L10n.t('command-design-genre-sec-fill-why-1'), tip: () => S88L10n.t('command-design-genre-sec-fill-tip', { value: String(((draft() || { plan: 'SONG' }).plan)) }),
    gen: () => ({}), run: () => edit(g => { g.sections = formSecs(g); D().gsec = 0; }) },
  { id: 'design.genre.sec.clear', args: {}, copyKeys: 'l', icon: 'trash', when: () => { const g = draft(); return !!g && secsOf(g).length > 0; }, whyNot: () => S88L10n.t('command-design-genre-sec-clear-why-1'), tip: () => S88L10n.t('command-design-genre-sec-clear-tip', { value: String(((draft() || { plan: 'SONG' }).plan)) }),
    gen: () => ({}), run: () => edit(g => { delete g.sections; D().gsec = 0; }) },
  { id: 'design.genre.sec.remove', needs: needSecs(1), args: { i: 'int' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; },
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; },
    run: (c, a) => edit(g => { g.sections = secsOf(g).filter((_, i) => i !== (a.i | 0)); if (!g.sections.length) delete g.sections; }) },
  { id: 'design.genre.sec.move', needs: needSecs(2), args: { i: 'int', by: 'int' }, label: (c, a) => (a.by | 0) < 0 ? S88L10n.t('command-design-genre-sec-move-label') : S88L10n.t('command-design-genre-sec-move-label-2'), icon: 'up',
    when: (c, a) => { const g = draft(), n = g ? secsOf(g).length : 0, j = (a.i | 0) + (a.by | 0); return !!g && a.i >= 0 && a.i < n && (a.by === 1 || a.by === -1) && j >= 0 && j < n; },
    tip: (c, a) => (a.by | 0) < 0 ? S88L10n.t('command-design-genre-sec-move-tip') : S88L10n.t('command-design-genre-sec-move-tip-2'), gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n > 1 ? { i: 1 + rnd(r, n - 1), by: -1 } : null; },
    run: (c, a) => edit(g => { const l = secsOf(g).slice(), i = a.i | 0, j = i + (a.by | 0); [l[i], l[j]] = [l[j], l[i]]; g.sections = l; }) },
  { id: 'design.genre.sec.role', args: { i: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; },
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, ROLES.indexOf(q.role)) : 0; }, opts: () => ROLES.map(r => ({ label: r })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, ROLES.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].role = ROLES[clamp(a.value | 0, 0, ROLES.length - 1)]; }) },
  { id: 'design.genre.sec.bars', args: { i: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; },
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_BARS.indexOf(q.bars)) : 0; }, opts: () => SEC_BARS.map(b => ({ label: b ? String(b) : S88L10n.t('ui-design-genre-full-label') })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_BARS.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].bars = SEC_BARS[clamp(a.value | 0, 0, SEC_BARS.length - 1)]; }) },
  { id: 'design.genre.sec.reps', args: { i: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; },
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_REPS.indexOf(q.reps)) : 0; }, opts: () => SEC_REPS.map(n => ({ label: S88L10n.t('ui-design-genre-x-n-label', { n: String(n) }) })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_REPS.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].reps = SEC_REPS[clamp(a.value | 0, 0, SEC_REPS.length - 1)]; }) },
  { id: 'design.genre.sec.keep', needs: needSecs(1), args: { i: 'int', value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; },
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_KEEP.indexOf(q.keep)) : 0; }, opts: () => SEC_KEEP.map(n => ({ label: n + '%' })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_KEEP.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].keep = SEC_KEEP[clamp(a.value | 0, 0, SEC_KEEP.length - 1)]; }) },
  // (what a theme plays in a section: 0 ANY, 1 THE THEME, k + 1 its variation k)
  { id: 'design.genre.sec.use', args: { i: 'int', t: 'int', value: 'int' }, label: (c, a) => a.t === undefined ? S88L10n.t('command-design-genre-sec-use-label') : SEQS[a.t | 0] || S88L10n.t('command-design-genre-sec-use-label'), noIcon: 'a choice',
    when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length && a.t >= 0 && a.t < 4; }, copyKeys: 't',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? clamp((q.use[a.t | 0] == null ? -1 : q.use[a.t | 0] | 0) + 1, 0, varsOf(/** @type {BandGenre} */ (g), a.t | 0).length + 1) : 0; },
    opts: (c, a) => { const g = draft(); return ['ANY', 'THEME'].concat(g ? varsOf(g, a.t | 0).map((_, k) => seqName(g, a.t | 0, k + 1)) : []).map(l => ({ label: l })); },
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), t: rnd(r, 4), value: rnd(r, 2) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0, u = secsOf(g)[a.i | 0].use; while (u.length < 4) u.push(-1); u[t] = clamp((a.value | 0) - 1, -1, varsOf(g, t).length); }) },
  // ---- the rules a song keeps (RULES): variations each bar or so, its length, the sections it must have, none twice
  // running, the energy curve, the key change
  { id: 'design.genre.each', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: has, whyNot: () => S88L10n.t('command-design-genre-each-why-1'),
    get: () => { const g = draft(); return g ? Math.max(0, EACH.indexOf(g.each | 0)) : 0; }, opts: () => EACH_NAMES.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, EACH.length) } : null, run: (c, a) => edit(g => { const v = EACH[clamp(a.value | 0, 0, EACH.length - 1)]; if (v) g.each = v; else delete g.each; }) },
  { id: 'design.genre.span', args: { f: 'str', value: 'int' }, label: (c, a) => a.f === 'hi' ? S88L10n.t('command-design-genre-span-label') : S88L10n.t('command-design-genre-span-label-2'), noIcon: 'a number', when: (c, a) => has() && (a.f === 'lo' || a.f === 'hi'),
    tip: (c, a) => a.f === 'hi' ? S88L10n.t('command-design-genre-span-tip') : S88L10n.t('command-design-genre-span-tip-2'), get: (c, a) => { const g = draft(); return g ? (a.f === 'hi' ? g.barsHi : g.barsLo) | 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'lo' : 'hi', value: rnd(r, 3) * 40 } : null,
    run: (c, a) => edit(g => { const k = a.f === 'hi' ? 'barsHi' : 'barsLo', v = clamp(a.value | 0, 0, 512); if (v) g[k] = v; else delete g[k];
      if (g.barsLo && g.barsHi && g.barsHi < g.barsLo) { if (k === 'barsHi') g.barsLo = g.barsHi; else g.barsHi = g.barsLo; } }) },
  { id: 'design.genre.must', args: { role: 'str', on: 'bool?' }, label: (c, a) => a.role ? String(a.role) : S88L10n.t('command-design-genre-must-label'), noIcon: 'a switch', when: (c, a) => has() && ROLES.includes(String(a.role)),
    tip: (c, a) => S88L10n.t('command-design-genre-must-tip', { value: String(a.role ? S88L10n.t('ui-design-genre-a-value-tip', { value: String(String(a.role).toLowerCase()) }) : S88L10n.t('ui-design-genre-this-section-tip')) }), get: (c, a) => { const g = draft(); return !!g && (g.must || []).includes(String(a.role)); },
    gen: (c, r) => has() ? { role: ROLES[rnd(r, ROLES.length)] } : null,
    run: (c, a) => edit(g => { const n = String(a.role), had = (g.must || []).includes(n), on = a.on === undefined ? !had : !!a.on; if (on === had) return; g.must = on ? (g.must || []).concat([n]) : (g.must || []).filter(x => x !== n); if (!g.must.length) delete g.must; }) },
  { id: 'design.genre.norep', args: { on: 'bool?' }, copyKeys: 'lt', noIcon: 'a switch', when: has, whyNot: () => S88L10n.t('command-design-genre-norep-why-1'),
    get: () => { const g = draft(); return !!g && !!g.norep; }, gen: () => has() ? {} : null,
    run: (c, a) => edit(g => { const on = a.on === undefined ? !g.norep : !!a.on; if (on) g.norep = 1; else delete g.norep; }) },
  { id: 'design.genre.curve', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: has, whyNot: () => S88L10n.t('command-design-genre-curve-why-1'),
    get: () => { const g = draft(); return g ? Math.max(0, CURVES.indexOf(String(g.curve || 'AUTO'))) : 0; }, opts: () => CURVES.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, CURVES.length) } : null, run: (c, a) => edit(g => { const v = CURVES[clamp(a.value | 0, 0, CURVES.length - 1)]; if (v === 'AUTO') delete g.curve; else g.curve = v; }) },
  { id: 'design.genre.dial', args: { name: 'str', value: 'int' }, copyKeys: 'l', noIcon: 'a number', when: (c, a) => has() && !!dialOf(a.name), whyNot: () => has() ? S88L10n.t('command-design-genre-dial-why-1') : S88L10n.t('command-design-genre-dial-why-2'),
    tip: (c, a) => (dialOf(a.name) || { about: S88L10n.t('ui-design-genre-a-habit-of-the-players-from-about') }).about,
    get: (c, a) => { const g = /** @type {any} */ (draft()), d = dialOf(a.name); return g && d ? (g.dials || {})[d.name] ?? d.rest : 0; },
    gen: (c, r) => { const l = Object.keys(/** @type {any} */ (window).S88GenreDials?.DIALS || {}); return has() && l.length ? { name: l[rnd(r, l.length)], value: rnd(r, 101) } : null; },
    run: (c, a) => edit(g => { const G = /** @type {any} */ (g), d = dialOf(a.name), v = clamp(a.value | 0, 0, 100); G.dials = Object.assign({}, G.dials); if (v === d.rest) delete G.dials[d.name]; else G.dials[d.name] = v; }, 'dial ' + a.name) },
  { id: 'design.genre.lift', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: has, whyNot: () => S88L10n.t('command-design-genre-lift-why-1'),
    get: () => { const g = draft(), l = g ? g.lift | 0 : 0; return l < 0 ? 1 : l > 0 ? l + 1 : 0; }, opts: () => LIFTS.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, LIFTS.length) } : null, run: (c, a) => edit(g => { const v = clamp(a.value | 0, 0, LIFTS.length - 1); if (!v) delete g.lift; else g.lift = v === 1 ? -1 : v - 1; }) },
  // ---- CODE: the rules as SPL (A.genreRules)
  { id: 'design.genre.code', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-code-why-1'),
    get: () => (draft() || { code: '' }).code || '', gen: (c, r) => has() ? { value: ['', CODE_EXAMPLE][rnd(r, 2)] } : null,
    run: (c, a) => edit(g => { const v = String(a.value || '').slice(0, 8000); if (v.trim()) g.code = v; else delete g.code; }) },
  { id: 'design.genre.codeExample', args: { river: 'bool?' }, copyKeys: 'lt', icon: 'shText', when: has, whyNot: () => S88L10n.t('command-design-genre-code-example-why-1'),
    gen: () => has() ? {} : null, run: (c, a) => {
      if (!a.river) return edit(g => { g.code = CODE_EXAMPLE; });
      const current = draft(), before = current?.code;
      return L.fetchText('spl/libraries/river-form.spl').then(src => {
        if (!src) { Host.say(S88L10n.t('ui-design-genre-could-not-open-the-river-form-notice')); return; }
        if (current === draft() && current?.code === before) edit(g => { g.code = src; });
      });
    } },
  { id: 'design.genre.rows', args: { by: 'int' }, label: (c, a) => (a.by | 0) < 0 ? S88L10n.t('command-design-genre-rows-label') : S88L10n.t('command-design-genre-rows-label-2'), icon: (c, a) => (a.by | 0) < 0 ? 'up' : 'down', when: (c, a) => has() && (a.by === -1 ? D().grow > 0 : a.by === 1 && D().grow < ROWS.length - 7),
    tip: (c, a) => (a.by | 0) < 0 ? S88L10n.t('command-design-genre-rows-tip') : S88L10n.t('command-design-genre-rows-tip-2'), gen: (c, r) => has() ? { by: rnd(r, 2) ? 1 : -1 } : null, run: (c, a) => { D().grow = clamp((D().grow | 0) + (a.by | 0), 0, ROWS.length - 7); } },
  // ---- one sequence heard on its own, once, on its member's track (the song's, else the selected one)
  { id: 'design.genre.listen', args: { t: 'int', v: 'int' }, copyKeys: 'l', icon: 'speaker', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && !!A.hearPattern, whyNot: () => S88L10n.t('command-design-genre-listen-why-1'),
    tip: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) ? S88L10n.t('command-design-genre-listen-tip', { value: String(seqName(g, a.t | 0, a.v | 0)) }) : S88L10n.t('command-design-genre-listen-tip-2'); },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4); return { t, v: rnd(r, varsOf(g, t).length + 1) }; },
    run: (c, a) => { const g = /** @type {BandGenre} */ (draft()), t = a.t | 0, b = /** @type {any} */ (band()), text = seqText(g, t, a.v | 0), M = window.S88;
      const p = t === 3 ? b.drumPattern(lanesOf(text), 'DRUMS', stepsOf(g)) : b.themePattern(text, t + 1, g.key | 0, (b.MODES || {})[g.subj] || (b.MODES || {})[g.mode] || null, SEQS[t], stepsOf(g));
      const tracks = M.song.tracks, mem = ((M.song.band || {}).members || [])[t === 3 ? 0 : t + 1];
      let tr = mem != null && mem >= 0 && tracks[mem] ? mem : tracks.findIndex(x => t === 3 ? x.mode === 3 : x.name === SEQS[t] && x.mode !== 3);
      if (tr < 0) tr = U.track; A.hearPattern(tr, { len: p.len, notes: p.notes }); } },
  { id: 'design.genre.seed', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: has, whyNot: () => S88L10n.t('command-design-genre-seed-why-1'),
    get: () => D().gseed, gen: (c, r) => has() ? { value: 1 + rnd(r, 9999) } : null, run: (c, a) => { D().gseed = clamp(a.value | 0, 1, 9999); } },
  { id: 'design.genre.reseed', args: {}, copyKeys: 'lt', icon: 'dice', when: has, whyNot: () => S88L10n.t('command-design-genre-reseed-why-1'),
    gen: () => ({}), run: () => { D().gseed = D().gseed % 9999 + 1; return C.exec('design.genre.hear'); } },
  { id: 'design.genre.notes', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-notes-why-1'), get: () => (draft() || { notes: '' }).notes || '',
    gen: (c, r) => has() ? { value: ['', 'LATE NIGHTS'][rnd(r, 2)] } : null, run: (c, a) => edit(g => { const v = String(a.value || '').trim().slice(0, 400); if (v) g.notes = v; else delete g.notes; }) },
  { id: 'design.genre.tags', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-tags-why-1'), get: () => ((draft() || { tags: [] }).tags || []).join(', '),
    gen: (c, r) => has() ? { value: ['', 'DARK, SLOW'][rnd(r, 2)] } : null,
    run: (c, a) => edit(g => { const l = String(a.value || '').split(',').map(x => x.trim().toUpperCase().slice(0, 24)).filter(Boolean).slice(0, 12); if (l.length) g.tags = l; else delete g.tags; }) },
  { id: 'design.genre.year', args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a number', when: has, whyNot: () => S88L10n.t('command-design-genre-year-why-1'), get: () => (draft() || { year: 0 }).year | 0,
    gen: (c, r) => has() ? { value: 1900 + rnd(r, 120) } : null, run: (c, a) => edit(g => { g.year = clamp(a.value | 0, -3000, 3000); }) },
  { id: 'design.genre.place', args: { value: 'str' }, copyKeys: 'lt', noIcon: 'typed', when: has, whyNot: () => S88L10n.t('command-design-genre-place-why-1'), get: () => (draft() || { place: '' }).place || '',
    gen: (c, r) => has() ? { value: ['', 'A PORT CITY'][rnd(r, 2)] } : null, run: (c, a) => edit(g => { const v = String(a.value || '').trim().toUpperCase().slice(0, 32); if (v) g.place = v; else delete g.place; }) },
  { id: 'design.genre.range', args: { f: 'str', value: 'int' }, label: (c, a) => a.f === 'hi' ? S88L10n.t('command-design-genre-range-label') : S88L10n.t('command-design-genre-range-label-2'), noIcon: 'a number', when: (c, a) => has() && (a.f === 'lo' || a.f === 'hi'),
    copyKeys: 't', get: (c, a) => { const g = draft(); return g ? (a.f === 'hi' ? g.bpmHi : g.bpmLo) | 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'lo' : 'hi', value: 80 + rnd(r, 80) } : null,
    run: (c, a) => edit(g => { const k = a.f === 'hi' ? 'bpmHi' : 'bpmLo', v = a.value | 0; if (!v) { delete g.bpmLo; delete g.bpmHi; return; } g[k] = clamp(v, 40, 240); if (!g.bpmLo) g.bpmLo = g.bpm; if (!g.bpmHi) g.bpmHi = g.bpm; if (g.bpmHi < g.bpmLo) { if (k === 'bpmHi') g.bpmLo = g.bpmHi; else g.bpmHi = g.bpmLo; } }) },
  { id: 'design.genre.script', args: {}, copyKeys: 'lst', icon: 'shText', when: has, whyNot: () => S88L10n.t('command-design-genre-script-why-1'),
    gen: () => ({}),
    run: () => scriptShown().then(text => { U.spl.src = text.slice(0, 20000); U.spl.err = ''; const k = (A.DESIGN_TOOLS || []).findIndex(t => t.name === 'SCRIPT'); if (k >= 0) return C.exec('design.tool', { value: k }); return null; }) },
  { id: 'design.genre.save', args: {}, copyKeys: 'lt', icon: 'save', when: has, whyNot: () => S88L10n.t('command-design-genre-save-why-1'),
    prompt: { title: S88L10n.t('ui-design-genre-save-a-genre-title'), text: S88L10n.t('ui-design-genre-its-name-text'), value: () => { const n = (draft() || { name: '' }).name || 'GENRE'; return (isFactory(n) ? mine(n) : n).slice(0, 24); }, max: 24 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a) => { const g = /** @type {BandGenre} */ (draft()), name = String(a.value || '').toUpperCase().trim().slice(0, 24);
      if (!name) return; if (isFactory(name)) { Host.say(S88L10n.t('ui-design-genre-name-is-taken-notice', { name: String(name) })); return; }
      g.name = name; g.own = 1; D().gsel = name; D().gdirty = 0;
      return L.saveUser('genres', name, g).then(() => { sync(null); Host.say(S88L10n.t('ui-design-genre-saved-name-notice', { name: String(name) })); return null; }); } },
  { id: 'design.genre.remove', args: { name: 'str' }, copyKeys: 'l', icon: 'trash', when: (c, a) => isOwn(String(a.name)), whyNot: () => S88L10n.t('command-design-genre-remove-why-1'),
    tip: (c, a) => S88L10n.t('command-design-genre-remove-tip', { value: String((a.name || S88L10n.t('ui-design-genre-the-genre-tip'))) }), gen: () => { const o = own(); return o.length ? { name: o[0].name } : null; },
    confirm: { title: (c, a) => S88L10n.t('ui-design-genre-delete-name-title', { name: String(a.name) }), text: (c, a) => S88L10n.t('ui-design-genre-delete-name-text', { name: String(a.name) }), ok: S88L10n.t('ui-design-genre-delete-ok') },
    run: (c, a) => L.api('deletePreset', 'genres', String(a.name)).then(() => L.refreshUser('genres')).then(() => { sync(null); Host.say(S88L10n.t('ui-design-genre-deleted-name-notice', { name: String(a.name) })); if (D().gsel === a.name) D().gsel = ''; return null; }) },
]);

// ======================================================================= HEAR: the draft auditioned, the song kept
// HEAR builds a song from the draft at the seed (or the selected section alone, looped) and plays it in place of
// yours, as one undo step. STOP, Escape, HEAR's own STOP, the end of the sketch or leaving the page takes that step
// back: your song as it was (deep-equal), its redo list, the track, the section and the place. MAKE THE SONG is
// the one that keeps it: a new song of the genre, behind REPLACE as every new song is.
const Doc = window.S88Doc, M = window.S88;
/** @type {{ entry: any, future: any[], song: any, track: number, pad: number, sel: any, at: number, bar: number, where: string, i: number | null, ran: boolean, still?: number } | null} */
let HEARD = null;
let hearGen = 0, hearEnding = false;
const whereHear = () => U.page + ':' + (U.design.tool | 0);
/** the song as it was before HEAR: the audition's undo step taken back, and only that */
const hearEnd = () => {
  const h = HEARD; if (!h || hearEnding) return false;
  HEARD = null; hearEnding = true;
  try {
    if (A.chart && A.chart().state !== 'STOPPED') A.transport('STOP');
    const k = Doc.history.indexOf(h.entry);
    if (k >= 0) while (Doc.history.length > k) Doc.undo();
    else if (!Doc.future.includes(h.entry)) Doc.load(h.song);
    Doc.future.splice(0, Doc.future.length, ...h.future);
    const n = M.song.tracks.length; U.track = Math.min(h.track, n - 1); U.pad = h.pad; U.roll.sel = h.sel; U.arrange.at = h.at;
    if (M.flush) M.flush(); if (M.locate) M.locate({ bar: h.bar });
  } finally { hearEnding = false; }
  return true;
};
/** a built song in place of yours, played (looped: its sections again and again, 256 bars at most) @param {any} song @param {string} label @param {number | null} i */
const hearStart = (song, label, i) => {
  hearEnd();
  if (i != null) { const one = song.sections || [], bars = one.reduce((n, x) => n + (x.bars | 0) * Math.max(1, x.repeat | 0), 0) || 1;
    song.sections = []; for (let k = Math.max(1, Math.floor(256 / bars)); k > 0; --k) song.sections.push(...clone(one)); }
  const T = /** @type {any} */ (M.transport) || {}, was = { future: Doc.future.slice(), song: M.song, track: U.track, pad: U.pad | 0, sel: U.roll.sel, at: U.arrange.at | 0, bar: Math.floor((T.posSteps || 0) / 16) };
  hearEnding = true;
  try { if (A.chart().state !== 'STOPPED') A.transport('STOP'); } finally { hearEnding = false; }
  if (!Doc.load(song, { undoable: true, label })) { Host.say(S88L10n.t('ui-design-genre-could-not-play-it-notice')); return false; }
  HEARD = Object.assign(was, { entry: Doc.history[Doc.history.length - 1], where: whereHear(), i, ran: false });
  U.track = Math.min(U.track, M.song.tracks.length - 1); A.selectPad(0); U.roll.sel = []; U.arrange.at = 0;
  if (M.flush) M.flush(); if (M.locate) M.locate({ bar: 0 }); A.transport('PLAY');
  return true;
};
/** the song HEAR would make: the whole sketch, or section i alone; the band told of the draft again after @param {number | null} i @returns {Promise<any>} */
const sketchSong = i => {
  const g = /** @type {BandGenre} */ (draft()); if (isFactory(g.name)) g.name = mine(g.name);
  const one = clone(g); if (i != null) one.sections = [Object.assign(clone(secsOf(g)[i]), { keep: 100, reps: 1 })];
  sync(one);
  const back = () => sync(clone(/** @type {BandGenre} */ (draft())));
  return A.bandMake(g.name, D().gseed, true).then((/** @type {any} */ s) => { back(); return s; }, (/** @type {any} */ e) => { back(); throw e; });
};
A.designGenreHearing = () => HEARD ? { i: HEARD.i } : null;
// (STOP, Escape and the transport's all-off end it; anything auditioning counts it; each frame, the end of the
// sketch or another page ends it)
A.auditions.push({ stop: hearEnd, on: () => !!HEARD, watch() { const h = HEARD; if (!h) return;
    if (!Doc.history.includes(h.entry)) { HEARD = null; const k = Doc.future.indexOf(h.entry); if (k >= 0) Doc.future.splice(k, 1); return; }
    // (the end of the sketch: stopped for a few frames running, since the engine may say STOPPED once as it starts)
    const playing = A.chart().state !== 'STOPPED'; if (playing) { h.ran = true; h.still = 0; } else if (h.ran) h.still = (h.still | 0) + 1;
    if (whereHear() !== h.where || (h.still | 0) > 8) hearEnd(); } });

// ======================================================================= NEW GENRE FROM THIS SONG
// The open song read as a sketch: its arrangement's sections (a built song's units, VERSE 1/1 VERSE 1/2, one section
// again where they play the same), each by the role its scene's name says; each prog a named progression (its degrees and qualities); each
// chair's patterns (the band's own members, else by register) as themes, a scale degree a step over the chord they
// are written against; the drum track's patterns as drum bars, a pad a lane (by the kit's names where they say);
// its tempo, swing, key and scale; its sounds by preset. Never a throw: a song with none of it is a blank sketch.
const ROMAN_RX = /[^IV]/g;
/** a song chord's degree, 0..6 @param {any} c */
const degOfChord = c => { const d = DEGREES.indexOf(String(c && c.deg || 'I').toUpperCase().replace(ROMAN_RX, '')); return d < 0 ? 0 : d; };
/** which lane a pad of a kit is @param {any} kit @param {number} pad */
const laneOfPad = (kit, pad) => { const nm = String(kit && kit[pad] && (kit[pad].name || (kit[pad].patch && kit[pad].patch.name)) || '').toUpperCase();
  const by = [[/OPEN|OH\b/, 'O'], [/HAT|HH|SHAK|TAMB/, 'H'], [/KICK|BD\b|BASS DR/, 'K'], [/SNARE|SD\b/, 'S'], [/CLAP|SNAP/, 'C'], [/TOM|CONGA|BONGO|TABLA|DJEMBE/, 'T'], [/RIM|STICK|CLAVE|BLOCK/, 'R'], [/BELL|COW|AGOGO|RIDE|CRASH|CYM/, 'B']];
  for (const [re, l] of by) if (/** @type {RegExp} */ (re).test(nm)) return /** @type {string} */ (l);
  return pad >= 0 && pad < 8 ? LANES[pad] : ''; };
/** a scene's role, by its name @param {string} name */
const roleOfScene = name => { const n = String(name || '').toUpperCase(), w = n.split(/[^A-Z]+/);
  const r = ROLES.find(x => w.includes(x)); if (r) return r;
  const alias = /** @type {[RegExp, string][]} */ ([[/BREAKDOWN|FILL|GATE/, 'BREAK'], [/PEAK|FLOOR|FULL|HOOK|REFRAIN/, 'CHORUS'], [/RISE|RISER|UP/, 'BUILD'], [/END|CODA/, 'OUTRO'], [/START|OPEN/, 'INTRO'], [/MIDDLE|B SECTION/, 'BRIDGE'], [/RIFF|THEME|A SECTION/, 'HEAD']]);
  for (const [re, x] of alias) if (re.test(n)) return x;
  return 'VERSE'; };
/** the chairs' tracks: drums, bass, keys, lead (-1 none) @param {any} s */
const chairsOf = s => {
  const tr = s.tracks || [], m = s.band && Array.isArray(s.band.members) ? s.band.members.slice(0, 4).map((/** @type {any} */ x) => Number.isInteger(x) && x >= 0 && x < tr.length ? x : -1) : null;
  if (m && m.some((/** @type {number} */ x) => x >= 0)) { while (m.length < 4) m.push(-1); return m; }
  const notesOf = (/** @type {any} */ t) => (t.patterns || []).reduce((/** @type {number[]} */ a, /** @type {any} */ p) => a.concat((p.notes || []).map((/** @type {any} */ x) => x.n)), []);
  const drums = tr.map((t, k) => ({ t, k, n: notesOf(t).length })).filter(x => x.t.mode === 3 && x.n > 0).sort((a, b) => b.n - a.n);
  const mel = tr.map((t, k) => { const ns = notesOf(t); return { k, mode: t.mode | 0, mean: ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0, n: ns.length }; }).filter(x => x.mode !== 3 && x.n > 0).sort((a, b) => a.mean - b.mean);
  const out = [drums.length ? drums[0].k : -1, -1, -1, -1]; if (!mel.length) return out;
  if (mel.length === 1) { out[mel[0].mean < 52 ? 1 : 3] = mel[0].k; return out; }
  out[1] = mel[0].k; const rest = mel.slice(1), lead = rest.slice().reverse().find(x => x.mode !== 0) || rest[rest.length - 1];
  out[3] = lead.k; const keys = rest.filter(x => x !== lead), poly = keys.find(x => x.mode === 0) || keys[keys.length - 1]; if (poly) out[2] = poly.k;
  return out; };
/** the song as a genre: a draft, unsaved @param {any} s @returns {BandGenre} */
const genreOfSong = s => {
  const b = /** @type {any} */ (band()), base = s.band && s.band.genre ? own().find(x => x.name === s.band.genre) || factory(String(s.band.genre)) : null;
  const g = /** @type {any} */ (clone(base || BLANK()));
  for (const k of ['code', 'sections', 'vars', 'vary', 'each', 'progs', 'tunes', 'beats', 'must', 'norep', 'barsLo', 'barsHi', 'curve', 'lift', 'score', 'notes', 'tags', 'bpmLo', 'bpmHi']) delete g[k];
  const meter = b.pulse(s.band && s.band.meter).id, P = b.pulse(meter), N = P.steps, TR = P.transport || 16, bpb = b.barBeats(meter);
  const scaleName = String(s.scale || 'MINOR').toUpperCase(), SN = b.SCALE_NAME || {}, written = !Object.hasOwn(window.S88.SCALES, scaleName) && window.S88.scaleSteps(scaleName);
  const subj = written ? '=' + scaleName : Object.keys(SN).find(k => SN[k] === scaleName) || 'AEO';
  const MODES = b.MODES || {}, mode = written ? (written.length <= 9 ? subj : 'ION') : (MODES[subj] || []).length === 7 ? subj : /** @type {Record<string, string>} */ ({ PENT: 'AEO', PMAJ: 'ION', BLUES: 'MIX' })[subj] || 'AEO';
  const name0 = String(s.name || 'MY SONG').toUpperCase().trim().slice(0, 24) || 'MY SONG';
  Object.assign(g, { name: isFactory(name0) ? mine(name0) : name0, own: 1, parent: base ? base.name : null, family: g.family || 'YOURS', meter, mode, subj, follow: 'DEG', hold: 0,
    bpm: clamp(Math.round(Number(s.bpm) || 120), 40, 240), swing: clamp(Math.round((Number(s.swing) || 50) - 50), 0, 90), key: clamp(Number(s.key) | 0, 0, 11) });
  if (written) g.scale = scaleName;
  const tracks = s.tracks || [], scenes = s.scenes || [], byId = new Map(scenes.map((/** @type {any} */ x) => [x.id, x]));
  // the arrangement, a built song's units one section again; without one, the scenes in order
  /** @type {{ sc: any, bars: number, reps: number, label: string }[]} */
  const arr = [];
  for (const x of (s.sections && s.sections.length ? s.sections : scenes.map((/** @type {any} */ sc) => ({ scene: sc.id, bars: 0 })))) {
    const sc = byId.get(x.scene); if (!sc) continue;
    let bars = Number(x.bars) | 0;
    if (!bars) bars = Math.max(1, ...(sc.pats || []).map((/** @type {number} */ p, /** @type {number} */ t) => { const q = tracks[t] && p >= 0 ? tracks[t].patterns[p] : null; return q ? Math.ceil((q.len || 16) / TR) : 1; }));
    const label = String(sc.name || '').toUpperCase(), base0 = label.includes('/') ? label.slice(0, label.lastIndexOf('/')) : '', prev = arr[arr.length - 1];
    if (prev && base0 && prev.label === base0 && prev.bars + bars <= 64 && prev.sc.prog === sc.prog && J(prev.sc.pats) === J(sc.pats)) { prev.bars += bars; continue; }
    arr.push({ sc, bars, reps: clamp(Number(x.repeat) | 0 || 1, 1, 8), label: base0 || label });
  }
  // the progressions: each prog the arrangement plays, in the order first heard
  const progs = /** @type {any[]} */ ([]), progIx = new Map(), names = /** @type {string[]} */ ([]);
  const progOf = (/** @type {any} */ sc) => (s.progs || []).find((/** @type {any} */ p) => p.id === (sc.prog || s.prog)) || null;
  for (const a of arr) { const p = progOf(a.sc); if (!p || progIx.has(p.id) || progs.length >= PART_MAX) continue;
    const chords = (p.chords || []).slice(0, 32).map((/** @type {any} */ c) => keptChord({ deg: degOfChord(c), q: window.S88.chordTones(c.q) ? String(c.q) : '', beats: Number(c.beats) > 0 ? Number(c.beats) : bpb }, bpb));
    const nm = freeName(names, String(p.name || nextLetter(names)).replace(/[^A-Z0-9 ]/gi, '').trim() || nextLetter(names)); names.push(nm);
    progIx.set(p.id, progs.length); progs.push({ name: nm, chords: chords.length ? chords : [{ deg: 0 }] }); }
  if (!progs.length) progs.push({ name: 'VERSE', chords: [{ deg: 0 }] });
  // what a step's chord is in a prog: its degree, folded as the composer folds it (-3..3)
  const chordAt = (/** @type {any} */ p, /** @type {number} */ step) => { const cs = p && p.chords && p.chords.length ? p.chords : null; if (!cs) return 0;
    const beat = step * 4 / 16, total = cs.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + (Number(c.beats) || bpb), 0) || bpb; let at = beat % total, d = degOfChord(cs[0]);
    for (const c of cs) { const l = Number(c.beats) || bpb; if (at < l) { d = degOfChord(c); break; } at -= l; } return d > 3 ? d - 7 : d; };
  const sc7 = written || MODES[subj] || MODES.AEO, LOW = [36, 31, 53, 62];
  /** a pattern as a theme: a degree over the chord a step, holds as '-' (bass the lowest note of a step, the others the highest) */
  const themeOf = (/** @type {any} */ tr, /** @type {any} */ pat, /** @type {number} */ m, /** @type {any} */ prog) => {
    const tonic = LOW[m] + (((g.key - LOW[m]) % 12) + 12) % 12, L = sc7.length, follows = tr.follow && tr.follow !== 'OFF';
    const home = prog ? degOfChord(prog.home || (prog.chords || [])[0]) : 0, homeF = home > 3 ? home - 7 : home;
    const len = Math.max(1, Number(pat.len) || 16), bars = clamp(Math.ceil(len / TR), 1, 2), cells = Array(N * bars).fill('.'), best = /** @type {number[]} */ ([]);
    for (const x of pat.notes || []) { const at = Math.floor((x.s | 0) * N / TR); if (at < 0 || at >= cells.length) continue;
      if (best[at] != null && (m === 1 ? x.n >= best[at] : x.n <= best[at])) continue; best[at] = x.n;
      const rel = x.n - tonic, o = Math.floor(rel / 12), pc = rel - 12 * o; let k = 0; for (let i = 0; i < L; ++i) if (sc7[i] <= pc) k = i;
      let d = o * L + k - (follows ? homeF : chordAt(prog, x.s | 0)); while (d > 8) d -= L; while (d < -9) d += L;
      cells[at] = d >= 0 ? String.fromCharCode(49 + d) : String.fromCharCode(96 - d);
      for (let j = 1; j < Math.max(1, Math.round((Number(x.l) || 1) * N / TR)) && at + j < cells.length; ++j) if (cells[at + j] === '.') cells[at + j] = '-'; }
    const t = cells.join(''); return bars === 2 && t.slice(0, N) === t.slice(N) ? t.slice(0, N) : t; };
  const drumOf = (/** @type {any} */ tr, /** @type {any} */ pat) => { /** @type {Record<string, string[]>} */ const o = {};
    for (const x of pat.notes || []) { const at = Math.floor((x.s | 0) * N / TR), l = laneOfPad(tr.kit, M.padOf(tr, x.n)); if (!l || at < 0 || at >= N) continue;
      const a = o[l] = o[l] || Array(N).fill('.'); a[at] = (x.v || 100) >= 110 || a[at] === 'X' ? 'X' : 'x'; }
    /** @type {Record<string, string>} */ const lanes = {}; for (const l of LANES) if (o[l]) lanes[l] = o[l].join(''); return lanes; };
  // each chair's parts, a pattern each (the same text, the same part), and what each section plays
  const ch = chairsOf(s), tunes = /** @type {{ name: string, text: string }[][]} */ ([[], [], []]), beats = /** @type {{ name: string, lanes: Record<string, string> }[]} */ ([]);
  const partOf = (/** @type {{ name: string }[]} */ list, /** @type {string} */ key, /** @type {() => any} */ make, /** @type {string} */ want) => { const k = list.findIndex(x => J(/** @type {any} */ (x).text ?? /** @type {any} */ (x).lanes) === key);
    if (k >= 0) return k; if (list.length >= PART_MAX) return 0; const nm = freeName(list.map(x => x.name), want || nextLetter(list.map(x => x.name))); list.push(Object.assign({ name: nm }, make())); return list.length - 1; };
  const secs = arr.map(a => {
    const p = progOf(a.sc), pi = p && progIx.has(p.id) ? progIx.get(p.id) : 0, pt = [-1, -1, -1], pats = a.sc.pats || [];
    let beat = -1;
    for (let c = 0; c < 4; ++c) { const t = ch[c], tr = t >= 0 ? tracks[t] : null, pat = tr && pats[t] != null && pats[t] >= 0 ? tr.patterns[pats[t]] : null; if (!pat || !(pat.notes || []).length) continue;
      const want = String(pat.name || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 16);
      if (c === 0) { const lanes = drumOf(tr, pat); if (Object.keys(lanes).length) beat = partOf(beats, J(lanes), () => ({ lanes }), want); }
      else { const text = themeOf(tr, pat, c, p); if (/[1-9a-i]/.test(text)) pt[c - 1] = partOf(tunes[c - 1], J(text), () => ({ text }), want); } }
    return /** @type {any} */ (Object.assign({ role: roleOfScene(a.label), bars: clamp(Math.round(a.bars * 16 / TR), 1, 64), reps: a.reps, keep: 100, use: [-1, -1, -1, -1], prog: pi }, pt.some(x => x >= 0) ? { tunes: pt } : {}, beat >= 0 ? { beat } : {}));
  });
  // twenty-four sections at most: neighbours that play the same, one longer section first
  for (let k = secs.length - 1; k > 0 && secs.length > SEC_MAX; --k) { const a = secs[k - 1], q = secs[k];
    if (a.role === q.role && J([a.prog, a.tunes, a.beat]) === J([q.prog, q.tunes, q.beat]) && a.bars + q.bars <= 64) { a.bars += q.bars; secs.splice(k, 1); } }
  if (secs.length) g.sections = secs.slice(0, SEC_MAX);
  tunes.forEach((l, c) => { if (!l.length) l.push({ name: 'A', text: fit('', N) }); });
  if (!beats.length) beats.push({ name: 'A', lanes: {} });
  g.progs = progs; g.tunes = tunes; g.beats = beats;
  g.cycles = [0, 1, 2].map(i => b.progBars(progs[Math.min(i, progs.length - 1)], meter).degs); g.cycleNames = [null, null, null];
  g.themes = tunes.map(l => l[0].text); g.drums = clone(beats[0].lanes);
  // its sounds, by preset where the song's tracks name one the machine has
  const have = (/** @type {string} */ n) => !!window.S88Library.named((L.presets && L.presets.patches) || [], n);
  g.sounds = (g.sounds || BLANK().sounds).slice();
  for (let c = 1; c < 4; ++c) { const t = ch[c], nm = t >= 0 && tracks[t] && tracks[t].patch ? String(tracks[t].patch.name || '') : ''; if (nm && have(nm)) g.sounds[c] = 'PATCH:' + nm; }
  return /** @type {BandGenre} */ (g); };

C.defs('design', [
  { id: 'design.genre.hear', args: { i: 'int?' }, label: (c, a) => a.i == null ? S88L10n.t('command-design-genre-hear-label') : S88L10n.t('command-design-genre-hear-label-2'), icon: 'play', on: (c, a) => !!HEARD && HEARD.i === (a.i == null ? null : a.i | 0),
    when: (c, a) => has() && (a.i == null || inSecs(a.i)) && !!A.bandMake, whyNot: () => S88L10n.t('command-design-genre-hear-why-1'),
    tip: (c, a) => HEARD && HEARD.i === (a.i == null ? null : a.i | 0) ? S88L10n.t('command-design-genre-hear-tip')
      : a.i == null ? S88L10n.t('command-design-genre-hear-tip-2', { gseed: String(D().gseed) }) : S88L10n.t('command-design-genre-hear-tip-3'), gen: () => ({}),
    run: (c, a) => { const i = a.i == null ? null : a.i | 0; if (HEARD && HEARD.i === i) { ++hearGen; hearEnd(); return null; }
      const gen = ++hearGen, g = /** @type {BandGenre} */ (draft());
      return sketchSong(i).then(s => { if (gen !== hearGen) return null; hearStart(s, S88L10n.t('ui-design-genre-hear-name-label', { name: String(g.name) }), i); Host.say(i == null ? S88L10n.t('ui-design-genre-hearing-name-seed-gseed-notice', { name: String(g.name), gseed: String(D().gseed) }) : S88L10n.t('ui-design-genre-hearing-section-value-looped-notice', { value: String((i + 1)) })); return null; },
        e => { Host.say(S88L10n.t('ui-design-genre-couldn-t-hear-it-value-notice', { value: String((e && e.message || e)) })); return null; }); } },
  { id: 'design.genre.hearStop', args: {}, copyKeys: 'lt', icon: 'stop', when: () => !!HEARD, whyNot: () => S88L10n.t('command-design-genre-hear-stop-why-1'),
    gen: () => ({}), run: () => { ++hearGen; hearEnd(); } },
  { id: 'design.genre.make', args: {}, copyKeys: 'l', icon: 'pSong', when: () => has() && !!C.get('band.newSong'), whyNot: () => S88L10n.t('command-design-genre-make-why-1'),
    tip: () => S88L10n.t('command-design-genre-make-tip', { gseed: String(D().gseed) }),
    confirm: { title: S88L10n.t('ui-design-genre-new-song-title'), text: (/** @type {CommandCtx} */ c) => S88L10n.t('ui-design-genre-replace-name-with-a-song-of-text', { name: String(c.s.name) }), ok: S88L10n.t('ui-design-genre-replace-ok') },
    gen: () => ({}), run: () => { ++hearGen; hearEnd(); const g = /** @type {BandGenre} */ (draft()); if (isFactory(g.name)) g.name = mine(g.name); U.band.seed = D().gseed; sync(clone(g)); return C.exec('band.newSong', { genre: g.name }); } },
  { id: 'design.genre.fromSong', args: { show: 'bool?' }, copyKeys: 'lt', icon: 'pBand', when: () => !!M.song && (M.song.tracks || []).length > 0, whyNot: () => S88L10n.t('command-design-genre-from-song-why-1'),
    gen: () => ({}),
    run: (c, a) => { const s = HEARD ? HEARD.song : M.song; let g; try { g = genreOfSong(s); } catch (e) { Host.say(S88L10n.t('ui-design-genre-couldn-t-read-the-song-message-notice', { message: String((e).message) })); return; }
      open(g); D().gsel = ''; D().gdirty = 1; D().gsi = (g.sections || []).length ? 0 : -1; D().gprog = 0; D().gtune = 0; D().gbeat = 0;
      if (a.show) { U.design.tool = 0; Host.go('design'); }
      const P = partsOf(/** @type {BandGenre} */ (draft()));
      Host.say(S88L10n.t('ui-design-genre-name-length-sections-length2-progressions-value-notice', { name: String(g.name), length: String((g.sections || []).length), length2: String(P.progs.length), value: String(P.tunes.map(l => l.length).reduce((x, y) => x + y, 0)), length22: String(P.beats.length) })); } },
]);


// ======================================================================= the named parts and the timeline (section 49)
// A progression typed: numerals of the mode, a chord a word, its quality after a colon, its beats after a star
// ("I VI:MIN IV V:7*2"); without either, the genre's CHORDS and a bar.
/** @param {string} text @returns {BandGenreChord[] | null} */
const chordsOf = text => { /** @type {BandGenreChord[]} */ const out = [];
  // Keep the commas inside a written kind, as in I:{0,1,6} V:7b9.
  for (const w of String(text).trim().split(/[\s,]+(?![^{}]*[}])/).filter(Boolean)) {
    const m = /^(VII|VI|V|IV|III|II|I|[1-7])(?::([^*]+))?(?:\*(\d+(?:\.\d+)?))?$/i.exec(w); if (!m) return null;
    const d = DEGREES.indexOf(m[1].toUpperCase()), b = m[3] ? +m[3] : 0;
    const kind = m[2] || '', q = !kind || window.S88.chordTones(kind.toUpperCase()) ? kind.toUpperCase() : window.S88Chords.parseKind(kind);
    if (q == null) return null;
    out.push(Object.assign({ deg: d >= 0 ? d : +m[1] - 1 }, q ? { q } : {}, b > 0 ? { beats: Math.min(64, b) } : {})); }
  return out.length && out.length <= 32 ? out : null; };
/** a progression as typed @param {BandGenreChord[]} chords @param {number} bpb */
const chordsText = (chords, bpb) => chords.map(c => (DEGREES[c.deg | 0] || 'I') + (c.q ? ':' + (c.q.includes(' ') ? '{' + c.q.replaceAll(' ', ',') + '}' : c.q) : '') + (c.beats && Math.abs(c.beats - bpb) > 1e-9 ? '*' + c.beats : '')).join(' ');
/** a name not yet among names: want, else want and a number @param {string[]} names @param {string} want */
const freeName = (names, want) => { want = String(want || 'A').toUpperCase().trim().slice(0, 16) || 'A'; if (!names.includes(want) && want !== 'ANY' && want !== 'DEFAULT' && !/^\d+$/.test(want)) return want;
  for (let k = 2; ; ++k) { const n = want.slice(0, 13) + ' ' + k; if (!names.includes(n)) return n; } };
/** a name as given (a script's: two parts may share one, as two cycles may) @param {any} s */
const nameOf = s => String(s).toUpperCase().trim().slice(0, 16) || 'A';
/** the next letter no part has @param {string[]} names */
const nextLetter = names => { for (let k = 0; k < 26; ++k) { const n = String.fromCharCode(65 + k); if (!names.includes(n)) return n; } return freeName(names, 'Z'); };
/** a drum bar typed as lanes ("K x...x... S ....x...") @param {BandGenre} g @param {string} text */
const beatLanes = (g, text) => { const n = stepsOf(g), o = /** @type {Record<string, string>} */ ({}); for (const m of String(text).matchAll(/([KSCHOTRB])\s*([.xX]+)/g)) { const s = fit(m[2], n); if (/[xX]/.test(s)) o[m[1]] = s; } return o; };
/** a theme typed: its steps, one bar or two @param {BandGenre} g @param {string} text */
const tuneText = (g, text) => { const v = [...String(text || '')].filter(ch => NOTE_CHARS.has(ch)).join(''), n = stepsOf(g); return fit(v, n * clamp(Math.ceil(v.length / n), 1, 2)); };
/** the parts of kind k ('prog', 'tune' of chair c, 'beat') @param {BandGenre} g @param {string} k @param {number} [c] @returns {{ name: string }[]} */
const listOf = (g, k, c = 0) => { const P = partsOf(g); return k === 'prog' ? P.progs : k === 'beat' ? P.beats : P.tunes[c] || []; };
const nProgs = () => { const g = draft(); return g ? partsOf(g).progs.length : 0; };
const nTunes = (/** @type {number} */ c) => { const g = draft(); return g && c >= 0 && c < 3 ? partsOf(g).tunes[c].length : 0; };
const nBeats = () => { const g = draft(); return g ? partsOf(g).beats.length : 0; };
const inSecs = (/** @type {any} */ i) => { const g = draft(); return !!g && Number.isInteger(i) && i >= 0 && i < secsOf(g).length; };
/** a section's references once part k of a list is gone (or moved: to) @param {number | undefined} v @param {number} k @param {number} [to] */
const shifted = (v, k, to) => v == null || v < 0 ? v : v === k ? (to == null ? -1 : to) : to == null ? (v > k ? v - 1 : v) : v;
/** a reference by name: '' the default, ANY the dice, else the part of that name (or its index) @param {string | undefined} s @param {{ name: string }[]} l */
const refOf = (s, l) => { const x = String(s == null ? '' : s).trim().toUpperCase(); if (!x || x === 'DEFAULT') return -1; if (x === 'ANY') return -2;
  const k = l.findIndex(p => p.name.toUpperCase() === x); return k >= 0 ? k : /^\d+$/.test(x) && +x < l.length ? +x : NaN; };
const PROG_GEN = ['I V VI IV', 'I IV:MAJ7*8 V:7', 'II:M7 V:7 I:MAJ7*8', 'VI IV I V'];
const TUNE_GEN = ['1-3-5-3-1-3-5-3-', '5...3...1...2...', '1.1.5.5.6.6.5---'];
/** the selected section's index, or none @returns {number} */
const selSec = () => { const g = draft(), i = D().gsi; return g && Number.isInteger(i) && i >= 0 && i < secsOf(g).length ? /** @type {number} */ (i) : -1; };
A.designGenreParts = { PROG_NAMES, CHAIRS, PART_MAX, chordsOf, chordsText, partsOf, selSec, formSecs,
  /** what section i of the draft plays, its defaults filled in @param {number} i */
  playsOf: i => { const g = draft(); return g ? band().sectionParts(g, secsOf(g)[i] || null) : null; } };

C.defs('design', [
  // ---- progressions
  { id: 'design.genre.prog.add', args: { from: 'int?', name: 'str?', value: 'str?', sec: 'int?' }, copyKeys: 'l', icon: 'plus',
    when: (c, a) => has() && nProgs() < PART_MAX && (a.from == null || (a.from >= 0 && a.from < nProgs())) && (a.value == null || !!chordsOf(String(a.value))) && (a.sec == null || inSecs(a.sec)),
    whyNot: (c, a) => !has() ? S88L10n.t('command-design-genre-prog-add-why-1') : a.value != null && !chordsOf(String(a.value)) ? S88L10n.t('command-design-genre-prog-add-why-2') : S88L10n.t('command-design-genre-prog-add-why-3'), tip: (c, a) => a.from == null ? S88L10n.t('command-design-genre-prog-add-tip') : S88L10n.t('command-design-genre-prog-add-tip-2', { name: String((listOf(/** @type {BandGenre} */ (draft()), 'prog')[a.from | 0] || { name: 'it' }).name) }),
    gen: (c, r) => has() ? (rnd(r, 2) ? { from: rnd(r, nProgs()) } : { value: PROG_GEN[rnd(r, PROG_GEN.length)] }) : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), i = selSec(), src = a.from != null ? a.from | 0 : a.sec != null ? band().sectionParts(g, secsOf(g)[a.sec | 0]).prog : i >= 0 ? band().sectionParts(g, secsOf(g)[i]).prog : g.progs.length - 1;
      const from = g.progs[Math.max(0, src)] || g.progs[0], names = g.progs.map(p => p.name), chords = a.value != null ? /** @type {BandGenreChord[]} */ (chordsOf(String(a.value))) : clone(from.chords);
      g.progs.push({ name: freeName(names, a.name ? String(a.name) : a.value != null ? 'PROG ' + (names.length + 1) : from.name), chords });
      if (a.sec != null) secsOf(g)[a.sec | 0].prog = g.progs.length - 1; D().gprog = g.progs.length - 1; }) },
  { id: 'design.genre.prog.set', args: { p: 'int', value: 'str', name: 'str?' }, copyKeys: 'lt', noIcon: 'typed',
    prompt: { title: S88L10n.t('ui-design-genre-type-a-progression-title'), text: S88L10n.t('ui-design-genre-numerals-a-quality-after-a-colon-text'), value: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return g && p ? chordsText(p.chords, bpbOf(g)) : ''; }, max: 80 },
    when: (c, a) => has() && a.p >= 0 && a.p <= Math.min(nProgs(), PART_MAX - 1) && (a.value === undefined || !!chordsOf(String(a.value))), whyNot: () => S88L10n.t('command-design-genre-prog-set-why-1'),
    gen: (c, r) => has() ? { p: rnd(r, nProgs()), value: PROG_GEN[rnd(r, PROG_GEN.length)] } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), p = a.p | 0, chords = /** @type {BandGenreChord[]} */ (chordsOf(String(a.value))), names = g.progs.map((q, k) => k === p ? '' : q.name);
      const name = a.name != null ? nameOf(a.name) : g.progs[p] ? g.progs[p].name : freeName(names, PROG_NAMES[p] || 'PROG ' + (p + 1));
      g.progs[p] = { name, chords }; }) },
  { id: 'design.genre.prog.rename', args: { p: 'int', value: 'str' }, copyKeys: 'lt', icon: 'rename', when: (c, a) => has() && a.p >= 0 && a.p < nProgs() && (a.value === undefined || !!String(a.value).trim()),
    prompt: { title: S88L10n.t('ui-design-genre-name-the-progression-title'), text: S88L10n.t('ui-design-genre-its-name-text'), value: (c, a) => { const g = draft(); return g ? (partsOf(g).progs[a.p | 0] || { name: '' }).name : ''; }, max: 16, upper: true },
    whyNot: () => S88L10n.t('command-design-genre-prog-rename-why-1'), gen: (c, r) => has() ? { p: rnd(r, nProgs()), value: ['HOOK', 'TURN', 'VERSE'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), p = a.p | 0; g.progs[p].name = freeName(g.progs.map((q, k) => k === p ? '' : q.name), String(a.value)); }) },
  { id: 'design.genre.prog.remove', needs: () => has() && nProgs() < 2 ? ['design.genre.prog.add', {}] : null, args: { p: 'int' }, copyKeys: 'lt', icon: 'trash',
    when: (c, a) => has() && nProgs() > 1 && a.p >= 0 && a.p < nProgs(), whyNot: () => S88L10n.t('command-design-genre-prog-remove-why-1'),
    gen: (c, r) => nProgs() > 1 ? { p: rnd(r, nProgs()) } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), p = a.p | 0; g.progs.splice(p, 1); for (const q of secsOf(g)) q.prog = shifted(q.prog, p); D().gprog = Math.max(0, Math.min(D().gprog | 0, g.progs.length - 1)); }) },
  { id: 'design.genre.prog.chord', args: { p: 'int', i: 'int', deg: 'int?', q: 'str?', beats: 'num?', drag: 'str?' }, copyKeys: 'l', noIcon: 'a choice',
    when: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return !!p && a.p >= 0 && a.i >= 0 && a.i < p.chords.length && (a.deg == null || (a.deg >= 0 && a.deg < 7)) && (a.q == null || a.q === '' || !!window.S88.chordTones(a.q)) && (a.beats == null || (a.beats > 0 && a.beats <= 64)); },
    whyNot: () => S88L10n.t('command-design-genre-prog-chord-why-1'), tip: (c, a) => a.deg != null ? S88L10n.t('command-design-genre-prog-chord-tip', { value: String(((a.deg | 0) + 1)) }) : a.q != null ? (a.q ? S88L10n.t('command-design-genre-prog-chord-tip-2', { q: String(a.q) }) : S88L10n.t('command-design-genre-prog-chord-tip-3')) : S88L10n.t('command-design-genre-prog-chord-tip-4'),
    gen: (c, r) => { const g = draft(); if (!g) return null; const p = rnd(r, nProgs()), n = partsOf(g).progs[p].chords.length; return [{ p, i: rnd(r, n), deg: rnd(r, 7) }, { p, i: rnd(r, n), q: ['', 'MIN', '7', 'MAJ7'][rnd(r, 4)] }, { p, i: rnd(r, n), beats: [2, 4, 8][rnd(r, 3)] }][rnd(r, 3)]; },
    run: (c, a) => edit(g0 => { const g = ownParts(g0), ch = g.progs[a.p | 0].chords[a.i | 0], bpb = bpbOf(g);
      if (a.deg != null) ch.deg = clamp(a.deg | 0, 0, 6);
      if (a.q != null) { if (a.q) ch.q = String(a.q); else delete ch.q; }
      if (a.beats != null) { if (Math.abs(+a.beats - bpb) > 1e-9) ch.beats = +a.beats; else delete ch.beats; } }, a.drag ? 'chord:' + a.drag : '') },
  { id: 'design.genre.prog.chordAdd', args: { p: 'int', at: 'int?', deg: 'int?' }, copyKeys: 'lt', icon: 'plus',
    when: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return !!p && a.p >= 0 && p.chords.length < 32 && (a.at == null || (a.at >= 0 && a.at <= p.chords.length)) && (a.deg == null || (a.deg >= 0 && a.deg < 7)); },
    whyNot: () => S88L10n.t('command-design-genre-prog-chord-add-why-1'), gen: (c, r) => has() ? { p: rnd(r, nProgs()) } : null,
    run: (c, a) => edit(g0 => { const l = ownParts(g0).progs[a.p | 0].chords, at = a.at == null ? l.length : a.at | 0, ch = clone(l[Math.max(0, at - 1)] || { deg: 0 }); if (a.deg != null) ch.deg = a.deg | 0; l.splice(at, 0, ch); }) },
  { id: 'design.genre.prog.chordRemove', args: { p: 'int', i: 'int' }, copyKeys: 'lt', icon: 'trash',
    when: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return !!p && a.p >= 0 && p.chords.length > 1 && a.i >= 0 && a.i < p.chords.length; },
    whyNot: () => S88L10n.t('command-design-genre-prog-chord-remove-why-1'), gen: (c, r) => { const g = draft(); if (!g) return null; const p = rnd(r, nProgs()), n = partsOf(g).progs[p].chords.length; return n > 1 ? { p, i: rnd(r, n) } : null; },
    run: (c, a) => edit(g0 => { ownParts(g0).progs[a.p | 0].chords.splice(a.i | 0, 1); }) },
  // ---- themes, a chair at a time (c 0 bass, 1 keys, 2 lead)
  { id: 'design.genre.tune.add', args: { c: 'int', from: 'int?', name: 'str?', value: 'str?', sec: 'int?' }, copyKeys: 'l', icon: 'plus',
    when: (c, a) => has() && a.c >= 0 && a.c < 3 && nTunes(a.c | 0) < PART_MAX && (a.from == null || (a.from >= 0 && a.from < nTunes(a.c | 0))) && (a.sec == null || inSecs(a.sec)),
    whyNot: () => has() ? S88L10n.t('command-design-genre-tune-add-why-1') : S88L10n.t('command-design-genre-tune-add-why-2'), tip: (c, a) => S88L10n.t('command-design-genre-tune-add-tip', { value: String((CHAIRS[a.c | 0] || 'chair')) }),
    gen: (c, r) => has() ? { c: rnd(r, 3) } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), t = a.c | 0, l = g.tunes[t], i = a.sec != null ? a.sec | 0 : selSec(), src = a.from != null ? a.from | 0 : i >= 0 ? Math.max(0, band().sectionParts(g, secsOf(g)[i]).tunes[t]) : l.length - 1;
      l.push({ name: freeName(l.map(x => x.name), a.name ? String(a.name) : nextLetter(l.map(x => x.name))), text: a.value != null ? tuneText(g, String(a.value)) : (l[src] || l[0]).text });
      if (a.sec != null) { const q = secsOf(g)[a.sec | 0]; q.tunes = (q.tunes || [-1, -1, -1]).slice(); q.tunes[t] = l.length - 1; } D().gtune = l.length - 1; D().gt = t; }) },
  { id: 'design.genre.tune.set', args: { c: 'int', k: 'int', value: 'str', name: 'str?' }, copyKeys: 'lt', noIcon: 'typed',
    prompt: { title: S88L10n.t('ui-design-genre-type-a-theme-title'), text: S88L10n.t('ui-design-genre-a-step-a-character-1-9-text'), value: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return l && l[a.k | 0] ? l[a.k | 0].text : ''; }, max: 48 },
    when: (c, a) => has() && a.c >= 0 && a.c < 3 && a.k >= 0 && a.k <= Math.min(nTunes(a.c | 0), PART_MAX - 1), whyNot: () => S88L10n.t('command-design-genre-tune-set-why-1'),
    gen: (c, r) => has() ? { c: rnd(r, 3), k: 0, value: TUNE_GEN[rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), l = g.tunes[a.c | 0], k = a.k | 0, names = l.map((x, j) => j === k ? '' : x.name);
      l[k] = { name: a.name != null ? nameOf(a.name) : l[k] ? l[k].name : nextLetter(names), text: tuneText(g, String(a.value)) }; }) },
  { id: 'design.genre.tune.rename', args: { c: 'int', k: 'int', value: 'str' }, copyKeys: 'lt', icon: 'rename', when: (c, a) => has() && a.k >= 0 && a.k < nTunes(a.c | 0) && (a.value === undefined || !!String(a.value).trim()),
    prompt: { title: S88L10n.t('ui-design-genre-name-the-theme-title'), text: S88L10n.t('ui-design-genre-its-name-text'), value: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return l && l[a.k | 0] ? l[a.k | 0].name : ''; }, max: 16, upper: true },
    whyNot: () => S88L10n.t('command-design-genre-tune-rename-why-1'), gen: (c, r) => has() ? { c: rnd(r, 3), k: 0, value: ['HOOK', 'RIFF', 'A'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const l = ownParts(g0).tunes[a.c | 0], k = a.k | 0; l[k].name = freeName(l.map((x, j) => j === k ? '' : x.name), String(a.value)); }) },
  { id: 'design.genre.tune.remove', needs: () => has() && nTunes(0) < 2 ? ['design.genre.tune.add', { c: 0 }] : null, args: { c: 'int', k: 'int' }, copyKeys: 'lt', icon: 'trash',
    when: (c, a) => has() && nTunes(a.c | 0) > 1 && a.k >= 0 && a.k < nTunes(a.c | 0), whyNot: () => S88L10n.t('command-design-genre-tune-remove-why-1'),
    gen: (c, r) => { const t = rnd(r, 3); return nTunes(t) > 1 ? { c: t, k: rnd(r, nTunes(t)) } : null; },
    run: (c, a) => edit(g0 => { const g = ownParts(g0), t = a.c | 0, k = a.k | 0; g.tunes[t].splice(k, 1); for (const q of secsOf(g)) if (q.tunes) q.tunes[t] = /** @type {number} */ (shifted(q.tunes[t], k)); D().gtune = 0; }) },
  { id: 'design.genre.tune.cell', args: { c: 'int', k: 'int', step: 'int', value: 'str', drag: 'str?' }, copyKeys: 'l', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return !!l && a.c >= 0 && a.k >= 0 && a.k < l.length && a.step >= 0 && a.step < l[a.k | 0].text.length && NOTE_CHARS.has(String(a.value)); },
    whyNot: () => has() ? S88L10n.t('command-design-genre-tune-cell-why-1') : S88L10n.t('command-design-genre-tune-cell-why-2'),
    tip: (c, a) => a.value === undefined ? S88L10n.t('command-design-genre-tune-cell-tip') : String(a.value) === '.' ? S88L10n.t('command-design-genre-tune-cell-tip-2') : String(a.value) === '-' ? S88L10n.t('command-design-genre-tune-cell-tip-3') : S88L10n.t('command-design-genre-tune-cell-tip-4', { value: String(String(a.value).toUpperCase()) }),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 3), k = rnd(r, nTunes(t)); return { c: t, k, step: rnd(r, partsOf(g).tunes[t][k].text.length), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g0 => { const x = ownParts(g0).tunes[a.c | 0][a.k | 0], i = a.step | 0; x.text = x.text.slice(0, i) + String(a.value) + x.text.slice(i + 1); }, a.drag ? 'tune:' + a.drag : '') },
  { id: 'design.genre.tune.length', args: { c: 'int', k: 'int' }, label: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return l && l[a.k | 0] && barsOf(l[a.k | 0].text) > 1 ? S88L10n.t('command-design-genre-tune-length-label') : S88L10n.t('command-design-genre-tune-length-label-2'); }, icon: 'steps',
    when: (c, a) => has() && a.c >= 0 && a.k >= 0 && a.k < nTunes(a.c | 0), whyNot: () => S88L10n.t('command-design-genre-tune-length-why-1'), copyKeys: 't',
    gen: (c, r) => has() ? { c: rnd(r, 3), k: 0 } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), x = g.tunes[a.c | 0][a.k | 0], n = stepsOf(g), s = fitT(g, x.text); x.text = barsOf(s) > 1 ? s.slice(0, n) : s + s; }) },
  // ---- drum bars
  { id: 'design.genre.beat.add', args: { from: 'int?', name: 'str?', value: 'str?', sec: 'int?' }, copyKeys: 'lt', icon: 'plus',
    when: (c, a) => has() && nBeats() < PART_MAX && (a.from == null || (a.from >= 0 && a.from < nBeats())) && (a.sec == null || inSecs(a.sec)),
    whyNot: () => has() ? S88L10n.t('command-design-genre-beat-add-why-1') : S88L10n.t('command-design-genre-beat-add-why-2'), gen: (c, r) => has() ? { from: rnd(r, nBeats()) } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), l = g.beats, i = a.sec != null ? a.sec | 0 : selSec(), src = a.from != null ? a.from | 0 : i >= 0 ? Math.max(0, band().sectionParts(g, secsOf(g)[i]).beat) : l.length - 1;
      l.push({ name: freeName(l.map(x => x.name), a.name ? String(a.name) : nextLetter(l.map(x => x.name))), lanes: a.value != null ? beatLanes(g, String(a.value)) : clone((l[src] || l[0]).lanes) });
      if (a.sec != null) secsOf(g)[a.sec | 0].beat = l.length - 1; D().gbeat = l.length - 1; }) },
  { id: 'design.genre.beat.set', args: { k: 'int', value: 'str', name: 'str?' }, copyKeys: 'lt', noIcon: 'typed',
    prompt: { title: S88L10n.t('ui-design-genre-type-a-drum-bar-title'), text: S88L10n.t('ui-design-genre-lane-letters-each-its-steps-text'), value: (c, a) => { const g = draft(), b = g ? partsOf(g).beats[a.k | 0] : null; return b ? Object.keys(b.lanes).map(k => k + b.lanes[k]).join(' ') : ''; }, max: 200 },
    when: (c, a) => has() && a.k >= 0 && a.k <= Math.min(nBeats(), PART_MAX - 1), whyNot: () => S88L10n.t('command-design-genre-beat-set-why-1'),
    gen: (c, r) => has() ? { k: rnd(r, nBeats()), value: ['K x...x...x...x... H ..x...x...x...x.', 'K x.....x.x..... S ....x.......x...'][rnd(r, 2)] } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), l = g.beats, k = a.k | 0, names = l.map((x, j) => j === k ? '' : x.name);
      l[k] = { name: a.name != null ? nameOf(a.name) : l[k] ? l[k].name : nextLetter(names), lanes: beatLanes(g, String(a.value)) }; }) },
  { id: 'design.genre.beat.rename', args: { k: 'int', value: 'str' }, copyKeys: 'lt', icon: 'rename', when: (c, a) => has() && a.k >= 0 && a.k < nBeats() && (a.value === undefined || !!String(a.value).trim()),
    prompt: { title: S88L10n.t('ui-design-genre-name-the-drum-bar-title'), text: S88L10n.t('ui-design-genre-its-name-text'), value: (c, a) => { const g = draft(); return g ? (partsOf(g).beats[a.k | 0] || { name: '' }).name : ''; }, max: 16, upper: true },
    whyNot: () => S88L10n.t('command-design-genre-beat-rename-why-1'), gen: (c, r) => has() ? { k: rnd(r, nBeats()), value: ['FILL', 'HALF', 'A'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const l = ownParts(g0).beats, k = a.k | 0; l[k].name = freeName(l.map((x, j) => j === k ? '' : x.name), String(a.value)); }) },
  { id: 'design.genre.beat.remove', needs: () => has() && nBeats() < 2 ? ['design.genre.beat.add', {}] : null, args: { k: 'int' }, copyKeys: 'lt', icon: 'trash',
    when: (c, a) => has() && nBeats() > 1 && a.k >= 0 && a.k < nBeats(), whyNot: () => S88L10n.t('command-design-genre-beat-remove-why-1'),
    gen: (c, r) => nBeats() > 1 ? { k: rnd(r, nBeats()) } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), k = a.k | 0; g.beats.splice(k, 1); for (const q of secsOf(g)) q.beat = shifted(q.beat, k); D().gbeat = 0; }) },
  { id: 'design.genre.beat.hit', args: { k: 'int', lane: 'str', step: 'int', value: 'str', drag: 'str?' }, copyKeys: 'l', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && a.k >= 0 && a.k < nBeats() && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(g) && ['.', 'x', 'X'].includes(String(a.value)); },
    whyNot: () => has() ? S88L10n.t('command-design-genre-beat-hit-why-1') : S88L10n.t('command-design-genre-beat-hit-why-2'),
    tip: (c, a) => a.lane === undefined ? S88L10n.t('command-design-genre-beat-hit-tip') : S88L10n.t('command-design-genre-beat-hit-tip-2', { value: String((LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE')), value2: String(((a.step | 0) + 1)) }),
    gen: (c, r) => { const g = draft(); return g ? { k: rnd(r, nBeats()), lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(g)), value: ['.', 'x', 'X'][rnd(r, 3)] } : null; },
    run: (c, a) => edit(g0 => { const g = ownParts(g0), b = g.beats[a.k | 0], n = stepsOf(g), l = String(a.lane), x = [...fit(b.lanes[l] || '', n)]; x[a.step | 0] = String(a.value);
      const s = x.join(''); if (/[xX]/.test(s)) b.lanes[l] = s; else delete b.lanes[l]; }, a.drag ? 'hit:' + a.drag : '') },
  // ---- what a section plays: -1 its default (the progression its role plays, theme A, bar A), -2 ANY (the dice), else a part
  { id: 'design.genre.sec.prog', needs: needSecs(1), args: { i: 'int', value: 'int' }, copyKeys: 'l', noIcon: 'a palette item',
    when: (c, a) => inSecs(a.i) && a.value >= -2 && a.value < nProgs(), whyNot: () => S88L10n.t('command-design-genre-sec-prog-why-1'),
    tip: (c, a) => a.value === -2 ? S88L10n.t('command-design-genre-sec-prog-tip') : a.value === -1 ? S88L10n.t('command-design-genre-sec-prog-tip-2') : S88L10n.t('command-design-genre-sec-prog-tip-3'),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, nProgs() + 2) - 2 } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].prog = a.value | 0; }) },
  { id: 'design.genre.sec.tune', needs: needSecs(1), args: { i: 'int', c: 'int', value: 'int' }, copyKeys: 'l', noIcon: 'a palette item',
    when: (c, a) => inSecs(a.i) && a.c >= 0 && a.c < 3 && a.value >= -2 && a.value < nTunes(a.c | 0), whyNot: () => S88L10n.t('command-design-genre-sec-tune-why-1'),
    tip: (c, a) => a.value === -2 ? S88L10n.t('command-design-genre-sec-tune-tip') : a.value === -1 ? S88L10n.t('command-design-genre-sec-tune-tip-2') : S88L10n.t('command-design-genre-sec-tune-tip-3'),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0, t = rnd(r, 3); return n ? { i: rnd(r, n), c: t, value: rnd(r, nTunes(t) + 2) - 2 } : null; },
    run: (c, a) => edit(g => { const q = secsOf(g)[a.i | 0]; q.tunes = (q.tunes || [-1, -1, -1]).slice(); q.tunes[a.c | 0] = a.value | 0; }) },
  { id: 'design.genre.sec.beat', needs: needSecs(1), args: { i: 'int', value: 'int' }, copyKeys: 'l', noIcon: 'a palette item',
    when: (c, a) => inSecs(a.i) && a.value >= -2 && a.value < nBeats(), whyNot: () => S88L10n.t('command-design-genre-sec-beat-why-1'),
    tip: (c, a) => a.value === -2 ? S88L10n.t('command-design-genre-sec-beat-tip') : a.value === -1 ? S88L10n.t('command-design-genre-sec-beat-tip-2') : S88L10n.t('command-design-genre-sec-beat-tip-3'),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, nBeats() + 2) - 2 } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].beat = a.value | 0; }) },
  // (a script's: the parts a section plays, by name; the last section when i is not given)
  { id: 'design.genre.sec.parts', needs: needSecs(1), args: { i: 'int?', prog: 'str?', bass: 'str?', keys: 'str?', lead: 'str?', drums: 'str?' }, copyKeys: 'lt', noIcon: 'a script',
    when: (c, a) => { const g = draft(); if (!g || !secsOf(g).length || (a.i != null && !inSecs(a.i))) return false; const P = partsOf(g);
      return [[a.prog, P.progs], [a.bass, P.tunes[0]], [a.keys, P.tunes[1]], [a.lead, P.tunes[2]], [a.drums, P.beats]].every(([s, l]) => !Number.isNaN(refOf(/** @type {string} */ (s), /** @type {{ name: string }[]} */ (l)))); },
    whyNot: () => S88L10n.t('command-design-genre-sec-parts-why-1'),
    gen: (c, r) => { const g = draft(); return g && secsOf(g).length ? { prog: ['', 'ANY', 'VERSE'][rnd(r, 3)] } : null; },
    run: (c, a) => edit(g => { const l = secsOf(g), q = l[a.i == null ? l.length - 1 : a.i | 0], P = partsOf(g);
      if (a.prog != null) q.prog = refOf(a.prog, P.progs); if (a.drums != null) q.beat = refOf(a.drums, P.beats);
      [a.bass, a.keys, a.lead].forEach((s, t) => { if (s == null) return; q.tunes = (q.tunes || [-1, -1, -1]).slice(); q.tunes[t] = refOf(s, P.tunes[t]); }); }) },
  // ---- the timeline: a section picked, moved to a place, its bars (a drag one undo step: drag, the gesture's key)
  { id: 'design.genre.sec.pick', needs: needSecs(1), args: { i: 'int' }, copyKeys: 'lt', noIcon: 'a bar', when: (c, a) => a.i === -1 || inSecs(a.i), whyNot: () => S88L10n.t('command-design-genre-sec-pick-why-1'),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; }, run: (c, a) => { D().gsi = a.i | 0; } },
  { id: 'design.genre.sec.to', needs: needSecs(2), args: { i: 'int', to: 'int', drag: 'str?' }, copyKeys: 'lt', noIcon: 'a drag',
    when: (c, a) => inSecs(a.i) && inSecs(a.to), whyNot: () => S88L10n.t('command-design-genre-sec-to-why-1'),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n > 1 ? { i: rnd(r, n), to: rnd(r, n) } : null; },
    run: (c, a) => { if ((a.i | 0) === (a.to | 0)) return; edit(g => { const l = secsOf(g).slice(), [q] = l.splice(a.i | 0, 1); l.splice(a.to | 0, 0, q); g.sections = l; if (D().gsi === (a.i | 0)) D().gsi = a.to | 0; }, a.drag ? 'to:' + a.drag : ''); } },
  { id: 'design.genre.sec.size', needs: needSecs(1), args: { i: 'int', bars: 'int', drag: 'str?' }, copyKeys: 'lt', noIcon: 'a drag',
    when: (c, a) => inSecs(a.i) && a.bars >= 0 && a.bars <= 64, whyNot: () => S88L10n.t('command-design-genre-sec-size-why-1'),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), bars: [0, 2, 4, 8, 16][rnd(r, 5)] } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].bars = a.bars | 0; }, a.drag ? 'size:' + a.drag : '') },
  { id: 'design.genre.sec.copy', needs: needSecs(1), args: { i: 'int' }, copyKeys: 'lt', icon: 'dup', when: (c, a) => inSecs(a.i) && secsOf(/** @type {BandGenre} */ (draft())).length < SEC_MAX,
    whyNot: () => S88L10n.t('command-design-genre-sec-copy-why-1'), gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; },
    run: (c, a) => edit(g => { const l = secsOf(g).slice(), i = a.i | 0; l.splice(i + 1, 0, clone(l[i])); g.sections = l; D().gsi = i + 1; }) },
  // ---- the draft's own undo (a genre is not the song)
  { id: 'design.genre.undo', args: {}, copyKeys: 'lt', icon: 'undo', when: () => has() && (D().gundo || []).length > 0, whyNot: () => S88L10n.t('command-design-genre-undo-why-1'),
    gen: () => ({}), run: () => { const u = D().gundo || [], x = u.pop(); if (!x) return; (D().gredo = D().gredo || []).push({ key: '', g: JSON.stringify(draft()) }); D().g = JSON.parse(x.g); D().gdirty = 1; } },
  { id: 'design.genre.redo', args: {}, copyKeys: 'lt', icon: 'redo', when: () => has() && (D().gredo || []).length > 0, whyNot: () => S88L10n.t('command-design-genre-redo-why-1'),
    gen: () => ({}), run: () => { const r = D().gredo || [], x = r.pop(); if (!x) return; (D().gundo = D().gundo || []).push({ key: '', g: JSON.stringify(draft()) }); D().g = JSON.parse(x.g); D().gdirty = 1; } },
]);
})();
