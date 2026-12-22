// THE LIBRARY's lookups (ui/library.js, docs/PRESET-LIBRARY.md) on the index as it is.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import L from '../ui/library.js';
const lib = JSON.parse(readFileSync(new URL('../ui/presets/library.json', import.meta.url), 'utf8'));
L.use(lib);

const box = L.find('ACID BOX', 'patches');
assert.equal(box.name, 'Acid bass'); assert.equal(L.find('acid bass').id, box.id); assert.equal(L.get(box.id), box);
assert.equal(L.find('no such thing at all'), null);
// an old name finds it, and a retired one is hidden unless asked for
assert.equal(L.search('acid box', { shelf: 'Instruments' })[0].id, box.id);
const gone = lib.items.find(i => i.retired);
assert(!L.search(gone.name).includes(gone)); assert(L.search(gone.name, { retired: true }).includes(gone)); assert.equal(L.find(gone.was[0]), gone);
// filters
const pads = L.search('', { shelf: 'Instruments', family: 'Synth', group: 'Pad', tags: ['analog'] });
assert(pads.length > 3 && pads.every(i => i.group === 'Pad' && i.tags.includes('analog')));
// every item not retired is in the tree once, in its place
const seen = L.tree().flatMap(s => s.families.flatMap(f => f.groups.flatMap(g => g.items.map(i => { assert.equal(i.family + i.group, f.name + g.name); return i.id; }))));
assert.equal(new Set(seen).size, seen.length); assert.equal(seen.length, lib.items.filter(i => !i.retired).length);
// each one has a picture, a line about it and something to play
for (const i of L.items()) {
  assert(i.icon && i.glyph && i.about, i.id + ': icon, glyph and about');
  const p = L.phrase(i); assert(p && (p.drums || p.notes.every(n => n[1] >= 0 && n[1] <= 127)), i.id + ': a phrase');
  for (const s of i.similar || []) assert(L.get(s), i.id + ': similar to nothing, ' + s);
}
console.log(`library: ${lib.items.length} items found, filed and playable`);
