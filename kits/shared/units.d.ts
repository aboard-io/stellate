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

/** Distance in metres, zero or greater. */
export type Metres = UnitBrand<number, 'Metres'>;
/** Accept unlabelled numbers at compatibility boundaries, never a different unit. */
export type Input<U extends number> = U | Scalar;
/** A bare number without a unit. */
export type Scalar = number & { readonly [KitUnitBrand]?: never };
/** Hz from a positive finite number. */
export declare function hz(value: Scalar): Hz;
/** Seconds from a nonnegative finite number. */
export declare function seconds(value: Scalar): Seconds;
/** Metres from a nonnegative finite number. */
export declare function metres(value: Scalar): Metres;
/** MidiNoteNumber from a integer from 0 to 127. */
export declare function midiNote(value: Scalar): MidiNoteNumber;
/** SampleFrame from a nonnegative safe integer. */
export declare function sampleFrame(value: Scalar): SampleFrame;
/** TrackIndex from a nonnegative safe integer. */
export declare function trackIndex(value: Scalar): TrackIndex;
/** Step from a nonnegative safe integer. */
export declare function step(value: Scalar): Step;
/** Bar from a finite number. */
export declare function bar(value: Scalar): Bar;
/** LinearGain from a nonnegative finite number. */
export declare function linearGain(value: Scalar): LinearGain;
/** Decibels from a finite number. */
export declare function decibels(value: Scalar): Decibels;
/** Cents from a finite number. */
export declare function cents(value: Scalar): Cents;
/** Beat from a finite number. */
export declare function beat(value: Scalar): Beat;
/** PatternId from a nonnegative safe integer. */
export declare function patternId(value: Scalar): PatternId;
/** Tick from a nonnegative safe integer. */
export declare function tick(value: Scalar): Tick;
/** StoredPitch from a finite number. */
export declare function storedPitch(value: Scalar): StoredPitch;
/** HeardPitch from a finite number. */
export declare function heardPitch(value: Scalar): HeardPitch;
export {};
