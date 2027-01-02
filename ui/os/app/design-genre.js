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
const barsOf = (/** @type {string | undefined} */ s, n = stepsOf(draft())) => Math.max(1, Math.min(4, Math.ceil(String(s || '').length / n)));   // (a line runs up to four bars)
/** @param {string} t @param {number} old @param {number} n */
const fitBars = (t,old,n) => Array.from({ length: barsOf(t, old) }, (_, i) => fit(t.slice(i * old, (i + 1) * old), n)).join('');
/** @param {BandGenre} g @param {number} old */
function refitParts(g,old) {
  const n = stepsOf(g), refit = (/** @type {string} */ t) => fitBars(t,old,n);
  // Keep every bar aligned with its old boundary, including secondary parts.
  const banks = g.choose?.themes || {};
  for (const [k,bank] of Object.entries(banks)) {
    bank.forEach((t,i) => { bank[i] = refit(t); });
    // (a bank whose every line rests now has nothing left to choose)
    if (!bank.some(t => /[1-9a-i]/.test(t))) Reflect.deleteProperty(banks, k);
  }
  // A player's own rhythms run over two bars.
  for (const spec of [g.bassline, g.comping, g.melody]) {
    if (!spec || !Array.isArray(spec.rhythms)) continue;
    /** @type {number[][]} */
    const rhythms = spec.rhythms;
    if (!rhythms.flat().some(x => x >= 2 * n)) continue;
    const kept = rhythms.map(l => l.filter(x => x % old < n).map(x => Math.floor(x / old) * n + x % old)).filter(l => l.length);
    if (kept.length) spec.rhythms = kept; else delete spec.rhythms;
  }
  for (const part of g.extras || []) {
    if (part.theme) part.theme = refit(part.theme);
    for (const [lane,hits] of Object.entries(part.lanes || {}))
      if (part.lanes) part.lanes[lane] = hits.filter(h => h.at % old < n).map(h => ({...h,at: Math.floor(h.at / old) * n + h.at % old}));
  }
  for (const lanes of [...(g.then || []), g.always, g.never,
    ...(g.sections || []).map(q => !q.own?.meter && q.own?.groove), ...(g.choose?.drums || []).map(x => x.lanes)]) {
    if (!lanes) continue;
    for (const hits of Object.values(lanes)) for (let j = hits.length-1; j >= 0; --j) {
      const h = hits[j]; if (h !== undefined && (typeof h === 'number' ? h : h.at) >= n) hits.splice(j,1);
    }
  }
  for (const chance of Object.values(g.chance || {}))
    for (const step of Object.keys(chance)) if (+step >= n) delete chance[+step];
}
/** another meter, with everything written in bars cut or filled out to it @param {BandGenre} g @param {string} id */
function setMeter(g,id) {
  const old = stepsOf(g); Object.assign(g, { meter: id });
  const n = stepsOf(g), refit = (/** @type {string} */ t) => fitBars(t,old,n);
  g.themes = g.themes.map(refit);
  for (const [l,hits] of Object.entries(g.drums)) g.drums[l] = fit(hits, n);
  [0, 1, 2].forEach(t => refitVars(g, t));
  refitParts(g,old);
  for (const x of (g.tunes || []).flat()) {
    x.text = refit(x.text);
    if (x.slide) x.slide = refit(x.slide);
    if (x.accent) x.accent = refit(x.accent);
  }
  for (const b of g.beats || []) for (const [l,hits] of Object.entries(b.lanes)) b.lanes[l] = fit(hits, n);
}
/** the meter a script's field says, set as a choice of it is: what does not fit the bar is refitted, not refused.
 * (No beat at all is written in bars of sixteen.) @param {BandGenre} g @param {unknown} value */
function typedMeter(g,value) {
  const S = window.S88GenreSpl;
  if (typeof value === 'string' && !S.FIELD('meter')?.ok(value)) setMeter(g, value === 'none' ? '44' : S.meterId(value));
}
// Older drafts refitted only the four main parts. Repair the secondary
// patterns only when the original bar width is known and a line overflows.
/** @param {BandGenre} g */
function repairParts(g) {
  if (!g.as || !g.extras?.some(x => !x.written && (x.theme?.length || 0) > 4 * stepsOf(g))) return;
  const original = factory(g.as);
  if (original && stepsOf(original) > stepsOf(g)) refitParts(g,stepsOf(original));
}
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
/** a genre of yours that is not the one open: saving under its name would replace it @param {string} name */
const othersGenre = name => isOwn(name) && name !== D().gsel;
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
const mine = name => { let n = String(name || 'GENRE').toUpperCase().slice(0, 19) + ' MINE', k = 2; while (isFactory(n) || isOwn(n)) n = String(name).toUpperCase().slice(0, 17) + ' MINE ' + k++; return n; };
const BLANK = () => /** @type {BandGenre} */ ({ name: 'MY GENRE', family: 'YOURS', bpm: 120, swing: 0, key: 0, meter: '44', mode: 'AEO', subj: 'AEO', follow: 'DEG', chord: 'PLAIN', plan: 'SONG',
  secbars: 16, hold: 0, anchor: 0, keys: 'STAB', walk: 0, sent: 'VARY', kit: 'STD', cycles: [[0, 5, 3, 4], [3, 4, 0, 0], [5, 3, 0, 4]], cycleNames: [null, null, null],
  sounds: ['DRUM:DRUM KIT', 'ANALOG:SUB BASS', 'FM6:ORGAN', 'ANALOG:PLUCK'], who: ['BASS', 'KEYS', 'SYNTH'], look: ['KEYS', 'SYNTH'], amp: 'NONE', flags: [],
  drums: { K: 'x...x...x...x...', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, themes: ['1-..1-..5-..1-..', '..3-..3-..3-..3-', '5-3-1---5-6-5---'],
  glue: 4, trim: [0, 0, 0, 0], tone: [0, 0, 0, 0], colour: [], x: 0.5, y: 0.5, placed: 'map', order: 0, parent: null, kin: [], year: new Date().getFullYear(), place: '', yearSource: 'common' });
/** @param {BandGenre} g */
const open = g => { const d = /** @type {BandGenre} */ (clone(g)); const n = stepsOf(d), fitN = (/** @type {string} */ t) => fit(t, n * barsOf(t, n)); d.themes = [0, 1, 2].map(i => fitN((d.themes || [])[i])); d.drums = Object.assign({}, d.drums || {}); d.cycles = (d.cycles || [[0, 0, 0, 0]]).slice(0, 3).map(c => c.slice()); while (d.cycles.length < 3) d.cycles.push(d.cycles[0].slice());
  repairParts(d);
  if (d.tunes) d.tunes.forEach(l => l.forEach(x => { x.text = fitN(x.text); }));
  if (d.progs) delete d.changes;   // (its progressions say their own chords. Without them the changes stay as the catalog has them until a chord is edited: pinProgression)
  if (d.progs || d.tunes || d.beats) settle(d, null);
  if (draft()) remember();
  D().gpull = null; D().g = d; D().gbase = JSON.stringify(d); D().gdirty = 0; D().gv = 0; if (!(D().gt >= 0 && D().gt < 3)) D().gt = 0; D().gsec = 0; D().gredo = []; D().gsi = -1; D().gprog = D().gtune = D().gbeat = 0; D().gdref = null; };
// ---- a genre's named parts (section 49): any number of progressions, themes a chair and drum bars, and what each of
// its sections plays. The draft keeps them (g.progs, g.tunes, g.beats) only where it has more than its cycles, themes
// and drums say; the first three progressions, each chair's first theme and the first drum bar are kept in those too
// (settle), so a genre without more is exactly as it was, and what reads the cycles, themes and drums reads them still.
const PROG_NAMES = ['VERSE', 'CHORUS', 'BRIDGE'], CHAIRS = ['bass', 'keys', 'lead'], PART_MAX = 16;
/** every genre's parts, filled in @param {BandGenre} g */
const partsOf = g => band().genreParts(g);
const bpbOf = (/** @type {BandGenre} */ g) => band().barBeats(g.meter);
/** a chord as kept: its degree, its quality and beats only where not the genre's own and a bar @param {{ deg: number, q?: string, beats?: number, alt?: number }} c @param {number} bpb @returns {BandGenreChord} */
const keptChord = (c, bpb) => Object.assign({ deg: clamp(c.deg | 0, 0, 6) }, c.q ? { q: String(c.q) } : {}, c.alt ? { alt: c.alt } : {}, c.beats && Math.abs(c.beats - bpb) > 1e-9 ? { beats: c.beats } : {});
/** the draft's themes and drum bars written out, to change (its progressions: ownProgs, for an edit of a chord alone) @param {BandGenre} g */
const ownParts = g => { const P = partsOf(g);
  if (!g.tunes) g.tunes = P.tunes; if (!g.beats) g.beats = P.beats; return /** @type {Required<BandGenre>} */ (g); };
/** the draft's progressions written out, to change, with the chords FROM has (the draft itself, or its take at a seed) @param {BandGenre} g @param {BandGenre} [from] */
const ownProgs = (g, from = g) => { const bpb = bpbOf(g);
  if (!g.progs) g.progs = partsOf(from).progs.map(p => ({ name: p.name, chords: p.chords.map(c => keptChord(c, bpb)) }));
  return ownParts(g); };
const J = (/** @type {any} */ x) => JSON.stringify(x === undefined ? null : x);
/** the old fields as they were before an edit @param {BandGenre} g */
const oldOf = g => ({ cy: J(g.cycles), cn: J(g.cycleNames), th: J(g.themes), dr: J(g.drums), ch: [0, 1, 2].map(i => J(g.changes?.[i])), cc: [0, 1, 2].map(i => J(g.choose?.cycles?.[i])) });
/** after an edit: what a command wrote to the cycles, themes or drums goes to the first parts; the first parts are
 * written back to them; parts no more than those are dropped; a section's default left unsaid @param {BandGenre} g @param {ReturnType<typeof oldOf> | null} was */
const settle = (g, was) => {
  const bpb = bpbOf(g);
  if (was) {
    const cy0 = JSON.parse(was.cy) || [], cn0 = JSON.parse(was.cn) || [], th0 = JSON.parse(was.th) || [];
    if (g.progs) for (let i = 0; i < 3 && i <= g.progs.length; ++i) { const c = (g.cycles || [])[i], nm = (g.cycleNames || [])[i];
      if (c && J(c) !== J(cy0[i])) g.progs[i] = { name: nm || (g.progs[i] && g.progs[i].name) || PROG_NAMES[i], chords: c.map(d => ({ deg: d })) };
      else if (nm && J(nm) !== J(cn0[i]) && g.progs[i]) g.progs[i].name = nm; }
    if (g.tunes) [0, 1, 2].forEach(c => { if (J(g.themes[c]) !== J(th0[c])) g.tunes[c][0].text = g.themes[c]; });
    if (g.beats && J(g.drums) !== was.dr) g.beats[0].lanes = clone(g.drums || {});
  }
  if (g.progs) { g.cycleNames = g.cycleNames || [null, null, null];
    for (let i = 0; i < 3; ++i) { const p = g.progs[i] || g.progs[0], degs = band().progBars(p, g.meter).degs;
      if (!g.choose?.cycles?.[i] && J(g.cycles[i]) !== J(degs)) g.cycles[i] = degs;
      if ((g.cycleNames[i] || PROG_NAMES[i]) !== p.name) g.cycleNames[i] = p.name === PROG_NAMES[i] ? null : p.name; } }
  for (const [k, i] of /** @type {['melody' | 'bassline' | 'comping', number][]} */ ([['bassline', 0], ['comping', 1], ['melody', 2]])) if (g[k] && g.tunes?.[i]?.length > 1) delete g[k];
  if (g.tunes) g.themes = [0, 1, 2].map(c => g.tunes[c][0].text);
  if (g.beats && g.beats.length > 1) releasePlayer(g, 3);
  if (g.beats && J(g.drums) !== J(g.beats[0].lanes)) g.drums = clone(g.beats[0].lanes);
  if (g.progs && g.progs.length === 3 && g.progs.every((p, i) => p.name === ((g.cycleNames || [])[i] || PROG_NAMES[i]) && p.chords.every(c => !c.q && !c.alt && (c.beats == null || Math.abs(c.beats - bpb) < 1e-9)))) {
    // (three plain ones again: a cycle the seed chooses is chosen still, while these are the chords it chose. Else they are written)
    const shown = g.progs.map(p => band().progBars(p, g.meter).degs), free = g.choose?.cycles;
    delete g.progs;
    if (free && [0, 1, 2].some(i => free[i])) {
      const rolled = band().rollGenre(g, D().gseed);
      shown.forEach((degs, i) => { if (free[i] && J(rolled.cycles?.[i]) !== J(degs)) { g.cycles[i] = degs; delete free[i]; } });
    }
  }
  if (g.progs) delete g.changes;
  if (g.tunes?.every(l => l.length === 1 && l.every(x => x.name === 'A' && !x.accent && !x.slide))) delete g.tunes;
  if (g.beats && g.beats.length === 1 && g.beats[0].name === 'A') delete g.beats;
  for (const q of g.sections || []) { if (q.prog != null && q.prog === -1) delete q.prog; if (q.beat != null && q.beat === -1) delete q.beat; if (q.tunes && q.tunes.every(x => x === -1)) delete q.tunes; }
};
// A draft and its selection travel together, including across Open, Blank, From Song and another take.
const snapshot = (key = '') => {
  const { g, gsel, gdirty, gview, gt, gv, gsec, gsi, gprog, gtune, gbeat, gdref, gbase, gseed } = D();
  return { key, g: JSON.stringify({ g, gsel, gdirty, gview, gt, gv, gsec, gsi: gsi ?? -1,
    gprog: gprog ?? 0, gtune: gtune ?? 0, gbeat: gbeat ?? 0, gdref: gdref ?? null, gbase, gseed, gpull:D().gpull??null }) };
};
const remember = (key = '') => {
  const u = D().gundo ??= [];
  if (!key || u.at(-1)?.key !== key) { u.push(snapshot(key)); if (u.length > 100) u.shift(); }
  D().gredo = [];
};
const restore = (redo = false) => {
  const entry = (redo ? D().gredo : D().gundo)?.pop();
  if (!entry) return;
  (redo ? (D().gundo ??= []) : (D().gredo ??= [])).push(snapshot());
  const before = draft()?.sections || [];
  Object.assign(D(), JSON.parse(entry.g));
  // (the section heard may stand in another place now)
  const after = draft()?.sections || [];
  heardMoves(i => { if (J(after[i]) === J(before[i])) return i; const k = after.findIndex(q => J(q) === J(before[i])); return k >= 0 ? k : i; });
};
/** change the genre being designed: one step of its own undo, or of the drag that made the last (key: a control's, as C.exec's merge) @param {(g: BandGenre) => void} f @param {string | null} [key] */
const edit = (f, key) => { const g = draft(); if (!g) return; remember(key || '');
  const was = oldOf(g), meter = g.meter; f(g);
  // (a cycle written over is what its bars play: the catalog's changes of it go, and its choices, unless the edit wrote those too)
  const cycles = JSON.parse(was.cy) || [];
  for (let i = 0; g.changes && i < 3; ++i) if (J(g.cycles[i]) !== J(cycles[i])) {
    if (J(g.changes[i]) === was.ch[i]) g.changes[i] = null;
    if (g.choose?.cycles && J(g.choose.cycles[i]) === was.cc[i]) delete g.choose.cycles[i];
  }
  if (g.progs || g.tunes || g.beats || (g.sections || []).some(q => q.prog != null || q.tunes != null || q.beat != null)) settle(g, was);
  // Compare after settling, including edits through the named palette.
  // A script also writes the empty placeholders for generated themes.
  const before = JSON.parse(was.th) || [];
  if (meter === g.meter) for (let t = 0; t < 3; t++) {
    if (g.themes[t] !== before[t] && /[1-9a-i]/.test(g.themes[t])) releasePlayer(g, t);
  }
  D().gdirty = 1; refreshHear(); };
const has = () => !!draft();
/** a dial of the players (ui/genre-dials.js), by its name @returns {any} */
const dialOf = (/** @type {unknown} */ name) => (/** @type {any} */ (window).S88GenreDials?.DIALS || {})[String(name)] || null;

// A stroke is one change to the players, even across several dials. Keep
// explicit rests in the draft so a newly drawn dial can be moved back again.
/** @param {unknown} shape @returns {shape is Record<string,number>} */
function validContour(shape){
  return !!shape && typeof shape==='object' && !Array.isArray(shape) && Object.keys(shape).length>0 &&
    Object.entries(shape).every(([name,v])=>dialOf(name)?.name===name && Number.isInteger(v) && v>=0 && v<=100);
}
/** @param {Record<string,number>} shape @param {string|null} [merge] */
function contour(shape,merge){
  edit(g=>{ g.dials={...g.dials,...shape}; },merge);
}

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
/** a theme's accents and slides as its line says them, a step a character: "" leaves the player to choose @param {BandGenreTune} x */
const marksOf = x => x.slide ? [Q(x.accent || ''), Q(x.slide)] : x.accent ? [Q(x.accent)] : [];
/** a genre's named parts beyond its cycles, themes and drums, as its script says them (none for a genre without) @param {BandGenre} g @returns {string[]} */
const partLines = g => {
  const out = /** @type {string[]} */ ([]), bpb = bpbOf(g);
  /** @type {BandGenreProg[] | null} */
  const progs = g.progs || (g.changes ? partsOf(g).progs : null);
  if (progs) { progs.forEach((p, i) => out.push('prog(' + [i, Q(p.name), Q(chordsText(p.chords, bpb))].join(', ') + ')')); for (let i = 2; i >= progs.length; --i) out.push('dropprog(' + i + ')'); }
  if (g.tunes) g.tunes.forEach((l, c) => l.forEach((x, k) => out.push('theme(' + [Q(CHAIRS[c]), k, Q(x.name), Q(x.text), ...marksOf(x)].join(', ') + ')')));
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
  'played', 'returns', 'words', 'into', 'wait', 'console', 'room', 'era', 'space', 'stage3d', 'performer', 'actions', 'writtenBars', 'transform', 'qualities', 'notation', 'canvas', 'performance', 'vocal', 'tuning', 'score'];
// the fields only `field` can write, for a genre changed from the one it came from
const FIELD_KEYS = ['free', 'written', 'mutes', 'loops', 'opens', 'chop', 'room', 'era', 'space', 'stage3d', 'performer', 'actions', 'writtenBars', 'transform', 'qualities', 'notation', 'canvas', 'performance', 'vocal'];
const FIELD_ONLY = ['drums.loop', 'lead.phrases', 'lead.line', 'lead.chop', 'lead.vocal', 'console', 'room', 'era', 'score', 'tuning',
  ...['bass', 'chords', 'lead'].flatMap(m => [m + '.mute', m + '.loop', m + '.opens', m + '.depth', m + '.height', m + '.mic', m + '.mic_near', m + '.space_lfo']),
  ...['repeats', 'dynamics', 'accents', 'strums', 'room'].map(k => 'played.' + k),
  ...['lead', 'bass', 'chords', 'drums', 'last', 'harmony', 'turn'].map(k => 'returns.' + k),
  ...['ir', 'stage', 'size', 'walls', 'ear', 'aspect'].map(k => 'space.' + k),
  ...['profile', 'amount', 'ornament', 'timing', 'articulation'].map(k => 'performer.' + k),
  'actions', 'transform.steps',
  ...['energy', 'complexity', 'tension', 'groove', 'space', 'warmth'].map(k => 'qualities.' + k),
  ...['font', 'accidentals', 'repeats'].map(k => 'notation.' + k),
  ...['paper', 'density'].map(k => 'canvas.' + k),
  ...['mode', 'fours', 'tap_bars'].map(k => 'performance.' + k)];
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
  const S = window.S88GenreSpl, f = S.FIELD(path); if (!f) return [null, 'No field is called ' + path];
  if (path === 'meter') { g = clone(g); typedMeter(g, value ?? S.PLAIN.meter); }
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
    ...(g.motion || []).map(x => x.part
      ? 'design.genre.motion member=' + x.m + ' type=' + Q(x.type) +
        ' part=' + Q(x.part) + ' low=' + x.low + ' high=' + x.high
      : 'motion_insert(' + [x.m, Q(x.type), x.low, x.high].join(', ') + ')'),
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
  { id: 'design.genre.open', whyNot: (_c, a) => 'There is no genre called ' + a.name, args: { name: 'str', listen:'bool?' }, label: 'OPEN A GENRE', icon: 'pBand', when: (_c, a) => !!factory(String(a.name)) || isOwn(String(a.name)),
    tip: (_c, a) => isOwn(String(a.name)) ? 'Open ' + a.name : 'Copy ' + (a.name || 'a genre') + ' as yours',
    gen: (_c, r) => { const l = band().genres(); return l.length ? { name: l[rnd(r, l.length)].name } : null; },
    run: (_c, a) => { const n = String(a.name), o = own().find(g => g.name === n), f = o || factory(n); if (!f) return; open(f); const d = draft(); if (!d) return; if (!o) { d.name = mine(n); d.parent = n; d.own = 1; d.as = n; } D().gbase = JSON.stringify(d); D().gsel = n; return a.listen ? cue(null) : undefined; } },
  { id: 'design.genre.blank', args: {}, label: 'A NEW GENRE', icon: 'plus', tip: 'Blank genre', gen: () => ({}), run: () => { open(BLANK()); D().gsel = ''; } },
  { id: 'design.genre.search', args: { value: 'str' }, label: 'FIND A GENRE', noIcon: 'text', tip: 'Show the genres whose names have these letters',
    gen: (c, r) => ({ value: ['HOUSE', 'DUB', 'JAZZ', ''][rnd(r, 4)] }), run: (c, a) => { D().gq = String(a.value || '').toUpperCase().slice(0, 24); } },
  { id: 'design.genre.drum', whyNot: () => has() ? 'Choose a drum and a step of the beat' : 'Open a genre first', args: { lane: 'str', step: 'int' }, label: 'A DRUM STEP', noIcon: 'a grid cell', when: (c, a) => has() && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(draft()),
    tip: (c, a) => (a.lane === undefined ? 'Hit, accent, nothing' : (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', step ' + ((a.step | 0) + 1)),
    gen: (c, r) => has() ? { lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(draft())) } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g), l = String(a.lane), s = fit(g.drums[l], n), i = a.step | 0, ch = s[i], nx = ch === 'x' ? 'X' : ch === 'X' ? '.' : 'x';
      const t = s.slice(0, i) + nx + s.slice(i + 1); if (/^\.+$/.test(t)) delete g.drums[l]; else g.drums[l] = t; }) },
  { id: 'design.genre.note', whyNot: () => has() ? 'Choose a step of the tune, and a note of the scale' : 'Open a genre first', args: { t: 'int', step: 'int', value: 'str' }, label: 'A THEME STEP', noIcon: 'a grid cell', when: (c, a) => has() && a.t >= 0 && a.t < 3 && a.step >= 0 && a.step < themeSteps(a.t | 0) && NOTE_CHARS.has(String(a.value)),
    tip: (c, a) => a.value === undefined ? 'Note, again a rest' : (String(a.value) === '-' ? 'Hold' : String(a.value) === '.' ? 'Rest' : 'Degree ' + String(a.value).toUpperCase()) + ', step ' + ((a.step | 0) + 1),
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 3); return { t, step: rnd(r, themeSteps(t)), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g => { const s = fitT(g, g.themes[a.t | 0]), i = a.step | 0, v = String(a.value); g.themes[a.t | 0] = s.slice(0, i) + (s[i] === v ? '.' : v) + s.slice(i + 1); }) },
  { id: 'design.genre.take', whyNot: () => has() ? 'The library has no such one' : 'Open a genre first', args: { t: 'int', name: 'str' }, label: (c, a) => a.name ? String(a.name) : 'FROM THE LIBRARY', icon: 'pPattern', when: (c, a) => has() && a.t >= 0 && a.t < 4 && !!libRec(a.t | 0, String(a.name)),
    tip: (c, a) => { const r = libRec(a.t | 0, String(a.name)); return r ? 'Take ' + r.name + ' as the ' + ['drums', 'bass theme', 'keys theme', 'lead theme'][a.t | 0] + ': ' + r.text : 'A pattern of THE LIBRARY'; },
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 4), l = libFor(t); return l.length ? { t, name: l[rnd(r, l.length)].name } : null; },
    run: (c, a) => { const r = libRec(a.t | 0, String(a.name)); if (!r) return; const t = a.t | 0;
      edit(g => { const n = stepsOf(g); if (t === 0) { const o = lanesOf(String(r.text)); g.drums = {}; for (const k of Object.keys(o)) { const s = fit(o[k], n); if (/[xX]/.test(s)) g.drums[k] = s; } }
        else g.themes[t - 1] = fitT(g, String(r.text)); });
      Host.say('Took ' + r.name); } },
  { id: 'design.genre.type', whyNot: () => has() ? 'Choose the bass, the chords or the tune' : 'Open a genre first', args: { t: 'int', value: 'str' }, label: (c, a) => a.t === undefined ? 'TYPE A THEME' : 'TYPE THE ' + (THEMES[a.t | 0] || 'THEME'), icon: 'rename', when: (c, a) => has() && a.t >= 0 && a.t < 3,
    tip: 'Theme as text: 1-9, a-c, . rest, - hold',
    prompt: { title: 'TYPE A THEME', text: 'A step a character: 1-9, a-c, . or -', value: (c, a) => (draft() || { themes: [] }).themes[a.t | 0] || '', max: 40 },
    gen: (c, r) => ({ t: rnd(r, 3), value: '1-..5-..3-..1---' }),
    run: (_c, a) => edit(g => { const v = [...String(a.value || '')].filter(ch => NOTE_CHARS.has(ch)).join(''), n = stepsOf(g); g.themes[a.t | 0] = fit(v, n * clamp(Math.ceil(v.length / n), 1, 4)); refitVars(g, a.t | 0); }) },
  // a theme of one bar or two: two repeats the first, one keeps the first
  { id: 'design.genre.length', whyNot: () => has() ? 'Choose the bass, the chords or the tune' : 'Open a genre first', args: { t: 'int' }, label: (c, a) => a.t === undefined ? 'A THEME\'S BARS' : (barsOf((draft() || { themes: [] }).themes[a.t | 0]) > 1 ? 'ONE BAR' : 'TWO BARS'), icon: 'steps', when: (c, a) => has() && a.t >= 0 && a.t < 3,
    tip: (c, a) => barsOf((draft() || { themes: [] }).themes[a.t | 0]) > 1 ? 'One bar' : 'Two bars', gen: (c, r) => has() ? { t: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g), s = fitT(g, g.themes[a.t | 0]); g.themes[a.t | 0] = barsOf(s) > 1 ? s.slice(0, n) : s + s; refitVars(g, a.t | 0); }) },
  { id: 'design.genre.cycle', whyNot: () => has() ? 'The chords have no such bar' : 'Open a genre first', args: { c: 'int', bar: 'int', value: 'int' }, label: (c, a) => (a.c === undefined ? 'A SECTION\'S' : SECTIONS[a.c | 0] || 'A') + ' CHORD', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.c >= 0 && a.c < 3 && a.bar >= 0 && a.bar < g.cycles[a.c | 0].length; },
    tip: (c, a) => a.c === undefined ? 'A bar\'s chord' : (SECTIONS[a.c | 0] || '') + ', bar ' + ((a.bar | 0) + 1),
    get: (c, a) => { const g = draft(); return g ? (g.cycles[a.c | 0] || [])[a.bar | 0] | 0 : 0; }, opts: () => DEGREES.map((d, i) => ({ label: d, tip: 'The chord on degree ' + (i + 1) })),
    gen: (c, r) => has() ? { c: rnd(r, 3), bar: 0, value: rnd(r, 7) } : null,
    run: (c, a) => edit(g => { g.cycles[a.c | 0][a.bar | 0] = clamp(a.value | 0, 0, 6); g.cycleNames = [null, null, null]; }) },
  { id: 'design.genre.bars', whyNot: () => has() ? 'There are three rounds of chords' : 'Open a genre first', args: { c: 'int', value: 'int' }, label: (c, a) => (a.c === undefined ? 'A SECTION\'S' : SECTIONS[a.c | 0] || 'A') + ' CYCLE', noIcon: 'a choice', when: (c, a) => has() && a.c >= 0 && a.c < 3,
    tip: 'Chord cycle length',
    get: (c, a) => { const g = draft(); return g ? [2, 4, 8].indexOf(g.cycles[a.c | 0].length) : 1; }, opts: () => [2, 4, 8].map(n => ({ label: n + ' BARS', tip: n + ' chords' })),
    gen: (c, r) => has() ? { c: rnd(r, 3), value: rnd(r, 3) } : null,
    run: (c, a) => edit(g => { const n = [2, 4, 8][clamp(a.value | 0, 0, 2)], cy = g.cycles[a.c | 0]; g.cycles[a.c | 0] = Array.from({ length: n }, (_, i) => cy[i % cy.length]); }) },
  { id: 'design.genre.pick', args: { f: 'str', value: 'int|str' }, label: (_c, a) => (choiceOf(String(a.f)) || { label: 'A SETTING' }).label, noIcon: 'a choice', when: (_c, a) => {
      if (!has()) return false;
      const q = choiceOf(String(a.f));
      if (!q) return false;
      if (a.value == null || typeof a.value === 'number') return true;
      const v = String(a.value).trim().toUpperCase();
      return q.list.some((x, i) => x.toUpperCase() === v || (q.names && q.names[i] && q.names[i].toUpperCase() === v));
    },
    whyNot: (_c, a) => {
      if (!has()) return 'Open a genre first';
      const q = choiceOf(String(a.f));
      return q ? `Choose one of: ${q.list.join(', ')}` : 'Name a setting such as mode, meter, key, or plan';
    },
    tip: (_c, a) => (choiceOf(String(a.f)) || { tip: 'Choose one setting of the genre' }).tip,
    get: (_c, a) => { const q = choiceOf(String(a.f)), g = /** @type {Record<string, any> | null} */ (draft()); if (!q || !g) return 0; const v = q.f === 'key' ? KEYS[g.key | 0] : String(g[q.f]); return Math.max(0, q.list.indexOf(v || '')); },
    opts: (_c, a) => { const q = choiceOf(String(a.f)); return q ? q.list.map((v, i) => ({ label: (q.names && q.names[i]) || v, tip: q.tip })) : []; },
    gen: (_c, r) => { const q = CHOICES[rnd(r, CHOICES.length)]; return has() && q ? { f: q.f, value: rnd(r, q.list.length) } : null; },
    run: (_c, a) => edit(g => {
      const q = /** @type {NonNullable<ReturnType<typeof choiceOf>>} */ (choiceOf(String(a.f)));
      let idx = typeof a.value === 'number' ? a.value | 0 : -1;
      if (typeof a.value === 'string') {
        const wanted = a.value.trim().toUpperCase();
        idx = q.list.findIndex((x, i) => x.toUpperCase() === wanted || (q.names && q.names[i] && q.names[i].toUpperCase() === wanted));
      }
      const v = q.list[clamp(idx, 0, q.list.length - 1)] || '', G = /** @type {Record<string, any>} */ (g);
      if (q.f === 'meter') setMeter(g, v); else if (q.f === 'key') g.key = KEYS.indexOf(v); else if (q.f === 'secbars') g.secbars = +v; else { if (G[q.f] !== v) { if (q.f === 'plan') delete g.form; if (q.f === 'mode') delete g.scale; } G[q.f] = v; }
    }) },
  { id: 'design.genre.num', whyNot: () => has() ? 'A genre has no such setting' : 'Open a genre first', args: { f: 'str', value: 'num' }, label: (c, a) => (/** @type {Record<string, { label: string }>} */ (NUMS)[String(a.f)] || { label: 'TEMPO AND SWING' }).label, noIcon: 'a number',
    when: (c, a) => has() && String(a.f) in NUMS, tip: (c, a) => (/** @type {Record<string, { tip: string }>} */ (NUMS)[String(a.f)] || { tip: 'Tempo, swing' }).tip,
    get: (c, a) => { const g = /** @type {Record<string, any> | null} */ (draft()); return g ? +g[String(a.f)] || 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'bpm' : 'swing', value: 60 + rnd(r, 80) } : null,
    run: (_c, a, o) => edit(g => { const q = /** @type {Record<string, { min: number, max: number }>} */ (NUMS)[String(a.f)]; /** @type {Record<string, any>} */ (g)[String(a.f)] = Math.round(clamp(+a.value || 0, q.min, q.max)); if (a.f === 'bpm') { delete g.bpmLo; delete g.bpmHi; } if (a.f === 'swing' && g.feel) {
        if (g.choose) delete g.choose.swing;
        g.feel = { swing: clamp(50 + Math.round(g.swing / 4), 50, 75), div: g.feel.div };
      } }, o?.merge) },
  { id: 'design.genre.density', args: { value: 'int' }, label: 'DENSITY', noIcon: 'a place in the genre cube', when: has, whyNot: () => 'Open a genre first',
    tip: 'Drum hits a bar, the weakest taken away first, the strongest gaps filled first',
    get: () => density(draft()),
    gen: (c, r) => has() ? { value: rnd(r, D16 + 1) } : null,
    run: (c, a, o) => edit(g => { g.drums = sweep(g, +a.value || 0); }, o?.merge) },
  // ---- a set list (or a lesson order): a path of the song's PATHS library standing on the factory's genres in the
  // cube, a genre a place, eight bars of each (docs/HIG.md 13). WANDER walks one from here; REC and RETRACE take the
  // genres the point passed; a click on a genre in the cube adds it (paths.save, the page's)
  { id: 'design.genre.wander', args: { seed: 'int?' }, label: 'WANDER', short: 'WANDER', icon: 'random', when: (c, a) => has() && setRoom(c.s),
    whyNot: (c, a) => has() ? 'The library holds ' + window.S88.LIB_PATHS + ' paths' : 'Open a genre first',
    tip: 'A set list of six genres walked from this one, each the nearest not yet played',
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
  { id: 'design.genre.sound', whyNot: () => has() ? 'Choose a player who has sounds to choose from' : 'Open a genre first', args: { m: 'int', value: 'int' }, label: (c, a) => a.m === undefined ? 'A MEMBER\'S SOUND' : MEMBERS[a.m | 0] || 'A SOUND', noIcon: 'a choice', when: (c, a) => has() && a.m >= 0 && a.m < 4 && soundsOf(a.m | 0).length > 0,
    tip: (c, a) => (a.m === undefined ? 'A member\'s' : ['The drums\'', 'The bass\'s', 'The keys\'', 'The lead\'s'][a.m | 0] || 'A member\'s') + ' sound: the engine, then its preset',
    get: (c, a) => { const g = draft(); return g ? Math.max(0, soundsOf(a.m | 0).indexOf(g.sounds[a.m | 0])) : 0; },
    opts: (c, a) => soundsOf(a.m | 0).map(s => ({ label: s, tip: s.startsWith('PATCH:') ? 'Use the ' + s.slice(6) + ' preset' : 'The ' + s.split(':')[0] + ' engine\'s ' + (s.split(':')[1] || '') })),
    gen: (c, r) => has() ? { m: rnd(r, 4), value: rnd(r, Math.max(1, soundsOf(0).length)) } : null,
    run: (_c, a) => edit(g => { const l = soundsOf(a.m | 0); const v = l[clamp(a.value | 0, 0, l.length - 1)]; if (v) { g.sounds = g.sounds.slice(); g.sounds[a.m | 0] = v; if (g.choose?.sounds) delete g.choose.sounds[a.m | 0]; } }) },
  // ---- the whole of a genre by plain arguments (roadmap 5, spec 54 step 6): what a genre's script says (ui/spl/libraries/genres.spl,
  // ui/spl/genres/*.spl; tools/genres.js writes ui/genres.json from them). A script and the screen share these.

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
  { id: 'design.genre.feel', args: { swing: 'int', on: 'int' }, label: 'THE FEEL', noIcon: 'typed', when: (c, a) => has() && (a.on === undefined || a.on === 8 || a.on === 16), whyNot: () => 'Open a genre first',
    tip: 'Swing, 50 even to 75, on eighths or sixteenths', gen: (c, r) => has() ? { swing: 50 + rnd(r, 20), on: rnd(r, 2) ? 8 : 16 } : null,
    run: (c, a) => edit(g => { g.feel = { swing: clamp(a.swing | 0, 50, 75), div: a.on === 8 ? 8 : 16 }; }) },
  { id: 'design.genre.idiom', args: { value: 'str' }, label: 'WHOSE IDIOMS IT KEEPS', noIcon: 'typed', when: (c, a) => has() && (a.value === undefined || isFactory(String(a.value))), whyNot: () => 'Open a genre first, and name one of the factory\'s',
    tip: 'Keep another genre\'s kind of drummer, singer, form and mix', gen: () => has() ? { value: 'HOUSE' } : null,
    run: (c, a) => edit(g => { const f = /** @type {Record<string, any>} */ (factory(String(a.value))), G = /** @type {Record<string, any>} */ (g); for (const k of IDIOM) if (f[k] === undefined) delete G[k]; else G[k] = clone(f[k]); G.as = f.name; }) },
  { id: 'design.genre.lyrics', args: { part: 'str', value: 'str' }, label: 'EDIT LYRICS', noIcon: 'text',
    when: (_c,a) => has() && ['verse','chorus','bridge'].includes(a.part) && !!String(a.value ?? 'x').trim(),
    whyNot: () => 'Write at least one line', tip: 'One line per phrase. Separate syllables with hyphens.',
    gen: () => has() ? {part:'verse', value:'one more sun-rise'} : null,
    run: (_c,a) => edit(g => {
      const {lang,text} = band().lyricBankOf(g);
      const lines = String(a.value).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      g.words = {lang,text:{...clone(text), [a.part]:lines}};
    }) },
  { id: 'design.genre.parameter', whyNot: () => has() ? 'A genre has no such setting' : 'Open a genre first', args: { path: 'str', slot: 'str?', value: 'any' }, label: 'EDIT GENRE RULE', noIcon: 'typed',
    when: (_c,a) => has() && !!window.S88GenreSpl?.FIELD(String(a.path)),
    tip: (_c,a) => window.S88GenreSpl?.FIELD(String(a.path))?.about || 'Change a rule while keeping the pattern bank',
    gen: () => has() ? { path:'feel.loose', value:true } : null,
    run: (_c,a,o) => {
      const open = draft(); if (!open) return;
      const g = clone(open);
      repairParts(g);
      if (a.path === 'meter') typedMeter(g, a.value);
      window.S88GenreSpl.revise(g, fieldsOf(g), a.path, a.slot, a.value, { tuning: (/** @type {string} */ n) => window.S88D.tuningNamed(n) });
      edit(target => {
        for (const key of Object.keys(target)) if (!Object.hasOwn(g,key)) Reflect.deleteProperty(target,key);
        Object.assign(target,g);
      }, o?.merge);
    } },
  { id: 'design.genre.field', args: { path: 'str', value: 'any' }, label: 'ANY FIELD OF ITS SCRIPT', noIcon: 'typed', when: (c, a) => has() && !!window.S88GenreSpl && (a.path === undefined || !!window.S88GenreSpl.FIELD(String(a.path))), whyNot: () => 'Open a genre first, and name a field such as lead.chop',
    tip: (c, a) => (a.path && window.S88GenreSpl?.FIELD(String(a.path)) || { about: 'Any field a genre\'s script has, by its path: lead.chop, bass.mute, form.sections. No value puts it back' }).about,
    gen: (c, r) => has() ? [{ path: 'lead.chop', value: 'often' }, { path: 'bass.loop', value: 6 }, { path: 'chords.opens', value: 8 }, { path: 'lead.mute', value: true }][rnd(r, 4)] : null,
    run: (c, a) => { const [made, wrong] = withField(/** @type {BandGenre} */ (draft()), String(a.path), a.value ?? null); if (!made) { Host.say(wrong); return; }
      edit(g => { const G = /** @type {Record<string, any>} */ (g), M = /** @type {Record<string, any>} */ (made); Object.assign(G, M); for (const k of FIELD_KEYS.concat(IDIOM)) if (!(k in M)) delete G[k]; }); } },
  { id: 'design.genre.drums', args: { value: 'str' }, label: 'THE DRUMS, TYPED', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'The drum pattern as text: lane letters K S C H O T R B, x a hit, X an accent',
    gen: (c, r) => has() ? { value: ['Kx...x...x...x... S....x.......x...', 'Kx.....x...x..... S....x.......x... Hx.x.x.x.x.x.x.x.', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { const n = stepsOf(g); g.drums = {}; for (const m of String(a.value).matchAll(/([KSCHOTRB])\s*([.xX]+)/g)) { const s = fit(m[2], n); if (/[xX]/.test(s)) g.drums[m[1]] = s; } }) },
  { id: 'design.genre.lane', whyNot: () => has() ? 'Write hits as x and rests as a dot' : 'Open a genre first', args: { lane: 'str', value: 'str' }, label: (c, a) => a.lane === undefined ? 'A DRUM LANE, TYPED' : 'THE ' + (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', TYPED', noIcon: 'typed',
    when: (c, a) => has() && String(a.lane).length === 1 && LANES.includes(String(a.lane)) && /^[.xX]*$/.test(String(a.value)),
    tip: 'One drum\'s bar as text: x a hit, X an accent, a dot a rest. Empty, no drum', gen: (c, r) => has() ? { lane: LANES[rnd(r, 8)], value: ['x...x...x...x...', '..x...x...x...x.', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { const l = String(a.lane), s = fit(String(a.value), stepsOf(g)); if (/[xX]/.test(s)) g.drums[l] = s; else delete g.drums[l]; }) },
  { id: 'design.genre.chords', whyNot: () => has() ? 'Write one to 16 chords as numbers of the scale' : 'Open a genre first', args: { c: 'int', value: 'str', name: 'str?' }, label: (c, a) => (a.c === undefined ? 'A SECTION\'S' : SECTIONS[a.c | 0] || 'A') + ' CHORDS, TYPED', noIcon: 'typed',
    when: (c, a) => { const d = degreesOf(String(a.value)); return has() && a.c >= 0 && a.c < 3 && !!d && d.length >= 1 && d.length <= 16; },
    tip: (c, a) => 'The chords of ' + (a.c === undefined ? 'a section' : 'the ' + (SECTIONS[a.c | 0] || 'section').toLowerCase()) + ', a bar each, as numerals of the mode: II V I VI',
    gen: (c, r) => has() ? { c: rnd(r, 3), value: ['I VI IV V', 'II V I I', 'I I IV IV I I V V'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { g.cycles[a.c | 0] = /** @type {number[]} */ (degreesOf(String(a.value))); g.cycleNames = [0, 1, 2].map(i => i === (a.c | 0) ? (a.name ? String(a.name).toUpperCase() : null) : (g.cycleNames || [])[i] || null); }) },
  { id: 'design.genre.member', whyNot: () => has() ? 'Choose a player, a sound and a look that there are' : 'Open a genre first', args: { m: 'int', sound: 'str?', pin: 'bool?', who: 'str?', look: 'str?', trim: 'int?', tone: 'int?' }, label: (_c, a) => a.m === undefined ? 'A MEMBER' : ['THE DRUMMER', 'THE BASS', 'THE KEYS', 'THE LEAD'][a.m | 0] || 'A MEMBER', noIcon: 'typed',
    when: (c, a) => {
      const sound = String(a.sound || '');
      if (!has() || a.m < 0 || a.m >= 4 || (a.who !== undefined && a.m < 1) || (a.look !== undefined && a.m < 2)) return false;
      if (sound.startsWith('KIT:')) return a.m === 0 && !!window.S88Library.named(band().presets().kits, sound.slice(4));
      if (sound.startsWith('PATCH:')) return a.m > 0 && !!window.S88Library.named(band().presets().patches, sound.slice(6));
      return a.sound === undefined || /^[A-Z0-9]+:\S/.test(sound);
    },
    tip: 'A band member: its sound, its chair, its look, its level trim and its tone',
    gen: (c, r) => has() ? { m: rnd(r, 4), trim: rnd(r, 12) - 6, tone: rnd(r, 3) } : null,
    run: (c, a, o) => edit(g => { const m = a.m | 0, four = (/** @type {number[] | undefined} */ l) => [0, 1, 2, 3].map(i => (l || [])[i] | 0);
      if (a.sound !== undefined) { g.sounds = g.sounds.slice(); g.sounds[m] = String(a.sound); if (a.pin && g.choose?.sounds) delete g.choose.sounds[m]; }
      if (a.who !== undefined) { g.who = (g.who || []).slice(); g.who[m - 1] = String(a.who).toUpperCase(); }
      if (a.look !== undefined) { g.look = (g.look || []).slice(); g.look[m - 2] = String(a.look).toUpperCase(); }
      if (a.trim !== undefined) { g.trim = four(g.trim); g.trim[m] = clamp(a.trim | 0, -60, 60); }
      if (a.tone !== undefined) { g.tone = four(g.tone); g.tone[m] = clamp(a.tone | 0, 0, 3); } }, o?.merge) },
  { id: 'design.genre.motion', args: { m: 'int', type: 'str', low: 'int', high: 'int', part: 'str?' }, label: 'INSERT MOTION', noIcon: 'typed',
    when: (c, a) => has() && a.m >= 0 && a.m < 4 && a.low >= 0 && a.low <= 100 && a.high >= 0 && a.high <= 100 &&
      a.type !== 'USER' && band().hasInsert(String(a.type)) &&
      (!a.part || band().hasColour(String(a.type), String(a.part))),
    whyNot: () => 'Choose a member from 0 to 3, a built-in insert and two mix amounts from 0 to 100',
    tip: 'The insert mix follows this part\'s filter sweep or level. OFF removes it',
    gen: () => ({ m: 2, type: 'MODLAB', low: 8, high: 24 }),
    run: (c, a, o) => edit(g => {
      const motion = (g.motion || []).filter(x => x.m !== a.m);
      if (a.type !== 'OFF') motion.push({ m: a.m, type: String(a.type), low: a.low, high: a.high,
        ...(a.part ? { part: String(a.part) } : {}) });
      if (motion.length) g.motion = motion; else delete g.motion;
    }, o?.merge) },
  { id: 'design.genre.colour', whyNot: () => has() ? 'Choose a player and effects that there are' : 'Open a genre first', args: { m: 'int', insert: 'str?', amount: 'int?', mix: 'int?', chorus: 'int?', delay: 'int?', reverb: 'int?', lfo: 'str?', depth: 'int?', sync: 'str?', pan: 'int?' },
    label: (c, a) => (a.m === undefined ? 'A MEMBER\'S' : ['THE DRUMS\'', 'THE BASS\'S', 'THE KEYS\'', 'THE LEAD\'S'][a.m | 0] || 'A MEMBER\'S') + ' COLOUR', noIcon: 'typed',
    when: (c, a) => has() && a.m >= 0 && a.m < 4 && (a.insert === undefined || COL_INSERTS.includes(String(a.insert))) && (a.lfo === undefined || COL_LFOS.includes(String(a.lfo))) && (a.sync === undefined || COL_SYNCS.includes(String(a.sync))),
    tip: 'A member\'s colour: its insert, sends, LFO and place left to right. What is left out stays as it is',
    gen: (c, r) => has() ? { m: rnd(r, 4), insert: COL_INSERTS[rnd(r, COL_INSERTS.length)], amount: rnd(r, 90), mix: 100, chorus: rnd(r, 40), delay: rnd(r, 40), reverb: rnd(r, 60), lfo: COL_LFOS[rnd(r, COL_LFOS.length)], depth: rnd(r, 30), sync: 'FREE', pan: rnd(r, 30) - 15 } : null,
    run: (c, a, o) => edit(g => { const rows = [0, 1, 2, 3].map(i => (g.colour || [])[i] || /** @type {BandColour} */ (COL_NONE.slice()));
      const was = rows[a.m | 0], num = (/** @type {unknown} */ v, /** @type {number} */ i, /** @type {number} */ lo, /** @type {number} */ hi) => v === undefined ? /** @type {number} */ (was[i]) : clamp(Number(v) | 0, lo, hi);
      /** @type {BandColour} */
      const row = [String(a.insert ?? was[0]), num(a.amount, 1, 0, 100), num(a.mix, 2, 0, 100), num(a.chorus, 3, 0, 127), num(a.delay, 4, 0, 127), num(a.reverb, 5, 0, 127), String(a.lfo ?? was[6]), num(a.depth, 7, 0, 100), String(a.sync ?? was[8]), num(a.pan, 9, -100, 100)];
      rows[a.m | 0] = row; g.colour = rows; }, o?.merge) },
  { id: 'design.genre.rule', whyNot: () => has() ? 'A genre has no such setting' : 'Open a genre first', args: { f: 'str', value: 'int' }, label: (c, a) => (/** @type {Record<string, { label: string }>} */ (RULES)[String(a.f)] || { label: 'A RULE OF THE BAND' }).label, noIcon: 'a number', when: (c, a) => has() && String(a.f) in RULES,
    tip: (c, a) => (/** @type {Record<string, { tip: string }>} */ (RULES)[String(a.f)] || { tip: 'A rule the band plays by: hold, anchor, walk or glue' }).tip,
    get: (c, a) => { const g = /** @type {Record<string, any> | null} */ (draft()); return g ? g[String(a.f)] | 0 : 0; },
    gen: (c, r) => has() ? { f: Object.keys(RULES)[rnd(r, 4)], value: rnd(r, 2) } : null,
    run: (c, a) => edit(g => { const q = /** @type {Record<string, { min: number, max: number }>} */ (RULES)[String(a.f)]; /** @type {Record<string, any>} */ (g)[String(a.f)] = clamp(a.value | 0, q.min, q.max); }) },
  { id: 'design.genre.flag', whyNot: () => has() ? 'A genre has no such setting' : 'Open a genre first', args: { name: 'str', on: 'bool?' }, label: (c, a) => a.name ? String(a.name) : 'A HABIT OF THE BAND', noIcon: 'a switch', when: (c, a) => has() && FLAGS.includes(String(a.name)),
    tip: 'A band habit: ' + FLAGS.join(' '), get: (c, a) => { const g = draft(); return !!g && (g.flags || []).includes(String(a.name)); },
    gen: (c, r) => has() ? { name: FLAGS[rnd(r, FLAGS.length)] } : null,
    run: (c, a) => edit(g => { const n = String(a.name), had = (g.flags || []).includes(n), on = a.on === undefined ? !had : !!a.on; if (on !== had) g.flags = on ? (g.flags || []).concat([n]) : g.flags.filter(f => f !== n); }) },
  { id: 'design.genre.origin', whyNot: () => has() ? 'Say how the year is known' : 'Open a genre first', args: { year: 'int', place: 'str?', source: 'str?' }, label: 'WHEN AND WHERE IT BEGAN', noIcon: 'typed', when: (c, a) => has() && (a.source === undefined || YEAR_SOURCES.includes(String(a.source))),
    tip: 'When and where the genre began, and whose date: ' + YEAR_SOURCES.join(' '), gen: (c, r) => has() ? { year: 1900 + rnd(r, 88) } : null,
    run: (c, a) => edit(g => { g.year = a.year | 0; if (a.place) g.place = String(a.place); else delete g.place; g.yearSource = String(a.source || 'common'); }) },
  { id: 'design.genre.map', args: { x: 'num', y: 'num', placed: 'str?' }, label: 'ITS PLACE ON THE MAP', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'The genre\'s place on COMPOSE\'s map, 0 to 1 across and up, and how it got there', gen: (c, r) => has() ? { x: rnd(r, 100) / 100, y: rnd(r, 100) / 100 } : null,
    run: (c, a) => edit(g => { g.x = clamp(+a.x || 0, 0, 1); g.y = clamp(+a.y || 0, 0, 1); g.placed = String(a.placed || 'map'); }) },
  { id: 'design.genre.kin', args: { value: 'str' }, label: 'ITS KIN', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first',
    tip: 'The genres nearest this one, their names with commas between', gen: (c, r) => has() ? { value: ['HOUSE, TECHNO', 'DUB', ''][rnd(r, 3)] } : null,
    run: (c, a) => edit(g => { g.kin = String(a.value).split(',').map(s => s.trim().toUpperCase()).filter(Boolean).slice(0, 64); }) },
  // ---- the views, the themes and their variations, the song's rules, what it is (section 49)
  { id: 'design.genre.view', whyNot: () => has() ? 'There is no such view' : 'Open a genre first', args: { value: 'int' }, label: (c, a) => a.value === undefined ? 'GENRE VIEW' : VIEWS[a.value | 0] || 'GENRE VIEW', noIcon: 'tabs', when: (c, a) => has() && a.value >= 0 && a.value < VIEWS.length,
    tip: (c, a) => ['The form, and the parts each section plays', 'Variations, chance and the seed', 'Settings and sounds', 'Tempo, swing and density as a cube', 'Length, energy, key', 'Rules as SPL', 'Date, place, notes, tags'][a.value | 0] || 'A view of the genre', get: () => D().gview | 0,
    opts: () => VIEWS.map(v => ({ label: v })), gen: (c, r) => has() ? { value: rnd(r, VIEWS.length) } : null, run: (c, a) => { D().gview = a.value | 0; } },
  { id: 'design.genre.seq', whyNot: () => has() ? 'There is no such version of the tune' : 'Open a genre first', args: { t: 'int', v: 'int' }, label: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) ? seqName(g, a.t | 0, a.v | 0) : 'OPEN A THEME'; }, icon: 'magnifier', when: (c, a) => hasSeq(a.t | 0, a.v | 0),
    tip: (c, a) => a.t === undefined ? 'Open a theme or variation' : 'Open ' + (a.v ? 'this variation' : 'the ' + (SEQS[a.t | 0] || '').toLowerCase()),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4); return { t, v: rnd(r, varsOf(g, t).length + 1) }; },
    run: (c, a) => { D().gt = a.t | 0; D().gv = a.v | 0; D().gview = 1; } },
  { id: 'design.genre.zoom', whyNot: () => has() ? 'It is as near, or as far, as it goes' : 'Open a genre first', args: { value: 'int' }, label: (c, a) => (a.value | 0) < 0 ? 'ZOOM OUT' : 'ZOOM IN', icon: 'magnifier', when: (c, a) => has() && (a.value === 1 ? D().gz < 3 : a.value === -1 && D().gz > 0),
    tip: (c, a) => (a.value | 0) < 0 ? 'Show more steps of the tune, smaller' : 'Show fewer steps of the tune, larger', gen: (c, r) => has() ? { value: rnd(r, 2) ? 1 : -1 } : null, run: (c, a) => { D().gz = clamp(D().gz + (a.value | 0), 0, 3); } },
  { id: 'design.genre.cell', whyNot: () => has() ? 'There is no such version of the tune' : 'Open a genre first', args: { t: 'int', v: 'int', step: 'int', value: 'str' }, label: 'A STEP', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && (a.t | 0) < 3 && hasSeq(a.t | 0, a.v | 0) && a.step >= 0 && a.step < seqText(g, a.t | 0, a.v | 0).length && NOTE_CHARS.has(String(a.value)); },
    tip: (c, a) => a.value === undefined ? 'Note, drag to paint' : String(a.value) === '.' ? 'Rest' : String(a.value) === '-' ? 'Hold' : 'Degree ' + String(a.value).toUpperCase(),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 3), v = rnd(r, varsOf(g, t).length + 1); return { t, v, step: rnd(r, seqText(g, t, v).length), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g => setSeq(g, a.t | 0, a.v | 0, s => s.slice(0, a.step | 0) + String(a.value) + s.slice((a.step | 0) + 1))) },
  // a drum step of the drums (v 0) or of one of their variations: exactly the value given
  { id: 'design.genre.hit', args: { v: 'int', lane: 'str', step: 'int', value: 'str' }, label: 'A DRUM STEP', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && hasSeq(3, a.v | 0) && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(g) && ['.', 'x', 'X'].includes(String(a.value)); },
    whyNot: () => has() ? 'Not a step of that drum bar' : 'Open a genre first',
    tip: (c, a) => a.lane === undefined ? 'Hit, accent, nothing' : (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', step ' + ((a.step | 0) + 1),
    gen: (c, r) => { const g = draft(); if (!g) return null; return { v: rnd(r, varsOf(g, 3).length + 1), lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(g)), value: ['.', 'x', 'X'][rnd(r, 3)] }; },
    run: (c, a) => edit(g => setSeq(g, 3, a.v | 0, s => { const n = stepsOf(g), l = lanesOf(s), k = String(a.lane), x = [...fit(l[k] || '', n)]; x[a.step | 0] = String(a.value); l[k] = x.join(''); return LANES.split('').filter(q => l[q]).map(q => q + fit(l[q], n)).join(''); })) },
  { id: 'design.genre.var.add', args: { t: 'int', kind: 'str', n: 'int?', w: 'int?', text: 'str?', name: 'str?', sec: 'int?' }, label: (_c, a) => a.kind ? 'ADD ' + String(a.kind) : 'ADD A VARIATION', icon: 'plus',
    when: (_c, a) => { const g = draft(); return !!g && a.t >= 0 && a.t < 4 && (a.sec == null || inSecs(a.sec)) && kindsOf(a.t | 0).includes(String(a.kind)) && varsOf(g, a.t | 0).length < VAR_MAX; }, whyNot: () => 'Six at most',
    tip: (c, a) => ({ UP: 'Transposed', SHIFT: 'Displaced', THIN: 'Thinned to the beats', ORN: 'Ornamented', FILL: 'A fill at the end', REV: 'Backwards', EDIT: 'A copy to edit' })[String(a.kind)] || 'A variation of the theme',
    gen: (c, r) => { if (!has()) return null; const t = rnd(r, 4), l = kindsOf(t); return { t, kind: l[rnd(r, l.length)] }; },
    run: (c, a) => edit(g => { const t = a.t | 0, k = String(a.kind), q = /** @type {BandVar} */ ({ kind: k });
      if (k === 'EDIT') { q.text = a.text != null ? (t === 3 ? String(a.text).replace(/[^KSCHOTRB.xX]/g, '') : [...String(a.text)].filter(ch => NOTE_CHARS.has(ch)).join('')) : seqText(g, t, D().gt === t ? D().gv : 0); q.name = String(a.name || 'EDIT').toUpperCase().slice(0, 12); }
      else if (k !== 'REV') q.n = clamp(a.n == null ? VAR_N[k][2] : a.n | 0, VAR_N[k][0], VAR_N[k][1]);
      q.w = clamp(a.w == null ? 1 : a.w | 0, 0, 9);
      g.vars = [0, 1, 2, 3].map(i => varsOf(g, i).slice()); g.vars[t].push(q); if (q.text != null) refitVars(g, t);
      D().gt = t; D().gv = g.vars[t].length;
      if (a.sec != null) {
        pinPlayer(g, t, a.sec);
        const u = secsOf(g)[a.sec].use;
        while (u.length < 4) u.push(-1);
        u[t] = g.vars[t].length;
      } }) },
  { id: 'design.genre.var.remove', needs: needVar(false), args: { t: 'int', v: 'int' }, label: 'DELETE THE VARIATION', icon: 'trash', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0, whyNot: () => 'Pick a variation',
    tip: 'Delete this variation', gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0; g.vars = [0, 1, 2, 3].map(i => varsOf(g, i).slice()); g.vars[t].splice((a.v | 0) - 1, 1);
      for (const q of secsOf(g)) if ((q.use[t] | 0) >= (a.v | 0) && q.use[t] != null) q.use[t] = q.use[t] === (a.v | 0) ? -1 : q.use[t] - 1;
      if (g.vars.every(l => !l.length)) delete g.vars; if (D().gt === t && D().gv >= (a.v | 0)) D().gv = Math.max(0, D().gv - 1); }) },
  { id: 'design.genre.var.kind', whyNot: () => has() ? 'Choose a version after the first' : 'Open a genre first', needs: needVar(false), args: { t: 'int', v: 'int', value: 'int' }, label: 'HOW', noIcon: 'a choice', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0,
    tip: 'How it varies', get: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) && a.v ? Math.max(0, kindsOf(a.t | 0).indexOf(varsOf(g, a.t | 0)[(a.v | 0) - 1].kind)) : 0; },
    opts: (c, a) => kindsOf(a.t | 0).map(k => ({ label: k })), gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, kindsOf(t).length) } : null; },
    run: (c, a) => edit(g => { const t = a.t | 0, q = varsOf(g, t)[(a.v | 0) - 1], KS = kindsOf(t), k = KS[clamp(a.value | 0, 0, KS.length - 1)]; if (q.kind === k) return;
      if (k === 'EDIT') { setSeq(g, t, a.v | 0, x => x); return; }
      q.kind = k; delete q.text; delete q.name; if (k === 'REV') delete q.n; else q.n = VAR_N[k][2]; }) },
  { id: 'design.genre.var.n', whyNot: () => has() ? 'Choose a version after the first' : 'Open a genre first', needs: needVar(true), args: { t: 'int', v: 'int', value: 'int' }, label: 'AMOUNT', noIcon: 'a number',
    when: (c, a) => { const g = draft(); if (!g || !hasSeq(a.t | 0, a.v | 0) || !a.v) return false; const k = varsOf(g, a.t | 0)[(a.v | 0) - 1].kind; return VAR_N[k][1] > VAR_N[k][0]; },
    tip: 'Degrees up, steps later, or every how many', get: (c, a) => { const g = draft(); return g && hasSeq(a.t | 0, a.v | 0) && a.v ? varsOf(g, a.t | 0)[(a.v | 0) - 1].n | 0 : 0; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, 8) - 2 } : null; },
    run: (c, a, o) => edit(g => { const q = varsOf(g, a.t | 0)[(a.v | 0) - 1], R = VAR_N[q.kind]; q.n = clamp(a.value | 0, R[0], R[1]); }, o?.merge) },
  { id: 'design.genre.var.w', whyNot: () => has() ? 'Choose a version after the first' : 'Open a genre first', needs: needVar(false), args: { t: 'int', v: 'int', value: 'int' }, label: 'WEIGHT', noIcon: 'a number', when: (c, a) => hasSeq(a.t | 0, a.v | 0) && (a.v | 0) > 0,
    tip: 'How often, beside the others: 0 never', get: (c, a) => { const g = draft(); if (!g || !hasSeq(a.t | 0, a.v | 0) || !a.v) return 0; const q = varsOf(g, a.t | 0)[(a.v | 0) - 1]; return q.w == null ? 1 : q.w; },
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 4), n = varsOf(g, t).length; return n ? { t, v: 1 + rnd(r, n), value: rnd(r, 10) } : null; },
    run: (c, a, o) => edit(g => { varsOf(g, a.t | 0)[(a.v | 0) - 1].w = clamp(a.value | 0, 0, 9); }, o?.merge) },
  { id: 'design.genre.vary', args: { value: 'int' }, label: 'VARY', noIcon: 'a number', when: has, whyNot: () => 'Open a genre first', tip: 'Chance a section plays a variation',
    get: () => { const g = draft(); return g && g.vary != null ? g.vary : 50; }, gen: (c, r) => has() ? { value: rnd(r, 101) } : null, run: (c, a, o) => edit(g => { g.vary = clamp(a.value | 0, 0, 100); }, o?.merge) },
  { id: 'design.genre.sec.add', args: { role: 'str?', bars: 'int?', reps: 'int?', keep: 'int?', bass: 'int?', keys: 'int?', lead: 'int?', drums: 'int?' }, label: 'ADD A SECTION', icon: 'plus',
    when: (c, a) => { const g = draft(); return !!g && secsOf(g).length < SEC_MAX && (a.role === undefined || ROLES.includes(String(a.role).toUpperCase())); }, whyNot: () => 'Open a genre first',
    tip: 'A section at the end', gen: (c, r) => has() ? { role: ROLES[rnd(r, ROLES.length)] } : null,
    run: (c, a) => edit(g => { const sec = secsOf(g), prev = sec[sec.length - 1];
      g.sections = sec.concat([{ role: a.role ? String(a.role).toUpperCase() : prev ? prev.role : 'VERSE', bars: clamp(a.bars == null ? 0 : a.bars | 0, 0, 64), reps: clamp(a.reps == null ? 1 : a.reps | 0, 1, 8), keep: clamp(a.keep == null ? 100 : a.keep | 0, 0, 100),
        use: [a.bass, a.keys, a.lead, a.drums].map(u => clamp(u == null ? -1 : u | 0, -1, VAR_MAX)) }]); }) },
  { id: 'design.genre.sec.fill', args: {}, label: 'FROM THE FORM', icon: 'scene', when: has, whyNot: () => 'Open a genre first', tip: () => 'The ' + ((draft() || { plan: 'SONG' }).plan) + ' form, to change',
    gen: () => ({}), run: () => edit(g => { g.sections = formSecs(g); D().gsec = 0; }) },
  { id: 'design.genre.sec.clear', args: {}, label: 'CLEAR THE FORM', icon: 'trash', when: () => { const g = draft(); return !!g && secsOf(g).length > 0; }, whyNot: () => 'The genre has no sections to clear', tip: () => 'Back to the ' + ((draft() || { plan: 'SONG' }).plan) + ' form',
    gen: () => ({}), run: () => edit(g => { delete g.sections; D().gsec = 0; }) },
  { id: 'design.genre.sec.remove', whyNot: () => has() ? 'The genre has no such part' : 'Open a genre first', needs: needSecs(1), args: { i: 'int' }, label: 'DELETE THE SECTION', icon: 'trash', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Delete this section',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; },
    run: (c, a) => edit(g => { g.sections = secsOf(g).filter((_, i) => i !== (a.i | 0)); if (!g.sections.length) delete g.sections; heardMoves(i => i === (a.i | 0) ? null : i > (a.i | 0) ? i - 1 : i); }) },
  { id: 'design.genre.sec.move', whyNot: () => has() ? 'It is at the end already' : 'Open a genre first', needs: needSecs(2), args: { i: 'int', by: 'int' }, label: (c, a) => (a.by | 0) < 0 ? 'MOVE UP' : 'MOVE DOWN', icon: 'up',
    when: (c, a) => { const g = draft(), n = g ? secsOf(g).length : 0, j = (a.i | 0) + (a.by | 0); return !!g && a.i >= 0 && a.i < n && (a.by === 1 || a.by === -1) && j >= 0 && j < n; },
    tip: (c, a) => (a.by | 0) < 0 ? 'Put this section one place earlier' : 'Put this section one place later', gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n > 1 ? { i: 1 + rnd(r, n - 1), by: -1 } : null; },
    run: (_c, a) => edit(g => { const l = secsOf(g).slice(), i = a.i | 0, j = i + (a.by | 0); [l[i], l[j]] = [l[j], l[i]]; g.sections = l; D().gsi = j; heardMoves(k => k === i ? j : k === j ? i : k); }) },
  { id: 'design.genre.sec.role', whyNot: () => has() ? 'The genre has no such part' : 'Open a genre first', args: { i: 'int', value: 'int' }, label: 'ROLE', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'What this section is to the song: a verse, a break, a drop',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, ROLES.indexOf(q.role)) : 0; }, opts: () => ROLES.map(r => ({ label: r })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, ROLES.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].role = ROLES[clamp(a.value | 0, 0, ROLES.length - 1)]; }) },
  { id: 'design.genre.sec.bars', whyNot: () => has() ? 'The genre has no such part' : 'Open a genre first', args: { i: 'int', value: 'int' }, label: 'BARS', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'How many bars this section lasts',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_BARS.indexOf(q.bars)) : 0; }, opts: () => SEC_BARS.map(b => ({ label: b ? String(b) : 'FULL' })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_BARS.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].bars = SEC_BARS[clamp(a.value | 0, 0, SEC_BARS.length - 1)]; }) },
  { id: 'design.genre.sec.reps', whyNot: () => has() ? 'The genre has no such part' : 'Open a genre first', args: { i: 'int', value: 'int' }, label: 'TIMES', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Times in a row',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_REPS.indexOf(q.reps)) : 0; }, opts: () => SEC_REPS.map(n => ({ label: 'X' + n })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_REPS.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].reps = SEC_REPS[clamp(a.value | 0, 0, SEC_REPS.length - 1)]; }) },
  { id: 'design.genre.sec.keep', whyNot: () => has() ? 'The genre has no such part' : 'Open a genre first', needs: needSecs(1), args: { i: 'int', value: 'int' }, label: 'CHANCE', noIcon: 'a choice', when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length; }, tip: 'Chance it plays',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? Math.max(0, SEC_KEEP.indexOf(q.keep)) : 0; }, opts: () => SEC_KEEP.map(n => ({ label: n + '%' })),
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, SEC_KEEP.length) } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].keep = SEC_KEEP[clamp(a.value | 0, 0, SEC_KEEP.length - 1)]; }) },
  // (what a theme plays in a section: 0 ANY, 1 THE THEME, k + 1 its variation k)
  { id: 'design.genre.mute', whyNot: () => { const g = draft(); return g ? 'The players are ' + playersOf(g).join(', ') : 'Open a genre first'; }, args: { seat: 'str' }, label: 'MUTE PLAYER', noIcon: 'a player',
    when: (_c,a) => { const g = draft(); return !!g && playersOf(g).includes(a.seat); },
    tip: 'Silence this player across the arrangement without changing any section',
    gen: () => ({seat:'bass'}), run: (_c,a) => edit(g => {
      const list = g.silent || [];
      g.silent = list.includes(a.seat) ? list.filter(x => x !== a.seat) : list.concat(a.seat);
      if (!g.silent.length) delete g.silent;
    }) },
  { id: 'design.genre.sweep', whyNot: () => has() ? 'Choose a part, and a player who is no drummer' : 'Open a genre first', args: { i: 'int', seat: 'str', bars: 'int' }, label: 'OPEN FILTER', noIcon: 'a filter rule',
    when: (_c,a) => { const g = draft(); return !!g && inSecs(a.i) && a.seat !== 'drums' && playersOf(g).includes(a.seat); },
    tip: 'Off, rise over the whole section, or repeat the rise every few bars',
    gen: () => inSecs(0) ? {i:0,seat:'bass',bars:0} : null, run: (_c,a) => edit(g => {
      const q = secsOf(g)[a.i], seat = a.seat; if (!q) return;
      const local = q.own ||= {};
      const players = (local.opens || []).filter(x => x !== seat);
      if (a.bars >= 0) players.push(seat);
      if (players.length) local.opens = players; else delete local.opens;
      if (a.bars === -1) (local.sweepBars ||= {})[seat] = -1;
      else if (a.bars > 0) (local.sweepBars ||= {})[seat] = clamp(a.bars,1,64);
      else if (local.sweepBars) { delete local.sweepBars[seat]; if (!Object.keys(local.sweepBars).length) delete local.sweepBars; }
      if (!Object.keys(local).length) delete q.own;
    }) },
  { id: 'design.genre.playerStyle', whyNot: () => has() ? 'This player has no such style' : 'Open a genre first', args: { t:'int', style:'str' }, label: 'PLAYING STYLE', noIcon: 'a player rule',
    when: (_c,a) => {
      const g = draft(), B = window.S88.band;
      return !!g && !!B && !![g.bassline,g.comping,g.melody,g.beat][a.t] && B.playerStyles(a.t).some(p => p.value === a.style);
    }, tip: 'Choose the rules for this player. Keep the instrument and explicit settings.',
    gen: () => null, run: (_c,a) => edit(g => {
      const spec = [g.bassline,g.comping,g.melody,g.beat][a.t];
      if (spec) spec.style = a.style;
    }) },
  { id: 'design.genre.perform', whyNot: () => has() ? 'This player has no such setting' : 'Open a genre first', args: { t:'int', field:'str', value:'int' }, label: 'PLAYER RULE', noIcon: 'a generator parameter',
    when: (_c,a) => { const g = draft(), B = window.S88.band; return !!g && !!B && B.playerControls(g,a.t).some(p => p.field === a.field); },
    tip: 'Change how this player improvises on every take',
    gen: () => null, run: (_c,a,o) => edit(g => {
      const spec = [g.bassline,g.comping,g.melody,g.beat][a.t];
      if (spec) Object.assign(spec, { [a.field]:clamp(a.value,0,100) });
    }, o?.merge) },
  { id: 'design.genre.sec.player', args: { i: 'int', seat: 'str' }, label: 'PLAY IN SECTION', noIcon: 'a player',
    when: (_c, a) => inSecs(a.i) && (['bass', 'chords', 'lead', 'drums'].includes(a.seat) || !!draft()?.extras?.some(x => x.name.toLowerCase() === a.seat)),
    whyNot: () => 'Pick a section and player', tip: 'Let this player join or sit out this section',
    gen: () => inSecs(0) ? { i: 0, seat: 'bass' } : null,
    run: (_c, a) => edit(g => {
      const q = secsOf(g)[a.i], seats = q.with || ['drums', 'bass', 'chords', 'lead', ...(g.extras || []).map(x => x.name.toLowerCase())];
      q.with = seats.includes(a.seat) ? seats.filter(x => x !== a.seat) : [...seats, a.seat];
    }) },
  { id: 'design.genre.sec.use', whyNot: () => has() ? 'The genre has no such part' : 'Open a genre first', args: { i: 'int', t: 'int', value: 'int' }, label: (c, a) => a.t === undefined ? 'PLAYS' : SEQS[a.t | 0] || 'PLAYS', noIcon: 'a choice',
    when: (c, a) => { const g = draft(); return !!g && a.i >= 0 && a.i < secsOf(g).length && a.t >= 0 && a.t < 4; }, tip: 'Any, the theme, or one variation',
    get: (c, a) => { const g = draft(), q = g ? secsOf(g)[a.i | 0] : null; return q ? clamp((q.use[a.t | 0] == null ? -1 : q.use[a.t | 0] | 0) + 1, 0, varsOf(/** @type {BandGenre} */ (g), a.t | 0).length + 1) : 0; },
    opts: (c, a) => { const g = draft(); return ['ANY', 'THEME'].concat(g ? varsOf(g, a.t | 0).map((_, k) => seqName(g, a.t | 0, k + 1)) : []).map(l => ({ label: l })); },
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), t: rnd(r, 4), value: rnd(r, 2) } : null; },
    run: (_c, a) => edit(g => { const t = a.t | 0, u = secsOf(g)[a.i | 0]?.use; if (!u) return; if (a.value > 1) pinPlayer(g, t, a.i); while (u.length < 4) u.push(-1); u[t] = clamp((a.value | 0) - 1, -1, varsOf(g, t).length); }) },
  // ---- the rules a song keeps (RULES): variations each bar or so, its length, the sections it must have, none twice
  // running, the energy curve, the key change
  { id: 'design.genre.each', args: { value: 'int' }, label: 'CHANGE', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first', tip: 'How often variations change',
    get: () => { const g = draft(); return g ? Math.max(0, EACH.indexOf(g.each | 0)) : 0; }, opts: () => EACH_NAMES.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, EACH.length) } : null, run: (c, a) => edit(g => { const v = EACH[clamp(a.value | 0, 0, EACH.length - 1)]; if (v) g.each = v; else delete g.each; }) },
  { id: 'design.genre.span', whyNot: () => has() ? 'Choose the lowest or the highest' : 'Open a genre first', args: { f: 'str', value: 'int' }, label: (c, a) => a.f === 'hi' ? 'MOST BARS' : 'LEAST BARS', noIcon: 'a number', when: (c, a) => has() && (a.f === 'lo' || a.f === 'hi'),
    tip: (c, a) => a.f === 'hi' ? 'Longest song, in bars' : 'Shortest song, in bars', get: (c, a) => { const g = draft(); return g ? (a.f === 'hi' ? g.barsHi : g.barsLo) | 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'lo' : 'hi', value: rnd(r, 3) * 40 } : null,
    run: (c, a) => edit(g => { const k = a.f === 'hi' ? 'barsHi' : 'barsLo', v = clamp(a.value | 0, 0, 512); if (v) g[k] = v; else delete g[k];
      if (g.barsLo && g.barsHi && g.barsHi < g.barsLo) { if (k === 'barsHi') g.barsLo = g.barsHi; else g.barsHi = g.barsLo; } }) },
  { id: 'design.genre.must', whyNot: () => has() ? 'There is no such part for a player' : 'Open a genre first', args: { role: 'str', on: 'bool?' }, label: (c, a) => a.role ? String(a.role) : 'MUST HAVE', noIcon: 'a switch', when: (c, a) => has() && ROLES.includes(String(a.role)),
    tip: (c, a) => 'Always ' + (a.role ? 'a ' + String(a.role).toLowerCase() : 'this section'), get: (c, a) => { const g = draft(); return !!g && (g.must || []).includes(String(a.role)); },
    gen: (c, r) => has() ? { role: ROLES[rnd(r, ROLES.length)] } : null,
    run: (c, a) => edit(g => { const n = String(a.role), had = (g.must || []).includes(n), on = a.on === undefined ? !had : !!a.on; if (on === had) return; g.must = on ? (g.must || []).concat([n]) : (g.must || []).filter(x => x !== n); if (!g.must.length) delete g.must; }) },
  { id: 'design.genre.norep', args: { on: 'bool?' }, label: 'NO REPEATS', noIcon: 'a switch', when: has, whyNot: () => 'Open a genre first', tip: 'No section twice running',
    get: () => { const g = draft(); return !!g && !!g.norep; }, gen: () => has() ? {} : null,
    run: (c, a) => edit(g => { const on = a.on === undefined ? !g.norep : !!a.on; if (on) g.norep = 1; else delete g.norep; }) },
  { id: 'design.genre.curve', args: { value: 'int' }, label: 'ENERGY', noIcon: 'a choice', when: has, whyNot: () => 'Open a genre first', tip: 'Energy across the song',
    get: () => { const g = draft(); return g ? Math.max(0, CURVES.indexOf(String(g.curve || 'AUTO'))) : 0; }, opts: () => CURVES.map(l => ({ label: l })),
    gen: (c, r) => has() ? { value: rnd(r, CURVES.length) } : null, run: (c, a) => edit(g => { const v = CURVES[clamp(a.value | 0, 0, CURVES.length - 1)]; if (v === 'AUTO') delete g.curve; else g.curve = v; }) },
  { id: 'design.genre.dial', args: { name: 'str', value: 'int' }, label: 'HOW IT IS PLAYED', noIcon: 'a number', when: (c, a) => has() && !!dialOf(a.name), whyNot: () => has() ? 'No such dial' : 'Open a genre first',
    tip: (c, a) => (dialOf(a.name) || { about: 'A habit of the players, from 0 to 100: trills, stops, a walking bass' }).about,
    get: (c, a) => { const g = /** @type {any} */ (draft()), d = dialOf(a.name); return g && d ? (g.dials || {})[d.name] ?? d.rest : 0; },
    gen: (c, r) => { const l = Object.keys(/** @type {any} */ (window).S88GenreDials?.DIALS || {}); return has() && l.length ? { name: l[rnd(r, l.length)], value: rnd(r, 101) } : null; },
    run: (c, a, o) => contour({[a.name]:clamp(a.value | 0,0,100)},o?.merge || 'dial '+a.name) },
  { id:'design.genre.pull', args:{mix:'obj'},label:'EXPLORE GENRES',noIcon:'a continuous gesture',
    tip:'Pull the current patterns toward up to three neighbours. The strongest supplies scale and tuning.',
    when:(_c,a)=>has()&&window.S88GenreNetwork.validBlend(a.mix),
    whyNot:()=>has()?'Name up to three genres of the library, with shares that add up to 100 or less':'Open a genre first',
    gen:()=>has()?{mix:{DISCO:50}}:null,
    run:(_c,a,o)=>{
      edit(g=>window.S88GenreNetwork.pull(g,'',0,a.mix),o?.merge);
      return !HEARD&&!pending?cue(null):undefined;
    } },
  { id:'design.genre.tendency', args:{id:'str',value:'int'}, label:'BLEND A TENDENCY', noIcon:'a continuous gesture',
    tip:'Move the band toward a combination of sounds and playing habits found in the genre library.',
    when:(_c,a)=>has()&&Number.isInteger(a.value)&&a.value>=0&&a.value<=100&&
      window.S88GenreNetwork.tendencies().some(p=>p.id===a.id),
    whyNot:()=>has()?'Name a group, such as cluster0, and a value from 0 to 100':'Open a genre first',
    gen:()=>has()?{id:'cluster0',value:50}:null,
    run:(_c,a,o)=>edit(g=>window.S88GenreNetwork.pull(g,a.id,a.value),o?.merge) },
  { id:'design.genre.contour', args:{shape:'obj'}, label:'SHAPE PERFORMANCE', noIcon:'a continuous gesture',
    tip:'Draw several performance dials in one stroke. Undo restores the entire stroke.',
    when:(_c,a)=>has()&&validContour(a.shape), whyNot:()=>has()?'Use named performance dials with whole values from 0 to 100':'Open a genre first',
    gen:()=>has()?{shape:{layers:25,dropouts:10}}:null,
    run:(_c,a,o)=>{ if(validContour(a.shape)) contour(a.shape,o?.merge); } },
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
  { id: 'design.genre.rows', whyNot: () => has() ? 'No more rows that way' : 'Open a genre first', args: { by: 'int' }, label: (c, a) => (a.by | 0) < 0 ? 'HIGHER' : 'LOWER', icon: (c, a) => (a.by | 0) < 0 ? 'up' : 'down', when: (c, a) => has() && (a.by === -1 ? D().grow > 0 : a.by === 1 && D().grow < ROWS.length - 7),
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
    get: () => D().gseed, gen: (_c, r) => has() ? { value: 1 + rnd(r, 9999) } : null, run: (_c, a) => { D().gseed = clamp(a.value | 0, 1, 9999); refreshHear(); } },
  { id: 'design.genre.lend', args: { genre: 'obj' }, label: 'LET THE BAND READ THIS GENRE', noIcon: 'for a page', tip: 'The band plays from this genre as from one of your own, without keeping it, until your genres are read again', when: (_c, a) => !!a.genre?.name, whyNot: 'The genre has no name',
    gen: () => null, run: (_c, a) => { sync(a.genre); return a.genre.name; } },
  { id: 'design.genre.refresh', outside: 'it reads what is kept', args: {}, label: 'READ MY GENRES AGAIN', noIcon: 'for a page', tip: 'Read the genres of your own again, as they are kept now: another page can have changed them', gen: () => ({}), run: () => A.designGenreSync() },
  { id: 'design.genre.fresh', whyNot: () => has() ? 'Start from a genre of the library first' : 'Open a genre first', args: {}, label: 'TRY ANOTHER TAKE', icon: 'dice', when: () => has() && !!D().gbase,
    tip: 'Reset the genre to how it was opened or last saved, and play a fresh take. Undo brings your edits back.',
    gen: () => ({}), run: () => {
      const base = D().gbase; if (!base) return null;
      remember();
      D().gpull = null; D().g = JSON.parse(base);
      D().gdirty = 0; D().gsi = -1; D().gbeat = D().gtune = D().gprog = D().gv = 0;
      D().gseed = D().gseed % 9999 + 1;
      return cue(null, pending?.keep);
    } },
  { id: 'design.genre.reseed', args: {}, label: 'NEW SEED', icon: 'dice', when: has, whyNot: () => 'Open a genre first', tip: 'Another seed, heard',
    gen: () => ({}), run: () => { D().gseed = D().gseed % 9999 + 1; return cue((pending || HEARD)?.i ?? null, pending?.keep); } },
  { id: 'design.genre.notes', args: { value: 'str' }, label: 'NOTES', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'What you want to remember about this genre', get: () => (draft() || { notes: '' }).notes || '',
    gen: (c, r) => has() ? { value: ['', 'LATE NIGHTS'][rnd(r, 2)] } : null, run: (c, a) => edit(g => { const v = String(a.value || '').trim().slice(0, 400); if (v) g.notes = v; else delete g.notes; }) },
  { id: 'design.genre.tags', args: { value: 'str' }, label: 'TAGS', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'Tags, commas between', get: () => ((draft() || { tags: [] }).tags || []).join(', '),
    gen: (c, r) => has() ? { value: ['', 'DARK, SLOW'][rnd(r, 2)] } : null,
    run: (c, a) => edit(g => { const l = String(a.value || '').split(',').map(x => x.trim().toUpperCase().slice(0, 24)).filter(Boolean).slice(0, 12); if (l.length) g.tags = l; else delete g.tags; }) },
  { id: 'design.genre.year', args: { value: 'int' }, label: 'YEAR', noIcon: 'a number', when: has, whyNot: () => 'Open a genre first', tip: 'Year it began', get: () => (draft() || { year: 0 }).year | 0,
    gen: (c, r) => has() ? { value: 1900 + rnd(r, 120) } : null, run: (c, a) => edit(g => { g.year = clamp(a.value | 0, -3000, 3000); }) },
  { id: 'design.genre.place', args: { value: 'str' }, label: 'PLACE', noIcon: 'typed', when: has, whyNot: () => 'Open a genre first', tip: 'Where it began', get: () => (draft() || { place: '' }).place || '',
    gen: (c, r) => has() ? { value: ['', 'A PORT CITY'][rnd(r, 2)] } : null, run: (c, a) => edit(g => { const v = String(a.value || '').trim().toUpperCase().slice(0, 32); if (v) g.place = v; else delete g.place; }) },
  { id: 'design.genre.range', whyNot: () => has() ? 'Choose the lowest or the highest' : 'Open a genre first', args: { f: 'str', value: 'int' }, label: (c, a) => a.f === 'hi' ? 'FASTEST' : 'SLOWEST', noIcon: 'a number', when: (c, a) => has() && (a.f === 'lo' || a.f === 'hi'),
    tip: 'Slowest or fastest tempo', get: (c, a) => { const g = draft(); return g ? (a.f === 'hi' ? g.bpmHi : g.bpmLo) | 0 : 0; },
    gen: (c, r) => has() ? { f: rnd(r, 2) ? 'lo' : 'hi', value: 80 + rnd(r, 80) } : null,
    run: (c, a) => edit(g => { const k = a.f === 'hi' ? 'bpmHi' : 'bpmLo', v = a.value | 0; if (!v) { delete g.bpmLo; delete g.bpmHi; return; } g[k] = clamp(v, 40, 240); if (!g.bpmLo) g.bpmLo = g.bpm; if (!g.bpmHi) g.bpmHi = g.bpm; if (g.bpmHi < g.bpmLo) { if (k === 'bpmHi') g.bpmLo = g.bpmHi; else g.bpmHi = g.bpmLo; } }) },
  { id: 'design.genre.script', args: {}, label: 'AS A SCRIPT', short: 'SCRIPT', icon: 'shText', when: has, whyNot: () => 'Open a genre first',
    tip: 'The genre as SPL', gen: () => ({}),
    run: () => scriptShown().then(text => { U.spl.src = text.slice(0, 20000); U.spl.err = ''; const k = (A.DESIGN_TOOLS || []).findIndex(t => t.name === 'SCRIPT'); if (k >= 0) return C.exec('design.tool', { value: k }); return null; }) },
  { id: 'design.genre.save', args: {}, label: 'SAVE THE GENRE…', icon: 'save', when: has, whyNot: () => 'Open a genre first', tip: 'Save as yours',
    prompt: { title: 'SAVE A GENRE', text: 'Its name:', value: () => { const n = (draft() || { name: '' }).name || 'GENRE'; return (isFactory(n) ? mine(n) : n).slice(0, 24); }, max: 24 }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    run: (c, a, o) => { const g = /** @type {BandGenre} */ (draft()), name = String(a.value || '').toUpperCase().trim().slice(0, 24);
      if (!name) return; if (isFactory(name)) { Host.say(name + ' is taken'); return; }
      if (othersGenre(name) && !o?.confirmed) {
        Host.confirm({ title: 'REPLACE ' + name, text: window.S88L10n.t('gs-overwrite', { name }), ok: 'REPLACE' }, () => C.exec('design.genre.save', { value: name }, { confirmed: true }));
        return 'asked';
      }
      // (the draft has its name, and counts as saved, only once it is; what was changed meanwhile is not saved)
      const was = J(g);
      return L.saveUser('genres', name, Object.assign(clone(g), { name, own: 1 })).then(() => {
        if (draft() === g) { const same = J(g) === was; g.name = name; g.own = 1; D().gsel = name; if (same) { D().gdirty = 0; D().gbase = J(g); } }
        sync(null); Host.say('Saved ' + name); return null; }); } },
  { id: 'design.genre.remove', args: { name: 'str' }, label: 'DELETE THE GENRE', icon: 'trash', when: (c, a) => isOwn(String(a.name)), whyNot: () => 'Only a genre of yours can go',
    tip: (c, a) => 'Delete your genre ' + (a.name || '') + '. Songs made with it stay', gen: () => { const o = own(); return o.length ? { name: o[0].name } : null; },
    confirm: { title: (c, a) => 'DELETE ' + a.name, text: (c, a) => 'Delete ' + a.name + '?', ok: 'DELETE' },
    run: (c, a) => L.api('deletePreset', 'genres', String(a.name)).then(() => L.refreshUser('genres')).then(() => { sync(null); Host.say('Deleted ' + a.name); if (D().gsel === a.name) D().gsel = ''; return null; }) },
]);

// ======================================================================= HEAR: the draft auditioned, the song kept
// HEAR builds a song from the draft at the seed (or the selected section alone, looped) and plays it in place of
// yours, as one undo step. STOP, Escape, HEAR's own STOP, the end of the sketch or leaving the page takes that step
// back: your song as it was (deep-equal), its redo list, the track, the section and the place. MAKE THE SONG is
// the one that keeps it: a new song of the genre, behind REPLACE as every new song is.
const Doc = window.S88Doc, M = window.S88;
/** @type {{ entry: any, future: any[], song: any, track: number, pad: number, sel: any, at: number, bar: number, where: string, i: number | null, ran: boolean, merge: string, still?: number, changingUntil?: number } | null} */
let HEARD = null;
let hearGen = 0, hearEnding = false;
/** what is being built: KEEP, it is the song to keep and not a preview @type {{ i: number | null, keep: boolean } | null} */
let pending = null;
/** the sections stand elsewhere now: the one that is heard, or about to be, is heard on @param {(i: number) => number | null} to */
function heardMoves(to) { for (const x of [HEARD, pending]) if (x && x.i != null) x.i = to(x.i); }

const whereHear = () => U.page + ':' + (U.design.tool | 0);
/** the song as it was before HEAR: the audition's undo step taken back, and only that */
const hearEnd = () => {
  preview?.cancel(); pending = null;
  const h = HEARD; if (!h || hearEnding) return false;
  HEARD = null; hearEnding = true;
  try {
    if (A.chart && A.chart().state !== 'STOPPED') A.transport('STOP');
    const k = Doc.history.indexOf(h.entry);
    if (k >= 0) while (Doc.history.length > k) Doc.undo();
    else if (!Doc.future.includes(h.entry)) Doc.load(h.song, { opening: false });
    Doc.future.splice(0, Doc.future.length, ...h.future);
    const n = M.song.tracks.length; U.track = Math.min(h.track, n - 1); U.pad = h.pad; U.roll.sel = h.sel; U.arrange.at = h.at;
    if (M.flush) M.flush(); if (M.locate) M.locate({ bar: h.bar });
  } finally { hearEnding = false; }
  return true;
};
// The step of the preview was undone, or another song was opened over it: nothing is borrowed any more. An Undo is a Stop
// (the song's own redo list comes back, not the preview's); of another song nothing is changed.
Doc.listeners.push(why => {
  const h = HEARD; if (!h || hearEnding || Doc.history.includes(h.entry)) return;
  if (Doc.future.includes(h.entry)) hearEnd();
  else if (why === 'load') { preview?.cancel(); pending = null; HEARD = null; }
});
// The first preview borrows one undo step. Subsequent takes overwrite that
// same step and go to the engine's next-bar queue, leaving the clock alone.
// Compiling while playing makes the step permanent, even from a section loop.
/** @param {any} song @param {string} name @param {number | null} i @param {boolean} keep */
function hearStart(song, name, i, keep) {
  if (i != null) { const one = song.sections || [], bars = one.reduce((n, x) => n + (x.bars | 0) * Math.max(1, x.repeat | 0), 0) || 1;
    song.sections = []; for (let k = Math.max(1, Math.floor(256 / bars)); k > 0; --k) song.sections.push(...clone(one)); }
  const T = M.transport, h = HEARD;
  const running = A.playing() || A.chart().state === 'PLAYING';
  const was = h || { future: Doc.future.slice(), song: M.song, track: U.track, pad: U.pad | 0, sel: U.roll.sel, at: U.arrange.at | 0, bar: Math.floor((T?.posSteps || 0) / 16) };
  const label = keep ? 'NEW ' + name + ' SONG' : 'HEAR ' + name;
  const merge = h ? h.merge : 'genre-preview:' + (++hearGen);
  // (a hand that took hold of something has sealed the step, and the song may have been edited under the preview: it is one step still)
  const at = h ? Doc.history.indexOf(h.entry) : -1;
  if (h && at >= 0) {
    if (at < Doc.history.length - 1) { Doc.collapse(at, label); h.entry = Doc.history[Doc.history.length - 1]; }
    h.entry.merge = merge;
  }
  // (only a song kept while nothing plays opens a performance: a preview, or a take under way, goes on)
  if (!Doc.load(song, { opening: keep && !running, undoable: true, label, merge })) throw Error('Could not play it');
  const entry = Doc.history.at(-1); if (!entry) throw Error('Could not play it');
  if (keep) { entry.label = label; entry.merge = null; HEARD = null; }
  else HEARD = Object.assign(was, { entry: h?.entry || entry, where: whereHear(), i, ran: running, merge, still: 0,
    changingUntil: running ? performance.now() + 240000 / Math.max(40, T?.bpm || song.bpm || 120) : 0 });
  U.track = Math.min(U.track, M.song.tracks.length - 1);
  if (!h) { A.selectPad(0); U.roll.sel = []; U.arrange.at = 0; }
  if (running) M.replaceSoon?.();
  M.flush?.();
  if (!running) { M.locate?.({ bar: 0 }); A.transport('PLAY'); }
}
/** the song HEAR would make: the whole sketch, or section i alone; the band told of the draft again after @param {number | null} i @returns {Promise<any>} */
const sketchSong = i => {
  const g = /** @type {BandGenre} */ (draft()); if (isFactory(g.name)) g.name = mine(g.name);
  const one = clone(g); if (i != null) one.sections = [Object.assign(clone(secsOf(g)[i]), { keep: 100, reps: 1 })];
  sync(one);
  const back = () => sync(clone(/** @type {BandGenre} */ (draft())));
  return A.bandMake(g.name, D().gseed, true).then((/** @type {any} */ s) => { back(); return s; }, (/** @type {any} */ e) => { back(); throw e; });
};
// A sketch temporarily registers the draft with the composer. Serialize that
// registration, skip superseded requests, and never publish after Stop.
function refreshHear() {
  const target = pending || HEARD;
  if (target) void cue(target.i, pending?.keep);
}
const makePreview = () => window.S88CommandGraph.createPreview({
  build: (/** @type {{i: number | null, keep: boolean}} */ request) => sketchSong(request.i),
  publish(song, { i, keep }) {
    pending = null;
    const name = /** @type {BandGenre} */ (draft()).name;
    const announce = !HEARD || HEARD.i !== i;
    hearStart(song, name, i, keep);
    if (announce && !keep) Host.say(i == null ? 'Hearing ' + name + ', seed ' + D().gseed : 'Hearing section ' + (i + 1) + ' looped');
  },
  failed(error) {
    pending = null;
    Host.say("Couldn't hear it: " + (error instanceof Error ? error.message : error));
  },
});
/** @type {ReturnType<typeof makePreview> | undefined} */
let preview;
A.designGenreSettled = () => preview?.settled() || Promise.resolve();
/** @param {number | null} section @param {boolean} [keep] */
function cue(section, keep = false) {
  const i = section == null || !inSecs(section) ? null : section;
  pending = { i, keep };
  return (preview ||= makePreview()).request({ i, keep });
}
A.designGenreHearing = () => HEARD ? { i: HEARD.i } : null;
// (STOP, Escape and the transport's all-off end it; anything auditioning counts it; each frame, the end of the
// sketch or another page ends it)
A.auditions.push({ stop: hearEnd, on: () => !!HEARD, watch() { const h = HEARD; if (!h) return;
    if (!Doc.history.includes(h.entry)) { preview?.cancel(); pending = null; HEARD = null; const k = Doc.future.indexOf(h.entry); if (k >= 0) Doc.future.splice(k, 1); return; }
    // The engine can report a stale STOPPED snapshot across a whole-song
    // handoff. Give the queued edit one bar. Explicit Stop still calls hearEnd.
    if (whereHear() !== h.where) { hearEnd(); return; }
    if (pending || performance.now() < (h.changingUntil || 0)) return;
    const playing = A.chart().state !== 'STOPPED'; if (playing) { h.ran = true; h.still = 0; } else if (h.ran) h.still = (h.still | 0) + 1;
    if ((h.still || 0) > 8) hearEnd(); } });

// Share the editor's temporary song and undo boundary. Playground supplies
// finished tracks and lanes directly, without modifying the genre draft.
A.playgroundHear = (song, keep) => {
  preview?.cancel(); pending=null;
  hearStart(clone(song),song.name,null,keep);
};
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
  { id: 'design.genre.hear', args: { i: 'int?' }, label: (c, a) => a.i == null ? 'HEAR IT' : 'HEAR THE SECTION', icon: 'play', on: (c, a) => !!HEARD && HEARD.i === (a.i == null ? null : a.i | 0),
    when: (c, a) => has() && (a.i == null || inSecs(a.i)) && !!A.bandMake, whyNot: () => 'Open a genre first',
    tip: (c, a) => HEARD && HEARD.i === (a.i == null ? null : a.i | 0) ? 'Stop, and your song comes back as it was'
      : a.i == null ? 'The sketch at seed ' + D().gseed + '. Your song comes back after' : 'This section over and over. Your song comes back after', gen: () => ({}),
    run: (_c, a) => { const i = a.i == null ? null : a.i | 0; if (HEARD && HEARD.i === i) { hearEnd(); return null; }
      return cue(i); } },
  { id: 'design.genre.hearStop', args: {}, label: 'STOP', icon: 'stop', when: () => !!HEARD || !!pending, whyNot: () => 'Nothing is being heard', tip: 'Your song back as it was',
    gen: () => ({}), run: () => { hearEnd(); } },
  { id: 'design.genre.make', args: {}, label: 'MAKE THE SONG', icon: 'pSong', when: () => has() && !!C.get('band.newSong'), whyNot: () => 'Open a genre first',
    tip: () => 'A new song of the sketch at seed ' + D().gseed + ', to keep',
    confirm: { title: 'NEW SONG', text: (/** @type {CommandCtx} */ c) => 'Replace ' + c.s.name + ' with a song of the sketch? Save first if you want to keep it.', ok: 'REPLACE' },
    gen: () => ({}), run: () => { if (HEARD || pending || A.playing()) { U.band.seed = D().gseed; return cue(null, true).then(A.designGenreSettled); }
      const g = /** @type {BandGenre} */ (draft()); if (isFactory(g.name)) g.name = mine(g.name); U.band.seed = D().gseed; sync(clone(g)); return C.exec('band.newSong', { genre: g.name, whole: true }); } },
  { id: 'design.genre.fromSong', args: { show: 'bool?' }, label: 'NEW GENRE FROM THIS SONG', icon: 'pBand', when: () => !!M.song && (M.song.tracks || []).length > 0, whyNot: () => 'Open a song first',
    tip: 'Its sections, chords, tunes and beats as a genre to change', gen: () => ({}),
    run: (c, a) => { const s = HEARD ? HEARD.song : M.song; let g; try { g = genreOfSong(s); } catch (e) { Host.say("Couldn't read the song: " + /** @type {Error} */ (e).message); return; }
      open(g); D().gsel = ''; D().gdirty = 1; D().gsi = (g.sections || []).length ? 0 : -1; D().gprog = 0; D().gtune = 0; D().gbeat = 0;
      if (a.show) { U.design.tool = 0; Host.go('design'); }
      const P = partsOf(/** @type {BandGenre} */ (draft()));
      Host.say(g.name + ': ' + (g.sections || []).length + ' sections, ' + P.progs.length + ' progressions, ' + P.tunes.map(l => l.length).reduce((x, y) => x + y, 0) + ' themes, ' + P.beats.length + ' drum bars'); } },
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
/** a theme typed: its steps, up to four bars @param {BandGenre} g @param {string} text */
const tuneText = (g, text) => { const v = [...String(text || '')].filter(ch => NOTE_CHARS.has(ch)).join(''), n = stepsOf(g); return fit(v, n * clamp(Math.ceil(v.length / n), 1, 4)); };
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
const chairs = ['bass','chords','lead','drums'];
/** @param {BandGenre} g */
const playersOf = g => [...chairs,...(g.extras || []).map(x => x.name.toLowerCase())];
/** @param {BandGenreSection} q @param {number} t */
function joinPlayer(q,t) {
  const seat = chairs[t];
  if (seat && q.with && !q.with.includes(seat)) q.with.push(seat);
}
/** the selected section's index, or none @returns {number} */
const selSec = () => { const g = draft(), i = D().gsi; return g && Number.isInteger(i) && i >= 0 && i < secsOf(g).length ? /** @type {number} */ (i) : -1; };
// Roll only for display. Commit the seed's motif on the first explicit edit,
// leaving all other instruments free to improvise on the next seed.
/** @param {BandGenre} g @param {number} t */
function releasePlayer(g, t) {
  if (t === 3) { if (g.beat) delete g.then; delete g.beat; if (g.choose) delete g.choose.drums; }
  else {
    if (t === 0) delete g.bassline;
    else if (t === 1) delete g.comping;
    else if (t === 2) delete g.melody;
    if (g.choose?.themes) delete g.choose.themes[t];
  }
}
/** @param {BandGenre} g @param {number} t */
function pinPlayer(g, t, i = selSec()) {
  const rolled = band().rollGenre(g, D().gseed);
  if (t === 3) {
    const [first] = ownParts(g).beats;
    if (first) first.lanes = clone(band().beatSketch(rolled, D().gseed, secsOf(g)[i]?.role));
  } else {
    ownParts(g).tunes[t][0].text = fitT(g, partsOf(rolled).tunes[t][0].text);
  }
  releasePlayer(g, t);
}
/** Start a chord edit with the progressions visible on this take. Those that are not edited (all but P) are free again on the
 * next seed, unless one of them needs a quality or a chord's own beats (settle).
 * @param {BandGenre} g @param {number} [p] */
function pinProgression(g, p) {
  if (g.progs) return;
  if (g.changes || g.choose?.cycles) ownProgs(g, band().rollGenre(g, D().gseed));
  if (p == null) return;
  if (g.changes) g.changes[p] = null;
  if (g.choose?.cycles) delete g.choose.cycles[p];
}
A.designGenreParts = {
  fieldsOf,
  current: () => ({ genre: draft(), seed: D().gseed, dirty: !!D().gdirty }), others: othersGenre,
  lanes: LANES.split('').map((lane, i) => ({lane, name: LANE_NAMES[i]})),
  kindsOf, ranges: VAR_N, dialOf, PROG_NAMES, CHAIRS, PART_MAX, chordsOf, chordsText, partsOf, selSec, formSecs,
  /** what section i of the draft plays, its defaults filled in @param {number} i */
  playsOf: i => { const g = draft(); return g ? band().sectionParts(g, secsOf(g)[i] || null) : null; } };

// A command named by a recipe is data. Only song reducers admitted by
// genreRun can execute. Try the change on the current audition before adding
// it to the draft, so a full DSP budget never leaves an unplayable recipe.
// Cache one published take. While the next bar is queued, another gesture
// must edit the draft's latest written notes, not overwrite it with the old take.
/** @type {Song | null} */
let barSong=null;
/** @type {Map<string,GenreBar>} */
const barIndex=new Map();
A.genreBars=()=>{
  const g=draft(),hearing=A.designGenreHearing();
  if(!g||!hearing){barSong=null;barIndex.clear();return barIndex;}
  if(barSong!==M.song){
    barSong=M.song;barIndex.clear();
    for(const cell of band().scoreBars(M.song,g.meter)){
      if(hearing.i!=null)cell.source=hearing.i;
      barIndex.set([cell.section,cell.seat,cell.bar].join('/'),cell);
    }
  }
  return barIndex;
};
/** @param {GenreBar} cell */
function writtenBar(cell){
  const g=draft(),owner=cell.source<0?g:g?.sections?.[cell.source];
  return owner?.writtenBars?.find(q=>q.seat===cell.seat&&q.bar===cell.bar&&q.repeat===cell.repeat&&
    (cell.source>=0||q.section===cell.section));
}
A.genreBarEdit=writtenBar;
/** @param {CommandArgs} a */
function activeBar(a){
  const row=A.genreBars().get([a.section,a.seat,a.bar].join('/'));
  if(!row||a.source!=null&&row.source!==a.source||row.repeat!==a.repeat)return;
  if(row.source>=0&&!inSecs(row.source))return;
  return row;
}
/** @param {CommandArgs} a */
function canWriteNote(a){
  const row=activeBar(a);
  if(!row)return false;
  const saved=writtenBar(row),notes=saved?.notes||row.notes;
  if(a.op==='reset')return !!saved;
  const members=draft()?.sections?.[row.source]?.with;
  if(members&&!members.includes(row.seat))return false;
  if(a.op==='clear')return !!notes.length;
  if(a.op==='remove')return !!notes[a.i];
  if(a.op==='edit'?!notes[a.i]:a.op!=='add'||notes.length>=512)return false;
  const tr=M.song.tracks[row.t];if(!tr)return false;
  const drum=tr.mode===3;
  return (a.s==null||Number.isInteger(a.s)&&a.s>=0&&a.s<row.steps)&&
    (a.n==null||Number.isInteger(a.n)&&a.n>=0&&a.n<(drum?M.padsOf(tr):128))&&
    (a.l==null||a.l>0&&a.l<=256)&&(a.v==null||a.v>=0&&a.v<=127)&&
    (a.p==null||a.p>=0&&a.p<=100)&&(a.w==null||!drum&&a.w.length<=128)&&
    (a.a==null||a.a===0||a.a===1)&&(a.g==null||a.g===0||a.g===1);
}
C.defs('design',[
  {id:'design.genre.event',label:'Write a performed note',noIcon:'score',
    args:{source:'int?',section:'int',repeat:'int',seat:'str',bar:'int',op:'str',i:'int?',n:'int?',s:'int?',l:'num?',v:'int?',p:'int?',a:'int?',g:'int?',w:'str?'},
    tip:'Edit, add or remove a note in one played bar. Clear the bar or reset it to the generator. Positions start at zero.',
    when:(_,a)=>canWriteNote(a),whyNot:'Audition the current bar and choose a valid note or pad in it',gen:()=>null,
    run:(_,a,o)=>{
      const cell=activeBar(a);if(!cell)return false;
      const {seat,bar,source,section,repeat,t}=cell;
      const saved=writtenBar(cell);
      /** @type {Note[]} */
      const notes=clone(saved?.notes||cell.notes);
      if(a.op==='remove')notes.splice(a.i,1);
      if(a.op==='clear')notes.length=0;
      if(a.op==='edit'||a.op==='add'){
        const drum=M.song.tracks[t]?.mode===3;
        const note=a.op==='edit'?notes[a.i]:{s:0,n:drum?0:60,l:1,v:92,p:100,c:0,r:1,o:0};
        if(!note)return false;
        for(const field of /** @type {const} */ (['n','s','l','v','p','a','g']))if(a[field]!=null)note[field]=a[field];
        if(a.w!=null&&a.w!==(note.w||'')){
          delete note.ph;
          if(a.w)note.w=a.w;else delete note.w;
        }
        if(a.op==='add')notes.push(note);
        notes.sort((x,y)=>x.s-y.s||(x.o||0)-(y.o||0)||x.n-y.n);
      }
      edit(g=>{
        const owner=source<0?g:g.sections?.[source];if(!owner)return;
        const next=(owner.writtenBars||[]).filter(q=>q!==saved);
        if(a.op!=='reset')next.push({seat,bar,repeat,notes,...source<0&&{section}});
        if(next.length)owner.writtenBars=next;else delete owner.writtenBars;
      },o?.merge);
      return true;
    }}
]);

const labTypes=()=>M.INSERT_TYPES.filter(t=>M.LABS[t.name]||t.name==='LOOPLAB').map(t=>t.name);
const voiceAction=(/** @type {string} */ id)=>id.startsWith('voice.')&&(!!C.get(id)?.value||
  ['voice.square','voice.aimPoint','voice.pathOn','voice.pathLoop','voice.pathClear','voice.leg','voice.member'].includes(id));
const studioPlayer=(/** @type {string} */ seat)=>has()&&!!A.designGenreHearing()&&A.genreTrack(M.song,seat)>=0;
C.defs('design',[
  {id:'design.genre.lab',args:{seat:'str',lab:'str'},label:'Explore a lab',noIcon:'lab shelf',
    tip:'Select a player and a lab. The first edit installs it on that player in every take.',
    when:(_,a)=>studioPlayer(a.seat)&&(labTypes().includes(a.lab)||a.lab==='VOICE'&&
      M.song.tracks[A.genreTrack(M.song,a.seat)]?.patch?.ops?.some((/** @type {Operator} */ o)=>o.type==='VOICE')),
    whyNot:'Audition the genre and choose a player with that sound',gen:()=>null,
    run:(_,a)=>{A.genreLab={seat:a.seat,lab:a.lab};}},
  {id:'design.genre.action',args:{seat:'str',command:'str',lab:'str?',k:'int?',value:'any?',args:'obj?',axis:'str?'},label:'Perform a genre command',noIcon:'mapped control',
    tip:'Run a voice or insert command on this take and remember it by player for the next take.',
    when:(_,a)=>studioPlayer(a.seat)&&(a.lab?labTypes().includes(a.lab)&&['insert.param','insert.lab','insert.mix','insert.type','insert.row','auto.points','reset'].includes(a.command):
      voiceAction(a.command)||a.command==='reset'),
    whyNot:'Choose a player in the audition and a lab or voice command',gen:()=>null,
    run:(_,a,o)=>{
      const {seat,command,lab,k,value}=a;
      const args=a.axis?{...a.args,[a.axis]:value}:a.args;
      if(a.axis==='steps')args.steps=Math.round(Math.log(value/Math.max(10,Number(a.args?.was)||400))/Math.log(1.06));
      if(args&&'was' in args)delete args.was;
      /** @type {GenreAction} */
      const move={seat,command,...lab&&{lab},...k!=null&&{k},...args&&{args},
        ...command==='insert.lab'?{preset:value}:!args&&value!=null?{value}:{}};
      const clearing=command==='reset'||command==='auto.points'&&value===0;
      if(!clearing){
        try{
          const test=A.genreRun(M.song,{actions:[move]},[]);
          if(!test.band?.performed?.length&&command!=='insert.type')return false;
        }catch(err){Host.say(String(err));return false;}
      }
      const before=draft()?.actions||[];
      const after=before.filter(x=>x.seat!==seat||x.lab!==lab||
        (command!=='reset'&&!(command==='insert.lab'&&x.command==='insert.param')&&
        (x.command!==command||x.k!==k||(!lab&&!C.get(command)?.value))));
      if(!clearing)after.push(move);
      if(after.length>512)return false;
      edit(g=>{if(after.length)g.actions=after;else delete g.actions;},o?.merge);
      return true;
    }},
  {id:'design.genre.transition',args:{i:'int',field:'str',value:'any'},label:'Transition out',noIcon:'form',
    tip:'The final bar of this section, even when it was split into several patterns.',
    when:(_,a)=>{
      if(!inSecs(a.i))return false;
      if(a.field==='mode')return ['AUTO','OFF',...M.REMIX_MODES].includes(a.value);
      if(a.field==='length')return M.REMIX_LENGTHS.includes(a.value);
      return (a.field==='mix'||a.field==='amount')&&Number.isInteger(a.value)&&a.value>=0&&a.value<=100;
    },
    whyNot:'Choose a section and transition setting',gen:()=>null,
    run:(_,a,o)=>edit(g=>{
      const section=secsOf(g)[a.i];if(!section)return;
      const own=section.own??={};
      if(a.field==='mode'&&a.value==='AUTO')delete own.transition;
      else own.transition={mode:'BUILD',...own.transition,[a.field]:a.value};
      if(!Object.keys(own).length)delete section.own;
    },o?.merge)},
  {id:'design.genre.tile',args:{i:'int',field:'str',value:'any'},label:'Transform the melody',noIcon:'transform row',
    tip:'Edit the ordered transformation tiles that play the lead patterns of every new take.',
    when:(_,a)=>{
      const steps=draft()?.transform?.steps||[];
      if(!has()||a.i<0||a.i>steps.length||a.i>=16)return false;
      const TT=window.S88TransformTiles;
      if(a.field==='tile')return a.value==='OFF'?a.i<=steps.length:TT.LIST.some(t=>t.id===a.value&&t.in==='notes'&&t.out==='notes');
      const q=TT.get(steps[a.i]?.tile||'')?.params.find(x=>x.key===a.field);
      return !!q&&(q.choices?q.choices.includes(a.value):q.type==='bool'?typeof a.value==='boolean':
        q.type==='str'?typeof a.value==='string':Number.isFinite(a.value)&&a.value>=(q.min??-Infinity)&&a.value<=(q.max??Infinity));
    },whyNot:'Choose a melody transform and one of its settings',gen:()=>null,
    run:(_,a,o)=>edit(g=>{
      const steps=(g.transform??={}).steps??=[];
      if(a.field==='tile'){
        if(a.value==='OFF')steps.splice(a.i,1);
        else steps[a.i]={tile:a.value};
      }else {
        const item=steps[a.i];
        if(item)(item.params??={})[a.field]=a.value;
      }
      if(!steps.length)delete g.transform;
    },o?.merge)}
]);

C.defs('design', [
  // ---- progressions
  { id: 'design.genre.prog.add', args: { from: 'int?', name: 'str?', value: 'str?', sec: 'int?' }, label: 'NEW PROGRESSION', icon: 'plus',
    when: (c, a) => has() && nProgs() < PART_MAX && (a.from == null || (a.from >= 0 && a.from < nProgs())) && (a.value == null || !!chordsOf(String(a.value))) && (a.sec == null || inSecs(a.sec)),
    whyNot: (c, a) => !has() ? 'Open a genre first' : a.value != null && !chordsOf(String(a.value)) ? 'Numerals of the mode, as I IV V' : 'Sixteen at most', tip: (c, a) => a.from == null ? 'A copy of this one, ready to change' : 'A copy of ' + (listOf(/** @type {BandGenre} */ (draft()), 'prog')[a.from | 0] || { name: 'it' }).name,
    gen: (c, r) => has() ? (rnd(r, 2) ? { from: rnd(r, nProgs()) } : { value: PROG_GEN[rnd(r, PROG_GEN.length)] }) : null,
    run: (c, a) => edit(g0 => { pinProgression(g0); const g = ownProgs(g0), i = selSec(), src = a.from != null ? a.from | 0 : a.sec != null ? band().sectionParts(g, secsOf(g)[a.sec | 0]).prog : i >= 0 ? band().sectionParts(g, secsOf(g)[i]).prog : g.progs.length - 1;
      const from = g.progs[Math.max(0, src)] || g.progs[0], names = g.progs.map(p => p.name), chords = a.value != null ? /** @type {BandGenreChord[]} */ (chordsOf(String(a.value))) : clone(from.chords);
      g.progs.push({ name: freeName(names, a.name ? String(a.name) : a.value != null ? 'PROG ' + (names.length + 1) : from.name), chords });
      if (a.sec != null) secsOf(g)[a.sec | 0].prog = g.progs.length - 1; D().gprog = g.progs.length - 1; }) },
  { id: 'design.genre.prog.set', args: { p: 'int', value: 'str', name: 'str?' }, label: 'TYPE A PROGRESSION', noIcon: 'typed',
    prompt: { title: 'TYPE A PROGRESSION', text: 'Numerals, a quality after a colon, beats after a star', value: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return g && p ? chordsText(p.chords, bpbOf(g)) : ''; }, max: 80 },
    when: (c, a) => has() && a.p >= 0 && a.p <= Math.min(nProgs(), PART_MAX - 1) && (a.value === undefined || !!chordsOf(String(a.value))), whyNot: () => 'Numerals of the mode, as I IV V',
    tip: 'Numerals of the mode, a quality after a colon, beats after a star', gen: (c, r) => has() ? { p: rnd(r, nProgs()), value: PROG_GEN[rnd(r, PROG_GEN.length)] } : null,
    run: (_c, a) => edit(g0 => { if (a.name == null) pinProgression(g0, a.p | 0); const g = ownProgs(g0); if (g.changes) g.changes[a.p | 0] = null; const p = a.p | 0, chords = /** @type {BandGenreChord[]} */ (chordsOf(String(a.value))), names = g.progs.map((q, k) => k === p ? '' : q.name);
      const name = a.name != null ? nameOf(a.name) : g.progs[p] ? g.progs[p].name : freeName(names, PROG_NAMES[p] || 'PROG ' + (p + 1));
      g.progs[p] = { name, chords }; }) },
  { id: 'design.genre.prog.rename', args: { p: 'int', value: 'str' }, label: 'RENAME', icon: 'rename', when: (c, a) => has() && a.p >= 0 && a.p < nProgs() && (a.value === undefined || !!String(a.value).trim()),
    prompt: { title: 'NAME THE PROGRESSION', text: 'Its name:', value: (c, a) => { const g = draft(); return g ? (partsOf(g).progs[a.p | 0] || { name: '' }).name : ''; }, max: 16, upper: true },
    whyNot: () => 'Pick a progression', tip: 'Give this chord sequence another name', gen: (c, r) => has() ? { p: rnd(r, nProgs()), value: ['HOOK', 'TURN', 'VERSE'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { pinProgression(g0, a.p | 0); const g = ownProgs(g0), p = a.p | 0; g.progs[p].name = freeName(g.progs.map((q, k) => k === p ? '' : q.name), String(a.value)); }) },
  { id: 'design.genre.prog.remove', needs: () => has() && nProgs() < 2 ? ['design.genre.prog.add', {}] : null, args: { p: 'int' }, label: 'DELETE THE PROGRESSION', icon: 'trash',
    when: (c, a) => has() && nProgs() > 1 && a.p >= 0 && a.p < nProgs(), whyNot: () => 'A genre keeps one at least', tip: 'Sections playing it go back to their default',
    gen: (c, r) => nProgs() > 1 ? { p: rnd(r, nProgs()) } : null,
    run: (c, a) => edit(g0 => { pinProgression(g0); const g = ownProgs(g0), p = a.p | 0; g.progs.splice(p, 1); for (const q of secsOf(g)) q.prog = shifted(q.prog, p); D().gprog = Math.max(0, Math.min(D().gprog | 0, g.progs.length - 1)); }) },
  { id: 'design.genre.prog.chord', args: { p: 'int', i: 'int', deg: 'int?', q: 'str?', beats: 'num?', drag: 'str?' }, label: 'A CHORD', noIcon: 'a choice',
    when: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return !!p && a.p >= 0 && a.i >= 0 && a.i < p.chords.length && (a.deg == null || (a.deg >= 0 && a.deg < 7)) && (a.q == null || a.q === '' || !!window.S88.chordTones(a.q)) && (a.beats == null || (a.beats > 0 && a.beats <= 64)); },
    whyNot: () => 'Pick a chord', tip: (c, a) => a.deg != null ? 'The chord on degree ' + ((a.deg | 0) + 1) : a.q != null ? (a.q ? 'Quality ' + a.q : 'The genre\'s own quality') : 'Its degree, quality and beats',
    gen: (c, r) => { const g = draft(); if (!g) return null; const p = rnd(r, nProgs()), n = partsOf(g).progs[p].chords.length; return [{ p, i: rnd(r, n), deg: rnd(r, 7) }, { p, i: rnd(r, n), q: ['', 'MIN', '7', 'MAJ7'][rnd(r, 4)] }, { p, i: rnd(r, n), beats: [2, 4, 8][rnd(r, 3)] }][rnd(r, 3)]; },
    run: (_c, a) => edit(g0 => { pinProgression(g0, a.p | 0); const g = ownProgs(g0), ch = g.progs[a.p | 0]?.chords[a.i | 0], bpb = bpbOf(g); if (!ch) return;
      if (a.deg != null) { ch.deg = clamp(a.deg | 0, 0, 6); delete ch.alt; }
      if (a.q != null) { if (a.q) ch.q = String(a.q); else delete ch.q; }
      if (a.beats != null) { if (Math.abs(+a.beats - bpb) > 1e-9) ch.beats = +a.beats; else delete ch.beats; } }, a.drag ? 'chord:' + a.drag : '') },
  { id: 'design.genre.prog.chordAdd', args: { p: 'int', at: 'int?', deg: 'int?' }, label: 'ADD A CHORD', icon: 'plus',
    when: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return !!p && a.p >= 0 && p.chords.length < 32 && (a.at == null || (a.at >= 0 && a.at <= p.chords.length)) && (a.deg == null || (a.deg >= 0 && a.deg < 7)); },
    whyNot: () => 'Thirty-two chords at most', tip: 'Another chord, like the one before it', gen: (c, r) => has() ? { p: rnd(r, nProgs()) } : null,
    run: (_c, a) => edit(g0 => { pinProgression(g0, a.p | 0); const l = ownProgs(g0).progs[a.p | 0].chords, at = a.at == null ? l.length : a.at | 0, ch = clone(l[Math.max(0, at - 1)] || { deg: 0 }); if (a.deg != null) { ch.deg = a.deg | 0; delete ch.alt; } l.splice(at, 0, ch); }) },
  { id: 'design.genre.prog.chordRemove', args: { p: 'int', i: 'int' }, label: 'DELETE THE CHORD', icon: 'trash',
    when: (c, a) => { const g = draft(), p = g ? partsOf(g).progs[a.p | 0] : null; return !!p && a.p >= 0 && p.chords.length > 1 && a.i >= 0 && a.i < p.chords.length; },
    whyNot: () => 'A progression keeps one chord at least', tip: 'The chords after it move up', gen: (c, r) => { const g = draft(); if (!g) return null; const p = rnd(r, nProgs()), n = partsOf(g).progs[p].chords.length; return n > 1 ? { p, i: rnd(r, n) } : null; },
    run: (_c, a) => edit(g0 => { pinProgression(g0, a.p | 0); ownProgs(g0).progs[a.p | 0].chords.splice(a.i | 0, 1); }) },
  // ---- themes, a chair at a time (c 0 bass, 1 keys, 2 lead)
  { id: 'design.genre.tune.add', args: { c: 'int', from: 'int?', name: 'str?', value: 'str?', sec: 'int?' }, label: 'NEW THEME', icon: 'plus',
    when: (c, a) => has() && a.c >= 0 && a.c < 3 && nTunes(a.c | 0) < PART_MAX && (a.from == null || (a.from >= 0 && a.from < nTunes(a.c | 0))) && (a.sec == null || inSecs(a.sec)),
    whyNot: () => has() ? 'Sixteen at most' : 'Open a genre first', tip: (c, a) => 'A copy of this ' + (CHAIRS[a.c | 0] || 'chair') + ' theme, ready to change',
    gen: (c, r) => has() ? { c: rnd(r, 3) } : null,
    run: (_c, a) => edit(g0 => { pinPlayer(g0, a.c | 0); const g = ownParts(g0), t = a.c | 0, l = g.tunes[t] ||= [], i = a.sec != null ? a.sec | 0 : selSec(), src = a.from != null ? a.from | 0 : i >= 0 ? Math.max(0, band().sectionParts(g, secsOf(g)[i]).tunes[t]) : l.length - 1;
      const from = l[src] || l[0], q = a.sec != null ? secsOf(g)[a.sec | 0] : undefined;
      l.push({ ...(a.value == null ? from : {}), name: freeName(l.map(x => x.name), a.name ? String(a.name) : nextLetter(l.map(x => x.name))), text: a.value != null ? tuneText(g, String(a.value)) : from?.text || '' });
      if (q) { q.tunes = (q.tunes || [-1, -1, -1]).slice(); q.tunes[t] = l.length - 1; joinPlayer(q,t); } D().gtune = l.length - 1; D().gt = t; }) },
  { id: 'design.genre.tune.set', args: { c: 'int', k: 'int', value: 'str', name: 'str?', accent: 'str?', slide: 'str?' }, label: 'TYPE A THEME', noIcon: 'typed',
    prompt: { title: 'TYPE A THEME', text: 'A step a character: 1-9, a-c, . or -', value: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return l && l[a.k | 0] ? l[a.k | 0].text : ''; }, max: 48 },
    when: (c, a) => has() && a.c >= 0 && a.c < 3 && a.k >= 0 && a.k <= Math.min(nTunes(a.c | 0), PART_MAX - 1), whyNot: () => 'Pick a theme',
    tip: 'A step a character: 1-9, a-c, a dot to rest, a dash to hold', gen: (c, r) => has() ? { c: rnd(r, 3), k: 0, value: TUNE_GEN[rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), l = g.tunes[a.c | 0], k = a.k | 0, names = l.map((x, j) => j === k ? '' : x.name);
      const text = tuneText(g, String(a.value));
      /** which steps are marked: an x, and a dot for none @param {unknown} row */
      const marks = row => fit(String(row).replace(/[^x]/g, '.'), text.length);
      l[k] = { name: a.name != null ? nameOf(a.name) : l[k] ? l[k].name : nextLetter(names), text, ...a.accent && { accent: marks(a.accent) }, ...a.slide && { slide: marks(a.slide) } }; }) },
  { id: 'design.genre.tune.rename', args: { c: 'int', k: 'int', value: 'str' }, label: 'RENAME', icon: 'rename', when: (c, a) => has() && a.k >= 0 && a.k < nTunes(a.c | 0) && (a.value === undefined || !!String(a.value).trim()),
    prompt: { title: 'NAME THE THEME', text: 'Its name:', value: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return l && l[a.k | 0] ? l[a.k | 0].name : ''; }, max: 16, upper: true },
    whyNot: () => 'Pick a theme', tip: 'Give this tune another name', gen: (c, r) => has() ? { c: rnd(r, 3), k: 0, value: ['HOOK', 'RIFF', 'A'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const l = ownParts(g0).tunes[a.c | 0], k = a.k | 0; l[k].name = freeName(l.map((x, j) => j === k ? '' : x.name), String(a.value)); }) },
  { id: 'design.genre.tune.remove', needs: () => has() && nTunes(0) < 2 ? ['design.genre.tune.add', { c: 0 }] : null, args: { c: 'int', k: 'int' }, label: 'DELETE THE THEME', icon: 'trash',
    when: (c, a) => has() && nTunes(a.c | 0) > 1 && a.k >= 0 && a.k < nTunes(a.c | 0), whyNot: () => 'A chair keeps one theme at least', tip: 'Sections playing it go back to the first',
    gen: (c, r) => { const t = rnd(r, 3); return nTunes(t) > 1 ? { c: t, k: rnd(r, nTunes(t)) } : null; },
    run: (c, a) => edit(g0 => { const g = ownParts(g0), t = a.c | 0, k = a.k | 0; g.tunes[t].splice(k, 1); for (const q of secsOf(g)) if (q.tunes) q.tunes[t] = /** @type {number} */ (shifted(q.tunes[t], k)); D().gtune = 0; }) },
  { id: 'design.genre.tune.mark', whyNot: () => has() ? 'Choose a step of the tune, to slide or to accent' : 'Open a genre first', args: { c:'int', k:'int', step:'int', mark:'str' }, label: 'NOTE ARTICULATION', noIcon: 'a step',
    when: (_c,a) => has() && a.c >= 0 && a.c < 3 && a.k >= 0 && a.k < nTunes(a.c) &&
      ['slide','accent'].includes(a.mark) && a.step >= -1 && a.step < stepsOf(draft()) * 4,
    tip: 'Write accents or slides into notes. Reset a row to let the player choose again.',
    gen: () => has() ? {c:0,k:0,step:0,mark:'accent'} : null,
    run: (_c,a) => edit(g => {
      pinPlayer(g,a.c);
      const line = ownParts(g).tunes[a.c]?.[a.k], mark = a.mark === 'slide' ? 'slide' : 'accent';
      if (!line) return;
      if (a.step < 0) { delete line[mark]; return; }
      if (!/[1-9a-i]/.test(line.text[a.step] || '')) return;
      const cells = [...fit(line[mark] || '',line.text.length)];
      cells[a.step] = cells[a.step] === 'x' ? '.' : 'x';
      line[mark] = cells.join('');
    }) },
  { id: 'design.genre.tune.note', args: { c: 'int', k: 'int', step: 'int', s: 'int?', n: 'int?', l: 'int?', erase: 'bool?' },
    label: 'EDIT A THEME NOTE', noIcon: 'a note in the theme',
    tip: 'Move a note, set its scale degree or change its duration in steps. Degree zero is home.',
    when: (_c, a) => has() && a.c >= 0 && a.c < 3 && a.k >= 0 && a.k < nTunes(a.c) && a.step >= 0 &&
      (a.n == null || a.n >= -9 && a.n <= 8) && (a.l == null || a.l >= 1) && (a.s == null || a.s >= 0),
    whyNot: () => 'Pick a step and a scale degree',
    gen: (_c, r) => has() ? { c: rnd(r, 3), k: 0, step: 0, n: rnd(r, 7) } : null,
    run: (_c, a) => {
      const g = draft(), t = a.c | 0, k = a.k | 0, step = a.step | 0;
      if (!g) return;
      const line = partsOf(band().rollGenre(g, D().gseed)).tunes[t][k];
      const text = fitT(g, line.text), theme = band().parseTheme(text, stepsOf(g));
      const notes = theme.drums ? [] : theme.notes;
      const old = notes.find(x => x.s === step), start = a.s ?? step, len = a.l ?? old?.l ?? 1, degree = a.n ?? old?.d;
      if (degree == null || step >= text.length || start + len > text.length || (a.erase && !old) ||
          notes.some(x => x !== old && x.s < start + len && x.s + x.l > start)) return;
      const cells = [...text];
      if (old) cells.fill('.', step, step + old.l);
      if (!a.erase) { cells[start] = 'ihgfedcba123456789'[degree + 9]; cells.fill('-', start + 1, start + len); }
      edit(d => { pinPlayer(d, t); const line = ownParts(d).tunes[t]?.[k]; if (!line) return; line.text = cells.join('');
        for (const key of /** @type {const} */ (['accent','slide'])) if (old && line[key]) {
          const row = [...line[key]], was = row[step] || '.'; row[step] = '.';
          if (!a.erase) row[start] = was;
          line[key] = row.join('');
        } });
    } },
  { id: 'design.genre.tune.cell', args: { c: 'int', k: 'int', step: 'int', value: 'str', drag: 'str?' }, label: 'A STEP', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return !!l && a.c >= 0 && a.k >= 0 && a.k < l.length && a.step >= 0 && a.step < l[a.k | 0].text.length && NOTE_CHARS.has(String(a.value)); },
    whyNot: () => has() ? 'Not a step of that theme' : 'Open a genre first',
    tip: (c, a) => a.value === undefined ? 'Note, drag to paint' : String(a.value) === '.' ? 'Rest' : String(a.value) === '-' ? 'Hold' : 'Degree ' + String(a.value).toUpperCase(),
    gen: (c, r) => { const g = draft(); if (!g) return null; const t = rnd(r, 3), k = rnd(r, nTunes(t)); return { c: t, k, step: rnd(r, partsOf(g).tunes[t][k].text.length), value: ROWS.concat(['.', '-'])[rnd(r, 14)] }; },
    run: (c, a) => edit(g0 => { const x = ownParts(g0).tunes[a.c | 0][a.k | 0], i = a.step | 0; x.text = x.text.slice(0, i) + String(a.value) + x.text.slice(i + 1); }, a.drag ? 'tune:' + a.drag : '') },
  { id: 'design.genre.tune.length', args: { c: 'int', k: 'int', bars: 'int?' }, label: (_c, a) => { const g = draft(), l = g ? partsOf(g).tunes[a.c | 0] : null; return l && l[a.k | 0] && barsOf(l[a.k | 0].text) > 1 ? 'ONE BAR' : 'TWO BARS'; }, icon: 'steps',
    when: (_c, a) => has() && a.c >= 0 && a.k >= 0 && a.k < nTunes(a.c | 0), whyNot: () => 'Pick a theme', tip: 'One to four bars, repeating the pattern to fill longer lengths',
    gen: (c, r) => has() ? { c: rnd(r, 3), k: 0 } : null,
    run: (_c, a) => edit(g0 => { pinPlayer(g0, a.c | 0);
      const g = ownParts(g0), x = g.tunes[a.c | 0]?.[a.k | 0], n = stepsOf(g), s = fitT(g, x?.text);
      if (!x) return;
      const bars = a.bars == null ? (barsOf(s) > 1 ? 1 : 2) : clamp(a.bars | 0, 1, 4);
      x.text = s.repeat(bars).slice(0, n * bars);
      for (const key of /** @type {const} */ (['accent','slide'])) { const row = x[key]; if (row) x[key] = row.repeat(bars).slice(0,n*bars); } }) },
  // ---- drum bars
  { id: 'design.genre.beat.add', args: { from: 'int?', name: 'str?', value: 'str?', sec: 'int?' }, label: 'NEW DRUM BAR', icon: 'plus',
    when: (c, a) => has() && nBeats() < PART_MAX && (a.from == null || (a.from >= 0 && a.from < nBeats())) && (a.sec == null || inSecs(a.sec)),
    whyNot: () => has() ? 'Sixteen at most' : 'Open a genre first', tip: 'A copy of this bar, ready to change', gen: (c, r) => has() ? { from: rnd(r, nBeats()) } : null,
    run: (_c, a) => edit(g0 => { pinPlayer(g0, 3, a.sec); const g = ownParts(g0), l = g.beats, i = a.sec != null ? a.sec | 0 : selSec(), src = a.from != null ? a.from | 0 : i >= 0 ? Math.max(0, band().sectionParts(g, secsOf(g)[i]).beat) : l.length - 1;
      l.push({ name: freeName(l.map(x => x.name), a.name ? String(a.name) : nextLetter(l.map(x => x.name))), lanes: a.value != null ? beatLanes(g, String(a.value)) : clone((l[src] || l[0]).lanes) });
      const q = a.sec != null ? secsOf(g)[a.sec] : undefined; if (q) { q.beat = l.length - 1; joinPlayer(q,3); } D().gbeat = l.length - 1; }) },
  { id: 'design.genre.beat.set', args: { k: 'int', value: 'str', name: 'str?' }, label: 'TYPE A DRUM BAR', noIcon: 'typed',
    prompt: { title: 'TYPE A DRUM BAR', text: 'Lane letters, each its steps', value: (c, a) => { const g = draft(), b = g ? partsOf(g).beats[a.k | 0] : null; return b ? Object.keys(b.lanes).map(k => k + b.lanes[k]).join(' ') : ''; }, max: 200 },
    when: (c, a) => has() && a.k >= 0 && a.k <= Math.min(nBeats(), PART_MAX - 1), whyNot: () => 'Pick a drum bar',
    tip: 'Lanes as K x...x... S ....x...', gen: (c, r) => has() ? { k: rnd(r, nBeats()), value: ['K x...x...x...x... H ..x...x...x...x.', 'K x.....x.x..... S ....x.......x...'][rnd(r, 2)] } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), l = g.beats, k = a.k | 0, names = l.map((x, j) => j === k ? '' : x.name);
      l[k] = { name: a.name != null ? nameOf(a.name) : l[k] ? l[k].name : nextLetter(names), lanes: beatLanes(g, String(a.value)) }; }) },
  { id: 'design.genre.beat.rename', args: { k: 'int', value: 'str' }, label: 'RENAME', icon: 'rename', when: (c, a) => has() && a.k >= 0 && a.k < nBeats() && (a.value === undefined || !!String(a.value).trim()),
    prompt: { title: 'NAME THE DRUM BAR', text: 'Its name:', value: (c, a) => { const g = draft(); return g ? (partsOf(g).beats[a.k | 0] || { name: '' }).name : ''; }, max: 16, upper: true },
    whyNot: () => 'Pick a drum bar', tip: 'Give this beat another name', gen: (c, r) => has() ? { k: rnd(r, nBeats()), value: ['FILL', 'HALF', 'A'][rnd(r, 3)] } : null,
    run: (c, a) => edit(g0 => { const l = ownParts(g0).beats, k = a.k | 0; l[k].name = freeName(l.map((x, j) => j === k ? '' : x.name), String(a.value)); }) },
  { id: 'design.genre.beat.remove', needs: () => has() && nBeats() < 2 ? ['design.genre.beat.add', {}] : null, args: { k: 'int' }, label: 'DELETE THE DRUM BAR', icon: 'trash',
    when: (c, a) => has() && nBeats() > 1 && a.k >= 0 && a.k < nBeats(), whyNot: () => 'A genre keeps one drum bar at least', tip: 'Sections playing it go back to the first',
    gen: (c, r) => nBeats() > 1 ? { k: rnd(r, nBeats()) } : null,
    run: (c, a) => edit(g0 => { const g = ownParts(g0), k = a.k | 0; g.beats.splice(k, 1); for (const q of secsOf(g)) q.beat = shifted(q.beat, k); D().gbeat = 0; }) },
  { id: 'design.genre.beat.hit', args: { k: 'int', lane: 'str', step: 'int', value: 'str', drag: 'str?', sec: 'int?' }, label: 'A DRUM STEP', noIcon: 'a grid cell',
    when: (c, a) => { const g = draft(); return !!g && a.k >= 0 && a.k < nBeats() && LANES.includes(String(a.lane)) && String(a.lane).length === 1 && a.step >= 0 && a.step < stepsOf(g) && ['.', 'x', 'X'].includes(String(a.value)); },
    whyNot: () => has() ? 'Not a step of that drum bar' : 'Open a genre first',
    tip: (c, a) => a.lane === undefined ? 'Hit, accent, nothing' : (LANE_NAMES[LANES.indexOf(String(a.lane))] || 'LANE') + ', step ' + ((a.step | 0) + 1),
    gen: (c, r) => { const g = draft(); return g ? { k: rnd(r, nBeats()), lane: LANES[rnd(r, 8)], step: rnd(r, stepsOf(g)), value: ['.', 'x', 'X'][rnd(r, 3)] } : null; },
    run: (_c, a) => edit(g0 => { pinPlayer(g0, 3, a.sec); const g = ownParts(g0), b = g.beats[a.k | 0]; if (!b) return; const n = stepsOf(g), l = String(a.lane), x = [...fit(b.lanes[l] || '', n)]; x[a.step | 0] = String(a.value);
      const s = x.join(''); if (/[xX]/.test(s)) b.lanes[l] = s; else delete b.lanes[l]; }, a.drag ? 'hit:' + a.drag : '') },
  // ---- what a section plays: -1 its default (the progression its role plays, theme A, bar A), -2 ANY (the dice), else a part
  { id: 'design.genre.sec.prog', needs: needSecs(1), args: { i: 'int', value: 'int' }, label: 'PROGRESSION', noIcon: 'a palette item',
    when: (c, a) => inSecs(a.i) && a.value >= -2 && a.value < nProgs(), whyNot: () => 'Pick a section',
    tip: (c, a) => a.value === -2 ? 'A progression the dice choose' : a.value === -1 ? 'The one its role plays' : 'This section plays it',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, nProgs() + 2) - 2 } : null; },
    run: (c, a) => edit(g => { secsOf(g)[a.i | 0].prog = a.value | 0; }) },
  { id: 'design.genre.sec.tune', needs: needSecs(1), args: { i: 'int', c: 'int', value: 'int' }, label: 'THEME', noIcon: 'a palette item',
    when: (c, a) => inSecs(a.i) && a.c >= 0 && a.c < 3 && a.value >= -2 && a.value < nTunes(a.c | 0), whyNot: () => 'Pick a section',
    tip: (c, a) => a.value === -2 ? 'A theme the dice choose' : a.value === -1 ? 'The first theme' : 'This section plays it',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0, t = rnd(r, 3); return n ? { i: rnd(r, n), c: t, value: rnd(r, nTunes(t) + 2) - 2 } : null; },
    run: (_c, a) => edit(g => { const q = secsOf(g)[a.i | 0]; if (!q) return; q.tunes = (q.tunes || [-1, -1, -1]).slice(); q.tunes[a.c | 0] = a.value | 0; if (a.value >= 0) joinPlayer(q,a.c); }) },
  { id: 'design.genre.sec.beat', needs: needSecs(1), args: { i: 'int', value: 'int' }, label: 'DRUM BAR', noIcon: 'a palette item',
    when: (c, a) => inSecs(a.i) && a.value >= -2 && a.value < nBeats(), whyNot: () => 'Pick a section',
    tip: (c, a) => a.value === -2 ? 'A drum bar the dice choose' : a.value === -1 ? 'The first drum bar' : 'This section plays it',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), value: rnd(r, nBeats() + 2) - 2 } : null; },
    run: (_c, a) => edit(g => { const q = secsOf(g)[a.i]; if (!q) return; q.beat = a.value | 0; if (a.value >= 0) joinPlayer(q,3); }) },
  // (a script's: the parts a section plays, by name; the last section when i is not given)
  { id: 'design.genre.sec.parts', needs: needSecs(1), args: { i: 'int?', prog: 'str?', bass: 'str?', keys: 'str?', lead: 'str?', drums: 'str?' }, label: 'WHAT IT PLAYS', noIcon: 'a script',
    when: (c, a) => { const g = draft(); if (!g || !secsOf(g).length || (a.i != null && !inSecs(a.i))) return false; const P = partsOf(g);
      return [[a.prog, P.progs], [a.bass, P.tunes[0]], [a.keys, P.tunes[1]], [a.lead, P.tunes[2]], [a.drums, P.beats]].every(([s, l]) => !Number.isNaN(refOf(/** @type {string} */ (s), /** @type {{ name: string }[]} */ (l)))); },
    whyNot: () => 'Name parts the genre has, or ANY', tip: 'The parts a section plays, by name',
    gen: (c, r) => { const g = draft(); return g && secsOf(g).length ? { prog: ['', 'ANY', 'VERSE'][rnd(r, 3)] } : null; },
    run: (c, a) => edit(g => { const l = secsOf(g), q = l[a.i == null ? l.length - 1 : a.i | 0], P = partsOf(g);
      if (a.prog != null) q.prog = refOf(a.prog, P.progs); if (a.drums != null) q.beat = refOf(a.drums, P.beats);
      [a.bass, a.keys, a.lead].forEach((s, t) => { if (s == null) return; q.tunes = (q.tunes || [-1, -1, -1]).slice(); q.tunes[t] = refOf(s, P.tunes[t]); }); }) },
  // ---- the timeline: a section picked, moved to a place, its bars (a drag one undo step: drag, the gesture's key)
  { id: 'design.genre.sec.pick', needs: needSecs(1), args: { i: 'int' }, label: 'PICK A SECTION', noIcon: 'a bar', when: (c, a) => a.i === -1 || inSecs(a.i), whyNot: () => 'No such section',
    tip: 'Show what it plays', gen: (_c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; }, run: (_c, a) => { D().gsi = a.i | 0;
      const loop = pending || HEARD;
      return loop?.i != null && a.i >= 0 && loop.i !== a.i ? cue(a.i) : undefined;
    } },
  { id: 'design.genre.sec.to', needs: needSecs(2), args: { i: 'int', to: 'int', drag: 'str?' }, label: 'MOVE THE SECTION', noIcon: 'a drag',
    when: (c, a) => inSecs(a.i) && inSecs(a.to), whyNot: () => 'No such section', tip: 'Drag it along the form',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n > 1 ? { i: rnd(r, n), to: rnd(r, n) } : null; },
    run: (c, a) => { if ((a.i | 0) === (a.to | 0)) return; edit(g => { const l = secsOf(g).slice(), [q] = l.splice(a.i | 0, 1); l.splice(a.to | 0, 0, q); g.sections = l; if (D().gsi === (a.i | 0)) D().gsi = a.to | 0;
      const from = a.i | 0, to = a.to | 0; heardMoves(k => k === from ? to : k > from && k <= to ? k - 1 : k < from && k >= to ? k + 1 : k); }, a.drag ? 'to:' + a.drag : ''); } },
  { id: 'design.genre.sec.size', needs: needSecs(1), args: { i: 'int', bars: 'int', drag: 'str?' }, label: 'SECTION LENGTH', noIcon: 'a drag',
    when: (c, a) => inSecs(a.i) && a.bars >= 0 && a.bars <= 64, whyNot: () => 'From 1 to 64 bars, 0 the genre\'s', tip: 'Drag its end: bars, 0 the genre\'s',
    gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n), bars: [0, 2, 4, 8, 16][rnd(r, 5)] } : null; },
    run: (c, a, o) => edit(g => { secsOf(g)[a.i | 0].bars = a.bars | 0; }, a.drag ? 'size:' + a.drag : o?.merge) },
  { id: 'design.genre.sec.copy', needs: needSecs(1), args: { i: 'int' }, label: 'COPY THE SECTION', icon: 'dup', when: (c, a) => inSecs(a.i) && secsOf(/** @type {BandGenre} */ (draft())).length < SEC_MAX,
    whyNot: () => 'Twenty-four sections at most', tip: 'Another like it, after it', gen: (c, r) => { const g = draft(), n = g ? secsOf(g).length : 0; return n ? { i: rnd(r, n) } : null; },
    run: (c, a) => edit(g => { const l = secsOf(g).slice(), i = a.i | 0; l.splice(i + 1, 0, clone(l[i])); g.sections = l; D().gsi = i + 1; heardMoves(k => k > i ? k + 1 : k); }) },
  // ---- the draft's own undo (a genre is not the song)
  { id: 'design.genre.undo', args: {}, label: 'UNDO', icon: 'undo', when: () => has() && (D().gundo || []).length > 0, whyNot: () => 'Nothing to undo', tip: 'The genre as it was before',
    gen: () => ({}), run: () => { restore(); refreshHear(); } },
  { id: 'design.genre.redo', args: {}, label: 'REDO', icon: 'redo', when: () => has() && (D().gredo || []).length > 0, whyNot: () => 'Nothing to redo', tip: 'The change undone, again',
    gen: () => ({}), run: () => { restore(true); refreshHear(); } },
]);
C.hints('design', () => {
  const g = draft();
  if (!g) return [];
  /** @type {{ command: string, args: object, ask?: string[], why: string }[]} */
  const out = [
    { command: 'design.genre.prog.add', args: { value: 'I VI IV V' }, why: 'Add a chord progression to the custom genre' },
    { command: 'design.genre.save', args: {}, ask: ['value'], why: 'Save the customized genre under Yours' },
  ];
  if (C.get('band.newSong')) out.push({ command: 'design.genre.make', args: {}, why: 'Generate a full song from this custom genre' });
  return out;
});
})();
