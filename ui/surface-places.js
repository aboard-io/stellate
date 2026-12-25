// THE STUDIO'S ONE TREE OF PLACES, AND THE SHELLS THAT SHOW IT (docs/SHELLS.md). A place is the song, an editor of it, a room
// or the library. Its id is its address. ui/surface.js has the bodies; Zoom Atlas (ui/lib/atlas) lays them out.
// Defines window.S88SurfacePlaces.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const song = () => root.S88.song;

// ---- the editors: those of one track, and those of the whole song. The name is the tab of ui/daw.js
const OF_TRACK = {
  notes: { name: () => msg('tabs-notes'), color: '#cfe0f7', sign: 'M4 7h6M8 12h8M5 17h9' },
  sound: { name: () => msg('tabs-sound'), color: '#cdebd6', sign: 'M7 4v16M17 4v16M4 9h6M14 15h6' },
  effects: { name: () => msg('tabs-effects'), color: '#fbe0c4', sign: 'M3 12h3l3-7 4 14 3-7h5' },
  lines: { name: () => msg('districts-movement'), color: '#e5d8f6', sign: 'M4 18C9 18 8 6 13 6s3 8 7 8' },
};
const OF_SONG = {
  chords: { name: () => msg('tabs-chords'), color: '#f6e7ae', sign: 'M6 18V8M12 18V5M18 18v-7M4 18h16' },
  mix: { name: () => msg('tabs-mix'), color: '#d9dfe3', sign: 'M6 4v16M12 4v16M18 4v16M4 9h4M10 15h4M16 7h4' },
  moves: { name: () => msg('tabs-perform'), color: '#f8d3cf', sign: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z' },
  video: { name: () => msg('tabs-video'), color: '#d5e6e8', sign: 'M4 6h16v12H4zM10 9l5 3-5 3z' },
};
/** the id of the editor that a tab is: of track T, or of the song */
const editor = (tab, t) => OF_TRACK[tab] ? `t${t}.${tab}` : tab;
/** the tab an id is of, and its track. null: it is no editor */
function meaning(id) {
  const m = /^t(\d+)\.(\w+)$/.exec(id || '');
  if (m && OF_TRACK[m[2]]) return { tab: m[2], t: Number(m[1]) };
  return OF_SONG[id] ? { tab: id, t: null } : null;
}

/** what is in the song, the rooms and the library. rooms: [{ id, name }] */
function tree(g, rooms) {
  const parts = (l, id) => Object.entries(l).map(([tab, q]) => ({ id: id(tab), name: q.name(), kind: tab }));
  const tracks = song().tracks.map((tr, t) => ({
    id: 't' + t, name: g.nice(tr.name), kind: 'track', color: g.color(t),
    children: parts(OF_TRACK, tab => editor(tab, t)),
  }));
  return { id: 'all', name: g.nice(song().name), kind: 'work', children: [
    { id: 'song', name: msg('app-song'), kind: 'arrangement', size: 4 },
    ...tracks,
    { id: 'whole', name: msg('tabs-whole-song'), kind: 'work', children: parts(OF_SONG, tab => tab) },
    { id: 'rooms', name: msg('studio-rooms'), kind: 'work', size: 2, children: rooms.map(r => ({ ...r, kind: 'room' })) },
    { id: 'library', name: msg('app-library'), kind: 'library' },
    { id: 'lib', name: msg('studio-library-map'), kind: 'world' },
  ] };
}

/** the first control of each stage of the whole song */
const OF_MASTER = { gain: 'mix.consoleDrive', bus: 'mix.busThr', glue: 'mix.glue', tape: 'mix.tape', limit: 'mix.limiter', tone: 'song.eq.low', out: 'master' };
/** what an address of the page asks for: { tab, t, k, pad, clip, card, more, control }, { song, k } or null */
function address(id) {
  const own = meaning(id);
  if (own) return own;
  if (id === 'song') return { song: true, alone: true };
  if (!id || id === 'whole' || /^over\b/.test(id)) return { song: true };
  let m = /^part(\d+)$/.exec(id);
  if (m) return { song: true, k: Number(m[1]) - 1 };
  // (what the whole song goes through is on one card, with its Glue, Tape and Limiter under More)
  m = /^master(?:\.(\w+))?/.exec(id);
  if (m) return { tab: 'mix', card: 'song', more: true, control: OF_MASTER[m[1]] };
  m = /^bus(\d+)/.exec(id);
  if (m) return { tab: 'mix', card: 'ret' + m[1] };
  if (/^(chords|video)/.test(id)) return { tab: id.match(/^[a-z]+/)[0] };
  m = /^t(\d+)(?:\.([a-z]+)(\d*))?$/.exec(id);
  if (!m || !song().tracks[m[1]]) return null;
  const t = Number(m[1]), n = m[3] ? Number(m[3]) : 0;
  switch (m[2]) {
    case 'p': return { tab: 'notes', t, k: n };
    case 'c': return { tab: 'notes', t, clip: n };
    case 'pad': return { tab: 'sound', t, pad: n };
    case 'fx': case 'add': return { tab: 'effects', t };
    case 'tone': return { tab: 'effects', t, card: 'eq' + t };
    case 'strip': return { tab: 'mix', t, card: 't' + t };
    case 'move': return { tab: 'lines', t };
    case 'op': return { tab: 'sound', t, card: `model${t}.${n}` };
    default: return { tab: 'sound', t, card: m[2] ? m[2] + t : '' };
  }
}

// ---- the shells. They are only data, and each has every place
const BAR = { view: 'stellate/studio:bar', head: false };
/** under this width there is one place at a time */ const PHONE = 821;
/** and in a window lower than this, such as a phone on its side, however wide it is */ const LOW = 560;
/** the bar has one row where it is as wide as this, and two under it */ const ONE_ROW = 640;
const SIDE = { shows: 'all', view: 'list', folds: true, drag: true };
/** what has a screen to itself, without the places beside it as tabs */
const ALONE = ['room', 'world', 'library', 'arrangement'].map(kind => ({ kind, to: 'room' }));
const classic = {
  name: 'classic',
  about: 'The song, with the editor of what is chosen under it, and a list of all its places at the side.',
  area: ['bar bar', 'side main', 'side work'], columns: [300, '*'], rows: [60, '*', 404],
  regions: { bar: BAR, side: SIDE, main: { shows: 'song', head: false }, work: { opened: true, drag: true, tabs: 'siblings' } },
  layers: {
    room: { over: ['main', 'work'], size: 'all' },
  },
  routes: [{ kind: 'library', to: 'side' }, ...['room', 'world'].map(kind => ({ kind, to: 'room' })), { id: 'song', to: 'main' }, { to: 'work' }],
  narrow: [{ under: 1000, fold: ['side'] }, { under: PHONE, shell: 'stellate/studio:phone' }],
};
const phone = {
  name: 'phone',
  about: 'The song, and one place at a time over it.',
  area: ['bar bar', 'side main'], columns: [280, '*'], rows: [108, '*'],
  regions: { bar: BAR, side: SIDE, main: { shows: 'song', head: false } },
  layers: { screen: { over: 'main', size: 'all', from: 'end', tabs: 'siblings' }, room: { over: 'main', size: 'all', from: 'end' } },
  routes: [{ id: 'song', to: 'main' }, ...ALONE, { to: 'screen' }],
  narrow: [{ under: 100000, fold: ['side'] }],
};
const map = {
  name: 'map',
  about: 'Everything on one map to zoom. What is opened grows from where it is.',
  area: ['bar', 'main'], columns: ['*'], rows: [60, '*'],
  regions: { bar: BAR, main: { shows: 'all', view: 'map' } },
  layers: { lock: { over: 'main', size: 'all', from: 'place', tabs: 'siblings' }, room: { over: 'main', size: 'all', from: 'place' } },
  routes: [...ALONE, { to: 'lock' }],
  narrow: [{ under: PHONE, shell: 'stellate/studio:mapsmall' }],
};
const mapsmall = { ...map, name: 'mapsmall', rows: [108, '*'], narrow: [] };

/** what the shape of a window decides */
const fits = (wide, high) => (high < LOW ? 'low ' : '') + (wide < ONE_ROW ? 'rows' : '');
/** the shells. The library makes a region larger with the type, but the bar and the editors only grow as far as they fit (grown). wide, high:
 *  the window, by the size of its type. In a language that is read from right to left, what is at the side is at the other one */
function shells({ turned = false, type = 1, grown = 1, wide = 1280, high = 800 } = {}) {
  const turn = row => turned ? [...row].reverse() : row;
  return Object.fromEntries(Object.entries({ classic, phone, map, mapsmall }).map(([name, s]) => [name, { ...s,
    area: s.area.map(row => turn(row.split(' ')).join(' ')), columns: turn(s.columns),
    narrow: s.narrow.map(q => q.shell && high < LOW ? { ...q, under: 100000 } : q),
    rows: s.rows.map((q, i) => q === '*' ? q : Math.round((!i && wide >= ONE_ROW ? 60 : q) * grown / type)) }]));
}

root.S88SurfacePlaces = { OF_TRACK, OF_SONG, editor, meaning, tree, address, shells, fits, ONE_ROW };
})(window);
