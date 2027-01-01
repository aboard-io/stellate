// Stellate-specific atlas server & indexer tests: real repository products.json, ui/os commands,
// SPL symbols, WASM/image assets, and live command event resolution. MIT
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { Duplex } from 'node:stream';
import { fileURLToPath } from 'node:url';

import { buildIndex, MAX_CHUNK_NODES, MAX_CHUNK_BYTES } from '../tools/atlas/index.mjs';
import { startServer } from '../tools/atlas/server.mjs';
import { yardstick } from './atlas/yardstick.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ys = yardstick();

let checks = 0, failed = 0;
/** @param {unknown} cond @param {string} msg */
function ok(cond, msg) {
  ++checks;
  if (!cond) { ++failed; console.error('FAIL:', msg); }
}

async function probeTcpLoopback() {
  const s = http.createServer((_q, r) => r.end('ok'));
  await new Promise(r => s.listen(0, '127.0.0.1', () => r(undefined)));
  const addr = s.address();
  if (!addr || typeof addr === 'string') throw new Error('no port');
  const port = addr.port;
  try {
    await new Promise((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}/`, res => { res.on('data', () => {}); res.on('end', () => resolve(undefined)); });
      req.on('error', reject);
    });
    return true;
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? e.code : undefined;
    if (code === 'EPERM' || code === 'EACCES') return false;
    throw e;
  } finally {
    await new Promise(r => s.close(() => r(undefined)));
  }
}

function makeDuplexPair() {
  const makeSide = (/** @type {() => Duplex | undefined} */ peerRef) => {
    const s = new Duplex({
      read() {},
      write(/** @type {Uint8Array} */ chunk, /** @type {string} */ _enc, /** @type {(err?: Error | null) => void} */ cb) { const peer = peerRef(); if (peer && !peer.destroyed) peer.push(chunk); cb(); },
      final(/** @type {(err?: Error | null) => void} */ cb) { const peer = peerRef(); if (peer && !peer.destroyed) peer.push(null); cb(); },
      destroy(/** @type {Error | null} */ err, /** @type {(err?: Error | null) => void} */ cb) { const peer = peerRef(); if (peer && !peer.destroyed) peer.push(null); cb(err); },
    });
    s.remoteAddress = '127.0.0.1'; s.remoteFamily = 'IPv4'; s.remotePort = 54321;
    s.setTimeout = () => s; s.setNoDelay = () => s; s.setKeepAlive = () => s;
    return s;
  };
  /** @type {Duplex | undefined} */ let a;
  /** @type {Duplex | undefined} */ let b;
  a = makeSide(() => b);
  b = makeSide(() => a);
  return [a, b];
}

const USE_TCP = await probeTcpLoopback();

/**
 * @param {Awaited<ReturnType<typeof startServer>>} srv
 * @param {string} reqPath
 * @param {{ method?: string, headers?: Record<string, string>, body?: string | Uint8Array }} [opts]
 * @returns {Promise<{ status: number | undefined, headers: Record<string, string | string[] | undefined>, body: Buffer }>}
 */
function rawRequest(srv, reqPath, opts = {}) {
  return new Promise((resolve, reject) => {
    const reqOpts = { host: '127.0.0.1', port: srv.port, method: opts.method || 'GET', path: reqPath, headers: opts.headers || {} };
    if (!USE_TCP) {
      reqOpts.headers = { Connection: 'close', ...reqOpts.headers };
      reqOpts.createConnection = () => {
        const [clientSock, serverSock] = makeDuplexPair();
        srv.server.emit('connection', serverSock);
        return clientSock;
      };
    }
    const req = http.request(reqOpts, res => {
      /** @type {Uint8Array[]} */ const parts = [];
      res.on('data', d => parts.push(typeof d === 'string' ? Buffer.from(d) : d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    });
    req.on('error', reject);
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

// 1. Real Stellate repository index & performance limits (yardstick-calibrated)
const repoIdx = buildIndex(ROOT);
const rssMB = process.memoryUsage().rss / (1024 * 1024);
// (TypeScript's own parser reads each of the 3500 scripts, and that is most of the time: by the size of the repository, so that
// what is held is the work for each thing in it, and not how much there is)
const count = repoIdx.nodes.size, buildLimit = ys.limit(count * 0.07), memoryLimit = 100 + count * 0.005;
ok(repoIdx.buildMs < buildLimit, `Stellate repo index took ${repoIdx.buildMs.toFixed(1)} ms (limit ${buildLimit.toFixed(0)} ms, yardstick ${ys.scale.toFixed(2)}x)`);
ok(rssMB < memoryLimit, `memory RSS ${rssMB.toFixed(1)} MB (limit ${memoryLimit.toFixed(0)} MB)`);

const sysChunk = repoIdx.chunk('system');
if (!sysChunk) throw new Error('missing system chunk');
ok(sysChunk.names[0] === 'STELLATE 88', 'Stellate adapter sets root name to STELLATE 88');
ok(sysChunk.ids.includes('p:studio') && sysChunk.ids.includes('p:engine'), 'products from products.json present');
const studioIdx = sysChunk.ids.indexOf('p:studio');
ok(sysChunk.names[studioIdx] === 'Studio' && (sysChunk.notes[studioIdx] ?? '').includes('Arrange'), 'product name and does present');
ok(repoIdx.nodes.has('s:ui/lib/atlas/math.js#flight'), 'JS function symbol scanned');
ok(repoIdx.nodes.has('s:ui/os/app/shell.js#transport.play'), 'ui/os command symbol scanned');
ok(repoIdx.nodes.has('s:ui/spl/libraries/cube-frames.spl#sine'), 'SPL def symbol scanned');
ok(repoIdx.nodes.has('s:docs/ZUI.md#1. Chunks, not everything'), 'Markdown heading symbol scanned');
ok(repoIdx.nodes.get('f:ui/lib/atlas/math.js')?.tests === 1, 'math.js marked tested by tests/atlas-math.test.mjs');
ok(repoIdx.nodes.get('f:ui/s88engine.wasm')?.kind === 'data', 'wasm classified as data');
ok(repoIdx.nodes.get('f:docs/pictures/rack-models-1280.png')?.kind === 'image', 'png classified as image');

let maxNodes = 0, maxBytes = 0;
for (const [id, c] of repoIdx.chunks) {
  maxNodes = Math.max(maxNodes, c.ids.length);
  const buf = repoIdx.chunkBuf(id);
  if (buf) maxBytes = Math.max(maxBytes, buf.raw.length);
}
ok(maxNodes <= MAX_CHUNK_NODES && maxBytes <= MAX_CHUNK_BYTES, `Stellate chunks within limits (${maxNodes} nodes, ${maxBytes} B)`);

const sysBuf = repoIdx.chunkBuf('system');
if (!sysBuf) throw new Error('missing system chunk buffer');
let level01Gz = zlib.gzipSync(sysBuf.raw, { level: 6 }).length;
for (let i = 1; i < sysChunk.ids.length; ++i) {
  const cid = sysChunk.ids[i];
  const cbuf = cid ? repoIdx.chunkBuf(cid) : null;
  if ((sysChunk.more[i] ?? 0) & 1 && cbuf) level01Gz += zlib.gzipSync(cbuf.raw, { level: 6 }).length;
}
ok(level01Gz < 112 * 1024, `Stellate first two levels gzipped ${level01Gz} B (limit 114688 B)`);

// 2. Stellate adapter command resolution & SPL tokenization over HTTP
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-stellate-srv-'));
try {
  fs.mkdirSync(path.join(tmpDir, 'products'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'ui/os/app'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'ui/spl'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'products/products.json'), JSON.stringify({
    order: ['core'],
    products: { core: { kind: 'product', name: 'Core', does: 'Commands and SPL', uses: [], files: ['ui/**', 'products/**'] } },
  }));
  fs.writeFileSync(path.join(tmpDir, 'ui/os/app/cmds.js'), "C.defs('demo', [\n  { id: 'demo.ping', args: {}, run: () => 1 },\n]);\n");
  fs.writeFileSync(path.join(tmpDir, 'ui/spl/song.spl'), '# SPL\nlet tempo = 120\ndef lead(note)\n  say note\nend\n');

  const fxIdx = buildIndex(tmpDir);
  ok(fxIdx.nodes.has('s:ui/os/app/cmds.js#demo.ping'), 'adapter scans command symbol');
  ok(fxIdx.nodes.has('s:ui/spl/song.spl#tempo') && fxIdx.nodes.has('s:ui/spl/song.spl#lead'), 'adapter scans SPL symbols');
  ok(fxIdx.resolveLiveId({ command: 'demo.ping' }) === 's:ui/os/app/cmds.js#demo.ping', 'resolveLiveId maps command name to symbol id');

  const srv = await startServer({ port: 0, index: fxIdx, watch: false });
  try {
    const manifest = JSON.parse((await rawRequest(srv, '/atlas/manifest.json')).body.toString('utf8'));
    ok(manifest.about?.langs?.spl === 'SPL', 'manifest advertises adapter language name for SPL');
    const splRes = await rawRequest(srv, `/atlas/content/${encodeURIComponent('f:ui/spl/song.spl')}`);
    const splBody = JSON.parse(splRes.body.toString('utf8'));
    const splClasses = new Set(splBody.spans.map((/** @type {number[]} */ s) => splBody.classes[s[3] ?? 0]));
    ok(splClasses.has('keyword') && splClasses.has('comment') && splClasses.has('number'), 'adapter tokenizes SPL');
  } finally {
    await srv.close();
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`atlas-on-stellate-server: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`} (${repoIdx.buildMs.toFixed(1)} ms, ${repoIdx.nodes.size} nodes, yardstick ${ys.scale.toFixed(2)}x)`);
process.exit(failed ? 1 : 0);
