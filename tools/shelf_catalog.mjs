// Read the same room and rack indexes for the shelf test and the photographer.
// Planning the shots does not need a server, a browser or a running page.
import { readFileSync } from 'node:fs';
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
lib.micro.unshift(...S.effectLabs(scripts));
const page = vm.createContext({ console, S88L10n }); page.window = page;
vm.runInContext(read('studio-labs.js'), page);
const labs = page.S88StudioLabs.APPS.map(a => ({ id: a.id, title: a.title, about: '' }));
const catalog = M.buildCatalog({
  libIndex: lib, labApps: labs,
  courses: scripts.courses.map(c => ({ id: c.id, title: c.name })),
  tutorials: lib.tutorials, docs: json('docs/index.json'),
  genresCatalog: json('genres.json').genres,
  // Include the owner's folders when checking that every leaf is reachable.
  customGenres: [{ name: 'MINE', bpm: 90 }], localSampleCds: [{ name: 'CD' }]
});
S.take(catalog);
const all = S.items();

export { UI, read, S, catalog, all };

export function photographs() {
  const list = new Map();
  const racks = new Set();
  for (const it of all) {
    // The first rack in each family stands for it on the map.
    const first = it.kind === 'rack' && !racks.has(it.at.node);
    if (first) racks.add(it.at.node);
    if (first || S.pictured(it)) list.set(S.thumb(it), it.uid);
  }
  ctx.S88App = { reference: {}, modelFrom: {} };
  ctx.S88Daw = { plug() {} };
  ctx.S88 = {};
  vm.runInContext(read('rooms.js'), ctx);
  for (const [key, room] of Object.entries(ctx.S88Rooms.LIST))
    if (!room.lessons) list.set('room-' + key, 'room:' + key);
  return list;
}
