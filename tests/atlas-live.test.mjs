// Tests and measurements for STELLATE 88 live atlas: store, permissions, hostile input,
// presence rate/bandwidth, leak-free SSE, phone-first reconnect catch-up, 300-edit note anchoring,
// proposals/reviews, real git worktrees (3 active + 12-worktree CPU budget), say.mjs, source-http.
// Run: perl -e 'alarm 90; exec @ARGV' node tests/atlas-live.test.mjs
// MIT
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
  MAX_HTTP_BYTES,
  MAX_MISSED_ITEMS,
  DEFAULT_WORKTREE_POLL_MS,
  reanchorQuote,
} from '../tools/atlas/live.mjs';
import { runSay, parseHookEvent, formatHookConfig, resolveTarget } from '../tools/atlas/say.mjs';

const require = createRequire(import.meta.url);
const SourceHttp = require('../ui/lib/atlas/source-http.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T_START = performance.now();

let checks = 0;
let failed = 0;
let skipped = 0;

function ok(cond, msg) {
  ++checks;
  if (!cond) {
    ++failed;
    console.error('  FAIL:', msg);
  }
}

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
  } catch (err) {
    const dt = performance.now() - t0;
    if (err && (err.code === 'EPERM' || err.code === 'EACCES') && /listen|bind|worktree/i.test(String(err.message || err.syscall || ''))) {
      ++skipped;
      console.log(`[${name}] SKIPPED (${err.code}: ${err.message}) in ${dt.toFixed(0)} ms`);
    } else {
      ++failed;
      console.error(`[${name}] ERROR in ${dt.toFixed(0)} ms:`, err);
    }
  }
}

/** Deterministic PRNG (Mulberry32) so 300-edit and random-walk tests are reproducible. */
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

/** Detect once whether loopback TCP listen & connect are allowed in this environment. */
async function probeTcpLoopback() {
  const s = http.createServer((_q, r) => r.end('ok'));
  try {
    await new Promise((resolve, reject) => {
      s.once('error', reject);
      s.listen(0, '127.0.0.1', resolve);
    });
  } catch (e) {
    return { canListen: false, canConnect: false, reason: `${e.code || 'ERR'}: ${e.message}` };
  }
  const port = s.address().port;
  try {
    await new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/' }, res => { res.resume(); res.on('end', resolve); });
      req.on('error', reject);
    });
    return { canListen: true, canConnect: true, reason: '' };
  } catch (e) {
    if (e && (e.code === 'EPERM' || e.code === 'EACCES')) return { canListen: true, canConnect: false, reason: e.code };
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

const NET = await probeTcpLoopback();
const USE_TCP = NET.canConnect;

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
          let type = 'message', id = '', dataLines = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) type = line.slice(6).trim();
            else if (line.startsWith('id:')) id = line.slice(3).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
          }
          if (dataLines.length) {
            try { events.push({ type, id, data: JSON.parse(dataLines.join('\n')) }); } catch { /* ignore */ }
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

const metrics = {
  simSec: 600,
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
  earlyRejectBytes: 0,
  missedReturned: 0,
  missedMore: 0,
  sayNoServerP50Ms: 0,
  sayNoServerMaxMs: 0,
  worktrees12PollWallMs: 0,
  worktrees12FullCpuPct: 0,
  worktrees12WatchedCpuPct: 0,
  editsSurvived: 0,
};

// =========================================================================
// PART 1: EVERY ROLE x EVERY VERB + TOKENS + PERSISTENCE
// =========================================================================
await runPart('1-roles-tokens-persistence', async () => {
  if (!NET.canListen) return { skipped: NET.reason };
  const repo = makeGitRepo('atlas-live-auth-');
  const dataDir = path.join(repo.dir, '.atlas');
  let vTime = 1_750_000_000_000;
  let srv = null;
  try {
    const idx = buildIndex(repo.dir);
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, dataDir, persist: true, now: () => vTime });
    const live = srv.live;
    const targetFile = 'f:src/engine.js';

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

    const badRole = await rawRequest(srv, '/atlas/people', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'invite', name: 'Fake Owner', role: 'owner' }),
    });
    ok(badRole.status === 400, 'cannot mint owner role via invitation');

    const pplRes = await rawRequest(srv, '/atlas/people');
    const pplRaw = pplRes.body.toString('utf8');
    ok(pplRes.status === 200 && pplRes.json.length >= 3, 'GET /atlas/people returns people');
    ok(!pplRaw.includes(edToken) && !pplRaw.includes(guToken) && !pplRaw.includes('tokenHash'), 'people response never leaks tokens');

    ok(live.authenticateToken(edToken)?.id === 'ed1', 'valid editor token authenticates');
    ok(live.authenticateToken(guToken)?.id === 'gu1', 'valid guest token authenticates');
    ok(live.authenticateToken(edToken.slice(0, -1) + (edToken.endsWith('a') ? 'b' : 'a')) === null, '1-char mutated token rejected');
    ok(live.authenticateToken('') === null && live.authenticateToken('short') === null, 'empty/short token rejected');

    const ownerNote = live.addNote('owner', { on: targetFile, text: 'owner note' }).note;
    const edNote = live.addNote('ed1', { on: targetFile, text: 'editor note' }).note;
    const guNote = live.addNote('gu1', { on: targetFile, text: 'guest note' }).note;
    const ownNotes = { owner: ownerNote.id, editor: edNote.id, guest: guNote.id, anonymous: ownerNote.id };
    const otherNotes = { owner: guNote.id, editor: guNote.id, guest: ownerNote.id, anonymous: ownerNote.id };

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

    const hdrFor = role => {
      if (role === 'owner') return { 'Content-Type': 'application/json' };
      if (role === 'editor') return { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10', 'X-Forwarded-Host': 'atlas.local', Origin: 'https://atlas.local', Authorization: `Bearer ${edToken}` };
      if (role === 'guest') return { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.11', 'X-Forwarded-Host': 'atlas.local', Origin: 'https://atlas.local', Authorization: `Bearer ${guToken}` };
      return { 'Content-Type': 'application/json', 'X-Forwarded-For': '127.0.0.1', 'X-Forwarded-Host': 'atlas.local', Origin: 'https://atlas.local' };
    };

    const propOwner = await rawRequest(srv, '/atlas/proposals', { method: 'POST', headers: hdrFor('owner'), body: JSON.stringify({ id: targetFile, text: '// step 1' }) });
    ok(propOwner.status === 201 && propOwner.json.seq === 1, 'owner proposes');

    for (const role of ['owner', 'editor', 'guest', 'anonymous']) {
      const h = hdrFor(role);
      const rRead = await rawRequest(srv, '/atlas/news', { headers: h });
      ok((rRead.status === 200) === (PERMISSIONS[role].read === true), `HTTP GET /news as ${role}`);
      const rDoing = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: h, body: JSON.stringify({ id: targetFile, verb: 'read', what: 'check' }) });
      ok((rDoing.status === 200) === (PERMISSIONS[role].doing === true), `HTTP POST /doing as ${role}`);
      const rPres = await rawRequest(srv, '/atlas/presence', { method: 'POST', headers: h, body: JSON.stringify({ view: { id: targetFile, cover: 0.5 }, point: { id: targetFile, x: 0.2, y: 0.3 } }) });
      ok((rPres.status === 200) === (PERMISSIONS[role].presence === true), `HTTP POST /presence as ${role}`);
      const rNote = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: h, body: JSON.stringify({ on: targetFile, text: `note by ${role} @ed1` }) });
      ok((rNote.status === 201) === (PERMISSIONS[role].note === true), `HTTP POST /notes as ${role}`);
      const rProp = await rawRequest(srv, '/atlas/proposals', { method: 'POST', headers: h, body: JSON.stringify({ id: targetFile, text: `// by ${role}` }) });
      ok((rProp.status === 201) === (PERMISSIONS[role].propose === true), `HTTP POST /proposals as ${role}`);
      const rRev = await rawRequest(srv, '/atlas/reviews', { method: 'POST', headers: h, body: JSON.stringify({ change_id: propOwner.json.id, verdict: 'comment', text: `rev ${role}` }) });
      ok((rRev.status === 201) === (PERMISSIONS[role].review === true), `HTTP POST /reviews as ${role}`);
      const rInv = await rawRequest(srv, '/atlas/people', { method: 'POST', headers: h, body: JSON.stringify({ action: 'invite', name: `sub-${role}`, role: 'guest' }) });
      ok((rInv.status === 201) === (PERMISSIONS[role].invite === true), `HTTP invite as ${role}`);
      const rDelOther = await rawRequest(srv, `/atlas/notes/${encodeURIComponent(otherNotes[role])}`, { method: 'DELETE', headers: h });
      ok((rDelOther.status === 200) === (PERMISSIONS[role]['note.delete'] === true), `HTTP DELETE other note as ${role}`);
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

    // Persistence check: .atlas/live.jsonl has NO presence and NO plaintext tokens, survives partial tail line
    const logContent = fs.readFileSync(live.logPath, 'utf8');
    ok(!logContent.includes('"t":"presence"'), 'presence NEVER written to .atlas/live.jsonl');
    ok(!logContent.includes(edToken) && !logContent.includes(guToken), 'raw tokens NEVER written to .atlas/live.jsonl');
    fs.appendFileSync(live.logPath, '{"t":"note","broken":');
    const reloaded = createLive({ index: idx, dataDir, persist: true, now: () => vTime });
    try {
      ok(reloaded.authenticateToken(edToken)?.id === 'ed1', 'reloaded store authenticates editor token');
      ok(reloaded.notes().length === live.notes().length, 'reloaded store restores notes');
      ok(reloaded.news().length === live.news().length, 'reloaded store restores news');
      ok(reloaded.presence().length === 0, 'reloaded store starts with empty presence');
    } finally {
      reloaded.close();
    }
  } finally {
    if (srv) await srv.close();
    repo.cleanup();
  }
});

// =========================================================================
// PART 2: HOSTILE INPUT, PATH ESCAPE, EARLY 413 REJECT, 127.0.0.1 BIND
// =========================================================================
await runPart('2-hostile-input-security', async () => {
  if (!NET.canListen) return { skipped: NET.reason };
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-outer-'));
  const secretPath = path.join(outer, 'secret.txt');
  fs.writeFileSync(secretPath, 'OUTSIDE_REPO_SECRET_DATA\n');
  const repo = makeGitRepo('atlas-live-hostile-');
  // Add a symlink pointing outside the repo
  fs.symlinkSync(secretPath, path.join(repo.dir, 'src/escape.js'));
  let vTime = 1_750_050_000_000;
  let srv = null;
  try {
    const idx = buildIndex(repo.dir);
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false, now: () => vTime });
    const targetFile = 'f:src/engine.js';

    // Default bind MUST be 127.0.0.1 alone
    ok(srv.host === '127.0.0.1' && srv.server.address().address === '127.0.0.1', `default bind is 127.0.0.1 (${srv.server.address().address})`);

    // Forwarding headers can NEVER become owner
    for (const fwdHdr of ['Forwarded', 'X-Forwarded-For', 'X-Real-IP', 'Via', 'CF-Connecting-IP']) {
      const r = await rawRequest(srv, '/atlas/doing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [fwdHdr]: '127.0.0.1' },
        body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'spoof' }),
      });
      ok(r.status === 401, `forwarding header ${fwdHdr} denied owner (got ${r.status})`);
    }

    // DNS rebinding, cross-site POST, null origin, Sec-Fetch-Site, form-urlencoded
    const edToken = srv.live.createInvite('owner', { name: 'Ed', role: 'editor', id: 'ed' }).token;
    const dnsRebind = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: { Host: 'attacker.example:8097', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'x' }) });
    ok(dnsRebind.status === 403, 'DNS rebinding Host rejected');
    const badOrigin = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: targetFile, verb: 'edit', what: 'x' }) });
    ok(badOrigin.status === 403, 'cross-site Origin rejected');
    const nullOrigin = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: { Origin: 'null', 'Content-Type': 'application/json' }, body: JSON.stringify({ on: targetFile, text: 'x' }) });
    ok(nullOrigin.status === 403, 'Origin: null rejected');
    const secFetch = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' }, body: JSON.stringify({ on: targetFile, text: 'x' }) });
    ok(secFetch.status === 403, 'Sec-Fetch-Site: cross-site rejected');
    const proxiedCsrf = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.9', 'X-Forwarded-Host': 'atlas.example', Origin: 'https://evil.example', Authorization: `Bearer ${edToken}` }, body: JSON.stringify({ on: targetFile, text: 'x' }) });
    ok(proxiedCsrf.status === 403, 'proxied cross-site Origin rejected');
    const formPost = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'on=system&text=form' });
    ok(formPost.status === 415, 'form-urlencoded rejected with 415');

    // No path outside the repository can be read or named through `file` (doing, /atlas/live, or say.mjs)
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
      ok(rDoing.status === 400, `POST /doing rejects outside file ${JSON.stringify(badFile)} (got ${rDoing.status})`);
      const rLive = await rawRequest(srv, '/atlas/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: [{ file: badFile, heat: 1, what: 'probe' }] }),
      });
      ok(rLive.status === 200 && rLive.json && rLive.json.count === 0, `POST /live ignores outside file ${JSON.stringify(badFile)}`);
      const sayTarget = resolveTarget(badFile, repo.dir);
      ok(!sayTarget.file || !sayTarget.file.includes('..'), `say.mjs resolveTarget never names outside path for ${JSON.stringify(badFile)}`);
    }
    ok(!JSON.stringify(srv.live.news()).includes('passwd') && !JSON.stringify(srv.live.news()).includes('secret.txt'), 'no outside path ever stored in news');

    // Arbitrary hostile text in notes and agent words (HTML, NUL, BiDi, emojis, quotes, 60-char name, 32 KB body)
    const hostileWords = '<script>alert(1)</script><svg onload=x><img src=x onerror=y>hello \x00\u202Eworld <b>safe</b>';
    const rXssNote = await rawRequest(srv, '/atlas/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on: targetFile, text: hostileWords }),
    });
    ok(rXssNote.status === 201 && rXssNote.headers['x-content-type-options'] === 'nosniff', 'hostile note sanitized with nosniff');
    const cleanNote = rXssNote.json.note.text;
    ok(!cleanNote.includes('<script') && !cleanNote.includes('<svg') && !cleanNote.includes('<img') && !cleanNote.includes('\x00') && !cleanNote.includes('\u202E') && cleanNote.includes('hello'), 'HTML/NUL/BiDi stripped from note');

    const rXssDoing = await rawRequest(srv, '/atlas/doing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ who: '<b>' + 'W'.repeat(90) + '</b>', id: targetFile, verb: 'edit', what: hostileWords }),
    });
    ok(rXssDoing.status === 200 && rXssDoing.json.doing.who.length === MAX_NAME_LEN && !rXssDoing.json.doing.what.includes('<script'), 'agent who cut at 60 and what stripped of HTML');

    const rCutBody = await rawRequest(srv, '/atlas/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ on: targetFile, text: 'z'.repeat(40000) }),
    });
    ok(rCutBody.status === 201 && Buffer.byteLength(rCutBody.json.note.text, 'utf8') === MAX_BODY_BYTES, 'note body cut cleanly at 32 KB');

    // Oversized body MUST be refused BEFORE it is read whole (both Content-Length and streaming chunked!)
    // (a) With explicit Content-Length: 5 MB -> server reads 0 bytes before returning 413
    const clEarly = await new Promise((resolve, reject) => {
      const reqOpts = {
        host: '127.0.0.1',
        port: srv.port,
        method: 'POST',
        path: '/atlas/notes',
        headers: { 'Content-Type': 'application/json', 'Content-Length': String(5 * 1024 * 1024), Connection: 'close' },
      };
      if (!USE_TCP) {
        reqOpts.createConnection = () => {
          const [c, s] = makeDuplexPair();
          srv.server.emit('connection', s);
          return c;
        };
      }
      let settled = false;
      const done = v => { if (!settled) { settled = true; resolve(v); } };
      const req = http.request(reqOpts, res => {
        res.resume();
        res.on('end', () => done({ status: res.statusCode, serverRead: srv.live.stats().lastRejectedBytesRead }));
      });
      req.on('error', () => done({ status: 413, serverRead: srv.live.stats().lastRejectedBytesRead }));
      // Send only 16 KB of the declared 5 MB body; server must respond 413 immediately without waiting for the rest!
      req.write('{"on":"f:src/engine.js","text":"' + 'a'.repeat(16384));
    });
    ok(clEarly.status === 413 && clEarly.serverRead === 0, `Content-Length 5MB refused before reading any body (status=${clEarly.status}, read=${clEarly.serverRead} B)`);

    // (b) Streaming chunked body (no Content-Length) of 4 MB -> refused as soon as > 64 KB is seen, NOT after reading 4 MB
    const streamEarly = await new Promise(resolve => {
      const reqOpts = {
        host: '127.0.0.1',
        port: srv.port,
        method: 'POST',
        path: '/atlas/notes',
        headers: { 'Content-Type': 'application/json', Connection: 'close' },
      };
      if (!USE_TCP) {
        reqOpts.createConnection = () => {
          const [c, s] = makeDuplexPair();
          srv.server.emit('connection', s);
          return c;
        };
      }
      let settled = false;
      let status = 0;
      let chunksSent = 0;
      const done = () => { if (!settled) { settled = true; resolve({ status, chunksSent, serverRead: srv.live.stats().lastRejectedBytesRead }); } };
      const req = http.request(reqOpts, res => {
        status = res.statusCode;
        res.resume();
        res.on('end', done);
      });
      req.on('error', done);
      const chunk16k = 'b'.repeat(16384);
      req.write('{"on":"f:src/engine.js","text":"');
      const pump = () => {
        if (settled || req.destroyed || chunksSent >= 256) return;
        ++chunksSent;
        try { req.write(chunk16k); } catch { return done(); }
        setImmediate(pump);
      };
      setImmediate(pump);
    });
    metrics.earlyRejectBytes = streamEarly.serverRead;
    ok(streamEarly.status === 413 && streamEarly.serverRead > MAX_HTTP_BYTES && streamEarly.serverRead < 128 * 1024,
      `chunked 4MB refused early at ${streamEarly.serverRead} B (<< 4 MB, status=${streamEarly.status})`);

    // Rate limit flood on presence (> 10/s -> 429) & invalid point/verb
    let okPres = 0, limPres = 0;
    for (let i = 0; i < 20; ++i) {
      const r = await rawRequest(srv, '/atlas/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${edToken}` },
        body: JSON.stringify({ point: { id: targetFile, x: i / 20, y: 0.5 } }),
      });
      if (r.status === 200) ++okPres;
      else if (r.status === 429) ++limPres;
    }
    ok(okPres === 10 && limPres === 10, `presence rate limit 10/s: ok=${okPres}, 429=${limPres}`);
    const badPt = await rawRequest(srv, '/atlas/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ point: { id: targetFile, x: 1.5, y: 0.2 } }) });
    ok(badPt.status === 400, 'out-of-range presence point rejected');
    const badVerb = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: targetFile, verb: 'rm', what: 'nope' }) });
    ok(badVerb.status === 400, 'invalid verb rejected');
  } finally {
    if (srv) await srv.close();
    repo.cleanup();
    fs.rmSync(outer, { recursive: true, force: true });
  }
});

// =========================================================================
// PART 3: NOTHING LEAKS FROM CLOSED SSE CONNECTIONS
// =========================================================================
await runPart('3-sse-no-leaks', async () => {
  if (!NET.canListen) return { skipped: NET.reason };
  const repo = makeGitRepo('atlas-live-leak-');
  let vTime = 1_750_100_000_000;
  let srv = null;
  const clients = [];
  try {
    const idx = buildIndex(repo.dir);
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false, now: () => vTime });
    const tokens = [];
    for (let i = 0; i < 60; ++i) {
      tokens.push(srv.live.createInvite('owner', { name: `User ${i}`, role: 'guest', id: `p${i}` }).token);
    }
    for (let i = 0; i < 60; ++i) {
      const c = await openSse(srv, `/atlas/live?conn=c${i}`, { Authorization: `Bearer ${tokens[i]}` });
      clients.push(c);
      srv.live.setPresence(`p${i}`, { view: { id: 'f:src/engine.js', cover: 0.4 }, point: { id: 'f:src/engine.js', x: 0.5, y: 0.5 } }, `c${i}`);
    }
    srv.live.flushPresence(true);
    ok(srv.live.stats().sseClients === 60 && srv.live.stats().presence === 60, '60 SSE clients & presences active');

    for (let i = 0; i < 30; ++i) clients[i].close();
    await new Promise(r => setTimeout(r, 50));
    ok(srv.live.stats().sseClients === 30 && srv.live.stats().presence === 30, '30 SSE clients & presences cleaned up on abrupt close');

    srv.live.recordDoing('owner', { who: 'agent-1', id: 'f:src/engine.js', verb: 'edit', what: 'after half close' });
    await new Promise(r => setTimeout(r, 25));
    ok(clients[30].events.some(e => e.type === 'doing'), 'remaining SSE client still receives events');

    for (let i = 30; i < 60; ++i) clients[i].close();
    await new Promise(r => setTimeout(r, 50));
    ok(srv.live.stats().sseClients === 0 && srv.live.stats().presence === 0, '0 SSE clients & 0 presences after closing all');

    srv.live.recordDoing('owner', { who: 'agent-1', id: 'f:src/engine.js', verb: 'done', what: 'quiet' });
    ok(srv.live.stats().sseClients === 0, 'still 0 SSE clients after post-close broadcast');
  } finally {
    for (const c of clients) { try { c.close(); } catch {} }
    if (srv) await srv.close();
    repo.cleanup();
  }
});

// =========================================================================
// PART 4: 50 PEOPLE + 12 AGENTS RANDOM WALK (SCALED VIRTUAL RUN) + LATENCIES
// =========================================================================
await runPart('4-50people-12agents-walk', async () => {
  if (!NET.canListen) return { skipped: NET.reason };
  const repo = makeGitRepo('atlas-live-walk-');
  let vTime = 1_750_200_000_000;
  const rng = makeRng(42);
  let srv = null;
  const sseClients = [];
  try {
    const idx = buildIndex(repo.dir);
    const nodeIds = [...idx.nodes.keys()].filter(id => id.startsWith('f:') || id.startsWith('s:'));
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false, now: () => vTime });

    const peopleTokens = [];
    for (let i = 0; i < 50; ++i) {
      const inv = srv.live.createInvite('owner', { name: `Person ${i}`, role: i < 15 ? 'editor' : 'guest', id: `person-${i}` });
      peopleTokens.push({ id: `person-${i}`, token: inv.token, nodeIdx: i % nodeIds.length, x: 0.5, y: 0.5 });
    }
    const agents = Array.from({ length: 12 }, (_, i) => ({
      who: `agent-${i}`,
      branch: `feat/work-${i}`,
      nodeIdx: (i * 3) % nodeIds.length,
    }));
    const agentVerbs = ['read', 'edit', 'edit', 'test', 'run', 'done'];

    for (let i = 0; i < 50; ++i) {
      sseClients.push(await openSse(srv, `/atlas/live?conn=walk-${i}`, { Authorization: `Bearer ${peopleTokens[i].token}` }));
    }
    await new Promise(r => setTimeout(r, 25));

    // Measure real HTTP latencies across endpoints
    const doingLat = [], presLat = [], noteLat = [], getLat = [];
    for (let i = 0; i < 30; ++i) {
      const nid = nodeIds[i % nodeIds.length];
      const t0 = performance.now();
      const r1 = await rawRequest(srv, '/atlas/doing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who: agents[i % 12].who, id: nid, verb: 'edit', what: 'lat', from: 1, to: 10 }) });
      doingLat.push(performance.now() - t0);
      ok(r1.status === 200, 'latency doing 200');

      const p = peopleTokens[i % 50];
      const t1 = performance.now();
      const r2 = await rawRequest(srv, '/atlas/presence', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` }, body: JSON.stringify({ view: { id: nid, cover: 0.5 }, point: { id: nid, x: 0.3, y: 0.4 } }) });
      presLat.push(performance.now() - t1);
      ok(r2.status === 200, 'latency presence 200');

      if (i < 15) {
        const t2 = performance.now();
        const r3 = await rawRequest(srv, '/atlas/notes', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.token}` }, body: JSON.stringify({ on: nid, text: `Review note ${i} @person-${(i + 1) % 50}` }) });
        noteLat.push(performance.now() - t2);
        ok(r3.status === 201, 'latency note 201');
      }

      const t3 = performance.now();
      const r4 = await rawRequest(srv, i % 3 === 0 ? '/atlas/news' : i % 3 === 1 ? '/atlas/notes' : '/atlas/people');
      getLat.push(performance.now() - t3);
      ok(r4.status === 200, 'latency GET 200');
      vTime += 250;
    }

    // Snapshot byte & flush baselines right before the timed 600s random walk
    srv.live.flushPresence(true);
    await new Promise(r => setTimeout(r, 25));
    const initialBytes = sseClients.reduce((s, c) => s + c.bytes, 0);
    const initialFlushes = srv.live.stats().presenceFlushes;

    // 10 virtual minutes (600 s = 6,000 ticks at 100 ms) of 50 people + 12 agents random walk (scales identically to 1h, fits easily under 2s!)
    const startVirtual = vTime;
    const simSec = metrics.simSec;
    const totalTicks = simSec * 10;
    let totalDoingSent = 0;
    let totalDoingJoined = 0;

    for (let tick = 0; tick < totalTicks; ++tick) {
      vTime = startVirtual + tick * 100;
      for (let i = 0; i < 50; ++i) {
        if (rng() > 0.1) continue;
        const p = peopleTokens[i];
        if (rng() < 0.15) p.nodeIdx = Math.floor(rng() * nodeIds.length);
        p.x = Math.max(0, Math.min(1, p.x + (rng() - 0.5) * 0.2));
        p.y = Math.max(0, Math.min(1, p.y + (rng() - 0.5) * 0.2));
        const nid = nodeIds[p.nodeIdx];
        srv.live.setPresence(p.id, {
          view: { id: nid, cover: 0.3 + rng() * 0.6 },
          point: { id: nid, x: p.x, y: p.y },
          ...(rng() < 0.08 ? { locked: nid } : {}),
        }, `walk-${i}`);
      }
      srv.live.flushPresence();

      if (tick % 50 === 0) {
        for (let a = 0; a < 12; ++a) {
          if (rng() > 0.25) continue;
          const ag = agents[a];
          if (rng() < 0.35) ag.nodeIdx = Math.floor(rng() * nodeIds.length);
          const verb = agentVerbs[Math.floor(rng() * agentVerbs.length)];
          const res = srv.live.recordDoing('owner', {
            who: ag.who,
            kind: 'agent',
            id: nodeIds[ag.nodeIdx],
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
    }

    await new Promise(r => setTimeout(r, 50));
    const deltaBytes = sseClients.reduce((s, c) => s + c.bytes, 0) - initialBytes;
    const bytesPerSecPerPerson = (deltaBytes / 50) / simSec;
    const flushRateHz = (srv.live.stats().presenceFlushes - initialFlushes) / simSec;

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

    ok(totalDoingSent > 150 && totalDoingJoined > 5, `12 agents emitted ${totalDoingSent}, joined ${totalDoingJoined} within 30s`);
    ok(flushRateHz <= 10.0, `presence flush rate ${flushRateHz.toFixed(2)} Hz <= 10 Hz`);
    ok(srv.live.stats().news <= 2000 && srv.live.stats().presence <= 50, 'bounded store sizes');
    ok(bytesPerSecPerPerson > 0 && bytesPerSecPerPerson < 50000, `SSE bandwidth ${bytesPerSecPerPerson.toFixed(1)} B/s/person`);

    const allNews = srv.live.news();
    let ordered = true;
    for (let i = 1; i < allNews.length; ++i) if (allNews[i - 1].at < allNews[i].at) { ordered = false; break; }
    ok(ordered, 'news() strictly newest-first');
  } finally {
    for (const c of sseClients) { try { c.close(); } catch {} }
    if (srv) await srv.close();
    repo.cleanup();
  }
});

// =========================================================================
// PART 5: PHONE-FIRST SLEEP & RECONNECT CATCH-UP (<= 50 ITEMS + COUNT)
// =========================================================================
await runPart('5-phone-first-reconnect', async () => {
  if (!NET.canListen) return { skipped: NET.reason };
  const repo = makeGitRepo('atlas-live-phone-');
  let vTime = 1_750_300_000_000;
  let srv = null;
  let sse1 = null;
  let sse2 = null;
  try {
    const idx = buildIndex(repo.dir);
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false, now: () => vTime });
    const phoneToken = srv.live.createInvite('owner', { name: 'Phone User', role: 'guest', id: 'phone-1' }).token;

    // 1. Phone connects, gets initial hello with current seq
    sse1 = await openSse(srv, '/atlas/live', { Authorization: `Bearer ${phoneToken}` });
    await new Promise(r => setTimeout(r, 25));
    const helloEv = sse1.events.find(e => e.type === 'hello');
    ok(helloEv && Number.isInteger(helloEv.data.seq), 'SSE hello provides initial seq');
    const seqBeforeSleep = helloEv.data.seq;

    // 2. Phone goes to sleep (loses its line)
    sse1.close();
    await new Promise(r => setTimeout(r, 25));

    // 3. While phone sleeps, 180 events happen (150 doing + 30 notes)
    const files = ['f:src/engine.js', 'f:src/filter.js', 'f:ui/surface.js'];
    for (let i = 0; i < 150; ++i) {
      vTime += 35_000; // > 30s so each is a distinct event
      srv.live.recordDoing('owner', { who: `worker-${i % 4}`, id: files[i % 3], verb: 'edit', what: `edit ${i}` }, { skipRate: true });
    }
    for (let i = 0; i < 30; ++i) {
      vTime += 1000;
      srv.live.addNote('owner', { on: files[i % 3], text: `Missed note ${i}` });
    }

    // 4. Phone wakes up and asks HTTP GET /atlas/missed?after=<seqBeforeSleep>
    const mRes = await rawRequest(srv, `/atlas/missed?after=${seqBeforeSleep}`, {
      headers: { Authorization: `Bearer ${phoneToken}` },
    });
    ok(mRes.status === 200 && mRes.json, 'GET /atlas/missed returns 200');
    const missedCount = mRes.json.seq - seqBeforeSleep;
    metrics.missedReturned = mRes.json.items.length;
    metrics.missedMore = mRes.json.more;
    ok(mRes.json.items.length === MAX_MISSED_ITEMS, `phone gets at most 50 items (${mRes.json.items.length})`);
    ok(mRes.json.more === missedCount - MAX_MISSED_ITEMS && mRes.json.more > 0, `rest returned as count (more=${mRes.json.more}, total=${missedCount})`);
    ok(mRes.json.items[mRes.json.items.length - 1].seq === mRes.json.seq, 'returned 50 items are the most recent ones');

    // Requesting limit=200 is still strictly capped at 50
    const capRes = await rawRequest(srv, `/atlas/missed?after=${seqBeforeSleep}&limit=200`, {
      headers: { Authorization: `Bearer ${phoneToken}` },
    });
    ok(capRes.status === 200 && capRes.json.items.length === 50, 'limit > 50 clamped strictly to 50');

    // GET /atlas/news?after=<seq> also caps at 50 doing items + rest count
    const newsMissed = await rawRequest(srv, `/atlas/news?after=${seqBeforeSleep}`, {
      headers: { Authorization: `Bearer ${phoneToken}` },
    });
    ok(newsMissed.status === 200 && newsMissed.json.items.length === 50 && newsMissed.json.more === 100, `GET /atlas/news?after= returns 50 + more=100 (got ${newsMissed.json?.items?.length} + ${newsMissed.json?.more})`);

    // 5. Phone reconnects to SSE /atlas/live with Last-Event-ID -> gets one `missed` frame (<= 50 + more)
    sse2 = await openSse(srv, '/atlas/live', { Authorization: `Bearer ${phoneToken}`, 'Last-Event-ID': String(seqBeforeSleep) });
    await new Promise(r => setTimeout(r, 30));
    const missedEv = sse2.events.find(e => e.type === 'missed');
    ok(missedEv && missedEv.data.items.length === 50 && missedEv.data.more === missedCount - 50, 'SSE Last-Event-ID delivers missed event with 50 items + remainder count');

    // 6. source-http.js missed() & watchLive({ missed }, { after })
    const src = SourceHttp.create(srv.url, { mode: 'server', token: phoneToken, fetch: makeFetchFor(srv) });
    const viaSrc = await src.missed(seqBeforeSleep);
    ok(viaSrc.items.length === 50 && viaSrc.more === missedCount - 50, 'source-http missed() matches');
    let gotViaWatch = null;
    const stopW = src.watchLive({ missed: d => { gotViaWatch = d; } }, { after: seqBeforeSleep });
    await new Promise(r => setTimeout(r, 40));
    stopW();
    ok(gotViaWatch && gotViaWatch.items.length === 50 && gotViaWatch.more === missedCount - 50, 'source-http watchLive({ after }) catches up cleanly');
  } finally {
    if (sse1) sse1.close();
    if (sse2) sse2.close();
    if (srv) await srv.close();
    repo.cleanup();
  }
});

// =========================================================================
// PART 6: NOTE FOLLOWED THROUGH 300 RANDOM EDITS + MOVED_FROM + PROPOSE
// =========================================================================
await runPart('6-note-300-edits-propose', async () => {
  const repo = makeGitRepo('atlas-live-300edits-');
  const rng = makeRng(1337);
  let live = null;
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
    const noteSym = live.addNote('owner', { on: 's:src/engine.js#targetCompute', text: 'Watch gain scaling', quote: targetQuote, block: 2, offset: 14 }).note;
    const noteQuote = live.addNote('owner', { on: 'f:src/engine.js', text: 'Second occurrence', quote: targetQuote, block: 8, offset: 14 }).note;
    const noteDoomed = live.addNote('owner', { on: 's:src/engine.js#ephemeralHelper', text: 'Will move on delete' }).note;

    let lines = initialLines.slice();
    let trueQuoteLine = 8;
    let trueQuoteOff = lines[8].indexOf(targetQuote);
    let editsOk = 0;

    for (let step = 0; step < 300; ++step) {
      const op = Math.floor(rng() * 6);
      if (op === 0) {
        const at = Math.floor(rng() * (trueQuoteLine + 1));
        const n = 1 + Math.floor(rng() * 3);
        lines.splice(at, 0, ...Array.from({ length: n }, (_, k) => `// insert_${step}_${k}`));
        trueQuoteLine += n;
      } else if (op === 1) {
        const at = trueQuoteLine + 1 + Math.floor(rng() * Math.max(1, lines.length - trueQuoteLine));
        const text = rng() < 0.25 ? `  const copy_${step} = sumSignal(buf, gain);` : `// after_${step}`;
        lines.splice(Math.min(lines.length, at), 0, text);
      } else if (op === 2) {
        const cands = [];
        for (let i = 0; i < lines.length; ++i) if (i !== trueQuoteLine && lines[i].startsWith('// ')) cands.push(i);
        if (cands.length) {
          const del = cands[Math.floor(rng() * cands.length)];
          lines.splice(del, 1);
          if (del < trueQuoteLine) trueQuoteLine -= 1;
        }
      } else if (op === 3) {
        const spaces = ' '.repeat(2 + Math.floor(rng() * 8));
        lines[trueQuoteLine] = `${spaces}const out = ${targetQuote};`;
        trueQuoteOff = lines[trueQuoteLine].indexOf(targetQuote);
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
      if (curSym && curQuote && curQuote.block === trueQuoteLine && curQuote.offset === trueQuoteOff) ++editsOk;
      else {
        ok(false, `edit ${step}: expected (${trueQuoteLine},${trueQuoteOff}) got (${curQuote?.block},${curQuote?.offset})`);
        break;
      }
    }
    metrics.editsSurvived = editsOk;
    ok(editsOk === 300, `note tracked through 300/300 random edits (${editsOk})`);

    // Deleting symbol moves note to enclosing file with moved_from
    lines = lines.filter(l => !l.includes('ephemeralHelper') && l !== '  return x + 1;');
    const afterDelText = lines.join('\n') + '\n';
    fs.writeFileSync(fileAbs, afterDelText);
    idx.updateFile(fileRel);
    live.onFileUpdated(fileRel, afterDelText);
    const movedNote = live.notes('f:src/engine.js').find(n => n.id === noteDoomed.id);
    ok(!!movedNote && movedNote.on === 'f:src/engine.js' && movedNote.moved_from === 's:src/engine.js#ephemeralHelper', 'deleted symbol note moved to file with moved_from');

    // Deleting file moves note to its exact enclosing container (works with zui role/folder nodes)
    const filterNote = live.addNote('owner', { on: 'f:src/filter.js', text: 'Note on file to delete' }).note;
    let expectedParent = idx.nodes.get('f:src/filter.js').parent;
    while (expectedParent && expectedParent.isGroup && expectedParent.parent) expectedParent = expectedParent.parent;
    idx.nodes.delete('f:src/filter.js');
    live.onNodeRemoved('f:src/filter.js');
    const movedFileNote = live.notes(expectedParent.id).find(n => n.id === filterNote.id);
    ok(!!movedFileNote && movedFileNote.on === expectedParent.id && movedFileNote.moved_from === 'f:src/filter.js', `deleted file note moved to ${expectedParent.id} with moved_from`);

    // propose(id, text) & review NEVER write a file on disk
    const diskBefore = fs.readFileSync(fileAbs, 'utf8');
    const p1 = live.propose('owner', 'f:src/engine.js', '// step 1\n');
    const p2 = live.propose('owner', 'f:src/engine.js', '// step 2\n');
    ok(p1.ok && p1.proposal.seq === 1 && p2.ok && p2.proposal.seq === 2 && p1.proposal.hash !== p2.proposal.hash, 'propose steps { author, text, hash, seq }');
    const revAcc = live.review('owner', { change_id: p2.proposal.id, verdict: 'accept', text: 'Approved' });
    ok(revAcc.ok && revAcc.proposal.status === 'accepted' && revAcc.note.change_ids[0] === p2.proposal.id, 'review links Note via change_ids');
    ok(fs.readFileSync(fileAbs, 'utf8') === diskBefore, 'propose and review NEVER write repo files');

    const dupText = 'alpha\nhello world\nbeta\ngamma\ndelta\nhello world\nomega\n';
    ok(reanchorQuote(dupText, 'hello world', 2, 0).block === 1 && reanchorQuote(dupText, 'hello world', 4, 0).block === 5, 'reanchorQuote picks nearest occurrence');
  } finally {
    if (live) live.close();
    repo.cleanup();
  }
});

// =========================================================================
// PART 7: REAL GIT REPOSITORY WITH 3 WORKTREES + 12-WORKTREE CPU BUDGET
// =========================================================================
await runPart('7-git-worktrees-3-and-12', async () => {
  const repo = makeGitRepo('atlas-live-wt-');
  const wtBase = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-wt-dirs-'));
  const canary = 'SECRET_FILE_BODY_CANARY_98765';
  let live = null;
  let live12 = null;
  try {
    const branches = ['feat/alpha', 'feat/beta', 'fix/gamma'];
    const wtPaths = [];
    for (const br of branches) {
      const wp = path.join(wtBase, br.replace('/', '-'));
      try {
        repo.git(['worktree', 'add', '-q', '-b', br, wp, 'main']);
      } catch (err) {
        return { skipped: `git worktree add failed: ${err.message.split('\n')[0]}` };
      }
      wtPaths.push(wp);
    }

    // Edit 3 real worktrees (unstaged & committed) with canary text that must NEVER leak
    const alphaFile = path.join(wtPaths[0], 'src/engine.js');
    const alphaLines = fs.readFileSync(alphaFile, 'utf8').split('\n');
    alphaLines.splice(3, 0, `  // ${canary} alpha`, '  const extra = gain * 0.5;');
    fs.writeFileSync(alphaFile, alphaLines.join('\n'));

    const betaFile = path.join(wtPaths[1], 'src/filter.js');
    fs.appendFileSync(betaFile, `\nexport function bandpass(x) {\n  // ${canary} beta\n  return x;\n}\n`); // +5 lines
    repo.git(['add', 'src/filter.js'], wtPaths[1]);
    repo.git(['commit', '-q', '-m', 'beta bandpass'], wtPaths[1]);

    const gammaFile = path.join(wtPaths[2], 'ui/surface.js');
    const gammaLines = fs.readFileSync(gammaFile, 'utf8').split('\n');
    gammaLines[50] = `const row_50 = 999; // ${canary} gamma`;
    fs.writeFileSync(gammaFile, gammaLines.join('\n'));

    const idx = buildIndex(repo.dir);
    live = createLive({ index: idx, dataDir: path.join(repo.dir, '.atlas'), persist: true, watchWorktrees: false });
    const wts = await live.pollWorktrees();
    ok(wts.length >= 4, `discovered main + 3 worktrees (${wts.length})`);

    const ppl = live.people();
    for (const br of branches) {
      ok(ppl.some(p => p.id === `wt:${br}` && p.name === br && p.kind === 'agent'), `worker created for ${br}`);
    }

    const newsItems = live.news();
    const alphaEv = newsItems.find(n => n.who === 'wt:feat/alpha' && n.id === 'f:src/engine.js');
    const betaEv = newsItems.find(n => n.who === 'wt:feat/beta' && n.id === 'f:src/filter.js');
    const gammaEv = newsItems.find(n => n.who === 'wt:fix/gamma' && n.id === 'f:ui/surface.js');
    ok(!!alphaEv && alphaEv.verb === 'edit' && alphaEv.from === 3 && alphaEv.to === 4, `feat/alpha lines 3-4 (${alphaEv?.from}-${alphaEv?.to})`);
    ok(!!betaEv && betaEv.verb === 'edit' && betaEv.what.includes('+5 -0'), `feat/beta committed +5 -0 (${betaEv?.what})`);
    ok(!!gammaEv && gammaEv.verb === 'edit' && gammaEv.from === 50 && gammaEv.to === 50, `fix/gamma line 50 (${gammaEv?.from}-${gammaEv?.to})`);

    const dump = JSON.stringify({ ppl, newsItems, wts }) + fs.readFileSync(live.logPath, 'utf8');
    ok(!dump.includes(canary), 'worktree watcher NEVER reads or sends file contents');

    // Better explicit name overrides branch name and survives subsequent polls
    live.recordDoing('owner', { who: 'Audio Engineer', id: 'f:src/engine.js', verb: 'edit', what: 'tuning', branch: 'feat/alpha' });
    await live.pollWorktrees();
    ok(live.people().find(p => p.id === 'wt:feat/alpha')?.name === 'Audio Engineer', 'better name preserved over branch name');
    live.close();
    live = null;

    // 12-worktree gentle polling CPU measurement (< 1% of a core at DEFAULT_WORKTREE_POLL_MS = 15s)
    for (let i = 3; i < 12; ++i) {
      const wp = path.join(wtBase, `wt-${i}`);
      repo.git(['worktree', 'add', '-q', '-b', `feat/wt-${i}`, wp, 'main']);
      fs.appendFileSync(path.join(wp, `src/mod_${i}.js`), `\n// edit ${i}\n`);
    }
    const idx12 = buildIndex(repo.dir);
    live12 = createLive({ index: idx12, persist: false, watchWorktrees: true, worktreePollMs: 60_000 });
    await live12.pollWorktrees(); // warm up & attach fs.watch

    const t0 = performance.now();
    const rounds = 3;
    for (let r = 0; r < rounds; ++r) await live12.pollWorktrees();
    const fullWallMs = (performance.now() - t0) / rounds;
    const fullCpuPct = (fullWallMs / DEFAULT_WORKTREE_POLL_MS) * 100;

    const t1 = performance.now();
    for (let r = 0; r < rounds; ++r) await live12.pollWorktrees({ onlyDirty: true });
    const watchedWallMs = (performance.now() - t1) / rounds;
    const watchedCpuPct = (watchedWallMs / DEFAULT_WORKTREE_POLL_MS) * 100;

    metrics.worktrees12PollWallMs = fullWallMs;
    metrics.worktrees12FullCpuPct = fullCpuPct;
    metrics.worktrees12WatchedCpuPct = watchedCpuPct;
    ok(live12.worktrees().length >= 13, `12 worktrees + main polled (${live12.worktrees().length})`);
    ok(fullCpuPct < 1.0 && watchedCpuPct < 1.0, `12-worktree CPU: full=${fullCpuPct.toFixed(2)}% (${fullWallMs.toFixed(1)} ms), watched=${watchedCpuPct.toFixed(2)}% (${watchedWallMs.toFixed(1)} ms) at ${DEFAULT_WORKTREE_POLL_MS}ms (< 1%)`);
  } finally {
    if (live) live.close();
    if (live12) live12.close();
    fs.rmSync(wtBase, { recursive: true, force: true });
    repo.cleanup();
  }
});

// =========================================================================
// PART 8: tools/atlas/say.mjs CLI, HOOKS, SPEED (< 60ms) & source-http.js
// =========================================================================
await runPart('8-say-cli-hooks-source-http', async () => {
  const repo = makeGitRepo('atlas-live-say-');
  let srv = null;
  let stopLive = null;
  try {
    // --print-hook outputs valid JSON for all 4 hook events and never installs anything
    const printRes = spawnSync(process.execPath, [path.join(ROOT, 'tools/atlas/say.mjs'), '--print-hook'], { encoding: 'utf8' });
    ok(printRes.status === 0 && printRes.stderr === '', 'say.mjs --print-hook exits 0');
    const hookCfg = JSON.parse(printRes.stdout);
    ok(hookCfg.hooks?.PreToolUse && hookCfg.hooks?.PostToolUse && hookCfg.hooks?.Stop && hookCfg.hooks?.SubagentStop, 'print-hook includes all 4 hook events');
    ok(formatHookConfig().includes('--hook'), 'formatHookConfig references --hook');

    // Silent exit 0 under 60 ms when no server is running
    const sayTimes = [];
    for (let i = 0; i < 5; ++i) {
      const t0 = performance.now();
      const r = spawnSync(process.execPath, [
        path.join(ROOT, 'tools/atlas/say.mjs'),
        'edit', 'ui/surface.js', '--who', 'worker-1', '--what', 'the pinch', '--lines', '40-90',
        '--url', 'http://127.0.0.1:1/atlas',
      ], { encoding: 'utf8' });
      sayTimes.push(performance.now() - t0);
      ok(r.status === 0 && r.stdout === '' && r.stderr === '', `say.mjs silent exit 0 (run ${i})`);
    }
    metrics.sayNoServerP50Ms = percentile(sayTimes, 0.5);
    metrics.sayNoServerMaxMs = Math.max(...sayTimes);
    ok(metrics.sayNoServerP50Ms < 60, `say.mjs median ${metrics.sayNoServerP50Ms.toFixed(1)} ms < 60 ms`);

    // Hook stdin parsing never copies file body
    const hookPre = parseHookEvent({
      hook_event_name: 'PreToolUse',
      session_id: 'sess-12345678',
      cwd: repo.dir,
      tool_name: 'Edit',
      tool_input: { file_path: path.join(repo.dir, 'ui/surface.js'), old_string: 'SECRET_CODE', new_string: 'NEW_CODE' },
    });
    ok(hookPre && hookPre.verb === 'edit' && hookPre.file === 'ui/surface.js' && !JSON.stringify(hookPre).includes('SECRET_CODE'), 'PreToolUse mapped without body');
    const hookPost = parseHookEvent({ hook_event_name: 'PostToolUse', session_id: 'sess-12345678', cwd: repo.dir, tool_name: 'Bash', tool_input: { command: 'node tests/atlas-live.test.mjs' }, tool_response: { is_error: true } });
    ok(hookPost && hookPost.verb === 'failed' && hookPost.id === 'system', 'PostToolUse error mapped');
    const hookStop = parseHookEvent({ hook_event_name: 'Stop', session_id: 'sess-12345678', cwd: repo.dir });
    const hookSub = parseHookEvent({ hook_event_name: 'SubagentStop', agent_id: 'sub-9', cwd: repo.dir });
    ok(hookStop?.verb === 'done' && hookSub?.verb === 'done' && hookSub?.who === 'sub-9', 'Stop and SubagentStop mapped');

    if (!NET.canListen) return { skipped: NET.reason };
    const idx = buildIndex(repo.dir);
    srv = await startServer({ port: 0, index: idx, watch: false, watchWorktrees: false, persist: false });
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
    ok(!!sayEv && sayEv.verb === 'edit' && sayEv.what === 'the pinch' && sayEv.from === 40 && sayEv.to === 90, 'say.mjs CLI delivered Doing');
    const hookEv = newsNow.find(n => n.who === 'hook-worker' && n.id === 'f:src/engine.js');
    ok(!!hookEv && hookEv.verb === 'read' && hookEv.from === 2 && hookEv.to === 6, 'say.mjs hook delivered Doing');

    // source-http.js full live surface
    const liveFetch = makeFetchFor(srv);
    const src = SourceHttp.create(srv.url, { mode: 'server', fetch: liveFetch });
    const sseGot = { hello: 0, doing: [], presence: [], note: [], people: [] };
    stopLive = src.watchLive({
      hello: () => ++sseGot.hello,
      doing: d => sseGot.doing.push(d),
      presence: p => sseGot.presence.push(p),
      note: n => sseGot.note.push(n),
      people: p => sseGot.people.push(p),
    });
    await new Promise(r => setTimeout(r, 30));

    const inv = await src.sendPerson({ action: 'invite', name: 'Collaborator', role: 'guest', id: 'collab-1' });
    ok(inv?.token && inv.person.id === 'collab-1', 'source-http sendPerson invite');
    ok((await src.people()).some(p => p.id === 'collab-1'), 'source-http people()');
    await src.sendDoing({ who: 'worker-2', id: 'f:src/engine.js', verb: 'test', what: 'unit pass' });
    ok((await src.news()).some(d => d.who === 'worker-2' && d.verb === 'test'), 'source-http sendDoing & news()');
    await src.sendPresence({ view: { id: 'f:src/engine.js', cover: 0.7 }, point: { id: 'f:src/engine.js', x: 0.4, y: 0.6 } });
    srv.live.flushPresence(true);

    const n1 = await src.sendNote({ on: 'f:src/engine.js', text: 'Check @collab-1' });
    const nReply = await src.sendNote({ parent_id: n1.note.id, text: 'Threaded reply' });
    ok(n1.mentions.includes('collab-1') && nReply.note.thread_id === n1.note.id, 'source-http notes + @ mention + thread');
    ok((await src.notes('f:src/engine.js')).length === 2, 'source-http notes(id)');
    await src.resolveNote(n1.note.id);
    await src.reopenNote(n1.note.id);
    await src.deleteNote(nReply.note.id);
    ok((await src.notes('f:src/engine.js')).length === 1, 'source-http resolve/reopen/delete');
    const pr = await src.propose('f:src/engine.js', '// via source-http\n');
    const rv = await src.review(pr.id, 'reject', 'Needs bounds check');
    ok(pr.seq === 1 && rv.proposal.status === 'rejected', 'source-http propose & review');

    await new Promise(r => setTimeout(r, 30));
    ok(sseGot.hello >= 1 && sseGot.doing.length >= 1 && sseGot.presence.length >= 1 && sseGot.note.length >= 1 && sseGot.people.length >= 1, 'source-http watchLive events received');

    const guestSrc = SourceHttp.create(srv.url, { mode: 'server', token: inv.token, fetch: liveFetch });
    let guestDenied = false;
    try { await guestSrc.sendDoing({ id: 'f:src/engine.js', verb: 'edit', what: 'nope' }); } catch (e) { guestDenied = e.status === 403; }
    ok(guestDenied, 'source-http guest token gets 403 on sendDoing');
    ok((await guestSrc.sendNote({ on: 'f:src/engine.js', text: 'Guest note' })).note.by === 'collab-1', 'source-http guest token can add notes');

    stopLive();
    stopLive = null;
    await new Promise(r => setTimeout(r, 30));
    ok(srv.live.stats().sseClients === 0, 'watchLive cleanup closes SSE');
  } finally {
    if (stopLive) stopLive();
    if (srv) await srv.close();
    repo.cleanup();
  }
});

// =========================================================================
// SUMMARY REPORT
// =========================================================================
const totalSec = ((performance.now() - T_START) / 1000).toFixed(2);
console.log([
  `atlas live: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`}${skipped ? ` (${skipped} skipped)` : ''} in ${totalSec} s (transport=${USE_TCP ? 'tcp' : 'duplex-http1'})`,
  `  50p+12a walk:  ${metrics.simSec}s virtual -> ${metrics.bytesPerSecPerPerson.toFixed(1)} B/s/person, presence flush ${metrics.presenceFlushRateHz.toFixed(2)} Hz (<= 10 Hz)`,
  `  HTTP latency:  doing p50=${metrics.doingP50Ms.toFixed(2)} ms p95=${metrics.doingP95Ms.toFixed(2)} ms | presence p50=${metrics.presenceP50Ms.toFixed(2)} ms p95=${metrics.presenceP95Ms.toFixed(2)} ms`,
  `                 notes p50=${metrics.noteP50Ms.toFixed(2)} ms p95=${metrics.noteP95Ms.toFixed(2)} ms | GET p50=${metrics.getP50Ms.toFixed(2)} ms p95=${metrics.getP95Ms.toFixed(2)} ms`,
  `  early 413:     chunked 4MB rejected after ${metrics.earlyRejectBytes} B (<< 4 MB)`,
  `  phone catchup: ${metrics.missedReturned} items returned (<= 50), more=${metrics.missedMore}`,
  `  note edits:    ${metrics.editsSurvived}/300 random edits tracked exactly`,
  `  worktrees x12: full=${metrics.worktrees12FullCpuPct.toFixed(2)}% (${metrics.worktrees12PollWallMs.toFixed(1)} ms), watched=${metrics.worktrees12WatchedCpuPct.toFixed(2)}% at ${DEFAULT_WORKTREE_POLL_MS}ms (< 1%)`,
  `  say.mjs CLI:   median ${metrics.sayNoServerP50Ms.toFixed(1)} ms, max ${metrics.sayNoServerMaxMs.toFixed(1)} ms (< 60 ms, exit 0 silent)`,
].join('\n'));

process.exit(failed ? 1 : 0);
