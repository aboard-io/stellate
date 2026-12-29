// Tests and measurements for the live atlas: SQLite store (WAL, FK, migrations,
// FTS5, two processes, SIGKILL crash recovery, live.jsonl import), RFC 6455 WebSocket
// (/atlas/ws: 200 sockets, fragments, ping/pong, hostile frames, slow-reader drop),
// chat (#refs, @mentions, real delete, unread), permissions, hostile HTTP, 50p+12a walk,
// phone-first reconnect, 300-edit note tracking, git worktrees, say.mjs, and source-http.
// Run: perl -e 'alarm 90; exec @ARGV' node tests/atlas-live.test.mjs
// MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { Duplex } from 'node:stream';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as SourceHttp from '../ui/lib/atlas/source-http.js';

import { buildIndex } from '../tools/atlas/index.mjs';
import { yardstick } from './atlas/yardstick.mjs';
import { startServer } from '../tools/atlas/server.mjs';
import {
  openStore,
  createSqliteStore,
  createMemoryStore,
  LATEST_SCHEMA_VERSION,
} from '../tools/atlas/store.mjs';
import {
  encodeFrame,
  closePayload,
  acceptKey,
  OP_CONT,
  OP_TEXT,
  OP_CLOSE,
  OP_PING,
  OP_PONG,
} from '../tools/atlas/ws.mjs';
import {
  createLive,
  PERMISSIONS,
  PERMISSION_VERBS,
  MAX_NAME_LEN,
  MAX_BODY_BYTES,
  MAX_HTTP_BYTES,
  MAX_MISSED_ITEMS,
  DEFAULT_WORKTREE_POLL_MS,
  reanchorQuote,
} from '../tools/atlas/live.mjs';
import { runSay, parseHookEvent, formatHookConfig, resolveTarget } from '../tools/atlas/say.mjs';

/** @typedef {import('../tools/atlas/live.mjs').Live} Live */
/** a server that a test asks @typedef {{ port: number, server: http.Server }} Srv */
/** @typedef {{ method?: string, headers?: http.OutgoingHttpHeaders, body?: string, signal?: AbortSignal }} Asking */
/** an answer that is JSON, as far as it is looked at here
 * @typedef {{ token?: string, text?: string, deleted_at?: string, message?: { id: string, text: string, edited_at?: string }, note?: { text: string }, room?: { id: string }, doing?: { who: string },
 *   refs?: string[], mentions?: string[], unread?: number, seq?: number, count?: number, items?: unknown[], more?: number }} Answer */
/** what comes over a socket, as far as it is looked at here
 * @typedef {{ type: string, who?: string, req_id?: string, seq?: number, items?: { seq: number }[], more?: number, data?: { who?: string, refs?: string[], message?: { text: string } } }} Said */
/** one side of a pair of streams. _pausePush: what is written to it waits @typedef {Duplex & { _pausePush?: boolean, _pendingWriteCb?: (e?: Error | null) => void }} Side */
/** @typedef {{ res: http.IncomingMessage, req: http.ClientRequest, events: { type: string, id: string, data: unknown }[], readonly bytes: number, close(): void }} Sse */
/** @typedef {{ upgraded: true, status?: undefined, socket: Duplex, clientSock: Side | null, messages: Said[], pongs: string[], readonly closeInfo: { code: number, reason: string } | null, readonly closed: boolean,
 *   sendJson(obj: object): void, sendRaw(rawBuf: Buffer): void, ping(str: string): void, close(code?: number, reason?: string): void }} Ws */
/** @typedef {{ upgraded: false, status: number | undefined, body: string }} Refused */
/** why a part was not run @typedef {{ skipped: string } | void} Skipped */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T_START = performance.now();

let checks = 0;
let failed = 0;
let skipped = 0;

/** @param {unknown} cond @param {string} msg */
function ok(cond, msg) {
  ++checks;
  if (!cond) {
    ++failed;
    console.error('  FAIL:', msg);
  }
}

/** what a loop inside a list reads of it, which is there @template T @param {readonly T[]} l @param {number} i @returns {T} */
const nth = (l, i) => { const v = l[i]; if (v === undefined) throw new Error('missing index ' + i); return v; };
const addressOf = (/** @type {http.Server} */ s) => { const a = s.address(); if (!a || typeof a === 'string') throw new Error('no address'); return a; };

/** the token of someone the owner asks in @param {Live} live @param {Parameters<Live['createInvite']>[1]} input */
function inviteToken(live, input) {
  const r = live.createInvite('owner', input);
  assert(r.ok);
  return r.token;
}

/** a note that the owner writes @param {Live} live @param {Parameters<Live['addNote']>[1]} input */
function noteOf(live, input) {
  const r = live.addNote('owner', input);
  assert(r.ok);
  return r.note;
}

/** @param {string} name @param {() => Promise<Skipped>} fn */
async function runPart(name, fn) {
  const t0 = performance.now();
  const c0 = checks;
  const f0 = failed;
  try {
    const res = await fn();
    const dt = performance.now() - t0;
    if (res && res.skipped) {
      ++skipped;
      console.log(`[${name}] SKIPPED (${res.skipped}) in ${dt.toFixed(0)} ms`);
    } else {
      const df = failed - f0;
      const dc = checks - c0;
      console.log(`[${name}] ${df ? `FAIL (${df}/${dc})` : `ok (${dc})`} in ${dt.toFixed(0)} ms`);
    }
  } catch (e) {
    const dt = performance.now() - t0;
    const code = e && typeof e === 'object' && 'code' in e && typeof e.code === 'string' ? e.code : '';
    const msg = e instanceof Error ? e.message : (e && typeof e === 'object' && 'syscall' in e ? String(e.syscall) : '');
    if ((code === 'EPERM' || code === 'EACCES') && /listen|bind|worktree/i.test(msg)) {
      ++skipped;
      console.log(`[${name}] SKIPPED (${code}: ${msg}) in ${dt.toFixed(0)} ms`);
    } else {
      ++failed;
      console.error(`[${name}] ERROR in ${dt.toFixed(0)} ms:`, e);
    }
  }
}

/** @param {number} seed */
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number[]} arr @param {number} p */
function percentile(arr, p) {
  if (!arr.length) {
    return 0;
  }
  const s = arr.slice().sort((a, b) => a - b);
  return nth(s, Math.min(s.length - 1, Math.floor(s.length * p)));
}

async function probeTcpLoopback() {
  const s = http.createServer((_q, r) => r.end('ok'));
  try {
    await new Promise((resolve, reject) => {
      s.once('error', reject);
      s.listen(0, '127.0.0.1', () => resolve(undefined));
    });
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err && typeof err.code === 'string' ? err.code : 'ERR';
    const msg = err instanceof Error ? err.message : String(err);
    return { canListen: false, canConnect: false, reason: `${code}: ${msg}` };
  }
  const { port } = addressOf(s);
  try {
    await new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/' }, res => {
        res.resume();
        res.on('end', resolve);
      });
      req.on('error', reject);
    });
    return { canListen: true, canConnect: true, reason: '' };
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e && typeof e.code === 'string' ? e.code : '';
    if (code === 'EPERM' || code === 'EACCES') {
      return { canListen: true, canConnect: false, reason: code };
    }
    throw e;
  } finally {
    await new Promise(r => s.close(() => r(undefined)));
  }
}

/** @param {{ highWaterMark?: number }} [opts] @returns {[Side, Side]} */
function makeDuplexPair(opts = {}) {
  const hwm = opts.highWaterMark || 16384;
  const makeSide = (/** @type {() => Side} */ peerRef) => {
    const s = new Duplex({
      highWaterMark: hwm,
      read() {},
      write(/** @type {Buffer} */ chunk, _enc, cb) {
        const peer = peerRef();
        if (peer.destroyed) {
          return cb();
        }
        if (peer._pausePush) {
          peer._pendingWriteCb = cb;
          return;
        }
        peer.push(chunk);
        cb();
      },
      final(cb) {
        const peer = peerRef();
        if (!peer.destroyed) {
          peer.push(null);
        }
        cb();
      },
      destroy(err, cb) {
        const peer = peerRef();
        if (peer && !peer.destroyed) {
          peer.push(null);
          peer.destroy();
        }
        cb(err);
      },
    });
    return Object.assign(s, { remoteAddress: '127.0.0.1', remoteFamily: 'IPv4', remotePort: 54321,
      setTimeout: () => s, setNoDelay: () => s, setKeepAlive: () => s });
  };
  /** @type {Side} */ let a;
  /** @type {Side} */ let b;
  a = makeSide(() => b);
  b = makeSide(() => a);
  return [a, b];
}

const NET = await probeTcpLoopback();
const USE_TCP = NET.canConnect;

/** @param {Srv} srv @param {string} reqPath @param {Asking} [opts]
 * @returns {Promise<{ status: number | undefined, headers: http.IncomingHttpHeaders, body: Buffer, json: Answer | null }>} */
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
      res.on('end', () => {
        const body = Buffer.concat(parts);
        /** @type {Answer | null} */ let json = null;
        try {
          /** @type {Answer} */ const parsed = JSON.parse(body.toString('utf8'));
          json = parsed;
        } catch {
          // Non-JSON response.
        }
        resolve({ status: res.statusCode, headers: res.headers, body, json });
      });
    });
    req.on('error', reject);
    if (opts.body !== undefined) {
      req.write(opts.body);
    }
    req.end();
  });
}

/** @param {Srv} srv @param {string} reqPath @param {http.OutgoingHttpHeaders} [headers] @returns {Promise<Sse>} */
function openSse(srv, reqPath, headers = {}) {
  return new Promise((resolve, reject) => {
    /** @type {Side | null} */ let clientSockRef = null;
    /** @type {http.RequestOptions} */ const reqOpts = {
      host: '127.0.0.1',
      port: srv.port,
      method: 'GET',
      path: reqPath,
      headers: { Accept: 'text/event-stream', ...headers },
    };
    if (!USE_TCP) {
      reqOpts.createConnection = () => {
        const [clientSock, serverSock] = makeDuplexPair();
        clientSockRef = clientSock;
        srv.server.emit('connection', serverSock);
        return clientSock;
      };
    }
    /** @type {Sse['events']} */ const events = [];
    let bytes = 0;
    let buf = '';
    const req = http.request(reqOpts, res => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`SSE status ${res.statusCode}`));
      }
      res.on('data', (/** @type {Buffer} */ chunk) => {
        bytes += chunk.length;
        buf += chunk.toString('utf8');
        /** @type {number} */ let sep;
        while ((sep = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, sep);
          buf = buf.slice(sep + 2);
          let type = 'message';
          let id = '';
          /** @type {string[]} */ const dataLines = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) {
              type = line.slice(6).trim();
            } else if (line.startsWith('id:')) {
              id = line.slice(3).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trimStart());
            }
          }
          if (dataLines.length) {
            try {
              events.push({ type, id, data: JSON.parse(dataLines.join('\n')) });
            } catch {
              // Ignore malformed JSON.
            }
          }
        }
      });
      resolve({
        res,
        req,
        events,
        get bytes() {
          return bytes;
        },
        close() {
          req.destroy();
          res.destroy();
          if (clientSockRef) {
            clientSockRef.destroy();
          }
        },
      });
    });
    req.on('error', (/** @type {NodeJS.ErrnoException} */ err) => {
      if (err && err.code === 'ECONNRESET') {
        return;
      }
      reject(err);
    });
    req.end();
  });
}

/** Minimal RFC 6455 test client working over real TCP OR in-memory Duplex stream pairs.
 * @param {Srv} srv @param {string} reqPath @param {http.OutgoingHttpHeaders} [headers] @param {{ highWaterMark?: number }} [streamOpts] @returns {Promise<Ws | Refused>} */
function openWs(srv, reqPath, headers = {}, streamOpts = {}) {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const expectedAccept = acceptKey(key);
    /** @type {Side | null} */ let clientSock = null;
    /** @type {http.RequestOptions} */ const reqOpts = {
      host: '127.0.0.1',
      port: srv.port,
      method: 'GET',
      path: reqPath,
      headers: {
        Upgrade: 'websocket',
        Connection: 'Upgrade',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': key,
        ...headers,
      },
    };
    if (!USE_TCP) {
      reqOpts.createConnection = () => {
        const [c, s] = makeDuplexPair(streamOpts);
        clientSock = c;
        srv.server.emit('connection', s);
        return c;
      };
    }

    const req = http.request(reqOpts);
    req.on('response', res => {
      /** @type {Buffer[]} */ const parts = [];
      res.on('data', (/** @type {Buffer} */ d) => parts.push(d));
      res.on('end', () => resolve({
        upgraded: false,
        status: res.statusCode,
        body: Buffer.concat(parts).toString('utf8'),
      }));
    });
    req.on('upgrade', (res, socket, head) => {
      if (res.headers['sec-websocket-accept'] !== expectedAccept) {
        socket.destroy();
        return reject(new Error('Bad Sec-WebSocket-Accept'));
      }
      /** @type {Said[]} */ const messages = [];
      /** @type {string[]} */ const pongs = [];
      /** @type {Ws['closeInfo']} */ let closeInfo = null;
      let closed = false;
      /** @type {Buffer} */ let buf = Buffer.alloc(0);

      const parse = (/** @type {Buffer} */ chunk) => {
        buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
        while (buf.length >= 2) {
          const op = buf.readUInt8(0) & 0x0f;
          let len = buf.readUInt8(1) & 0x7f;
          let off = 2;
          if (len === 126) {
            if (buf.length < 4) {
              return;
            }
            len = buf.readUInt16BE(2);
            off = 4;
          } else if (len === 127) {
            if (buf.length < 10) {
              return;
            }
            len = Number(buf.readBigUInt64BE(2));
            off = 10;
          }
          if (buf.length < off + len) {
            return;
          }
          const payload = buf.subarray(off, off + len);
          buf = buf.subarray(off + len);
          if (op === OP_TEXT) {
            try {
              /** @type {Said} */ const parsed = JSON.parse(payload.toString('utf8'));
              messages.push(parsed);
            } catch {
              messages.push({ type: payload.toString('utf8') });
            }
          } else if (op === OP_PONG) {
            pongs.push(payload.toString('utf8'));
          } else if (op === OP_PING) {
            socket.write(encodeFrame(OP_PONG, payload, { masked: true }));
          } else if (op === OP_CLOSE) {
            const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
            const reason = payload.length > 2 ? payload.subarray(2).toString('utf8') : '';
            closeInfo = { code, reason };
            closed = true;
          }
        }
      };

      socket.on('data', parse);
      socket.on('close', () => { closed = true; });
      socket.on('error', () => { closed = true; });
      if (head && head.length) {
        parse(head);
      }

      resolve({
        upgraded: true,
        socket,
        clientSock,
        messages,
        pongs,
        get closeInfo() {
          return closeInfo;
        },
        get closed() {
          return closed;
        },
        sendJson(obj) {
          socket.write(encodeFrame(OP_TEXT, JSON.stringify(obj), { masked: true }));
        },
        sendRaw(rawBuf) {
          socket.write(rawBuf);
        },
        ping(str) {
          socket.write(encodeFrame(OP_PING, str, { masked: true }));
        },
        close(code = 1000, reason = '') {
          if (!socket.destroyed) {
            try {
              socket.end(encodeFrame(OP_CLOSE, closePayload(code, reason), { masked: true }));
            } catch {
              // Ignore write-after-end.
            }
            socket.destroy();
          }
          closed = true;
        },
      });
    });
    req.on('error', reject);
    req.end();
  });
}

/** openWs, where it must be let in @param {Parameters<typeof openWs>} asked */
async function letIn(...asked) {
  const w = await openWs(...asked);
  assert(w.upgraded, `not upgraded: ${w.status}`);
  return w;
}

/** fetch, as far as source-http.js reads what it gives @param {Srv} srv @returns {typeof fetch} */
function makeFetchFor(srv) {
  if (USE_TCP) {
    return fetch;
  }
  return (/** @type {string} */ urlStr, /** @type {Asking} */ init = {}) => new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const signal = init.signal;
    if (signal && signal.aborted) {
      return reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    }
    const req = http.request({
      host: '127.0.0.1',
      port: srv.port,
      method: init.method || 'GET',
      path: u.pathname + u.search,
      headers: { Connection: 'close', ...(init.headers || {}) },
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
            res.on('data', (/** @type {Buffer} */ chunk) => {
              try { controller.enqueue(new Uint8Array(chunk)); } catch {}
            });
            res.on('end', () => {
              try { controller.close(); } catch {}
            });
            res.on('error', err => {
              try { controller.error(err); } catch {}
            });
            if (signal) {
              signal.addEventListener('abort', () => {
                req.destroy();
                res.destroy();
                try { controller.close(); } catch {}
              }, { once: true });
            }
          },
          cancel() {
            req.destroy();
            res.destroy();
          },
        });
        return resolve({
          ok: Number(res.statusCode) >= 200 && Number(res.statusCode) < 300,
          status: res.statusCode,
          body,
          async json() { throw new Error('stream'); },
        });
      }
      /** @type {Buffer[]} */ const chunks = [];
      res.on('data', (/** @type {Buffer} */ d) => chunks.push(d));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        resolve({
          ok: Number(res.statusCode) >= 200 && Number(res.statusCode) < 300,
          status: res.statusCode,
          async json() { return JSON.parse(buf.toString('utf8')); },
          async text() { return buf.toString('utf8'); },
        });
      });
    });
    req.on('error', reject);
    if (signal) {
      signal.addEventListener('abort', () => {
        req.destroy();
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      }, { once: true });
    }
    if (init.body) {
      req.write(init.body);
    }
    req.end();
  });
}

/** @param {Srv} srv @returns {NonNullable<Parameters<typeof runSay>[2]>['request']} */
function makeSayTransport(srv) {
  if (USE_TCP) {
    return undefined;
  }
  return (reqOpts, cb) => http.request({
    ...reqOpts,
    createConnection: () => {
      const [clientSock, serverSock] = makeDuplexPair();
      srv.server.emit('connection', serverSock);
      return clientSock;
    },
  }, cb);
}

function resolveGitBin() {
  for (const dir of String(process.env['PATH'] || '').split(path.delimiter)) {
    if (!dir) {
      continue;
    }
    const cand = path.join(dir, 'git');
    try {
      fs.accessSync(cand, fs.constants.X_OK);
      return cand;
    } catch {
      // Try next PATH directory.
    }
  }
  return 'git';
}

const GIT_BIN = resolveGitBin();

function makeGitRepo(prefix = 'atlas-live-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const git = (/** @type {string[]} */ args, cwd = dir) => execFileSync(GIT_BIN, args, {
    cwd,
    stdio: 'pipe',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  });
  git(['init', '-q', '-b', 'main']);
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'ui'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });

  fs.writeFileSync(path.join(dir, 'src/engine.js'), [
    '// Audio engine core',
    'export function renderBlock(buf, gain) {',
    '  let sum = 0;',
    '  for (let i = 0; i < buf.length; ++i) sum += buf[i] * gain;',
    '  return sum;',
    '}',
    '',
    'export function resetEngine(state) {',
    '  state.phase = 0;',
    '  return state;',
    '}',
  ].join('\n') + '\n');

  const surfLines = [...Array(120).keys()].map(i => `const row_${i} = ${i};`);
  fs.writeFileSync(path.join(dir, 'ui/surface.js'), surfLines.join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'src/filter.js'), [
    'export function lowpass(x, cut) {',
    '  return x * cut;',
    '}',
    'export function highpass(x, cut) {',
    '  return x * (1 - cut);',
    '}',
  ].join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'docs/NOTE.md'), '# Notes\n\nInitial manual text.\n');
  for (let i = 0; i < 20; ++i) {
    fs.writeFileSync(path.join(dir, `src/mod_${i}.js`), `export function fn_${i}(v) {\n  return v + ${i};\n}\n`);
  }
  git(['add', '.']);
  git(['commit', '-q', '-m', 'initial']);
  return { dir, git, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const metrics = {
  sqliteFts5: false,
  twoProcWrites: 0,
  crashAcked: 0,
  wsSocketsOpened: 0,
  wsSlowDropped: 0,
  wsSlowBytes: 0,
  simSec: 600,
  bytesPerSecPerPerson: 0,
  presenceFlushRateHz: 0,
  doingP50Ms: 0,
  doingP95Ms: 0,
  presenceP50Ms: 0,
  presenceP95Ms: 0,
  noteP50Ms: 0,
  noteP95Ms: 0,
  getP50Ms: 0,
  getP95Ms: 0,
  earlyRejectBytes: 0,
  missedReturned: 0,
  missedMore: 0,
  editsSurvived: 0,
  worktrees12PollWallMs: 0,
  worktrees12FullCpuPct: 0,
  worktrees12WatchedCpuPct: 0,
  sayNoServerP50Ms: 0,
  sayNoServerMaxMs: 0,
};

// =========================================================================
// PART 1: SQLITE STORE, MIGRATION V1->V2, TWO PROCESSES, SIGKILL CRASH, JSONL IMPORT
// =========================================================================
await runPart('1-sqlite-migrations-crash', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-store-'));
  /** @type {import('node:child_process').ChildProcess[]} */ const children = [];
  try {
    // 1a. Migration from user_version 1 -> LATEST_SCHEMA_VERSION (2)
    const migPath = path.join(tmp, 'mig.sqlite');
    const s1 = createSqliteStore({ dbPath: migPath, targetVersion: 1 });
    ok(s1.userVersion() === 1, 'store opened at schema v1');
    s1.upsertPerson({ id: 'u1', name: 'Alice', kind: 'person', role: 'editor' });
    s1.upsertPlace({ id: 'f:ui/surface.js', path: 'ui/surface.js', name: 'surface.js', lines: 120 });
    s1.createThread({ id: 't1', place_id: 'f:ui/surface.js', quote: 'row_1', created_at: '2026-01-01T00:00:00Z' });
    s1.addMessage({
      id: 'm1',
      thread_id: 't1',
      by: 'u1',
      text: 'legacy migration searchable phrase',
      created_at: '2026-01-01T00:00:00Z',
    });
    s1.close();

    const s2 = openStore({ dbPath: migPath, importLegacy: false });
    try {
      metrics.sqliteFts5 = s2.fts5;
      ok(s2.kind === 'sqlite' && s2.userVersion() === LATEST_SCHEMA_VERSION, `migrated v1 -> v${s2.userVersion()}`);
      ok(s2.integrityCheck() === 'ok', 'migrated DB integrity_check ok');
      ok(s2.getPerson('u1')?.name === 'Alice', 'v1 person survived migration');
      const hits = s2.searchMessages('searchable');
      ok(hits.length === 1 && hits[0]?.id === 'm1', `FTS5/LIKE search finds migrated v1 message (fts5=${s2.fts5})`);
    } finally {
      s2.close();
    }

    // 1b. LIKE fallback when FTS5 disabled + in-memory twin parity + no-sqlite fallback
    const likeStore = createSqliteStore({ dbPath: path.join(tmp, 'like.sqlite'), disableFts5: true });
    try {
      likeStore.addMessage({ id: 'lk1', room_id: 'all', by: 'owner', text: 'needle_like_match', created_at: '2026-01-01T00:00:00Z' });
      ok(likeStore.fts5 === false && likeStore.searchMessages('needle_like').length === 1, 'LIKE search fallback works');
    } finally {
      likeStore.close();
    }
    const memTwin = createMemoryStore();
    memTwin.addMessage({ id: 'mm1', room_id: 'all', by: 'owner', text: 'memory twin search', created_at: '2026-01-01T00:00:00Z' });
    ok(memTwin.kind === 'memory' && memTwin.searchMessages('twin').length === 1, 'memory twin parity');
    const origWarn = console.warn;
    let warnCount = 0;
    console.warn = () => { ++warnCount; };
    try {
      const fb1 = openStore({ dataDir: tmp, forceNoSqlite: true });
      const fb2 = openStore({ dataDir: tmp, forceNoSqlite: true });
      ok(fb1.kind === 'memory' && fb2.kind === 'memory' && warnCount === 1, 'missing node:sqlite warns once and runs in memory');
    } finally {
      console.warn = origWarn;
    }

    // 1c. One-time import from legacy live.jsonl (presence skipped; second open does not duplicate)
    const impDir = path.join(tmp, 'legacy');
    fs.mkdirSync(impDir, { recursive: true });
    const legacyLines = [
      JSON.stringify({ t: 'person', person: { id: 'old1', name: 'OldUser', kind: 'person', role: 'guest' } }),
      JSON.stringify({ t: 'presence', who: 'old1' }),
      JSON.stringify({ t: 'doing', doing: { who: 'old1', kind: 'agent', id: 'f:src/a.js', verb: 'edit', what: 'old', at: 1000 } }),
      JSON.stringify({ t: 'note', note: { id: 'n_old', on: 'f:src/a.js', by: 'old1', text: 'imported note', created_at: '2026-01-01T00:00:00Z' } }),
    ];
    fs.writeFileSync(path.join(impDir, 'live.jsonl'), legacyLines.join('\n') + '\n');
    const imp1 = openStore({ dataDir: impDir });
    ok(imp1.getPerson('old1')?.name === 'OldUser', 'legacy live.jsonl person imported');
    ok(imp1.listMessages().some(m => m.id === 'n_old'), 'legacy live.jsonl note imported');
    const evCount1 = imp1.latestSeq();
    imp1.close();
    const imp2 = openStore({ dataDir: impDir });
    ok(imp2.latestSeq() === evCount1, 'legacy live.jsonl imported only once');
    imp2.close();

    // 1d. Two processes writing concurrently to one SQLite file
    const sharedDb = path.join(tmp, 'two-proc.sqlite');
    const initShared = openStore({ dbPath: sharedDb, importLegacy: false });
    initShared.close();
    const storeUrl = new URL('../tools/atlas/store.mjs', import.meta.url).href;
    const workerCode = `
      import { openStore } from ${JSON.stringify(storeUrl)};
      const dbPath = process.argv[1];
      const tag = process.argv[2];
      const s = openStore({ dbPath, importLegacy: false });
      for (let i = 0; i < 40; ++i) {
        s.addMessage({
          id: tag + '-' + i,
          room_id: 'all',
          by: tag,
          text: 'msg from ' + tag + ' #' + i,
          created_at: new Date().toISOString(),
        });
      }
      s.close();
    `;
    const runChild = (/** @type {string} */ tag) => new Promise((resolve, reject) => {
      const c = spawn(process.execPath, ['--input-type=module', '-e', workerCode, sharedDb, tag], {
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      children.push(c);
      let errOut = '';
      c.stderr.on('data', (/** @type {Buffer} */ d) => { errOut += d.toString(); });
      c.on('exit', code => {
        if (code === 0) {
          resolve(undefined);
        } else {
          reject(new Error(`child ${tag} exited ${code}: ${errOut}`));
        }
      });
    });
    await Promise.all([runChild('procA'), runChild('procB')]);
    const checkShared = openStore({ dbPath: sharedDb, importLegacy: false });
    try {
      const allMsgs = checkShared.listMessages({ room_id: 'all' });
      metrics.twoProcWrites = allMsgs.length;
      ok(allMsgs.length === 80 && checkShared.integrityCheck() === 'ok', `two processes wrote ${allMsgs.length}/80 messages cleanly`);
    } finally {
      checkShared.close();
    }

    // 1e. Crash in the middle of a write (SIGKILL child, reopen, zero acked loss, integrity_check ok)
    const crashDb = path.join(tmp, 'crash.sqlite');
    const initCrash = openStore({ dbPath: crashDb, importLegacy: false });
    initCrash.close();
    const crashCode = `
      import { openStore } from ${JSON.stringify(storeUrl)};
      const s = openStore({ dbPath: process.argv[1], importLegacy: false });
      for (let i = 0; i < 5000; ++i) {
        const id = 'ack-' + i;
        s.addMessage({ id, room_id: 'all', by: 'owner', text: 'payload-' + i, created_at: new Date().toISOString() });
        process.stdout.write(id + '\\n');
      }
      s.close();
    `;
    /** @type {string[]} */ const acked = [];
    await new Promise(resolve => {
      const c = spawn(process.execPath, ['--input-type=module', '-e', crashCode, crashDb], {
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      children.push(c);
      let lineBuf = '';
      let killed = false;
      c.stdout.on('data', (/** @type {Buffer} */ d) => {
        lineBuf += d.toString('utf8');
        /** @type {number} */ let nl;
        while ((nl = lineBuf.indexOf('\n')) >= 0) {
          const id = lineBuf.slice(0, nl).trim();
          lineBuf = lineBuf.slice(nl + 1);
          if (id) {
            acked.push(id);
          }
        }
        if (!killed && acked.length >= 25) {
          killed = true;
          try {
            c.kill('SIGKILL');
          } catch {
            // Child already exited.
          }
        }
      });
      c.on('exit', resolve);
    });
    const afterCrash = openStore({ dbPath: crashDb, importLegacy: false });
    try {
      metrics.crashAcked = acked.length;
      ok(afterCrash.integrityCheck() === 'ok', 'SIGKILL recovery PRAGMA integrity_check === ok');
      const missing = acked.filter(id => !afterCrash.getMessage(id));
      ok(acked.length >= 25 && missing.length === 0, `all ${acked.length} acknowledged writes survived SIGKILL (missing=${missing.length})`);
    } finally {
      afterCrash.close();
    }
  } finally {
    for (const c of children) {
      if (c.exitCode === null) {
        try { c.kill('SIGKILL'); } catch {}
      }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// =========================================================================
// PART 2: ROLES x VERBS, SQL/HTML VERBATIM TEXT, CHAT (#REFS, @, DELETE, UNREAD)
// =========================================================================
await runPart('2-roles-sql-html-chat', /** @returns {Promise<Skipped>} */ async () => {
  if (!NET.canListen) {
    return { skipped: NET.reason };
  }
  const repo = makeGitRepo('atlas-live-chat-');
  const dataDir = path.join(repo.dir, '.atlas');
  let vTime = 1_750_000_000_000;
  /** @type {import('../tools/atlas/server.mjs').AtlasServer | null} */ let srv = null;
  try {
    const idx = buildIndex(repo.dir);
    srv = await startServer({
      port: 0,
      index: idx,
      watch: false,
      watchWorktrees: false,
      dataDir,
      persist: true,
      now: () => vTime,
    });
    const live = srv.live;
    const targetFile = 'f:src/engine.js';

    const edInv = await rawRequest(srv, '/atlas/people', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'invite', name: 'Editor One', role: 'editor', id: 'ed1' }),
    });
    const guInv = await rawRequest(srv, '/atlas/people', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'invite', name: 'Guest One', role: 'guest', id: 'gu1' }),
    });
    const edToken = edInv.json?.token;
    const guToken = guInv.json?.token;
    assert(edToken && guToken);
    ok(edInv.status === 201 && guInv.status === 201, 'invites created');
    ok(live.authenticateToken(edToken)?.id === 'ed1', 'editor token valid');
    ok(live.authenticateToken(edToken.slice(0, -1) + (edToken.endsWith('a') ? 'b' : 'a')) === null, 'mutated token rejected');

    // Full PERMISSIONS matrix across all roles and verbs (including ws, typing, chat, room, edit/delete)
    const sent = (/** @type {string} */ by, /** @type {string} */ text) => {
      const r = live.sendMessage(by, { room_id: 'all', text });
      assert(r.ok);
      return r.message.id;
    };
    const ownMsgs = {
      owner: sent('owner', 'own-owner'),
      editor: sent('ed1', 'own-ed1'),
      guest: sent('gu1', 'own-gu1'),
      anonymous: 'none',
    };
    const otherMsgs = {
      owner: ownMsgs.guest,
      editor: ownMsgs.guest,
      guest: ownMsgs.owner,
      anonymous: ownMsgs.owner,
    };
    const actors = {
      owner: { id: 'owner', role: 'owner' },
      editor: { id: 'ed1', role: 'editor' },
      guest: { id: 'gu1', role: 'guest' },
      anonymous: { id: '', role: 'anonymous' },
    };
    for (const role of Object.keys(PERMISSIONS).filter(/** @returns {r is keyof typeof PERMISSIONS} */ r => r in PERMISSIONS)) {
      for (const verb of PERMISSION_VERBS) {
        const rule = PERMISSIONS[role][verb];
        const actor = actors[role];
        if (rule === 'own') {
          ok(live.can(actor, verb, ownMsgs[role]) === true, `can(${role}, ${verb}, own)`);
          ok(live.can(actor, verb, otherMsgs[role]) === false, `can(${role}, ${verb}, other) === false`);
        } else {
          ok(live.can(actor, verb, targetFile) === rule, `can(${role}, ${verb}) === ${rule}`);
        }
      }
    }

    // Text that looks like SQL or HTML MUST come back EXACTLY as it went in
    const sqlHtmlText = "Robert'); DROP TABLE messages; -- <script>alert(1)</script> <img src=x onerror=y> SELECT * FROM people WHERE 1=1";
    const rWeirdChat = await rawRequest(srv, '/atlas/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_id: 'all', text: sqlHtmlText }),
    });
    ok(rWeirdChat.status === 201 && rWeirdChat.json?.message?.text === sqlHtmlText, 'SQL/HTML chat text comes back verbatim');
    ok(rWeirdChat.headers['x-content-type-options'] === 'nosniff', 'nosniff header present');
    const rWeirdNote = await rawRequest(srv, '/atlas/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on: targetFile, text: sqlHtmlText }),
    });
    ok(rWeirdNote.status === 201 && rWeirdNote.json?.note?.text === sqlHtmlText, 'SQL/HTML note text comes back verbatim');
    ok(live.people().length >= 3 && live.store.integrityCheck() === 'ok', 'tables intact after SQL-like payload');

    // Chat rooms, #place refs, @mentions, edit own, real delete (erased from sqlite file!), unread
    const placeRoom = await rawRequest(srv, '/atlas/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${edToken}` },
      body: JSON.stringify({ place_id: 'f:ui/surface.js', name: 'Surface' }),
    });
    ok(placeRoom.status === 201 && placeRoom.json?.room?.id === 'room:f:ui/surface.js', 'editor creates place room');

    const guestRoomDenied = await rawRequest(srv, '/atlas/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${guToken}` },
      body: JSON.stringify({ place_id: 'f:src/engine.js' }),
    });
    ok(guestRoomDenied.status === 403, 'guest cannot create room');

    const secretCanary = 'SECRET_DELETED_CHAT_CANARY_424242';
    const rRef = await rawRequest(srv, '/atlas/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${guToken}` },
      body: JSON.stringify({
        room_id: 'room:f:ui/surface.js',
        text: `Look at #f:ui/surface.js and #f:nonexistent.js @ed1 ${secretCanary}`,
      }),
    });
    ok(rRef.status === 201, 'guest posts chat with #ref and @mention');
    ok(JSON.stringify(rRef.json?.refs) === '["f:ui/surface.js"]', `resolved existing #ref only: ${JSON.stringify(rRef.json?.refs)}`);
    ok(rRef.json?.mentions?.includes('ed1'), 'resolved @ed1 mention');

    // Unread tracking for ed1
    const uBefore = await rawRequest(srv, '/atlas/unread', { headers: { Authorization: `Bearer ${edToken}` } });
    ok(uBefore.status === 200 && Number(uBefore.json?.unread) >= 1, `ed1 has unread=${uBefore.json?.unread}`);
    const uMark = await rawRequest(srv, '/atlas/unread', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${edToken}` },
      body: JSON.stringify({ seq: uBefore.json?.seq }),
    });
    ok(uMark.status === 200 && uMark.json?.unread === 0, 'markSeen clears unread count');

    // Guest edits own message, denied editing editor's message
    const msgId = rRef.json?.message?.id;
    assert(msgId);
    const edEditDenied = await rawRequest(srv, `/atlas/messages/${encodeURIComponent(msgId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${edToken}` },
      body: JSON.stringify({ text: 'hijack' }),
    });
    ok(edEditDenied.status === 403, 'editor cannot edit guest message');

    const guEdit = await rawRequest(srv, `/atlas/messages/${encodeURIComponent(msgId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${guToken}` },
      body: JSON.stringify({ text: `Edited ${secretCanary} #f:src/engine.js` }),
    });
    ok(guEdit.status === 200 && !!guEdit.json?.message?.edited_at && guEdit.json?.refs?.includes('f:src/engine.js'), 'guest edits own message');

    // Real delete: nothing left in the SQLite file (or FTS5) except that it was deleted!
    const guDel = await rawRequest(srv, `/atlas/messages/${encodeURIComponent(msgId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${guToken}` },
    });
    ok(guDel.status === 200 && guDel.json?.text === '' && !!guDel.json?.deleted_at, 'guest deletes own message');
    ok(live.messages({ q: secretCanary }).length === 0, 'deleted message removed from FTS5 search');

    // Verify raw .atlas/atlas.sqlite + WAL bytes contain ZERO trace of the deleted secret canary!
    assert(live.dbPath);
    const dbBytes = fs.readFileSync(live.dbPath);
    const walPath = live.dbPath + '-wal';
    const walBytes = fs.existsSync(walPath) ? fs.readFileSync(walPath) : Buffer.alloc(0);
    const needle = Buffer.from(secretCanary, 'utf8');
    ok(!dbBytes.includes(needle) && !walBytes.includes(needle), 'deleted message text physically erased from SQLite file (secure_delete)');

    // Presence and typing are NEVER stored in SQLite
    live.setPresence('ed1', { view: { id: targetFile, cover: 0.5 }, point: { id: targetFile, x: 0.2, y: 0.8 } });
    live.setTyping('ed1', { room_id: 'all', active: true });
    const eventsAfter = live.missed(0, 50).items;
    ok(!eventsAfter.some(e => e.type === 'presence' || e.type === 'typing'), 'presence and typing NEVER stored in SQLite events');
  } finally {
    if (srv) {
      await srv.close();
    }
    repo.cleanup();
  }
});

// =========================================================================
// PART 3: HOSTILE HTTP INPUT, PATH ESCAPE, EARLY 413 REJECT, 127.0.0.1 BIND
// =========================================================================
await runPart('3-hostile-http-security', /** @returns {Promise<Skipped>} */ async () => {
  if (!NET.canListen) {
    return { skipped: NET.reason };
  }
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-outer-'));
  const secretPath = path.join(outer, 'secret.txt');
  fs.writeFileSync(secretPath, 'OUTSIDE_REPO_SECRET_DATA\n');
  const repo = makeGitRepo('atlas-live-hostile-');
  fs.symlinkSync(secretPath, path.join(repo.dir, 'src/escape.js'));
  let vTime = 1_750_050_000_000;
  /** @type {import('../tools/atlas/server.mjs').AtlasServer | null} */ let srv = null;
  try {
    const idx = buildIndex(repo.dir);
    const on = srv = await startServer({
      port: 0,
      index: idx,
      watch: false,
      watchWorktrees: false,
      persist: false,
      now: () => vTime,
    });
    const targetFile = 'f:src/engine.js';

    ok(srv.host === '127.0.0.1' && addressOf(srv.server).address === '127.0.0.1', 'default bind is 127.0.0.1 alone');

    for (const fwdHdr of ['Forwarded', 'X-Forwarded-For', 'X-Real-IP', 'Via', 'CF-Connecting-IP']) {
      const r = await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [fwdHdr]: '127.0.0.1' },
        body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'spoof' }),
      });
      ok(r.status === 401, `forwarding header ${fwdHdr} denied owner`);
    }

    const edToken = inviteToken(srv.live, { name: 'Ed', role: 'editor', id: 'ed' });
    const dnsRebind = await rawRequest(srv, '/atlas/doing', {
      method: 'POST',
      headers: { Host: 'attacker.example:8097', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'x' }),
    });
    ok(dnsRebind.status === 403, 'DNS rebinding Host rejected');

    const badOrigin = await rawRequest(srv, '/atlas/doing', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'x' }),
    });
    ok(badOrigin.status === 403, 'cross-site Origin rejected');

    const proxiedCsrf = await rawRequest(srv, '/atlas/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.9',
        'X-Forwarded-Host': 'atlas.example',
        Origin: 'https://evil.example',
        Authorization: `Bearer ${edToken}`,
      },
      body: JSON.stringify({ on: targetFile, text: 'x' }),
    });
    ok(proxiedCsrf.status === 403, 'proxied cross-site Origin rejected');

    const formPost = await rawRequest(srv, '/atlas/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'on=system&text=form',
    });
    ok(formPost.status === 415, 'form-urlencoded rejected with 415');

    // No path outside repo can be read or named through `file`
    const outsideFiles = [
      '../../etc/passwd',
      '../secret.txt',
      secretPath,
      '/etc/passwd',
      'src/escape.js',
      'src/../../../etc/passwd',
      'src\\..\\..\\etc\\passwd',
      'src/engine.js\x00.txt',
    ];
    for (const badFile of outsideFiles) {
      const rDoing = await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: badFile, verb: 'read', what: 'probe' }),
      });
      ok(rDoing.status === 400, `POST /doing rejects outside file ${JSON.stringify(badFile)}`);
      const rLive = await rawRequest(srv, '/atlas/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: [{ file: badFile, heat: 1, what: 'probe' }] }),
      });
      ok(rLive.status === 200 && rLive.json?.count === 0, `POST /live ignores outside file`);
      const sayTarget = resolveTarget(badFile, repo.dir);
      ok(!sayTarget.file || !sayTarget.file.includes('..'), 'say.mjs resolveTarget blocks outside path');
    }

    // Caps: 60-char name, 32 KB body
    const rLongWho = await rawRequest(srv, '/atlas/doing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ who: 'W'.repeat(90), id: targetFile, verb: 'edit', what: 'long' }),
    });
    ok(rLongWho.status === 200 && rLongWho.json?.doing?.who.length === MAX_NAME_LEN, 'name cut at 60');

    const rCutBody = await rawRequest(srv, '/atlas/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on: targetFile, text: 'z'.repeat(40000) }),
    });
    ok(rCutBody.status === 201 && Buffer.byteLength(rCutBody.json?.note?.text ?? '', 'utf8') === MAX_BODY_BYTES, 'body cut at 32 KB');

    // Oversized body refused BEFORE it is read whole
    /** @type {Promise<{ status: number | undefined, read: number }>} */
    const clEarlyP = new Promise(resolve => {
      /** @type {http.RequestOptions} */ const reqOpts = {
        host: '127.0.0.1',
        port: on.port,
        method: 'POST',
        path: '/atlas/notes',
        headers: { 'Content-Type': 'application/json', 'Content-Length': String(5 * 1024 * 1024), Connection: 'close' },
      };
      if (!USE_TCP) {
        reqOpts.createConnection = () => {
          const [c, s] = makeDuplexPair();
          on.server.emit('connection', s);
          return c;
        };
      }
      let settled = false;
      const done = (/** @type {{ status: number | undefined, read: number }} */ v) => { if (!settled) { settled = true; resolve(v); } };
      const req = http.request(reqOpts, res => {
        res.resume();
        res.on('end', () => done({ status: res.statusCode, read: on.live.stats().lastRejectedBytesRead }));
      });
      req.on('error', () => done({ status: 413, read: on.live.stats().lastRejectedBytesRead }));
      req.write('{"on":"f:src/engine.js","text":"' + 'a'.repeat(8192));
    });
    const clEarly = await clEarlyP;
    ok(clEarly.status === 413 && clEarly.read === 0, 'Content-Length 5MB refused with 0 B read');

    /** @type {Promise<{ status: number | undefined, read: number }>} */
    const streamEarlyP = new Promise(resolve => {
      /** @type {http.RequestOptions} */ const reqOpts = {
        host: '127.0.0.1',
        port: on.port,
        method: 'POST',
        path: '/atlas/notes',
        headers: { 'Content-Type': 'application/json', Connection: 'close' },
      };
      if (!USE_TCP) {
        reqOpts.createConnection = () => {
          const [c, s] = makeDuplexPair();
          on.server.emit('connection', s);
          return c;
        };
      }
      let settled = false;
      /** @type {number | undefined} */ let status = 0;
      let sent = 0;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve({ status, read: on.live.stats().lastRejectedBytesRead });
        }
      };
      const req = http.request(reqOpts, res => {
        status = res.statusCode;
        res.resume();
        res.on('end', done);
      });
      req.on('error', done);
      const chunk16k = 'b'.repeat(16384);
      req.write('{"on":"f:src/engine.js","text":"');
      const pump = () => {
        if (settled || req.destroyed || sent >= 256) {
          return;
        }
        ++sent;
        try {
          req.write(chunk16k);
        } catch {
          return done();
        }
        setImmediate(pump);
      };
      setImmediate(pump);
    });
    const streamEarly = await streamEarlyP;
    metrics.earlyRejectBytes = streamEarly.read;
    ok(streamEarly.status === 413 && streamEarly.read > MAX_HTTP_BYTES && streamEarly.read < 128 * 1024,
      `chunked 4MB refused early at ${streamEarly.read} B`);
  } finally {
    if (srv) {
      await srv.close();
    }
    repo.cleanup();
    fs.rmSync(outer, { recursive: true, force: true });
  }
});

// =========================================================================
// PART 4: WEBSOCKET /atlas/ws (RFC 6455, HOSTILE FRAMES, SLOW READER, 200 SOCKETS)
// =========================================================================
await runPart('4-ws-rfc6455-hostile-200', /** @returns {Promise<Skipped>} */ async () => {
  if (!NET.canListen) {
    return { skipped: NET.reason };
  }
  const repo = makeGitRepo('atlas-live-ws-');
  let vTime = 1_750_120_000_000;
  /** @type {import('../tools/atlas/server.mjs').AtlasServer | null} */ let srv = null;
  /** @type {Ws[]} */ const openSockets = [];
  try {
    const idx = buildIndex(repo.dir);
    srv = await startServer({
      port: 0,
      index: idx,
      watch: false,
      watchWorktrees: false,
      persist: false,
      wsMaxQueueBytes: 4096,
      now: () => vTime,
    });

    const edToken = inviteToken(srv.live, { name: 'WS Editor', role: 'editor', id: 'ws-ed' });
    const guToken = inviteToken(srv.live, { name: 'WS Guest', role: 'guest', id: 'ws-gu' });

    // 4a. Upgrade security: bad Host, bad Origin, forwarded without token
    const badHost = await openWs(srv, '/atlas/ws', { Host: 'evil.example:8097' });
    ok(!badHost.upgraded && badHost.status === 403, `WS bad Host rejected (${badHost.status})`);
    const badOrigin = await openWs(srv, '/atlas/ws', { Origin: 'https://evil.example' });
    ok(!badOrigin.upgraded && badOrigin.status === 403, `WS cross-site Origin rejected (${badOrigin.status})`);
    const fwdNoTok = await openWs(srv, '/atlas/ws', { 'X-Forwarded-For': '203.0.113.5' });
    ok(!fwdNoTok.upgraded && fwdNoTok.status === 401, `WS forwarded without token rejected (${fwdNoTok.status})`);

    // 4b. Authenticated WS: hello, presence, typing, chat (#ref + @mention), fragmented message + interleaved ping
    const c1 = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${edToken}` });
    const c2 = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${guToken}` });
    openSockets.push(c1, c2);
    await new Promise(r => setTimeout(r, 25));
    ok(c1.upgraded && c2.upgraded, 'two WS clients upgraded');
    ok(c1.messages.some(m => m.type === 'hello' && m.who === 'ws-ed'), 'WS hello received');

    // Fragmented text frame with an interleaved Ping mid-message (RFC 6455 §5.4)
    const fragFull = JSON.stringify({
      type: 'chat',
      room_id: 'all',
      text: 'Fragmented ping check #f:ui/surface.js @ws-gu',
      req_id: 'f1',
    });
    const half = Math.floor(fragFull.length / 2);
    c1.sendRaw(encodeFrame(OP_TEXT, fragFull.slice(0, half), { fin: false, masked: true }));
    c1.ping('mid-frag');
    c1.sendRaw(encodeFrame(OP_CONT, fragFull.slice(half), { fin: true, masked: true }));

    // Presence and typing over WS
    c1.sendJson({ type: 'presence', view: { id: 'f:src/engine.js', cover: 0.5 }, point: { id: 'f:src/engine.js', x: 0.4, y: 0.6 } });
    c1.sendJson({ type: 'typing', room_id: 'all', active: true });
    srv.live.flushPresence(true);
    await new Promise(r => setTimeout(r, 40));

    ok(c1.pongs.includes('mid-frag'), 'RFC 6455 ping/pong echoed mid-fragment');
    ok(c1.messages.some(m => m.type === 'ack' && m.req_id === 'f1'), 'fragmented WS chat acknowledged');
    ok(c2.messages.some(m => m.type === 'message' && m.data?.refs?.includes('f:ui/surface.js')), 'WS chat broadcast with #ref');
    ok(c2.messages.some(m => m.type === 'presence'), 'WS presence broadcast received');
    ok(c2.messages.some(m => m.type === 'typing' && m.data?.who === 'ws-ed'), 'WS typing broadcast received');

    c1.close(1000, 'bye');
    c2.close(1000, 'bye');
    await new Promise(r => setTimeout(r, 30));

    // 4c. Hostile WS clients: unmasked frame, bad RSV, huge 64-bit length, >64KB fragment
    const hUnmasked = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${guToken}` });
    openSockets.push(hUnmasked);
    hUnmasked.sendRaw(encodeFrame(OP_TEXT, '{"type":"ping"}', { masked: false }));
    await new Promise(r => setTimeout(r, 30));
    ok(hUnmasked.closed && hUnmasked.closeInfo?.code === 1002, `unmasked WS frame closed 1002 (got ${hUnmasked.closeInfo?.code})`);

    const hBadRsv = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${guToken}` });
    openSockets.push(hBadRsv);
    const badRsvFrame = encodeFrame(OP_TEXT, '{}', { masked: true });
    badRsvFrame.writeUInt8(badRsvFrame.readUInt8(0) | 0x40, 0); // Set RSV1
    hBadRsv.sendRaw(badRsvFrame);
    await new Promise(r => setTimeout(r, 30));
    ok(hBadRsv.closed && hBadRsv.closeInfo?.code === 1002, `bad RSV closed 1002 (got ${hBadRsv.closeInfo?.code})`);

    const hHuge = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${guToken}` });
    openSockets.push(hHuge);
    const hugeHead = Buffer.alloc(14);
    hugeHead[0] = 0x81; // FIN + TEXT
    hugeHead[1] = 0x80 | 127; // MASK + 64-bit length
    hugeHead.writeBigUInt64BE(BigInt(10 * 1024 * 1024), 2); // 10 MB declared
    hHuge.sendRaw(hugeHead);
    await new Promise(r => setTimeout(r, 30));
    ok(hHuge.closed && hHuge.closeInfo?.code === 1009, `huge WS length closed 1009 immediately (got ${hHuge.closeInfo?.code})`);

    const hFragBig = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${guToken}` });
    openSockets.push(hFragBig);
    hFragBig.sendRaw(encodeFrame(OP_TEXT, 'a'.repeat(40000), { fin: false, masked: true }));
    hFragBig.sendRaw(encodeFrame(OP_CONT, 'b'.repeat(40000), { fin: true, masked: true }));
    await new Promise(r => setTimeout(r, 30));
    ok(hFragBig.closed && hFragBig.closeInfo?.code === 1009, `>64KB fragmented WS closed 1009 (got ${hFragBig.closeInfo?.code})`);

    // 4d. Slow reader back pressure: dropped cleanly, reconnects and catches up by sequence!
    const slow = await letIn(srv, '/atlas/ws', { Authorization: `Bearer ${guToken}` }, { highWaterMark: 1024 });
    openSockets.push(slow);
    await new Promise(r => setTimeout(r, 20));
    const seqBeforeDrop = slow.messages.find(m => m.type === 'hello')?.seq;
    assert(seqBeforeDrop !== undefined);
    // Pause client reading so server socket's writableLength grows past 4096 B. On real TCP the kernel takes a few
    // hundred KB to a few MB first (this side's send buffer, the other's receive buffer), and the server neither
    // knows of that nor pays for it: so the flood goes on until the server itself has something waiting. Each
    // message is as large as one may be, and the count is bounded: a server that never drops fails here.
    if (slow.clientSock) {
      slow.clientSock._pausePush = true;
    } else {
      slow.socket.pause();
    }
    let floodSent = 0;
    for (let i = 0; i < 1000 && srv.live.stats().wsSlowDropped === 0; ++i) {
      vTime += 200;
      const r = srv.live.sendMessage('owner', { room_id: 'all', text: `flood-${i}-` + 'x'.repeat(32000) });
      if (r.ok) {
        ++floodSent;
      }
      // (a socket hands over what it can between one turn and the next)
      await new Promise(done => setImmediate(done));
    }
    metrics.wsSlowBytes = floodSent * 32000;
    metrics.wsSlowDropped = srv.live.stats().wsSlowDropped;
    ok(srv.live.stats().wsSlowDropped >= 1, `slow reader dropped under back pressure (dropped=${metrics.wsSlowDropped})`);

    // Reconnect slow reader with ?after=<seqBeforeDrop> -> catches up cleanly by sequence!
    const caughtUp = await letIn(srv, `/atlas/ws?after=${seqBeforeDrop}`, { Authorization: `Bearer ${guToken}` });
    openSockets.push(caughtUp);
    /** @type {Said | undefined} */ let missedMsg;
    for (let i = 0; i < 100 && !missedMsg; ++i) {
      await new Promise(r => setTimeout(r, 10));
      missedMsg = caughtUp.messages.find(m => m.type === 'missed');
    }
    // (every one is accounted for: the newest are sent, the rest are counted, and none is missing in between)
    const items = missedMsg?.items ?? [], more = Number(missedMsg?.more);
    ok(missedMsg && items.length === Math.min(MAX_MISSED_ITEMS, floodSent)
      && items.length + more === floodSent
      && items.every((m, i) => m.seq === seqBeforeDrop + more + i + 1),
      `dropped slow reader caught up all ${floodSent} missed items by sequence`);
    caughtUp.close(1000);
    await new Promise(r => setTimeout(r, 20));

    // 4e. 200 simultaneous WebSocket connections
    vTime += 5000;
    /** @type {Ws[]} */ const swarm = [];
    for (let i = 0; i < 200; ++i) {
      const w = await letIn(srv, `/atlas/ws?conn=s${i}`, { Authorization: `Bearer ${guToken}` });
      swarm.push(w);
      openSockets.push(w);
    }
    metrics.wsSocketsOpened = srv.live.stats().wsClients;
    ok(srv.live.stats().wsClients === 200, `200 simultaneous WS clients active (${srv.live.stats().wsClients})`);
    const bcast = srv.live.sendMessage('owner', { room_id: 'all', text: 'broadcast to 200 sockets' });
    ok(bcast.ok, 'broadcast message accepted');
    await new Promise(r => setTimeout(r, 60));
    const gotBroadcast = swarm.filter(w => w.messages.some(m => m.type === 'message' && m.data?.message?.text === 'broadcast to 200 sockets')).length;
    ok(gotBroadcast === 200, `all ${gotBroadcast}/200 WS sockets received broadcast`);

    for (const w of swarm) {
      w.close(1000);
    }
    await new Promise(r => setTimeout(r, 60));
    ok(srv.live.stats().wsClients === 0, `0 WS clients remain after closing 200 (got ${srv.live.stats().wsClients})`);
  } finally {
    for (const w of openSockets) {
      if (w && w.close) {
        try { w.close(); } catch {}
      }
    }
    if (srv) {
      await srv.close();
    }
    repo.cleanup();
  }
});

// =========================================================================
// PART 5: SSE NO LEAKS + 50 PEOPLE/12 AGENTS WALK + PHONE-FIRST CATCH-UP
// =========================================================================
await runPart('5-sse-50p12a-phone-catchup', /** @returns {Promise<Skipped>} */ async () => {
  if (!NET.canListen) {
    return { skipped: NET.reason };
  }
  const repo = makeGitRepo('atlas-live-walk-');
  let vTime = 1_750_200_000_000;
  const rng = makeRng(42);
  /** @type {import('../tools/atlas/server.mjs').AtlasServer | null} */ let srv = null;
  /** @type {Sse[]} */ const sseClients = [];
  try {
    const idx = buildIndex(repo.dir);
    const nodeIds = [...idx.nodes.keys()].filter(id => id.startsWith('f:') || id.startsWith('s:'));
    srv = await startServer({
      port: 0,
      index: idx,
      watch: false,
      watchWorktrees: false,
      persist: false,
      now: () => vTime,
    });

    /** @type {{ id: string, token: string, nodeIdx: number, x: number, y: number }[]} */ const peopleTokens = [];
    for (let i = 0; i < 50; ++i) {
      const token = inviteToken(srv.live, { name: `Person ${i}`, role: i < 15 ? 'editor' : 'guest', id: `person-${i}` });
      peopleTokens.push({ id: `person-${i}`, token, nodeIdx: i % nodeIds.length, x: 0.5, y: 0.5 });
    }
    const agents = [...Array(12).keys()].map(i => ({
      who: `agent-${i}`,
      branch: `feat/work-${i}`,
      nodeIdx: (i * 3) % nodeIds.length,
    }));
    const agentVerbs = ['read', 'edit', 'edit', 'test', 'run', 'done'];

    for (let i = 0; i < 50; ++i) {
      sseClients.push(await openSse(srv, `/atlas/live?conn=walk-${i}`, { Authorization: `Bearer ${nth(peopleTokens, i).token}` }));
    }
    await new Promise(r => setTimeout(r, 25));

    // HTTP latency sample
    /** @type {number[]} */ const doingLat = [];
    /** @type {number[]} */ const presLat = [];
    /** @type {number[]} */ const noteLat = [];
    /** @type {number[]} */ const getLat = [];
    for (let i = 0; i < 25; ++i) {
      const nid = nodeIds[i % nodeIds.length];
      const t0 = performance.now();
      await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ who: nth(agents, i % 12).who, id: nid, verb: 'edit', what: 'lat', from: 1, to: 10 }),
      });
      doingLat.push(performance.now() - t0);

      const p = nth(peopleTokens, i % 50);
      const t1 = performance.now();
      await rawRequest(srv, '/atlas/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` },
        body: JSON.stringify({ view: { id: nid, cover: 0.5 }, point: { id: nid, x: 0.3, y: 0.4 } }),
      });
      presLat.push(performance.now() - t1);

      if (i < 15) {
        const t2 = performance.now();
        await rawRequest(srv, '/atlas/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` },
          body: JSON.stringify({ on: nid, text: `Review note ${i}` }),
        });
        noteLat.push(performance.now() - t2);
      }

      const t3 = performance.now();
      await rawRequest(srv, i % 3 === 0 ? '/atlas/news' : i % 3 === 1 ? '/atlas/notes' : '/atlas/people');
      getLat.push(performance.now() - t3);
      vTime += 250;
    }

    // Snapshot baselines right before timed 600 s random walk
    srv.live.flushPresence(true);
    await new Promise(r => setTimeout(r, 25));
    const initialBytes = sseClients.reduce((s, c) => s + c.bytes, 0);
    const initialFlushes = srv.live.stats().presenceFlushes;
    const startVirtual = vTime;
    const simSec = metrics.simSec;
    let totalDoing = 0;
    let totalJoined = 0;

    for (let tick = 0; tick < simSec * 10; ++tick) {
      vTime = startVirtual + tick * 100;
      for (let i = 0; i < 50; ++i) {
        if (rng() > 0.1) {
          continue;
        }
        const p = nth(peopleTokens, i);
        if (rng() < 0.15) {
          p.nodeIdx = Math.floor(rng() * nodeIds.length);
        }
        p.x = Math.max(0, Math.min(1, p.x + (rng() - 0.5) * 0.2));
        p.y = Math.max(0, Math.min(1, p.y + (rng() - 0.5) * 0.2));
        const nid = nodeIds[p.nodeIdx];
        srv.live.setPresence(p.id, {
          view: { id: nid, cover: 0.3 + rng() * 0.6 },
          point: { id: nid, x: p.x, y: p.y },
        });
      }
      srv.live.flushPresence();
      // (ten minutes pass here in a moment. A real minute has turns in which the sockets are written; without one now
      // and then the whole ten minutes would wait in the server at once, and it lets go of whoever is so far behind)
      if (tick % 10 === 0) {
        await new Promise(done => setImmediate(done));
      }

      if (tick % 50 === 0) {
        for (let a = 0; a < 12; ++a) {
          if (rng() > 0.25) {
            continue;
          }
          const ag = nth(agents, a);
          if (rng() < 0.35) {
            ag.nodeIdx = Math.floor(rng() * nodeIds.length);
          }
          const verb = agentVerbs[Math.floor(rng() * agentVerbs.length)];
          const res = srv.live.recordDoing('owner', {
            who: ag.who,
            kind: 'agent',
            id: nodeIds[ag.nodeIdx],
            verb,
            what: `${verb} pass`,
            branch: ag.branch,
          });
          if (res.ok) {
            ++totalDoing;
            if (res.joined) {
              ++totalJoined;
            }
          }
        }
      }
    }

    await new Promise(r => setTimeout(r, 40));
    const deltaBytes = sseClients.reduce((s, c) => s + c.bytes, 0) - initialBytes;
    metrics.bytesPerSecPerPerson = (deltaBytes / 50) / simSec;
    metrics.presenceFlushRateHz = (srv.live.stats().presenceFlushes - initialFlushes) / simSec;
    metrics.doingP50Ms = percentile(doingLat, 0.5);
    metrics.doingP95Ms = percentile(doingLat, 0.95);
    metrics.presenceP50Ms = percentile(presLat, 0.5);
    metrics.presenceP95Ms = percentile(presLat, 0.95);
    metrics.noteP50Ms = percentile(noteLat, 0.5);
    metrics.noteP95Ms = percentile(noteLat, 0.95);
    metrics.getP50Ms = percentile(getLat, 0.5);
    metrics.getP95Ms = percentile(getLat, 0.95);

    ok(totalDoing > 150 && totalJoined > 5, `agents emitted ${totalDoing}, joined ${totalJoined}`);
    ok(metrics.presenceFlushRateHz <= 10.0, `presence flush ${metrics.presenceFlushRateHz.toFixed(2)} Hz <= 10 Hz`);
    ok(metrics.bytesPerSecPerPerson > 0 && metrics.bytesPerSecPerPerson < 50000, `SSE ${metrics.bytesPerSecPerPerson.toFixed(1)} B/s/person`);

    // Close all 50 SSE clients -> verify zero leaks & 0 presences
    for (const c of sseClients) {
      c.close();
    }
    sseClients.length = 0;
    await new Promise(r => setTimeout(r, 50));
    ok(srv.live.stats().sseClients === 0 && srv.live.stats().presence === 0, '0 SSE & 0 presence leaked after close');

    // Phone-first sleep & reconnect catch-up: <= 50 items + remainder count
    const seqBeforeSleep = srv.live.seq;
    for (let i = 0; i < 120; ++i) {
      vTime += 35_000;
      srv.live.recordDoing('owner', { who: `w${i % 3}`, id: 'f:src/engine.js', verb: 'edit', what: `e${i}` }, { skipRate: true });
    }
    const mRes = await rawRequest(srv, `/atlas/missed?after=${seqBeforeSleep}`, {
      headers: { Authorization: `Bearer ${nth(peopleTokens, 0).token}` },
    });
    const back = mRes.json;
    assert(back?.items && back.more !== undefined);
    metrics.missedReturned = back.items.length;
    metrics.missedMore = back.more;
    ok(mRes.status === 200 && back.items.length === MAX_MISSED_ITEMS && back.more >= 70,
      `phone catch-up: ${back.items.length} items, more=${back.more}`);
  } finally {
    for (const c of sseClients) {
      try { c.close(); } catch {}
    }
    if (srv) {
      await srv.close();
    }
    repo.cleanup();
  }
});

// =========================================================================
// PART 6: NOTE FOLLOWED THROUGH 300 RANDOM EDITS + MOVED_FROM + PROPOSE
// =========================================================================
await runPart('6-note-300-edits-propose', async () => {
  const repo = makeGitRepo('atlas-live-300edits-');
  const rng = makeRng(1337);
  /** @type {Live | null} */ let live = null;
  try {
    const fileRel = 'src/engine.js';
    const fileAbs = path.join(repo.dir, fileRel);
    const initialLines = [
      '// Engine file for 300-edit note tracking',
      'export function preamble() {',
      '  const dup = sumSignal(buf, gain);',
      '  return dup;',
      '}',
      '',
      'export function targetCompute(buf, gain) {',
      '  // Core loop',
      '  const out = sumSignal(buf, gain);',
      '  return out * 2;',
      '}',
      '',
      'export function ephemeralHelper(x) {',
      '  return x + 1;',
      '}',
    ];
    fs.writeFileSync(fileAbs, initialLines.join('\n') + '\n');
    repo.git(['add', fileRel]);
    repo.git(['commit', '-q', '-m', 'add target file']);

    const idx = buildIndex(repo.dir);
    live = createLive({ index: idx, persist: false });
    const targetQuote = 'sumSignal(buf, gain)';
    const noteSym = noteOf(live, { on: 's:src/engine.js#targetCompute', text: 'Watch gain', quote: targetQuote, block: 2, offset: 14 });
    const noteQuote = noteOf(live, { on: 'f:src/engine.js', text: 'Second occurrence', quote: targetQuote, block: 8, offset: 14 });
    const noteDoomed = noteOf(live, { on: 's:src/engine.js#ephemeralHelper', text: 'Will move on delete' });

    let lines = initialLines.slice();
    let trueQuoteLine = 8;
    let trueQuoteOff = nth(lines, 8).indexOf(targetQuote);
    let editsOk = 0;

    for (let step = 0; step < 300; ++step) {
      const op = Math.floor(rng() * 6);
      if (op === 0) {
        const at = Math.floor(rng() * (trueQuoteLine + 1));
        const n = 1 + Math.floor(rng() * 3);
        lines.splice(at, 0, ...[...Array(n).keys()].map(k => `// insert_${step}_${k}`));
        trueQuoteLine += n;
      } else if (op === 1) {
        const at = trueQuoteLine + 1 + Math.floor(rng() * Math.max(1, lines.length - trueQuoteLine));
        const text = rng() < 0.25 ? `  const copy_${step} = sumSignal(buf, gain);` : `// after_${step}`;
        lines.splice(Math.min(lines.length, at), 0, text);
      } else if (op === 2) {
        /** @type {number[]} */ const cands = [];
        for (const [i, line] of lines.entries()) {
          if (i !== trueQuoteLine && line.startsWith('// ')) {
            cands.push(i);
          }
        }
        if (cands.length) {
          const del = nth(cands, Math.floor(rng() * cands.length));
          lines.splice(del, 1);
          if (del < trueQuoteLine) {
            trueQuoteLine -= 1;
          }
        }
      } else if (op === 3) {
        const spaces = ' '.repeat(2 + Math.floor(rng() * 8));
        lines[trueQuoteLine] = `${spaces}const out = ${targetQuote};`;
        trueQuoteOff = nth(lines, trueQuoteLine).indexOf(targetQuote);
      } else if (op === 4) {
        lines.push(`export function gen_${step}(v) { return v + ${step}; }`);
      } else {
        lines.splice(0, 0, `// top_${step}`);
        trueQuoteLine += 1;
      }

      const newText = lines.join('\n') + '\n';
      fs.writeFileSync(fileAbs, newText);
      idx.updateFile(fileRel);
      live.onFileUpdated(fileRel, newText);

      const curQuote = live.notes('f:src/engine.js').find(n => n.id === noteQuote.id);
      const curSym = live.notes('s:src/engine.js#targetCompute').find(n => n.id === noteSym.id);
      if (curSym && curQuote && curQuote.block === trueQuoteLine && curQuote.offset === trueQuoteOff) {
        ++editsOk;
      } else {
        ok(false, `edit ${step}: expected (${trueQuoteLine},${trueQuoteOff}) got (${curQuote?.block},${curQuote?.offset})`);
        break;
      }
    }
    metrics.editsSurvived = editsOk;
    ok(editsOk === 300, `note tracked through 300/300 random edits`);

    lines = lines.filter(l => !l.includes('ephemeralHelper') && l !== '  return x + 1;');
    const afterDelText = lines.join('\n') + '\n';
    fs.writeFileSync(fileAbs, afterDelText);
    idx.updateFile(fileRel);
    live.onFileUpdated(fileRel, afterDelText);
    const movedNote = live.notes('f:src/engine.js').find(n => n.id === noteDoomed.id);
    ok(!!movedNote && movedNote.moved_from === 's:src/engine.js#ephemeralHelper', 'deleted symbol note moved to file with moved_from');

    const filterNote = noteOf(live, { on: 'f:src/filter.js', text: 'Note on file' });
    let expectedParent = idx.nodes.get('f:src/filter.js')?.parent;
    while (expectedParent && expectedParent.isGroup && expectedParent.parent) {
      expectedParent = expectedParent.parent;
    }
    assert(expectedParent);
    const holder = expectedParent.id;
    idx.nodes.delete('f:src/filter.js');
    live.onNodeRemoved('f:src/filter.js');
    const movedFile = live.notes(holder).find(n => n.id === filterNote.id);
    ok(!!movedFile && movedFile.moved_from === 'f:src/filter.js', 'deleted file note moved to enclosing container');

    const diskBefore = fs.readFileSync(fileAbs, 'utf8');
    const p1 = live.propose('owner', 'f:src/engine.js', '// step 1\n');
    const p2 = live.propose('owner', 'f:src/engine.js', '// step 2\n');
    assert(p1.ok && p2.ok);
    const revAcc = live.review('owner', { change_id: p2.proposal.id, verdict: 'accept', text: 'Approved' });
    assert(revAcc.ok);
    ok(p1.proposal.seq === 1 && p2.proposal.seq === 2 && revAcc.proposal.status === 'accepted', 'propose & review work');
    ok(fs.readFileSync(fileAbs, 'utf8') === diskBefore, 'propose/review NEVER writes repo files');
    ok(reanchorQuote('a\nhi\nb\nc\nhi\nd', 'hi', 1, 0).block === 1, 'reanchorQuote nearest');
  } finally {
    if (live) {
      live.close();
    }
    repo.cleanup();
  }
});

// =========================================================================
// PART 7: REAL GIT WORKTREES (3 EDITED + 12-WORKTREE CPU BUDGET)
// =========================================================================
await runPart('7-git-worktrees-3-and-12', /** @returns {Promise<Skipped>} */ async () => {
  const repo = makeGitRepo('atlas-live-wt-');
  const wtBase = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-wt-dirs-'));
  const canary = 'SECRET_FILE_BODY_CANARY_98765';
  /** @type {Live | null} */ let live = null;
  /** @type {Live | null} */ let live12 = null;
  try {
    const branches = ['feat/alpha', 'feat/beta', 'fix/gamma'];
    /** @type {string[]} */ const wtPaths = [];
    for (const br of branches) {
      const wp = path.join(wtBase, br.replace('/', '-'));
      try {
        repo.git(['worktree', 'add', '-q', '-b', br, wp, 'main']);
      } catch (err) {
        return { skipped: `git worktree add failed: ${(err instanceof Error ? err.message : String(err)).split('\n')[0]}` };
      }
      wtPaths.push(wp);
    }

    const [alpha, beta, gamma] = wtPaths;
    assert(alpha && beta && gamma);
    const alphaFile = path.join(alpha, 'src/engine.js');
    const alphaLines = fs.readFileSync(alphaFile, 'utf8').split('\n');
    alphaLines.splice(3, 0, `  // ${canary} alpha`, '  const extra = gain * 0.5;');
    fs.writeFileSync(alphaFile, alphaLines.join('\n'));

    const betaFile = path.join(beta, 'src/filter.js');
    fs.appendFileSync(betaFile, `\nexport function bandpass(x) {\n  // ${canary} beta\n  return x;\n}\n`);
    repo.git(['add', 'src/filter.js'], beta);
    repo.git(['commit', '-q', '-m', 'beta bandpass'], beta);

    const gammaFile = path.join(gamma, 'ui/surface.js');
    const gammaLines = fs.readFileSync(gammaFile, 'utf8').split('\n');
    gammaLines[50] = `const row_50 = 999; // ${canary} gamma`;
    fs.writeFileSync(gammaFile, gammaLines.join('\n'));

    const idx = buildIndex(repo.dir);
    live = createLive({ index: idx, dataDir: path.join(repo.dir, '.atlas'), persist: true, watchWorktrees: false });
    const wts = await live.pollWorktrees();
    ok(wts.length >= 4, `discovered main + 3 worktrees (${wts.length})`);

    const newsItems = live.news();
    const alphaEv = newsItems.find(n => n.who === 'wt:feat/alpha' && n.id === 'f:src/engine.js');
    const betaEv = newsItems.find(n => n.who === 'wt:feat/beta' && n.id === 'f:src/filter.js');
    const gammaEv = newsItems.find(n => n.who === 'wt:fix/gamma' && n.id === 'f:ui/surface.js');
    ok(!!alphaEv && alphaEv.from === 3 && alphaEv.to === 4, 'feat/alpha lines 3-4');
    ok(!!betaEv && betaEv.what.includes('+5 -0'), 'feat/beta +5 -0');
    ok(!!gammaEv && gammaEv.from === 50 && gammaEv.to === 50, 'fix/gamma line 50');

    assert(live.dbPath);
    const dump = JSON.stringify({ ppl: live.people(), newsItems, wts }) + fs.readFileSync(live.dbPath).toString('latin1');
    ok(!dump.includes(canary), 'worktree watcher NEVER reads or sends file contents');

    // What a sign on the map tells: the lines of one change, asked for by name, and of nothing that has not changed
    const told = await live.changed('wt:feat/beta', 'f:src/filter.js');
    ok(told && told.added === 5 && told.lines.length >= 1 && told.lines.every(l => l[0] === '+'), 'the lines of a change');
    ok(await live.changed('wt:feat/beta', 'f:src/engine.js') === null, 'a file that has not changed has none');
    ok(await live.changed('wt:nobody', 'f:src/filter.js') === null
      && await live.changed('wt:feat/beta', 'f:../../etc/passwd') === null, 'nor has a worker or a path that is not known');

    live.recordDoing('owner', { who: 'Audio Engineer', id: 'f:src/engine.js', verb: 'edit', what: 'tuning', branch: 'feat/alpha' });
    await live.pollWorktrees();
    ok(live.people().find(p => p.id === 'wt:feat/alpha')?.name === 'Audio Engineer', 'better name preserved');
    live.close();
    live = null;

    for (let i = 3; i < 12; ++i) {
      const wp = path.join(wtBase, `wt-${i}`);
      repo.git(['worktree', 'add', '-q', '-b', `feat/wt-${i}`, wp, 'main']);
      fs.appendFileSync(path.join(wp, `src/mod_${i}.js`), `\n// edit ${i}\n`);
    }
    const idx12 = buildIndex(repo.dir);
    live12 = createLive({ index: idx12, persist: false, watchWorktrees: true, worktreePollMs: 60_000 });
    await live12.pollWorktrees();

    const t0 = performance.now();
    for (let r = 0; r < 3; ++r) {
      await live12.pollWorktrees();
    }
    const fullWallMs = (performance.now() - t0) / 3;
    const t1 = performance.now();
    for (let r = 0; r < 3; ++r) {
      await live12.pollWorktrees({ onlyDirty: true });
    }
    const watchedWallMs = (performance.now() - t1) / 3;

    metrics.worktrees12PollWallMs = fullWallMs;
    metrics.worktrees12FullCpuPct = (fullWallMs / DEFAULT_WORKTREE_POLL_MS) * 100;
    metrics.worktrees12WatchedCpuPct = (watchedWallMs / DEFAULT_WORKTREE_POLL_MS) * 100;
    ok(metrics.worktrees12FullCpuPct < 1.0 && metrics.worktrees12WatchedCpuPct < 1.0,
      `12-worktree CPU: full=${metrics.worktrees12FullCpuPct.toFixed(2)}%, watched=${metrics.worktrees12WatchedCpuPct.toFixed(2)}% (< 1%)`);
  } finally {
    if (live) {
      live.close();
    }
    if (live12) {
      live12.close();
    }
    fs.rmSync(wtBase, { recursive: true, force: true });
    repo.cleanup();
  }
});

// =========================================================================
// PART 8: say.mjs CLI/HOOKS (< 60ms) + source-http.js (CHAT, WS FALLBACK, PICTURE)
// =========================================================================
await runPart('8-say-cli-hooks-source-http', /** @returns {Promise<Skipped>} */ async () => {
  const repo = makeGitRepo('atlas-live-say-');
  /** @type {import('../tools/atlas/server.mjs').AtlasServer | null} */ let srv = null;
  /** @type {ReturnType<ReturnType<typeof SourceHttp.create>['connectLive']> | null} */ let conn = null;
  try {
    const printRes = spawnSync(process.execPath, [path.join(ROOT, 'tools/atlas/say.mjs'), '--print-hook'], { encoding: 'utf8' });
    /** @type {{ hooks?: { PreToolUse?: unknown, SubagentStop?: unknown } }} */
    const hookCfg = JSON.parse(printRes.stdout);
    ok(printRes.status === 0 && hookCfg.hooks?.PreToolUse && hookCfg.hooks?.SubagentStop, 'say.mjs --print-hook ok');
    ok(formatHookConfig().includes('--hook'), 'formatHookConfig includes --hook');

    /** @type {number[]} */ const sayTimes = [];
    for (let i = 0; i < 5; ++i) {
      const t0 = performance.now();
      const r = spawnSync(process.execPath, [
        path.join(ROOT, 'tools/atlas/say.mjs'),
        'edit', 'ui/surface.js', '--who', 'worker-1', '--what', 'the pinch', '--lines', '40-90',
        '--url', 'http://127.0.0.1:1/atlas',
      ], { encoding: 'utf8' });
      sayTimes.push(performance.now() - t0);
      ok(r.status === 0 && r.stdout === '' && r.stderr === '', 'say.mjs silent exit 0');
    }
    metrics.sayNoServerP50Ms = percentile(sayTimes, 0.5);
    metrics.sayNoServerMaxMs = Math.max(...sayTimes);
    const sayLimit = yardstick().limit(60);
    ok(metrics.sayNoServerP50Ms < sayLimit, `say.mjs median ${metrics.sayNoServerP50Ms.toFixed(1)} ms < ${sayLimit.toFixed(0)} ms`);

    const hookPre = parseHookEvent({
      hook_event_name: 'PreToolUse',
      session_id: 'sess-12345678',
      cwd: repo.dir,
      tool_name: 'Edit',
      tool_input: { file_path: path.join(repo.dir, 'ui/surface.js'), new_string: 'SECRET_BODY' },
    });
    ok(hookPre?.verb === 'edit' && !JSON.stringify(hookPre).includes('SECRET_BODY'), 'hook never sends file body');

    if (!NET.canListen) {
      return { skipped: NET.reason };
    }
    const idx = buildIndex(repo.dir);
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false });
    await runSay(
      ['edit', 'ui/surface.js', '--who', 'worker-1', '--what', 'the pinch', '--lines', '40-90', '--url', srv.url],
      '',
      { cwd: repo.dir, request: makeSayTransport(srv) }
    );
    const sayEv = srv.live.news().find(n => n.who === 'worker-1' && n.id === 'f:ui/surface.js');
    ok(!!sayEv && sayEv.from === 40 && sayEv.to === 90, 'say.mjs CLI delivered Doing');

    // source-http.js chat, rooms, unread, connectLive SSE fallback, picture, turned
    const src = SourceHttp.create(srv.url, { mode: 'server', fetch: makeFetchFor(srv) });
    ok(typeof src.picture === 'function' && typeof src.turned === 'function', 'zui picture & turned preserved');
    /** @type {object[]} */ const gotChat = [];
    conn = src.connectLive({ message: m => gotChat.push(m) }, { WebSocket: null });
    await new Promise(r => setTimeout(r, 30));

    const sent = await conn.send({ type: 'chat', room_id: 'all', text: 'hello via connectLive #f:src/engine.js' });
    ok(!!sent && typeof sent === 'object' && 'refs' in sent && Array.isArray(sent.refs) && sent.refs.includes('f:src/engine.js'), 'connectLive fallback sends chat with #ref');
    assert(sent && typeof sent === 'object' && 'message' in sent && sent.message && typeof sent.message === 'object' && 'id' in sent.message && typeof sent.message.id === 'string');
    const found = await src.messages({ q: 'connectLive' });
    ok(found.length === 1, 'source-http messages({ q }) searches chat');
    await src.editMessage(sent.message.id, 'edited via source-http');
    const un = await src.unread();
    ok(un && typeof un.unread === 'number', 'source-http unread() works');
    await src.deleteMessage(sent.message.id);
    await new Promise(r => setTimeout(r, 30));
    ok(gotChat.length >= 1, 'connectLive SSE fallback received message event');
    conn.close();
    conn = null;
  } finally {
    if (conn) {
      conn.close();
    }
    if (srv) {
      await srv.close();
    }
    repo.cleanup();
  }
});

// =========================================================================
// SUMMARY REPORT
// =========================================================================
const totalSec = ((performance.now() - T_START) / 1000).toFixed(2);
console.log([
  `atlas live: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`}${skipped ? ` (${skipped} skipped)` : ''} in ${totalSec} s (transport=${USE_TCP ? 'tcp' : 'duplex-http1'})`,
  `  sqlite:        fts5=${metrics.sqliteFts5}, two-proc=${metrics.twoProcWrites}/80, crash-acked=${metrics.crashAcked} (integrity_check ok)`,
  `  websocket:     ${metrics.wsSocketsOpened} concurrent sockets, slow-reader dropped=${metrics.wsSlowDropped}`
    + ` after ${(metrics.wsSlowBytes / 1024).toFixed(0)} KB unread`,
  `  50p+12a walk:  ${metrics.simSec}s virtual -> ${metrics.bytesPerSecPerPerson.toFixed(1)} B/s/person, flush ${metrics.presenceFlushRateHz.toFixed(2)} Hz`,
  `  HTTP latency:  doing p50=${metrics.doingP50Ms.toFixed(2)} ms p95=${metrics.doingP95Ms.toFixed(2)} ms | presence p50=${metrics.presenceP50Ms.toFixed(2)} ms p95=${metrics.presenceP95Ms.toFixed(2)} ms`,
  `                 notes p50=${metrics.noteP50Ms.toFixed(2)} ms p95=${metrics.noteP95Ms.toFixed(2)} ms | GET p50=${metrics.getP50Ms.toFixed(2)} ms p95=${metrics.getP95Ms.toFixed(2)} ms`,
  `  early 413:     chunked 4MB refused at ${metrics.earlyRejectBytes} B (<< 4 MB)`,
  `  phone catchup: ${metrics.missedReturned} items (<= 50), more=${metrics.missedMore}`,
  `  note edits:    ${metrics.editsSurvived}/300 random edits exact`,
  `  worktrees x12: full=${metrics.worktrees12FullCpuPct.toFixed(2)}% (${metrics.worktrees12PollWallMs.toFixed(1)} ms), watched=${metrics.worktrees12WatchedCpuPct.toFixed(2)}% (< 1%)`,
  `  say.mjs CLI:   median ${metrics.sayNoServerP50Ms.toFixed(1)} ms, max ${metrics.sayNoServerMaxMs.toFixed(1)} ms (< 60 ms, exit 0 silent)`,
].join('\n'));

process.exit(failed ? 1 : 0);
