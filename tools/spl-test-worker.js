// One of the hands of tools/spl-test.mjs: a machine with no screen (tests/headless.js) that is sent tests,
// one message each, and answers with what each came to. A test that does not come back is killed from
// outside, and only this goes.
'use strict';
const fs = require('fs'),
  path = require('path');
const { performance: clock } = require('perf_hooks');
const ROOT = path.join(__dirname, '..');
const H = require('../tests/headless.js').boot();
const offline = require('./spl-engine.js');
const now = () => clock.now();

(async () => {
  await H.ready;
  const T = global.window.S88SplTest,
    A = global.window.S88App;
  H.M.offline = offline;
  // (an instrument is checked by the engine that will build it, as on the page: one that it refuses fails
  // with the reason)
  /** @type {Promise<any> | null} */ let checker = null;
  H.replyOverride = (/** @type {string} */ cmd, /** @type {any[]} */ args) =>
    cmd === 'builtCheck' ? (checker = checker || offline(48000)).then(e => e.call(cmd, ...args)) : undefined;
  if (A.ready) await A.ready();
  const env = A.splTestEnv();
  env.now = now;
  /** @type {Map<string, any>} */ const read = new Map();
  process.on('message', async (/** @type {any} */ job) => {
    if (!read.has(job.file)) read.set(job.file, T.read(fs.readFileSync(path.join(ROOT, job.file), 'utf8')));
    const file = read.get(job.file),
      test = file.tests.find((/** @type {any} */ t) => t.name === job.test);
    const touched = new Set();
    env.touch = (/** @type {string} */ name) => {
      touched.add(name);
    };
    /** @type {any} */ let result;
    // (the clock of the headless machine stands still: the timers a command leaves are run after each test)
    const o = {
      file: job.file,
      seed: job.seed,
      tries: job.tries,
      from: job.from,
      to: job.to,
      budget: job.budget,
      every: job.every,
      turn: job.turn,
    };
    const before = H.errors.length;
    try {
      result = await T.run(file, test, env, o);
    } catch (e) {
      result = {
        name: job.test,
        line: test ? test.line : 0,
        ok: false,
        cases: 0,
        of: 1,
        expects: 0,
        ms: 0,
        failures: [{ error: String((e && /** @type {any} */ (e).stack) || e) }],
      };
    }
    // (a refusal is the test's own business: it says what it expected of the command)
    const broke = H.errors
      .splice(before)
      .filter((/** @type {string} */ e) => !/refused:|^command arguments/i.test(e));
    if (broke.length) {
      result.ok = false;
      result.failures.push({ line: result.line, error: 'The machine: ' + broke.slice(0, 3).join('; ') });
    }
    process.send?.({ job, result, touched: [...touched], file: file.error });
  });
  // (the runner has gone: nobody is left to tell)
  process.on('disconnect', () => process.exit(0));
  process.on('error', () => process.exit(0));
  process.send?.({ ready: true });
})().catch(e => {
  console.error(e);
  process.exit(1);
});
