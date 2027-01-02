// Tests, fuzzers, scale benchmarks (40k nodes / 100k links), phone-first & over() Op checks,
// and fixture repository module graph checks for atlas connections (10) and scopes (11).
// Run: perl -e 'alarm 90; exec @ARGV' node tests/atlas-links.test.mjs
// MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Duplex } from 'node:stream';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { buildIndex, MAX_CHUNK_NODES, MAX_CHUNK_BYTES } from '../tools/atlas/index.mjs';
import { buildLinks, CERTAINTY, MIN_CERTAINTY } from '../tools/atlas/links.mjs';
import { match as matchScope, parseScopeQuery } from '../tools/atlas/scope.mjs';
import { startServer } from '../tools/atlas/server.mjs';
import { exportStatic } from '../tools/atlas/export.mjs';
import { yardstick } from './atlas/yardstick.mjs';

/** @typedef {import('../ui/lib/atlas/index.js').Links} Links */
/** @typedef {import('../ui/lib/atlas/index.js').Joined} Joined */
/** @typedef {import('../ui/lib/atlas/index.js').Rect} Rect */
/** @typedef {import('../ui/lib/atlas/index.js').View} View */
/** @typedef {import('../ui/lib/atlas/index.js').Op} Op */
/** @typedef {import('../ui/lib/atlas/links.js').Point} Point */
/** @typedef {import('../ui/lib/atlas/links.js').Routed} Routed */
/** a server that a test asks @typedef {{ port: number, server: http.Server }} Srv */
/** @typedef {{ method?: string | undefined, headers?: http.OutgoingHttpHeaders | undefined, body?: string | undefined }} Asking */

const need = createRequire(import.meta.url);
/** @type {typeof import('../ui/lib/atlas/math.js')} */ const A = need('../ui/lib/atlas/math.js');
/** @type {typeof import('../ui/lib/atlas/links.js')} */ const LinksLib = need('../ui/lib/atlas/links.js');
/** @type {typeof import('../ui/lib/atlas/scope.js')} */ const ScopeLib = need('../ui/lib/atlas/scope.js');
/** @type {typeof import('../ui/lib/atlas/source-http.js')} */ const SourceHttp = need('../ui/lib/atlas/source-http.js');
/** @type {typeof import('../ui/lib/atlas/space.js')} */ const Space = need('../ui/lib/atlas/space.js');
/** @type {typeof import('../ui/lib/atlas/scene.js')} */ const Scene = need('../ui/lib/atlas/scene.js');
/** @type {typeof import('../ui/lib/atlas/term.js')} */ const Term = need('../ui/lib/atlas/term.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE_ROOT = path.join(ROOT, 'tests/fixtures/atlas');
const ys = yardstick();
const suiteT0 = performance.now();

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

/** what a loop inside a list reads of it, which is there @template T @param {ArrayLike<T>} l @param {number} i */
const nth = (l, i) => { const v = l[i]; if (v === undefined) throw new Error('nothing at ' + i); return v; };

/** @param {string} name @param {number} t0 */
function logPart(name, t0, extra = '') {
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`[part] ${name}: ${ms} ms${extra ? ' (' + extra + ')' : ''}`);
}

/** Deterministic xorshift32 PRNG for reproducible fuzzing. @param {number} seed */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** @param {number[]} arr @param {number} p */
function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return nth(s, Math.min(s.length - 1, Math.floor((p / 100) * (s.length - 1))));
}

// =========================================================================
// HTTP / DUPLEX TRANSPORT HELPERS (never hangs if sandbox blocks sockets)
// =========================================================================
const portOf = (/** @type {http.Server} */ s) => { const a = s.address(); assert(a && typeof a === 'object'); return a.port; };
const codeOf = (/** @type {unknown} */ e) => e instanceof Error && 'code' in e && typeof e.code === 'string' ? e.code : '';

async function probeTcpLoopback() {
  const s = http.createServer((_q, r) => r.end('ok'));
  try {
    /** @type {Promise<void>} */ const up = new Promise((resolve, reject) => {
      s.once('error', reject);
      s.listen(0, '127.0.0.1', () => { s.off('error', reject); resolve(); });
    });
    await up;
  } catch (e) {
    return { canBind: false, canTcp: false, reason: codeOf(e) || String(e) };
  }
  const port = portOf(s);
  try {
    await new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/' }, res => { res.resume(); res.on('end', resolve); });
      req.on('error', reject);
    });
    return { canBind: true, canTcp: true, reason: '' };
  } catch (e) {
    const code = codeOf(e);
    if (code === 'EPERM' || code === 'EACCES') return { canBind: true, canTcp: false, reason: code };
    return { canBind: true, canTcp: false, reason: String(e) };
  } finally {
    /** @type {Promise<void>} */ const down = new Promise(r => { s.close(() => r()); if (s.closeAllConnections) s.closeAllConnections(); });
    await down;
  }
}

/** @returns {[Duplex, Duplex]} */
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

const NET = await probeTcpLoopback();

/** @param {Srv} srv @param {string} reqPath @param {Asking} [opts] @returns {Promise<{ status: number | undefined, headers: http.IncomingHttpHeaders, body: Buffer }>} */
function rawRequest(srv, reqPath, opts = {}) {
  return new Promise((resolve, reject) => {
    /** @type {http.RequestOptions} */ const reqOpts = {
      host: '127.0.0.1',
      port: srv.port,
      method: opts.method || 'GET',
      path: reqPath,
      headers: opts.headers || {},
    };
    if (!NET.canTcp) {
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
    if (opts.body !== undefined) req.write(opts.body);
    req.end();
  });
}

/** fetch, as far as source-http.js asks it @param {Srv} srv @returns {typeof fetch} */
function makeFetchFor(srv) {
  return async (url, init = {}) => {
    const u = new URL(url instanceof Request ? url.url : url);
    const res = await rawRequest(srv, u.pathname + u.search, {
      method: init.method || 'GET',
      headers: Object.fromEntries(new Headers(init.headers)),
      body: typeof init.body === 'string' ? init.body : undefined,
    });
    return new Response(new Uint8Array(res.body), { status: Number(res.status) });
  };
}

/** @param {string} dir @returns {Promise<Srv & { url: string, close(): Promise<void> }>} */
function startStaticServer(dir) {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const abs = path.resolve(dir, rel);
    if (!abs.startsWith(path.resolve(dir))) { res.writeHead(403); res.end(); return; }
    fs.readFile(abs, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': abs.endsWith('.json') ? 'application/json' : 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      const port = portOf(server);
      resolve({
        server,
        port,
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise(r => { server.close(() => r()); if (server.closeAllConnections) server.closeAllConnections(); }),
      });
    });
  });
}

/** @param {Routed[]} routes @param {Rect[]} nameRects */
function countNameCrossings(routes, nameRects) {
  let hits = 0;
  for (const { points: pts } of routes) {
    for (let j = 0; j + 1 < pts.length; ++j) {
      const a = nth(pts, j), b = nth(pts, j + 1);
      for (const nr of nameRects) {
        if (LinksLib.segHitsRect(a[0], a[1], b[0], b[1], nr, 0)) ++hits;
      }
    }
  }
  return hits;
}

/**
 * Finite move-ratio metric: largest movement of any point of the curve divided by
 * (largest movement of its endpoint rectangles + 1 px). Always finite.
 * @param {Routed[]} routesA @param {Routed[]} routesB @param {Map<string, Rect>} rectsA @param {Map<string, Rect>} rectsB
 */
function maxFiniteMoveRatio(routesA, routesB, rectsA, rectsB) {
  let worst = 0;
  const mapB = new Map(routesB.map(r => [`${r.dir}|${r.from}|${r.to}`, r]));
  for (const ra of routesA) {
    const rb = mapB.get(`${ra.dir}|${ra.from}|${ra.to}`);
    if (!rb) return 9999;
    const pa = ra.points, pb = rb.points;
    let maxPtMove = 0;
    const n = Math.min(pa.length, pb.length);
    for (let j = 0; j < n; ++j) {
      const a = nth(pa, j), b = nth(pb, j), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d > maxPtMove) maxPtMove = d;
    }
    if (pa.length !== pb.length) maxPtMove += 1000; // penalize point-count mismatch finitely
    // Largest movement of either endpoint rectangle (all 4 corners)
    let maxEndMove = 0;
    for (const eid of [ra.from, ra.to]) {
      const a = rectsA.get(eid), b = rectsB.get(eid);
      if (!a || !b) continue;
      maxEndMove = Math.max(
        maxEndMove,
        Math.hypot(b.x - a.x, b.y - a.y),
        Math.hypot(b.x + b.w - (a.x + a.w), b.y - a.y),
        Math.hypot(b.x - a.x, b.y + b.h - (a.y + a.h)),
        Math.hypot(b.x + b.w - (a.x + a.w), b.y + b.h - (a.y + a.h))
      );
    }
    const ratio = maxPtMove / (maxEndMove + 1);
    if (ratio > worst) worst = ratio;
  }
  return worst;
}

/** @param {Rect} a @param {Rect} b */
function rectsOverlap(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

// =========================================================================
// 1. FIXTURE REPOSITORY LINKS, INCREMENTAL UPDATE, AND MODULE GRAPH
// =========================================================================
const p1T0 = performance.now();
// Copy fixture to a non-git temp dir so buildIndex walks all fixture files even before commit.
const fixtureCopy = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-links-copy-'));
process.on('exit', () => { try { fs.rmSync(fixtureCopy, { recursive: true, force: true }); } catch {} });
fs.cpSync(FIXTURE_ROOT, fixtureCopy, { recursive: true });
const repoIdx = buildIndex(fixtureCopy);
const repoLinks = buildLinks(repoIdx);
const repoStats = repoLinks.stats();
const repoAll = repoLinks.all();

ok(repoAll.v === 1 && typeof repoAll.rev === 'string' && repoAll.rev.length > 0, 'fixture repo Links has v=1 and rev');
ok(repoAll.from.length === repoAll.to.length && repoAll.from.length === repoAll.n.length && repoAll.from.length === repoAll.kind.length, 'Links column lengths match');
ok(repoStats.edges >= 12, `fixture repo extracted ${repoStats.edges} verified edges`);

for (const k of ['import', 'script', 'include', 'cmake', 'test']) {
  ok((repoStats.byKind[k] || 0) > 0, `fixture repo has '${k}' links (count=${repoStats.byKind[k] || 0})`);
}

let badId = 0, selfLoop = 0;
for (const id of repoAll.ids) {
  if (!repoIdx.nodes.has(id)) ++badId;
}
for (let e = 0; e < repoAll.from.length; ++e) {
  if (repoAll.from[e] === repoAll.to[e]) ++selfLoop;
}
ok(badId === 0, `all link endpoint ids exist in index (bad=${badId})`);
ok(selfLoop === 0, `zero self-loops (found=${selfLoop})`);

const hasEdge = (/** @type {Links} */ linksObj, /** @type {string} */ fromId, /** @type {string} */ toId, /** @type {string} */ kind) => {
  const fi = linksObj.ids.indexOf(fromId);
  const ti = linksObj.ids.indexOf(toId);
  if (fi < 0 || ti < 0) return false;
  for (let e = 0; e < linksObj.from.length; ++e) {
    if (linksObj.from[e] === fi && linksObj.to[e] === ti && (!kind || linksObj.kinds[nth(linksObj.kind, e)] === kind)) return true;
  }
  return false;
};
ok(hasEdge(repoAll, 'f:lib/index.mjs', 'f:lib/math.js', 'import'), 'JS/MJS import and require link found (index.mjs -> math.js)');
ok(hasEdge(repoAll, 'f:web/app.js', 'f:lib/math.js', 'import'), 'cross-folder import link found (web/app.js -> lib/math.js)');
ok(hasEdge(repoAll, 'f:web/index.html', 'f:web/app.js', 'script'), 'HTML <script src> link found (index.html -> app.js)');
ok(hasEdge(repoAll, 'f:web/app.js', 'f:web/worker.js', 'script'), 'Worker link found (app.js -> worker.js)');
ok(hasEdge(repoAll, 'f:web/worker.js', 'f:web/helper.js', 'script'), 'importScripts link found (worker.js -> helper.js)');
ok(hasEdge(repoAll, 'f:src/filter.cpp', 'f:src/filter.h', 'include'), 'C++ #include link found (filter.cpp -> filter.h)');
ok(hasEdge(repoAll, 'f:src/filter.cpp', 'f:src/dsp.h', 'include'), 'C++ #include link found (filter.cpp -> dsp.h)');
ok(hasEdge(repoAll, 'f:src/dsp.cpp', 'f:CMakeLists.txt', 'cmake'), 'CMake source -> target link found (dsp.cpp -> CMakeLists.txt)');
ok(hasEdge(repoAll, 'f:CMakeLists.txt', 'f:cmake/warnings.cmake', 'include'), 'CMake include link found');
ok(hasEdge(repoAll, 'f:tests/math.test.mjs', 'f:lib/math.js', 'test'), 'JS test -> tested file link found');
ok(hasEdge(repoAll, 'f:tests/dsp.test.cpp', 'f:src/dsp.h', 'test'), 'C++ test -> header link found');

/** @type {{ rel: string, ms: number }[]} */ const updateTimes = [];
const updateLimit = ys.limit(20);
for (const rel of ['lib/math.js', 'web/app.js', 'src/dsp.cpp', 'CMakeLists.txt']) {
  const u = repoLinks.updateFile(rel);
  updateTimes.push({ rel, ms: u.ms });
  ok(u.changed && u.ms < updateLimit, `incremental updateFile(${rel}) took ${u.ms.toFixed(2)} ms (< ${updateLimit.toFixed(1)} ms)`);
}

const prodNodes = [...repoIdx.nodes.values()].filter(n => n.kind === 'product');
const prodModules = prodNodes.map(n => ({ id: n.id, size: n.size }));
const prodLinks = repoLinks.between();
const realBetween = LinksLib.between(prodLinks, prodModules);
const realMatrix = LinksLib.matrix(prodLinks, prodModules);

ok(realMatrix.order.length === prodModules.length, 'matrix order covers all fixture groups');
ok(realMatrix.belowWeight + realMatrix.aboveWeight === realMatrix.totalWeight, 'matrix weight accounting exact');
ok(realMatrix.belowWeight >= realMatrix.aboveWeight, 'matrix puts majority of fixture links below the diagonal');
{
  /** @type {Map<string, number>} */ const normOut = new Map();
  let againstCount = 0;
  for (const e of realBetween.edges) {
    if (e.against) ++againstCount;
    else {
      ok(e.n > e.expected, `between normal edge ${e.from}->${e.to} exceeds expected (${e.n} > ${e.expected})`);
      normOut.set(e.from, (normOut.get(e.from) || 0) + 1);
    }
  }
  for (const [m, c] of normOut) ok(c <= 2, `module ${m} has ${c} <= 2 normal outgoing links`);
  const matrixAbove = realMatrix.cells.filter(c => c.above).length;
  ok(againstCount === matrixAbove, `between() includes all ${matrixAbove} anti-layer cycle edges`);
}

// Test roll() + route() on fixture repository treemap geometry
{
  const rootChunk = repoIdx.chunk('system');
  assert(rootChunk);
  const win = { w: 1280, h: 720 };
  const view = A.hold({ x: 0, y: 0, w: 1, h: 1 / rootChunk.aspect }, win, { share: 0.94 });
  /** @type {Map<string, import('../ui/lib/atlas/links.js').Named>} */ const prodRects = new Map();
  /** @type {Rect[]} */ const prodNameRects = [];
  for (let i = 1; i < rootChunk.ids.length; ++i) {
    const id = nth(rootChunk.ids, i);
    if (!id.startsWith('p:')) continue;
    const r = {
      x: nth(rootChunk.rects, 4 * i),
      y: nth(rootChunk.rects, 4 * i + 1) / rootChunk.aspect,
      w: nth(rootChunk.rects, 4 * i + 2),
      h: nth(rootChunk.rects, 4 * i + 3) / rootChunk.aspect,
    };
    const sr = A.place(view, r);
    const nr = { x: sr.x + 0.08 * sr.w, y: sr.y + 0.14 * sr.h, w: 0.84 * sr.w, h: 0.72 * sr.h };
    prodRects.set(id, { ...sr, nameRect: nr });
    prodNameRects.push(nr);
  }
  /** @type {Map<string, string>} */ const parentMap = new Map();
  for (const n of repoIdx.nodes.values()) if (n.parent) parentMap.set(n.id, n.parent.id);

  const chosenProd = 'p:lib';
  const libLinks = repoLinks.forNode(chosenProd);
  assert(libLinks);
  const rolled = LinksLib.roll(libLinks, prodRects, chosenProd, { parentOf: parentMap });
  const inC = rolled.filter(x => x.dir === 'in').length;
  const outC = rolled.filter(x => x.dir === 'out').length;
  ok(inC <= 12 && outC <= 12 && rolled.length <= 24 && rolled.length > 0, `fixture roll(p:lib) within limits (${inC} in, ${outC} out)`);
  ok(rolled.every(x => x.under >= 1), 'rolled-up links to closed groups report under >= 1');

  const routed = LinksLib.route(rolled, prodRects, win, { chosen: chosenProd, names: prodNameRects, view });
  ok(routed.length === rolled.length && routed.length > 0, `routed all ${routed.length} fixture group links`);
  ok(routed.every(r => r.points.length === LinksLib.CURVE_POINTS), `every fixture route has fixed ${LinksLib.CURVE_POINTS} points`);
  ok(countNameCrossings(routed, prodNameRects) === 0, 'zero name-rect crossings on fixture group map');

  const betweenRouted = LinksLib.route(realBetween.edges, prodRects, win, { names: prodNameRects, view });
  ok(betweenRouted.length === realBetween.edges.length, 'routed all fixture between() module links');
  ok(countNameCrossings(betweenRouted, prodNameRects) === 0, 'zero name-rect crossings on fixture between() routes');
}
logPart('1. fixture repo links & module graph', p1T0, `${repoStats.edges} edges`);

// =========================================================================
// 2. MADE-UP GRAPH UNIT TESTS + HYSTERESIS + MORPHING
// =========================================================================
const p2T0 = performance.now();
{
  const ids = ['root', 'a', 'b', 'c', ...[...Array(30).keys()].map(i => `in${i}`), ...[...Array(25).keys()].map(i => `out${i}`)];
  /** @type {number[]} */ const from = [], /** @type {number[]} */ to = [], /** @type {number[]} */ n = [], /** @type {number[]} */ kind = [];
  for (let i = 0; i < 30; ++i) { from.push(4 + i); to.push(1); n.push(i + 1); kind.push(0); }
  for (let i = 0; i < 25; ++i) { from.push(1); to.push(34 + i); n.push(i + 1); kind.push(0); }
  /** @type {Links} */ const synth = { v: 1, rev: 'r1', ids, from, to, n, kind, kinds: ['import'] };
  const drawn = new Set(ids);
  const rolled = LinksLib.roll(synth, drawn, 'a');
  const ins = rolled.filter(x => x.dir === 'in');
  const outs = rolled.filter(x => x.dir === 'out');
  ok(ins.length === 12 && outs.length === 12, 'roll caps at 12 in and 12 out');
  ok(rolled.more.in === 18 && rolled.more.out === 13, `roll counts remaining (in=${rolled.more.in}, out=${rolled.more.out})`);
  ok(ins[0]?.id === 'in29' && ins[0].n === 30 && ins[11]?.id === 'in18', 'roll keeps 12 heaviest incoming');
  ok(outs[0]?.id === 'out24' && outs[0].n === 25 && outs[11]?.id === 'out13', 'roll keeps 12 heaviest outgoing');
  ok(ins.every(x => x.under === 0) && outs.every(x => x.under === 0), 'directly drawn targets have under=0');

  /** @type {Map<string, string>} */ const parentOf = new Map();
  for (let i = 0; i < 10; ++i) parentOf.set(`in${i}`, 'closedF');
  const drawnClosed = new Set(['a', 'closedF', 'in10', 'in11']);
  const rolledClosed = LinksLib.roll(synth, drawnClosed, 'a', { parentOf });
  const cf = rolledClosed.find(x => x.id === 'closedF');
  ok(cf && cf.dir === 'in' && cf.under === 10 && cf.n === 55, 'closed folder rolls up 10 ends with summed weight 55');

  /** @type {Links} */ const dagLinks = {
    v: 1, rev: 'd1',
    ids: ['app', 'mid', 'core', 'base'],
    from: [0, 0, 1, 2],
    to:   [1, 2, 2, 3],
    n:    [10, 5, 20, 30],
    kind: [0, 0, 0, 0],
    kinds: ['import'],
  };
  const dagMat = LinksLib.matrix(dagLinks, ['app', 'mid', 'core', 'base']);
  const dagBet = LinksLib.between(dagLinks, ['app', 'mid', 'core', 'base']);
  ok(dagMat.aboveWeight === 0 && dagMat.blocks.length === 0, 'pure DAG has zero above-diagonal edges and zero cycle blocks');
  ok(dagBet.cycles.length === 0, 'pure DAG has zero Tarjan cycles');
  ok(dagBet.layers['base'] === 0 && dagBet.layers['core'] === 1 && dagBet.layers['mid'] === 2 && dagBet.layers['app'] === 3, 'DAG layers computed exact from foundation sink');

  /** @type {Links} */ const cycLinks = {
    v: 1, rev: 'c1',
    ids: ['top', 'mid', 'low', 'aux1', 'aux2'],
    from: [0, 0, 0, 1, 2, 2, 2],
    to:   [1, 3, 4, 2, 0, 3, 4],
    n:    [80, 70, 60, 90, 1, 50, 40],
    kind: [0, 0, 0, 0, 0, 0, 0],
    kinds: ['import'],
  };
  const cycBet = LinksLib.between(cycLinks, ['top', 'mid', 'low', 'aux1', 'aux2']);
  const cycMat = LinksLib.matrix(cycLinks, ['top', 'mid', 'low', 'aux1', 'aux2']);
  ok(cycBet.cycles.length === 1 && cycBet.cycles[0]?.length === 3, 'Tarjan finds exact 3-node cycle {top, mid, low}');
  ok(cycMat.blocks.length === 1 && cycMat.aboveWeight === 1, 'Held-Karp cycle order places only weight-1 back-edge above diagonal');
  ok(cycBet.edges.some(e => e.from === 'low' && e.to === 'top' && e.against === true), 'between() always includes tiny anti-layer back-edge');

  // Route bundling, determinism, hysteresis (BACK = 0.86), and smooth curve morphing
  const boxes = {
    src:  { x: 40,  y: 200, w: 120, h: 80 },
    obs:  { x: 240, y: 120, w: 180, h: 240 },
    dst1: { x: 520, y: 120, w: 120, h: 60 },
    dst2: { x: 520, y: 210, w: 120, h: 60 },
    dst3: { x: 520, y: 300, w: 120, h: 60 },
  };
  const nRects = Object.values(boxes).map(r => ({ x: r.x + 8, y: r.y + 8, w: r.w - 16, h: r.h - 16 }));
  /** @type {Joined[]} */ const reqs = [
    { id: 'dst1', dir: 'out', n: 10, kinds: ['import'], under: 0 },
    { id: 'dst2', dir: 'out', n: 8,  kinds: ['import'], under: 0 },
    { id: 'dst3', dir: 'out', n: 6,  kinds: ['import'], under: 0 },
  ];
  const r1 = LinksLib.route(reqs, boxes, { w: 800, h: 500 }, { chosen: 'src', names: nRects });
  const r2 = LinksLib.route(reqs, boxes, { w: 800, h: 500 }, { chosen: 'src', names: nRects });
  ok(JSON.stringify(r1) === JSON.stringify(r2), 'route() is bit-for-bit deterministic');
  ok(countNameCrossings(r1, nRects) === 0, 'route() avoids large blocking obstacle name rectangle completely');
  ok(r1.some(r => r.trunk > 0.2), `route() bundles parallel links along shared border trunk (trunks=${r1.map(r => r.trunk).join(',')})`);
  ok(r1.every(r => r.points.length === LinksLib.CURVE_POINTS), `every route emits fixed ${LinksLib.CURVE_POINTS} points`);

  // Hysteresis test: slight shift of competing route's obstacle (so old route stays valid & within 1/BACK cost)
  // must NOT flip the committed route; only a > 14% improvement switches, and morphs smoothly over 180 ms.
  /** @type {import('../ui/lib/atlas/links.js').State} */ const state = new Map();
  const hBoxes1 = {
    a:   { x: 40,  y: 200, w: 80, h: 80 },
    mid: { x: 200, y: 185, w: 100, h: 110 }, // top border at 185 (shorter detour than bottom at 295)
    b:   { x: 380, y: 200, w: 80, h: 80 },
  };
  /** @type {Joined[]} */ const hReq = [{ id: 'b', dir: 'out', n: 5, kinds: ['import'], under: 0 }];
  const hr1 = LinksLib.route(hReq, hBoxes1, { w: 600, h: 500 }, { chosen: 'a', state, dt: 16 });
  // Shrink obstacle from the BOTTOM only (top stays at 185 so committed top route remains 100% valid),
  // making the bottom route ~4% shorter (< 14% BACK threshold): committed top route must hold!
  const hBoxes2 = {
    a:   { x: 40,  y: 200, w: 80, h: 80 },
    mid: { x: 200, y: 185, w: 100, h: 85 },
    b:   { x: 380, y: 200, w: 80, h: 80 },
  };
  const hr2 = LinksLib.route(hReq, hBoxes2, { w: 600, h: 500 }, { chosen: 'a', state, dt: 16 });
  const midY = (/** @type {Routed[]} */ l) => nth(nth(l, 0).points, 12)[1], midY1 = midY(hr1), midY2 = midY(hr2);
  ok(Math.abs(midY2 - midY1) < 2, `hysteresis (BACK=${LinksLib.ROUTE_BACK}) holds route steady on tiny obstacle change (dy=${Math.abs(midY2 - midY1).toFixed(2)} px)`);

  // Now move obstacle completely out of the way (> 14% improvement): route switches and morphs smoothly across frames!
  const hBoxes3 = {
    a:   { x: 40,  y: 200, w: 80, h: 80 },
    mid: { x: 200, y: 20,  w: 100, h: 60 },
    b:   { x: 380, y: 200, w: 80, h: 80 },
  };
  const hr3a = LinksLib.route(hReq, hBoxes3, { w: 600, h: 500 }, { chosen: 'a', state, dt: 45 });
  const hr3b = LinksLib.route(hReq, hBoxes3, { w: 600, h: 500 }, { chosen: 'a', state, dt: 180 });
  ok(hr3a[0]?.morphing === true && hr3b[0]?.morphing === false, 'route switches via smooth morph across frames and settles');

  // Direct morph() interpolation test
  /** @type {Point[]} */ const mA = [...Array(25).keys()].map(i => [i * 10, 100]);
  /** @type {Point[]} */ const mB = [...Array(25).keys()].map(i => [i * 10, 200]);
  const mMid = LinksLib.morph(mA, mB, 0.5);
  ok(mMid.length === 25 && Math.abs(nth(mMid, 12)[1] - 150) < 1e-9, 'morph() interpolates same-length curves smoothly at t=0.5');
}
logPart('2. unit tests, hysteresis & morph', p2T0);

// =========================================================================
// 3. PHONE-FIRST (390x844) & PURE over(shown, win, links, opts) TESTS (NO PAGE)
// =========================================================================
const p3T0 = performance.now();
{
  const phoneWin = { w: 390, h: 844 };
  const deskWin = { w: 1280, h: 720 };
  const measure = (/** @type {string} */ t, /** @type {number} */ w) => t.length * (w >= 600 ? 0.6 : 0.55);

  // Build synthetic graph with 9 incoming and 4 outgoing links on 'chosen'
  const sIds = ['chosen', ...[...Array(4).keys()].map(i => `u${i}`), ...[...Array(9).keys()].map(i => `v${i}`)];
  /** @type {number[]} */ const sFrom = [], /** @type {number[]} */ sTo = [], /** @type {number[]} */ sN = [], /** @type {number[]} */ sK = [];
  for (let i = 0; i < 4; ++i) { sFrom.push(0); sTo.push(1 + i); sN.push(10 - i); sK.push(0); }
  for (let i = 0; i < 9; ++i) { sFrom.push(5 + i); sTo.push(0); sN.push(12 - i); sK.push(1); }
  /** @type {Links} */ const sLinks = { v: 1, rev: 'ph1', ids: sIds, from: sFrom, to: sTo, n: sN, kind: sK, kinds: ['import', 'global'] };

  const idOf = (/** @type {Op} */ q) => 'id' in q && q.id || '';
  const lineIds = (/** @type {Op[]} */ l) =>
    new Set(l.map(idOf).filter(id => id.startsWith('link:') && !id.includes('count:') && !id.endsWith(' end')));

  // Words-first phone summary: "Uses 4, used by 9", at most 5 lines, rest counted (4 + 9 - 5 = 8 more)
  const sum = LinksLib.summary(sLinks, 'chosen', { drawn: sIds });
  ok(sum.headline.startsWith('Uses 4, used by 9'), `phone summary words first: "${sum.headline}"`);
  ok(sum.lines.length === 5 && sum.more === 8, `phone summary caps at 5 lines and counts 8 more (lines=${sum.lines.length}, more=${sum.more})`);

  // Lay out the 14 boxes on a 390x844 phone viewport (with bottom thumb bar = 56, top = 0)
  const weights = sIds.map((_, i) => 50 + (i % 5) * 30);
  const laidPhone = A.strips(weights, { x: 10, y: 40, w: 370, h: 700 });
  const shownPhone = sIds.map((id, i) => {
    const r = nth(laidPhone, i);
    return { id, name: id, kind: 'code', depth: 1, near: false, size: weights[i],
      x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - 8 };
  });
  const phoneNameRects = shownPhone.map(s => {
    const mx = Math.min(0.06 * s.w, 6), my = Math.min(0.06 * s.h, 6);
    return { x: s.x + mx, y: s.y + my, w: s.w - 2 * mx, h: s.h - 2 * my };
  });

  const phoneOps = LinksLib.over(shownPhone, phoneWin, sLinks, {
    chosen: 'chosen', measure, ground: 'paper', bottom: 56,
  });
  ok(Array.isArray(phoneOps) && phoneOps.length > 0, `over() produced ${phoneOps.length} Ops on 390x844 phone`);
  ok(phoneOps.every(q => q.op === 'rect' || q.op === 'text'), 'over() emits only scene rect and text Ops (gl.js compatible)');
  const phoneLineIds = lineIds(phoneOps);
  ok(phoneLineIds.size <= 5 && phoneLineIds.size > 0, `phone over() draws at most 5 lines (got ${phoneLineIds.size})`);

  const phoneTexts = phoneOps.filter(q => q.op === 'text');
  ok(phoneTexts.some(q => q.text.includes('Uses 4, used by 9')), 'phone over() includes words-first "Uses 4, used by 9" summary');
  ok(phoneTexts.every(q => q.size >= 11), `every phone text/count op is >= 11 px (min=${Math.min(...phoneTexts.map(q => q.size))})`);

  // Verify ZERO text/count ops from over() overlap any drawn name rectangle!
  let textOverlap = 0;
  for (const t of phoneTexts) {
    const tb = { x: t.x, y: t.y - t.size, w: measure(t.text, t.weight) * t.size, h: t.size * 1.2 };
    for (const nr of phoneNameRects) if (rectsOverlap(tb, nr)) ++textOverlap;
  }
  ok(textOverlap === 0, `zero over() count/summary text overlaps with name rects on 390x844 phone (got ${textOverlap})`);

  // Desktop over() draws all 13 links (within 12+12 cap) and works across all 3 grounds (paper, white, black)
  const laidDesk = A.strips(weights, { x: 16, y: 40, w: 1248, h: 640 });
  const shownDesk = sIds.map((id, i) => {
    const r = nth(laidDesk, i);
    return { id, name: id, kind: 'code', depth: 1, near: false, size: weights[i],
      x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - 8 };
  });
  for (const ground of /** @type {const} */ (['paper', 'white', 'black'])) {
    const ops = LinksLib.over(shownDesk, deskWin, sLinks, { chosen: 'chosen', measure, ground });
    const lIds = lineIds(ops);
    ok(lIds.size === 13 && ops.filter(q => q.op === 'text').every(q => q.size >= 11), `desktop over(ground=${ground}) draws all 13 lines with text >= 11 px`);
  }

  // End-to-end headless render check in Node: Space + Scene + Links.over + Term (no DOM!)
  const realRootChunk = repoIdx.chunk('system');
  assert(realRootChunk);
  /** what the index has of it @template T @param {T} x */
  const had = x => { if (!x) throw new Error('not in the index'); return x; };
  /** @type {import('../ui/lib/atlas/index.js').Source} */ const memSource = {
    root: 'system',
    chunk: async (/** @type {string} */ id) => had(repoIdx.chunk(id)),
    content: async (/** @type {string} */ id) => { const c = had(await repoIdx.readContent(id, 0)); if (c.type === 'none') throw new Error('no picture'); return c; },
    search: async (/** @type {string} */ q) => repoIdx.search(q),
    path: async (/** @type {string} */ id) => had(repoIdx.path(id)),
  };
  const space = Space.create(memSource);
  try {
    const term = Term.create(100, 30);
    const scene = Scene.create({ space, measure: term.measure, unit: 1 / 8 });
    const twin = { w: term.width, h: term.height };
    const tview = A.hold({ x: 0, y: 0, w: 1, h: 1 / realRootChunk.aspect }, twin);
    scene.build(tview, twin, 16, { still: true });
    await new Promise(r => setTimeout(r, 30));
    const frame = scene.build(tview, twin, 16, { still: true });
    const overOps = LinksLib.over(scene.shown, twin, prodLinks, {
      mode: 'between', view: tview, measure: term.measure, list: frame.list, unit: 1 / 8,
    });
    ok(overOps.length > 0 && overOps.every(q => q.op === 'rect' || q.op === 'text'), 'over() integrates with real Space+Scene in Node');
    term.draw(frame.list.concat(overOps));
    ok(term.plain().length > 0, 'Term renderer draws scene + over() Ops cleanly with no page');
  } finally {
    space.close();
  }
}
logPart('3. phone-first & over() Op emitter', p3T0);

// =========================================================================
// 4. RANDOM GRAPH FUZZ TESTS (roll, matrix, between, route + finite <= 3x move ratio)
// =========================================================================
const p4T0 = performance.now();
const rng = makeRng(0x58811042);

let rollFuzzCases = 0;
for (let trial = 0; trial < 150; ++trial) {
  const N = 8 + Math.floor(rng() * 140);
  const E = Math.floor(N * (1 + rng() * 4));
  const ids = [...Array(N).keys()].map(i => `n${i}`);
  /** @type {Map<string, string>} */ const parentOf = new Map();
  for (let i = 1; i < N; ++i) parentOf.set(nth(ids, i), nth(ids, Math.floor(rng() * i)));
  /** @type {number[]} */ const from = [], /** @type {number[]} */ to = [], /** @type {number[]} */ n = [], /** @type {number[]} */ kind = [];
  const kinds = ['import', 'global', 'command', 'test'];
  for (let e = 0; e < E; ++e) {
    const u = Math.floor(rng() * N), v = Math.floor(rng() * N);
    if (u === v) continue;
    from.push(u); to.push(v);
    n.push(1 + Math.floor(rng() * 20));
    kind.push(Math.floor(rng() * kinds.length));
  }
  /** @type {Links} */ const graph = { v: 1, rev: 'f' + trial, ids, from, to, n, kind, kinds };
  const chosen = nth(ids, Math.floor(rng() * N));
  const drawn = new Set([chosen]);
  for (const id of ids) if (rng() < 0.4) drawn.add(id);

  const res = LinksLib.roll(graph, drawn, chosen, { parentOf });
  const res2 = LinksLib.roll(graph, drawn, chosen, { parentOf });
  const ins = res.filter(x => x.dir === 'in');
  const outs = res.filter(x => x.dir === 'out');

  ok(ins.length <= 12 && outs.length <= 12 && res.length <= 24, `roll fuzz #${trial} respects 12/12 limits`);
  ok(ins.length + res.more.in === res.total.in && outs.length + res.more.out === res.total.out, `roll fuzz #${trial} rest counts exact`);
  ok(JSON.stringify(res) === JSON.stringify(res2), `roll fuzz #${trial} deterministic`);

  const chosenAnc = new Set([chosen]);
  for (let up = parentOf.get(chosen); up !== undefined; up = parentOf.get(up)) chosenAnc.add(up);
  for (const item of res) {
    ok(drawn.has(item.id) && !chosenAnc.has(item.id), `roll fuzz #${trial} target ${item.id} is drawn and outside chosen ancestors`);
  }
  for (let i = 1; i < ins.length; ++i) ok(nth(ins, i - 1).n >= nth(ins, i).n, `roll fuzz #${trial} in sorted desc`);
  for (let i = 1; i < outs.length; ++i) ok(nth(outs, i - 1).n >= nth(outs, i).n, `roll fuzz #${trial} out sorted desc`);
  ++rollFuzzCases;
}

let matrixFuzzCases = 0;
for (let trial = 0; trial < 150; ++trial) {
  const M = 3 + Math.floor(rng() * 22);
  const mods = [...Array(M).keys()].map(i => ({ id: `m${i}`, size: 10 + Math.floor(rng() * 500) }));
  const density = 0.08 + rng() * 0.35;
  const ids = mods.map(m => m.id);
  /** @type {number[]} */ const from = [], /** @type {number[]} */ to = [], /** @type {number[]} */ n = [], /** @type {number[]} */ kind = [];
  for (let u = 0; u < M; ++u) {
    for (let v = 0; v < M; ++v) {
      if (u === v || rng() > density) continue;
      from.push(u); to.push(v);
      n.push(1 + Math.floor(rng() * 40));
      kind.push(0);
    }
  }
  /** @type {Links} */ const graph = { v: 1, rev: 'm' + trial, ids, from, to, n, kind, kinds: ['import'] };
  const mat = LinksLib.matrix(graph, mods);
  const bet = LinksLib.between(graph, mods);

  ok(mat.order.length === M && new Set(mat.order).size === M, `matrix fuzz #${trial} order is permutation of all ${M} modules`);
  ok(mat.belowWeight + mat.aboveWeight === mat.totalWeight, `matrix fuzz #${trial} weight sum exact`);

  for (const cell of mat.cells) {
    ok(cell.above === (cell.row < cell.col), `matrix fuzz #${trial} above flag matches row < col`);
    if (cell.above) {
      const inBlock = mat.blocks.some(b => cell.row >= b.start && cell.row < b.end && cell.col >= b.start && cell.col < b.end);
      ok(inBlock, `matrix fuzz #${trial} above-diagonal cell (${cell.row},${cell.col}) lies inside a cycle block`);
    }
  }

  /** @type {Map<string, number>} */ const outCnt = new Map();
  const matAboveKeys = new Set(mat.cells.filter(c => c.above).map(c => c.from + '->' + c.to));
  /** @type {Set<string>} */ const betAgainstKeys = new Set();
  for (const e of bet.edges) {
    if (e.against) betAgainstKeys.add(e.from + '->' + e.to);
    else {
      ok(e.n > e.expected, `between fuzz #${trial} normal edge exceeds expected`);
      outCnt.set(e.from, (outCnt.get(e.from) || 0) + 1);
    }
  }
  for (const [, c] of outCnt) ok(c <= 2, `between fuzz #${trial} <= 2 normal outgoing per module`);
  ok(betAgainstKeys.size === matAboveKeys.size, `between fuzz #${trial} includes every anti-layer edge`);
  for (const k of matAboveKeys) ok(betAgainstKeys.has(k), `between fuzz #${trial} contains back-edge ${k}`);
  ++matrixFuzzCases;
}

// Fuzz route() on 80 random treemap layouts + 40 random non-treemap layouts:
// - Zero name crossings
// - Bit-for-bit determinism
// - Finite view-move ratio <= 3.0 on pan, zoom, and combined pan+zoom (both with and without `view`!)
let routeFuzzCases = 0;
let routeTotalSegments = 0;
let routeTotalCrossings = 0;
let worstPanRatio = 0;
let worstZoomRatio = 0;
let worstComboRatio = 0;

for (let trial = 0; trial < 120; ++trial) {
  const win = { w: 1280, h: 720 };
  const isTreemap = trial < 80;
  const K = 8 + Math.floor(rng() * 20);
  /** @type {Map<string, Rect>} */ const worldRects = new Map();

  if (isTreemap) {
    const weights = Array.from({ length: K }, () => 5 + Math.floor(rng() * 400));
    const laid = A.strips(weights, A.ground({ x: 0, y: 0, w: 1, h: 0.625 }));
    for (let i = 0; i < K; ++i) worldRects.set(`b${i}`, A.inset(nth(laid, i), 0.004));
  } else {
    for (let i = 0; i < K; ++i) {
      const w = 0.06 + rng() * 0.14;
      const h = 0.05 + rng() * 0.12;
      const x = rng() * (1 - w);
      const y = rng() * (0.625 - h);
      worldRects.set(`b${i}`, { x, y, w, h });
    }
  }

  const project = (/** @type {View} */ v) => {
    /** @type {Map<string, Rect>} */ const rm = new Map();
    /** @type {Rect[]} */ const nrs = [];
    for (const [id, wr] of worldRects) {
      const sr = A.place(v, wr);
      // Name rect derived proportionally from box geometry (face or heading band)
      const nr = trial % 2 === 0
        ? { x: sr.x + 0.07 * sr.w, y: sr.y + 0.14 * sr.h, w: 0.86 * sr.w, h: 0.72 * sr.h }
        : { x: sr.x + 0.04 * sr.w, y: sr.y + 0.02 * sr.h, w: 0.92 * sr.w, h: Math.min(0.12 * sr.h, 0.08 * sr.w) };
      rm.set(id, sr);
      nrs.push(nr);
    }
    return { rm, nrs };
  };

  const chosenId = `b${Math.floor(rng() * K)}`;
  const reqCount = Math.min(K - 1, 2 + Math.floor(rng() * 12));
  const usedTargets = new Set([chosenId]);
  /** @type {Joined[]} */ const joined = [];
  for (let r = 0; r < reqCount; ++r) {
    const tid = `b${Math.floor(rng() * K)}`;
    if (usedTargets.has(tid)) continue;
    usedTargets.add(tid);
    joined.push({ id: tid, dir: rng() < 0.5 ? 'out' : 'in', n: 1 + Math.floor(rng() * 30), kinds: ['import'], under: 0 });
  }
  if (!joined.length) continue;

  // Half of trials pass `view` explicitly (world-space routing), half omit `view` (canonical rect routing)
  const useView = trial % 2 === 0;
  /** @type {import('../ui/lib/atlas/links.js').State} */ const routeState = new Map();
  const v0 = A.hold({ x: 0, y: 0, w: 1, h: 0.625 }, win, { share: 0.9 });
  const p0 = project(v0);
  const out0 = LinksLib.route(joined, p0.rm, win, { chosen: chosenId, names: p0.nrs, view: useView ? v0 : null, state: routeState, dt: 16 });
  const out0b = LinksLib.route(joined, p0.rm, win, { chosen: chosenId, names: p0.nrs, view: useView ? v0 : null });
  ok(JSON.stringify(out0.map(r => r.points)) === JSON.stringify(out0b.map(r => r.points)), `route fuzz #${trial} deterministic`);

  for (const rt of out0) routeTotalSegments += Math.max(0, rt.points.length - 1);
  const cross = countNameCrossings(out0, p0.nrs);
  routeTotalCrossings += cross;
  ok(cross === 0, `route fuzz #${trial} zero name crossings (got ${cross})`);

  // 1. Small pan
  const panDx = (rng() - 0.5) * 16 || 4;
  const panDy = (rng() - 0.5) * 16 || 3;
  const vPan = { x: v0.x - panDx / v0.z, y: v0.y - panDy / v0.z, z: v0.z };
  const pPan = project(vPan);
  const outPan = LinksLib.route(joined, pPan.rm, win, { chosen: chosenId, names: pPan.nrs, view: useView ? vPan : null, state: routeState, dt: 16 });
  const panRatio = maxFiniteMoveRatio(out0, outPan, p0.rm, pPan.rm);
  if (panRatio > worstPanRatio) worstPanRatio = panRatio;
  ok(Number.isFinite(panRatio) && panRatio <= 3.0, `route fuzz #${trial} pan move ratio ${panRatio.toFixed(3)} <= 3.0`);

  // 2. Small zoom (1.015x about center)
  const vZoom = A.zoomTo(v0, v0.z * 1.015, win.w / 2, win.h / 2);
  const pZoom = project(vZoom);
  const outZoom = LinksLib.route(joined, pZoom.rm, win, { chosen: chosenId, names: pZoom.nrs, view: useView ? vZoom : null, state: routeState, dt: 16 });
  const zoomRatio = maxFiniteMoveRatio(out0, outZoom, p0.rm, pZoom.rm);
  if (zoomRatio > worstZoomRatio) worstZoomRatio = zoomRatio;
  ok(Number.isFinite(zoomRatio) && zoomRatio <= 3.0, `route fuzz #${trial} zoom move ratio ${zoomRatio.toFixed(3)} <= 3.0`);

  // 3. Combined small pan + zoom
  const vCombo = A.zoomTo(vPan, vPan.z * 0.99, win.w * 0.4, win.h * 0.6);
  const pCombo = project(vCombo);
  const outCombo = LinksLib.route(joined, pCombo.rm, win, { chosen: chosenId, names: pCombo.nrs, view: useView ? vCombo : null, state: routeState, dt: 16 });
  const comboRatio = maxFiniteMoveRatio(out0, outCombo, p0.rm, pCombo.rm);
  if (comboRatio > worstComboRatio) worstComboRatio = comboRatio;
  ok(Number.isFinite(comboRatio) && comboRatio <= 3.0, `route fuzz #${trial} combined pan+zoom move ratio ${comboRatio.toFixed(3)} <= 3.0`);

  ++routeFuzzCases;
}
logPart('4. fuzz tests (roll, matrix, route)', p4T0, `${routeTotalSegments} segments, ${routeTotalCrossings} crossings`);

// =========================================================================
// 5. SCOPES (tools/atlas/scope.mjs & ui/lib/atlas/scope.js) + SERVER & EXPORT PARITY
// =========================================================================
const p5T0 = performance.now();
{
  const libScope = matchScope(repoIdx, { within: ['p:lib'], kinds: ['code'], words: 'math' });
  ok(libScope.total >= 1 && libScope.ids.includes('f:lib/math.js'), `fixture scope within lib+code+math found ${libScope.total} matches`);
  ok(libScope.under['p:lib'] === libScope.total, 'under[p:lib] equals total matches inside p:lib');
  ok(libScope.under['system'] === libScope.total, 'under[system] equals total matches');
  const fnScope = matchScope(repoIdx, { within: ['p:lib'], kinds: ['function'], words: 'clamp' });
  ok(fnScope.total >= 1 && fnScope.ids.includes('s:lib/math.js#clamp'), `fixture scope within lib+function+clamp found ${fnScope.total} matches`);

  const highChurn = matchScope(repoIdx, { kinds: ['code'], layer: { name: 'churn', min: 0.5 } });
  ok(highChurn.total >= 0 && highChurn.ids.every(id => Number(repoIdx.nodes.get(id)?.churn) >= 0.5), 'layer churn>=0.5 matches only high-churn code');

  const doingScope = matchScope(repoIdx, { doing: true }, { doing: [{ id: 'f:lib/math.js' }, { id: 'f:web/app.js' }] });
  ok(doingScope.total === 2 && doingScope.ids.includes('f:lib/math.js') && doingScope.ids.includes('f:web/app.js'), 'doing:true scope filters by active doing ids');

  const notesScope = matchScope(repoIdx, { notes: true }, { notes: [{ on: 'f:docs/GUIDE.md' }] });
  ok(notesScope.total === 1 && notesScope.ids[0] === 'f:docs/GUIDE.md', 'notes:true scope filters by noted ids');

  const { within, kinds, layer, doing, since } = parseScopeQuery(new URLSearchParams('within=p:lib&kinds=code,doc&words=clamp&layer=churn:0.4&doing=1&since=1700000000'));
  ok(Array.isArray(within) && within[0] === 'p:lib' && Array.isArray(kinds) && kinds.length === 2 && layer && typeof layer === 'object' && 'name' in layer && layer.name === 'churn' && 'min' in layer && layer.min === 0.4 && doing === true && since === 1700000000, 'parseScopeQuery parses all query params');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-links-fx-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'core'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'app'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });

    fs.writeFileSync(path.join(tmpDir, 'app/index.html'), '<script src="main.js"></script>\n');
    fs.writeFileSync(path.join(tmpDir, 'core/core.js'), 'export function ping() { return 1; }\n');
    fs.writeFileSync(path.join(tmpDir, 'app/main.js'), 'import { ping } from "../core/core.js";\nexport function go() { return ping(); }\n');
    fs.writeFileSync(path.join(tmpDir, 'app/extra.js'), 'export function extra() { return 2; }\n');
    fs.writeFileSync(path.join(tmpDir, 'src/dsp.h'), '#pragma once\nint dsp();\n');
    fs.writeFileSync(path.join(tmpDir, 'src/dsp.cpp'), '#include "dsp.h"\nint dsp() { return 42; }\n');
    fs.writeFileSync(path.join(tmpDir, 'CMakeLists.txt'), 'add_library(dsp STATIC src/dsp.cpp)\n');
    fs.writeFileSync(path.join(tmpDir, 'tests/core.test.mjs'), 'import "../core/core.js";\nconst x = read("nonexistent_guess.js");\n');

    const fxIdx = buildIndex(tmpDir);
    const fxLinks = buildLinks(fxIdx);
    const fxAll = fxLinks.all();

    ok(hasEdge(fxAll, 'f:app/main.js', 'f:core/core.js', 'import'), 'fixture import edge');
    ok(hasEdge(fxAll, 'f:app/index.html', 'f:app/main.js', 'script'), 'fixture HTML script edge');
    ok(hasEdge(fxAll, 'f:src/dsp.cpp', 'f:src/dsp.h', 'include'), 'fixture C++ include edge');
    ok(hasEdge(fxAll, 'f:src/dsp.cpp', 'f:CMakeLists.txt', 'cmake'), 'fixture CMake edge');
    ok(hasEdge(fxAll, 'f:tests/core.test.mjs', 'f:core/core.js', 'test'), 'fixture test edge');
    ok(fxLinks.stats().dropped >= 1, `low-certainty guess dropped (dropped=${fxLinks.stats().dropped}, threshold=${MIN_CERTAINTY}, guess=${CERTAINTY.guess})`);

    if (!NET.canBind) {
      console.log(`[SKIPPED] HTTP server/static parity tests: sandbox refused port bind (${NET.reason})`);
    } else {
      const srv = await startServer({ port: 0, index: fxIdx, links: fxLinks, watch: false });
      const exportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-links-exp-'));
      try {
        const liveFetch = makeFetchFor(srv);
        const liveSrc = SourceHttp.create(srv.url, { fetch: liveFetch });

        const rNode = await rawRequest(srv, '/atlas/links/' + encodeURIComponent('f:app/main.js'));
        ok(rNode.status === 200, 'GET /atlas/links/<id> returns 200');
        const rMissing = await rawRequest(srv, '/atlas/links/does-not-exist');
        ok(rMissing.status === 404, 'GET /atlas/links/<missing> returns 404');
        const rBetween = await rawRequest(srv, '/atlas/links?between=');
        ok(rBetween.status === 200, 'GET /atlas/links?between= returns 200');
        const rBetweenSub = await rawRequest(srv, '/atlas/links?between=p:app,p:core');
        ok(rBetweenSub.status === 200, 'GET /atlas/links?between=p:app,p:core returns 200');
        const rScopeGet = await rawRequest(srv, '/atlas/scope?within=p:core&kinds=code');
        const rScopePost = await rawRequest(srv, '/atlas/scope', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ within: ['p:core'], kinds: ['code'] }),
        });
        ok(rScopeGet.status === 200 && rScopePost.status === 200, 'both GET and POST /atlas/scope return 200');
        ok(rScopeGet.body.toString('utf8') === rScopePost.body.toString('utf8'), 'GET and POST /atlas/scope return identical Found');

        const expRes = await exportStatic({ outDir: exportDir, index: fxIdx, links: fxLinks });
        ok(expRes.linksBytes > 0 && expRes.linksBetweenBytes > 0, 'static export wrote links.json and links-between.json');

        const staticSrv = await startStaticServer(exportDir);
        try {
          const staticSrc = SourceHttp.create(staticSrv.url, { fetch: makeFetchFor(staticSrv) });

          const [lNodeLive, lNodeStat] = await Promise.all([
            liveSrc.links('f:app/main.js'),
            staticSrc.links('f:app/main.js'),
          ]);
          ok(JSON.stringify(lNodeLive) === JSON.stringify(lNodeStat), 'SourceHttp.links(fileId) identical across server and static');

          const [lProdLive, lProdStat] = await Promise.all([
            liveSrc.links('p:core'),
            staticSrc.links('p:core'),
          ]);
          ok(JSON.stringify(lProdLive) === JSON.stringify(lProdStat), 'SourceHttp.links(groupId) identical across server and static');

          const [lBetLive, lBetStat] = await Promise.all([
            liveSrc.links({ between: [] }),
            staticSrc.links({ between: [] }),
          ]);
          ok(JSON.stringify(lBetLive) === JSON.stringify(lBetStat), 'SourceHttp.links(between all) identical across server and static');

          const [lBet2Live, lBet2Stat] = await Promise.all([
            liveSrc.links({ between: ['p:app', 'p:core'] }),
            staticSrc.links({ between: ['p:app', 'p:core'] }),
          ]);
          ok(JSON.stringify(lBet2Live) === JSON.stringify(lBet2Stat), 'SourceHttp.links(between subset) identical across server and static');

          const [scLive, scStat] = await Promise.all([
            liveSrc.scope({ within: ['p:app', 'p:core'], kinds: ['code'], words: 'core' }),
            staticSrc.scope({ within: ['p:app', 'p:core'], kinds: ['code'], words: 'core' }),
          ]);
          ok(scLive.total === scStat.total && JSON.stringify(scLive.ids) === JSON.stringify(scStat.ids) && JSON.stringify(scLive.under) === JSON.stringify(scStat.under), 'SourceHttp.scope() identical across server and static');

          const foundCode = await liveSrc.scope({ kinds: ['code'] });
          const onlySrc = ScopeLib.only(liveSrc, foundCode, { name: 'All code' });
          const onlyRoot = await onlySrc.chunk(onlySrc.root);
          ok(onlyRoot.v === 1 && onlyRoot.ids.length === foundCode.total + 1, 'only() lays out all matched items in root chunk');
          ok(onlyRoot.ids.slice(1).every((_, i) => nth(onlyRoot.notes, i + 1).length > 0), 'every item in only() carries its path as its note');
          const sampleId = nth(foundCode.ids, 0);
          const samplePath = await onlySrc.path(sampleId);
          ok(samplePath[0] === onlySrc.root, 'only().path() returns chunk chain inside only source');
          const sampleContent = await onlySrc.content(sampleId, 0);
          ok(sampleContent && sampleContent.type === 'text' && (sampleContent.lines ?? []).length > 0, 'only().content() reads through to underlying source');
          const onlyHits = await onlySrc.search('core', 10);
          ok(onlyHits.length > 0, 'only().search() finds matches within scoped source');

          fs.appendFileSync(path.join(tmpDir, 'app/extra.js'), 'import "../core/core.js";\n');
          fxIdx.updateFile('app/extra.js');
          const uRes = fxLinks.updateFile('app/extra.js');
          ok(uRes.ms < updateLimit, `fixture live edit links update in ${uRes.ms.toFixed(2)} ms (< ${updateLimit.toFixed(1)} ms)`);
          const afterEditLinks = await liveSrc.links('f:app/extra.js');
          ok(hasEdge(afterEditLinks, 'f:app/extra.js', 'f:core/core.js', 'import'), 'server serves newly added link right after incremental update');
        } finally {
          await staticSrv.close();
        }
      } finally {
        await srv.close();
        fs.rmSync(exportDir, { recursive: true, force: true });
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // ScopeLib.only() multi-chunk contract limit test: 2,500 matches
  const manyIds = [...Array(2500).keys()].map(i => `f:pkg${i % 20}/sub${i % 50}/module_item_${String(i).padStart(4, '0')}.js`);
  /** @type {Map<string, import('../ui/lib/atlas/scope.js').Meta>} */ const metaMap = new Map();
  for (const [i, id] of manyIds.entries()) {
    metaMap.set(id, {
      name: `module_item_${String(i).padStart(4, '0')}.js`,
      kind: 'code',
      color: '#4f738a',
      size: 20 + (i % 300),
      more: 2,
      note: `pkg${i % 20} / sub${i % 50}`,
    });
  }
  const bigOnly = ScopeLib.only(
    { root: 'system', chunk: async () => { throw new Error('unused'); }, content: async id => ({ id, rev: '1', type: 'text', lines: ['ok'], from: 0, total: 1 }), search: async () => [], path: async () => ['system'] },
    { total: manyIds.length, ids: manyIds, under: { system: manyIds.length } },
    { name: 'Big Scope', meta: metaMap }
  );
  /** @type {Set<string>} */ const visitedChunks = new Set();
  /** @type {Set<string>} */ const seenLeaves = new Set();
  let maxOnlyNodes = 0, maxOnlyBytes = 0;
  /** @param {string} cid */
  async function walkOnly(cid) {
    if (visitedChunks.has(cid)) return;
    visitedChunks.add(cid);
    const c = await bigOnly.chunk(cid);
    const bytes = Buffer.byteLength(JSON.stringify(c), 'utf8');
    if (c.ids.length > maxOnlyNodes) maxOnlyNodes = c.ids.length;
    if (bytes > maxOnlyBytes) maxOnlyBytes = bytes;
    ok(c.ids.length <= MAX_CHUNK_NODES, `only chunk ${cid} nodes ${c.ids.length} <= ${MAX_CHUNK_NODES}`);
    ok(bytes <= MAX_CHUNK_BYTES, `only chunk ${cid} bytes ${bytes} <= ${MAX_CHUNK_BYTES}`);
    for (let i = 1; i < c.ids.length; ++i) {
      const id = nth(c.ids, i);
      if (nth(c.more, i) & 1) await walkOnly(id);
      else {
        seenLeaves.add(id);
        ok(nth(c.notes, i).length > 0, `only leaf ${id} has path note`);
      }
    }
  }
  await walkOnly(bigOnly.root);
  ok(seenLeaves.size === manyIds.length, `only() preserved all ${manyIds.length} results across ${visitedChunks.size} chunks (max ${maxOnlyNodes} nodes, ${maxOnlyBytes} B)`);
}
logPart('5. scopes, server, export & only()', p5T0);

// =========================================================================
// 6. SCALE BENCHMARK: 40,000 NODES AND 100,000 LINKS (TIME & MEMORY)
// =========================================================================
const p6T0 = performance.now();
const SCALE_N = 40000;
const SCALE_E = 100000;
const scaleRng = makeRng(0x40100088);

const memBefore = process.memoryUsage();
const scaleBuildT0 = performance.now();

/** @type {string[]} */ const scaleIds = new Array(SCALE_N);
/** @type {Map<string, string>} */ const scaleParent = new Map();
/** @type {Map<string, string>} */ const scaleModOf = new Map();
/** @type {{ id: string, size: number }[]} */ const scaleModules = [];
for (let p = 0; p < 20; ++p) {
  const pid = `p:m${p}`;
  scaleIds[p] = pid;
  scaleModules.push({ id: pid, size: 2000 });
  scaleModOf.set(pid, pid);
}
for (let f = 0; f < 400; ++f) {
  const id = `d:m${f % 20}/dir${f}`;
  const pid = `p:m${f % 20}`;
  scaleIds[20 + f] = id;
  scaleParent.set(id, pid);
  scaleModOf.set(id, pid);
}
for (let i = 0; i < 4000; ++i) {
  const id = `f:dir${i % 400}/file${i}.js`;
  const did = `d:m${(i % 400) % 20}/dir${i % 400}`;
  scaleIds[420 + i] = id;
  scaleParent.set(id, did);
  scaleModOf.set(id, `p:m${(i % 400) % 20}`);
}
for (let i = 4420; i < SCALE_N; ++i) {
  const fi = 420 + (i % 4000);
  const id = `s:dir${(fi - 420) % 400}/file${fi - 420}.js#sym${i}`;
  scaleIds[i] = id;
  const file = nth(scaleIds, fi);
  scaleParent.set(id, file);
  const mod = scaleModOf.get(file);
  assert(mod);
  scaleModOf.set(id, mod);
}

/** @type {number[]} */ const scaleFrom = Array(SCALE_E).fill(0);
/** @type {number[]} */ const scaleTo = Array(SCALE_E).fill(0);
/** @type {number[]} */ const scaleN = Array(SCALE_E).fill(0);
/** @type {number[]} */ const scaleKind = Array(SCALE_E).fill(0);
for (let e = 0; e < SCALE_E; ++e) {
  const u = 420 + Math.floor(scaleRng() * (SCALE_N - 420));
  let v = 420 + Math.floor(scaleRng() * (SCALE_N - 420));
  if (v === u) v = 420 + ((u - 420 + 1) % (SCALE_N - 420));
  scaleFrom[e] = u;
  scaleTo[e] = v;
  scaleN[e] = 1 + Math.floor(scaleRng() * 5);
  scaleKind[e] = e & 3;
}
/** @type {Links} */ const scaleGraph = {
  v: 1,
  rev: 'scale40k',
  ids: scaleIds,
  from: scaleFrom,
  to: scaleTo,
  n: scaleN,
  kind: scaleKind,
  kinds: ['import', 'global', 'command', 'test'],
};
const scaleBuildMs = performance.now() - scaleBuildT0;

/** @type {Set<string>} */ const scaleDrawn = new Set();
for (let i = 0; i < 40; ++i) scaleDrawn.add(nth(scaleIds, i));
for (let i = 420; i < 500; ++i) scaleDrawn.add(nth(scaleIds, i));

const rollColdT0 = performance.now();
const scaleRoll0 = LinksLib.roll(scaleGraph, scaleDrawn, nth(scaleIds, 450));
const rollColdMs = performance.now() - rollColdT0;
ok(scaleRoll0.length <= 24, '40k/100k roll respects limits');

/** @type {number[]} */ const rollWarmLeafMs = [];
for (let i = 0; i < 40; ++i) {
  const target = nth(scaleIds, 420 + i);
  const t0 = performance.now();
  LinksLib.roll(scaleGraph, scaleDrawn, target);
  rollWarmLeafMs.push(performance.now() - t0);
}

/** @type {number[]} */ const rollWarmParentMs = [];
for (let i = 0; i < 20; ++i) {
  const target = nth(scaleIds, 420 + i);
  const t0 = performance.now();
  LinksLib.roll(scaleGraph, scaleDrawn, target, { parentOf: scaleParent });
  rollWarmParentMs.push(performance.now() - t0);
}

const between100kT0 = performance.now();
const scaleBetween = LinksLib.between(scaleGraph, scaleModules, { moduleOf: scaleModOf });
const between100kMs = performance.now() - between100kT0;
ok(scaleBetween.order.length === 20, '40k/100k between() succeeded on 20 modules');

const agg20Ids = scaleModules.map(m => m.id);
/** @type {number[]} */ const agg20From = [], /** @type {number[]} */ agg20To = [], /** @type {number[]} */ agg20N = [], /** @type {number[]} */ agg20K = [];
for (let u = 0; u < 20; ++u) for (let v = 0; v < 20; ++v) if (u !== v && (u + v) % 3 !== 0) {
  agg20From.push(u); agg20To.push(v); agg20N.push(10 + ((u * 7 + v * 13) % 80)); agg20K.push(0);
}
/** @type {Links} */ const agg20Graph = { v: 1, rev: 'agg20', ids: agg20Ids, from: agg20From, to: agg20To, n: agg20N, kind: agg20K, kinds: ['import'] };
/** @type {number[]} */ const between20Times = [];
/** @type {number[]} */ const matrix20Times = [];
for (let i = 0; i < 30; ++i) {
  let t0 = performance.now();
  LinksLib.between(agg20Graph, scaleModules);
  between20Times.push(performance.now() - t0);
  t0 = performance.now();
  LinksLib.matrix(agg20Graph, scaleModules);
  matrix20Times.push(performance.now() - t0);
}

// Route benchmark: 24 desktop routes over 60 boxes & 5 phone routes on 390x844
const routeWin = { w: 2560, h: 1440 };
const routeWeights = [...Array(60).keys()].map(i => 10 + ((i * 37) % 200));
const routeLaid = A.strips(routeWeights, A.ground({ x: 0, y: 0, w: 1, h: 9 / 16 }));
const routeView = A.hold({ x: 0, y: 0, w: 1, h: 9 / 16 }, routeWin, { share: 0.94 });
/** @type {Map<string, Rect>} */ const routeRects = new Map();
/** @type {Rect[]} */ const routeNames = [];
for (let i = 0; i < 60; ++i) {
  const sr = A.place(routeView, A.inset(nth(routeLaid, i), 0.004));
  const nr = { x: sr.x + 0.07 * sr.w, y: sr.y + 0.14 * sr.h, w: 0.86 * sr.w, h: 0.72 * sr.h };
  routeRects.set(`r${i}`, sr);
  routeNames.push(nr);
}
/** @type {Joined[]} */ const routeReqs24 = [];
for (let i = 1; i <= 12; ++i) routeReqs24.push({ id: `r${i}`, dir: 'out', n: 20 - i, kinds: ['import'], under: 0 });
for (let i = 13; i <= 24; ++i) routeReqs24.push({ id: `r${i}`, dir: 'in', n: 30 - i, kinds: ['global'], under: 0 });
/** @type {number[]} */ const route24Times = [];
/** @type {Routed[]} */ let route24Sample = [];
for (let i = 0; i < 15; ++i) {
  const t0 = performance.now();
  route24Sample = LinksLib.route(routeReqs24, routeRects, routeWin, { chosen: 'r0', names: routeNames, view: routeView });
  route24Times.push(performance.now() - t0);
}
ok(route24Sample.length === 24 && countNameCrossings(route24Sample, routeNames) === 0, '24-route stress benchmark has zero name crossings');

/** @type {number[]} */ const route5Times = [];
for (let i = 0; i < 15; ++i) {
  const t0 = performance.now();
  LinksLib.route(routeReqs24.slice(0, 5), routeRects, { w: 390, h: 844 }, { chosen: 'r0', names: routeNames, view: routeView });
  route5Times.push(performance.now() - t0);
}

// Warm pan/zoom route benchmark (with state cache across frames):
/** @type {import('../ui/lib/atlas/links.js').State} */ const routeState24 = new Map();
LinksLib.route(routeReqs24, routeRects, routeWin, { chosen: 'r0', names: routeNames, view: routeView, state: routeState24 });
/** @type {number[]} */ const route24WarmTimes = [];
for (let i = 0; i < 30; ++i) {
  const panV = { x: routeView.x + i * 0.002, y: routeView.y + i * 0.001, z: routeView.z * (1 + i * 0.001) };
  /** @type {Map<string, Rect>} */ const pRects = new Map();
  /** @type {Rect[]} */ const pNames = [];
  for (let k = 0; k < 60; ++k) {
    const sr = A.place(panV, A.inset(nth(routeLaid, k), 0.004));
    pRects.set(`r${k}`, sr);
    pNames.push({ x: sr.x + 0.07 * sr.w, y: sr.y + 0.14 * sr.h, w: 0.86 * sr.w, h: 0.72 * sr.h });
  }
  const t0 = performance.now();
  LinksLib.route(routeReqs24, pRects, routeWin, { chosen: 'r0', names: pNames, view: panV, state: routeState24 });
  route24WarmTimes.push(performance.now() - t0);
}

// Sparse Tarjan + FAS on all 40,000 nodes and 100,000 links (verifies zero O(k^2) memory blowup!)
const tarjan40kT0 = performance.now();
const mat40k = LinksLib.matrix(scaleGraph);
const tarjan40kMs = performance.now() - tarjan40kT0;
ok(mat40k.order.length === SCALE_N, 'sparse Tarjan + matrix completes on 40,000 nodes / 100,000 edges');

const memAfter = process.memoryUsage();
const heapDeltaMB = (memAfter.heapUsed - memBefore.heapUsed) / (1024 * 1024);
const rssMB = memAfter.rss / (1024 * 1024);
logPart('6. scale 40k/100k benchmark', p6T0, `Tarjan+FAS=${tarjan40kMs.toFixed(0)}ms`);

// =========================================================================
// 7. FIXTURE MODULE GRAPH SUMMARY
// =========================================================================
console.log('\n=== FIXTURE MODULE GRAPH ===');
console.log(`Extracted ${repoStats.edges} verified links across ${repoStats.nodes} nodes in ${repoLinks.buildMs.toFixed(1)} ms`);
console.log('By kind:', Object.entries(repoStats.byKind).map(([k, v]) => `${k}=${v}`).join(', '));

/** @type {Map<string, number>} */ const prodInW = new Map(), /** @type {Map<string, number>} */ prodOutW = new Map();
for (const c of realMatrix.cells) {
  prodOutW.set(c.from, (prodOutW.get(c.from) || 0) + c.n);
  prodInW.set(c.to, (prodInW.get(c.to) || 0) + c.n);
}
console.log('\nProducts in dependency order (foundations -> consumers):');
for (const [i, pid] of realMatrix.order.entries()) {
  const node = repoIdx.nodes.get(pid);
  const lay = realMatrix.layers[pid];
  const blk = realMatrix.blocks.findIndex(b => i >= b.start && i < b.end);
  const cycTag = blk >= 0 ? ` [cycle #${blk + 1}]` : '';
  console.log(
    `  ${String(i).padStart(2)}. ${pid.padEnd(11)} (${(node?.name || pid).padEnd(19)})` +
    ` layer=${lay}  size=${String(node?.size || 0).padStart(7)}  uses=${String(prodOutW.get(pid) || 0).padStart(5)}  usedBy=${String(prodInW.get(pid) || 0).padStart(5)}${cycTag}`
  );
}

console.log('\nTarjan cycles (strongly connected components of size >= 2):');
if (realMatrix.blocks.length === 0) {
  console.log('  (none: module graph is a pure DAG)');
} else {
  realMatrix.blocks.forEach((b, idx) => {
    console.log(`  Cycle #${idx + 1} (rows ${b.start}..${b.end - 1}): ${b.ids.join(' <-> ')}`);
  });
}

console.log('\nLinks going AGAINST the layers (above the diagonal in the matrix):');
const antiEdges = realBetween.edges.filter(e => e.against);
if (!antiEdges.length) console.log('  (none)');
else for (const e of antiEdges) console.log(`  ${e.from.padEnd(11)} -> ${e.to.padEnd(11)} n=${String(e.n).padStart(4)}  [${e.kinds.join(', ')}]`);

console.log('\nSignificant module dependencies (above expected from size, <= 2 per product):');
for (const e of realBetween.edges.filter(x => !x.against)) {
  console.log(`  ${e.from.padEnd(11)} -> ${e.to.padEnd(11)} n=${String(e.n).padStart(4)}  (expected ${String(e.expected).padStart(6)}, lift ${e.lift.toFixed(2)}x)  [${e.kinds.join(', ')}]`);
}
console.log(
  `\nMatrix balance: ${realMatrix.belowWeight}/${realMatrix.totalWeight} (${(100 * realMatrix.belowWeight / Math.max(1, realMatrix.totalWeight)).toFixed(1)}%) below diagonal, ` +
  `${realMatrix.aboveWeight} (${(100 * realMatrix.aboveWeight / Math.max(1, realMatrix.totalWeight)).toFixed(1)}%) above diagonal`
);

// =========================================================================
// 8. SUMMARY & PERFORMANCE MEASUREMENTS
// =========================================================================
const rollLeafMed = percentile(rollWarmLeafMs, 50), rollLeafP95 = percentile(rollWarmLeafMs, 95);
const rollParentMed = percentile(rollWarmParentMs, 50), rollParentP95 = percentile(rollWarmParentMs, 95);
const bet20Med = percentile(between20Times, 50), mat20Med = percentile(matrix20Times, 50);
const route24Med = percentile(route24Times, 50), route24P95 = percentile(route24Times, 95);
const route24WarmMed = percentile(route24WarmTimes, 50), route24WarmP95 = percentile(route24WarmTimes, 95);
const route5Med = percentile(route5Times, 50), route5P95 = percentile(route5Times, 95);
const totalSec = ((performance.now() - suiteT0) / 1000).toFixed(2);

console.log('\n=== ATLAS LINKS & SCOPES TEST SUMMARY ===');
console.log([
  `checks:       ${failed ? `${failed} of ${checks} FAILED` : `${checks} passed`} in ${totalSec} s (net=${NET.canTcp ? 'tcp' : NET.canBind ? 'duplex-http1' : 'skipped'})`,
  `updateFile:   ${updateTimes.map(u => `${path.basename(u.rel)}=${u.ms.toFixed(2)}ms`).join(', ')} (all < 20 ms)`,
  `fuzz:         roll=${rollFuzzCases}, matrix/between=${matrixFuzzCases}, route=${routeFuzzCases} (${routeTotalSegments} segments, ${routeTotalCrossings} name crossings)`,
  `view move:    worst finite ratio pan=${worstPanRatio.toFixed(4)}x, zoom=${worstZoomRatio.toFixed(4)}x, combo=${worstComboRatio.toFixed(4)}x (limit <= 3.0x)`,
  `scale 40k/100k (build=${scaleBuildMs.toFixed(1)}ms, heapDelta=${heapDeltaMB.toFixed(1)}MB, rss=${rssMB.toFixed(1)}MB):`,
  `  roll(leaf, warm):       median ${rollLeafMed.toFixed(3)} ms, p95 ${rollLeafP95.toFixed(3)} ms (cold CSR build: ${rollColdMs.toFixed(2)} ms)`,
  `  roll(parentOf, warm):   median ${rollParentMed.toFixed(3)} ms, p95 ${rollParentP95.toFixed(3)} ms`,
  `  between/matrix (20mod): between ${bet20Med.toFixed(3)} ms, matrix ${mat20Med.toFixed(3)} ms (100k raw agg: ${between100kMs.toFixed(2)} ms)`,
  `  route(5 phone/60box):   cold median ${route5Med.toFixed(2)} ms, p95 ${route5P95.toFixed(2)} ms`,
  `  route(24 desk/60box):   cold median ${route24Med.toFixed(2)} ms, p95 ${route24P95.toFixed(2)} ms; warm pan/zoom median ${route24WarmMed.toFixed(3)} ms, p95 ${route24WarmP95.toFixed(3)} ms`,
  `  Tarjan+matrix (40k):    ${tarjan40kMs.toFixed(1)} ms (sparse one-time full graph)`,
].join('\n'));

process.exit(failed ? 1 : 0);
