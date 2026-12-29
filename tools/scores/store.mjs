// SPDX-License-Identifier: MIT
// Read-only HTTP API for the converted PDMX score library (tools/feedback/serve.mjs).
// Active only when STELLATE_SCORES (or options.db) names a SQLite database; without it, does nothing.
// Set STELLATE_SCORES_PUBLIC=1 to hide all ineligible (living=1) scores from summary, search and open.
// Queries execute on a read-only worker thread so SQLite and gzip never block the HTTP event loop.
//   GET /scores                       counts, shelves, biggest composers, genres, instruments
//   GET /scores/composers?shelf=&q=&from=
//   GET /scores/find?q=&composer=&shelf=&work=&group=&all=&key=&parts=&with=&tune=&sort=&from=&cursor=&conflict=
//   GET /scores/ID.spl                the score's SPL text (gzipped when accepted with q > 0)
import { Worker } from 'node:worker_threads';
import { familiarSong } from './songs.mjs';
import { SHELVES, SONGS } from './clean-rules.mjs';
import { buildSummary, openDb } from './db.mjs';
import { cleanText, ftsFold, parseKeyQuery, parseTuneQuery, umlautVariants } from './text.mjs';

const PAGE = 30;
const COMP_PAGE = 50;
const MAX_FROM = 10000;
const MAX_Q = 120;
const MAX_FIELD = 80;
const MAX_WORK = 140;
const MAX_CURSOR = 1024;
const ID_SPL = /^\/scores\/([A-Za-z0-9_-]{1,80})\.spl$/;
const QUERY_WORKER = new URL('./query-worker.mjs', import.meta.url);
const SHELF_BY_FOLD = new Map(SHELVES.map(s => [ftsFold(s), s]));
const HEAD = {
  'Cache-Control': 'public, max-age=60',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

/** Safe FTS5 prefix terms from user text (words in any order, accents/case ignored, German umlaut aliases).
 * Never passes raw user syntax to FTS5. @param {string} raw @param {number} [maxTerms] */
function ftsTerms(raw, maxTerms = 8) {
  const rawWords = cleanText(raw).normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, maxTerms);
  const out = /** @type {string[]} */ ([]);
  for (const rw of rawWords) {
    const vars = umlautVariants(rw);
    if (!vars.length) continue;
    if (/^\d+$/.test(rw)) { out.push('"' + rw + '"'); continue; }
    out.push(vars.length === 1 ? '"' + vars[0] + '"*' : '(' + vars.map(w => '"' + w + '"*').join(' OR ') + ')');
  }
  return out;
}

/** Parse Accept-Encoding weights per RFC 9110: returns true only when gzip is accepted with q > 0.
 * @param {string | undefined} header */
export function acceptsGzip(header) {
  if (!header) return false;
  let gzQ = /** @type {number | null} */ (null);
  let starQ = /** @type {number | null} */ (null);
  for (const part of String(header).split(',')) {
    const segs = part.trim().split(';');
    const coding = (segs[0] || '').trim().toLowerCase();
    if (!coding) continue;
    let q = 1;
    for (let i = 1; i < segs.length; ++i) {
      const m = /^\s*q\s*=\s*([0-9.]+)\s*$/i.exec(segs[i]);
      if (m) {
        const v = Number(m[1]);
        q = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
      }
    }
    if (coding === 'gzip' || coding === 'x-gzip') gzQ = gzQ === null ? q : Math.max(gzQ, q);
    else if (coding === '*') starQ = starQ === null ? q : Math.max(starQ, q);
  }
  if (gzQ !== null) return gzQ > 0;
  if (starQ !== null) return starQ > 0;
  return false;
}

/** Parse a parts filter: "1", "4", "2-4", "4+". @param {string} raw */
function parseParts(raw) {
  const s = cleanText(raw);
  if (!s) return null;
  const exact = /^(\d{1,2})$/.exec(s);
  if (exact) { const n = Math.max(1, Math.min(16, Number(exact[1]))); return { min: n, max: n }; }
  const plus = /^(\d{1,2})\+$/.exec(s);
  if (plus) return { min: Math.max(1, Math.min(16, Number(plus[1]))), max: 16 };
  const range = /^(\d{1,2})\s*[-–]\s*(\d{1,2})$/.exec(s);
  if (range) {
    const a = Math.max(1, Math.min(16, Number(range[1])));
    const b = Math.max(1, Math.min(16, Number(range[2])));
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  return null;
}

/** Build the plain-text credit note for a score. @param {any} row */
export function creditOf(row) {
  const parts = [];
  const head = [row.title, row.composer].filter(Boolean).join(' — ');
  if (head) parts.push(head);
  if (row.composer_raw && row.composer_raw !== row.composer && row.composer_raw !== row.arranger)
    parts.push('Credited as ' + row.composer_raw);
  if (row.arranger) parts.push('Arranged by ' + row.arranger);
  if (row.encoder) parts.push('Score by ' + row.encoder);
  const lic = [row.licence, row.licence_url].filter(Boolean).join(' ');
  parts.push('PDMX' + (lic ? ' (' + lic + ')' : ''));
  return parts.join('. ') + '.';
}

/** Whitelist of indexed sort orders + keyset cursor column descriptors. */
const SORT_SPEC = /** @type {Record<string, { sql: string, cols: [string, string, string, 'num'|'str'][] }>} */ ({
  rating: {
    sql: 's.rating DESC, s.views DESC, s.rowid ASC',
    cols: [['s.rating', '<', 'rating', 'num'], ['s.views', '<', 'views', 'num']],
  },
  views: {
    sql: 's.views DESC, s.rating DESC, s.rowid ASC',
    cols: [['s.views', '<', 'views', 'num'], ['s.rating', '<', 'rating', 'num']],
  },
  title: {
    sql: 's.title COLLATE NOCASE ASC, s.rating DESC, s.rowid ASC',
    cols: [['s.title COLLATE NOCASE', '>', 'title', 'str'], ['s.rating', '<', 'rating', 'num']],
  },
  composer: {
    sql: 's.composer COLLATE NOCASE ASC, s.title COLLATE NOCASE ASC, s.rowid ASC',
    cols: [['s.composer COLLATE NOCASE', '>', 'composer', 'str'], ['s.title COLLATE NOCASE', '>', 'title', 'str']],
  },
  catalogue: {
    sql: 's.cat_sort ASC, s.rating DESC, s.rowid ASC',
    cols: [['s.cat_sort', '>', 'cat_sort', 'str'], ['s.rating', '<', 'rating', 'num']],
  },
  bars: {
    sql: 's.bars ASC, s.rating DESC, s.rowid ASC',
    cols: [['s.bars', '>', 'bars', 'num'], ['s.rating', '<', 'rating', 'num']],
  },
  length: {
    sql: 's.seconds ASC, s.rating DESC, s.rowid ASC',
    cols: [['s.seconds', '>', 'seconds', 'num'], ['s.rating', '<', 'rating', 'num']],
  },
  parts: {
    sql: 's.parts ASC, s.rating DESC, s.rowid ASC',
    cols: [['s.parts', '>', 'parts', 'num'], ['s.rating', '<', 'rating', 'num']],
  },
  notes: {
    sql: 's.notes ASC, s.rating DESC, s.rowid ASC',
    cols: [['s.notes', '>', 'notes', 'num'], ['s.rating', '<', 'rating', 'num']],
  },
});

/** Encode a keyset cursor token for the last row of a page. @param {string} sortKey @param {any} row */
function encodeCursor(sortKey, row) {
  if (!row) return null;
  if (sortKey === 'rank') {
    const payload = { s: 'rank', v: [Number(row._rank || 0), Number(row.rating || 0), Number(row.views || 0), Number(row._rowid)] };
    return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  }
  const spec = SORT_SPEC[sortKey];
  if (!spec) return null;
  const v = spec.cols.map(([, , field, kind]) => kind === 'str' ? String(row[field] ?? '') : Number(row[field] ?? 0));
  v.push(Number(row._rowid));
  return Buffer.from(JSON.stringify({ s: sortKey, v }), 'utf8').toString('base64url');
}

/** Decode and strictly validate a keyset cursor token against the active sort.
 * @param {string} raw @param {string} expectedSort */
function decodeCursor(raw, expectedSort) {
  if (!raw || raw.length > MAX_CURSOR || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const obj = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!obj || obj.s !== expectedSort || !Array.isArray(obj.v)) return null;
    if (expectedSort === 'rank') {
      if (obj.v.length !== 4 || !obj.v.every((/** @type {any} */ x) => typeof x === 'number' && Number.isFinite(x))) return null;
      return obj.v;
    }
    const spec = SORT_SPEC[expectedSort];
    if (!spec || obj.v.length !== spec.cols.length + 1) return null;
    for (let i = 0; i < spec.cols.length; ++i) {
      const kind = spec.cols[i][3], val = obj.v[i];
      if (kind === 'num' && (typeof val !== 'number' || !Number.isFinite(val))) return null;
      if (kind === 'str' && (typeof val !== 'string' || val.length > 200)) return null;
    }
    const rowid = obj.v[spec.cols.length];
    if (typeof rowid !== 'number' || !Number.isInteger(rowid) || rowid < 0) return null;
    return obj.v;
  } catch {
    return null;
  }
}

/** Build a B-tree-friendly keyset WHERE predicate and bound params for a sort tuple.
 * @param {string} sortKey @param {(string | number)[]} vals */
function keysetClause(sortKey, vals) {
  if (sortKey === 'rank') {
    const [rk, rt, vw, id] = vals;
    return {
      sql: '(f.rank >= ? AND (f.rank > ? OR (f.rank = ? AND (s.rating < ? OR (s.rating = ? AND (s.views < ? OR (s.views = ? AND s.rowid > ?)))))))',
      args: [rk, rk, rk, rt, rt, vw, vw, id],
    };
  }
  const spec = SORT_SPEC[sortKey];
  const [[c0, op0], [c1, op1]] = spec.cols;
  const bound0 = op0 === '>' ? '>=' : '<=';
  const [v0, v1, id] = vals;
  return {
    sql: `(${c0} ${bound0} ? AND (${c0} ${op0} ? OR (${c0} = ? AND (${c1} ${op1} ? OR (${c1} = ? AND s.rowid > ?)))))`,
    args: [v0, v0, v0, v1, v1, id],
  };
}

/** Open a read-only score store backed by a SQLite database file.
 * @param {string} dbFile @param {{ publicOnly?: boolean }} [o] */
export function openScores(dbFile, o = {}) {
  const db = openDb(dbFile, { readOnly: true });
  const publicOnly = !!o.publicOnly;
  db.function('song_rank', { deterministic: true }, (shelf, title, subtitle) => {
    const song = familiarSong(title, subtitle, true);
    return song?.shelf === shelf ? song.rank : null;
  });
  const compact = !!db.prepare("SELECT 1 FROM sqlite_master WHERE name='score_hits'").get();
  const current = !!db.prepare("SELECT 1 FROM meta WHERE key='works3'").get();
  if (publicOnly && !current) {
    db.close();
    throw new Error('Rebuild the public score index with tools/scores/clean.mjs');
  }
  let cachedSummary = /** @type {any} */ (null);
  /** @type {Map<string, { name: string, count: number, works: number }[]>} */
  const shelfCompCache = new Map();

  const summary = () => {
    if (cachedSummary) return cachedSummary;
    const key = publicOnly ? 'summary_pub' : 'summary';
    const row = /** @type {any} */ (db.prepare('SELECT value FROM meta WHERE key = ?').get(key));
    cachedSummary = row ? JSON.parse(row.value) : buildSummary(db, { publicOnly });
    return cachedSummary;
  };

  /** List composers within a shelf (or across all shelves), respecting publicOnly and hidden rules.
   * @param {{ shelf?: string, q?: string, from?: string | number }} [params] */
  function composers(params = {}) {
    const shelfRaw = cleanText(params.shelf).slice(0, 40);
    const qFold = ftsFold(cleanText(params.q).slice(0, MAX_FIELD));
    const fromRaw = Math.max(0, Math.floor(Number(params.from) || 0));
    let shelf = '';
    if (shelfRaw) {
      shelf = SHELF_BY_FOLD.get(ftsFold(shelfRaw)) || '';
      if (!shelf) return { shelf: shelfRaw, from: fromRaw, page: COMP_PAGE, more: false, items: [] };
    }
    const cacheKey = (publicOnly ? 'p:' : 'a:') + shelf;
    let all = shelfCompCache.get(cacheKey);
    if (!all) {
      const where = ["status = 'ok'", 'licence_conflict = 0', 'duplicate_of IS NULL', 'hidden = 0', "composer != ''", "composer NOT IN ('Anonymous', 'Traditional', 'Unknown composer')"];
      const args = /** @type {(string | number)[]} */ ([]);
      if (publicOnly) where.push('living = 0');
      if (shelf) { where.push('shelf = ?'); args.push(shelf); }

      const rows = compact ? db.prepare(`
        SELECT name, count, works FROM score_people WHERE shelf=? AND public=?
        ORDER BY count DESC, name COLLATE NOCASE
      `).all(shelf, Number(publicOnly)) : db.prepare(`
        SELECT composer AS name, COUNT(*) AS count, COUNT(DISTINCT CASE WHEN work='' THEN rowid ELSE work END) AS works
        FROM scores
        WHERE ${where.join(' AND ')}
        GROUP BY composer
        ORDER BY count DESC, composer COLLATE NOCASE ASC
      `).all(...args);
      all = rows.map(r => ({ name: r.name, count: Number(r.count), works: Number(r.works || r.count) }));
      shelfCompCache.set(cacheKey, all);
    }
    const filtered = qFold ? all.filter(c => ftsFold(c.name).includes(qFold)) : all;
    const slice = filtered.slice(fromRaw, fromRaw + COMP_PAGE);
    return {
      shelf: shelf || null,
      from: fromRaw,
      page: COMP_PAGE,
      more: fromRaw + COMP_PAGE < filtered.length,
      items: slice,
    };
  }

  /** Search the library with strictly bound parameters.
   * @param {Record<string, string | number | boolean | undefined>} params */
  function find(params = {}) {
    const qRaw = cleanText(params.q).slice(0, MAX_Q);
    const compRaw = cleanText(params.composer).slice(0, MAX_FIELD);
    const shelfRaw = cleanText(params.shelf).slice(0, 40);
    const workRaw = cleanText(params.work).slice(0, MAX_WORK);
    const keyRaw = cleanText(params.key).slice(0, 30);
    const partsRaw = cleanText(params.parts).slice(0, 16);
    const withRaw = cleanText(params.with).slice(0, MAX_FIELD);
    const tuneRaw = cleanText(params.tune).slice(0, 100);
    const sortRaw = cleanText(params.sort).toLowerCase().slice(0, 20);
    const cursorRaw = cleanText(params.cursor).slice(0, MAX_CURSOR);
    const fromRaw = Math.max(0, Math.floor(Number(params.from) || 0));
    const conflict = params.conflict === 1 || params.conflict === '1' || params.conflict === true;
    const all = params.all === 1 || params.all === '1' || params.all === true;
    const empty = (fromVal = fromRaw) => ({ from: fromVal, page: PAGE, more: false, next: null, items: [] });

    if (!cursorRaw && fromRaw > MAX_FROM) return empty(fromRaw);

    let shelf = '';
    if (shelfRaw) {
      shelf = SHELF_BY_FOLD.get(ftsFold(shelfRaw)) || '';
      if (!shelf) return empty();
    }

    const qTerms = ftsTerms(qRaw, 8);
    const cTerms = ftsTerms(compRaw, 6);
    const wWords = ftsFold(withRaw).split(/\s+/).filter(Boolean).slice(0, 6);
    const wTerms = wWords.map(w => '"' + w + '"*');

    const tuneParsed = tuneRaw ? parseTuneQuery(tuneRaw) : null;
    if (tuneRaw && !tuneParsed) return empty();
    const keyParsed = keyRaw ? parseKeyQuery(keyRaw) : null;
    if (keyRaw && !keyParsed) return empty();
    const partsParsed = partsRaw ? parseParts(partsRaw) : null;
    if (partsRaw && !partsParsed) return empty();

    const groupWorks = !workRaw && !all;
    const filtered = groupWorks && !!(keyParsed || partsParsed || wWords.length ||
      tuneParsed || shelf || qTerms.length || cTerms.length || conflict);
    const workBestCol = publicOnly ? 's.work_best_pub' : 's.work_best';
    const workVerCol = publicOnly ? 's.work_versions_pub' : 's.work_versions';

    const rankText = qTerms.length && !/^(?:.{1,2}|the|and|for)$/i.test(qRaw);
    const featured = groupWorks && Object.hasOwn(SONGS, shelf) && !sortRaw && !conflict
      && !qRaw && !compRaw && !keyRaw && !partsRaw && !withRaw && !tuneRaw;
    const activeSort = Object.hasOwn(SORT_SPEC, sortRaw) ? sortRaw
      : featured || (rankText && !workRaw) ? 'rank' : 'rating';
    const cursorVals = cursorRaw ? decodeCursor(cursorRaw, activeSort) : null;
    if (cursorRaw && !cursorVals) return empty(0);

    // Exact composer lookup fast-path (e.g. clicking a composer in a shelf with sort=catalogue)
    const compFold = ftsFold(compRaw);
    const exactComp = !!compFold && !!db.prepare(
      'SELECT 1 FROM scores WHERE composer_fold=? LIMIT 1').get(compFold);

    const cols = `
      s.rowid AS _rowid, s.id, s.title, s.alias, s.level, s.subtitle, s.composer, s.composer_raw, s.arranger, s.encoder,
      s.genres, s.tags, s.key_sig, s.metre, s.tempo, s.bars, s.seconds,
      s.parts, s.notes, s.instruments, s.rating, s.views,
      s.licence, s.licence_url, s.licence_conflict, s.tune,
      ${current ? 's.movement,' : ''}
      s.shelf, s.work, ${workVerCol} AS _versions, s.catalogue, s.cat_sort, s.living, s.hidden, s.hide_reason
    `;
    const TEXT_COLS = '{title subtitle composer composer_raw arranger genres tags}';

    /** Build FTS5 flag filter terms matching our SQL WHERE predicates. */
    const flagTerms = () => {
      const f = /** @type {string[]} */ ([]);
      if (!conflict) f.push('c0');
      if (!all) f.push('h0');
      if (publicOnly) f.push('l0');
      return f;
    };

    /** Run a query with optional FTS scope (text-only vs all columns including instruments).
     * @param {boolean} includeInstInQ */
    const runQuery = (includeInstInQ) => {
      const ftsParts = /** @type {string[]} */ ([]);
      if (qTerms.length) {
        ftsParts.push(includeInstInQ ? qTerms.join(' AND ') : TEXT_COLS + ':(' + qTerms.join(' AND ') + ')');
      }
      if (cTerms.length && !exactComp) ftsParts.push('{composer composer_raw}:(' + cTerms.join(' AND ') + ')');
      // Piano is on most scores. Walking the rating index stops after
      // a page, instead of enumerating over 100,000 FTS hits.
      const broad = !ftsParts.length && !tuneParsed &&
        wWords.length === 1 && 'piano'.startsWith(wWords[0]);
      if (!broad && wTerms.length) ftsParts.push('instruments:(' + wTerms.join(' AND ') + ')');

      const flags = flagTerms();
      const joins = /** @type {string[]} */ ([]);
      const where = ["s.status = 'ok'", 's.duplicate_of IS NULL'];
      const args = /** @type {(string | number)[]} */ ([]);

      if (!conflict) where.push('s.licence_conflict = 0');
      if (!all) where.push('s.hidden = 0');
      if (publicOnly) where.push('s.living = 0');
      if (shelf) { where.push('s.shelf = ?'); args.push(shelf); }
      if (workRaw) { where.push('s.work = ?'); args.push(workRaw); }
      if (groupWorks && !filtered) where.push(`${workBestCol} = 1`);
      if (exactComp) { where.push('s.composer_fold = ?'); args.push(compFold); }

      if (ftsParts.length) {
        const matchExpr = [...ftsParts, ...(flags.length ? ['conflict:(' + flags.join(' AND ') + ')'] : [])].join(' AND ');
        joins.push('JOIN scores_fts f ON f.rowid = s.rowid');
        where.push('scores_fts MATCH ?');
        args.push(matchExpr);
      }
      if (broad) {
        where.push("(' ' || replace(s.instruments, ',', ' ')) LIKE ?");
        args.push('% ' + wWords[0] + '%');
      }
      if (tuneParsed) {
        joins.push('JOIN scores_tune_fts tf ON tf.rowid = s.rowid');
        where.push('scores_tune_fts MATCH ?');
        args.push('"' + tuneParsed.tokens + '"');
      }
      if (keyParsed) {
        if (keyParsed.pc >= 0) { where.push('s.key_pc = ?'); args.push(keyParsed.pc); }
        if (keyParsed.mode) { where.push('s.key_mode = ?'); args.push(keyParsed.mode); }
      }
      if (partsParsed) {
        if (partsParsed.min === partsParsed.max) { where.push('s.parts = ?'); args.push(partsParsed.min); }
        else { where.push('s.parts >= ? AND s.parts <= ?'); args.push(partsParsed.min, partsParsed.max); }
      }
      const ranked = activeSort === 'rank';
      const order = ranked ? 'f.rank, s.rating DESC, s.views DESC, s.rowid' : SORT_SPEC[activeSort].sql;
      const quality = 's.quality DESC, s.rating DESC, s.views DESC, s.notes DESC, s.rowid';
      const ks = cursorVals ? keysetClause(activeSort, cursorVals) : null;
      let sql;
      if (compact && filtered && joins.length === 1 && !exactComp &&
          !conflict && (ranked || activeSort === 'rating')) {
        // SQLite takes bare columns from the row providing the unique
        // minimum position. Count only the rows that actually matched.
        const source = tuneParsed ? 'scores_tune_fts' : 'scores_fts';
        const filters = where.filter(w => /MATCH|s\.(?:shelf|parts|key_|living)/.test(w))
          .join(' AND ').replaceAll('s.', 'h.');
        // Rank matching title runs before incidental text hits. The stored
        // order keeps equal titles together across keyset page boundaries.
        let rank = ranked ? 'f.rank AS rank' : '0 AS rank';
        let matches = 'matched';
        if (current && ranked) {
          args.unshift(ftsFold(qRaw), ftsFold(qRaw));
          // Use the best text hit for the entire title, including alias hits.
          rank = `CASE WHEN h.title = ? THEN 0 WHEN instr(h.title, ?) > 0 THEN 1 ELSE 2 END AS tier,
            min(f.rank) OVER (PARTITION BY h.title) AS relevance, h.title_order`;
          matches = `(SELECT *, row_number() OVER (ORDER BY tier,
            CASE WHEN tier=2 THEN relevance END, title_order, rid) AS rank FROM matched)`;
        }
        const after = ks ? 'WHERE ' + ks.sql.replaceAll('s.rowid', 'f.rid').replaceAll('s.', 'f.') : '';
        if (ks) args.push(...ks.args);
        sql = `
          WITH matched AS (
            SELECT h.rid, h.rating, h.views, count(*) AS n, min(h.pos), ${rank}
            FROM ${source} f CROSS JOIN score_hits h ON h.rid=f.rowid
            WHERE h.visible=1 AND ${filters} GROUP BY h.leader
          ), page AS (
            SELECT * FROM ${matches} f ${after}
            ORDER BY rank, rating DESC, views DESC, rid
            LIMIT ? OFFSET ?
          )
          SELECT p.rank AS _rank, ${cols.replace(workVerCol, 'p.n')}
          FROM page p JOIN scores s ON s.rowid=p.rid
          ORDER BY p.rank, s.rating DESC, s.views DESC, s.rowid`;
        return db.prepare(sql).all(...args, PAGE + 1, ks ? 0 : fromRaw);
      }
      if (filtered && (joins.length || featured)) {
        // Filter before choosing a representative. Apply the cursor outside
        // the partition so a runner-up never reappears on the next page.
        // Give just one work per familiar song a place at the front. Rank
        // before paging so alternate settings cannot claim it on page two.
        const rank = featured ? 'song_rank(s.shelf, s.title, s.subtitle)' : ranked ? 'f.rank' : '0';
        const works = featured ? `(
          SELECT rid, n, CASE WHEN row_number() OVER
            (PARTITION BY rank ORDER BY rating DESC, views DESC, rid) = 1
            THEN coalesce(rank, 1000) ELSE 1000 END AS rank
          FROM candidates WHERE pos=1
        )` : '(SELECT * FROM candidates WHERE pos=1)';
        sql = `
          WITH candidates AS (
            SELECT s.rowid AS rid, s.rating, s.views, ${rank} AS rank,
              count(*) OVER work AS n, row_number() OVER (work ORDER BY ${quality}) AS pos
            FROM scores s ${joins.join(' ')}
            WHERE ${where.join(' AND ')}
            WINDOW work AS (PARTITION BY CASE WHEN s.work='' THEN s.rowid ELSE s.work END)
          )
          SELECT f.rank AS _rank, ${cols.replace(workVerCol, 'f.n')}
          FROM ${works} f JOIN scores s ON s.rowid=f.rid
          ${ks ? 'WHERE ' + ks.sql : ''}
          ORDER BY ${order}`;
      } else {
        // For broad shelves and key/part filters walk the requested sort
        // index. Only multi-version works need a sibling lookup.
        let fields = cols;
        let index = '';
        if (compact && filtered && activeSort === 'rating' && !conflict && !exactComp) {
          if (shelf) index = 'INDEXED BY idx_scores_shelf_rating';
          else if (partsParsed && partsParsed.min === partsParsed.max)
            index = 'INDEXED BY idx_scores_parts_rating';
          else if (partsParsed) index = 'INDEXED BY idx_scores_browse';
        }
        if (filtered) {
          const match = where.join(' AND ').replaceAll('s.', 'v.');
          const byQuality = compact ? 'INDEXED BY idx_scores_quality' : '';
          const siblings = `FROM scores v ${byQuality} WHERE v.work=s.work AND ${match}`;
          const single = conflict ? "s.work=''" : workVerCol + ' = 1';
          fields = cols.replace(workVerCol,
            `CASE WHEN ${single} THEN 1 ELSE (SELECT count(*) ${siblings}) END`);
          where.push(`(${single} OR s.rowid=(SELECT v.rowid ${siblings}
            ORDER BY ${quality.replaceAll('s.', 'v.')} LIMIT 1))`);
          args.push(...args, ...args);
        }
        if (ks) where.push(ks.sql);
        sql = `SELECT ${ranked ? 'f.rank AS _rank,' : ''} ${fields}
          FROM scores s ${index} ${joins.join(' ')}
          WHERE ${where.join(' AND ')}
          ORDER BY ${workRaw && !sortRaw ? quality : order}`;
      }
      if (ks) args.push(...ks.args);
      sql += cursorVals ? ' LIMIT ?' : ' LIMIT ? OFFSET ?';
      args.push(PAGE + 1);
      if (!cursorVals) args.push(fromRaw);
      return /** @type {any[]} */ (db.prepare(sql).all(...args));
    };

    let rows = runQuery(false);
    if (!rows.length && qTerms.length && !wWords.length) rows = runQuery(true);

    const hasMore = rows.length > PAGE;
    const slice = hasMore ? rows.slice(0, PAGE) : rows;
    const next = hasMore ? encodeCursor(activeSort, slice[slice.length - 1]) : null;
    const more = cursorVals ? hasMore : hasMore && (fromRaw + PAGE <= MAX_FROM);
    const items = slice.map(r => ({
      id: r.id,
      title: r.title,
      subtitle: r.subtitle,
      level: r.level,
      alias: r.alias && ftsFold(qRaw).split(' ').some(w => w &&
        ftsFold(r.alias).includes(w) && !ftsFold(r.title).includes(w)) ? r.alias : '',
      composer: r.composer || 'Unknown composer',
      composerRaw: r.composer_raw,
      arranger: r.arranger,
      encoder: r.encoder,
      genres: r.genres,
      tags: r.tags,
      key: r.key_sig,
      metre: r.metre,
      tempo: r.tempo,
      bars: r.bars,
      seconds: r.seconds,
      parts: r.parts,
      notes: r.notes,
      instruments: r.instruments,
      rating: r.rating,
      views: r.views,
      licence: r.licence,
      licenceUrl: r.licence_url,
      conflict: !!r.licence_conflict,
      tune: r.tune,
      shelf: r.shelf,
      movement: r.movement || 0,
      work: r.work,
      versions: Number(r._versions || 1),
      catalogue: r.catalogue,
      living: !!r.living,
      hidden: !!r.hidden,
      hideReason: r.hide_reason,
    }));
    return { from: cursorVals ? 0 : fromRaw, page: PAGE, more, next, items };
  }

  const getSplStmt = db.prepare(`
    SELECT s.id, s.title, s.composer, s.composer_raw, s.arranger, s.encoder, s.licence, s.licence_url, s.licence_conflict, s.living, s.key_pc, s.key_mode, p.spl
    FROM scores s JOIN score_spl p ON p.id = s.id
    WHERE s.id = ? AND s.status = 'ok'${publicOnly ? ' AND s.living = 0' : ''}
  `);

  /** Fetch one score's gzipped SPL buffer and metadata by id, or null. @param {string} id */
  function getSpl(id) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
    const row = /** @type {any} */ (getSplStmt.get(id));
    if (!row || !row.spl) return null;
    if (publicOnly && row.living) return null;
    return { row, gz: Buffer.from(row.spl), credit: creditOf(row), key: row.key_pc >= 0 ? row.key_pc + ' ' + row.key_mode : '' };
  }

  return { summary, composers, find, getSpl, publicOnly, close: () => db.close() };
}

/** Parse request URL safely (rejects malformed or protocol-relative paths). @param {{ url?: string }} q */
function address(q) {
  try { return new URL((q.url || '/').replace(/^\/+/, '/'), 'http://x'); } catch { return null; }
}

/** Async bridge to a single read-only SQLite query worker thread.
 * @param {string} dbFile @param {boolean} publicOnly */
function startQueryWorker(dbFile, publicOnly) {
  let closed = false;
  let seq = 0;
  /** @type {Map<number, { ok: (v: any) => void, no: (e: Error) => void }>} */
  const pending = new Map();
  let worker = /** @type {Worker | null} */ (null);

  const failAll = (/** @type {Error} */ err) => {
    for (const p of pending.values()) p.no(err);
    pending.clear();
  };

  const ensure = () => {
    if (closed) throw new Error('Score store closed');
    if (worker) return worker;
    const w = new Worker(QUERY_WORKER, { execArgv: [], workerData: { dbFile, publicOnly } });
    w.on('message', msg => {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok) p.ok(msg.data);
      else p.no(new Error(msg.error || 'Query failed'));
    });
    w.on('error', err => {
      if (worker === w) worker = null;
      failAll(err instanceof Error ? err : new Error(String(err)));
    });
    w.on('exit', () => {
      if (worker === w) worker = null;
      if (pending.size) failAll(new Error('Score query worker exited'));
    });
    worker = w;
    return w;
  };

  ensure();

  return {
    /** @param {string} op @param {any} [args] */
    ask(op, args) {
      const w = ensure();
      const id = ++seq;
      return new Promise((ok, no) => {
        pending.set(id, { ok, no });
        w.postMessage({ id, op, args });
      });
    },
    close() {
      closed = true;
      failAll(new Error('Score store closed'));
      if (worker) {
        const w = worker;
        worker = null;
        void w.terminate();
      }
    },
  };
}

/** HTTP handler for tools/feedback/serve.mjs. Active only when STELLATE_SCORES or o.db is set.
 * @param {{ db?: string, publicOnly?: boolean }} [o] */
export function scoreKeeper(o = {}) {
  const file = o.db ?? process.env.STELLATE_SCORES ?? '';
  if (!file) {
    const noop = async () => false;
    noop.close = () => {};
    return noop;
  }
  const publicOnly = o.publicOnly ?? (process.env.STELLATE_SCORES_PUBLIC === '1' || process.env.STELLATE_SCORES_PUBLIC === 'true');
  const pool = startQueryWorker(file, publicOnly);
  /** @param {any} q @param {any} r */
  const handler = async function scores(q, r) {
    const url = address(q);
    if (!url || (url.pathname !== '/scores' && !url.pathname.startsWith('/scores/'))) {
      r.setHeader('X-Stellate-Scores', '1');
      return false;
    }
    const say = (/** @type {number} */ code, /** @type {any} */ val, /** @type {Record<string, string>} */ extra = {}) => {
      const isStr = typeof val === 'string';
      const body = isStr ? val : JSON.stringify(val);
      r.writeHead(code, {
        ...HEAD,
        'Content-Type': (isStr ? 'text/plain' : 'application/json') + '; charset=utf-8',
        ...extra,
      });
      r.end(body);
      return true;
    };
    if (q.method !== 'GET') {
      return say(405, 'GET', { Allow: 'GET' });
    }
    try {
      if (url.pathname === '/scores') {
        const sum = await pool.ask('summary');
        return say(200, { scores: 'stellate-scores', publicOnly, ...sum });
      }
      if (url.pathname === '/scores/composers') {
        const sp = url.searchParams;
        const result = await pool.ask('composers', {
          shelf: sp.get('shelf') || '',
          q: sp.get('q') || '',
          from: sp.get('from') || '0',
        });
        return say(200, result);
      }
      if (url.pathname === '/scores/find') {
        const sp = url.searchParams;
        const result = await pool.ask('find', {
          q: sp.get('q') || '',
          composer: sp.get('composer') || '',
          shelf: sp.get('shelf') || '',
          work: sp.get('work') || '',
          group: sp.get('group') ?? '',
          all: sp.get('all') || '',
          key: sp.get('key') || '',
          parts: sp.get('parts') || '',
          with: sp.get('with') || '',
          tune: sp.get('tune') || '',
          sort: sp.get('sort') || '',
          from: sp.get('from') || '0',
          cursor: sp.get('cursor') || '',
          conflict: sp.get('conflict') || '',
        });
        return say(200, result);
      }
      const m = ID_SPL.exec(url.pathname);
      if (m) {
        const gz = acceptsGzip(q.headers['accept-encoding']);
        const got = await pool.ask('spl', { id: m[1], acceptsGz: gz });
        if (!got) return say(404, 'Not found');
        const payload = Buffer.from(got.payload);
        const headers = {
          ...HEAD,
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Length': String(payload.length),
          'X-Stellate-Score-Note': encodeURIComponent(got.credit),
          ...(got.key ? { 'X-Stellate-Score-Key': got.key } : {}),
          Vary: 'Accept-Encoding',
          ...(got.gzipped ? { 'Content-Encoding': 'gzip' } : {}),
        };
        r.writeHead(200, headers);
        r.end(payload);
        return true;
      }
      return say(404, 'Not found');
    } catch (err) {
      console.error('scores:', err);
      if (!r.headersSent) return say(500, 'Score lookup failed');
      return true;
    }
  };
  handler.close = () => pool.close();
  return handler;
}
