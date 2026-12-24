// STELLATE 88: where an SPL script is on disk. A kind's scripts may sit one folder down (ui/spl/effects/filter/
// wah.spl); a script's name stays its id (effects/wah) wherever it is filed, as the catalog's splPaths says for the
// screen. For the tools and the tests, which read the files themselves.
//   splNames(kind) -> the names of a kind's scripts, sorted, wherever filed
//   splFile(kind, name) -> the script's path
//   splRead(kind, name) -> its source
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SPL = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui', 'spl');

/** a script, and not the tests of one (docs/SPL-TESTS.md) @param {string} f */
export const isScript = f => f.endsWith('.spl') && !f.endsWith('.test.spl');

/** @param {string} kind @returns {Map<string, string>} name -> path */
function filed(kind) {
  const dir = join(SPL, kind), out = new Map();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { for (const g of readdirSync(p).sort()) if (isScript(g)) out.set(g.slice(0, -4), join(p, g)); }
    else if (isScript(f)) out.set(f.slice(0, -4), p);
  }
  return out;
}
export const splNames = (/** @type {string} */ kind) => [...filed(kind).keys()].sort();
export const splFile = (/** @type {string} */ kind, /** @type {string} */ name) => {
  const p = filed(kind).get(name); if (!p) throw Error('No SPL script ' + kind + '/' + name); return p;
};
export const splRead = (/** @type {string} */ kind, /** @type {string} */ name) => readFileSync(splFile(kind, name), 'utf8');
