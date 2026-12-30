// SPDX-License-Identifier: MIT
// Read-only HTTP API for the converted PDMX score library (tools/feedback/serve.mjs).
// Active only when STELLATE_SCORES (or options.db) names a SQLite database; without it, does nothing.
// Set STELLATE_SCORES_PUBLIC=1 to hide all ineligible (living=1) scores from summary, shelves and open.
// Queries execute on a read-only worker thread so SQLite and gzip never block the HTTP event loop.
//   GET /scores                       counts, shelves, biggest composers, genres, instruments
//   GET /scores/find?shelf=NAME&group=0&from=N
//   GET /scores/ID.spl                the score's SPL text (gzipped when accepted with q > 0)
import { Worker } from 'node:worker_threads';
import { SHELVES } from './clean-rules.mjs';
import { buildSummary, openDb } from './db.mjs';

const PAGE = 30;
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

  // One stable order for page boundaries. The room builds and sorts folders.
  const page = db.prepare(`
    SELECT id, title, subtitle, composer, composer_raw AS composerRaw, arranger, encoder,
      licence, licence_url AS licenceUrl, key_sig AS key, seconds, instruments, shelf, catalogue,
      ${current ? 'movement' : '0 AS movement'}
    FROM scores
    WHERE shelf = ? AND status = 'ok' AND licence_conflict = 0 AND duplicate_of IS NULL
      AND hidden = 0${publicOnly ? ' AND living = 0' : ''}
    ORDER BY rating DESC, views DESC, rowid
    LIMIT ? OFFSET ?
  `);

  /** @param {{ shelf: string, from?: number | string }} params */
  function find({ shelf, from = 0 }) {
    const offset = Number(from);
    const items = SHELVES.includes(shelf) && Number.isSafeInteger(offset) && offset >= 0
      ? page.all(shelf, PAGE + 1, offset) : [];
    const more = items.length > PAGE;
    if (more) items.pop();
    return { from: offset, page: PAGE, more, items };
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
      if (url.pathname === '/scores/find') {
        const sp = url.searchParams;
        return say(200, await pool.ask('find', { shelf: sp.get('shelf') || '', from: sp.get('from') || '0' }));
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
