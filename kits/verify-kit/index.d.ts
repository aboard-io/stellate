import type { AudioHost, AudioMetrics } from '../audio-kit/index.d.ts';

export declare function verifyCommandParts(
  parts: any | any[],
  opts?: {
    explore?: Record<string, any>;
    clashes?: { meets?: (a: any, b: any) => boolean; known?: Record<string, string> };
    keyReasons?: { meets?: (a: any, b: any) => boolean; known?: Record<string, string> };
    vouch?: Record<string, any>;
    skipVouch?: boolean;
  }
): {
  ok: boolean;
  states: number;
  whole: boolean;
  broken: any;
  clashes: { twice: Array<{ key: string; pair: string }>; stale: string[] };
  vouch: { ok: boolean; whole: boolean; issues: string[] };
};

export declare function verifyTheme(theme: Record<string, any>): Promise<{
  ok: boolean;
  report: Record<string, any>;
  text: string;
}>;

export declare function verifyAudio(
  host: AudioHost,
  setupFn?: (engine: any) => any,
  opts?: {
    blocks?: number;
    frames?: number;
    minPeak?: number;
    mutateFn?: (engine: any) => any;
    requireChange?: boolean;
  }
): Promise<{
  ok: boolean;
  metrics: AudioMetrics;
  deltaRms: number | null;
  issues: string[];
}>;

export declare function verifyApp(opts?: {
  manifest?: { id?: string; [k: string]: any };
  parts?: any | any[];
  theme?: Record<string, any>;
  audioHost?: AudioHost;
  audioSetup?: (engine: any) => any;
  audioOpts?: Record<string, any>;
}): Promise<{ ok: boolean; id: string; results: Record<string, any> }>;
