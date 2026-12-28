// 3D studio touring case (front door only) + five distinct physical studio
// objects emerging from it, all sharing the same small brass return catch:
//   - Front door: black vinyl touring case, scuffed aluminium extrusions,
//     nickel catches & hinges, solid open lid with concealed warm work light,
//     oxblood felt, 6 large silhouettes + small engraved ivory nameplates.
//   - Rooms: photographer's proof book (cream rag pages, live room photos,
//     staggered index tabs, visible sliver of next page, swipe page-turn).
//   - Add: walnut sample drawer on wooden runners (warm grey felt, big posed
//     instruments standing cleanly ON the surface, staggered index tabs).
//   - Walls & air: champagne & walnut acoustic console (+ Interface sounds switch).
//   - Mix: small champagne & walnut studio mixing desk.
//   - Film: little studio editing table with brass sprocket rollers.
//   - Songs: bound cream musical score with part strip & room songs.
// Defines window.S88HudTray.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MIN_TARGET = 44;

// Six destinations in the touring case (renamed "Room" -> "Walls & air" to avoid repetition).
const SECTIONS = [
  { id: 'add', label: 'Add', command: 'room.menu', args: { open: true, section: 'add' }, ready: true },
  { id: 'rooms', label: 'Rooms', command: 'room.menu', args: { open: true, section: 'rooms' }, ready: true },
  { id: 'room', label: 'Walls & air', command: 'room.menu', args: { open: true, section: 'room' }, ready: true },
  { id: 'mix', label: 'Mix', command: 'room.menu', args: { open: true, section: 'mix' }, ready: true },
  { id: 'film', label: 'Film', command: 'room.menu', args: { open: true, section: 'film' }, ready: true },
  { id: 'songs', label: 'Songs', command: 'room.menu', args: { open: true, section: 'songs' }, ready: true },
];

const SHELVES = [
  { id: 'pianos', label: 'Pianos' },
  { id: 'strings', label: 'Strings' },
  { id: 'winds', label: 'Winds' },
  { id: 'drums', label: 'Drums' },
  { id: 'machines', label: 'Machines' },
  { id: 'robots', label: 'Robots' },
  { id: 'tape', label: 'Tape' },
  { id: 'glass', label: 'Glass' },
  { id: 'synths', label: 'Synths' },
];

const ROOM_FOLDERS = [
  { id: 'first', label: 'Start' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'bands', label: 'Bands' },
  { id: 'clockwork', label: 'Clockwork' },
  { id: 'tape', label: 'Tape' },
  { id: 'film', label: 'Film' },
  { id: 'disasters', label: 'Chaos' },
  { id: 'how', label: 'Studies' },
  { id: 'pieces', label: 'Songs' },
];

const KIND_SHELF = {
  piano: 'pianos', clavinet: 'pianos',
  cello: 'strings', guitar: 'strings', harp: 'strings',
  trombone: 'winds', clarinet: 'winds', saxophone: 'winds', pipes: 'winds', airbed: 'winds', tongues: 'winds',
  snare: 'drums', kick: 'drums', marimba: 'drums', vibraphone: 'drums', gong: 'drums',
  chimes: 'drums', plate: 'drums', springdrum: 'drums', ball: 'drums', 'the-drop': 'drums',
  robot: 'robots', automaton: 'robots', fingers: 'robots', picks: 'robots',
  bow: 'robots', sticks: 'robots', slide: 'robots', foot: 'robots', tuner: 'robots',
  tape: 'tape',
  pane: 'glass', prism: 'glass', lens: 'glass', mirror: 'glass', glasswheel: 'glass',
  kaleidoscope: 'glass', camera: 'glass', screen: 'glass', monitor: 'glass', scope: 'glass', videosynth: 'glass',
  synth: 'synths',
};

const WALL_MARKS = [
  [0, 'Wood'], [20, 'Plaster'], [40, 'Stone'], [60, 'Felt'], [80, 'Curtain'], [100, 'Glass'],
];
const WALL_IDS = ['WOOD', 'PLASTER', 'STONE', 'FELT', 'CURTAIN', 'GLASS'];

const WALL_COL = {
  WOOD: [0.34, 0.19, 0.095],
  PLASTER: [0.68, 0.63, 0.54],
  STONE: [0.32, 0.36, 0.40],
  FELT: [0.10, 0.22, 0.17],
  CURTAIN: [0.42, 0.095, 0.082],
  GLASS: [0.22, 0.42, 0.50],
};

function shelfOf(thingDef) {
  if (!thingDef) return 'machines';
  if (KIND_SHELF[thingDef.id]) return KIND_SHELF[thingDef.id];
  if (thingDef.shelf === 'film') return 'glass';
  if (thingDef.shelf === 'tape') return 'tape';
  if (thingDef.shelf === 'synths') return 'synths';
  return 'machines';
}

function addShelves(T, C) {
  const things = T?.THINGS || [];
  const by = new Map(SHELVES.map(s => [s.id, []]));
  for (const k of things) {
    const can = !C?.when || C.when('room.add', { kind: k.id });
    by.get(shelfOf(k)).push({
      id: k.id, title: k.title, about: k.about || '', size: k.size || [20, 20, 20],
      playable: Boolean(T?.playable?.(k.id)), command: 'room.add', args: { kind: k.id }, available: can,
    });
  }
  return SHELVES.map(s => ({ ...s, items: by.get(s.id) || [] }));
}

function roomBoxes(T, starts) {
  const byId = new Map((T?.START || []).map(p => [p.id, p]));
  const raw = starts?.length ? starts : (T?.START || []);
  return raw.map(p => {
    const base = byId.get(p.id) || p;
    const things = (base.things || []).filter(t => !T?.plain?.(t.kind));
    const ranked = [...things].sort((a, b) => {
      const sa = T?.kind?.(a.kind)?.size || [20, 20, 20];
      const sb = T?.kind?.(b.kind)?.size || [20, 20, 20];
      return (sb[0] * sb[1] * sb[2]) - (sa[0] * sa[1] * sa[2]);
    }).slice(0, 6);
    const rawFolder = base.folder || p.folder || (p.path ? 'pieces' : 'first');
    const folder = ROOM_FOLDERS.some(f => f.id === rawFolder) ? rawFolder : 'pieces';
    return {
      id: p.id, name: p.name || base.name || p.id, folder,
      wall: base.room?.walls || 'WOOD', things: ranked,
      isPiece: Boolean(p.path), command: 'room.use', args: { preset: p.id },
    };
  });
}

function roomFolders(T, starts) {
  const all = roomBoxes(T, starts);
  const by = new Map(ROOM_FOLDERS.map(f => [f.id, []]));
  for (const r of all) (by.get(r.folder) || by.get('pieces')).push(r);
  return ROOM_FOLDERS.map(f => ({ ...f, items: by.get(f.id) || [] })).filter(f => f.items.length > 0);
}

/** Build Walls & air console controls (+ Interface sounds Bakelite switch). */
function roomControls(tableState, extras = {}) {
  const r = tableState?.room || { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 };
  const wallIdx = Math.max(0, WALL_IDS.indexOf(String(r.walls || 'WOOD').toUpperCase()));
  const light = tableState?.light ?? 80;
  const micZ = tableState?.mics?.[0]?.[2] ?? 150;
  const soundOn = extras.soundEnabled !== false;
  const toPct = (v, lo, hi) => Math.round(clamp((v - lo) / (hi - lo), 0, 1) * 100);
  return [
    {
      id: 'walls', name: 'Walls', type: 'choice', marks: WALL_MARKS,
      value: WALL_MARKS[wallIdx][0], def: 0, min: 0, max: 100,
      shown: WALL_MARKS[wallIdx][1], command: 'room.size',
    },
    {
      id: 'width', name: 'Room width', type: 'slide',
      value: toPct(r.w ?? 800, 300, 2400), def: 24, min: 0, max: 100,
      shown: Math.round((r.w ?? 800) / 10) / 10 + ' m', command: 'room.size',
    },
    {
      id: 'depth', name: 'Room depth', type: 'slide',
      value: toPct(r.d ?? 600, 300, 2400), def: 14, min: 0, max: 100,
      shown: Math.round((r.d ?? 600) / 10) / 10 + ' m', command: 'room.size',
    },
    {
      id: 'mix', name: 'Room air', type: 'slide',
      value: clamp(r.mix ?? 50, 0, 100), def: 50, min: 0, max: 100,
      shown: Math.round(r.mix ?? 50) + '%', command: 'room.size',
    },
    {
      id: 'light', name: 'Lamp light', type: 'slide',
      value: clamp(light, 0, 100), def: 80, min: 0, max: 100,
      shown: Math.round(light) + '%', command: 'room.light',
    },
    {
      id: 'mic', name: 'Microphones height', type: 'slide',
      value: toPct(micZ, 20, 220), def: 65, min: 0, max: 100,
      shown: Math.round(micZ) + ' cm', command: 'room.mic',
    },
    {
      id: 'hudSound', name: 'Interface sounds', type: 'switch',
      value: soundOn ? 100 : 0, def: 100, min: 0, max: 100,
      shown: soundOn ? 'ON' : 'OFF', command: 'room.menu',
    },
  ];
}

function mixStrips(tableState, song, A) {
  const strips = [];
  const roomLevel = tableState?.level ?? 100;
  strips.push({
    id: 'master', label: 'Room', track: -1,
    level: clamp(roomLevel, 0, 100), mute: false, solo: false,
    shown: Math.round(roomLevel) + '%', command: 'room.level',
  });
  const tracks = song?.tracks || [];
  const seen = new Set();
  if (tableState && A?.standBy) {
    for (const th of tableState.things || []) {
      for (const t of A.standBy(th.slot) || []) {
        if (seen.has(t) || !tracks[t]) continue;
        seen.add(t);
        const tr = tracks[t];
        const lv = clamp(tr.level ?? 80, 0, 100);
        strips.push({
          id: 'tr:' + t, label: tr.name || ('Track ' + (t + 1)), track: t,
          level: lv, mute: Boolean(tr.mute), solo: Boolean(tr.solo),
          shown: Math.round(lv) + '%', command: 'track.level',
        });
      }
    }
  }
  const hostTrack = tracks.findIndex(tr => tr?.host?.id === 'tabletop');
  if (hostTrack >= 0 && !seen.has(hostTrack)) {
    const tr = tracks[hostTrack];
    const lv = clamp(tr.level ?? 80, 0, 100);
    strips.push({
      id: 'tr:' + hostTrack, label: tr.name || 'Room track', track: hostTrack,
      level: lv, mute: Boolean(tr.mute), solo: Boolean(tr.solo),
      shown: Math.round(lv) + '%', command: 'track.level',
    });
  }
  return strips;
}

function filmData(tableState, T) {
  const things = tableState?.things || [];
  const cameras = things.filter(t => t.kind === 'camera').map((c, idx) => {
    const k = T?.kind?.('camera');
    const lensD = k && T?.dial?.(k, 'LENS');
    const lensVal = lensD && T?.value ? T.shown(lensD, T.value(c, 'LENS')) : '35 mm';
    return {
      id: 'cam:' + c.slot, slot: c.slot,
      label: (T?.called ? T.called(tableState, c) : 'Camera ' + (idx + 1)),
      lens: lensVal, lookCmd: 'room.look', adjustCmd: 'room.adjust',
    };
  });
  const screen = things.find(t => t.kind === 'screen');
  const actions = [
    { id: 'add-camera', label: 'Add camera', command: 'room.add', args: { kind: 'camera' } },
    { id: 'whole-room', label: 'Whole room', command: 'room.look', args: { at: 'all' } },
  ];
  if (screen) actions.push({ id: 'clip-tv', label: 'Clip TV', command: 'room.clip', args: { slot: screen.slot } });
  return { actions, cameras };
}

function songsData(song, T, starts) {
  const rawSections = song?.sections?.length ? song.sections : [{ name: 'Part 1', bars: 4 }];
  const curSection = song?._sectionIndex ?? 0;
  const parts = rawSections.map((sec, i) => ({
    index: i,
    label: (sec.name || ('Part ' + (i + 1))) + ' · ' + (sec.bars || 4) + 'b',
    active: i === curSection, command: 'section.select', args: { k: i },
  }));
  const allRooms = roomBoxes(T, starts);
  const songRooms = allRooms.filter(r => r.isPiece || r.folder === 'pieces' || r.folder === 'bands' || r.folder === 'first');
  return { parts, rooms: songRooms.length ? songRooms : allRooms };
}

/**
 * Lay out staggered thumbable archive index tabs (1 clean row on desk/landscape,
 * or 2 compact staggered rows on narrow portrait phone; every tab >= 44 x 44 px).
 */
function buildIndexTabs(list, activeId, w, headH, pad, phone, landscapePhone) {
  const n = list.length;
  const innerW = w - pad * 2;
  const maxPerRow = landscapePhone ? n : (phone ? Math.min(5, Math.floor((innerW + 3) / (MIN_TARGET + 3))) : n);
  const cols = Math.max(1, Math.min(n, maxPerRow));
  const rows = Math.ceil(n / cols);
  const gap = 3;
  const th = MIN_TARGET;
  const tabs = [];
  for (let i = 0; i < n; ++i) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowCols = r === rows - 1 ? n - r * cols : cols;
    const tw = Math.floor((innerW - (rowCols - 1) * gap) / rowCols);
    tabs.push({
      id: list[i].id,
      label: list[i].label,
      count: list[i].items.length,
      active: list[i].id === activeId,
      row: r,
      stagger: (c % 2) * 3,
      x: pad + c * (tw + gap),
      y: headH + 6 + r * (th + gap),
      w: Math.max(MIN_TARGET, tw),
      h: th,
    });
  }
  const bottomY = headH + 6 + rows * th + (rows - 1) * gap;
  return { tabs, bottomY };
}

/**
 * Pure screen-space layout for the touring case (lid) and the five emerging
 * studio objects (Rooms proof book, Add sample drawer, Walls & air console,
 * Mix desk, Film editing table, Songs bound score).
 */
function layout(state, viewport, T, C, starts, extras = {}) {
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const phone = vw < 700 || vh < 540;
  const landscapePhone = phone && vw >= 640 && vh < 540;
  const section = state.section || '';
  const isObject = Boolean(section);
  const pad = landscapePhone ? 8 : (phone ? 10 : 18);
  const gap = landscapePhone ? 6 : 10;

  // Emerging studio objects fill more of the view while keeping the room visible round the edges.
  const w = landscapePhone
    ? Math.min(vw - 24, isObject ? 780 : 720)
    : phone
      ? Math.min(vw - 14, isObject ? 426 : 386)
      : Math.min(vw - 72, isObject ? 840 : 740);
  const maxH = landscapePhone
    ? Math.min(vh - 56, 330)
    : phone
      ? Math.min(Math.floor(vh * (isObject ? 0.78 : 0.68)), 600)
      : Math.min(Math.floor(vh * (isObject ? 0.78 : 0.68)), 600);

  const headH = 44;
  // Every emerging object shares the exact same small brass return catch (top-left) + close catch (top-right).
  const backBtn = isObject
    ? { id: 'back', label: 'Case', x: pad, y: 0, w: 72, h: headH }
    : null;
  const closeBtn = { id: 'close', label: 'Put away', x: w - pad - 44, y: 0, w: 44, h: headH };

  const finish = (kind, h, data) => {
    const clampedH = Math.min(maxH, Math.max(headH + pad * 2 + MIN_TARGET, h));
    const x0 = Math.round((vw - w) * 0.5);
    const y0 = Math.round(Math.max(54, (vh - clampedH) * 0.52));
    return {
      kind, phone, x: x0, y: y0, w, h: clampedH, headH, backBtn, closeBtn,
      tabs: [], cells: [], controls: [], strips: [], actions: [], cameras: [], parts: [],
      pager: null, hasChoices: false,
      ...data,
    };
  };

  // ---- Front door: Touring flight case (NO title bar, 6 large fitted recesses)
  if (!section) {
    const cols = phone && !landscapePhone ? 2 : 3;
    const rows = Math.ceil(SECTIONS.length / cols);
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const ch = landscapePhone ? 88 : (phone ? 118 : 148);
    const topY = headH + 2;
    const cells = SECTIONS.map((s, i) => ({
      kind: 'section',
      ...s,
      x: pad + (i % cols) * (cw + gap),
      y: topY + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    const h = topY + rows * ch + (rows - 1) * gap + pad;
    return finish('lid', h, { cells });
  }

  // ---- Add: Sample drawer on warm grey felt with staggered index tabs
  if (section === 'add') {
    const shelves = addShelves(T, C);
    const activeShelf = state.shelf && shelves.some(s => s.id === state.shelf) ? state.shelf : shelves[0].id;
    const { tabs, bottomY } = buildIndexTabs(shelves, activeShelf, w, headH, pad, phone, landscapePhone);
    const bodyTop = bottomY + gap;
    const list = shelves.find(s => s.id === activeShelf)?.items || [];
    const n = list.length;
    const maxCols = landscapePhone ? 4 : (phone ? 2 : 4);
    const cols = n <= 1 ? 1 : n === 2 ? 2 : Math.min(maxCols, n === 3 && !phone ? 3 : maxCols);
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);
    const needPager = n > cols * (landscapePhone ? 1 : 2);
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const wantRows = Math.min(landscapePhone ? 1 : 2, Math.max(1, Math.ceil(n / cols)));
    const wantCh = wantRows === 1
      ? Math.min(landscapePhone ? 136 : 226, availBodyH)
      : Math.min(156, Math.floor((availBodyH - gap) / 2));
    const ch = Math.max(MIN_TARGET, Math.min(wantCh, availBodyH));
    const rowsPerPage = Math.max(1, Math.min(wantRows, Math.floor((availBodyH + gap) / (ch + gap))));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(n / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = list.slice(page * perPage, (page + 1) * perPage);
    const actualRows = Math.max(1, Math.ceil(slice.length / cols));
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const cells = slice.map((it, i) => ({
      kind: 'thing', ...it,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw, h: ch,
    }));
    const usedBodyH = actualRows * ch + (actualRows - 1) * gap;
    const h = bodyTop + usedBodyH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('add', h, { shelf: activeShelf, tabs, cells, pager, swipeable: pageCount > 1 });
  }

  // ---- Rooms: Photographer's proof book with staggered tabs & full-bleed photos
  if (section === 'rooms') {
    const folders = roomFolders(T, starts);
    const activeFolder = state.folder && folders.some(f => f.id === state.folder)
      ? state.folder : (folders[0]?.id || 'first');
    const { tabs, bottomY } = buildIndexTabs(folders, activeFolder, w, headH, pad, phone, landscapePhone);
    const bodyTop = bottomY + gap;
    const list = folders.find(f => f.id === activeFolder)?.items || [];
    // Double-page spread: 2x2 large full-bleed photos on portrait phone & desk (or 3x2 when many on desk)
    const cols = phone && !landscapePhone ? 2 : (list.length <= 4 ? 2 : 3);
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);
    const needPager = list.length > cols * (landscapePhone ? 1 : 2);
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const wantRows = Math.min(landscapePhone ? 1 : 2, Math.max(1, Math.ceil(list.length / cols)));
    const wantCh = wantRows === 1
      ? Math.min(landscapePhone ? 132 : 210, availBodyH)
      : Math.min(168, Math.floor((availBodyH - gap) / 2));
    const ch = Math.max(MIN_TARGET, Math.min(wantCh, availBodyH));
    const rowsPerPage = Math.max(1, Math.min(wantRows, Math.floor((availBodyH + gap) / (ch + gap))));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(list.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = list.slice(page * perPage, (page + 1) * perPage);
    const actualRows = Math.max(1, Math.ceil(slice.length / cols));
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const cells = slice.map((r, i) => ({
      kind: 'room', ...r,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw, h: ch,
    }));
    const usedBodyH = actualRows * ch + (actualRows - 1) * gap;
    const h = bodyTop + usedBodyH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('rooms', h, { folder: activeFolder, tabs, cells, pager, swipeable: pageCount > 1 });
  }

  // ---- Walls & air: Acoustic console (walls, size, air, light, mics, Interface sounds)
  if (section === 'room') {
    const Choice = root.S88HudChoice;
    const ctrls = roomControls(extras.tableState, extras);
    const bodyTop = headH + pad;
    const innerW = w - pad * 2;
    const wallsCtrl = ctrls[0];
    const wallsH = Choice ? Choice.heightFor(wallsCtrl.marks, innerW) : 64;
    const placed = [{ ...wallsCtrl, x: pad, y: bodyTop, w: innerW, h: wallsH }];

    const rest = ctrls.slice(1);
    const cols = phone && !landscapePhone ? 1 : 2;
    const colW = Math.floor((innerW - (cols - 1) * gap) / cols);
    const rowTop = bodyTop + wallsH + gap;
    const rowH = 48;
    const availH = Math.max(rowH, maxH - rowTop - pad);
    const maxRowsFit = Math.max(1, Math.floor((availH + gap) / (rowH + gap)));
    const totalRows = Math.ceil(rest.length / cols);
    const needPager = totalRows > maxRowsFit;
    const rowsPerPage = needPager ? Math.max(1, Math.floor((availH - MIN_TARGET - gap + gap) / (rowH + gap))) : maxRowsFit;
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(rest.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = rest.slice(page * perPage, (page + 1) * perPage);
    slice.forEach((it, i) => {
      placed.push({
        ...it,
        x: pad + (i % cols) * (colW + gap),
        y: rowTop + Math.floor(i / cols) * (rowH + gap),
        w: colW, h: rowH,
      });
    });
    const usedRows = Math.max(1, Math.ceil(slice.length / cols));
    const h = rowTop + usedRows * rowH + (usedRows - 1) * gap + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('room', h, { controls: placed, pager, hasChoices: true });
  }

  // ---- Mix: Small studio mixing desk
  if (section === 'mix') {
    const allStrips = mixStrips(extras.tableState, extras.song, extras.A);
    const bodyTop = headH + pad;
    const innerW = w - pad * 2;
    const rowH = 54;
    const maxBodyH = Math.max(rowH, maxH - bodyTop - pad);
    const needPager = allStrips.length * (rowH + gap) - gap > maxBodyH;
    const availH = Math.max(rowH, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const perPage = Math.max(1, Math.floor((availH + gap) / (rowH + gap)));
    const pageCount = Math.max(1, Math.ceil(allStrips.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = allStrips.slice(page * perPage, (page + 1) * perPage);
    const btnW = 54;
    const strips = slice.map((st, i) => {
      const y = bodyTop + i * (rowH + gap);
      const hasTrackBtns = st.track >= 0;
      const slideW = hasTrackBtns ? innerW - btnW * 2 - gap * 2 : innerW;
      return {
        ...st, x: pad, y, w: innerW, h: rowH,
        slide: { id: st.id, name: st.label, shown: st.shown, value: st.level, min: 0, max: 100, def: 80, x: pad, y, w: slideW, h: rowH },
        muteBtn: hasTrackBtns ? { id: 'mute:' + st.track, label: 'Mute', on: st.mute, x: pad + slideW + gap, y: y + 5, w: btnW, h: MIN_TARGET } : null,
        soloBtn: hasTrackBtns ? { id: 'solo:' + st.track, label: 'Solo', on: st.solo, x: pad + slideW + gap * 2 + btnW, y: y + 5, w: btnW, h: MIN_TARGET } : null,
      };
    });
    const usedH = strips.length * rowH + Math.max(0, strips.length - 1) * gap;
    const h = bodyTop + usedH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('mix', h, { strips, pager });
  }

  // ---- Film: Little studio editing table
  if (section === 'film') {
    const fd = filmData(extras.tableState, T);
    const innerW = w - pad * 2;
    const bodyTop = headH + pad;
    const actN = fd.actions.length;
    const actW = Math.floor((innerW - (actN - 1) * gap) / actN);
    const actions = fd.actions.map((a, i) => ({
      ...a, x: pad + i * (actW + gap), y: bodyTop, w: actW, h: MIN_TARGET,
    }));
    const listTop = bodyTop + MIN_TARGET + gap;
    const rowH = 50;
    const btnW = 74;
    const maxRows = Math.max(1, Math.floor((maxH - listTop - pad + gap) / (rowH + gap)));
    const cams = fd.cameras.slice(0, maxRows).map((c, i) => {
      const y = listTop + i * (rowH + gap);
      return {
        ...c, x: pad, y, w: innerW, h: rowH,
        lookBtn: { id: 'cam-look:' + c.slot, label: 'Look', slot: c.slot, x: pad + innerW - btnW * 2 - gap, y: y + 3, w: btnW, h: MIN_TARGET },
        adjustBtn: { id: 'cam-adj:' + c.slot, label: 'Adjust', slot: c.slot, x: pad + innerW - btnW, y: y + 3, w: btnW, h: MIN_TARGET },
      };
    });
    const camH = cams.length ? cams.length * rowH + (cams.length - 1) * gap : 50;
    const h = listTop + camH + pad;
    return finish('film', h, { actions, cameras: cams });
  }

  // ---- Songs: Bound archival musical score
  if (section === 'songs') {
    const sd = songsData(extras.song, T, starts);
    const innerW = w - pad * 2;
    const bodyTop = headH + pad;
    const maxParts = Math.min(sd.parts.length, phone ? 3 : 6);
    const visParts = sd.parts.slice(0, maxParts);
    const partW = Math.floor((innerW - (visParts.length - 1) * 6) / visParts.length);
    const parts = visParts.map((p, i) => ({
      ...p, x: pad + i * (partW + 6), y: bodyTop, w: partW, h: MIN_TARGET,
    }));
    const listTop = bodyTop + MIN_TARGET + gap;
    const cols = phone && !landscapePhone ? 2 : 3;
    const maxBodyH = Math.max(MIN_TARGET, maxH - listTop - pad);
    const needPager = sd.rooms.length > cols * (landscapePhone ? 1 : 2);
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const wantRows = Math.min(landscapePhone ? 1 : 2, Math.max(1, Math.ceil(sd.rooms.length / cols)));
    const wantCh = wantRows === 1
      ? Math.min(144, availBodyH)
      : Math.min(126, Math.floor((availBodyH - gap) / 2));
    const ch = Math.max(MIN_TARGET, Math.min(wantCh, availBodyH));
    const rowsPerPage = Math.max(1, Math.min(wantRows, Math.floor((availBodyH + gap) / (ch + gap))));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(sd.rooms.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = sd.rooms.slice(page * perPage, (page + 1) * perPage);
    const actualRows = Math.max(1, Math.ceil(slice.length / cols));
    const cw = Math.floor((innerW - (cols - 1) * gap) / cols);
    const cells = slice.map((r, i) => ({
      kind: 'room', ...r,
      x: pad + (i % cols) * (cw + gap),
      y: listTop + Math.floor(i / cols) * (ch + gap),
      w: cw, h: ch,
    }));
    const usedBodyH = actualRows * ch + (actualRows - 1) * gap;
    const h = listTop + usedBodyH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('songs', h, { parts, cells, pager, swipeable: pageCount > 1 });
  }

  return finish('lid', headH + pad * 2 + MIN_TARGET, {});
}

function pagerRects(w, h, pad, page, pageCount) {
  const py = h - pad - MIN_TARGET;
  return {
    page, pageCount,
    prev: { id: 'prev', label: '‹ Prev', x: pad, y: py, w: 86, h: MIN_TARGET, disabled: page <= 0 },
    next: { id: 'next', label: 'Next ›', x: w - pad - 86, y: py, w: 86, h: MIN_TARGET, disabled: page >= pageCount - 1 },
  };
}

function hit(lay, u, v) {
  if (u < 0 || v < 0 || u > lay.w || v > lay.h) return null;
  if (lay.backBtn && inRect(lay.backBtn, u, v)) return { kind: 'back' };
  if (inRect(lay.closeBtn, u, v)) return { kind: 'close' };
  for (const t of lay.tabs) {
    if (inRect(t, u, v)) return { kind: lay.kind === 'rooms' ? 'folder' : 'shelf', id: t.id, shelf: t.id, folder: t.id };
  }
  const Choice = root.S88HudChoice;
  for (const it of lay.controls || []) {
    if (inRect(it, u, v)) {
      if (it.type === 'choice' && Choice) {
        const idx = Choice.hit(it, it.marks, u, v);
        if (idx >= 0) return { kind: 'roomCtrl', item: it, choiceIndex: idx };
      }
      return { kind: 'roomCtrl', item: it, choiceIndex: -1 };
    }
  }
  for (const st of lay.strips || []) {
    if (st.muteBtn && inRect(st.muteBtn, u, v)) return { kind: 'mixMute', strip: st };
    if (st.soloBtn && inRect(st.soloBtn, u, v)) return { kind: 'mixSolo', strip: st };
    if (inRect(st.slide, u, v)) return { kind: 'mixSlide', strip: st };
  }
  for (const a of lay.actions || []) if (inRect(a, u, v)) return { kind: 'filmAct', action: a };
  for (const c of lay.cameras || []) {
    if (inRect(c.lookBtn, u, v)) return { kind: 'camLook', camera: c };
    if (inRect(c.adjustBtn, u, v)) return { kind: 'camAdjust', camera: c };
  }
  for (const p of lay.parts || []) if (inRect(p, u, v)) return { kind: 'songPart', part: p };
  for (const c of lay.cells) if (inRect(c, u, v)) return { kind: 'cell', cell: c };
  if (lay.pager) {
    if (!lay.pager.prev.disabled && inRect(lay.pager.prev, u, v)) return { kind: 'page', delta: -1 };
    if (!lay.pager.next.disabled && inRect(lay.pager.next, u, v)) return { kind: 'page', delta: 1 };
  }
  return { kind: 'case' };
}

function inRect(r, u, v) {
  return u >= r.x && u <= r.x + r.w && v >= r.y && v <= r.y + r.h;
}

/** Paint a compact engraved ivory nameplate (smaller than the recess, > 14:1 ink contrast). */
function paintIvoryPlate(ctx, cx, y, maxW, h, text, pal, focused = false) {
  const L = root.S88HudLabel;
  const est = L?.measure ? L.measure(text, 12, 700).width + 26 : text.length * 7.5 + 26;
  const w = clamp(est, 68, maxW);
  const x = cx - w * 0.5;
  ctx.fillStyle = focused ? '#faf6ec' : pal.ivoryTag;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = focused ? '#1649a4' : 'rgba(20,21,24,0.34)';
  ctx.lineWidth = focused ? 1.5 : 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  // Two tiny brass fixing pins at left & right ends
  ctx.fillStyle = '#9a7a3e';
  ctx.fillRect(x + 4, y + h * 0.5 - 1, 2, 2);
  ctx.fillRect(x + w - 6, y + h * 0.5 - 1, 2, 2);
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 12px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  L.fitText(ctx, text, cx, y + h * 0.52, w - 16);
}

/** Paint the small satin-brass return catch shared by every studio object. */
function paintReturnCatch(ctx, b, label, pal) {
  const L = root.S88HudLabel;
  const by = b.y + 8, bh = b.h - 16;
  const g = ctx.createLinearGradient(b.x, by, b.x, by + bh);
  g.addColorStop(0, '#d9be82');
  g.addColorStop(1, '#b69450');
  ctx.fillStyle = g;
  ctx.fillRect(b.x, by, b.w, bh);
  ctx.strokeStyle = 'rgba(20,21,24,0.38)';
  ctx.lineWidth = 1;
  ctx.strokeRect(b.x + 0.5, by + 0.5, b.w - 1, bh - 1);
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 ${label === '×' ? 16 : 12}px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  L.fitText(ctx, label, b.x + b.w * 0.5, by + bh * 0.52, b.w - 8);
}

/** Paint 2D surface labels/typography for the touring case and each emerging studio object. */
function paintFace(ctx, w, h, pal, lay, uiState = {}) {
  const L = root.S88HudLabel;
  ctx.clearRect(0, 0, w, h);

  const isBook = lay.kind === 'rooms' || lay.kind === 'songs';
  const isConsole = lay.kind === 'room' || lay.kind === 'mix' || lay.kind === 'film';

  // ---- Surface face backgrounds for emerging objects (front-door case stays transparent over 3D oxblood felt!)
  if (isBook) {
    // Warm cream archival rag paper double-spread
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#f3ecde');
    g.addColorStop(0.48, '#ede4d2');
    g.addColorStop(0.50, '#d8ccb4');
    g.addColorStop(0.52, '#eee6d6');
    g.addColorStop(1, '#f5eee0');
    ctx.fillStyle = g;
    ctx.fillRect(6, 4, w - 12, h - 8);
    // Subtle archival page rule & binding gutter
    ctx.strokeStyle = 'rgba(40,34,26,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 8.5, w - 21, h - 17);
    ctx.beginPath(); ctx.moveTo(w * 0.5, 8); ctx.lineTo(w * 0.5, h - 8); ctx.stroke();
    // (the page is cut where a photograph lies under it)
    for (const c of lay.cells) ctx.clearRect(c.x + 3, c.y + 4, c.w - 6, c.h - 28);
    if (lay.kind === 'songs') {
      // Faint five-line staff watermark across the score header
      ctx.strokeStyle = 'rgba(20,21,24,0.10)';
      for (let i = 0; i < 5; ++i) {
        const sy = 14 + i * 4;
        ctx.beginPath(); ctx.moveTo(96, sy); ctx.lineTo(w - 76, sy); ctx.stroke();
      }
    }
  } else if (isConsole) {
    const topY = lay.headH + 4;
    const g = ctx.createLinearGradient(0, topY, w * 0.2, h - 6);
    if (lay.kind === 'film') {
      g.addColorStop(0, '#e0d8c8');
      g.addColorStop(1, '#cbc1ae');
    } else {
      g.addColorStop(0, '#ebe3d2');
      g.addColorStop(1, '#d1c5af');
    }
    ctx.fillStyle = g;
    ctx.fillRect(8, topY, w - 16, h - topY - 6);
    ctx.strokeStyle = 'rgba(20,21,24,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(8.5, topY + 0.5, w - 17, h - topY - 7);
  }

  // ---- Header: NO title on the front-door case; quiet engraved title on emerging objects only!
  if (lay.kind !== 'lid') {
    const titles = { add: 'Sample drawer', rooms: 'Proof book', room: 'Walls & air', mix: 'Mixing desk', film: 'Editing table', songs: 'Score' };
    ctx.fillStyle = isBook ? pal.plateInk : (lay.kind === 'add' ? pal.ink : pal.ink);
    ctx.font = `700 14px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titles[lay.kind] || '', w * 0.5, lay.headH * 0.5);
  }

  // Shared small satin-brass return catch (back to case) & put-away catch
  if (lay.backBtn) paintReturnCatch(ctx, lay.backBtn, '‹ Case', pal);
  paintReturnCatch(ctx, lay.closeBtn, '×', pal);

  // ---- Thumbable staggered index tabs (Add drawer & Rooms proof book)
  for (const t of lay.tabs) {
    const ty = t.y + (t.active ? 2 : 6 + (t.stagger || 0));
    const th = t.h - (t.active ? 6 : 10 + (t.stagger || 0));
    if (isBook) {
      ctx.fillStyle = t.active ? '#231f1b' : '#e5dac4';
      ctx.fillRect(t.x, ty, t.w, th);
      ctx.strokeStyle = t.active ? '#c9ad6e' : 'rgba(20,21,24,0.26)';
      ctx.lineWidth = 1;
      ctx.strokeRect(t.x + 0.5, ty + 0.5, t.w - 1, th - 1);
      ctx.fillStyle = t.active ? pal.ink : pal.plateInk;
    } else {
      ctx.fillStyle = t.active ? '#ece5d6' : '#4a4742';
      ctx.fillRect(t.x, ty, t.w, th);
      ctx.strokeStyle = t.active ? '#c9ad6e' : 'rgba(246,242,232,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(t.x + 0.5, ty + 0.5, t.w - 1, th - 1);
      ctx.fillStyle = t.active ? pal.plateInk : pal.ink;
    }
    if (t.active) {
      ctx.fillStyle = '#c9ad6e';
      ctx.fillRect(t.x, ty + th - 3, t.w, 3);
    }
    ctx.font = `700 11px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, t.label, t.x + t.w * 0.5, ty + th * 0.5, t.w - 6);
  }

  // ---- Cell nameplates:
  //   - Touring case & Add drawer: compact engraved ivory nameplate (smaller than the recess!)
  //   - Proof book & Score: room name neatly pencilled on the cream margin below each photograph
  for (const c of lay.cells) {
    const focused = uiState.focusId === c.id;
    const text = c.kind === 'section' ? c.label : c.kind === 'thing' ? c.title : c.name;
    if (isBook && c.kind === 'room') {
      const marginY = c.y + c.h - 14;
      ctx.fillStyle = focused ? pal.plateBlue : pal.plateInk;
      ctx.font = `600 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      L.fitText(ctx, text, c.x + 6, marginY, c.w - 12);
    } else {
      const tagH = 22;
      const ty = c.y + c.h - tagH - 3;
      paintIvoryPlate(ctx, c.x + c.w * 0.5, ty, Math.max(68, c.w - 22), tagH, text, pal, focused);
    }
  }

  // ---- Walls & air controls (choice + graduated slides + Interface sounds switch)
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.controls || []) {
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, pal, { name: it.name, shown: it.shown, active: uiState.dragId === it.id });
    } else if (it.type === 'switch' && Switch) {
      Switch.paintLabel(ctx, it, pal, { name: it.name, on: it.value > 0 });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, pal, { name: it.name, marks: it.marks, value: it.value });
    }
  }

  // ---- Mix desk strips
  for (const st of lay.strips || []) {
    if (Slide) {
      Slide.paintLabel(ctx, st.slide, pal, { name: st.label, shown: st.shown, active: uiState.dragId === st.id });
    }
    for (const [btn, onCol] of [[st.muteBtn, '#b64a06'], [st.soloBtn, '#1649a4']]) {
      if (!btn) continue;
      ctx.fillStyle = btn.on ? onCol : '#23262c';
      ctx.fillRect(btn.x, btn.y + 4, btn.w, btn.h - 8);
      ctx.strokeStyle = 'rgba(20,21,24,0.34)';
      ctx.strokeRect(btn.x + 0.5, btn.y + 4.5, btn.w - 1, btn.h - 9);
      ctx.fillStyle = pal.ink;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5);
    }
  }

  // ---- Film editing table
  for (const a of lay.actions || []) {
    ctx.fillStyle = pal.ivoryTag;
    ctx.fillRect(a.x, a.y + 4, a.w, a.h - 8);
    ctx.strokeStyle = 'rgba(20,21,24,0.28)';
    ctx.strokeRect(a.x + 0.5, a.y + 4.5, a.w - 1, a.h - 9);
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, a.label, a.x + a.w * 0.5, a.y + a.h * 0.5, a.w - 10);
  }
  if (lay.kind === 'film' && !lay.cameras.length) {
    ctx.fillStyle = pal.plateMuted;
    ctx.font = `600 13px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No camera in the room yet — press Add camera', w * 0.5, lay.headH + 86);
  }
  for (const c of lay.cameras || []) {
    ctx.strokeStyle = 'rgba(20,21,24,0.18)';
    ctx.beginPath(); ctx.moveTo(c.x, c.y + c.h); ctx.lineTo(c.x + c.w, c.y + c.h); ctx.stroke();
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 13px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, `${c.label}  ·  ${c.lens}`, c.x + 8, c.y + c.h * 0.5, Math.max(40, c.w - 170));
    for (const b of [c.lookBtn, c.adjustBtn]) {
      ctx.fillStyle = b === c.adjustBtn ? '#1649a4' : pal.ivoryTag;
      ctx.fillRect(b.x, b.y + 4, b.w, b.h - 8);
      ctx.strokeStyle = 'rgba(20,21,24,0.26)';
      ctx.strokeRect(b.x + 0.5, b.y + 4.5, b.w - 1, b.h - 9);
      ctx.fillStyle = b === c.adjustBtn ? pal.ink : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
  }

  // ---- Songs score parts strip
  for (const p of lay.parts || []) {
    const px = p.x, py = p.y + 4, pw = p.w, ph = p.h - 8;
    ctx.fillStyle = p.active ? '#201d19' : '#e6dcc8';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = p.active ? '#c9ad6e' : 'rgba(20,21,24,0.28)';
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    if (p.active) { ctx.fillStyle = '#ff9633'; ctx.fillRect(px, py + ph - 3, pw, 3); }
    ctx.fillStyle = p.active ? pal.ink : pal.plateInk;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, p.label, px + pw * 0.5, py + ph * 0.5, pw - 8);
  }

  // ---- Pager
  if (lay.pager) {
    const { prev, next, page, pageCount } = lay.pager;
    for (const b of [prev, next]) {
      ctx.fillStyle = b.disabled ? 'rgba(180,170,152,0.24)' : pal.ivoryTag;
      ctx.fillRect(b.x, b.y + 5, b.w, b.h - 10);
      ctx.strokeStyle = 'rgba(20,21,24,0.22)';
      ctx.strokeRect(b.x + 0.5, b.y + 5.5, b.w - 1, b.h - 11);
      ctx.fillStyle = b.disabled ? 'rgba(120,115,108,0.5)' : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
    ctx.fillStyle = isBook ? pal.plateMuted : pal.ink;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${page + 1} / ${pageCount}`, w * 0.5, prev.y + prev.h * 0.5);
  }
}

function paintKeyOverlay(ctx, _w, _h, pal, lay) {
  const Choice = root.S88HudChoice;
  if (!Choice) return;
  for (const it of lay.controls || []) {
    if (it.type === 'choice' && !it.lever) Choice.paintKeyCaps(ctx, it, it.marks, pal, { value: it.value });
  }
}

/**
 * Emit one of the six unmistakable, brightly lit 3D silhouettes filling ~2/3
 * of its fitted oxblood recess in the touring case.
 */
function emitSectionSilhouette(emit, id, cx, cy, cw, ch, spinAngle, reelSpin) {
  const w = cw * 0.72;
  const h = ch * 0.54;
  const by = cy + ch * 0.10;
  const bz = -0.95;

  // Soft contact shadow inside the fitted recess under the warm lid lamp
  emit('box', 'dark', [0.06, 0.008, 0.012], {
    x: cx + 0.18, y: by - 0.22, z: -1.66, size: [w * 0.96, h * 0.88, 0.08],
  }, 0);

  if (id === 'add') {
    // 1. Miniature keyboard: black lacquer keybed + 9 ivory white keys + 6 ebony sharps
    emit('box', 'blackLacquer', [0.05, 0.052, 0.058], {
      x: cx, y: by, z: bz - 0.16, roll: 0.26, size: [w, h * 0.84, 0.55],
    }, 0);
    const nW = 9;
    const kw = (w * 0.90) / nW;
    for (let i = 0; i < nW; ++i) {
      const kx = cx - w * 0.45 + (i + 0.5) * kw;
      emit('box', 'ivorySubstitute', [0.95, 0.92, 0.84], {
        x: kx, y: by - h * 0.04, z: bz + 0.14, roll: 0.26, size: [kw * 0.88, h * 0.66, 0.28],
      }, 0);
      if ([0, 1, 3, 4, 5, 7].includes(i)) {
        emit('box', 'dark', [0.04, 0.042, 0.048], {
          x: kx + kw * 0.48, y: by + h * 0.12, z: bz + 0.34, roll: 0.26, size: [kw * 0.56, h * 0.40, 0.30],
        }, 0);
      }
    }
    // Red felt keybed strip
    emit('box', 'damperFelt', [0.52, 0.06, 0.07], {
      x: cx, y: by + h * 0.34, z: bz + 0.18, roll: 0.26, size: [w * 0.92, h * 0.08, 0.18],
    }, 0);
  } else if (id === 'rooms') {
    // 2. Stack of 3 fanned studio room photographs (cream borders + lit miniature room prints)
    const cards = [
      { dx: -w * 0.12, dy: 0.05, dz: -0.22, rot: 0.16, col: [0.34, 0.20, 0.11] },
      { dx: 0.04, dy: 0.02, dz: -0.04, rot: -0.04, col: [0.24, 0.28, 0.33] },
      { dx: w * 0.10, dy: -0.04, dz: 0.16, rot: -0.15, col: [0.44, 0.26, 0.14] },
    ];
    for (const c of cards) {
      const pw = w * 0.68, ph = h * 0.78;
      emit('box', 'ivorySubstitute', [0.94, 0.90, 0.82], {
        x: cx + c.dx, y: by + c.dy, z: bz + c.dz, tip: c.rot, size: [pw, ph, 0.10],
      }, 0);
      emit('box', 'wood', c.col, {
        x: cx + c.dx, y: by + c.dy + ph * 0.06, z: bz + c.dz + 0.08, tip: c.rot, size: [pw * 0.84, ph * 0.68, 0.08],
      }, 0);
      // Warm sunlit accent inside the photograph
      emit('box', 'lamp', [0.96, 0.76, 0.44], {
        x: cx + c.dx - pw * 0.12, y: by + c.dy + ph * 0.16, z: bz + c.dz + 0.14, tip: c.rot, size: [pw * 0.28, ph * 0.22, 0.04],
      }, 0.55);
    }
  } else if (id === 'room') {
    // 3. Wooden Quadratic Residue Acoustic Diffuser (stepped warm oak/walnut slats!)
    const wells = 7;
    const depths = [0.22, 0.62, 0.88, 0.36, 0.88, 0.62, 0.22];
    const sw = (w * 0.86) / wells;
    emit('box', 'walnut', [0.22, 0.11, 0.055], {
      x: cx, y: by, z: bz - 0.24, size: [w * 0.92, h * 0.88, 0.28],
    }, 0);
    for (let i = 0; i < wells; ++i) {
      const sx = cx - w * 0.43 + (i + 0.5) * sw;
      const d = depths[i] * 0.92;
      const tone = i % 2 ? [0.64, 0.44, 0.24] : [0.48, 0.30, 0.15];
      emit('box', 'beech', tone, {
        x: sx, y: by, z: bz - 0.10 + d * 0.5, size: [sw * 0.82, h * 0.78, d],
      }, 0);
    }
  } else if (id === 'mix') {
    // 4. Three broadcast faders on a champagne strip with ivory caps & cobalt stripes
    emit('box', 'aluminium', [0.80, 0.75, 0.66], {
      x: cx, y: by, z: bz - 0.14, size: [w * 0.88, h * 0.88, 0.20],
    }, 0);
    const pos = [-0.22, 0.24, -0.02];
    for (let i = 0; i < 3; ++i) {
      const fx = cx + (i - 1) * (w * 0.26);
      emit('box', 'dark', [0.03, 0.032, 0.036], { x: fx, y: by, z: bz, size: [0.18, h * 0.72, 0.12] }, 0);
      const capY = by + pos[i] * h * 0.52;
      emit('box', 'ivorySubstitute', [0.94, 0.90, 0.82], { x: fx, y: capY, z: bz + 0.24, size: [w * 0.18, h * 0.22, 0.36] }, 0);
      emit('box', 'enamel', [0.10, 0.34, 0.78], { x: fx, y: capY, z: bz + 0.44, size: [w * 0.16, h * 0.06, 0.08] }, 0.18);
    }
  } else if (id === 'film') {
    // 5. Metallic 35mm cinema film reel (rotates a quarter turn on touch!)
    const r = Math.min(w, h) * 0.46;
    const rot = (reelSpin || 0) + spinAngle * 0.18;
    // Back aluminium flange + wound dark celluloid spool + front spoked flange + brass hub
    emit('disc', 'aluminium', [0.76, 0.78, 0.80], {
      x: cx, y: by, z: bz - 0.18, roll: Math.PI * 0.5, size: [r, 0.12, r],
    }, 0);
    emit('disc', 'dark', [0.06, 0.055, 0.05], {
      x: cx, y: by, z: bz, roll: Math.PI * 0.5, size: [r * 0.80, 0.32, r * 0.80],
    }, 0);
    // Three machined aluminium spokes rotating with `rot`
    for (let k = 0; k < 3; ++k) {
      const a = rot + (k * Math.PI * 2) / 3;
      emit('box', 'aluminium', [0.84, 0.86, 0.88], {
        x: cx + Math.cos(a) * r * 0.44, y: by + Math.sin(a) * r * 0.44, z: bz + 0.22,
        tip: a, size: [r * 0.78, r * 0.22, 0.14],
      }, 0);
    }
    emit('disc', 'brass', [0.86, 0.66, 0.30], {
      x: cx, y: by, z: bz + 0.28, roll: Math.PI * 0.5, size: [r * 0.30, 0.24, r * 0.30],
    }, 0);
  } else if (id === 'songs') {
    // 6. Bound musical score: dark cloth spine, thick cream cover, brass bookmark & staves
    const bw = w * 0.68, bh = h * 0.84;
    emit('box', 'ivorySubstitute', [0.92, 0.88, 0.79], {
      x: cx + bw * 0.05, y: by, z: bz - 0.06, tip: -0.06, size: [bw, bh, 0.42],
    }, 0);
    emit('box', 'dark', [0.14, 0.08, 0.07], {
      x: cx - bw * 0.42, y: by + 0.02, z: bz + 0.02, tip: -0.06, size: [bw * 0.18, bh * 1.02, 0.48],
    }, 0);
    // Five fine dark staff bars embossed across the cream cover
    for (let i = 0; i < 4; ++i) {
      emit('box', 'dark', [0.18, 0.17, 0.16], {
        x: cx + bw * 0.10, y: by + bh * (0.20 - i * 0.12), z: bz + 0.18, tip: -0.06, size: [bw * 0.56, 0.07, 0.04],
      }, 0);
    }
    // Oxblood silk ribbon marker peeking from bottom edge
    emit('box', 'damperFelt', [0.56, 0.08, 0.09], {
      x: cx + bw * 0.16, y: by - bh * 0.48, z: bz + 0.10, tip: 0.12, size: [0.18, bh * 0.34, 0.06],
    }, 0);
  }
}

/**
 * Emit the 3D touring flight case (front door) OR the chosen studio object
 * emerging forward while the touring case recedes gently beneath it.
 */
function emit3d(emit, lay, scale, openProg, trayProg, spinAngle, faceTex, keyTex, emitMini, thumbFor, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const wallT = 0.54;
  const rim = 0.38;
  const cavDepth = 2.3;
  const slideX = (1 - trayProg) * pw * 0.14 + (uiState.swipePx || 0) * scale;

  // =========================================================================
  // A. FRONT DOOR ONLY: Shallow black textured vinyl touring flight case
  // =========================================================================
  if (lay.kind === 'lid') {
    // 1. Soft drop shadow beneath the touring case
    emit('box', 'dark', [0.012, 0.013, 0.016], {
      x: 0.45, y: -0.70, z: -cavDepth - 0.95, size: [pw + (wallT + rim) * 2.5, ph + (wallT + rim) * 2.5, 0.16],
    }, 0);

    // 2. Solid open touring-case lid hinged visibly behind the top edge
    const lidH = Math.min(ph * 0.34, 7.6);
    const lidPitch = -0.34 * openProg;
    const lidY = ph * 0.5 + wallT + lidH * 0.42;
    const lidZ = -cavDepth * 0.55 - 0.6;
    // Black vinyl lid shell + scuffed aluminium lid trim
    emit('box', 'dark', [0.042, 0.045, 0.050], {
      x: 0, y: lidY, z: lidZ - 0.28, roll: lidPitch, size: [pw + wallT * 2, lidH, 0.42],
    }, 0);
    emit('box', 'aluminium', [0.70, 0.72, 0.75], {
      x: 0, y: lidY + lidH * 0.50, z: lidZ - 0.14, roll: lidPitch, size: [pw + (wallT + rim) * 2, 0.32, 0.52],
    }, 0);
    // Oxblood lining inside the lid with slight soft sag ribs
    emit('box', 'damperFelt', [0.22, 0.036, 0.046], {
      x: 0, y: lidY - 0.04, z: lidZ - 0.04, roll: lidPitch, size: [pw - 0.2, lidH - 0.4, 0.18],
    }, 0);
    for (const sx of [-0.28, 0, 0.28]) {
      emit('box', 'damperFelt', [0.16, 0.026, 0.034], {
        x: pw * sx, y: lidY - 0.10, z: lidZ + 0.06, roll: lidPitch, size: [pw * 0.22, lidH * 0.56, 0.08],
      }, 0);
    }
    // Touring carry handle on far lip of open lid
    emit('box', 'dark', [0.05, 0.052, 0.058], {
      x: 0, y: lidY + lidH * 0.58, z: lidZ - 0.10, roll: lidPitch, size: [pw * 0.22, 0.34, 0.36],
    }, 0);
    // Concealed warm work-light bar under the lid illuminating the six recesses!
    emit('box', 'lamp', [1.0, 0.84, 0.56], {
      x: 0, y: ph * 0.5 + wallT * 0.35, z: -0.35, size: [pw * 0.76, 0.16, 0.16],
    }, 1.35 * openProg);

    // 3. Case backplate + rich oxblood felt interior (NO green!)
    emit('box', 'dark', [0.038, 0.040, 0.046], {
      x: 0, y: 0, z: -cavDepth - 0.38, size: [pw + wallT * 2, ph + wallT * 2, 0.36],
    }, 0);
    emit('box', 'damperFelt', [0.24, 0.038, 0.048], {
      x: 0, y: 0, z: -cavDepth, size: [pw - 0.12, ph - 0.12, 0.34],
    }, 0);

    // 4. Black textured vinyl side walls + scuffed aluminium extrusion rails
    const wallZ = (-cavDepth + 0.45) * 0.5;
    const wallD = cavDepth + 0.45;
    for (const s of [-1, 1]) {
      emit('box', 'dark', [0.044, 0.047, 0.052], {
        x: s * (pw * 0.5 + wallT * 0.5), y: 0, z: wallZ, size: [wallT, ph + wallT * 2, wallD],
      }, 0);
      emit('box', 'dark', [0.044, 0.047, 0.052], {
        x: 0, y: s * (ph * 0.5 + wallT * 0.5), z: wallZ, size: [pw + wallT * 2, wallT, wallD],
      }, 0);
      emit('box', 'aluminium', [0.72, 0.74, 0.76], {
        x: s * (pw * 0.5 + wallT + rim * 0.48), y: 0, z: wallZ + 0.06, size: [rim, ph + (wallT + rim) * 2, wallD + 0.12],
      }, 0);
      emit('box', 'aluminium', [0.72, 0.74, 0.76], {
        x: 0, y: s * (ph * 0.5 + wallT + rim * 0.48), z: wallZ + 0.06, size: [pw + (wallT + rim) * 2, rim, wallD + 0.12],
      }, 0);
    }

    // 5. Nickel ball corners, two visible top hinges, and two sprung nickel catches
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      emit('box', 'aluminium', [0.84, 0.86, 0.88], {
        x: a * (pw * 0.5 + wallT + rim * 0.5), y: b * (ph * 0.5 + wallT + rim * 0.5), z: 0.32, size: [1.1, 1.1, 0.62],
      }, 0);
    }
    const catchSpring = (1 - openProg) * 0.35;
    for (const s of [-0.26, 0.26]) {
      // Two visible nickel hinges connecting the lid
      emit('box', 'aluminium', [0.84, 0.86, 0.88], {
        x: pw * s, y: ph * 0.5 + wallT + rim * 0.42, z: 0.22, size: [1.45, 0.52, 0.64],
      }, 0);
      // Two sprung nickel catches at the front lip
      emit('box', 'aluminium', [0.86, 0.88, 0.90], {
        x: pw * s, y: -ph * 0.5 - wallT - rim * 0.55 - openProg * 0.14, z: 0.34,
        roll: 0.28 * openProg - catchSpring, size: [1.55, 0.54, 0.68],
      }, 0);
    }

    // 6. Six fitted oxblood recesses + six distinct, brightly lit 3D silhouettes
    for (const c of lay.cells) {
      const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale;
      const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
      const cw = (c.w - 4) * scale;
      const ch = (c.h - 4) * scale;
      const hover = uiState.hoverId === c.id || uiState.focusId === c.id;
      emit('box', 'damperFelt', hover ? [0.19, 0.030, 0.040] : [0.13, 0.020, 0.028], {
        x: cx, y: cy, z: -1.84, size: [cw - 0.12, ch - 0.12, 0.18],
      }, 0);
      emitSectionSilhouette(emit, c.id, cx, cy, cw, ch, spinAngle, uiState.reelSpin || 0);
    }

    if (faceTex) {
      emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: 0.48, size: [pw, ph, 1] }, 1.0, faceTex);
    }
    return;
  }

  // =========================================================================
  // B. EMERGING STUDIO OBJECTS (touring case recedes softly behind & beneath!)
  // =========================================================================
  // Receding silhouette of the open touring case far behind the active studio object
  emit('box', 'dark', [0.028, 0.030, 0.034], {
    x: 0, y: -0.9, z: -cavDepth - 2.6, size: [pw * 0.94, ph * 0.90, 0.26],
  }, 0);
  emit('box', 'damperFelt', [0.16, 0.025, 0.032], {
    x: 0, y: -0.9, z: -cavDepth - 2.42, size: [pw * 0.90, ph * 0.86, 0.10],
  }, 0);

  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;

  // ---- 1. Rooms (Proof Book) & Songs (Bound Score): archival cream rag book
  if (lay.kind === 'rooms' || lay.kind === 'songs') {
    const coverCol = lay.kind === 'rooms' ? [0.11, 0.10, 0.095] : [0.16, 0.07, 0.065];
    // Cast shadow + dark linen book boards + thick stack of cream pages
    emit('box', 'dark', [0.014, 0.014, 0.016], {
      x: 0.55, y: -0.65, z: -1.65, size: [pw + 1.4, ph + 1.2, 0.16],
    }, 0);
    emit('box', 'dark', coverCol, {
      x: 0, y: 0, z: -1.05, size: [pw + 0.72, ph + 0.54, 0.44],
    }, 0);
    // Visible sliver of the next page peeking on the right edge when more pages exist!
    if (lay.pager && !lay.pager.next.disabled) {
      emit('box', 'ivorySubstitute', [0.90, 0.86, 0.76], {
        x: pw * 0.5 + 0.24, y: -0.05, z: -0.58, size: [0.52, ph - 0.36, 0.36],
      }, 0);
      emit('box', 'ivorySubstitute', [0.94, 0.90, 0.82], {
        x: pw * 0.5 + 0.12, y: -0.02, z: -0.44, size: [0.46, ph - 0.22, 0.26],
      }, 0);
    }
    // Main cream rag-paper spread
    emit('box', 'ivorySubstitute', [0.93, 0.89, 0.81], {
      x: 0, y: 0, z: -0.42, size: [pw - 0.10, ph - 0.10, 0.52],
    }, 0);
    // Dark cloth centre binding spine groove
    emit('box', 'dark', [0.18, 0.16, 0.14], {
      x: 0, y: 0, z: -0.14, size: [0.22, ph - 0.16, 0.08],
    }, 0);

    // Full-bleed proof photographs of the actual rooms (bending slightly on swipe!)
    const bend = clamp((uiState.swipePx || 0) / Math.max(120, lay.w), -0.35, 0.35) * 0.32;
    for (const c of lay.cells) {
      const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale + slideX * 0.65;
      const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
      const cw = (c.w - 6) * scale;
      const photoH = Math.max(0.5, (c.h - 28) * scale);
      const photoY = cy + 10 * scale;
      const photo = thumbFor?.(c.id);

      // Subtle archival photo mount backing
      emit('box', 'dark', [0.12, 0.11, 0.10], {
        x: cx, y: photoY, z: -0.06, turn: bend, size: [cw + 0.10, photoH + 0.10, 0.06],
      }, 0);

      if (photo?.tex) {
        // Real on-demand WebGL2 FBO proof render (`quadFlip`) OR immediate shelf `.webp` (`quad`)
        emit(photo.live ? 'quadFlip' : 'quad', 'print', [1, 1, 1], {
          x: cx, y: photoY, z: 0.02, turn: bend, size: [cw, photoH, 1],
        }, 1.04, photo.tex);
      } else {
        // Warm lit room backdrop while the on-demand FBO thumbnail queues
        const wallCol = WALL_COL[c.wall] || WALL_COL.WOOD;
        emit('box', 'wood', wallCol, {
          x: cx, y: photoY, z: -0.02, turn: bend, size: [cw, photoH, 0.06],
        }, 0);
      }
    }

    // Crisp cream page typography & pencilled room captions
    if (faceTex) {
      emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: 0.08, size: [pw, ph, 1] }, 1.0, faceTex);
    }
    return;
  }

  // ---- 2. Add: Oiled-walnut sample drawer on wooden runners with warm grey felt
  if (lay.kind === 'add') {
    emit('box', 'dark', [0.014, 0.014, 0.016], {
      x: 0.5, y: -0.65, z: -cavDepth - 0.85, size: [pw + 1.8, ph + 1.6, 0.16],
    }, 0);
    // Visible wooden side runners the sample drawer glides on
    for (const s of [-1, 1]) {
      emit('box', 'beech', [0.62, 0.44, 0.25], {
        x: s * (pw * 0.5 + wallT + 0.32), y: 0, z: -1.15, size: [0.36, ph * 0.86, 0.55],
      }, 0);
    }
    // Oiled walnut drawer box + warm grey felt interior
    emit('box', 'walnut', [0.24, 0.125, 0.062], {
      x: 0, y: 0, z: -cavDepth - 0.30, size: [pw + wallT * 2, ph + wallT * 2, 0.34],
    }, 0);
    emit('box', 'damperFelt', [0.34, 0.34, 0.32], {
      x: 0, y: 0, z: -cavDepth, size: [pw - 0.12, ph - 0.12, 0.30],
    }, 0);
    const wallZ = (-cavDepth + 0.40) * 0.5;
    const wallD = cavDepth + 0.40;
    for (const s of [-1, 1]) {
      emit('box', 'walnut', [0.28, 0.145, 0.070], {
        x: s * (pw * 0.5 + wallT * 0.5), y: 0, z: wallZ, size: [wallT, ph + wallT * 2, wallD],
      }, 0);
      emit('box', 'walnut', [0.28, 0.145, 0.070], {
        x: 0, y: s * (ph * 0.5 + wallT * 0.5), z: wallZ, size: [pw + wallT * 2, wallT, wallD],
      }, 0);
    }
    // Satin brass drawer pull on front lip
    emit('box', 'brass', [0.84, 0.64, 0.30], {
      x: 0, y: -ph * 0.5 - wallT - 0.24, z: 0.22, size: [pw * 0.18, 0.30, 0.44],
    }, 0);

    // Big posed instruments standing cleanly ON warm grey felt plinths (ZERO leg clipping!)
    for (const c of lay.cells) {
      const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale + slideX;
      const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
      const cw = (c.w - 6) * scale;
      const ch = (c.h - 6) * scale;
      const hover = uiState.hoverId === c.id || uiState.focusId === c.id;
      const plinthY = cy - ch * 0.28;
      const plinthH = 0.18;
      // Softly recessed warm grey felt bay + low plinth tilted to match the miniature's feet!
      emit('box', 'damperFelt', hover ? [0.40, 0.40, 0.38] : [0.29, 0.29, 0.275], {
        x: cx, y: cy + ch * 0.06, z: -1.96, size: [cw * 0.94, ch * 0.74, 0.12],
      }, 0);
      emit('box', hover ? 'enamel' : 'damperFelt', hover ? [0.16, 0.40, 0.78] : [0.44, 0.43, 0.40], {
        x: cx, y: plinthY, z: -0.78, roll: 0.18, size: [cw * 0.86, plinthH, 1.85],
      }, hover ? 0.16 : 0);
      if (emitMini) {
        // Place y=0 of the miniature squarely ON TOP of the tilted plinth surface (no legs pass through!)
        emitMini(c.id, cx, plinthY + plinthH * 0.5 + 0.04, -0.74, Math.min(cw * 0.74, ch * 0.62), spinAngle + c.x * 0.008, 0.18);
      }
    }

    if (faceTex) {
      emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: 0.46, size: [pw, ph, 1] }, 1.0, faceTex);
    }
    return;
  }

  // ---- 3. Mix (Desk), Film (Editing Table), Walls & air (Acoustic Console)
  emit('box', 'dark', [0.014, 0.015, 0.018], {
    x: 0.45, y: -0.60, z: -1.65, size: [pw + 1.8, ph + 1.4, 0.16],
  }, 0);
  // Champagne anodised aluminium chassis with oiled walnut side cheeks
  const bodyCol = lay.kind === 'film' ? [0.68, 0.66, 0.62] : [0.80, 0.75, 0.66];
  emit('box', 'aluminium', bodyCol, {
    x: 0, y: 0, z: -0.56, size: [pw, ph, 0.92],
  }, 0);
  for (const s of [-1, 1]) {
    emit('box', 'walnut', [0.24, 0.125, 0.060], {
      x: s * (pw * 0.5 + 0.42), y: 0, z: -0.48, size: [0.82, ph + 0.52, 1.18],
    }, 0);
  }
  // Top walnut header rail
  emit('box', 'walnut', [0.22, 0.115, 0.056], {
    x: 0, y: ph * 0.5 - lay.headH * 0.5 * scale, z: -0.10, size: [pw, lay.headH * scale, 0.24],
  }, 0);

  // Film editing table brass sprocket rollers on left & right edges
  if (lay.kind === 'film') {
    for (const s of [-1, 1]) {
      emit('nut', 'brass', [0.84, 0.64, 0.30], {
        x: s * (pw * 0.5 - 0.48), y: -0.2, z: 0.12, size: [0.55, 0.55, 0.38],
      }, 0);
    }
  }

  // Controls on Walls & air console
  if (lay.kind === 'room' && lay.controls.length) {
    for (const it of lay.controls) {
      if (it.type === 'choice' && Choice) {
        Choice.emit3d(emit, it, it.marks, lay.w, lay.h, scale, {
          value: it.value, hoverIndex: uiState.hoverId === it.id ? uiState.hoverChoice : -1,
        });
      } else if (it.type === 'switch' && Switch) {
        Switch.emit3d(emit, it, lay.w, lay.h, scale, {
          on: it.value > 0, pos: it.value > 0 ? 1 : 0, hover: uiState.hoverId === it.id,
        });
      } else if (it.type === 'slide' && Slide) {
        Slide.emit3d(emit, it, lay.w, lay.h, scale, {
          value: it.value, def: it.def, hover: uiState.hoverId === it.id, active: uiState.dragId === it.id,
        });
      }
    }
  }

  // Mixing desk channel strips
  if (lay.kind === 'mix' && lay.strips.length) {
    for (const st of lay.strips) {
      if (Slide) {
        Slide.emit3d(emit, st.slide, lay.w, lay.h, scale, {
          value: st.level, def: 80, hover: uiState.hoverId === st.id, active: uiState.dragId === st.id, sound: false,
        });
      }
      const lx = (st.slide.x + st.slide.w - 8 - lay.w * 0.5) * scale;
      const ly = (lay.h * 0.5 - (st.slide.y + st.slide.h * 0.25)) * scale;
      const lit = !st.mute && st.level > 0;
      emit('led', lit ? 'lamp' : 'dark', lit ? [1.0, 0.52, 0.14] : [0.18, 0.18, 0.19], {
        x: lx, y: ly, z: 0.12, size: [4.5 * scale, 4.5 * scale, 4.5 * scale],
      }, lit ? 0.95 : 0);
    }
  }

  // Crisp screen-printed console face + choice keys overlay
  if (faceTex) {
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: 0.04, size: [pw, ph, 1] }, 1.0, faceTex);
  }
  if (keyTex && lay.hasChoices) {
    const kz = (Choice?.KEY_FRONT_Z || 0.44) + 0.04;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: kz, size: [pw, ph, 1] }, 1.0, keyTex);
  }
}

root.S88HudTray = {
  MIN_TARGET, SECTIONS, SHELVES, ROOM_FOLDERS, WALL_IDS, WALL_MARKS,
  shelfOf, addShelves, roomBoxes, roomFolders, roomControls, mixStrips, filmData, songsData,
  layout, hit, paintFace, paintKeyOverlay, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
