#!/usr/bin/env node
// The tests, in three sizes (CLAUDE.md: when to run which). Run from the checkout:
//
//   node tools/test.mjs "/^spl:/"   the UI tests whose names match (a part, or /a regular expression/): while working
//   node tools/test.mjs rack        one product's own tests (products/products.json): its unit, engine and browser tests
//   node tools/test.mjs together    the products with each other (tests/together)
//   node tools/test.mjs             the fast suite: the UI tests on every core (no walks) and the unit tests, a few minutes
//   node tools/test.mjs gate        before stellate88 moves: the fast suite with the two walks, the type and copy checks,
//                                   ctest (less the CPU-time tests, which want a quiet machine: zsh tools/check.sh full)
//
// Prints what failed and the time taken; exits 1 on a failure.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, unlinkSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2] || '', GATE = arg === 'gate', t0 = Date.now();
const N = Math.max(2, Math.min(4, cpus().length));
// every tests/NAME.test.mjs but those ctest runs with the engine (so a new unit file needs no line here)
const UNIT = readdirSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'tests')).filter(f => /\.test\.mjs$/.test(f) && !/^(bridge|voice|vse88|wasm)\./.test(f)).sort().map(f => `tests/${f}`);
const TIMED = '^(s88sound|s88smarteq|s88smartmix|s88budget)$';

/** run a command, its output kept; resolves { name, code, out } */
const run = (name, cmd, args, env = {}) => new Promise(res => {
  const p = spawn(cmd, args, { cwd: ROOT, env: Object.assign({}, process.env, env) }); let out = '';
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', code => res({ name, code, out }));
});
/** what a UI run says went wrong: its FAIL lines and their detail, its count */
const uiSays = out => out.split('\n').filter(l => /^FAIL|^HARNESS|^     |passed$/.test(l) && !/^     walked/.test(l)).join('\n');

const { map, files, home } = await import('./products.mjs');
if (map.products[arg] || arg === 'together') { // one product's tests, or the products with each other
  const mine = files().filter(f => arg === 'together' ? f.startsWith('tests/together/') : f.startsWith('tests/') && !f.startsWith('tests/together/') && home(f) === arg);
  const unit = mine.filter(f => /^tests\/(together\/)?[^/]+\.test\.mjs$/.test(f)), browser = mine.filter(f => /^tests\/browser\/[^/]+\.mjs$/.test(f) && !/\/(run|site|pwa-[^/]*)\.mjs$/.test(f));
  const ui = mine.filter(f => /^tests\/ui\/[^/]+\.js$/.test(f) && !/\/(run|harness|fontmetrics|walk)\.js$/.test(f)).map(f => f.replace(/.*\/|\.js$/g, ''));
  const engine = mine.filter(f => /^tests\/s88[^/]*\.cpp$/.test(f)).map(f => f.replace(/.*\/|\.cpp$/g, '')).filter(n => !new RegExp(TIMED).test(n));
  const build = ['build/engine', 'build'].find(d => existsSync(join(ROOT, d, 'CTestTestfile.cmake'))), jobs = [];
  for (const f of unit) jobs.push([f, 'node', [f]]);
  if (ui.length) jobs.push(['UI ' + ui.join(' '), 'node', ['tests/ui/run.js'], { MODS: ui.join(',') }]);
  if (engine.length && build) jobs.push([`engine (${engine.length} files)`, 'ctest', ['--test-dir', build, '-j', String(N), '-R', `^(${engine.join('|')})(_|$)`, '--output-on-failure']]);
  else if (engine.length) console.log(`left out ${engine.length} engine tests: the engine is not built (build/engine)`);
  for (const f of browser) jobs.push([f, 'node', [f]]);
  let bad = 0; const total = jobs.length;
  if (!total) { console.log(`${arg} has no tests of its own`); process.exit(1); }
  await Promise.all(Array.from({ length: N }, async () => { while (jobs.length) { const r = await run(...jobs.shift()); if (r.code !== 0) bad++;
    console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.name}${r.code === 0 ? '' : '\n' + r.out.trim().split('\n').slice(-12).map(l => '     ' + l.slice(0, 300)).join('\n')}`); } }));
  console.log(`\n${arg}: ${total - bad} of ${total} passed in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(bad ? 1 : 0);
}
if (arg && !GATE) { // one pattern: the UI tests it names, here, as they run
  const p = spawn('node', ['tests/ui/run.js', arg], { cwd: ROOT, stdio: 'inherit' });
  p.on('close', code => process.exit(code || 0));
} else {
  // (the gate: each share says what it reached; the walks then run alone, counting what any test reached)
  const jobs = [], reached = Array.from({ length: N }, (_, k) => join(tmpdir(), `s88-reached-${process.pid}-${k}.json`));
  for (let k = 0; k < N; ++k) jobs.push(run(`UI ${k + 1}/${N}`, 'node', ['tests/ui/run.js'], Object.assign({ SHARD: `${k}/${N}` }, GATE ? { REACHED_OUT: reached[k] } : {})));
  for (const u of UNIT) if (existsSync(join(ROOT, u))) jobs.push(run(u, 'node', [u]));
  if (GATE) {
    for (const [name, file, ...a] of [['types', 'tools/tsc_ui.mjs'], ['copy', 'tools/check_copy.js'], ['packages', 'tools/os_packages.mjs', '--check'], ['cache tags', 'tools/cache_tags.mjs']])
      jobs.push(run(name, 'node', [file, ...a]));
  }
  const done = await Promise.all(jobs);
  if (GATE) { // (after the rest: the walks want every share's reach, ctest the cores)
    const late = [run('UI walks', 'node', ['tests/ui/run.js', '/^the command graph, walked|^the LO-RES walk, by touch/'], { WALK: '1', REACHED_IN: reached.filter(f => existsSync(f)).join(',') })];
    if (existsSync(join(ROOT, 'build', 'CTestTestfile.cmake'))) late.push(run('ctest', 'ctest', ['--test-dir', 'build', '-j', String(N - 1), '-E', TIMED, '--output-on-failure']));
    done.push(...await Promise.all(late)); reached.forEach(f => { try { unlinkSync(f); } catch (e) { /* (a share that never wrote) */ } });
  }
  let bad = 0;
  for (const r of done) {
    const ok = r.code === 0; if (!ok) bad++;
    const say = r.name.startsWith('UI') ? uiSays(r.out) : ok ? '' : r.out.split('\n').filter(l => /fail|error|\*\*\*|not ok|assert/i.test(l)).slice(0, 20).join('\n') || r.out.slice(-1500);
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.name}${say && (!ok || r.name.startsWith('UI')) ? '\n' + say.split('\n').map(l => '     ' + l.trim()).join('\n') : ''}`);
  }
  console.log(`\n${GATE ? 'gate' : 'fast'}: ${done.length - bad} of ${done.length} passed in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(bad ? 1 : 0);
}
