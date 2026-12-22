#!/usr/bin/env node
// The listening page (docs/LISTENING-TESTS.md): hidden pairs, answered by ear, kept with the engine's revision.
//   node tools/listen.mjs                          go on with the newest unfinished session, or prepare one
//   node tools/listen.mjs flute nylon ...          prepare a session of these instruments and open it
//     --session NAME     one session by name (prepared if it is new)     --new      prepare one, whatever is unfinished
//     --before WHAT      the other engine: a git revision or a .wasm file (66d87bd0)
//     --now WHAT         the engine under test (this tree's)             --most N   at most N trials
//     --prepare          prepare only                                    --port N   (8788)
//   node tools/listen.mjs report [NAME ...] [--apply]                    what the answers say; --apply lets them move the weights
//   node tools/listen.mjs list
// Sessions hold recordings, so they live outside the repository, in ~/dev/stellate-ref/listening (or $STELLATE_LISTEN).
// The page is served to this machine only.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const home = () => resolve(process.env.STELLATE_LISTEN || join(homedir(), 'dev/stellate-ref/listening'));

/** A Python that has numpy and scipy. */
export function python() {
  for (const p of [process.env.S88_PY, join(root, 'build/work/py'), 'python3', join(homedir(), 'dev/stellate-voxml/build/vox-venv/bin/python')]) {
    if (!p) continue;
    if (spawnSync(p, ['-c', 'import numpy, scipy'], { stdio: 'ignore' }).status === 0) return p;
  }
  throw new Error('no Python with numpy and scipy: set S88_PY to one');
}
const py = (...a) => { const r = spawnSync(python(), [join(root, 'tools/model_lab/listen_session.py'), ...a], { stdio: 'inherit', cwd: root }); if (r.status) process.exit(r.status ?? 1); };

const read = dir => JSON.parse(readFileSync(join(dir, 'session.json'), 'utf8'));
/** A session's last answer to each trial. */
export function answered(dir) {
  const f = join(dir, 'answers.jsonl'), out = new Map();
  if (existsSync(f)) for (const l of readFileSync(f, 'utf8').split('\n')) if (l.trim()) { const a = JSON.parse(l); out.set(a.id, a); }
  return out;
}
const sessions = () => (existsSync(home()) ? readdirSync(home()) : []).filter(n => existsSync(join(home(), n, 'session.json')))
  .map(n => ({ name: n, dir: join(home(), n), at: statSync(join(home(), n, 'session.json')).mtimeMs })).sort((a, b) => b.at - a.at);

/** What the page is told: never which side is which, nor that a pair is a repeat or a check. */
export function told(s, done) {
  return { name: s.name, stop: s.stop, marks: s.marks, trials: s.trials.map(t => ({ id: t.id, label: t.label, what: t.what, ref: t.ref, a: t.a.file, b: t.b.file, done: done.has(t.id) })) };
}

/** The server for one session, on 127.0.0.1 alone. */
export function serve(dir, port = 8788) {
  const s = read(dir), trials = new Map(s.trials.map(t => [t.id, t])), clips = new Set(s.trials.flatMap(t => [t.ref, t.a.file, t.b.file]).filter(Boolean));
  const side = v => ['a', 'b', '?'].includes(v);
  const server = createServer((q, r) => {
    const send = (code, type, body) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:" }); r.end(body); };
    const { port: at } = server.address();
    if (![`127.0.0.1:${at}`, `localhost:${at}`].includes(q.headers.host)) return send(403, 'text/plain', 'this machine only');
    const path = q.url.split('?')[0];
    if (q.method === 'GET' && path === '/') return send(200, 'text/html; charset=utf-8', readFileSync(join(root, 'tools/listen/page.html')));
    if (q.method === 'GET' && path === '/session') return send(200, 'application/json', JSON.stringify(told(s, answered(dir))));
    if (q.method === 'GET' && path.startsWith('/audio/') && clips.has(path.slice(7))) return send(200, 'audio/wav', readFileSync(join(dir, 'audio', path.slice(7))));
    if (q.method === 'POST' && path === '/answer' && q.headers['content-type'] === 'application/json') {
      let body = '';
      q.on('data', d => { body += d; if (body.length > 1e4) q.destroy(); });
      q.on('end', () => {
        let a; try { a = JSON.parse(body); } catch { return send(400, 'text/plain', 'not JSON'); }
        const t = trials.get(a?.id);
        if (!t || !side(a.near) || !side(a.like)) return send(400, 'text/plain', 'not an answer');
        const marks = Object.fromEntries(['a', 'b'].map(k => [k, s.marks.filter(m => a.marks?.[k]?.includes?.(m))]));
        appendFileSync(join(dir, 'answers.jsonl'), JSON.stringify({ id: t.id, near: a.near, like: a.like, marks, seconds: +(+a.seconds || 0).toFixed(1), plays: +a.plays || 0, at: new Date().toISOString(),
          name: t.name, test: t.test, what: t.what, a: t.a.side, b: t.b.side, now: s.now, before: s.before }) + '\n');
        send(200, 'application/json', '{"ok":true}');
      });
      return;
    }
    send(404, 'text/plain', 'nothing here');
  });
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}

async function main() {
  const flag = {}, names = [], argv = process.argv.slice(2);
  while (argv.length) { const a = argv.shift(); if (['--session', '--before', '--now', '--most', '--port'].includes(a)) flag[a.slice(2)] = argv.shift(); else if (a.startsWith('--')) flag[a.slice(2)] = true; else names.push(a); }
  if (flag.help) return console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
  if (names[0] === 'list') { for (const s of sessions()) console.log(`${s.name.padEnd(28)} ${answered(s.dir).size} of ${read(s.dir).trials.length} answered`); return; }
  if (names[0] === 'report') {
    const L = names.length > 1 ? names.slice(1).map(n => join(home(), n)) : sessions().map(s => s.dir);
    if (!L.length || L.some(d => !existsSync(join(d, 'session.json')))) throw new Error('no such session in ' + home());
    return py('report', ...L, ...(flag.apply ? ['--apply'] : []));
  }
  if (flag.session && !/^[\w.-]+$/.test(flag.session)) throw new Error('a session name is letters, digits, dots and dashes');
  if ((home() + sep).startsWith(root + sep) || existsSync(join(home(), '.git'))) throw new Error('sessions hold recordings: keep them outside the repository');
  let dir = flag.session && join(home(), flag.session);
  if (!dir && !names.length && !flag.new) dir = sessions().find(s => answered(s.dir).size < read(s.dir).trials.length)?.dir;
  dir ??= join(home(), new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + (names.length ? '-' + names.slice(0, 3).join('-') : ''));
  if (!existsSync(join(dir, 'session.json'))) {
    mkdirSync(home(), { recursive: true });
    py('prepare', dir, ...names, ...['before', 'now', 'most'].flatMap(k => flag[k] ? ['--' + k, flag[k]] : []));
  }
  if (flag.prepare) return console.log(dir);
  const s = await serve(dir, +(flag.port ?? 8788)), url = `http://127.0.0.1:${s.address().port}/`;
  console.log(`${read(dir).name}: ${answered(dir).size} of ${read(dir).trials.length} answered. ${url}\nAnswers are kept as you go; stop with Ctrl-C. Then: node tools/listen.mjs report`);
  if (!flag.quiet && process.platform === 'darwin') execFileSync('open', [url]);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.code === 'EADDRINUSE' ? 'that port is in use: a page is open already, or choose another with --port' : e.message); process.exit(1); });
