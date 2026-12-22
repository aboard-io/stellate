// The listening page's command and the hearing score (docs/LISTENING-TESTS.md), on made-up sound: no recordings are read.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answered, python, serve, told } from '../tools/listen.mjs';
import { render, root } from '../tools/listen/render.mjs';

let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const tmp = mkdtempSync(join(tmpdir(), 'listening')), dir = join(tmp, 'one');
try {
  // the engine's renders: a model sounds, and the same job twice is the same sound
  const job = i => ({ out: join(tmp, i + '.f32'), preset: 'Trumpet, model', notes: [[.01, 60, 80, .4]], secs: .5 });
  await render({ jobs: [job(0), job(1)] }, 1);
  const [x, y] = [0, 1].map(i => readFileSync(job(i).out)), f = new Float32Array(x.buffer, x.byteOffset, x.length / 4);
  check(f.some(v => Math.abs(v) > .001), 'a preset is played'); check(x.equals(y), 'and played alike twice');

  // a session: what the page is told, what it may send, and what is kept
  mkdirSync(join(dir, 'audio'), { recursive: true });
  const rev = r => ({ rev: r, sha: r, stale: false }), side = (file, side) => ({ file, side });
  const trial = (i, more) => ({ id: 't' + i, test: 'change', kind: 'note', name: 'flute', label: 'Flute', family: 'winds', what: 'One note', key: 60, ref: i + 'r.wav', a: side(i + 'a.wav', i % 2 ? 'now' : 'before'), b: side(i + 'b.wav', i % 2 ? 'before' : 'now'), flip: false, of: null, terms: { now: { tone: 1 }, before: { tone: 4 } }, ...more });
  const trials = [trial(0), trial(1), trial(2, { test: 'real', ref: null, a: side('2a.wav', 'recording') }), trial(3, { test: 'same', a: side('3a.wav', 'now') }), trial(4, { of: 't0', a: side('4a.wav', 'now'), b: side('4b.wav', 'before') })];
  const S = { v: 1, name: 'one', stop: 12, marks: ['attack', 'tone'], now: rev('new'), before: rev('old'), trials };
  writeFileSync(join(dir, 'session.json'), JSON.stringify(S));
  for (const t of trials) for (const c of [t.ref, t.a.file, t.b.file]) if (c) writeFileSync(join(dir, 'audio', c), 'x');
  const s = await serve(dir, 0), at = `http://127.0.0.1:${s.address().port}`, post = (b, type = 'application/json') => fetch(at + '/answer', { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(b) }).then(r => r.status);
  const seen = await (await fetch(at + '/session')).text();
  check(!/before|"now"|recording"|"same"|"of"|flip|terms|"test"/.test(seen), 'the page is not told which side is which, nor what is a check');
  check(s.address().address === '127.0.0.1', 'it listens to this machine only');
  check(await new Promise(ok => get({ host: '127.0.0.1', port: s.address().port, path: '/session', headers: { host: 'elsewhere.test' } }, r => ok(r.statusCode))) === 403, 'and refuses another name');
  check((await fetch(at + '/audio/0a.wav')).status === 200 && (await fetch(at + '/audio/..%2Fsession.json')).status === 404 && (await fetch(at + '/audio/x.wav')).status === 404, 'it gives out the clips and nothing else');
  check(await post({ id: 't0', near: 'c', like: 'a' }) === 400 && await post({ id: 'tx', near: 'a', like: 'a' }) === 400 && await post({ id: 't0', near: 'a', like: 'a' }, 'text/plain') === 404, 'what is no answer is refused');
  await post({ id: 't0', near: 'a', like: 'a' }); await post({ id: 't0', near: 'b', like: '?', marks: { a: ['tone', 'rubbish'] } });
  for (const [id, near] of [['t1', 'a'], ['t2', 'a'], ['t3', '?'], ['t4', 'a']]) await post({ id, near, like: near });
  s.close();
  const A = answered(dir), a = A.get('t0');
  check(A.size === 5 && a.near === 'b' && a.b === 'now' && a.now.rev === 'new' && a.before.rev === 'old', 'the last answer stands, with its sides and both revisions'); check(a.marks.a.join() === 'tone', 'and the marks it knows');
  check(told(S, A).trials.every(t => t.done), 'a session goes on from where it stopped');

  let py; try { py = python(); } catch { console.log('skip the score and the report: no Python with numpy and scipy'); }
  if (py) {
    const r = spawnSync(py, [join(root, 'tools/model_lab/listen_session.py'), 'report', dir], { encoding: 'utf8' });
    check(/Flute +2\.0 of 2 /.test(r.stdout) && /no difference heard in 1 of 1/.test(r.stdout) && /same side chosen in 1 of 1/.test(r.stdout) && /too few to say/.test(r.stdout) && /stay as they are/.test(r.stdout), 'the report counts, and does not claim much');
    if (r.status) console.log(r.stdout, r.stderr);
    const t = spawnSync(py, [join(root, 'tools/model_lab/test_hearing_score.py')], { encoding: 'utf8' }); process.stdout.write(t.stdout); if (t.status) { process.stdout.write(t.stderr); ++failures; }
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(failures ? 1 : 0);
