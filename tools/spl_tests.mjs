// Where SPL's tests are: ui/spl/**/*.test.spl, and any script that has a test in it. ui/spl/tests.json is
// their list, so that a browser can find them too ({ "libraries/theory": ["a scale starts on its root", ...]
// }).
//   node tools/spl_tests.mjs           write it
//   node tools/spl_tests.mjs --check   say if it is out of date
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SPL = join(ROOT, 'ui/spl');
const OUT = join(SPL, 'tests.json');

/** @type {any} */ let api = null;
/** the language and its tests, with no machine: enough to read a file */
export function language() {
  if (api) return api;
  const ctx = createContext({ S88L10n, window: {}, console });
  for (const f of ['spl.js', 'spl-game.js', 'spl-test.js'])
    runInContext(readFileSync(join(ROOT, 'ui/os/core', f), 'utf8'), ctx, { filename: f });
  return (api = /** @type {any} */ (ctx).window);
}
/** @returns {S88SplTestApi} */
export const reader = () => language().S88SplTest;

/** every file with a test in it, from the root of the checkout @returns {string[]} */
export function testFiles() {
  const out = [];
  for (const f of readdirSync(SPL, { recursive: true }).map(String).sort()) {
    if (!f.endsWith('.spl')) continue;
    if (f.endsWith('.test.spl') || /^test "/m.test(readFileSync(join(SPL, f), 'utf8')))
      out.push('ui/spl/' + f.split(sep).join('/'));
  }
  return out;
}
/** @param {{ write?: boolean }} [o] */
export function index(o = {}) {
  const T = reader(),
    all = /** @type {Record<string, string[]>} */ ({});
  for (const f of testFiles()) {
    const read = T.read(readFileSync(join(ROOT, f), 'utf8'));
    all[f.replace(/^ui\/spl\//, '').replace(/\.spl$/, '')] = read.tests.map(t => t.name);
  }
  const text = JSON.stringify(all, null, 1) + '\n';
  let was = '';
  try {
    was = readFileSync(OUT, 'utf8');
  } catch {
    /* none yet */
  }
  if (o.write && was !== text) writeFileSync(OUT, text);
  return { ok: was === text, files: Object.keys(all).length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'),
    r = index({ write: !check });
  if (check && !r.ok) {
    console.error('ui/spl/tests.json is out of date: node tools/spl_tests.mjs');
    process.exit(1);
  }
  console.log('ui/spl/tests.json: ' + (check ? 'up to date' : r.files + ' files'));
}
