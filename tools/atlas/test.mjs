// The map's tests, one after another:   node tools/atlas/test.mjs [part of a name]. MIT
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tests');
const names = fs.readdirSync(DIR).filter(f => /^atlas.*\.test\.mjs$/.test(f))
  .filter(f => f.includes(process.argv[2] || ''));
/** @type {string[]} */ const bad = [];
for (const f of names) {
  const r = spawnSync(process.execPath, [path.join(DIR, f)], { encoding: 'utf8', timeout: 300000 });
  console.log((r.status === 0 ? 'ok    ' : 'FAIL  ') + f);
  if (r.status !== 0) { bad.push(f); console.log((r.stdout + r.stderr).split('\n').slice(-14).join('\n')); }
}
console.log(names.length - bad.length + ' of ' + names.length + ' passed');
process.exit(bad.length ? 1 : 0);
