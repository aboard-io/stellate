// SPDX-License-Identifier: MIT
// SQLite schema, indexes, musical-identity deduplication and summary builder for the PDMX score database.
import { DatabaseSync } from 'node:sqlite';
import { SHELVES } from './clean-rules.mjs';
import { ftsFold, ftsIndexText, isDistinctiveTune, isSameMusic, parseIntervals } from './text.mjs';

export const SCHEMA_VERSION = 3;

const CLEAN_COLUMNS = /** @type {[string, string][]} */ ([
  ['title_raw', "TEXT NOT NULL DEFAULT ''"],
  ['subtitle_raw', "TEXT NOT NULL DEFAULT ''"],
  ['hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['hide_reason', "TEXT NOT NULL DEFAULT ''"],
  ['parent_work', "TEXT NOT NULL DEFAULT ''"],
  ['parent_title', "TEXT NOT NULL DEFAULT ''"],
  ['movement', 'INTEGER NOT NULL DEFAULT 0'],
  ['sequence', 'INTEGER NOT NULL DEFAULT 0'],
  ['alias', "TEXT NOT NULL DEFAULT ''"],
  ['level', "TEXT NOT NULL DEFAULT ''"],
  ['quality', 'REAL NOT NULL DEFAULT 0'],
  ['work', "TEXT NOT NULL DEFAULT ''"],
  ['work_versions', 'INTEGER NOT NULL DEFAULT 1'],
  ['work_best', 'INTEGER NOT NULL DEFAULT 1'],
  ['work_versions_pub', 'INTEGER NOT NULL DEFAULT 1'],
  ['work_best_pub', 'INTEGER NOT NULL DEFAULT 1'],
  ['shelf', "TEXT NOT NULL DEFAULT 'Unsorted'"],
  ['catalogue', "TEXT NOT NULL DEFAULT ''"],
  ['cat_sort', "TEXT NOT NULL DEFAULT ''"],
  ['living', 'INTEGER NOT NULL DEFAULT 0'],
]);

/** Ensure cleaning columns exist on an existing database (idempotent upgrade). @param {DatabaseSync} db */
export function ensureCleanColumns(db) {
  const existing = new Set(/** @type {any[]} */ (db.prepare('PRAGMA table_info(scores)').all()).map(c => c.name));
  for (const [col, def] of CLEAN_COLUMNS) {
    if (!existing.has(col)) db.exec(`ALTER TABLE scores ADD COLUMN ${col} ${def};`);
  }
  db.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)').run('version', String(SCHEMA_VERSION));
}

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
      title_raw TEXT NOT NULL DEFAULT '',
      subtitle TEXT NOT NULL DEFAULT '',
      subtitle_raw TEXT NOT NULL DEFAULT '',
      composer_raw TEXT NOT NULL DEFAULT '',
      composer TEXT NOT NULL DEFAULT '',
      composer_fold TEXT NOT NULL DEFAULT '',
      arranger_raw TEXT NOT NULL DEFAULT '',
      arranger TEXT NOT NULL DEFAULT '',
      encoder TEXT NOT NULL DEFAULT '',
      genres TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '',
      key_sig TEXT NOT NULL DEFAULT '',
      key_pc INTEGER NOT NULL DEFAULT -1,
      key_mode TEXT NOT NULL DEFAULT '',
      metre TEXT NOT NULL DEFAULT '',
      tempo REAL NOT NULL DEFAULT 120,
      bars INTEGER NOT NULL DEFAULT 0,
      seconds REAL NOT NULL DEFAULT 0,
      parts INTEGER NOT NULL DEFAULT 0,
      raw_parts INTEGER NOT NULL DEFAULT 0,
      notes INTEGER NOT NULL DEFAULT 0,
      raw_notes INTEGER NOT NULL DEFAULT 0,
      matched_notes INTEGER NOT NULL DEFAULT 0,
      notes_kept INTEGER NOT NULL DEFAULT 0,
      loss_reason TEXT NOT NULL DEFAULT '',
      instruments TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 0,
      n_ratings INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      licence TEXT NOT NULL DEFAULT '',
      licence_url TEXT NOT NULL DEFAULT '',
      licence_conflict INTEGER NOT NULL DEFAULT 0,
      csv_group TEXT,
      duplicate_of TEXT,
      tune TEXT NOT NULL DEFAULT '',
      tune_toks TEXT NOT NULL DEFAULT '',
      tune_open TEXT NOT NULL DEFAULT '',
      tune_mid TEXT NOT NULL DEFAULT '',
      source_path TEXT NOT NULL DEFAULT '',
      ms INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0,
      hide_reason TEXT NOT NULL DEFAULT '',
      work TEXT NOT NULL DEFAULT '',
      work_versions INTEGER NOT NULL DEFAULT 1,
      work_best INTEGER NOT NULL DEFAULT 1,
      work_versions_pub INTEGER NOT NULL DEFAULT 1,
      work_best_pub INTEGER NOT NULL DEFAULT 1,
      shelf TEXT NOT NULL DEFAULT 'Unsorted',
      catalogue TEXT NOT NULL DEFAULT '',
      cat_sort TEXT NOT NULL DEFAULT '',
      living INTEGER NOT NULL DEFAULT 0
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
  ensureCleanColumns(db);
  return db;
}

/** Create covering secondary B-tree indexes for all fast filtered/sorted queries (< 30 ms).
 * @param {DatabaseSync} db */
export function ensureIndexes(db) {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_scores_shelf_rating ON scores(shelf, rating DESC, views DESC, rowid)
      WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0;
    CREATE INDEX IF NOT EXISTS idx_scores_parts_rating ON scores(parts, rating DESC, views DESC, rowid)
      WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0;
    CREATE INDEX IF NOT EXISTS idx_scores_parent ON scores(parent_work,sequence);
    CREATE INDEX IF NOT EXISTS idx_scores_quality ON scores(work, quality DESC, rating DESC, views DESC, notes DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_people ON scores(shelf, composer, work, living)
      WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0;
    CREATE INDEX IF NOT EXISTS idx_scores_browse ON scores(status, licence_conflict, duplicate_of, hidden, work_best, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_browse_pub ON scores(status, licence_conflict, duplicate_of, hidden, living, work_best_pub, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_shelf ON scores(status, licence_conflict, duplicate_of, hidden, shelf, work_best, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_shelf_pub ON scores(status, licence_conflict, duplicate_of, hidden, living, shelf, work_best_pub, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_shelf_comp ON scores(status, licence_conflict, duplicate_of, hidden, living, shelf, composer);
    CREATE INDEX IF NOT EXISTS idx_scores_comp_cat ON scores(status, licence_conflict, duplicate_of, hidden, composer_fold, cat_sort ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_comp_cat_pub ON scores(status, licence_conflict, duplicate_of, hidden, living, composer_fold, cat_sort ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_work ON scores(status, licence_conflict, duplicate_of, hidden, work, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_views ON scores(status, licence_conflict, duplicate_of, hidden, views DESC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_title ON scores(status, licence_conflict, duplicate_of, hidden, title COLLATE NOCASE ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_comp_sort ON scores(status, licence_conflict, duplicate_of, hidden, composer COLLATE NOCASE ASC, title COLLATE NOCASE ASC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_bars ON scores(status, licence_conflict, duplicate_of, hidden, bars ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_secs ON scores(status, licence_conflict, duplicate_of, hidden, seconds ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_parts_sort ON scores(status, licence_conflict, duplicate_of, hidden, parts ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_notes_sort ON scores(status, licence_conflict, duplicate_of, hidden, notes ASC, rating DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_composer ON scores(composer_fold, status, licence_conflict, duplicate_of, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_key ON scores(status, licence_conflict, duplicate_of, hidden, key_pc, key_mode, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_key_pc ON scores(status, licence_conflict, duplicate_of, hidden, key_pc, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_parts ON scores(parts, status, licence_conflict, duplicate_of, rating DESC, views DESC, rowid);
    CREATE INDEX IF NOT EXISTS idx_scores_dup ON scores(duplicate_of) WHERE duplicate_of IS NOT NULL;
  `);
}

/** Upsert a converted (or failed) score row into scores & score_spl.
 * FTS5 indexes and duplicate folding are finalised together in resolveDuplicates(db).
 * @param {DatabaseSync} db */
export function makeWriter(db) {
  db.exec('DROP TABLE IF EXISTS score_hits; DROP TABLE IF EXISTS score_people');
  const findRow = db.prepare('SELECT rowid FROM scores WHERE id = ?');
  const delFts = db.prepare('DELETE FROM scores_fts WHERE rowid = ?');
  const delTune = db.prepare('DELETE FROM scores_tune_fts WHERE rowid = ?');
  const delScore = db.prepare('DELETE FROM scores WHERE id = ?');
  const delSpl = db.prepare('DELETE FROM score_spl WHERE id = ?');
  const insScore = db.prepare(`
    INSERT INTO scores (
      id, status, error, title, title_raw, subtitle, subtitle_raw, composer_raw, composer, composer_fold,
      arranger_raw, arranger, encoder, genres, tags, key_sig, key_pc, key_mode, metre,
      tempo, bars, seconds, parts, raw_parts, notes, raw_notes, matched_notes, notes_kept,
      loss_reason, instruments, rating, n_ratings, views, licence, licence_url,
      licence_conflict, csv_group, duplicate_of, tune, tune_toks, tune_open, tune_mid,
      source_path, ms, work, cat_sort, living
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, 1
    )
  `);
  const insSpl = db.prepare('INSERT OR REPLACE INTO score_spl(id, spl) VALUES (?, ?)');

  return (/** @type {any} */ r) => {
    const old = /** @type {any} */ (findRow.get(r.id));
    if (old) {
      delFts.run(old.rowid);
      delTune.run(old.rowid);
      delScore.run(r.id);
      delSpl.run(r.id);
    }
    const title = r.title || '';
    const subtitle = r.subtitle || '';
    const catSort = '1:' + ftsFold(title).replace(/\d+/g, d => d.padStart(6, '0'));
    insScore.run(
      r.id, r.status, r.error || null, title, title, subtitle, subtitle,
      r.composerRaw || '', r.composer || '', ftsFold(r.composer || ''),
      r.arrangerRaw || '', r.arranger || '', r.encoder || '',
      r.genres || '', r.tags || '', r.keySig || '', r.keyPc ?? -1, r.keyMode || '',
      r.metre || '', r.tempo || 120, r.bars || 0, r.seconds || 0,
      r.parts || 0, r.rawParts || 0, r.notes || 0, r.rawNotes || 0,
      r.matchedNotes || 0, r.notesKept ? 1 : 0, r.lossReason || '', r.instruments || '',
      r.rating || 0, r.nRatings || 0, r.views || 0,
      r.licence || '', r.licenceUrl || '', r.licenceConflict ? 1 : 0,
      r.csvGroup || null, null, r.tune || '', r.tuneToks || '',
      r.tuneOpen || '', r.tuneMid || '', r.sourcePath || '', r.ms || 0,
      'id:' + r.id, catSort
    );
    if (r.status === 'ok' && r.spl) insSpl.run(r.id, r.spl);
  };
}

/** Musical-identity deduplication + clean-first canonical election + FTS5 rebuild.
 * @param {DatabaseSync} db */
export function resolveDuplicates(db) {
  db.exec('DROP TABLE IF EXISTS score_hits; DROP TABLE IF EXISTS score_people');
  const rows = /** @type {any[]} */ (db.prepare(`
    SELECT rowid, id, title, subtitle, composer, composer_raw, arranger, genres, tags, instruments,
      metre, bars, raw_notes, matched_notes, notes_kept, loss_reason, rating, views,
      licence_conflict, csv_group, tune_toks, tune_open, tune_mid, hidden, living, work_best, work_best_pub
    FROM scores
    WHERE status = 'ok'
  `).all());

  const groupSizes = new Map();
  for (const r of rows) {
    if (r.csv_group) groupSizes.set(r.csv_group, (groupSizes.get(r.csv_group) || 0) + 1);
  }

  const items = rows.map(r => {
    const openIvs = parseIntervals(r.tune_open);
    const midIvs = parseIntervals(r.tune_mid);
    const loss = r.loss_reason || '';
    const complete = !loss.includes('truncated') && !loss.includes('parts dropped') ? 1 : 0;
    const matchRatio = r.raw_notes > 0 ? r.matched_notes / r.raw_notes : 0;
    const faithful = r.notes_kept || matchRatio >= 0.98 ? 1 : 0;
    return {
      r,
      openIvs,
      midIvs,
      bars: r.bars || 0,
      rawNotes: r.raw_notes || 0,
      metre: r.metre || '',
      titleFold: ftsFold(r.title),
      complete,
      faithful,
      exact: r.notes_kept ? 1 : 0,
      rateTier: Math.round((r.rating || 0) * 4),
      matchRatio,
      smallGroup: r.csv_group && (groupSizes.get(r.csv_group) || 0) <= 40 ? r.csv_group : '',
      dupOf: /** @type {string | null} */ (null),
    };
  });

  items.sort((a, b) =>
    (a.r.licence_conflict - b.r.licence_conflict)
    || (b.complete - a.complete)
    || (b.faithful - a.faithful)
    || (b.rateTier - a.rateTier)
    || (b.exact - a.exact)
    || (b.r.rating - a.r.rating)
    || (b.matchRatio - a.matchRatio)
    || (b.r.views - a.r.views)
    || (b.rawNotes - a.rawNotes)
    || (a.r.rowid - b.r.rowid)
  );

  /** @param {typeof items[0]} it */
  const bucketKeys = it => {
    const keys = /** @type {string[]} */ ([]);
    if (isDistinctiveTune(it.openIvs) && it.openIvs.length >= 8) {
      keys.push('o0:' + it.openIvs.slice(0, 8).join(','));
      if (it.openIvs.length >= 10) keys.push('o2:' + it.openIvs.slice(2, 10).join(','));
    } else if (isDistinctiveTune(it.midIvs) && it.midIvs.length >= 8) {
      keys.push('m:' + it.midIvs.slice(0, 8).join(','));
    }
    if (it.smallGroup) keys.push('g:' + it.smallGroup);
    return keys;
  };

  /** @type {Map<string, (typeof items[0])[]>} */
  const buckets = new Map();
  let folded = 0, unique = 0, uniqueClean = 0;

  for (const it of items) {
    const keys = bucketKeys(it);
    let rep = /** @type {typeof items[0] | null} */ (null);
    const tried = new Set();
    for (const k of keys) {
      const list = buckets.get(k);
      if (!list) continue;
      for (const cand of list) {
        if (tried.has(cand.r.rowid)) continue;
        tried.add(cand.r.rowid);
        if (!it.r.licence_conflict && cand.r.licence_conflict) continue;
        const sameGrp = !!it.r.csv_group && it.r.csv_group === cand.r.csv_group;
        if (isSameMusic(cand, it, sameGrp)) { rep = cand; break; }
      }
      if (rep) break;
    }
    if (rep) {
      it.dupOf = rep.r.id;
      ++folded;
    } else {
      ++unique;
      if (!it.r.licence_conflict) ++uniqueClean;
      for (const k of keys) {
        let list = buckets.get(k);
        if (!list) { list = []; buckets.set(k, list); }
        if (list.length < 120) list.push(it);
      }
    }
  }

  const updDup = db.prepare('UPDATE scores SET duplicate_of = ? WHERE rowid = ?');
  const insFts = db.prepare('INSERT INTO scores_fts(rowid, title, subtitle, composer, composer_raw, arranger, genres, tags, instruments, conflict) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insTune = db.prepare('INSERT INTO scores_tune_fts(rowid, tune_toks) VALUES (?, ?)');

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM scores_fts; DELETE FROM scores_tune_fts;');
    for (const it of items) {
      updDup.run(it.dupOf, it.r.rowid);
      if (!it.dupOf) {
        const r = it.r;
        const flags = [
          r.licence_conflict ? 'c1' : 'c0',
          r.hidden ? 'h1' : 'h0',
          r.living ? 'l1' : 'l0',
          r.work_best ? 'w1' : 'w0',
          r.work_best_pub ? 'p1' : 'p0',
        ].join(' ');
        insFts.run(
          r.rowid,
          ftsIndexText(r.title), ftsIndexText(r.subtitle), ftsIndexText(r.composer),
          ftsIndexText(r.composer_raw), ftsIndexText(r.arranger), ftsIndexText(r.genres),
          ftsIndexText(r.tags), ftsIndexText(r.instruments), flags
        );
        if (r.tune_toks) insTune.run(r.rowid, r.tune_toks);
      }
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return { unique, uniqueClean, folded };
}

/** Compute the /scores summary (counts, shelves, top composers, genres, instruments).
 * @param {DatabaseSync} db @param {{ publicOnly?: boolean }} [o] */
export function buildSummary(db, o = {}) {
  const pub = !!o.publicOnly;
  const pubCond = pub ? ' AND living = 0' : '';
  const workCol = pub ? 'work_best_pub' : 'work_best';

  const counts = /** @type {any} */ (db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'ok'${pubCond} THEN 1 ELSE 0 END) AS ok,
      SUM(CASE WHEN status != 'ok' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL AND hidden = 0${pubCond} THEN 1 ELSE 0 END) AS available,
      SUM(CASE WHEN status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL AND hidden = 0 AND ${workCol} = 1${pubCond} THEN 1 ELSE 0 END) AS works,
      SUM(CASE WHEN status = 'ok' AND duplicate_of IS NULL${pubCond} THEN 1 ELSE 0 END) AS unique_pieces,
      SUM(CASE WHEN status = 'ok' AND licence_conflict = 1${pubCond} THEN 1 ELSE 0 END) AS conflicts,
      SUM(CASE WHEN status = 'ok' AND duplicate_of IS NOT NULL${pubCond} THEN 1 ELSE 0 END) AS duplicates,
      SUM(CASE WHEN status = 'ok' AND hidden = 1${pubCond} THEN 1 ELSE 0 END) AS hidden,
      SUM(CASE WHEN status = 'ok' AND living = 1 THEN 1 ELSE 0 END) AS living,
      SUM(CASE WHEN status = 'ok' AND notes_kept = 1${pubCond} THEN 1 ELSE 0 END) AS exact_notes,
      SUM(CASE WHEN status = 'ok'${pubCond} THEN raw_notes ELSE 0 END) AS total_raw_notes,
      SUM(CASE WHEN status = 'ok'${pubCond} THEN matched_notes ELSE 0 END) AS total_matched_notes
    FROM scores
  `).get());

  const compCount = /** @type {any} */ (db.prepare(`
    SELECT COUNT(DISTINCT composer) AS c
    FROM scores
    WHERE status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL AND hidden = 0${pubCond}
      AND composer != '' AND composer NOT IN ('Anonymous', 'Traditional')
  `).get()).c;

  const shelfRows = /** @type {any[]} */ (db.prepare(`
    SELECT shelf AS name, COUNT(*) AS count, COUNT(DISTINCT CASE WHEN work='' THEN id ELSE work END) AS works
    FROM scores
    WHERE status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL AND hidden = 0${pubCond}
    GROUP BY shelf
  `).all());
  const shelfMap = new Map(shelfRows.map(r => [r.name, { count: Number(r.count || 0), works: Number(r.works || 0) }]));
  const shelves = SHELVES.map(name => ({
    name,
    count: shelfMap.get(name)?.count || 0,
    works: shelfMap.get(name)?.works || 0,
  }));

  const composers = /** @type {any[]} */ (db.prepare(`
    SELECT composer AS name, COUNT(*) AS count
    FROM scores
    WHERE status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL AND hidden = 0${pubCond}
      AND composer != '' AND composer NOT IN ('Anonymous', 'Traditional')
    GROUP BY composer
    ORDER BY count DESC, name ASC
    LIMIT 40
  `).all());

  const gMap = new Map(), iMap = new Map();
  const rows = db.prepare(`
    SELECT genres, instruments FROM scores
    WHERE status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL AND hidden = 0${pubCond}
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

  return {
    counts: {
      total: Number(pub ? counts.ok || 0 : counts.total || 0),
      ok: Number(counts.ok || 0),
      failed: Number(counts.failed || 0),
      available: Number(counts.available || 0),
      works: Number(counts.works || 0),
      uniquePieces: Number(counts.unique_pieces || 0),
      conflicts: Number(counts.conflicts || 0),
      duplicates: Number(counts.duplicates || 0),
      hidden: Number(counts.hidden || 0),
      living: pub ? 0 : Number(counts.living || 0),
      composers: Number(compCount || 0),
      exactNotes: Number(counts.exact_notes || 0),
      rawNotes: Number(counts.total_raw_notes || 0),
      matchedNotes: Number(counts.total_matched_notes || 0),
    },
    shelves,
    composers: composers.map(c => ({ name: c.name, count: Number(c.count) })),
    genres: top(gMap, 30),
    instruments: top(iMap, 40),
  };
}
