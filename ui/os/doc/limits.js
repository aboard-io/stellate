// STELLATE 88 song kernel: LIMITS, what a song may use of the engine: song.limits, each a number
// or free (left out). The engine reads the same object (src/stellate88/SongLimits.h, which says what each one does) and
// answers M.call('limits') with what is used of each. Pure: ops for the caller to dispatch (the
// commands: os/app/limits.js). Defines window.S88Limits.
(function () {
'use strict';
const M = window.S88, O = window.S88Ops;
/** each limit: its key, name, range, unit and what it does (the ranges: SongLimits.cpp LIMIT_FIELDS) @type {LimitField[]} */
const FIELDS = [
  { key: 'tracks', name: 'TRACKS', lo: 1, hi: M.MAX_TRACKS, unit: '', tip: 'Tracks past this number are silent. They stay in the song' },
  { key: 'voices', name: 'VOICES', lo: 1, hi: 1024, unit: '', tip: 'Notes sounding at once. One more takes the quietest' },
  { key: 'operators', name: 'OPERATORS', lo: 1, hi: 65535, unit: '', tip: 'Operators sounding at once, over every track' },
  { key: 'slots', name: 'SLOTS', lo: 1, hi: 4, unit: '', tip: 'Operators in each patch. Those past this number are silent. They stay in the song' },
  { key: 'effects', name: 'EFFECTS', lo: 1, hi: 65535, unit: 'CYCLES', tip: 'Work for the sends and inserts together. An insert that does not fit is passed over' },
  { key: 'rate', name: 'SAMPLE RATE', lo: 1000, hi: 192000, unit: 'HZ', tip: 'The mix at this sample rate' },
  { key: 'bits', name: 'BITS', lo: 1, hi: 24, unit: '', tip: 'The mix in words this long' },
  { key: 'memory', name: 'MEMORY', lo: 64, hi: 1048576, unit: 'KB', tip: 'Samples, drawn tables and cubes together' },
];
/** the starting points, by what they do (SongLimits.cpp LIMIT_PRESETS: tests/ui/limits.js holds the two equal) @type {LimitPreset[]} */
const PRESETS = [
  { name: 'FREE', about: 'No limits', limits: {} },
  { name: '16 BIT 44 KHZ', about: 'The mix at 44.1 kHz in 16 bits. Nothing else is limited', limits: { rate: 44100, bits: 16 } },
  { name: '256 OPERATORS', about: '256 operators, 1536 cycles of effects, 2 MB', limits: { operators: 256, effects: 1536, memory: 2048 } },
  { name: '32 OPERATORS', about: '32 operators to share, 16 notes at most', limits: { voices: 16, operators: 32 } },
  { name: '12 BIT 26 KHZ', about: 'Eight tracks, eight notes, 768 KB, 12 bits held at 26 kHz', limits: { tracks: 8, voices: 8, rate: 26040, bits: 12, memory: 768, converter: 'LADDER' } },
  { name: '8 BIT 22 KHZ', about: 'Four tracks, four notes, 512 KB, 8 bits held at 22 kHz', limits: { tracks: 4, voices: 4, rate: 22050, bits: 8, memory: 512, converter: '8-BIT' } },
  { name: '3 VOICES', about: 'Three tracks, three notes at once, no room for more', limits: { tracks: 3, voices: 3 } },
];
const CONVERTERS = ['SONG', 'CLEAN', 'LADDER', '8-BIT'];

/** @param {SongData | null | undefined} s @returns {s is SongData & { limits: SongLimits }} */
const own = s => !!(s && s.limits && typeof s.limits === 'object' && !Array.isArray(s.limits));
/** @param {SongData | null} [s] @returns {SongLimits} */
const of = s => { const src = s || M.song; return own(src) ? src.limits : {}; };
/** @typedef {'tracks' | 'voices' | 'operators' | 'slots' | 'effects' | 'rate' | 'bits' | 'memory'} NumericLimitKey */
/** @param {string} k @returns {k is NumericLimitKey} */
const isNumericKey = k => k === 'tracks' || k === 'voices' || k === 'operators' || k === 'slots' || k === 'effects' || k === 'rate' || k === 'bits' || k === 'memory';
/** @param {SongLimits} o @param {string} k @returns {number | string | undefined} */
const readKey = (o, k) => (k === 'converter' ? o.converter : isNumericKey(k) ? o[k] : undefined);
/** @param {SongLimits} o */
const sorted = o => Object.keys(o).filter(k => readKey(o, k)).sort().map(k => [k, readKey(o, k)]);

/** @param {SongData | null} [s] */
const presetOf = s => { const l = JSON.stringify(sorted(of(s))), p = PRESETS.find(q => JSON.stringify(sorted(q.limits)) === l); return p ? p.name : ''; };
/** @param {string} key @param {SongData | null} [s] */
const text = (key, s) => { const f = FIELDS.find(q => q.key === key), v = readKey(of(s), key); return v ? v + (f && f.unit ? ' ' + f.unit : '') : key === 'converter' ? 'SONG' : 'FREE'; };
/** @param {SongData} s @param {string} key @param {unknown} v @returns {Op[]} */
const set = (s, key, v) => {
  const f = FIELDS.find(q => q.key === key);
  /** @type {SongLimits} */
  const to = Object.assign({}, of(s));
  if (f && isNumericKey(key)) {
    const n = typeof v === 'number' ? v : Number(v);
    const val = n > 0 ? Math.max(f.lo, Math.min(f.hi, Math.round(n))) : 0;
    if (val) to[key] = val; else delete to[key];
  } else if (key === 'converter') {
    const conv = typeof v === 'string' ? v : '';
    if (conv) to.converter = conv; else delete to.converter;
  } else {
    return [];
  }
  return own(s) && O.equal(to, s.limits) ? [] : [O.set(['limits'], to)];
};
/** @param {SongData} s @param {string} name @returns {Op[]} */
const preset = (s, name) => { const p = PRESETS.find(q => q.name === name); return !p || (own(s) && O.equal(s.limits, p.limits)) ? [] : [O.set(['limits'], Object.assign({}, p.limits))]; };

/** @type {S88LimitsApi} */
const L = { FIELDS, PRESETS, CONVERTERS, of, presetOf, text, set, preset };
window.S88Limits = L;
})();
