// The page, served from ui/ on this machine, with nothing to install:   node tools/serve.mjs [port]
// It sends the two headers the engine's shared memory wants, and nothing is kept by the browser between reloads.
import http from 'node:http'; import { createReadStream } from 'node:fs'; import { stat } from 'node:fs/promises'; import { extname, join, normalize, sep } from 'node:path'; import { fileURLToPath } from 'node:url'; import { atlas, upgrade } from './atlas/server.mjs';
import { serveBuilder } from './targets/builder.mjs';
import { keeper } from './feedback/store.mjs';
const ui = fileURLToPath(new URL('../ui/', import.meta.url)), want = +process.argv[2] || 5173;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', wav: 'audio/wav', mp3: 'audio/mpeg', woff2: 'font/woff2', mp4: 'video/mp4' };
const feedback = keeper({ root: ui }); // (comments on the page: docs/FEEDBACK.md)
const server = http.createServer(async (q, r) => {
  if (await feedback(q, r)) return;
  const head = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-store' };
  if (/^\/atlas\//.test(q.url)) { for (const [k, v] of Object.entries(head)) if (k !== 'Cache-Control') r.setHeader(k, v); return atlas(q, r); } // (the map of the system, atlas.html, asks here for its chunks)
  try {
    if (serveBuilder(q, r)) return;
    let f = normalize(join(ui, decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (!f.startsWith(ui)) throw new Error('outside'); if (f.endsWith(sep)) f += 'index.html'; const s = await stat(f); if (!s.isFile()) throw new Error('no file');
    r.writeHead(200, { ...head, 'Content-Type': TYPES[extname(f).slice(1)] || 'application/octet-stream', 'Content-Length': s.size }); if (q.method === 'HEAD') return r.end(); createReadStream(f).on('error', () => r.destroy()).pipe(r);
  } catch { r.writeHead(404, head); r.end('Not found'); }
});
server.on('upgrade', upgrade); // (its WebSocket, /atlas/ws; any other is refused)
let port = want; server.on('error', e => { if (e.code === 'EADDRINUSE' && port < want + 20) server.listen(++port, '127.0.0.1'); else throw e; });
server.on('listening', () => console.log(`STELLATE is at http://localhost:${port}/`)); server.listen(port, '127.0.0.1');
