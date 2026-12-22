// The Library (ui/kit/shelf.js): everything the real indexes list has an icon that is drawn, a kind of picture, a name,
// and one place in the tree. A new studio, picture or effect that nobody has placed fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const UI = join(import.meta.dirname, '../ui'), read = f => readFileSync(join(UI, f), 'utf8'), json = f => JSON.parse(read(f));
const ctx = vm.createContext({ console, setTimeout }); ctx.window = ctx; ctx.globalThis = ctx;
vm.runInContext("document = undefined; S88StudioLabs = undefined;", ctx);
for (const f of ['kit/icons.js', 'kit/genre-picks.js', 'kit/shelf.js', 'kit/shelf-pictures.js', 'sys-previews.js', 'sys-modules.js']) vm.runInContext(read(f), ctx, { filename: f });
const { S88Shelf: S, S88SysModules: M, S88ShelfPictures: P } = ctx;

// (as spl-ui.js puts the indexes together: ensureUnifiedLibIndex, moduleSources)
const lib = json('library-index.json'), scripts = json('spl/scripts.json');
lib.repertoire = json('spl/scores/index.json').map(x => ({ name: x.title, path: 'spl/scores/' + x.id + '.spl', ...x }));
for (const k of ['studios', 'racks', 'pictures']) lib[k] = lib[k].map(x => ({ ...x, ...scripts[k].find(y => y.id === x.id) }));
for (const x of lib.micro) { const e = scripts.effects.find(y => y.id === x.id); if (e) Object.assign(x, { path: e.path, icon: e.icon, folder: e.folder, about: e.about }); }
lib.manual = lib.manual.filter(m => !M.manualDoc(m.id));
const labs = [...read('studio-labs.js').split('const APPS = [')[1].split('\n];')[0].matchAll(/id: '(\w+)', title: '([^']+)'/g)].map(m => ({ id: m[1], title: m[2], about: '' }));
const ui = read('spl-ui.js'), learn = name => [...ui.split('const ' + name + ' = [')[1].split('];')[0].matchAll(/id: '(\w+)', title: '([^']+)'/g)].map(m => ({ id: m[1], title: m[2] }));
const catalog = M.buildCatalog({ libIndex: lib, labApps: labs, courses: learn('LEARN_COURSES'), tutorials: learn('LEARN_TUTORIALS'), manual: lib.manual, docs: json('docs/index.json'), genresCatalog: json('genres.json').genres, customGenres: [{ name: 'MINE', bpm: 90 }], localSampleCds: [{ name: 'CD' }] });
S.take(catalog); const all = S.items();
const drawn = new Set(readdirSync(join(import.meta.dirname, '../tools/icons/svg')).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4).replace(/\./g, ':').replace(/\+/g, ' ')));
const which = bad => bad.map(x => x.uid).join(', ');

test('the whole library is there', () => { assert.ok(all.length > 850, String(all.length)); assert.equal(new Set(all.map(x => x.uid)).size, all.length); });
test('every thing has a drawn icon', () => assert.equal(which(all.filter(x => !drawn.has(S.icon(x)))), ''));
test('every kind and every group has a drawn icon', () => assert.equal(S.TREE.flatMap(t => [t, ...t.kids]).filter(n => !drawn.has(n.icon)).map(n => n.id).join(), ''));
test('every thing has a picture that can be drawn', () => {
  const kinds = new Set(P.kinds()); assert.equal(which(all.filter(x => !kinds.has(S.preview(x)))), '');
  assert.equal(which(all.filter(x => S.preview(x) === 'room' && !existsSync(join(UI, 'kit/shelf', S.thumb(x) + '.webp')))), '', 'node tools/shelf_thumbs.mjs NAME makes the missing ones');
});
test('every thing has one place in the tree, and no place is empty', () => {
  assert.equal(which(all.filter(x => x.at.node === 'more' || !S.has(x.at.node))), '');
  assert.equal(S.TREE.flatMap(t => t.kids).filter(k => !all.some(x => x.at.node === k.id)).map(k => k.id).join(), '');
  assert.ok(S.TREE.length <= 8);
});
test('what is left out is only what another kind lists', () => { const have = new Set(all.map(x => x.uid)); assert.deepEqual([...new Set(catalog.all.filter(x => !have.has(x.uid)).map(x => x.uid))].sort(), ['studio:chords', 'studio:ear', 'studio:form', 'studio:fux']); });
test('names read as words, not capitals', () => assert.equal(all.filter(x => x.kind !== 'custom_genre' && x.kind !== 'doc' && /[A-Z]{5}/.test(x.label)).map(x => x.label).join(), ''));
test('the kinds in the addresses are places', () => { for (const id of ['all', 'songs', 'studios', 'racks', 'effects', 'effects.aging', 'pictures', 'learn', 'learn.docs', 'learn.icons', 'genres']) assert.ok(S.has(id) && M.hasCategory(id), id); });
test('a search finds what is here first, then what is elsewhere', () => {
  const r = S.find('racks', 'acid'); assert.ok(r.here.some(x => x.uid === 'rack:acid-box')); assert.ok(r.there.some(x => x.uid === 'studio:acid-line')); assert.ok(S.find('all', 'bach').here.length > 2);
});
