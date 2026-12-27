// WHERE THE PAGE TAKES HOLD OF A POINTER ITSELF, file by file, with what was there when they were last counted
// (tools/pointer-places.json). A new control is made of the kinds that are proved in this folder (the info slider, ui/kit), so no
// number may grow. When one falls, say so:   node tests/gestures/places.test.mjs --write
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), LIST = join(root, 'tools/pointer-places.json');
/** the kinds themselves, and what only listens */
const KINDS = ['ui/kit/plain.js', 'ui/kit/hold.js', 'ui/kit/seen.js'];
const files = execFileSync('git', ['ls-files', 'ui/*.js'], { cwd: root, encoding: 'utf8' }).split('\n').filter(f => f && !/\/(lib|spl|vendor)\//.test(f) && !KINDS.includes(f));
const now = {};
for (const f of files) { const n = (readFileSync(join(root, f), 'utf8').match(/onpointerdown\s*[:=]|addEventListener\(\s*'pointerdown'/g) || []).length; if (n) now[f] = n; }
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
if (process.argv[2] === '--write') { writeFileSync(LIST, JSON.stringify(now, null, 1) + '\n'); console.log(`${sum(now)} places in ${Object.keys(now).length} files -> tools/pointer-places.json`); process.exit(0); }
const was = JSON.parse(readFileSync(LIST, 'utf8')), more = Object.keys(now).filter(f => now[f] > (was[f] || 0)), less = Object.keys(was).filter(f => (now[f] || 0) < was[f]);
for (const f of more) console.log(`FAIL ${f} takes hold of a pointer itself in ${now[f]} places, and it was ${was[f] || 0}: make it of a kind that is proved (tests/gestures)`);
if (less.length) console.log('fewer than were counted, so write it down (--write): ' + less.join(', '));
console.log(more.length ? more.length + ' FAILED' : `ok   ${sum(now)} places take hold of a pointer themselves, none of them new`);
process.exit(more.length ? 1 : 0);
