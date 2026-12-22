// The STELLATE 88 screen's tests: node tests/ui/run.js [only] (WALK=1 adds the two walks; SHARD=i/n one share of the
// modules; MODS=a,b only those modules, tests/ui/a.js ...; ORDER=reverse or shuffle:SEED another order; tools/test.mjs
// runs the shares at once, CLAUDE.md says when to run what). Each test starts from the same state (H.reset, harness.js)
// Sweeps every page and control against a fake plugin backend; checks menus, renames, the PNG
// round trip, the piano roll, folds, mangles, perform ramps, scenes, tracks, and the layout lint.
'use strict';
const assert = require('assert');
const { boot } = require('../headless');
const only = process.argv[2]; // (a name's part, or /a regular expression/)
const picked = (/** @type {string} */ name) => !only || (/^\/.+\/$/.test(only) ? new RegExp(only.slice(1, -1)).test(name) : name.includes(only));
const WALKS = /^the command graph, walked|^the LO-RES walk, by touch/;
const results = [], times = []; // (TIMES=1: the slowest tests, after the results)
// a test awaiting what never comes (a real timer: the screen's run on the virtual clock) empties node's loop, and node
// would leave quietly with 0: say which, and fail
let current = '';
process.on('beforeExit', () => { process.stdout.write('HARNESS the test never finished (it awaited something that never came): ' + current + '\n'); process.exit(2); });
(async () => {
  const H = boot();
  await H.ready;
  // each file of tests a module; SHARD=i/n runs one nth of the modules (balanced by size; LO-RES's touch tests with the
  // walk that counts them), so tools/test.mjs runs the suite on every core, each module's tests in their order
  // the modules, in the order they have always run; then any other tests/ui/NAME.js, by name (so a new one needs no line here)
  const FIRST = ['tests', 'kernel', 'lores', 'boot', 'walk', 'copy', 'scroll', 'text', 'opmangle', 'widgets', 'vid', 'audio', 'memory', 'cube', 'design', 'paint', 'paint-shapes', 'paint-brush', 'paint-move', 'paint-palette', 'paint-text', 'help', 'spl', 'console'];
  const MODS = FIRST.concat(require('fs').readdirSync(__dirname).filter(f => /\.js$/.test(f)).map(f => f.slice(0, -3)).filter(m => !FIRST.includes(m) && !['run', 'harness', 'fontmetrics'].includes(m)).sort());
  const fs = require('fs'), path = require('path'), shard = /^(\d+)\/(\d+)$/.exec(process.env.SHARD || '');
  const mine = (() => { if (process.env.MODS) return MODS.filter(m => process.env.MODS.split(',').includes(m)); if (!shard) return MODS; const n = +shard[2], load = Array(n).fill(0), at = /** @type {Record<string, number>} */ ({}), size = (/** @type {string[]} */ u) => u.reduce((x, m) => x + fs.statSync(path.join(__dirname, m + '.js')).size, 0);
    const units = MODS.filter(m => m !== 'walk').map(m => m === 'lores' ? ['lores', 'walk'] : [m]).sort((a, b) => size(b) - size(a));
    for (const u of units) { const k = load.indexOf(Math.min(...load)); load[k] += size(u); u.forEach(m => { at[m] = k; }); }
    return MODS.filter(m => at[m] === +shard[1]); })();
  const tests = Object.assign({}, ...mine.map(m => require('./' + m)(H, assert)));
  // last, over everything the run drew in both modes: no icon asked for at a size it is not drawn at (G.icon never scales)
  // what the other shares reached (REACHED_IN, files of REACHED_OUT): the walks count a command reached by any test, as
  // when the whole suite ran in one process
  const Cmd = /** @type {any} */ (window).S88C;
  for (const f of (process.env.REACHED_IN || '').split(',').filter(Boolean)) { const r = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [id, k] of r.reached) Cmd.reached.set(id, (Cmd.reached.get(id) || 0) + k); H.touched = H.touched || new Set(); for (const id of r.touched) H.touched.add(id); }
  // the tests picked, in their order; ORDER=reverse or ORDER=shuffle:SEED runs them in another (each starts from the same
  // state, H.reset: the order must not matter). The icons' test, over the whole run, stays last
  const ICONS = /^icons: every size/;
  let todo = Object.entries(tests).filter(([name]) => picked(name) && !(WALKS.test(name) && !process.env.WALK && !only)); // (the walks, minutes each: WALK=1, or named, or tools/test.mjs gate)
  const order = /^(reverse|shuffle)(?::(\d+))?$/.exec(process.env.ORDER || '');
  if (order) { const last = todo.filter(([n]) => ICONS.test(n)); todo = todo.filter(([n]) => !ICONS.test(n));
    if (order[1] === 'reverse') todo.reverse(); else { let r = +(order[2] || 1) >>> 0 || 1; const rnd = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
      for (let i = todo.length - 1; i > 0; --i) { const j = Math.floor(rnd() * (i + 1)); [todo[i], todo[j]] = [todo[j], todo[i]]; } }
    todo = todo.concat(last); }
  let resetMs = 0;
  for (const [name, fn] of todo) {
    current = name;
    { const r0 = Date.now(); try { H.reset(); } catch (e) { results.push([name, 'FAIL', 'the reset before it threw: ' + (e && e.stack || e)]); continue; } resetMs += Date.now() - r0; }
    const before = H.errors.length, t0 = Date.now();
    try { await fn(); if (H.V.channel && H.V.channel.on()) { H.V.channel.stop(); throw new Error('the cable channel left running'); } if (H.V.vid && H.V.vid.cartIn && !H.V.vid.cartIn()) { H.V.vid.setCart(true); throw new Error('the type cartridge left out'); } if (H.errors.length > before) throw new Error('errors: ' + H.errors.slice(before, before + 3).join(' | ')); results.push([name, 'ok']); }
    catch (e) { results.push([name, 'FAIL', e && e.message ? e.message.slice(0, 1500) + (process.env.STACK ? '\n' + e.stack : '') : String(e)]); }
    times.push([Date.now() - t0, name]);
  }
  if (process.env.REACHED_OUT) fs.writeFileSync(process.env.REACHED_OUT, JSON.stringify({ reached: [...Cmd.reached.entries()], touched: [...(H.touched || [])] }));
  let fails = 0;
  for (const [n, r, m] of results) { if (r !== 'ok') fails++; process.stdout.write(`${r === 'ok' ? 'ok  ' : 'FAIL'} ${n}${m ? '\n     ' + m.replace(/\n/g, '\n     ') : ''}\n`); }
  if (process.env.TIMES) { process.stdout.write('\nthe resets: ' + resetMs + ' ms\nthe slowest:\n'); for (const [ms, n] of times.sort((a, b) => b[0] - a[0]).slice(0, 12)) process.stdout.write(`  ${(ms / 1000).toFixed(1).padStart(6)} s  ${n.slice(0, 100)}\n`); }
  process.stdout.write(`\n${results.length - fails} of ${results.length} passed\n`);
  process.exit(fails ? 1 : 0);
})().catch(e => { process.stdout.write('HARNESS ' + (e && e.stack || e) + '\n'); process.exit(2); });
