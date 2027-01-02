// 3D studio touring case (front door only) + five distinct physical studio
// objects emerging from it, all sharing the same small brass return catch:
//   - Front door: black vinyl touring case, scuffed aluminium extrusions,
//     nickel catches & hinges, solid open lid with concealed warm work light,
//     oxblood felt, 6 large silhouettes + small engraved ivory nameplates.
//   - Rooms: photographer's proof book (cream rag pages with clean cut-out
//     openings for shipped room photographs, staggered index tabs, next-page sliver).
//   - Add: walnut sample drawer on wooden runners (warm grey felt, 6/desk or
//     4/phone large posed instruments filling ~80% of each recess directly on felt).
//   - Walls & air: champagne & walnut acoustic console (+ Interface sounds switch).
//   - Mix: small champagne & walnut studio mixing desk.
//   - Film: little editing table with brass sprockets & 3D camera Add button.
//   - Songs: bound cream musical score showing ONLY this song's parts in order.
// Defines window.S88HudTray.
(function (root) {
'use strict';

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MIN_TARGET = 44;
const fallbackL10n = !root.S88L10n && typeof require === 'function' ? (() => {
  try { return require('../../lib/l10n/index.js'); } catch { return null; }
})() : null;
const msg = (/** @type {string} */ id, /** @type {Record<string, string | number> | undefined} */ args = undefined) => {
  const api = root.S88L10n || fallbackL10n;
  return api ? api.t(id, args) : id;
};
/** @template {object} T @param {() => T} make @returns {T} */
const tbl = make => {
  const api = root.S88L10n || fallbackL10n;
  return api?.table ? api.table(make) : make();
};

/** @type {readonly HudTraySection[]} */
const SECTIONS = tbl(() => [
  { id: 'add', label: msg('hud-add'), command: 'room.menu', args: { open: true, section: 'add' }, ready: true },
  { id: 'rooms', label: msg('room-kind-rooms'), command: 'room.menu', args: { open: true, section: 'rooms' }, ready: true },
  { id: 'room', label: msg('hud-walls-air'), command: 'room.menu', args: { open: true, section: 'room' }, ready: true },
  { id: 'mix', label: msg('desk-mix'), command: 'room.menu', args: { open: true, section: 'mix' }, ready: true },
  { id: 'film', label: msg('hud-film'), command: 'room.menu', args: { open: true, section: 'film' }, ready: true },
  { id: 'songs', label: msg('hud-songs'), command: 'room.menu', args: { open: true, section: 'songs' }, ready: true },
  // (these two open outside the case)
  { id: 'throw', label: msg('tabletop-throw'), command: 'room.menu', args: { open: true, section: 'throw' }, ready: true },
  { id: 'transform', label: msg('tx-title'), command: 'room.menu', args: { open: true, section: 'transform' }, ready: true },
]);

/** @type {readonly HudTrayShelfDef[]} */
const SHELVES = tbl(() => [
  { id: 'pianos', label: msg('hud-pianos') },
  { id: 'strings', label: msg('hud-strings') },
  { id: 'winds', label: msg('hud-winds') },
  { id: 'drums', label: msg('hud-drums') },
  { id: 'machines', label: msg('room-kind-machines') },
  { id:'sequencers', label:msg('seq-shelf') },
  { id: 'robots', label: msg('hud-robots') },
  { id: 'singers', label: msg('room-kind-singers') },
  { id: 'tape', label: msg('room-kind-tape') },
  { id: 'glass', label: msg('hud-glass') },
  { id: 'synths', label: msg('room-kind-synths') },
]);

/** @type {readonly HudTrayShelfDef[]} */
const ROOM_FOLDERS = tbl(() => [
  { id: 'first', label: msg('hud-start') },
  { id: 'quiet', label: msg('hud-quiet') },
  { id: 'bands', label: msg('hud-bands') },
  { id: 'clockwork', label: msg('hud-clockwork') },
  { id: 'tape', label: msg('room-kind-tape') },
  { id: 'film', label: msg('hud-film') },
  { id: 'disasters', label: msg('hud-chaos') },
  { id: 'how', label: msg('hud-studies') },
  { id: 'pieces', label: msg('hud-songs') },
]);

/** @type {Record<string, string>} */
const KIND_SHELF = {
  piano: 'pianos', clavkeys: 'pianos',
  cello: 'strings', guitar: 'strings', harp: 'strings',
  flugelhorn: 'winds', tuba: 'winds', horn: 'winds', cornett: 'winds',
  trumpet: 'winds', 'bagpipe-trumpet': 'winds',
  trombone: 'winds', clarinet: 'winds', saxophone: 'winds', pipes: 'winds', airbed: 'winds', tongues: 'winds',
  snare: 'drums', kick: 'drums', marimba: 'drums', vibraphone: 'drums', gong: 'drums',
  chimes: 'drums', plate: 'drums', springdrum: 'drums', ball: 'drums', 'the-drop': 'drums',
  robot: 'robots', automaton: 'robots', fingers: 'robots', picks: 'robots',
  bow: 'robots', sticks: 'robots', slide: 'robots', foot: 'robots', tuner: 'robots',
  tape: 'tape',
  pane: 'glass', prism: 'glass', lens: 'glass', mirror: 'glass', glasswheel: 'glass',
  kaleidoscope: 'glass', camera: 'glass', screen: 'glass', projector: 'glass', cloth: 'glass', glitch: 'glass', monitor: 'glass', scope: 'glass', videosynth: 'glass',
  synth: 'synths',
};

/** @type {readonly HudMark[]} */
const WALL_MARKS = tbl(() => [
  [0, msg('room-walls-wood')], [20, msg('room-walls-plaster')], [40, msg('room-walls-stone')],
  [60, msg('room-walls-felt')], [80, msg('room-walls-curtain')], [100, msg('room-walls-glass')],
]);
/** @type {readonly string[]} */
const STYLE_IDS = root.S88Tabletop?.STYLES || ['PHOTO'];
/** @type {Record<string, string>} */
const STYLE_KEY = {
  photo: 'room-style-photo', model: 'room-style-model', cartoon: 'room-style-cartoon',
  print: 'room-style-print', pen: 'room-style-pen', litho: 'room-style-litho',
};
/** @type {Record<string, string>} */
const SINGER_KEY = {
  soprano: 'vocal-soprano', 'mezzo-soprano': 'vocal-mezzo-soprano', contralto: 'vocal-contralto',
  tenor: 'vocal-tenor', baritone: 'vocal-baritone', bass: 'vocal-bass',
};
/** @returns {HudMark[]} */
const styleMarks = () => STYLE_IDS.map((s, i) => {
  const sk = STYLE_KEY[s.toLowerCase()];
  return [
    Math.round(i / Math.max(1, STYLE_IDS.length - 1) * 100),
    root.S88L10n && sk ? root.S88L10n.t(sk) : s,
  ];
});
const WALL_IDS = ['WOOD', 'PLASTER', 'STONE', 'FELT', 'CURTAIN', 'GLASS'];

/** @type {ReadonlyArray<{ id: string; label: string; args: { w?: number; d?: number; h?: number; walls?: string; off?: boolean } }>} */
const ROOM_PRESETS = tbl(() => [
  { id: 'booth', label: msg('hud-booth'), args: { w: 300, d: 300, h: 240, walls: 'FELT' } },
  { id: 'studio', label: msg('room-size-studio'), args: { w: 800, d: 600, h: 300, walls: 'WOOD' } },
  { id: 'hall', label: msg('room-size-hall'), args: { w: 1800, d: 1400, h: 650, walls: 'PLASTER' } },
  { id: 'church', label: msg('room-size-church'), args: { w: 2400, d: 3000, h: 1200, walls: 'STONE' } },
  { id: 'none', label: msg('hud-none'), args: { off: true } },
]);
/** @type {readonly HudMark[]} */
const ROOM_PRESET_MARKS = tbl(() => ROOM_PRESETS.map((p, i) => [i * 25, p.label]));
const BARS_VALUES = [1, 2, 4, 8, 16, 32, 64];
/** @type {readonly HudMark[]} */
const BARS_MARKS = BARS_VALUES.map((n, i) => [Math.round((i / (BARS_VALUES.length - 1)) * 100), String(n)]);
/** @type {readonly HudMark[]} */
const FROM_MARKS = tbl(() => [[0, msg('hud-from-track')], [100, msg('hud-from-keys')]]);

/** @type {ReadonlyArray<{ id: string; label: string; items: readonly unknown[] }>} */
const MIX_TABS = tbl(() => [
  { id: 'levels', label: msg('hud-levels'), items: [] },
  { id: 'list', label: msg('hud-in-room'), items: [] },
]);

/** @type {Record<string, HudColor>} */
const WALL_COL = {
  WOOD: [0.34, 0.19, 0.095],
  PLASTER: [0.68, 0.63, 0.54],
  STONE: [0.32, 0.36, 0.40],
  FELT: [0.10, 0.22, 0.17],
  CURTAIN: [0.42, 0.095, 0.082],
  GLASS: [0.22, 0.42, 0.50],
};

/** @type {HudColor} */
const CONSOLE_TINT = [0.64, 0.56, 0.43];

function hudMat() {
  return root.S88HudLabel?.HUD_MAT || {
    drawerFelt: /** @type {HudColor} */ ([0.064, 0.082, 0.104]),
    drawerBay: /** @type {HudColor} */ ([0.046, 0.060, 0.076]),
    drawerHover: /** @type {HudColor} */ ([0.082, 0.102, 0.126]),
    walnut: /** @type {HudColor} */ ([0.068, 0.031, 0.015]),
    walnutDark: /** @type {HudColor} */ ([0.034, 0.015, 0.008]),
    beech: /** @type {HudColor} */ ([0.200, 0.122, 0.058]),
    beechDark: /** @type {HudColor} */ ([0.145, 0.085, 0.038]),
    oxblood: /** @type {HudColor} */ ([0.076, 0.010, 0.015]),
    oxbloodBay: /** @type {HudColor} */ ([0.040, 0.005, 0.008]),
    oxbloodHover: /** @type {HudColor} */ ([0.096, 0.014, 0.020]),
    oxbloodShade: /** @type {HudColor} */ ([0.052, 0.007, 0.010]),
    champagne: /** @type {HudColor} */ ([0.64, 0.56, 0.43]),
  };
}

/**
 * Real post-tone() surface hex behind each emerging object's title (for >= 7:1 checks).
 * @param {string} kind
 */
function titleSurfaceHex(kind) {
  const L = root.S88HudLabel;
  if (kind === 'rooms' || kind === 'songs') return '#efe7d6';
  const m = hudMat();
  return L?.toneOf ? L.toneOf(m.walnutDark, 'walnut') : '#402517';
}

/**
 * Working-end focus & crop for tall thin robot rods (Bow, Fingers, Foot, Picks):
 * turns & crops out the long vertical steel tower so the unmistakable working end
 * (crank wheel & cuff, ten brass cams & cork fingers, wooden shoe & felt beater,
 * six-pick nylon wheel) fills the drawer window cleanly.
 * @type {Record<string, HudMiniFocus>}
 */
const MINI_FOCUS = {
  bow: {
    box: [-5, 10, 14, 58, -23, 2],
    yaw: 1.32,
    tilt: 0.22,
    crop: { y0: 14, skip: ['tower', 'frame'] },
  },
  fingers: {
    box: [-2, 33, 75, 107, -15, 15],
    yaw: -0.52,
    tilt: 0.22,
    crop: { y0: 72, skip: ['tower'] },
  },
  foot: {
    box: [9, 36, 0, 32, -8, 8],
    yaw: 0.30,
    tilt: 0.20,
    crop: { y0: 0, y1: 35, skip: ['tower', 'hip', 'disc'] },
  },
  picks: {
    box: [-2, 30, 32, 56, -7, 7],
    yaw: -0.38,
    tilt: 0.34,
    crop: { y0: 30, skip: ['tower'] },
  },
};

/**
 * Best three-quarter presentation angle (radians) for a kind in the Sample drawer.
 * - Piano: keys (-x) angled front-left toward viewer, grand curve back-right (never end-on).
 * - Clavkeys / Robot / faces=270: front/keys toward viewer in 3/4 view.
 * - Singers (faces=90): face toward viewer in 3/4 view.
 * - Broad-in-Z kinds: angled so broad side spans cleanly across recess width.
 * @param {{ id?: string; repKind?: string; faces?: number | undefined; size?: readonly [number, number, number] } | null | undefined} kindDef
 */
function bestTurn(kindDef) {
  if (!kindDef) return 0.46;
  const id = kindDef.repKind || kindDef.id || '';
  const focus = MINI_FOCUS[id];
  if (focus) return focus.yaw;
  if (id === 'piano') return -0.68;
  if (id === 'clavkeys' || id === 'robot' || kindDef.faces === 270) return -1.22;
  if (kindDef.faces === 90) return 1.15;
  const sx = kindDef.size?.[0] || 24;
  const sy = kindDef.size?.[1] || 24;
  if (sy > sx * 1.25) return -1.18;
  return 0.46;
}

/**
 * Fit a 3D miniature's exact perspective-projected bounding box after `bestTurn(k)`
 * and `tilt` strictly inside its Sample drawer recess with >= 6% margin on all 4 sides,
 * feet strictly ABOVE the engraved ivory nameplate. The box is the thing's true hull,
 * open lid and all (or cropped working end for tall thin rods), so nothing reaches over
 * tabs or nameplates.
 * @param {{ id?: string; repKind?: string; faces?: number | undefined; size?: readonly [number, number, number]; args?: { singer?: number } } | null | undefined} kindDef
 * @param {HudRect} cell
 * @param {Pick<HudTrayLayout, 'w' | 'h'>} lay
 * @param {number} scale
 * @param {number} [hudDepth]
 * @param {S88TableStandInstance['miniatureBounds'] | null} [boundsFn]
 * @returns {HudMiniFit}
 */
function fitMini(kindDef, cell, lay, scale, hudDepth = 46.5, boundsFn = null) {
  const sx = Math.max(4, kindDef?.size?.[0] || 24);
  const sy = Math.max(4, kindDef?.size?.[1] || 24);
  const sz = Math.max(4, kindDef?.size?.[2] || 24);
  const kindId = kindDef?.repKind || kindDef?.id || '';
  const focus = MINI_FOCUS[kindId] || null;
  const yaw = bestTurn(kindDef);
  const tilt = focus ? focus.tilt : 0.24;
  let mz = -1.45;

  const singer = kindDef?.args?.singer;
  const exactPts = boundsFn ? boundsFn(kindId, focus ? focus.crop : null, typeof singer === 'number' ? singer : undefined) : null;
  /** @type {TableVec3[]} */
  let hullPts = [];
  if (Array.isArray(exactPts) && exactPts.length) {
    hullPts = exactPts;
  } else {
    let minX = focus ? focus.box[0] : -sx * 0.5;
    let maxX = focus ? focus.box[1] : sx * 0.5;
    let minY = focus ? focus.box[2] : 0;
    let maxY = focus ? focus.box[3] : sz;
    let minZ = focus ? focus.box[4] : -sy * 0.5;
    let maxZ = focus ? focus.box[5] : sy * 0.5;
    // Piano rests with its lid open on the long prop (rising to ~193 cm, well above closed size[2]=101).
    if (kindId === 'piano') maxY = Math.max(maxY, 196);
    const look = !focus ? root.S88TableStand?.LOOKS?.[kindId] : null;
    if (look?.hull) {
      try {
        const T = root.S88Tabletop;
        const k = T?.kind?.(kindId);
        const pts = look.hull(id => {
          const d = k && T?.dial ? T.dial(k, id) : null;
          return d ? d.rest : 0;
        });
        for (const [px, py, pz] of pts || []) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
          if (pz < minZ) minZ = pz;
          if (pz > maxZ) maxZ = pz;
        }
      } catch { /* fallback to size box */ }
    }
    hullPts = [];
    for (const hx of [minX, maxX]) for (const hy of [minY, maxY]) for (const hz of [minZ, maxZ]) hullPts.push([hx, hy, hz]);
  }

  const tagH = 22;
  const nameplateTop = cell.y + cell.h - tagH - 3;
  const rx0 = cell.x + 3;
  const rx1 = cell.x + cell.w - 3;
  const ry0 = cell.y + 4;
  const ry1 = Math.max(ry0 + 16, nameplateTop - 4);
  const rw = Math.max(12, rx1 - rx0);
  const rh = Math.max(12, ry1 - ry0);
  // Target 6.5% inset so every vertex stays strictly >= 6% inside all 4 sides while filling >= 70-85% of the window.
  const padX = rw * 0.065;
  const padY = rh * 0.065;
  const safeX0 = rx0 + padX, safeX1 = rx1 - padX;
  const safeY0 = ry0 + padY, safeY1 = ry1 - padY;
  const targetW = Math.max(6, safeX1 - safeX0);
  const targetH = Math.max(6, safeY1 - safeY0);

  const cy = Math.cos(yaw), sya = Math.sin(yaw);
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  // Pre-rotate the true hull points by turn(yaw) then roll(tilt).
  /** @type {TableVec3[]} */
  const corners = [];
  for (const [hx, hy, hz] of hullPts) {
    const x1 = hx * cy - hz * sya;
    const y1 = hy;
    const z1 = hx * sya + hz * cy;
    const x2 = x1;
    const y2 = y1 * ct - z1 * st;
    const z2 = y1 * st + z1 * ct;
    corners.push([x2, y2, z2]);
  }
  let minX2 = Infinity, maxX2 = -Infinity, minY2 = Infinity, maxY2 = -Infinity;
  for (const [x2, y2] of corners) {
    if (x2 < minX2) minX2 = x2;
    if (x2 > maxX2) maxX2 = x2;
    if (y2 < minY2) minY2 = y2;
    if (y2 > maxY2) maxY2 = y2;
  }

  /**
   * @param {number} mx
   * @param {number} my
   * @param {number} sc
   */
  const projectBounds = (mx, my, sc) => {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [x2, y2, z2] of corners) {
      const px = mx + x2 * sc;
      const py = my + y2 * sc;
      const pz = mz + z2 * sc;
      const persp = hudDepth / Math.max(10, hudDepth - pz);
      const u = lay.w * 0.5 + (px / scale) * persp;
      const v = lay.h * 0.5 - (py / scale) * persp;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    return { minU, maxU, minV, maxV };
  };

  let sc = Math.min((targetW * scale) / Math.max(1, maxX2 - minX2), (targetH * scale) / Math.max(1, maxY2 - minY2)) * 0.90;
  let mx = ((safeX0 + safeX1) * 0.5 - lay.w * 0.5) * scale;
  let my = (lay.h * 0.5 - safeY1) * scale - minY2 * sc;

  for (let pass = 0; pass < 6; ++pass) {
    const b = projectBounds(mx, my, sc);
    const curW = Math.max(1e-3, b.maxU - b.minU);
    const curH = Math.max(1e-3, b.maxV - b.minV);
    const k = Math.min(targetW / curW, targetH / curH);
    sc *= k;
    const b2 = projectBounds(mx, my, sc);
    const errU = ((safeX0 + safeX1) * 0.5) - ((b2.minU + b2.maxU) * 0.5);
    const errV = safeY1 - b2.maxV;
    mx += errU * scale * 0.95;
    my -= errV * scale * 0.95;
  }

  // Perspective fitting alone does not keep the back feet in front of
  // the felt (z = -1.90). Scale about the eye to preserve the projection.
  if (['singer','baritone','choristers','giant','kettle'].includes(kindId)) {
    const back = mz + Math.min(...corners.map(p => p[2])) * sc;
    if (back < -1.75) {
      const k = (hudDepth + 1.75) / (hudDepth - back);
      mx *= k; my *= k; sc *= k;
      mz = hudDepth + (mz - hudDepth) * k;
    }
  }
  const projected = projectBounds(mx, my, sc);
  return {
    mx, my, mz, sc, yaw, tilt,
    crop: focus ? focus.crop : null,
    projected,
    recess: { rx0, rx1, ry0, ry1, rw, rh },
    nameplateTop,
  };
}

/**
 * Exact photo opening rectangle inside a proof-book room cell (shared by clearRect & 3D quad).
 * @param {HudRect} c
 * @returns {HudRect}
 */
function photoRect(c) {
  return {
    x: c.x + 3,
    y: c.y + 4,
    w: Math.max(8, c.w - 6),
    h: Math.max(8, c.h - 28),
  };
}

/** @param {{ id: string; shelf?: string } | null | undefined} thingDef */
function shelfOf(thingDef) {
  if (!thingDef) return 'machines';
  if (root.S88Tabletop?.seqKinds?.includes(thingDef.id)) return 'sequencers';
  const mapped = KIND_SHELF[thingDef.id];
  if (mapped) return mapped;
  if (thingDef.shelf === 'singers') return 'singers';
  if (thingDef.shelf === 'film') return 'glass';
  if (thingDef.shelf === 'tape') return 'tape';
  if (thingDef.shelf === 'synths') return 'synths';
  return 'machines';
}

/** @param {string | null | undefined} s */
function niceName(s) {
  return root.S88HudLabel?.sentenceCase ? root.S88HudLabel.sentenceCase(s || '') : String(s || '');
}

/**
 * Building a shelf is just catalog work. C.when for room.add or room.bring
 * actually solves a candidate placement, so check only the visible cells.
 * @param {S88TabletopApi | null | undefined} T
 * @returns {HudTrayShelf[]}
 */
function addShelves(T) {
  const things = T?.THINGS || [];
  /** @type {Map<string, HudTrayAddItem[]>} */
  const by = new Map(SHELVES.map(s => [s.id, []]));
  /** @type {ReadonlyArray<{ id: string; rack?: string; kit?: string; title?: string }>} */
  const wholes = root.S88Wholes?.ALL || [];
  for (const k of things) {
    // When the app's drawn synths (S88Wholes.ALL) are present, offer them individually by name on the Synths shelf.
    if (k.id === 'synth' && wholes.length) continue;
    if (root.S88?.SINGERS && ['singer','baritone'].includes(k.id)) {
      root.S88.SINGERS.forEach(({name},singer) => {
        if ((singer < 3) !== (k.id === 'singer')) return;
        by.get('singers')?.push({
          id:'singer:' + singer, repKind:k.id,
          title:msg(singer === 2 ? 'vocal-character-2' : (SINGER_KEY[name.toLowerCase()] || 'vocal-soprano')),
          about:k.about || '', size:k.size, faces:k.faces, playable:true,
          command:'room.add', args:{kind:k.id,singer}
        });
      });
      continue;
    }
    by.get(shelfOf(k))?.push({
      id: k.id, title: niceName(k.title), about: k.about || '', size: k.size || [20, 20, 20], faces: k.faces,
      playable: Boolean(T?.playable?.(k.id)), command: 'room.add', args: { kind: k.id },
    });
  }
  // Drawn synths & drum machines (their rendered fronts and exact app-shown names, no brand names).
  const synths = by.get('synths');
  if (synths && wholes.length) {
    for (const w of wholes) {
      const imgId = w.rack || w.id;
      const instrumentId = w.kit ? 'kit:' + w.kit : 'rack:' + w.rack;
      synths.push({
        id: 'synth:' + w.id,
        repKind: 'synth',
        synthFace: w.id,
        instrumentId,
        imgPath: 'kit/shelf/rack-' + imgId + '.webp',
        title: String(w.title || w.id).trim(),
        about: '',
        size: [60, 38, 14],
        playable: true,
        command: 'room.add',
        args: { kind: 'synth', face: w.id },
      });
    }
  }
  // Clockwork machine sets (`room.bring`), each shown as one fitted model under Machines.
  const machines = by.get('machines');
  if (machines && T?.START?.length) {
    for (const p of T.START) {
      if (p.folder !== 'clockwork') continue;
      const rep = (p.things || []).find(t => t.kind !== 'mainspring') || p.things?.[0];
      const repK = rep && T.kind?.(rep.kind);
      machines.push({
        id: 'bring:' + p.id,
        presetId: p.id,
        bring: true,
        repKind: repK?.id || 'pegwheel',
        title: niceName(p.name || p.id),
        about: '',
        size: repK?.size || [36, 24, 24],
        faces: repK?.faces,
        playable: false,
        command: 'room.bring',
        args: { preset: p.id },
      });
    }
  }
  // Upper and lower voices live in different folders. Keep the six soloists
  // together in vocal range order before the ensembles and machines.
  by.get('singers')?.sort((a,b) => Number(a.args?.singer ?? 6) - Number(b.args?.singer ?? 6));
  return SHELVES.map(s => ({ ...s, items: by.get(s.id) || [] }));
}

/**
 * @param {S88TabletopApi | null | undefined} T
 * @param {readonly TableStartPreset[] | null} [starts]
 * @returns {HudTrayRoomBox[]}
 */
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
      id: p.id, name: niceName(p.name || base.name || p.id), folder,
      wall: base.room?.walls || 'WOOD', things: ranked,
      isPiece: Boolean(p.path), command: 'room.use', args: { preset: p.id },
    };
  });
}

/**
 * @param {S88TabletopApi | null | undefined} T
 * @param {readonly TableStartPreset[] | null} [starts]
 * @returns {HudTrayRoomFolder[]}
 */
function roomFolders(T, starts) {
  const all = roomBoxes(T, starts);
  /** @type {Map<string, HudTrayRoomBox[]>} */
  const by = new Map(ROOM_FOLDERS.map(f => [f.id, []]));
  for (const r of all) (by.get(r.folder || 'pieces') || by.get('pieces'))?.push(r);
  return ROOM_FOLDERS.map(f => ({ ...f, items: by.get(f.id) || [] })).filter(f => f.items.length > 0);
}

/**
 * Build Walls & air console controls (room size presets, walls, mics, cloth, bars, from, gestures, sounds).
 * @param {TableState | null | undefined} tableState
 * @param {HudTrayExtras} [extras]
 * @returns {HudTrayControl[]}
 */
function roomControls(tableState, extras = {}) {
  const r = tableState?.room;
  /** @type {[HudMark, HudMark]} */
  const listen = [[0, msg('room-direct')], [100, msg('room-microphones')]];
  const w = r?.w ?? 800, d = r?.d ?? 600, mix = r?.mix ?? 50;
  const wallIdx = Math.max(0, WALL_IDS.indexOf(String(r?.walls || 'WOOD').toUpperCase()));
  const presetIdx = !r
    ? 4
    : ROOM_PRESETS.findIndex(p => !p.args.off && Math.abs((p.args.w || 0) - w) < 120 && Math.abs((p.args.d || 0) - d) < 120);
  const light = tableState?.light ?? 80;
  const mic0Z = tableState?.mics?.[0]?.[2] ?? 150;
  const mic1Z = tableState?.mics?.[1]?.[2] ?? 150;
  const barsIdx = Math.max(0, BARS_VALUES.indexOf(Number(tableState?.bars) || 4));
  const fromKeys = String(tableState?.from || 'TRACK').toUpperCase() === 'KEYS';
  const clothOn = Boolean(tableState?.cloth);
  const keepsOn = Boolean(extras.keeps);
  const soundOn = extras.soundEnabled !== false;
  /**
   * @param {number} v
   * @param {number} lo
   * @param {number} hi
   */
  const toPct = (v, lo, hi) => Math.round(clamp((v - lo) / (hi - lo), 0, 1) * 100);
  const STYLE_MARKS = styleMarks();
  const styleIdx = Math.max(0, STYLE_IDS.indexOf(tableState?.style || ''));
  /** @type {HudTrayControl[]} */
  const out = [
    {
      id: 'listen', name: msg('tabletop-listen'), type: 'choice', marks: listen,
      value: tableState?.direct ? 0 : 100, def: 100, min: 0, max: 100,
      shown: listen[tableState?.direct ? 0 : 1]?.[1] ?? '', command: 'room.listen',
    },
    {
      id: 'style', name: msg('tabletop-style'), type: 'choice', marks: STYLE_MARKS,
      value: STYLE_MARKS[styleIdx]?.[0] ?? 0, def: 0, min: 0, max: 100,
      shown: STYLE_MARKS[styleIdx]?.[1] ?? '', command: 'room.style',
    },
    {
      id: 'walls', name: msg('room-walls'), type: 'choice', marks: WALL_MARKS,
      value: WALL_MARKS[wallIdx]?.[0] ?? 0, def: 0, min: 0, max: 100,
      shown: WALL_MARKS[wallIdx]?.[1] ?? '', command: 'room.size',
    },
    {
      id: 'width', name: msg('hud-room-width'), type: 'slide',
      value: toPct(w, 300, 2400), def: 24, min: 0, max: 100,
      shown: Math.round(w / 10) / 10 + ' m', command: 'room.size',
    },
    {
      id: 'depth', name: msg('hud-room-depth'), type: 'slide',
      value: toPct(d, 300, 2400), def: 14, min: 0, max: 100,
      shown: Math.round(d / 10) / 10 + ' m', command: 'room.size',
    },
    {
      id: 'mix', name: msg('hud-room-air'), type: 'slide',
      value: clamp(mix, 0, 100), def: 50, min: 0, max: 100,
      shown: Math.round(mix) + '%', command: 'room.size',
    },
    {
      id: 'light', name: msg('hud-lamp-light'), type: 'slide',
      value: clamp(light, 0, 100), def: 80, min: 0, max: 100,
      shown: Math.round(light) + '%', command: 'room.light',
    },
    {
      id: 'mic0', name: msg('hud-mic-1-height'), type: 'slide',
      value: toPct(mic0Z, 20, 220), def: 65, min: 0, max: 100,
      shown: Math.round(mic0Z) + ' cm', command: 'room.mic',
    },
    {
      id: 'mic1', name: msg('hud-mic-2-height'), type: 'slide',
      value: toPct(mic1Z, 20, 220), def: 65, min: 0, max: 100,
      shown: Math.round(mic1Z) + ' cm', command: 'room.mic',
    },
    {
      id: 'sizePreset', name: msg('hud-room-size'), type: 'choice', marks: ROOM_PRESET_MARKS,
      value: ROOM_PRESET_MARKS[Math.max(0, presetIdx)]?.[0] ?? 0, def: 25, min: 0, max: 100,
      shown: ROOM_PRESETS[Math.max(0, presetIdx)]?.label ?? '', command: 'room.size',
    },
    {
      id: 'from', name: msg('hud-plays-from'), type: 'choice', marks: FROM_MARKS,
      value: fromKeys ? 100 : 0, def: 0, min: 0, max: 100,
      shown: fromKeys ? (FROM_MARKS[1]?.[1] ?? '') : (FROM_MARKS[0]?.[1] ?? ''), command: 'room.from',
    },
    {
      id: 'bars', name: msg('hud-loop-bars'), type: 'choice', marks: BARS_MARKS,
      value: BARS_MARKS[barsIdx]?.[0] ?? 0, def: BARS_MARKS[2]?.[0] ?? 33, min: 0, max: 100,
      shown: String(BARS_VALUES[barsIdx] ?? 4), command: 'room.bars',
    },
    {
      id: 'cloth', name: msg('hud-table-cloth'), type: 'switch',
      value: clothOn ? 100 : 0, def: 0, min: 0, max: 100,
      shown: msg(clothOn ? 'hud-switch-on' : 'hud-switch-off'), command: 'room.cloth',
    },
    {
      id: 'keeps', name: msg('hud-keep-moves'), type: 'switch',
      value: keepsOn ? 100 : 0, def: 0, min: 0, max: 100,
      shown: msg(keepsOn ? 'hud-switch-on' : 'hud-switch-off'), command: 'room.gesture',
    },
    {
      id: 'hudSound', name: msg('hud-interface-sounds'), type: 'switch',
      value: soundOn ? 100 : 0, def: 100, min: 0, max: 100,
      shown: msg(soundOn ? 'hud-switch-on' : 'hud-switch-off'), command: 'room.menu',
    },
  ];
  const Ccmd = extras.C || root.S88C;
  if (tableState && tableState.frailty != null) {
    const fv = clamp(Number(tableState.frailty), 0, 100);
    out.push({
      id: 'frailty', name: msg('hud-frailty'), type: 'slide',
      value: fv, def: 50, min: 0, max: 100,
      shown: Math.round(fv) + '%', command: Ccmd?.get?.('room.frailty') ? 'room.frailty' : 'room.size',
    });
  }
  if (tableState?.gestures?.length) {
    out.push({ id: 'forget', name: msg('hud-forget-moves'), type: 'action', shown: '', command: 'room.forget' });
  }
  if (extras.A?.tabletopAstray?.()?.length) {
    out.push({ id: 'inTime', name: msg('hud-in-time'), type: 'action', shown: '', command: 'room.inTime' });
  }
  if (tableState?.pour) {
    out.push({ id: 'dry', name: msg('hud-dry-room'), type: 'action', shown: '', command: 'room.pour' });
  }
  return out;
}

/**
 * In-room thing list for Mixing desk "In room" tab (replaces old page.js list/plain view).
 * @param {TableState | null | undefined} tableState
 * @param {S88TabletopApi | null | undefined} T
 * @returns {HudTrayRoomThingBase[]}
 */
function roomThingList(tableState, T) {
  if (!tableState) return [];
  return (tableState.things || []).map(th => {
    const k = T?.kind?.(th.kind);
    return {
      id: 'thing:' + th.slot,
      slot: th.slot,
      kind: th.kind,
      label: niceName(T?.called ? T.called(tableState, th) : (k?.title || th.kind)),
      canTake: !T?.plain?.(th.kind),
      canAdjust: Boolean(k?.dials?.length || k?.made?.length || k?.wears || k?.breaks || k?.pins || k?.prints),
    };
  });
}

/**
 * @param {TableState | null | undefined} tableState
 * @param {Song | null | undefined} song
 * @param {S88AppApi | null | undefined} A
 * @returns {HudTrayStrip[]}
 */
function mixStrips(tableState, song, A) {
  /** @type {HudTrayStrip[]} */
  const strips = [];
  const roomLevel = tableState?.level ?? 100;
  strips.push({
    id: 'master', label: msg('hud-room'), track: -1,
    level: clamp(roomLevel, 0, 200), mute: false, solo: false,
    shown: Math.round(roomLevel) + '%', command: 'room.level',
  });
  const tracks = song?.tracks || [];
  const seen = new Set();
  if (tableState && A?.standBy) {
    for (const th of tableState.things || []) {
      for (const t of A.standBy(th.slot) || []) {
        const tr = tracks[t];
        if (seen.has(t) || !tr) continue;
        seen.add(t);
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
  const hostTr = hostTrack >= 0 ? tracks[hostTrack] : undefined;
  if (hostTrack >= 0 && hostTr && !seen.has(hostTrack)) {
    const lv = clamp(hostTr.level ?? 80, 0, 100);
    strips.push({
      id: 'tr:' + hostTrack, label: hostTr.name || msg('hud-room-track'), track: hostTrack,
      level: lv, mute: Boolean(hostTr.mute), solo: Boolean(hostTr.solo),
      shown: Math.round(lv) + '%', command: 'track.level',
    });
  }
  return strips;
}

/**
 * @param {TableState | null | undefined} tableState
 * @param {S88TabletopApi | null | undefined} T
 */
function filmData(tableState, T) {
  const things = tableState?.things || [];
  /** @type {HudTrayCameraBase[]} */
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
  /** @type {HudTrayFilmActionBase[]} */
  const actions = [
    { id: 'add-camera', label: msg('hud-add-camera'), command: 'room.add', args: { kind: 'camera' } },
    { id: 'whole-room', label: msg('hud-whole-room'), command: 'room.look', args: { at: 'all' } },
  ];
  if (screen) actions.push({ id: 'clip-tv', label: msg('hud-clip-tv'), command: 'room.clip', args: { slot: screen.slot } });
  return { actions, cameras };
}

/**
 * Bound Score data: ONLY this song's parts in order, with bar counts written
 * out ("26 bars", "1 bar"), the playing/selected part lit, no room pictures.
 * @param {Song | null | undefined} song
 * @param {HudTrayExtras} [extras]
 */
function songsData(song, extras = {}) {
  /** @type {ReadonlyArray<{ name?: string; scene?: string; bars?: number; repeat?: number }>} */
  const rawSections = song?.sections?.length ? song.sections : [{ name: song?.name || msg('hud-part-1'), bars: 4 }];
  const scenes = song?.scenes || [];
  const playingNow = Boolean(extras.playing ?? root.S88?.status?.playing);
  const curSection = (playingNow && typeof root.S88?.status?.section === 'number')
    ? root.S88.status.section
    : (typeof extras.activeSection === 'number'
      ? extras.activeSection
      : (root.S88Ui?.arrange?.at ?? song?._sectionIndex ?? 0));

  /** @type {HudTraySongPartBase[]} */
  const parts = rawSections.map((sec, i) => {
    const sc = sec.scene != null ? scenes.find(x => x.id === sec.scene) : null;
    const rawName = String(sec.name || sc?.name || ('Part ' + (i + 1))).trim();
    const bars = Math.max(1, Math.round((sec.bars || 4) * (sec.repeat || 1)));
    const barsLabel = bars === 1 ? '1 bar' : `${bars} bars`;
    return {
      index: i,
      name: rawName,
      bars,
      barsLabel,
      label: `${rawName} — ${barsLabel}`,
      active: i === curSection,
      playing: playingNow && i === curSection,
      command: 'section.select',
      args: { k: i },
    };
  });
  return { title: String(song?.name || '').trim(), parts };
}

/**
 * Lay out aligned thumbable archive index tabs (every tab >= 44 x 44 px,
 * IDENTICAL column width `tw` across every row so phone rows never look ragged).
 * @param {ReadonlyArray<{ id: string; label: string; items: readonly unknown[] }>} list
 * @param {string} activeId
 * @param {number} w
 * @param {number} headH
 * @param {number} pad
 * @param {boolean} phone
 * @param {boolean} landscapePhone
 */
function buildIndexTabs(list, activeId, w, headH, pad, phone, landscapePhone) {
  const n = list.length;
  const innerW = w - pad * 2;
  const maxPerRow = landscapePhone ? n : (phone ? Math.min(5, Math.floor((innerW + 3) / (MIN_TARGET + 3))) : n);
  const cols = Math.max(1, Math.min(n, maxPerRow));
  const rows = Math.ceil(n / cols);
  const gap = 3;
  const th = MIN_TARGET;
  const tw = Math.max(MIN_TARGET, Math.floor((innerW - (cols - 1) * gap) / cols));
  /** @type {HudTrayTab[]} */
  const tabs = [];
  for (let i = 0; i < n; ++i) {
    const entry = list[i];
    if (!entry) continue;
    const r = Math.floor(i / cols);
    const c = i % cols;
    tabs.push({
      id: entry.id,
      label: entry.label,
      count: entry.items.length,
      active: entry.id === activeId,
      row: r,
      col: c,
      stagger: (c % 2) * 3,
      x: pad + c * (tw + gap),
      y: headH + 6 + r * (th + gap),
      w: tw,
      h: th,
    });
  }
  const bottomY = headH + 6 + rows * th + (rows - 1) * gap;
  return { tabs, bottomY };
}

/**
 * Pure screen-space layout for the touring case (lid) and the studio objects.
 * @param {HudTrayState} state
 * @param {HudViewport | null | undefined} viewport
 * @param {S88TabletopApi | null | undefined} T
 * @param {S88CApi | null} [C]
 * @param {readonly TableStartPreset[] | null} [starts]
 * @param {HudTrayExtras} [extras]
 * @returns {HudTrayLayout}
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
  const backBtn = isObject
    ? { id: 'back', label: msg('hud-case'), x: pad, y: 0, w: 72, h: headH }
    : null;
  const closeBtn = { id: 'close', label: msg('hud-put-away'), x: w - pad - 44, y: 0, w: 44, h: headH };

  /**
   * @param {string} kind
   * @param {number} h
   * @param {Partial<HudTrayLayout>} data
   * @returns {HudTrayLayout}
   */
  const finish = (kind, h, data) => {
    const clampedH = Math.min(maxH, Math.max(headH + pad * 2 + MIN_TARGET, h));
    const x0 = Math.round((vw - w) * 0.5);
    // The top holds still whatever is in the drawer: tabs never move from under a finger.
    const y0 = Math.round(Math.max(54, (vh - (isObject ? maxH : clampedH)) * 0.52));
    return {
      kind, phone, x: x0, y: y0, w, h: clampedH, headH, backBtn, closeBtn,
      tabs: [], cells: [], controls: [], strips: [], actions: [], cameras: [], parts: [],
      pager: null, hasChoices: false,
      ...data,
    };
  };

  // ---- Front door: Touring flight case (NO title bar, 8 large fitted recesses)
  if (!section) {
    const cols = phone && !landscapePhone ? 2 : 4;
    const rows = Math.ceil(SECTIONS.length / cols);
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    const topY = headH + 2;
    const ch = Math.min(landscapePhone ? 88 : (phone ? 118 : 148), Math.floor((maxH - topY - pad - (rows - 1) * gap) / rows));
    /** @type {HudTrayCell[]} */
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

  // ---- Add: Sample drawer — 6 at a time on a desk (3x2), 4 on a phone (2x2)
  if (section === 'add') {
    const shelves = addShelves(T);
    const activeShelf = state.shelf && shelves.some(s => s.id === state.shelf) ? state.shelf : (shelves[0]?.id || 'pianos');
    const { tabs, bottomY } = buildIndexTabs(shelves, activeShelf, w, headH, pad, phone, landscapePhone);
    const bodyTop = bottomY + gap;
    const list = shelves.find(s => s.id === activeShelf)?.items || [];
    const n = list.length;
    const maxCols = landscapePhone ? 4 : (phone ? 2 : 3);
    const cols = n <= 1 ? 1 : n === 2 ? 2 : maxCols;
    const maxRows = landscapePhone ? 1 : 2;
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);
    const needPager = n > cols * maxRows;
    const availBodyH = Math.max(MIN_TARGET, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const wantRows = Math.min(maxRows, Math.max(1, Math.ceil(n / cols)));
    const wantCh = wantRows === 1
      ? Math.min(landscapePhone ? 140 : 244, availBodyH)
      : Math.min(182, Math.floor((availBodyH - gap) / 2));
    const ch = Math.max(MIN_TARGET, Math.min(wantCh, availBodyH));
    const rowsPerPage = Math.max(1, Math.min(wantRows, Math.floor((availBodyH + gap) / (ch + gap))));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(n / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = list.slice(page * perPage, (page + 1) * perPage);
    const actualRows = Math.max(1, Math.ceil(slice.length / cols));
    const cw = Math.floor((w - pad * 2 - (cols - 1) * gap) / cols);
    /** @type {HudTrayCell[]} */
    const cells = slice.map((it, i) => ({
      kind: 'thing', ...it, available: !C?.when || C.when(it.command, it.args),
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (ch + gap),
      w: cw, h: ch,
    }));
    const usedBodyH = actualRows * ch + (actualRows - 1) * gap;
    const h = bodyTop + usedBodyH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('add', h, { shelf: activeShelf, tabs, cells, pager, swipeable: pageCount > 1 });
  }

  // ---- Rooms: Photographer's proof book with staggered tabs & cut-out room photos
  if (section === 'rooms') {
    const folders = roomFolders(T, starts);
    // (the song that is open, first of all, if any of it has no place in the room yet)
    if (C?.when?.('stand.all', {})) folders[0]?.items.unshift({ id: '@song', name: msg('stand-all'), wall: 'WOOD', things: [], command: 'stand.all', args: {} });
    const activeFolder = state.folder && folders.some(f => f.id === state.folder)
      ? state.folder : (folders[0]?.id || 'first');
    const { tabs, bottomY } = buildIndexTabs(folders, activeFolder, w, headH, pad, phone, landscapePhone);
    const bodyTop = bottomY + gap;
    const list = folders.find(f => f.id === activeFolder)?.items || [];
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
    /** @type {HudTrayCell[]} */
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

  // ---- Walls & air: Acoustic console (walls, room size presets, air, light, mics, cloth, bars, from, gestures, sounds)
  if (section === 'room') {
    const Choice = root.S88HudChoice;
    const ctrls = roomControls(extras.tableState, { ...extras, C });
    const bodyTop = headH + pad;
    const innerW = w - pad * 2;
    const cols = phone && !landscapePhone ? 1 : 2;
    const colW = Math.floor((innerW - (cols - 1) * gap) / cols);
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);

    /**
     * @param {HudTrayControl} it
     * @param {number} useW
     */
    const ctrlHeight = (it, useW) => {
      if (it.type === 'choice') return Choice ? Choice.heightFor(it.marks, useW) : 64;
      if (it.type === 'action') return MIN_TARGET;
      return 48;
    };

    /** @param {number} limitH */
    const packRoomPages = limitH => {
      /** @type {Array<{ items: HudTrayPlacedControl[]; h: number }>} */
      const pages = [];
      /** @type {HudTrayPlacedControl[]} */
      let cur = [];
      /** @type {number[]} */
      let colY = new Array(cols).fill(0);
      const flush = () => {
        if (cur.length) pages.push({ items: cur, h: Math.max(...colY, 0) });
        cur = [];
        colY = new Array(cols).fill(0);
      };
      for (const it of ctrls) {
        const spanAll = cols > 1 && it.type === 'choice' && (it.marks?.length || 0) > 2;
        const useW = spanAll ? innerW : colW;
        const h = ctrlHeight(it, useW);
        let col = 0;
        if (!spanAll) {
          for (let i = 1; i < cols; ++i) if ((colY[i] ?? 0) < (colY[col] ?? 0)) col = i;
        }
        const y0 = spanAll ? Math.max(...colY) : (colY[col] ?? 0);
        if (y0 > 0 && y0 + h > limitH) {
          const alt = spanAll ? -1 : colY.findIndex(y => y + h <= limitH);
          if (alt >= 0) col = alt;
          else { flush(); col = 0; }
        }
        const y = spanAll ? Math.max(...colY) : (colY[col] ?? 0);
        cur.push({ ...it, x: pad + (spanAll ? 0 : col * (colW + gap)), y: bodyTop + y, w: useW, h });
        const nextY = y + h + gap;
        if (spanAll) colY.fill(nextY);
        else colY[col] = nextY;
      }
      flush();
      return pages.length ? pages : [{ items: [], h: 0 }];
    };

    let pages = packRoomPages(maxBodyH);
    if (pages.length > 1) {
      pages = packRoomPages(Math.max(MIN_TARGET, maxBodyH - MIN_TARGET - gap));
    }
    const pageCount = pages.length;
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const activePage = /** @type {{ items: HudTrayPlacedControl[]; h: number }} */ (pages[page]);
    const h = bodyTop + activePage.h + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('room', h, {
      controls: activePage.items,
      pager,
      hasChoices: activePage.items.some(it => it.type === 'choice' && !it.lever),
    });
  }

  // ---- Mix: Small studio mixing desk (Levels + In room overview list)
  if (section === 'mix') {
    const activeTab = state.mixTab === 'list' ? 'list' : 'levels';
    const { tabs, bottomY } = buildIndexTabs(MIX_TABS, activeTab, w, headH, pad, phone, landscapePhone);
    const bodyTop = bottomY + gap;
    const innerW = w - pad * 2;
    const maxBodyH = Math.max(MIN_TARGET, maxH - bodyTop - pad);

    if (activeTab === 'list') {
      const allThings = roomThingList(extras.tableState, T);
      const rowH = 50;
      const btnW = 78;
      const needPager = allThings.length * (rowH + gap) - gap > maxBodyH;
      const availH = Math.max(rowH, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
      const perPage = Math.max(1, Math.floor((availH + gap) / (rowH + gap)));
      const pageCount = Math.max(1, Math.ceil(allThings.length / perPage));
      const page = clamp(state.page | 0, 0, pageCount - 1);
      const slice = allThings.slice(page * perPage, (page + 1) * perPage);
      const roomThings = slice.map((th, i) => {
        const y = bodyTop + i * (rowH + gap);
        const takeBtn = th.canTake ? { id: 'rtake:' + th.slot, label: msg('hud-take'), slot: th.slot, x: pad + innerW - btnW, y: y + 3, w: btnW, h: MIN_TARGET } : null;
        const adjX = takeBtn ? takeBtn.x - gap - btnW : pad + innerW - btnW;
        const adjustBtn = th.canAdjust ? { id: 'radj:' + th.slot, label: msg('hud-adjust'), slot: th.slot, x: adjX, y: y + 3, w: btnW, h: MIN_TARGET } : null;
        return { ...th, x: pad, y, w: innerW, h: rowH, adjustBtn, takeBtn };
      });
      const usedH = Math.max(rowH, roomThings.length * rowH + Math.max(0, roomThings.length - 1) * gap);
      const h = bodyTop + usedH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
      const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
      return finish('mix', h, { mixTab: activeTab, tabs, roomThings, pager });
    }

    const allStrips = mixStrips(extras.tableState, extras.song, extras.A);
    const rowH = 54;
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
        slide: { id: st.id, name: st.label, shown: st.shown, value: st.level, min: 0, max: st.track < 0 ? 200 : 100, def: st.track < 0 ? 100 : 80, x: pad, y, w: slideW, h: rowH },
        muteBtn: hasTrackBtns ? { id: 'mute:' + st.track, label: msg('daw-mute'), on: st.mute, x: pad + slideW + gap, y: y + 5, w: btnW, h: MIN_TARGET } : null,
        soloBtn: hasTrackBtns ? { id: 'solo:' + st.track, label: msg('sheet-solo'), on: st.solo, x: pad + slideW + gap * 2 + btnW, y: y + 5, w: btnW, h: MIN_TARGET } : null,
      };
    });
    const usedH = strips.length * rowH + Math.max(0, strips.length - 1) * gap;
    const h = bodyTop + usedH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('mix', h, { mixTab: activeTab, tabs, strips, roomThings: [], pager });
  }

  // ---- Film: Editing table (no empty-state nag; larger Add camera with 3D camera when none stand yet)
  if (section === 'film') {
    const fd = filmData(extras.tableState, T);
    const innerW = w - pad * 2;
    const bodyTop = headH + pad;
    const hasCams = fd.cameras.length > 0;
    const actN = fd.actions.length;
    const actH = hasCams ? MIN_TARGET : (landscapePhone ? 104 : (phone ? 124 : 148));
    const actW = Math.floor((innerW - (actN - 1) * gap) / actN);
    const actions = fd.actions.map((a, i) => ({
      ...a,
      large: !hasCams && a.id === 'add-camera',
      x: pad + i * (actW + gap),
      y: bodyTop,
      w: actW,
      h: actH,
    }));
    if (!hasCams) {
      return finish('film', bodyTop + actH + pad, { actions, cameras: [] });
    }
    const listTop = bodyTop + actH + gap;
    const rowH = 50;
    const btnW = 74;
    const maxRows = Math.max(1, Math.floor((maxH - listTop - pad + gap) / (rowH + gap)));
    const cams = fd.cameras.slice(0, maxRows).map((c, i) => {
      const y = listTop + i * (rowH + gap);
      return {
        ...c, x: pad, y, w: innerW, h: rowH,
        lookBtn: { id: 'cam-look:' + c.slot, label: msg('hud-look'), slot: c.slot, x: pad + innerW - btnW * 2 - gap, y: y + 3, w: btnW, h: MIN_TARGET },
        adjustBtn: { id: 'cam-adj:' + c.slot, label: msg('hud-adjust'), slot: c.slot, x: pad + innerW - btnW, y: y + 3, w: btnW, h: MIN_TARGET },
      };
    });
    const camH = cams.length * rowH + Math.max(0, cams.length - 1) * gap;
    const h = listTop + camH + pad;
    return finish('film', h, { actions, cameras: cams });
  }

  // ---- Songs: Bound archival score — ONLY this song's parts in order, NO room pictures!
  if (section === 'songs') {
    const sd = songsData(extras.song, extras);
    const innerW = w - pad * 2;
    const bodyTop = headH + pad;
    const n = sd.parts.length;

    if (n <= 1) {
      // Single-part song: show it large and stately on the open cream score page
      const cardH = Math.min(landscapePhone ? 150 : (phone ? 210 : 240), Math.max(100, maxH - bodyTop - pad));
      const p0 = sd.parts[0];
      const parts = p0 ? [{ ...p0, large: true, x: pad, y: bodyTop, w: innerW, h: cardH }] : [];
      return finish('songs', bodyTop + cardH + pad, { songTitle: sd.title, parts, cells: [] });
    }

    const cols = phone && !landscapePhone ? 1 : 2;
    const cw = Math.floor((innerW - (cols - 1) * gap) / cols);
    const rowH = landscapePhone ? 52 : (phone ? 60 : 66);
    const maxBodyH = Math.max(rowH, maxH - bodyTop - pad);
    const totalRows = Math.ceil(n / cols);
    const needPager = totalRows * (rowH + gap) - gap > maxBodyH;
    const availBodyH = Math.max(rowH, maxBodyH - (needPager ? MIN_TARGET + gap : 0));
    const rowsPerPage = Math.max(1, Math.floor((availBodyH + gap) / (rowH + gap)));
    const perPage = cols * rowsPerPage;
    const pageCount = Math.max(1, Math.ceil(n / perPage));
    const page = clamp(state.page | 0, 0, pageCount - 1);
    const slice = sd.parts.slice(page * perPage, (page + 1) * perPage);
    const actualRows = Math.max(1, Math.ceil(slice.length / cols));
    const parts = slice.map((p, i) => ({
      ...p,
      large: false,
      x: pad + (i % cols) * (cw + gap),
      y: bodyTop + Math.floor(i / cols) * (rowH + gap),
      w: cw,
      h: rowH,
    }));
    const usedH = actualRows * rowH + (actualRows - 1) * gap;
    const h = bodyTop + usedH + (pageCount > 1 ? gap + MIN_TARGET : 0) + pad;
    const pager = pageCount > 1 ? pagerRects(w, Math.min(maxH, h), pad, page, pageCount) : null;
    return finish('songs', h, { songTitle: sd.title, parts, cells: [], pager, swipeable: pageCount > 1 });
  }

  return finish('lid', headH + pad * 2 + MIN_TARGET, {});
}

/**
 * @param {number} w
 * @param {number} h
 * @param {number} pad
 * @param {number} page
 * @param {number} pageCount
 * @returns {HudTrayPager}
 */
function pagerRects(w, h, pad, page, pageCount) {
  const py = h - pad - MIN_TARGET;
  return {
    page, pageCount,
    prev: { id: 'prev', label: msg('hud-prev'), x: pad, y: py, w: 86, h: MIN_TARGET, disabled: page <= 0 },
    next: { id: 'next', label: msg('hud-next'), x: w - pad - 86, y: py, w: 86, h: MIN_TARGET, disabled: page >= pageCount - 1 },
  };
}

/**
 * @param {HudTrayLayout} lay
 * @param {number} u
 * @param {number} v
 * @returns {HudTrayHit | null}
 */
function hit(lay, u, v) {
  if (u < 0 || v < 0 || u > lay.w || v > lay.h) return null;
  if (lay.backBtn && inRect(lay.backBtn, u, v)) return { kind: 'back' };
  if (inRect(lay.closeBtn, u, v)) return { kind: 'close' };
  for (const t of lay.tabs) {
    if (inRect(t, u, v)) {
      /** @type {'folder' | 'mixTab' | 'shelf'} */
      const kind = lay.kind === 'rooms' ? 'folder' : lay.kind === 'mix' ? 'mixTab' : 'shelf';
      return { kind, id: t.id, shelf: t.id, folder: t.id, mixTab: t.id };
    }
  }
  const Choice = root.S88HudChoice;
  for (const it of lay.controls || []) {
    if (inRect(it, u, v)) {
      if (it.type === 'choice' && Choice) {
        const idx = Choice.hit(it, it.marks || [], u, v);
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
  for (const th of lay.roomThings || []) {
    if (th.adjustBtn && inRect(th.adjustBtn, u, v)) return { kind: 'roomThingAdjust', thing: th };
    if (th.takeBtn && inRect(th.takeBtn, u, v)) return { kind: 'roomThingTake', thing: th };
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

/**
 * @param {HudRect} r
 * @param {number} u
 * @param {number} v
 */
function inRect(r, u, v) {
  return u >= r.x && u <= r.x + r.w && v >= r.y && v <= r.y + r.h;
}

/**
 * Draw a double-ring high-visibility focus frame readable on EVERY material.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function paintFocusFrame(ctx, x, y, w, h) {
  ctx.strokeStyle = '#0b1018';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = '#fff9e2';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
}

/**
 * Paint a compact engraved ivory nameplate (smaller than the recess, > 14:1 ink contrast).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} y
 * @param {number} maxW
 * @param {number} h
 * @param {string} text
 * @param {HudPalette} pal
 * @param {boolean} [focused]
 */
function paintIvoryPlate(ctx, cx, y, maxW, h, text, pal, focused = false) {
  const L = root.S88HudLabel;
  const est = L?.measure ? L.measure(text, 12, 700).width + 26 : text.length * 7.5 + 26;
  const w = clamp(est, 68, maxW);
  const x = cx - w * 0.5;
  ctx.fillStyle = focused ? '#faf6ec' : pal.ivoryTag;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = focused ? '#0b1018' : 'rgba(20,21,24,0.34)';
  ctx.lineWidth = focused ? 2 : 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#9a7a3e';
  ctx.fillRect(x + 4, y + h * 0.5 - 1, 2, 2);
  ctx.fillRect(x + w - 6, y + h * 0.5 - 1, 2, 2);
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 12px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  L.fitText(ctx, text, cx, y + h * 0.52, w - 16);
}

/**
 * Paint the small satin-brass return catch shared by every studio object.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HudRect} b
 * @param {string} label
 * @param {HudPalette} pal
 * @param {boolean} [focused]
 */
function paintReturnCatch(ctx, b, label, pal, focused = false) {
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
  if (focused) paintFocusFrame(ctx, b.x, by, b.w, bh);
  ctx.fillStyle = pal.plateInk;
  ctx.font = `700 ${label === '×' ? 16 : 12}px ${L.FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  L.fitText(ctx, label, b.x + b.w * 0.5, by + bh * 0.52, b.w - 8);
}

/**
 * Paint 2D surface labels/typography for the touring case and each emerging studio object.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {HudPalette} pal
 * @param {HudTrayLayout} lay
 * @param {HudTrayUiState} [uiState]
 */
function paintFace(ctx, w, h, pal, lay, uiState = {}) {
  const L = root.S88HudLabel;
  ctx.clearRect(0, 0, w, h);

  const isBook = lay.kind === 'rooms' || lay.kind === 'songs';
  const isConsole = lay.kind === 'room' || lay.kind === 'mix' || lay.kind === 'film';
  const fId = uiState.focusId || '';

  // ---- Surface face backgrounds for emerging objects
  if (isBook) {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#f3ecde');
    g.addColorStop(0.48, '#ede4d2');
    g.addColorStop(0.50, '#d8ccb4');
    g.addColorStop(0.52, '#eee6d6');
    g.addColorStop(1, '#f5eee0');
    ctx.fillStyle = g;
    ctx.fillRect(6, 4, w - 12, h - 8);
    ctx.strokeStyle = 'rgba(40,34,26,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10.5, 8.5, w - 21, h - 17);
    if (lay.kind === 'rooms' || lay.parts.length > 1) {
      ctx.beginPath(); ctx.moveTo(w * 0.5, 8); ctx.lineTo(w * 0.5, h - 8); ctx.stroke();
    }
    if (lay.kind === 'songs') {
      ctx.strokeStyle = 'rgba(20,21,24,0.11)';
      for (let i = 0; i < 5; ++i) {
        const sy = 14 + i * 4;
        ctx.beginPath(); ctx.moveTo(96, sy); ctx.lineTo(w - 76, sy); ctx.stroke();
      }
    }
  } else if (isConsole) {
    const topY = lay.headH + 4;
    const g = ctx.createLinearGradient(0, topY, w * 0.2, h - 6);
    g.addColorStop(0, pal.plateBg);
    g.addColorStop(0.5, pal.plateBg);
    g.addColorStop(1, pal.plateBg);
    ctx.fillStyle = g;
    ctx.fillRect(8, topY, w - 16, h - topY - 6);
    ctx.strokeStyle = 'rgba(20,21,24,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(8.5, topY + 0.5, w - 17, h - topY - 7);
  }

  // ---- Header (NO title on front-door case)
  if (lay.kind !== 'lid') {
    /** @type {Record<string, string>} */
    const titles = { add: msg('hud-sample-drawer'), rooms: msg('hud-proof-book'), room: msg('hud-walls-air'), mix: msg('hud-mixing-desk'), film: msg('hud-editing-table'), songs: msg('hud-score') };
    ctx.fillStyle = isBook ? pal.plateInk : pal.ink;
    ctx.font = `700 14px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titles[lay.kind] || '', w * 0.5, lay.headH * 0.5);
  }

  // Shared small satin-brass return catch & put-away catch
  if (lay.backBtn) paintReturnCatch(ctx, lay.backBtn, '‹ ' + msg('hud-case'), pal, fId === 'tray:back');
  paintReturnCatch(ctx, lay.closeBtn, '×', pal, fId === 'tray:close');

  // ---- Thumbable staggered index tabs (>= 7:1 text contrast on active & inactive!)
  for (const t of lay.tabs) {
    const ty = t.y + (t.active ? 2 : 6 + (t.stagger || 0));
    const th = t.h - (t.active ? 6 : 10 + (t.stagger || 0));
    const tabFocused = fId === 'tray:shelf:' + t.id || fId === 'tray:folder:' + t.id || fId === 'tray:mixTab:' + t.id;
    let textCol;
    if (isBook || isConsole) {
      ctx.fillStyle = t.active ? '#231f1b' : '#e5dac4';
      ctx.fillRect(t.x, ty, t.w, th);
      ctx.strokeStyle = t.active ? '#c9ad6e' : 'rgba(20,21,24,0.26)';
      ctx.lineWidth = 1;
      ctx.strokeRect(t.x + 0.5, ty + 0.5, t.w - 1, th - 1);
      textCol = t.active ? pal.ink : pal.plateInk;
    } else {
      ctx.fillStyle = t.active ? pal.ivoryTag : '#2b2926';
      ctx.fillRect(t.x, ty, t.w, th);
      ctx.strokeStyle = t.active ? '#8a682a' : 'rgba(246,242,232,0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(t.x + 0.5, ty + 0.5, t.w - 1, th - 1);
      textCol = t.active ? pal.plateInk : pal.ink;
    }
    if (t.active) {
      ctx.fillStyle = '#c9ad6e';
      ctx.fillRect(t.x, ty + th - 3, t.w, 3);
    }
    if (tabFocused) paintFocusFrame(ctx, t.x, ty, t.w, th);
    // Always restore high-contrast text fillStyle AFTER drawing the accent bar!
    ctx.fillStyle = textCol;
    ctx.font = `700 11px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.label, t.x + t.w * 0.5, ty + th * 0.5, t.w - 6);
  }

  // ---- Cell nameplates (front-door touring case, Sample drawer, Proof book)
  for (const c of lay.cells) {
    const focused = fId === c.id || fId === 'tray:cell:' + c.id;
    const text = (c.kind === 'section' ? c.label : c.kind === 'thing' ? c.title : c.name) || '';
    if (lay.kind === 'rooms' && c.kind === 'room') {
      const marginY = c.y + c.h - 12;
      if (focused) paintFocusFrame(ctx, c.x, c.y, c.w, c.h);
      ctx.fillStyle = focused ? pal.plateBlue : pal.plateInk;
      ctx.font = `600 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      L.fitText(ctx, text, c.x + 6, marginY, c.w - 12);
    } else {
      const tagH = 22;
      const ty = c.y + c.h - tagH - 3;
      if (focused) paintFocusFrame(ctx, c.x, c.y, c.w, c.h);
      paintIvoryPlate(ctx, c.x + c.w * 0.5, ty, Math.max(68, c.w - 18), tagH, c.available === false ? '× ' + text : text, pal, focused);
    }
  }

  // ---- Walls & air controls
  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;
  for (const it of lay.controls || []) {
    const focused = fId === 'tray:room:' + it.id || fId.startsWith('tray:room:' + it.id + ':');
    if (it.type === 'slide' && Slide) {
      Slide.paintLabel(ctx, it, pal, { name: it.name, shown: it.shown, active: uiState.dragId === it.id, focused });
    } else if (it.type === 'switch' && Switch) {
      Switch.paintLabel(ctx, it, pal, { name: it.name, on: (it.value ?? 0) > 0, focused });
    } else if (it.type === 'choice' && Choice) {
      Choice.paintLabel(ctx, it, pal, { name: it.name, marks: it.marks, value: it.value, focused });
    } else if (it.type === 'action') {
      const ay = it.y + 4, ah = it.h - 8;
      ctx.fillStyle = pal.ivoryTag;
      ctx.fillRect(it.x, ay, it.w, ah);
      ctx.strokeStyle = 'rgba(20,21,24,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(it.x + 0.5, ay + 0.5, it.w - 1, ah - 1);
      if (focused) paintFocusFrame(ctx, it.x, ay, it.w, ah);
      ctx.fillStyle = pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      L.fitText(ctx, it.name, it.x + it.w * 0.5, ay + ah * 0.5, it.w - 14);
    }
  }

  // ---- Mix desk strips & In-room thing list
  for (const st of lay.strips || []) {
    if (Slide) {
      Slide.paintLabel(ctx, st.slide, pal, {
        name: st.label, shown: st.shown, active: uiState.dragId === st.id,
        focused: fId === 'tray:mix:slide:' + st.id,
      });
    }
    /** @type {Array<[HudTrayStripButton | null, string, string]>} */
    const stripBtns = [[st.muteBtn, '#b64a06', 'mute'], [st.soloBtn, '#1649a4', 'solo']];
    for (const [btn, onCol, key] of stripBtns) {
      if (!btn) continue;
      const bf = fId === `tray:mix:${key}:${st.track}`;
      ctx.fillStyle = btn.on ? onCol : '#23262c';
      ctx.fillRect(btn.x, btn.y + 4, btn.w, btn.h - 8);
      ctx.strokeStyle = 'rgba(20,21,24,0.34)';
      ctx.strokeRect(btn.x + 0.5, btn.y + 4.5, btn.w - 1, btn.h - 9);
      if (bf) paintFocusFrame(ctx, btn.x, btn.y + 4, btn.w, btn.h - 8);
      ctx.fillStyle = pal.ink;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5);
    }
  }
  for (const th of lay.roomThings || []) {
    ctx.strokeStyle = 'rgba(20,21,24,0.18)';
    ctx.beginPath(); ctx.moveTo(th.x, th.y + th.h); ctx.lineTo(th.x + th.w, th.y + th.h); ctx.stroke();
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 13px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, th.label, th.x + 8, th.y + th.h * 0.5, Math.max(40, th.w - 178));
    /** @type {Array<[HudTraySlotBtn | null, string, string, string]>} */
    const thBtns = [
      [th.adjustBtn, '#1649a4', pal.ink, 'tray:mix:adj:' + th.slot],
      [th.takeBtn, '#741614', pal.ink, 'tray:mix:take:' + th.slot],
    ];
    for (const [b, bg, fg, fid] of thBtns) {
      if (!b) continue;
      ctx.fillStyle = bg;
      ctx.fillRect(b.x, b.y + 4, b.w, b.h - 8);
      ctx.strokeStyle = 'rgba(20,21,24,0.28)';
      ctx.strokeRect(b.x + 0.5, b.y + 4.5, b.w - 1, b.h - 9);
      if (fId === fid) paintFocusFrame(ctx, b.x, b.y + 4, b.w, b.h - 8);
      ctx.fillStyle = fg;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
  }

  // ---- Film editing table (NO empty-state text; large Add camera card leaves top clear for 3D camera!)
  for (const a of lay.actions || []) {
    const af = fId === 'tray:act:' + a.id;
    const ay = a.y + 4, ah = a.h - 8;
    ctx.fillStyle = a.large ? '#e8dfc9' : pal.ivoryTag;
    ctx.fillRect(a.x, ay, a.w, ah);
    ctx.strokeStyle = 'rgba(20,21,24,0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(a.x + 0.5, ay + 0.5, a.w - 1, ah - 1);
    if (af) paintFocusFrame(ctx, a.x, ay, a.w, ah);
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 ${a.large ? 14 : 12}px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textY = a.large ? (ay + ah - 18) : (ay + ah * 0.5);
    L.fitText(ctx, a.label, a.x + a.w * 0.5, textY, a.w - 14);
  }
  for (const c of lay.cameras || []) {
    ctx.strokeStyle = 'rgba(20,21,24,0.18)';
    ctx.beginPath(); ctx.moveTo(c.x, c.y + c.h); ctx.lineTo(c.x + c.w, c.y + c.h); ctx.stroke();
    ctx.fillStyle = pal.plateInk;
    ctx.font = `700 13px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    L.fitText(ctx, `${c.label}  ·  ${c.lens}`, c.x + 8, c.y + c.h * 0.5, Math.max(40, c.w - 170));
    /** @type {Array<[HudTraySlotBtn, string]>} */
    const camBtns = [[c.lookBtn, 'tray:cam:look:' + c.slot], [c.adjustBtn, 'tray:cam:adj:' + c.slot]];
    for (const [b, fid] of camBtns) {
      const bf = fId === fid;
      ctx.fillStyle = b === c.adjustBtn ? '#1649a4' : pal.ivoryTag;
      ctx.fillRect(b.x, b.y + 4, b.w, b.h - 8);
      ctx.strokeStyle = 'rgba(20,21,24,0.26)';
      ctx.strokeRect(b.x + 0.5, b.y + 4.5, b.w - 1, b.h - 9);
      if (bf) paintFocusFrame(ctx, b.x, b.y + 4, b.w, b.h - 8);
      ctx.fillStyle = b === c.adjustBtn ? pal.ink : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
  }

  // ---- Bound Score: ink on cream rag paper (NO heavy black fill!), warm lamp + rule marks active
  for (const p of lay.parts || []) {
    const pf = fId === 'tray:part:' + p.index;
    const px = p.x, py = p.y + 3, pw = p.w, ph = p.h - 6;
    ctx.fillStyle = p.active ? '#f8f2e4' : '#ece3d0';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = p.active ? '#b64a06' : 'rgba(20,21,24,0.22)';
    ctx.lineWidth = p.active ? 1.5 : 1;
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    if (p.active) {
      ctx.fillStyle = '#d9691c';
      ctx.fillRect(px, py + ph - 4, pw, 4);
    }
    if (p.large) {
      // Engraved five-line musical stave across the large single-part cream sheet
      ctx.strokeStyle = 'rgba(20,21,24,0.16)';
      ctx.lineWidth = 1;
      for (let s = 0; s < 5; ++s) {
        const sy = py + ph * 0.24 + s * 7;
        ctx.beginPath(); ctx.moveTo(px + 22, sy); ctx.lineTo(px + pw - 22, sy); ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.plateInk;
      ctx.font = `700 24px ${L.FONT_FAMILY}`;
      L.fitText(ctx, p.name, px + pw * 0.5, py + ph * 0.56, pw - 36);
      ctx.fillStyle = pal.plateMuted;
      ctx.font = `600 15px ${L.FONT_FAMILY}`;
      L.fitText(ctx, p.barsLabel, px + pw * 0.5, py + ph * 0.76, pw - 36);
    } else {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.plateInk;
      ctx.font = `700 15px ${L.FONT_FAMILY}`;
      L.fitText(ctx, p.name, px + 14, py + ph * 0.38, pw - 36);
      ctx.fillStyle = pal.plateMuted;
      ctx.font = `600 12px ${L.FONT_FAMILY}`;
      L.fitText(ctx, p.barsLabel, px + 14, py + ph * 0.72, pw - 36);
    }
    if (pf) paintFocusFrame(ctx, px, py, pw, ph);
  }

  // ---- Pager
  if (lay.pager) {
    const { prev, next, page, pageCount } = lay.pager;
    /** @type {Array<[HudTrayPagerBtn, string]>} */
    const pagerBtns = [[prev, 'tray:prev'], [next, 'tray:next']];
    for (const [b, fid] of pagerBtns) {
      ctx.fillStyle = b.disabled ? 'rgba(180,170,152,0.24)' : pal.ivoryTag;
      ctx.fillRect(b.x, b.y + 5, b.w, b.h - 10);
      ctx.strokeStyle = 'rgba(20,21,24,0.22)';
      ctx.strokeRect(b.x + 0.5, b.y + 5.5, b.w - 1, b.h - 11);
      if (fId === fid) paintFocusFrame(ctx, b.x, b.y + 5, b.w, b.h - 10);
      ctx.fillStyle = b.disabled ? 'rgba(120,115,108,0.5)' : pal.plateInk;
      ctx.font = `700 12px ${L.FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5);
    }
    if (!isBook && !isConsole) {
      // Compact oiled-walnut pill behind page counter on Sample drawer (>= 12:1 contrast)
      ctx.fillStyle = '#321e12';
      ctx.fillRect(w * 0.5 - 32, prev.y + 10, 64, prev.h - 20);
    }
    ctx.fillStyle = (isBook || isConsole) ? pal.plateMuted : pal.ink;
    ctx.font = `700 12px ${L.FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${page + 1} / ${pageCount}`, w * 0.5, prev.y + prev.h * 0.5);
  }

  // ---- Cut clean transparent openings for proof-book & drawn-synth photographs LAST so nothing opaque paints over them!
  if (lay.kind === 'rooms' || lay.kind === 'add') {
    for (const c of lay.cells) {
      if (lay.kind === 'add' && !c.imgPath) continue;
      const r = photoRect(c);
      ctx.clearRect(r.x, r.y, r.w, r.h);
    }
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} _w
 * @param {number} _h
 * @param {HudPalette} pal
 * @param {HudTrayLayout} lay
 */
function paintKeyOverlay(ctx, _w, _h, pal, lay) {
  const Choice = root.S88HudChoice;
  if (!Choice) return;
  for (const it of lay.controls || []) {
    if (it.type === 'choice' && !it.lever) Choice.paintKeyCaps(ctx, it, it.marks || [], pal, { value: it.value ?? 0 });
  }
}

/**
 * Emit one of the eight large, brightly lit 3D silhouettes in the touring case.
 * @param {HudEmitFn} emit
 * @param {string} id
 * @param {number} cx
 * @param {number} cy
 * @param {number} cw
 * @param {number} ch
 * @param {number} spinAngle
 * @param {number} reelSpin
 */
function emitSectionSilhouette(emit, id, cx, cy, cw, ch, spinAngle, reelSpin) {
  const w = cw * 0.72;
  const h = ch * 0.54;
  const by = cy + ch * 0.10;
  const bz = -0.95;

  emit('box', 'dark', [0.06, 0.008, 0.012], {
    x: cx + 0.18, y: by - 0.22, z: -1.66, size: [w * 0.96, h * 0.88, 0.08],
  }, 0);

  if (id === 'add') {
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
    emit('box', 'damperFelt', [0.52, 0.06, 0.07], {
      x: cx, y: by + h * 0.34, z: bz + 0.18, roll: 0.26, size: [w * 0.92, h * 0.08, 0.18],
    }, 0);
  } else if (id === 'rooms') {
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
      emit('box', 'lamp', [0.96, 0.76, 0.44], {
        x: cx + c.dx - pw * 0.12, y: by + c.dy + ph * 0.16, z: bz + c.dz + 0.14, tip: c.rot, size: [pw * 0.28, ph * 0.22, 0.04],
      }, 0.55);
    }
  } else if (id === 'room') {
    const M = hudMat();
    const wells = 7;
    const depths = [0.22, 0.62, 0.88, 0.36, 0.88, 0.62, 0.22];
    const sw = (w * 0.86) / wells;
    emit('box', 'walnut', M.walnut, {
      x: cx, y: by, z: bz - 0.24, size: [w * 0.92, h * 0.88, 0.28],
    }, 0);
    for (let i = 0; i < wells; ++i) {
      const sx = cx - w * 0.43 + (i + 0.5) * sw;
      const d = (depths[i] ?? 0.5) * 0.92;
      const tone = i % 2 ? M.beech : M.beechDark;
      emit('box', 'beech', tone, {
        x: sx, y: by, z: bz - 0.10 + d * 0.5, size: [sw * 0.82, h * 0.78, d],
      }, 0);
    }
  } else if (id === 'mix') {
    emit('box', 'aluminium', [0.76, 0.68, 0.54], {
      x: cx, y: by, z: bz - 0.14, size: [w * 0.88, h * 0.88, 0.20],
    }, 0);
    const pos = [-0.22, 0.24, -0.02];
    for (let i = 0; i < 3; ++i) {
      const fx = cx + (i - 1) * (w * 0.26);
      emit('box', 'dark', [0.03, 0.032, 0.036], { x: fx, y: by, z: bz, size: [0.18, h * 0.72, 0.12] }, 0);
      const capY = by + (pos[i] ?? 0) * h * 0.52;
      emit('box', 'ivorySubstitute', [0.94, 0.90, 0.82], { x: fx, y: capY, z: bz + 0.24, size: [w * 0.18, h * 0.22, 0.36] }, 0);
      emit('box', 'enamel', [0.10, 0.34, 0.78], { x: fx, y: capY, z: bz + 0.44, size: [w * 0.16, h * 0.06, 0.08] }, 0.18);
    }
  } else if (id === 'film') {
    const r = Math.min(w, h) * 0.46;
    const rot = (reelSpin || 0) + spinAngle * 0.18;
    emit('disc', 'aluminium', [0.76, 0.78, 0.80], {
      x: cx, y: by, z: bz - 0.18, roll: Math.PI * 0.5, size: [r, 0.12, r],
    }, 0);
    emit('disc', 'dark', [0.06, 0.055, 0.05], {
      x: cx, y: by, z: bz, roll: Math.PI * 0.5, size: [r * 0.80, 0.32, r * 0.80],
    }, 0);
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
    const bw = w * 0.68, bh = h * 0.84;
    emit('box', 'ivorySubstitute', [0.92, 0.88, 0.79], {
      x: cx + bw * 0.05, y: by, z: bz - 0.06, tip: -0.06, size: [bw, bh, 0.42],
    }, 0);
    emit('box', 'dark', [0.14, 0.08, 0.07], {
      x: cx - bw * 0.42, y: by + 0.02, z: bz + 0.02, tip: -0.06, size: [bw * 0.18, bh * 1.02, 0.48],
    }, 0);
    for (let i = 0; i < 4; ++i) {
      emit('box', 'dark', [0.18, 0.17, 0.16], {
        x: cx + bw * 0.10, y: by + bh * (0.20 - i * 0.12), z: bz + 0.18, tip: -0.06, size: [bw * 0.56, 0.07, 0.04],
      }, 0);
    }
    emit('box', 'damperFelt', [0.56, 0.08, 0.09], {
      x: cx + bw * 0.16, y: by - bh * 0.48, z: bz + 0.10, tip: 0.12, size: [0.18, bh * 0.34, 0.06],
    }, 0);
  } else if (id === 'throw') {
    // A brick with its three holes, and a tennis ball in front of it.
    const bw = w * 0.74, bh = h * 0.56;
    emit('box', 'enamel', [0.52, 0.19, 0.11], {
      x: cx - bw * 0.08, y: by, z: bz, tip: 0.14, size: [bw, bh, 0.62],
    }, 0);
    for (let i = -1; i <= 1; ++i) emit('disc', 'dark', [0.10, 0.035, 0.022], {
      x: cx - bw * 0.08 + i * bw * 0.27, y: by + i * bw * 0.038, z: bz + 0.30, roll: Math.PI * 0.5, size: [bh * 0.20, 0.5, bh * 0.20],
    }, 0);
    const r = Math.min(w, h) * 0.24;
    emit('led', 'damperFelt', [0.72, 0.84, 0.16], {
      x: cx + w * 0.30, y: by - h * 0.22, z: bz + 0.46, roll: Math.PI * 0.5, size: [r, r, r],
    }, 0);
  } else if (id === 'transform') {
    // Notes on a grid, and the same notes turned over.
    const n = 4, step = w * 0.84 / (n * 2 + 1);
    emit('box', 'dark', [0.05, 0.052, 0.058], { x: cx, y: by, z: bz - 0.14, size: [w * 0.94, h * 0.92, 0.24] }, 0);
    for (let i = 0; i < n * 2; ++i) {
      const turned = i >= n, at = (turned ? n * 2 - 1 - i : i) / (n - 1) - 0.5;
      emit('box', 'enamel', turned ? [0.95, 0.60, 0.20] : [0.20, 0.46, 0.86], {
        x: cx - w * 0.42 + (i + (turned ? 1.5 : 0.5)) * step, y: by + at * h * 0.62, z: bz + 0.10, size: [step * 0.84, h * 0.15, 0.22],
      }, 0.12);
    }
    emit('box', 'aluminium', [0.80, 0.82, 0.84], { x: cx, y: by, z: bz + 0.06, size: [0.07, h * 0.84, 0.10] }, 0);
  }
}

/**
 * Emit a compact 3D studio cinema camera for the Editing table's Add camera button.
 * @param {HudEmitFn} emit
 * @param {number} cx
 * @param {number} cy
 * @param {number} cw
 * @param {number} ch
 */
function emitSmallCamera(emit, cx, cy, cw, ch) {
  const s = Math.min(cw * 0.46, ch * 0.42);
  const bz = 0.26;
  // Matte black body + aluminium top magazine + brass lens barrel
  emit('box', 'blackLacquer', [0.07, 0.075, 0.085], {
    x: cx - s * 0.14, y: cy, z: bz, turn: 0.35, size: [s * 0.92, s * 0.62, s * 0.56],
  }, 0);
  emit('disc', 'aluminium', [0.76, 0.78, 0.80], {
    x: cx - s * 0.24, y: cy + s * 0.44, z: bz, roll: Math.PI * 0.5, size: [s * 0.26, 0.16, s * 0.26],
  }, 0);
  emit('disc', 'aluminium', [0.76, 0.78, 0.80], {
    x: cx + s * 0.06, y: cy + s * 0.44, z: bz, roll: Math.PI * 0.5, size: [s * 0.26, 0.16, s * 0.26],
  }, 0);
  emit('nut', 'brass', [0.84, 0.64, 0.30], {
    x: cx + s * 0.40, y: cy, z: bz + 0.12, tip: Math.PI * 0.5, turn: 0.35, size: [s * 0.24, s * 0.24, s * 0.42],
  }, 0);
}

/**
 * Emit the 3D touring flight case (front door) OR the chosen studio object
 * emerging forward while the touring case recedes gently beneath it.
 * @param {HudEmitFn} emit
 * @param {HudTrayLayout} lay
 * @param {number} scale
 * @param {number} openProg
 * @param {number} trayProg
 * @param {number} spinAngle
 * @param {WebGLTexture | null} faceTex
 * @param {WebGLTexture | null} keyTex
 * @param {HudEmitMiniFn | null} emitMini
 * @param {((id: string) => HudPicture | null) | null} thumbFor
 * @param {HudTrayUiState} [uiState]
 */
function emit3d(emit, lay, scale, openProg, trayProg, spinAngle, faceTex, keyTex, emitMini, thumbFor, uiState = {}) {
  const pw = lay.w * scale;
  const ph = lay.h * scale;
  const wallT = 0.54;
  const rim = 0.38;
  const cavDepth = 2.3;
  const slideX = (1 - trayProg) * pw * 0.14 + (uiState.swipePx || 0) * scale;

  const M = hudMat();

  // =========================================================================
  // A. FRONT DOOR ONLY: Shallow black textured vinyl touring flight case
  // =========================================================================
  if (lay.kind === 'lid') {
    emit('box', 'dark', [0.012, 0.013, 0.016], {
      x: 0.45, y: -0.70, z: -cavDepth - 0.95, size: [pw + (wallT + rim) * 2.5, ph + (wallT + rim) * 2.5, 0.16],
    }, 0);

    const lidH = Math.min(ph * 0.34, 7.6);
    const lidPitch = -0.34 * openProg;
    const lidY = ph * 0.5 + wallT + lidH * 0.42;
    const lidZ = -cavDepth * 0.55 - 0.6;
    emit('box', 'dark', [0.042, 0.045, 0.050], {
      x: 0, y: lidY, z: lidZ - 0.28, roll: lidPitch, size: [pw + wallT * 2, lidH, 0.42],
    }, 0);
    emit('box', 'aluminium', [0.70, 0.72, 0.75], {
      x: 0, y: lidY + lidH * 0.50, z: lidZ - 0.14, roll: lidPitch, size: [pw + (wallT + rim) * 2, 0.32, 0.52],
    }, 0);
    emit('box', 'damperFelt', M.oxblood, {
      x: 0, y: lidY - 0.04, z: lidZ - 0.04, roll: lidPitch, size: [pw - 0.2, lidH - 0.4, 0.18],
    }, 0);
    for (const sx of [-0.28, 0, 0.28]) {
      emit('box', 'damperFelt', M.oxbloodShade, {
        x: pw * sx, y: lidY - 0.10, z: lidZ + 0.06, roll: lidPitch, size: [pw * 0.22, lidH * 0.56, 0.08],
      }, 0);
    }
    emit('box', 'dark', [0.05, 0.052, 0.058], {
      x: 0, y: lidY + lidH * 0.58, z: lidZ - 0.10, roll: lidPitch, size: [pw * 0.22, 0.34, 0.36],
    }, 0);
    emit('box', 'lamp', [1.0, 0.84, 0.56], {
      x: 0, y: ph * 0.5 + wallT * 0.35, z: -0.35, size: [pw * 0.76, 0.16, 0.16],
    }, 1.35 * openProg);

    emit('box', 'dark', [0.038, 0.040, 0.046], {
      x: 0, y: 0, z: -cavDepth - 0.38, size: [pw + wallT * 2, ph + wallT * 2, 0.36],
    }, 0);
    emit('box', 'damperFelt', M.oxblood, {
      x: 0, y: 0, z: -cavDepth, size: [pw - 0.12, ph - 0.12, 0.34],
    }, 0);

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

    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      emit('box', 'aluminium', [0.84, 0.86, 0.88], {
        x: a * (pw * 0.5 + wallT + rim * 0.5), y: b * (ph * 0.5 + wallT + rim * 0.5), z: 0.32, size: [1.1, 1.1, 0.62],
      }, 0);
    }
    const catchSpring = (1 - openProg) * 0.35;
    for (const s of [-0.26, 0.26]) {
      emit('box', 'aluminium', [0.84, 0.86, 0.88], {
        x: pw * s, y: ph * 0.5 + wallT + rim * 0.42, z: 0.22, size: [1.45, 0.52, 0.64],
      }, 0);
      emit('box', 'aluminium', [0.86, 0.88, 0.90], {
        x: pw * s, y: -ph * 0.5 - wallT - rim * 0.55 - openProg * 0.14, z: 0.34,
        roll: 0.28 * openProg - catchSpring, size: [1.55, 0.54, 0.68],
      }, 0);
    }

    for (const c of lay.cells) {
      const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale;
      const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
      const cw = (c.w - 4) * scale;
      const ch = (c.h - 4) * scale;
      const hover = uiState.hoverId === c.id || uiState.focusId === c.id;
      emit('box', 'damperFelt', hover ? M.oxbloodHover : M.oxbloodBay, {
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
  // B. EMERGING STUDIO OBJECTS (touring case recedes softly behind & beneath)
  // =========================================================================
  emit('box', 'dark', [0.028, 0.030, 0.034], {
    x: 0, y: -0.9, z: -cavDepth - 2.6, size: [pw * 0.94, ph * 0.90, 0.26],
  }, 0);
  emit('box', 'damperFelt', M.oxbloodShade, {
    x: 0, y: -0.9, z: -cavDepth - 2.42, size: [pw * 0.90, ph * 0.86, 0.10],
  }, 0);

  const Slide = root.S88HudSlide;
  const Switch = root.S88HudSwitch;
  const Choice = root.S88HudChoice;

  // ---- 1. Proof Book (`rooms`) & Bound Score (`songs`)
  if (lay.kind === 'rooms' || lay.kind === 'songs') {
    const coverCol = lay.kind === 'rooms' ? [0.11, 0.10, 0.095] : [0.16, 0.07, 0.065];
    emit('box', 'dark', [0.014, 0.014, 0.016], {
      x: 0.55, y: -0.65, z: -1.65, size: [pw + 1.4, ph + 1.2, 0.16],
    }, 0);
    emit('box', 'dark', coverCol, {
      x: 0, y: 0, z: -1.05, size: [pw + 0.72, ph + 0.54, 0.44],
    }, 0);
    if (lay.pager && !lay.pager.next.disabled) {
      emit('box', 'ivorySubstitute', [0.90, 0.86, 0.76], {
        x: pw * 0.5 + 0.24, y: -0.05, z: -0.58, size: [0.52, ph - 0.36, 0.36],
      }, 0);
      emit('box', 'ivorySubstitute', [0.94, 0.90, 0.82], {
        x: pw * 0.5 + 0.12, y: -0.02, z: -0.44, size: [0.46, ph - 0.22, 0.26],
      }, 0);
    }
    emit('box', 'ivorySubstitute', [0.93, 0.89, 0.81], {
      x: 0, y: 0, z: -0.42, size: [pw - 0.10, ph - 0.10, 0.52],
    }, 0);
    if (lay.kind === 'rooms' || lay.parts.length > 1) {
      emit('box', 'dark', [0.18, 0.16, 0.14], {
        x: 0, y: 0, z: -0.14, size: [0.22, ph - 0.16, 0.08],
      }, 0);
    }

    if (lay.kind === 'rooms') {
      const bend = clamp((uiState.swipePx || 0) / Math.max(120, lay.w), -0.35, 0.35) * 0.32;
      for (const c of lay.cells) {
        const r = photoRect(c);
        const cx = (r.x + r.w * 0.5 - lay.w * 0.5) * scale + slideX * 0.65;
        const cy = (lay.h * 0.5 - (r.y + r.h * 0.5)) * scale;
        const rw = r.w * scale;
        const rh = r.h * scale;
        const photo = thumbFor?.(c.id);

        emit('box', 'dark', [0.12, 0.11, 0.10], {
          x: cx, y: cy, z: -0.06, turn: bend, size: [rw + 0.10, rh + 0.10, 0.06],
        }, 0);
        if (photo?.tex) {
          emit('quad', 'print', [1, 1, 1], {
            x: cx, y: cy, z: 0.02, turn: bend, size: [rw, rh, 1],
          }, 1.04, photo.tex);
        } else {
          const wallCol = WALL_COL[c.wall || 'WOOD'] || /** @type {HudColor} */ (WALL_COL.WOOD);
          emit('box', 'wood', wallCol, {
            x: cx, y: cy, z: -0.02, turn: bend, size: [rw, rh, 0.06],
          }, 0);
        }
      }
    } else if (lay.kind === 'songs') {
      // Warm glowing orange indicator jewel on the active / playing score part
      for (const p of lay.parts || []) {
        if (!p.active) continue;
        const lx = (p.x + p.w - 16 - lay.w * 0.5) * scale;
        const ly = (lay.h * 0.5 - (p.y + (p.large ? 22 : p.h * 0.5))) * scale;
        emit('led', 'lamp', [1.0, 0.52, 0.14], {
          x: lx, y: ly, z: 0.14, size: [6 * scale, 6 * scale, 6 * scale],
        }, 1.05);
      }
    }

    if (faceTex) {
      emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: 0.08, size: [pw, ph, 1] }, 1.0, faceTex);
    }
    return;
  }

  // ---- 2. Sample drawer (`add`): rich walnut box on beech runners, Round 4 slate-grey felt, fitted 3/4 instruments
  if (lay.kind === 'add') {
    emit('box', 'dark', [0.014, 0.014, 0.016], {
      x: 0.5, y: -0.65, z: -cavDepth - 0.85, size: [pw + 1.8, ph + 1.6, 0.16],
    }, 0);
    for (const s of [-1, 1]) {
      emit('box', 'beech', M.beech, {
        x: s * (pw * 0.5 + wallT + 0.32), y: 0, z: -1.15, size: [0.36, ph * 0.86, 0.55],
      }, 0);
    }
    emit('box', 'walnut', M.walnut, {
      x: 0, y: 0, z: -cavDepth - 0.30, size: [pw + wallT * 2, ph + wallT * 2, 0.34],
    }, 0);
    emit('box', 'damperFelt', M.drawerFelt, {
      x: 0, y: 0, z: -cavDepth, size: [pw - 0.12, ph - 0.12, 0.30],
    }, 0);
    // Deep oiled walnut header rail behind "Sample drawer" title (>= 12:1 contrast with #f6f2e8!)
    emit('box', 'walnut', M.walnutDark, {
      x: 0, y: ph * 0.5 - lay.headH * 0.5 * scale, z: -0.22, size: [pw - 0.06, lay.headH * scale, 0.42],
    }, 0);
    const wallZ = (-cavDepth + 0.40) * 0.5;
    const wallD = cavDepth + 0.40;
    for (const s of [-1, 1]) {
      emit('box', 'walnut', M.walnut, {
        x: s * (pw * 0.5 + wallT * 0.5), y: 0, z: wallZ, size: [wallT, ph + wallT * 2, wallD],
      }, 0);
      emit('box', 'walnut', M.walnut, {
        x: 0, y: s * (ph * 0.5 + wallT * 0.5), z: wallZ, size: [pw + wallT * 2, wallT, wallD],
      }, 0);
    }
    emit('box', 'brass', [0.84, 0.64, 0.30], {
      x: 0, y: -ph * 0.5 - wallT - 0.24, z: 0.22, size: [pw * 0.18, 0.30, 0.44],
    }, 0);

    // Three-quarter instruments strictly fitted inside each recess (>= 6% margin, feet above ivory nameplate)
    for (const c of lay.cells) {
      const cx = (c.x + c.w * 0.5 - lay.w * 0.5) * scale + slideX;
      const cy = (lay.h * 0.5 - (c.y + c.h * 0.5)) * scale;
      const cw = (c.w - 6) * scale;
      const ch = (c.h - 6) * scale;
      const hover = uiState.hoverId === c.id || uiState.focusId === c.id;
      const singer = typeof c.args?.singer === 'number' ? c.args.singer : undefined;
      const fit = fitMini(c, c, lay, scale, 46.5, uiState.miniBounds || null);
      // Warm slate-grey recessed bay
      emit('box', 'damperFelt', hover ? M.drawerHover : M.drawerBay, {
        x: cx, y: cy + ch * 0.06, z: -1.96, size: [cw * 0.96, ch * 0.78, 0.12],
      }, 0);
      if (c.imgPath) {
        const r = photoRect(c);
        const px = (r.x + r.w * 0.5 - lay.w * 0.5) * scale + slideX;
        const py = (lay.h * 0.5 - (r.y + r.h * 0.5)) * scale;
        const rw = r.w * scale;
        const rh = r.h * scale;
        const frontPic = thumbFor?.(c.imgPath);
        emit('box', 'dark', [0.06, 0.064, 0.070], {
          x: px, y: py, z: -0.08, size: [rw + 0.08, rh + 0.08, 0.08],
        }, 0);
        if (frontPic?.tex) {
          emit('quad', 'print', [1, 1, 1], {
            x: px, y: py, z: 0.02, size: [rw, rh, 1],
          }, 1.02, frontPic.tex);
        } else if (emitMini) {
          emitMini(c.repKind || 'synth', fit.mx + slideX, fit.my, fit.mz, fit.sc, fit.yaw, fit.tilt, fit.crop, singer);
        }
        continue;
      }
      // Grounded contact shadow directly under the 3D miniature
      if (lay.shelf !== 'singers') emit('disc', 'dark', [0.04, 0.045, 0.05], {
        x: fit.mx + slideX + 0.12, y: fit.my + 0.04, z: fit.mz - 0.10, roll: fit.tilt, size: [cw * 0.28, 0.05, cw * 0.18],
      }, 0);
      if (emitMini) {
        emitMini(c.repKind || c.id, fit.mx + slideX, fit.my, fit.mz, fit.sc, fit.yaw, fit.tilt, fit.crop, singer);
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
  emit('box', 'aluminium', CONSOLE_TINT, {
    x: 0, y: 0, z: -0.56, size: [pw, ph, 0.92],
  }, 0);
  for (const s of [-1, 1]) {
    emit('box', 'walnut', M.walnut, {
      x: s * (pw * 0.5 + 0.42), y: 0, z: -0.48, size: [0.82, ph + 0.52, 1.18],
    }, 0);
  }
  emit('box', 'walnut', M.walnutDark, {
    x: 0, y: ph * 0.5 - lay.headH * 0.5 * scale, z: -0.10, size: [pw, lay.headH * scale, 0.24],
  }, 0);

  if (lay.kind === 'film') {
    for (const s of [-1, 1]) {
      emit('nut', 'brass', [0.84, 0.64, 0.30], {
        x: s * (pw * 0.5 - 0.48), y: -0.2, z: 0.12, size: [0.55, 0.55, 0.38],
      }, 0);
    }
    // Small 3D camera sitting on the large Add camera button when no cameras stand in the room yet
    const addAct = lay.actions.find(a => a.large && a.id === 'add-camera');
    if (addAct) {
      const ax = (addAct.x + addAct.w * 0.5 - lay.w * 0.5) * scale;
      const ay = (lay.h * 0.5 - (addAct.y + addAct.h * 0.40)) * scale;
      emitSmallCamera(emit, ax, ay, addAct.w * scale, addAct.h * scale);
    }
  }

  if (lay.kind === 'room' && lay.controls.length) {
    for (const it of lay.controls) {
      if (it.type === 'choice' && Choice) {
        const marks = it.marks || [];
        Choice.emit3d(emit, it, marks, lay.w, lay.h, scale, {
          focusIndex: marks.findIndex((_,i) => uiState.focusId === `tray:room:${it.id}:${i}`),
          value: it.value ?? 0, hoverIndex: uiState.hoverId === it.id ? (uiState.hoverChoice ?? -1) : -1,
        });
      } else if (it.type === 'switch' && Switch) {
        const on = (it.value ?? 0) > 0;
        Switch.emit3d(emit, it, lay.w, lay.h, scale, {
          on, pos: on ? 1 : 0, hover: uiState.hoverId === it.id,
        });
      } else if (it.type === 'slide' && Slide) {
        Slide.emit3d(emit, it, lay.w, lay.h, scale, {
          value: it.value ?? 0, def: it.def, hover: uiState.hoverId === it.id, active: uiState.dragId === it.id,
        });
      }
    }
  }

  if (lay.kind === 'mix' && lay.strips.length) {
    for (const st of lay.strips) {
      if (Slide) {
        Slide.emit3d(emit, st.slide, lay.w, lay.h, scale, {
          value: st.level, max: st.slide.max, def: st.slide.def, hover: uiState.hoverId === st.id, active: uiState.dragId === st.id, sound: false,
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

  if (faceTex) {
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: 0.04, size: [pw, ph, 1] }, 1.0, faceTex);
  }
  if (keyTex && lay.hasChoices) {
    const kz = (Choice?.KEY_FRONT_Z || 0.44) + 0.04;
    emit('quad', 'printAlpha', [1, 1, 1], { x: 0, y: 0, z: kz, size: [pw, ph, 1] }, 1.0, keyTex);
  }
}

root.S88HudTray = {
  MIN_TARGET, SECTIONS, SHELVES, ROOM_FOLDERS, WALL_IDS, WALL_MARKS, STYLE_IDS,
  ROOM_PRESETS, BARS_VALUES, MINI_FOCUS,
  photoRect, titleSurfaceHex, bestTurn, fitMini,
  shelfOf, addShelves, roomBoxes, roomFolders, roomControls, roomThingList, mixStrips, filmData, songsData,
  layout, hit, paintFace, paintKeyOverlay, emit3d,
};
})(typeof window !== 'undefined' ? window : globalThis);
