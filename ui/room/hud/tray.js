// 3D studio flight-case menu: walnut & brushed-aluminium box with gleaming
// brass corners/latches, hinged lid behind, recessed green felt cavity (zero
// Z-fighting), warm studio lighting, and finger-swipeable trays:
//   Lid -> Add (66 real turning things), Rooms (grouped by folder, real rooms),
//          Room (walls, size, air, light, mics), Mix (small desk), Film, Songs.
// Defines window.S88HudTray.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MIN_TARGET = 44;

// Six ways to go inside the flight-case lid, wired to S88C commands.
const SECTIONS = [
  { id: 'add', label: 'Add', sub: '66 things', command: 'room.menu', args: { open: true, section: 'add' }, ready: true },
  { id: 'rooms', label: 'Rooms', sub: 'Ready rooms', command: 'room.menu', args: { open: true, section: 'rooms' }, ready: true },
  { id: 'room', label: 'Room', sub: 'Walls, air, mics', command: 'room.menu', args: { open: true, section: 'room' }, ready: true },
  { id: 'mix', label: 'Mix', sub: 'Levels & mute', command: 'room.menu', args: { open: true, section: 'mix' }, ready: true },
  { id: 'film', label: 'Film', sub: 'Command', command: 'room.look', args: { at: 'all' }, ready: false },
  { id: 'songs', label: 'Songs', sub: 'Command', command: 'room.use', args: { preset: 'first' }, ready: false },
];

// The nine Add shelves, matching the studio taxonomy.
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

// Room folders matching ui/os/core/tabletop.js START folders.
const ROOM_FOLDERS = [
  { id: 'first', label: 'First' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'bands', label: 'Bands' },
  { id: 'clockwork', label: 'Clockwork' },
  { id: 'tape', label: 'Tape' },
  { id: 'film', label: 'Film' },
  { id: 'disasters', label: 'Disasters' },
  { id: 'how', label: 'How' },
  { id: 'pieces', label: 'Pieces' },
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
  FELT: [0.10, 0.25, 0.20],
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

/** Normalise room starts and merge inline `things` from `T.START` so every room knows its real contents. */
function roomBoxes(T, starts) {
  const byId = new Map((T?.START || []).map(p => [p.id, p]));
  const raw = starts?.length ? starts : (T?.START || []);
  return raw.map(p => {
    const base = byId.get(p.id) || p;
    const things = (base.things || []).filter(t => !T?.plain?.(t.kind));
    // Pick 3 to 6 largest real things for the 3D diorama box.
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
      hasPhoto: true,
      command: 'room.use',
      args: { preset: p.id },
    };
  });
}

/** Group rooms by folder so Rooms never dumps 19 undifferentiated pages. */
function roomFolders(T, starts) {
  const all = roomBoxes(T, starts);
  const by = new Map(ROOM_FOLDERS.map(f => [f.id, []]));
  for (const r of all) {
    (by.get(r.folder) || by.get('pieces')).push(r);
  }
  return ROOM_FOLDERS
    .map(f => ({ ...f, items: by.get(f.id) || [] }))
    .filter(f => f.items.length > 0);
}

/** Build Room tray controls (walls, width, depth, air/mix, light, mic height). */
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
  // Include the Room's own host track if no player tracks were listed yet.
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

/**
 * Pure screen-space layout for the flight case (lid, Add, Rooms, Room, Mix).
 * Fits height tightly to contents (no wasted empty felt below) and keeps every
 * interactive target >= 44 x 44 px with zero overlap on desk and phone.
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
      tabs: [], cells: [], controls: [], strips: [], pager: null, hasChoices: false,
      ...data,
    };
  };

  // ---- Lid: 6 top-level ways to go (tight height to match 2 or 3 rows)
  if (!section) {
    const cols = phone && !landscapePhone ? 2 : 3;
    const rows = Math.ceil(SECTIONS.length / cols);
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const ch = landscapePhone ? 74 : (phone ? 84 : 104);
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

  // ---- Add tray: 9 shelf tabs + dynamic-sized spinning 3D cubbies (no empty felt below!)
  if (section === 'add') {
    const shelves = addShelves(T, C);
    const activeShelf = state.shelf && shelves.some(s => s.id === state.shelf) ? state.shelf : shelves[0].id;
    const tabCols = landscapePhone ? 9 : (phone ? 3 : 5);
    const tabRows = Math.ceil(shelves.length / tabCols);
    const tw = Math.floor((w - pad * 2 - (tabCols - 1) * 4) / tabCols);
    const th = MIN_TARGET;
    const tabs = shelves.map((s, i) => ({
      id: s.id,
      label: s.label,
      count: s.items.length,
      active: s.id === activeShelf,
      x: pad + (i % tabCols) * (tw + 4),
      y: headH + 6 + Math.floor(i / tabCols) * (th + 4),
      w: tw,
      h: th,
    }));
    const bodyTop = headH + 6 + tabRows * (th + 4) + gap;
    const list = shelves.find(s => s.id === activeShelf)?.items || [];
    const n = list.length;

    // Show things large when there are few (e.g. Pianos = 2 -> 2 generous cubbies!).
    const maxCols = landscapePhone ? 4 : (phone ? 2 : 4);
    const cols = n <= 1 ? 1 : n === 2 ? 2 : Math.min(maxCols, n === 3 && !phone ? 3 : maxCols);
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);
    const needPager = n > cols * (landscapePhone ? 1 : 2);
    const pagerH = needPager ? MIN_TARGET + gap : 0;
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - pagerH);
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
      kind: 'thing',
      ...it,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    const usedBodyH = actualRows * ch + (actualRows - 1) * gap;
    const h = bodyTop + usedBodyH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('add', h, { shelf: activeShelf, tabs, cells, pager, swipeable: pageCount > 1 });
  }

  // ---- Rooms tray: grouped by folder tabs + real room diorama boxes + finger swipe
  if (section === 'rooms') {
    const folders = roomFolders(T, starts);
    const activeFolder = state.folder && folders.some(f => f.id === state.folder)
      ? state.folder
      : (folders[0]?.id || 'first');
    const tabCols = landscapePhone ? Math.min(folders.length, 9) : (phone ? 3 : 5);
    const tabRows = Math.ceil(folders.length / tabCols);
    const tw = Math.floor((w - pad * 2 - (tabCols - 1) * 4) / tabCols);
    const th = MIN_TARGET;
    const tabs = folders.map((f, i) => ({
      id: f.id,
      label: f.label,
      count: f.items.length,
      active: f.id === activeFolder,
      x: pad + (i % tabCols) * (tw + 4),
      y: headH + 6 + Math.floor(i / tabCols) * (th + 4),
      w: tw,
      h: th,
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
      kind: 'room',
      ...r,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    const usedBodyH = actualRows * ch + (actualRows - 1) * gap;
    const h = bodyTop + usedBodyH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('rooms', h, { folder: activeFolder, tabs, cells, pager, swipeable: pageCount > 1 });
  }

  // ---- Room tray: walls, size, air, lamp light, microphones
  if (section === 'room') {
    const Choice = root.S88HudChoice;
    const ctrls = roomControls(extras.tableState);
    const bodyTop = headH + pad;
    const innerW = w - pad * 2;
    const wallsCtrl = ctrls[0];
    const wallsH = Choice ? Choice.heightFor(wallsCtrl.marks.length, innerW) : 64;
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
    const slice = pageCount > 1
      ? slides.slice(page * Math.max(1, cols * Math.max(1, rowsPerPage - 1)), (page + 1) * Math.max(1, cols * Math.max(1, rowsPerPage - 1)))
      : slides;
    slice.forEach((it, i) => {
      placed.push({
        ...it,
        x: pad + (i % cols) * (colW + gap),
        y: slideTop + Math.floor(i / cols) * (slideH + gap),
        w: colW,
        h: slideH,
      });
    });
    const usedRows = Math.max(1, Math.ceil(slice.length / cols));
    const h = slideTop + usedRows * slideH + (usedRows - 1) * gap + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('room', h, { controls: placed, pager, hasChoices: true });
  }

  // ---- Mix tray: small mixing desk (Master + tracks in room with slide + Mute + Solo)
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
        ...st,
        x: pad, y, w: innerW, h: rowH,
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

  return finish('lid', headH + pad * 2 + MIN_TARGET, {});
}

function pagerRects(w, h, pad, page, pageCount) {
  const py = h - pad - MIN_TARGET;
  return {
    page,
    pageCount,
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

/** Paint crisp 2D labels for the open flight case in 1:1 logical pixels (>= 10:1 contrast). */
function paintFace(ctx, w, h, pal, lay, uiState = {}) {
  const L = root.S88HudLabel;
  ctx.clearRect(0, 0, w, h);

  // Header bar strip (deep studio slate with warm cream typography)
  ctx.fillStyle = 'rgba(14, 18, 16, 0.86)';
  ctx.fillRect(4, 2, w - 8, lay.headH - 2);
  ctx.strokeStyle = 'rgba(218, 178, 108, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8, lay.headH);
  ctx.lineTo(w - 8, lay.headH);
  ctx.stroke();

  const titles = { add: 'Add to room', rooms: 'Rooms', room: 'Room & Acoustics', mix: 'Room Mix', lid: 'Room case' };
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.ink;
  ctx.font = `700 17px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  L.fitText(ctx, titles[lay.kind] || 'Room case', w * 0.5, lay.headH * 0.5, w * 0.54);

  if (lay.backBtn) {
    const b = lay.backBtn;
    ctx.fillStyle = 'rgba(246,242,232,0.12)';
    ctx.fillRect(b.x, b.y + 6, b.w, b.h - 12);
    ctx.fillStyle = pal.ink;
    ctx.font = `600 13px ${L.FONT_FAMILY}`;
    L.fitText(ctx, '← Back', b.x + b.w * 0.5, b.h * 0.5, b.w - 8);
  }
  const cb = lay.closeBtn;
  ctx.fillStyle = 'rgba(246,242,232,0.12)';
  ctx.fillRect(cb.x, cb.y + 6, cb.w, cb.h - 12);
  ctx.fillStyle = pal.ink;
  ctx.font = `700 18px ${L.FONT_FAMILY}`;
  ctx.fillText('×', cb.x + cb.w * 0.5, cb.h * 0.5);

  // Shelf / Folder tabs
  for (const t of lay.tabs) {
    const tx = t.x, ty = t.y + 4, tw = t.w, th = t.h - 8;
    ctx.fillStyle = t.active ? 'rgba(28, 78, 168, 0.78)' : 'rgba(18, 24, 22, 0.82)';
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = t.active ? '#8ab8ff' : 'rgba(246,242,232,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    if (t.active) {
      ctx.fillStyle = '#8ab8ff';
      ctx.fillRect(tx, ty + th - 3, tw, 3);
    }
    ctx.fillStyle = pal.ink;
    ctx.font = `600 12px ${L.FONT_FAMILY}`;
    L.fitText(ctx, t.label, tx + tw * 0.5, ty + th * 0.5, tw - 8);
  }

  // Lid, Add, or Rooms cell captions (high contrast on subtle dark nameplate strip)
  for (const c of lay.cells) {
    const focused = uiState.focusId === c.id;
    ctx.textAlign = 'center';
    if (c.kind === 'section') {
      ctx.fillStyle = focused ? pal.blue : pal.ink;
      ctx.font = `700 17px ${L.FONT_FAMILY}`;
      L.fitText(ctx, c.label, c.x + c.w * 0.5, c.y + c.h * 0.42, c.w - 14);
      ctx.fillStyle = c.ready ? pal.muted : 'rgba(220,213,198,0.68)';
      ctx.font = `500 12px ${L.FONT_FAMILY}`;
      L.fitText(ctx, c.sub || '', c.x + c.w * 0.5, c.y + c.h * 0.70, c.w - 14);
    } else if (c.kind === 'thing' || c.kind === 'room') {
      const stripH = 26;
      const sy = c.y + c.h - stripH;
      ctx.fillStyle = 'rgba(12, 16, 15, 0.86)';
      ctx.fillRect(c.x + 2, sy, c.w - 4, stripH - 2);
      ctx.fillStyle = focused ? pal.blue : pal.ink;
      ctx.font = `600 12px ${L.FONT_FAMILY}`;
      L.fitText(ctx, c.kind === 'thing' ? c.title : c.name, c.x + c.w * 0.5, sy + stripH * 0.5 - 1, c.w - 12);
    }
  }

  // Room tray controls (dark surface text)
  const Slide = root.S88HudSlide;
  const Choice = root.S88HudChoice;
  for (const it of lay.controls || []) {
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, pal, { name: it.name, shown: it.shown, dark: true, active: uiState.dragId === it.id });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, pal, { name: it.name, dark: true });
    }
  }

  // Mix tray channel strips
  for (const st of lay.strips || []) {
    if (Slide) {
      Slide.paintLabel(ctx, st.slide, pal, { name: st.label, shown: st.shown, dark: true, active: uiState.dragId === st.id });
    }
    for (const [btn, onCol] of [[st.muteBtn, '#b84b06'], [st.soloBtn, '#1d56b8']]) {
      if (!btn) continue;
      ctx.fillStyle = btn.on ? onCol : 'rgba(20, 24, 28, 0.85)';
      ctx.fillRect(btn.x, btn.y + 4, btn.w, btn.h - 8);
      ctx.strokeStyle = btn.on ? '#f6f2e8' : 'rgba(246,242,232,0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(btn.x + 0.5, btn.y + 4.5, btn.w - 1, btn.h - 9);
      ctx.fillStyle = pal.ink;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5);
    }
  }

  if (lay.pager) {
    const { prev, next, page, pageCount } = lay.pager;
    for (const b of [prev, next]) {
      ctx.fillStyle = b.disabled ? 'rgba(18,22,20,0.45)' : 'rgba(24,30,28,0.88)';
      ctx.fillRect(b.x, b.y + 4, b.w, b.h - 8);
      ctx.strokeStyle = b.disabled ? 'rgba(246,242,232,0.12)' : 'rgba(246,242,232,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, b.y + 4.5, b.w - 1, b.h - 9);
      ctx.fillStyle = b.disabled ? 'rgba(246,242,232,0.35)' : pal.ink;
      ctx.font = `600 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
    ctx.fillStyle = pal.muted;
    ctx.font = `600 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${page + 1} / ${pageCount}`, w * 0.5, prev.y + prev.h * 0.5);
  }
}

/** Paint choice key captions (for Room tray Walls keys) in front of the 3D keys. */
function paintKeyOverlay(ctx, _w, _h, pal, lay) {
  const Choice = root.S88HudChoice;
  if (!Choice) return;
  for (const it of lay.controls || []) {
    if (it.type === 'choice') Choice.paintKeyCaps(ctx, it, it.marks, pal, { value: it.value });
  }
}

/**
 * Emit the lit 3D studio flight case: recessed green felt bed (zero Z-fighting),
 * walnut ply walls, gleaming aluminium extrusion rails, brass corners/latches/hinges,
 * visible open lid behind, shadow underneath, large lit Add miniatures, real Rooms
 * dioramas, and Room/Mix controls.
 */
function emit3d(emit, lay, scale, openProg, trayProg, spinAngle, faceTex, keyTex, emitMini, thumbFor, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const wallT = 0.55;
  const rim = 0.42;
  const cavDepth = 2.4;

  // 1. Soft grounded drop shadow behind the flight case
  emit('box', 'dark', [0.014, 0.015, 0.018], {
    x: 0.45, y: -0.65, z: -cavDepth - 0.95, size: [pw + (wallT + rim) * 2.4, ph + (wallT + rim) * 2.4, 0.16],
  }, 0);

  // 2. Outer dark ply backplate (well behind felt -> zero Z-fighting!)
  emit('box', 'walnut', [0.16, 0.085, 0.044], {
    x: 0, y: 0, z: -cavDepth - 0.38, size: [pw + wallT * 2, ph + wallT * 2, 0.36],
  }, 0);

  // 3. Recessed deep studio forest-green baize felt bed (front face at z = -cavDepth + 0.18)
  emit('box', 'damperFelt', [0.065, 0.24, 0.145], {
    x: 0, y: 0, z: -cavDepth, size: [pw - 0.16, ph - 0.16, 0.34],
  }, 0);

  // 4. Four thick walnut/plywood cavity side walls protruding forward to z = +0.45 (you look INTO the box!)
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

  // 5. Brushed satin aluminium outer extrusion frame (catches studio highlights!)
  for (const s of [-1, 1]) {
    emit('box', 'aluminium', [0.74, 0.76, 0.78], {
      x: s * (pw * 0.5 + wallT + rim * 0.48), y: 0, z: wallZ + 0.06, size: [rim, ph + (wallT + rim) * 2, wallD + 0.12],
    }, 0);
    emit('box', 'aluminium', [0.74, 0.76, 0.78], {
      x: 0, y: s * (ph * 0.5 + wallT + rim * 0.48), z: wallZ + 0.06, size: [pw + (wallT + rim) * 2, rim, wallD + 0.12],
    }, 0);
  }

  // 6. Gleaming brass corner protectors, butterfly latches (bottom), and hinges (top)
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    emit('box', 'brass', [0.88, 0.65, 0.28], {
      x: a * (pw * 0.5 + wallT + rim * 0.5), y: b * (ph * 0.5 + wallT + rim * 0.5), z: 0.32, size: [1.1, 1.1, 0.62],
    }, 0);
  }
  for (const s of [-0.26, 0.26]) {
    // Bottom butterfly latches
    emit('box', 'brass', [0.88, 0.65, 0.28], {
      x: pw * s, y: -ph * 0.5 - wallT - rim * 0.6, z: 0.28, size: [1.55, 0.52, 0.68],
    }, 0);
    // Top brass hinges connecting the open lid
    emit('box', 'brass', [0.88, 0.65, 0.28], {
      x: pw * s, y: ph * 0.5 + wallT + rim * 0.55, z: -0.35, size: [1.25, 0.46, 0.64],
    }, 0);
  }

  // 7. Open hinged lid clearly visible behind the top edge of the case
  const lidH = Math.min(4.2, ph * 0.26);
  const lidTip = -Math.PI * (0.12 + 0.34 * openProg);
  const lidY = ph * 0.5 + wallT + rim + lidH * 0.42 * openProg;
  emit('box', 'walnut', [0.24, 0.125, 0.060], {
    x: 0, y: lidY, z: -1.45, roll: lidTip, size: [pw + wallT * 2, lidH, 0.42],
  }, 0);
  emit('box', 'damperFelt', [0.055, 0.20, 0.12], {
    x: 0, y: lidY, z: -1.20, roll: lidTip, size: [pw - 0.3, lidH - 0.45, 0.16],
  }, 0);
  emit('box', 'aluminium', [0.76, 0.78, 0.80], {
    x: 0, y: lidY + lidH * 0.48 * Math.cos(lidTip * 0.5), z: -1.55, roll: lidTip, size: [pw + (wallT + rim) * 2, 0.36, 0.48],
  }, 0);

  // 8. Inner tray contents (with smooth slide + finger-swipe offset)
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
      // Raised brushed-metal studio tablet inside the felt cavity
      emit('box', 'walnut', [0.24, 0.12, 0.06], {
        x: cx, y: cy, z: -1.1, size: [cw + 0.18, ch + 0.18, 1.4],
      }, 0);
      emit('box', 'aluminium', hover ? [0.46, 0.50, 0.55] : [0.30, 0.32, 0.36], {
        x: cx, y: cy, z: -0.25 + (hover ? 0.22 : 0), size: [cw, ch, 0.55],
      }, 0);
      emit('box', 'enamel', c.ready ? [0.12, 0.38, 0.82] : [0.45, 0.44, 0.42], {
        x: cx, y: cy - ch * 0.42, z: 0.06 + (hover ? 0.22 : 0), size: [cw * 0.62, 0.12, 0.08],
      }, hover && c.ready ? 0.35 : 0.08);
    } else if (c.kind === 'thing') {
      // Add cubby: recessed walnut partition + warm light birch/cream plinth + BIG lit spinning 3D model!
      const shelfY = cy - ch * 0.26;
      // Subtle recessed warm studio back panel (clear of felt at z = -2.0)
      emit('box', 'enamel', hover ? [0.28, 0.33, 0.38] : [0.22, 0.25, 0.27], {
        x: cx, y: cy + ch * 0.06, z: -1.85, size: [cw * 0.94, ch * 0.78, 0.12],
      }, 0);
      // Warm light birch display shelf the instrument stands on
      emit('box', hover ? 'enamel' : 'beech', hover ? [0.16, 0.40, 0.80] : [0.76, 0.66, 0.50], {
        x: cx, y: shelfY, z: -0.65, size: [cw * 0.90, 0.20, 1.85],
      }, hover ? 0.15 : 0);
      if (emitMini) {
        // Fill two thirds of the cubby display zone above the shelf!
        const dispW = cw * 0.74;
        const dispH = ch * 0.64;
        emitMini(c.id, cx, shelfY + 0.16, -0.55, Math.min(dispW, dispH), spinAngle + c.x * 0.008);
      }
    } else if (c.kind === 'room') {
      // Real lit 3D room diorama box with actual wall material + real things (desk) or preset photo (phone/pieces)
      const wallCol = WALL_COL[c.wall] || WALL_COL.WOOD;
      const boxD = 1.65;
      const boxW = cw * 0.92;
      const boxH = ch * 0.72;
      const boxY = cy + ch * 0.10;
      const floorY = boxY - boxH * 0.46;

      // Room walls & walnut floor inside the cavity (well clear of felt at z = -2.05)
      emit('box', 'wood', wallCol, { x: cx, y: boxY, z: -1.92, size: [boxW, boxH, 0.12] }, 0);
      emit('box', 'walnut', [0.26, 0.16, 0.09], { x: cx, y: floorY, z: -1.10, size: [boxW, 0.14, boxD] }, 0);
      for (const s of [-1, 1]) {
        emit('box', 'wood', wallCol, { x: cx + s * boxW * 0.49, y: boxY, z: -1.15, size: [0.14, boxH, boxD * 0.92] }, 0);
      }
      // Warm ceiling lamp glowing inside the room box
      emit('led', 'lamp', [1.0, 0.80, 0.46], { x: cx, y: boxY + boxH * 0.43, z: -1.15, size: [0.30, 0.14, 0.30] }, hover ? 1.5 : 1.0);

      // Show cached preset photo inside the box on phone (or for pieces without inline things),
      // and draw real 3D start things with stand.miniature() on desk!
      const photo = thumbFor?.(c.id);
      if ((lay.phone || !c.things.length) && photo?.tex) {
        emit('quad', 'print', [1, 1, 1], { x: cx, y: boxY + 0.04, z: -1.78, size: [boxW * 0.94, boxH * 0.88, 1] }, 1.08, photo.tex);
      } else if (emitMini && c.things.length) {
        // Compute room span so the 3..6 real things stand at their true relative floor positions!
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
        emit('quad', 'print', [1, 1, 1], { x: cx, y: boxY + 0.04, z: -1.78, size: [boxW * 0.94, boxH * 0.88, 1] }, 1.08, photo.tex);
      }
    }
  }

  // Room tray hardware controls (mounted on a dark brushed sub-plate inside the case)
  if (lay.kind === 'room' && lay.controls.length) {
    emit('box', 'dark', [0.08, 0.10, 0.11], { x: 0, y: -lay.headH * 0.45 * scale, z: -0.25, size: [pw - 0.6, ph - lay.headH * scale - 0.6, 0.42] }, 0);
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

  // Mix tray channel strips (small studio desk mounted inside the case)
  if (lay.kind === 'mix' && lay.strips.length) {
    emit('box', 'dark', [0.08, 0.09, 0.10], { x: 0, y: -lay.headH * 0.45 * scale, z: -0.25, size: [pw - 0.6, ph - lay.headH * scale - 0.6, 0.42] }, 0);
    for (const st of lay.strips) {
      if (Slide) {
        Slide.emit3d(emit, st.slide, lay.w, lay.h, scale, {
          value: st.level, def: 80, hover: uiState.hoverId === st.id, active: uiState.dragId === st.id, sound: !st.mute && st.level > 0,
        });
      }
    }
  }

  // 9. Crisp 1:1 typography overlay on the front plane
  if (faceTex) {
    const fz = (lay.kind === 'room' || lay.kind === 'mix') ? 0.04 : 0.46;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: fz, size: [pw, ph, 1] }, 1.0, faceTex);
  }
  if (keyTex && lay.hasChoices) {
    const kz = (Choice?.KEY_FRONT_Z || 0.46) + 0.04;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: kz, size: [pw, ph, 1] }, 1.0, keyTex);
  }
}

root.S88HudTray = {
  MIN_TARGET, SECTIONS, SHELVES, ROOM_FOLDERS, WALL_IDS, WALL_MARKS,
  shelfOf, addShelves, roomBoxes, roomFolders, roomControls, mixStrips,
  layout, hit, paintFace, paintKeyOverlay, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
