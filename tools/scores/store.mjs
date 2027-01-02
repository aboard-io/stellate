// SPDX-License-Identifier: MIT
// Read-only HTTP API for the converted PDMX score library (tools/feedback/serve.mjs).
// Active only when STELLATE_SCORES (or options.db) names a SQLite database; without it, does nothing.
// Set STELLATE_SCORES_PUBLIC=1 to hide all ineligible (living=1) scores from summary, shelves and open.
// Queries execute on a read-only worker thread so SQLite and gzip never block the HTTP event loop.
//   GET /scores                       counts, shelves, biggest composers, genres, instruments
//   GET /scores/find?shelf=NAME&group=1&from=N&composer=...&instrument=...&tag=...&level=...&key=...&meter=...&q=...&work=...
//   GET /scores/ID.spl                the score's SPL text (gzipped when accepted with q > 0)
import { promisify } from 'node:util';
import { Worker } from 'node:worker_threads';
import zlib from 'node:zlib';
import { SHELVES } from './clean-rules.mjs';
import { buildSummary, openDb } from './db.mjs';

const PAGE = 30, WHOLE = 1000; // (WHOLE: a page of a shelf that is read from end to end)
const ID_SPL = /^\/scores\/([A-Za-z0-9_-]{1,80})\.spl$/;
const QUERY_WORKER = new URL('./query-worker.mjs', import.meta.url);
const HEAD = {
  'Cache-Control': 'public, max-age=60',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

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

/** Open a read-only score store backed by a SQLite database file.
 * @param {string} dbFile @param {{ publicOnly?: boolean }} [o] */
export function openScores(dbFile, o = {}) {
  const db = openDb(dbFile, { readOnly: true });
  const publicOnly = !!o.publicOnly;
  const current = !!db.prepare("SELECT 1 FROM meta WHERE key='works3'").get();
  if (publicOnly && !current) {
    db.close();
    throw new Error('Rebuild the public score index with tools/scores/clean.mjs');
  }
  let cachedSummary = /** @type {any} */ (null);
  const summary = () => {
    if (cachedSummary) return cachedSummary;
    const key = publicOnly ? 'summary_pub' : 'summary';
    const row = /** @type {any} */ (db.prepare('SELECT value FROM meta WHERE key = ?').get(key));
    cachedSummary = row ? JSON.parse(row.value) : buildSummary(db, { publicOnly });
    return cachedSummary;
  };

  const workCol = publicOnly ? 'work_best_pub' : 'work_best';
  const versionsCol = publicOnly ? 'work_versions_pub' : 'work_versions';
  const columns = `id, title, subtitle, composer, composer_raw AS composerRaw, arranger, encoder,
      licence, licence_url AS licenceUrl, key_sig AS key, seconds, instruments, shelf, catalogue,
      ${current ? 'movement' : '0 AS movement'},
      work, ${versionsCol} AS workVersions, ${workCol} AS workBest,
      genres, tags, ${current ? 'level' : "'' AS level"},
      metre AS meter, tempo AS bpm, bars, parts AS tracks`;

  /** @param {{
   *   shelf?: string, group?: string | number, from?: number | string, work?: string,
   *   composer?: string, instrument?: string, tag?: string, level?: string, key?: string, meter?: string, q?: string
   * }} params */
  function find(params = {}) {
    const shelf = String(params.shelf || '');
    const work = String(params.work || '').trim();
    const composer = String(params.composer || '').trim();
    const instrument = String(params.instrument || '').trim();
    const tag = String(params.tag || '').trim();
    const level = String(params.level || '').trim();
    const key = String(params.key || '').trim();
    const meter = String(params.meter || '').trim();
    const q = String(params.q || '').trim();
    const hasFilter = !!(work || composer || instrument || tag || level || key || meter || q);
    const offset = Number(params.from ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0) {
      return { from: 0, page: PAGE, more: false, items: [] };
    }
    if (shelf && shelf !== 'all' && !SHELVES.includes(shelf)) {
      return { from: offset, page: PAGE, more: false, items: [] };
    }
    if (!shelf && !hasFilter) {
      return { from: offset, page: PAGE, more: false, items: [] };
    }

    const where = ["status = 'ok'", 'licence_conflict = 0', 'duplicate_of IS NULL', 'hidden = 0'];
    /** @type {(string | number)[]} */
    const args = [];
    if (publicOnly) where.push('living = 0');
    if (shelf && shelf !== 'all') { where.push('shelf = ?'); args.push(shelf); }
    if (work) {
      where.push('work = ?');
      args.push(work);
    } else if (String(params.group ?? '1') !== '0') {
      where.push(`${workCol} = 1`);
    }
    if (composer) {
      where.push('(LOWER(composer) = LOWER(?) OR LOWER(composer) LIKE ?)');
      args.push(composer, '%' + composer.toLowerCase() + '%');
    }
    if (instrument) {
      where.push('LOWER(instruments) LIKE ?');
      args.push('%' + instrument.toLowerCase() + '%');
    }
    if (tag) {
      where.push('(LOWER(tags) LIKE ? OR LOWER(genres) LIKE ?)');
      const pat = '%' + tag.toLowerCase() + '%';
      args.push(pat, pat);
    }
    if (level) {
      where.push('LOWER(level) = LOWER(?)');
      args.push(level);
    }
    if (key) {
      where.push('LOWER(key_sig) LIKE ?');
      args.push('%' + key.toLowerCase() + '%');
    }
    if (meter) {
      where.push('metre = ?');
      args.push(meter);
    }
    if (q) {
      where.push('(LOWER(title) LIKE ? OR LOWER(subtitle) LIKE ? OR LOWER(composer) LIKE ? OR LOWER(instruments) LIKE ? OR LOWER(genres) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(catalogue) LIKE ?)');
      const pat = '%' + q.toLowerCase() + '%';
      args.push(pat, pat, pat, pat, pat, pat, pat);
    }
    const order = work
      ? `ORDER BY ${workCol} DESC, rating DESC, views DESC, rowid`
      : 'ORDER BY rating DESC, views DESC, rowid';
    const sql = `SELECT ${columns} FROM scores WHERE ${where.join(' AND ')} ${order} LIMIT ? OFFSET ?`;
    const page = !hasFilter && String(params.group) === '0' ? WHOLE : PAGE;
    const items = db.prepare(sql).all(...args, page + 1, offset);
    const more = items.length > page;
    if (more) items.pop();
    // Shelf downloads (group=0) already know their size. Count a search with exactly the same visibility rules.
    if (!hasFilter && String(params.group) === '0') return { from: offset, page, more, items };
    const total = !more && (items.length || !offset) ? offset + items.length
      : Number(db.prepare(`SELECT count(*) AS n FROM scores WHERE ${where.join(' AND ')}`).get(...args)?.n);
    return { from: offset, page: PAGE, more, items, total };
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

  return { summary, find, getSpl, publicOnly, close: () => db.close() };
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
    w.on('message', (/** @type {{ id: number, ok: boolean, data: unknown, error?: string }} */ msg) => {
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
      if (url.pathname === '/scores/find') {
        const sp = url.searchParams;
        const found = JSON.stringify(await pool.ask('find', {
          shelf: sp.get('shelf') || '',
          group: sp.get('group') ?? '1',
          from: sp.get('from') || '0',
          work: sp.get('work') || '',
          composer: sp.get('composer') || '',
          instrument: sp.get('instrument') || '',
          tag: sp.get('tag') || '',
          level: sp.get('level') || '',
          key: sp.get('key') || '',
          meter: sp.get('meter') || '',
          q: sp.get('q') || '',
        }));
        // (a whole shelf is half a megabyte of words)
        const small = found.length > 20000 && acceptsGzip(q.headers['accept-encoding']);
        r.writeHead(200, { ...HEAD, 'Content-Type': 'application/json; charset=utf-8', Vary: 'Accept-Encoding', ...(small ? { 'Content-Encoding': 'gzip' } : {}) });
        r.end(small ? await promisify(zlib.gzip)(found) : found);
        return true;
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
