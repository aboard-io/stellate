// The commands' tests, with no screen: node tests/commands/run.js [only] (SHARD=i/n one share of the modules; MODS=a,b only
// those modules, tests/commands/a.js ...; ORDER=reverse or shuffle:SEED another order; TIMES=1 the slowest). tools/test.mjs
// runs the shares at once; CLAUDE.md says when to run what. Each test starts from the same state (H.reset, tests/headless.js).
'use strict';
const assert = require('assert');
const { boot } = require('../headless');
const only = process.argv[2]; // (a name's part, or /a regular expression/)
const picked = (/** @type {string} */ name) => !only || (/^\/.+\/$/.test(only) ? new RegExp(only.slice(1, -1)).test(name) : name.includes(only));
const results = [], times = []; // (TIMES=1: the slowest tests, after the results)
// a test awaiting what never comes (a real timer: the screen's run on the virtual clock) empties node's loop, and node
// would leave quietly with 0: say which, and fail
let current = '';
process.on('beforeExit', () => { process.stdout.write('HARNESS the test never finished (it awaited something that never came): ' + current + '\n'); process.exit(2); });
(async () => {
  const H = boot();
  await H.ready;
  const fs = require('fs'), path = require('path'), shard = /^(\d+)\/(\d+)$/.exec(process.env.SHARD || '');
  const MODS = fs.readdirSync(__dirname).filter(f => /\.js$/.test(f) && f !== 'run.js').map(f => f.slice(0, -3)).sort();
  // (SHARD=i/n: one nth of the modules, by the seconds that tools/checks.tsv gives each; a new one counts as one second)
  const mine = (() => {
    if (process.env.MODS) return MODS.filter(m => process.env.MODS.split(',').includes(m));
    if (!shard) return MODS;
    const load = Array(+shard[2]).fill(0), at = /** @type {Record<string, number>} */ ({}), rows = String(fs.readFileSync(path.join(__dirname, '../../tools/checks.tsv'))).split('\n').map((/** @type {string} */ l) => l.split('\t')), size = (/** @type {string} */ m) => Number(rows.find((/** @type {string[]} */ x) => x[0] === 'command' && x[1] === m)?.[4]) || 1;
    for (const m of MODS.slice().sort((a, b) => size(b) - size(a))) { const k = load.indexOf(Math.min(...load)); load[k] += size(m); at[m] = k; }
    return MODS.filter(m => at[m] === +shard[1]);
  })();
  const tests = Object.assign({}, ...mine.map(m => require('./' + m)(H, assert)));
  // the tests picked, in their order; ORDER=reverse or ORDER=shuffle:SEED runs them in another (the order must not matter)
  const todo = Object.entries(tests).filter(([name]) => picked(name));
  const order = /^(reverse|shuffle)(?::(\d+))?$/.exec(process.env.ORDER || '');
  if (order && order[1] === 'reverse') todo.reverse();
  else if (order) { let r = +(order[2] || 1) >>> 0 || 1; const rnd = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
    for (let i = todo.length - 1; i > 0; --i) { const j = Math.floor(rnd() * (i + 1)); [todo[i], todo[j]] = [todo[j], todo[i]]; } }
  let resetMs = 0;
  for (const [name, fn] of todo) {
    current = name;
    { const r0 = Date.now(); try { H.reset(); } catch (e) { results.push([name, 'FAIL', 'the reset before it threw: ' + (e && e.stack || e)]); continue; } resetMs += Date.now() - r0; if (process.env.TIMES) times.push([Date.now() - r0, 'the reset before: ' + name]); }
    const before = H.errors.length, t0 = Date.now();
    try { await fn(); if (H.errors.length > before) throw new Error('errors: ' + H.errors.slice(before, before + 3).join(' | ')); results.push([name, 'ok']); }
    catch (e) { results.push([name, 'FAIL', e && e.message ? e.message.slice(0, +(process.env.LONG || 1500)) + (process.env.STACK ? '\n' + e.stack : '') : String(e)]); }
    times.push([Date.now() - t0, name]);
  }
  let fails = 0;
  for (const [n, r, m] of results) { if (r !== 'ok') fails++; process.stdout.write(`${r === 'ok' ? 'ok  ' : 'FAIL'} ${n}${m ? '\n     ' + m.replace(/\n/g, '\n     ') : ''}\n`); }
  if (process.env.TIMES) { process.stdout.write('\nthe resets: ' + resetMs + ' ms\nthe slowest:\n'); for (const [ms, n] of times.sort((a, b) => b[0] - a[0]).slice(0, 12)) process.stdout.write(`  ${(ms / 1000).toFixed(1).padStart(6)} s  ${n.slice(0, 100)}\n`); }
  process.stdout.write(`\n${results.length - fails} of ${results.length} passed\n`);
  process.exit(fails ? 1 : 0);
})().catch(e => { process.stdout.write('HARNESS ' + (e && e.stack || e) + '\n'); process.exit(2); });
