// zoom-atlas/sql: read-only SQLite or Postgres database Source with foreign-key links.
import type { Source } from './data.js';

/** Database row indexed by column name. */
export type Row = { readonly [column: string]: unknown };
/** Build a read-only Source from a parameterized query function (`?1` placeholders for SQLite, `$1` for Postgres).
 * Foreign keys populate `data.to` (rendered by `zoom-atlas/flow`) and link rows in sheets. `live` sets the poll interval in ms. */
export function fromSQL(ask: (sql: string, values: string[]) => readonly Row[] | Promise<readonly Row[]>,
  o?: { dialect?: 'sqlite' | 'postgres'; name?: string; live?: number }): Source;
