// The factory's genres are programs (docs/STELLATE88.md 54, step 6): every script of ui/spl/genres, run from an empty
// machine through GENRE DESIGN's commands (tools/genres.js --check), makes ui/genres.json to the byte; every script
// is in the index, and nothing in the index is missing.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ONE_CHORD } from '../tools/genre_modal.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const index = JSON.parse(readFileSync(join(root, 'ui/spl/genres/index.json'), 'utf8')).genres;
const files = readdirSync(join(root, 'ui/spl/genres'), { recursive: true }).map(String).filter(f => f.endsWith('.spl')).map(f => basename(f, '.spl')).sort();
check(index.length >= 516 && new Set(index).size === index.length, 'the index includes the original collection and lists every genre once');
check(JSON.stringify(index.slice().sort()) === JSON.stringify(files), 'a script for every genre in the index, and no other');
const filed = spawnSync('node', [join(root, 'tools/genre-folders.js'), '--check'], { cwd: root, encoding: 'utf8' });
check(filed.status === 0, 'every genre is in a folder that families.json names, and the index says which' + (filed.status === 0 ? '' : ': ' + filed.stderr.trim()));
// (a family is one person's work: a change in it must not change another's songs)
const familyOf = new Map(JSON.parse(readFileSync(join(root, 'ui/spl/genres/families.json'), 'utf8')).families.flatMap((f, i) => Object.keys(f.folders).map(k => [k, i]))), at = new Map(), parent = new Map();
for (const f of readdirSync(join(root, 'ui/spl/genres'), { recursive: true }).map(String).filter(f => f.endsWith('.spl'))) { const t = readFileSync(join(root, 'ui/spl/genres', f), 'utf8'), n = /\bname:\s*"([^"]+)"/.exec(t)[1], p = /\bfrom:\s*"([^"]+)"/.exec(t); at.set(n, familyOf.get(f.split(/[\\/]/)[0])); if (p) parent.set(n, p[1].toUpperCase()); }
const across = [...parent].filter(([n, p]) => at.get(n) !== at.get(p)).map(([n, p]) => n + ' from ' + p); check(!across.length, 'no genre is made from one of another family' + (across.length ? ': ' + across.join(', ') : ''));
const r = spawnSync('node', [join(root, 'tools/genres.js'), '--check'], { cwd: root, encoding: 'utf8' });
check(r.status === 0, 'the genres run from their scripts equal ui/genres.json exactly' + (r.status === 0 ? '' : ': ' + r.stderr.trim()));
const data = JSON.parse(readFileSync(join(root, 'ui/genres.json'), 'utf8')).genres.filter(g => ONE_CHORD.has(g.name));
const moved = data.filter(g => g.cycles.flat().some(degree => degree !== 0)).map(g => g.name);
check(data.length === ONE_CHORD.size && !moved.length, 'the drones, chants and modal genres stay on one chord' + (moved.length ? ': ' + moved.join(', ') : ''));
process.exit(failures ? 1 : 0);
