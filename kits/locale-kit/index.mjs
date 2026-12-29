// Stellate 88 LocaleKit — Layer 0 (MIT)
// Wraps Mozilla Fluent i18n (ui/lib/l10n/) and MusicLabels/Units (ui/music-labels.js).
// Zero static node:* imports; works identically in browsers and Node with zero global S88 dependency.
import '../../ui/lib/l10n/fluent.js';
import '../../ui/lib/l10n/catalog.js';
import '../../ui/lib/l10n/catalog-en.js';
import '../../ui/lib/l10n/index.js';
import '../../ui/music-labels.js';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertFiniteNumber } from '../shared/validate.mjs';

/**
 * @typedef {import('./index.d.ts').L10nRuntime} L10nRuntime
 * @typedef {import('./index.d.ts').MusicLabelsRuntime} MusicLabelsRuntime
 * @typedef {import('./index.d.ts').NoteNamingMode} NoteNamingMode
 * @typedef {import('./index.d.ts').LtrMusicalRules} LtrMusicalRules
 */

/**
 * Runtime contract check for the loaded Fluent L10n runtime.
 * @param {unknown} value
 * @returns {value is L10nRuntime}
 */
function isL10nRuntime(value) {
  if (typeof value !== 'object' || value === null) return false;
  for (const name of ['t', 'el', 'table', 'onChange', 'ready', 'setLang', 'choose', 'lang', 'dir', 'has', 'number', 'date', 'list', 'unit', 'percent', 'fromSource', 'refresh', 'stretch']) {
    if (typeof Reflect.get(value, name) !== 'function') return false;
  }
  const langs = Reflect.get(value, 'languages');
  return Reflect.get(value, 'missing') instanceof Map && typeof langs === 'object' && langs !== null;
}

/**
 * Runtime contract check for the loaded MusicLabels runtime.
 * @param {unknown} value
 * @returns {value is MusicLabelsRuntime}
 */
function isMusicLabelsRuntime(value) {
  if (typeof value !== 'object' || value === null) return false;
  const units = Reflect.get(value, 'units');
  if (typeof units !== 'object' || units === null) return false;
  for (const name of ['noteName', 'noteSystem', 'setNoteSystem', 'meterInfo', 'microtonalLabel', 'sentence', 'hasCJK', 'segmentWords', 'segmentGraphemes', 'wrapLines', 'nameIn', 'wholeIn']) {
    if (typeof Reflect.get(value, name) !== 'function') return false;
  }
  return Array.isArray(Reflect.get(value, 'NOTE_SYSTEMS')) && Array.isArray(Reflect.get(value, 'METER_PRESETS'));
}

const rawL10n = Reflect.get(globalThis, 'S88L10n');
const rawMusicLabels = Reflect.get(globalThis, 'S88MusicLabels');
if (!isL10nRuntime(rawL10n)) {
  throw new KitError('IO_ERROR', 'locale.l10n', 'Fluent L10n runtime failed contract check.');
}
if (!isMusicLabelsRuntime(rawMusicLabels)) {
  throw new KitError('IO_ERROR', 'locale.musicLabels', 'MusicLabels runtime failed contract check.');
}
const l10n = rawL10n;
const musicLabels = rawMusicLabels;

export const {
  t,
  el,
  table,
  onChange,
  ready,
  setLang,
  choose,
  lang,
  dir,
  has,
  number,
  date,
  list,
  unit,
  percent,
  missing,
  languages: locales,
} = l10n;

export const L10n = l10n;
export const Units = musicLabels.units;
export const MusicLabels = musicLabels;

// The SDK uses mixed accidentals and accents, unlike the ASCII UI tables.
/** @type {readonly ['letter', 'solfege', 'german']} */
export const NOTE_NAMING_MODES = Object.freeze(/** @type {const} */ (['letter', 'solfege', 'german']));

const LETTER_NAMES = Object.freeze(['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']);
const SOLFEGE_NAMES = Object.freeze(['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si']);
const GERMAN_NAMES = Object.freeze(['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H']);

/**
 * Format a MIDI note number independently of the UI language (docs/LANGUAGES.md).
 * @param {number} midi
 * @param {NoteNamingMode} [mode='letter']
 * @param {boolean} [withOctave=true]
 * @returns {string}
 */
export function formatPitchName(midi, mode = 'letter', withOctave = true) {
  const n = Math.round(assertFiniteNumber(midi, 'midi', 'MIDI note'));
  if (mode !== 'letter' && mode !== 'solfege' && mode !== 'german') {
    throw new KitTypeError('UNKNOWN_VALUE', 'mode', `Unknown note naming mode "${String(mode)}". Use letter, solfege, or german.`);
  }
  if (typeof withOctave !== 'boolean') {
    throw new KitTypeError('INVALID_TYPE', 'withOctave', 'withOctave must be a boolean.');
  }
  const pc = ((n % 12) + 12) % 12;
  const oct = Math.floor(n / 12) - 1;
  const names = mode === 'solfege' ? SOLFEGE_NAMES : mode === 'german' ? GERMAN_NAMES : LETTER_NAMES;
  const pitchName = names[pc] ?? 'C';
  return withOctave ? `${pitchName}${oct}` : pitchName;
}

/**
 * Musical surfaces that must remain left-to-right even under RTL locales (Arabic, Urdu).
 * @type {LtrMusicalRules}
 */
export const LTR_MUSICAL_RULES = Object.freeze({
  direction: /** @type {const} */ ('ltr'),
  keepLtr: Object.freeze(['timeline', 'piano-roll', 'step-grid', 'waveform', 'keyboard', 'staff', 'automation-lane', 'playhead']),
  mirrorControls: true,
  isolateEmbeddedTokens: true,
  noteNamingIsIndependent: true,
});
