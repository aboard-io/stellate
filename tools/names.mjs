// A name that nothing defines stops a page the moment it is read, and the files marked @ts-nocheck are not looked at by the type check.
// This looks at the page's scripts all together, that mark taken off in a copy, for one fault only: a name that is nowhere.
//   node tools/names.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ui = path.join(root, 'ui');
const SKIP = new Set(['docs', 'vendor', 's88engine.js', 's88fit.js', 's88fit-drums.js', 'vse88.js', 'node_modules']);
// (2304 no such name; 2552 no such name, did you mean; 18004 no value for { name } in short)
const FAULT = /^(.+?)\((\d+),\d+\): error TS(?:2304|2552|18004): (.*)$/;
// (globals that scripts give one another, and what a worker or node has)
const GIVEN = /'(S88\w*|define|module|require)'/;

/** every script and type below a folder, as paths from ui */
const below = (at = '') => fs.readdirSync(path.join(ui, at), { withFileTypes: true }).flatMap(e => {
  const to = path.join(at, e.name);
  if (SKIP.has(e.name)) return [];
  return e.isDirectory() ? below(to) : /\.(js|d\.ts)$/.test(e.name) ? [to] : [];
});

const copy = fs.mkdtempSync(path.join(os.tmpdir(), 's88names-'));
let faults = [], ran = false;
try {
  const files = below();
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(copy, f)), { recursive: true });
    fs.writeFileSync(path.join(copy, f), fs.readFileSync(path.join(ui, f), 'utf8').replaceAll('@ts-nocheck', ''));
  }
  fs.writeFileSync(path.join(copy, 'list'), files.join('\n'));
  const flags = '--ignoreConfig --noEmit --allowJs --checkJs --target esnext --lib esnext,dom,dom.iterable,webworker --skipLibCheck --moduleDetection force --module esnext';
  const out = spawnSync(path.join(root, 'node_modules/.bin/tsc'), [...flags.split(' '), '@list'], { cwd: copy, encoding: 'utf8', maxBuffer: 1 << 30 });
  ran = /error TS\d+/.test(out.stdout) || out.status === 0; // (much else is said of them, taken so: that it is said shows that they were read)
  if (/error TS(5|6)\d{3}:/.test(out.stdout) || out.error) ran = false;
  if (!ran) console.error(String(out.error || out.stdout).slice(0, 600));
  faults = out.stdout.split('\n').map(l => FAULT.exec(l)).filter(m => m && !GIVEN.test(m[3])).map(m => `ui/${m[1]}:${m[2]}  ${m[3]}`);
} finally { fs.rmSync(copy, { recursive: true, force: true }); }

if (!ran) { console.log('names: the check did not run'); process.exit(2); }
for (const f of faults) console.log(f);
console.log(faults.length ? `names: ${faults.length} that nothing defines` : 'names: every one is defined');
process.exit(faults.length ? 1 : 0);
