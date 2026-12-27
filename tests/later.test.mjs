// Which scripts wait until something in them is used (ui/later.js): the index of them is up to date with the files, and what
// starts with the page stays few and small. node tests/later.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plan, write } from '../tools/later.mjs';

// what may start with the page. A new file waits by itself if it only defines things; one that is here because it does more, or
// because every song uses it, takes room from what is here already (node tools/later.mjs --report says which start, and why)
const MOST = { files: 122, bytes: 2_950_000 };

const p = await plan(), start = p.files.filter(f => f.why), bytes = start.reduce((a, f) => a + f.scan.size, 0);
assert.equal(write(p) === fs.readFileSync(new URL('../ui/later-index.js', import.meta.url), 'utf8'), true, 'ui/later-index.js is out of date: node tools/later.mjs');
console.log('ok   the index of the scripts that wait is up to date');
assert.ok(start.length <= MOST.files && bytes <= MOST.bytes, `${start.length} scripts of ${bytes} bytes start with the page, more than ${MOST.files} of ${MOST.bytes}: node tools/later.mjs --report`);
console.log(`ok   ${start.length} scripts, ${Math.round(bytes / 1024)} KB, start with the page, and ${p.files.length - start.length} wait`);
process.exit(0);
