import type { AudioEngine, AudioHost, AudioMetrics } from '../audio-kit/index.js';
import type { Broken, Entry, Part, WalkOptions, clashes } from '../command-kit/index.js';
import type { check } from '../atlas-kit/index.js';

/** Optional key overlap rules and explanations for intentional shortcuts. */
type KeyOptions = Parameters<typeof clashes<Entry>>[1];
/** One command part or a list to verify together. */
type Parts = Part | readonly Part[];

/** Check reachable states. For exhaustive coverage require whole as well as ok. */
export declare function verifyCommandParts(
  parts: Parts,
  opts?: {
    explore?: WalkOptions;
    clashes?: KeyOptions;
    keyReasons?: KeyOptions;
    vouch?: WalkOptions;
    skipVouch?: boolean;
  }
): {
  ok: boolean;
  states: number;
  whole: boolean;
  broken: Broken | null;
  clashes: ReturnType<typeof clashes>;
  vouch: { ok: boolean; whole: boolean; issues: string[] };
};

/** Check theme shape, readability, distinguishability and target sizes with Zoom Atlas. */
export declare function verifyTheme(theme: Parameters<typeof check>[0]): Promise<{
  ok: boolean;
  report: Awaited<ReturnType<typeof check>>;
  text: string;
}>;

/** Set up or change an audio engine. Verification waits for returned promises. */
type Configure = (engine: AudioEngine) => unknown;
/** Render size, minimum signal level and optional comparison settings. */
interface AudioOptions {
  /** Number of blocks to render per pass, a positive integer. Defaults to 16. */
  blocks?: number;
  /** Frames per block. Defaults to the host block size. */
  frames?: number;
  /** Minimum linear amplitude on the first pass. Defaults to zero. */
  minPeak?: number;
  /** Change the host before the second pass. */
  mutateFn?: Configure;
  /** Fail if the two passes are identical. Requires mutateFn. */
  requireChange?: boolean;
}

/** Check offline stereo audio, retaining caller ownership of the host. Invalid options reject. */
export declare function verifyAudio(host: AudioHost, setupFn?: Configure, opts?: AudioOptions): Promise<{
  ok: boolean;
  metrics: AudioMetrics;
  /** Stereo RMS difference, or null if no comparable second pass was rendered. */
  deltaRms: number | null;
  issues: string[];
}>;

/** Run only the supplied checks. The manifest supplies the report ID. */
export declare function verifyApp(opts?: {
  manifest?: { id?: string };
  parts?: Parts;
  theme?: Parameters<typeof check>[0];
  audioHost?: AudioHost;
  audioSetup?: Configure;
  audioOpts?: AudioOptions;
}): Promise<{
  ok: boolean;
  id: string;
  results: {
    commands?: ReturnType<typeof verifyCommandParts>;
    theme?: Awaited<ReturnType<typeof verifyTheme>>;
    audio?: Awaited<ReturnType<typeof verifyAudio>>;
  };
}>;
