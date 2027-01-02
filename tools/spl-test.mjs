#!/usr/bin/env node
// SPL's own tests: every `test "name" ... end` in ui/spl/**/*.test.spl and in the scripts beside them
// (docs/SPL-TESTS.md).
//
//   node tools/spl-test.mjs                 all of them, on most of the cores
//   node tools/spl-test.mjs theory          a file's, by its name or a part of its path
//   node tools/spl-test.mjs "a fifth up"    the tests whose names have these words, or "/a pattern/"
//   node tools/spl-test.mjs my.test.spl     a file of your own, wherever it is
//     --list        say what there is, run nothing        --watch     run again what an edit can break
//     --json FILE   what each test came to, as JSON       --seed N    the tries a failure printed, again
//     --tries N     how many tries a test FOR ANY has     --jobs N    how many at once
//     --if-any      no such test is no failure            --limit S   seconds a test may take (30)
//     --some [N]    of each table over 60 rows, one row in four: another quarter each day, or the Nth
//     --coverage    what no test touches                  --write     put right tests.json and the known gaps
//
// A run of everything also says what no test touches, and fails when something new is not in
// tools/spl-untested.json: that list may only get shorter. Prints what failed and the time taken; exits 1 on
// a failure.
import { fork } from 'node:child_process';
import { existsSync, readFileSync, statSync, watch, writeFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, SPL, index, reader, testFiles } from './spl_tests.mjs';
import { gaps, report } from './spl_coverage.mjs';

const argv = process.argv.slice(2);
if (argv.includes('--help')) {
  const own = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  console.log(own.slice(1, own.findIndex(l => l && !/^(#!|\/\/)/.test(l))).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
// (piped into something that stopped reading, as head does)
process.stdout.on('error', () => process.exit(0));
/** @param {string} name */ const flag = name => argv.includes('--' + name);
/** @param {string} name */ const option = name => {
  const i = argv.indexOf('--' + name);
  return i < 0 ? undefined : argv[i + 1];
};
const VALUED = ['--json', '--seed', '--tries', '--jobs', '--limit', '--some'];
/** which quarter of the long tables a quick run plays: the day's, so four days play them all */
const EVERY = flag('some') ? 4 : 1,
  some = Number(option('some')),
  TURN = (Number.isInteger(some) ? some : Math.floor(Date.now() / 864e5)) % EVERY;
const names = argv.filter((a, i) => !a.startsWith('--') && (!VALUED.includes(argv[i - 1]) || (argv[i - 1] === '--some' && !/^\d+$/.test(a))));
const num = (/** @type {string} */ name) => (option(name) === undefined ? undefined : Number(option(name)));
/**
 * how long one test may take before it is stopped, however it is stuck; a table's row begins again from
 * nothing
 */
const LIMIT = (num('limit') || 30) * 1000;
/** a table longer than this goes back to be shared out */
const BUDGET = 1200;

/** @typedef {{ file: string, test: string, line: number, from?: number, to?: number }} Job */

/**
 * what was asked for: files and tests
 * @returns {{ jobs: Job[], errors: string[], files: string[], all: boolean }}
 */
function find() {
  const T = reader(),
    own = names.filter(n => /\.spl$/.test(n) && existsSync(resolve(n))).map(n => relative(ROOT, resolve(n)));
  const words = names.filter(n => !own.includes(relative(ROOT, resolve(n))));
  const patterns = words.map(w => (/^\/.*\/$/.test(w) ? new RegExp(w.slice(1, -1)) : w.toLowerCase()));
  const files = own.length ? own : testFiles(),
    out = /** @type {Job[]} */ ([]),
    errors = [];
  const hits = (/** @type {string | RegExp} */ p, /** @type {string} */ s) =>
    typeof p === 'string' ? s.toLowerCase().includes(p) : p.test(s);
  for (const file of files) {
    const read = T.read(readFileSync(join(ROOT, file), 'utf8')),
      short = relative(join(ROOT, 'ui/spl'), join(ROOT, file));
    const whole = !patterns.length || patterns.some(p => hits(p, short));
    if (read.error) {
      if (whole) errors.push(`${file}:${read.error.line}: ${read.error.error}`);
      continue;
    }
    for (const t of read.tests)
      if (whole || patterns.some(p => hits(p, t.name))) out.push({ file, test: t.name, line: t.line });
  }
  return { jobs: out, errors, files, all: !names.length };
}

/** every job, on as many machines as there are hands; what each test came to, its table's parts put together
 * @param {Job[]} jobs @param {(r: any) => void} tell */
async function run(jobs, tell) {
  const free = Math.max(2, cpus().length - 2 - Math.floor(loadavg()[0] / 3));
  const hands = num('jobs') || Math.min(12, free),
    queue = jobs.slice(),
    touched = new Set();
  /** @type {Map<string, any>} */ const open = new Map(),
    done = [];
  const keyOf = (/** @type {Job} */ j) => j.file + '|' + j.test;
  for (const j of jobs) open.set(keyOf(j), { ...j, parts: 1, result: null });
  // the last to be handed out waits until every part is in: a table may still come back to be shared
  let busy = 0;
  /** @type {(() => void)[]} */ const waiting = [];
  const wake = () => {
    while (waiting.length) waiting.shift()?.();
  };
  /** @param {Job} job @param {any} result */
  const finish = (job, result) => {
    const o = open.get(keyOf(job)),
      was = o.result;
    if (!was) o.result = result;
    else {
      for (const k of ['cases', 'expects', 'ms']) was[k] += result[k];
      was.ok = was.ok && result.ok;
      was.failures.push(...result.failures);
    }
    if (result.next) {
      // the rest of the table, in as many parts as there are hands with nothing to do
      const to = job.to ?? result.of,
        left = to - result.next,
        share = Math.max(1, hands - busy - queue.length + 1);
      const parts = Math.min(left, share),
        size = Math.ceil(left / parts);
      for (let at = result.next; at < to; at += size) {
        queue.push({ ...job, from: at, to: Math.min(to, at + size) });
        ++o.parts;
      }
    }
    if (--o.parts) return;
    const r = { file: o.file, ...o.result, next: undefined };
    r.failures.sort((/** @type {any} */ a, /** @type {any} */ b) => (a.at || 0) - (b.at || 0));
    done.push(r);
    tell(r);
  };
  const hand = async () => {
    /** @type {import('node:child_process').ChildProcess | null} */ let child = null;
    const start = () =>
      new Promise((yes, no) => {
        child = fork(join(ROOT, 'tools/spl-test-worker.js'), [], { cwd: ROOT, serialization: 'advanced' });
        child.once('message', yes);
        child.once('exit', code => no(new Error('a machine to test on did not start (' + code + ')')));
      });
    while (true) {
      const job = queue.shift();
      if (!job) {
        // (nothing to do now: a long table may still send its rest back)
        if (!busy) break;
        await new Promise(r => {
          waiting.push(() => r(null));
        });
        continue;
      }
      ++busy;
      if (!child) await start();
      const got = await new Promise(yes => {
        const c = /** @type {import('node:child_process').ChildProcess} */ (child);
        const end = (/** @type {any} */ m) => {
          clearTimeout(timer);
          c.removeListener('message', end);
          c.removeListener('exit', gone);
          yes(m);
        };
        const gone = () => {
          child = null;
          end({ lost: 'the machine it ran on stopped' });
        };
        const timer = setTimeout(() => {
          c.removeListener('exit', gone);
          c.kill('SIGKILL');
          child = null;
          end({ lost: `it did not end in ${LIMIT / 1000} seconds` });
        }, LIMIT);
        c.on('message', end);
        c.on('exit', gone);
        c.send({ ...job, budget: BUDGET, every: EVERY, turn: TURN, seed: num('seed'), tries: num('tries') });
      });
      --busy;
      for (const t of got.touched || []) touched.add(t);
      const lost = {
        name: job.test,
        line: job.line,
        ok: false,
        cases: 0,
        of: 1,
        expects: 0,
        ms: LIMIT,
        failures: [{ line: job.line, error: got.lost }],
      };
      finish(job, got.result || lost);
      wake();
    }
    /** @type {any} */ (child)?.kill();
    wake();
  };
  await Promise.all(Array.from({ length: hands }, hand));
  return { done, touched, hands };
}

const plural = (/** @type {number} */ n, /** @type {string} */ what) =>
  n.toLocaleString('en') + ' ' + what + (n === 1 ? '' : 's');

/** @param {{ jobs: Job[], errors: string[], all: boolean }} found */
async function once({ jobs, errors, all }) {
  const t0 = performance.now(),
    T = reader();
  for (const e of errors) console.log('FAIL  ' + e);
  if (!jobs.length) {
    // (--if-any: asked for by a pattern that may name tests of another kind)
    if (flag('if-any') && !errors.length) return true;
    console.log(errors.length ? '' : 'No test is called ' + names.join(' '));
    return false;
  }
  const { done, touched, hands } = await run(jobs, r => {
    if (!r.ok || jobs.length <= 12) console.log(T.say(r, r.file).join('\n'));
  });
  const bad = done.filter(r => !r.ok),
    secs = (performance.now() - t0) / 1000;
  const cases = done.reduce((n, r) => n + r.cases, 0),
    expects = done.reduce((n, r) => n + r.expects, 0);
  let ok = !bad.length && !errors.length;
  // (what no test touches can only be told when everything ran)
  const cover = EVERY > 1 ? null : all || flag('coverage') ? report(touched) : null;
  if (EVERY > 1)
    console.log(`\nof each long table one row in ${EVERY}, the quarter --some ${TURN}. Without --some it is every row`);
  if (cover && all) {
    if (flag('write') && ok) cover.write();
    const g = gaps(cover);
    console.log('\n' + cover.lines(flag('coverage')).join('\n'));
    for (const l of g.lines) console.log(l);
    ok = ok && g.ok;
  } else if (cover) console.log('\n' + cover.lines(false).join('\n'));
  const slow = done
    .filter(r => r.ms > 4000)
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 5);
  if (all && slow.length)
    console.log(
      '\nlongest: ' + slow.map(r => `${r.name} (${(r.ms / 1000).toFixed(1)} s of work)`).join(', '),
    );
  console.log(
    `\nspl: ${done.length - bad.length} of ${plural(done.length, 'test')} passed` +
      ` (${plural(cases, 'case')}, ${plural(expects, 'expect')})` +
      ` in ${secs.toFixed(1)} s on ${hands} at once`,
  );
  const json = option('json');
  if (json)
    writeFileSync(
      json,
      JSON.stringify(
        { ok, seconds: +secs.toFixed(2), tests: done, errors, coverage: cover?.data },
        null,
        1,
      ) + '\n',
    );
  return ok;
}

if (flag('write')) index({ write: true });
const found = find();
if (flag('list')) {
  let last = '';
  for (const j of found.jobs) {
    if (j.file !== last) console.log((last ? '\n' : '') + j.file);
    last = j.file;
    console.log(`  ${String(j.line).padStart(4)}  ${j.test}`);
  }
  console.log(
    `\n${plural(found.jobs.length, 'test')} in ${plural(new Set(found.jobs.map(j => j.file)).size, 'file')}`,
  );
} else if (flag('watch')) {
  await once(found);
  console.log('\nwatching ui/spl (stop with control C)');
  /** @type {Set<string>} */ let changed = new Set();
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let soon;
  let running = false;
  const again = async () => {
    if (running || !changed.size) return;
    running = true;
    const now = [...changed];
    changed = new Set();
    // what an edit can break: its own tests, and the files that use it, near or far
    const near = affected(now),
      all = find(),
      jobs = all.jobs.filter(j => near.has(j.file));
    console.log('\n' + now.join(', ') + (jobs.length ? '' : ': no test looks at it'));
    const bad = all.errors.filter(e => near.has(e.split(':')[0]));
    if (jobs.length || bad.length) await once({ jobs, errors: bad, all: false });
    running = false;
    again();
  };
  watch(SPL, { recursive: true }, (_e, f) => {
    if (!f || !String(f).endsWith('.spl')) return;
    changed.add('ui/spl/' + f);
    clearTimeout(soon);
    soon = setTimeout(again, 150);
  });
} else process.exit((await once(found)) ? 0 : 1);

/** the test files an edit to these can break @param {string[]} edited */
function affected(edited) {
  const libOf = (/** @type {string} */ f) =>
    f.replace(/^ui\/spl\/libraries\//, '').replace(/(\.test)?\.spl$/, '');
  const uses = (/** @type {string} */ f) =>
    [...readFileSync(f, 'utf8').matchAll(/^\s*use\s+"([^"]+)"/gm)].map(m => m[1]);
  const hit = new Set(edited.filter(f => f.startsWith('ui/spl/libraries/')).map(libOf)),
    out = new Set(edited);
  for (const f of edited) out.add(f.replace(/\.spl$/, '.test.spl'));
  const reaches = (/** @type {string} */ path, seen = new Set()) => {
    if (seen.has(path) || !existsSync(path) || !statSync(path).isFile()) return false;
    seen.add(path);
    return uses(path).some(u => hit.has(u) || reaches(join(SPL, 'libraries', u + '.spl'), seen));
  };
  for (const f of testFiles()) if (hit.size && reaches(join(ROOT, f))) out.add(f);
  // (a script of another kind is looked at by the laws of its kind)
  for (const f of edited)
    if (!f.startsWith('ui/spl/libraries/')) out.add('ui/spl/tests/' + f.split('/')[2] + '.test.spl');
  return out;
}
