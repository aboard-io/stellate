// The library's folders on the map (ui/surface-folders.js): every genre and every sound is in one, no folder is a long flat list,
// a sound stands with the others made the same way, and nothing laid out touches another or leaves its folder.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../ui/lib/surface/layout.js';
import '../ui/surface-folders.js';
const F = globalThis.S88SurfaceFolders, json = f => JSON.parse(readFileSync(new URL('../ui/' + f, import.meta.url)));
const patches = json('presets/patches.json'), byName = new Map(patches.map(p => [p.name, p.patch])), genres = json('genres.json').genres;
const shelves = [
  { id: 'sounds', name: 'Sounds', icon: 'pSound', families: [...new Set(patches.map(p => p.cat))].map(c => ({ id: 'sounds.' + c, name: c, items: patches.filter(p => p.cat === c).map(p => ({ id: 'patches:' + p.name, name: p.name, family: c, item: { kind: 'patches', group: c } })) })) },
  { id: 'genres', name: 'Genres', icon: 'pBand', families: [{ id: 'genres.pop', name: 'Pop', items: genres.slice(0, 200) }, { id: 'genres.rest', name: 'Rest', items: genres.slice(200) }].map(f => ({ ...f, items: f.items.map(g => ({ id: 'genre:' + g.name, name: g.name, src: { raw: g } })) })) },
];
const tree = F.tree(shelves, { patchOf: e => byName.get(e.name) }), leaves = [], walk = n => { if (n.kids) n.kids.forEach(walk); else leaves.push(n); }; tree.forEach(walk);
for (const n of leaves) { assert(n.items.length <= F.MOST, n.id + ' holds ' + n.items.length); assert(n.name && n.icon, n.id + ' has a name and an icon'); }
assert.equal(leaves.filter(n => n.shelf === 'genres').flatMap(n => n.items).length, genres.length, 'every genre once');
const where = name => { const l = leaves.find(n => n.items.some(e => e.name === name)); let p = [], q = l; while (q) { p.unshift(q.name); q = q.up; } return p.join(' / '); };
assert.match(where('Grand piano, model'), /^Sounds \/ Modelled instruments \/ Pianos and keys/); assert.match(where('Violin, model'), /Bowed strings/); assert.match(where('FM bass'), /^Sounds \/ FM/); assert.match(where('Grand piano, sampled'), /^Sounds \/ Sampled/); assert.match(where('Trumpet, model'), /Brass/);
assert.equal(tree[0].kids[0].name, 'Modelled instruments', 'the models come first');
for (const n of tree) { const { folders, tiles } = F.lay(n, 100, 200, 5000, 3000), inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w + 1e-6 && a.y + a.h <= b.y + b.h + 1e-6, apart = l => { for (let i = 0; i < l.length; ++i) for (let j = i + 1; j < l.length; ++j) { const a = l[i], b = l[j]; assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'they touch'); } };
  for (const q of [...folders, ...tiles]) if (q.up) assert(inside(q, q.up), 'inside its folder'); for (const f of folders) apart([...folders, ...tiles].filter(q => q.up === f)); assert.deepEqual(F.lay(n, 100, 200, 5000, 3000).tiles.map(t => [t.x, t.y]), tiles.map(t => [t.x, t.y]), 'the same place each time'); }
console.log('surface-folders: ok');
