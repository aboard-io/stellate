// STELLATE 88 — Multi-Layer Video Scene Compositor Engine (window.S88VideoEngine)
// Powers the collapsible Video Track Editor mounted directly above the audio tracks.
// Composites 4 layers (L1 TOP .. L4 BG) of live VSE-88 hardware synth (vse88.wasm),
// 2D shapes, 3D perspective-projected meshes, typography, photos, and audio-reactive scopes,
// with Start->End keyframe animation and 21 feathered/bordered scene-to-scene fades & wipes.
(function (root) {
'use strict';

const W = 384;
const H = 216;
const MW = 192; // Ramp mask resolution (upscaled smoothly to 384x216 for 60fps)
const MH = 108;

const VSE_GENS = [
  'BARS', 'PLASMA', 'CYCLE', 'TUNNEL', 'STARS',
  'NOISE', 'CUBE', 'WORDS', 'CLIP', 'GRID',
  'SWOOP', 'GLOBE', 'FLARE', 'LASER', 'USER'
];

const BLEND_MODES = ['NORMAL', 'ADD', 'SCREEN', 'MULTIPLY', 'DIFFERENCE'];
const STYLE_MODES = ['FILL', 'OUTLINE', 'NEON', 'WIRE'];
const REACT_MODES = ['OFF', 'SCALE', 'GLOW', 'SPIN', 'OPAC'];
const EASE_MODES = ['LINEAR', 'EASE IN', 'EASE OUT', 'SMOOTH', 'BOUNCE', 'STEP'];
const WIPE_IN_MODES = ['NONE', 'LEFT', 'RIGHT', 'UP', 'DOWN', 'IRIS', 'BLINDS'];
const FONT_MODES = ['SANS', 'WIDE', 'SERIF', 'MONO', 'TECH', 'STENCIL', 'ROUND'];
const LOOK_MODES = ['CHROME', 'NEON', 'SOLID', 'SHADOW', 'OUTLINE'];

const TRANS_MODES = [
  { id: 'CUT', label: 'CUT', icon: '┃', cat: 'Cut' },
  { id: 'CROSSFADE', label: 'CROSSFADE', icon: '◐', cat: 'Fade' },
  { id: 'DIP BLACK', label: 'DIP BLACK', icon: '●', cat: 'Fade' },
  { id: 'DIP WHITE', label: 'DIP WHITE', icon: '○', cat: 'Fade' },
  { id: 'WIPE L', label: 'WIPE L', icon: '◧', cat: 'Wipe' },
  { id: 'WIPE R', label: 'WIPE R', icon: '◨', cat: 'Wipe' },
  { id: 'WIPE U', label: 'WIPE U', icon: '⬒', cat: 'Wipe' },
  { id: 'WIPE D', label: 'WIPE D', icon: '⬓', cat: 'Wipe' },
  { id: 'WIPE DIAG', label: 'WIPE DIAG', icon: '◩', cat: 'Wipe' },
  { id: 'IRIS IN', label: 'IRIS IN', icon: '◎', cat: 'Shape' },
  { id: 'IRIS OUT', label: 'IRIS OUT', icon: '◉', cat: 'Shape' },
  { id: 'DIAMOND', label: 'DIAMOND', icon: '◆', cat: 'Shape' },
  { id: 'CLOCK', label: 'CLOCK', icon: '◔', cat: 'Shape' },
  { id: 'BARN DOOR', label: 'BARN DOOR', icon: '⫶', cat: 'Wipe' },
  { id: 'BLINDS H', label: 'BLINDS H', icon: '☰', cat: 'Pattern' },
  { id: 'BLINDS V', label: 'BLINDS V', icon: '|||', cat: 'Pattern' },
  { id: 'CHECKER', label: 'CHECKER', icon: '▦', cat: 'Pattern' },
  { id: 'STAR', label: 'STAR', icon: '★', cat: 'Shape' },
  { id: 'SPIRAL', label: 'SPIRAL', icon: '◌', cat: 'Shape' },
  { id: 'SLIDE L', label: 'SLIDE L', icon: '⇇', cat: 'Motion' },
  { id: 'ZOOM', label: 'ZOOM', icon: '⊕', cat: 'Motion' },
];

const TRANS_BY_ID = Object.create(null);
for (const tm of TRANS_MODES) TRANS_BY_ID[tm.id] = tm;

const OBJ_KINDS = [
  { id: 'VSE', label: 'VSE Synth', short: 'VSE', icon: '◈', layer: 3 },
  { id: 'TEXT', label: 'Title Text', short: 'TEXT', icon: 'T', layer: 0 },
  { id: 'BOX', label: 'Box', short: 'BOX', icon: '■', layer: 1 },
  { id: 'CIRCLE', label: 'Circle', short: 'CIRC', icon: '●', layer: 1 },
  { id: 'RING', label: 'Ring', short: 'RING', icon: '◯', layer: 2 },
  { id: 'STAR', label: 'Star', short: 'STAR', icon: '★', layer: 1 },
  { id: 'POLY', label: 'Polygon', short: 'POLY', icon: '⬡', layer: 1 },
  { id: 'LINE', label: 'Beam Line', short: 'LINE', icon: '╱', layer: 2 },
  { id: 'CUBE3D', label: '3D Cube', short: 'CUBE', icon: '⬡', layer: 1 },
  { id: 'TORUS3D', label: '3D Torus', short: 'TORUS', icon: '◎', layer: 1 },
  { id: 'SPHERE3D', label: '3D Sphere', short: 'SPHR', icon: '◉', layer: 1 },
  { id: 'PYRAMID3D', label: '3D Pyramid', short: 'PYRM', icon: '▲', layer: 1 },
  { id: 'WAVE', label: 'Waveform', short: 'WAVE', icon: '∿', layer: 1 },
  { id: 'BARSEQ', label: 'FFT Bars', short: 'FFT', icon: '▂▆', layer: 2 },
  { id: 'PHOTO', label: 'Photo', short: 'PHOTO', icon: '▣', layer: 3 },
];

const SWATCH_COLORS = [
  '#ffffff', '#55ddff', '#ffbb22', '#ff44aa', '#99ff66',
  '#a78bfa', '#ff6644', '#38bdf8', '#f43f5e', '#0a0f1f',
];

const BG_COLORS = [
  '#050914', '#090318', '#02151a', '#1a0612', '#0b101e',
  '#141006', '#040f0a', '#000000',
];

let uidSeq = 1;
function uid(prefix) {
  uidSeq += 1;
  return String(prefix || 'v') + '_' + Date.now().toString(36).slice(-4) + '_' + uidSeq.toString(36);
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return n < lo ? lo : (n > hi ? hi : n);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function applyEase(mode, t) {
  const u = clamp(t, 0, 1);
  switch (mode) {
    case 'EASE IN': return u * u;
    case 'EASE OUT': return 1 - (1 - u) * (1 - u);
    case 'SMOOTH': return u * u * (3 - 2 * u);
    case 'BOUNCE': {
      const n1 = 7.5625, d1 = 2.75;
      let x = u;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
      if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
      x -= 2.625 / d1; return n1 * x * x + 0.984375;
    }
    case 'STEP': return u < 0.5 ? 0 : 1;
    default: return u;
  }
}

function blendToCanvasOp(b) {
  switch (b) {
    case 'ADD': return 'lighter';
    case 'SCREEN': return 'screen';
    case 'MULTIPLY': return 'multiply';
    case 'DIFFERENCE': return 'difference';
    default: return 'source-over';
  }
}

function defaultLayers() {
  return [
    { id: 'l1', name: 'L1 TOP', mute: false, solo: false, blend: 'NORMAL', opacity: 100 },
    { id: 'l2', name: 'L2 OBJ', mute: false, solo: false, blend: 'NORMAL', opacity: 100 },
    { id: 'l3', name: 'L3 MID', mute: false, solo: false, blend: 'SCREEN', opacity: 90 },
    { id: 'l4', name: 'L4 BG', mute: false, solo: false, blend: 'NORMAL', opacity: 100 },
  ];
}

function makePose(overrides) {
  return Object.assign({
    x: 50, y: 50, w: 42, h: 42, scale: 100, rot: 0, rx: 18, ry: 0, opacity: 100,
  }, overrides || {});
}

function makeObject(kind, layerIdx, overrides) {
  const k = OBJ_KINDS.find(d => d.id === kind) ? kind : 'BOX';
  const defLayer = OBJ_KINDS.find(d => d.id === k).layer;
  const layer = clamp(layerIdx != null ? layerIdx : defLayer, 0, 3);
  const base = {
    id: uid('o'),
    name: OBJ_KINDS.find(d => d.id === k).label,
    layer,
    kind: k,
    visible: true,
    blend: (k === 'WAVE' || k === 'BARSEQ' || k === 'RING') ? 'SCREEN' : 'NORMAL',
    color: k === 'TEXT' ? '#ffffff' : (k === 'RING' ? '#55ddff' : (k === 'CUBE3D' ? '#ffbb22' : (k === 'TORUS3D' ? '#55ddff' : '#a78bfa'))),
    style: (k === 'RING' || k === 'LINE') ? 'NEON' : (k === 'TORUS3D' || k === 'SPHERE3D' ? 'WIRE' : 'FILL'),
    react: (k === 'RING' || k === 'CUBE3D' || k === 'TORUS3D' || k === 'SPHERE3D' || k === 'STAR') ? 'SCALE' : 'OFF',
    ease: 'SMOOTH',
    fadeIn: 0,
    fadeOut: 0,
    wipeIn: 'NONE',
    gen: 'GLOBE',
    speed: 64,
    text: 'STELLATE 88',
    font: 'WIDE',
    look: 'CHROME',
    photo: 'city-at-night.png',
    start: makePose(),
    end: makePose(),
  };

  if (k === 'VSE') {
    base.name = 'VSE ' + base.gen;
    base.start = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, opacity: 100 });
    base.end = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, opacity: 100 });
  } else if (k === 'PHOTO') {
    base.name = 'City Night';
    base.start = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 102, opacity: 85 });
    base.end = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 114, opacity: 85 });
  } else if (k === 'TEXT') {
    base.name = 'Title';
    base.start = makePose({ x: 50, y: 80, w: 80, h: 20, scale: 94, opacity: 0 });
    base.end = makePose({ x: 50, y: 78, w: 80, h: 20, scale: 100, opacity: 100 });
    base.fadeIn = 0.5;
  } else if (k === 'CUBE3D' || k === 'TORUS3D' || k === 'SPHERE3D' || k === 'PYRAMID3D') {
    base.start = makePose({ x: 50, y: 46, w: 36, h: 36, scale: 90, rot: 0, rx: 18, ry: 0, opacity: 100 });
    base.end = makePose({ x: 50, y: 46, w: 36, h: 36, scale: 115, rot: 30, rx: 52, ry: 240, opacity: 100 });
  } else if (k === 'WAVE') {
    base.color = '#99ff66';
    base.style = 'NEON';
    base.start = makePose({ x: 50, y: 50, w: 92, h: 32, scale: 100, opacity: 85 });
    base.end = makePose({ x: 50, y: 50, w: 92, h: 32, scale: 100, opacity: 85 });
  } else if (k === 'BARSEQ') {
    base.color = '#55ddff';
    base.style = 'NEON';
    base.start = makePose({ x: 50, y: 88, w: 92, h: 34, scale: 100, opacity: 80 });
    base.end = makePose({ x: 50, y: 88, w: 92, h: 34, scale: 100, opacity: 80 });
  } else if (k === 'RING') {
    base.start = makePose({ x: 50, y: 50, w: 48, h: 48, scale: 85, rot: 0, opacity: 80 });
    base.end = makePose({ x: 50, y: 50, w: 48, h: 48, scale: 118, rot: 90, opacity: 95 });
  } else if (k === 'LINE') {
    base.start = makePose({ x: 50, y: 50, w: 82, h: 4, scale: 100, rot: -12, opacity: 90 });
    base.end = makePose({ x: 50, y: 50, w: 82, h: 4, scale: 100, rot: 12, opacity: 90 });
  }

  if (overrides && typeof overrides === 'object') {
    Object.assign(base, overrides);
    if (overrides.start) base.start = makePose(overrides.start);
    if (overrides.end) base.end = makePose(overrides.end);
    if (overrides.kind === 'VSE' && !overrides.name && overrides.gen) base.name = 'VSE ' + overrides.gen;
  }
  return base;
}

function makeScene(idx, overrides) {
  const palette = ['#2563eb', '#7c3aed', '#0891b2', '#d97706', '#db2777', '#059669'];
  const n = (idx || 0) + 1;
  const sc = {
    id: uid('s'),
    name: 'SCENE ' + n,
    bars: 4,
    bg: BG_COLORS[idx % BG_COLORS.length],
    color: palette[idx % palette.length],
    trans: {
      mode: idx === 0 ? 'CUT' : 'CROSSFADE',
      beats: idx === 0 ? 1 : 2,
      soft: 24,
      border: 2,
      bcol: '#55ddff',
      angle: 35,
      rev: false,
    },
    layers: defaultLayers(),
    objects: [
      makeObject('VSE', 3, { name: 'VSE Stars', gen: 'STARS', speed: 48 }),
    ],
  };
  if (overrides && typeof overrides === 'object') {
    Object.assign(sc, overrides);
    if (overrides.trans) sc.trans = Object.assign({}, sc.trans, overrides.trans);
    if (overrides.layers) sc.layers = overrides.layers.map((l, li) => Object.assign(defaultLayers()[li], l));
  }
  return sc;
}

function createDefaultProject() {
  const s1 = makeScene(0, {
    name: 'INTRO · ORBIT',
    bars: 4,
    bg: '#050914',
    color: '#0e7490',
    trans: { mode: 'CUT', beats: 1, soft: 0, border: 0, bcol: '#55ddff', angle: 0, rev: false },
    objects: [
      makeObject('VSE', 3, { name: 'VSE Globe', gen: 'GLOBE', speed: 52, start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 90 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 100 } }),
      makeObject('RING', 2, { name: 'Orbit Ring', color: '#55ddff', style: 'NEON', react: 'SCALE', start: { x: 50, y: 50, w: 50, h: 50, scale: 82, rot: 0, opacity: 75 }, end: { x: 50, y: 50, w: 50, h: 50, scale: 118, rot: 120, opacity: 95 } }),
      makeObject('TORUS3D', 1, { name: '3D Torus', color: '#55ddff', style: 'WIRE', react: 'SCALE', start: { x: 50, y: 44, w: 40, h: 40, scale: 88, rx: 18, ry: 0, opacity: 95 }, end: { x: 50, y: 44, w: 40, h: 40, scale: 112, rx: 56, ry: 220, opacity: 100 } }),
      makeObject('TEXT', 0, { name: 'Title Card', text: 'STELLATE 88', font: 'WIDE', look: 'CHROME', fadeIn: 1, fadeOut: 0.5, start: { x: 50, y: 80, w: 80, h: 18, scale: 90, opacity: 20 }, end: { x: 50, y: 78, w: 80, h: 18, scale: 100, opacity: 100 } }),
    ],
  });

  const s2 = makeScene(1, {
    name: 'DROP · GRID',
    bars: 4,
    bg: '#12051f',
    color: '#7c3aed',
    trans: { mode: 'IRIS IN', beats: 2, soft: 20, border: 4, bcol: '#55ddff', angle: 35, rev: false },
    objects: [
      makeObject('VSE', 3, { name: 'VSE Grid', gen: 'GRID', speed: 78, start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 95 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 95 } }),
      makeObject('BARSEQ', 2, { name: 'Spectrum FFT', color: '#ff44aa', style: 'NEON', start: { x: 50, y: 88, w: 94, h: 38, scale: 100, opacity: 88 }, end: { x: 50, y: 88, w: 94, h: 38, scale: 100, opacity: 88 } }),
      makeObject('CUBE3D', 1, { name: 'Gold Cube', color: '#ffbb22', style: 'FILL', react: 'SCALE', start: { x: 50, y: 42, w: 34, h: 34, scale: 82, rx: 14, ry: 0, opacity: 100 }, end: { x: 50, y: 42, w: 34, h: 34, scale: 116, rx: 64, ry: 300, opacity: 100 } }),
      makeObject('TEXT', 0, { name: 'Drop Header', text: 'NEURAL9 LIVE', font: 'TECH', look: 'NEON', color: '#ffbb22', wipeIn: 'LEFT', fadeIn: 0.5, start: { x: 50, y: 18, w: 80, h: 16, scale: 96, opacity: 90 }, end: { x: 50, y: 18, w: 80, h: 16, scale: 104, opacity: 100 } }),
    ],
  });

  const s3 = makeScene(2, {
    name: 'DRIFT · HORIZON',
    bars: 4,
    bg: '#02151a',
    color: '#0f766e',
    trans: { mode: 'CROSSFADE', beats: 4, soft: 40, border: 0, bcol: '#ffbb22', angle: 25, rev: false },
    objects: [
      makeObject('PHOTO', 3, { name: 'City at Night', photo: 'city-at-night.png', start: { x: 50, y: 50, w: 100, h: 100, scale: 102, opacity: 88 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 118, opacity: 92 } }),
      makeObject('VSE', 2, { name: 'Plasma Veil', gen: 'PLASMA', speed: 42, blend: 'SCREEN', start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 52 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 64 } }),
      makeObject('WAVE', 1, { name: 'Live Scope', color: '#99ff66', style: 'NEON', start: { x: 50, y: 50, w: 94, h: 30, scale: 100, opacity: 92 }, end: { x: 50, y: 50, w: 94, h: 30, scale: 100, opacity: 92 } }),
      makeObject('TEXT', 0, { name: 'Horizon Text', text: 'DSP-88 · SUBMIX', font: 'ROUND', look: 'SOLID', color: '#55ddff', fadeIn: 1, fadeOut: 1, start: { x: 50, y: 82, w: 80, h: 16, scale: 95, opacity: 100 }, end: { x: 50, y: 80, w: 80, h: 16, scale: 100, opacity: 100 } }),
    ],
  });

  return {
    v: 1,
    master: { trails: 18, bloom: 30, vignette: 35, scan: false, guides: true },
    scenes: [s1, s2, s3],
  };
}

function normalizeProject(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.scenes) || raw.scenes.length === 0) {
    return createDefaultProject();
  }
  const m = raw.master && typeof raw.master === 'object' ? raw.master : {};
  const master = {
    trails: clamp(m.trails != null ? m.trails : 18, 0, 90),
    bloom: clamp(m.bloom != null ? m.bloom : 30, 0, 100),
    vignette: clamp(m.vignette != null ? m.vignette : 35, 0, 100),
    scan: !!m.scan,
    guides: m.guides !== false,
  };
  const scenes = raw.scenes.map((sc, idx) => {
    const def = makeScene(idx);
    const t = sc && sc.trans && typeof sc.trans === 'object' ? sc.trans : {};
    const mode = TRANS_BY_ID[t.mode] ? t.mode : (idx === 0 ? 'CUT' : 'CROSSFADE');
    const layers = Array.isArray(sc && sc.layers) && sc.layers.length === 4
      ? sc.layers.map((l, li) => ({
          id: (l && l.id) || ('l' + (li + 1)),
          name: (l && l.name) || defaultLayers()[li].name,
          mute: !!(l && l.mute),
          solo: !!(l && l.solo),
          blend: BLEND_MODES.includes(l && l.blend) ? l.blend : defaultLayers()[li].blend,
          opacity: clamp(l && l.opacity != null ? l.opacity : 100, 0, 100),
        }))
      : defaultLayers();
    const objects = Array.isArray(sc && sc.objects)
      ? sc.objects.map(o => normalizeObject(o))
      : [];
    return {
      id: (sc && sc.id) || def.id,
      name: String((sc && sc.name) || def.name).slice(0, 28),
      bars: clamp(Math.round((sc && sc.bars) || 4), 1, 32),
      bg: (sc && typeof sc.bg === 'string' && sc.bg) || def.bg,
      color: (sc && typeof sc.color === 'string' && sc.color) || def.color,
      trans: {
        mode,
        beats: clamp(Number(t.beats != null ? t.beats : 2), 0.25, 16),
        soft: clamp(Number(t.soft != null ? t.soft : 24), 0, 100),
        border: clamp(Number(t.border != null ? t.border : 2), 0, 24),
        bcol: (typeof t.bcol === 'string' && t.bcol) || '#55ddff',
        angle: clamp(Number(t.angle != null ? t.angle : 35), 0, 360),
        rev: !!t.rev,
      },
      layers,
      objects,
    };
  });
  return { v: 1, master, scenes };
}

function normalizeObject(o) {
  const kind = OBJ_KINDS.some(k => k.id === (o && o.kind)) ? o.kind : 'BOX';
  const def = makeObject(kind, o && o.layer);
  const res = Object.assign(def, o || {});
  res.id = (o && o.id) || def.id;
  res.name = String((o && o.name) || def.name).slice(0, 28);
  res.kind = kind;
  res.layer = clamp(Math.round(o && o.layer != null ? o.layer : def.layer), 0, 3);
  res.visible = !o || o.visible !== false;
  res.blend = BLEND_MODES.includes(res.blend) ? res.blend : 'NORMAL';
  res.style = STYLE_MODES.includes(res.style) ? res.style : 'FILL';
  res.react = REACT_MODES.includes(res.react) ? res.react : 'OFF';
  res.ease = EASE_MODES.includes(res.ease) ? res.ease : 'SMOOTH';
  res.wipeIn = WIPE_IN_MODES.includes(res.wipeIn) ? res.wipeIn : 'NONE';
  res.font = FONT_MODES.includes(res.font) ? res.font : 'WIDE';
  res.look = LOOK_MODES.includes(res.look) ? res.look : 'CHROME';
  res.gen = VSE_GENS.includes(res.gen) ? res.gen : 'GLOBE';
  res.fadeIn = clamp(Number(res.fadeIn || 0), 0, 16);
  res.fadeOut = clamp(Number(res.fadeOut || 0), 0, 16);
  res.speed = clamp(Number(res.speed != null ? res.speed : 64), 0, 255);
  res.start = makePose(o && o.start ? o.start : def.start);
  res.end = makePose(o && o.end ? o.end : def.end);
  return res;
}

function cloneObject(obj) {
  const c = JSON.parse(JSON.stringify(obj));
  c.id = uid('o');
  c.name = String(c.name || 'Obj').slice(0, 24) + ' Copy';
  return c;
}

function cloneScene(sc) {
  const c = JSON.parse(JSON.stringify(sc));
  c.id = uid('s');
  c.name = String(c.name || 'SCENE').slice(0, 22) + ' 2';
  for (const o of (c.objects || [])) o.id = uid('o');
  return c;
}

function syncScenesToSong(proj, song) {
  if (!proj || !song || !Array.isArray(song.sections) || !song.sections.length) return proj;
  const secList = song.sections;
  const sceneMap = new Map();
  for (const sc of (song.scenes || [])) sceneMap.set(sc.id, sc);
  const next = secList.map((sec, i) => {
    const bars = Math.max(1, (sec.bars || 4) * (sec.repeat || 1));
    const ss = sceneMap.get(sec.scene);
    const sname = (ss && ss.name) || ('SCENE ' + (i + 1));
    if (i < proj.scenes.length) {
      proj.scenes[i].bars = clamp(bars, 1, 32);
      proj.scenes[i].name = sname.slice(0, 28);
      return proj.scenes[i];
    }
    const base = makeScene(i, { name: sname.slice(0, 28), bars: clamp(bars, 1, 32) });
    base.trans.mode = i % 2 === 1 ? 'IRIS IN' : 'CROSSFADE';
    base.trans.beats = 2;
    return base;
  });
  proj.scenes = next;
  return proj;
}

// ======================================================================= CACHED BUFFERS & 3D MESHES
const rt = {
  bufA: null, ctxA: null,
  bufB: null, ctxB: null,
  bufM: null, ctxM: null,
  bufT: null, ctxT: null, // trails buffer
  maskCvs: null, maskCtx: null, maskImg: null,
  vseOff: null, vseImg: null, vseLastGen: '', vseLastSpd: -1, vseLastTick: 0,
  rampCache: new Map(),
  photoCache: new Map(),
  meshCache: new Map(),
  timeSec: 0,
  lastNow: 0,
};

function ensureCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function ensureBuffers() {
  if (!rt.bufA) { rt.bufA = ensureCanvas(W, H); rt.ctxA = rt.bufA && rt.bufA.getContext('2d'); }
  if (!rt.bufB) { rt.bufB = ensureCanvas(W, H); rt.ctxB = rt.bufB && rt.bufB.getContext('2d'); }
  if (!rt.bufM) { rt.bufM = ensureCanvas(W, H); rt.ctxM = rt.bufM && rt.bufM.getContext('2d'); }
  if (!rt.bufT) { rt.bufT = ensureCanvas(W, H); rt.ctxT = rt.bufT && rt.bufT.getContext('2d'); }
  if (!rt.maskCvs) {
    rt.maskCvs = ensureCanvas(MW, MH);
    rt.maskCtx = rt.maskCvs && rt.maskCvs.getContext('2d');
    rt.maskImg = rt.maskCtx && rt.maskCtx.createImageData(MW, MH);
  }
}

function getPhoto(src) {
  if (!src) return null;
  const key = src.startsWith('data:') ? src.slice(0, 80) + ':' + src.length : src;
  if (rt.photoCache.has(key)) return rt.photoCache.get(key);
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = src.startsWith('data:') ? src : ('photos/' + src);
  rt.photoCache.set(key, img);
  return img;
}

function getMesh(kind) {
  if (rt.meshCache.has(kind)) return rt.meshCache.get(kind);
  const verts = [];
  const faces = [];
  const edges = [];

  if (kind === 'CUBE3D') {
    const p = [-1, 1];
    for (const z of p) for (const y of p) for (const x of p) verts.push([x, y, z]);
    // 0:--- 1:+-- 2:-+- 3:++- 4:--+ 5:+-+ 6:-++ 7:+++
    faces.push([0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]);
    edges.push([0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]);
  } else if (kind === 'PYRAMID3D') {
    verts.push([0, -1.25, 0], [-1, 0.9, -1], [1, 0.9, -1], [1, 0.9, 1], [-1, 0.9, 1]);
    faces.push([0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [1, 4, 3, 2]);
    edges.push([0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [3, 4], [4, 1]);
  } else if (kind === 'TORUS3D') {
    const U = 18, V = 10, R = 1.0, r = 0.42;
    for (let i = 0; i < U; i++) {
      const a = (i / U) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j < V; j++) {
        const b = (j / V) * Math.PI * 2;
        const cb = Math.cos(b), sb = Math.sin(b);
        verts.push([(R + r * cb) * ca, r * sb, (R + r * cb) * sa]);
        const i1 = (i + 1) % U, j1 = (j + 1) % V;
        const a0 = i * V + j, a1 = i1 * V + j, a2 = i1 * V + j1, a3 = i * V + j1;
        faces.push([a0, a1, a2, a3]);
        edges.push([a0, a1], [a0, a3]);
      }
    }
  } else if (kind === 'SPHERE3D') {
    const rings = 9, segs = 14;
    for (let i = 0; i <= rings; i++) {
      const phi = (i / rings) * Math.PI;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let j = 0; j < segs; j++) {
        const th = (j / segs) * Math.PI * 2;
        verts.push([sp * Math.cos(th) * 1.15, cp * 1.15, sp * Math.sin(th) * 1.15]);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs;
        const a0 = i * segs + j, a1 = i * segs + j1, a2 = (i + 1) * segs + j1, a3 = (i + 1) * segs + j;
        faces.push([a0, a1, a2, a3]);
        edges.push([a0, a1], [a0, a3]);
      }
    }
  }
  const mesh = { verts, faces, edges };
  rt.meshCache.set(kind, mesh);
  return mesh;
}

function getRampMask(mode, angleDeg) {
  const key = mode + ':' + Math.round((angleDeg || 0) / 5);
  if (rt.rampCache.has(key)) return rt.rampCache.get(key);
  const arr = new Float32Array(MW * MH);
  const rad = ((angleDeg || 35) * Math.PI) / 180;
  const ca = Math.cos(rad), sa = Math.sin(rad);
  const aspect = MW / MH;
  let k = 0;
  for (let y = 0; y < MH; y++) {
    const v = (y + 0.5) / MH;
    const ny = (v - 0.5) * 2;
    for (let x = 0; x < MW; x++) {
      const u = (x + 0.5) / MW;
      const nx = (u - 0.5) * 2;
      let d = u;
      switch (mode) {
        case 'WIPE L': d = 1 - u; break;
        case 'WIPE R': d = u; break;
        case 'WIPE U': d = 1 - v; break;
        case 'WIPE D': d = v; break;
        case 'WIPE DIAG': {
          const p = nx * ca + ny * sa;
          const span = Math.abs(ca) + Math.abs(sa) || 1;
          d = (p / span) * 0.5 + 0.5;
          break;
        }
        case 'IRIS IN': {
          d = Math.hypot(nx * aspect * 0.56, ny) / Math.hypot(aspect * 0.56, 1);
          break;
        }
        case 'IRIS OUT': {
          d = 1 - Math.hypot(nx * aspect * 0.56, ny) / Math.hypot(aspect * 0.56, 1);
          break;
        }
        case 'DIAMOND': {
          d = (Math.abs(nx) + Math.abs(ny)) * 0.5;
          break;
        }
        case 'CLOCK': {
          let a = Math.atan2(nx, -ny) / (Math.PI * 2);
          if (a < 0) a += 1;
          d = a;
          break;
        }
        case 'BARN DOOR': {
          d = Math.abs(nx);
          break;
        }
        case 'BLINDS H': {
          d = (v * 8) % 1;
          break;
        }
        case 'BLINDS V': {
          d = (u * 12) % 1;
          break;
        }
        case 'CHECKER': {
          const cx = Math.floor(u * 8), cy = Math.floor(v * 5);
          const lx = (u * 8) % 1, ly = (v * 5) % 1;
          const r = Math.hypot(lx - 0.5, ly - 0.5) * 1.414;
          d = ((cx + cy) % 2 === 0 ? 0.0 : 0.25) + r * 0.75;
          break;
        }
        case 'STAR': {
          const a = Math.atan2(ny, nx);
          const r = Math.hypot(nx, ny);
          const lobe = 0.62 + 0.38 * Math.cos(a * 5 - Math.PI * 0.5);
          d = clamp(r / (lobe * 1.38), 0, 1);
          break;
        }
        case 'SPIRAL': {
          const a = (Math.atan2(ny, nx) + Math.PI) / (Math.PI * 2);
          const r = Math.hypot(nx, ny) / 1.42;
          d = (a + r * 2.2) % 1;
          break;
        }
        default: d = u;
      }
      arr[k++] = clamp(d, 0, 1);
    }
  }
  if (rt.rampCache.size > 32) {
    const first = rt.rampCache.keys().next().value;
    rt.rampCache.delete(first);
  }
  rt.rampCache.set(key, arr);
  return arr;
}

function hexToRgb(hex) {
  const s = String(hex || '#55ddff').replace('#', '');
  const f = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s;
  const n = parseInt(f, 16);
  if (!Number.isFinite(n)) return [85, 221, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function totalBars(proj) {
  let sum = 0;
  for (const sc of (proj.scenes || [])) sum += Math.max(1, sc.bars || 4);
  return Math.max(1, sum);
}

// Compute interpolated pose & visibility envelope for object inside a scene at localFrac [0..1]
function evalObject(obj, sc, localFrac, audio) {
  const bars = Math.max(1, sc.bars || 4);
  const beats = bars * 4;
  const curBeat = localFrac * beats;
  const e = applyEase(obj.ease, localFrac);
  const s = obj.start || makePose();
  const d = obj.end || makePose();
  const lv = clamp((audio && audio.level) || 0, 0, 1);

  let x = lerp(s.x, d.x, e);
  let y = lerp(s.y, d.y, e);
  let w = lerp(s.w, d.w, e);
  let h = lerp(s.h, d.h, e);
  let scale = lerp(s.scale, d.scale, e);
  let rot = lerp(s.rot, d.rot, e);
  let rx = lerp(s.rx, d.rx, e);
  let ry = lerp(s.ry, d.ry, e);
  let opacity = lerp(s.opacity, d.opacity, e) / 100;

  // Audio-reactive modulation
  if (obj.react === 'SCALE') scale *= (1 + lv * 0.34);
  else if (obj.react === 'SPIN') rot += lv * 42;
  else if (obj.react === 'OPAC') opacity *= (0.45 + lv * 0.7);
  const glowBoost = obj.react === 'GLOW' ? lv : lv * 0.3;

  // Fade in / Fade out envelopes (in beats)
  if (obj.fadeIn > 0 && curBeat < obj.fadeIn) opacity *= clamp(curBeat / obj.fadeIn, 0, 1);
  if (obj.fadeOut > 0 && curBeat > beats - obj.fadeOut) opacity *= clamp((beats - curBeat) / obj.fadeOut, 0, 1);

  // Per-object Wipe In fraction (over max(1.5, fadeIn) beats if wipeIn != NONE)
  let wipeFrac = 1;
  if (obj.wipeIn && obj.wipeIn !== 'NONE') {
    const wb = Math.max(1.0, obj.fadeIn > 0 ? obj.fadeIn : 2.0);
    wipeFrac = clamp(curBeat / wb, 0, 1);
  }

  return { x, y, w, h, scale, rot, rx, ry, opacity: clamp(opacity, 0, 1), wipeFrac, glowBoost };
}

function drawVseProcedural(g, gen, t, audio, color) {
  const lv = clamp((audio && audio.level) || 0, 0, 1);
  const grad = g.createLinearGradient(0, 0, W, H);
  if (gen === 'PLASMA' || gen === 'CYCLE') {
    grad.addColorStop(0, `hsl(${(t * 28) % 360}, 78%, 20%)`);
    grad.addColorStop(0.5, `hsl(${(t * 28 + 110) % 360}, 85%, 28%)`);
    grad.addColorStop(1, `hsl(${(t * 28 + 220) % 360}, 80%, 16%)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  } else {
    grad.addColorStop(0, '#071226');
    grad.addColorStop(0.5, '#130c2e');
    grad.addColorStop(1, '#041a24');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }

  g.save();
  if (gen === 'GRID') {
    const hz = H * 0.48;
    g.strokeStyle = 'rgba(255, 68, 170, 0.55)';
    g.lineWidth = 1.2;
    for (let i = -8; i <= 8; i++) {
      g.beginPath();
      g.moveTo(W * 0.5 + i * 8, hz);
      g.lineTo(W * 0.5 + i * 68, H);
      g.stroke();
    }
    const off = (t * 2.1) % 1;
    for (let r = 0; r < 10; r++) {
      const f = (r + off) / 10;
      const y = hz + f * f * (H - hz);
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }
  } else if (gen === 'STARS' || gen === 'TUNNEL') {
    g.fillStyle = color || '#88eeff';
    for (let i = 0; i < 42; i++) {
      const z = ((i * 0.137 + t * 0.35) % 1);
      const a = i * 2.39996;
      const r = z * z * W * 0.62;
      const x = W * 0.5 + Math.cos(a) * r;
      const y = H * 0.5 + Math.sin(a) * r * 0.62;
      const sz = 1 + z * (2.6 + lv * 2.2);
      g.globalAlpha = z;
      g.fillRect(x, y, sz, sz);
    }
  } else if (gen === 'GLOBE') {
    const cx = W * 0.5, cy = H * 0.5, rad = 64 + lv * 14;
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
    for (let i = -3; i <= 3; i++) {
      const rx = rad * Math.cos(i * 0.34);
      const ry = rad * Math.sin(i * 0.34);
      g.beginPath(); g.ellipse(cx, cy + ry, rx, rx * 0.16, 0, 0, Math.PI * 2); g.stroke();
    }
    for (let j = 0; j < 6; j++) {
      const ang = (j / 6) * Math.PI + t * 0.6;
      g.beginPath(); g.ellipse(cx, cy, Math.abs(Math.cos(ang)) * rad, rad, 0, 0, Math.PI * 2); g.stroke();
    }
  } else {
    g.strokeStyle = color || '#55ddff';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const y = H * 0.5 + Math.sin(x * 0.03 + t * 2.4) * (24 + lv * 34) * Math.cos(x * 0.011 - t);
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}

function tryDrawVseChip(g, gen, speed, audio, nowMs, color) {
  const GPU = root.S88VideoGPU;
  if (GPU && GPU.renderVseGen) {
    const lv = clamp((audio && audio.level) || 0, 0, 1);
    const cvs = GPU.renderVseGen(gen || 'GLOBE', rt.timeSec, speed != null ? speed : 64, lv, color || '#55ddff');
    if (cvs) {
      g.drawImage(cvs, 0, 0, W, H);
      return;
    }
  }
  const X = root.S88Vse;
  if (!X || typeof X.ready !== 'function') {
    drawVseProcedural(g, gen, rt.timeSec, audio, color);
    return;
  }
  if (!X.ready()) {
    // Lazily warm up VSE-88 WASM only when requested
    if (typeof root.ensureVseStarted === 'function') root.ensureVseStarted();
    drawVseProcedural(g, gen, rt.timeSec, audio, color);
    return;
  }
  if (!rt.vseStarted) {
    try { X.start(30, true); rt.vseStarted = true; } catch (e) {
      drawVseProcedural(g, gen, rt.timeSec, audio, color);
      return;
    }
  }
  try {
    const genIdx = Math.max(0, VSE_GENS.indexOf(gen || 'GLOBE'));
    if (rt.vseLastGen !== gen || rt.vseLastSpd !== speed) {
      rt.vseLastGen = gen;
      rt.vseLastSpd = speed;
      X.set(0, X.P.GEN, genIdx);
      X.set(0, X.P.FADER, 255);
      X.set(0, X.P.SPEED, speed | 0);
      X.set(0, X.P.BLEND, 0);
      X.set(1, X.P.FADER, 0);
      X.set(2, X.P.FADER, 0);
      X.set(3, X.P.FADER, 0);
    }
    if (nowMs - rt.vseLastTick >= 33) {
      rt.vseLastTick = nowMs;
      const lv = clamp((audio && audio.level) || 0, 0, 1);
      X.master(X.MS.TEMPO, Math.round(((audio && audio.bpm) || 120) * 100));
      X.set(0, X.P.LEVEL, Math.round(lv * 255));
      if (lv > 0.14) X.noteOn(0, 48 + Math.round(lv * 24), Math.round(lv * 127));
      X.tick();
    }
    const rgba = X.rgba(false);
    if (rgba && rgba.length >= W * H * 4) {
      if (!rt.vseOff) {
        rt.vseOff = ensureCanvas(W, H);
        rt.vseImg = rt.vseOff.getContext('2d').createImageData(W, H);
      }
      rt.vseImg.data.set(rgba.subarray(0, W * H * 4));
      rt.vseOff.getContext('2d').putImageData(rt.vseImg, 0, 0);
      g.drawImage(rt.vseOff, 0, 0, W, H);
      return;
    }
  } catch (e) {}
  drawVseProcedural(g, gen, rt.timeSec, audio, color);
}

function draw3DMesh(g, obj, p, glow) {
  const mesh = getMesh(obj.kind);
  const radX = (p.rx * Math.PI) / 180;
  const radY = (p.ry * Math.PI) / 180;
  const radZ = (p.rot * Math.PI) / 180;
  const cx = Math.cos(radX), sx = Math.sin(radX);
  const cy = Math.cos(radY), sy = Math.sin(radY);
  const cz = Math.cos(radZ), sz = Math.sin(radZ);
  const size = Math.min(W, H) * 0.27 * (p.w / 40) * (p.scale / 100);
  const fov = 3.2;

  const proj = mesh.verts.map(([vx, vy, vz]) => {
    // Rotate X -> Y -> Z
    const y1 = vy * cx - vz * sx, z1 = vy * sx + vz * cx;
    const x2 = vx * cy + z1 * sy, z2 = -vx * sy + z1 * cy;
    const x3 = x2 * cz - y1 * sz, y3 = x2 * sz + y1 * cz;
    const k = fov / Math.max(0.8, fov + z2);
    return [x3 * size * k, y3 * size * k, z2];
  });

  const [cr, cg, cb] = hexToRgb(obj.color);
  if (obj.style === 'WIRE' || obj.style === 'OUTLINE' || obj.style === 'NEON') {
    g.strokeStyle = obj.color || '#55ddff';
    g.lineWidth = obj.style === 'NEON' ? 1.8 : 1.15;
    if (obj.style === 'NEON' || glow > 0.2) {
      g.shadowColor = obj.color || '#55ddff';
      g.shadowBlur = 8 + glow * 14;
    }
    g.beginPath();
    for (const [a, b] of mesh.edges) {
      g.moveTo(proj[a][0], proj[a][1]);
      g.lineTo(proj[b][0], proj[b][1]);
    }
    g.stroke();
    g.shadowBlur = 0;
  } else {
    // Backface-culled Lambert-shaded faces sorted back to front
    const drawFaces = [];
    for (const f of mesh.faces) {
      let zAvg = 0;
      for (const idx of f) zAvg += proj[idx][2];
      zAvg /= f.length;
      const p0 = proj[f[0]], p1 = proj[f[1]], p2 = proj[f[2]];
      const ax = p1[0] - p0[0], ay = p1[1] - p0[1];
      const bx = p2[0] - p0[0], by = p2[1] - p0[1];
      const nz = ax * by - ay * bx;
      if (nz >= 0) continue;
      // Approximate normal lighting
      const shade = clamp(0.32 + Math.min(0.68, Math.abs(nz) / (size * size * 0.9 + 1) * 0.95 + glow * 0.25), 0.22, 1.08);
      drawFaces.push({ f, zAvg, shade });
    }
    drawFaces.sort((a, b) => b.zAvg - a.zAvg);
    for (const df of drawFaces) {
      const r = clamp(Math.round(cr * df.shade), 0, 255);
      const gr = clamp(Math.round(cg * df.shade), 0, 255);
      const b = clamp(Math.round(cb * df.shade), 0, 255);
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 0.7;
      g.beginPath();
      df.f.forEach((idx, ii) => {
        if (ii === 0) g.moveTo(proj[idx][0], proj[idx][1]);
        else g.lineTo(proj[idx][0], proj[idx][1]);
      });
      g.closePath();
      g.fill();
      g.stroke();
    }
  }
}

function drawPolygonPath(g, sides, r, innerR) {
  g.beginPath();
  const total = innerR != null ? sides * 2 : sides;
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2 - Math.PI * 0.5;
    const rad = innerR != null ? (i % 2 === 0 ? r : innerR) : r;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}

function fontSpec(fontName, px) {
  switch (fontName) {
    case 'WIDE': return `900 ${px}px "Arial Black", "Helvetica Neue", system-ui, sans-serif`;
    case 'SERIF': return `700 ${px}px Georgia, "Times New Roman", serif`;
    case 'MONO': return `700 ${px}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    case 'TECH': return `800 ${px}px "Trebuchet MS", system-ui, sans-serif`;
    case 'STENCIL': return `900 ${px}px Impact, "Arial Narrow", sans-serif`;
    case 'ROUND': return `800 ${px}px ui-rounded, system-ui, sans-serif`;
    default: return `800 ${px}px system-ui, -apple-system, sans-serif`;
  }
}

function drawObject(g, obj, p, audio, nowMs) {
  if (!obj.visible || p.opacity <= 0.005) return;
  const cx = (p.x / 100) * W;
  const cy = (p.y / 100) * H;
  const bw = (p.w / 100) * W;
  const bh = (p.h / 100) * H;
  const sc = Math.max(0.05, p.scale / 100);

  g.save();
  g.globalCompositeOperation = blendToCanvasOp(obj.blend);
  g.globalAlpha = p.opacity;

  // Per-object wipeIn clipping
  if (p.wipeFrac < 0.999) {
    const wf = p.wipeFrac;
    g.beginPath();
    if (obj.wipeIn === 'LEFT') g.rect(0, 0, W * wf, H);
    else if (obj.wipeIn === 'RIGHT') g.rect(W * (1 - wf), 0, W * wf, H);
    else if (obj.wipeIn === 'UP') g.rect(0, H * (1 - wf), W, H * wf);
    else if (obj.wipeIn === 'DOWN') g.rect(0, 0, W, H * wf);
    else if (obj.wipeIn === 'IRIS') g.arc(cx, cy, Math.hypot(W, H) * 0.6 * wf, 0, Math.PI * 2);
    else if (obj.wipeIn === 'BLINDS') {
      for (let i = 0; i < 8; i++) g.rect(0, (i / 8) * H, W, (H / 8) * wf);
    } else g.rect(0, 0, W, H);
    g.clip();
  }

  if (obj.kind === 'VSE') {
    if (Math.abs(p.x - 50) > 0.2 || Math.abs(p.y - 50) > 0.2 || Math.abs(sc - 1) > 0.01 || Math.abs(p.rot) > 0.2) {
      g.translate(cx, cy);
      g.rotate((p.rot * Math.PI) / 180);
      g.scale(sc, sc);
      g.translate(-W * 0.5, -H * 0.5);
    }
    tryDrawVseChip(g, obj.gen, obj.speed, audio, nowMs, obj.color);
    g.restore();
    return;
  }

  if (obj.kind === 'PHOTO') {
    const img = getPhoto(obj.photo);
    g.translate(cx, cy);
    g.rotate((p.rot * Math.PI) / 180);
    g.scale(sc, sc);
    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const ratio = Math.max(W / iw, H / ih);
      const dw = iw * ratio, dh = ih * ratio;
      g.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    } else {
      const grd = g.createLinearGradient(-W * 0.5, -H * 0.5, W * 0.5, H * 0.5);
      grd.addColorStop(0, '#0c1f3d');
      grd.addColorStop(1, '#2d123a');
      g.fillStyle = grd;
      g.fillRect(-W * 0.5, -H * 0.5, W, H);
    }
    g.restore();
    return;
  }

  if (obj.kind === 'WAVE') {
    g.translate(cx, cy);
    g.rotate((p.rot * Math.PI) / 180);
    const samples = (audio && audio.scope) || null;
    const hw = bw * 0.5 * sc, hh = bh * 0.5 * sc;
    g.strokeStyle = obj.color || '#99ff66';
    g.lineWidth = obj.style === 'NEON' ? 2.4 : 1.6;
    if (obj.style === 'NEON') { g.shadowColor = obj.color || '#99ff66'; g.shadowBlur = 10; }
    g.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = -hw + u * hw * 2;
      let y = 0;
      if (samples && samples.length) {
        const si = Math.min(samples.length - 1, Math.floor(u * samples.length));
        y = -clamp(samples[si] || 0, -1, 1) * hh;
      } else {
        y = Math.sin(u * Math.PI * 6 + rt.timeSec * 4) * hh * 0.25 * (0.6 + 0.4 * Math.sin(rt.timeSec * 2 + u * 5));
      }
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    g.shadowBlur = 0;
    g.restore();
    return;
  }

  if (obj.kind === 'BARSEQ') {
    g.translate(cx, cy);
    g.rotate((p.rot * Math.PI) / 180);
    const bins = (audio && audio.bins) || null;
    const count = 24;
    const tw = bw * sc, th = bh * sc;
    const barW = tw / count;
    const [cr, cg, cb] = hexToRgb(obj.color || '#55ddff');
    for (let i = 0; i < count; i++) {
      const v = (bins && bins.length)
        ? (bins[Math.min(bins.length - 1, Math.floor((i / count) * bins.length))] || 0) / 255
        : (0.2 + 0.28 * Math.abs(Math.sin(rt.timeSec * 3.1 + i * 0.55)));
      const h = Math.max(2, v * th);
      const bx = -tw * 0.5 + i * barW + 1;
      const by = th * 0.5 - h;
      g.fillStyle = `rgba(${cr},${cg},${cb},${0.55 + v * 0.45})`;
      if (obj.style === 'OUTLINE' || obj.style === 'WIRE') {
        g.strokeStyle = obj.color || '#55ddff';
        g.strokeRect(bx, by, Math.max(2, barW - 2), h);
      } else {
        g.fillRect(bx, by, Math.max(2, barW - 2), h);
      }
    }
    g.restore();
    return;
  }

  g.translate(cx, cy);
  g.rotate((p.rot * Math.PI) / 180);

  if (obj.kind === 'CUBE3D' || obj.kind === 'TORUS3D' || obj.kind === 'SPHERE3D' || obj.kind === 'PYRAMID3D') {
    draw3DMesh(g, obj, p, p.glowBoost);
    g.restore();
    return;
  }

  if (obj.kind === 'TEXT') {
    const px = Math.max(10, Math.round(28 * sc));
    g.font = fontSpec(obj.font, px);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const txt = String(obj.text || 'STELLATE 88');
    if (obj.look === 'CHROME') {
      const tg = g.createLinearGradient(0, -px * 0.6, 0, px * 0.6);
      tg.addColorStop(0, '#ffffff');
      tg.addColorStop(0.45, '#7dd3fc');
      tg.addColorStop(0.52, '#0f2744');
      tg.addColorStop(0.7, '#fde68a');
      tg.addColorStop(1, '#f8fafc');
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.65)';
      g.strokeText(txt, 0, 0);
      g.fillStyle = tg;
      g.fillText(txt, 0, 0);
    } else if (obj.look === 'NEON') {
      g.shadowColor = obj.color || '#55ddff';
      g.shadowBlur = 14 + p.glowBoost * 16;
      g.fillStyle = '#ffffff';
      g.fillText(txt, 0, 0);
      g.strokeStyle = obj.color || '#55ddff';
      g.lineWidth = 1.4;
      g.strokeText(txt, 0, 0);
      g.shadowBlur = 0;
    } else if (obj.look === 'OUTLINE') {
      g.strokeStyle = obj.color || '#ffffff';
      g.lineWidth = 2;
      g.strokeText(txt, 0, 0);
    } else if (obj.look === 'SHADOW') {
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillText(txt, 3, 3);
      g.fillStyle = obj.color || '#ffffff';
      g.fillText(txt, 0, 0);
    } else {
      g.fillStyle = obj.color || '#ffffff';
      g.fillText(txt, 0, 0);
    }
    g.restore();
    return;
  }

  // 2D vector primitives
  const rw = bw * sc;
  const rh = bh * sc;
  const r = Math.min(rw, rh) * 0.5;
  const fillCol = obj.color || '#55ddff';
  const strokeCol = obj.color || '#55ddff';
  if (obj.style === 'NEON') {
    g.shadowColor = fillCol;
    g.shadowBlur = 12 + p.glowBoost * 14;
  }
  g.fillStyle = fillCol;
  g.strokeStyle = strokeCol;
  g.lineWidth = obj.style === 'NEON' ? 3 : 2.2;

  if (obj.kind === 'BOX') {
    if (obj.style === 'OUTLINE' || obj.style === 'WIRE' || obj.style === 'NEON') g.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
    else g.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
  } else if (obj.kind === 'CIRCLE') {
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2);
    if (obj.style === 'OUTLINE' || obj.style === 'WIRE' || obj.style === 'NEON') g.stroke();
    else g.fill();
  } else if (obj.kind === 'RING') {
    g.lineWidth = Math.max(2, Math.min(10, r * 0.14));
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  } else if (obj.kind === 'STAR') {
    drawPolygonPath(g, 5, r, r * 0.45);
    if (obj.style === 'OUTLINE' || obj.style === 'WIRE' || obj.style === 'NEON') g.stroke();
    else g.fill();
  } else if (obj.kind === 'POLY') {
    drawPolygonPath(g, 6, r, null);
    if (obj.style === 'OUTLINE' || obj.style === 'WIRE' || obj.style === 'NEON') g.stroke();
    else g.fill();
  } else if (obj.kind === 'LINE') {
    g.lineWidth = Math.max(2, Math.min(12, rh * 0.4));
    g.beginPath(); g.moveTo(-rw * 0.5, 0); g.lineTo(rw * 0.5, 0); g.stroke();
  }

  g.shadowBlur = 0;
  g.restore();
}

function renderSceneTo(g, sc, localFrac, audio, nowMs) {
  g.save();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = sc.bg || '#050914';
  g.fillRect(0, 0, W, H);

  const layers = sc.layers || defaultLayers();
  const anySolo = layers.some(l => l.solo);

  // Draw bottom-to-top: L4 (3) -> L3 (2) -> L2 (1) -> L1 (0)
  for (let li = 3; li >= 0; li--) {
    const l = layers[li];
    if (!l || l.mute || (anySolo && !l.solo)) continue;
    const objs = (sc.objects || []).filter(o => o.layer === li && o.visible);
    if (!objs.length) continue;
    g.save();
    g.globalCompositeOperation = blendToCanvasOp(l.blend);
    g.globalAlpha = clamp((l.opacity != null ? l.opacity : 100) / 100, 0, 1);
    for (const o of objs) {
      const p = evalObject(o, sc, localFrac, audio);
      drawObject(g, o, p, audio, nowMs);
    }
    g.restore();
  }
  g.restore();
}

function compositeTransition(outCtx, cvsA, cvsB, trans, progress) {
  const t = clamp(progress, 0, 1);
  const mode = (trans && trans.mode) || 'CROSSFADE';
  const eff = (trans && trans.rev) ? (1 - t) : t;
  const fromCvs = (trans && trans.rev) ? cvsB : cvsA;
  const toCvs = (trans && trans.rev) ? cvsA : cvsB;

  outCtx.save();
  outCtx.globalCompositeOperation = 'source-over';
  outCtx.globalAlpha = 1;

  if (mode === 'CUT') {
    outCtx.drawImage(t < 0.5 ? cvsA : cvsB, 0, 0);
  } else if (mode === 'CROSSFADE') {
    outCtx.drawImage(cvsA, 0, 0);
    outCtx.globalAlpha = t * t * (3 - 2 * t);
    outCtx.drawImage(cvsB, 0, 0);
  } else if (mode === 'DIP BLACK' || mode === 'DIP WHITE') {
    const col = mode === 'DIP WHITE' ? '#ffffff' : '#000000';
    if (t < 0.5) {
      outCtx.drawImage(cvsA, 0, 0);
      outCtx.globalAlpha = t * 2;
      outCtx.fillStyle = col;
      outCtx.fillRect(0, 0, W, H);
    } else {
      outCtx.drawImage(cvsB, 0, 0);
      outCtx.globalAlpha = (1 - t) * 2;
      outCtx.fillStyle = col;
      outCtx.fillRect(0, 0, W, H);
    }
  } else if (mode === 'SLIDE L') {
    const e = t * t * (3 - 2 * t);
    outCtx.drawImage(cvsA, -W * e, 0);
    outCtx.drawImage(cvsB, W * (1 - e), 0);
  } else if (mode === 'ZOOM') {
    const e = t * t * (3 - 2 * t);
    const zA = 1 + e * 0.45;
    outCtx.drawImage(cvsA, W * 0.5 - W * 0.5 * zA, H * 0.5 - H * 0.5 * zA, W * zA, H * zA);
    outCtx.globalAlpha = e;
    const zB = 0.65 + e * 0.35;
    outCtx.drawImage(cvsB, W * 0.5 - W * 0.5 * zB, H * 0.5 - H * 0.5 * zB, W * zB, H * zB);
  } else {
    // Pattern ramp wipe with smooth feathering & colored glowing border
    const ramp = getRampMask(mode, trans && trans.angle);
    const soft = Math.max(0.008, ((trans && trans.soft != null ? trans.soft : 24) / 100) * 0.28);
    const borderPx = clamp((trans && trans.border) || 0, 0, 24);
    const borderW = borderPx / 120;
    const [br, bg, bb] = hexToRgb((trans && trans.bcol) || '#55ddff');

    // Draw base (fromCvs)
    outCtx.drawImage(fromCvs, 0, 0);

    // Build feathered mask in maskCtx (alpha of incoming toCvs)
    const md = rt.maskImg.data;
    const thr = eff * (1 + soft) - soft * 0.5;
    const len = MW * MH;
    for (let i = 0; i < len; i++) {
      const a = clamp((thr - ramp[i]) / soft + 0.5, 0, 1);
      const o = i * 4;
      md[o] = 255; md[o + 1] = 255; md[o + 2] = 255;
      md[o + 3] = Math.round(a * 255);
    }
    rt.maskCtx.putImageData(rt.maskImg, 0, 0);

    // Composite masked incoming scene via bufM
    rt.ctxM.globalCompositeOperation = 'source-over';
    rt.ctxM.clearRect(0, 0, W, H);
    rt.ctxM.drawImage(rt.maskCvs, 0, 0, W, H);
    rt.ctxM.globalCompositeOperation = 'source-in';
    rt.ctxM.drawImage(toCvs, 0, 0);
    rt.ctxM.globalCompositeOperation = 'source-over';
    outCtx.drawImage(rt.bufM, 0, 0);

    // Draw colored wipe border band if enabled
    if (borderW > 0.002) {
      for (let i = 0; i < len; i++) {
        const dist = Math.abs(ramp[i] - thr);
        const ba = dist < borderW ? (1 - dist / borderW) : 0;
        const o = i * 4;
        md[o] = br; md[o + 1] = bg; md[o + 2] = bb;
        md[o + 3] = Math.round(ba * 235);
      }
      rt.maskCtx.putImageData(rt.maskImg, 0, 0);
      outCtx.drawImage(rt.maskCvs, 0, 0, W, H);
    }
  }
  outCtx.restore();
}

// Resolve which scene(s) are active at songBar
function resolveAtBar(proj, songBar) {
  const scenes = proj.scenes || [];
  if (!scenes.length) return null;
  const total = totalBars(proj);
  const b = ((songBar % total) + total) % total;
  let cur = 0;
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const len = Math.max(1, sc.bars || 4);
    if (b >= cur && b < cur + len) {
      const localBar = b - cur;
      const localFrac = localBar / len;
      const trans = sc.trans || { mode: 'CUT', beats: 1 };
      const transBars = Math.min(len * 0.9, Math.max(0.05, (trans.beats || 2) / 4));
      if (i > 0 && trans.mode && trans.mode !== 'CUT' && localBar < transBars) {
        const prev = scenes[i - 1];
        return {
          sceneIdx: i,
          localFrac,
          inTrans: true,
          prevIdx: i - 1,
          prevFrac: 0.98,
          transProg: clamp(localBar / transBars, 0, 1),
          trans,
        };
      }
      return { sceneIdx: i, localFrac, inTrans: false };
    }
    cur += len;
  }
  return { sceneIdx: 0, localFrac: 0, inTrans: false };
}

function drawSelectionGuides(g, sc, localFrac, selObjId, audio) {
  if (!selObjId) return;
  const obj = (sc.objects || []).find(o => o.id === selObjId);
  if (!obj || !obj.visible) return;
  if (obj.kind === 'VSE' || obj.kind === 'PHOTO') return;
  const p = evalObject(obj, sc, localFrac, audio);
  const cx = (p.x / 100) * W;
  const cy = (p.y / 100) * H;
  const rw = Math.max(20, (p.w / 100) * W * (p.scale / 100));
  const rh = Math.max(16, (p.h / 100) * H * (p.scale / 100));

  g.save();
  g.strokeStyle = '#55ddff';
  g.lineWidth = 1.1;
  g.setLineDash([4, 3]);
  g.strokeRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh);
  g.setLineDash([]);
  // Center crosshair
  g.fillStyle = '#ffbb22';
  g.fillRect(cx - 2, cy - 2, 4, 4);
  // Bottom-right scale handle
  g.fillStyle = '#55ddff';
  g.strokeStyle = '#06131f';
  g.lineWidth = 1;
  g.fillRect(cx + rw * 0.5 - 4, cy + rh * 0.5 - 4, 8, 8);
  g.strokeRect(cx + rw * 0.5 - 4, cy + rh * 0.5 - 4, 8, 8);
  g.restore();
}

function renderFrame(proj, opts, targetCanvas, miniCanvas) {
  if (!proj || !Array.isArray(proj.scenes) || !proj.scenes.length) return null;
  ensureBuffers();
  if (!rt.ctxA || !rt.ctxB) return null;

  const nowMs = (opts && opts.nowMs) || (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (rt.lastNow > 0) rt.timeSec += clamp((nowMs - rt.lastNow) / 1000, 0, 0.08);
  rt.lastNow = nowMs;

  const audio = (opts && opts.audio) || { level: 0, bins: null, scope: null, bpm: 120 };
  let state;
  if (opts && opts.previewTrans && opts.previewTrans.active) {
    const idx = clamp(opts.selScene || 0, 0, proj.scenes.length - 1);
    const prevIdx = idx > 0 ? idx - 1 : (proj.scenes.length - 1);
    state = {
      sceneIdx: idx,
      localFrac: opts.previewTrans.progress,
      inTrans: true,
      prevIdx,
      prevFrac: 0.92,
      transProg: clamp(opts.previewTrans.progress, 0, 1),
      trans: proj.scenes[idx].trans || { mode: 'CROSSFADE', beats: 2, soft: 24, border: 2, bcol: '#55ddff' },
    };
  } else if (opts && opts.syncPlayhead && opts.playing) {
    state = resolveAtBar(proj, opts.songBar || 0);
  } else {
    const idx = clamp((opts && opts.selScene) || 0, 0, proj.scenes.length - 1);
    state = { sceneIdx: idx, localFrac: clamp((opts && opts.scrubFrac) || 0, 0, 1), inTrans: false };
  }

  const sc = proj.scenes[state.sceneIdx];
  renderSceneTo(rt.ctxA, state.inTrans ? proj.scenes[state.prevIdx] : sc, state.inTrans ? state.prevFrac : state.localFrac, audio, nowMs);
  if (state.inTrans) {
    renderSceneTo(rt.ctxB, sc, state.localFrac, audio, nowMs);
  }

  const mainCtx = targetCanvas ? targetCanvas.getContext('2d') : null;
  const master = proj.master || {};
  const GPU = root.S88VideoGPU;
  let gpuRes = null;
  if (GPU && GPU.composeFrame) {
    gpuRes = GPU.composeFrame(rt.bufA, state.inTrans ? rt.bufB : null, {
      inTrans: state.inTrans,
      trans: state.trans,
      progress: state.transProg || 0,
      master,
      audioLevel: clamp(Number(audio.level || 0), 0, 1),
    });
  }

  const backend = gpuRes ? gpuRes.backend : 'CPU';
  if (gpuRes && gpuRes.canvas) {
    // Zero-readback GPU blit directly to mini monitor and main HD stage
    if (miniCanvas) {
      const mg = miniCanvas.getContext('2d');
      if (mg) mg.drawImage(gpuRes.canvas, 0, 0, miniCanvas.width, miniCanvas.height);
    }
    if (mainCtx) {
      mainCtx.drawImage(gpuRes.canvas, 0, 0, targetCanvas.width, targetCanvas.height);
      if (master.guides && opts && opts.selObjId && !state.inTrans) {
        mainCtx.save();
        mainCtx.scale(targetCanvas.width / W, targetCanvas.height / H);
        drawSelectionGuides(mainCtx, sc, state.localFrac, opts.selObjId, audio);
        mainCtx.restore();
      }
    }
  } else {
    // CPU 2D Canvas fallback (if neither WebGPU nor WebGL2 is available)
    const destCvs = rt.bufB;
    const destCtx = rt.ctxB;
    if (state.inTrans) {
      compositeTransition(rt.ctxM, rt.bufA, rt.bufB, state.trans, state.transProg);
      destCtx.globalCompositeOperation = 'source-over';
      destCtx.globalAlpha = 1;
      destCtx.drawImage(rt.bufM, 0, 0);
    } else {
      destCtx.globalCompositeOperation = 'source-over';
      destCtx.globalAlpha = 1;
      destCtx.drawImage(rt.bufA, 0, 0);
    }
    if ((master.trails || 0) > 2 && rt.ctxT) {
      const keep = clamp((master.trails || 0) / 110, 0, 0.85);
      rt.ctxT.globalCompositeOperation = 'source-over';
      rt.ctxT.globalAlpha = 1 - keep;
      rt.ctxT.drawImage(destCvs, 0, 0);
      destCtx.globalCompositeOperation = 'source-over';
      destCtx.globalAlpha = 1;
      destCtx.drawImage(rt.bufT, 0, 0);
    }
    if ((master.vignette || 0) > 0) {
      const vg = destCtx.createRadialGradient(W * 0.5, H * 0.5, W * 0.25, W * 0.5, H * 0.5, W * 0.62);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${clamp(master.vignette / 130, 0, 0.78)})`);
      destCtx.fillStyle = vg;
      destCtx.fillRect(0, 0, W, H);
    }
    if (miniCanvas) {
      const mg = miniCanvas.getContext('2d');
      if (mg) mg.drawImage(destCvs, 0, 0, miniCanvas.width, miniCanvas.height);
    }
    if (mainCtx) {
      mainCtx.drawImage(destCvs, 0, 0, targetCanvas.width, targetCanvas.height);
      if (master.scan) {
        mainCtx.fillStyle = 'rgba(0,0,0,0.2)';
        for (let y = 0; y < targetCanvas.height; y += 2) mainCtx.fillRect(0, y, targetCanvas.width, 1);
      }
      if (master.guides && opts && opts.selObjId && !state.inTrans) {
        mainCtx.save();
        mainCtx.scale(targetCanvas.width / W, targetCanvas.height / H);
        drawSelectionGuides(mainCtx, sc, state.localFrac, opts.selObjId, audio);
        mainCtx.restore();
      }
    }
  }

  return {
    sceneIdx: state.sceneIdx,
    sceneName: sc.name,
    localFrac: state.localFrac,
    inTrans: state.inTrans,
    transMode: state.inTrans ? state.trans.mode : '',
    transProg: state.inTrans ? state.transProg : 0,
    backend,
  };
}

function hitTestObject(proj, sceneIdx, localFrac, stageX, stageY) {
  const sc = proj && proj.scenes && proj.scenes[sceneIdx];
  if (!sc) return null;
  const audio = { level: 0 };
  // Check top-to-bottom: L1 (0) -> L4 (3)
  for (let li = 0; li <= 3; li++) {
    const objs = (sc.objects || []).filter(o => o.layer === li && o.visible);
    for (let oi = objs.length - 1; oi >= 0; oi--) {
      const o = objs[oi];
      if (o.kind === 'VSE' || o.kind === 'PHOTO') continue;
      const p = evalObject(o, sc, localFrac, audio);
      const cx = (p.x / 100) * W;
      const cy = (p.y / 100) * H;
      const rw = Math.max(24, (p.w / 100) * W * (p.scale / 100));
      const rh = Math.max(18, (p.h / 100) * H * (p.scale / 100));
      // Corner scale handle check first
      const hx = cx + rw * 0.5, hy = cy + rh * 0.5;
      if (Math.abs(stageX - hx) <= 10 && Math.abs(stageY - hy) <= 10) {
        return { obj: o, handle: 'scale' };
      }
      if (stageX >= cx - rw * 0.5 && stageX <= cx + rw * 0.5 && stageY >= cy - rh * 0.5 && stageY <= cy + rh * 0.5) {
        return { obj: o, handle: 'move' };
      }
    }
  }
  return null;
}

root.S88VideoEngine = {
  W, H,
  VSE_GENS,
  BLEND_MODES,
  STYLE_MODES,
  REACT_MODES,
  EASE_MODES,
  WIPE_IN_MODES,
  FONT_MODES,
  LOOK_MODES,
  TRANS_MODES,
  OBJ_KINDS,
  SWATCH_COLORS,
  BG_COLORS,
  makePose,
  makeObject,
  makeScene,
  cloneObject,
  cloneScene,
  createDefaultProject,
  normalizeProject,
  normalizeObject,
  syncScenesToSong,
  totalBars,
  evalObject,
  resolveAtBar,
  renderFrame,
  hitTestObject,
};
})(typeof window !== 'undefined' ? window : globalThis);
