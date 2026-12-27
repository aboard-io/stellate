// The drawers (ui/drawers.js, made by tools/drawers.mjs): up to date with the files people edit, and every entry, opened, is
// the entry in its file.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { drawers } from '../tools/drawers.mjs';

const D = createRequire(import.meta.url)('../ui/drawers.js'), read = f => JSON.parse(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'));
assert.deepEqual(drawers(), [], 'stale: run node tools/drawers.mjs');
const G = read('genres.json'), from = { genres: G.genres, studies: G.studies, patches: read('presets/patches.json'), kits: read('presets/kits.json'), ops: read('presets/ops.json') };
assert.deepEqual(Object.keys(from).sort(), [...D.NAMES].sort());
for (const name of D.NAMES) assert.deepEqual(D.list(name).map(e => e.name), from[name].map(e => e.name), name + ': the names, in order');
assert.deepEqual([D.open().entries, D.open().packets], [0, 0], 'the names are read with nothing opened');
for (const name of D.NAMES) D.list(name).forEach((e, i) => assert.equal(JSON.stringify(D.whole(e)), JSON.stringify(from[name][i]), name + ' ' + e.name));
assert.ok(D.open().entries <= 24 && D.open().packets <= 8, 'what was opened is let go again');
console.log('drawers: ' + D.NAMES.map(n => from[n].length + ' ' + n).join(', ') + ', the same as in their files');
