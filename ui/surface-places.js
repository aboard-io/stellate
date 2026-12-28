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
  // (beside the song: one LFO, one envelope or what else moves the sound. On the map they stand with the sound)
  mods: { name: () => msg('dock-mods'), color: '#d9ebf7', sign: 'M3 12c3-9 6-9 9 0s6 9 9 0' },
};
/** in the order that a track's row has them: what moves it is under its notes */
const ROW = ['notes', 'lines', 'sound', 'effects'];
/** One channel, one bus and the master are parts of the mixer. Each is a place too, where its sound goes through it.
 * card: which card of the mixer it is */
const OF_MIX = {
  strip: { name: () => msg('surface-channel'), color: '#e9eded', sign: OF_SIGN(), card: id => id.split('.')[0], t: id => Number(id.slice(1).split('.')[0]) },
  bus: { name: () => msg('mixer-bus'), color: '#e9eded', sign: OF_SIGN(), card: id => id },
  master: { name: () => msg('daw-master'), color: '#e9eded', sign: OF_SIGN(), card: () => 'song' },
};
function OF_SIGN() { return 'M6 4v16M12 4v16M18 4v16M4 9h4M10 15h4M16 7h4'; }
const mixPart = id => /^t\d+\.strip$/.test(id) ? 'strip' : /^(?:(bus)\d+|(master))$/.exec(id)?.slice(1).find(Boolean) || null;
const OF_SONG = {
  chords: { name: () => msg('tabs-chords'), color: '#f6e7ae', sign: 'M6 18V8M12 18V5M18 18v-7M4 18h16' },
  mix: { name: () => msg('tabs-mix'), color: '#d9dfe3', sign: 'M6 4v16M12 4v16M18 4v16M4 9h4M10 15h4M16 7h4' },
  video: { name: () => msg('tabs-video'), color: '#d5e6e8', sign: 'M4 6h16v12H4zM10 9l5 3-5 3z' },
};
/** the lanes over the tracks that share the same controls on the timeline and in a Map panel */
const ROWS = {
  trans: { name: () => msg('rows-transitions'), color: '#f4f3ee', sign: 'M4 17h6l4-10h6' },
  feel: { name: () => msg('rows-feel'), color: '#f4f3ee', sign: 'M4 14c4-8 6-8 8 0s4 8 8 0' },
  tempo: { name: () => msg('rows-tempo'), color: '#f4f3ee', sign: 'M4 17h5v-6h6V6h5' },
};
/** the id of the editor that a tab is: of track T, or of the song */
const editor = (tab, t) => OF_TRACK[tab] ? `t${t}.${tab}` : tab;
/** the tab an id is of, and its track. null: it is no editor */
function meaning(id) {
  const m = /^t(\d+)\.(\w+)$/.exec(id || '');
  if (m && OF_TRACK[m[2]]) return { tab: m[2], t: Number(m[1]) };
  const part = mixPart(id || '');
  if (part) return { tab: 'mix', t: OF_MIX[part].t?.(id) ?? null, card: OF_MIX[part].card(id) };
  return OF_SONG[id] ? { tab: id, t: null } : null;
}

/** what one may do first in a song that nothing is written in: where on the map each leads */
const FIRST = [['world.sounds', 'surface-first-sound'], ['world.genres', 'surface-first-genre'], ['rooms.lessons', 'surface-first-lesson']];

/** Everything there is, in the order of the plan (ui/surface-plan.js): the song as its sound flows, then the studios, the library and the
 * manual. rooms: [{ id, name }] a page of its own each. groups: { id, name, items, families } of studios, racks and lessons. book: the parts
 * of the manual, { id, title, chapters: [{ id, name }] }. shelves: those of the library */
function tree(g, { rooms, groups = [], book = [], shelves = [], lessons = null }) {
  const s = song(), leaf = (id, q, kind, name = q.name()) => ({ id, name, kind });
  const tracks = s.tracks.map((tr, t) => ({
    id: 't' + t, name: g.nice(tr.name), kind: 'track', color: g.color(t),
    children: [...ROW.map(tab => leaf(editor(tab, t), OF_TRACK[tab], tab)), { ...leaf(editor('mods', t), OF_TRACK.mods, 'mods'), data: { door: true } }, leaf(`t${t}.strip`, OF_MIX.strip, 'strip')],
  }));
  const buses = s.buses.map((_, i) => leaf('bus' + i, OF_MIX.bus, 'bus', g.busName('bus' + i)));
  const over = [leaf('chords', OF_SONG.chords, 'chords'), ...Object.entries(ROWS).map(([id, q]) => leaf(id, q, id)),
    ...['video', 'mix'].map(tab => leaf(tab, OF_SONG[tab], tab))];
  const folder = (id, name, children, kind = 'work', more) => ({ id, name, kind, children, ...more });
  /** studios of a kind, racks or lessons. first: those whose pictures stand for it. families: there are so many that they stand in these */
  const roomsOf = ({ id, name, items, first = items.slice(0, 40), families }) => folder('rooms.' + id, name,
    families ? families.map(roomsOf) : items.map(e => ({ id: e.id, name: e.name, kind: 'studio' })), 'studios', { data: { first: first.map(e => e.id) } });
  return { id: 'all', name: msg('app-everything'), kind: 'work', children: [
    { id: 'whole', name: g.nice(s.name), kind: 'whole', children: [
      { id: 'song', name: msg('app-song'), kind: 'arrangement' }, ...over, ...tracks,
      ...(g.isEmpty() ? FIRST.map(([, name], i) => ({ id: 'first' + i, name: msg(name), kind: 'first', data: { door: true } })) : []), ...buses,
      leaf('master', OF_MIX.master, 'master'),
    ] },
    folder('rooms', msg('shelves-studios'), [folder('rooms.own', msg('studio-rooms'), rooms.map(r => ({ ...r, kind: 'room' })), 'studios', { data: { first: rooms.map(r => r.id) } }),
      ...groups.map(roomsOf)], 'band'),
    folder('library', msg('app-library'), shelves.map(q => ({ id: 'world.' + q.id, name: q.name, kind: 'shelf' })), 'library'),
    folder('manual', msg('app-manual'), [...lessons ? [roomsOf(lessons)] : [], ...book.map(p => folder('manual:' + p.id, p.title, p.chapters.map(c => ({ ...c, kind: 'chapter' }))))], 'band'),
  ] };
}

/** the first control of each stage of the whole song */
const OF_MASTER = { gain: 'mix.consoleDrive', bus: 'mix.busThr', glue: 'mix.glue', tape: 'mix.tape', limit: 'mix.limiter', tone: 'song.eq.low', out: 'master' };
/** what an address of the page asks for: { tab, t, k, pad, clip, card, more, control }, { song, k } or null */
function address(id) {
  const own = meaning(id);
  if (own?.tab === 'effects' && own.t != null) {
    // (the effects stand after the sound: at the first of them, or where one would be)
    const slot = (song().tracks[own.t]?.inserts || []).findIndex(x => x && x.type !== 'OFF');
    return { ...own, card: slot < 0 ? 'eq' + own.t : `fx${own.t}.${slot}` };
  }
  if (own && !own.card) return own;
  if (id === 'song') return { song: true, alone: true };
  if (ROWS[id]) return { song: true, alone: true, row: id };
  if (!id || id === 'whole' || /^over\b/.test(id)) return { song: true };
  let m = /^part(\d+)$/.exec(id);
  if (m) return { song: true, k: Number(m[1]) - 1 };
  // (what the whole song goes through is on one card, with its Glue, Tape and Limiter under More)
  m = /^master(?:\.(\w+))?/.exec(id);
  if (m) return { tab: 'mix', card: 'song', more: true, control: OF_MASTER[m[1]], place: 'master' };
  m = /^bus(\d+)/.exec(id);
  if (m) return { tab: 'mix', card: 'bus' + m[1], place: 'bus' + m[1] };
  if (/^(chords|video)/.test(id)) return { tab: id.match(/^[a-z]+/)[0] };
  m = /^t(\d+)(?:\.([a-z]+)(\d*))?$/.exec(id);
  if (!m || !song().tracks[m[1]]) return null;
  const t = Number(m[1]), n = m[3] ? Number(m[3]) : 0;
  switch (m[2]) {
    case 'p': return { tab: 'notes', t, k: n };
    case 'c': return { tab: 'notes', t, clip: n };
    case 'pad': return { tab: 'sound', t, pad: n };
    case 'fx': case 'add': return { tab: 'effects', t };
    case 'lfos': case 'routes': return { tab: 'mods', t, card: m[2] + t };
    case 'eq': case 'channel': return { tab: 'effects', t, card: m[2] + (m[2] === 'eq' ? '' : 't') + t };
    case 'tone': return { tab: 'effects', t, card: 'eq' + t };
    case 'strip': return { tab: 'mix', t, card: 't' + t, place: `t${t}.strip` };
    case 'move': return { tab: 'lines', t };
    case 'op': return { tab: 'sound', t, card: `model${t}.${n}` };
    default: return { tab: 'sound', t, card: m[2] ? m[2] + t : '' };
  }
}

// ---- the shells. They are only data, and each has every place
const BAR = { view: 'stellate/studio:bar', head: false };
/** under this width there is one place at a time */ const PHONE = 821;
/** and in a window lower than this, such as a phone on its side, however wide it is */ const LOW = 560;
/** the bar that plays, and the head of the dock, or the tabs of a phone */ const HIGH = 60, TABS = 42;
/** beside the song is the browser, and nothing else */
const SIDE = { opened: true, folds: true, drag: true, head: false };
/** the dock's head: its tabs, and whose things are in it (ui/daw-dock.js) */
const DOCK = { view: 'stellate/studio:dock', head: false };
/** what is a window of its own over the song: name at the left, Close at the right */
const WINDOWS = ['room', 'studio', 'chapter', 'shelf', 'video'].map(kind => ({ kind, to: 'room' }));
const TO_SIDE = { kind: 'library', to: 'side' }, TO_SONG = { id: 'song', to: 'main' };
const classic = {
  name: 'classic',
  about: 'The browser at the left, the song as tracks, and under it the dock: a clip, the devices of a track, or the mixer.',
  area: ['bar bar', 'side main', 'side dock', 'side work'], columns: [252, '*'], rows: [HIGH, '*', TABS, 372],
  regions: { bar: BAR, side: SIDE, main: { shows: 'song', head: false }, dock: DOCK, work: { opened: true, drag: true, head: false } },
  layers: { room: { over: ['main', 'dock', 'work'], size: 'all' } },
  routes: [TO_SIDE, ...WINDOWS, TO_SONG, { to: 'work' }],
  narrow: [{ under: 1000, fold: ['side'] }, { under: PHONE, lower: LOW, shell: 'stellate/studio:phone' }],
};
/** the dock in all of the window: the mixer, most of the time */
const tall = {
  ...classic, name: 'tall', about: 'The dock in the whole window.',
  area: ['bar bar', 'side dock', 'side work'], rows: [HIGH, TABS, '*'],
  regions: { bar: BAR, side: SIDE, dock: DOCK, work: { shows: 'mix', head: false } },
  layers: { room: { over: ['dock', 'work'], size: 'all' } },
  routes: [TO_SIDE, ...WINDOWS, { to: 'work' }],
};
const phone = {
  name: 'phone',
  about: 'One place at a time, by the tabs under the bar.',
  area: ['bar', 'dock', 'main'], columns: ['*'], rows: [HIGH, TABS + 6, '*'],
  regions: { bar: BAR, dock: DOCK, main: { shows: 'song', head: false } },
  layers: { room: { over: ['dock', 'main'], size: 'all', from: 'end' } },
  routes: [...WINDOWS, { to: 'main' }],
  narrow: [],
};
/** what has a screen to itself on the map, without the places beside it as tabs: there are hundreds of racks beside a rack */
const ALONE = ['room', 'studio', 'chapter', 'shelf', 'library', 'arrangement'].map(kind => ({ kind, to: 'room' }));
// A local edit leaves the rest of the arrangement in view.
const PANELS = { trans: [920, 232], tempo: [920, 232], feel: [920, 232],
  strip: [560, 404], bus: [760, 436], master: [640, 404], mix: [900, 500],
  lines: [940, 408], chords: [900, 460], effects: [950, 446], sound: [960, 488] };
const map = {
  name: 'map',
  about: 'Everything on one map to zoom. What is opened grows from where it is.',
  area: ['bar', 'main'], columns: ['*'], rows: [HIGH, '*'],
  regions: { bar: BAR, main: { shows: 'all', view: 'map' } },
  layers: { panel: { over: 'main', size: 'body', from: 'place', shade: true, outside: 'close', tabs: 'siblings' },
    lock: { over: 'main', size: 'all', from: 'place', tabs: 'siblings' }, room: { over: 'main', size: 'all', from: 'place' } },
  routes: [...ALONE, ...Object.keys(PANELS).map(kind => ({ kind, to: 'panel' })), { to: 'lock' }],
  narrow: [],
};

/** the shells. The library makes a region larger with the type, but the bar and the editors only grow as far as they fit (grown). In
 *  a language that is read from right to left, what is at the side is at the other one */
function shells({ turned = false, type = 1, grown = 1 } = {}) {
  const turn = row => turned ? [...row].reverse() : row;
  return Object.fromEntries(Object.entries({ classic, tall, phone, map }).map(([name, s]) => [name, { ...s,
    area: s.area.map(row => turn(row.split(' ')).join(' ')), columns: turn(s.columns),
    rows: s.rows.map(q => q === '*' ? q : Math.round(q * grown / type)) }]));
}

root.S88SurfacePlaces = { PANELS, FIRST, OF_TRACK, OF_SONG, ROWS, OF_MIX, mixPart, editor, meaning, tree, address, shells };
})(window);
