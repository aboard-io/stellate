/** Commands return exactly what the host returns, including synchronous results. */
export interface VideoEngine<Result = Promise<unknown>> {
  readonly spec: typeof VIDEO_SPEC;
  readonly modes: typeof VIDEO_MODES;
  call(cmd: string, ...args: unknown[]): Result;
  setMode(mode: string): Result;
  /** Round dimensions to whole pixels. Zero, negative or nonfinite sizes throw RangeError. */
  setSize(width: number, height: number): Result;
  /** Render at a finite time in seconds, starting at zero. */
  renderFrame(time?: number): Result;
  dispose(): void;
}

/** Width and height of a frame in pixels. */
type Dimensions = Readonly<{ width: number; height: number }>;

/** VSE-88 program budget, native build target and frame dimensions in pixels. */
export declare const VIDEO_SPEC: Readonly<{
  chip: 'VSE-88';
  cmakeTarget: 'vse88';
  maxInstructions: number;
  presets: Readonly<Record<'classic' | 'wide', Dimensions>>;
  glitchEffects: number;
  wipes: number;
}>;
/** Built-in mode IDs and labels. Hosts may add their own modes. */
export declare const VIDEO_MODES: ReadonlyArray<Readonly<{ id: string; name: string }>>;
/** Wrap a VSE-88 backend or test double. Throws TypeError if call() is missing. */
export declare function createVideoEngine<Result>(host: {
  call(cmd: string, ...args: unknown[]): Result;
  dispose?(): void;
}): VideoEngine<Result>;
