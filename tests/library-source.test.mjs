// The same lists and command graph as the page, with only local files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks'; // headless gives the page a virtual clock

const need = createRequire(import.meta.url);
const read = file => readFileSync(new URL('../ui/' + file, import.meta.url), 'utf8');
const json = file => JSON.parse(read(file + '.json'));
const source = need('../ui/library-source.js');
const H = need('./headless').boot();
await H.ready;
const l10n = need('../ui/lib/l10n');
need('../ui/doc-search');
need('../ui/music-labels');
need('../ui/library-families');
need('../ui/sound-kinds');
need('../ui/audition.js');
need('../ui/find-words');
need('../ui/browse-hear');
need('../ui/browse');
need('../ui/music-labels');
const { S88C: graph, S88LibraryFamilies: folders, S88Library: library } = globalThis;

// Browse loads its four catalog helpers through script tags. Do the same
// requires here, then take even the stand-in document away before measuring.
H.saved.songs.set('Draft 10', '');
H.saved.songs.set('Draft 2', '');
globalThis.document = {
  createElement: () => ({}),
  body: { append(script) { need('../ui/' + script.src); script.onload(); } }
};
const browse = globalThis.S88Browse({ nice: String });
await browse.ready();
delete globalThis.document;
const patches = new Map(json('presets/patches').map(p => [p.name.toUpperCase(), p.patch]));
const patchOf = e => patches.get(e.name.toUpperCase());
const songs = json('songs/index'), docs = json('docs/index'), book = json('docs/book');
const photos = json('photos/index'), films = json('clips/index');
// Supply the same indexes the video commands consult in their when clauses.
globalThis.S88App.nav = { view() {} };
let engine, reads = 0, classified = 0;
function searchDocs(q, index) {
  engine ??= globalThis.S88DocSearch.make(index, json('docs/search'));
  return engine.find(q).list.map(h => ({ name: index[h.at].name, at: h.id }));
}
const options = {
  browse, folders, l10n, songs, docs, book, photos, films, searchDocs,
  song: () => H.M.song,
  patchOf(e) { classified++; return patchOf(e); },
  read(file) { reads++; return read(file); }
};

async function walk(src, first) {
  const chunks = [first];
  for (const c of chunks) {
    for (let i = 1; i < c.ids.length; i++) {
      if (c.more[i] & 1) chunks.push(await src.chunk(c.ids[i]));
    }
  }
  return chunks;
}

// With --expose-gc report retained heap, excluding the page and input indexes.
// The walk retains every chunk. Atlas itself can discard distant ones.
globalThis.gc?.();
const startHeap = process.memoryUsage().heapUsed;
const start = performance.now();
const src = source.create(options);
const first = await src.chunk(src.root);
const initial = performance.now() - start;
const firstHeap = process.memoryUsage().heapUsed - startHeap;
assert.equal(classified, 0);
const chunks = await walk(src, first);
const elapsed = performance.now() - start;
globalThis.gc?.();
const heap = process.memoryUsage().heapUsed - startHeap;
assert.equal(reads, 0);
assert.equal(engine, undefined);
assert(classified > 0);
assert(initial < 20, initial + ' ms for the first chunk');
assert(elapsed < 150, elapsed + ' ms for the space');

const all = new Map(chunks.map(c => [c.id, c]));
const catalog = new Map();
let bytes = 0, largest = 0, calls = 0;
const context = { t: 1, i: 0, thing: { kind: 'CLIP', name: 'Loop' } };
function checkCommands(id, kind) {
  const pair = src.commands(id, context);
  // One that needs to be told more is there to be read.
  if (kind === 'command' && !src.entry(id).use) return assert.equal(pair, null);
  assert(pair, id);
  for (const { cmd, args } of [pair.press, pair.use]) {
    assert(graph.get(cmd), cmd);
    assert.deepEqual(graph.checkArgs(cmd, args), [], id);
    assert(graph.can(cmd, args), cmd + ' ' + id);
    if (cmd === 'disk.open') {
      assert(songs.some(d => d.file === args.file && d.name === args.name));
    }
    if (cmd.startsWith('library.') && kind !== 'command') {
      const e = browse.get(args.id);
      assert(e?.[cmd.split('.')[1]], id);
      assert.equal(src.entry(id), e);
    }
    if (cmd === 'go.to') {
      const address = decodeURI(args.address.slice(1).replace(/\/in$/, ''));
      if (!address.startsWith('manual.')) assert(browse.get(address)?.open, address);
    }
    calls++;
  }
  if (kind === 'instrument' && id.startsWith('lib/sounds/')) {
    assert.equal(pair.press.cmd, 'library.hear');
    assert.equal(pair.use.cmd, 'library.use');
    assert.equal(pair.use.args.t, 1);
  }
  // (the Scores row is a door to a room, not a thing to keep)
  if (id.startsWith('lib/songs/') && !id.endsWith('/room:scores') || kind === 'genre') assert(pair.keep, id);
  if (kind === 'genre') assert.equal(pair.press.cmd, 'library.use');
  if (kind === 'picture') assert.equal(pair.press.cmd, 'film.put');
  if (id.startsWith('lib/manual/')) {
    assert.equal(kind, 'manual');
    assert.equal(pair.anchor, id.split('#')[1]);
  }
}

for (const c of chunks) {
  assert.equal(c.id, c.ids[0]);
  assert(c.rev);
  const size = Buffer.byteLength(JSON.stringify(c));
  bytes += size;
  largest = Math.max(largest, size);
  assert(size <= 65536, c.id);
  assert(c.ids.length > 1 && c.ids.length <= 600, c.id);
  assert.equal(c.rects.length, c.ids.length * 4);
  for (const column of [c.names, c.notes, c.up, c.more, c.kind, c.color, c.size]) {
    assert.equal(column.length, c.ids.length);
  }
  for (let i = 1; i < c.ids.length; i++) {
    const id = c.ids[i], kind = c.kinds[c.kind[i]];
    assert(c.names[i]?.trim() && kind && c.colors[c.color[i]], id);
    assert.equal(c.up[i], 0);
    const [x, y, w, h] = c.rects.slice(i * 4, i * 4 + 4);
    assert(x >= 0 && y >= Math.min(0.12, c.aspect * 0.08) - 1e-6, id);
    assert(w > 0 && h > 0 && x + w <= 1.000001 && y + h <= 1.000001, id);
    if (c.more[i] & 1) assert(Math.abs(all.get(id).aspect / (c.aspect * w / h) - 1) < 0.01, id);
    assert(!catalog.has(id), id);
    catalog.set(id, [c.names[i], kind]);
    if (kind === 'folder') continue;
    if (!id.startsWith('lib/')) {
      if (id === 'song') checkCommands(id, kind);
      continue;
    }
    assert(c.notes[i]?.trim() && c.notes[i].length <= 96, id);
    checkCommands(id, kind);
  }
}

// Count the actual library, independently of how the source groups it.
// Aging machines have a second address, of the wear presets.
const entries = browse.shelves.flatMap(s => s.families.flatMap(f => f.items));
// (a score has no place of its own: the room of them, one door, has them all)
const expected = entries.filter(e => !['song', 'repertoire'].includes(e.src?.kind)).map(e => e.id);
for (const e of entries) if (e.src?.kind === 'repertoire') assert.equal(src.place(e.id), 'lib/songs/room:scores', e.id);
const got = [];
for (const [id, [, kind]] of catalog) {
  if (id.startsWith('lib/') && kind !== 'folder') got.push(src.entry(id)?.id || id);
}
expected.push(...songs.map(d => 'song:' + d.file.slice(0, -5)));
expected.push(...photos.map(p => 'lib/pictures/photos/' + p.id));
expected.push(...films.map(f => 'lib/pictures/clips/' + f.id));
for (const d of docs) {
  expected.push('lib/manual/' + d.name);
  for (const h of d.heads) expected.push('lib/manual/' + d.name + '#' + h.id);
}
assert.deepEqual(got.sort(), expected.sort());
assert.equal(new Set(got).size, got.length);
assert.equal(entries.filter(e => e.shelf === 'genres').length, json('genres').genres.length);
const presets = entries.flatMap(e => e.item ? [e.item.id] : []);
// Two reset values and a stale rack with no script are absent from Browse.
const absent = library.items().filter(p => !presets.includes(p.id));
assert.deepEqual(absent.filter(p => p.kind !== 'wear').map(p => p.id), ['patches:init', 'inserts:off']);
for (const p of absent) if (p.kind === 'wear') assert.equal(browse.get(p.id).id, 'aging:' + p.ref);

const ids = id => all.get(id).ids.slice(1);
assert.deepEqual(first.names.slice(1), ['This song', 'Sounds', 'Effects', 'Parts', 'Songs',
  'Genres', 'Racks', 'Room', 'Studios', 'Pictures', 'Learn', 'Scripts', 'Commands', 'Manual']);
// A folder says how many things are in it before it is opened, and has an icon.
for (const c of chunks) for (const id of [c.id, ...c.ids]) {
  if (!id.startsWith('lib/') || catalog.get(id)?.[1] !== 'folder') continue;
  const things = [], inside = [id];
  for (const p of inside) for (const k of all.get(p).ids.slice(1)) {
    if (catalog.get(k)[1] === 'folder') inside.push(k);
    else if (!k.endsWith('/room:scores')) things.push(k); // (a door is not counted)
  }
  assert.equal(src.total(id), things.length, id);
  assert(src.icon(id), id);
}
assert(ids('lib/songs')[0].endsWith('/room:scores')); // the door to the scores is first
assert.equal(all.get('lib/songs').names[2], 'Yours');
assert.deepEqual(all.get(ids('lib/songs')[1]).names.slice(1), ['Draft 2', 'Draft 10']);
// Every song on the disk is on the shelf, and can be heard and opened from it.
assert.deepEqual(json('library-index').songs, songs);
for (const d of songs) assert.equal(browse.get('song:' + d.file.slice(0, -5))?.src?.file, d.file);
assert.deepEqual(ids('lib/songs/@factory'), songs.map(d => 'lib/songs/song:' + d.file.slice(0, -5)));
assert.equal(all.get('lib/sounds').names[1], 'Modeled instruments');
assert(all.get('lib/sounds/@models').names.includes('Bowed strings'));
assert(all.get('lib/sounds/@bowed').names.includes('Violin, model'));
const waveFolders = ids('lib/sounds/@wave-cubes');
const cubes = waveFolders.flatMap(ids);
for (const item of library.items().filter(i => i.kind === 'waves' || i.family === 'Wave cubes')) {
  assert(cubes.includes('lib/sounds/' + item.id), item.id);
  assert(browse.search('wavetable').some(e => e.id === item.id), item.id);
}
assert(all.get('lib/sounds/@wave-cubes/Analog').names.includes('Saw'));
assert(all.get('lib/sounds/@wave-cubes/Analog').names.includes('Analog cube'));
const shelf = id => browse.shelves.find(s => s.id === id);
assert.deepEqual(ids('lib/genres'), shelf('genres').families.map(f => 'lib/genres/@' + f.id));
const effects = shelf('effects').families;
assert.equal(effects[0].name, 'Labs');
assert.deepEqual(effects[0].items.map(e => e.item.lab).sort(), Object.keys(H.M.LABS).sort());
for (const entry of effects[0].items) {
  const sample = await browse.sample(entry);
  assert.equal(sample.tracks[0].inserts[0].type, entry.item.lab);
}
for (const f of effects) {
  assert.ok(f.items.length > 1, f.name);
  assert.deepEqual(ids('lib/effects/@' + f.id),
    f.items.map(e => 'lib/effects/' + e.id));
}
assert.deepEqual(ids('lib/manual').flatMap(ids), docs.map(d => 'lib/manual/' + d.name));
for (const d of docs) if (d.heads.length) {
  const id = 'lib/manual/' + d.name;
  assert.deepEqual(ids(id), d.heads.map(h => id + '#' + h.id));
}
for (const family of ids('lib/genres')) for (const group of ids(family)) {
  // One alone is there itself, and an address of the folder it once had leads to where it is.
  if (catalog.get(group)[1] !== 'folder') {
    assert.equal(src.place(family + '/' + (src.entry(group).src.raw.tradition || 'NONE')), family);
    continue;
  }
  assert(ids(group).length > 1, group);
  const styles = ids(group).map(id => src.entry(id).src.raw);
  assert.equal(new Set(styles.map(s => s.tradition)).size, 1);
  const years = styles.map(s => s.year);
  assert.deepEqual(years, years.toSorted((a, b) => a - b));
}

// Reproducible permutations of the independent catalogs. The live timeline
// stays in musical order, including the pattern numbers that refer to tracks.
let seed = 88;
function shuffle(xs) {
  const copy = xs.slice();
  for (let i = copy.length - 1; i > 0; --i) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
const shelves = shuffle(browse.shelves).map(s => ({ ...s,
  families: shuffle(s.families).map(f => ({ ...f, items: shuffle(f.items) }))
}));
const shuffled = source.create({ ...options, browse: { ...browse, shelves },
  songs: shuffle(songs), docs: shuffle(docs).map(d => ({ ...d, heads: shuffle(d.heads) })),
  photos: shuffle(photos), films: shuffle(films) });
const again = new Map();
for (const c of await walk(shuffled, await shuffled.chunk('lib'))) {
  c.ids.slice(1).forEach((id, j) => again.set(id, [c.names[j + 1], c.kinds[c.kind[j + 1]]]));
}
assert.deepEqual(again, catalog);

const piano = 'lib/sounds/patches:grand-piano-sampled';
const cold = source.create(options);
assert.equal((await cold.path(piano))[0], 'lib');
assert.equal((await cold.path('song/p0'))[1], 'song');
const purpose = 'lib/manual/products#purpose';
assert.deepEqual(await cold.path(purpose),
  ['lib', 'lib/manual', 'lib/manual/@intro', 'lib/manual/products']);
assert.equal((await cold.content(purpose)).lines[0], '## Purpose');
assert.equal((await cold.content('lib/manual/products')).lines[0], '# The seven products');
assert.equal(reads, 1);
// Reordered heading rows must still open the right passage. Check every
// indexed anchor against the chapter on disk, including generated references.
for (const doc of docs) {
  for (const h of doc.heads) {
    const page = await shuffled.content('lib/manual/' + doc.name + '#' + h.id);
    assert.equal(page.of, 'lib/manual/' + doc.name);
    assert.match(page.lines[0], h.sub ? /^### / : /^## /);
    assert.equal(page.to - page.at, page.total);
  }
}
assert.equal((await shuffled.content(purpose)).lines[0], '## Purpose');
assert.equal(reads, 1 + docs.filter(d => d.heads.length).length); // chapters without headings are not read in the loop
assert.equal((await cold.content(piano)).data.id, 'patches:grand-piano-sampled');
assert.equal((await cold.content('lib/genres/genre:house')).data.bpm, 123);
assert.equal(cold.picture('lib/pictures/clips/f-clock'), 'clips/f-clock.jpg');
assert.deepEqual(cold.commands(piano).use.args, { id: 'patches:grand-piano-sampled' });

// Opening a cold address in the real column model only needs its path.
const columns = need('../ui/lib/atlas/columns.js');
const space = need('../ui/lib/atlas/space.js').create(source.create(options));
for (const id of [purpose, piano, 'song/p0']) {
  const path = await space.source.path(id);
  space.begin();
  for (const parent of path) space.get(parent, 0);
  space.end();
  await H.tick();
  const state = columns.read(space, id);
  assert.deepEqual(state.path.map(n => n.id), [...path, id]);
  assert.equal(state.current.id, id);
}
space.close();


assert.equal((await src.search('Grand piano, sampled', 1))[0].id, piano);
assert((await src.search('patches', 1000)).some(h => h.id === piano));
// (every score leads to one door, so they are one hit there)
/** @typedef {{ id: string, src?: { kind?: string } }} Found */
/** @type {Found[]} */
const found = browse.search('grand piano');
const hits = found.map(e => e.src?.kind === 'repertoire' ? { id: 'room:scores' } : e);
const ranked = hits.filter((e, i) => hits.findIndex(x => x.id === e.id) === i);
assert.deepEqual((await src.search('grand piano', ranked.length)).map(h => src.entry(h.id).id),
  ranked.map(e => e.id));
assert(browse.search('piannno').some(e => e.id === 'patches:grand-piano-sampled' || /piano/i.test(e.name)), 'a slip of the pen is forgiven');
assert((await src.search('counterpiont', 50)).some(h => h.id.includes('manual/counterpoint')));
assert.deepEqual(await src.search('  '), []);
assert((await src.search('matrix room')).some(h => h.id === 'lib/songs/song:matrix-room'));
assert((await src.search('Draft 2')).some(h => h.id === 'lib/songs/mine:songs/Draft 2'));
assert.equal(l10n.missing.size, 0);
// Neither an empty family nor an unnamed member may leave a box behind.
const empty = source.create({
  l10n, folders, browse: { shelves: [{ id: 'scripts', families: [
    { name: 'Empty', items: [] }, { name: 'Blank', items: [{ name: ' ' }] }
  ] }] }
});
assert.deepEqual((await empty.chunk('lib')).ids, ['lib']);
assert.deepEqual(H.errors, []);
console.log(`library: ${got.length} items, ${chunks.length} chunks, ${calls} commands checked`);
console.log(`first ${initial.toFixed(2)} ms, whole ${elapsed.toFixed(2)} ms`);
if (globalThis.gc) console.log(`heap first +${firstHeap} B, retained after walk ${heap} B`);
console.log(`JSON first ${Buffer.byteLength(JSON.stringify(first))}, largest ${largest}, total ${bytes} B`);

const preview = need('../ui/library-preview.js');
const sheet = need('../ui/lib/atlas/sheet.js');
for (const data of json('genres').genres) {
  const page = preview.genre({ name: data.name }, data, l10n.t);
  assert.equal(sheet.wrong(page), '', data.name);
  const beat = page.parts.find(p => p.name === l10n.t('notes-beat'));
  assert.equal(beat.steps?.rows.length || 0, Object.keys(data.drums).length, data.name);
  if (!beat.steps) assert.equal(beat.text, l10n.t('library-no-drums'));
}
const nice = globalThis.S88Settings.nice;
for (const c of chunks) {
  if (c.id.startsWith('lib/genres') || c.id === 'song')
    for (const name of c.names) assert.equal(name, nice(name));
  if (c.id.startsWith('lib/manual')) assert.deepEqual(c.colors, ['#4d5358']);
  if (c.kinds[c.kind[0]] === 'folder') assert.deepEqual(src.inside(c.id), c.names.slice(1));
  for (const label of [...c.names, ...c.notes])
    assert.doesNotMatch(label, /PATCH:|KIT:|lib\/|\b(?:HOUSE|ARAB POP|INTRO B)\b/);
}
for (const id of ids('lib')) {
  const count = ids(id).length;
  assert.equal(cold.count({ id, kids: [] }), l10n.t('library-items', { count }));
}
const actions = [];
const pair = src.commands('lib/genres/genre:house', { t: 2 });
const page = {
  keep: async () => { actions.push('keep'); },
  active: () => true,
  exec: (id, args, o) => actions.push([id, args, o])
};
await preview.perform(pair, false, page);
assert.deepEqual(actions, ['keep', ['library.use', { id: 'genre:house', t: 2 }, { confirmed: true }]]);
await preview.perform(pair, false, { ...page, active: () => false });
await assert.rejects(preview.perform(pair, false, {
  ...page, keep: async () => { throw Error('save failed'); }
}), /save failed/);
assert.deepEqual(actions.slice(2), ['keep']);
assert.equal(src.place('genres'), 'lib/genres');
assert.equal(src.place('studio:acid'), 'lib/studios/studio:acid');
assert.equal(src.commands('lib/studios/studio:acid').press.args.address, '#studio:acid/in');
assert.equal(src.place('sounds/keys'), 'lib/sounds/@keys');
assert((await src.search('flute model', 40)).some(x => x.id === 'lib/sounds/patches:flute-model'));
assert((await src.search('sidechain', 40)).some(x => x.id.startsWith('lib/manual/')));
assert.equal(src.place('manual.first-song'), 'lib/manual/first-song');
assert.equal(src.place('patches:flute-model'), 'lib/sounds/patches:flute-model');
assert.equal(src.place('sounds.drum-kits'), 'lib/sounds/@kits');
// What has moved to a shelf of its own is still found by its old address.
assert.equal(src.place('lib/studios/rack:mono3'), 'lib/racks/rack:mono3');
assert.equal(src.place('lib/sounds/waves:saw'), 'lib/sounds/waves:saw');
assert.equal(src.place('lib/effects/wear:tape'), 'lib/effects/aging:tape');
const tracks = [{ mode: 3 }, { mode: 0 }, { mode: 0 }];
const flute = src.entry(src.place('patches:flute-model'));
assert.equal(preview.target(flute, tracks, 2), 2);
assert.equal(preview.target(flute, tracks, 0), 1);
assert.equal(preview.target(flute, tracks.slice(0, 1), 0), -1);

const model = need('../ui/lib/atlas/model.js');
for (const size of [{ w: 390, h: 740 }, { w: 1280, h: 746 }]) {
  const aspect = size.w < size.h ? .56 : 1.8;
  let song = H.M.song;
  const g = {
    nice, color: t => '#' + String(100000 + t),
    sceneAt: i => globalThis.S88Edits.sceneOf(song, i),
    secBars: p => p.bars * (p.repeat || 1),
    patAt: (i, t) => g.sceneAt(i).pats[t] ?? -1,
    clipSpans: () => []
  };
  const catalog = source.create({
    ...options, aspect, g, song: () => song,
    arrangement: box => preview.arrangement(song, g, box),
    sheet: (n, data) => n.kind === 'genre' ? preview.genre(n, data, l10n.t) : null
  });
  const m = model.create({
    source: catalog, measure: t => t.length * .56, still: () => true,
    traits: n => n.more & 2 || n.id.startsWith('song') ? { zoom: 'none' } : null
  });
  let time = 0;
  const run = (id, args) => m.run(id, args, time);
  let last; // (a frame in which nothing is new has no list)
  async function paint() {
    let list = last;
    for (let i = 0; i < 12; i++) {
      time += 20;
      list = m.tick(time, size).list || list;
      await new Promise(resolve => setImmediate(resolve));
    }
    for (const b of m.scene.shown) {
      if (b.kind !== 'folder' || m.scene.open(b.id) || b.w < 100 || b.h < 85) continue;
      if (b.x < 0 || b.y < 0 || b.x + b.w > size.w || b.y + b.h > size.h) continue;
      assert(list.some(o => o.id === b.id && o.role === 'note'), 'empty folder ' + b.name);
    }
    return last = list;
  }
  run('type.size', { times: 1.2 });
  const list = await paint();
  for (const name of first.names.slice(1)) {
    const label = list.find(x => x.op === 'text' && x.text === name);
    assert(label?.size >= 13 && label.a > .9, name + ' at ' + size.w);
  }
  const marks = (ops, id) => ops.filter(o => o.id === id && o.op === 'text');
  const boxes = ops => ops.filter(o => o.op === 'rect' && o.r >= 0);
  const cell = id => boxes(list).find(o => o.id === id);
  for (const k of ['w', 'h']) assert(Math.abs(cell('song')[k] - cell('lib/sounds')[k]) < 1);
  assert.equal(boxes(list).filter(o => /^song\/t\d+$/.test(o.id)).length, song.tracks.length);
  assert.equal(boxes(list).filter(o => /^song\/p\d+$/.test(o.id)).length, song.sections.length);
  assert(boxes(list).some(o => /^song\/p\d+\/t/.test(o.id)));
  if (size.w === 390) {
    for (const id of ids('lib').slice(1)) {
      const notes = marks(list, id).filter(o => o.role === 'note');
      // (what is in a shelf is said in full ink, smaller and lighter than its name)
      const name = marks(list, id).find(o => o.role === 'face');
      assert(notes.length, id);
      for (const o of notes) assert(o.size < name.size && o.weight < name.weight && o.size >= 13, id);
      if (cell(id).h > 100) assert.match(notes.at(-1).text, /^\d+ more$/);
    }
  }
  async function see(id) {
    run('eye.go', { id, now: true });
    const ops = await paint();
    for (const o of ops) if (o.op === 'text')
      assert.doesNotMatch(o.text, /PATCH:|KIT:|lib\/|\b(?:HOUSE|ARAB POP|INTRO B)\b/);
    return ops;
  }
  const sounds = await see('lib/sounds');
  if (size.w === 390) {
    assert(marks(sounds, 'lib/sounds/@models').some(o => o.role === 'face' && o.text === 'Modeled instruments'));
  } else {
    for (const id of ['models', 'voices', 'wave-cubes', 'kits'])
      assert(marks(sounds, 'lib/sounds/@' + id).some(o => o.role === 'note'), id);
  }
  await see('lib/genres');
  const house = 'lib/genres/genre:house';
  const text = marks(await see(house), house).map(o => o.text);
  for (const word of ['House', '123 bpm', 'Chicago', 'Dorian', 'Kick', 'Clap', 'Hat',
    'Open hat', 'Rim', 'Kit', 'Club kit', 'Sounds', 'Sub bass']) {
    assert.equal(text.filter(t => t.includes(word)).length, 1, word);
  }

  await see('song/p0');
  assert(m.scene.of('song/p0'), 'a short part remains reachable by address');

  // Switch the live object without recreating the source. The first part
  // lasts three times as long, including repeats, and only one track plays.
  song = {
    sections: [{ scene: 'a', bars: 2, repeat: 3 }, { scene: 'b', bars: 2 }],
    scenes: [{ id: 'a', name: 'INTRO B', pats: [0, -1] }, { id: 'b', name: 'END', pats: [-1, -1] }],
    tracks: [{ name: 'BASS', patterns: [{ notes: [{}] }] }, { name: 'KIT', patterns: [] }]
  };
  catalog.touch();
  const drawing = await see('song');
  const blocks = boxes(drawing).filter(o => /^song\/p\d+\/t/.test(o.id));
  assert.deepEqual(blocks.map(o => o.id), ['song/p0/t0']);
  assert.equal(blocks[0].color, g.color(0));
  const spans = boxes(drawing).filter(o => /^song\/p\d+$/.test(o.id));
  assert(Math.abs((spans[0].w + 2) / (spans[1].w + 2) - 3) < .01);
  assert.equal(marks(drawing, 'song/t0')[0].text, 'Bass');
  assert.equal(marks(drawing, 'song/p0')[0].text, 'Intro b');
  song = H.M.song;
  catalog.touch();
  for (const id of ['lib/sounds/patches:flute-model', 'song']) {
    run('eye.go', { id, share: .55, now: true });
    await paint();
    assert.equal(m.spot().id, id);
    run('eye.zoom', { factor: 2.3, x: size.w / 2, y: size.h / 2 });
    await paint();
    run('lock.gesture', { factor: 2.3, ended: true });
    await paint();
    assert.equal(m.lock.id, id);
    assert.equal(m.lock.state, 'locked');
    run('back');
    await paint();
  }
  m.close();
}

// A phrase is only a carrier for the sound. Its notes must never come
// along, even when making a new track. Effects take the same undo path.
const original = structuredClone(H.M.song);
const history = globalThis.S88Doc.history;
const steps = history.length;
const destination = preview.target(flute, original.tracks, 1);
function undoOne() {
  assert.equal(history.length, steps + 1);
  graph.exec('edit.undo');
  assert.deepEqual(H.M.song, original);
}
const phrase = await browse.sample(flute);
const cut = phrase.tracks[0].patch.cut - 10;
const altered = globalThis.S88Ops.apply(phrase,
  globalThis.S88Ops.set(['tracks', 0, 'patch', 'cut'], cut));
assert.notEqual(phrase.tracks[0].patch.cut, cut);
assert.deepEqual(H.M.song, original);
for (const add of [false, true]) {
  assert(preview.put(flute, altered, destination, add));
  const track = H.M.song.tracks.at(add ? -1 : destination);
  assert.equal(track.patch.cut, cut);
  if (add) assert.equal(track.patterns[0].notes.length, 0);
  else assert.deepEqual(track.patterns, original.tracks[destination].patterns);
  undoOne();
}
for (const kind of ['inserts', 'fx']) {
  const e = entries.find(e => e.item?.kind === kind);
  const sample = structuredClone(await browse.sample(e));
  const shared = kind === 'fx';
  const unit = shared ? sample.buses[0].inserts[0] : sample.tracks[0].inserts[0];
  if (shared) sample.buses[0].level = 37; else unit.mix = 37;
  assert(preview.put(e, sample, destination, false));
  const track = H.M.song.tracks[destination];
  if (shared) {
    // A song that has this effect on a bus already keeps the one bus.
    const same = original.buses.findIndex(b => b.inserts?.[0]?.type === unit.type);
    const k = same < 0 ? original.buses.length : same;
    assert.equal(H.M.song.buses.length, original.buses.length + (same < 0 ? 1 : 0), 'one bus for one effect');
    assert.deepEqual(H.M.song.buses[k].inserts[0], { ...unit, cell: original.buses[k]?.inserts[0].cell ?? 0 });
    assert(track.sends[k] > 0);
  } else {
    const grid = H.M.gridOf(original.tracks[destination], [...original.tracks[destination].inserts, unit]);
    assert.deepEqual(track.inserts, grid.inserts);
    assert.deepEqual(track.joins, grid.joins);
  }
  undoOne();
}
