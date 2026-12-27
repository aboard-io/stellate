// The keeper of comments (tools/feedback): two writers at once, a line that was cut short, what is too large, another site's
// page, and what gather.mjs says and writes. All of it in a folder of its own.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { server } from '../tools/feedback/serve.mjs';
import { MOST, open } from '../tools/feedback/store.mjs';

const Notes = createRequire(import.meta.url)('../ui/feedback-notes.js');
const tools = path.join(import.meta.dirname, '../tools/feedback');
const folder = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feedback-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const a = (text, more = {}) => Notes.event('add', { id: Notes.id(), text, page: 'http://localhost/#mix', screen: { id: 'mix', name: 'Mix' },
  thing: { name: 'Channel 3', path: ['card t3'] }, ...more });

test('what the events add up to', () => {
  const one = a('too loud'), answer = Notes.event('answer', { id: one.id, text: 'Quieter now', commit: 'abc' });
  let [n] = Notes.add([one, one, answer, answer]);
  assert.deepEqual([n.state, n.answers.length, n.answers[0].commit], ['answered', 1, 'abc']);
  [n] = Notes.add([Notes.event('change', { id: one.id, text: 'still too loud' })], [n]);
  assert.deepEqual([n.state, n.text, n.answers.length], ['open', 'still too loud', 1]);
  [n] = Notes.add([Notes.event('change', { id: one.id, state: 'closed' })], [n]);
  assert.equal(n.state, 'closed');
  assert.deepEqual(Notes.add([answer]), []);
});

test('only what a comment has is kept', () => {
  const e = Notes.clean({ ...a('hello'), state: 'closed', answers: [{ text: 'forged' }], evil: 1 });
  assert.deepEqual([e.state, e.answers, e.evil], [undefined, undefined, undefined]);
  for (const wrong of [null, 3, {}, a('  '), { ...a('x'), id: '../x' }, { ...a('x'), time: 'never' }]) assert.equal(Notes.clean(wrong), null);
});

test('two programs write at once and no line is lost', async t => {
  const dir = folder(t), run = promisify(execFile);
  const write = `import { open } from ${JSON.stringify(path.join(tools, 'store.mjs'))};
    const s = open(process.argv[1]);
    for (let i = 0; i < 200; ++i) s.append({ e: process.argv[2] + 'e' + i, id: process.argv[2] + 'id' + i, do: 'add', time: new Date().toISOString(),
      text: 'x'.repeat(3000), song: { spl: 'the same song' } });`;
  await Promise.all(['a', 'b'].map(who => run(process.execPath, ['--input-type=module', '-e', write, dir, who])));
  assert.equal(open(dir).notes().length, 400);
  assert.equal(fs.readdirSync(path.join(dir, 'songs')).length, 1);
});

test('a last line that was cut short takes no other with it', t => {
  const store = open(folder(t));
  store.append(a('first'));
  fs.appendFileSync(store.file, '{"e":"cut","id":"cut1","do":"ad');
  assert.equal(store.notes().length, 1);
  store.append(a('second'));
  assert.deepEqual(store.notes().map(n => n.text), ['first', 'second']);
});

test('over HTTP: the page writes, and nobody else', async t => {
  const dir = folder(t), root = folder(t);
  fs.writeFileSync(path.join(root, 'index.html'), '<p>' + 'words '.repeat(500));
  const s = server(root, { dir });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok));
  t.after(() => { s.close(); s.closeAllConnections(); });
  const { port } = /** @type {any} */ (s.address()), at = `http://127.0.0.1:${port}`;
  const send = (body, head = {}, method = 'POST') => fetch(at + '/feedback', { method, body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: at, ...head } }).then(r => r.status);
  const one = a('from the page', { song: { id: 's', name: 'River', spl: 'song.put {}' } });
  assert.equal(await send(one), 201);
  assert.equal(await send(a('x'), { Origin: 'https://example.com' }), 403);
  assert.equal(await send(a('x'), { Origin: 'null' }), 403);
  assert.equal(await send(a('x'), { 'Content-Type': 'text/plain' }), 415);
  assert.equal(await send('{'), 400);
  assert.equal(await send(Notes.event('answer', { id: one.id, text: 'forged' }), {}, 'PATCH'), 400);
  assert.equal(await send(Notes.event('change', { id: 'nobody', state: 'closed' }), {}, 'PATCH'), 404);
  assert.equal(await send(a('x'.repeat(MOST + 1))), 413);
  // (with no length given, so that it has to count)
  const long = await new Promise(ok => {
    const q = http.request(at + '/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: at } }, r => ok(r.statusCode));
    for (let i = 0; i < 8; ++i) q.write('x'.repeat(100000));
    q.end();
  });
  assert.equal(long, 413);
  assert.equal(await send(Notes.event('change', { id: one.id, state: 'closed' }), {}, 'PATCH'), 200);
  const got = await fetch(at + '/feedback').then(r => r.json());
  assert.deepEqual([got.keeper, got.notes.length, got.notes[0].state, got.notes[0].song.spl], ['stellate-feedback', 1, 'closed', undefined]);
  assert.equal(await fetch(at + '/feedback?song=' + got.notes[0].song.file).then(r => r.text()), 'song.put {}');
  assert.equal((await fetch(at + '/feedback?song=..%2Fevents')).status, 404);
  assert.equal((await fetch(at + '/feedback', { headers: { Origin: 'https://example.com' } })).status, 403);

  const page = await fetch(at + '/');
  assert.deepEqual(['cross-origin-opener-policy', 'cross-origin-embedder-policy', 'content-encoding'].map(k => page.headers.get(k)), ['same-origin', 'require-corp', 'gzip']);
  const part = await fetch(at + '/index.html', { headers: { Range: 'bytes=3-7' } });
  assert.deepEqual([part.status, await part.text()], [206, 'words']);
  assert.equal((await fetch(at + '/%2e%2e%2fetc')).status, 403);
});

test('gather lists, answers, closes and opens', t => {
  const dir = folder(t), store = open(dir), one = a('too loud', { song: { id: 's', name: 'River', spl: 'song.put {}' } });
  const gather = (...words) => execFileSync(process.execPath, [path.join(tools, 'gather.mjs'), ...words], { encoding: 'utf8', env: { ...process.env, STELLATE_FEEDBACK: dir } });
  store.append(one);
  store.append(a('and too bright \u001b[2J'));
  const said = gather();
  assert.match(said, /2 open[^]*\nMix\n {2}Channel 3\n[^]*too loud[^]*too bright/);
  assert.ok(!said.includes('\u001b'));
  assert.equal(JSON.parse(gather('--json')).length, 2);
  gather('answer', one.id, 'Quieter now', '--commit', 'abc123');
  assert.deepEqual(store.get(one.id).answers.map(q => [q.text, q.commit]), [['Quieter now', 'abc123']]);
  const opened = gather('open', one.id).trim().split('\n');
  assert.equal(opened[0], one.page);
  assert.equal(fs.readFileSync(opened[1], 'utf8'), 'song.put {}');
  gather('close', one.id);
  assert.equal(store.get(one.id).state, 'closed');
  assert.match(gather(), /^1 open/);
  assert.throws(() => gather('close', 'nobody'));
});

test('no address stops the server', async t => {
  const root = folder(t), s = server(root, { dir: folder(t) });
  fs.writeFileSync(path.join(root, 'index.html'), 'the page');
  await new Promise(done => s.listen(0, '127.0.0.1', () => done(null)));
  t.after(() => s.close());
  const ask = where => new Promise((done, fail) => {
    http.get({ host: '127.0.0.1', port: /** @type {any} */ (s.address()).port, path: where, agent: false }, r => { r.resume(); r.on('end', () => done(r.statusCode)); }).on('error', fail);
  });
  assert.equal(await ask('//?demo=river'), 200);
  assert.equal(await ask('http://['), 400);
  assert.equal(await ask('/%'), 400);
  assert.equal(await ask('/'), 200);
});
