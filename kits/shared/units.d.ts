// Shared branded numeric unit types for Stellate 88 SDK kits (docs/TYPES.md).

declare const KitUnitBrand: unique symbol;

/** Brand a primitive so distinct musical and DSP units cannot be mixed silently. */
export type UnitBrand<T, Name extends string> = T & { readonly [KitUnitBrand]: Name };

/** Zero-based track index in a song. */
export type TrackIndex = UnitBrand<number, 'TrackIndex'>;
/** Pattern identifier or index on a track. */
export type PatternId = UnitBrand<number, 'PatternId'>;
/** Zero-based step index inside a pattern. */
export type Step = UnitBrand<number, 'Step'>;
/** Sequencer tick offset. */
export type Tick = UnitBrand<number, 'Tick'>;
/** Musical beat position or duration. */
export type Beat = UnitBrand<number, 'Beat'>;
/** Musical bar position or duration. */
export type Bar = UnitBrand<number, 'Bar'>;
/** Audio sample frame index or frame count. */
export type SampleFrame = UnitBrand<number, 'SampleFrame'>;
/** Time or duration in seconds. */
export type Seconds = UnitBrand<number, 'Seconds'>;
/** Frequency in Hertz (cycles per second). */
export type Hz = UnitBrand<number, 'Hz'>;
/** Integer MIDI note number in 0..127. */
export type MidiNoteNumber = UnitBrand<number, 'MidiNoteNumber'>;
/** Pitch offset in cents (100 cents = 1 semitone). */
export type Cents = UnitBrand<number, 'Cents'>;
/** Logarithmic level in decibels (dB / dBFS). */
export type Decibels = UnitBrand<number, 'Decibels'>;
/** Linear amplitude gain (0 = silence, 1 = unity). */
export type LinearGain = UnitBrand<number, 'LinearGain'>;
/** Pitch as stored in a note or pattern before transposition or tuning. */
export type StoredPitch = UnitBrand<number, 'StoredPitch'>;
/** Sounding pitch after transpose, scale, or tuning map. */
export type HeardPitch = UnitBrand<number, 'HeardPitch'>;
