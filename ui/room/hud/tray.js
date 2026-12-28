// 3D studio flight-case menu: walnut & brushed-aluminium case with gleaming
// brass corners, latches, and flush top hinges; quiet dark bottle-green baize
// felt interior; engraved brass nameplates and warm ivory tags (no black bars).
// Six live trays: Add, Rooms, Room, Mix, Film, Songs.
// Defines window.S88HudTray.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MIN_TARGET = 44;

// Six ways to go on the first tray: clean single words, each backed by a real tray.
const SECTIONS = [
  { id: 'add', label: 'Add', command: 'room.menu', args: { open: true, section: 'add' }, ready: true },
  { id: 'rooms', label: 'Rooms', command: 'room.menu', args: { open: true, section: 'rooms' }, ready: true },
  { id: 'room', label: 'Room', command: 'room.menu', args: { open: true, section: 'room' }, ready: true },
  { id: 'mix', label: 'Mix', command: 'room.menu', args: { open: true, section: 'mix' }, ready: true },
  { id: 'film', label: 'Film', command: 'room.menu', args: { open: true, section: 'film' }, ready: true },
  { id: 'songs', label: 'Songs', command: 'room.menu', args: { open: true, section: 'songs' }, ready: true },
];

// The nine Add shelves.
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

// Clear, short studio names for Rooms folders.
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

/** Group all 66 things from `T.THINGS` into the 9 shelves. */
function addShelves(T, C) {
  const things = T?.THINGS || [];
  const by = new Map(SHELVES.map(s => [s.id, []]));
  for (const k of things) {
    const can = !C?.when || C.when('room.add', { kind: k.id });
    by.get(shelfOf(k)).push({
      id: k.id,
      title: k.title,
      about: k.about || '',
      size: k.size || [20, 20, 20],
      playable: Boolean(T?.playable?.(k.id)),
      command: 'room.add',
      args: { kind: k.id },
      available: can,
    });
  }
  return SHELVES.map(s => ({ ...s, items: by.get(s.id) || [] }));
}

/** Normalise room starts and merge inline `things` from `T.START`. */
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
      id: p.id,
      name: p.name || base.name || p.id,
      folder,
      wall: base.room?.walls || 'WOOD',
      things: ranked,
      isPiece: Boolean(p.path),
      command: 'room.use',
      args: { preset: p.id },
    };
  });
}

function roomFolders(T, starts) {
  const all = roomBoxes(T, starts);
  const by = new Map(ROOM_FOLDERS.map(f => [f.id, []]));
  for (const r of all) (by.get(r.folder) || by.get('pieces')).push(r);
  return ROOM_FOLDERS.map(f => ({ ...f, items: by.get(f.id) || [] })).filter(f => f.items.length > 0);
}

/** Build Room tray controls (walls, width, depth, air/mix, lamp light, mic height). */
function roomControls(tableState) {
  const r = tableState?.room || { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 };
  const wallIdx = Math.max(0, WALL_IDS.indexOf(String(r.walls || 'WOOD').toUpperCase()));
  const light = tableState?.light ?? 80;
  const micZ = tableState?.mics?.[0]?.[2] ?? 150;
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
  ];
}

/** Build Mix tray channel strips (Room master + every track standing in the room). */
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

/** Build Film tray items: quick camera actions + every camera standing in the room. */
function filmData(tableState, T) {
  const things = tableState?.things || [];
  const cameras = things.filter(t => t.kind === 'camera').map((c, idx) => {
    const k = T?.kind?.('camera');
    const lensD = k && T?.dial?.(k, 'LENS');
    const lensVal = lensD && T?.value ? T.shown(lensD, T.value(c, 'LENS')) : '35 mm';
    return {
      id: 'cam:' + c.slot,
      slot: c.slot,
      label: (T?.called ? T.called(tableState, c) : 'Camera ' + (idx + 1)),
      lens: lensVal,
      lookCmd: 'room.look',
      adjustCmd: 'room.adjust',
    };
  });
  const screen = things.find(t => t.kind === 'screen');
  const actions = [
    { id: 'add-camera', label: 'Add camera', command: 'room.add', args: { kind: 'camera' } },
    { id: 'whole-room', label: 'Whole room', command: 'room.look', args: { at: 'all' } },
  ];
  if (screen) {
    actions.push({ id: 'clip-tv', label: 'Clip TV', command: 'room.clip', args: { slot: screen.slot } });
  }
  return { actions, cameras };
}

/** Build Songs tray items: current song's parts/sections strip + songs that open a room. */
function songsData(song, T, starts) {
  const rawSections = song?.sections?.length ? song.sections : [{ name: 'Part 1', bars: 4 }];
  const curSection = song?._sectionIndex ?? 0;
  const parts = rawSections.map((sec, i) => ({
    index: i,
    label: (sec.name || ('Part ' + (i + 1))) + ' · ' + (sec.bars || 4) + 'b',
    active: i === curSection,
    command: 'section.select',
    args: { k: i },
  }));
  const allRooms = roomBoxes(T, starts);
  // Prefer dedicated song pieces & band/recital rooms.
  const songRooms = allRooms.filter(r => r.isPiece || r.folder === 'pieces' || r.folder === 'bands' || r.folder === 'first');
  return { parts, rooms: songRooms.length ? songRooms : allRooms };
}

/**
 * Pure screen-space layout for the flight case (lid, Add, Rooms, Room, Mix, Film, Songs).
 * Fits height tightly to contents and keeps every target >= 44 x 44 px with zero overlap.
 */
function layout(state, viewport, T, C, starts, extras = {}) {
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const phone = vw < 700 || vh < 540;
  const landscapePhone = phone && vw >= 640 && vh < 540;
  const pad = landscapePhone ? 8 : (phone ? 10 : 16);
  const gap = landscapePhone ? 6 : 10;
  const w = landscapePhone
    ? Math.min(vw - 24, 760)
    : phone
      ? Math.min(vw - 16, 420)
      : Math.min(vw - 80, 780);
  const maxH = landscapePhone
    ? Math.min(vh - 58, 328)
    : phone
      ? Math.min(Math.floor(vh * 0.74), 560)
      : Math.min(Math.floor(vh * 0.74), 560);

  const headH = 44;
  const backBtn = state.section
    ? { id: 'back', label: 'Back', x: pad, y: 0, w: 76, h: headH }
    : null;
  const closeBtn = { id: 'close', label: 'Close', x: w - pad - 44, y: 0, w: 44, h: headH };
  const section = state.section || '';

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

  // ---- First tray: 6 felt pockets, each holding a real 3D studio object + brass tag
  if (!section) {
    const cols = phone && !landscapePhone ? 2 : 3;
    const rows = Math.ceil(SECTIONS.length / cols);
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const ch = landscapePhone ? 86 : (phone ? 108 : 138);
    const cells = SECTIONS.map((s, i) => ({
      kind: 'section',
      ...s,
      x: pad + (i % cols) * (cw + gap),
      y: headH + pad + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    const h = headH + pad * 2 + rows * ch + (rows - 1) * gap;
    return finish('lid', h, { cells });
  }

  // ---- Add tray
  if (section === 'add') {
    const shelves = addShelves(T, C);
    const activeShelf = state.shelf && shelves.some(s => s.id === state.shelf) ? state.shelf : shelves[0].id;
    const tabCols = landscapePhone ? 9 : (phone ? 3 : 5);
    const tabRows = Math.ceil(shelves.length / tabCols);
    const tw = Math.floor((w - pad * 2 - (tabCols - 1) * 4) / tabCols);
    const th = MIN_TARGET;
    const tabs = shelves.map((s, i) => ({
      id: s.id, label: s.label, count: s.items.length, active: s.id === activeShelf,
      x: pad + (i % tabCols) * (tw + 4),
      y: headH + 6 + Math.floor(i / tabCols) * (th + 4),
      w: tw, h: th,
    }));
    const bodyTop = headH + 6 + tabRows * (th + 4) + gap;
    const list = shelves.find(s => s.id === activeShelf)?.items || [];
    const n = list.length;
    const maxCols = landscapePhone ? 4 : (phone ? 2 : 4);
    const cols = n <= 1 ? 1 : n === 2 ? 2 : Math.min(maxCols, n === 3 && !phone ? 3 : maxCols);
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);
    const needPager = n > cols * (landscapePhone ? 1 : 2);
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const wantRows = Math.min(landscapePhone ? 1 : 2, Math.max(1, Math.ceil(n / cols)));
    const wantCh = wantRows === 1
      ? Math.min(landscapePhone ? 130 : 210, availBodyH)
      : Math.min(138, Math.floor((availBodyH - gap) / 2));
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

  // ---- Rooms tray
  if (section === 'rooms') {
    const folders = roomFolders(T, starts);
    const activeFolder = state.folder && folders.some(f => f.id === state.folder)
      ? state.folder : (folders[0]?.id || 'first');
    const tabCols = landscapePhone ? Math.min(folders.length, 9) : (phone ? 3 : 5);
    const tabRows = Math.ceil(folders.length / tabCols);
    const tw = Math.floor((w - pad * 2 - (tabCols - 1) * 4) / tabCols);
    const th = MIN_TARGET;
    const tabs = folders.map((f, i) => ({
      id: f.id, label: f.label, count: f.items.length, active: f.id === activeFolder,
      x: pad + (i % tabCols) * (tw + 4),
      y: headH + 6 + Math.floor(i / tabCols) * (th + 4),
      w: tw, h: th,
    }));
    const bodyTop = headH + 6 + tabRows * (th + 4) + gap;
    const list = folders.find(f => f.id === activeFolder)?.items || [];
    const cols = phone && !landscapePhone ? 2 : 3;
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);
    const needPager = list.length > cols * (landscapePhone ? 1 : 2);
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const wantRows = Math.min(landscapePhone ? 1 : 2, Math.max(1, Math.ceil(list.length / cols)));
    const wantCh = wantRows === 1
      ? Math.min(landscapePhone ? 124 : 176, availBodyH)
      : Math.min(132, Math.floor((availBodyH - gap) / 2));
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

  // ---- Room tray (brushed-aluminium studio plate inside the case)
  if (section === 'room') {
    const Choice = root.S88HudChoice;
    const ctrls = roomControls(extras.tableState);
    const bodyTop = headH + pad;
    const innerW = w - pad * 2;
    const wallsCtrl = ctrls[0];
    const wallsH = Choice ? Choice.heightFor(wallsCtrl.marks, innerW) : 64;
    const placed = [{ ...wallsCtrl, x: pad, y: bodyTop, w: innerW, h: wallsH }];

    const slides = ctrls.slice(1);
    const cols = phone && !landscapePhone ? 1 : 2;
    const colW = Math.floor((innerW - (cols - 1) * gap) / cols);
    const slideTop = bodyTop + wallsH + gap;
    const slideH = 48;
    const availH = Math.max(slideH, maxH - slideTop - pad);
    const rowsPerPage = Math.max(1, Math.floor((availH + gap) / (slideH + gap)));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(slides.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const pageStep = pageCount > 1 ? Math.max(1, cols * Math.max(1, rowsPerPage - 1)) : slides.length;
    const slice = slides.slice(page * pageStep, (page + 1) * pageStep);
    slice.forEach((it, i) => {
      placed.push({
        ...it,
        x: pad + (i % cols) * (colW + gap),
        y: slideTop + Math.floor(i / cols) * (slideH + gap),
        w: colW, h: slideH,
      });
    });
    const usedRows = Math.max(1, Math.ceil(slice.length / cols));
    const h = slideTop + usedRows * slideH + (usedRows - 1) * gap + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('room', h, { controls: placed, pager, hasChoices: true });
  }

  // ---- Mix tray (brushed-aluminium studio desk strips inside the case)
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

  // ---- Film tray: cameras in the room, Add camera, Whole room, Clip TV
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
    const camH = cams.length ? cams.length * rowH + (cams.length - 1) * gap : 48;
    const h = listTop + camH + pad;
    return finish('film', h, { actions, cameras: cams });
  }

  // ---- Songs tray: song parts strip to jump in + songs that have a room
  if (section === 'songs') {
    const sd = songsData(extras.song, T, starts);
    const innerW = w - pad * 2;
    const bodyTop = headH + pad;
    // Song parts strip across the top (up to 6 visible parts, >= 44 px each)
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
      ? Math.min(130, availBodyH)
      : Math.min(110, Math.floor((availBodyH - gap) / 2));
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

/** Hit-test local tray coordinates (u, v). */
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

/** Paint a brushed-brass engraved nameplate strip with dark ink (> 9:1 contrast). */
function paintBrassTag(ctx, x, y, w, h, text, pal, focused = false) {
  const L = root.S88HudLabel;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, focused ? '#e8d094' : '#e0c588');
  g.addColorStop(1, focused ? '#d0b068' : '#c6a45e');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(20,22,26,0.34)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  // Two tiny rivet dots flanking the brass plate
  ctx.fillStyle = 'rgba(20,22,26,0.45)';
  ctx.fillRect(x + 4, y + h * 0.5 - 1, 2, 2);
  ctx.fillRect(x + w - 6, y + h * 0.5 - 1, 2, 2);
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 12px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  L.fitText(ctx, text, x + w * 0.5, y + h * 0.52, w - 18);
}

/** Paint crisp 2D labels for the flight case in 1:1 logical pixels (no black bars!). */
function paintFace(ctx, w, h, pal, lay, uiState = {}) {
  const L = root.S88HudLabel;
  ctx.clearRect(0, 0, w, h);

  // Engraved brass header nameplate (NO black bar!)
  const titles = { add: 'Add to room', rooms: 'Rooms', room: 'Room', mix: 'Mix', film: 'Film', songs: 'Songs', lid: 'Room' };
  const titleW = Math.min(200, w - 170);
  paintBrassTag(ctx, (w - titleW) * 0.5, 8, titleW, 28, titles[lay.kind] || 'Room', pal, false);

  // Warm ivory Back & Close tags
  if (lay.backBtn) {
    const b = lay.backBtn;
    ctx.fillStyle = pal.ivoryTag;
    ctx.fillRect(b.x, b.y + 7, b.w, b.h - 14);
    ctx.strokeStyle = 'rgba(20,22,26,0.28)';
    ctx.strokeRect(b.x + 0.5, b.y + 7.5, b.w - 1, b.h - 15);
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, '← Back', b.x + b.w * 0.5, b.h * 0.5, b.w - 8);
  }
  const cb = lay.closeBtn;
  ctx.fillStyle = pal.ivoryTag;
  ctx.fillRect(cb.x, cb.y + 7, cb.w, cb.h - 14);
  ctx.strokeStyle = 'rgba(20,22,26,0.28)';
  ctx.strokeRect(cb.x + 0.5, cb.y + 7.5, cb.w - 1, cb.h - 15);
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 17px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('×', cb.x + cb.w * 0.5, cb.h * 0.5);

  // Shelf / Folder tabs: compact warm ivory enamel tags (pressed bakelite when active)
  for (const t of lay.tabs) {
    const tx = t.x, ty = t.y + 5, tw = t.w, th = t.h - 10;
    ctx.fillStyle = t.active ? '#20242a' : pal.ivoryTag;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = t.active ? '#d7ba7a' : 'rgba(20,22,26,0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    if (t.active) {
      ctx.fillStyle = '#5a94eb';
      ctx.fillRect(tx, ty + th - 3, tw, 3);
    }
    ctx.fillStyle = t.active ? pal.ink : pal.plateInk;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, t.label, tx + tw * 0.5, ty + th * 0.5, tw - 8);
  }

  // Lid, Add, Rooms, or Songs cubby brass nameplates (NO black strips, NO subtitles!)
  for (const c of lay.cells) {
    const focused = uiState.focusId === c.id;
    const tagH = 24;
    const ty = c.y + c.h - tagH - 2;
    const text = c.kind === 'section' ? c.label : c.kind === 'thing' ? c.title : c.name;
    paintBrassTag(ctx, c.x + 6, ty, c.w - 12, tagH, text, pal, focused);
  }

  // Room, Mix, and Film sit on brushed satin-aluminium studio plates (matching Adjust plate!)
  if (lay.kind === 'room' || lay.kind === 'mix' || lay.kind === 'film') {
    const topY = lay.headH + 4;
    const g = ctx.createLinearGradient(0, topY, 0, h - 6);
    g.addColorStop(0, '#e4dfd6');
    g.addColorStop(1, '#cfc9be');
    ctx.fillStyle = g;
    ctx.fillRect(8, topY, w - 16, h - topY - 6);
    ctx.strokeStyle = 'rgba(20,22,26,0.20)';
    ctx.lineWidth = 1;
    ctx.strokeRect(8.5, topY + 0.5, w - 17, h - topY - 7);
  }

  const Slide = root.S88HudSlide;
  const Choice = root.S88HudChoice;
  for (const it of lay.controls || []) {
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, pal, { name: it.name, shown: it.shown, active: uiState.dragId === it.id });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, pal, { name: it.name });
    }
  }

  for (const st of lay.strips || []) {
    if (Slide) {
      Slide.paintLabel(ctx, st.slide, pal, { name: st.label, shown: st.shown, active: uiState.dragId === st.id });
    }
    for (const [btn, onCol] of [[st.muteBtn, '#b84b06'], [st.soloBtn, '#174ba6']]) {
      if (!btn) continue;
      ctx.fillStyle = btn.on ? onCol : pal.ivoryTag;
      ctx.fillRect(btn.x, btn.y + 4, btn.w, btn.h - 8);
      ctx.strokeStyle = 'rgba(20,22,26,0.28)';
      ctx.strokeRect(btn.x + 0.5, btn.y + 4.5, btn.w - 1, btn.h - 9);
      ctx.fillStyle = btn.on ? pal.ink : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5);
    }
  }

  // Film tray buttons & camera strips
  for (const a of lay.actions || []) {
    ctx.fillStyle = pal.ivoryTag;
    ctx.fillRect(a.x, a.y + 4, a.w, a.h - 8);
    ctx.strokeStyle = 'rgba(20,22,26,0.28)';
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
    ctx.strokeStyle = 'rgba(20,22,26,0.16)';
    ctx.beginPath(); ctx.moveTo(c.x, c.y + c.h); ctx.lineTo(c.x + c.w, c.y + c.h); ctx.stroke();
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 13px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, `${c.label}  ·  ${c.lens}`, c.x + 8, c.y + c.h * 0.5, Math.max(40, c.w - 170));
    for (const b of [c.lookBtn, c.adjustBtn]) {
      ctx.fillStyle = b === c.adjustBtn ? '#174ba6' : pal.ivoryTag;
      ctx.fillRect(b.x, b.y + 4, b.w, b.h - 8);
      ctx.strokeStyle = 'rgba(20,22,26,0.26)';
      ctx.strokeRect(b.x + 0.5, b.y + 4.5, b.w - 1, b.h - 9);
      ctx.fillStyle = b === c.adjustBtn ? pal.ink : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
  }

  // Songs tray: current song's parts jump strip
  for (const p of lay.parts || []) {
    const px = p.x, py = p.y + 4, pw = p.w, ph = p.h - 8;
    ctx.fillStyle = p.active ? '#20242a' : pal.ivoryTag;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = p.active ? '#ff9633' : 'rgba(20,22,26,0.28)';
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    if (p.active) { ctx.fillStyle = '#ff9633'; ctx.fillRect(px, py + ph - 3, pw, 3); }
    ctx.fillStyle = p.active ? pal.ink : pal.plateInk;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, p.label, px + pw * 0.5, py + ph * 0.5, pw - 8);
  }

  if (lay.pager) {
    const { prev, next, page, pageCount } = lay.pager;
    for (const b of [prev, next]) {
      ctx.fillStyle = b.disabled ? 'rgba(230,225,214,0.28)' : pal.ivoryTag;
      ctx.fillRect(b.x, b.y + 5, b.w, b.h - 10);
      ctx.fillStyle = b.disabled ? 'rgba(246,242,232,0.4)' : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
    paintBrassTag(ctx, w * 0.5 - 38, prev.y + 8, 76, 28, `${page + 1} / ${pageCount}`, pal, false);
  }
}

function paintKeyOverlay(ctx, _w, _h, pal, lay) {
  const Choice = root.S88HudChoice;
  if (!Choice) return;
  for (const it of lay.controls || []) {
    if (it.type === 'choice') Choice.paintKeyCaps(ctx, it, it.marks, pal, { value: it.value });
  }
}

/** Emit a small 3D emblem inside one of the six first-tray felt pockets. */
function emitSectionEmblem(emit, emitMini, id, cx, cy, cw, ch, spinAngle) {
  const sz = Math.min(cw * 0.56, ch * 0.48);
  const by = cy + ch * 0.08;
  const bz = -1.15;

  if (id === 'add') {
    // Miniature piano + snare drum on felt
    if (emitMini) {
      emitMini('piano', cx - cw * 0.16, by - sz * 0.25, bz, sz * 0.85, 0.55 + spinAngle * 0.35);
      emitMini('snare', cx + cw * 0.20, by - sz * 0.25, bz + 0.15, sz * 0.62, -0.4 + spinAngle * 0.35);
    } else {
      emit('box', 'walnut', [0.16, 0.09, 0.05], { x: cx - cw * 0.14, y: by, z: bz, size: [sz * 0.7, sz * 0.45, sz * 0.5] }, 0);
      emit('nut', 'brass', [0.88, 0.65, 0.28], { x: cx + cw * 0.18, y: by, z: bz, size: [sz * 0.32, sz * 0.32, sz * 0.25] }, 0);
    }
  } else if (id === 'rooms') {
    // Tiny lit oak-walled room box
    const rw = cw * 0.56, rh = ch * 0.44;
    emit('box', 'wood', WALL_COL.WOOD, { x: cx, y: by, z: bz - 0.5, size: [rw, rh, 0.10] }, 0);
    emit('box', 'walnut', [0.28, 0.17, 0.09], { x: cx, y: by - rh * 0.46, z: bz, size: [rw, 0.10, 1.0] }, 0);
    for (const s of [-1, 1]) emit('box', 'wood', WALL_COL.WOOD, { x: cx + s * rw * 0.48, y: by, z: bz, size: [0.10, rh, 0.95] }, 0);
    emit('led', 'lamp', [1.0, 0.82, 0.46], { x: cx, y: by + rh * 0.42, z: bz, size: [0.26, 0.12, 0.26] }, 1.2);
    if (emitMini) emitMini('piano', cx, by - rh * 0.36, bz, Math.min(rw, rh) * 0.55, 0.45);
  } else if (id === 'room') {
    // Studio lamp + oak & stone wall samples
    emit('box', 'wood', WALL_COL.WOOD, { x: cx - cw * 0.18, y: by - 0.1, z: bz - 0.1, size: [sz * 0.52, sz * 0.66, 0.22] }, 0);
    emit('box', 'enamel', WALL_COL.STONE, { x: cx + cw * 0.16, y: by - 0.1, z: bz - 0.1, size: [sz * 0.46, sz * 0.66, 0.22] }, 0);
    emit('box', 'brass', [0.88, 0.65, 0.28], { x: cx, y: by + sz * 0.28, z: bz + 0.15, size: [0.16, sz * 0.35, 0.16] }, 0);
    emit('led', 'lamp', [1.0, 0.80, 0.44], { x: cx, y: by + sz * 0.14, z: bz + 0.22, size: [0.42, 0.24, 0.42] }, 1.25);
  } else if (id === 'mix') {
    // Three small vertical studio faders with blue stripes
    const levels = [-0.20, 0.22, -0.04];
    for (let i = 0; i < 3; ++i) {
      const fx = cx + (i - 1) * (cw * 0.18);
      const fh = ch * 0.44;
      emit('box', 'dark', [0.02, 0.022, 0.026], { x: fx, y: by, z: bz, size: [0.18, fh, 0.14] }, 0);
      const capY = by + levels[i] * fh;
      emit('box', 'aluminium', [0.78, 0.80, 0.82], { x: fx, y: capY, z: bz + 0.22, size: [0.58, 0.38, 0.36] }, 0);
      emit('box', 'enamel', [0.10, 0.34, 0.78], { x: fx, y: capY, z: bz + 0.42, size: [0.52, 0.10, 0.08] }, 0.15);
    }
  } else if (id === 'film') {
    // Miniature camera on felt
    if (emitMini) {
      emitMini('camera', cx, by - sz * 0.28, bz, sz * 0.92, 0.45 + spinAngle * 0.35);
    } else {
      emit('box', 'dark', [0.06, 0.07, 0.08], { x: cx - 0.15, y: by, z: bz, size: [sz * 0.72, sz * 0.48, sz * 0.48] }, 0);
      emit('nut', 'brass', [0.88, 0.65, 0.28], { x: cx + sz * 0.36, y: by, z: bz + 0.1, tip: Math.PI * 0.5, size: [sz * 0.26, sz * 0.26, sz * 0.32] }, 0);
    }
  } else if (id === 'songs') {
    // Brass tape reel + cream score card
    emit('box', 'enamel', [0.92, 0.88, 0.78], { x: cx + cw * 0.12, y: by, z: bz - 0.12, size: [sz * 0.58, sz * 0.72, 0.12] }, 0);
    emit('nut', 'brass', [0.88, 0.65, 0.28], { x: cx - cw * 0.14, y: by, z: bz + 0.10, size: [sz * 0.44, sz * 0.44, 0.24] }, 0);
    emit('led', 'dark', [0.08, 0.09, 0.10], { x: cx - cw * 0.14, y: by, z: bz + 0.24, size: [sz * 0.16, sz * 0.16, 0.16] }, 0);
  }
}

/** Emit the lit 3D studio flight case (clean flush hinges, dark bottle-green felt, brass tags, no black bars). */
function emit3d(emit, lay, scale, openProg, trayProg, spinAngle, faceTex, keyTex, emitMini, thumbFor, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const wallT = 0.55;
  const rim = 0.40;
  const cavDepth = 2.4;

  // 1. Soft drop shadow behind the flight case
  emit('box', 'dark', [0.014, 0.015, 0.018], {
    x: 0.45, y: -0.65, z: -cavDepth - 0.95, size: [pw + (wallT + rim) * 2.4, ph + (wallT + rim) * 2.4, 0.16],
  }, 0);

  // 2. Outer dark walnut backplate (clear of felt -> zero Z-fighting)
  emit('box', 'walnut', [0.16, 0.085, 0.044], {
    x: 0, y: 0, z: -cavDepth - 0.38, size: [pw + wallT * 2, ph + wallT * 2, 0.36],
  }, 0);

  // 3. Quiet, dark desaturated studio bottle-green baize felt bed
  emit('box', 'damperFelt', [0.028, 0.072, 0.052], {
    x: 0, y: 0, z: -cavDepth, size: [pw - 0.16, ph - 0.16, 0.34],
  }, 0);

  // 4. Four thick oiled-walnut side walls forming a true recessed case you look INTO
  const wallZ = (-cavDepth + 0.45) * 0.5;
  const wallD = cavDepth + 0.45;
  for (const s of [-1, 1]) {
    emit('box', 'walnut', [0.29, 0.15, 0.072], {
      x: s * (pw * 0.5 + wallT * 0.5), y: 0, z: wallZ, size: [wallT, ph + wallT * 2, wallD],
    }, 0);
    emit('box', 'walnut', [0.29, 0.15, 0.072], {
      x: 0, y: s * (ph * 0.5 + wallT * 0.5), z: wallZ, size: [pw + wallT * 2, wallT, wallD],
    }, 0);
  }

  // 5. Brushed satin aluminium outer extrusion rails
  for (const s of [-1, 1]) {
    emit('box', 'aluminium', [0.74, 0.76, 0.78], {
      x: s * (pw * 0.5 + wallT + rim * 0.48), y: 0, z: wallZ + 0.06, size: [rim, ph + (wallT + rim) * 2, wallD + 0.12],
    }, 0);
    emit('box', 'aluminium', [0.74, 0.76, 0.78], {
      x: 0, y: s * (ph * 0.5 + wallT + rim * 0.48), z: wallZ + 0.06, size: [pw + (wallT + rim) * 2, rim, wallD + 0.12],
    }, 0);
  }

  // 6. Gleaming brass corner protectors, bottom butterfly latches, and flush top hinges (NO loose floating lid bars!)
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    emit('box', 'brass', [0.88, 0.65, 0.28], {
      x: a * (pw * 0.5 + wallT + rim * 0.5), y: b * (ph * 0.5 + wallT + rim * 0.5), z: 0.32, size: [1.1, 1.1, 0.62],
    }, 0);
  }
  for (const s of [-0.26, 0.26]) {
    emit('box', 'brass', [0.88, 0.65, 0.28], {
      x: pw * s, y: -ph * 0.5 - wallT - rim * 0.55, z: 0.28, size: [1.55, 0.48, 0.66],
    }, 0);
    emit('box', 'brass', [0.88, 0.65, 0.28], {
      x: pw * s, y: ph * 0.5 + wallT + rim * 0.42, z: 0.16, size: [1.35, 0.36, 0.54],
    }, 0);
  }

  // 7. Inner tray contents
  const slideX = (1 - trayProg) * pw * 0.14 + (uiState.swipePx || 0) * scale;
  const Slide = root.S88HudSlide;
  const Choice = root.S88HudChoice;

  for (const c of lay.cells) {
    const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale + slideX;
    const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
    const cw = (c.w - 4) * scale;
    const ch = (c.h - 4) * scale;
    const hover = uiState.hoverId === c.id || uiState.focusId === c.id;

    if (c.kind === 'section') {
      // Quiet recessed baize pocket framed by thin walnut dividers + real 3D emblem on felt
      emit('box', 'walnut', [0.22, 0.115, 0.056], { x: cx, y: cy, z: -2.02, size: [cw + 0.14, ch + 0.14, 0.22] }, 0);
      emit('box', 'damperFelt', hover ? [0.052, 0.125, 0.090] : [0.022, 0.058, 0.042], {
        x: cx, y: cy, z: -1.86, size: [cw - 0.10, ch - 0.10, 0.18],
      }, 0);
      emitSectionEmblem(emit, emitMini, c.id, cx, cy, cw, ch, spinAngle);
    } else if (c.kind === 'thing') {
      // Warm recessed walnut niche + light birch display shelf + large spinning 3D model
      const shelfY = cy - ch * 0.22;
      emit('box', 'walnut', hover ? [0.20, 0.13, 0.08] : [0.11, 0.075, 0.050], {
        x: cx, y: cy + ch * 0.08, z: -1.92, size: [cw * 0.94, ch * 0.72, 0.14],
      }, 0);
      emit('box', hover ? 'enamel' : 'beech', hover ? [0.16, 0.40, 0.80] : [0.78, 0.68, 0.52], {
        x: cx, y: shelfY, z: -0.68, size: [cw * 0.90, 0.20, 1.80],
      }, hover ? 0.15 : 0);
      if (emitMini) {
        emitMini(c.id, cx, shelfY + 0.16, -0.55, Math.min(cw * 0.74, ch * 0.62), spinAngle + c.x * 0.008);
      }
    } else if (c.kind === 'room') {
      const wallCol = WALL_COL[c.wall] || WALL_COL.WOOD;
      const boxD = 1.65;
      const boxW = cw * 0.92;
      const boxH = ch * 0.70;
      const boxY = cy + ch * 0.11;
      const floorY = boxY - boxH * 0.46;

      emit('box', 'wood', wallCol, { x: cx, y: boxY, z: -1.92, size: [boxW, boxH, 0.12] }, 0);
      emit('box', 'walnut', [0.26, 0.16, 0.09], { x: cx, y: floorY, z: -1.10, size: [boxW, 0.14, boxD] }, 0);
      for (const s of [-1, 1]) {
        emit('box', 'wood', wallCol, { x: cx + s * boxW * 0.49, y: boxY, z: -1.15, size: [0.14, boxH, boxD * 0.92] }, 0);
      }
      emit('led', 'lamp', [1.0, 0.80, 0.46], { x: cx, y: boxY + boxH * 0.43, z: -1.15, size: [0.28, 0.14, 0.28] }, hover ? 1.5 : 1.0);

      const photo = thumbFor?.(c.id);
      if ((lay.phone || !c.things.length) && photo?.tex) {
        emit('quad', 'print', [1, 1, 1], { x: cx, y: boxY + 0.04, z: -1.78, size: [boxW * 0.94, boxH * 0.88, 1] }, 1.06, photo.tex);
      } else if (emitMini && c.things.length) {
        let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        for (const t of c.things) {
          minX = Math.min(minX, t.x || 0); maxX = Math.max(maxX, t.x || 0);
          minY = Math.min(minY, t.y || 0); maxY = Math.max(maxY, t.y || 0);
        }
        const spanX = Math.max(120, maxX - minX + 70);
        const spanY = Math.max(120, maxY - minY + 70);
        const midX = (minX + maxX) * 0.5;
        const midY = (minY + maxY) * 0.5;
        const n = c.things.length;
        for (let i = 0; i < n; ++i) {
          const th = c.things[i];
          const nx = clamp(((th.x || 0) - midX) / spanX, -0.36, 0.36);
          const nz = clamp(((th.y || 0) - midY) / spanY, -0.34, 0.34);
          const tx = cx + nx * boxW * 0.82;
          const tz = -1.12 + nz * boxD * 0.65;
          const sz = Math.min(boxW * (n <= 2 ? 0.52 : 0.36), boxH * 0.64);
          emitMini(th.kind, tx, floorY + 0.10, tz, sz, ((th.turn || 0) * Math.PI / 180) + 0.35);
        }
      } else if (photo?.tex) {
        emit('quad', 'print', [1, 1, 1], { x: cx, y: boxY + 0.04, z: -1.78, size: [boxW * 0.94, boxH * 0.88, 1] }, 1.06, photo.tex);
      }
    }
  }

  // Room, Mix, and Film sit on a brushed satin-aluminium studio panel inside the walnut case
  if (lay.kind === 'room' || lay.kind === 'mix' || lay.kind === 'film') {
    emit('box', 'aluminium', [0.74, 0.72, 0.67], {
      x: 0, y: -lay.headH * 0.46 * scale, z: -0.26, size: [pw - 0.5, ph - lay.headH * scale - 0.5, 0.42],
    }, 0);
  }
  if (lay.kind === 'room' && lay.controls.length) {
    for (const it of lay.controls) {
      if (it.type === 'choice' && Choice) {
        Choice.emit3d(emit, it, it.marks, lay.w, lay.h, scale, {
          value: it.value, hoverIndex: uiState.hoverId === it.id ? uiState.hoverChoice : -1,
        });
      } else if (it.type === 'slide' && Slide) {
        Slide.emit3d(emit, it, lay.w, lay.h, scale, {
          value: it.value, def: it.def, hover: uiState.hoverId === it.id, active: uiState.dragId === it.id,
        });
      }
    }
  }
  if (lay.kind === 'mix' && lay.strips.length) {
    for (const st of lay.strips) {
      // Keep Mix faders cobalt blue (draggable = blue!) and show a small warm orange jewel lamp when unmuted!
      if (Slide) {
        Slide.emit3d(emit, st.slide, lay.w, lay.h, scale, {
          value: st.level, def: 80, hover: uiState.hoverId === st.id, active: uiState.dragId === st.id, sound: false,
        });
      }
      const lx = (st.slide.x + st.slide.w - 8 - lay.w * 0.5) * scale;
      const ly = (lay.h * 0.5 - (st.slide.y + st.slide.h * 0.27)) * scale;
      const lit = !st.mute && st.level > 0;
      emit('led', lit ? 'lamp' : 'dark', lit ? [1.0, 0.52, 0.14] : [0.16, 0.16, 0.17], {
        x: lx, y: ly, z: 0.12, size: [4.5 * scale, 4.5 * scale, 4.5 * scale],
      }, lit ? 0.95 : 0);
    }
  }

  // 8. Crisp 1:1 typography overlay on the front plane
  if (faceTex) {
    const fz = (lay.kind === 'room' || lay.kind === 'mix' || lay.kind === 'film') ? 0.04 : 0.46;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: fz, size: [pw, ph, 1] }, 1.0, faceTex);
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
