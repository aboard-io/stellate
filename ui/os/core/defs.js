// STELLATE 88 system software: the screen's own tables. Each prefers the engine's table on
// window.S88 when model.js has it and falls back to the spec (docs/STELLATE88.md) when it does
// not, so the screen runs against either. Also: normalize(song), which fills the version 2
// fields the screen edits. Defines window.S88D.
(function () {
'use strict';
const M = window.S88, D = window.S88D = /** @type {S88DefsApi} */ ({});
/** the model's table when it has one (that passes ok), else ours
 * @template {keyof S88Model} K @template T
 * @param {K} name @param {T} fallback @param {(v: NonNullable<S88Model[K]>) => boolean} [ok]
 * @returns {NonNullable<S88Model[K]> | T} */
const pref = (name, fallback, ok) => { const v = M && M[name]; return v && (!ok || ok(v)) ? v : fallback; };

D.OPTYPES = ['OFF', 'OSC', 'FM', 'TABLE', 'PD', 'PLUCK', 'SAMPLE', 'VOICE', 'DRUM', 'PHYS', 'ADD', 'SPECTRA', 'VECTOR', 'SPLICE', 'SHAPER', 'FORMANT', 'CHAOS', 'FM6', 'FM4', 'PIANO', 'WIND', 'BRASS', 'BUILT', 'GUITAR', 'STRUCK', 'NET', 'WILD', 'HAND'];
if (M.OPTYPES && M.OPTYPES.length >= 9) D.OPTYPES = M.OPTYPES.slice();
D.OPTYPE_TIP = { OFF: 'Silent', OSC: 'Oscillator', FM: 'Sine with feedback, for FM', TABLE: 'Wave cube',
  PD: 'Phase distortion', PLUCK: 'Plucked string', SAMPLE: 'Sample from the library', VOICE: 'Formant singer, 1 to 4 voices', DRUM: 'Analog drum' };
for (const [k, v] of Object.entries(M.KINDS || {})) D.OPTYPE_TIP[k] = v.tip; // (spec 57: the kinds past DRUM, from the engine's table)
// an OSC's waves as a picker shows them, and the number each is in the song (8..10 were version 1's tables)
// (section 31: by family, M.WAVE_FAMILIES)
D.WAVE_VALS = pref('OSC_WAVES', [0, 1, 2, 3, 4, 5, 6, 7, 11, 12]).slice();
D.WAVES = D.WAVE_VALS.map(w => (M.WAVES || [])[w] || ['SINE', 'TRIANGLE', 'SAW', 'PULSE', 'TRI&SAW', 'PULSE&SAW', 'WHITE NOISE', 'METAL', '', '', '', 'PULSE&TRI', 'PULSE&TRI&SAW'][w]);
D.waveIndex = v => Math.max(0, D.WAVE_VALS.indexOf(v | 0));
D.waveName = w => (M.WAVES || [])[w] || D.WAVES[D.waveIndex(w)];
// what each wave is, in plain words (by the song's number)
D.WAVE_TIP = { 0: 'A pure tone', 1: 'Soft and hollow, odd harmonics', 2: 'Bright, every harmonic', 3: 'Hollow, its width set by PW', 4: "The STELLATE 84's triangle and saw ANDed",
  5: "The STELLATE 84's pulse and saw ANDed", 6: 'White noise. TONE darkens it', 7: 'A short noise loop, metallic', 11: "The STELLATE 84's pulse and triangle ANDed",
  12: "The STELLATE 84's three waves ANDed", 13: 'A sine with its lower half cut off', 14: 'A sine folded up, full-wave rectified', 15: 'A triangle leaning into a saw. SHAPE leans it',
  16: 'Round like a sine, a little brighter', 17: 'A ramp that curves up. SHAPE bends it', 18: 'A ramp that curves over. SHAPE bends it', 19: 'A sine in four steps',
  20: 'A sine in eight steps', 21: 'A sine in sixteen steps', 22: 'Drawbar organ registrations. SHAPE moves through them', 23: 'Vowel-like. SHAPE goes A E I O U',
  24: '8-bit logic on a ramp and a sine. SHAPE picks the trick', 25: '8-bit sums that wrap round. SHAPE picks the sum', 26: 'A sine folded back on itself. SHAPE folds more',
  27: 'Seven detuned saws. SHAPE spreads them', 28: 'Sixteen partials you draw', 29: 'Pink noise, softer highs', 30: 'Brown noise, a deep rumble', 31: 'Blue noise, bright and thin',
  32: 'Violet noise, the brightest', 33: 'Grey noise, even to the ear', 34: 'Sparse clicks that blur to noise. DENSITY sets how many', 35: 'Random crackle. DENSITY sets how much',
  36: "A chip's long noise, pitched by the note", 37: "A chip's short noise loop, a metallic tone at the note", 38: 'Random steps at the note\'s pitch' };
D.PD_SHAPES = pref('PD_SHAPES', ['SAW', 'SQUARE', 'PULSE', 'DOUBLE SINE', 'SAW-PULSE', 'RESO 1', 'RESO 2', 'RESO 3']);
D.PLUCK_EXC = pref('PLUCK_EXCITE', ['NOISE', 'SOFT', 'PICK', 'BOWED']);
D.DRUMS = pref('DRUM_MODELS', ['BOOM KICK', 'CLUB KICK', 'BOOM SNARE', 'CLUB SNARE', 'TOM', 'CONGA', 'RIM', 'CLAP', 'CLOSED HAT', 'OPEN HAT', 'CYMBAL', 'COWBELL', 'CLAVES', 'MARACAS', 'CLUB TOM', 'CLUB RIM', 'CLUB CLAP', 'CLUB CLOSED', 'CLUB OPEN', 'CRASH', 'RIDE',
  'MAYFLY KICK', 'MAYFLY SNARE', 'MAYFLY TOM', 'MAYFLY CLOSED', 'MAYFLY OPEN', 'MAYFLY CYMBAL', 'SIDEBOARD KICK', 'SIDEBOARD SNARE', 'SIDEBOARD RIM', 'SIDEBOARD HAT', 'SIDEBOARD CYMBAL', 'SIDEBOARD MARACAS', 'SIDEBOARD CLAVES', 'SIDEBOARD COWBELL', 'SIDEBOARD BONGO', 'SIDEBOARD TAMBOURINE', 'SIDEBOARD GUIRO', 'SIDEBOARD METAL', 'JACQUARD KICK', 'JACQUARD SNARE', 'JACQUARD TOM', 'JACQUARD WOOD', 'JACQUARD SHAKER', 'JACQUARD CYMBAL', 'JACQUARD BELL', 'GLASS KICK', 'GLASS SNARE', 'GLASS CLAP', 'GLASS CLOSED', 'GLASS OPEN', 'GLASS TOM', 'GLASS STICK', 'GLASS COWBELL', 'GLASS CONGA', 'GLASS CABASA', 'GLASS TAMBOURINE', 'GLASS CRASH', 'GLASS RIDE', 'CASCADE KICK', 'CASCADE SNARE', 'CASCADE TOM', 'CASCADE CLOSED', 'CASCADE OPEN', 'CASCADE CYMBAL']);
D.RATIOS = pref('RATIOS', [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16]);
D.ALGOS = pref('ALGOS', [
  { name: 'STACK', mods: [[], [0], [1], [2]], out: [3] },
  { name: 'TWO INTO TWO', mods: [[], [], [0, 1], [2]], out: [3] },
  { name: 'TWO PAIRS', mods: [[], [0], [], [2]], out: [1, 3] },
  { name: 'THREE AND ONE', mods: [[], [0], [1], []], out: [2, 3] },
  { name: 'ONE TO THREE', mods: [[], [0], [0], [0]], out: [1, 2, 3] },
  { name: 'PAIR AND TWO', mods: [[], [0], [], []], out: [1, 2, 3] },
  { name: 'Y', mods: [[], [0], [], [1, 2]], out: [3] },
  { name: 'RING', mods: [[], [0], [], [2]], out: [1, 3], ring: true },
  { name: 'FEEDBACK LOOP', mods: [[3], [0], [1], [2]], out: [3] },
  { name: 'THREE TO ONE', mods: [[], [], [], [0, 1, 2]], out: [3] },
  { name: 'CHAIN AND CARRIER', mods: [[], [0], [1], []], out: [2, 3] },
  { name: 'LAYER', mods: [[], [], [], []], out: [0, 1, 2, 3] },
], v => v.length >= 12);
D.ALGO_TIP = ['A>B>C>D', 'A and B into C, into D', 'A>B and C>D', 'A>B>C, and D alone', 'A into B, C and D', 'A>B, with C and D alone', 'A>B and C, both into D',
  'B rings A, D rings C', 'D feeds A, A>B>C>D', 'A, B and C into D', 'A>B>C, and D', 'A, B, C and D, no modulation'];
D.TMODES = ['POLY', 'MONO', 'MONO', 'DRUMS', 'AUDIO']; // mode 2 (LEGATO) is shown as MONO; 4 AUDIO (section 44)
D.MODE_ICON = { 0: 'mPOLY', 1: 'mMONO', 2: 'mMONO', 3: 'mDRUMS', 4: 'mAUDIO' };
D.MODE_NAME = m => m === 3 ? 'DRUMS' : m === 4 ? 'AUDIO' : m === 0 ? 'POLY' : 'MONO';
D.GLIDE_MODES = ['ALWAYS', 'LEGATO', 'SLIDE'];
D.DAC_RATES = ['FULL', '32K', '22K', '11K'];
D.DAC_LAWS = ['LINEAR', 'COMPAND'];
D.DAC_MODES = ['LADDER', 'CLEAN', '8-BIT'];
D.DAC_TIP = { LADDER: 'A 16-bit converter at 39 kHz: a little warm and grainy', CLEAN: 'Nothing added: the mix as it is', '8-BIT': 'An 8-bit converter at 32 kHz: steps on the quiet notes, dark on top' };
// ---- alternate tunings (2b.4): a Scala scale laid on the keys (src/stellate88/Model.h's tuningTable). Twelve-note ones
// sit on the song's key (keyed); the equal divisions run a step a key up from middle C; the gamelan scales on the keys
// nearest (slendro's five) or the white keys (pelog's seven).
/** N equal steps up to TURN, in cents, as the tuning line writes them (ui/os/music/tuning-line.js, which reads what is typed and need not run for this list) @param {number} n @param {number} turn */
const equal = (n, turn) => Array.from({ length: n }, (_, i) => Math.round(turn * (i + 1) / n * 1e5) / 1e5);
/** @type {TuningPreset[]} */
const BUILT = (() => {
  const OLD = 'HISTORICAL / JUST', XEN = 'EDO / XEN', MAQAM = 'MAQAM / DASTGAH', GAMELAN = 'GAMELAN';
  /** @param {string} name @param {number[]} c @param {string} tip @returns {TuningPreset} */
  const twelve = (name, c, tip) => ({ name, tip, group: /^(JUST|PYTH|MEAN)/.test(name) ? OLD : MAQAM, t: { name, scale: c.slice(1).concat(1200), keyed: 1 } });
  /** @param {number} n @param {string} tip @returns {TuningPreset} */
  const edo = (n, tip) => ({ name: n + ' EQUAL', tip, group: XEN, t: { name: n + ' EQUAL', scale: equal(n, 1200), root: 60 } });
  return [
    { name: 'EQUAL', group: OLD, tip: 'Twelve equal steps, as every keyboard', t: null },
    twelve('JUST', [0, 111.731, 203.91, 315.641, 386.314, 498.045, 590.224, 701.955, 813.686, 884.359, 1017.596, 1088.269], 'Five-limit just intonation on the key: pure thirds and fifths'),
    twelve('PYTHAGOREAN', [0, 113.685, 203.91, 294.135, 407.82, 498.045, 611.73, 701.955, 792.18, 905.865, 996.09, 1109.775], 'Pure fifths from the key: bright thirds, the medieval sound'),
    twelve('MEANTONE', [0, 76.049, 193.157, 310.265, 386.314, 503.422, 579.471, 696.578, 772.627, 889.735, 1006.843, 1082.892], 'Quarter-comma meantone: pure thirds, sweet near the key'),
    twelve('MEANTONE MINOR', [0, 117.108, 193.157, 310.265, 386.314, 503.422, 579.471, 696.578, 813.686, 889.735, 1006.843, 1082.892], 'Quarter-comma meantone for a minor key: its flat sixth is in tune'),
    edo(19, '19 equal steps an octave, a step a key from middle C'),
    edo(24, 'Quarter tones: 24 equal steps an octave, a step a key'),
    edo(31, '31 equal steps an octave, near meantone, a step a key'),
    { name: 'BOHLEN-PIERCE', group: XEN, tip: 'Thirteen equal steps in an octave and a fifth, a step a key', t: { name: 'BOHLEN-PIERCE', scale: equal(13, 1200 * Math.log2(3)), root: 60 } },
    twelve('RAST', [0, 100, 200, 300, 350, 500, 600, 700, 800, 900, 1000, 1050], 'Maqam Rast on the key: its third and seventh three quarters of a tone'),
    twelve('BAYATI', [0, 100, 150, 300, 400, 500, 600, 700, 800, 900, 1000, 1100], 'Maqam Bayati on the key: its second three quarters of a tone above it'),
    // the Persian dastgahs, on the key: the koron (three quarters of a tone) where the mode has it (SHUR, HOMAYUN and
    // CHAHARGAH are scales too)
    twelve('SHUR', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100], 'Dastgah Shur on the key: its second a koron, a three-quarter tone'),
    twelve('HOMAYUN', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100], 'Dastgah Homayun on the key: a koron second, then a major third'),
    twelve('CHAHARGAH', [0, 150, 200, 300, 400, 500, 600, 700, 850, 900, 1000, 1100], 'Dastgah Chahargah on the key: koron second and sixth'),
    { name: 'SLENDRO', group: GAMELAN, tip: 'Gamelan slendro: five near-equal steps, each key the nearest', t: { name: 'SLENDRO', scale: [240, 480, 720, 960, 1200], map: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5], size: 12, octave: 5, keyed: 1 } },
    { name: 'PELOG', group: GAMELAN, tip: 'Gamelan pelog: seven uneven steps on the white keys', t: { name: 'PELOG', scale: [120, 270, 540, 670, 785, 950, 1200], map: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], size: 12, octave: 7, keyed: 1 } },
  ];
})();
// ...and the theory shelf's (ui/spl/theory: each a record with its place, its maker and its sources), after them: its tunings, and
// its scales whose notes stand between the keys. The same steps are listed once, and found by either name
D.TUNINGS = (() => {
  const list = BUILT.map(b => ({ ...b, also: /** @type {string[]} */ ([]) })), W = window.S88World, shelf = W && /** @type {any} */ (window).S88TheoryShelf?.list || [];
  const PLACE = /** @type {Record<string, string>} */ ({ arab: 'MAQAM / DASTGAH', iran: 'MAQAM / DASTGAH', turkey: 'MAQAM / DASTGAH', java: 'GAMELAN', bali: 'GAMELAN', new: 'EDO / XEN', europe: 'HISTORICAL / JUST', greece: 'HISTORICAL / JUST' });
  const group = (/** @type {any} */ x, /** @type {any} */ t) => Math.abs(t.scale.at(-1) - 1200) > 5 ? 'EDO / XEN' : PLACE[x.id.split('/')[1]] || 'AROUND THE WORLD';
  const near = (/** @type {any} */ a, /** @type {any} */ b) => !!a && a.scale.length === b.scale.length && !a.map === !b.map && a.keyed === b.keyed && a.scale.every((/** @type {number} */ c, /** @type {number} */ i) => Math.abs(c - b.scale[i]) < 0.06);
  for (const kind of ['tuning', 'scale']) for (const x of shelf) {
    if (W.sort(x) !== kind || !x.steps) continue; const t = W.tuning(x); if (!t) { if (x.id === 'tuning/europe/equal') list[0].also.push('TWELVE EQUAL'); continue; }
    const name = String(x.name).toUpperCase(), even = !t.keyed && t.scale.at(-1) === 1200 && t.scale.every((/** @type {number} */ c, /** @type {number} */ i) => Math.abs(c - 1200 * (i + 1) / t.scale.length) < 0.06), same = list.find(b => near(b.t, t));
    if (same) { if (!list.some(b => b.name === name)) same.also.push(name); continue; }
    if (even) { const n = t.scale.length, eq = n + ' EQUAL'; list.push({ name: eq, also: [name], group: 'EDO / XEN', tip: '', t: { name: eq, scale: equal(n, 1200), root: 60 }, id: x.id }); continue; }
    const taken = list.some(b => b.name === name), place = x.id.split('/')[1].toUpperCase().replace(/-/g, ' '); list.push({ name: taken ? (name + ', ' + place).slice(0, 24) : name, also: taken ? [name] : [], group: group(x, t), tip: '', t: { ...t, name: taken ? (x.name + ', ' + place[0] + place.slice(1).toLowerCase()).slice(0, 24) : t.name }, id: x.id });
  }
  return list;
})();
/** a tuning by its name, or as it is typed on the tuning line: undefined where it cannot be read, null for equal twelve */
D.tuningNamed = name => { const r = window.S88TuningLine.read(String(name || '')); return r.error ? undefined : r.t; };
// which built-in a tuning is, -1: an imported one, 0: none (equal). By its name; or by the notes, where the theory shelf
// writes the name in its own way (its Shur is SHUR, but its Slendro is another measured gamelan)
const sameNotes = (/** @type {any} */ a, /** @type {any} */ b) =>
  ['scale', 'map', 'root', 'keyed'].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
D.tuningIndex = t => { if (!t) return 0; const own = D.TUNINGS.findIndex((b, i) => i > 0 && b.name === t.name); return own > 0 ? own : D.TUNINGS.findIndex((b, i) => i > 0 &&
  [b.name, ...(b.also || [])].includes(String(t.name).toUpperCase()) && sameNotes(b.t, t)); };
D.trackDac = (s, tr) => (tr && tr.dac && tr.dac !== 'SONG') ? tr.dac : ((s && s.machine) || {}).dac || 'CLEAN'; // the converter a track is heard through
D.HARMONY = ['UNISON', 'OCTAVES', 'FIFTHS', 'TRIAD', 'SPREAD'];
D.VOICE_TYPES = ['BASS', 'TENOR', 'ALTO', 'SOPRANO', 'ROBOT', 'WHISPER', 'CHILD', 'OLD MAN', 'OLD WOMAN', 'GIANT', 'CHIPMUNK', 'DIVA', 'MONK', 'GHOST CHOIR', 'BREATHER', 'GOBLINS', 'COCAINE', 'LUTEFISK', 'PRIMA SOW', 'POND TENOR',
  'SCREAMER', 'YELLER', 'SCATTER', 'CROONER', 'HOT LADY', 'ENCHANTRESS', 'PERSIAN CAT', 'BELTER', 'FALSETTO', 'SOUL SHOUTER', 'YODELER',
  'THROAT SINGER', 'DEATH GROWL', 'PUNK SNEER', 'CHANTEUSE', 'FLAMENCO', 'BLUES MOAN', 'LULLABY', 'AUTOTUNE'];
D.FILTERS = pref('FILTERS', ['OFF', 'LOW 12', 'LOW 24', 'BAND', 'HIGH', 'NOTCH', 'ACID 24']);
// the filter library (section 50; model.js's M.FILTER_LIB): each type's group, what its SHAPE does, its tip; the pickers' options
/** @type {[string, string, number, string, string][]} */
D.FILTER_LIB = M.FILTER_LIB && M.FILTER_LIB.length === D.FILTERS.length ? M.FILTER_LIB : D.FILTERS.map(n => /** @type {[string, string, number, string, string]} */ ([n, '', 1, '', n]));
D.filterOpts = () => D.FILTER_LIB.map(([label, group, , , tip], i) => ({ label, group, tip, art: i ? D.filterArt(i) : undefined })); // (each with its curve: docs/HIG.md 9)
D.filterShape = (/** @type {number | undefined} */ f) => (D.FILTER_LIB[(f || 0) | 0] || D.FILTER_LIB[0])[3]; // ('' none)
D.FX_TYPES = pref('FX_TYPES', ['OFF', 'HALL', 'PLATE', 'ROOM', 'GATED', 'ECHO', 'PING-PONG', 'ENSEMBLE', 'FLANGER', 'PHASER', 'CRUSHER', 'DRIVE', 'TAPE ECHO', 'SHIMMER'], v => v.includes('TAPE ECHO'));
D.FX_PARAMS = Object.assign({ 'TAPE ECHO': ['TIME', 'FEEDBACK', 'WOW', 'TONE'], SHIMMER: ['SIZE', 'SHIMMER', 'DAMPING', 'WIDTH'] }, M.FX_PARAMS || {}, M.FX_PARAMS && M.FX_PARAMS['TAPE ECHO'] ? {} : {});
for (const t of D.FX_TYPES) if (!D.FX_PARAMS[t]) D.FX_PARAMS[t] = ['P1', 'P2', 'P3', 'P4'];
D.ECHO_SYNC = pref('ECHO_SYNC', ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'], v => v.length >= 9);
D.SYNCED_FX = ['ECHO', 'PING-PONG', 'TAPE ECHO'];
// inserts: the engine's table is objects {name, params: [{id, label, min, max, def, list}], help, steps, modes}
D.INSERT_DEFS = (M.INSERT_TYPES && typeof M.INSERT_TYPES[0] === 'object') ? M.INSERT_TYPES : ['OFF', 'TRANCE GATE', 'CHOPPER', 'FILTER', 'DRIVE', 'CRUSHER', 'AUTOPAN', 'COMPRESSOR', 'TRANSIENT'].map(name => ({ name,
  params: (/** @type {Record<string, string[]>} */ ({ OFF: [], 'TRANCE GATE': ['RATE', 'DEPTH', 'SMOOTH', 'SWING'], CHOPPER: ['SLICE', 'CHANCE', 'REVERSE', 'PITCH DOWN'], FILTER: ['FREQ', 'RES', 'SWEEP', 'RATE'], DRIVE: ['GAIN', 'TONE', 'BITE', 'LEVEL'], CRUSHER: ['BITS', 'RATE', 'DRIVE', 'TONE'], AUTOPAN: ['RATE', 'DEPTH', 'SHAPE', 'PHASE'], COMPRESSOR: ['THRESHOLD', 'RATIO', 'ATTACK', 'RELEASE'], TRANSIENT: ['ATTACK', 'SUSTAIN', 'SPEED', 'OUTPUT'] })[name]).map(l => ({ id: l.toLowerCase(), label: l, min: 0, max: 100, def: 50 })) }));
D.INSERTS = D.INSERT_DEFS.map(t => t.name);
D.insertDef = name => D.INSERT_DEFS.find(t => t.name === name) || D.INSERT_DEFS[0];
/** what an insert declares of itself: its settings, picture, presets (S88Effect.sheet). Null where it has no SPL file.
 * One whose sound is the engine's own has a file that says the rest (MC.NATIVE_FACES)
 * @param {{ type?: string, prog?: number } | null | undefined} x @param {Song} s @returns {EffectSheet | null} */
D.effectSheet = (x, s) => {
  if (!x || !x.type || x.type === 'OFF' || !window.S88Effect) return null;
  const own = x.type === 'USER' ? (s.micro || [])[x.prog ?? -1]
    : (window.S88Micro?.PORTED || {})[x.type] || (window.S88Micro?.NATIVE_FACES || {})[x.type];
  return window.S88Effect.sheet(/** @type {any} */ (own));
};
/** an insert's settings as its card shows them: its type's, and a USER insert's knobs 5 to 16 past them where its design
 * has them (spec 72), each 0..100 with its name and initial value from the design @param {{ type?: string, prog?: number } | null | undefined} x @param {Song} s */
D.insertParams = (x, s) => {
  let ps = x ? (D.insertDef(String(x.type)).params || []) : [];
  // (an echo that keeps no time: how long, as a number and not a length of the song)
  if (x && /** @type {any} */ (x).sync === 0 && D.FX_SYNC[String(x.type)] === 'ECHO') ps = [{ id: 'time', label: 'TIME', min: 0, max: 100, def: 50 }, ...ps.slice(1)];
  if (!x || x.type !== 'USER') return ps;
  const p = (/** @type {MicroProg[]} */ ((/** @type {any} */ (s)).micro || []))[x.prog == null ? -1 : x.prog], kn = (p && p.knobs) || [];
  if (!kn.length) return ps;
  const list = D.effectSheet(x, s)?.params; // (its own words, tip and group, where its text declares them)
  return Array.from({length: Math.max(ps.length, kn.length)}, (_, k) => ({
    ...(ps[k] || { id: 'p' + (k + 1), min: 0, max: 100 }),
    label: kn[k] || ps[k]?.label || 'P' + (k + 1), def: p.defaults?.[k] ?? ps[k]?.def ?? 50,
    ...(list?.[k] && { help: list[k].tip || undefined, group: list[k].group })
  }));
};
D.INSERT_PARAMS = {}; for (const t of D.INSERT_DEFS) D.INSERT_PARAMS[t.name] = (t.params || []).map(q => q.label);
D.FX_SYNC = M.FX_SYNC || { ECHO: 'ECHO', 'PING-PONG': 'ECHO', 'TAPE ECHO': 'ECHO', ENSEMBLE: 'RATE', FLANGER: 'RATE', PHASER: 'RATE' };
D.RATE_SYNC = M.RATE_SYNC || ['4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32'];
// a table from model.js as names, whatever its entries are
D.names = list => (list || []).map(x => { if (x == null) return ''; if (typeof x !== 'object') return String(x); const o = /** @type {{ name?: unknown, label?: unknown, id?: unknown }} */ (x); return String(o.name || o.label || o.id || ''); });
// help sentences in sentence case (the engine's tables write them in capitals): labels are CAPS, help is a sentence
D.sentence = s => { s = String(s || '').trim(); if (!s || /[a-z]/.test(s)) return s; const t = s.toLowerCase().replace(/\b(i|ii|iii|iv|v|vi|vii)\b/g, m => m.toUpperCase()).replace(/\b(lfo|midi|fm|pd|dac|bpm|ms|eq|adsr|kx\S*)\b/g, m => m.toUpperCase()); return t.charAt(0).toUpperCase() + t.slice(1); };
D.INSERT_TIP_0 = { OFF: 'No insert', 'TRANCE GATE': '16-step gate in time with the song', CHOPPER: 'Repeats, reverses or skips slices at random',
  FILTER: 'Resonant filter swept by an LFO', DRIVE: 'Overdrive', CRUSHER: 'Bit and rate crusher', AUTOPAN: 'Autopan in time with the song',
  COMPRESSOR: 'Compressor, with a mix for parallel compression', TRANSIENT: 'More or less attack and sustain',
  FUZZ: 'A wall of fuzz: two clipping stages and a tone stack', DOUBLER: 'Double-tracking: a second take, a little late and out of tune, on the other side',
  'NOISE GATE': 'Gate or expander, which a key from another part can open' };
D.INSERT_TIP = {}; for (const t of D.INSERT_DEFS) D.INSERT_TIP[t.name] = D.INSERT_TIP_0[t.name] || D.sentence(t.help) || t.name;
// ======================================================================= pictures of sound (docs/HIG.md 9: show it)
// Each is a function a surface can plot: no drawing here. They are pictures to read at a glance, not measurements.
// (a filter's response, D.filterCurve, is in filter-curves.js)
// a track's EQ as it bends the sound: x 0..1 is 20 Hz to 20 kHz, the answer -1..1 is -18 to +18 dB (a wave picture's
// function), the engine's own response (M.eqCurve). e: the track's eq; off, a flat line.
D.eqArt = e => { const f = M.eqCurve(e, M.sampleRate ? M.sampleRate() : 48000); return p => Math.max(-1, Math.min(1, f(20 * Math.pow(1000, p)) / 18)); };
// the same, as a wave picture's function (-1..1 over 0..1): for a thumbnail (a menu row's art)
D.filterArt = (type, cut = 72, res = 50, shape = 64) => { const c = D.filterCurve(type, cut, res, shape); return (/** @type {number} */ p) => c(p) * 2 - 1; };
// an envelope's level over a note (0..1 across: attack, decay, a held stretch, release). e: { a, d, s, r }, times in ms, s 0..100
D.envFn = e => {
  const a = Math.max(0, +(e.a ?? 0) || 0), d = Math.max(0, +(e.d ?? 0) || 0), r = Math.max(0, +(e.r ?? 0) || 0), s = Math.max(0, Math.min(100, e.s == null ? 100 : +e.s)) / 100;
  // (times are drawn by their fourth roots: 2 ms and 2 s both stay visible) (a held stretch: a fifth of the picture)
  const k = (/** @type {number} */ t) => Math.pow(t + 1, 0.25) - 0.9, A = k(a), Dd = k(d), R = k(r), H = (A + Dd + R) * 0.25 + 0.05, T = A + Dd + H + R;
  return (/** @type {number} */ p) => { const t = Math.max(0, Math.min(1, p)) * T; return t < A ? t / A : t < A + Dd ? 1 - (1 - s) * (t - A) / Dd : t < A + Dd + H ? s : s * Math.max(0, 1 - (t - A - Dd - H) / R); };
};
// how a sound looks: a few cycles of the wave of the operator you hear, inside its envelope. A thumbnail of a patch.
D.soundArt = (patch, cycles = 5) => {
  const ops = (patch && patch.ops) || [], op = ops.find((/** @type {any} */ o) => o && o.type && o.type !== 'OFF' && (o.level == null || o.level > 0)) || ops[0] || {};
  const t = op.type || 'OSC', TAU = 2 * Math.PI, sin = Math.sin;
  const env = t === 'PIANO' || t === 'GUITAR' || t === 'STRUCK' ? (/** @type {number} */ p) => Math.exp(-p * 3.4) * (p < 0.04 ? p / 0.04 : 1) : D.envFn(op.env || { a: 0, d: 200, s: 80, r: 200 });
  const noise = (/** @type {number} */ p) => { const x = sin((Math.floor(p * 97) + 1) * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const wave = t === 'TABLE' && M.GEN && M.GEN[op.table] ? (/** @type {number} */ p) => M.genWave(op.table, M.genFrame(op.table, op.pos), op.posY == null ? 64 : op.posY, p) // (the one oscillator's shape, docs/CUBE.md)
    : t === 'OSC' || t === 'PLUCK' ? D.waveFn(op.wave | 0, op.shape != null ? op.shape / 127 : 0.5)
    : t === 'PIANO' ? (/** @type {number} */ p) => 0.65 * sin(TAU * p) + 0.25 * sin(TAU * 2.01 * p) + 0.1 * sin(TAU * 3.04 * p)
    : t === 'WIND' ? (/** @type {number} */ p) => 0.72 * sin(TAU * p) + 0.22 * sin(TAU * 3 * p) + 0.06 * sin(TAU * 5 * p)
    : t === 'BRASS' ? (/** @type {number} */ p) => Math.tanh(1.6 * (0.55 * sin(TAU * p) + 0.35 * sin(TAU * 2 * p) + 0.22 * sin(TAU * 3 * p) + 0.14 * sin(TAU * 4 * p)))
    : t === 'BUILT' ? (/** @type {number} */ p) => 0.58 * sin(TAU * p) + 0.28 * sin(TAU * 2 * p + 0.6) + 0.14 * sin(TAU * 4.5 * p)
    : t === 'GUITAR' ? (/** @type {number} */ p) => 0.5 * sin(TAU * p) + 0.32 * sin(TAU * 2 * p) + 0.18 * sin(TAU * 3 * p + 0.4) + 0.1 * sin(TAU * 5 * p)
    : t === 'FM' || t === 'FM6' || t === 'FM4' ? (/** @type {number} */ p) => sin(TAU * p + 1.4 * sin(TAU * 2 * p))
    : t === 'VOICE' || t === 'FORMANT' ? (/** @type {number} */ p) => 0.6 * sin(TAU * p) * (0.5 + 0.5 * sin(TAU * 3 * p)) + 0.4 * sin(TAU * 2 * p)
    : t === 'SHAPER' ? (/** @type {number} */ p) => sin(2.6 * sin(TAU * p))
    : t === 'CHAOS' ? (/** @type {number} */ p) => 0.65 * sin(TAU * p + 0.8 * noise(p)) + 0.35 * noise(p)
    : t === 'DRUM' || t === 'SAMPLE' || t === 'NOISE' ? null : (/** @type {number} */ p) => sin(TAU * p);
  return (/** @type {number} */ p) => env(p) * (wave ? wave(p * cycles % 1) : noise(p) * (0.5 + 0.5 * sin(TAU * p * cycles)));
};
// What a setting does to a sound, moving (docs/HIG.md 9): a function of place (0..1 across) and time (seconds), -1..1.
// A plain wave goes in; the picture is what comes out with the setting at v. Each is drawn larger than life: sixteen
// bits and twelve look the same to the eye, so the steps are shown coarser than they are; the order is true.
// key: a voice setting's (bits, rate, law, age, slop, drive, glide, accent, level, width, fenv, keytrack). null: no picture.
D.settingArt = (key, v) => {
  const TAU = 2 * Math.PI, sin = Math.sin, n = +v || 0, cl = (/** @type {number} */ x) => Math.max(-1, Math.min(1, x));
  const hash = (/** @type {number} */ i) => { const x = sin((i + 1) * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  switch (key) {
    // the word: fewer bits, fewer steps up the wave (16: smooth; 8: eight steps a side)
    case 'bits': { const steps = n >= 16 ? 0 : Math.max(2, Math.round(Math.pow(2, (n - 8) / 2) * 3)); return (/** @type {number} */ p, /** @type {number} */ t) => { const y = sin(TAU * (p * 1.5 + t * 0.4)); return steps ? Math.round(y * steps) / steps : y; }; }
    // the clock: a slower one holds each sample longer
    case 'rate': { const hold = [0, 20, 11, 6][n | 0] || 0; return (/** @type {number} */ p, /** @type {number} */ t) => sin(TAU * ((hold ? Math.floor(p * hold) / hold : p) * 1.5 + t * 0.4)); }
    // the law: a wave fading out; LINEAR's steps are even (the tail goes to nothing in lumps), COMPAND's are fine near silence
    case 'law': return (/** @type {number} */ p, /** @type {number} */ t) => { const y = sin(TAU * (p * 3 + t * 0.4)) * (1 - p), a = Math.abs(y), q = n ? Math.pow(Math.round(Math.sqrt(a) * 6) / 6, 2) : Math.round(a * 5) / 5; return Math.sign(y) * q; };
    // age: the pitch drifts and the line gets noise on it
    case 'age': return (/** @type {number} */ p, /** @type {number} */ t) => cl(sin(TAU * (p * 2 + t * 0.4 + n / 127 * 0.25 * sin(TAU * (t * 0.35 + p * 0.6)))) * 0.9 + n / 127 * 0.3 * hash(Math.floor(p * 40) + Math.floor(t * 12) * 41));
    // the cards: three voices that are not quite the same, beating
    case 'slop': { const d = n / 100; return (/** @type {number} */ p, /** @type {number} */ t) => (sin(TAU * (p * 2 + t * 0.4)) + sin(TAU * (p * 2 * (1 + d * 0.12) + t * (0.4 + d * 0.5))) + sin(TAU * (p * 2 * (1 - d * 0.1) + t * (0.4 - d * 0.3)))) / 3; }
    // drive: the top of the wave pressed flat
    case 'drive': { const g = 1 + n / 127 * 7; return (/** @type {number} */ p, /** @type {number} */ t) => Math.tanh(sin(TAU * (p * 1.5 + t * 0.4)) * g) / Math.tanh(g) * 0.95; }
    // glide: the pitch slides up to the note, over and over; longer, a slower slide
    case 'glide': { const len = Math.min(1, n / 600); return (/** @type {number} */ p, /** @type {number} */ t) => { const u = (t * 0.5) % 1, k = len ? Math.min(1, u / (0.15 + len * 0.7)) : 1; return sin(TAU * p * (1.2 + 2.3 * k)); }; }
    // accent: every fourth note louder
    case 'accent': return (/** @type {number} */ p, /** @type {number} */ t) => { const i = Math.floor(p * 4 + t * 1.5), f = (p * 4 + t * 1.5) % 1; return sin(TAU * f * 2) * Math.exp(-f * 3) * (i % 4 === 0 ? 0.45 + n / 100 * 0.55 : 0.45); };
    case 'level': return (/** @type {number} */ p, /** @type {number} */ t) => sin(TAU * (p * 1.5 + t * 0.4)) * n / 100;
    // width: the two sides drawn as one line each half, further apart in time the wider
    case 'width': return (/** @type {number} */ p, /** @type {number} */ t) => sin(TAU * (p * 2 + t * 0.4 + (Math.floor(p * 24) % 2 ? n / 100 * 0.25 : 0)));
    // the filter's envelope: each note opens bright and closes; more, brighter
    case 'fenv': return (/** @type {number} */ p, /** @type {number} */ t) => { const f = (p * 2 + t * 0.6) % 1, b = Math.max(0, n / 127) * Math.exp(-f * 4); return cl(sin(TAU * f * 3) * (1 - b) + (((f * 3) % 1) * 2 - 1) * b) * 0.9; };
    // key tracking: higher notes brighter the more it follows
    case 'keytrack': return (/** @type {number} */ p, /** @type {number} */ t) => { const b = p * n / 100, f = (p * 3 + t * 0.4) % 1; return sin(TAU * f) * (1 - b) + (f * 2 - 1) * b; };
  }
  return null;
};
// an LFO's shape as points, [place in the turn 0..1000, level, bend of the line into it]: its own, or a stock shape's, as near as
// lines that bend come to it (within a twentieth of their height). null: a shape of chance, or a cube's
const Q = 28, STOCK = /** @type {Record<number, number[][]>} */ ({ 0: [[0, 0, -Q], [250, 100, Q], [500, 0, -Q], [750, -100, Q]], 1: [[0, -100, 0], [500, 100, 0]], 2: [[0, -100, 0], [1000, 100, 0]], 3: [[0, 100, 0], [1000, -100, 0]],
  4: [[0, 100, 0], [500, 100, 0], [500, -100, 0], [1000, -100, 0]], 5: [[0, 100, 0], [199, 100, 0], [199, -100, 0], [1000, -100, 0]], 9: [[0, -100, 0], [500, 100, Q], [1000, -100, -Q]], 10: [[0, -100, 0], [1000, 100, -67]] });
D.lfoPoints = L => {
  const shape = (L.shape || 0) | 0, stair = (/** @type {number[]} */ v) => v.flatMap((y, i) => [[Math.round(i * 1000 / v.length), y, 0], [Math.round((i + 1) * 1000 / v.length), y, 0]]);
  if (shape !== 11) return STOCK[shape]?.map(q => q.slice()) || (shape === 8 ? stair([-100, 33, -33, 100, 0, -66, 66, -20]) : null);
  if (L.pts?.length) return L.pts.map(q => [q[0], q[1], q[2] || 0]);
  // (steps: each one level, where there are few enough of them; else a line from one to the next)
  const s = (L.steps || []).filter((y, i, l) => l.length <= 8 || i % (l.length / 16) === 0);
  return s.length && s.length <= 8 ? stair(s) : Array.from({ length: 16 }, (_, i) => [Math.round((i + 0.5) * 1000 / 16), Math.round(s.length ? s[Math.floor(i * s.length / 16)] : M.lfoShapeAt(11, (i + 0.5) / 16, { steps: [] }) * 100), 0]);
};

// an LFO's shape, one cycle, as a wave picture's function
D.lfoArt = (shape, L) => { let vs = /** @type {number[]} */ ([]); try { vs = M.lfoPicture ? M.lfoPicture(Object.assign(M.lfo ? M.lfo() : {}, L ? { steps: L.steps, pts: L.pts, skew: L.skew, glide: L.glide, table: L.table, pos: L.pos, posY: L.posY, posZ: L.posZ } : {}, { shape }), 1, 40) : []; } catch (e) { vs = []; } return (/** @type {number} */ p) => vs.length ? Math.max(-1, Math.min(1, vs[Math.min(vs.length - 1, Math.floor(p * vs.length))])) : 0; };

// a wave's picture (a thumbnail: the shape, not the band-limited cycle the engine plays), by the song's number, at SHAPE
// (0..1) and, for ADDITIVE, its partials
D.waveFn = (w, shape = 0, partials) => {
  const TAU = 2 * Math.PI, sin = Math.sin, sh = Math.max(0, Math.min(1, shape)), u8 = /** @param {number} x */ x => Math.min(255, Math.floor(x * 256));
  /** @param {number} p */
  const tri = p => p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4, rnd = /** @param {number} p @param {number} k */ (p, k) => { const x = Math.sin((Math.floor(p * k) + 1) * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  /** @param {number} x */
  const fold = x => { let t = (x + 1) / 4; t -= Math.floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; };
  /** @param {number} n @returns {(p: number) => number} */
  const steps = n => p => sin(TAU * (Math.floor(p * n) + 0.5) / n);
  /** @param {(p: number) => number} f @returns {(p: number) => number} */
  const byte = f => p => f(p) / 127.5 - 1;
  switch (w) {
    case 0: return p => sin(TAU * p);
    case 1: return tri;
    case 2: return p => 1 - 2 * p;
    case 3: return p => p < 0.5 ? 1 : -1;
    case 4: return p => (tri(p) + 1 - 2 * p) / 2;
    case 5: return p => ((p < 0.5 ? 1 : -1) + 1 - 2 * p) / 2;
    case 11: return p => p < 0.5 ? (p < 0.25 ? p * 4 : 2 - p * 4) : -1;
    case 12: return p => p < 0.5 && p > 0.3 ? 0.4 : -1;
    case 7: return p => Math.sign(sin(TAU * p)) * 0.6 + Math.sign(sin(p * 7.3 * TAU)) * 0.3;
    case 13: return p => Math.max(0, sin(TAU * p)) * 2 - 1;
    case 14: return p => Math.abs(sin(Math.PI * p)) * 2 - 1;
    case 15: { const a = 0.5 + 0.5 * sh; return p => p < a ? -1 + 2 * p / a : a >= 1 ? -1 : 1 - 2 * (p - a) / (1 - a); }
    case 16: return p => 1 - 2 * (2 * p - 1) * (2 * p - 1);
    case 17: { const c = 1 + 8 * sh; return p => (Math.exp(c * p) - 1) / (Math.exp(c) - 1) * 2 - 1; }
    case 18: { const c = 1 + 8 * sh; return p => Math.log1p((Math.exp(c) - 1) * p) / c * 2 - 1; }
    case 19: return steps(4);
    case 20: return steps(8);
    case 21: return steps(16);
    case 22: { const regs = ['008000000', '888000000', '838000000', '008888000', '888888888'], reg = regs[Math.round(sh * 4)], H = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8];
      return p => { let y = 0, t = 0; for (let d = 0; d < 9; ++d) { const lv = +reg[d]; if (lv) { const a = 10 ** (-3 * (8 - lv) / 20); y += a * sin(TAU * H[d] * p); t += a; } } return y / Math.max(1, t * 0.6); }; }
    case 23: { const F = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870]][Math.round(sh * 4)];
      return p => { let y = 0; for (let h = 1; h < 24; ++h) { const f = 130 * h, a = Math.exp(-(((f - F[0]) / 90) ** 2)) + 0.5 * Math.exp(-(((f - F[1]) / 130) ** 2)); y += a * Math.cos(TAU * h * p); } return y / 2; }; }
    case 24: { const i = Math.round(sh * 5), f = /** @type {((p: number) => number)[]} */ ([p => u8(p) ^ u8(tri(p) / 2 + 0.5), p => u8(p) & ((u8(p) * 3) & 255), p => u8(p) ^ (u8(p) >> 1), p => (u8(sin(TAU * p) / 2 + 0.5) & 0xF0) | (u8(p) & 15), p => (u8(p) * (u8(p) >> 3)) & 255, p => u8(tri(p) / 2 + 0.5) ^ u8(sin(TAU * p) / 2 + 0.5)])[i]; return byte(f); }
    case 25: { const i = Math.round(sh * 5), s8 = /** @param {number} p */ p => u8(sin(TAU * p) / 2 + 0.5), t8 = /** @param {number} p */ p => u8(tri(p) / 2 + 0.5),
      f = /** @type {((p: number) => number)[]} */ ([p => (s8(p) + u8(p)) & 255, p => (s8(p) * 2) & 255, p => (t8(p) * 3) & 255, p => (s8(p) - u8(p)) & 255, p => (u8(p) + (u8(p) >> 1) + (s8(p) >> 2)) & 255, p => (s8(p) * 3 + t8(p)) & 255])[i]; return byte(f); }
    case 26: { const g = [1, 1.5, 2.2, 3, 4.5, 6][Math.round(sh * 5)]; return p => fold(g * sin(TAU * p)); }
    case 27: { const d = 0.05 + 0.95 * sh * sh; return p => { let y = 0; for (const o of [-0.11, -0.063, -0.02, 0, 0.02, 0.062, 0.107]) { const q = (p * (1 + o * d * 6) + o * 3) % 1; y += 1 - 2 * q; } return y / 3.5; }; }
    case 28: { const a = partials || [100], t = Math.max(100, a.reduce((x, y) => x + y, 0)); return p => a.reduce((y, v, h) => y + v * sin(TAU * (h + 1) * p), 0) / t; }
    case 29: case 33: return p => rnd(p, 60) * 0.5 + rnd(p, 15) * 0.5;
    case 30: return p => rnd(p, 12) * 0.7 + rnd(p, 5) * 0.3;
    case 31: case 32: return p => rnd(p, 200);
    case 34: return p => { const r = rnd(p, 9); return Math.abs(p * 9 % 1 - (r * 0.4 + 0.5)) < 0.04 ? Math.sign(r) : 0; };
    case 35: return p => { const q = p * 5 % 1; return rnd(p, 5) > 0.2 ? Math.exp(-q * 30) * rnd(p, 5) : 0; };
    case 36: return p => rnd(p, 40) > 0 ? 0.6 : -0.6;
    case 37: return p => rnd(p % 0.25, 16) > 0 ? 0.6 : -0.6;
    case 38: return p => rnd(p, 8);
    default: return p => rnd(p, 120); // WHITE NOISE
  }
};
D.LFO_DIVS = pref('LFO_DIVS', ['FREE', '1/32', '1/16 T', '1/16', '1/16 DOT', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2 T', '1/2', '1/2 DOT', '1 BAR', '2 BARS', '3 BARS', '4 BARS', '8 BARS', '16 BARS', '32 BARS']);
D.SYNCS = pref('SYNCS', ['FREE', '4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32', '1/4 T', '1/8 T', '1/16 T', '1/8 DOT']);
D.STUTTER_LENS = ['1/4', '1/8', '1/16', '1/32', 'SHRINK'];
D.CONDS = pref('CONDS', ['ALWAYS', '1 IN 2', '1 IN 3', '1 IN 4', 'FILL', 'NOT FILL']);
D.DIVS = pref('DIVS', ['1/8', '1/16', '1/32', '1/8 T', '1/16 T']);
D.FOLDS = ['NONE', 'SCALE', 'CHORD', 'ACTIVE'];
D.FOLD_TIP = ['Show every row', 'Fold to the notes of the scale', "Fold to the chord track's notes", 'Fold to the rows that have notes'];

// ======================================================================= mangles (spec 4)
// p: [key, label, kind, a, b, default]: kind 'n' a number a..b, 'o' one of the list a, 't' text
/** @type {string[]} */
const DEVELOP_WORDS = (window.S88 && window.S88.DEVELOP_WORDS) || ['AGAIN', 'UP', 'SLOW', 'HEAD', 'FLIPPED', 'BACKWARDS', 'OCTAVES', 'BUSIER', 'SPARSER', 'HALF', 'PEDAL', 'WALKS', 'EIGHTHS', 'GROWS', 'LANDS', 'CARRIES', 'ANSWER', 'SHORTER', 'LATER', 'LONGER', 'DOUBLED', 'PICKUP', 'NO PICK', 'PADS', 'RINGS', 'CHUGS', 'PICKS', 'HATS', 'RIDE', 'FILL', 'STOPS', 'OUT'];
const ALL = [0, 1, 3], MP = [0, 1];
/** @type {MangleUiDef[]} */
D.MANGLE_DEFS = [
  { type: 'EUCLID', kind: 'gen', modes: ALL, tip: 'Hits spread evenly over the steps', p: [['steps', 'STEPS', 'n', 1, 32, 16], ['hits', 'HITS', 'n', 0, 32, 5], ['rot', 'ROTATE', 'n', 0, 31, 0], ['note', 'NOTE/PAD', 'n', 0, 127, 0], ['vel', 'VELOCITY', 'n', 1, 127, 100], ['accent', 'ACCENT EVERY', 'n', 0, 16, 0]] },
  { type: 'GROOVE', kind: 'gen', modes: [3], tip: "A genre's drum pattern on this kit", p: [['genre', 'GENRE', 't', 0, 0, 'HOUSE']] },
  { type: 'ARP', kind: 'gen', modes: MP, tip: 'Arpeggiate the held notes', p: [['mode', 'MODE', 'o', ['UP', 'DOWN', 'UP-DOWN', 'RANDOM', 'ORDER', 'CHORD'], 0, 0], ['rate', 'RATE', 'o', 'DIVS', 0, 1], ['oct', 'OCTAVES', 'n', 1, 4, 1], ['gate', 'GATE %', 'n', 5, 100, 50], ['latch', 'LATCH', 'o', ['OFF', 'ON'], 0, 0]] },
  { type: 'PROGRESSION', kind: 'gen', modes: [0, 1], tip: 'Chords you type, or the song chords', p: [['text', 'CHORDS', 't', 0, 0, 'SONG'], ['bars', 'BARS EACH', 'n', 1, 8, 1], ['style', 'STYLE', 'o', ['BLOCK', 'STAB', 'OFFBEAT', 'STRUM', 'PAD', 'ARP'], 0, 0], ['low', 'LOW NOTE', 'n', 24, 84, 48], ['spread', 'SPREAD', 'n', 0, 3, 0], ['vel', 'VELOCITY', 'n', 1, 127, 90]] },
  { type: 'ACID', kind: 'gen', modes: [1], tip: 'An acid line with slides and accents', p: [['seed', 'SEED', 'n', 0, 999, 1], ['steps', 'STEPS', 'n', 1, 32, 16], ['density', 'DENSITY %', 'n', 0, 100, 70], ['slide', 'SLIDE %', 'n', 0, 100, 25], ['accent', 'ACCENT %', 'n', 0, 100, 30], ['range', 'OCTAVES', 'n', 1, 3, 1], ['lock', 'LOCK', 'o', ['OFF', 'ON'], 0, 1]] },
  { type: 'THEME', kind: 'gen', modes: ALL, tip: 'A theme that follows the chords', p: [['text', 'THEME', 't', 0, 0, '1-..5-..3-..5-..']] },
  { type: 'FOLLOW', kind: 'rew', modes: MP, tip: 'Transpose the notes with the chords', p: [['how', 'HOW', 'o', ['DEGREE', 'SEMITONE'], 0, 0]] },
  { type: 'SCALE', kind: 'rew', modes: MP, tip: 'Snap or drop notes outside the scale', p: [['how', 'HOW', 'o', ['SNAP', 'DROP'], 0, 0]] },
  { type: 'CHORD', kind: 'rew', modes: [0], tip: 'Turn each note into a chord', p: [['kind', 'CHORD', 'o', 'CHORDS', 0, 1], ['inv', 'INVERSION', 'n', 0, 3, 0], ['spread', 'SPREAD', 'n', 0, 3, 0]] },
  { type: 'HARMONY', kind: 'rew', modes: [0], tip: 'Add a harmony in the scale', p: [['interval', 'INTERVAL', 'o', ['+3RD', '+4TH', '+5TH', '+6TH', '+OCT', '-3RD', '-4TH', '-5TH', '-6TH'], 0, 0], ['chance', 'CHANCE %', 'n', 0, 100, 100]] },
  { type: 'STRUM', kind: 'rew', modes: [0], tip: 'Strum chords', p: [['time', 'TIME MS', 'n', 0, 200, 30], ['dir', 'DIRECTION', 'o', ['DOWN', 'UP', 'ALTERNATE'], 0, 0]] },
  { type: 'OCTAVE', kind: 'rew', modes: MP, tip: 'Move notes up or down octaves at random', p: [['chance', 'CHANCE %', 'n', 0, 100, 25], ['range', 'RANGE', 'n', -2, 2, 1]] },
  { type: 'SLIDE', kind: 'rew', modes: [1], tip: 'Random slides and accents', p: [['slide', 'SLIDE %', 'n', 0, 100, 25], ['accent', 'ACCENT %', 'n', 0, 100, 25]] },
  { type: 'VELOCITY', kind: 'rew', modes: ALL, tip: 'Shape velocity with a curve, accents and randomness', p: [['curve', 'CURVE', 'n', -50, 50, 0], ['every', 'ACCENT EVERY', 'n', 0, 16, 4], ['random', 'RANDOM %', 'n', 0, 100, 10]] },
  { type: 'HUMANIZE', kind: 'rew', modes: ALL, tip: 'Loosen timing and velocity', p: [['time', 'TIME MS', 'n', 0, 40, 8], ['vel', 'VELOCITY %', 'n', 0, 50, 10]] },
  { type: 'THIN', kind: 'rew', modes: ALL, tip: 'Drop notes at random', p: [['chance', 'DROP %', 'n', 0, 100, 25], ['keep', 'KEEP DOWNBEATS', 'o', ['OFF', 'ON'], 0, 1]] },
  { type: 'ROLL', kind: 'rew', modes: ALL, tip: 'Turn notes into rolls', p: [['chance', 'CHANCE %', 'n', 0, 100, 20], ['count', 'COUNT', 'n', 2, 8, 3], ['decay', 'DECAY %', 'n', 0, 100, 30]] },
  { type: 'ECHO', kind: 'rew', modes: ALL, tip: 'Repeat notes as echoes', p: [['time', 'TIME', 'o', 'DIVS', 0, 1], ['repeats', 'REPEATS', 'n', 1, 8, 2], ['decay', 'DECAY %', 'n', 0, 100, 40], ['pitch', 'PITCH', 'n', -12, 12, 0]] },
  { type: 'DEVELOP', kind: 'rew', modes: ALL, tip: 'Vary the pattern every few bars', p: [['word', 'WORD', 'o', DEVELOP_WORDS, 0, 0], ['every', 'EVERY BARS', 'n', 1, 16, 4], ['pass', 'ON PASS', 'n', 1, 16, 4]] },
];
// the engine's table wins when it is there: {type|name, kind, modes, p|params}
(function adopt() {
  // (whatever the engine's version of it: a list, or an object by type; its fields by any of their old names)
  /** @typedef {{ type?: string, name?: string, kind?: 'gen' | 'rew', modes?: (number | string)[], tip?: string, help?: string, about?: string, p?: unknown[], params?: unknown[], text?: { def: string, drums: string } | null }} EngineMangle */
  const E = /** @type {EngineMangle[] | Record<string, EngineMangle> | undefined} */ (M.MANGLES); if (!E) return;
  const list = Array.isArray(E) ? E : Object.entries(E).map(([k, v]) => Object.assign({ type: k }, v));
  for (const e of list) {
    const type = e.type || e.name; if (!type) continue;
    let d = D.MANGLE_DEFS.find(x => x.type === type);
    if (!d) { d = { type, kind: e.kind || 'rew', modes: /** @type {number[]} */ (e.modes || ALL), tip: D.sentence(e.tip || e.help || e.about || type), p: [] }; D.MANGLE_DEFS.push(d); }  // (its modes made numbers below)
    if (e.modes) d.modes = /** @type {number[]} */ (e.modes.map(m => typeof m === 'string' ? /** @type {Record<string, number>} */ ({ POLY: 0, MONO: 1, DRUMS: 3 })[m] : m).filter(m => m != null));
    if (e.kind) d.kind = e.kind;
    const ps = e.p || e.params;
    if (Array.isArray(ps) && ps.length && Array.isArray(ps[0])) d.p = /** @type {MangleParam[]} */ (ps);
    else if (Array.isArray(ps) && ps.length && typeof ps[0] === 'object')
      d.p = ps.map(q0 => { const q = /** @type {{ id?: string, key?: string, k?: string, list?: string[], opts?: string[], label?: string, text?: unknown, min?: number, max?: number, def?: number | string }} */ (q0), k = /** @type {string} */ (q.id || q.key || q.k), opts = q.list || q.opts; return /** @type {MangleParam} */ ([k, (q.label || k).toUpperCase(), opts ? 'o' : q.text ? 't' : 'n', opts || q.min || 0, opts ? 0 : (q.max || 0), q.def != null ? q.def : 0]); });
    // the engine's table: a mangle's text (a progression, a theme, a genre) is p.text (GROOVE keeps p.genre)
    if (e.text && typeof e.text === 'object') {
      const tk = type === 'GROOVE' ? 'genre' : 'text';
      d.p = /** @type {MangleParam[]} */ ([[tk, tk.toUpperCase(), 't', 0, 0, e.text.def]]).concat(d.p.filter(p => p[0] !== tk));
      d.textDrums = e.text.drums;
    }
    if (e.help && !d.tip) d.tip = D.sentence(e.help);
  }
})();
D.mangleDef = type => D.MANGLE_DEFS.find(d => d.type === type);
/** a mangle's settings as its card shows them: a USER mangle's named as its design names them (section 49, MANGLER DESIGN) */
D.mangleParams = (s, m) => {
  const d = D.mangleDef(m.type); if (!d) return [];
  if (m.type !== 'USER') return d.p;
  const p = (/** @type {MicroProg[]} */ ((/** @type {any} */ (s)).micro || []))[m.prog == null ? -1 : m.prog], kn = (p && p.knobs) || [];
  return d.p.map((q, j) => { const r = /** @type {MangleParam} */ (q.slice()); r[1] = String(kn[j] || q[1]).slice(0, 10); return r; });
};
D.manglesFor = mode => D.MANGLE_DEFS.filter(d => d.type !== 'USER' && d.modes.includes(mode === 2 ? 1 : mode)); // (USER: one of your designs, put on from DESIGN)
D.optsOf = a => a === 'DIVS' ? D.DIVS : a === 'CHORDS' ? (M.CHORDS || ['NOTE', 'TRIAD', 'SEVENTH']) : a;
D.newMangle = (type, drums) => { if (M.mangle) { const m = M.mangle(type, null, drums); if (m) return m; } const d = /** @type {MangleUiDef} */ (D.mangleDef(type)), /** @type {Record<string, number | string>} */ p = {}; for (const [k, , , , , def] of d.p) p[k] = def; if (drums && d.textDrums) p[d.p[0][0]] = d.textDrums; return { type, on: 1, p }; };

// ======================================================================= the sample library, by instrument
// A SAMPLE operator names its instrument (op.sample is the group's name; old songs keep a number).
const CAT_ORDER = ['DRUM', 'PERC', 'KEYS', 'PIANO', 'GUITAR', 'BASS', 'STRINGS', 'BRASS', 'WIND', 'VOX', 'SYNTH', 'FOUND'];
let groupsAt = -1;
/** @type {SampleGroup[]} */
let groupsCache = [];
D.sampleGroups = () => {
  const S = M.samples || [];
  if (groupsAt === S.length && groupsCache.length) return groupsCache;
  const by = new Map();
  S.forEach((s, i) => { if (!s) return; const k = s.user ? s.name : (s.group || s.name); let g = by.get(k);
    if (!g) { g = { group: k, cat: s.user ? 'USER' : (s.cat || 'FOUND'), zones: 0, lo: 127, hi: 0, first: i, best: i, user: !!s.user, idx: [] }; by.set(k, g); }
    g.zones++; g.idx.push(i); if (s.lo != null) { g.lo = Math.min(g.lo, s.lo); g.hi = Math.max(g.hi, s.hi); } else { g.lo = Math.min(g.lo, s.root || 60); g.hi = Math.max(g.hi, s.root || 60); }
    if (Math.abs((S[i].root || 60) - 60) < Math.abs((S[g.best].root || 60) - 60) && (S[i].rr || 1) === 1) g.best = i; });
  groupsCache = [...by.values()]; groupsAt = S.length; return groupsCache;
};
D.sampleCats = () => { const have = new Set(D.sampleGroups().map(g => g.cat)); return CAT_ORDER.filter(c => have.has(c)).concat([...have].filter(c => !CAT_ORDER.includes(c) && c !== 'USER').sort(), ['USER']); };
D.groupOf = op => { const gs = D.sampleGroups(); if (op == null) return null; const v = typeof op === 'object' ? op.sample : op;
  if (typeof v === 'string') return gs.find(g => g.group === v) || gs.find(g => (M.samples[g.first] || {}).name === v) || null;
  const i = /** @type {number} */ (v) | 0; // (none: 0)
  const s = M.samples[i]; if (!s) return null; return gs.find(g => g.idx.includes(i)) || null; };
D.sampleLabel = op => { const g = D.groupOf(op); return g ? g.group : (typeof (op && op.sample) === 'string' && /** @type {{ sample: string }} */ (op).sample ? /** @type {{ sample: string }} */ (op).sample : 'NONE'); }; // (none chosen is "": NONE, never a blank)
D.sampleValue = g => g.user ? g.first : g.group; // what a SAMPLE operator stores: the group's name (a user sample: its index)
D.keyRange = g => g.lo <= 0 && g.hi >= 127 ? 'EVERY KEY' : g.zones > 1 || g.lo !== g.hi ? M.noteName(g.lo) + '–' + M.noteName(g.hi) : M.noteName(g.lo);

// ======================================================================= op / patch helpers
D.opDefaults = { table: 'SAW', morph: null, damp: 50, snap: 50, choir: 1, harmony: 0, voiceType: 1, vowel: 0, cons: 100, breath: 10 };
D.newMorph = () => ({ on: 0, from: 0, stages: [{ to: 2, time: 400, sync: 0 }], loop: 0 });
D.initOp = () => M.op ? M.op({}) : /** @type {Operator} */ (/** @type {unknown} */ ({ type: 'OFF', wave: 0, pos: 0, ratio: 3, fine: 0, fixed: 0, hz: 440, level: 100, fb: 0, unison: 1, detune: 12, pan: 0, pw: 50, bend: 0, sample: 0, rrMode: 1, slice: -1, start: 0, rev: 0, keytrack: 1, vel: 50, env: { a: 2, d: 400, s: 80, r: 300 } })); // (a model without M.op: the operator's first fields)
// the algorithm as a patch with MANGLE chains plays it (section 30): each lifted operator a carrier of its own, out of the
// modulation (it neither modulates nor is modulated); and with the patch (pt), a VOICE always
// heard, wherever it sits (the engine's algoOf, Model.cpp)
D.algoPlayed = (A, layers, pt) => {
  if (pt && pt.ops.some((o, k) => o && o.type === 'VOICE' && !A.out.includes(k))) A = Object.assign({}, A, { out: [0, 1, 2, 3].filter(k => A.out.includes(k) || (pt.ops[k] || {}).type === 'VOICE') });
  if (!layers || !layers.length) return A;
  const lifted = layers.map(l => l.op);
  return Object.assign({}, A, { mods: A.mods.map((m, i) => lifted.includes(i) ? [] : (m || []).filter(j => !lifted.includes(j))), out: [0, 1, 2, 3].filter(i => lifted.includes(i) || A.out.includes(i)) });
};
D.initPatch = () => { const p = M.patch({}); p.ops[0].type = 'OSC'; p.ops[0].wave = 2; if (p.algo === 7 && !(M.ALGOS && M.ALGOS.length >= 12)) p.algo = 11; return p; };

// ======================================================================= normalize: fill the version 2 fields the screen edits
D.normalize = s => {
  if (!s) return s;
  if (!s.prog) s.prog = { text: 'i VI III VII', bars: 2 };
  if (!s.perform) s.perform = { smooth: 'STEP' };
  if (!Array.isArray(s.tables)) s.tables = [];
  if (!Array.isArray(s.scenes)) s.scenes = [];
  if (!Array.isArray(s.clips)) s.clips = [];
  if (!s.loop) s.loop = [0, 16];
  if (!s.name) s.name = 'UNTITLED';
  const v1 = !s.v;
  for (const t of s.tracks || []) {
    if (!Array.isArray(t.mangles)) t.mangles = [];
    if (!t.insert) t.insert = { type: 'OFF', p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100 };
    if (t.mode === 2) { t.mode = 1; if (t.patch) t.patch.glideMode = 1; }
    const pats = [t.patch].concat(t.kit || []).filter(Boolean);
    for (const p of pats) {
      if (p.glideMode == null) p.glideMode = 0;
      if (p.accent == null) p.accent = 50;
      if (p.rate == null) p.rate = 0;
      if (v1 && p.algo === 7) p.algo = 11; // version 1 LAYER
      for (const o of p.ops || []) if (o.type === 'OSC' && o.wave >= 8) { o.table = ['SAW', 'SQUARE', 'DRAWN'][o.wave - 8]; o.type = 'TABLE'; o.wave = 0; }
    }
    for (const q of t.patterns || []) { if (!q.lane) q.lane = { dst: 0, vals: Array(q.len).fill(-1) }; }
  }
  s.v = 2;
  return s;
};

// ======================================================================= wave cube frames: 256 int8, stored as base64
D.frameToB64 = f => { const u = new Uint8Array(256); for (let i = 0; i < 256; ++i) u[i] = (Math.max(-127, Math.min(127, Math.round(f[i] * 127))) + 256) & 255; let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s); };
D.b64ToFrame = b => { const out = new Float32Array(256); try { const s = atob(b); for (let i = 0; i < 256 && i < s.length; ++i) { let v = s.charCodeAt(i); if (v > 127) v -= 256; out[i] = v / 127; } } catch (e) { /* empty */ } return out; };
D.romTables = () => {
  const old = /** @type {{ romTables?: TableSet[] }} */ (/** @type {unknown} */ (M)).romTables; // (an older model's name for them)
  const sets = (old && old.length ? old : null) || (M.TABLE_ROM && M.TABLE_ROM.length > 3 ? M.TABLE_ROM : null) || D._rom; // (model.js loads the ROM into M.TABLE_ROM)
  if (sets) return sets;
  // the ROM sets from model.js's tables until ui/tables.json arrives
  const T = M.tables || [];
  D._rom = [{ name: 'SAW', frames: T.slice(0, 8) }, { name: 'SQUARE', frames: T.slice(8, 16) }, { name: 'DRAWN', frames: T.slice(16, 24) }].filter(s => s.frames.length);
  return D._rom;
};
// Keep bank order for commands that use an index. Listing cubes must not decode their waves.
M.songCube = name => D.tableSets(M.song).find(s => s.name === name);
D.tableSets = song => [
  ...D.romTables().map(s => ({ name: s.name, cat: s.cat, dims: s.dims, rom: true, get frames() { return s.frames; } })),
  ...(song.tables || []).map(s => {
    /** @type {Float32Array[] | undefined} */
    let frames;
    return { name: s.name, rom: false, user: s, dims: M.tableDims(s.dims, s.frames.length),
      get frames() { return frames ||= s.frames.map(D.b64ToFrame); } };
  }),
];
})();
