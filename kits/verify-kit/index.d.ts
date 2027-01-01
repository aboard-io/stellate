import type { AudioEngine, AudioHost, AudioMetrics } from '../audio-kit/index.js';
import type { Broken, Entry, Part, SweepOptions, SweepReport, WalkOptions, clashes } from '../command-kit/index.js';
import type { check } from '../atlas-kit/index.js';

/** Optional key overlap rules and explanations for intentional shortcuts. */
export type VerifyKeyOptions = Parameters<typeof clashes<Entry>>[1];
/** One command part or a list to verify together. */
export type VerifyParts = Part | readonly Part[];

/** Options for verifyCommandParts. */
export interface VerifyCommandOptions {
  /** With `trace` rules here, random walks are checked against them as well where not every state was seen. */
  readonly explore?: WalkOptions;
  /** Random walks from the start: `walks` of them (16 unless given), of `steps` each (100), from `seed` up. */
  readonly fuzz?: WalkOptions & { seed?: number; steps?: number; walks?: number };
  readonly sweep?: SweepOptions;
  readonly clashes?: VerifyKeyOptions;
  readonly keyReasons?: VerifyKeyOptions;
  readonly vouch?: WalkOptions;
  readonly skipVouch?: boolean;
}

/** Result returned by verifyCommandParts. */
export interface CommandVerificationResult {
  readonly ok: boolean;
  readonly states: number;
  readonly whole: boolean;
  readonly broken: Broken | null;
  /** Commands that crash, refuse what they offered or do nothing, and those no example or sample could reach. */
  readonly sweep: Pick<SweepReport, 'defects' | 'unreached'>;
  /** States nothing leads out of. Partial unless whole. */
  readonly deadEnds: number;
  /** Groups of states that lead back to one another. Partial unless whole. */
  readonly cycles: number;
  readonly clashes: ReturnType<typeof clashes>;
  readonly vouch: { readonly ok: boolean; readonly whole: boolean; readonly issues: string[] };
}

/** Check reachable states. For exhaustive coverage require whole as well as ok. */
export declare function verifyCommandParts(
  parts: VerifyParts,
  opts?: VerifyCommandOptions
): CommandVerificationResult;

/** Result returned by verifyTheme. */
export interface ThemeVerificationResult {
  readonly ok: boolean;
  readonly report: Awaited<ReturnType<typeof check>>;
  readonly text: string;
}

/** Check theme shape, readability, distinguishability and target sizes with Zoom Atlas. */
export declare function verifyTheme(theme: Parameters<typeof check>[0]): Promise<ThemeVerificationResult>;

/** Set up or change an audio engine. Verification waits for returned promises. */
export type AudioConfigure = (engine: AudioEngine) => unknown;

/** Render size, minimum signal level and optional comparison settings. */
export interface AudioVerifyOptions {
  /** Number of blocks to render per pass, a positive integer. Defaults to 16. */
  readonly blocks?: number;
  /** Frames per block. Defaults to the host block size. */
  readonly frames?: number;
  /** Minimum linear amplitude on the first pass. Defaults to zero. */
  readonly minPeak?: number;
  /** Change the host before the second pass. */
  readonly mutateFn?: AudioConfigure;
  /** Fail if the two passes are identical. Requires mutateFn. */
  readonly requireChange?: boolean;
}

/** Result returned by verifyAudio. */
export interface AudioVerificationResult {
  readonly ok: boolean;
  readonly metrics: AudioMetrics;
  /** Stereo RMS difference, or null if no comparable second pass was rendered. */
  readonly deltaRms: number | null;
  readonly issues: string[];
}

/** Check offline stereo audio, retaining caller ownership of the host. Invalid options reject. */
export declare function verifyAudio(
  host: AudioHost,
  setupFn?: AudioConfigure,
  opts?: AudioVerifyOptions
): Promise<AudioVerificationResult>;

/** Options for verifyApp. */
export interface AppVerifyOptions {
  readonly manifest?: { readonly id?: string };
  readonly parts?: VerifyParts;
  readonly theme?: Parameters<typeof check>[0];
  readonly audioHost?: AudioHost;
  readonly audioSetup?: AudioConfigure;
  readonly audioOpts?: AudioVerifyOptions;
}

/** Combined report returned by verifyApp. */
export interface AppVerificationResult {
  readonly ok: boolean;
  readonly id: string;
  readonly results: {
    readonly commands?: CommandVerificationResult;
    readonly theme?: ThemeVerificationResult;
    readonly audio?: AudioVerificationResult;
  };
}

/** Run only the supplied checks. The manifest supplies the report ID. */
export declare function verifyApp(opts?: AppVerifyOptions): Promise<AppVerificationResult>;
