import type { Input, Seconds } from '../shared/units.js';

/** Width and height of a frame in pixels. */
export interface VideoDimensions {
  readonly width: number;
  readonly height: number;
}

/** Built-in VSE-88 mode descriptor. */
export interface VideoModeDescriptor {
  readonly id: string;
  readonly name: string;
}

/** VSE-88 program budget, native build target and frame dimensions in pixels. */
export interface VideoSpec {
  readonly chip: 'VSE-88';
  readonly cmakeTarget: 'vse88';
  readonly maxInstructions: number;
  readonly presets: Readonly<Record<'classic' | 'wide', VideoDimensions>>;
  readonly glitchEffects: number;
  readonly wipes: number;
}

/** Minimal VSE-88 host interface wrapped by createVideoEngine. */
export interface VideoHost<Result> {
  call(cmd: string, ...args: readonly unknown[]): Result;
  dispose?(): void;
}

/** Commands return exactly what the host returns, including synchronous results. */
export interface VideoEngine<Result = Promise<unknown>> {
  readonly spec: VideoSpec;
  readonly modes: readonly VideoModeDescriptor[];
  call(cmd: string, ...args: readonly unknown[]): Result;
  setMode(mode: string): Result;
  /** Round dimensions to whole pixels. Zero, negative or nonfinite sizes throw KitRangeError. */
  setSize(width: number, height: number): Result;
  /** Render at a finite time in seconds, starting at zero. */
  renderFrame(time?: Input<Seconds>): Result;
  dispose(): void;
}

/** VSE-88 program budget, native build target and frame dimensions in pixels (deeply frozen). */
export declare const VIDEO_SPEC: VideoSpec;
/** Built-in mode IDs and labels (deeply frozen). Hosts may add their own modes. */
export declare const VIDEO_MODES: readonly VideoModeDescriptor[];
/** Wrap a VSE-88 backend or test double. Throws KitTypeError if call() is missing. */
export declare function createVideoEngine<Result>(host: VideoHost<Result>): VideoEngine<Result>;
