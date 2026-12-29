// Stellate 88 LocaleKit — Layer 0 (MIT)
// Wraps Mozilla Fluent i18n (ui/lib/l10n/) and MusicLabels/Units (ui/music-labels.js).
// Zero static node:* imports; works identically in browsers and Node with zero global S88 dependency.
import '../../ui/lib/l10n/fluent.js';
import '../../ui/lib/l10n/catalog.js';
import '../../ui/lib/l10n/catalog-en.js';
import '../../ui/lib/l10n/index.js';
import '../../ui/music-labels.js';

const l10n = globalThis.S88L10n;
const musicLabels = globalThis.S88MusicLabels;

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
export const NOTE_NAMING_MODES = Object.freeze(['letter', 'solfege', 'german']);

const LETTER_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SOLFEGE_NAMES = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
const GERMAN_NAMES = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];

/** Format a MIDI note number independently of the UI language (docs/LANGUAGES.md). */
export function formatPitchName(midi, mode = 'letter', withOctave = true) {
  const n = Math.round(Number(midi));
  if (!Number.isFinite(n)) throw new RangeError('MIDI note must be finite');
  const pc = ((n % 12) + 12) % 12;
  const oct = Math.floor(n / 12) - 1;
  const names = mode === 'solfege' ? SOLFEGE_NAMES : mode === 'german' ? GERMAN_NAMES : LETTER_NAMES;
  return withOctave ? `${names[pc]}${oct}` : names[pc];
}

/** Musical surfaces that must remain left-to-right even under RTL locales (Arabic, Urdu). */
export const LTR_MUSICAL_RULES = Object.freeze({
  direction: 'ltr',
  keepLtr: Object.freeze(['timeline', 'piano-roll', 'step-grid', 'waveform', 'keyboard', 'staff', 'automation-lane', 'playhead']),
  mirrorControls: true,
  isolateEmbeddedTokens: true,
  noteNamingIsIndependent: true,
});
