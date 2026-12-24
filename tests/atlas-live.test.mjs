// Tests and measurements for STELLATE 88 live atlas: store, permissions, hostile input,
// presence rate/bandwidth, leak-free SSE, 300-edit note anchoring, proposals/reviews,
// real git worktrees (3 active + 12-worktree CPU budget), say.mjs CLI/hooks, and source-http.
// Run: node tests/atlas-live.test.mjs
// GPL-3.0-or-later
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Duplex } from 'node:stream';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { buildIndex } from '../tools/atlas/index.mjs';
import { startServer } from '../tools/atlas/server.mjs';
import {
  createLive,
  PERMISSIONS,
  PERMISSION_VERBS,
  MAX_NAME_LEN,
  MAX_BODY_BYTES,
  reanchorQuote,
} from '../tools/atlas/live.mjs';
import { runSay, parseHookEvent, formatHookConfig } from '../tools/atlas/say.mjs';

const require = createRequire(import.meta.url);
const SourceHttp = require('../ui/lib/atlas/source-http.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let checks = 0;
let failed = 0;
function ok(cond, msg) {
  ++checks;
  if (!cond) {
    ++failed;
    console.error('FAIL:', msg);
  }
}

/** Deterministic PRNG (Mulberry32) so 300-edit and virtual-hour tests are reproducible. */
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
}

/** Detect once whether loopback TCP connect is allowed in this environment. */
async function probeTcpLoopback() {
  const s = http.createServer((_q, r) => r.end('ok'));
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  const port = s.address().port;
  try {
    await new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/' }, res => { res.resume(); res.on('end', resolve); });
      req.on('error', reject);
    });
    return true;
  } catch (e) {
    if (e && (e.code === 'EPERM' || e.code === 'EACCES')) return false;
    throw e;
  } finally {
    await new Promise(r => s.close(r));
  }
}

function makeDuplexPair() {
  const makeSide = peerRef => {
    const s = new Duplex({
      read() {},
      write(chunk, _enc, cb) {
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
        if (peer && !peer.destroyed) {
          peer.push(null);
          peer.destroy();
        }
        cb(err);
      },
    });
    s.remoteAddress = '127.0.0.1';
    s.remoteFamily = 'IPv4';
    s.remotePort = 54321;
    s.setTimeout = () => s;
    s.setNoDelay = () => s;
    s.setKeepAlive = () => s;
    return s;
  };
  let a, b;
  a = makeSide(() => b);
  b = makeSide(() => a);
  return [a, b];
}

const USE_TCP = await probeTcpLoopback();

function rawRequest(srv, reqPath, opts = {}) {
  return new Promise((resolve, reject) => {
    const reqOpts = {
      host: '127.0.0.1',
      port: srv.port,
      method: opts.method || 'GET',
      path: reqPath,
      headers: opts.headers || {},
    };
    if (!USE_TCP) {
      reqOpts.headers = { Connection: 'close', ...reqOpts.headers };
      reqOpts.createConnection = () => {
        const [clientSock, serverSock] = makeDuplexPair();
        srv.server.emit('connection', serverSock);
        return clientSock;
      };
    }
    const req = http.request(reqOpts, res => {
      const parts = [];
      res.on('data', d => parts.push(d));
      res.on('end', () => {
        const body = Buffer.concat(parts);
        let json = null;
        try { json = JSON.parse(body.toString('utf8')); } catch { /* non-json */ }
        resolve({ status: res.statusCode, headers: res.headers, body, json });
      });
    });
    req.on('error', reject);
    if (opts.body !== undefined) req.write(opts.body);
    req.end();
  });
}

/** Open a real HTTP/1.1 SSE connection and count every byte received until closed. */
function openSse(srv, reqPath, headers = {}) {
  return new Promise((resolve, reject) => {
    let clientSockRef = null;
    const reqOpts = {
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
    const events = [];
    let bytes = 0;
    let buf = '';
    const req = http.request(reqOpts, res => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`SSE status ${res.statusCode}`));
      }
      res.on('data', chunk => {
        bytes += chunk.length;
        buf += chunk.toString('utf8');
        let sep;
        while ((sep = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, sep);
          buf = buf.slice(sep + 2);
          let type = 'message', dataLines = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) type = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
          }
          if (dataLines.length) {
            try { events.push({ type, data: JSON.parse(dataLines.join('\n')) }); } catch { /* ignore */ }
          }
        }
      });
      resolve({
        res,
        req,
        events,
        get bytes() { return bytes; },
        close() {
          req.destroy();
          res.destroy();
          if (clientSockRef) clientSockRef.destroy();
        },
      });
    });
    req.on('error', err => {
      if (err && err.code === 'ECONNRESET') return;
      reject(err);
    });
    req.end();
  });
}

function makeFetchFor(srv) {
  if (USE_TCP) return fetch;
  return (urlStr, init = {}) => new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const signal = init.signal;
    if (signal && signal.aborted) return reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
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
        const body = new ReadableStream({
          start(controller) {
            res.on('data', chunk => { try { controller.enqueue(new Uint8Array(chunk)); } catch {} });
            res.on('end', () => { try { controller.close(); } catch {} });
            res.on('error', err => { try { controller.error(err); } catch {} });
            if (signal) {
              signal.addEventListener('abort', () => {
                req.destroy(); res.destroy();
                try { controller.close(); } catch {}
              }, { once: true });
            }
          },
          cancel() { req.destroy(); res.destroy(); },
        });
        return resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, body, async json() { throw new Error('stream'); } });
      }
      const chunks = [];
      res.on('data', d => chunks.push(d));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          async json() { return JSON.parse(buf.toString('utf8')); },
          async text() { return buf.toString('utf8'); },
        });
      });
    });
    req.on('error', reject);
    if (signal) {
      signal.addEventListener('abort', () => { req.destroy(); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); }, { once: true });
    }
    if (init.body) req.write(init.body);
    req.end();
  });
}

function makeSayTransport(srv) {
  if (USE_TCP) return undefined;
  return (reqOpts, cb) => http.request({
    ...reqOpts,
    createConnection: () => {
      const [clientSock, serverSock] = makeDuplexPair();
      srv.server.emit('connection', serverSock);
      return clientSock;
    },
  }, cb);
}

/** Build a small real git repo fixture for live server tests. */
function makeGitRepo(prefix = 'atlas-live-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const git = (args, cwd = dir) => execFileSync('git', args, {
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

  fs.writeFileSync(path.join(dir, 'ui/surface.js'), Array.from({ length: 120 }, (_, i) => `const row_${i} = ${i};`).join('\n') + '\n');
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

// Metrics collected across tests for the final report
const metrics = {
  virtualHourSec: 3600,
  peopleCount: 50,
  agentCount: 12,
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
  sayNoServerP50Ms: 0,
  sayNoServerMaxMs: 0,
  worktrees12CpuPct: 0,
  worktrees12PollWallMs: 0,
  editsSurvived: 0,
};

// =========================================================================
// 1. EVERY ROLE BY EVERY VERB + TOKENS + HOSTILE INPUT + PERSISTENCE
// =========================================================================
{
  const repo = makeGitRepo('atlas-live-auth-');
  const dataDir = path.join(repo.dir, '.atlas');
  let vTime = 1_750_000_000_000;
  try {
    const idx = buildIndex(repo.dir);
    const srv = await startServer({
      port: 0,
      index: idx,
      watch: false,
      watchWorktrees: false,
      dataDir,
      persist: true,
      now: () => vTime,
    });
    try {
      const live = srv.live;
      const targetFile = 'f:src/engine.js';

      // Create editor and guest invitations via owner HTTP POST /atlas/people
      const edInv = await rawRequest(srv, '/atlas/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite', name: 'Editor One', role: 'editor', id: 'ed1' }),
      });
      ok(edInv.status === 201 && edInv.json && edInv.json.token && edInv.json.role === 'editor', 'owner creates editor invite');

      const guInv = await rawRequest(srv, '/atlas/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite', name: 'Guest One', role: 'guest', id: 'gu1' }),
      });
      ok(guInv.status === 201 && guInv.json && guInv.json.token && guInv.json.role === 'guest', 'owner creates guest invite');

      const edToken = edInv.json.token;
      const guToken = guInv.json.token;

      // Owner cannot invite another owner
      const badRole = await rawRequest(srv, '/atlas/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite', name: 'Fake Owner', role: 'owner' }),
      });
      ok(badRole.status === 400, 'cannot mint owner role via invitation');

      // GET /atlas/people must NEVER expose tokens or hashes
      const pplRes = await rawRequest(srv, '/atlas/people');
      const pplRaw = pplRes.body.toString('utf8');
      ok(pplRes.status === 200 && pplRes.json.length >= 3, 'GET /atlas/people returns people');
      ok(!pplRaw.includes(edToken) && !pplRaw.includes(guToken) && !pplRaw.includes('tokenHash'), 'people response never leaks tokens');

      // Constant-time token checks
      ok(live.authenticateToken(edToken)?.id === 'ed1', 'valid editor token authenticates');
      ok(live.authenticateToken(guToken)?.id === 'gu1', 'valid guest token authenticates');
      ok(live.authenticateToken(edToken.slice(0, -1) + (edToken.endsWith('a') ? 'b' : 'a')) === null, '1-char mutated token rejected');
      ok(live.authenticateToken('') === null && live.authenticateToken('short') === null, 'empty/short token rejected');

      // Seed one note by each actor to test 'own' vs other's note in the full role x verb matrix
      const ownerNote = live.addNote('owner', { on: targetFile, text: 'owner note' }).note;
      const edNote = live.addNote('ed1', { on: targetFile, text: 'editor note' }).note;
      const guNote = live.addNote('gu1', { on: targetFile, text: 'guest note' }).note;
      const ownNotes = { owner: ownerNote.id, editor: edNote.id, guest: guNote.id, anonymous: ownerNote.id };
      const otherNotes = { owner: guNote.id, editor: guNote.id, guest: ownerNote.id, anonymous: ownerNote.id };

      // Exhaustive role x verb matrix on live.can()
      const actors = {
        owner: { id: 'owner', role: 'owner' },
        editor: { id: 'ed1', role: 'editor' },
        guest: { id: 'gu1', role: 'guest' },
        anonymous: { id: '', role: 'anonymous' },
      };
      for (const role of Object.keys(PERMISSIONS)) {
        for (const verb of PERMISSION_VERBS) {
          const rule = PERMISSIONS[role][verb];
          const actor = actors[role];
          if (rule === 'own') {
            ok(live.can(actor, verb, ownNotes[role]) === true, `can(${role}, ${verb}, own) === true`);
            ok(live.can(actor, verb, otherNotes[role]) === false, `can(${role}, ${verb}, other) === false`);
          } else {
            ok(live.can(actor, verb, targetFile) === rule, `can(${role}, ${verb}) === ${rule}`);
          }
        }
      }
      ok(live.can('owner', 'nonexistent.verb', targetFile) === false, 'unknown verb always denied');

      // HTTP role enforcement (all non-owner roles tested through simulated proxy headers)
      const hdrFor = role => {
        if (role === 'owner') return { 'Content-Type': 'application/json' };
        if (role === 'editor') return { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10', 'X-Forwarded-Host': 'atlas.local', Origin: 'https://atlas.local', Authorization: `Bearer ${edToken}` };
        if (role === 'guest') return { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.11', 'X-Forwarded-Host': 'atlas.local', Origin: 'https://atlas.local', Authorization: `Bearer ${guToken}` };
        return { 'Content-Type': 'application/json', 'X-Forwarded-For': '127.0.0.1', 'X-Forwarded-Host': 'atlas.local', Origin: 'https://atlas.local' };
      };

      // Verify every role x HTTP write endpoint
      const propOwner = await rawRequest(srv, '/atlas/proposals', { method: 'POST', headers: hdrFor('owner'), body: JSON.stringify({ id: targetFile, text: '// step 1' }) });
      ok(propOwner.status === 201 && propOwner.json.seq === 1, 'owner proposes');

      for (const role of ['owner', 'editor', 'guest', 'anonymous']) {
        const h = hdrFor(role);
        const rRead = await rawRequest(srv, '/atlas/news', { headers: h });
        ok((rRead.status === 200) === (PERMISSIONS[role].read === true), `HTTP GET /news as ${role}: ${rRead.status}`);

        const rDoing = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: h, body: JSON.stringify({ id: targetFile, verb: 'read', what: 'check' }) });
        ok((rDoing.status === 200) === (PERMISSIONS[role].doing === true), `HTTP POST /doing as ${role}: ${rDoing.status}`);

        const rPres = await rawRequest(srv, '/atlas/presence', { method: 'POST', headers: h, body: JSON.stringify({ view: { id: targetFile, cover: 0.5 }, point: { id: targetFile, x: 0.2, y: 0.3 } }) });
        ok((rPres.status === 200) === (PERMISSIONS[role].presence === true), `HTTP POST /presence as ${role}: ${rPres.status}`);

        const rNote = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: h, body: JSON.stringify({ on: targetFile, text: `note by ${role} @ed1` }) });
        ok((rNote.status === 201) === (PERMISSIONS[role].note === true), `HTTP POST /notes as ${role}: ${rNote.status}`);

        const rProp = await rawRequest(srv, '/atlas/proposals', { method: 'POST', headers: h, body: JSON.stringify({ id: targetFile, text: `// by ${role}` }) });
        ok((rProp.status === 201) === (PERMISSIONS[role].propose === true), `HTTP POST /proposals as ${role}: ${rProp.status}`);

        const rRev = await rawRequest(srv, '/atlas/reviews', { method: 'POST', headers: h, body: JSON.stringify({ change_id: propOwner.json.id, verdict: 'comment', text: `rev ${role}` }) });
        ok((rRev.status === 201) === (PERMISSIONS[role].review === true), `HTTP POST /reviews as ${role}: ${rRev.status}`);

        const rInv = await rawRequest(srv, '/atlas/people', { method: 'POST', headers: h, body: JSON.stringify({ action: 'invite', name: `sub-${role}`, role: 'guest' }) });
        ok((rInv.status === 201) === (PERMISSIONS[role].invite === true), `HTTP invite as ${role}: ${rInv.status}`);

        // Delete other's note vs own note
        const rDelOther = await rawRequest(srv, `/atlas/notes/${encodeURIComponent(otherNotes[role])}`, { method: 'DELETE', headers: h });
        ok((rDelOther.status === 200) === (PERMISSIONS[role]['note.delete'] === true), `HTTP DELETE other note as ${role}: ${rDelOther.status}`);
        if (rNote.status === 201) {
          const ownId = rNote.json.note.id;
          const rRes = await rawRequest(srv, `/atlas/notes/${encodeURIComponent(ownId)}/resolve`, { method: 'POST', headers: h, body: '{}' });
          ok(rRes.status === 200 && !!rRes.json.resolved_at, `HTTP resolve own note as ${role}`);
          const rReo = await rawRequest(srv, `/atlas/notes/${encodeURIComponent(ownId)}/reopen`, { method: 'POST', headers: h, body: '{}' });
          ok(rReo.status === 200 && !rReo.json.resolved_at, `HTTP reopen own note as ${role}`);
          const rDelOwn = await rawRequest(srv, `/atlas/notes/${encodeURIComponent(ownId)}`, { method: 'DELETE', headers: h });
          ok(rDelOwn.status === 200 && !!rDelOwn.json.deleted_at, `HTTP delete own note as ${role}`);
        }
      }

      // Forwarding header variants must NEVER be treated as owner
      for (const fwdHdr of ['Forwarded', 'X-Forwarded-For', 'X-Real-IP', 'Via', 'CF-Connecting-IP']) {
        const r = await rawRequest(srv, '/atlas/doing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', [fwdHdr]: '127.0.0.1' },
          body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'spoof' }),
        });
        ok(r.status === 401, `forwarding header ${fwdHdr} cannot be owner (got ${r.status})`);
      }

      // Hostile inputs: DNS rebinding, cross-site POST, HTML injection, bad ids, sizes, rate flood
      const dnsRebind = await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { Host: 'attacker.example:8097', 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'rebind' }),
      });
      ok(dnsRebind.status === 403, `DNS rebinding Host rejected: ${dnsRebind.status}`);

      const crossOriginLocal = await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'csrf' }),
      });
      ok(crossOriginLocal.status === 403, `cross-site Origin on localhost rejected: ${crossOriginLocal.status}`);

      const nullOrigin = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: { Origin: 'null', 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: targetFile, text: 'null origin' }),
      });
      ok(nullOrigin.status === 403, `Origin: null rejected: ${nullOrigin.status}`);

      const secFetchCross = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: targetFile, text: 'sec-fetch' }),
      });
      ok(secFetchCross.status === 403, `Sec-Fetch-Site: cross-site rejected: ${secFetchCross.status}`);

      const proxiedCsrf = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '203.0.113.9',
          'X-Forwarded-Host': 'atlas.example',
          Origin: 'https://evil.example',
          Authorization: `Bearer ${edToken}`,
        },
        body: JSON.stringify({ on: targetFile, text: 'proxied csrf' }),
      });
      ok(proxiedCsrf.status === 403, `proxied cross-site Origin rejected: ${proxiedCsrf.status}`);

      const formCsrf = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'on=system&text=form',
      });
      ok(formCsrf.status === 415, `form-urlencoded rejected with 415: ${formCsrf.status}`);

      // Non-existent & prototype-pollution IDs
      for (const badId of ['f:does-not-exist.js', '../../etc/passwd', '__proto__', 'constructor', 'prototype', '']) {
        const r1 = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: badId, text: 'x' }) });
        ok(r1.status === 400, `note rejects bad id ${JSON.stringify(badId)}: ${r1.status}`);
        const r2 = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: badId, verb: 'edit', what: 'x' }) });
        ok(r2.status === 400, `doing rejects bad id ${JSON.stringify(badId)}: ${r2.status}`);
      }

      // HTML injection stripped, names cut at 60, bodies cut at 32 KB, HTTP > 64 KB -> 413
      const xssNote = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: targetFile, text: '<script>alert(1)</script><img src=x onerror=alert(2)>hello <b>world</b>' }),
      });
      ok(xssNote.status === 201, 'XSS note sanitized and stored as text');
      ok(xssNote.headers['x-content-type-options'] === 'nosniff', 'nosniff header set');
      const cleanBody = xssNote.json.note.text;
      ok(!cleanBody.includes('<script') && !cleanBody.includes('<img') && !cleanBody.includes('onerror') && cleanBody.includes('hello') && cleanBody.includes('world'), `HTML stripped to plain text: ${JSON.stringify(cleanBody)}`);

      const longNameRes = await rawRequest(srv, '/atlas/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite', name: '<b>' + 'A'.repeat(120) + '</b>', role: 'guest' }),
      });
      ok(longNameRes.status === 201 && longNameRes.json.person.name.length === MAX_NAME_LEN && !longNameRes.json.person.name.includes('<'), `name cut at ${MAX_NAME_LEN} chars without HTML`);

      const bigBody = 'x'.repeat(40000);
      const cutRes = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: targetFile, text: bigBody }),
      });
      ok(cutRes.status === 201 && Buffer.byteLength(cutRes.json.note.text, 'utf8') === MAX_BODY_BYTES, `body cut cleanly at ${MAX_BODY_BYTES} bytes`);

      const hugeRes = await rawRequest(srv, '/atlas/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: targetFile, text: 'y'.repeat(90000) }),
      });
      ok(hugeRes.status === 413, `HTTP body > 64 KB rejected with 413: ${hugeRes.status}`);

      // Invalid point coordinates & invalid verb
      const badPt = await rawRequest(srv, '/atlas/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ point: { id: targetFile, x: 1.5, y: 0.2 } }),
      });
      ok(badPt.status === 400, `out-of-range presence point rejected: ${badPt.status}`);

      const badVerb = await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: targetFile, verb: 'destroy', what: 'nope' }),
      });
      ok(badVerb.status === 400, `invalid verb rejected: ${badVerb.status}`);

      // Presence rate limit (> 10/sec per person -> 429)
      vTime += 5000;
      let okCount = 0, limitCount = 0;
      for (let i = 0; i < 20; ++i) {
        const r = await rawRequest(srv, '/atlas/presence', {
          method: 'POST',
          headers: hdrFor('editor'),
          body: JSON.stringify({ point: { id: targetFile, x: i / 20, y: 0.5 } }),
        });
        if (r.status === 200) ++okCount;
        else if (r.status === 429) ++limitCount;
      }
      ok(okCount === 10 && limitCount === 10, `presence rate limit 10/s: ok=${okCount}, 429=${limitCount}`);

      // Persistence check: .atlas/live.jsonl has NO presence records and NO plaintext tokens
      const logContent = fs.readFileSync(live.logPath, 'utf8');
      ok(!logContent.includes('"t":"presence"'), 'presence is NEVER written to .atlas/live.jsonl');
      ok(!logContent.includes(edToken) && !logContent.includes(guToken), 'raw tokens NEVER written to .atlas/live.jsonl');

      // Append a simulated crash-truncated trailing line and reload into a fresh createLive
      fs.appendFileSync(live.logPath, '{"t":"note","broken":');
      const reloaded = createLive({ index: idx, dataDir, persist: true, now: () => vTime });
      ok(reloaded.authenticateToken(edToken)?.id === 'ed1', 'reloaded store authenticates persisted editor token');
      ok(reloaded.authenticateToken(guToken)?.id === 'gu1', 'reloaded store authenticates persisted guest token');
      ok(reloaded.notes().length === live.notes().length, 'reloaded store restores all notes');
      ok(reloaded.news().length === live.news().length, 'reloaded store restores all news');
      ok(reloaded.proposals().length === live.proposals().length, 'reloaded store restores proposals');
      ok(reloaded.presence().length === 0, 'reloaded store starts with empty presence');
      reloaded.close();
    } finally {
      await srv.close();
    }
  } finally {
    repo.cleanup();
  }
}

// =========================================================================
// 2. NOTHING LEAKS FROM CLOSED SSE CONNECTIONS
// =========================================================================
{
  const repo = makeGitRepo('atlas-live-leak-');
  let vTime = 1_750_100_000_000;
  try {
    const idx = buildIndex(repo.dir);
    const srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false, now: () => vTime });
    try {
      const tokens = [];
      for (let i = 0; i < 60; ++i) {
        const inv = srv.live.createInvite('owner', { name: `User ${i}`, role: 'guest', id: `p${i}` });
        tokens.push(inv.token);
      }

      const clients = [];
      for (let i = 0; i < 60; ++i) {
        const c = await openSse(srv, `/atlas/live?conn=c${i}`, { Authorization: `Bearer ${tokens[i]}` });
        clients.push(c);
        srv.live.setPresence(`p${i}`, { view: { id: 'f:src/engine.js', cover: 0.4 }, point: { id: 'f:src/engine.js', x: 0.5, y: 0.5 } }, `c${i}`);
      }
      srv.live.flushPresence(true);
      ok(srv.live.stats().sseClients === 60, `60 SSE clients connected (${srv.live.stats().sseClients})`);
      ok(srv.live.stats().presence === 60, `60 presences tracked (${srv.live.stats().presence})`);

      // Abruptly close first 30 connections
      for (let i = 0; i < 30; ++i) clients[i].close();
      await new Promise(r => setTimeout(r, 60));
      ok(srv.live.stats().sseClients === 30, `30 SSE clients remain after closing 30 (got ${srv.live.stats().sseClients})`);
      ok(srv.live.stats().presence === 30, `30 presences cleaned up on close (got ${srv.live.stats().presence})`);

      // Broadcast still works cleanly to remaining 30
      srv.live.recordDoing('owner', { who: 'agent-1', id: 'f:src/engine.js', verb: 'edit', what: 'after half close' });
      await new Promise(r => setTimeout(r, 30));
      ok(clients[30].events.some(e => e.type === 'doing'), 'remaining SSE client still receives events');

      // Close remaining 30 connections
      for (let i = 30; i < 60; ++i) clients[i].close();
      await new Promise(r => setTimeout(r, 60));
      ok(srv.live.stats().sseClients === 0, `0 SSE clients after closing all (got ${srv.live.stats().sseClients})`);
      ok(srv.live.stats().presence === 0, `0 presences remain after closing all (got ${srv.live.stats().presence})`);

      // Broadcasting after all disconnect leaks nothing and throws nothing
      srv.live.recordDoing('owner', { who: 'agent-1', id: 'f:src/engine.js', verb: 'done', what: 'quiet' });
      ok(srv.live.stats().sseClients === 0, 'still 0 SSE clients after post-close broadcast');
    } finally {
      await srv.close();
    }
  } finally {
    repo.cleanup();
  }
}

// =========================================================================
// 3. 50 PEOPLE + 12 AGENTS FOR A VIRTUAL HOUR (RANDOM WALK) + LATENCIES & BW
// =========================================================================
{
  const repo = makeGitRepo('atlas-live-hour-');
  let vTime = 1_750_200_000_000;
  const rng = makeRng(42);
  try {
    const idx = buildIndex(repo.dir);
    const nodeIds = [...idx.nodes.keys()].filter(id => id.startsWith('f:') || id.startsWith('s:'));
    const srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false, now: () => vTime });
    try {
      // Invite 50 people
      const peopleTokens = [];
      for (let i = 0; i < 50; ++i) {
        const inv = srv.live.createInvite('owner', { name: `Person ${i}`, role: i < 15 ? 'editor' : 'guest', id: `person-${i}` });
        peopleTokens.push({ id: `person-${i}`, token: inv.token, nodeIdx: i % nodeIds.length, x: 0.5, y: 0.5 });
      }
      const agents = Array.from({ length: 12 }, (_, i) => ({
        who: `agent-${i}`,
        branch: `feat/work-${i}`,
        nodeIdx: (i * 3) % nodeIds.length,
        verbIdx: 0,
      }));
      const agentVerbs = ['read', 'edit', 'edit', 'test', 'run', 'done'];

      // Connect 50 real SSE clients on /atlas/live to measure actual bytes/sec/person on the wire
      const sseClients = [];
      for (let i = 0; i < 50; ++i) {
        const c = await openSse(srv, `/atlas/live?conn=walk-${i}`, { Authorization: `Bearer ${peopleTokens[i].token}` });
        sseClients.push(c);
      }
      await new Promise(r => setTimeout(r, 30));
      const initialBytes = sseClients.reduce((s, c) => s + c.bytes, 0);
      const initialFlushes = srv.live.stats().presenceFlushes;

      // Measure real HTTP round-trip latencies on a representative slice
      const doingLat = [], presLat = [], noteLat = [], getLat = [];
      for (let i = 0; i < 40; ++i) {
        const nid = nodeIds[i % nodeIds.length];
        const t0 = performance.now();
        const r1 = await rawRequest(srv, '/atlas/doing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ who: agents[i % 12].who, id: nid, verb: 'edit', what: 'lat', from: 1, to: 10 }),
        });
        doingLat.push(performance.now() - t0);
        ok(r1.status === 200, 'latency sample doing 200');

        const p = peopleTokens[i % 50];
        const t1 = performance.now();
        const r2 = await rawRequest(srv, '/atlas/presence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` },
          body: JSON.stringify({ view: { id: nid, cover: 0.5 }, point: { id: nid, x: 0.3, y: 0.4 } }),
        });
        presLat.push(performance.now() - t1);
        ok(r2.status === 200, 'latency sample presence 200');

        if (i < 20) {
          const t2 = performance.now();
          const r3 = await rawRequest(srv, '/atlas/notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` },
            body: JSON.stringify({ on: nid, text: `Review note ${i} @person-${(i + 1) % 50}` }),
          });
          noteLat.push(performance.now() - t2);
          ok(r3.status === 201, 'latency sample note 201');
        }

        const t3 = performance.now();
        const r4 = await rawRequest(srv, i % 3 === 0 ? '/atlas/news' : i % 3 === 1 ? '/atlas/notes' : '/atlas/people');
        getLat.push(performance.now() - t3);
        ok(r4.status === 200, 'latency sample GET 200');

        vTime += 250;
      }

      // Simulate a full virtual hour (3600 virtual seconds) in 100 ms steps (36,000 ticks -> 50 people + 12 agents)
      // At each 100 ms tick: ~10% of people move pointer/view (avg 1 update/sec/person), agents emit every few sec.
      const startVirtual = vTime;
      const totalTicks = 3600 * 10; // 36,000 ticks of 100 ms = 3600 s = 1 virtual hour
      let totalDoingSent = 0;
      let totalDoingJoined = 0;
      let totalNotesCreated = 0;

      for (let tick = 0; tick < totalTicks; ++tick) {
        vTime = startVirtual + tick * 100;

        // 50 people random walk (~1 Hz average movement per person -> 50 presence events/sec total, batched into <= 10 Hz flushes)
        for (let i = 0; i < 50; ++i) {
          if (rng() > 0.1) continue;
          const p = peopleTokens[i];
          if (rng() < 0.15) p.nodeIdx = Math.floor(rng() * nodeIds.length);
          p.x = Math.max(0, Math.min(1, p.x + (rng() - 0.5) * 0.2));
          p.y = Math.max(0, Math.min(1, p.y + (rng() - 0.5) * 0.2));
          const nid = nodeIds[p.nodeIdx];
          const locked = rng() < 0.08 ? nid : undefined;
          srv.live.setPresence(p.id, {
            view: { id: nid, cover: 0.3 + rng() * 0.6 },
            point: { id: nid, x: p.x, y: p.y },
            ...(locked ? { locked } : {}),
          }, `walk-${i}`);
        }
        // Flush presence at most once per 100 ms (10 Hz)
        srv.live.flushPresence();

        // 12 agents random walk (every 5 virtual seconds, ~3 agents act -> tests 30 s news joining heavily!)
        if (tick % 50 === 0) {
          for (let a = 0; a < 12; ++a) {
            if (rng() > 0.25) continue;
            const ag = agents[a];
            if (rng() < 0.35) ag.nodeIdx = Math.floor(rng() * nodeIds.length);
            const verb = agentVerbs[Math.floor(rng() * agentVerbs.length)];
            const nid = nodeIds[ag.nodeIdx];
            const res = srv.live.recordDoing('owner', {
              who: ag.who,
              kind: 'agent',
              id: nid,
              verb,
              what: `${verb} pass`,
              from: 1 + Math.floor(rng() * 10),
              to: 12 + Math.floor(rng() * 20),
              branch: ag.branch,
            });
            if (res.ok) {
              ++totalDoingSent;
              if (res.joined) ++totalDoingJoined;
            }
          }
        }

        // Occasional notes & thread replies (~1 note every 15 virtual seconds)
        if (tick % 150 === 0 && totalNotesCreated < 240) {
          const p = peopleTokens[Math.floor(rng() * 50)];
          const nid = nodeIds[p.nodeIdx];
          const r = srv.live.addNote(p.id, {
            on: nid,
            text: `Observation at t=${tick / 10}s @person-${Math.floor(rng() * 50)}`,
          });
          if (r.ok) ++totalNotesCreated;
        }
      }

      // Let Duplex streams flush pending buffered writes
      await new Promise(r => setTimeout(r, 80));

      const finalBytes = sseClients.reduce((s, c) => s + c.bytes, 0);
      const deltaBytes = finalBytes - initialBytes;
      const bytesPerPerson = deltaBytes / 50;
      const bytesPerSecPerPerson = bytesPerPerson / 3600;
      const flushes = srv.live.stats().presenceFlushes - initialFlushes;
      const flushRateHz = flushes / 3600;

      metrics.bytesPerSecPerPerson = bytesPerSecPerPerson;
      metrics.presenceFlushRateHz = flushRateHz;
      metrics.doingP50Ms = percentile(doingLat, 0.5);
      metrics.doingP95Ms = percentile(doingLat, 0.95);
      metrics.presenceP50Ms = percentile(presLat, 0.5);
      metrics.presenceP95Ms = percentile(presLat, 0.95);
      metrics.noteP50Ms = percentile(noteLat, 0.5);
      metrics.noteP95Ms = percentile(noteLat, 0.95);
      metrics.getP50Ms = percentile(getLat, 0.5);
      metrics.getP95Ms = percentile(getLat, 0.95);

      ok(totalDoingSent > 1000, `12 agents emitted ${totalDoingSent} doing events over 1 virtual hour`);
      ok(totalDoingJoined > 50, `30s news coalescing joined ${totalDoingJoined} repeated events`);
      ok(flushRateHz <= 10.01, `presence flush rate ${flushRateHz.toFixed(2)} Hz <= 10 Hz`);
      ok(srv.live.stats().news <= 2000, `news bounded (${srv.live.stats().news} <= 2000)`);
      ok(srv.live.stats().presence <= 50, `presence bounded (${srv.live.stats().presence} <= 50)`);
      ok(bytesPerSecPerPerson > 0 && bytesPerSecPerPerson < 50000, `measured SSE bandwidth ${bytesPerSecPerPerson.toFixed(1)} B/s/person`);

      // Verify newest-first ordering of news()
      const allNews = srv.live.news();
      let ordered = true;
      for (let i = 1; i < allNews.length; ++i) {
        if (allNews[i - 1].at < allNews[i].at) { ordered = false; break; }
      }
      ok(ordered, 'news() is strictly newest-first');

      for (const c of sseClients) c.close();
      await new Promise(r => setTimeout(r, 50));
      ok(srv.live.stats().sseClients === 0, 'all 50 virtual-hour SSE clients cleaned up');
    } finally {
      await srv.close();
    }
  } finally {
    repo.cleanup();
  }
}

// =========================================================================
// 4. NOTE FOLLOWED THROUGH 300 RANDOM EDITS + MOVED_FROM + PROPOSE/REVIEW
// =========================================================================
{
  const repo = makeGitRepo('atlas-live-300edits-');
  const rng = makeRng(1337);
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
    const live = createLive({ index: idx, persist: false });
    try {
      const targetQuote = 'sumSignal(buf, gain)';
      // Note A: on symbol by name
      const noteSym = live.addNote('owner', {
        on: 's:src/engine.js#targetCompute',
        text: 'Watch the gain scaling here',
        quote: targetQuote,
        block: 2,
        offset: 14,
      }).note;

      // Note B: on file by quote + block + offset (note that the SAME quote also appears on line 2!)
      const noteQuote = live.addNote('owner', {
        on: 'f:src/engine.js',
        text: 'This is the SECOND occurrence of sumSignal',
        quote: targetQuote,
        block: 8,
        offset: 14,
      }).note;

      // Note C: on ephemeralHelper which we will delete after the 300 edits
      const noteDoomed = live.addNote('owner', {
        on: 's:src/engine.js#ephemeralHelper',
        text: 'Will move to file when symbol is deleted',
      }).note;

      // Track true location of our target line through 300 random edits
      let lines = initialLines.slice();
      let trueQuoteLine = 8;
      let trueQuoteOff = lines[8].indexOf(targetQuote);
      let editsOk = 0;

      for (let step = 0; step < 300; ++step) {
        const op = Math.floor(rng() * 6);
        if (op === 0) {
          // Insert 1-3 comment lines BEFORE the target line
          const at = Math.floor(rng() * (trueQuoteLine + 1));
          const n = 1 + Math.floor(rng() * 3);
          const ins = Array.from({ length: n }, (_, k) => `// insert_${step}_${k}`);
          lines.splice(at, 0, ...ins);
          trueQuoteLine += n;
        } else if (op === 1) {
          // Insert 1-2 lines AFTER the target line (including occasional duplicate quote far away!)
          const at = trueQuoteLine + 1 + Math.floor(rng() * Math.max(1, lines.length - trueQuoteLine));
          const text = rng() < 0.25 ? `  const copy_${step} = sumSignal(buf, gain);` : `// after_${step}`;
          lines.splice(Math.min(lines.length, at), 0, text);
        } else if (op === 2) {
          // Delete a safe comment line elsewhere (never deleting target function or quote line)
          const cands = [];
          for (let i = 0; i < lines.length; ++i) {
            if (i !== trueQuoteLine && lines[i].startsWith('// ')) cands.push(i);
          }
          if (cands.length) {
            const del = cands[Math.floor(rng() * cands.length)];
            lines.splice(del, 1);
            if (del < trueQuoteLine) trueQuoteLine -= 1;
          }
        } else if (op === 3) {
          // Change horizontal indentation on the quote line itself
          const spaces = ' '.repeat(2 + Math.floor(rng() * 8));
          lines[trueQuoteLine] = `${spaces}const out = ${targetQuote};`;
          trueQuoteOff = lines[trueQuoteLine].indexOf(targetQuote);
        } else if (op === 4) {
          // Add a new sibling function at the bottom of the file
          lines.push(`export function gen_${step}(v) { return v + ${step}; }`);
        } else {
          // Insert a distant duplicate quote at top of file (still farther than trueQuoteLine's previous position!)
          lines.splice(0, 0, `// top_${step}`);
          trueQuoteLine += 1;
        }

        const newText = lines.join('\n') + '\n';
        fs.writeFileSync(fileAbs, newText);
        idx.updateFile(fileRel);
        live.onFileUpdated(fileRel, newText);

        // Verify Note A stayed on targetCompute and Note B stayed on the exact nearest quote!
        const curQuote = live.notes('f:src/engine.js').find(n => n.id === noteQuote.id);
        const curSym = live.notes('s:src/engine.js#targetCompute').find(n => n.id === noteSym.id);
        if (curSym && curQuote && curQuote.block === trueQuoteLine && curQuote.offset === trueQuoteOff) {
          ++editsOk;
        } else {
          ok(false, `edit ${step}: expected (${trueQuoteLine},${trueQuoteOff}) got (${curQuote?.block},${curQuote?.offset}), sym=${!!curSym}`);
          break;
        }
      }
      metrics.editsSurvived = editsOk;
      ok(editsOk === 300, `note followed accurately through all 300 random edits (${editsOk}/300)`);

      // Verify deleting ephemeralHelper moves Note C to parent file with moved_from
      lines = lines.filter(l => !l.includes('ephemeralHelper') && l !== '  return x + 1;');
      const afterDelText = lines.join('\n') + '\n';
      fs.writeFileSync(fileAbs, afterDelText);
      idx.updateFile(fileRel);
      live.onFileUpdated(fileRel, afterDelText);

      const movedNote = live.notes('f:src/engine.js').find(n => n.id === noteDoomed.id);
      ok(!!movedNote && movedNote.on === 'f:src/engine.js' && movedNote.moved_from === 's:src/engine.js#ephemeralHelper', 'deleted symbol note moved to enclosing file with moved_from');

      // Verify removing a file moves notes to enclosing folder with moved_from
      const filterNote = live.addNote('owner', { on: 'f:src/filter.js', text: 'Note on file to delete' }).note;
      const filterParent = idx.nodes.get('f:src/filter.js').parent.id;
      idx.nodes.delete('f:src/filter.js');
      live.onNodeRemoved('f:src/filter.js');
      const movedFileNote = live.notes(filterParent).find(n => n.id === filterNote.id);
      ok(!!movedFileNote && movedFileNote.on === filterParent && movedFileNote.moved_from === 'f:src/filter.js', 'deleted file note moved to enclosing folder with moved_from');

      // Test propose(id, text) + Review (accept/reject) — NEVER writes a repo file!
      const diskBefore = fs.readFileSync(fileAbs, 'utf8');
      const p1 = live.propose('owner', 'f:src/engine.js', '// proposed revision 1\n');
      const p2 = live.propose('owner', 'f:src/engine.js', '// proposed revision 2\n');
      ok(p1.ok && p1.proposal.seq === 1 && p1.proposal.author === 'owner' && p1.proposal.hash.length === 16, 'propose step 1 has { author, text, hash, seq }');
      ok(p2.ok && p2.proposal.seq === 2 && p2.proposal.hash !== p1.proposal.hash, 'propose step 2 increments seq and changes hash');
      const revAcc = live.review('owner', { change_id: p2.proposal.id, verdict: 'accept', text: 'Looks solid' });
      ok(revAcc.ok && revAcc.proposal.status === 'accepted' && revAcc.note.change_ids[0] === p2.proposal.id, 'review accept updates status and links Note via change_ids');
      const diskAfter = fs.readFileSync(fileAbs, 'utf8');
      ok(diskBefore === diskAfter, 'propose() and review() NEVER write any file on disk');

      // Pure reanchorQuote tie-breaker check: nearest to old place wins
      const dupText = 'alpha\nhello world\nbeta\ngamma\ndelta\nhello world\nomega\n';
      const rNearTop = reanchorQuote(dupText, 'hello world', 2, 0);
      const rNearBot = reanchorQuote(dupText, 'hello world', 4, 0);
      ok(rNearTop.found && rNearTop.block === 1 && rNearBot.found && rNearBot.block === 5, 'reanchorQuote picks occurrence nearest old block');
    } finally {
      live.close();
    }
  } finally {
    repo.cleanup();
  }
}

// =========================================================================
// 5. REAL GIT REPOSITORY WITH 3 WORKTREES BEING EDITED + 12-WORKTREE CPU
// =========================================================================
{
  const repo = makeGitRepo('atlas-live-wt3-');
  const wtBase = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-wt-dirs-'));
  const canary = 'SECRET_FILE_BODY_CANARY_98765';
  try {
    const branches = ['feat/alpha', 'feat/beta', 'fix/gamma'];
    const wtPaths = [];
    for (const br of branches) {
      const wp = path.join(wtBase, br.replace('/', '-'));
      repo.git(['worktree', 'add', '-q', '-b', br, wp, 'main']);
      wtPaths.push(wp);
    }

    // Edit different tracked files in each of the 3 worktrees with specific line ranges + canary text
    // 1. feat/alpha edits src/engine.js around lines 2..4
    const alphaFile = path.join(wtPaths[0], 'src/engine.js');
    const alphaLines = fs.readFileSync(alphaFile, 'utf8').split('\n');
    alphaLines.splice(3, 0, `  // ${canary} alpha`, '  const extra = gain * 0.5;');
    fs.writeFileSync(alphaFile, alphaLines.join('\n'));

    // 2. feat/beta edits src/filter.js (committed on branch!)
    const betaFile = path.join(wtPaths[1], 'src/filter.js');
    fs.appendFileSync(betaFile, `\nexport function bandpass(x) {\n  // ${canary} beta\n  return x;\n}\n`);
    repo.git(['add', 'src/filter.js'], wtPaths[1]);
    repo.git(['commit', '-q', '-m', 'beta bandpass'], wtPaths[1]);

    // 3. fix/gamma edits ui/surface.js around line 50
    const gammaFile = path.join(wtPaths[2], 'ui/surface.js');
    const gammaLines = fs.readFileSync(gammaFile, 'utf8').split('\n');
    gammaLines[50] = `const row_50 = 999; // ${canary} gamma`;
    fs.writeFileSync(gammaFile, gammaLines.join('\n'));

    const idx = buildIndex(repo.dir);
    const dataDir = path.join(repo.dir, '.atlas');
    const live = createLive({ index: idx, dataDir, persist: true, watchWorktrees: false });
    try {
      const wts = await live.pollWorktrees();
      ok(wts.length >= 4, `discovered main + 3 worktrees (${wts.length})`);

      const ppl = live.people();
      for (const br of branches) {
        ok(ppl.some(p => p.id === `wt:${br}` && p.name === br && p.kind === 'agent'), `worktree worker created for ${br}`);
      }

      const newsItems = live.news();
      const alphaEv = newsItems.find(n => n.who === 'wt:feat/alpha' && n.id === 'f:src/engine.js');
      const betaEv = newsItems.find(n => n.who === 'wt:feat/beta' && n.id === 'f:src/filter.js');
      const gammaEv = newsItems.find(n => n.who === 'wt:fix/gamma' && n.id === 'f:ui/surface.js');

      ok(!!alphaEv && alphaEv.verb === 'edit' && alphaEv.from === 3 && alphaEv.to === 4, `feat/alpha diff lines 3-4: ${JSON.stringify(alphaEv)}`);
      ok(!!betaEv && betaEv.verb === 'edit' && betaEv.what.includes('+4'), `feat/beta committed diff detected: ${JSON.stringify(betaEv)}`);
      ok(!!gammaEv && gammaEv.verb === 'edit' && gammaEv.from === 50 && gammaEv.to === 50, `fix/gamma line 50 edit detected: ${JSON.stringify(gammaEv)}`);

      // Verify file text canary NEVER leaked anywhere!
      const dump = JSON.stringify({ ppl, newsItems, wts }) + fs.readFileSync(live.logPath, 'utf8');
      ok(!dump.includes(canary), 'worktree watcher NEVER reads or sends file contents');

      // Explicit better name overrides branch name and survives subsequent polls
      live.recordDoing('owner', { who: 'Audio Engineer', id: 'f:src/engine.js', verb: 'edit', what: 'tuning', branch: 'feat/alpha' });
      await live.pollWorktrees();
      const upgraded = live.people().find(p => p.id === 'wt:feat/alpha');
      ok(upgraded && upgraded.name === 'Audio Engineer', `better name preserved over branch name (${upgraded?.name})`);
    } finally {
      live.close();
    }

    // 12-worktree gentle polling CPU benchmark (< 1% of a core at 8 s poll interval)
    for (let i = 3; i < 12; ++i) {
      const br = `feat/wt-${i}`;
      const wp = path.join(wtBase, `wt-${i}`);
      repo.git(['worktree', 'add', '-q', '-b', br, wp, 'main']);
      fs.appendFileSync(path.join(wp, `src/mod_${i}.js`), `\n// edit ${i}\n`);
    }
    const idx12 = buildIndex(repo.dir);
    const live12 = createLive({ index: idx12, persist: false, watchWorktrees: false });
    try {
      // Warm up first poll, then measure 5 steady-state polls across all 12 worktrees
      await live12.pollWorktrees();
      const pollMsDefault = 8000;
      const t0 = performance.now();
      const cpu0 = process.cpuUsage();
      const rounds = 5;
      for (let r = 0; r < rounds; ++r) await live12.pollWorktrees();
      const wallPerPoll = (performance.now() - t0) / rounds;
      const cpuDelta = process.cpuUsage(cpu0);
      const nodeCpuPerPoll = (cpuDelta.user + cpuDelta.system) / 1000 / rounds;
      // Since git commands run sequentially inside pollWorktrees(), wallPerPoll is a conservative
      // upper bound on (Node CPU + all git child process CPU)!
      const cpuPctOfCore = (wallPerPoll / pollMsDefault) * 100;
      metrics.worktrees12PollWallMs = wallPerPoll;
      metrics.worktrees12CpuPct = cpuPctOfCore;
      ok(live12.worktrees().length >= 13, `12 worktrees (+ main) polled (${live12.worktrees().length})`);
      ok(cpuPctOfCore < 1.0, `12-worktree poll uses ${cpuPctOfCore.toFixed(2)}% of a core (wall=${wallPerPoll.toFixed(1)} ms, nodeCpu=${nodeCpuPerPoll.toFixed(1)} ms / ${pollMsDefault} ms; limit < 1%)`);
    } finally {
      live12.close();
    }
  } finally {
    fs.rmSync(wtBase, { recursive: true, force: true });
    repo.cleanup();
  }
}

// =========================================================================
// 6. tools/atlas/say.mjs CLI, TOOL HOOKS, SPEED (< 60 ms), & SOURCE-HTTP
// =========================================================================
{
  const repo = makeGitRepo('atlas-live-say-');
  try {
    // 6a. --print-hook prints valid JSON with PreToolUse, PostToolUse, Stop, SubagentStop
    const printRes = spawnSync(process.execPath, [path.join(ROOT, 'tools/atlas/say.mjs'), '--print-hook'], { encoding: 'utf8' });
    ok(printRes.status === 0 && printRes.stderr === '', 'say.mjs --print-hook exits 0 cleanly');
    const hookCfg = JSON.parse(printRes.stdout);
    ok(hookCfg.hooks && hookCfg.hooks.PreToolUse && hookCfg.hooks.PostToolUse && hookCfg.hooks.Stop && hookCfg.hooks.SubagentStop, 'print-hook includes all 4 hook events');
    ok(formatHookConfig().includes('--hook'), 'formatHookConfig references --hook');

    // 6b. Silent exit 0 under 60 ms when no server is running
    const sayTimes = [];
    for (let i = 0; i < 6; ++i) {
      const t0 = performance.now();
      const r = spawnSync(process.execPath, [
        path.join(ROOT, 'tools/atlas/say.mjs'),
        'edit', 'ui/surface.js', '--who', 'worker-1', '--what', 'the pinch', '--lines', '40-90',
        '--url', 'http://127.0.0.1:1/atlas',
      ], { encoding: 'utf8' });
      const dt = performance.now() - t0;
      sayTimes.push(dt);
      ok(r.status === 0 && r.stdout === '' && r.stderr === '', `say.mjs silent exit 0 when no server runs (run ${i})`);
    }
    metrics.sayNoServerP50Ms = percentile(sayTimes, 0.5);
    metrics.sayNoServerMaxMs = Math.max(...sayTimes);
    ok(metrics.sayNoServerP50Ms < 60, `say.mjs median wall time ${metrics.sayNoServerP50Ms.toFixed(1)} ms < 60 ms`);

    // 6c. Hook stdin parsing (PreToolUse, PostToolUse, Stop, SubagentStop) never copies file text
    const hookPre = parseHookEvent({
      hook_event_name: 'PreToolUse',
      session_id: 'sess-12345678',
      cwd: repo.dir,
      tool_name: 'Edit',
      tool_input: { file_path: path.join(repo.dir, 'ui/surface.js'), old_string: 'SECRET_CODE', new_string: 'NEW_CODE' },
    });
    ok(hookPre && hookPre.verb === 'edit' && hookPre.file === 'ui/surface.js' && !JSON.stringify(hookPre).includes('SECRET_CODE'), 'PreToolUse Edit mapped without file body');

    const hookPost = parseHookEvent({
      hook_event_name: 'PostToolUse',
      session_id: 'sess-12345678',
      cwd: repo.dir,
      tool_name: 'Bash',
      tool_input: { command: 'node tests/atlas-live.test.mjs' },
      tool_response: { is_error: true },
    });
    ok(hookPost && hookPost.verb === 'failed' && hookPost.id === 'system', 'PostToolUse error mapped to failed');

    const hookStop = parseHookEvent({ hook_event_name: 'Stop', session_id: 'sess-12345678', cwd: repo.dir });
    const hookSub = parseHookEvent({ hook_event_name: 'SubagentStop', agent_id: 'sub-9', cwd: repo.dir });
    ok(hookStop && hookStop.verb === 'done' && hookSub && hookSub.verb === 'done' && hookSub.who === 'sub-9', 'Stop and SubagentStop mapped');

    // 6d. End-to-end delivery from say.mjs + full source-http.js live methods
    const idx = buildIndex(repo.dir);
    const srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false });
    try {
      const sayTransport = makeSayTransport(srv);
      await runSay(['edit', 'ui/surface.js', '--who', 'worker-1', '--what', 'the pinch', '--lines', '40-90', '--url', srv.url], '', { cwd: repo.dir, request: sayTransport });
      await runSay(['--hook', '--url', srv.url], JSON.stringify({
        hook_event_name: 'PreToolUse',
        agent_id: 'hook-worker',
        cwd: repo.dir,
        tool_name: 'Read',
        tool_input: { file_path: path.join(repo.dir, 'src/engine.js'), offset: 2, limit: 5 },
      }), { cwd: repo.dir, request: sayTransport });

      const newsNow = srv.live.news();
      const sayEv = newsNow.find(n => n.who === 'worker-1' && n.id === 'f:ui/surface.js');
      ok(!!sayEv && sayEv.verb === 'edit' && sayEv.what === 'the pinch' && sayEv.from === 40 && sayEv.to === 90, `say.mjs CLI delivered Doing: ${JSON.stringify(sayEv)}`);
      const hookEv = newsNow.find(n => n.who === 'hook-worker' && n.id === 'f:src/engine.js');
      ok(!!hookEv && hookEv.verb === 'read' && hookEv.from === 2 && hookEv.to === 6, `say.mjs hook delivered Doing: ${JSON.stringify(hookEv)}`);

      // source-http.js: people(), notes(), news(), sendDoing(), sendPresence(), sendNote(), resolveNote(), reopenNote(), deleteNote(), propose(), review(), sendPerson(), watchLive()
      const liveFetch = makeFetchFor(srv);
      const src = SourceHttp.create(srv.url, { mode: 'server', fetch: liveFetch });
      const sseGot = { hello: 0, doing: [], presence: [], note: [], people: [] };
      const stopLive = src.watchLive({
        hello: () => ++sseGot.hello,
        doing: d => sseGot.doing.push(d),
        presence: p => sseGot.presence.push(p),
        note: n => sseGot.note.push(n),
        people: p => sseGot.people.push(p),
      });
      await new Promise(r => setTimeout(r, 40));

      const inv = await src.sendPerson({ action: 'invite', name: 'Collaborator', role: 'guest', id: 'collab-1' });
      ok(inv && inv.token && inv.person.id === 'collab-1', 'source-http sendPerson invite works');

      const ppl = await src.people();
      ok(Array.isArray(ppl) && ppl.some(p => p.id === 'collab-1'), 'source-http people() works');

      await src.sendDoing({ who: 'worker-2', id: 'f:src/engine.js', verb: 'test', what: 'unit pass' });
      const nw = await src.news();
      ok(Array.isArray(nw) && nw.some(d => d.who === 'worker-2' && d.verb === 'test'), 'source-http sendDoing() and news() work');

      await src.sendPresence({ view: { id: 'f:src/engine.js', cover: 0.7 }, point: { id: 'f:src/engine.js', x: 0.4, y: 0.6 } });
      srv.live.flushPresence(true);

      const n1 = await src.sendNote({ on: 'f:src/engine.js', text: 'Check @collab-1' });
      ok(n1.note && n1.mentions.includes('collab-1'), 'source-http sendNote() resolves @ mention');
      const nReply = await src.sendNote({ parent_id: n1.note.id, text: 'Threaded reply' });
      ok(nReply.note.thread_id === n1.note.id && nReply.note.parent_id === n1.note.id, 'source-http threaded reply works');

      const nList = await src.notes('f:src/engine.js');
      ok(nList.length === 2, 'source-http notes(id) returns thread');

      await src.resolveNote(n1.note.id);
      await src.reopenNote(n1.note.id);
      await src.deleteNote(nReply.note.id);
      const afterDel = await src.notes('f:src/engine.js');
      ok(afterDel.length === 1 && !afterDel[0].resolved_at, 'source-http resolveNote, reopenNote, deleteNote work');

      const pr = await src.propose('f:src/engine.js', '// proposed via source-http\n');
      const rv = await src.review(pr.id, 'reject', 'Needs bounds check');
      ok(pr.seq === 1 && rv.proposal.status === 'rejected', 'source-http propose() and review() work');

      await new Promise(r => setTimeout(r, 40));
      ok(sseGot.hello >= 1 && sseGot.doing.length >= 1 && sseGot.presence.length >= 1 && sseGot.note.length >= 1 && sseGot.people.length >= 1,
        `source-http watchLive received all event kinds: hello=${sseGot.hello} doing=${sseGot.doing.length} pres=${sseGot.presence.length} note=${sseGot.note.length} people=${sseGot.people.length}`);

      // Guest token via source-http cannot call sendDoing (403)
      const guestSrc = SourceHttp.create(srv.url, { mode: 'server', token: inv.token, fetch: liveFetch });
      let guestDenied = false;
      try { await guestSrc.sendDoing({ id: 'f:src/engine.js', verb: 'edit', what: 'nope' }); } catch (e) { guestDenied = e.status === 403; }
      ok(guestDenied, 'source-http with guest token gets 403 on sendDoing');
      const guestNote = await guestSrc.sendNote({ on: 'f:src/engine.js', text: 'Guest note works' });
      ok(guestNote && guestNote.note.by === 'collab-1', 'source-http with guest token can add notes');

      stopLive();
      await new Promise(r => setTimeout(r, 40));
      ok(srv.live.stats().sseClients === 0, 'watchLive cleanup closes SSE connection');
    } finally {
      await srv.close();
    }
  } finally {
    repo.cleanup();
  }
}

// =========================================================================
// SUMMARY REPORT WITH MEASURED NUMBERS
// =========================================================================
console.log([
  `atlas live: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`} (transport=${USE_TCP ? 'tcp' : 'duplex-http1'})`,
  `  virtual hour:  ${metrics.peopleCount} people + ${metrics.agentCount} agents over ${metrics.virtualHourSec}s -> ${metrics.bytesPerSecPerPerson.toFixed(1)} B/s/person, presence flush ${metrics.presenceFlushRateHz.toFixed(2)} Hz (<= 10 Hz)`,
  `  HTTP latency:  doing p50=${metrics.doingP50Ms.toFixed(2)} ms p95=${metrics.doingP95Ms.toFixed(2)} ms | presence p50=${metrics.presenceP50Ms.toFixed(2)} ms p95=${metrics.presenceP95Ms.toFixed(2)} ms`,
  `                 notes p50=${metrics.noteP50Ms.toFixed(2)} ms p95=${metrics.noteP95Ms.toFixed(2)} ms | GET p50=${metrics.getP50Ms.toFixed(2)} ms p95=${metrics.getP95Ms.toFixed(2)} ms`,
  `  note edits:    ${metrics.editsSurvived}/300 random edits tracked exactly`,
  `  worktrees x12: ${metrics.worktrees12PollWallMs.toFixed(1)} ms/poll -> ${metrics.worktrees12CpuPct.toFixed(2)}% of a core at 8s poll (< 1%)`,
  `  say.mjs CLI:   median ${metrics.sayNoServerP50Ms.toFixed(1)} ms, max ${metrics.sayNoServerMaxMs.toFixed(1)} ms (< 60 ms, exit 0 silent)`,
].join('\n'));

process.exit(failed ? 1 : 0);
