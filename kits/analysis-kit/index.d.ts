/** Mono Float32 PCM, 8000–192000 Hz, at least 256 samples. Returns zero Hz for silence. */
export function pitch(input: Float32Array, sampleRate: number): { hz: number; confidence: number };
/** Independent linear amplitudes, DC to Nyquist inclusive. At least 8 samples, up to 16384 analyzed. */
export function spectrum(input: Float32Array, sampleRate: number): Float32Array;
/** Note boundaries in seconds, MIDI key and deviation in cents. Empty why means usable. */
export function detectNotes(
  input: Float32Array,
  sampleRate: number,
): {
  start: number;
  end: number;
  key: number | null;
  cents: number;
  level: number;
  sustained: boolean;
  why: string;
}[];
