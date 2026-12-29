// What only a real network shows about the atlas's server: resets, half closed and dead connections, frames
// cut anywhere, an answer that must reach a client that is still sending, a slow reader, two tabs of one
// person, a laptop that slept, and the server going away. Everything here is over real TCP on 127.0.0.1, by
// hand, so that no library tidies up what a client does.
// Run: perl -e 'alarm 100; exec @ARGV' node tests/atlas-net.test.mjs [part of a name]
// MIT
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import * as SourceHttp from '../ui/lib/atlas/source-http.js';
import { buildIndex } from '../tools/atlas/index.mjs';
import { startServer } from '../tools/atlas/server.mjs';
import { readIce } from '../tools/atlas/live.mjs';
import { peerName } from '../tools/atlas/signals.mjs';
import {
  encodeFrame,
  closePayload,
  OP_CLOSE,
  OP_PING,
  OP_PONG,
  OP_TEXT,
} from '../tools/atlas/ws.mjs';

/** @typedef {import('../tools/atlas/server.mjs').AtlasServer} Srv */
/** how a line is opened. deaf: it answers no ping. quiet: it does not wait for the hello
 * @typedef {{ token?: string, headers?: Record<string, string>, path?: string, halfOpen?: boolean, deaf?: boolean, first?: Buffer, quiet?: boolean }} Opening */
/** what the server says, as far as it is looked at here
 * @typedef {{ type: string, req_id?: unknown, status?: number, reason?: string, about?: string, peer?: string, key?: string, who?: string, ice?: unknown, ids?: string[],
 *   items?: unknown[], peers?: { who: string }[], data?: { message?: { text: string } }, op?: { seq: number } }} Said */
/** @typedef {Awaited<ReturnType<typeof openWs>>} Ws */

const only = process.argv[2] || '';
const wait = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms));

/** Wait until a thing is true, or say what never was.
 * @template T @param {string} what @param {() => T | false | 0 | '' | null | undefined} fn @returns {Promise<T>} */
async function until(what, fn, ms = 3000) {
  const end = performance.now() + ms;
  for (;;) {
    const v = fn();
    if (v) {
      return v;
    }
    if (performance.now() > end) {
      throw new Error('never: ' + what);
    }
    await wait(5);
  }
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-net-'));
fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'src/a.js'), 'export function a() {\n  return 1;\n}\n');
fs.writeFileSync(path.join(dir, 'README.md'), '# A small place\n\nWords.\n');
const index = buildIndex(dir);

/** A server for one test. A close that waits for good is a failure like another, not a test that hangs.
 * @param {Parameters<typeof startServer>[0]} [opts] */
async function start(opts = {}) {
  const srv = await startServer({
    port: 0,
    index,
    watch: false,
    watchWorktrees: false,
    persist: false,
    ...opts,
  });
  const close = srv.close;
  srv.close = () => Promise.race([
    close(),
    wait(3000).then(() => { throw new Error('the server never finished closing'); }),
  ]);
  return srv;
}

/** How many TCP connections the server still holds. @param {Srv} srv @returns {Promise<number>} */
function held(srv) {
  return new Promise((ok, no) => {
    srv.server.getConnections((e, n) => (e ? no(e) : ok(n)));
  });
}

/** @param {Srv} srv @param {number} n */
async function untilHeld(srv, n, ms = 3000) {
  const end = performance.now() + ms;
  for (;;) {
    const got = await held(srv);
    if (got === n) {
      return;
    }
    if (performance.now() > end) {
      throw new Error(`the server holds ${got} connections, not ${n}`);
    }
    await wait(10);
  }
}

/** The bytes of an upgrade request. @param {Srv} srv @param {Opening} [opts] */
function upgradeText(srv, opts = {}) {
  const headers = {
    Host: `127.0.0.1:${srv.port}`,
    Upgrade: 'websocket',
    Connection: 'Upgrade',
    'Sec-WebSocket-Version': '13',
    'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
    ...(opts.token ? { Authorization: 'Bearer ' + opts.token } : {}),
    ...(opts.headers || {}),
  };
  const lines = Object.entries(headers).map(([k, v]) => `${k}: ${v}`);
  return `GET ${opts.path || '/atlas/ws'} HTTP/1.1\r\n${lines.join('\r\n')}\r\n\r\n`;
}

/** A plain TCP client that keeps what it was sent. @param {Srv} srv @param {Opening} [opts] */
function dial(srv, opts = {}) {
  const socket = net.connect({ port: srv.port, host: '127.0.0.1', allowHalfOpen: !!opts.halfOpen });
  const c = { socket, got: Buffer.alloc(0), ended: false, closed: false, error: '' };
  socket.on('data', d => { c.got = Buffer.concat([c.got, d]); });
  socket.on('end', () => { c.ended = true; });
  socket.on('close', () => { c.closed = true; });
  socket.on('error', (/** @type {NodeJS.ErrnoException} */ e) => { c.error = e.code ?? ''; });
  return c;
}

/** A WebSocket client by hand: `messages`, `pings`, `code`. It answers pings unless it is `deaf`. @param {Srv} srv @param {Opening} [opts] */
async function openWs(srv, opts = {}) {
  const socket = net.connect({ port: srv.port, host: '127.0.0.1', allowHalfOpen: !!opts.halfOpen });
  socket.setNoDelay(true);
  /** @type {Said[]} */ const messages = [];
  const w = {
    socket,
    messages,
    head: '',
    pings: 0,
    code: 0,
    ended: false,
    closed: false,
    error: '',
    send: (/** @type {object} */ obj) => socket.write(encodeFrame(OP_TEXT, JSON.stringify(obj), { masked: true })),
    frame: (/** @type {object} */ obj) => encodeFrame(OP_TEXT, JSON.stringify(obj), { masked: true }),
    of: (/** @type {string} */ type) => messages.filter(m => m.type === type),
  };
  /** @type {Buffer} */ let buf = Buffer.alloc(0);
  let open = false;
  socket.on('data', d => {
    buf = Buffer.concat([buf, d]);
    if (!open) {
      const at = buf.indexOf('\r\n\r\n');
      if (at < 0) {
        return;
      }
      w.head = buf.subarray(0, at).toString();
      open = true;
      buf = buf.subarray(at + 4);
    }
    while (buf.length >= 2) {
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
      const op = buf.readUInt8(0) & 15;
      const body = buf.subarray(off, off + len);
      buf = buf.subarray(off + len);
      if (op === OP_TEXT) {
        /** @type {Said} */ const msg = JSON.parse(body.toString());
        w.messages.push(msg);
      } else if (op === OP_PING) {
        ++w.pings;
        if (!opts.deaf) {
          socket.write(encodeFrame(OP_PONG, body, { masked: true }));
        }
      } else if (op === OP_CLOSE) {
        w.code = body.length >= 2 ? body.readUInt16BE(0) : 1005;
      }
    }
  });
  socket.on('end', () => { w.ended = true; });
  socket.on('close', () => { w.closed = true; });
  socket.on('error', (/** @type {NodeJS.ErrnoException} */ e) => { w.error = e.code ?? ''; });
  socket.write(Buffer.concat([Buffer.from(upgradeText(srv, opts)), opts.first || Buffer.alloc(0)]));
  if (!opts.quiet) {
    await until('the hello', () => w.messages.some(m => m.type === 'hello'));
  }
  return w;
}

const invite = (/** @type {Srv} */ srv, /** @type {string} */ id, role = 'editor') => {
  const r = srv.live.createInvite('owner', { id, name: id, role });
  assert(r.ok);
  return r.token;
};

const tests = {
  // ------------------------------------------------------------ an answer a client can read
  async 'a body too big: the client that sends it all and then reads sees the 413'() {
    const srv = await start();
    try {
      const big = 'x'.repeat(1024 * 1024);
      const chunk = 'x'.repeat(16384);
      const chunked = `${chunk.length.toString(16)}\r\n${chunk}\r\n`.repeat(64) + '0\r\n\r\n';
      for (const where of ['/atlas/notes', '/atlas/live', '/atlas/scope']) {
        for (const how of ['length', 'chunked']) {
          for (let turn = 0; turn < 5; ++turn) {
            const c = dial(srv);
            // (paused: it reads nothing until all of its body is written, as many plain clients do)
            c.socket.pause();
            const head = `POST ${where} HTTP/1.1\r\nHost: 127.0.0.1:${srv.port}\r\n`
              + 'Content-Type: application/json\r\n';
            const body = how === 'length' ? `Content-Length: ${big.length}\r\n\r\n${big}`
              : `Transfer-Encoding: chunked\r\n\r\n${chunked}`;
            await new Promise(ok => c.socket.write(head + body, () => ok(null)));
            await wait(5);
            c.socket.resume();
            await until(`an answer from ${where} (${how}); ${c.error}`, () => c.got.length || c.closed);
            assert.match(c.got.toString(), /^HTTP\/1\.1 413 /, `${where} ${how}: ${c.error || 'no answer'}`);
            c.socket.destroy();
          }
        }
      }
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  async 'a body that never ends is refused early and then cut off'() {
    const srv = await start({ lingerMs: 300 });
    try {
      const c = dial(srv);
      c.socket.write(`POST /atlas/notes HTTP/1.1\r\nHost: 127.0.0.1:${srv.port}\r\n`
        + 'Content-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\n');
      const piece = `4000\r\n${'x'.repeat(16384)}\r\n`;
      const pump = setInterval(() => c.socket.write(piece), 2);
      try {
        await until('the 413', () => c.got.length);
        assert.match(c.got.toString(), /^HTTP\/1\.1 413 /);
        assert.ok(srv.live.stats().lastRejectedBytesRead < 128 * 1024);
        await until('the end of it', () => c.closed, 2000);
      } finally {
        clearInterval(pump);
      }
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  // ------------------------------------------------------------ the upgrade
  async 'an upgrade refused by Host, by Origin or for want of a token says so, and holds no connection'() {
    const srv = await start({ lingerMs: 200 });
    try {
      /** @type {[Opening, number][]} */ const refused = [
        [{ headers: { Host: 'evil.example' } }, 403],
        [{ headers: { Origin: 'https://evil.example' } }, 403],
        [{ headers: { 'Sec-Fetch-Site': 'cross-site' } }, 403],
        [{ headers: { 'X-Forwarded-For': '203.0.113.5' } }, 401],
        [{ token: 'wrong' }, 401],
        [{ path: '/elsewhere' }, 404],
        [{ headers: { 'Sec-WebSocket-Version': '8' } }, 400],
      ];
      for (const [opts, status] of refused) {
        // (this client never closes its own side: the server has to let go by itself)
        const c = dial(srv, { halfOpen: true });
        c.socket.write(upgradeText(srv, opts));
        await until('an answer', () => c.ended);
        assert.match(c.got.toString(), new RegExp(`^HTTP/1\\.1 ${status} `));
      }
      assert.equal(srv.live.stats().wsClients, 0);
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  async 'a client that resets as it is refused does not end the server'() {
    const srv = await start();
    try {
      for (let i = 0; i < 30; ++i) {
        const c = dial(srv);
        await until('a connection', () => c.socket.readyState === 'open');
        c.socket.write(upgradeText(srv, { headers: { Host: 'evil.example' } }) + 'more'.repeat(50));
        if (i % 2) {
          await wait(1);
        }
        c.socket.resetAndDestroy();
      }
      await wait(50);
      const w = await openWs(srv);
      w.socket.destroy();
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  async 'a first message in the same segment as the upgrade is answered'() {
    const srv = await start();
    try {
      const early = JSON.stringify({ type: 'nonsense', req_id: 'early' });
      const first = encodeFrame(OP_TEXT, early, { masked: true });
      const w = await openWs(srv, { first });
      await until('its answer', () => w.messages.some(m => m.req_id === 'early'));
      // (hello is still the first thing anyone hears)
      assert.equal(w.messages[0]?.type, 'hello');
      w.socket.destroy();
    } finally {
      await srv.close();
    }
  },

  // ------------------------------------------------------------ frames and segments
  async 'frames cut anywhere, one byte at a time, and many in one segment'() {
    const srv = await start();
    try {
      const w = await openWs(srv);
      const f = w.frame({ type: 'typing', active: true, req_id: 'bytes' });
      for (const b of f) {
        w.socket.write(Buffer.from([b]));
        await wait(0);
      }
      await until('the slow one', () => w.messages.some(m => m.req_id === 'bytes'));
      // two frames cut in the middle of the second one's length
      const big = w.frame({ type: 'nonsense', req_id: 'big1', pad: 'p'.repeat(300) });
      w.socket.write(Buffer.concat([big, big.subarray(0, 3)]));
      await wait(10);
      w.socket.write(big.subarray(3));
      await until('both', () => w.messages.filter(m => m.req_id === 'big1').length === 2);
      // and more than one buffer's worth of whole, allowed frames, sent as fast as TCP takes them
      /** @type {Buffer[]} */ const many = [];
      for (let i = 0; i < 12; ++i) {
        many.push(w.frame({ type: 'nonsense', req_id: 'glued' + i, pad: 'p'.repeat(40000) }));
      }
      w.socket.write(Buffer.concat(many));
      await until(`twelve glued frames (closed ${w.code})`,
        () => w.messages.filter(m => String(m.req_id).startsWith('glued')).length === 12);
      assert.equal(w.code, 0);
      w.socket.destroy();
    } finally {
      await srv.close();
    }
  },

  async 'a client that breaks the protocol hears why, though more of it was on the way'() {
    const srv = await start({ lingerMs: 300 });
    try {
      for (let i = 0; i < 10; ++i) {
        const w = await openWs(srv);
        const bad = encodeFrame(OP_TEXT, '{}', { masked: false });
        w.socket.write(Buffer.concat([bad, Buffer.alloc(200000, 1)]));
        await until('a close', () => w.code || w.closed);
        assert.equal(w.code, 1002, w.error || 'closed with no reason');
        w.socket.destroy();
      }
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  // -------------------- connections that go, and those that only seem to be there
  async 'a reset in the middle of a frame lets go of everything'() {
    const srv = await start();
    try {
      const w = await openWs(srv);
      w.send({ type: 'presence', view: { id: index.rootId, cover: 0.5 } });
      await until('the presence', () => srv.live.stats().presence === 1);
      w.socket.write(w.frame({ type: 'chat', text: 'half of this' }).subarray(0, 20));
      await wait(10);
      w.socket.resetAndDestroy();
      await until('it is gone', () => srv.live.stats().wsClients === 0);
      assert.equal(srv.live.stats().presence, 0);
      assert.equal(srv.live.messages().length, 0);
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  async 'a client that ends its side with no close frame is let go of'() {
    const srv = await start({ lingerMs: 200 });
    try {
      const w = await openWs(srv, { halfOpen: true });
      w.socket.end();
      await until('it is gone', () => srv.live.stats().wsClients === 0);
      // (its own side stays open for good: only the server can end this)
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  async 'a client that never answers a close is let go of'() {
    const srv = await start({ lingerMs: 200 });
    try {
      const w = await openWs(srv, { halfOpen: true });
      w.socket.write(encodeFrame(OP_CLOSE, closePayload(1000), { masked: true }));
      await until('its close', () => w.code === 1000);
      await untilHeld(srv, 0);
    } finally {
      await srv.close();
    }
  },

  async 'a peer that died without a word is dropped after two pings, and one that answers is not'() {
    const srv = await start({ keepaliveMs: 60 });
    try {
      const gone = invite(srv, 'gone');
      const here = await openWs(srv);
      const dead = await openWs(srv, { token: gone, deaf: true });
      dead.send({ type: 'presence', view: { id: index.rootId, cover: 0.5 } });
      await until('its presence', () => srv.live.presence().some(p => p.who === 'gone'));
      await until('it is dropped', () => srv.live.stats().wsClients === 1, 1000);
      assert.ok(!srv.live.presence().some(p => p.who === 'gone'), 'its pointer stays');
      await wait(300);
      assert.equal(srv.live.stats().wsClients, 1);
      assert.ok(here.pings >= 4 && !here.closed);
      here.socket.destroy();
    } finally {
      await srv.close();
    }
  },

  async 'two tabs of one person: one closing leaves the other there'() {
    const srv = await start();
    try {
      const token = invite(srv, 'two');
      // (a tab copied by the browser copies what it calls itself)
      const a = await openWs(srv, { token, path: '/atlas/ws?conn=tab' });
      const b = await openWs(srv, { token, path: '/atlas/ws?conn=tab' });
      a.send({ type: 'presence', view: { id: index.rootId, cover: 0.5 } });
      await until('presence', () => srv.live.stats().presence === 1);
      a.socket.destroy();
      await until('one left', () => srv.live.stats().wsClients === 1);
      assert.equal(srv.live.stats().presence, 1, 'the person is gone while a tab is open');
      b.socket.destroy();
      await until('none left', () => srv.live.stats().wsClients === 0);
      assert.equal(srv.live.stats().presence, 0);
    } finally {
      await srv.close();
    }
  },

  async 'nobody can end another person\'s presence by calling their connection the same'() {
    const srv = await start();
    try {
      const a = await openWs(srv, { token: invite(srv, 'ann'), path: '/atlas/ws?conn=same' });
      const b = await openWs(srv, { token: invite(srv, 'bob'), path: '/atlas/ws?conn=same' });
      a.send({ type: 'presence', view: { id: index.rootId, cover: 0.5 } });
      await until('presence', () => srv.live.stats().presence === 1);
      b.socket.destroy();
      await until('one left', () => srv.live.stats().wsClients === 1);
      assert.equal(srv.live.stats().presence, 1);
      a.socket.destroy();
    } finally {
      await srv.close();
    }
  },

  async 'someone whose invitation is taken back is cut off, not only refused next time'() {
    const srv = await start();
    try {
      const w = await openWs(srv, { token: invite(srv, 'out') });
      srv.live.revokePerson('owner', 'out');
      w.send({ type: 'chat', text: 'still here?', req_id: 'r' });
      await until('the close', () => w.closed || w.code);
      assert.equal(w.code, 1008);
      assert.equal(srv.live.messages().length, 0);
    } finally {
      await srv.close();
    }
  },

  // ------------------------------------------------------------ how much may wait for a slow reader
  async 'a catch-up larger than the queue reaches one who reads it'() {
    let t = 1_750_000_000_000;
    const srv = await start({ wsMaxQueueBytes: 4096, now: () => (t += 1000) });
    try {
      for (let i = 0; i < 50; ++i) {
        assert.ok(srv.live.sendMessage('owner', { text: i + ' ' + 'm'.repeat(32000) }).ok);
      }
      const w = await openWs(srv, { path: '/atlas/ws?after=1' });
      // (and news in the middle of it is not the last straw)
      srv.live.sendMessage('owner', { text: 'news' });
      await until(`the catch-up (closed ${w.code} ${w.error})`, () => w.of('missed').length);
      assert.ok(Number(w.of('missed')[0]?.items?.length) >= 49);
      await until('the news', () => w.of('message').some(m => m.data?.message?.text === 'news'));
      assert.equal(srv.live.stats().wsSlowDropped, 0);
      w.socket.destroy();
    } finally {
      await srv.close();
    }
  },

  async 'much said in one turn is not held against those who read it'() {
    // (a branch with a thousand changed files is a thousand pieces of news at once: no socket is written
    // before the turn is over, so all of it waits, however quick the reader)
    const srv = await start({ wsMaxQueueBytes: 4096 });
    try {
      const w = await openWs(srv);
      /** @type {ReturnType<typeof dial>[]} */ const streams = [];
      for (const where of ['/atlas/live', '/atlas/events']) {
        const c = dial(srv);
        c.socket.write(`GET ${where} HTTP/1.1\r\nHost: 127.0.0.1:${srv.port}\r\n\r\n`);
        await until('the stream', () => c.got.length);
        streams.push(c);
      }
      for (let i = 0; i < 3000; ++i) {
        srv.broadcastLive({ id: index.rootId, heat: 1, what: 'item ' + i });
      }
      await until('the last of it', () => w.of('live').length === 3000
        && streams.every(c => c.got.includes('item 2999')));
      assert.equal(srv.live.stats().wsSlowDropped, 0);
      w.socket.destroy();
      streams.forEach(c => c.socket.destroy());
    } finally {
      await srv.close();
    }
  },

  async 'a reader who stopped is dropped with little waiting for it: WebSocket and both event streams'() {
    let t = 1_750_000_000_000;
    const srv = await start({ wsMaxQueueBytes: 65536, now: () => (t += 1000) });
    try {
      const w = await openWs(srv);
      w.socket.pause();
      /** @type {ReturnType<typeof dial>[]} */ const streams = [];
      for (const where of ['/atlas/live', '/atlas/events']) {
        const c = dial(srv);
        c.socket.write(`GET ${where} HTTP/1.1\r\nHost: 127.0.0.1:${srv.port}\r\n\r\n`);
        await until('the stream', () => c.got.length);
        c.socket.pause();
        streams.push(c);
      }
      const before = process.memoryUsage().external + process.memoryUsage().arrayBuffers;
      const big = 'f'.repeat(32000);
      for (let i = 0; i < 1500 && (await held(srv)) > 0; ++i) {
        srv.live.sendMessage('owner', { text: big });
        srv.broadcastLive({ id: index.rootId, heat: 1, what: big });
        await wait(0);
      }
      await untilHeld(srv, 0);
      const after = process.memoryUsage().external + process.memoryUsage().arrayBuffers;
      assert.ok(after - before < 24e6, `${after - before} B kept for readers who do not read`);
      assert.equal(srv.live.stats().wsSlowDropped, 1);
      for (const c of streams) {
        c.socket.destroy();
      }
    } finally {
      await srv.close();
    }
  },

  // ------------------------------------------------------------ the server goes, the laptop sleeps
  async 'the server closes with sockets open: each is told, and one that does nothing does not hold it up'() {
    const srv = await start();
    const good = await openWs(srv);
    const stuck = await openWs(srv, { halfOpen: true });
    stuck.socket.pause();
    const t0 = performance.now();
    await srv.close();
    assert.ok(performance.now() - t0 < 1500, 'the server waited ' + (performance.now() - t0));
    await until('the word', () => good.code);
    assert.equal(good.code, 1001);
    stuck.socket.destroy();
  },

  // -------------------- how pages find each other (tools/atlas/signals.mjs)
  async 'signals: only between two in one room, stamped, cut to what is known, and none too large'() {
    const srv = await start();
    try {
      assert.ok(srv.live.ensureRoom('owner', { place_id: 'f:src/a.js' }).ok);
      const come = async (/** @type {string} */ who, room = 'all') => {
        const w = await openWs(srv, { token: invite(srv, who, 'guest') });
        const key = crypto.randomBytes(65).toString('base64url');
        const peer = peerName(who, key);
        w.send({ type: 'rtc.join', room_id: room, peer, key });
        await until('the room', () => w.of('rtc.peers').length);
        return Object.assign(w, { peer, key });
      };
      const a = await come('ann');
      const b = await come('bob');
      const far = await come('far', 'room:f:src/a.js');
      assert.deepEqual(b.of('rtc.peers')[0]?.peers?.map(p => p.who).sort(), ['ann', 'bob']);
      assert.equal(far.of('rtc.peers')[0]?.peers?.length, 1);
      await until('ann hears of bob',
        () => a.of('rtc.joined').some(m => m.peer === b.peer && m.key === b.key));

      const offer = { type: 'rtc.offer', to: b.peer, epoch: 1, boot: 1, sdp: 'v=0' };
      a.send({ ...offer, from: far.peer, who: 'owner', extra: 'x' });
      await until('the offer', () => b.of('rtc.offer').length);
      assert.deepEqual(b.of('rtc.offer')[0],
        { type: 'rtc.offer', from: a.peer, epoch: 1, boot: 1, sdp: 'v=0' });

      const refused = async (/** @type {Ws} */ w, /** @type {{ type: string, to?: string, epoch?: number, boot?: number, sdp?: string | { evil: number }, candidate?: { candidate: string }, room_id?: string, peer?: string, key?: string }} */ msg, /** @type {number} */ status) => {
        const req = 'r' + Math.random();
        w.send({ ...msg, req_id: req });
        const m = await until(`an answer to ${msg.type}`, () => w.messages.find(x => x.req_id === req));
        assert.equal(m.status, status, JSON.stringify(m));
      };
      await refused(far, offer, 404);
      await refused(a, { ...offer, to: a.peer }, 404);
      await refused(a, { ...offer, sdp: 'x'.repeat(17000) }, 400);
      await refused(a, { ...offer, sdp: { evil: 1 } }, 400);
      const candidate = { candidate: 'c'.repeat(2000) };
      await refused(a, { type: 'rtc.ice', to: b.peer, epoch: 1, candidate }, 400);
      // (another's name, or one's own with another key)
      await refused(b, { type: 'rtc.join', room_id: 'all', peer: a.peer, key: a.key }, 400);
      await refused(b, { type: 'rtc.join', room_id: 'all', peer: b.peer, key: a.key }, 400);
      await refused(b, { type: 'rtc.join', room_id: 'nowhere', peer: b.peer, key: b.key }, 400);
      assert.equal(b.of('rtc.offer').length, 1);
      assert.equal(far.of('rtc.offer').length, 0);

      for (let i = 0; i < 400; ++i) {
        a.send(offer);
      }
      await until('too many', () => a.messages.some(m => m.status === 429));
      assert.ok(b.of('rtc.offer').length < 300);

      b.socket.resetAndDestroy();
      await until('bob is gone', () => a.of('rtc.left').some(m => m.peer === b.peer && m.reason === 'cut'));
      a.socket.destroy();
      far.socket.destroy();
      await until('all are', () => srv.live.stats().rtcRooms === 0);
    } finally {
      await srv.close();
    }
  },

  async 'signals: one more than can talk is told so, and no server outside is named unless it was given'() {
    const srv = await start();
    const named = await start({ iceServers: 'stun:stun.example:3478, turn:turn.example' });
    try {
      const come = async (/** @type {string} */ who) => {
        const w = await openWs(srv, { token: invite(srv, who, 'guest') });
        const key = crypto.randomBytes(65).toString('base64url');
        const join = { type: 'rtc.join', room_id: 'all', peer: peerName(who, key), key };
        w.send({ ...join, most: 2 });
        await until('an answer', () => w.of('rtc.peers').length || w.of('error').length);
        return Object.assign(w, { join });
      };
      const [a, b, c] = [await come('ann'), await come('bob'), await come('cy')];
      assert.equal(c.of('error')[0]?.status, 503);
      assert.ok(!a.of('rtc.joined').some(m => m.who === 'cy'), 'the others were told of one who is not in');
      // (one who is in already may say so again; a number that is none is not one)
      a.send({ ...a.join, most: 1 });
      await until('ann again', () => a.of('rtc.peers').length === 2);
      c.send({ ...c.join, most: -1 });
      await until('cy, who asks for no such thing', () => c.of('rtc.peers').length);
      const hello = async (/** @type {Srv} */ s) => {
        const w = await openWs(s, { token: invite(s, 'dee', 'guest') });
        return until('hello', () => w.of('hello')[0]);
      };
      assert.equal((await hello(srv)).ice, undefined);
      assert.deepEqual((await hello(named)).ice,
        [{ urls: 'stun:stun.example:3478' }, { urls: 'turn:turn.example' }]);
      assert.throws(() => readIce('https://example.com'), /Not a STUN or TURN/);
      for (const w of [a, b, c]) w.socket.destroy();
    } finally {
      await srv.close();
      await named.close();
    }
  },

  async 'a change from a page is kept once, under its own name and its own rights, over a restart too'() {
    const data = { dataDir: path.join(dir, '.atlas-ops'), persist: true };
    let srv = await start(data);
    try {
      const token = invite(srv, 'ann', 'guest');
      const other = invite(srv, 'bob', 'guest');
      const key = crypto.randomBytes(65).toString('base64url');
      const peer = peerName('ann', key);
      const come = async (t = token, who = peer, k = key) => {
        const w = await openWs(srv, { token: t });
        w.send({ type: 'rtc.join', room_id: 'all', peer: who, key: k });
        await until('the room', () => w.of('rtc.peers').length);
        return w;
      };
      const op = (/** @type {number} */ seq, /** @type {{ kind?: string, target?: string, text?: string, html?: string, junk?: string }} */ more = {}) => ({
        id: `${peer}:${seq}`,
        author: peer,
        seq,
        kind: 'create',
        target: `${peer}:${seq}`,
        place: 'f:src/a.js',
        hlc: { ts: 1000 + seq, c: 0 },
        deps: [],
        sig: 'AA',
        ...more,
      });
      let w = await come();
      const push = async (/** @type {object} */ o) => {
        const n = w.messages.length;
        w.send({ type: 'op.push', op: o });
        return until('ack or nack', () => w.messages.slice(n).find(m => /^op\.n?ack$/.test(m.type)));
      };
      assert.equal((await push(op(1, { text: 'one' }))).type, 'op.ack');
      assert.equal((await push(op(1, { text: 'one' }))).type, 'op.ack');
      assert.equal((await push(op(2, { kind: 'edit', target: peer + ':1', text: 'two' }))).type, 'op.ack');
      w.socket.destroy();
      await srv.close();
      srv = await start(data);
      w = await come();
      w.send({ type: 'op.sync', ids: [1, 2, 3].map(i => `${peer}:${i}`) });
      await until('what it has', () => w.of('op.have').length);
      assert.deepEqual(w.of('op.have')[0]?.ids, [peer + ':1', peer + ':2']);
      assert.equal((await push(op(1, { text: 'one' }))).type, 'op.ack');
      assert.deepEqual(srv.live.notes('f:src/a.js').map(n => [n.by, n.text]), [['ann', 'two']]);

      const k2 = crypto.randomBytes(65).toString('base64url');
      const bob = peerName('bob', k2);
      const b = await come(other, bob, k2);
      w = b;
      assert.match(String((await push(op(3, { text: 'as ann' }))).reason), /Not yours/);
      const steal = { ...op(1), id: bob + ':1', author: bob, kind: 'delete' };
      assert.match(String((await push(steal)).reason), /Forbidden/);
      assert.match(String((await push({ ...steal, kind: 'create' })).reason), /Not a whole change/);
      assert.match(String((await push({ ...steal, deps: 'x' })).reason), /Not a whole change/);

      // (the others hear of it, and of nothing that came with it unsigned)
      w = await come();
      assert.match(String((await push(op(1, { text: 'another one' }))).reason), /Another change has this name/);
      assert.equal((await push(op(4, { text: 'four', html: '<b>', junk: 'j' }))).type, 'op.ack');
      const told = await until('bob hears', () => b.of('op.from').find(m => m.op?.seq === 4));
      assert(told.op);
      assert.deepEqual(Object.keys(told.op).sort(),
        ['author', 'deps', 'hlc', 'id', 'kind', 'place', 'seq', 'sig', 'target', 'text']);

      // (one who says too much hears of what: a page that gave a change must give it again)
      for (let i = 0; i < 300; ++i) {
        b.send({ type: 'op.push', op: { ...steal, id: bob + ':9', seq: 9 } });
      }
      await until('too much', () => b.messages.some(m => m.type === 'error' && m.about === 'op.push'
        && m.status === 429));
      assert.equal(srv.live.notes('f:src/a.js').length, 2);
    } finally {
      await srv.close();
    }
  },

  async 'servers that start at the same moment on one new store all start'() {
    const store = new URL('../tools/atlas/store.mjs', import.meta.url).href;
    for (let round = 0; round < 4; ++round) {
      const dataDir = path.join(dir, '.atlas-race-' + round);
      const at = Date.now() + 400;
      const code = `import { openStore } from ${JSON.stringify(store)};
        while (Date.now() < ${at}) {}
        openStore({ dataDir: ${JSON.stringify(dataDir)}, persist: true }).close();`;
      const said = await Promise.all([1, 2, 3, 4].map(() => new Promise((/** @type {(v: string) => void} */ done) => {
        const p = spawn(process.execPath, ['--input-type=module', '-e', code]);
        let err = '';
        p.stderr.on('data', (/** @type {Buffer} */ d) => { err += d; });
        p.on('close', status => done(status ? err : ''));
      })));
      assert.deepEqual(said, ['', '', '', '']);
    }
  },

  async 'the page\'s side: it comes back by itself after a cut, and misses nothing'() {
    let t = 1_750_000_000_000;
    let srv = await start({ now: () => (t += 1000), dataDir: path.join(dir, '.atlas'), persist: true });
    const port = srv.port;
    const src = SourceHttp.create({ base: `http://127.0.0.1:${port}/atlas` });
    /** @type {string[]} */ const heard = [];
    const hear = (/** @type {{ message: { text: string } }} */ m) => heard.push(m.message.text);
    /** @type {string[]} */ const state = [];
    const link = src.connectLive({
      message: hear,
      missed: m => m.items.filter(i => i.type === 'message').forEach(i => hear(i.data)),
      state: s => state.push(s.state),
    }, { retryMs: 20, beatMs: 80 });
    try {
      await until('one client', () => srv.live.stats().wsClients === 1);
      srv.live.sendMessage('owner', { text: 'one' });
      await until('one', () => heard.length === 1);
      // the server goes, and a new one comes to the same port with the same notes
      await srv.close();
      await wait(60);
      srv = await start({ port, now: () => (t += 1000), dataDir: path.join(dir, '.atlas'), persist: true });
      srv.live.sendMessage('owner', { text: 'two' });
      await until('it is back', () => srv.live.stats().wsClients === 1, 4000);
      srv.live.sendMessage('owner', { text: 'three' });
      await until('all of it', () => heard.length >= 3);
      assert.deepEqual(heard, ['one', 'two', 'three']);
      assert.ok(state.includes('down') && state.at(-1) === 'open', state.join());
    } finally {
      link.close();
      await srv.close();
    }
  },

  async 'the page\'s side: a line that is open and says nothing is given up'() {
    // (a laptop that slept: its socket still looks open, and the server let go of it long ago)
    const mute = net.createServer(s => {
      s.on('error', () => {});
      s.once('data', d => {
        const key = /Sec-WebSocket-Key: (.*)\r\n/i.exec(d.toString());
        if (!key) {
          s.end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n');
          return;
        }
        const accept = crypto.createHash('sha1')
          .update(key[1] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
        ++dials;
        s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
          + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
      });
    });
    let dials = 0;
    await new Promise(ok => mute.listen(0, '127.0.0.1', () => ok(null)));
    const addr = mute.address();
    if (!addr || typeof addr === 'string') throw new Error('no port');
    const { port } = addr;
    const link = SourceHttp.create({ base: `http://127.0.0.1:${port}/atlas` })
      .connectLive({}, { retryMs: 10, beatMs: 40 });
    try {
      await until('a second try', () => dials >= 2, 3000);
    } finally {
      link.close();
      mute.close();
    }
  },
};

/** @type {string[]} */ const crashes = [];
process.on('uncaughtException', (/** @type {NodeJS.ErrnoException} */ e) => { crashes.push(String(e.code || e.message)); });
let bad = 0;
let n = 0;
for (const [name, fn] of Object.entries(tests)) {
  if (!name.includes(only)) {
    continue;
  }
  ++n;
  const t0 = performance.now();
  try {
    crashes.length = 0;
    await fn();
    assert.deepEqual(crashes, [], 'the server would have ended');
    console.log(`ok   ${name} (${Math.round(performance.now() - t0)} ms)`);
  } catch (e) {
    ++bad;
    const msg = e instanceof Error ? e.message : String(e);
    console.log(`FAIL ${name}: ${msg.split('\n').slice(0, 6).join(' ')}`);
  }
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(`atlas net: ${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
