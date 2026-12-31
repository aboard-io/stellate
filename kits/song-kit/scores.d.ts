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
  instruments?: string;
  level?: string;
  tags?: string;
}

/** Filters are combined. Leave a field out to accept every value. */
export interface ScoreFilter {
  /** Node only. Read filenames from this directory instead of the bundled catalogue. */
  readonly dir?: string;
  readonly composer?: string;
  readonly family?: string;
  readonly instrument?: string;
  readonly level?: string;
  readonly tag?: string;
  readonly match?: string;
}

/** Find scores by case-insensitive substring (returns fresh copies). Match searches id, title, composer, instruments, and tags. */
export declare function listScores(opts?: ScoreFilter): Promise<ScoreEntry[]>;
/** Group filtered scores under their credited composers (returns a fresh map). */
export declare function groupScoresByComposer(opts?: ScoreFilter): Promise<Record<string, ScoreEntry[]>>;
/** Read a single score by id or filename. Return null when absent. */
export declare function readScoreSource(id: string, opts?: { readonly dir?: string }): Promise<string | null>;
