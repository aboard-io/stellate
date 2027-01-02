// A DATABASE ON A PAGE, on this machine alone, and only read:
//   node tools/atlas/spaces/db.mjs shop.sqlite
//   node tools/atlas/spaces/db.mjs postgres://localhost/shop
// SQLite is what Node has, and Postgres is asked by `psql`, so nothing is installed. MIT
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { answers } from '../../../ui/lib/atlas/src/sources/remote.js';
import { fromSQL } from '../../../ui/lib/atlas/src/sources/sql.js';

const UI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../ui');
/** @typedef {import('../../../types/sql.js').Row} Row */
/** @type {Record<string, string>} */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

/** @param {string} file */
export async function sqlite(file) {
  const { DatabaseSync } = await import('node:sqlite'), db = new DatabaseSync(file, { readOnly: true });
  /** @type {Map<string, import('node:sqlite').StatementSync>} */ const made = new Map();
  return (/** @type {string} */ sql, /** @type {string[]} */ values) => {
    let q = made.get(sql);
    if (!q) { if (made.size > 200) made.clear(); q = db.prepare(sql); q.setReadBigInts(true); made.set(sql, q); }
    return q.all(...values).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'bigint' ? Number.isSafeInteger(Number(v)) ? Number(v) : String(v) : v])));
  };
}
/** Values are variables of psql, which quotes them itself. A query may take 15 s @param {string} url */
export function postgres(url) {
  // (the list of what runs shows a command to everyone on the machine, and so no password goes there)
  const to = new URL(url), pass = decodeURIComponent(to.password);
  /** @type {Array<() => void>} */ const wait = []; let going = 0;
  to.password = '';
  return async (/** @type {string} */ sql, /** @type {string[]} */ values) => {
    if (going >= 6) await new Promise(r => wait.push(() => r(null)));
    ++going;
    try {
      /** @type {Promise<Row[]>} */ const rows = new Promise((done, fail) => {
        const p = spawn('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', ...values.flatMap((v, i) => ['-v', `p${i + 1}=${v}`]), to.href],
          { env: { ...process.env, ...(pass && { PGPASSWORD: pass }), PGOPTIONS: '-c default_transaction_read_only=on -c statement_timeout=15000', PGCLIENTENCODING: 'UTF8' } });
        let out = '', why = '';
        p.stdout.setEncoding('utf8').on('data', (/** @type {string} */ d) => { out += d; }); p.stderr.setEncoding('utf8').on('data', (/** @type {string} */ d) => { why += d; });
        p.on('error', fail).on('close', code => code ? fail(Error(why.trim() || `psql ended with ${code}`)) : done(JSON.parse(out || '[]')));
        p.stdin.on('error', () => {}).end(`SELECT coalesce(json_agg(q), '[]') FROM (${sql.replace(/"(?:[^"]|"")*"|\$(\d+)/g, (all, /** @type {string | undefined} */ n) => n ? `:'p${n}'` : all)}) q;`);
      });
      return await rows;
    } finally { --going; wait.shift()?.(); }
  };
}

/** @param {ReadableStreamDefaultReader<Uint8Array>} from */
async function* pieces(from) { for (let q = await from.read(); !q.done; q = await from.read()) yield q.value; }

/** @param {string} at a file, or the address of a Postgres @param {{ port?: number, live?: number }} [o] */
export async function serveDatabase(at, o = {}) {
  const pg = /^postgres(ql)?:/.test(at), name = path.basename(pg ? new URL(at).pathname : at) || 'Database';
  const answer = answers(fromSQL(pg ? postgres(at) : await sqlite(at), { dialect: pg ? 'postgres' : 'sqlite', name, live: o.live ?? 1000 }));
  const server = http.createServer(async (req, res) => {
    // (a name that somebody else made lead here is not this machine)
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '')) { res.writeHead(403).end(); return; }
    const to = new URL(req.url || '/', 'http://localhost');
    if (to.pathname === '/') { res.writeHead(302, { location: '/lib/atlas/src/page/demo/any.html?show=database' }).end(); return; }
    if (to.pathname !== '/database') {
      const f = path.join(UI, path.normalize(decodeURIComponent(to.pathname)));
      if (!f.startsWith(UI + path.sep) || !fs.statSync(f, { throwIfNoEntry: false })?.isFile()) { res.writeHead(404).end(); return; }
      fs.createReadStream(f).pipe(res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }));
      return;
    }
    const gone = new AbortController(); res.on('close', () => gone.abort());
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, String(v));
    try {
      const r = await answer(new Request(to, { method: req.method || 'GET', headers, signal: gone.signal, ...(req.method === 'POST' && { body: await text(req) }) }));
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.flushHeaders();
      if (!r.body) { res.end(); return; }
      const from = r.body.getReader(), body = Readable.from(pieces(from)).on('error', () => {});
      res.on('close', () => { from.cancel().catch(() => {}); body.destroy(); }); body.pipe(res);
    } catch { if (!res.headersSent) res.writeHead(400); res.end(); }
  });
  await new Promise(r => server.listen(o.port || 0, '127.0.0.1', () => r(null)));
  const on = server.address();
  return { url: `http://localhost:${on && typeof on === 'object' ? on.port : 0}/`, close: () => { server.closeAllConnections(); server.close(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = process.argv[2];
  if (!at) { console.error('node tools/atlas/spaces/db.mjs <file.sqlite | postgres://…> [port]'); process.exit(1); }
  console.log((await serveDatabase(at, { port: Number(process.argv[3]) || 8130 })).url);
}
