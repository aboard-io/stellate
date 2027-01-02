// Tests and benchmarks for the system atlas server, indexer, static exporter,
// and HTTP/static Source (tools/atlas/*, ui/lib/atlas/source-http.js).
// Run: node tests/atlas-server.test.mjs
// MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { Duplex } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { buildIndex, VIEWS, MAX_CHUNK_NODES, MAX_CHUNK_BYTES } from '../tools/atlas/index.mjs';
import { createAtlas, startServer } from '../tools/atlas/server.mjs';
import { exportStatic } from '../tools/atlas/export.mjs';
import { yardstick } from './atlas/yardstick.mjs';

/** @typedef {import('../tools/atlas/links.mjs').Index} Index */
/** @typedef {import('../ui/lib/atlas/index.js').Chunk} Chunk */
/** @typedef {import('../ui/lib/atlas/index.js').Content} Content */
/** a server that a test asks @typedef {{ port: number, server: http.Server }} Srv */
/** @typedef {{ method?: string, headers?: http.OutgoingHttpHeaders, body?: string, signal?: AbortSignal }} Asking */

const need = createRequire(import.meta.url);
/** @type {typeof import('../ui/lib/atlas/math.js')} */ const A = need('../ui/lib/atlas/math.js');
/** @type {typeof import('../ui/lib/atlas/space.js')} */ const Space = need('../ui/lib/atlas/space.js');
/** @type {typeof import('../ui/lib/atlas/scene.js')} */ const Scene = need('../ui/lib/atlas/scene.js');
/** @type {typeof import('../ui/lib/atlas/term.js')} */ const Term = need('../ui/lib/atlas/term.js');
/** @type {typeof import('../ui/lib/atlas/source-http.js')} */ const SourceHttp = need('../ui/lib/atlas/source-http.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE_ROOT = path.join(ROOT, 'tests/fixtures/atlas');
const ys = yardstick();

let checks = 0;
let failed = 0;
/** @param {unknown} cond @param {string} msg */
function ok(cond, msg) {
  ++checks;
  if (!cond) {
    ++failed;
    console.error('FAIL:', msg);
  }
}
/** what a loop inside a list reads of it, which is there @template T @param {readonly T[]} l @param {number} i */
const nth = (l, i) => { const v = l[i]; if (v === undefined) throw new Error('nothing at ' + i); return v; };
const addressOf = (/** @type {http.Server} */ s) => { const a = s.address(); assert(a && typeof a === 'object'); return a; };
const portOf = (/** @type {http.Server} */ s) => addressOf(s).port;
/** a fetch that a test answers, told where as text @param {(url: string, init: RequestInit) => Promise<Response>} f @returns {typeof fetch} */
const asFetch = f => (url, init = {}) => f(url instanceof Request ? url.url : String(url), init);
/** an answer that is a chunk @param {{ body: Buffer }} r @returns {Chunk} */
const readChunk = r => JSON.parse(r.body.toString('utf8'));
/** an answer that is content @param {{ body: Buffer }} r @returns {Content} */
const readContent = r => JSON.parse(r.body.toString('utf8'));

/** @param {http.Server} s @returns {Promise<void>} */
const listening = s => new Promise(r => s.listen(0, '127.0.0.1', () => r()));
/** @param {http.Server} s @returns {Promise<void>} */
const closed = s => new Promise(r => s.close(() => r()));

/** Detect once whether loopback TCP connect is permitted in this environment. */
async function probeTcpLoopback() {
  const s = http.createServer((_q, r) => r.end('ok'));
  await listening(s);
  const port = portOf(s);
  try {
    await new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/' }, res => { res.resume(); res.on('end', resolve); });
      req.on('error', reject);
    });
    return true;
  } catch (e) {
    const code = e instanceof Error && 'code' in e ? e.code : undefined;
    if (code === 'EPERM' || code === 'EACCES') return false;
    throw e;
  } finally {
    await closed(s);
  }
}

/** Connected in-memory Duplex stream pair for real HTTP/1.1 framing when sandbox blocks TCP connect(). @returns {[Duplex, Duplex]} */
function makeDuplexPair() {
  const makeSide = (/** @type {() => Duplex} */ peerRef) => {
    const s = new Duplex({
      read() {},
      write(/** @type {Buffer} */ chunk, _enc, cb) {
        const peer = peerRef();
        if (!peer.destroyed) peer.push(chunk);
        cb();
      },
      final(cb) {
        const peer = peerRef();
        if (!peer.destroyed) peer.push(null);
        cb();
      },
      destroy(err, cb) {
        const peer = peerRef();
        if (peer && !peer.destroyed) peer.push(null);
        cb(err);
      },
    });
    return Object.assign(s, { remoteAddress: '127.0.0.1', remoteFamily: 'IPv4', remotePort: 54321,
      setTimeout: () => s, setNoDelay: () => s, setKeepAlive: () => s });
  };
  /** @type {Duplex} */ let a;
  /** @type {Duplex} */ let b;
  a = makeSide(() => b);
  b = makeSide(() => a);
  return [a, b];
}

const USE_TCP = await probeTcpLoopback();

/**
 * Send a raw HTTP/1.1 request to `srv` (an { server, port } object), using real TCP when
 * available or real HTTP/1.1 over an in-memory Duplex socket pair when TCP connect is blocked.
 * @param {Srv} srv @param {string} reqPath @param {Asking} [opts]
 * @returns {Promise<{ status: number | undefined, headers: http.IncomingHttpHeaders, body: Buffer }>}
 */
function rawRequest(srv, reqPath, opts = {}) {
  return new Promise((resolve, reject) => {
    /** @type {http.RequestOptions} */ const reqOpts = {
      host: '127.0.0.1',
      port: srv.port,
      method: opts.method || 'GET',
      path: reqPath,
      headers: opts.headers || {},
    };
    if (!USE_TCP) {
      reqOpts.headers = { Connection: 'close', ...opts.headers };
      reqOpts.createConnection = () => {
        const [clientSock, serverSock] = makeDuplexPair();
        srv.server.emit('connection', serverSock);
        return clientSock;
      };
    }
    const req = http.request(reqOpts, res => {
      /** @type {Buffer[]} */ const parts = [];
      res.on('data', (/** @type {Buffer} */ d) => parts.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    });
    req.on('error', reject);
    if (opts.signal) {
      const onAbort = () => { req.destroy(); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); };
      if (opts.signal.aborted) return onAbort();
      opts.signal.addEventListener('abort', onAbort, { once: true });
    }
    if (opts.body) req.write(opts.body);
    req.end();
  });
}

/**
 * Standard fetch() backed by either native fetch (TCP) or real HTTP/1.1 over Duplex pair (sandbox),
 * including ReadableStream body for SSE and AbortSignal support.
 * @param {Srv} srv
 */
function makeFetchFor(srv) {
  if (USE_TCP) return fetch;
  return asFetch((urlStr, init) => new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const signal = init.signal;
    if (signal && signal.aborted) return reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    const req = http.request({
      host: '127.0.0.1',
      port: srv.port,
      method: init.method || 'GET',
      path: u.pathname + u.search,
      headers: { Connection: 'close', ...Object.fromEntries(new Headers(init.headers)) },
      createConnection: () => {
        const [clientSock, serverSock] = makeDuplexPair();
        srv.server.emit('connection', serverSock);
        return clientSock;
      },
    }, res => {
      const isStream = String(res.headers['content-type'] || '').includes('text/event-stream');
      if (isStream) {
        /** @type {ReadableStream<Uint8Array>} */ const body = new ReadableStream({
          start(/** @type {ReadableStreamDefaultController<Uint8Array>} */ controller) {
            res.on('data', (/** @type {Buffer} */ chunk) => { try { controller.enqueue(new Uint8Array(chunk)); } catch { /* closed */ } });
            res.on('end', () => { try { controller.close(); } catch { /* closed */ } });
            res.on('error', err => { try { controller.error(err); } catch { /* closed */ } });
            if (signal) {
              signal.addEventListener('abort', () => {
                req.destroy();
                res.destroy();
                try { controller.close(); } catch { /* closed */ }
              }, { once: true });
            }
          },
          cancel() { req.destroy(); res.destroy(); },
        });
        return resolve(new Response(body, { status: Number(res.statusCode) }));
      }
      /** @type {Buffer[]} */ const chunks = [];
      res.on('data', (/** @type {Buffer} */ d) => chunks.push(d));
      res.on('end', () => {
        /** @type {Buffer} */ let buf = Buffer.concat(chunks);
        if (res.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf);
        else if (res.headers['content-encoding'] === 'br') buf = zlib.brotliDecompressSync(buf);
        resolve(new Response(new Uint8Array(buf), { status: Number(res.statusCode) }));
      });
    });
    req.on('error', reject);
    if (signal) {
      signal.addEventListener('abort', () => {
        req.destroy();
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      }, { once: true });
    }
    if (init.body) req.write(init.body);
    req.end();
  }));
}

/** Minimal static file server (no atlas logic) to test static export + source-http.js.
 * @param {string} dir @returns {Promise<Srv & { url: string, close(): Promise<void> }>} */
function startStaticServer(dir) {
  const realDir = fs.realpathSync(dir);
  const server = http.createServer((req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const full = path.resolve(realDir, rel);
    if (!full.startsWith(realDir + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(full, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      const ext = path.extname(full).slice(1);
      const ct = ext === 'json' ? 'application/json' : ext === 'svg' ? 'image/svg+xml' : ext === 'png' ? 'image/png' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': ct, 'Content-Length': data.length });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = portOf(server);
      resolve({
        server,
        port,
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise(r => {
          server.close(() => r());
          if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        }),
      });
    });
  });
}

/** Create a real temporary git repo with commit history, untracked/ignored files, and an escaping symlink. */
function makeGitFixture() {
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-outer-'));
  const secretFile = path.join(outer, 'secret.txt');
  fs.writeFileSync(secretFile, 'TOP_SECRET_OUTSIDE_REPO\n');

  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-repo-'));
  const git = (/** @type {string[]} */ args, /** @type {Record<string, string>} */ env = {}) => execFileSync('git', args, {
    cwd: repo,
    stdio: 'pipe',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
      ...env,
    },
  });

  git(['init', '-q']);
  fs.writeFileSync(path.join(repo, '.gitignore'), 'ignored.log\n');

  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'web'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });

  fs.writeFileSync(path.join(repo, 'src/dsp.cpp'), [
    '// DSP core',
    'struct Osc {',
    '  float phase = 0;',
    '};',
    'float renderOsc(Osc& o, float freq) {',
    '  o.phase += freq;',
    '  return o.phase;',
    '}',
  ].join('\n') + '\n');

  fs.writeFileSync(path.join(repo, 'web/cmds.js'), [
    '// Application helpers',
    'export function helperFn(x) {',
    '  const n = 42;',
    '  return "ok" + x + n;',
    '}',
  ].join('\n') + '\n');

  // 30 sibling JS files so movedBy after editing one file is realistic
  for (let i = 0; i < 30; ++i) {
    const id = String(i).padStart(2, '0');
    const lines = [`// module ${id}`, `export function mod${id}(v) {`];
    for (let k = 0; k < 25 + (i % 7) * 5; ++k) lines.push(`  const x${k} = v + ${k};`);
    lines.push('  return x0;', '}');
    fs.writeFileSync(path.join(repo, `src/mod_${id}.js`), lines.join('\n') + '\n');
  }

  fs.writeFileSync(path.join(repo, 'assets/icon.svg'), '<svg viewBox="0 0 64 48"><rect width="64" height="48"/></svg>\n');
  fs.writeFileSync(path.join(repo, 'assets/data.json'), JSON.stringify({ key: 'value', count: 7 }, null, 2) + '\n');
  const bigLines = [...Array(2150).keys()].map(i => `const line_${i} = ${i}; // row ${i}`);
  fs.writeFileSync(path.join(repo, 'src/big.js'), bigLines.join('\n'));

  fs.writeFileSync(path.join(repo, 'docs/GUIDE.md'), '# Welcome\n\nIntro text.\n\n## Getting Started\n\nDetails.\n');
  fs.writeFileSync(path.join(repo, 'tests/cmds.test.mjs'), "import { helperFn } from '../web/cmds.js';\nconsole.log(helperFn(1));\n");

  // Symlink pointing outside the repo (staged in git on purpose to test defense!)
  fs.symlinkSync(secretFile, path.join(repo, 'src/escape.txt'));
  // File that will be swapped with an escaping symlink AFTER indexing
  fs.writeFileSync(path.join(repo, 'src/swapped.txt'), 'safe content\n');

  git(['add', '.']);
  git(['commit', '-q', '-m', 'initial'], {
    GIT_AUTHOR_DATE: '2025-01-01T00:00:00Z',
    GIT_COMMITTER_DATE: '2025-01-01T00:00:00Z',
  });

  // Commit 2 & 3 on web/cmds.js (newer + higher churn than src/dsp.cpp)
  fs.appendFileSync(path.join(repo, 'web/cmds.js'), 'export function secondFn() { return 2; }\n');
  git(['add', 'web/cmds.js']);
  git(['commit', '-q', '-m', 'second'], {
    GIT_AUTHOR_DATE: '2026-06-01T00:00:00Z',
    GIT_COMMITTER_DATE: '2026-06-01T00:00:00Z',
  });

  fs.appendFileSync(path.join(repo, 'web/cmds.js'), 'export function thirdFn() { return 3; }\n');
  git(['add', 'web/cmds.js']);
  git(['commit', '-q', '-m', 'third'], {
    GIT_AUTHOR_DATE: '2026-12-01T00:00:00Z',
    GIT_COMMITTER_DATE: '2026-12-01T00:00:00Z',
  });

  // Untracked and ignored files (must NEVER appear in index)
  fs.writeFileSync(path.join(repo, 'src/untracked.js'), 'export function secret() {}\n');
  fs.writeFileSync(path.join(repo, 'ignored.log'), 'should be ignored\n');

  return {
    repo,
    outer,
    secretFile,
    cleanup() {
      fs.rmSync(repo, { recursive: true, force: true });
      fs.rmSync(outer, { recursive: true, force: true });
    },
  };
}

/** Verify structural invariants across every chunk in an index: reachability once, limits, rects, order. @param {Index} idx @param {string} label */
function verifyIndexInvariants(idx, label) {
  /** @type {Set<string>} */ const visitedNodes = new Set();
  /** @type {Set<string>} */ const visitedChunks = new Set();
  let maxNodes = 0;
  let maxBytes = 0;

  /** @param {string} cid @param {string | null} expectedParentNodeId */
  function walkChunk(cid, expectedParentNodeId) {
    ok(!visitedChunks.has(cid), `${label}: chunk visited twice: ${cid}`);
    visitedChunks.add(cid);
    const c = idx.chunk(cid);
    ok(!!c, `${label}: missing chunk ${cid}`);
    if (!c) return;

    const bytes = Buffer.byteLength(JSON.stringify(c), 'utf8');
    maxNodes = Math.max(maxNodes, c.ids.length);
    maxBytes = Math.max(maxBytes, bytes);

    ok(c.v === 1, `${label}: chunk ${cid} v===1`);
    ok(c.id === cid && c.ids[0] === cid, `${label}: chunk ${cid} root id mismatch`);
    if (expectedParentNodeId) ok(c.ids[0] === expectedParentNodeId, `${label}: subchunk root mismatch`);
    ok(c.ids.length <= MAX_CHUNK_NODES, `${label}: chunk ${cid} nodes ${c.ids.length} > ${MAX_CHUNK_NODES}`);
    ok(bytes <= MAX_CHUNK_BYTES, `${label}: chunk ${cid} bytes ${bytes} > ${MAX_CHUNK_BYTES}`);
    ok(Number.isFinite(c.aspect) && c.aspect > 0, `${label}: chunk ${cid} invalid aspect ${c.aspect}`);
    ok(c.up[0] === -1, `${label}: chunk ${cid} up[0] !== -1`);
    ok((nth(c.more, 0) & 1) === 0, `${label}: chunk ${cid} node 0 must not have split bit set`);
    ok(c.rects[0] === 0 && c.rects[1] === 0 && c.rects[2] === 1 && c.rects[3] === 1, `${label}: chunk ${cid} root rect not unit`);
    ok(c.rects.length === c.ids.length * 4, `${label}: chunk ${cid} rects length mismatch`);

    for (const lname of /** @type {const} */ (['age', 'churn', 'tests'])) {
      const arr = c.layers && c.layers[lname];
      ok(Array.isArray(arr) && arr.length === c.ids.length, `${label}: chunk ${cid} layer ${lname} length`);
      if (arr) {
        for (const [i, v] of arr.entries()) {
          if (!(v >= 0 && v <= 1)) { ok(false, `${label}: layer ${lname}[${i}] out of 0..1: ${v}`); break; }
        }
      }
    }

    for (let i = 0; i < c.ids.length; ++i) {
      const nid = nth(c.ids, i), split = nth(c.more, i) & 1;
      if (i > 0) {
        ok(nth(c.up, i) >= 0 && nth(c.up, i) < i, `${label}: chunk ${cid} parent after child at ${i}`);
        ok(!visitedNodes.has(nid), `${label}: node visited twice: ${nid}`);
        visitedNodes.add(nid);
      } else if (!expectedParentNodeId) {
        ok(!visitedNodes.has(nid), `${label}: root visited twice`);
        visitedNodes.add(nid);
      }
      const rx = nth(c.rects, 4 * i), ry = nth(c.rects, 4 * i + 1), rw = nth(c.rects, 4 * i + 2), rh = nth(c.rects, 4 * i + 3);
      if (!(rx >= 0 && ry >= 0 && rw > 0 && rh > 0 && rx + rw <= 1 + 1e-5 && ry + rh <= 1 + 1e-5)) {
        ok(false, `${label}: rect out of unit bounds in ${cid}[${i}]: ${[rx, ry, rw, rh]}`);
      }
      if (i > 0 && split && nid.startsWith('f:') && idx.nodes.get(nid)?.lazy) continue; // (a JSON file's parts are made when asked for: tests/atlas-parts.test.mjs)
      if (i > 0 && split) {
        walkChunk(nid, nid);
      }
    }
  }

  walkChunk(idx.rootId, null);
  ok(visitedNodes.size === idx.nodes.size, `${label}: reachable nodes ${visitedNodes.size} !== total ${idx.nodes.size}`);
  for (const id of VIEWS) if (idx.chunks.has(id)) { // the other ways to lay the first level lead to the same parts
    visitedChunks.add(id); const c = idx.chunks.get(id); assert(c); ok(c.ids.every((q, i) => !(nth(c.more, i) & 1) || i === 0 || idx.chunks.has(q)), `${label}: ${id} leads to a chunk that is not there`);
  }
  ok(visitedChunks.size === idx.chunks.size, `${label}: reachable chunks ${visitedChunks.size} !== total ${idx.chunks.size}`);

  // Measure first two levels gzipped (root chunk + all direct child chunks referenced by root).
  const rootChunk = idx.chunk(idx.rootId);
  assert(rootChunk);
  const rawOf = (/** @type {string} */ id) => { const b = idx.chunkBuf(id); assert(b); return b.raw; };
  let level01Raw = rawOf(idx.rootId).length;
  let level01Gz = zlib.gzipSync(rawOf(idx.rootId), { level: 6 }).length;
  let level1Count = 0;
  for (let i = 1; i < rootChunk.ids.length; ++i) {
    if (nth(rootChunk.more, i) & 1) {
      const buf = rawOf(nth(rootChunk.ids, i));
      level01Raw += buf.length;
      level01Gz += zlib.gzipSync(buf, { level: 6 }).length;
      ++level1Count;
    }
  }
  return { maxNodes, maxBytes, level01Raw, level01Gz, level1Count };
}

// =========================================================================
// 1. FIXTURE REPOSITORY INDEX & PERFORMANCE LIMITS
// =========================================================================
// Copy fixture to a non-git temp dir so buildIndex walks all fixture files even before commit.
const fixtureCopy = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-srv-fx-'));
fs.cpSync(FIXTURE_ROOT, fixtureCopy, { recursive: true });
const repoIdx = buildIndex(fixtureCopy);
const rssMB = process.memoryUsage().rss / (1024 * 1024);
const buildLimit = ys.limit(2000);
ok(repoIdx.buildMs < buildLimit, `fixture index took ${repoIdx.buildMs.toFixed(1)} ms (limit ${buildLimit.toFixed(0)} ms, yardstick ${ys.scale.toFixed(2)}x)`);
ok(rssMB < 450, `memory RSS ${rssMB.toFixed(1)} MB (limit 450 MB)`);

const repoStats = verifyIndexInvariants(repoIdx, 'fixture-repo');
ok(repoStats.level01Gz < 100 * 1024, `first two levels gzipped ${repoStats.level01Gz} B (limit 102400 B)`);

// Check folder groups, symbols, assets, and tests layer on the fixture repo
const sysChunk = repoIdx.chunk('system');
ok(sysChunk && sysChunk.ids.includes('p:src') && sysChunk.ids.includes('p:lib') && sysChunk.ids.includes('p:web'), 'top-level folder groups present');
ok(repoIdx.nodes.has('s:lib/math.js#clamp'), 'JS function symbol scanned');
ok(repoIdx.nodes.has('s:src/dsp.cpp#renderOsc'), 'C++ function symbol scanned');
ok(repoIdx.nodes.has('s:docs/GUIDE.md#Architecture'), 'Markdown heading symbol scanned');
ok(repoIdx.nodes.get('f:lib/math.js')?.tests === 1, 'lib/math.js marked tested by tests/math.test.mjs');
ok(repoIdx.nodes.get('f:assets/sample.bin')?.kind === 'data', 'binary sample classified as data');
ok(repoIdx.nodes.get('f:assets/pixel.png')?.kind === 'image', 'png classified as image');

// Measure chunk serving speed over HTTP on the fixture repo
const repoSrv = await startServer({ port: 0, index: repoIdx, watch: false });
let chunkP95Ms = 0;
let chunkMedMs = 0;
try {
  ok(addressOf(repoSrv.server).address === '127.0.0.1', 'server bound strictly to 127.0.0.1');

  const sampleIds = [...repoIdx.chunks.keys()].slice(0, 60);
  await rawRequest(repoSrv, `/atlas/chunk/${encodeURIComponent('system')}`);
  /** @type {number[]} */ const times = [];
  for (const cid of sampleIds) {
    const t0 = performance.now();
    const r = await rawRequest(repoSrv, `/atlas/chunk/${encodeURIComponent(cid)}`, { headers: { 'Accept-Encoding': 'gzip' } });
    times.push(performance.now() - t0);
    ok(r.status === 200 && r.headers['content-encoding'] === 'gzip', `chunk ${cid} gzip 200`);
  }
  times.sort((a, b) => a - b);
  chunkMedMs = nth(times, Math.floor(times.length * 0.5));
  chunkP95Ms = nth(times, Math.floor(times.length * 0.95));
  // Loopback HTTP p95 scaled by machine yardstick (15 ms base allows for OS loopback scheduling)
  const chunkLimit = ys.limit(15);
  ok(chunkP95Ms < chunkLimit, `chunk p95 ${chunkP95Ms.toFixed(2)} ms (limit ${chunkLimit.toFixed(1)} ms)`);

  // ETag + 304 + Brotli check
  const brRes = await rawRequest(repoSrv, `/atlas/chunk/${encodeURIComponent('system')}`, { headers: { 'Accept-Encoding': 'br' } });
  ok(brRes.status === 200 && brRes.headers['content-encoding'] === 'br', 'brotli compression supported');
  const brChunk = readChunk({ body: zlib.brotliDecompressSync(brRes.body) });
  ok(brChunk.id === 'system' && brRes.headers.etag === `"${brChunk.rev}"`, 'brotli payload and ETag match');
  const r304 = await rawRequest(repoSrv, `/atlas/chunk/${encodeURIComponent('system')}`, { headers: { 'If-None-Match': brRes.headers.etag } });
  ok(r304.status === 304 && r304.body.length === 0, 'ETag returns 304 Not Modified');

  // Content tokenization check on lib/math.js
  const mathRes = await rawRequest(repoSrv, `/atlas/content/${encodeURIComponent('f:lib/math.js')}`);
  ok(mathRes.status === 200, 'content of lib/math.js returns 200');
  const mathContent = readContent(mathRes), { lines, spans, classes } = mathContent;
  assert(lines && spans && classes);
  ok(mathContent.type === 'text' && lines.length > 30, 'lib/math.js text lines returned');
  ok(Array.isArray(classes) && classes.join(',') === 'keyword,string,comment,number,name', 'tokenizer classes');
  ok(spans.length > 30, 'tokenizer produced spans');
  const seenClasses = new Set(spans.map(s => classes[s[3]]));
  ok(seenClasses.has('keyword') && seenClasses.has('comment') && seenClasses.has('number') && seenClasses.has('name'), 'tokenizer emits keyword/comment/number/name');

  // Symbol content check
  const symRes = await rawRequest(repoSrv, `/atlas/content/${encodeURIComponent('s:lib/math.js#clamp')}`);
  ok(symRes.status === 200, 'symbol content returns 200');
  const symContent = readContent(symRes);
  ok(symContent.lines?.[0]?.includes('function clamp'), 'symbol content slices right lines');

  // PNG image dimension check
  const pngRes = await rawRequest(repoSrv, `/atlas/content/${encodeURIComponent('f:assets/pixel.png')}`);
  ok(pngRes.status === 200, 'content of assets/pixel.png returns 200');
  const pngContent = readContent(pngRes);
  ok(pngContent.type === 'image' && pngContent.width === 16 && pngContent.height === 12, 'PNG image dimensions parsed (16x12)');

  // Mounted handler test (as tools/serve.mjs will mount atlas(req, res))
  const mounted = createAtlas({ index: repoIdx, watch: false });
  const mountSrv = http.createServer((req, res) => {
    if ((req.url || '').startsWith('/atlas/')) { mounted.atlas(req, res); return; }
    res.writeHead(404); res.end();
  });
  await listening(mountSrv);
  const mSrvObj = { server: mountSrv, port: portOf(mountSrv) };
  const mRes = await rawRequest(mSrvObj, '/atlas/chunk/system');
  ok(mRes.status === 200 && readChunk(mRes).id === 'system', 'mounted atlas(req, res) handler works');
  mounted.close();
  const shut = closed(mountSrv);
  mountSrv.closeAllConnections?.();
  await shut;
} finally {
  await repoSrv.close();
  fs.rmSync(fixtureCopy, { recursive: true, force: true });
}

// =========================================================================
// 2. REAL GIT REPO FIXTURE: GIT LS-FILES, GIT LOG LAYERS, SECURITY, WATCH,
//    LIVE EVENTS, EDIT LATENCY, MOVEDBY, STATIC EXPORT & SOURCE-HTTP
// =========================================================================
const fx = makeGitFixture();
let editEventMs = 0;
let editMoved = 0;
let bigEditMoved = 0;
let staticSearchKB = 0;
try {
  const idx = buildIndex(fx.repo);
  ok(idx.fromGit === true, 'fixture uses real git ls-files and git log');
  verifyIndexInvariants(idx, 'fixture');

  // Untracked, ignored, and escaping symlink MUST be excluded
  ok(!idx.nodes.has('f:src/untracked.js'), 'untracked file excluded by git ls-files');
  ok(!idx.nodes.has('f:ignored.log'), 'ignored file excluded by git ls-files');
  ok(!idx.nodes.has('f:src/escape.txt'), 'symlink escaping repo excluded from index');

  // Single-pass git log layers: age, churn, tests
  const cmdsNode = idx.nodes.get('f:web/cmds.js');
  const dspNode = idx.nodes.get('f:src/dsp.cpp');
  ok(cmdsNode && dspNode, 'fixture files indexed');
  assert(cmdsNode && dspNode);
  ok(cmdsNode.age > dspNode.age, `git age layer: newer (${cmdsNode.age}) > older (${dspNode.age})`);
  ok(cmdsNode.churn > dspNode.churn, `git churn layer: 3 commits (${cmdsNode.churn}) > 1 commit (${dspNode.churn})`);
  ok(cmdsNode.tests === 1 && dspNode.tests === 0, `tests layer: cmds=${cmdsNode.tests}, dsp=${dspNode.tests}`);

  // Start server with file watcher enabled
  const srv = await startServer({ port: 0, index: idx, watch: true, debounceMs: 12 });
  const liveFetch = makeFetchFor(srv);
  try {
    // Path traversal & symlink escape security checks
    const badPaths = [
      '/atlas/content/..%2F..%2Fetc%2Fpasswd',
      '/atlas/content/../../etc/passwd',
      '/atlas/content/%2e%2e%2fREADME.md',
      '/atlas/content//etc/passwd',
      '/atlas/content/f:../secret.txt',
      '/atlas/content/f:src/escape.txt',
      '/atlas/content/f:src/untracked.js',
      '/atlas/chunk/..%2Fpackage.json',
      '/atlas/asset/..%2Fsecret.txt',
    ];
    for (const bp of badPaths) {
      const r = await rawRequest(srv, bp);
      ok(r.status === 404, `security: ${bp} returned ${r.status} (expected 404)`);
    }

    // Post-index symlink swap attack: replace a tracked file with a symlink pointing outside the repo
    const swappedPath = path.join(fx.repo, 'src/swapped.txt');
    fs.unlinkSync(swappedPath);
    fs.symlinkSync(fx.secretFile, swappedPath);
    const swapRes = await rawRequest(srv, `/atlas/content/${encodeURIComponent('f:src/swapped.txt')}`);
    ok(swapRes.status === 404, `security: post-index symlink escape returned ${swapRes.status} (expected 404)`);

    // Content pagination (> 2000 lines)
    const p0 = readContent(await rawRequest(srv, `/atlas/content/${encodeURIComponent('f:src/big.js')}?from=0`));
    const p1 = readContent(await rawRequest(srv, `/atlas/content/${encodeURIComponent('f:src/big.js')}?from=2000`));
    ok(p0.lines?.length === 2000 && p0.total === 2150 && p0.from === 0, 'pagination page 0');
    ok(p1.lines?.length === 150 && p1.total === 2150 && p1.from === 2000, 'pagination page 1');
    ok(p1.spans && p1.spans.length > 0 && p1.spans.every(s => s[0] >= 2000 && s[0] < 2150), 'paginated spans use absolute line indices');

    // Cancelled request handling (abort mid-flight, server remains healthy)
    const ac = new AbortController();
    const abortPromise = rawRequest(srv, `/atlas/content/${encodeURIComponent('f:src/big.js')}`, { signal: ac.signal });
    ac.abort();
    await abortPromise.catch(() => {});
    const afterAbort = await rawRequest(srv, '/atlas/chunk/system');
    ok(afterAbort.status === 200, 'server stays healthy after cancelled request');

    // POST /atlas/live security: reject non-localhost Origin, reject oversized body, accept localhost Origin
    const badOrigin = await rawRequest(srv, '/atlas/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ events: [{ id: 'f:src/dsp.cpp', heat: 1, what: 'x' }] }),
    });
    ok(badOrigin.status === 403, `POST /atlas/live non-localhost origin -> ${badOrigin.status} (expected 403)`);

    const tooBig = await rawRequest(srv, '/atlas/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ events: [{ id: 'x', heat: 1, what: 'a'.repeat(40000) }] }),
    });
    ok(tooBig.status === 413, `POST /atlas/live oversized body -> ${tooBig.status} (expected 413)`);

    // Connect SourceHttp to live server and subscribe via watch() (SSE)
    const liveSource = SourceHttp.create(srv.url, { fetch: liveFetch });
    /** @type {import('../ui/lib/atlas/index.js').LiveEvent[]} */ const liveEvents = [];
    /** @typedef {{ ids: string[], at: number }} Changed */
    /** @type {((c: Changed) => void) | null} */ let resolveChanged = null;
    /** @type {Promise<Changed>} */ const changedPromise = new Promise(r => { resolveChanged = r; });
    const stopWatch = liveSource.watch(
      ids => { if (resolveChanged) { const fn = resolveChanged; resolveChanged = null; fn({ ids, at: performance.now() }); } },
      ev => { liveEvents.push(ev); }
    );
    await new Promise(r => setTimeout(r, 60));

    // POST /atlas/live with file and symbol id resolution
    const livePost = await rawRequest(srv, '/atlas/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({
        events: [
          { file: 'src/dsp.cpp', heat: 0.85, what: 'compile' },
          { id: 's:web/cmds.js#helperFn', heat: 0.6, what: 'run' },
        ],
      }),
    });
    ok(livePost.status === 200, 'POST /atlas/live from localhost accepted');
    await new Promise(r => setTimeout(r, 50));
    ok(liveEvents.some(e => e.id === 'f:src/dsp.cpp' && e.heat === 0.85 && e.what === 'compile'), 'live event resolved file to node id');
    ok(liveEvents.some(e => e.id === 's:web/cmds.js#helperFn' && e.heat === 0.6), 'live event delivered symbol id');

    // File watch + incremental edit latency + movedBy (< 0.01)
    const targetRel = 'src/mod_10.js';
    const targetNode = idx.nodes.get('f:' + targetRel);
    const parentNode = targetNode?.parent;
    assert(parentNode);
    const rootRev = () => { const c = idx.chunk('system'); assert(c); return c.rev; };
    const weightOf = (/** @type {string} */ id) => { const n = idx.nodes.get(id); assert(n); return n.weight; };
    const beforeRects = Object.fromEntries(parentNode.children.map(c => [c.id, { ...c.rect }]));
    const oldRootRev = rootRev();

    const editStart = performance.now();
    fs.appendFileSync(path.join(fx.repo, targetRel), '\nexport function addedLiveFn() { return 99; }\n');
    /** @type {Promise<never>} */ const late = new Promise((_, rej) => setTimeout(() => rej(new Error('SSE changed event timed out')), 2000));
    const changed = await Promise.race([changedPromise, late]);
    editEventMs = changed.at - editStart;
    // fs.watch + debounce + SSE round-trip can take 100-200 ms on a busy OS; scale by yardstick
    const editLimit = ys.limit(250);
    ok(editEventMs < editLimit, `edit -> SSE event took ${editEventMs.toFixed(1)} ms (limit ${editLimit.toFixed(0)} ms)`);
    ok(changed.ids.includes('system') && changed.ids.includes('f:' + targetRel), 'changed ids include edited file and root');
    ok(rootRev() !== oldRootRev, 'ancestor total and rev updated on edit');
    ok(idx.nodes.has('s:src/mod_10.js#addedLiveFn'), 'new symbol added incrementally');

    const afterRects = Object.fromEntries(parentNode.children.map(c => [c.id, { ...c.rect }]));
    editMoved = A.movedBy(beforeRects, afterRects, parentNode.rect);
    ok(editMoved < 0.01, `small edit movedBy=${editMoved.toFixed(5)} (limit 0.01)`);

    // Measure a larger edit (+25% lines) and a step-crossing edit (+120% lines) as well
    fs.appendFileSync(path.join(fx.repo, 'src/mod_11.js'), '\n' + [...Array(10).keys()].map(i => `// extra ${i}`).join('\n') + '\n');
    const upBig = idx.updateFile('src/mod_11.js');
    bigEditMoved = upBig ? upBig.moved : 1;
    ok(bigEditMoved < 0.01, `larger edit movedBy=${bigEditMoved.toFixed(5)} (limit 0.01)`);

    // Step-crossing edit (doubles a file to trigger relayoutRoot) + verify invariants stay intact
    const stepBefore = A.step(weightOf('f:src/mod_12.js'));
    fs.appendFileSync(path.join(fx.repo, 'src/mod_12.js'), '\n' + [...Array(90).keys()].map(i => `// grow ${i}`).join('\n') + '\n');
    const upStep = idx.updateFile('src/mod_12.js');
    ok(A.step(weightOf('f:src/mod_12.js')) > stepBefore, 'step-crossing edit crossed a step boundary');
    ok(upStep && upStep.changedIds.includes('system'), 'step-crossing edit notified root');

    // Removing all symbols from a file keeps tree and chunks consistent
    fs.writeFileSync(path.join(fx.repo, 'src/mod_13.js'), '// plain file with no symbols\n');
    const upNoSym = idx.updateFile('src/mod_13.js');
    ok(upNoSym && upNoSym.changedIds.includes('system'), 'removing all symbols updates cleanly');

    verifyIndexInvariants(idx, 'fixture-after-edit');
    stopWatch();

    // Static export + SourceHttp parity over BOTH live server and static files
    const exportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-export-'));
    try {
      const expRes = await exportStatic({ outDir: exportDir, index: idx });
      staticSearchKB = expRes.searchBytes / 1024;
      ok(expRes.chunks === idx.chunks.size, 'static export wrote every chunk');
      ok(fs.existsSync(path.join(exportDir, 'manifest.json')) && fs.existsSync(path.join(exportDir, 'search.json')), 'manifest and search index written');

      const staticSrv = await startStaticServer(exportDir);
      const staticFetch = makeFetchFor(staticSrv);
      try {
        const staticSource = SourceHttp.create(staticSrv.url, { fetch: staticFetch });

        // Compare chunk, content (file, symbol, image), search, and path between server and static Source
        const [cLive, cStat] = await Promise.all([liveSource.chunk('system'), staticSource.chunk('system')]);
        ok(JSON.stringify(cLive) === JSON.stringify(cStat), 'root chunk identical across server and static');

        const fileId = 'f:web/cmds.js';
        const [fLive, fStat] = await Promise.all([liveSource.content(fileId, 0), staticSource.content(fileId, 0)]);
        assert(fLive.lines && fLive.spans && fStat.lines && fStat.spans);
        ok(fLive.lines.join('\n') === fStat.lines.join('\n') && fLive.spans.length === fStat.spans.length, 'file content identical across server and static');

        const symId = 's:web/cmds.js#helperFn';
        const [sLive, sStat] = await Promise.all([liveSource.content(symId, 0), staticSource.content(symId, 0)]);
        assert(sLive.lines && sLive.spans && sStat.lines && sStat.spans);
        ok(sLive.lines.join('\n') === sStat.lines.join('\n') && sLive.spans.length === sStat.spans.length, 'symbol content identical across server and static');

        const imgId = 'f:assets/icon.svg';
        const [iLive, iStat] = await Promise.all([liveSource.content(imgId, 0), staticSource.content(imgId, 0)]);
        ok(iLive.type === 'image' && iStat.type === 'image' && iLive.width === 64 && iStat.width === 64, 'image content metadata matches');
        assert(iLive.url && iStat.url);
        const [imgRespLive, imgRespStat] = await Promise.all([liveFetch(iLive.url), staticFetch(iStat.url)]);
        ok(imgRespLive.ok && imgRespStat.ok, 'image asset URLs fetch cleanly in both server and static modes');

        const [pLive, pStat] = await Promise.all([liveSource.path(symId), staticSource.path(symId)]);
        ok(JSON.stringify(pLive) === JSON.stringify(pStat) && pLive[0] === 'system', 'path() identical across server and static');

        const [qLive, qStat] = await Promise.all([liveSource.search('helperFn', 10), staticSource.search('helperFn', 10)]);
        ok(qLive.length > 0 && qStat.length > 0 && qLive[0]?.id === symId && qStat[0]?.id === symId, 'search() matches across server and static');

        // Integration check: Space + Scene + Term render a real frame from SourceHttp with zero DOM
        const space = Space.create(staticSource);
        const term = Term.create(80, 24);
        const scene = Scene.create({ space, measure: term.measure, unit: 1 / 8 });
        const win = { w: term.width, h: term.height };
        const view = A.hold({ x: 0, y: 0, w: 1, h: 1 / cStat.aspect }, win);
        scene.build(view, win, 16, { still: true });
        await new Promise(r => setTimeout(r, 80));
        const frame = scene.build(view, win, 16, { still: true });
        term.draw(frame.list);
        ok(frame.holes === 0 && term.plain().includes('src'), 'Space+Scene+Term renders atlas from SourceHttp');
        space.close();
      } finally {
        await staticSrv.close();
      }
    } finally {
      fs.rmSync(exportDir, { recursive: true, force: true });
    }
  } finally {
    await srv.close();
  }
} finally {
  fx.cleanup();
}

// =========================================================================
// 3. SOURCE-HTTP RETRY, ABORT, AND ID-ESCAPING UNIT CHECKS
// =========================================================================
{
  /** @type {string[]} */ const seenUrls = [];
  let calls = 0;
  const mockFetch = asFetch(async url => {
    seenUrls.push(url);
    ++calls;
    if (calls < 3) return new Response('{}', { status: 503 });
    return new Response(JSON.stringify({ v: 1, id: 's:a/b?c#d%20e' }));
  });
  const src = SourceHttp.create('http://127.0.0.1:9999/atlas', { mode: 'server', tries: 3, retryDelay: 5, fetch: mockFetch });
  const c = await src.chunk('s:a/b?c#d%20e');
  ok(calls === 3 && c.id === 's:a/b?c#d%20e', 'source-http retries 503 and succeeds on attempt 3');
  ok(seenUrls[0] === 'http://127.0.0.1:9999/atlas/chunk/s%3Aa%2Fb%3Fc%23d%2520e', 'source-http escapes special chars in id');

  // 404 fails immediately without retry
  let calls404 = 0;
  const src404 = SourceHttp.create('http://127.0.0.1:9999/atlas', {
    mode: 'server', tries: 3, retryDelay: 5,
    fetch: asFetch(async () => { ++calls404; return new Response('{}', { status: 404 }); }),
  });
  let got404 = false;
  try { await src404.chunk('missing'); } catch (e) { got404 = e instanceof Error && 'status' in e && e.status === 404; }
  ok(got404 && calls404 === 1, 'source-http does not retry 404');

  // Abort cancels during retry backoff immediately
  const ac = new AbortController();
  const srcAbort = SourceHttp.create('http://127.0.0.1:9999/atlas', {
    mode: 'server', tries: 4, retryDelay: 2000,
    fetch: asFetch(async () => { setTimeout(() => ac.abort(), 15); return new Response('{}', { status: 503 }); }),
  });
  const t0 = performance.now();
  let aborted = false;
  try { await srcAbort.chunk('x', ac.signal); } catch (e) { aborted = e instanceof Error && e.name === 'AbortError'; }
  ok(aborted && performance.now() - t0 < ys.limit(500), 'source-http aborts retry backoff promptly');

  // EventSource path in source-http.js (browser environment)
  /** @type {{ closed: boolean, url: string, changed: string[] | null, live: import('../ui/lib/atlas/index.js').LiveEvent | null }} */
  const es = { closed: false, url: '', changed: null, live: null };
  /** @type {Map<string, (e: MessageEvent) => unknown>} */ const listeners = new Map();
  const tell = (/** @type {string} */ name, /** @type {object} */ data) => listeners.get(name)?.(new MessageEvent(name, { data: JSON.stringify(data) }));
  // (all that an EventSource has, and says only what the test says)
  class MockES extends EventTarget {
    static CONNECTING = /** @type {const} */ (0);
    static OPEN = /** @type {const} */ (1);
    static CLOSED = /** @type {const} */ (2);
    CONNECTING = MockES.CONNECTING; OPEN = MockES.OPEN; CLOSED = MockES.CLOSED;
    readyState = 1; withCredentials = false; onerror = null; onmessage = null; onopen = null;
    constructor(/** @type {string | URL} */ url) { super(); this.url = es.url = String(url); }
    /** @override @param {string} name @param {EventListenerObject | ((this: EventSource, e: MessageEvent) => unknown) | null} fn */
    addEventListener(name, fn) { if (fn) listeners.set(name, e => typeof fn === 'function' ? fn.call(this, e) : fn.handleEvent(e)); }
    /** @override */
    removeEventListener() {}
    close() { es.closed = true; }
  }
  const srcES = SourceHttp.create('http://127.0.0.1:9999/atlas', { mode: 'server', fetch: mockFetch, EventSource: MockES });
  const stopES = srcES.watch(ids => { es.changed = ids; }, ev => { es.live = ev; });
  tell('changed', { ids: ['system', 'p:core'] });
  tell('live', { id: 'f:src/dsp.cpp', heat: 0.5, what: 'hit' });
  stopES();
  ok(es.url === 'http://127.0.0.1:9999/atlas/events', 'EventSource connects to /events');
  ok(Array.isArray(es.changed) && es.changed.length === 2, 'EventSource delivers changed ids');
  ok(es.live && es.live.id === 'f:src/dsp.cpp' && es.live.heat === 0.5, 'EventSource delivers live event');
  ok(es.closed === true, 'watch() cleanup closes EventSource');
}

// =========================================================================
// SUMMARY REPORT
// =========================================================================
console.log([
  `atlas server: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`} (transport=${USE_TCP ? 'tcp' : 'duplex-http1'}, yardstick=${ys.scale.toFixed(2)}x)`,
  `  fixture idx: ${repoIdx.buildMs.toFixed(1)} ms (< ${buildLimit.toFixed(0)} ms), ${repoIdx.nodes.size} nodes, ${repoIdx.chunks.size} chunks (git=${repoIdx.fromGit})`,
  `  chunk max:  ${repoStats.maxNodes} nodes (<= 600), ${repoStats.maxBytes} B (<= 65536 B)`,
  `  levels 0-1: ${(repoStats.level01Gz / 1024).toFixed(2)} KB gzipped (< 100 KB) across ${1 + repoStats.level1Count} chunks (${(repoStats.level01Raw / 1024).toFixed(1)} KB raw)`,
  `  chunk HTTP: median ${chunkMedMs.toFixed(2)} ms, p95 ${chunkP95Ms.toFixed(2)} ms (< ${ys.limit(15).toFixed(1)} ms)`,
  `  edit -> SSE:${editEventMs.toFixed(1)} ms (< ${ys.limit(250).toFixed(0)} ms), movedBy=${editMoved.toFixed(5)} (larger edit=${bigEditMoved.toFixed(5)}, < 0.01)`,
  `  memory RSS: ${rssMB.toFixed(1)} MB (< 450 MB)`,
  `  static idx: ${staticSearchKB.toFixed(1)} KB (fixture)`,
].join('\n'));

process.exit(failed ? 1 : 0);
