// Studio's library as an Atlas Source, for the Map and for the library beside the song. Pass the ready S88Browse, S88LibraryFamilies,
// patchOf(entry), l10n, song() and the indexes for songs, films, photos, docs
// and the manual's book. Recreate on a change of lists or language. The live
// song has its own watch/touch. No page, file system or command registry here.
//
// read(path) supplies Markdown when a chapter has no md. searchDocs(q, docs)
// is the optional Chapter.search for full text. picture(entry, rev) gives a URL.
// commands(id, { t, i, thing }) returns { press, use, keep?, anchor? }.
// t defaults to the selected track. Only a rendered picture needs i and thing.
(function (root) {
'use strict';
const Atlas = root.S88AtlasMath || require('./lib/atlas/math.js');
const Song = root.S88AtlasSong || require('./library-song.js');
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const byName = (a, b) => natural.compare(a.name, b.name);
const named = e => e.name?.trim();
const brief = (s = '') => s.length <= 96 ? s : s.slice(0, 95).trimEnd() + '…';
const isSong = id => id === 'song' || id.startsWith('song/');
const chapter = d => 'lib/manual/' + d.name;
const heading = (d, h) => chapter(d) + (h ? '#' + h : '');

function revision(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; ++i) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function group(list, key) {
  const groups = new Map();
  for (const x of list) {
    const k = key(x);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(x);
  }
  return groups;
}

// Folder keys belong to the catalog, never to the translated labels.
// Only the immediate children are made on opening a folder. So a folder is
// told how many things are in it, at any depth, and the icon that stands for it.
function folder(id, name, children, total, icon) {
  return { id, name, children, total, icon, kind: 'folder' };
}

function family(base, key, name, entries) {
  return folder(base + '/@' + key, name, () => entries.map(e => item(base, e)),
    entries.length, entries[0]?.icon);
}
const sum = list => list.reduce((n, f) => n + f.total, 0);
const within = (id, name, list, icon = list[0]?.icon) =>
  folder(id, name, () => list, sum(list), icon);

const scriptKinds = {
  lessons: 'lesson', effects: 'effect', instruments: 'instrument', voices: 'voice',
  panels: 'panel', mangles: 'mangle', 'clip-mangles': 'clip-mangle'
};

function kindOf(e) {
  switch (e.shelf) {
    case 'songs': return e.open ? 'studio' : e.src?.kind === 'repertoire' ? 'score' : 'song';
    case 'sounds': return 'instrument';
    case 'effects': return 'effect';
    case 'parts':
      if (e.item.kind === 'effects') return 'effect';
      return e.item.kind === 'mangles' ? 'mangle' : 'preset';
    case 'genres': return 'genre';
    case 'scripts': return scriptKinds[e.id.split('/')[0].slice(4)] || 'spl';
    case 'pictures': return 'picture';
    case 'racks': return 'rack';
    case 'learn': return e.src.kind === 'tutorial' ? 'tutorial' : 'lesson';
    case 'studios': case 'room': return 'studio';
    case 'commands': return 'command';
  }
}

function item(base, e) {
  // Two scripts may have the same stem. Browse's short alias goes to
  // whichever it saw first. Only the file path identifies both for good.
  const key = e.shelf === 'scripts' && e.src?.path ? e.src.path : e.id;
  return {
    id: base + '/' + key, name: e.name, kind: kindOf(e), entry: e,
    note: brief(e.about || e.says || '')
  };
}

function sounds(groups, options, msg) {
  const base = 'lib/sounds', { folders, patchOf } = options;
  const made = [
    msg('folder-modelled-instruments'), msg('folder-voices'), msg('folder-analogue'),
    msg('folder-fm'), msg('folder-wave-cubes'), msg('folder-bent-and-shaped-waves'),
    msg('folder-spectra-and-grains'), msg('folder-creatures-and-chaos'),
    msg('folder-neuron-voices'), msg('folder-drones'), msg('folder-drum-kits'),
    msg('folder-sampled'), msg('library-general-midi')
  ];
  const models = [
    msg('folder-pianos-and-keys'), msg('folder-plucked-strings'),
    msg('folder-bowed-strings'), msg('folder-woodwind'), msg('folder-brass'),
    msg('folder-organs-and-reeds'), msg('folder-struck-bars-and-skins'),
    msg('folder-built-from-parts')
  ];
  const bins = made.map(() => []), instruments = models.map(() => []);
  const rank = ['Keys', 'Guitar', 'Bass', 'Strings', 'Woodwind', 'Brass',
    'Mallets', 'Voice', 'Drums', 'Synth', 'Texture'];
  const order = f => (rank.indexOf(f.name) + 1) || Infinity;
  const out = [];
  for (const f of groups.slice().sort((a, b) => order(a) - order(b))) {
    if (f.name === 'Yours') {
      out.push(family(base, f.id, msg('shelves-yours'), f.items.slice().sort(byName)));
      continue;
    }
    for (const e of f.items) {
      if (!named(e)) continue;
      const [i, j] = e.saved?.family ? [0, 7] : folders.howMade(e, patchOf);
      (j == null ? bins[i] : instruments[j]).push(e);
    }
  }
  const add = (lists, names, keys) => lists.flatMap((list, i) => {
    if (!list.length) return [];
    if (keys[i] !== 'wave-cubes') return [family(base, keys[i], names[i], list)];
    const families = new Map(list.filter(e => e.item?.kind === 'waves').map(e => [e.item.ref, e.item.group]));
    const waves = group(list, e => {
      if (e.item?.family === 'Wave cubes') return e.item.group;
      const p = patchOf(e), op = (root.S88?.layers?.(p) || p?.ops || []).find(o => ['TABLE', 'VECTOR'].includes(o.type));
      return families.get(op?.table) || 'Digital';
    });
    /** @type {Record<string, string>} */
    const WAVE_FAMILY = {
      analog: 'wave-family-analog', organ: 'wave-family-organ', piano: 'wave-family-piano', vowels: 'wave-family-vowels',
      digital: 'wave-family-digital', fm: 'wave-family-fm', harmonics: 'wave-family-harmonics', noise: 'wave-family-noise',
      guitar: 'wave-family-guitar', bass: 'wave-family-bass', winds: 'wave-family-winds', brass: 'wave-family-brass',
      strings: 'wave-family-strings', bells: 'wave-family-bells', recordings: 'wave-family-recordings', lfo: 'wave-family-lfo',
      song: 'wave-family-song',
    };
    const children = Array.from(waves, ([key, items]) => {
      const fk = WAVE_FAMILY[key.toLowerCase()];
      return family(base, 'wave-cubes/' + key, fk ? msg(fk) : key, items.sort(byName));
    });
    return [within(base + '/@wave-cubes', names[i], children.sort(byName))];
  });
  const model = add(instruments, models, [
    'keys', 'plucked', 'bowed', 'wind', 'brass', 'organs', 'struck', 'built'
  ]);
  if (model.length) out.push(within(base + '/@models', made[0], model));
  return out.concat(add(bins, made, [
    'models', 'voices', 'analogue', 'fm', 'wave-cubes', 'shaper', 'spectra',
    'wild', 'neuron', 'drones', 'kits', 'sampled', 'gm'
  ]));
}

function songs(groups, index, msg) {
  const base = 'lib/songs';
  const saved = groups.find(f => f.name === 'Yours');
  const out = [];
  const door = groups.flatMap(f => f.items).find(e => e.id === 'room:scores');
  if (door) out.push(item(base, door));
  if (saved) out.push(family(base, saved.id, msg('shelves-yours'),
    saved.items.slice().sort(byName)));
  // The disk index can be ahead of library-index.json. Keep its file order
  // and use the graph's disk command even for a disk Browse hasn't seen.
  const known = new Map(groups.flatMap(f => f.items).map(e => [e.src?.file, e]));
  if (index.some(named)) out.push(folder(base + '/@factory', msg('folder-demo-songs'), () =>
    index.map(d => {
      const e = known.get(d.file);
      const id = 'song:' + d.file.replace(/\.json$/, '');
      const node = item(base, e || { id, name: d.name, about: d.about, shelf: 'songs',
        src: { kind: 'song', file: d.file, raw: d }, hear: true, use: true });
      node.disk = d;
      return node;
    }), index.filter(named).length, 'pSong'));
  return out;
}

// A folder of scores has one for each set of pieces, in the shelf's order, and those are in the order of the set
function printedIn(base, f, title) {
  const sets = root.S88Shelf?.SETS || [], id = base + '/' + f.id;
  const at = (a, b) => (a.no || 0) - (b.no || 0) || byName(a, b);
  const pieces = f.items.filter(named).sort(at);
  return folder(id, title(f.name), () => {
    const parts = Array.from(group(pieces, e => e.set || ''))
      .sort(([a], [b]) => !a - !b || sets.indexOf(a) - sets.indexOf(b));
    return parts.flatMap(([set, list]) => set
      ? [folder(id + '/' + set, title(set), () => list.map(e => item('lib/songs', e)), list.length, 'studyNotes')]
      : list.map(e => item('lib/songs', e)));
  }, pieces.length, 'studyNotes');
}
/** the composers, by surname; music with no known composer is last */
function scores(families, title) {
  const last = f => !f.name || /^(Traditional|Anonymous|Unknown)/i.test(f.name);
  return families.slice().sort((a, b) => last(a) - last(b) || byName(a, b))
    .map(f => printedIn('lib/songs/@scores', f, title));
}
/** what a beginner can start with, by kind */
function beginner(families, title) {
  const kinds = root.S88Shelf?.BEGINNER || [];
  return families.slice().sort((a, b) => kinds.indexOf(a.name) - kinds.indexOf(b.name))
    .map(f => printedIn('lib/songs/@beginner', f, title));
}

function genre(e, msg) {
  const { bpm, year, place } = e.src.raw;
  const date = year < 0 ? msg('unit-year-bc', { year: String(-year) }) : year;
  const details = [msg('app-bpm', { n: bpm }), place, date].filter(Boolean);
  return { ...item('lib/genres', e), note: brief(details.join(', ')) };
}

function genres(f, title, msg) {
  const id = 'lib/genres/@' + f.id;
  const styles = f.items.filter(named);
  return folder(id, title(f.name), () => {
    const traditions = group(styles, e => e.src.raw.tradition);
    return Array.from(traditions, ([key, entries]) => {
      entries.sort((a, b) => a.src.raw.year - b.src.raw.year || byName(a, b));
      // (one alone needs no folder around it)
      if (entries.length === 1) return genre(entries[0], msg);
      return folder(id + '/' + key, key || title(f.name),
        () => entries.map(e => genre(e, msg)), entries.length, entries[0].icon);
    });
  }, styles.length, styles[0].icon);
}

function documentNode(doc) {
  const heads = doc.heads.filter(h => h.text?.trim());
  return {
    id: chapter(doc), name: doc.title, note: brief(doc.about), kind: 'manual', doc,
    children: heads.length ? () => heads.map(h => ({
      id: heading(doc, h.id), name: h.text, note: brief(doc.title),
      kind: 'manual', doc, anchor: h.id
    })) : null
  };
}

function manual(docs, book) {
  const parts = group(docs.filter(d => d.title?.trim()), d => d.part);
  return book.parts.filter(p => parts.has(p.id)).map(p =>
    folder('lib/manual/@' + p.id, p.title, () => parts.get(p.id).map(documentNode),
      parts.get(p.id).length, 'newdoc'));
}

function media(list, type, name) {
  const base = 'lib/pictures/' + type;
  return folder(base, name, () => list.map((file, k) => ({
    id: base + '/' + file.id, name: file.name, kind: file.poster ? 'film' : 'image',
    note: brief(file.note || file.title || name), file, k
  })), list.filter(named).length, type === 'clips' ? 'filmFront' : 'pVid');
}

const isBook = f => f.items.some(e => e.src?.kind === 'sound_page');
function shelves(options, msg) {
  const { browse, songs: disks = [], films = [], photos = [], docs = [], folders } = options;
  const groups = id => (browse.shelves.find(s => s.id === id)?.families || [])
    .filter(f => named(f) && f.items.some(named));
  const sound = groups('sounds'), song = groups('songs');
  const printed = song.filter(f => f.items[0].src?.kind === 'repertoire');
  const reels = song.filter(f => f.items[0].src?.kind === 'film');
  const list = [];
  // First what is made for the shelf, then its families as the library has them.
  function shelf(key, families, first) {
    if (!families.length && !first) return;
    const base = 'lib/' + key;
    const kids = () => (first ? first() : []).concat(families.map(f =>
      family(base, f.id, folders.title(f.name), f.items.filter(named))));
    const icon = key === 'manual' ? 'newdoc' : browse.shelves.find(s => s.id === key)?.icon;
    const total = families.reduce((n, f) => n + f.items.filter(named).length, 0);
    list.push(folder(base, folders.shelf(key).name, kids, total, icon));
    return list.at(-1);
  }
  if (options.song) list.push({
    id: 'song', name: msg('library-this-song'), kind: 'song', icon: 'pSong',
    children: !!options.song().sections?.length
  });
  if (sound.length) {
    const made = shelf('sounds', [], () => sounds(sound, options, msg));
    made.total = sound.reduce((n, f) => n + f.items.filter(named).length, 0);
  }
  shelf('effects', groups('effects'));
  shelf('parts', groups('parts'));
  const mine = song.find(f => f.name === 'Yours');
  if (disks.some(named) || mine || printed.length || reels.length) {
    const all = shelf('songs', [], () => {
      const out = songs(song, disks, msg);
      for (const f of reels) out.push(family('lib/songs', f.id, folders.title(f.name), f.items.filter(named)));
      const easy = f => !!f.items[0].src.raw.beginner;
      for (const [key, name, list] of [
        ['@beginner', 'folder-beginner', beginner(printed.filter(easy), folders.title)],
        ['@scores', 'folder-scores', scores(printed.filter(f => !easy(f)), folders.title)]
      ]) if (list.length) out.push(within('lib/songs/' + key, msg(name), list, 'studyNotes'));
      return out;
    });
    all.total = [...printed, ...reels].reduce((n, f) => n + f.items.filter(named).length, 0) + disks.filter(named).length + (mine?.items.length || 0);
  }
  const styles = groups('genres');
  if (styles.length) {
    const made = shelf('genres', [], () => styles.map(f => genres(f, folders.title, msg)));
    made.total = styles.reduce((n, f) => n + f.items.filter(named).length, 0);
  }
  shelf('racks', groups('racks'));
  // (the room of the song that is open first, and then those to begin with)
  const rooms = groups('room'), own = rooms.flatMap(f => f.items).find(e => e.id === 'room');
  const home = shelf('room', rooms.map(f => ({ ...f, items: f.items.filter(e => e !== own) })), own && (() => [{ ...item('lib/room', own), name: msg('room-here') }]));
  if (home && own) ++home.total;
  shelf('studios', groups('studios'));
  const video = [];
  if (films.some(named)) video.push(media(films, 'clips', msg('library-films')));
  if (photos.some(named)) video.push(media(photos, 'photos', msg('library-photos')));
  const pictures = shelf('pictures', groups('pictures'), video.length ? () => video : null);
  if (pictures) pictures.total += sum(video);
  // (Learn's four parts, each a folder of its subjects)
  const taught = groups('learn'), parts = [...new Set(taught.map(f => f.within || f.id))];
  const learn = shelf('learn', taught);
  if (learn) learn.children = () => {
    const base = 'lib/learn', made = f => folder(base + '/@' + f.id, folders.title(f.name), () => f.items.filter(named).map(e => item(base, e)), f.items.filter(named).length, f.icon);
    // (the Synth Book is a book of sections: they stand under its name, in the book's own order)
    const bound = f => {
      const id = base + '/@' + f.id, all = f.items.filter(named), pages = all.filter(e => e.src?.sectionId);
      return folder(id, folders.title(f.name), () => [...all.filter(e => !e.src?.sectionId).map(e => item(base, e)),
        ...Array.from(group(pages, e => e.src.sectionId), ([key, items]) => family(id, key, items[0].src.section, items))], all.length, f.icon);
    };
    const one = f => isBook(f) ? bound(f) : made(f);
    return parts.flatMap(name => { const list = taught.filter(f => (f.within || f.id) === name); return list[0].within ? within(base + '/@learn.' + name.toLowerCase(), folders.title(name), list.map(one), list[0].sign) : list.map(one); });
  };
  shelf('scripts', groups('scripts'));
  shelf('commands', groups('commands'));
  const pages = docs.filter(d => d.title?.trim()).length;
  if (pages) shelf('manual', [], () => manual(docs, options.book)).total = pages;
  return list;
}

const colors = {
  song: '#8a5a12', songs: '#8a5a12', sounds: '#3566bf', effects: '#7a3fa0',
  parts: '#7a3fa0', genres: '#b8452f', pictures: '#1d7a5f', studios: '#1d7a5f',
  racks: '#1d7a5f', learn: '#1d7a5f'
};
const color = id => colors[id.split('/')[1] || id] || '#4d5358';
const pick = (list, value) => {
  const i = list.indexOf(value);
  return i < 0 ? list.push(value) - 1 : i;
};

function columns(parent, kids, pictures) {
  const { id, aspect } = parent;
  const c = { v: 1, id, aspect, ids: [], up: [], rects: [], names: [],
    kind: [], kinds: [], color: [], colors: [], more: [], size: [], notes: [] };
  const box = Atlas.ground({ x: 0, y: 0, w: aspect, h: 1 });
  // A wide, shallow Sounds shelf on a phone needs room for the modeled instrument families.
  const boxes = Atlas.rows(kids.map((/** @type {{id: string}} */ n) => aspect > 2 && n.id === 'lib/sounds/@models' ? 3 : 1), box);
  function add(n, r, up) {
    c.ids.push(n.id);
    c.up.push(up);
    c.rects.push(...r.map(x => Math.round(x * 1e7) / 1e7));
    c.names.push(n.name);
    c.kind.push(pick(c.kinds, n.kind));
    c.color.push(pick(c.colors, color(n.id)));
    c.size.push(n.doc && !n.anchor ? n.doc.heads.length : 0);
    c.notes.push(n.note || '');
    const picture = n.file || (pictures && n.entry && n.kind !== 'genre');
    c.more.push((n.children ? 1 : 0) | (n.doc || n.file || n.entry || n.id === 'song' ? 2 : 0)
      | (picture ? 8 : 0));
  }
  add(parent, [0, 0, 1, 1], -1);
  kids.forEach((n, i) => {
    const r = Atlas.inset(boxes[i], 0.002);
    n.aspect = r.w / r.h;
    add(n, [r.x / aspect, r.y, r.w / aspect, r.h], 0);
  });
  return { ...c, rev: revision(JSON.stringify(c)) };
}

const command = (cmd, args = {}) => ({ cmd, args });
const open = address => command('go.to', { address: '#' + address });
const both = press => ({ press, use: press });

// Commands are values. The page keeps the current song before replacing it.
// For an SPL picture it supplies the scene and the clip it drew (daw-video.js).
function actions(node, { t, i, thing } = {}) {
  const { entry: e, doc, anchor, disk, file, k } = node;
  if (doc) return { ...both(open('manual.' + doc.name)), anchor };
  if (disk) {
    const { name, file } = disk;
    return { ...both(command('disk.open', { kind: 'demo', name, file })), keep: true };
  }
  if (file) {
    const photo = node.kind === 'image';
    return {
      press: command(photo ? 'vid.photoPick' : 'vid.libPick', { k }),
      use: command(photo ? 'vid.photoPut' : 'vid.libPut')
    };
  }
  if (!e) return null;
  const { id, shelf } = e;
  if (shelf === 'pictures') {
    if (!thing || !Number.isInteger(i)) throw Error('film.put: i, thing');
    return both(command('film.put', { i, thing }));
  }
  // A command that wants to be told more than its name is only read about here.
  if (shelf === 'commands') return e.use ? both(command('library.use', { id })) : null;
  const use = command('library.use', t == null ? { id } : { id, t });
  if (!e.open && (shelf === 'songs' || shelf === 'genres')) return { ...both(use), keep: true };
  if (e.open) {
    const press = open(encodeURI(id).replace(/#/g, '%23') + '/in');
    return { press, use: e.use ? use : press };
  }
  return { press: e.hear ? command('library.hear', { id }) : use, use };
}

function textPage(id, lines, from, extra = {}) {
  return { id, rev: revision(lines.join('\n')), type: 'text', total: lines.length,
    lines: lines.slice(from, from + 2000), from, ...extra };
}

// Match doc-cells.js's anchors, including repeated headings. A heading's
// position in the supplied list need not be its position in the Markdown.
function sections(lines) {
  const ranges = new Map(), stack = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) fence = !fence;
    const m = !fence && /^(#{2,4})\s+(.*?)\s*$/.exec(lines[i]);
    if (!m) continue;
    const depth = m[1].length;
    while (stack.length && stack.at(-1).depth >= depth) stack.pop().to = i;
    const slug = m[2].toLowerCase().replace(/`/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'part';
    let id = slug, suffix = 2;
    while (ranges.has(id)) id = slug + '-' + suffix++;
    const range = { depth, at: i, to: lines.length };
    stack.push(range);
    ranges.set(id, range);
  }
  return ranges;
}

const poster = f => f.poster ? 'clips/' + f.poster : 'photos/' + f.file;
async function readNode(n, from, options) {
  const { id, doc, anchor, file, entry } = n;
  if (file) return { id, rev: revision(JSON.stringify(file)), type: 'image',
    url: poster(file), file: (file.poster ? 'clips/' : 'photos/') + file.file, note: n.note };
  if (doc) {
    const page = anchor ? n.parent : n;
    const path = 'docs/' + (doc.path || doc.name) + '.md';
    page.lines ??= Promise.resolve(doc.md ?? options.read(path)).then(md =>
      // (what a writer noted in it is not read, and every line keeps its number)
      md.replace(/<!--[\s\S]*?-->/g, note => note.replace(/[^\n]/g, '')).split(/\r?\n/));
    // Let Atlas retry a failed read.
    const lines = await page.lines.catch(error => {
      delete page.lines;
      throw error;
    });
    if (!anchor) return textPage(id, lines, from);
    page.sections ??= sections(lines);
    const { at, to } = page.sections.get(anchor);
    return textPage(id, lines.slice(at, to), from, { of: chapter(doc), at, to });
  }
  const data = n.disk || entry?.item || entry?.src?.raw || entry?.src;
  const url = options.picture?.(entry) || await options.poster?.(entry);
  if (url) return { id, rev: revision(id), type: 'image', url, note: n.note };
  const sheet = options.sheet && await options.sheet(n, data);
  return textPage(id, [n.name, n.note], from, { data, sheet });
}

function create(options) {
  const { l10n, browse, picture, searchDocs } = options;
  const msg = l10n.t;
  const nice = options.g?.nice || root.S88Settings?.nice || String;
  // In song descriptions, change only names from the genre catalogue.
  // Leave acronyms and the rest of the author's words alone.
  let styles;
  function description(text) {
    styles ??= new Set(browse.shelves.find(s => s.id === 'genres')?.families
      .flatMap(f => f.items.map(e => e.src.raw.name)));
    return text.replace(/[A-Z][A-Z0-9-]+(?: [A-Z][A-Z0-9-]+)*/g,
      name => styles.has(name) ? nice(name) : name);
  }
  // The editor repeats a whole section before starting the next one.
  function timeline() {
    const s = options.song();
    if (!s.sections?.some(p => p.repeat > 1)) return s;
    return { ...s, sections: s.sections.map(p => ({
      ...p, bars: p.bars * (p.repeat || 1)
    })) };
  }
  const shape = {};
  const song = options.song && Song.create(timeline, shape);
  const top = folder('lib', options.name || msg('app-title'), () => shelves(options, msg));
  top.aspect = options.aspect || 1.8;
  const nodes = new Map([[top.id, top]]);
  const byEntry = new Map();
  let searchable;

  function children(p) {
    if (!p.children || p.id === 'song') return [];
    if (!p.kids) {
      p.kids = p.children().filter(named);
      for (const n of p.kids) {
        if (n.kind !== 'command' && (n.entry || n.file || n.id.startsWith('lib/genres/')))
          n.name = nice(n.name);
        if (n.disk && n.note) n.note = description(n.note);
        nodes.set(n.id, n);
        if (n.entry) byEntry.set(n.entry.id, n);
        n.parent = p;
        if (!n.note && n.entry) n.note = p.name;
      }
    }
    return p.kids;
  }

  // A bookmark need not have been visited. Only look inside its shelf.
  function find(id) {
    if (nodes.has(id)) return nodes.get(id);
    children(top);
    if (nodes.has(id)) return nodes.get(id);
    const shelf = nodes.get(id.split('/').slice(0, 2).join('/'));
    function visit(p) {
      const kids = children(p);
      if (nodes.has(id)) return true;
      return kids.some(n => n.children && (!n.doc || id.startsWith(n.id + '#')) && visit(n));
    }
    if (shelf && visit(shelf)) return nodes.get(id);
    throw Error(id);
  }

  function chunkOf(n) {
    if (n.aspect == null) chunkOf(n.parent);
    const c = columns(n, children(n), picture);
    if (n === top && song) shape.wide = nodes.get('song').aspect;
    return c;
  }

  async function chunk(id) {
    if (!isSong(id)) return chunkOf(find(id));
    if (!shape.wide) chunkOf(top);
    const c = await song.chunk(id);
    // The original source has English captions and permits unnamed drum marks.
    for (let i = 0; i < c.ids.length; i++) {
      const kind = c.kinds[c.kind[i]];
      if (kind === 'song') {
        c.names[i] = msg('library-this-song');
        c.notes[i] = root.S88Units.bpm(options.song().bpm || 120);
      } else if (kind === 'section') {
        // A short part is still a time span. Keep it addressable even
        // when it is too narrow to print its name.
        c.more[i] |= 4;
        const value = c.notes[i].split(' ').pop();
        c.notes[i] = msg('writing-bar', { value });
        if (c.names[i] === 'Part') c.names[i] = msg('daw-unnamed-part');
      } else if (kind === 'region' && c.notes[i] === 'recording') {
        c.notes[i] = msg('clips-recording');
      }
      if (kind === 'section' || kind === 'region') c.names[i] = nice(c.names[i]);
      if (kind === 'region') c.notes[i] = nice(c.notes[i]);
      if (!c.names[i]?.trim()) c.names[i] = kind === 'note' ? msg('learn-note') : msg('io-track');
    }
    c.rev = revision(JSON.stringify(c));
    return c;
  }

  function ancestors(n) {
    const list = [];
    while (n.parent) { n = n.parent; list.unshift(n); }
    return list;
  }

  async function path(id) {
    if (id === 'song' || id === 'lib') return ['lib'];
    if (isSong(id)) return ['lib', ...await song.path(id)];
    return ancestors(find(id)).map(n => n.id);
  }

  async function content(id, from = 0) {
    if (isSong(id)) return song.content(id, from);
    const n = find(id.replace(/~written$/, ''));
    const page = await readNode(n, from, options);
    if (n.disk && page.sheet?.about)
      page.sheet = { ...page.sheet, about: description(page.sheet.about) };
    return page;
  }

  // Build the extra fields only for search, in shelf order regardless of
  // which folders were already open. Browse still owns ranking and ties.
  function index(p, out = []) {
    for (const n of children(p)) {
      if (n.entry || n.file || n.doc) {
        const r = n.entry?.src?.raw || {};
        const fields = [n.name, n.kind, n.entry?.item?.kind, n.entry?.shelf, p.name, n.note, r.composer, r.instruments, r.tags, r.level, r.key, r.meter];
        out.push([n, fields.join(' ').toLowerCase()]);
      }
      if (n.children) index(n, out);
    }
    return out;
  }

  // The library beside the song and old links use catalog ids. Only the one
  // shelf is opened to look. Folder ids from the old packing need no table.
  function place(id) {
    if (isSong(id) || id === 'lib') return id;
    if (id.startsWith('lib/')) {
      try { return find(id).id; } catch { /* It may have moved to another shelf. */ }
      const now = placeOf(id.split('/').slice(2).join('/')), up = id.slice(0, id.lastIndexOf('/'));
      // (a folder that is no more: what it was in)
      return now || (up.includes('/@') ? place(up) : now);
    }
    if (id.startsWith('manual.')) return 'lib/manual/' + id.slice(7);
    if (/^sounds\/[a-z]+$/.test(id)) return 'lib/sounds/@' + id.slice(7);
    if (id === 'sounds.drum-kits') return 'lib/sounds/@kits';
    const shelf = id.split('.')[0];
    if (children(top).some(n => n.id === 'lib/' + shelf)) {
      const base = 'lib/' + shelf;
      if (id === shelf) return base;
      return children(find(base)).find(n => n.id === base + '/@' + id)?.id || base;
    }
    return placeOf(id);
  }

  function placeOf(name) {
    const { id, shelf } = browse.get(name) || {};
    function visit(p) {
      const kids = children(p);
      return byEntry.has(id) || kids.some(n => n.kind === 'folder' && visit(n));
    }
    children(top);
    if (shelf && nodes.has('lib/' + shelf)) visit(nodes.get('lib/' + shelf));
    return byEntry.get(id)?.id;
  }

  async function search(q, limit = 20) {
    const words = q.trim().toLowerCase().split(/\s+/);
    if (!words[0] || limit <= 0) return [];
    searchable ??= index(top);
    const hits = new Map();
    function add(n) {
      if (!n || hits.has(n.id)) return;
      const path = ancestors(n).map(a => a.name);
      hits.set(n.id, { id: n.id, name: n.name, kind: n.kind, path });
    }
    for (const n of children(top)) {
      if (words.every(w => n.name.toLowerCase().includes(w))) add(n);
    }
    for (const e of browse.search(q, '', false)) add(byEntry.get(e.id));
    if (song) {
      if (options.song().name?.toLowerCase().includes(q.toLowerCase())) add(find('song'));
      for (const h of await song.search(q, limit)) {
        hits.set(h.id, { ...h, name: nice(h.name), path: [top.name, ...h.path.map(nice)] });
      }
    }
    for (const [n, text] of searchable) {
      if (n.doc && searchDocs) continue;
      if (words.every(w => text.includes(w))) add(n);
    }
    // (what has only some of the words, after all that has every one)
    for (const e of browse.search(q)) add(byEntry.get(e.id));
    // Chapter.search also searches body text and corrects a one-letter error.
    if (searchDocs && hits.size < limit) {
      for (const h of await searchDocs(q, options.docs)) {
        const id = chapter(h);
        add(nodes.get(id + '#' + h.at) || nodes.get(id));
      }
    }
    return [...hits.values()].slice(0, limit).map((h, i) => ({ ...h, score: hits.size - i }));
  }

  // This is also available before the child chunk is requested on a phone.
  function inside(id) {
    const n = nodes.get(id);
    if (n?.kind !== 'folder') return;
    return n.labels ??= children(n).map(k => k.name);
  }

  return {
    inside, more: count => msg('surface-more-parts', { count }),
    face(id, box, win, chosen) {
      // At closer distances let the individual parts become destinations.
      if (id === 'song' && !chosen?.startsWith('song/')
          && box.w <= 1.5 * win.w && box.h <= 1.5 * win.h)
        return options.arrangement;
    },
    count(n) {
      const total = n.id === 'song' ? options.song().sections?.length
        : inside(n.id)?.length ?? n.kids.length;
      return total ? msg('library-items', { count: total }) : '';
    },
    root: top.id, chunk, path, place, search, content, watch: song?.watch, touch: song?.touch,
    commands(id, context) {
      return isSong(id) ? both(command('go.song')) : actions(find(id), context);
    },
    entry(id) { return find(id).entry; },
    // Of a folder, how many things are in it at any depth.
    total: id => find(id).total || 0,
    icon(id) {
      const { icon, entry, doc, file } = find(id);
      if (icon || entry?.icon) return icon || entry.icon;
      return id.startsWith('lib/commands') ? 'grid16' : doc ? 'newdoc' : file ? 'pVid' : 'pSong';
    },
    picture(id, rev) {
      if (isSong(id)) return '';
      const n = find(id);
      return n.file ? poster(n.file) : picture?.(n.entry, rev) || '';
    }
  };
}

const api = { create };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88LibrarySource = api;
})(globalThis);
