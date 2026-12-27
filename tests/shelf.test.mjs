// The Library (ui/kit/shelf.js): everything the real indexes list has an icon that is drawn, a kind of picture, a name,
// and one place in the tree. A new studio, picture or effect that nobody has placed fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';

const UI = join(import.meta.dirname, '../ui'), read = f => readFileSync(join(UI, f), 'utf8'), json = f => JSON.parse(read(f));
const ctx = vm.createContext({ console, setTimeout, S88L10n }); ctx.window = ctx; ctx.globalThis = ctx;
vm.runInContext("document = undefined; S88StudioLabs = undefined;", ctx);
for (const f of ['kit/icons.js', 'kit/genre-picks.js', 'kit/shelf.js', 'sys-previews.js', 'sys-modules.js']) vm.runInContext(read(f), ctx, { filename: f });
const { S88Shelf: S, S88SysModules: M } = ctx;

// (as ui/browse.js puts the indexes together)
const lib = json('library-index.json'), scripts = json('spl/scripts.json');
lib.repertoire = json('spl/scores/index.json').map(x => ({ name: x.title, path: 'spl/scores/' + x.id + '.spl', ...x }));
for (const k of ['studios', 'racks', 'pictures']) lib[k] = lib[k].map(x => ({ ...x, ...scripts[k].find(y => y.id === x.id) }));
lib.films = scripts.films;
lib.soundPages = json('synthbook/pages/index.json');
for (const x of lib.micro) { const e = scripts.effects.find(y => y.id === x.id); if (e) Object.assign(x, { path: e.path, icon: e.icon, folder: e.folder, about: e.about }); }
const page = vm.createContext({ console, S88L10n }); page.window = page;
vm.runInContext(read('studio-labs.js'), page);
const labs = page.S88StudioLabs.APPS.map(a => ({ id: a.id, title: a.title, about: '' }));
const catalog = M.buildCatalog({ libIndex: lib, labApps: labs, courses: scripts.courses.map(c => ({ id: c.id, title: c.name })), tutorials: lib.tutorials, docs: json('docs/index.json'), genresCatalog: json('genres.json').genres, customGenres: [{ name: 'MINE', bpm: 90 }], localSampleCds: [{ name: 'CD' }] });
S.take(catalog); const all = S.items();
const drawn = new Set(readdirSync(join(import.meta.dirname, '../tools/icons/svg')).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4).replace(/\./g, ':').replace(/\+/g, ' ')));
const which = bad => bad.map(x => x.uid).join(', ');

test('the whole library is there', () => { assert.ok(all.length > 850, String(all.length)); assert.equal(new Set(all.map(x => x.uid)).size, all.length); });
test('every thing has a drawn icon', () => assert.equal(which(all.filter(x => !drawn.has(S.icon(x)))), ''));
test('every kind and every group has a drawn icon', () => assert.equal(S.TREE.flatMap(t => [t, ...t.kids]).filter(n => !drawn.has(n.icon)).map(n => n.id).join(), ''));
test('Room starts and songs share names, addresses and shelves', () => {
  const rooms = all.filter(x => x.kind === 'room'), songs = rooms.filter(x => x.path);
  for (const k of ['id', 'name']) assert.equal(new Set(rooms.map(x => x[k].toLowerCase())).size, rooms.length);
  const paths = readdirSync(join(UI, 'spl/room'), { recursive: true }).filter(f => f.endsWith('.spl')).map(f => 'spl/room/' + f);
  assert.equal(paths.length, 36);
  assert.deepEqual(Array.from(songs, x => x.path).sort(), paths.sort());
  for (const x of songs) {
    assert.equal(S88L10n.t('tablething-start-' + x.id), x.name);
    assert.ok(read(x.path).includes('# @about ' + x.about) && x.about);
    assert.equal(x.at.node, 'room.' + x.folder);
  }
});
test('every room has a photograph', () => assert.equal(which(all.filter(x => S.pictured(x) && !existsSync(join(UI, 'kit/shelf', S.thumb(x) + '.webp')))), '', 'node tools/shelf_thumbs.mjs NAME makes the missing ones'));
test('every thing has one place in the tree, and no place is empty', () => {
  assert.equal(which(all.filter(x => x.at.node === 'more' || !S.has(x.at.node))), '');
  // (Film and glass, and Synth rooms, are filled by what is being built: docs/ROOM-PLAN.md)
  assert.equal(S.TREE.flatMap(t => t.kids).filter(k => !all.some(x => x.at.node === k.id) && !['room.film', 'room.synths'].includes(k.id)).map(k => k.id).join(), '');
  assert.ok(S.TREE.length <= 9);
});
test('what is left out is only what another kind lists', () => { const have = new Set(all.map(x => x.uid)); assert.deepEqual([...new Set(catalog.all.filter(x => !have.has(x.uid)).map(x => x.uid))].sort(), ['studio:chords', 'studio:ear', 'studio:form', 'studio:fux']); });
test('names read as words, not capitals', () => assert.equal(all.filter(x => x.kind !== 'custom_genre' && x.kind !== 'doc' && /[A-Z]{5}/.test(x.label)).map(x => x.label).join(), ''));

// Two files that set one name on the page: the later one wins, and what read the first breaks. (The shelf of the
// genres' rhythms and the Library's shelf once shared a name, and Compose could not write house.)
test('no two files of the page set the same name', () => {
  const sets = new Map(), skip = /^(lib|docs|spl|assets)\//;
  for (const f of readdirSync(UI, { recursive: true }).map(String).filter(f => f.endsWith('.js') && !skip.test(f))) {
    for (const [, name] of read(f).matchAll(/^\s*root\.(S88\w+) = (?!root\.)/gm)) sets.set(name, new Set(sets.get(name)).add(f));
  }
  assert.ok(sets.get('S88Shelf')?.has(join('kit', 'shelf.js')) && sets.has('S88TheoryShelf'));
  assert.deepEqual([...sets].filter(([, files]) => files.size > 1).map(([name, files]) => name + ': ' + [...files].join(', ')), []);
});
