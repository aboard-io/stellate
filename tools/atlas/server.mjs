// HTTP server for the system atlas: serves chunks, syntax-highlighted content,
// search, paths, SSE change/live streams, and localhost-only POST /atlas/live.
// Run directly: node tools/atlas/server.mjs [--port 8097] [--root <dir>]
// Or mount in tools/serve.mjs via `import { atlas } from './atlas/server.mjs'`.
// MIT
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildIndex } from './index.mjs';
import { refuseBody, slowWatch } from './linger.mjs';
import { createLive, hasForwardingHeader, checkOriginAndHost } from './live.mjs';
import { buildLinks } from './links.mjs';
import { match as matchScope, parseScopeQuery, updateFileTimestamp } from './scope.mjs';
import { list, named } from '../../ui/lib/command-graph/json.js';

/** @typedef {http.IncomingMessage} Req */
/** @typedef {http.ServerResponse} Res */
/** @typedef {import('./links.mjs').Index} Index */
/** @typedef {import('./scope.mjs').ScopeContext} ScopeContext */
/** @typedef {import('../../ui/lib/atlas/peers.js').Raw<import('../../ui/lib/atlas/index.js').Scope>} AskedScope */
/** @typedef {import('../../ui/lib/atlas/index.js').LiveEvent} LiveEvent */
/** Whether the client has gone. @typedef {{ aborted: boolean }} Cancelled */
/** @typedef {Omit<import('./live.mjs').LiveOptions, 'index' | 'onLiveHeat' | 'presenceTtlMs'> & {
 *   root?: string | undefined,
 *   index?: Index | undefined,
 *   links?: ReturnType<typeof buildLinks> | undefined,
 *   live?: import('./live.mjs').Live | undefined,
 *   scopeContext?: ScopeContext | (() => ScopeContext) | undefined,
 *   watch?: boolean | undefined,
 *   debounceMs?: number | undefined
 * }} AtlasOptions */
/** @typedef {ReturnType<typeof createAtlas>} Atlas */
/** A server that listens. @typedef {Pick<Atlas, 'atlas' | 'index' | 'live' | 'getLinks' | 'broadcastChanged' | 'broadcastLive'>
 *   & { server: http.Server, host: string, port: number, url: string, close(): Promise<void> }} AtlasServer */

const DEFAULT_PORT = 8097;
const HOST = '127.0.0.1';
const CLOSING_MS = 250;
const MAX_EVENTS_QUEUE = 256 * 1024;
const MAX_LIVE_BYTES = 32 * 1024;
const MAX_LIVE_EVENTS = 200;
const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCALHOST_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOOPBACK_ADDR = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const SVG = 'image/svg+xml';
/** @type {Record<string, string>} */
const MIME = {
  svg: SVG,
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  ico: 'image/x-icon',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  mid: 'audio/midi',
  midi: 'audio/midi',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
};

/** @param {Req} req */
function chooseEncoding(req) {
  const ae = String(req.headers['accept-encoding'] || '').toLowerCase();
  if (ae.includes('br')) return 'br';
  if (ae.includes('gzip')) return 'gzip';
  return 'identity';
}

/** @param {Req} req @param {string} etag */
function etagMatches(req, etag) {
  const inm = req.headers['if-none-match'];
  if (!inm) return false;
  return String(inm).split(',').some(t => t.trim() === etag || t.trim() === 'W/' + etag);
}

/** @param {Buffer} buf @param {string} enc */
function compress(buf, enc) {
  if (enc === 'br') return zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } });
  if (enc === 'gzip') return zlib.gzipSync(buf, { level: 6 });
  return buf;
}

/** @param {Req} req @returns {http.OutgoingHttpHeaders} */
function corsHeaders(req) {
  const origin = req.headers.origin;
  if (origin && LOCALHOST_ORIGIN.test(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Atlas-Token',
      'Vary': 'Origin, Accept-Encoding',
    };
  }
  return { 'Vary': 'Accept-Encoding' };
}

/** @param {Req} req */
function isLocalOriginOk(req) {
  if (hasForwardingHeader(req.headers)) return false;
  if (!checkOriginAndHost(req).ok) return false;
  const addr = req.socket && req.socket.remoteAddress;
  if (addr && !LOOPBACK_ADDR.has(addr)) return false;
  const host = req.headers.host;
  if (host && !LOCALHOST_HOST.test(host)) return false;
  const origin = req.headers.origin;
  if (origin !== undefined && !LOCALHOST_ORIGIN.test(origin)) return false;
  return true;
}

/**
 * Create an atlas HTTP handler, watcher, and SSE hub for a repository.
 * @param {AtlasOptions} [opts]
 */
export function createAtlas(opts = {}) {
  const index = opts.index || buildIndex(opts.root);
  let linksIndex = opts.links || null;
  const getLinks = () => {
    if (!linksIndex) linksIndex = buildLinks(index);
    return linksIndex;
  };
  /** @returns {ScopeContext} */
  const getScopeCtx = () => (typeof opts.scopeContext === 'function' ? opts.scopeContext() : (opts.scopeContext || {}));
  const debounceMs = opts.debounceMs ?? 15;
  /** @type {Map<http.ServerResponse, ReturnType<typeof slowWatch>>} */
  const sseClients = new Map();
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const pending = new Map();
  /** @type {fs.FSWatcher[]} */
  const watchers = [];
  let closed = false;

  // Periodic SSE keepalive; unref so it never blocks graceful shutdown.
  const keepalive = setInterval(() => {
    for (const [res, slow] of sseClients) {
      if (res.destroyed || res.writableEnded) { sseClients.delete(res); continue; }
      if (!slow.ok()) continue;
      try { res.write(': ping\n\n'); } catch { sseClients.delete(res); }
    }
  }, 25000);
  keepalive.unref();

  /** @param {string} eventName @param {object} payload */
  function broadcast(eventName, payload) {
    if (!sseClients.size) return;
    const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const [res, slow] of sseClients) {
      if (res.destroyed || res.writableEnded) { sseClients.delete(res); continue; }
      // (a reader who stopped would have everything since kept for it here: it is let go, and asks again)
      if (!slow.ok()) continue;
      try { res.write(msg); } catch { sseClients.delete(res); }
    }
  }

  /** @param {string[]} ids */
  function broadcastChanged(ids) {
    if (ids && ids.length) {
      broadcast('changed', { ids });
      live.broadcast('changed', { ids });
    }
  }

  /** @param {LiveEvent} ev */
  function broadcastLive(ev) {
    broadcast('live', ev);
    live.broadcast('live', ev);
  }

  // Live store for agents, people, presence, typing, chat, worktrees, notes, reviews, WS.
  const live = opts.live || createLive({
    index,
    dataDir: opts.dataDir,
    dbPath: opts.dbPath,
    store: opts.store,
    memory: opts.memory,
    forceNoSqlite: opts.forceNoSqlite,
    persist: opts.persist !== undefined ? opts.persist : (!!opts.dataDir || opts.watch !== false),
    now: opts.now,
    watchWorktrees: opts.watchWorktrees ?? (opts.watch !== false),
    worktreePollMs: opts.worktreePollMs,
    watchRunning: opts.watchRunning ?? (opts.watch !== false),
    processReader: opts.processReader,
    wsMaxQueueBytes: opts.wsMaxQueueBytes,
    keepaliveMs: opts.keepaliveMs,
    lingerMs: opts.lingerMs,
    mainBranch: opts.mainBranch,
    iceServers: opts.iceServers,
    allowedHosts: opts.allowedHosts,
    allowedOrigins: opts.allowedOrigins,
    onLiveHeat: broadcastLive,
  });

  /** @param {Req} req @param {Res} res @param {URL} url @param {AskedScope} scope @param {Cancelled} cancelled */
  function sendScope(req, res, url, scope, cancelled) {
    let ctx = getScopeCtx();
    const activity = scope.running === true || scope.doing === true;
    if (activity) {
      const auth = live.identifyRequest(req, url);
      if (auth.ok && live.can(auth.actor, 'read')) {
        const { doing, running } = live.activity(!!scope.doing);
        ctx = { ...ctx, doing: [...(ctx.doing || []), ...doing], running };
      } else {
        ctx = { ...ctx, doing: [], running: [] };
      }
    }
    const found = matchScope(index, scope, ctx);
    const buf = Buffer.from(JSON.stringify(found), 'utf8');
    // Activity depends on the reader and changes independently of the index.
    const etag = activity || req.method === 'POST' ? '' : `"sc:${index.rev}:${url.search}"`;
    return sendJson(req, res, buf, etag, cancelled, activity);
  }

  /** @param {string} rel */
  function scheduleFileUpdate(rel) {
    if (closed) return;
    const norm = String(rel || '').split(path.sep).join('/');
    if (!index.fileNodes.has(norm)) return;
    const prev = pending.get(norm);
    if (prev) clearTimeout(prev);
    const timer = setTimeout(() => {
      pending.delete(norm);
      if (closed) return;
      const res = index.updateFile(norm);
      updateFileTimestamp(index, norm);
      if (linksIndex) linksIndex.updateFile(norm);
      if (res && res.changedIds.length) {
        live.onFileUpdated(norm);
        broadcastChanged(res.changedIds);
      }
    }, debounceMs);
    pending.set(norm, timer);
  }

  if (opts.watch !== false) {
    try {
      const w = fs.watch(index.root, { recursive: true }, (_eventType, filename) => {
        if (filename) scheduleFileUpdate(String(filename));
      });
      w.on('error', () => { /* ignore transient fs.watch errors */ });
      watchers.push(w);
    } catch {
      // Fallback for platforms where recursive fs.watch is unavailable: watch tracked directories.
      const dirs = new Set(['']);
      for (const rel of index.fileNodes.keys()) {
        const d = path.posix.dirname(rel);
        if (d && d !== '.') dirs.add(d);
      }
      for (const d of dirs) {
        try {
          const absDir = d ? path.join(index.root, d) : index.root;
          const w = fs.watch(absDir, (_ev, filename) => {
            if (!filename) return;
            const rel = d ? d + '/' + String(filename) : String(filename);
            scheduleFileUpdate(rel);
          });
          w.on('error', () => {});
          watchers.push(w);
        } catch { /* ignore */ }
      }
    }
  }

  /** @param {Req} req @param {Res} res @param {Buffer} buf @param {string} etag @param {Cancelled} cancelledRef @param {boolean} [privateData] */
  function sendJson(req, res, buf, etag, cancelledRef, privateData = false) {
    if (cancelledRef.aborted || res.destroyed || res.writableEnded) return;
    /** @type {http.OutgoingHttpHeaders} */
    const baseHead = {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': privateData ? 'private, no-store' : 'no-cache',
      ...(etag ? { ETag: etag } : {}),
    };
    if (etag && etagMatches(req, etag)) {
      res.writeHead(304, baseHead);
      res.end();
      return;
    }
    const enc = chooseEncoding(req);
    const out = enc === 'identity' ? buf : compress(buf, enc);
    if (cancelledRef.aborted || res.destroyed || res.writableEnded) return;
    if (enc !== 'identity') baseHead['Content-Encoding'] = enc;
    baseHead['Content-Length'] = out.length;
    res.writeHead(200, baseHead);
    res.end(req.method === 'HEAD' ? undefined : out);
  }

  /** @param {Req} req @param {Res} res @param {number} status @param {string} msg */
  function sendError(req, res, status, msg) {
    if (res.destroyed || res.writableEnded) return;
    const body = Buffer.from(JSON.stringify({ error: msg }), 'utf8');
    res.writeHead(status, {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': body.length,
    });
    res.end(body);
  }

  /** Refuse a body before it is read, so that a client still sending it can read the answer. @param {Req} req @param {Res} res */
  function tooLarge(req, res) {
    const body = Buffer.from(JSON.stringify({ error: 'Payload too large' }), 'utf8');
    const head = { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' };
    refuseBody(req, res, 413, head, body, { ms: opts.lingerMs });
  }

  /**
   * HTTP request handler compatible with `http.createServer` and `tools/serve.mjs`.
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   */
  async function atlas(req, res) {
    const cancelled = { aborted: res.destroyed };
    const ac = new AbortController();
    const onAbort = () => {
      if (!res.writableEnded) {
        cancelled.aborted = true;
        ac.abort();
      }
    };
    // Note: in Node 16+, req 'close' fires as soon as the request body finishes reading (req.complete === true);
    // res 'close' with !res.writableEnded is the actual signal that the client disconnected early.
    res.on('close', onAbort);
    req.on('aborted', onAbort);
    if (cancelled.aborted) return;

    /** @type {URL} */
    let url;
    try {
      url = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      return sendError(req, res, 400, 'Bad URL');
    }
    const pathname = url.pathname;

    if (req.method === 'OPTIONS' && pathname.startsWith('/atlas/')) {
      if (!isLocalOriginOk(req)) return sendError(req, res, 403, 'Forbidden origin');
      res.writeHead(204, corsHeaders(req));
      return res.end();
    }

    // --- live routes: SSE /atlas/live, /doing, /presence, /notes, /people, /news (tools/atlas/live.mjs) ---
    if (live.handles(req.method, pathname)) {
      return live.handleHttp(req, res, url, cancelled, { corsHeaders });
    }
    // --- end live routes ---

    if (req.method === 'POST' && pathname === '/atlas/live') {
      if (!isLocalOriginOk(req)) return sendError(req, res, 403, 'Localhost origin required');
      const cl = parseInt(req.headers['content-length'] || '0', 10);
      if (cl > MAX_LIVE_BYTES) return tooLarge(req, res);
      /** @type {Buffer[]} */
      const chunks = [];
      let total = 0;
      try {
        /** @type {AsyncIterable<Buffer>} */
        const parts = req.iterator({ destroyOnReturn: false });
        for await (const part of parts) {
          if (cancelled.aborted) return;
          total += part.length;
          if (total > MAX_LIVE_BYTES) return tooLarge(req, res);
          chunks.push(part);
        }
      } catch {
        return;
      }
      if (cancelled.aborted) return;
      /** @type {unknown} */
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return sendError(req, res, 400, 'Invalid JSON');
      }
      const rawEvents = named(body) ? body['events'] : null;
      if (!list(rawEvents)) return sendError(req, res, 400, 'Missing events array');
      let count = 0;
      for (const ev of rawEvents.slice(0, MAX_LIVE_EVENTS)) {
        if (!named(ev)) continue;
        /** @type {import('../../ui/lib/atlas/peers.js').Raw<LiveEvent>} */
        const rawEv = ev;
        const { heat: asked, what: said } = rawEv;
        const id = index.resolveLiveId(ev);
        if (!id || !index.nodes.has(id)) continue;
        const rawHeat = Number(asked);
        const heat = Number.isFinite(rawHeat) ? Math.max(0, Math.min(1, rawHeat)) : 1;
        const what = typeof said === 'string' ? said.slice(0, 120) : '';
        broadcastLive({ id, heat, what });
        ++count;
      }
      const reply = Buffer.from(JSON.stringify({ ok: true, count }), 'utf8');
      res.writeHead(200, {
        ...corsHeaders(req),
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': reply.length,
      });
      return res.end(reply);
    }

    if (req.method === 'POST' && pathname === '/atlas/scope') {
      const cl = parseInt(req.headers['content-length'] || '0', 10);
      if (cl > MAX_LIVE_BYTES) return tooLarge(req, res);
      /** @type {Buffer[]} */
      const chunks = [];
      let total = 0;
      try {
        /** @type {AsyncIterable<Buffer>} */
        const parts = req.iterator({ destroyOnReturn: false });
        for await (const part of parts) {
          if (cancelled.aborted) return;
          total += part.length;
          if (total > MAX_LIVE_BYTES) return tooLarge(req, res);
          chunks.push(part);
        }
      } catch {
        return;
      }
      if (cancelled.aborted) return;
      /** @type {unknown} */
      let scope = {};
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (raw) {
        try { scope = JSON.parse(raw); } catch { return sendError(req, res, 400, 'Invalid JSON'); }
      }
      if (!named(scope)) {
        return sendError(req, res, 400, 'Scope must be a JSON object');
      }
      return sendScope(req, res, url, scope, cancelled);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendError(req, res, 405, 'Method not allowed');
    }

    if (pathname === '/atlas/manifest.json') {
      const etag = `"m:${index.rev}"`;
      const buf = Buffer.from(JSON.stringify({ v: 1, mode: 'server', root: index.rootId, rev: index.rev, likes: index.likes(), about: index.about }), 'utf8');
      return sendJson(req, res, buf, etag, cancelled);
    }

    if (pathname === '/atlas/events') {
      res.writeHead(200, {
        ...corsHeaders(req),
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(': ok\n\n');
      const slow = slowWatch({ waiting: () => res.writableLength, drop: () => res.destroy(), most: MAX_EVENTS_QUEUE });
      sseClients.set(res, slow);
      const drop = () => { slow.stop(); sseClients.delete(res); };
      res.on('close', drop);
      return;
    }

    if (pathname.startsWith('/atlas/chunk/')) {
      /** @type {string} */
      let id;
      try { id = decodeURIComponent(pathname.slice('/atlas/chunk/'.length)); } catch { return sendError(req, res, 400, 'Bad id'); }
      const entry = index.chunkBuf(id);
      if (!entry) return sendError(req, res, 404, 'Chunk not found');
      const etag = `"${entry.rev}"`;
      /** @type {http.OutgoingHttpHeaders} */
      const head = {
        ...corsHeaders(req),
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Accept-Ranges': 'bytes',
        ETag: etag,
      };
      if (etagMatches(req, etag)) {
        res.writeHead(304, head);
        return res.end();
      }
      const enc = chooseEncoding(req);
      /** @type {Buffer} */
      let out;
      if (enc === 'br') {
        if (!entry.br) entry.br = compress(entry.raw, 'br');
        out = entry.br;
        head['Content-Encoding'] = 'br';
      } else if (enc === 'gzip') {
        if (!entry.gz) entry.gz = compress(entry.raw, 'gzip');
        out = entry.gz;
        head['Content-Encoding'] = 'gzip';
      } else {
        out = entry.raw;
      }
      if (cancelled.aborted || req.destroyed || res.destroyed) return;
      head['Content-Length'] = out.length;
      res.writeHead(200, head);
      if (req.method === 'HEAD') return res.end();
      return res.end(out);
    }

    if (pathname.startsWith('/atlas/content/')) {
      /** @type {string} */
      let id;
      try { id = decodeURIComponent(pathname.slice('/atlas/content/'.length)); } catch { return sendError(req, res, 400, 'Bad id'); }
      // Strict index lookup: request strings never touch the filesystem.
      // (a part of a JSON file is not in the index: readContent finds it by its file's own node)
      const bare = id.replace(/~written$/, ''), node = index.nodes.get(bare), inJson = !node && id.startsWith('j:') ? await index.readContent(id, 0) : null;
      const its = node ? node.hasContent && (node.fileRev || '') : inJson && inJson.rev;
      if (typeof its !== 'string') return sendError(req, res, 404, 'Content not found');
      const from = Math.max(0, parseInt(url.searchParams.get('from') || '0', 10) || 0);
      const etag = `"c:${its}:${from}${bare === id ? '' : ':w'}"`;
      if (etagMatches(req, etag)) {
        res.writeHead(304, {
          ...corsHeaders(req),
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-cache',
          ETag: etag,
        });
        return res.end();
      }
      try {
        const content = await index.readContent(id, from, ac.signal);
        if (cancelled.aborted || req.destroyed || res.destroyed) return;
        if (!content) return sendError(req, res, 404, 'Content not found');
        const buf = Buffer.from(JSON.stringify(content), 'utf8');
        return sendJson(req, res, buf, etag, cancelled);
      } catch (err) {
        if (cancelled.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        return sendError(req, res, 500, 'Read failed');
      }
    }

    if (pathname.startsWith('/atlas/preview/')) { // what a media file looks like: its own picture, or the one made of it
      /** @type {string} */
      let id;
      try { id = decodeURIComponent(pathname.slice('/atlas/preview/'.length)); } catch { return sendError(req, res, 400, 'Bad id'); }
      const node = index.nodes.get(id), pic = node && node.pic ? await index.picture(id) : null;
      if (cancelled.aborted || req.destroyed || res.destroyed) return;
      if (node && node.pic && node.kind === 'image') { res.writeHead(302, { ...corsHeaders(req), Location: '/atlas/asset/' + encodeURIComponent(id), 'Cache-Control': 'no-cache' }); return res.end(); }
      if (!node || !pic) return sendError(req, res, 404, 'No picture');
      const etag = `"p:${node.fileRev}"`, head = { ...corsHeaders(req), 'Content-Type': SVG, 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; font-src data:", 'Cache-Control': 'no-cache', ETag: etag };
      if (etagMatches(req, etag)) { res.writeHead(304, head); return res.end(); }
      res.writeHead(200, { ...head, 'Content-Length': Buffer.byteLength(pic.svg) }); return res.end(req.method === 'HEAD' ? undefined : pic.svg);
    }

    if (pathname.startsWith('/atlas/asset/')) {
      /** @type {string} */
      let id;
      try { id = decodeURIComponent(pathname.slice('/atlas/asset/'.length)); } catch { return sendError(req, res, 400, 'Bad id'); }
      const asset = index.assetPath(id);
      if (!asset) return sendError(req, res, 404, 'Asset not found');
      const etag = `"a:${asset.rev}"`;
      /** @type {http.OutgoingHttpHeaders} */
      const head = {
        ...corsHeaders(req),
        'Content-Type': MIME[asset.ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        ETag: etag,
      };
      if (etagMatches(req, etag)) {
        res.writeHead(304, head);
        return res.end();
      }
      try {
        const data = await fsp.readFile(asset.abs, { signal: ac.signal });
        if (cancelled.aborted || req.destroyed || res.destroyed) return;
        const part = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || '')); // (a player asks for a sound a part at a time, and Safari plays nothing without it)
        if (part && (part[1] || part[2])) {
          const a = part[1] ? +part[1] : Math.max(0, data.length - +(part[2] || 0)), b = part[1] && part[2] ? Math.min(+part[2], data.length - 1) : data.length - 1;
          if (a > b || a >= data.length) { res.writeHead(416, { ...head, 'Content-Range': `bytes */${data.length}` }); return res.end(); }
          res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${data.length}`, 'Content-Length': b - a + 1 }); return res.end(req.method === 'HEAD' ? undefined : data.subarray(a, b + 1));
        }
        head['Content-Length'] = data.length;
        res.writeHead(200, head);
        if (req.method === 'HEAD') return res.end();
        return res.end(data);
      } catch (err) {
        if (cancelled.aborted || (err instanceof Error && err.name === 'AbortError')) return;
        return sendError(req, res, 404, 'Asset not found');
      }
    }

    if (pathname === '/atlas/search') {
      const q = url.searchParams.get('q') || '';
      const limit = parseInt(url.searchParams.get('limit') || '30', 10) || 30;
      const hits = index.search(q, limit);
      const buf = Buffer.from(JSON.stringify(hits), 'utf8');
      return sendJson(req, res, buf, '', cancelled);
    }

    if (pathname.startsWith('/atlas/path/')) {
      /** @type {string} */
      let id;
      try { id = decodeURIComponent(pathname.slice('/atlas/path/'.length)); } catch { return sendError(req, res, 400, 'Bad id'); }
      const chain = index.path(id);
      if (!chain) return sendError(req, res, 404, 'Node not found');
      const etag = `"p:${index.rev}"`;
      const buf = Buffer.from(JSON.stringify(chain), 'utf8');
      return sendJson(req, res, buf, etag, cancelled);
    }

    if (pathname === '/atlas/links') {
      const ln = getLinks();
      if (url.searchParams.has('between')) {
        const rawBetween = url.searchParams.get('between') || '';
        const mods = rawBetween.split(',').map(s => s.trim()).filter(Boolean);
        const data = ln.between(mods.length ? mods : undefined);
        const etag = `"lb:${ln.rev}:${mods.join(',')}"`;
        const buf = Buffer.from(JSON.stringify(data), 'utf8');
        return sendJson(req, res, buf, etag, cancelled);
      }
      const data = ln.all();
      const etag = `"la:${ln.rev}"`;
      const buf = Buffer.from(JSON.stringify(data), 'utf8');
      return sendJson(req, res, buf, etag, cancelled);
    }

    if (pathname.startsWith('/atlas/links/')) {
      /** @type {string} */
      let id;
      try { id = decodeURIComponent(pathname.slice('/atlas/links/'.length)); } catch { return sendError(req, res, 400, 'Bad id'); }
      const ln = getLinks();
      const data = ln.forNode(id);
      if (!data) return sendError(req, res, 404, 'Node not found');
      const etag = `"l:${ln.rev}:${id}"`;
      const buf = Buffer.from(JSON.stringify(data), 'utf8');
      return sendJson(req, res, buf, etag, cancelled);
    }

    if (pathname === '/atlas/scope') {
      const scope = parseScopeQuery(url.searchParams);
      return sendScope(req, res, url, scope, cancelled);
    }

    return sendError(req, res, 404, 'Not found');
  }

  function close() {
    if (closed) return;
    closed = true;
    live.close();
    clearInterval(keepalive);
    for (const t of pending.values()) clearTimeout(t);
    pending.clear();
    for (const w of watchers) { try { w.close(); } catch { /* ignore */ } }
    watchers.length = 0;
    for (const res of sseClients.keys()) { try { res.end(); } catch { /* ignore */ } }
    sseClients.clear();
  }

  return {
    atlas,
    index,
    getLinks,
    live,
    upgrade: live.handleUpgrade,
    close,
    broadcastChanged,
    broadcastLive,
  };
}

// Lazy singleton handler so tools/serve.mjs can mount `atlas(req, res)` directly without setup.
/** @type {Atlas | null} */
let defaultInstance = null;
/**
 * Default mounted request handler for the current repository.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
export function atlas(req, res) {
  if (!defaultInstance) defaultInstance = createAtlas();
  return defaultInstance.atlas(req, res);
}

/**
 * The same instance's WebSocket, for a server that mounts `atlas`: `server.on('upgrade', upgrade)`.
 * @param {http.IncomingMessage} req
 * @param {import('node:stream').Duplex} socket
 * @param {Buffer} head
 */
export function upgrade(req, socket, head) {
  if (!defaultInstance) defaultInstance = createAtlas();
  defaultInstance.upgrade(req, socket, head);
}

/**
 * Start a standalone HTTP server, binding strictly to 127.0.0.1 unless `opts.host` is explicitly set.
 * @param {AtlasOptions & { port?: number | undefined, host?: string | undefined }} [opts]
 * @returns {Promise<AtlasServer>}
 */
export function startServer(opts = {}) {
  const wantPort = opts.port !== undefined ? opts.port : DEFAULT_PORT;
  const bindHost = opts.host || HOST;
  const inst = createAtlas(opts);
  const server = http.createServer((req, res) => { inst.atlas(req, res); });
  // (an upgraded socket is no longer one of the server's connections to close, so they are kept count of here)
  /** @type {Set<import('node:stream').Duplex>} */
  const upgraded = new Set();
  server.on('upgrade', (req, socket, head) => {
    upgraded.add(socket);
    socket.once('close', () => upgraded.delete(socket));
    inst.live.handleUpgrade(req, socket, head);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(wantPort, bindHost, () => {
      server.off('error', reject);
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : wantPort;
      resolve({
        server,
        host: bindHost,
        port,
        url: `http://${bindHost}:${port}/atlas`,
        atlas: inst.atlas,
        index: inst.index,
        live: inst.live,
        getLinks: inst.getLinks,
        broadcastChanged: inst.broadcastChanged,
        broadcastLive: inst.broadcastLive,
        close() {
          inst.close();
          return new Promise(r => {
            // (a moment for each to be told that the server is going; one that does not answer is not waited for)
            const cut = setTimeout(() => { for (const socket of upgraded) socket.destroy(); }, CLOSING_MS);
            server.close(() => { clearTimeout(cut); r(); });
            if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
          });
        },
      });
    });
  });
}

// CLI entry point: `node tools/atlas/server.mjs [--port 8097] [--root <dir>] [--data <dir>]`
// What is not this repository is only read: its notes are kept in memory, unless --data says where they go.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let port = DEFAULT_PORT;
  /** @type {string | undefined} */ let root;
  /** @type {string | undefined} */ let dataDir;
  for (let i = 0; i < args.length; ++i) {
    const arg = args[i] ?? '';
    if (arg === '--port' && args[i + 1] !== undefined) {
      const n = Number(args[++i]);
      if (Number.isInteger(n) && n >= 0 && n <= 65535) port = n;
    } else if (arg.startsWith('--port=')) {
      const n = Number(arg.slice(7));
      if (Number.isInteger(n) && n >= 0 && n <= 65535) port = n;
    } else if (arg === '--root' && args[i + 1]) {
      root = args[++i];
    } else if (arg.startsWith('--root=')) {
      root = arg.slice(7);
    } else if (arg === '--data' && args[i + 1]) {
      dataDir = args[++i];
    }
  }
  const other = root && fs.realpathSync(root) !== fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
  const srv = await startServer({ port, root, dataDir, ...(other && !dataDir ? { memory: true, persist: false } : {}) });
  console.log(`atlas server: http://${srv.host}:${srv.port}/atlas (${srv.index.nodes.size} nodes, ${srv.index.chunks.size} chunks, ${srv.index.buildMs.toFixed(0)} ms)`);
  const stop = async () => { await srv.close(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
