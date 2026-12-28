// SPDX-License-Identifier: MIT
// SQLite schema, indexes and summary builder for the converted PDMX score database.
import { DatabaseSync } from 'node:sqlite';
import { ftsFold } from './text.mjs';

export const SCHEMA_VERSION = 1;

/** Open a score database. Creates tables and FTS5 indexes when writable.
 * @param {string} file @param {{ readOnly?: boolean }} [o] */
export function openDb(file, o = {}) {
  const db = new DatabaseSync(file, o.readOnly ? { readOnly: true } : {});
  if (o.readOnly) {
    db.exec('PRAGMA query_only = ON; PRAGMA cache_size = -32000; PRAGMA temp_store = MEMORY;');
    return db;
  }
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -64000;

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scores (
      rowid INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL,
      error TEXT,
      title TEXT NOT NULL DEFAULT '',
      subtitle TEXT NOT NULL DEFAULT '',
      composer_raw TEXT NOT NULL DEFAULT '',
      composer TEXT NOT NULL DEFAULT '',
      composer_fold TEXT NOT NULL DEFAULT '',
      arranger_raw TEXT NOT NULL DEFAULT '',
      arranger TEXT NOT NULL DEFAULT '',
      encoder TEXT NOT NULL DEFAULT '',
      genres TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '',
      key_sig TEXT NOT NULL DEFAULT '',
      key_fold TEXT NOT NULL DEFAULT '',
      metre TEXT NOT NULL DEFAULT '',
      tempo REAL NOT NULL DEFAULT 120,
      bars INTEGER NOT NULL DEFAULT 0,
      seconds REAL NOT NULL DEFAULT 0,
      parts INTEGER NOT NULL DEFAULT 0,
      raw_parts INTEGER NOT NULL DEFAULT 0,
      notes INTEGER NOT NULL DEFAULT 0,
      raw_notes INTEGER NOT NULL DEFAULT 0,
      notes_kept INTEGER NOT NULL DEFAULT 0,
      loss_reason TEXT NOT NULL DEFAULT '',
      instruments TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 0,
      n_ratings INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      licence TEXT NOT NULL DEFAULT '',
      licence_url TEXT NOT NULL DEFAULT '',
      licence_conflict INTEGER NOT NULL DEFAULT 0,
      duplicate_of TEXT,
      tune TEXT NOT NULL DEFAULT '',
      tune_toks TEXT NOT NULL DEFAULT '',
      source_path TEXT NOT NULL DEFAULT '',
      ms INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS score_spl (
      id TEXT PRIMARY KEY,
      spl BLOB NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS scores_fts USING fts5(
      title, subtitle, composer, composer_raw, arranger, genres, tags, instruments, conflict,
      tokenize='unicode61 remove_diacritics 2', prefix='1 2 3'
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS scores_tune_fts USING fts5(
      tune_toks,
      tokenize='ascii'
    );
  `);
  db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('version', String(SCHEMA_VERSION));
  return db;
}

/** Create secondary B-tree indexes for fast filtered queries (< 50 ms). @param {DatabaseSync} db */
export function ensureIndexes(db) {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_scores_browse ON scores(status, licence_conflict, duplicate_of, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_views ON scores(status, licence_conflict, duplicate_of, views DESC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_composer ON scores(composer_fold, status, licence_conflict, duplicate_of, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_key ON scores(key_fold, status, licence_conflict, duplicate_of, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_parts ON scores(parts, status, licence_conflict, duplicate_of, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_dup ON scores(duplicate_of) WHERE duplicate_of IS NOT NULL;
  `);
}

/** Upsert a converted (or failed) score row and update FTS5 indexes.
 * @param {DatabaseSync} db */
export function makeWriter(db) {
  const findRow = db.prepare('SELECT rowid FROM scores WHERE id = ?');
  const delFts = db.prepare('DELETE FROM scores_fts WHERE rowid = ?');
  const delTune = db.prepare('DELETE FROM scores_tune_fts WHERE rowid = ?');
  const delScore = db.prepare('DELETE FROM scores WHERE id = ?');
  const delSpl = db.prepare('DELETE FROM score_spl WHERE id = ?');
  const insScore = db.prepare(`
    INSERT INTO scores (
      id, status, error, title, subtitle, composer_raw, composer, composer_fold,
      arranger_raw, arranger, encoder, genres, tags, key_sig, key_fold, metre,
      tempo, bars, seconds, parts, raw_parts, notes, raw_notes, notes_kept,
      loss_reason, instruments, rating, n_ratings, views, licence, licence_url,
      licence_conflict, duplicate_of, tune, tune_toks, source_path, ms
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?
    )
  `);
  const insSpl = db.prepare('INSERT OR REPLACE INTO score_spl(id, spl) VALUES (?, ?)');
  const insFts = db.prepare('INSERT INTO scores_fts(rowid, title, subtitle, composer, composer_raw, arranger, genres, tags, instruments, conflict) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insTune = db.prepare('INSERT INTO scores_tune_fts(rowid, tune_toks) VALUES (?, ?)');

  return (/** @type {any} */ r) => {
    const old = /** @type {any} */ (findRow.get(r.id));
    if (old) {
      delFts.run(old.rowid);
      delTune.run(old.rowid);
      delScore.run(r.id);
      delSpl.run(r.id);
    }
    const res = insScore.run(
      r.id, r.status, r.error || null, r.title || '', r.subtitle || '',
      r.composerRaw || '', r.composer || '', ftsFold(r.composer || ''),
      r.arrangerRaw || '', r.arranger || '', r.encoder || '',
      r.genres || '', r.tags || '', r.keySig || '', ftsFold(r.keySig || ''),
      r.metre || '', r.tempo || 120, r.bars || 0, r.seconds || 0,
      r.parts || 0, r.rawParts || 0, r.notes || 0, r.rawNotes || 0,
      r.notesKept ? 1 : 0, r.lossReason || '', r.instruments || '',
      r.rating || 0, r.nRatings || 0, r.views || 0,
      r.licence || '', r.licenceUrl || '', r.licenceConflict ? 1 : 0,
      r.duplicateOf || null, r.tune || '', r.tuneToks || '',
      r.sourcePath || '', r.ms || 0
    );
    if (r.status === 'ok') {
      const rowid = Number(res.lastInsertRowid);
      if (r.spl) insSpl.run(r.id, r.spl);
      // Only canonical (non-duplicate) rows are searched by /scores/find.
      if (!r.duplicateOf) {
        insFts.run(
          rowid, ftsFold(r.title), ftsFold(r.subtitle), ftsFold(r.composer),
          ftsFold(r.composerRaw), ftsFold(r.arranger), ftsFold(r.genres),
          ftsFold(r.tags), ftsFold(r.instruments), r.licenceConflict ? 'c1' : 'c0'
        );
        if (r.tuneToks) insTune.run(rowid, r.tuneToks);
      }
    }
  };
}

/** Promote the highest-rated surviving score in any duplicate group whose canonical id is missing/failed.
 * Also indexes promoted rows into FTS5 so they become searchable. @param {DatabaseSync} db */
export function healDuplicates(db) {
  const orphans = /** @type {any[]} */ (db.prepare(`
    SELECT DISTINCT s.duplicate_of AS target
    FROM scores s
    LEFT JOIN scores t ON t.id = s.duplicate_of AND t.status = 'ok'
    WHERE s.status = 'ok' AND s.duplicate_of IS NOT NULL AND t.id IS NULL
  `).all());
  if (!orphans.length) return 0;
  const pick = db.prepare(`
    SELECT rowid, id, title, subtitle, composer, composer_raw, arranger, genres, tags, instruments, licence_conflict, tune_toks
    FROM scores
    WHERE status = 'ok' AND duplicate_of = ?
    ORDER BY licence_conflict ASC, rating DESC, views DESC, rowid ASC
    LIMIT 1
  `);
  const promote = db.prepare('UPDATE scores SET duplicate_of = NULL WHERE id = ?');
  const repoint = db.prepare('UPDATE scores SET duplicate_of = ? WHERE duplicate_of = ? AND id != ?');
  const insFts = db.prepare('INSERT OR REPLACE INTO scores_fts(rowid, title, subtitle, composer, composer_raw, arranger, genres, tags, instruments, conflict) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insTune = db.prepare('INSERT OR REPLACE INTO scores_tune_fts(rowid, tune_toks) VALUES (?, ?)');
  let fixed = 0;
  db.exec('BEGIN');
  try {
    for (const { target } of orphans) {
      const best = /** @type {any} */ (pick.get(target));
      if (!best) continue;
      promote.run(best.id);
      repoint.run(best.id, target, best.id);
      insFts.run(
        best.rowid, ftsFold(best.title), ftsFold(best.subtitle), ftsFold(best.composer),
        ftsFold(best.composer_raw), ftsFold(best.arranger), ftsFold(best.genres),
        ftsFold(best.tags), ftsFold(best.instruments), best.licence_conflict ? 'c1' : 'c0'
      );
      if (best.tune_toks) insTune.run(best.rowid, best.tune_toks);
      ++fixed;
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return fixed;
}

/** Compute the /scores summary (counts, top composers, genres, instruments) and cache in meta.
 * @param {DatabaseSync} db */
export function buildSummary(db) {
  const counts = /** @type {any} */ (db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'ok' THEN 1 ELSE 0 END) AS ok,
      SUM(CASE WHEN status != 'ok' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL THEN 1 ELSE 0 END) AS available,
      SUM(CASE WHEN status = 'ok' AND licence_conflict = 1 THEN 1 ELSE 0 END) AS conflicts,
      SUM(CASE WHEN status = 'ok' AND duplicate_of IS NOT NULL THEN 1 ELSE 0 END) AS duplicates,
      SUM(CASE WHEN status = 'ok' AND notes_kept = 1 THEN 1 ELSE 0 END) AS exact_notes
    FROM scores
  `).get());

  const composers = /** @type {any[]} */ (db.prepare(`
    SELECT composer AS name, COUNT(*) AS count
    FROM scores
    WHERE status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL
      AND composer != '' AND composer NOT IN ('Anonymous', 'Traditional')
    GROUP BY composer
    ORDER BY count DESC, name ASC
    LIMIT 40
  `).all());

  const gMap = new Map(), iMap = new Map();
  const rows = db.prepare(`
    SELECT genres, instruments FROM scores
    WHERE status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL
  `).all();
  for (const r of /** @type {any[]} */ (rows)) {
    if (r.genres) for (const g of String(r.genres).split(',')) {
      const k = g.trim(); if (k) gMap.set(k, (gMap.get(k) || 0) + 1);
    }
    if (r.instruments) for (const x of String(r.instruments).split(',')) {
      const k = x.trim(); if (k) iMap.set(k, (iMap.get(k) || 0) + 1);
    }
  }
  const top = (/** @type {Map<string, number>} */ m, n) =>
    [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n)
      .map(([name, count]) => ({ name, count }));

  const summary = {
    counts: {
      total: Number(counts.total || 0),
      ok: Number(counts.ok || 0),
      failed: Number(counts.failed || 0),
      available: Number(counts.available || 0),
      conflicts: Number(counts.conflicts || 0),
      duplicates: Number(counts.duplicates || 0),
      exactNotes: Number(counts.exact_notes || 0),
    },
    composers: composers.map(c => ({ name: c.name, count: Number(c.count) })),
    genres: top(gMap, 30),
    instruments: top(iMap, 40),
  };
  return summary;
}
