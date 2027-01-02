// The plain server (tools/serve-folder.mjs) and the keeper of the audio log in front of it (tools/audio-log/store.mjs), over HTTP.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { server } from '../tools/serve-folder.mjs';
import { listeningPort } from '../tools/listening-port.mjs';
import { MOST } from '../tools/audio-log/store.mjs';

/** @param {import('node:test').TestContext} t */
async function served(t) {
  const made = (/** @type {string} */ name) => fs.mkdtempSync(path.join(os.tmpdir(), name)), root = made('pages-'), dir = made('log-');
  fs.writeFileSync(path.join(root, 'index.html'), '<p>' + 'words '.repeat(500));
  const s = server(root, { dir });
  await new Promise(ok => { s.listen(0, '127.0.0.1', () => ok(null)); });
  t.after(() => { s.close(); s.closeAllConnections(); for (const d of [root, dir]) fs.rmSync(d, { recursive: true, force: true }); });
  const port = listeningPort(s);
  return { dir, port, at: `http://127.0.0.1:${port}` };
}
const row = { kind: 'gap', count: 2, amount: 7, ms: 300, time: new Date().toISOString() };

test('the page itself writes the log, and nobody else', async t => {
  const { at, dir, port } = await served(t);
  const send = (/** @type {unknown} */ body, head = {}, method = 'POST') => fetch(at + '/audio-log', { method, body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: at, ...head } }).then(r => r.status);
  assert.equal(await send([row]), 201);
  assert.equal(await send([row], { Origin: 'https://example.com' }), 403);
  assert.equal(await send([row], { Origin: 'null' }), 403);
  assert.equal(await send([row], { 'Content-Type': 'text/plain' }), 415);
  assert.equal(await send('{'), 400);
  assert.equal(await send([{}]), 400);
  assert.equal(await send([row], {}, 'PUT'), 405);
  assert.equal(await send('x'.repeat(MOST + 1)), 413);
  // (with no length given, so that it has to count)
  const long = await new Promise(ok => {
    const q = http.request({ host: '127.0.0.1', port, path: '/audio-log', method: 'POST', headers: { 'Content-Type': 'application/json', Origin: at } }, r => ok(r.statusCode));
    for (let i = 0; i < 8; ++i) q.write('x'.repeat(100000));
    q.end();
  });
  assert.equal(long, 413);
  assert.equal(fs.readFileSync(path.join(dir, 'glitches.jsonl'), 'utf8').trim().split('\n').length, 1);
});

test('files: the headers, a part of one, and nothing outside the folder', async t => {
  const { at, port } = await served(t);
  const page = await fetch(at + '/');
  assert.deepEqual(['cross-origin-opener-policy', 'cross-origin-embedder-policy', 'content-encoding', 'x-stellate-log'].map(k => page.headers.get(k)),
    ['same-origin', 'require-corp', 'gzip', 'kept']);
  const part = await fetch(at + '/index.html', { headers: { Range: 'bytes=3-7' } });
  assert.deepEqual([part.status, await part.text()], [206, 'words']);
  assert.equal((await fetch(at + '/%2e%2e%2fetc')).status, 403);
  // no address stops the server
  const ask = (/** @type {string} */ where) => new Promise((done, fail) => {
    http.get({ host: '127.0.0.1', port, path: where, agent: false }, r => { r.resume(); r.on('end', () => done(r.statusCode)); }).on('error', fail);
  });
  assert.equal(await ask('//?demo=river'), 200);
  assert.equal(await ask('http://['), 400);
  assert.equal(await ask('/'), 200);
});
