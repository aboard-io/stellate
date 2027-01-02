// A folder of pages served on this machine, with the keeper of the audio log (audio-log/store.mjs):
//   node tools/serve-folder.mjs PORT DIR        PORT 0 takes any that is free
//   HOST=0.0.0.0 node tools/serve-folder.mjs 8100 ui     for a phone on the same network
// Many requests at once, parts of a file, 304 for what has not changed, gzip for text, and the two headers that the engine's
// shared memory needs.
import { listeningPort } from './listening-port.mjs';
import fs from 'node:fs';
import { stat as statOf } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createGzip } from 'node:zlib';
import { address, keeper } from './audio-log/store.mjs';
import { scoreKeeper } from './scores/store.mjs';

/** @typedef {import('node:http').IncomingMessage} Asked */
/** @typedef {import('node:http').ServerResponse} Answer */
/** @type {Record<string, string>} */
const TYPES = {
  html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml',
  md: 'text/plain', txt: 'text/plain', spl: 'text/plain', ftl: 'text/plain', webmanifest: 'application/manifest+json', wasm: 'application/wasm',
  png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', wav: 'audio/wav', m4a: 'audio/mp4', mp3: 'audio/mpeg',
  dmg: 'application/x-apple-diskimage', zip: 'application/zip', sha256: 'text/plain',
  mid: 'audio/midi', mp4: 'video/mp4', woff2: 'font/woff2',
};
const HEAD = {
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-cache',
};
const TEXT = /^text\/|json|svg|wasm/;

/** the part of a file that a Range asks for: [from, to], null for all of it, false when there is no such part
 * @param {string | string[] | undefined} range @param {number} size @returns {[number, number] | null | false} */
function part(range, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(range || ''));
  if (!m || !m[1] && !m[2]) return null;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  return from <= to && from < size ? [from, to] : false;
}

/** @param {string} dir @param {{ dir?: string, scores?: string, publicOnly?: boolean }} [o] dir: where the audio log is kept; scores: SQLite score database, if not STELLATE_SCORES */
export function server(dir, o = {}) {
  const root = fs.realpathSync(dir), log = keeper({ root, dir: o.dir });
  const scores = scoreKeeper({ ...(o.scores ? { db: o.scores } : {}), ...(o.publicOnly === undefined ? {} : { publicOnly: o.publicOnly }) });
  const srv = http.createServer({ keepAliveTimeout: 65000 }, async (q, r) => {
    if (await scores(q, r)) return;
    if (await log(q, r)) return;
    const no = (/** @type {number} */ code, /** @type {string} */ text) => { r.writeHead(code, { ...HEAD, 'Content-Type': 'text/plain' }); r.end(text); };
    if (q.method !== 'GET' && q.method !== 'HEAD') return no(405, 'GET');
    const at = address(q);
    let file = '', stat;
    try { if (at) file = path.join(root, decodeURIComponent(at.pathname)); } catch { /* (it is no address) */ }
    if (!file) return no(400, 'That is no address');
    if (file !== root && !file.startsWith(root + path.sep)) return no(403, 'That is not served');
    try {
      stat = await statOf(file);
      if (stat.isDirectory()) { file = path.join(file, 'index.html'); stat = await statOf(file); }
    } catch { return no(404, 'Not found'); }
    if (!stat.isFile()) return no(404, 'Not found');
    send(q, r, file, stat);
  });
  srv.on('close', () => scores.close());
  return srv;
}
/** @param {Asked} q @param {Answer} r @param {string} file @param {{ size: number, mtimeMs: number }} stat */
function send(q, r, file, stat) {
  const kind = TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream', text = TEXT.test(kind);
  const tag = `"${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}"`;
  /** @type {Record<string, string | number>} */
  const head = { ...HEAD, 'Content-Type': kind.startsWith('text/') ? kind + '; charset=utf-8' : kind, ETag: tag, 'Accept-Ranges': 'bytes' };
  if (text) head.Vary = 'Accept-Encoding';
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, head); return void r.end(); }
  const some = part(q.headers.range, stat.size);
  if (some === false) { r.writeHead(416, { ...head, 'Content-Range': 'bytes */' + stat.size }); return void r.end(); }
  const zip = !some && text && stat.size > 1000 && /\bgzip\b/.test(String(q.headers['accept-encoding'] || ''));
  const from = some ? some[0] : 0, to = some ? some[1] : stat.size - 1;
  if (some) head['Content-Range'] = `bytes ${from}-${to}/${stat.size}`;
  if (zip) head['Content-Encoding'] = 'gzip'; else head['Content-Length'] = to - from + 1;
  r.writeHead(some ? 206 : 200, head);
  if (q.method === 'HEAD' || !stat.size) return void r.end();
  const read = fs.createReadStream(file, { start: from, end: to });
  read.on('error', () => r.destroy());
  r.on('close', () => read.destroy());
  if (zip) read.pipe(createGzip({ level: 5 })).pipe(r); else read.pipe(r);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [, , port = '', dir] = process.argv;
  if (!dir || !/^\d+$/.test(port)) { console.error('node tools/serve-folder.mjs PORT DIR'); process.exit(2); }
  const s = server(dir);
  s.on('error', error => { console.error(error.message); process.exit(1); });
  s.listen({ port: Number(port), host: process.env.HOST || '127.0.0.1', backlog: 1024 }, () => {
    console.log(`serving ${fs.realpathSync(dir)} at http://localhost:${listeningPort(s)}/`);
  });
}
