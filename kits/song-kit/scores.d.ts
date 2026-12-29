export interface ScoreEntry {
  id: string;
  file: string;
  path: string;
  title: string;
  composer: string;
  year?: string;
  family?: string;
  key?: string;
  meter?: string;
  bpm?: number;
  bars?: number;
  tracks?: number;
  length?: string;
  about?: string;
  licence?: string;
  credit?: string;
  source?: string;
}

export declare function listScores(opts?: {
  dir?: string;
  composer?: string;
  family?: string;
  match?: string;
}): Promise<ScoreEntry[]>;
export declare function groupScoresByComposer(opts?: {
  dir?: string;
  composer?: string;
  family?: string;
  match?: string;
}): Promise<Record<string, ScoreEntry[]>>;
export declare function readScoreSource(id: string, opts?: { dir?: string }): Promise<string | null>;
