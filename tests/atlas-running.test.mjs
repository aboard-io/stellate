// No child processes, git, sockets or real clocks. MIT
import assert from 'node:assert/strict';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { test } from 'node:test';
import path from 'node:path';
import { createScanner, duration } from '../tools/atlas/running.mjs';
import { createAtlas } from '../tools/atlas/server.mjs';
import { indexTree } from '../tools/atlas/spaces/tree.mjs';
import * as People from '../ui/lib/atlas/people-view.js';
import * as Marks from '../ui/lib/atlas/marks.js';
import * as Scope from '../ui/lib/atlas/scope.js';

/** @typedef {import('../tools/atlas/running.mjs').System} System @typedef {import('../ui/lib/atlas/people-view.js').State} State */
/** @typedef {Parameters<typeof createScanner>[0]} Index */
/** @typedef {Parameters<typeof Marks.build>[0][number]} Shown @typedef {import('../ui/lib/atlas/index.js').Doing} Doing */

const start = Date.UTC(2026, 0, 1);
const now = start + 240000;
const trees = [{ path: '/repo', branch: 'main' }, { path: '/other tree', branch: 'topic' }];
const parent = { id: 'system', name: 'System' };
const files = ['server.js', 'my test.mjs', 'app.py', 'bin/app', 'build.sh',
  'tools/atlas/server.mjs', 'tsserver.js', 'escape.js'];
/** (a made-up space, with its things as the files of a repository that is not there) */
const tree = indexTree({ title: parent.name, likes: [], things: files.map(name => ({ id: 'f:' + name, name, kind: 'code' })) });
const fileNodes = new Map([...tree.nodes.values()].filter(n => n.kind === 'code').map(n => [n.name, n]));
/** @type {Index} */ const index = { ...tree, root: '/repo', realRoot: '/repo', fileNodes };
const secret = 'private-key-NOT-FOR-ATLAS';
const outside = '/private/elsewhere';
const hostile = ' --password=' + secret + ' ' + outside + '/app.py $(echo git) <script>';
/** @param {number} pid @param {string} args */
function row(pid, args, at = start, comm = path.basename(args.split(' ')[0] ?? '')) {
  const time = new Date(at).toUTCString().split(' ');
  const date = ['Thu', 'Jan', ' 1', time[4], '2026'].join(' ');
  return '  501 ' + pid + ' ' + date + ' S+ ' + comm + '  ' + args;
}
/** @param {string[]} lines @param {string | Error} folders */
function reader(lines = [], folders = '') {
  /** @type {[bin: string, args: readonly string[], timeout: number][]} */ const calls = [];
  /** @type {System & { calls: typeof calls, lines: string[] }} */
  const system = {
    uid: 501, self: 99, platform: 'darwin', calls, lines,
    async cwd() { throw new Error('not here'); },
    async read(bin, args, timeout) {
      calls.push([bin, args, timeout]);
      if (bin === '/bin/ps') return system.lines.join('\n');
      if (folders instanceof Error) throw folders;
      return folders;
    },
    async realpath(file) {
      return file.endsWith('/escape.js') ? outside + '/server.js' : path.normalize(file);
    },
    async executable(file) { return file.endsWith('/bin/app'); }
  };
  return system;
}
/** An answer that goes nowhere: what is sent is kept, and what is written of a stream goes to wire */
class Answer extends ServerResponse {
  code = 0;
  text = '';
  /** @type {import('node:http').OutgoingHttpHeaders} */ headers = {};
  /** @type {string[]} */ wire = [];
  /** @override @param {number} code @param {(string | import('node:http').OutgoingHttpHeaders | import('node:http').OutgoingHttpHeader[] | undefined)[]} rest */
  writeHead(code, ...rest) {
    const [headers] = rest;
    assert(typeof headers === 'object' && !Array.isArray(headers));
    this.code = code;
    this.headers = headers;
    return this;
  }
  /** (all that is answered here is JSON) @override @param {unknown[]} data */
  end(...data) { this.text = String(data[0]); JSON.parse(this.text); return this; }
  /** @override @param {unknown[]} data */
  write(...data) { this.wire.push(String(data[0])); return true; }
}
const noSecrets = (/** @type {unknown} */ data) => assert.doesNotMatch(JSON.stringify(data),
  /private-key|password|elsewhere|<script>|echo git|\/repo|other tree|\bpid\b/);

test('only a real indexed entry file, both worktrees, no argument or external path', async () => {
  const system = reader([
    row(1, 'node --test my test.mjs' + hostile),
    row(2, '/bin/node "my test.mjs"' + hostile),
    row(3, 'python3 /other tree/app.py' + hostile),
    row(4, 'zsh build.sh' + hostile),
    row(5, '/repo/bin/app' + hostile),
    row(6, 'node /repo/escape.js'),
    row(7, 'node /repo2/server.js'),
    row(8, 'node /repo/not-indexed.js /repo/server.js'),
    row(9, 'node server.js'), // no cwd
    row(10, 'node /repo/server.js').replace('501', '502'),
    row(11, 'node /repo/server.js').replace('S+', 'Z'),
    row(99, 'node /repo/server.js'),
    ...['git show', 'vim', 'grep', 'sh', 'bash -c', 'zsh', 'node -e', 'node --eval',
      'node --require', 'python -c', 'node /repo/tsserver.js', 'node tools/atlas/server.mjs',
      'node /repo/tools/atlas/server.mjs', 'node -p', 'node -'].map((cmd, i) =>
        row(20 + i, cmd + ' /repo/server.js' + hostile)),
    row(60, 'node /repo/server.js', start, 'vim')
  ], 'p1\nfcwd\nn/repo\np2\nn/other tree\np4\nn/repo\n');
  const scan = createScanner(index, system);
  const first = await scan(trees, now);
  assert.deepEqual(first.running.map(d => [d.who, d.id, d.branch]), [
    ['node', 'f:my test.mjs', 'main'], ['node', 'f:my test.mjs', 'topic'],
    ['python', 'f:app.py', 'topic'], ['zsh', 'f:build.sh', 'main'], ['app', 'f:bin/app', 'main']
  ]);
  const [ps, lsof] = system.calls;
  assert(ps);
  assert.deepEqual(lsof, ['/usr/sbin/lsof', ['-a', '-d', 'cwd', '-Fn', '-p', '1,2,4,9'], 2000]);
  assert.equal(ps[2], 2000);
  assert.deepEqual(ps[1].slice(1, 3), ['-U', '501']);
  assert.deepEqual(await scan(trees, now + 10000), first);
  assert.equal(system.calls.length, 3);
  noSecrets(first);
  assert.ok(!JSON.stringify(system.calls).includes(secret));
  system.lines = [];
  const last = await scan(trees, now + 20000);
  assert.equal(last.stopped.length, 5);
  noSecrets(last);
});

test('reuse, a short run between polls and exactly one stop per observed run', async () => {
  const system = reader([row(7, 'node server.js'), row(8, 'node server.js', now - 2900)], 'p7\nn/repo');
  const scan = createScanner(index, system);
  assert.equal((await scan(trees, now)).running.length, 1);
  system.lines = [row(7, 'python app.py', now + 1000)];
  const next = await scan(trees, now + 3000);
  assert.equal(next.running.length, 0);
  assert.deepEqual(next.stopped.map(d => d.what), ['stopped after 4 min']);
  assert.deepEqual([9e3, 36e5, 6472 * 6e4, 25 * 36e5].map(duration), ['9 s', '1 h 0 min', '4 days 11 h', '1 day 1 h']);
  const reused = await scan(trees, now + 6000);
  assert.equal(reused.running[0]?.who, 'python');
  assert.equal(reused.stopped.length, 0);
  assert.equal(system.calls.filter(c => c[0].endsWith('lsof')).length, 2);
  system.lines = [];
  assert.equal((await scan(trees, now + 9000)).stopped.length, 1);
  assert.deepEqual(await scan(trees, now + 12000), { running: [], stopped: [] });
});

test('missing or timed out lsof cannot make a relative path match', async () => {
  for (const code of ['ENOENT', 'ETIMEDOUT']) {
    const failure = Object.assign(new Error(secret), { code });
    const system = reader([row(1, 'node server.js'), row(2, 'node /repo/server.js')], failure);
    const scan = createScanner(index, system);
    const result = await scan(trees, now);
    assert.equal(result.running.length, 1);
    assert.equal(system.calls[1]?.[2], 2000);
    noSecrets(result);
  }
});

test('Linux uses the process folder and keeps quiet when it is gone', async () => {
  const system = reader([1, 2, 3].map(i => row(i, 'node ../server.js')));
  system.platform = 'linux';
  system.cwd = async pid => {
    if (pid === 3) throw new Error(secret);
    return pid === 1 ? '/repo/bin' : outside;
  };
  const scan = createScanner(index, system);
  const result = await scan(trees, now);
  assert.equal(system.calls.length, 1);
  assert.equal(result.running.length, 1);
  noSecrets(result);
});

test('marks, count and scopes outlast edits, stopped runs leave no mark', async () => {
  const scan = createScanner(index, reader([row(1, 'node /repo/server.js' + hostile)]));
  const { running } = await scan(trees, now);
  const [run] = running;
  assert(run);
  /** @type {State} */ const state = { me: '', news: running, people: [], notes: [], presence: [] };
  const marks = People.bundle(state, { now });
  assert.equal(marks[0]?.label, 'running 4 min · main');
  /** @type {Shown} */ const face = { id: 'f:server.js', x: 0, y: 0, w: 340, h: 280, name: 'server.js', kind: 'code', chunk: 'system', i: 1,
    depth: 1, near: false, more: 0, up: 'system', size: 0, note: '' };
  const measure = (/** @type {string} */ s) => s.length * .6;
  const drawn = Marks.build([face], { w: 390, h: 844 }, {
    company: marks, list: [], measure
  });
  assert.ok(drawn.ops.some(op => op.op === 'text' && op.text === marks[0]?.label));
  state.news = [...running, { ...run, branch: 'topic' }];
  const [together] = People.bundle(state, { now });
  assert.equal(together?.label, '2 running 4 min');
  const visible = People.outline(state.news, new Map(), 'system', now, [{ ...face, path: [parent] }]);
  assert.equal(visible.get('system'), '2 running');
  const paths = new Map([[face.id, ['folder', 'system']]]);
  const visiblePath = [{ ...face, path: [{ id: 'system~tall' }] }];
  const text = People.outline(state.news, paths, 'system~tall', now, visiblePath);
  assert.match(text.get(face.id) ?? '', /node running 4 min · main, node running 4 min · topic/);
  assert.equal(text.get('folder'), '2 running');
  assert.equal(text.get('system~tall'), '2 running');
  const [group] = People.bundle(state, { now, shown: [parent], ancestor: () => parent.id });
  assert.equal(group?.label, '2 running');
  const summary = People.summary(group, String, String, now);
  assert.match(summary.groups[1]?.when ?? '', /topic/);
  assert.deepEqual(People.bundle(state, { quiet: true }), []);
  state.news = [{ ...run, verb: 'done' }];
  assert.deepEqual(People.bundle(state, { now }), []);
  const stopped = Marks.build([face], { w: 390, h: 844 }, { list: [], measure, doing: state.news, now });
  assert.equal(stopped.marks.length, 0);
  /** @type {Parameters<typeof Scope.matchStatic>[0]['items']} */ const items = [
    { ...parent, lower: 'system', relLower: '', kind: 'system', parent: -1 },
    { id: face.id, name: face.name, lower: face.name, relLower: face.name, kind: face.kind, parent: 0 }];
  for (const s of [{ running: true }, { doing: true }]) {
    assert.deepEqual(Scope.matchStatic({ items }, s, { running }).ids, [face.id]);
    assert.equal(Scope.matchStatic({ items }, s).total, 0);
  }
  noSecrets([marks, drawn, summary]);
});

test('connected readers, backoff, news permission, ephemeral runs and durable stops', async t => {
  let clock = 0;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(performance, 'now', () => clock);
  async function advance(/** @type {number} */ ms) {
    clock += ms;
    t.mock.timers.tick(ms);
    await new Promise(resolve => setImmediate(resolve));
  }
  const system = reader([row(7, 'node /repo/server.js' + hostile)]);
  const app = createAtlas({ index, watch: false, memory: true, now: () => now + clock,
    watchRunning: true, processReader: system });
  t.after(() => app.close());
  const { live } = app;
  const guest = live.createInvite('owner', { name: 'Visitor', role: 'guest' });
  assert(guest.ok);
  const seq = live.seq;
  /** @type {Record<string, string>} */ const headers = { host: 'localhost', 'x-forwarded-for': 'example' };
  const auth = { ...headers, authorization: 'Bearer ' + guest.token };
  /** @type {string[]} */ const wire = [];
  /** @param {string} url @param {Record<string, string>} h */
  async function get(url, h = auth) {
    // (a socket that is never opened)
    const req = Object.assign(new IncomingMessage(new Socket()), { url, method: 'GET', headers: h });
    const res = new Answer(req);
    res.wire = wire;
    await app.atlas(req, res);
    return res;
  }
  const news = async () => { /** @type {Doing[]} */ const l = JSON.parse((await get('/atlas/news')).text); return l; };
  /** @param {string} url @param {Record<string, string>} [h] */
  const found = async (url, h) => {
    const { text, headers } = await get(url, h);
    /** @type {import('../ui/lib/atlas/index.js').Found} */ const body = JSON.parse(text);
    return { headers, body };
  };
  await advance(5000);
  assert.equal(system.calls.length, 0);
  assert.equal((await get('/atlas/live', headers)).code, 401);
  const connection = await get('/atlas/live');
  assert.equal(connection.code, 200);
  await advance(1);
  assert.equal(system.calls.length, 1);
  assert.equal(live.seq, seq);
  assert.equal(live.news(now).length, 1);
  assert.equal((await get('/atlas/news', headers)).code, 401);
  assert.equal((await news())[0]?.who, 'node');
  for (const q of ['running', 'doing']) {
    const url = '/atlas/scope?' + q + '=1';
    assert.equal((await found(url, headers)).body.total, 0);
    const result = await found(url);
    assert.equal(result.body.under['system'], 1);
    assert.equal(result.headers['ETag'], undefined);
    assert.match(String(result.headers['Cache-Control'] ?? ''), /no-store/);
  }
  await advance(2999);
  assert.equal(system.calls.length, 1);
  /** @type {PromiseWithResolvers<string>} */ const pending = Promise.withResolvers();
  const read = system.read, slow = t.mock.fn(() => pending.promise);
  system.read = slow;
  await advance(1);
  await advance(5000);
  assert.equal(slow.mock.callCount(), 1);
  pending.reject(new Error(secret));
  await advance(0);
  assert.equal(live.seq, seq);
  assert.equal(live.news().length, 1);
  system.read = read;
  await advance(3000);
  assert.equal(system.calls.length, 1);
  await advance(42000);
  assert.equal(system.calls.length, 2);
  assert.equal(live.seq, seq);
  assert.equal(wire.filter(line => line.includes('event: doing')).length, 1);
  system.lines = [];
  await advance(3000);
  await advance(3000);
  assert.equal(live.seq, seq + 1);
  assert.equal(live.news()[0]?.what, 'stopped after 5 min');
  assert.equal(live.missed(seq).items.length, 1);
  assert.equal((await found('/atlas/scope?running=1')).body.total, 0);
  assert.equal(wire.filter(line => line.includes('event: doing')).length, 2);
  noSecrets([wire, live.news(), live.missed(0), live.people(), live.stats(), live.store.listDoing()]);
  connection.emit('close');
  const before = system.calls.length;
  await advance(60000);
  assert.equal(system.calls.length, before);
});
