// The screen's whole JS under TypeScript's checker (tsconfig.ui.json, not strict), held to a baseline: what it found
// when it began (tools/tsc-ui-baseline.txt, each looked at), as "file: TScode: message", lines left out so an edit
// above one does not move it. A finding not in the baseline fails; one the baseline has and the code no longer does is
// said (run with --write to take it out).
//   node tools/tsc_ui.mjs            check
//   node tools/tsc_ui.mjs --write    write the baseline from what it finds now
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = path.join(ROOT, 'tools/tsc-ui-baseline.txt');
// the checker as node finds it from here (this checkout's node_modules or one above it); none is a failure, not a pass
// (2026-12-09: a worktree without node_modules ran nothing and said "no new type errors")
let TSC = '';
// (TypeScript 7's package exports no ./bin/tsc, so asking node for it fails with the checker installed: then its file
// in this checkout's node_modules, where npm put it)
try { TSC = createRequire(path.join(ROOT, 'package.json')).resolve('typescript/bin/tsc'); } catch { const own = path.join(ROOT, 'node_modules/typescript/bin/tsc'); if (fs.existsSync(own)) TSC = own; else { console.error('no TypeScript checker found (npm install): the screen is not checked'); process.exit(1); } }
let out = '';
try { out = execFileSync(process.execPath, [TSC, '-p', 'tsconfig.ui.json'], { cwd: ROOT, encoding: 'utf8' }); } catch (e) {
  const errObj = typeof e === 'object' && e !== null ? e : null;
  const stdout = errObj && 'stdout' in errObj ? errObj.stdout : '';
  out = String(stdout || '');
  if (!out) { console.error('the checker did not run: ' + (e instanceof Error ? e.message : String(e))); process.exit(1); }
}
// the files tsconfig.json checks strictly are left to it (without strict null checks the checker reads their types
// differently): this check holds the rest, LO-RES (parked, 2026-12-09), to its baseline
const STRICT = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8').replace(/^\s*\/\/.*$/gm, '')).files);
// The Studio's own scripts (the files at the top of ui/) carry no types yet: of what the checker finds in them, only a
// name that does not exist counts, a crash waiting for its line.
// The map's library is checked in its own repository, by its own rules (tools/atlas-vendor.mjs),
// and so is the command graph's, that is made into one script there.
const COPIED = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/lib/atlas/RELEASE.json'), 'utf8')).files;
const studio = (/** @type {string} */ f) => /^ui\/[^/]+\.js$/.test(f);
const missing = (/** @type {string} */ k) => /: TS(2304|2552): Cannot find name '(?!GPU)/.test(k);
/** @type {string[]} */
const found = [];
for (const l of out.split('\n')) {
  const m = /^(\S+?)\(\d+,\d+\): error (TS\d+): (.*)$/.exec(l);
  const file = m?.[1], code = m?.[2], msg = m?.[3];
  if (!file || !code || !msg || STRICT.has(file) || COPIED[file] || file === 'ui/os/core/command-graph.js') continue;
  const entry = file + ': ' + code + ': ' + msg;
  if (!studio(file) || missing(entry)) found.push(entry);
}
/** @param {string[]} list @returns {Map<string, number>} */
const count = list => list.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
if (process.argv.includes('--write')) { fs.writeFileSync(BASE, found.sort().join('\n') + '\n'); console.log(found.length + ' findings -> tools/tsc-ui-baseline.txt'); process.exit(0); }
const base = count(fs.existsSync(BASE) ? fs.readFileSync(BASE, 'utf8').split('\n').filter(Boolean) : []), now = count(found);
const fresh = [...now].filter(([k, n]) => n > (base.get(k) || 0)).map(([k]) => k), gone = [...base].filter(([k, n]) => n > (now.get(k) || 0)).map(([k]) => k);
if (gone.length) console.log(gone.length + ' baseline findings gone (node tools/tsc_ui.mjs --write takes them out)');
if (fresh.length) { console.error('new type errors in the screen:\n  ' + fresh.join('\n  ')); process.exit(1); }
console.log('the screen: no new type errors (' + found.length + ' in the baseline)');
