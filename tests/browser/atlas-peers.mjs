// Pages that talk to each other directly (ui/lib/atlas/peer-link.js), in real browsers over the real server:
// two and three of them, all starting at once, one closed and come back, and the server cut off while the
// lines between them live. Nothing outside this machine is asked for anything. BROWSER=chromium or webkit
// runs one alone.
// MIT
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';
import { createAtlas } from '../../tools/atlas/server.mjs';
import { buildIndex } from '../../tools/atlas/index.mjs';
import { chromium, webkit, root } from './site.mjs';

const dir = mkdtempSync(join(tmpdir(), 'atlas-peers-'));
mkdirSync(join(dir, 'src'));
writeFileSync(join(dir, 'src/a.js'), 'export const a = 1;\n');
writeFileSync(join(dir, 'README.md'), '# A small place\n');
const PLACE = 'f:src/a.js';

const PAGE = `<!doctype html><meta charset="utf-8"><title>peer</title>
<script type="module" src="lib/atlas/bridge.js"></script><script type="module">
window.states = []; window.refused = []; window.heard = [];
const q = new URLSearchParams(location.search);
window.go = () => {
  const link = S88AtlasPeerLink.create({
    room: 'all', send: m => live.send(m), openMs: 4000,
    state: s => states.push(s.what), refused: r => refused.push(r),
  });
  const source = S88AtlasSourceHttp.create({ base: '/atlas', token: q.get('token') || '' });
  const live = source.connectLive({ '*': m => { heard.push(m.type); link.hear(m); } }, { retryMs: 100 });
  Object.assign(window, { link, live, source });
};
if (q.has('walled')) {
  const Real = RTCPeerConnection;
  window.RTCPeerConnection = class extends Real {
    setRemoteDescription(d) {
      return super.setRemoteDescription({ type: d.type, sdp: d.sdp.replace(/a=candidate.*\\r\\n/g, '') });
    }
    async addIceCandidate() {}
  };
}
if (!q.has('wait')) go();
</script>`;

/** A server whose people can be cut off from it: their connections go, and no more are let in. */
async function serveAtlas() {
  const inst = createAtlas({ index: buildIndex(dir), watch: false, watchWorktrees: false, persist: false });
  /** @type {Set<string>} */ const out = new Set();
  /** @type {Map<import('node:stream').Duplex, string>} */ const sockets = new Map();
  const server = createServer((q, r) => {
    const { pathname } = new URL(q.url || '/', 'http://x');
    if (pathname.startsWith('/atlas/')) {
      inst.atlas(q, r);
      return;
    }
    if (pathname === '/peer.html') {
      r.writeHead(200, { 'Content-Type': 'text/html' }).end(PAGE);
      return;
    }
    const f = join(root, 'ui', normalize(pathname));
    if (!existsSync(f) || !f.endsWith('.js')) {
      r.writeHead(pathname === '/favicon.ico' ? 204 : 404).end();
      return;
    }
    r.writeHead(200, { 'Content-Type': 'text/javascript' }).end(readFileSync(f));
  });
  server.on('upgrade', (q, socket, head) => {
    const token = new URL(q.url || '/', 'http://x').searchParams.get('token') || '';
    if (out.has(token)) {
      socket.destroy();
      return;
    }
    sockets.set(socket, token);
    socket.on('close', () => sockets.delete(socket));
    inst.live.handleUpgrade(q, socket, head);
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', () => ok(null)));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  return {
    live: inst.live,
    url: `http://127.0.0.1:${addr.port}/peer.html`,
    invite(/** @type {string} */ id) {
      const made = inst.live.createInvite('owner', { id, name: id, role: 'editor' });
      assert('token' in made);
      return made.token;
    },
    cut(/** @type {string} */ token) {
      out.add(token);
      for (const [s, t] of sockets) if (t === token) s.destroy();
    },
    back: (/** @type {string} */ token) => out.delete(token),
    close() {
      inst.close();
      server.closeAllConnections();
      server.close();
    },
  };
}

/** @typedef {Awaited<ReturnType<typeof chromium.launch>>} Browser */
/** @typedef {Awaited<ReturnType<Browser['newPage']>>} Page */
/** @typedef {Awaited<ReturnType<typeof serveAtlas>>} Served */
/** a person's own browser @typedef {{ page(url: string): Promise<Page> }} Person */
/** @typedef {{ kind: string, place?: string, target?: string, text?: string }} Change */
/** @typedef {{ id?: string, text?: string, deleted?: boolean, kept?: boolean }} PeerItem */
const open = (/** @type {Page} */ p, /** @type {number} */ n) => p.waitForFunction(
  (/** @type {number} */ k) => window.link.status().open.length === k, n);
const write = (/** @type {Page} */ p, /** @type {Change} */ c) => p.evaluate(
  (/** @type {Change} */ x) => window.link.write(x), c);
const sees = (/** @type {Page} */ p, /** @type {string} */ text) => p.waitForFunction(
  (/** @type {string} */ t) => window.link.items().some((/** @type {PeerItem} */ i) => i.text === t), text);
const texts = (/** @type {Page} */ p) => p.evaluate(() => window.link.items()
  .filter((/** @type {PeerItem} */ i) => !i.deleted).map((/** @type {PeerItem} */ i) => i.text).sort());
const has = (/** @type {Page} */ p, /** @type {string[]} */ want) => p.waitForFunction(
  (/** @type {string} */ w) => JSON.stringify(window.link.items().filter((/** @type {PeerItem} */ i) => !i.deleted)
    .map((/** @type {PeerItem} */ i) => i.text).sort()) === w, JSON.stringify(want.slice().sort()));
const allKept = (/** @type {Page} */ p) => p.waitForFunction(() => window.link.status().owed === 0
  && window.link.items().every((/** @type {PeerItem} */ i) => i.kept));

/**
 * Two who can never have a line: what they write reaches the other through the server, signed all the same,
 * and one who was cut off and closed the page gives what it owed when it is back.
 */
async function behindWalls(/** @type {string} */ name, /** @type {Served} */ s, /** @type {Person} */ A,
  /** @type {Person} */ B, /** @type {string} */ ta, /** @type {string} */ tb) {
  const at = (/** @type {string} */ token) => `${s.url}?walled&token=${token}`;
  let a = await A.page(at(ta));
  const b = await B.page(at(tb));
  await Promise.all([a, b].map(p => p.waitForFunction(() => window.link.status().server)));
  const id = await write(a, { kind: 'create', place: PLACE, text: 'over the wall' });
  await has(b, ['over the wall']);
  await write(a, { kind: 'edit', target: id, text: 'over the wall, twice' });
  await has(b, ['over the wall, twice']);
  await Promise.all([a, b].map(allKept));
  const me = await a.evaluate(() => window.link.status().me);
  s.cut(ta);
  await a.waitForFunction(() => !window.link.status().server);
  await write(a, { kind: 'create', place: PLACE, text: 'kept in the browser' });
  // (it is written down a moment after)
  await a.waitForTimeout(200);
  await a.close();
  s.back(ta);
  a = await A.page(at(ta));
  await has(b, ['over the wall, twice', 'kept in the browser']);
  assert.equal(await a.evaluate(() => window.link.status().me), me, 'it came back as someone else');
  await Promise.all([a, b].map(allKept));
  assert.equal(s.live.notes(PLACE).length, 2);
  assert.equal(await a.evaluate(() => window.link.status().open.length), 0);
  s.close();
  console.log(name + ': two with no line between them, through the server');
}

/** @param {string} name @param {Browser} browser @param {boolean} [walled] nothing gets through between them */
async function tests(name, browser, walled = false) {
  /** @type {string[]} */ const errors = [];
  /** A person's own browser: what one keeps is not the other's. */
  const person = async () => {
    const context = await browser.newContext();
    context.setDefaultTimeout(15000);
    return {
      context,
      page: async (/** @type {string} */ url) => {
        const p = await context.newPage();
        p.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e.stack).slice(0, 400)));
        p.on('console', (/** @type {{ text(): string }} */ m) => {
          if (/peer-link|TypeError/.test(m.text())) errors.push(m.text().slice(0, 300));
          if (process.env['LOUD']) console.log(name, m.text());
        });
        await p.goto(url);
        return p;
      },
    };
  };
  const at = (/** @type {Served} */ s, /** @type {string} */ token, more = '') =>
    `${s.url}?token=${token}${more}`;
  try {
    const s = await serveAtlas();
    const ta = s.invite('ann'), tb = s.invite('bob'), tc = s.invite('cy');
    const [A, B, C] = [await person(), await person(), await person()];
    const onServer = () => s.live.notes(PLACE).map(n => n.text).sort();

    if (walled) {
      await behindWalls(name, s, A, B, ta, tb);
      assert.deepEqual(errors, []);
      return;
    }

    // ---- two, both at once: one line and not two, whoever calls first
    let a = await A.page(at(s, ta, '&wait'));
    const b = await B.page(at(s, tb, '&wait'));
    await Promise.all([a.evaluate(() => window.go()), b.evaluate(() => window.go())]);
    await Promise.all([open(a, 1), open(b, 1)]);
    const t0 = Date.now();
    const id = await write(a, { kind: 'create', place: PLACE, text: 'one' });
    await has(b, ['one']);
    const took = Date.now() - t0;
    await allKept(a);
    await allKept(b);
    assert.deepEqual(onServer(), ['one']);
    assert.equal(s.live.notes(PLACE)[0]?.by, 'ann');
    assert.equal(s.live.notes(PLACE)[0]?.id, 'p:' + id);

    // ---- where the other is, by the line that may lose things
    await a.evaluate(() => window.link.here({ point: { id: 'f:src/a.js', x: 0.25, y: 0.5 } }));
    await b.waitForFunction(() => window.link.others()
      .some((/** @type {{ who: string, point?: { x?: number } }} */ o) => o.who === 'ann' && o.point?.x === 0.25));

    // ---- more than the machine sends or holds at a time, all at once
    await b.evaluate(() => {
      for (let i = 0; i < 70; ++i) {
        window.link.write({ kind: 'create', place: 'f:src/a.js', text: 'burst ' + i });
      }
    });
    await a.waitForFunction(() => window.link.items().length === 71);

    // ---- a third, and a tab of the first one more: each has a line to every other
    const c = await C.page(at(s, tc));
    await Promise.all([open(a, 2), open(b, 2), open(c, 2)]);
    await c.waitForFunction(() => window.link.items().length === 71);
    const a2 = await A.page(at(s, ta));
    await Promise.all([open(a, 3), open(a2, 3), open(c, 3)]);
    const names = await Promise.all([a, a2].map(p => p.evaluate(() => window.link.status().me)));
    assert.ok(names[0] !== names[1] && names.every(n => n.startsWith('ann~')), names.join());
    await a2.close();
    await Promise.all([open(a, 2), open(b, 2), open(c, 2)]);

    // ---- the server sees neither of two while they go on: each hears the other, and it has each once
    // afterwards
    await b.waitForFunction(() => window.link.status().owed === 0);
    await a.evaluate(() => { window.states.length = 0; });
    s.cut(ta);
    s.cut(tb);
    await Promise.all([a, b].map(p => p.waitForFunction(() => !window.link.status().server)));
    const before = onServer().length;
    const far = await write(a, { kind: 'create', place: PLACE, text: 'from a, alone' });
    await write(a, { kind: 'edit', target: far, text: 'from a, alone, again' });
    await write(b, { kind: 'create', place: PLACE, text: 'from b, alone' });
    for (const p of [a, b, c]) {
      await p.waitForFunction(() => {
        const t = window.link.items().map(i => i.text);
        return t.includes('from a, alone, again') && t.includes('from b, alone');
      });
    }
    assert.equal(onServer().length, before, 'the server heard of it');
    assert.equal(await b.evaluate(() => window.link.items()
      .find(i => i.text === 'from b, alone')?.kept), false);
    assert.equal(await a.evaluate(() => window.link.status().open.length), 2, 'a line went with the server');
    s.back(ta);
    s.back(tb);
    await Promise.all([a, b, c].map(allKept));
    const after = onServer();
    assert.equal(after.filter(t => t === 'from a, alone, again').length, 1);
    assert.equal(after.filter(t => t === 'from b, alone').length, 1);
    assert.equal(after.length, before + 2);
    // (still the same lines: nobody had to be called again)
    assert.ok(!await a.evaluate(() => window.states.includes('lost')), 'a line was made anew');

    // ---- one closes in the middle of being cut off, with something nobody else has, and comes back
    s.cut(ta);
    await a.waitForFunction(() => !window.link.status().server);
    const me = await a.evaluate(() => window.link.status().me);
    await write(a, { kind: 'create', place: PLACE, text: 'last words' });
    await sees(b, 'last words');
    await a.close();
    await Promise.all([open(b, 1), open(c, 1)]);
    await write(b, { kind: 'create', place: PLACE, text: 'while you were out' });
    s.back(ta);
    a = await A.page(at(s, ta));
    await Promise.all([open(a, 2), open(b, 2), open(c, 2)]);
    assert.equal(await a.evaluate(() => window.link.status().me), me, 'it came back as someone else');
    await sees(a, 'while you were out');
    await allKept(a);
    assert.equal(onServer().filter(t => t === 'last words').length, 1);
    assert.deepEqual(await texts(a), await texts(b));

    // ---- a delete is one everywhere, and may not be done to another's
    await write(a, { kind: 'delete', target: id });
    await b.waitForFunction(i => window.link.items()
      .find(x => x.id === i)?.deleted, id);
    await allKept(a);
    assert.ok(!onServer().includes('one'));
    assert.equal(await write(c, { kind: 'delete', target: far }), '', 'anyone may delete anything');

    // ---- one whose invitation is taken back is cut off by the others too
    s.live.revokePerson('owner', 'cy');
    await Promise.all([open(a, 1), open(b, 1)]);

    assert.deepEqual(errors, []);
    const lines = await a.evaluate(() => window.link.status().open.length);
    for (const who of [A, B, C]) await who.context.close();
    s.close();
    console.log(`${name}: pages in a room, ${lines + 1} left; a note was across in ${took} ms`);
  } catch (e) {
    console.log(name, 'errors on the pages:', errors.slice(0, 8));
    for (const cx of browser.contexts()) {
      for (const p of cx.pages()) {
        console.log(await p.evaluate(() => JSON.stringify({
          ...window.link?.status(),
          n: window.link?.items().length,
          wait: window.link?.items().filter(i => !i.kept).slice(0, 4),
          states: window.states?.slice(-12),
          refused: window.refused?.slice(0, 3),
          heard: window.heard?.slice(-12),
        })).catch(String));
      }
    }
    throw e;
  } finally {
    await browser.close();
  }
}

const only = process.env['BROWSER'] || '';
try {
  if (!only || only === 'chromium') {
    await tests('chromium', await chromium.launch());
    await tests('chromium', await chromium.launch(), true);
  }
  // WebKit as Playwright has it never finds an address of its own: it hides them behind names on the local
  // network, and with no window it has no way to give itself one. So of WebKit this shows everything but the
  // line itself: the keys, the store, the locks, the offers and answers it makes, and going on without a
  // line.
  if ((!only || only === 'webkit') && existsSync(webkit.executablePath())) {
    await tests('webkit', await webkit.launch(), true);
  } else if (only !== 'chromium') {
    console.log('webkit is not installed: left out');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(0);
