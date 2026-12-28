// 3D flight-case menu system: opens before the camera on heavy springs.
// Lid holds the six ways to go (Add, Rooms, Room, Mix, Film, Songs).
// Add shows the real things small and turning on nine kind shelves;
// Rooms shows every ready room as a lit diorama box.
// Defines window.S88HudTray.
(function (root) {
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MIN_TARGET = 44;

// Top-level ways to go inside the flight-case lid, wired to commands.
const SECTIONS = [
  { id: 'add', label: 'Add', command: 'room.menu', args: { open: true, section: 'add' }, ready: true },
  { id: 'rooms', label: 'Rooms', command: 'room.menu', args: { open: true, section: 'rooms' }, ready: true },
  { id: 'room', label: 'Room', command: 'room.size', args: { mix: 50 }, ready: false },
  { id: 'mix', label: 'Mix', command: 'room.level', args: { value: 100 }, ready: false },
  { id: 'film', label: 'Film', command: 'room.look', args: { at: 'all' }, ready: false },
  { id: 'songs', label: 'Songs', command: 'room.use', args: { preset: 'first' }, ready: false },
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

/** Resolve which of the 9 Add shelves a thing belongs to. */
function shelfOf(thingDef) {
  if (!thingDef) return 'machines';
  if (KIND_SHELF[thingDef.id]) return KIND_SHELF[thingDef.id];
  if (thingDef.shelf === 'film') return 'glass';
  if (thingDef.shelf === 'tape') return 'tape';
  if (thingDef.shelf === 'synths') return 'synths';
  return 'machines';
}

/** Group all things from `T.THINGS` (single source of truth) into the 9 shelves. */
function addShelves(T, C) {
  const things = T?.THINGS || [];
  const by = new Map(SHELVES.map(s => [s.id, []]));
  for (const k of things) {
    const can = !C?.when || C.when('room.add', { kind: k.id });
    const s = shelfOf(k);
    by.get(s).push({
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

/** Build the Rooms list from `T.START` + shelf room scripts. */
function roomBoxes(T, starts) {
  const list = starts?.length ? starts : (T?.START || []);
  return list.map(p => {
    const things = p.things || [];
    const wall = p.room?.walls || 'WOOD';
    return {
      id: p.id,
      name: p.name || p.id,
      folder: p.folder || 'first',
      wall,
      count: things.length || 3,
      kinds: things.slice(0, 5).map(t => t.kind),
      command: 'room.use',
      args: { preset: p.id },
    };
  });
}

/**
 * Pure screen-space layout for the flight case (lid, Add tray, or Rooms tray).
 * Guarantees every clickable cell >= 44 x 44 px and zero overlap on desk & phone.
 */
function layout(state, viewport, T, C, starts) {
  const vw = Math.max(320, viewport?.w || 1440);
  const vh = Math.max(320, viewport?.h || 900);
  const phone = vw < 700 || vh < 540;
  const landscapePhone = phone && vw >= 640 && vh < 540;
  const pad = landscapePhone ? 8 : (phone ? 10 : 14);
  const gap = landscapePhone ? 6 : 8;
  const w = landscapePhone
    ? Math.min(vw - 24, 760)
    : phone
      ? Math.min(vw - 16, 420)
      : Math.min(vw - 80, 740);
  const h = landscapePhone
    ? Math.min(vh - 60, 326)
    : phone
      ? Math.min(Math.floor(vh * 0.72), 520)
      : Math.min(Math.floor(vh * 0.72), 540);
  const x0 = Math.round((vw - w) * 0.5);
  const y0 = Math.round(Math.max(54, (vh - h) * 0.52));

  const headH = 44;
  const backBtn = state.section
    ? { id: 'back', label: 'Back', x: pad, y: 0, w: 72, h: headH }
    : null;
  const closeBtn = { id: 'close', label: 'Close', x: w - pad - 44, y: 0, w: 44, h: headH };
  const section = state.section || '';

  // Lid: the 6 top-level ways to go.
  if (!section) {
    const cols = phone && !landscapePhone ? 2 : 3;
    const rows = Math.ceil(SECTIONS.length / cols);
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const ch = Math.max(MIN_TARGET, Math.min(118, Math.floor((h - headH - pad * 3 - (rows - 1) * gap) / rows)));
    const cells = SECTIONS.map((s, i) => ({
      kind: 'section',
      ...s,
      x: pad + (i % cols) * (cw + gap),
      y: headH + pad + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    return { kind: 'lid', phone, x: x0, y: y0, w, h, headH, backBtn, closeBtn, tabs: [], cells, pager: null };
  }

  // Add tray: 9 shelf tabs + spinning 3D thing cubbies.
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
    const pagerReserve = MIN_TARGET + gap;
    const bodyH = Math.max(MIN_TARGET, h - bodyTop - pad - pagerReserve);
    const list = shelves.find(s => s.id === activeShelf)?.items || [];
    const cols = landscapePhone ? 4 : (phone ? 2 : 4);
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const wantCh = Math.min(110, Math.max(66, Math.floor((bodyH - gap) * 0.5)));
    const ch = Math.max(MIN_TARGET, Math.min(wantCh, bodyH));
    const rowsPerPage = Math.max(1, Math.floor((bodyH + gap) / (ch + gap)));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(list.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = list.slice(page * perPage, (page + 1) * perPage);
    const cells = slice.map((it, i) => ({
      kind: 'thing',
      ...it,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    const pager = pageCount > 1 ? pagerRects(w, h, pad, page, pageCount) : null;
    return { kind: 'add', phone, shelf: activeShelf, x: x0, y: y0, w, h, headH, backBtn, closeBtn, tabs, cells, pager };
  }

  // Rooms tray: every ready room as a lit diorama box.
  if (section === 'rooms') {
    const list = roomBoxes(T, starts);
    const bodyTop = headH + pad;
    const pagerReserve = MIN_TARGET + gap;
    const bodyH = Math.max(MIN_TARGET, h - bodyTop - pad - pagerReserve);
    const cols = phone && !landscapePhone ? 2 : 3;
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const wantCh = Math.min(112, Math.max(64, Math.floor((bodyH - gap) * 0.5)));
    const ch = Math.max(MIN_TARGET, Math.min(wantCh, bodyH));
    const rowsPerPage = Math.max(1, Math.floor((bodyH + gap) / (ch + gap)));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(list.length / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = list.slice(page * perPage, (page + 1) * perPage);
    const cells = slice.map((r, i) => ({
      kind: 'room',
      ...r,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw,
      h: ch,
    }));
    const pager = pageCount > 1 ? pagerRects(w, h, pad, page, pageCount) : null;
    return { kind: 'rooms', phone, x: x0, y: y0, w, h, headH, backBtn, closeBtn, tabs: [], cells, pager };
  }

  return { kind: 'lid', phone, x: x0, y: y0, w, h, headH, backBtn, closeBtn, tabs: [], cells: [], pager: null };
}

function pagerRects(w, h, pad, page, pageCount) {
  const py = h - pad - MIN_TARGET;
  return {
    page,
    pageCount,
    prev: { id: 'prev', label: 'Prev', x: pad, y: py, w: 84, h: MIN_TARGET, disabled: page <= 0 },
    next: { id: 'next', label: 'Next', x: w - pad - 84, y: py, w: 84, h: MIN_TARGET, disabled: page >= pageCount - 1 },
  };
}

/** Hit-test local tray coordinates (u, v). */
function hit(lay, u, v) {
  if (u < 0 || v < 0 || u > lay.w || v > lay.h) return null;
  if (lay.backBtn && inRect(lay.backBtn, u, v)) return { kind: 'back' };
  if (inRect(lay.closeBtn, u, v)) return { kind: 'close' };
  for (const t of lay.tabs) if (inRect(t, u, v)) return { kind: 'shelf', shelf: t.id };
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

const WALL_COL = {
  WOOD: [0.25, 0.13, 0.063],
  PLASTER: [0.53, 0.49, 0.41],
  STONE: [0.20, 0.235, 0.26],
  FELT: [0.045, 0.135, 0.12],
  CURTAIN: [0.24, 0.052, 0.046],
  GLASS: [0.12, 0.26, 0.32],
};

/** Paint crisp 2D labels for the open flight-case face. */
function paintFace(ctx, w, h, pal, lay, uiState = {}) {
  const L = root.S88HudLabel;
  const sx = w / lay.w;
  const sy = h / lay.h;
  ctx.clearRect(0, 0, w, h);

  // Header bar
  const title = lay.kind === 'add' ? 'Add to room' : lay.kind === 'rooms' ? 'Rooms' : 'Room case';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pal.ink;
  ctx.font = `700 ${Math.round(16 * sy)}px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  L.fitText(ctx, title, w * 0.5, lay.headH * 0.5 * sy, w * 0.56);

  if (lay.backBtn) {
    const b = lay.backBtn;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(b.x * sx, (b.y + 6) * sy, b.w * sx, (b.h - 12) * sy);
    ctx.fillStyle = pal.ink;
    ctx.font = `600 ${Math.round(13 * sy)}px ${L.FONT_FAMILY}`;
    L.fitText(ctx, '← Back', (b.x + b.w * 0.5) * sx, b.h * 0.5 * sy, b.w * sx - 6);
  }
  const cb = lay.closeBtn;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(cb.x * sx, (cb.y + 6) * sy, cb.w * sx, (cb.h - 12) * sy);
  ctx.fillStyle = pal.ink;
  ctx.font = `700 ${Math.round(18 * sy)}px ${L.FONT_FAMILY}`;
  ctx.fillText('×', (cb.x + cb.w * 0.5) * sx, cb.h * 0.5 * sy);

  // Shelf tabs
  for (const t of lay.tabs) {
    const tx = t.x * sx, ty = (t.y + 4) * sy, tw = t.w * sx, th = (t.h - 8) * sy;
    ctx.fillStyle = t.active ? 'rgba(90,148,235,0.28)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(tx, ty, tw, th);
    if (t.active) {
      ctx.fillStyle = pal.blue;
      ctx.fillRect(tx, ty + th - 3 * sy, tw, 3 * sy);
    }
    ctx.fillStyle = t.active ? pal.ink : pal.muted;
    ctx.font = `600 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
    L.fitText(ctx, t.label, tx + tw * 0.5, ty + th * 0.5, tw - 6 * sx);
  }

  // Cells
  for (const c of lay.cells) {
    const cx = c.x * sx, cy = c.y * sy, cw = c.w * sx, ch = c.h * sy;
    const focused = uiState.focusId === c.id;
    ctx.textAlign = 'center';
    if (c.kind === 'section') {
      ctx.fillStyle = focused ? pal.blue : pal.ink;
      ctx.font = `700 ${Math.round(16 * sy)}px ${L.FONT_FAMILY}`;
      L.fitText(ctx, c.label, cx + cw * 0.5, cy + ch * 0.44, cw - 12 * sx);
      if (!c.ready) {
        ctx.fillStyle = pal.muted;
        ctx.font = `500 ${Math.round(11 * sy)}px ${L.FONT_FAMILY}`;
        L.fitText(ctx, 'Command', cx + cw * 0.5, cy + ch * 0.72, cw - 12 * sx);
      }
    } else if (c.kind === 'thing') {
      ctx.fillStyle = focused ? pal.blue : pal.ink;
      ctx.font = `600 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
      L.fitText(ctx, c.title, cx + cw * 0.5, cy + ch * 0.84, cw - 8 * sx);
    } else if (c.kind === 'room') {
      ctx.fillStyle = focused ? pal.blue : pal.ink;
      ctx.font = `600 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
      L.fitText(ctx, c.name, cx + cw * 0.5, cy + ch * 0.84, cw - 8 * sx);
    }
  }

  if (lay.pager) {
    const { prev, next, page, pageCount } = lay.pager;
    for (const b of [prev, next]) {
      ctx.fillStyle = b.disabled ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.10)';
      ctx.fillRect(b.x * sx, (b.y + 4) * sy, b.w * sx, (b.h - 8) * sy);
      ctx.fillStyle = b.disabled ? 'rgba(241,236,226,0.3)' : pal.ink;
      ctx.font = `600 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
      ctx.fillText(b.label, (b.x + b.w * 0.5) * sx, (b.y + b.h * 0.5) * sy);
    }
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${Math.round(12 * sy)}px ${L.FONT_FAMILY}`;
    ctx.fillText((page + 1) + ' / ' + pageCount, w * 0.5, (prev.y + prev.h * 0.5) * sy);
  }
}

/**
 * Emit the 3D studio flight case: dark enamel shell, aluminium extrusions,
 * brass latches, green-charcoal felt interior, hinged lid, Add spinning
 * miniatures, and Rooms lit diorama boxes.
 */
function emit3d(emit, lay, scale, openProg, trayProg, spinAngle, faceTex, emitMini, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const depth = 2.6;
  const rim = 0.45;

  // Base flight case shell & felt lining
  emit('box', 'dark', [0.035, 0.038, 0.044], { x: 0, y: 0, z: -depth * 0.5, size: [pw + rim * 2, ph + rim * 2, depth] }, 0);
  emit('box', 'damperFelt', [0.06, 0.10, 0.085], { x: 0, y: 0, z: -0.18, size: [pw - 0.3, ph - 0.3, 0.36] }, 0);

  // Brushed aluminium edge extrusions
  for (const s of [-1, 1]) {
    emit('box', 'aluminium', [0.56, 0.58, 0.60], { x: s * (pw * 0.5 + rim), y: 0, z: -depth * 0.45, size: [rim, ph + rim * 2.2, depth + 0.16] }, 0);
    emit('box', 'aluminium', [0.56, 0.58, 0.60], { x: 0, y: s * (ph * 0.5 + rim), z: -depth * 0.45, size: [pw + rim * 2.2, rim, depth + 0.16] }, 0);
  }

  // Brass corner protectors & latches
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    emit('box', 'brass', [0.80, 0.565, 0.235], {
      x: a * (pw * 0.5 + rim), y: b * (ph * 0.5 + rim), z: 0.06, size: [0.95, 0.95, 0.48],
    }, 0);
  }
  for (const s of [-0.26, 0.26]) {
    emit('box', 'brass', [0.80, 0.565, 0.235], {
      x: pw * s, y: -ph * 0.5 - rim - 0.12, z: 0.12, size: [1.3, 0.42, 0.56],
    }, 0);
  }

  // Hinged lid flap rising above the top edge as the case opens
  const lidTip = -Math.PI * (0.05 + 0.52 * openProg);
  emit('box', 'dark', [0.04, 0.042, 0.048], {
    x: 0, y: ph * 0.5 + rim + 0.65 * Math.sin(openProg * 1.4), z: -0.5, roll: lidTip, size: [pw + rim * 1.6, 1.3, 0.36],
  }, 0);

  // Inner tray cells: cubbies, spinning miniatures (Add), or lit diorama boxes (Rooms)
  const slideX = (1 - trayProg) * pw * 0.16;
  for (const c of lay.cells) {
    const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale + slideX;
    const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
    const cw = (c.w - 4) * scale;
    const ch = (c.h - 4) * scale;
    const hover = uiState.hoverId === c.id || uiState.focusId === c.id;

    if (c.kind === 'section') {
      emit('box', 'aluminium', hover ? [0.28, 0.31, 0.36] : [0.16, 0.17, 0.20], {
        x: cx, y: cy, z: 0.18 + (hover ? 0.16 : 0), size: [cw, ch, 0.38],
      }, 0);
      emit('box', 'enamel', c.ready ? [0.11, 0.30, 0.68] : [0.35, 0.34, 0.32], {
        x: cx, y: cy - ch * 0.42, z: 0.40 + (hover ? 0.16 : 0), size: [cw * 0.55, 0.10, 0.06],
      }, hover && c.ready ? 0.3 : 0.05);
    } else if (c.kind === 'thing') {
      // Recessed felt cubby + brass sill + real spinning 3D thing miniature!
      emit('box', 'dark', [0.03, 0.034, 0.038], { x: cx, y: cy, z: 0.02, size: [cw, ch, 0.22] }, 0);
      emit('box', hover ? 'enamel' : 'walnut', hover ? [0.11, 0.30, 0.68] : [0.24, 0.13, 0.07], {
        x: cx, y: cy - ch * 0.28, z: 0.24, size: [cw * 0.86, 0.16, 0.68],
      }, hover ? 0.2 : 0);
      if (emitMini) {
        emitMini(c.id, cx, cy - ch * 0.12, 0.72, Math.min(cw, ch) * 0.46, spinAngle + (c.x * 0.01));
      }
    } else if (c.kind === 'room') {
      // Small lit 3D room diorama box one can look into
      const wallCol = WALL_COL[c.wall] || WALL_COL.WOOD;
      const boxD = 1.15;
      // Back wall, floor, side walls
      emit('box', 'wood', wallCol, { x: cx, y: cy + ch * 0.08, z: -0.12, size: [cw * 0.90, ch * 0.66, 0.12] }, 0);
      emit('box', 'walnut', [0.14, 0.09, 0.06], { x: cx, y: cy - ch * 0.22, z: boxD * 0.32, size: [cw * 0.90, 0.12, boxD] }, 0);
      for (const s of [-1, 1]) {
        emit('box', 'wood', wallCol, { x: cx + s * cw * 0.44, y: cy + ch * 0.08, z: boxD * 0.25, size: [0.12, ch * 0.66, boxD * 0.8] }, 0);
      }
      // Warm miniature ceiling lamp inside each room box
      emit('led', 'lamp', [1.0, 0.74, 0.38], { x: cx, y: cy + ch * 0.32, z: boxD * 0.35, size: [0.22, 0.12, 0.22] }, hover ? 1.4 : 0.85);
      // Miniature furniture silhouettes inside the diorama box
      const n = Math.min(4, Math.max(1, c.count));
      for (let i = 0; i < n; ++i) {
        const fx = cx + ((i + 0.5) / n - 0.5) * cw * 0.62;
        const fh = 0.38 + ((i * 7 + c.id.length) % 3) * 0.18;
        emit('box', i === 0 ? 'walnut' : 'brass', i === 0 ? [0.18, 0.10, 0.05] : [0.70, 0.52, 0.24], {
          x: fx, y: cy - ch * 0.16 + fh * 0.5, z: boxD * 0.35 + (i % 2) * 0.18, size: [0.34, fh, 0.30],
        }, 0);
      }
    }
  }

  // Printed crisp typography overlay on the front plane
  if (faceTex) {
    emit('quad', 'printAlpha', [1, 1, 1], { x: slideX * 0.5, y: 0, z: 0.48, size: [pw, ph, 1] }, 0.38, faceTex);
  }
}

root.S88HudTray = {
  MIN_TARGET, SECTIONS, SHELVES, shelfOf, addShelves, roomBoxes, layout, hit, paintFace, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
