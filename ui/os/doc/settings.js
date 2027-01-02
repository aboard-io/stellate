// STELLATE 88 song kernel: THE SETTINGS IN WORDS. The schema (schema.js) says every setting's range; this says what each is called,
// which group it is in and in what order it matters there, what its choices are called, how it is turned and how its value reads.
// The DAW page (ui/daw-settings.js), the menu tree (ui/os/core/menu.js) and through it the REPL read this one list. Pure, no drawing.
// Defines window.S88Settings.
(function () {
'use strict';
const M = window.S88;
/** a name in capitals as it is read: only the first letter, and what is a sign (EQ, LFO, 16) as it was */
const KEEP = /^(FM|EQ|LFO|VHS|BBD|FIR|II|III|IV|VI|AM|PM|DJ|TV|[A-Z]?\d.*|[^a-z]{0,3}\d[^a-z]{0,3})$/;
/** @param {unknown} s @returns {string} */
const nice = s => { const t = String(s || ''); if (t !== t.toUpperCase()) return t; return t.split(' ').map((w, i) => KEEP.test(w) ? w : i ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase()).join(' ').replace(/\b([a-g])(?= (?:(?:flat|sharp) )?(?:major|minor)\b)/g, (/** @type {string} */ c) => c.toUpperCase()); }; // (a key keeps its letter: Fugue in D major)
/** what a setting is called, where its name in the schema is not the word for it @type {Record<string, string>} */
const WORDS = { master: 'Main', bpm: 'Tempo', swingDiv: 'Swing on', len: 'Length', cur: 'Chosen', curScene: 'Chosen', inst: 'Instrument', rs: 'Resynthesis', pron: 'Said as', mid2: 'Upper', mid2F: 'Upper at', mid2Q: 'Its focus', top: 'High cut', bus: 'On', busThr: 'Threshold', busRatio: 'Ratio', busAtk: 'Attack', busRel: 'Release', busMake: 'Make up', busMix: 'Amount', busHp: 'Bass ignored', materialMode: 'Material', glideMode: 'Glides', sus: 'Held point', ls: 'Loop from', le: 'Loop to', loop: 'Goes round', inv: 'Flipped', algo: 'Joined as', keep: 'Charge kept', priority: 'Which key wins', again: 'Starts again', voices: 'Voices', panMode: 'Spread', choke: 'Cuts off', player: 'Player', handling: 'Contact', board: 'Body', sympathy: 'Open strings', hammerNoise: 'Hammer', micPair: 'Microphones', micLX: 'Left, across', micLY: 'Left, along', micRX: 'Right, across', micRY: 'Right, along', micHeight: 'Height', micPattern: 'Pickup shape', bits: 'Bits', rate: 'Rate', law: 'Word', rackCube: 'Rack cube', vib: 'Vibrato', midiCh: 'MIDI in', midiPort: 'MIDI port', midiOutCh: 'MIDI out', midiLocal: 'Plays here', follow: 'Follows chords', human: 'Loose', clock: 'Clock', monoBass: 'Bass in the middle', monoHz: 'Middle below', comp: 'Compressor', consoleOn: 'Desk on', consoleDrive: 'Desk drive', dither: 'Dither', cut: 'Bright', res: 'Edge', fenv: 'Sweep', keytrack: 'Follow keys', menv: 'Sweep shape', fshape: 'Filter shape', filter2: 'Second filter', cut2: 'Its bright', res2: 'Its edge', fenv2: 'Its sweep', fshape2: 'Its shape', push: 'Push', gain: 'Trim', a: 'Attack', d: 'Decay', s: 'Hold', r: 'Release', pos: 'X', posY: 'Y', posZ: 'Z', pw: 'Pulse width', fb: 'Feedback', vel: 'Touch', env: 'Shape', pan: 'Place', dens: 'Density', hz: 'Pitch in Hz', slop: 'Drift', width: 'Width', div: 'In time', retrig: 'Starts with the note', uni: 'One way', cons: 'Consonants', fine: 'Fine tune', ratio: 'Pitch ratio', ret: 'Level', feed: 'Into the next', eq: 'Tone', lowF: 'Low, where', midF: 'Middle, where', midQ: 'Middle, how wide', highF: 'High, where', low: 'Low', mid: 'Middle', high: 'High', keyHp: 'Key without lows', dst: 'Moves', src: 'From', via: 'Scaled by', amt: 'Amount' };
/** @param {unknown} k @returns {string} */
const word = k => { const key = String(k); return WORDS[key] || nice(key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toUpperCase()); };
// The Sound page and recorded controls share these names. More uses word(k).
/** @type {Record<string, string>} */
const PATCH = {
  glide: 'daw-glide', accent: 'daw-accent', level: 'daw-level', note: 'daw-tune',
  cut: 'daw-bright', res: 'daw-edge', fenv: 'daw-sweep', keytrack: 'daw-follow',
  drive: 'daw-drive', grit: 'daw-grit', age: 'daw-age', width: 'daw-width', push: 'daw-push',
};
const filterKey = (/** @type {string} */ n) => n.toLowerCase().replace('+', 'plus').replace(/-$/, 'minus').replace(/[^a-z0-9]+/g, '-');
const shapeName = (/** @type {number} */ type) => {
  const n = M.FILTER_LIB[type]?.[3];
  return n ? window.S88L10n.t('filter-shape-' + filterKey(n)) : '';
};
/** @param {string} k @param {{ filter?: number | string; filter2?: number | string }} [patch] */
function patchLabel(k, patch) {
  if (patch && /^fshape2?$/.test(k)) {
    const type = k === 'fshape' ? patch.filter : patch.filter2;
    return (type != null ? shapeName(typeof type === 'string' ? M.FILTERS.indexOf(type) : type) : '') || word(k);
  }
  const id = PATCH[k.replace(/2$/, '')];
  return id ? window.S88L10n.t(id) : word(k);
}
const singers = () => M.SINGERS.map(s => window.S88L10n.t('vocal-' + s.name.toLowerCase()));
/** what the choices of a numbered one are called, by its name, or by its thing's and its name @type {Record<string, (o?: { type?: string }) => readonly string[] | null | undefined>} */
const LISTS = { filter: () => M.FILTERS, filter2: () => M.FILTERS, src: () => M.MOD_SRCS, via: () => M.MOD_SRCS, wave: op => op && op.type === 'OSC' ? M.WAVES : op && op.type && M.KINDS[op.type] ? M.KINDS[op.type]?.models : null, 'lfo.shape': () => M.LFO_SHAPES, 'lfo.div': () => M.LFO_DIVS, singer: singers, voiceType: () => M.VOICE_TYPES, glideMode: () => ['Always', 'When joined', 'Slides only'], algo: () => M.ALGOS.map(a => a.name), priority: () => ['Last key', 'Lowest key', 'Highest key'], panMode: () => M.PANMODES, law: () => M.DAC_LAWS };
/** the groups of a thing's settings, and in each the settings, what matters most first @type {Record<string, Record<string, string>>} */
const MODS = {
  patch: { Sound: 'name algo note', Notes: 'voices priority again choke', Glide: 'glide glideMode keep', Filter: 'cut res fenv filter fshape keytrack rack rackCube', 'Second filter': 'filter2 cut2 res2 fenv2 fshape2 push', Drive: 'drive grit', 'Old converters': 'crush bits rate law', Wear: 'age slop', Level: 'level gain accent', Width: 'width panMode', Microphones: 'micPair micHeight micPattern', 'Where they stand': 'micLX micLY micRX micRY', 'Player and body': 'player handling board sympathy hammerNoise materialMode' },
  track: { Name: 'name lyric', Level: 'level pan width decay mute solo sends', Out: 'out vca sendPre phase', 'Place in the room': 'depth height', Timing: 'div groove human shuffle clock follow snap dynamics', Plays: 'playsInto mode dac para paraTrig role lock', Words: 'word lang vowel wordsFrom', MIDI: 'midiCh midiPort midiOutCh midiLocal' },
  mix: { Loudness: 'gain glue limiter ceiling bits dither', Width: 'width mono monoHz monoBass', Compressor: 'comp bus busThr busRatio busAtk busRel busMake busMix busHp' },
  voice: { Pitch: 'lo hi bounce swoop wobble jitter cubeReg flip', Tone: 'sharp nasal round buzz press growl whistle breath shimmer gain unvoiced', Vibrato: 'vibDepth vibRate', Timing: 'len keep apart speed tail fewest snap scat cackle' },
  tapeTable: { Length: 'lock bars secs cm speed cut always hold grid', Tone: 'level keep feed hiss', Machine: 'tilt lean rock rocks dish light arm' },
  op: { Kind: 'type wave', Level: 'level vel pan', Pitch: 'ratio fine fixed hz keytrack bend pmod', Copies: 'unison detune chorus', 'Joined to': 'sync ring out', Singers: 'voiceType choir singCoarse singFine', 'How together': 'scatter spread blend stage', Mouth: 'open tongue nasal len shape', Model: 'engine glottis vsq', Throat: 'rd effort singRing growl fry', Vibrato: 'vibRate vibDelay vibReg', Breath: 'breath inhale whistle wharm', Words: 'cons diction', Phrasing: 'phrasing style scoop overshoot legato just', 'Which recording': 'sample rrMode slice start rev', 'Its pitch': 'root coarse', Playback: 'interp codec xfade', Waves: 'table live rule drive', 'Goes round': 'wrapX wrapY wrapZ' },
  lfo: { Wave: 'shape table pos posY posZ x y z pts skew glide', Speed: 'rate div phase', Starts: 'wait delay retrig once share', Amount: 'depth uni' },
  env: { Shape: 'a d s r', Loop: 'sus ls le loop inv' }, eq: { Low: 'low lowF cut', Middle: 'mid midF midQ', Upper: 'mid2 mid2F mid2Q', High: 'high highF top' },
  insert: { Effect: 'type on mix p', Send: 'send hears threshold pattern length sendSteps', Sidechain: 'key keyPad keyHp', Placement: 'cell rack' } };
const BY = Object.fromEntries(Object.entries(MODS).map(([k, m]) => [k, Object.fromEntries(Object.entries(m).flatMap(([n, l]) => l.split(' ').map(q => [q, n])))]));
/** which of these a setting's path is in */
const kindOf = (/** @type {(string | number)[]} */ p) => { const k = String([...p].reverse().find(q => typeof q === 'string')); return BY[k === 'menv' ? 'env' : k === 'ops' ? 'op' : k === 'kit' ? 'patch' : k === 'tracks' ? 'track' : k] || {}; };
// ======================================================================= a layer: only what its kind uses, by the names it has there
const VOICES = 'voiceType choir cons breath engine glottis len rd effort singRing open tongue nasal growl fry vibRate vibDelay style vibReg scoop overshoot diction legato just scatter spread blend stage inhale whistle wharm shape vsq singCoarse singFine'.split(' '), SINGER = 'engine singer choir phrasing breath effort singRing cons vibRate vibDelay singCoarse singFine'.split(' '), GROUP = 'scatter blend stage'.split(' '), SAMPLES = 'sample rrMode slice start rev root coarse interp codec xfade'.split(' '), CUBES = 'table pos posY posZ morph live drive rule wrapX wrapY wrapZ originX originY originZ'.split(' '), WAVES = 'pw sub dens fb pos posY posZ damp snap'.split(' '), ALL = 'type wave level ratio fine fixed hz pan vel unison detune chorus keytrack bend pmod sync ring out'.split(' ');
/** @type {Record<string, string>} */
const OPS = { voiceType: 'Singer', choir: 'Singers', breath: 'Breath', engine: 'Voice model', glottis: 'Throat pulse', len: 'Throat length', rd: 'Press', effort: 'Effort', singRing: 'Ring', open: 'Mouth open', tongue: 'Tongue', nasal: 'Nose', fry: 'Creak', vibRate: 'Vibrato speed', vibDelay: 'Vibrato waits', vibReg: 'Vibrato evenness', just: 'Pure tuning', scatter: 'Timing apart', spread: 'Tuning apart', stage: 'Room', inhale: 'Breaths in', phrasing: 'Phrasing', wharm: 'Whisper harmonics', vsq: 'Voice squeeze', singCoarse: 'Move the singers', singFine: 'Tune the singers', rrMode: 'Which take', slice: 'Slice', start: 'Start at', rev: 'Backwards', root: 'Home key', coarse: 'Steps', interp: 'Smoothing', codec: 'Stored as', xfade: 'Loop blend', table: 'Wave cube', live: 'Live voice', drive: 'Moved by path', rule: 'Between waves', wrapX: 'X wraps', wrapY: 'Y wraps', wrapZ: 'Z wraps', originX: 'X moved by', originY: 'Y moved by', originZ: 'Z moved by', dens: 'Density', damp: 'Damping', snap: 'Snap', sub: 'Sub octave', type: 'Kind', wave: 'Model', fixed: 'One pitch', unison: 'Copies', detune: 'Copies apart', chorus: 'Chorus', bend: 'Bend', pmod: 'Pitch bends', sync: 'Sync to', ring: 'Ring with', out: 'Goes to', keytrack: 'Follow keys', partials: 'Partials' };
/** @type {Record<string, () => readonly string[]>} */
const OPL = (() => { const layers = ['None', 'Layer 1', 'Layer 2', 'Layer 3', 'Layer 4']; return { rrMode: () => M.RRMODES, interp: () => ['None', 'Linear', 'Cubic', 'Gauss'], codec: () => ['None', 'Block 4', 'ADPCM 4', 'Mu-law 8', 'Linear 8'], rule: () => ['Blended', 'Stepped'], drive: () => ['None', 'Path 1', 'Path 2', 'Path 3', 'Path 4'], sync: () => layers, ring: () => layers, glottis: () => ['Pulse', 'Wave'], engine: () => ['Resonator', 'Tube', 'Formant', 'Cube', 'Learned', 'Sung', 'Singer'], style: () => ['Classical', 'Pop', 'Intimate', 'Belt', 'Soul', 'Rock', 'Tuned', 'Country', 'Flat', 'Spoken'], ratio: () => M.RATIOS.map((/** @type {number} */ r) => 'x ' + r), singer: singers, voiceType: () => M.VOICE_TYPES, out: () => ['The track', 'Sub 1', 'Sub 2', 'Sub 3', 'Sub 4'] }; })();
// (THE SINGER's, where one means something else than in the other voices: docs/SINGER.md)
const HERS = {
  get singer() {
    const msg = window.S88L10n.t;
    return { label:msg('vocal-singer'), about:msg('vocal-help-singer') };
  },
  cons: { label: 'Consonants ahead', about: 'How long before the beat her consonants start. The vowel is on the beat either way' },
  singRing: { label: 'Air', about: 'The very top of the voice, over 7.5 kHz. None was recorded, so it is made up' },
  phrasing: { label: 'Phrasing', about: 'How much she sings as a person does: early and late, sliding, swelling, breathing. At 0 she keeps to the notes' },
  effort: { label: 'Effort', about: 'Softer and darker, or louder and brighter' },
  choir: { label: 'Singers', about: 'One, or a group of up to eight, who share the notes of a chord' },
  scatter: { label: 'Timing apart', about: 'How far from one another they come in' },
  blend: { label: 'Blend', about: 'How alike their throats and their breath are. In the middle they are as they were made' },
  stage: { label: 'Room', about: 'How wide they stand, left to right' },
  breath: { label: 'Breath', about: 'More breath in the voice, or less. The middle is as she sang' },
};
/** a layer's settings: top (what every kind has), own (its kind's), and says: what each is called there, what it does, its choices
 * @param {Operator} op */
function layer(op) {
  const F = M.KINDS[op.type]?.fields;
  /** @type {Record<string, { label?: string; about?: string }>} */
  const says = {};
  if (F) for (const f of F) if (!says[f[0]] && (!f[3] || Math.floor(f[3] / 2 ** (op.wave || 0)) % 2)) says[f[0]] = { label: nice(f[1]), about: f[2] };
  const singer = op.type === 'VOICE' && op.engine === 6;
  if (singer) Object.assign(says, HERS);
  const own = F ? Object.keys(says) : singer ? ((op.choir ?? 1) > 1 ? [...SINGER, ...GROUP] : SINGER) : op.type === 'VOICE' ? VOICES : op.type === 'SAMPLE' ? SAMPLES : op.type === 'TABLE' ? CUBES : WAVES;
  const top = ALL.filter(k => !own.includes(k) && !(k === 'wave' && ['TABLE', 'SAMPLE', 'VOICE'].includes(op.type)) && !(k === 'hz' && !op.fixed));
  return { top, own, says: Object.fromEntries([...top, ...own].map(k => [k, { label: OPS[k], owner: op, list: OPL[k]?.(), ...(own.includes(k) ? says[k] : {}) }])) };
}
// ======================================================================= how one is turned, and how it reads
/** what a number counts, where its range does not say @type {Record<string, string>} */
const UNITS = { gain: 'dB', ceiling: 'dB', busThr: 'dB', busMake: 'dB', boost: 'dB', busAtk: 'ms', busRel: 'ms', xfade: 'ms', monoHz: 'Hz', busHp: 'Hz', bpm: 'bpm', fine: 'cents', singFine: 'cents', coarse: 'st', singCoarse: 'st', phase: '\u00b0', az: '\u00b0', el: '\u00b0', dist: 'm', rot: '\u00b0' };
const hz = (/** @type {number} */ v) => v < 1000 ? Math.round(v) + ' Hz' : (v / 1000).toFixed(1) + ' kHz', ms = (/** @type {number} */ v) => v < 1000 ? Math.round(v) + ' ms' : (v / 1000).toFixed(1) + ' s';
/** a tone's setting, 0 to 127, as it sounds @type {Record<string, (v: number) => string>} */
const EQSAY = { lowF: v => hz(M.eqLowHz(v)), midF: v => hz(M.eqMidHz(v)), mid2F: v => hz(M.eqMidHz(v)), highF: v => hz(M.eqHighHz(v)), midQ: v => M.eqQ(v).toFixed(1), mid2Q: v => M.eqQ(v).toFixed(1), cut: v => v < 1 ? 'Off' : hz(M.eqLowHz(v)), top: v => v < 1 ? 'Off' : hz(M.eqTopHz(v)) };
const db = (/** @type {number} */ v) => (v > 0 ? '+' : '') + v.toFixed(1) + ' dB';
/** a row of steps, and what a hand draws: no knob's @type {Set<string>} */
const ROWS = new Set(['steps', 'vals', 'padSteps', 'padMute', 'padSolo', 'v', 'partials', 'inputSteps']);
/** how a setting is turned: control 'turned' (min to max by step, on a curve, in a unit), 'chosen' (choices), 'switched', 'typed',
 *  'steps' (a row of them) or 'drawn' (a table, a picture: no knob's), and text(v), how a value reads. s: its node in the schema, k: its
 *  name; o.list its choices, o.owner the thing it is of
 * @param {SchemaNode} s @param {string} k @param {{ list?: readonly string[]; owner?: { type?: string; engine?: number } }} [o] */
function how(s, k, o = {}) {
  if (k === 'cons' && o.owner?.type === 'VOICE' && o.owner.engine === 6 && (s.t === 'int' || s.t === 'num'))
    s = { ...s, max:100, def:M.SINGER_DEFAULTS['cons'] };
  const t = s.t, read = o.list || LISTS[k]?.(o.owner), named = (/** @type {unknown} */ x) => k === 'type' && x === 'TABLE' || k === 'shape' && x === 'CUBE' ? 'Wave cube' : nice(x) || 'None';
  if (read && (s.t === 'int' || s.t === 'num')) { const choices = read.slice(0, s.max + 1).map(named); return { control: 'chosen', def: s.def, choices, text: (/** @type {number} */ v) => choices[v] ?? String(v) }; }
  if (s.t === 'enum' || s.t === 'kind') { const words = typeof s.list[0] === 'string'; return { control: 'chosen', def: s.def, values: s.list, choices: s.list.map(x => words ? named(x) : String(x)), text: (/** @type {unknown} */ v) => words ? named(v) : String(v) }; }
  if (s.bool || (s.t === 'int' && s.min === 0 && s.max === 1)) return { control: 'switched', def: s.def ?? 0, text: (/** @type {unknown} */ v) => v ? 'On' : 'Off' };
  if ((s.t === 'int' || s.t === 'num') && ROWS.has(k) && s.max === 65535) return { control: 'steps', def: s.def, bits: true, count: 16, text: () => '' }; // (sixteen steps, a bit each)
  if (s.t === 'int' || s.t === 'num') {
    const lo = s.min, hi = s.max, big = hi > 2000 && lo >= 0 && t === 'num', wide = hi - lo, step = big || t === 'int' ? 1 : wide <= 2 ? 0.01 : wide <= 20 ? 0.1 : 1, unit = big ? k === 'hz' ? 'Hz' : 'ms' : UNITS[k];
    // (a whole number from -1 up has two sides only by its number: -1 is that there is none, and the rest are counted from 0)
    const none = t === 'int' && lo === -1 && hi > 1;
    const text = (/** @type {number} */ v) => none && v < 0 ? 'Off' : big ? k === 'hz' ? Math.round(v) + ' Hz' : ms(v) : (lo < 0 && v > 0 && unit ? '+' : '') + (step < 1 ? v.toFixed(step < 0.1 ? 2 : 1) : Math.round(v)) + (unit ? (unit === '%' ? '' : ' ') + unit : '');
    return { control: 'turned', min: lo, max: hi, def: s.def, step, curve: big ? 'cube' : undefined, mid: lo < 0 && hi > 0 && !none ? 0 : undefined, none, unit, text }; // (cube: a time or a pitch, finer at the bottom)
  }
  if (s.t === 'str') return { control: 'typed', def: s.def, max: s.max, text: (/** @type {unknown} */ v) => String(v ?? '') };
  if (s.t === 'arr' && (s.item.t === 'num' || s.item.t === 'int') && ROWS.has(k)) return { control: 'steps', min: s.item.min, max: s.item.max, count: s.max, text: () => '' };
  return { control: 'drawn', text: () => '' };
}
/** @typedef {{ min: number; max: number; step: number; curve?: string }} TurnedHow */
/** along its curve: a place from 0 to 1 to a value, and back @param {TurnedHow} d @param {number} u @returns {number} */
const valueAt = (d, u) => {
  const wide = d.max - d.min, v = d.curve === 'cube' ? u ** 3 * d.max : d.curve === 'log' ? d.min * (d.max / d.min) ** u : d.min + (d.curve === 'time' ? u ** (1 / 0.36) : u) * wide;
  return Math.max(d.min, Math.min(d.max, +(Math.round(v / d.step) * d.step).toFixed(4)));
};
// (cube: a time or a pitch of the song's. log and time: a rack's knobs, as ui/hw-controls.js turns them)
/** @param {TurnedHow} d @param {number} v @returns {number} */
const placeAt = (d, v) => {
  if (d.curve === 'cube') return Math.cbrt(v / d.max);
  if (d.curve === 'log') return Math.log(Math.max(v, d.min) / d.min) / Math.log(d.max / d.min);
  const u = (v - d.min) / ((d.max - d.min) || 1); return d.curve === 'time' ? Math.max(0, u) ** 0.36 : u;
};
window.S88Settings = { how, valueAt, placeAt, nice, word, patchLabel, filterKey, shapeName, WORDS, LISTS, OPS, OPL, MODS, BY, kindOf, layer, EQSAY, hz, ms, db };
})();
