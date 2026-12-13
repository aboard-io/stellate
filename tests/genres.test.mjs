// The factory's genres are programs (docs/STELLATE88.md 54, step 6): every script of ui/spl/genres, run from an empty
// machine through GENRE DESIGN's commands (tools/genres.js --check), makes ui/genres.json to the byte; every script
// is in the index, and nothing in the index is missing.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const index = JSON.parse(readFileSync(join(root, 'ui/spl/genres/index.json'), 'utf8')).genres;
const files = readdirSync(join(root, 'ui/spl/genres')).filter(f => f.endsWith('.spl')).map(f => f.replace(/\.spl$/, '')).sort();
check(index.length >= 516 && new Set(index).size === index.length, 'the index includes the original collection and lists every genre once');
check(JSON.stringify(index.slice().sort()) === JSON.stringify(files), 'a script for every genre in the index, and no other');
const r = spawnSync('node', [join(root, 'tools/genres.js'), '--check'], { cwd: root, encoding: 'utf8' });
check(r.status === 0, 'the genres run from their scripts equal ui/genres.json exactly' + (r.status === 0 ? '' : ': ' + r.stderr.trim()));
process.exit(failures ? 1 : 0);
