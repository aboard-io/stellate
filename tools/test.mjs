#!/usr/bin/env node
// The tests, in three sizes (CLAUDE.md: when to run which). Run from the checkout:
//
//   node tools/test.mjs "/^spl:/"   the command tests and SPL tests whose names match (or a part of one)
//   node tools/test.mjs rack        one product's own tests (products/products.json): unit, SPL, engine, browser
//   node tools/test.mjs graph       every command, against every rule: no sound is rendered (docs/GRAPH.md). graph op,env: of these families only, in
//                                   a few seconds
//   node tools/test.mjs together    the products with each other (tests/together)
//   node tools/test.mjs             the fast suite: the command tests, the unit tests but the long ones, and then every test
//                                   written in SPL (docs/SPL-TESTS.md). Of the slow unit tests and the longest tables it takes a
//                                   quarter, another each day; about two minutes
//   node tools/test.mjs gate        before a release: all of the above whole, what no test touches, the long unit tests, the type and copy checks, ctest (less
//                                   the CPU-time tests, which want a quiet machine: zsh tools/check.sh full)
//
// A long unit test is one that tools/checks.tsv gives LONG seconds or more. Nearly all of them play every instrument or turn every
// control and listen. What they hear changes with the engine or that instrument: then run that one, by its file.
//   node tools/test.mjs --stale     every native, node and command check that no runner runs (tools/checks.tsv)
//
// Prints what failed and the time taken; exits 1 on a failure.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2] || '', GATE = arg === 'gate', t0 = Date.now();
const N = Math.max(2, Math.min(4, cpus().length));
// every tests/NAME.test.mjs but those ctest runs with the engine (so a new unit file needs no line here)
const UNIT = readdirSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'tests')).filter(f => /\.test\.mjs$/.test(f) && !/^(bridge|voice|wasm)\./.test(f)).sort().map(f => `tests/${f}`);
const LONG = 30, SLOW = 8, WIDE = Math.max(4, Math.floor(cpus().length * 0.6)); // (WIDE: how many unit tests at once)
/** the seconds of each unit test, by its file @type {Map<string, number>} */
const SECONDS = new Map(readFileSync(join(ROOT, 'tools/checks.tsv'), 'utf8').split('\n').filter(l => l.startsWith('node\t')).map(l => { const x = l.split('\t'); return [x[2] ?? '', Number(x[4]) || 0]; }));
const secs = (/** @type {string} */ f) => SECONDS.get(f) ?? 0;
// (one shares itself among the cores, and the others say how fast something is)
const ALONE = ['synthbook-real', 'atlas-server', 'atlas-on-stellate-server', 'atlas-on-stellate-links', 'instrument-tree', 'no-garbage'].map(n => `tests/${n}.test.mjs`);
const TIMED = '^(s88sound|s88smarteq|s88smartmix|s88budget)$';

/** run a command, its output kept; resolves { name, code, out }
 * @param {string} name @param {string} cmd @param {string[]} args @param {Record<string,string>} [env]
 * @returns {Promise<{name:string,code:number|null,out:string}>} */
const run = (name, cmd, args, env = {}) => new Promise(res => {
  const p = spawn(cmd, args, { cwd: ROOT, env: Object.assign({}, process.env, env) }); let out = '';
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', code => res({ name, code, out }));
});
/** what a run of the command tests says went wrong: its FAIL lines and their detail, its count */
const uiSays = (/** @type {string} */ out) => out.split('\n').filter(l => /^FAIL|^HARNESS|^     |passed$/.test(l)).join('\n');

/** what a run of SPL's tests says: its failures with their detail, anything new with no test, its count */
const splSays = (/** @type {string} */ out) => {
  const lines = out.split('\n'), says = [];
  let on = false;
  for (const line of lines) {
    if (/^\S/.test(line)) on = /^(FAIL|spl:)/.test(line);
    if (on && line.trim()) says.push(line);
  }
  return says.join('\n');
};

if (arg === '--stale') {
  const cm = readFileSync(join(ROOT, 'CMakeLists.txt'), 'utf8');
  const execs = new Map();
  for (const m of cm.matchAll(/add_executable\(\s*([^\s)]+)\s+(?:EXCLUDE_FROM_ALL\s+)?([^\s)]+)/g)) execs.set(m[1], m[2]);
  const ctests = [], ctestFiles = new Set(['tests/s88test.cpp', 'tests/s88rawrender.cpp']);
  /** @type {{variable:string, values:string[]} | undefined} */
  let loop;
  for (const raw of cm.split('\n')) {
    const l = raw.trim();
    const fm = l.match(/^foreach\(\s*(\w+)\s+([^)]+)\)/);
    if (fm?.[1] && fm[2]) {
      const parts = fm[2].trim().split(/\s+/);
      const start = parts.length === 2 ? 0 : Number(parts[1]);
      const end = Number(parts.length === 2 ? parts[1] : parts[2]);
      loop = { variable: fm[1], values: parts[0] === 'RANGE'
        ? Array.from({ length: end - start + 1 }, (_, k) => String(start + k)) : parts };
      continue;
    }
    if (/^endforeach\(/.test(l)) { loop = undefined; continue; }
    const tm = l.match(/^add_test\(\s*NAME\s+([^\s)]+)\s+COMMAND\s+([^)#]+)/);
    if (!tm) continue;
    const [, template, command] = tm;
    if (!template || !command) continue;
    const current = loop;
    const names = current ? current.values.map(v => template.replace('${' + current.variable + '}', v)) : [template];
    for (const name of names) {
      const cmd = command.trim().split(/\s+/);
      if (name === 's88test' && cmd[0] === 's88test') continue;
      let file = cmd[0] === '${NODE_EXECUTABLE}' ? (cmd.find(a => a.includes('${CMAKE_SOURCE_DIR}/')) || '').replace(/^.*\$\{CMAKE_SOURCE_DIR\}\//, '') : (execs.get(cmd[0]) || cmd[0]);
      const runner = new RegExp(TIMED).test(name) ? 'ctest-timed' : 'ctest';
      ctests.push({ kind: 'native', name, file, runner });
      if (file) ctestFiles.add(file);
    }
  }
  const walk = (/** @type {string} */ dir, /** @type {string[]} */ out = []) => {
    for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      const p = posix.join(dir, e.name);
      if (e.isDirectory()) { if (!(dir === 'tests' && /^(browser|fixtures|fuzz|golden|commands)$/.test(e.name))) walk(p, out); }
      else out.push(p);
    }
    return out;
  };
  const allTests = walk('tests').sort(), unitSet = new Set(UNIT), imported = new Set();
  const walkAll = (/** @type {string} */ dir, /** @type {string[]} */ out = []) => {
    for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      const p = posix.join(dir, e.name);
      if (e.isDirectory()) { if (!/^(fixtures|fuzz|golden|node_modules)$/.test(e.name)) walkAll(p, out); }
      else if (/\.(m?js|ts)$/.test(e.name)) out.push(p);
    }
    return out;
  };
  for (const dir of ['tests', 'tools']) {
    for (const f of walkAll(dir)) for (const m of readFileSync(join(ROOT, f), 'utf8').matchAll(/(?:from|import\(?|require\()\s*['"](\.[^'"]+)['"]/g))
      if (m[1]) imported.add(posix.normalize(posix.join(posix.dirname(f), m[1])));
  }
  const live = [...ctests];
  for (const f of allTests) {
    if (f.endsWith('.cpp') && !ctestFiles.has(f)) live.push({ kind: 'native', name: f.replace(/^tests\/|\.cpp$/g, ''), file: f, runner: 'none' });
    else if (f.endsWith('.test.mjs')) {
      const runner = unitSet.has(f) ? 'test.mjs' : ctestFiles.has(f) ? 'ctest' : f.startsWith('tests/together/') ? 'together' : f.startsWith('tests/daw/') ? 'vitest' : 'none';
      live.push({ kind: 'node', name: f, file: f, runner });
    } else if (f.endsWith('.mjs') && !ctestFiles.has(f) && !imported.has(f)) {
      live.push({ kind: 'node', name: f, file: f, runner: 'none' });
    }
  }
  for (const f of readdirSync(join(ROOT, 'tests/commands')).filter(x => x.endsWith('.js') && x !== 'run.js').sort())
    live.push({ kind: 'command', name: f.slice(0, -3), file: `tests/commands/${f}`, runner: 'commands' });
  const tsvPath = join(ROOT, 'tools/checks.tsv'), secs = new Map(), listed = new Map(), drift = [];
  if (existsSync(tsvPath)) for (const line of readFileSync(tsvPath, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [kind, name, file, runner, s] = line.split('\t');
    const k = `${kind}\t${name}`;
    if (listed.has(k)) drift.push('duplicate ' + k);
    listed.set(k, file + '\t' + runner);
    secs.set(k, s || '-');
  }
  const liveKeys = new Set(live.map(c => `${c.kind}\t${c.name}`));
  const unrun = live.filter(c => c.runner === 'none');
  const special = live.filter(c => /^(ctest-timed|together|vitest)$/.test(c.runner));
  for (const c of unrun) console.log(`none\t${c.kind}\t${c.name}\t${secs.get(`${c.kind}\t${c.name}`) || '-'}\t${c.file}`);
  for (const c of live) {
    const k = c.kind + '\t' + c.name, actual = c.file + '\t' + c.runner;
    if (listed.has(k) && listed.get(k) !== actual) drift.push(k + '\t' + actual);
  }
  const missing = [...liveKeys].filter(k => !listed.has(k)), gone = [...listed.keys()].filter(k => !liveKeys.has(k));
  if (drift.length) console.log('changed file or runner, or duplicate entry in tools/checks.tsv:\n  ' + drift.join('\n  '));
  if (missing.length) console.log(`\nmissing from tools/checks.tsv (${missing.length}):\n  ${missing.slice(0, 20).join('\n  ')}`);
  if (gone.length) console.log(`\ngone from disk (${gone.length}):\n  ${gone.slice(0, 20).join('\n  ')}`);
  console.log(`\nstale: ${unrun.length} checks run by no runner (${unrun.filter(c => c.kind === 'native').length} native, ${unrun.filter(c => c.kind === 'node').length} node, ${unrun.filter(c => c.kind === 'command').length} command); ${special.length} special-suite only; ${live.length} total`);
  process.exit(missing.length || gone.length || drift.length ? 1 : 0);
}

if (arg === 'graph') { // the commands and their rules, the longest first, as many at once as there are cores
  const of = process.argv[3], env = of ? { RULES: of, SWEEP: of } : undefined;
  const cmd = (/** @type {string} */ re) => /** @type {[string, string[]]} */ ([re, ['tests/commands/run.js', re]]);
  const map = /** @type {[string, string[]]} */ (['the map is whole', ['tests/graph.test.mjs']]), sweeps = ['kit', 'racks', 'empty', 'audio', 'wired'].map(n => cmd(`/^sweep: ${n},/`));
  // (a process learns the genres and lists the commands once: few of them, with much to do each)
  const jobs = of ? [...sweeps, cmd('/^rules:/')] : [cmd('/^rules: every command keeps them, [1-4] /'), cmd('/^rules: every command keeps them, [5-8] /'), ...sweeps, map, cmd('/^rules: (nothing|each one|every command is|what is not)/'), cmd('/^walk:/')];
  let next = 0; /** @type {string[]} */ const bad = [], all = jobs.length;
  await Promise.all(Array.from({ length: cpus().length }, async () => { for (let job = jobs[next++]; job; job = jobs[next++]) {
    const t = Date.now(), r = await run(job[0], 'node', job[1], env);
    if (process.env.TIMES) console.log(`${((Date.now() - t) / 1000).toFixed(1).padStart(6)} s  ${job[0]}`);
    if (r.code) bad.push(job[0] + '\n' + (uiSays(r.out) || r.out.trim()));
  } }));
  if (bad.length) console.log(bad.join('\n\n'));
  console.log(`graph: ${all - bad.length} of ${all} passed, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad.length ? 1 : 0);
}

const { map, files, home } = await import('./products.mjs');
if (map.products[arg] || arg === 'together') { // one product's tests, or the products with each other
  const isSpl = (/** @type {string} */ f) => /^ui\/spl\/.*\.test\.spl$/.test(f);
  const spl = arg === 'together' ? [] : files().filter(f => isSpl(f) && home(f) === arg);
  const mine = files().filter(f => arg === 'together' ? f.startsWith('tests/together/') : f.startsWith('tests/') && !f.startsWith('tests/together/') && home(f) === arg);
  const unit = mine.filter(f => /^tests\/(together\/)?[^/]+\.test\.mjs$/.test(f)), browser = mine.filter(f => /^tests\/browser\/[^/]+\.mjs$/.test(f) && !/\/(run|site|loop-page|pwa-[^/]*)\.mjs$/.test(f));
  const ui = mine.filter(f => /^tests\/commands\/[^/]+\.js$/.test(f) && !/\/run\.js$/.test(f)).map(f => f.replace(/.*\/|\.js$/g, ''));
  const engine = mine.filter(f => /^tests\/s88[^/]*\.cpp$/.test(f)).map(f => f.replace(/.*\/|\.cpp$/g, '')).filter(n => !new RegExp(TIMED).test(n));
  const build = ['build/engine', 'build'].find(d => existsSync(join(ROOT, d, 'CTestTestfile.cmake')));
  /** @type {[string,string,string[],Record<string,string>?][]} */
  const jobs = [];
  for (const f of unit) jobs.push([f, 'node', [f]]);
  if (ui.length) jobs.push(['commands ' + ui.join(' '), 'node', ['tests/commands/run.js'], { MODS: ui.join(',') }]);
  if (engine.length && build) jobs.push([`engine (${engine.length} files)`, 'ctest', ['--test-dir', build, '-j', String(N), '-R', `^(${engine.join('|')})(_|$)`, '--output-on-failure']]);
  else if (engine.length) console.log(`left out ${engine.length} engine tests: the engine is not built (build/engine)`);
  for (const f of browser) jobs.push([f, 'node', [f]]);
  if (spl.length) jobs.push([`SPL (${spl.length} files)`, 'node', ['tools/spl-test.mjs', ...spl]]);
  let bad = 0; const total = jobs.length;
  if (!total) { console.log(`${arg} has no tests of its own`); process.exit(1); }
  await Promise.all(Array.from({ length: N }, async () => { for (let job; (job = jobs.shift());) { const r = await run(...job); if (r.code !== 0) bad++;
    console.log(`${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.name}${r.code === 0 ? '' : '\n' + r.out.trim().split('\n').slice(-12).map(l => '     ' + l.slice(0, 300)).join('\n')}`); } }));
  console.log(`\n${arg}: ${total - bad} of ${total} passed in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(bad ? 1 : 0);
}
if (arg && !GATE) { // one pattern: the command tests it names, here, as they run, then SPL's
  const here = (/** @type {string[]} */ args) => new Promise(res => {
    spawn('node', args, { cwd: ROOT, stdio: 'inherit' }).on('close', code => res(code || 0));
  });
  const commands = await here(['tests/commands/run.js', arg]);
  const spl = await here(['tools/spl-test.mjs', '--if-any', arg]);
  process.exit(commands || spl);
} else {
  /** @type {Parameters<typeof run>[]} */
  const jobs = [];
  for (let k = 0; k < WIDE; ++k) jobs.push([`commands ${k + 1}/${WIDE}`, 'node', ['tests/commands/run.js'], { SHARD: `${k}/${WIDE}` }]);
  // (the longest first, so that none is left running by itself at the end)
  // The quick run leaves the long ones out, and of the slow ones takes a quarter: another each day, so four days run them all.
  const day = Math.floor(Date.now() / 864e5), slow = UNIT.filter(u => secs(u) >= SLOW && secs(u) < LONG);
  const units = UNIT.filter(u => GATE || (slow.includes(u) ? slow.indexOf(u) % 4 === day % 4 : secs(u) < LONG)).sort((a, b) => secs(b) - secs(a));
  for (const u of units) if (!ALONE.includes(u)) jobs.push([u, 'node', [u]]);
  if (GATE) {
    /** @type {[string, string, ...string[]][]} */
    const checks = [['types', 'tools/tsc_ui.mjs'], ['copy', 'tools/check_copy.js'], ['packages', 'tools/os_packages.mjs', '--check'], ['cache tags', 'tools/cache_tags.mjs']];
    for (const [name, file, ...a] of checks)
      jobs.push([name, 'node', [file, ...a]]);
  }
  /** @type {Awaited<ReturnType<typeof run>>[]} */
  const done = [];
  await Promise.all(Array.from({ length: WIDE }, async () => { for (let job; (job = jobs.shift());) done.push(await run(...job)); }));
  for (const u of ALONE) if (units.includes(u)) done.push(await run(u, 'node', [u]));
  if (!GATE) console.log(`left to the gate: ${UNIT.length - units.length} slow unit tests. A quarter of those of ${SLOW} to ${LONG} s ran: another quarter tomorrow`);
  if (GATE && existsSync(join(ROOT, 'build', 'CTestTestfile.cmake'))) // (after the rest: ctest wants the cores)
    done.push(await run('ctest', 'ctest', ['--test-dir', 'build', '-j', String(N - 1), '-E', TIMED, '--output-on-failure']));
  // (alone too: they are shared among as many machines as there are free cores, and have a time limit each)
  // (the quick run plays a quarter of the long tables, every sound and song of a kind, and another quarter tomorrow)
  done.push(await run('SPL', 'node', ['tools/spl-test.mjs', ...(GATE ? [] : ['--some'])]));
  let bad = 0;
  for (const r of done) {
    const ok = r.code === 0; if (!ok) bad++;
    const say = r.name.startsWith('commands') ? uiSays(r.out) : r.name === 'SPL' ? splSays(r.out) : ok ? '' : r.out.split('\n').filter(l => /fail|error|\*\*\*|not ok|assert/i.test(l)).slice(0, 20).join('\n') || r.out.slice(-1500);
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.name}${say && (!ok || r.name === 'SPL' || r.name.startsWith('commands')) ? '\n' + say.split('\n').map(l => '     ' + l.trim()).join('\n') : ''}`);
  }
  console.log(`\n${GATE ? 'gate' : 'fast'}: ${done.length - bad} of ${done.length} passed in ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(bad ? 1 : 0);
}
