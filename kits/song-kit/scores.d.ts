/** A score and its attribution. Custom directories supply only filename-derived fields. */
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

/** Filters are combined. Leave a field out to accept every value. */
export interface ScoreFilter {
  /** Node only. Read filenames from this directory instead of the bundled catalogue. */
  dir?: string;
  composer?: string;
  family?: string;
  match?: string;
}

/** Find scores by case-insensitive substring. Match searches id, title and composer. */
export declare function listScores(opts?: ScoreFilter): Promise<ScoreEntry[]>;
/** Group filtered scores under their credited composers. */
export declare function groupScoresByComposer(opts?: ScoreFilter): Promise<Record<string, ScoreEntry[]>>;
/** Read a single score by id or filename. Return null when absent. */
export declare function readScoreSource(id: string, opts?: { dir?: string }): Promise<string | null>;
