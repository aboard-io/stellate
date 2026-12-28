// SPDX-License-Identifier: MIT
// Read-only HTTP API for the converted PDMX score library (tools/feedback/serve.mjs).
// Active only when STELLATE_SCORES (or options.db) names a SQLite database; without it, does nothing.
//   GET /scores                       counts, biggest composers, genres, instruments
//   GET /scores/find?q=&composer=&key=&parts=&with=&tune=&sort=&from=&conflict=
//   GET /scores/ID.spl                the score's SPL text (gzipped directly when accepted)
import zlib from 'node:zlib';
import { buildSummary, openDb } from './db.mjs';
import { cleanText, ftsFold, parseKeyQuery, parseTuneQuery } from './text.mjs';

const PAGE = 30;
const MAX_FROM = 10000;
const MAX_Q = 120;
const MAX_FIELD = 80;
const ID_SPL = /^\/scores\/([A-Za-z0-9_-]{1,80})\.spl$/;
const HEAD = {
  'Cache-Control': 'public, max-age=60',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

/** Safe FTS5 prefix terms from user text (words in any order, accents and case ignored, beginnings found).
 * Never passes raw user syntax to FTS5. @param {string} raw @param {number} [maxTerms] */
function ftsTerms(raw, maxTerms = 8) {
  const words = ftsFold(raw).split(/\s+/).filter(Boolean).slice(0, maxTerms);
  return words.map(w => '"' + w + '"*');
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
  if (row.arranger) parts.push('Arranged by ' + row.arranger);
  if (row.encoder) parts.push('Score by ' + row.encoder);
  const lic = [row.licence, row.licence_url].filter(Boolean).join(' ');
  parts.push('PDMX' + (lic ? ' (' + lic + ')' : ''));
  return parts.join('. ') + '.';
}

/** Whitelist of sort orders -> static SQL ORDER BY clauses. */
const SORTS = /** @type {Record<string, string>} */ ({
  rating: 's.rating DESC, s.views DESC, s.rowid ASC',
  views: 's.views DESC, s.rating DESC, s.rowid ASC',
  title: 's.title COLLATE NOCASE ASC, s.rating DESC, s.rowid ASC',
  composer: 's.composer COLLATE NOCASE ASC, s.title COLLATE NOCASE ASC, s.rowid ASC',
  bars: 's.bars ASC, s.rating DESC, s.rowid ASC',
  length: 's.seconds ASC, s.rating DESC, s.rowid ASC',
  parts: 's.parts ASC, s.rating DESC, s.rowid ASC',
  notes: 's.notes ASC, s.rating DESC, s.rowid ASC',
});

/** Open a read-only score store backed by a SQLite database file. @param {string} dbFile */
export function openScores(dbFile) {
  const db = openDb(dbFile, { readOnly: true });
  let cachedSummary = /** @type {any} */ (null);

  const summary = () => {
    if (cachedSummary) return cachedSummary;
    const row = /** @type {any} */ (db.prepare('SELECT value FROM meta WHERE key = ?').get('summary'));
    cachedSummary = row ? JSON.parse(row.value) : buildSummary(db);
    return cachedSummary;
  };

  /** Search the library with strictly bound parameters.
   * @param {Record<string, string | number | boolean | undefined>} params */
  function find(params = {}) {
    const qRaw = cleanText(params.q).slice(0, MAX_Q);
    const compRaw = cleanText(params.composer).slice(0, MAX_FIELD);
    const keyRaw = cleanText(params.key).slice(0, 30);
    const partsRaw = cleanText(params.parts).slice(0, 16);
    const withRaw = cleanText(params.with).slice(0, MAX_FIELD);
    const tuneRaw = cleanText(params.tune).slice(0, 100);
    const sortRaw = cleanText(params.sort).toLowerCase().slice(0, 20);
    const from = Math.max(0, Math.min(MAX_FROM, Math.floor(Number(params.from) || 0)));
    const conflict = params.conflict === 1 || params.conflict === '1' || params.conflict === true;

    // Build FTS5 match expression from q and composer (all safe quoted prefix terms).
    const qTerms = ftsTerms(qRaw, 8);
    const cTerms = ftsTerms(compRaw, 6);
    const wWords = ftsFold(withRaw).split(/\s+/).filter(Boolean).slice(0, 6);
    const wTerms = wWords.map(w => '"' + w + '"*');

    const tuneParsed = tuneRaw ? parseTuneQuery(tuneRaw) : null;
    if (tuneRaw && !tuneParsed) {
      return { from, page: PAGE, more: false, items: [] };
    }
    const keyParsed = keyRaw ? parseKeyQuery(keyRaw) : null;
    if (keyRaw && !keyParsed) {
      return { from, page: PAGE, more: false, items: [] };
    }
    const partsParsed = partsRaw ? parseParts(partsRaw) : null;
    if (partsRaw && !partsParsed) {
      return { from, page: PAGE, more: false, items: [] };
    }

    const cols = `
      s.id, s.title, s.subtitle, s.composer, s.composer_raw, s.arranger, s.encoder,
      s.genres, s.tags, s.key_sig, s.metre, s.tempo, s.bars, s.seconds,
      s.parts, s.notes, s.instruments, s.rating, s.views,
      s.licence, s.licence_url, s.licence_conflict, s.tune
    `;
    const TEXT_COLS = '{title subtitle composer composer_raw arranger genres tags}';

    /** Run a query with optional FTS scope (text-only vs all columns including instruments).
     * @param {boolean} includeInstInQ */
    const runQuery = includeInstInQ => {
      const ftsParts = /** @type {string[]} */ ([]);
      if (qTerms.length) {
        ftsParts.push(includeInstInQ ? qTerms.join(' ') : TEXT_COLS + ':(' + qTerms.join(' ') + ')');
      }
      if (cTerms.length) ftsParts.push('{composer composer_raw}:(' + cTerms.join(' ') + ')');
      // Only push `with` into FTS when combined with other FTS terms or tune; otherwise idx_scores_browse + LIKE is <1 ms!
      const useFtsForWith = wTerms.length > 0 && (ftsParts.length > 0 || !!tuneParsed);
      if (useFtsForWith) ftsParts.push('instruments:(' + wTerms.join(' ') + ')');

      const ftsFast = ftsParts.length > 0 && qTerms.length > 0 && !tuneParsed && !keyParsed && !partsParsed && !(sortRaw && SORTS[sortRaw]);
      if (ftsFast) {
        const matchExpr = (conflict ? ftsParts : [...ftsParts, 'conflict:c0']).join(' AND ');
        return /** @type {any[]} */ (db.prepare(`
          WITH hits AS (
            SELECT rowid, rank FROM scores_fts
            WHERE scores_fts MATCH ?
            ORDER BY rank
            LIMIT ? OFFSET ?
          )
          SELECT ${cols}
          FROM hits h JOIN scores s ON s.rowid = h.rowid
          ORDER BY h.rank, s.rating DESC, s.views DESC
        `).all(matchExpr, PAGE + 1, from));
      }

      const joins = /** @type {string[]} */ ([]);
      const where = ["s.status = 'ok'", 's.duplicate_of IS NULL'];
      const args = /** @type {(string | number)[]} */ ([]);

      if (!conflict) where.push('s.licence_conflict = 0');

      if (ftsParts.length) {
        const matchExpr = (conflict ? ftsParts : [...ftsParts, 'conflict:c0']).join(' AND ');
        joins.push('JOIN scores_fts f ON f.rowid = s.rowid');
        where.push('scores_fts MATCH ?');
        args.push(matchExpr);
      }
      if (wWords.length && !useFtsForWith) {
        for (const w of wWords) {
          where.push('s.instruments LIKE ?');
          args.push('%' + w + '%');
        }
      }
      if (tuneParsed) {
        joins.push('JOIN scores_tune_fts tf ON tf.rowid = s.rowid');
        where.push('scores_tune_fts MATCH ?');
        args.push('"' + tuneParsed.tokens + '"');
      }
      if (keyParsed) {
        if (keyParsed.exact) {
          where.push('s.key_fold = ?');
          args.push(keyParsed.text);
        } else if (keyParsed.tonic) {
          where.push('s.key_fold >= ? AND s.key_fold < ?');
          args.push(keyParsed.tonic + ' ', keyParsed.tonic + '!');
        } else {
          where.push('s.key_fold >= ? AND s.key_fold < ?');
          args.push(keyParsed.text, keyParsed.text + '\uffff');
        }
      }
      if (partsParsed) {
        if (partsParsed.min === partsParsed.max) {
          where.push('s.parts = ?');
          args.push(partsParsed.min);
        } else {
          where.push('s.parts >= ? AND s.parts <= ?');
          args.push(partsParsed.min, partsParsed.max);
        }
      }

      let orderBy;
      if (sortRaw && SORTS[sortRaw]) orderBy = SORTS[sortRaw];
      else if (qTerms.length) orderBy = 'f.rank, s.rating DESC, s.views DESC';
      else orderBy = SORTS.rating;

      const sql = `
        SELECT ${cols}
        FROM scores s
        ${joins.join('\n')}
        WHERE ${where.join(' AND ')}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?
      `;
      args.push(PAGE + 1, from);
      return /** @type {any[]} */ (db.prepare(sql).all(...args));
    };

    let rows = runQuery(false);
    // If a free-text query found nothing in titles/composers/tags, also check instrument names.
    if (!rows.length && qTerms.length && !wWords.length) rows = runQuery(true);
    const more = rows.length > PAGE;
    const slice = more ? rows.slice(0, PAGE) : rows;
    const items = slice.map(r => ({
      id: r.id,
      title: r.title,
      subtitle: r.subtitle,
      composer: r.composer,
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
    }));
    return { from, page: PAGE, more, items };
  }

  const getSplStmt = db.prepare(`
    SELECT s.id, s.title, s.composer, s.arranger, s.encoder, s.licence, s.licence_url, s.licence_conflict, p.spl
    FROM scores s JOIN score_spl p ON p.id = s.id
    WHERE s.id = ? AND s.status = 'ok'
  `);

  /** Fetch one score's gzipped SPL buffer and metadata by id, or null. @param {string} id */
  function getSpl(id) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
    const row = /** @type {any} */ (getSplStmt.get(id));
    if (!row || !row.spl) return null;
    return { row, gz: Buffer.from(row.spl), credit: creditOf(row) };
  }

  return { summary, find, getSpl, close: () => db.close() };
}

/** Parse request URL safely (rejects malformed or protocol-relative paths). @param {{ url?: string }} q */
function address(q) {
  try { return new URL((q.url || '/').replace(/^\/+/, '/'), 'http://x'); } catch { return null; }
}

/** HTTP handler for tools/feedback/serve.mjs. Active only when STELLATE_SCORES or o.db is set.
 * @param {{ db?: string }} [o] */
export function scoreKeeper(o = {}) {
  const file = o.db ?? process.env.STELLATE_SCORES ?? '';
  if (!file) {
    const noop = async () => false;
    noop.close = () => {};
    return noop;
  }
  const store = openScores(file);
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
      r.end(q.method === 'HEAD' ? '' : body);
      return true;
    };
    if (q.method !== 'GET' && q.method !== 'HEAD') {
      return say(405, 'GET', { Allow: 'GET, HEAD' });
    }
    try {
      if (url.pathname === '/scores') {
        return say(200, { scores: 'stellate-scores', ...store.summary() });
      }
      if (url.pathname === '/scores/find') {
        const sp = url.searchParams;
        const result = store.find({
          q: sp.get('q') || '',
          composer: sp.get('composer') || '',
          key: sp.get('key') || '',
          parts: sp.get('parts') || '',
          with: sp.get('with') || '',
          tune: sp.get('tune') || '',
          sort: sp.get('sort') || '',
          from: sp.get('from') || '0',
          conflict: sp.get('conflict') || '',
        });
        return say(200, result);
      }
      const m = ID_SPL.exec(url.pathname);
      if (m) {
        const got = store.getSpl(m[1]);
        if (!got) return say(404, 'Not found');
        const acceptsGz = /\bgzip\b/.test(q.headers['accept-encoding'] || '');
        const payload = acceptsGz ? got.gz : zlib.gunzipSync(got.gz);
        const headers = {
          ...HEAD,
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Length': String(payload.length),
          'X-Stellate-Score-Note': encodeURIComponent(got.credit),
          Vary: 'Accept-Encoding',
          ...(acceptsGz ? { 'Content-Encoding': 'gzip' } : {}),
        };
        r.writeHead(200, headers);
        r.end(q.method === 'HEAD' ? '' : payload);
        return true;
      }
      return say(404, 'Not found');
    } catch (err) {
      console.error('scores:', err);
      if (!r.headersSent) return say(500, 'Score lookup failed');
      return true;
    }
  };
  handler.close = () => store.close();
  return handler;
}
