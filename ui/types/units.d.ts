// Shared branded numeric unit types for Stellate 88 (docs/TYPES.md).
// Not loaded by the page; used by JSDoc and .d.ts declarations to prevent unit mix-ups.

declare const S88UnitBrand: unique symbol;

/** Brand a primitive so distinct musical and DSP units cannot be mixed silently. */
type UnitBrand<T, Name extends string> = T & { readonly [S88UnitBrand]: Name };

/** Zero-based track index in a song. */
type TrackIndex = UnitBrand<number, 'TrackIndex'>;
/** Pattern identifier or index on a track. */
type PatternId = UnitBrand<number, 'PatternId'>;
/** Zero-based step index inside a pattern. */
type Step = UnitBrand<number, 'Step'>;
/** Sequencer tick offset. */
type Tick = UnitBrand<number, 'Tick'>;
/** Musical beat position or duration. */
type Beat = UnitBrand<number, 'Beat'>;
/** Musical bar position or duration. */
type Bar = UnitBrand<number, 'Bar'>;
/** Audio sample frame index or frame count. */
type SampleFrame = UnitBrand<number, 'SampleFrame'>;
/** Time or duration in seconds. */
type Seconds = UnitBrand<number, 'Seconds'>;
/** Frequency in Hertz (cycles per second). */
type Hz = UnitBrand<number, 'Hz'>;
/** Integer MIDI note number in 0..127. */
type MidiNoteNumber = UnitBrand<number, 'MidiNoteNumber'>;
/** Pitch offset in cents (100 cents = 1 semitone). */
type Cents = UnitBrand<number, 'Cents'>;
/** Logarithmic level in decibels (dB / dBFS). */
type Decibels = UnitBrand<number, 'Decibels'>;
/** Linear amplitude gain (0 = silence, 1 = unity). */
type LinearGain = UnitBrand<number, 'LinearGain'>;
/** Pitch as stored in a note or pattern before transposition or tuning. */
type StoredPitch = UnitBrand<number, 'StoredPitch'>;
/** Sounding pitch after transpose, scale, or tuning map. */
type HeardPitch = UnitBrand<number, 'HeardPitch'>;
