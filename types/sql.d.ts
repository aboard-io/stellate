// zoom-atlas/sql: a database as a source: tables, their rows, and where foreign keys lead. It only reads.
import type { Source } from './data.js';

/** a row, by the names of its columns */
export type Row = { readonly [column: string]: unknown };
/** ask: does a query with its values, `?1` for SQLite and `$1` for Postgres, and gives rows as objects. Give it a connection that can
 * only read. A row's sheet has its foreign keys as links, and what leads to it from other tables. `data.to` has where the keys lead,
 * which `zoom-atlas/flow` draws. live: looks for changes every so many ms */
export function fromSQL(ask: (sql: string, values: string[]) => readonly Row[] | Promise<readonly Row[]>,
  o?: { dialect?: 'sqlite' | 'postgres'; name?: string; live?: number }): Source;
