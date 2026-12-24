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
const STYLE_MODES = ['FILL', 'OUTLINE', 'NEON', 'WIRE', 'HIDDEN', 'POSTER', 'CHROME'];
const REACT_MODES = ['OFF', 'SCALE', 'GLOW', 'SPIN', 'OPAC'];
const EASE_MODES = ['LINEAR', 'EASE IN', 'EASE OUT', 'SMOOTH', 'BOUNCE', 'STEP'];
const WIPE_IN_MODES = ['NONE', 'LEFT', 'RIGHT', 'UP', 'DOWN', 'IRIS', 'BLINDS'];
const FONT_MODES = ['SANS', 'WIDE', 'SERIF', 'MONO', 'TECH', 'STENCIL', 'ROUND'];
const LOOK_MODES = ['CHROME', 'NEON', 'SOLID', 'SHADOW', 'OUTLINE'];
const CLIP_LOOKS = ['RAW', 'TINT', 'VHS', 'KALEID', 'DUOTONE'];
const LYRIC_STYLES = ['KARAOKE', 'MTV', 'SUBTITLE', 'BIG', 'CRAWL'];

// (two clips' files as older songs name them)
// real-names: off
const CLIP_WAS = { 'futurama.png': 'tomorrow.png', 'chevrolet.png': 'sedan.png' };
// real-names: on
const BUILTIN_CLIPS = [
  { id: 'cat', name: 'CAT', file: 'cat.png', fps: 12 },
  { id: 'bert', name: 'THE TURTLE', file: 'bert.png', fps: 12 },
  { id: 'devils', name: "EAT AT THE DEVIL'S", file: 'devils.png', fps: 12 },
  { id: 'tomorrow', name: 'TOMORROW CITY', file: 'tomorrow.png', fps: 12 },
  { id: 'tvad', name: 'TV COMMERCIAL', file: 'tvad.png', fps: 12 },
  { id: 'singalong', name: 'SING-ALONG', file: 'singalong.png', fps: 12 },
  { id: 'dancer', name: 'DANCER', file: 'dancer.png', fps: 12 },
  { id: 'gears', name: 'GEARS', file: 'gears.png', fps: 12 },
  { id: 'balance', name: 'BALANCE WHEEL', file: 'balance.png', fps: 12 },
  { id: 'phone', name: 'PUSH-BUTTON PHONE', file: 'phone.png', fps: 12 },
  { id: 'sedan', name: 'SEDAN 1955', file: 'sedan.png', fps: 12 },
  { id: 'openroad', name: 'OPEN ROAD', file: 'openroad.png', fps: 12 },
  { id: 'splash', name: 'SPLASH', file: 'splash.png', fps: 12 },
  { id: 'marketst', name: 'MARKET STREET 1906', file: 'marketst.png', fps: 12 },
  { id: 'goldengate', name: 'GOLDEN GATE', file: 'goldengate.png', fps: 12 },
  { id: 'citydrive', name: 'CITY DRIVE', file: 'citydrive.png', fps: 12 },
  { id: 'citynight', name: 'CITY AT NIGHT', file: 'citynight.png', fps: 12 },
  { id: 'f-road', name: 'ROAD AT NIGHT', file: 'f-road.png', fps: 12 },
  { id: 'f-pool', name: 'POOL', file: 'f-pool.png', fps: 12 },
  { id: 'f-fire', name: 'FIREPLACE', file: 'f-fire.png', fps: 12 },
  { id: 'f-rain', name: 'RAIN ON GLASS', file: 'f-rain.png', fps: 12 },
  { id: 'f-clock', name: 'CLOCK', file: 'f-clock.png', fps: 12 },
  { id: 'f-weather', name: 'WEATHER MAP', file: 'f-weather.png', fps: 12 },
  { id: 'f-ident', name: 'STATION IDENT', file: 'f-ident.png', fps: 12 },
  { id: 'f-flag', name: 'FLAG', file: 'f-flag.png', fps: 12 },
  { id: 'f-countdown', name: 'COUNTDOWN', file: 'f-countdown.png', fps: 12 },
];

const faults = ['ROW TEAR','BLOCK HOLD','SIGNAL SMEAR'];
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
  ...faults.map(id => ({id,label:id,icon:'▨',cat:'Glitch'})),
];

const TRANS_BY_ID = Object.create(null);
for (const tm of TRANS_MODES) TRANS_BY_ID[tm.id] = tm;

const OBJ_KINDS = [
  { id: 'VSE', label: 'VSE Synth', short: 'VSE', icon: '◈', layer: 3 },
  { id: 'CLIP', label: 'Video Clip', short: 'CLIP', icon: '🎬', layer: 3 },
  { id: 'SOLID3D', label: '3D Model', short: '3D', icon: '⬡', layer: 1 },
  { id: 'LYRICS', label: 'Lyrics', short: 'LYRC', icon: '♪', layer: 0 },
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
    clip: 'cat.png',
    clipFps: 12,
    clipRev: false,
    clipPing: false,
    clipBeat: false,
    clipLook: 'RAW',
    clipUrl: '',
    solid: 'CREATURES/DUCK',
    solidFolder: 'CREATURES',
    solidPacked: '',
    spin: 45,
    lyricStyle: 'KARAOKE',
    start: makePose(),
    end: makePose(),
  };

  if (k === 'VSE') {
    base.name = 'VSE ' + base.gen;
    base.start = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, opacity: 100 });
    base.end = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, opacity: 100 });
  } else if (k === 'CLIP') {
    const defClip = BUILTIN_CLIPS[0];
    base.name = defClip.name;
    base.clip = defClip.file;
    base.start = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, opacity: 92 });
    base.end = makePose({ x: 50, y: 50, w: 100, h: 100, scale: 106, rot: 0, opacity: 92 });
  } else if (k === 'SOLID3D') {
    base.name = '3D Duck';
    base.color = '#ffbb22';
    base.style = 'FILL';
    base.react = 'SCALE';
    base.start = makePose({ x: 50, y: 48, w: 40, h: 40, scale: 95, rot: 0, rx: 14, ry: 0, opacity: 100 });
    base.end = makePose({ x: 50, y: 48, w: 40, h: 40, scale: 112, rot: 0, rx: 22, ry: 300, opacity: 100 });
  } else if (k === 'LYRICS') {
    base.name = 'Lyrics';
    base.text = 'SING ALONG';
    base.font = 'WIDE';
    base.look = 'NEON';
    base.color = '#ffbb22';
    base.start = makePose({ x: 50, y: 84, w: 92, h: 20, scale: 100, rot: 0, opacity: 100 });
    base.end = makePose({ x: 50, y: 84, w: 92, h: 20, scale: 100, rot: 0, opacity: 100 });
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
    base.start = makePose({ x: 50, y: 81, w: 92, h: 34, scale: 100, opacity: 80 });
    base.end = makePose({ x: 50, y: 81, w: 92, h: 34, scale: 100, opacity: 80 });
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
    if (k === 'VSE' && !overrides.name && overrides.gen) base.name = 'VSE ' + overrides.gen;
    if (k === 'SOLID3D' && overrides.solid && !overrides.solidFolder) {
      const parts = String(overrides.solid).split('/');
      if (parts.length >= 2) base.solidFolder = parts[0];
    }
    if (k === 'SOLID3D' && !overrides.name && overrides.solid) {
      base.name = String(overrides.solid).split('/').pop().slice(0, 24);
    }
    if (k === 'CLIP' && !overrides.name && overrides.clip) {
      const hit = BUILTIN_CLIPS.find(c => c.file === overrides.clip);
      base.name = hit ? hit.name : String(overrides.clip).replace(/\.[^.]+$/, '').toUpperCase().slice(0, 24);
    }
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
      makeObject('VSE', 3, { name: 'Stars', gen: 'STARS', speed: 48 }),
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
    name: 'INTRO · TURTLE ORBIT',
    bars: 4,
    bg: '#050914',
    color: '#0e7490',
    trans: { mode: 'CUT', beats: 1, soft: 0, border: 0, bcol: '#55ddff', angle: 0, rev: false },
    objects: [
      makeObject('CLIP', 3, { name: 'THE TURTLE', clip: 'bert.png', clipLook: 'TINT', color: '#38bdf8', clipFps: 12, start: { x: 50, y: 50, w: 100, h: 100, scale: 102, opacity: 78 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 112, opacity: 88 } }),
      makeObject('VSE', 2, { name: 'Stars', gen: 'STARS', speed: 52, blend: 'SCREEN', start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 58 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 72 } }),
      makeObject('SOLID3D', 1, { name: 'DUCK', solid: 'CREATURES/DUCK', color: '#ffbb22', style: 'FILL', spin: 52, react: 'SCALE', start: { x: 50, y: 46, w: 42, h: 42, scale: 90, rx: 14, ry: 0, opacity: 100 }, end: { x: 50, y: 44, w: 42, h: 42, scale: 112, rx: 22, ry: 220, opacity: 100 } }),
      makeObject('TEXT', 0, { name: 'Title Card', text: 'STELLATE 88', font: 'WIDE', look: 'CHROME', fadeIn: 0.5, fadeOut: 0.5, start: { x: 50, y: 80, w: 80, h: 18, scale: 92, opacity: 30 }, end: { x: 50, y: 78, w: 80, h: 18, scale: 100, opacity: 100 } }),
    ],
  });

  const s2 = makeScene(1, {
    name: 'DROP · TEAPOT GRID',
    bars: 4,
    bg: '#12051f',
    color: '#7c3aed',
    trans: { mode: 'STAR', beats: 2, soft: 18, border: 4, bcol: '#ff44aa', angle: 35, rev: false },
    objects: [
      makeObject('VSE', 3, { name: 'Road grid', gen: 'GRID', speed: 80, start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 95 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 95 } }),
      makeObject('CLIP', 2, { name: 'CAT TV', clip: 'cat.png', clipLook: 'VHS', clipFps: 14, blend: 'SCREEN', start: { x: 74, y: 34, w: 40, h: 40, scale: 100, rot: -6, opacity: 86 }, end: { x: 72, y: 38, w: 40, h: 40, scale: 112, rot: 4, opacity: 92 } }),
      makeObject('SOLID3D', 1, { name: 'TEAPOT', solid: 'PRIMITIVES/TEAPOT', color: '#55ddff', style: 'WIRE', spin: 72, react: 'SCALE', start: { x: 38, y: 48, w: 44, h: 44, scale: 88, rx: 18, ry: 0, opacity: 100 }, end: { x: 40, y: 46, w: 44, h: 44, scale: 114, rx: 28, ry: 240, opacity: 100 } }),
      makeObject('TEXT', 0, { name: 'Drop Header', text: 'CHANNEL 88 LIVE', font: 'TECH', look: 'NEON', color: '#ffbb22', wipeIn: 'LEFT', fadeIn: 0.5, start: { x: 50, y: 16, w: 80, h: 16, scale: 96, opacity: 95 }, end: { x: 50, y: 16, w: 80, h: 16, scale: 104, opacity: 100 } }),
    ],
  });

  const s3 = makeScene(2, {
    name: 'DRIFT · TOMORROW',
    bars: 4,
    bg: '#02151a',
    color: '#0f766e',
    trans: { mode: 'SPIRAL', beats: 3, soft: 30, border: 3, bcol: '#99ff66', angle: 25, rev: false },
    objects: [
      makeObject('CLIP', 3, { name: 'TOMORROW CITY', clip: 'tomorrow.png', clipLook: 'DUOTONE', color: '#38bdf8', clipFps: 10, start: { x: 50, y: 50, w: 100, h: 100, scale: 102, opacity: 88 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 116, opacity: 92 } }),
      makeObject('SOLID3D', 1, { name: 'PINEAPPLE', solid: 'FOOD/PINEAPPLE', color: '#99ff66', style: 'FILL', spin: -48, react: 'SCALE', start: { x: 50, y: 46, w: 38, h: 38, scale: 90, rx: 12, ry: 0, opacity: 100 }, end: { x: 50, y: 46, w: 38, h: 38, scale: 108, rx: 24, ry: -200, opacity: 100 } }),
      makeObject('WAVE', 2, { name: 'Live Scope', color: '#ffbb22', style: 'NEON', start: { x: 50, y: 74, w: 92, h: 24, scale: 100, opacity: 88 }, end: { x: 50, y: 74, w: 92, h: 24, scale: 100, opacity: 88 } }),
      makeObject('TEXT', 0, { name: 'Horizon Text', text: 'PLEASE STAND BY', font: 'ROUND', look: 'SOLID', color: '#55ddff', fadeIn: 0.5, fadeOut: 0.5, start: { x: 50, y: 86, w: 80, h: 16, scale: 95, opacity: 100 }, end: { x: 50, y: 84, w: 80, h: 16, scale: 100, opacity: 100 } }),
    ],
  });

  return {
    v: 2,
    master: { trails: 18, bloom: 30, vignette: 35, scan: false, guides: true, showLyrics: true },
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
    showLyrics: m.showLyrics !== false,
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
        amount: clamp(Number(t.amount ?? 1), 0, 1),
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
  if (res.patch) res.patch = Array.isArray(res.patch) ? res.patch.filter(r => r && Number.isInteger(r.track) && Number.isFinite(r.amount)).slice(0,6) : [];
  if (res.tapePrint && (typeof res.tapePrint !== 'string' || !res.tapePrint.startsWith('data:image/jpeg;base64,'))) delete res.tapePrint;
  res.blend = BLEND_MODES.includes(res.blend) ? res.blend : 'NORMAL';
  res.style = STYLE_MODES.includes(res.style) ? res.style : 'FILL';
  res.react = REACT_MODES.includes(res.react) ? res.react : 'OFF';
  res.ease = EASE_MODES.includes(res.ease) ? res.ease : 'SMOOTH';
  res.wipeIn = WIPE_IN_MODES.includes(res.wipeIn) ? res.wipeIn : 'NONE';
  res.font = FONT_MODES.includes(res.font) ? res.font : 'WIDE';
  res.look = LOOK_MODES.includes(res.look) ? res.look : 'CHROME';
  res.gen = VSE_GENS.includes(res.gen) ? res.gen : 'GLOBE';
  res.clip = typeof res.clip === 'string' && res.clip ? (CLIP_WAS[res.clip] || res.clip) : 'cat.png';
  res.clipFps = clamp(Number(res.clipFps != null ? res.clipFps : 12), 2, 30);
  res.clipRev = !!res.clipRev;
  res.clipPing = !!res.clipPing;
  res.clipBeat = !!res.clipBeat;
  res.clipLook = CLIP_LOOKS.includes(res.clipLook) ? res.clipLook : 'RAW';
  res.clipUrl = typeof res.clipUrl === 'string' ? res.clipUrl : '';
  res.solid = typeof res.solid === 'string' && res.solid ? res.solid : 'CREATURES/DUCK';
  res.solidFolder = typeof res.solidFolder === 'string' && res.solidFolder ? res.solidFolder : (res.solid.split('/')[0] || 'CREATURES');
  res.solidPacked = typeof res.solidPacked === 'string' ? res.solidPacked : '';
  res.spin = clamp(Number(res.spin != null ? res.spin : 45), -240, 240);
  res.lyricStyle = LYRIC_STYLES.includes(res.lyricStyle) ? res.lyricStyle : 'KARAOKE';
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

// The editable view is disposable. Linked pictures belong to musical scenes,
// overrides and transitions to their occurrences, and timing to the arrangement.
function filmProject(song) {
  const film = song && song.film;
  if (!film) return null;
  if (!film.linked) return normalizeProject(JSON.parse(JSON.stringify(film)));
  if (!song.sections.length) return null;
  const scenes = song.sections.map((sec, i) => {
    const sc = song.scenes.find(x => x.id === sec.scene);
    const picture = sec.picture || sc?.picture || makeScene(i);
    return { ...picture, name: sc?.name || picture.name, trans: sec.entrance || picture.trans };
  });
  const p = normalizeProject(JSON.parse(JSON.stringify({ master: film.master, scenes })));
  p.scenes.forEach((sc, i) => {
    const sec = song.sections[i];
    sc.bars = sec.bars * (sec.repeat || 1);
  });
  return p;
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
  clipCache: new Map(),
  videoElCache: new Map(),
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

// a photo or a clip has come (or never will): what was drawn without it is drawn again (ui/kit/video-pictures.js)
function arrived() { if (typeof CustomEvent === 'function') root.dispatchEvent(new CustomEvent('video-picture')); }
function getPhoto(src) {
  if (!src) return null;
  const key = src;
  if (rt.photoCache.has(key)) return rt.photoCache.get(key);
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.onload = img.onerror = arrived;
  img.src = src.startsWith('data:') ? src : ('photos/' + src);
  rt.photoCache.set(key, img);
  return img;
}

function getClipImage(file) {
  if (!file) return null;
  if (rt.clipCache.has(file)) return rt.clipCache.get(file);
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.onload = img.onerror = arrived;
  img.src = 'clips/' + file;
  rt.clipCache.set(file, img);
  return img;
}

function getClipVideo(url) {
  if (!url) return null;
  if (rt.videoElCache.has(url)) return rt.videoElCache.get(url);
  if (typeof document === 'undefined') return null;
  const vid = document.createElement('video');
  vid.src = url;
  vid.muted = true;
  vid.loop = true;
  vid.playsInline = true;
  vid.autoplay = true;
  try { vid.play().catch(() => {}); } catch (_) {}
  rt.videoElCache.set(url, vid);
  return vid;
}

function solidToMesh(m) {
  if (!m || !Array.isArray(m.v) || !Array.isArray(m.f) || !m.v.length || !m.f.length) return null;
  const verts = m.v.map(p => [p[0], -p[1], p[2]]); // flip Y so SolidLib models stand upright on 2D canvas
  const faces = m.f;
  const edgeSet = new Set();
  const edges = [];
  for (const f of faces) {
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length];
      const key = a < b ? (a * 65536 + b) : (b * 65536 + a);
      if (!edgeSet.has(key)) { edgeSet.add(key); edges.push([a, b]); }
    }
  }
  return { verts, faces, edges };
}

function getMesh(kind, obj) {
  if (kind === 'SOLID3D') {
    const key = (obj && obj.solidPacked)
      ? ('PACK:' + obj.solidPacked.slice(0, 28) + ':' + obj.solidPacked.length)
      : ('SOLID:' + ((obj && obj.solid) || 'CREATURES/DUCK'));
    if (rt.meshCache.has(key)) return rt.meshCache.get(key);
    const LIB = root.S88SolidLib;
    let built = null;
    if (LIB) {
      try {
        const raw = (obj && obj.solidPacked && LIB.unpack) ? LIB.unpack(obj.solidPacked) : LIB.mesh((obj && obj.solid) || 'CREATURES/DUCK');
        built = solidToMesh(raw);
      } catch (_) {}
    }
    if (!built) built = getMesh('TORUS3D');
    if (rt.meshCache.size > 120) rt.meshCache.delete(rt.meshCache.keys().next().value);
    rt.meshCache.set(key, built);
    return built;
  }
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

function resolvePixProg(obj, kind) {
  if (!obj) return null;
  if (kind === 'GEN' && obj.pixGen) return obj.pixGen;
  if (kind === 'FX' && obj.pixFx) return obj.pixFx;
  const idx = kind === 'GEN' ? obj.prog : obj.fx;
  if (idx == null || idx < 0) return null;
  const micro = root.S88 && root.S88.song && root.S88.song.micro;
  const p = Array.isArray(micro) ? micro[idx] : null;
  return p && Array.isArray(p.px) && p.px.length && !p.error && p.kind === kind ? p : null;
}

function tryDrawVseChip(g, gen, speed, audio, nowMs, color, obj) {
  const GPU = root.S88VideoGPU;
  const pixGen = (gen === 'USER' || (obj && obj.pixGen)) ? resolvePixProg(obj, 'GEN') : null;
  const pixFx = obj ? resolvePixProg(obj, 'FX') : null;
  if (GPU && (pixGen || pixFx) && root.S88PixShader) {
    const lv = clamp((audio && audio.level) || 0, 0, 1);
    const pixCtx = {
      t: Math.floor(rt.timeSec * 30),
      note: (obj && obj.note != null) ? (obj.note | 0) : -1,
      speed: speed != null ? (speed | 0) : 64,
      seed: (obj && obj.seed != null) ? (obj.seed >>> 0) : 1,
      k: (obj && Array.isArray(obj.k)) ? obj.k : [0, 0, 0, 0, 0, 0, 0, 0],
      w: GPU.VSE_W,
      h: GPU.VSE_H,
      keyed: !!(obj && obj.blend === 'KEY'),
      audioLevel: lv,
    };
    if (pixGen && pixFx && GPU.renderPixChain) {
      const cvs = GPU.renderPixChain(pixGen, pixFx, pixCtx);
      if (cvs) { g.drawImage(cvs, 0, 0, W, H); return; }
    } else if (pixGen && GPU.renderPix) {
      const cvs = GPU.renderPix(pixGen, pixCtx);
      if (cvs) { g.drawImage(cvs, 0, 0, W, H); return; }
    } else if (pixFx && obj && obj.fxSrc && GPU.renderPix) {
      const cvs = GPU.renderPix(pixFx, Object.assign({}, pixCtx, { src: obj.fxSrc, palette: obj.fxPalette }));
      if (cvs) { g.drawImage(cvs, 0, 0, W, H); return; }
    }
  }
  if (GPU && GPU.renderVseGen && !pixFx) {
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
    const PX = root.S88Pix;
    if (PX && typeof X.prog === 'function') {
      const gk = pixGen ? PX.encode(pixGen) : null;
      const gKey = gk ? gk.join(',') : '';
      if (rt.vseLastPixGen !== gKey) { rt.vseLastPixGen = gKey; X.prog(0, 0, gk); }
      const fk = pixFx ? PX.encode(pixFx) : null;
      const fKey = fk ? fk.join(',') : '';
      if (rt.vseLastPixFx !== fKey) { rt.vseLastPixFx = fKey; X.prog(0, 1, fk); }
    }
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
    if (obj && obj.seed != null) X.set(0, X.P.SEED, obj.seed | 0);
    if (obj && Array.isArray(obj.k)) {
      for (let j = 0; j < 8; j++) X.set(0, X.P.K0 + j, obj.k[j] | 0);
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

// Pixel-centred triangle coverage with reciprocal depth. The line pass
// consults the same depth buffer, including the far side of a hollow solid.
let retro;
function rasterSolid(g, mesh, proj, style, rgb, fov, size) {
  if (!retro) {
    const c = ensureCanvas(W,H), ctx = c.getContext('2d');
    retro = {c,ctx,z:new Float32Array(W*H),image:ctx.createImageData(W,H)};
  }
  const {c,ctx,z,image} = retro, pixels = image.data;
  pixels.fill(0); z.fill(0);
  const near = .4, line = style === 'HIDDEN', centre = g.getTransform();
  const project = v => [centre.e + v[3]*size*fov/(fov+v[5]), centre.f + v[4]*size*fov/(fov+v[5]), 1/(fov+v[5])];
  const paint = (i,k) => {
    for (let j=0;j<3;j++) pixels[4*i+j] = rgb[j]*Math.min(k,1)+Math.max(0,k-1)*250;
    pixels[4*i+3]=255;
  };
  for (const face of mesh.faces) {
    const poly=[];
    for (let i=0;i<face.length;i++) {
      const a=proj[face[i]], b=proj[face[(i+1)%face.length]];
      if (a[5]+fov>=near) poly.push(project(a));
      if ((a[5]+fov>=near)!==(b[5]+fov>=near)) {
        const t=(near-fov-a[5])/(b[5]-a[5]);
        poly.push(project(a.map((x,j)=>lerp(x,b[j],t))));
      }
    }
    for (let j=2;j<poly.length;j++) {
      const [x,y,d]=poly[0], [u,v,e]=poly[j-1], [r,s,f]=poly[j];
      const det=(u-x)*(s-y)-(v-y)*(r-x); if(Math.abs(det)<1e-6) continue;
      const l=Math.max(0,Math.floor(Math.min(x,u,r))), h=Math.min(W-1,Math.ceil(Math.max(x,u,r)));
      const slope=((e-d)*(r-x)-(f-d)*(u-x))/det*size;
      const shade=clamp(.5+slope,0,1);
      const tone=style==='CHROME' ? .23+1.5*Math.pow(Math.cos(5.6*shade+.5),8) : [.19,.42,.73,1.12][Math.round(shade*3)];
      for(let py=Math.max(0,Math.floor(Math.min(y,v,s)));py<=Math.min(H-1,Math.ceil(Math.max(y,v,s)));py++) {
        for(let px=l;px<=h;px++) {
          const a=((px+.5-x)*(s-y)-(py+.5-y)*(r-x))/det;
          const b=((py+.5-y)*(u-x)-(px+.5-x)*(v-y))/det;
          if(a<0||b<0||a+b>1) continue;
          const i=py*W+px, depth=d+a*(e-d)+b*(f-d);
          if(depth<=z[i]) continue;
          z[i]=depth; paint(i,line ? .075 : tone);
        }
      }
    }
  }
  if (line) for(const [a,b] of mesh.edges) {
    if(proj[a][5]+fov<near||proj[b][5]+fov<near) continue;
    const [x,y,d]=project(proj[a]),[u,v,e]=project(proj[b]);
    const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v)))||1;
    for(let j=0;j<=n;j++) {
      const px=Math.floor(lerp(x,u,j/n)),py=Math.floor(lerp(y,v,j/n)),i=py*W+px;
      if(px>=0&&py>=0&&px<W&&py<H&&lerp(d,e,j/n)+.003>=z[i]) paint(i,1);
    }
  }
  ctx.putImageData(image,0,0); g.save(); g.resetTransform(); g.drawImage(c,0,0); g.restore();
}
function draw3DMesh(g, obj, p, glow, timeSec) {
  const mesh = getMesh(obj.kind, obj);
  const spinDeg = obj.kind === 'SOLID3D' ? ((obj.spin != null ? Number(obj.spin) : 45) * (timeSec || 0)) : 0;
  const radX = (p.rx * Math.PI) / 180;
  const radY = ((p.ry + spinDeg) * Math.PI) / 180;
  const radZ = (p.rot * Math.PI) / 180;
  const cx = Math.cos(radX), sx = Math.sin(radX);
  const cy = Math.cos(radY), sy = Math.sin(radY);
  const cz = Math.cos(radZ), sz = Math.sin(radZ);
  const size = Math.min(W, H) * (obj.kind === 'SOLID3D' ? 0.32 : 0.27) * (p.w / 40) * (p.scale / 100);
  const fov = 3.2;

  const proj = mesh.verts.map(([vx, vy, vz]) => {
    const x1 = vx * cy + vz * sy, z1 = -vx * sy + vz * cy;
    const y2 = vy * cx - z1 * sx, z2 = vy * sx + z1 * cx;
    const x3 = x1 * cz - y2 * sz, y3 = x1 * sz + y2 * cz;
    const k = fov / Math.max(0.8, fov + z2);
    return [x3 * size * k, y3 * size * k, z2, x3, y3, z2];
  });

  const [cr, cg, cb] = hexToRgb(obj.color);
  if (['HIDDEN','POSTER','CHROME'].includes(obj.style)) return rasterSolid(g,mesh,proj,obj.style,[cr,cg,cb],fov,size);
  if (obj.style === 'WIRE' || obj.style === 'OUTLINE' || obj.style === 'NEON') {
    g.strokeStyle = obj.color || '#55ddff';
    g.lineWidth = obj.style === 'NEON' ? 1.8 : 1.05;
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
    // Backface-culled key+rim directional shading sorted back-to-front
    const drawFaces = [];
    for (const f of mesh.faces) {
      if (f.length < 3) continue;
      let zAvg = 0;
      for (const idx of f) zAvg += proj[idx][2];
      zAvg /= f.length;
      const p0 = proj[f[0]], p1 = proj[f[1]], p2 = proj[f[2]];
      // Screen-space winding cull
      const sx1 = p1[0] - p0[0], sy1 = p1[1] - p0[1];
      const sx2 = p2[0] - p0[0], sy2 = p2[1] - p0[1];
      if ((sx1 * sy2 - sy1 * sx2) >= 0) continue;
      // 3D normal lighting
      const ax = p1[3] - p0[3], ay = p1[4] - p0[4], az = p1[5] - p0[5];
      const bx = p2[3] - p0[3], by = p2[4] - p0[4], bz = p2[5] - p0[5];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const nlen = Math.hypot(nx, ny, nz) || 1;
      const key = Math.max(0, (-0.45 * nx - 0.6 * ny - 0.66 * nz) / nlen);
      const rim = Math.max(0, (0.6 * nx - 0.25 * ny + 0.75 * nz) / nlen) * 0.28;
      const shade = clamp(0.24 + key * 0.8 + rim + glow * 0.25, 0.2, 1.18);
      drawFaces.push({ f, zAvg, shade });
    }
    drawFaces.sort((a, b) => b.zAvg - a.zAvg);
    const drawStroke = drawFaces.length < 380;
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 0.55;
    for (const df of drawFaces) {
      const r = clamp(Math.round(cr * df.shade), 0, 255);
      const gr = clamp(Math.round(cg * df.shade), 0, 255);
      const b = clamp(Math.round(cb * df.shade), 0, 255);
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.beginPath();
      df.f.forEach((idx, ii) => {
        if (ii === 0) g.moveTo(proj[idx][0], proj[idx][1]);
        else g.lineTo(proj[idx][0], proj[idx][1]);
      });
      g.closePath();
      g.fill();
      if (drawStroke) g.stroke();
    }
  }
}

function drawClipObject(g, obj, p, audio, nowMs) {
  const bw = (p.w / 100) * W;
  const bh = (p.h / 100) * H;
  const sc = Math.max(0.05, p.scale / 100);
  const dw = bw * sc;
  const dh = bh * sc;
  const look = obj.clipLook || 'RAW';

  let srcEl = null, sx = 0, sy = 0, sw = 0, sh = 0;
  if (obj.clipUrl) {
    const vid = getClipVideo(obj.clipUrl);
    if (vid && vid.readyState >= 2 && vid.videoWidth > 0) {
      srcEl = vid; sw = vid.videoWidth; sh = vid.videoHeight;
      if (vid.paused) try { vid.play().catch(() => {}); } catch (_) {}
    }
  } else {
    const img = obj.tapePrint ? getPhoto(obj.tapePrint) : getClipImage(obj.clip || 'cat.png');
    if (img && img.complete && img.naturalWidth > 0) {
      const fps = clamp(Number(obj.clipFps != null ? obj.clipFps : 12), 2, 30);
      const bpm = (audio && audio.bpm) || 120;
      const effFps = obj.clipBeat ? clamp((bpm / 60) * 4, 2, 30) : fps;
      let rawIdx = p.frame ?? Math.floor(((nowMs || 0) * 0.001) * effFps);
      let frameIdx;
      if (obj.clipPing) {
        const cyc = rawIdx % 126;
        frameIdx = cyc < 64 ? cyc : (126 - cyc);
      } else {
        frameIdx = rawIdx % 64;
      }
      if (obj.clipRev) frameIdx = 63 - frameIdx;
      const cols = 8, rows = 8;
      sw = Math.floor(img.naturalWidth / cols);
      sh = Math.floor(img.naturalHeight / rows);
      sx = (frameIdx % cols) * sw;
      sy = Math.floor(frameIdx / cols) * sh;
      srcEl = img;
    }
  }

  if (!srcEl || sw <= 0 || sh <= 0) {
    // Graceful retro loading placeholder
    const grd = g.createLinearGradient(-dw * 0.5, -dh * 0.5, dw * 0.5, dh * 0.5);
    grd.addColorStop(0, '#0f172a');
    grd.addColorStop(1, '#1e293b');
    g.fillStyle = grd;
    g.fillRect(-dw * 0.5, -dh * 0.5, dw, dh);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.font = '700 10px ui-monospace, monospace';
    g.textAlign = 'center';
    g.fillText(obj.name || 'LOADING CLIP…', 0, 4);
    return;
  }

  // Cover-fit crop
  const srcRatio = sw / sh, dstRatio = dw / dh;
  let csx = sx, csy = sy, csw = sw, csh = sh;
  if (srcRatio > dstRatio) {
    csw = sh * dstRatio;
    csx = sx + (sw - csw) * 0.5;
  } else {
    csh = sw / dstRatio;
    csy = sy + (sh - csh) * 0.5;
  }

  if (look === 'KALEID') {
    const hw = dw * 0.5, hh = dh * 0.5;
    for (let my = -1; my <= 1; my += 2) {
      for (let mx = -1; mx <= 1; mx += 2) {
        g.save();
        g.scale(mx, my);
        g.drawImage(srcEl, csx, csy, csw, csh, 0, 0, hw, hh);
        g.restore();
      }
    }
  } else if (look === 'VHS') {
    g.save();
    g.filter = 'contrast(1.18) saturate(1.25)';
    g.drawImage(srcEl, csx, csy, csw, csh, -dw * 0.5, -dh * 0.5, dw, dh);
    g.globalAlpha *= 0.35;
    g.globalCompositeOperation = 'screen';
    const jit = Math.sin((nowMs || 0) * 0.025) * 3.5;
    g.drawImage(srcEl, csx, csy, csw, csh, -dw * 0.5 + jit, -dh * 0.5, dw, dh);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = -dh * 0.5; y < dh * 0.5; y += 3) g.fillRect(-dw * 0.5, y, dw, 1);
  } else if (look === 'DUOTONE') {
    g.save();
    g.filter = 'grayscale(1) contrast(1.4)';
    g.drawImage(srcEl, csx, csy, csw, csh, -dw * 0.5, -dh * 0.5, dw, dh);
    g.filter = 'none';
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = obj.color || '#38bdf8';
    g.fillRect(-dw * 0.5, -dh * 0.5, dw, dh);
    g.restore();
  } else if (look === 'TINT') {
    g.drawImage(srcEl, csx, csy, csw, csh, -dw * 0.5, -dh * 0.5, dw, dh);
    g.save();
    g.globalCompositeOperation = 'color';
    g.globalAlpha *= 0.65;
    g.fillStyle = obj.color || '#38bdf8';
    g.fillRect(-dw * 0.5, -dh * 0.5, dw, dh);
    g.restore();
  } else {
    g.drawImage(srcEl, csx, csy, csw, csh, -dw * 0.5, -dh * 0.5, dw, dh);
  }
}

function drawLyricsOverlay(g, lyricsState, style, font, look, color, audio, timeSec, fallbackText, yPct) {
  const hasReal = !!(lyricsState && lyricsState.hasLyrics && (lyricsState.curLine || lyricsState.nextLine));
  const curLine = hasReal ? String(lyricsState.curLine || '') : String(fallbackText || '').trim();
  const nextLine = hasReal ? String(lyricsState.nextLine || '') : '';
  if (!curLine && !nextLine) return;
  const words = curLine ? curLine.split(/\s+/).filter(Boolean) : [];
  const activeIdx = hasReal ? clamp(lyricsState.activeWordIdx | 0, 0, Math.max(0, words.length - 1)) : (words.length ? Math.floor((timeSec || 0) * 1.8) % words.length : 0);
  const accent = color || '#ffbb22';
  const yCenter = clamp((yPct != null ? yPct : 82), 10, 92) * 0.01 * H;
  const beat = clamp((audio && audio.level) || 0, 0, 1);
  const stMode = LYRIC_STYLES.includes(style) ? style : 'KARAOKE';

  g.save();
  g.globalCompositeOperation = 'source-over';
  g.textBaseline = 'middle';

  if (stMode === 'BIG') {
    const wTxt = (words[activeIdx] || curLine).toUpperCase();
    const px = Math.round(42 + beat * 16);
    g.font = fontSpec(font || 'WIDE', px);
    g.textAlign = 'center';
    g.shadowColor = accent;
    g.shadowBlur = 16 + beat * 18;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(0,0,0,0.88)';
    g.strokeText(wTxt, W * 0.5, H * 0.5);
    g.fillStyle = '#ffffff';
    g.fillText(wTxt, W * 0.5, H * 0.5);
  } else if (stMode === 'CRAWL') {
    const crawlText = [curLine, nextLine].filter(Boolean).join('   ★   ').toUpperCase();
    const barY = H - 24;
    g.fillStyle = 'rgba(6,12,24,0.82)';
    g.fillRect(0, barY - 12, W, 24);
    g.fillStyle = accent;
    g.fillRect(0, barY - 12, W, 2);
    g.font = fontSpec(font || 'MONO', 13);
    g.textAlign = 'left';
    const tw = Math.max(W, g.measureText(crawlText).width + 80);
    const x = W - (((timeSec || 0) * 68) % (tw + W));
    g.fillStyle = '#ffffff';
    g.fillText(crawlText, x, barY + 1);
  } else if (stMode === 'MTV') {
    g.fillStyle = 'rgba(5,9,20,0.72)';
    g.fillRect(14, yCenter - 20, W - 28, 38);
    g.fillStyle = accent;
    g.fillRect(14, yCenter - 20, 4, 38);
    g.textAlign = 'left';
    g.font = fontSpec(font || 'TECH', 15);
    g.fillStyle = '#ffffff';
    g.fillText(curLine.toUpperCase(), 26, yCenter - 5);
    if (nextLine) {
      g.font = fontSpec('MONO', 10);
      g.fillStyle = 'rgba(226,232,240,0.78)';
      g.fillText(nextLine, 26, yCenter + 10);
    }
  } else if (stMode === 'SUBTITLE') {
    g.textAlign = 'center';
    g.font = fontSpec(font || 'SANS', 16);
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(0,0,0,0.92)';
    g.strokeText(curLine, W * 0.5, yCenter);
    g.fillStyle = accent === '#ffffff' ? '#fef08a' : '#ffffff';
    g.fillText(curLine, W * 0.5, yCenter);
    if (nextLine) {
      g.font = fontSpec('SANS', 11);
      g.lineWidth = 3;
      g.strokeText(nextLine, W * 0.5, yCenter + 17);
      g.fillStyle = 'rgba(226,232,240,0.85)';
      g.fillText(nextLine, W * 0.5, yCenter + 17);
    }
  } else {
    // KARAOKE: translucent bar with word-by-word highlight
    const barH = nextLine ? 42 : 28;
    g.fillStyle = 'rgba(4,8,18,0.76)';
    g.fillRect(12, yCenter - barH * 0.5, W - 24, barH);
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.lineWidth = 1;
    g.strokeRect(12, yCenter - barH * 0.5, W - 24, barH);
    const px = words.length > 6 ? 13 : 16;
    g.font = fontSpec(font || 'WIDE', px);
    g.textAlign = 'left';
    const gap = 6;
    const widths = words.map(w => g.measureText(w.toUpperCase()).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, words.length - 1) * gap;
    let x = Math.max(20, (W - totalW) * 0.5);
    const lineY = nextLine ? yCenter - 7 : yCenter;
    words.forEach((w, i) => {
      const up = w.toUpperCase();
      const isAct = i === activeIdx;
      const isSung = i < activeIdx;
      g.lineWidth = isAct ? 3.5 : 2.5;
      g.strokeStyle = 'rgba(0,0,0,0.9)';
      g.strokeText(up, x, lineY);
      if (isAct) {
        g.shadowColor = accent;
        g.shadowBlur = 10 + beat * 10;
        g.fillStyle = accent;
        g.fillText(up, x, lineY - 1);
        g.shadowBlur = 0;
      } else {
        g.fillStyle = isSung ? '#7dd3fc' : 'rgba(255,255,255,0.92)';
        g.fillText(up, x, lineY);
      }
      x += widths[i] + gap;
    });
    if (nextLine) {
      g.textAlign = 'center';
      g.font = fontSpec('SANS', 10);
      g.fillStyle = 'rgba(203,213,225,0.72)';
      g.fillText(nextLine, W * 0.5, yCenter + 12);
    }
  }
  g.restore();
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

function drawObject(g, obj, p, audio, nowMs, lyricsState) {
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
    tryDrawVseChip(g, obj.gen, obj.speed, audio, nowMs, obj.color, obj);
    g.restore();
    return;
  }

  if (obj.kind === 'CLIP') {
    g.translate(cx, cy);
    g.rotate((p.rot * Math.PI) / 180);
    drawClipObject(g, obj, p, audio, nowMs);
    g.restore();
    return;
  }

  if (obj.kind === 'LYRICS') {
    drawLyricsOverlay(g, lyricsState, obj.lyricStyle, obj.font, obj.look, obj.color, audio, rt.timeSec, obj.text, p.y);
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

  if (obj.kind === 'CUBE3D' || obj.kind === 'TORUS3D' || obj.kind === 'SPHERE3D' || obj.kind === 'PYRAMID3D' || obj.kind === 'SOLID3D') {
    draw3DMesh(g, obj, p, p.glowBoost, rt.timeSec);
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

function renderSceneTo(g, sc, localFrac, audio, nowMs, lyricsState, showAutoLyrics) {
  g.save();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = sc.bg || '#050914';
  g.fillRect(0, 0, W, H);

  const layers = sc.layers || defaultLayers();
  const anySolo = layers.some(l => l.solo);
  let hasLyricsObj = false;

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
      if (o.kind === 'LYRICS') hasLyricsObj = true;
      const p = evalObject(o, sc, localFrac, audio);
      if (o.tapePrint) {
        const phase = o.loopBars > 0 ? (localFrac * sc.bars / o.loopBars) % 1 : localFrac;
        p.frame = Math.min(63, Math.floor(phase * 64));
      }
      root.S88NewSchool?.patch(p, o.patch, audio.cv);
      if (p.opacity <= .005) continue;
      const draw = ctx => drawObject(ctx, o, p, audio, nowMs, lyricsState);
      g.save();
      if (p.light) g.filter = 'brightness(' + Math.max(0, 1 + p.light) + ') drop-shadow(0 0 5px ' + o.color + ')';
      if (p.scan != null) root.S88NewSchool.raster(g, draw, p, o.color);
      else draw(g);
      g.restore();
    }
    g.restore();
  }
  if (showAutoLyrics && !hasLyricsObj && lyricsState && lyricsState.hasLyrics) {
    drawLyricsOverlay(g, lyricsState, 'KARAOKE', 'WIDE', 'NEON', '#ffbb22', audio, rt.timeSec, '', 84);
  }
  g.restore();
}

// Time-addressed faults. Each block has a fixed switching point. The
// transient distortion peaks halfway through a wipe and vanishes at both ends.
function fault(g, a, b, mode, t, amount = 1, phase = t) {
  if (t <= 0 || t >= 1) { g.drawImage(t <= 0 ? a : b,0,0); return; }
  const block = mode === 'BLOCK HOLD', smear = mode === 'SIGNAL SMEAR';
  const h = block ? 18 : smear ? 3 : 6, w = block ? 24 : W;
  const hash = n => { const f = Math.sin(n * 33.37 + 17) * 4381; return f - Math.floor(f); };
  const power = 4 * t * (1-t) * amount;
  for (let y=0; y<H; y+=h) for (let x=0; x<W; x+=w) {
    const k = y * W + x, when = hash(k) * .55 + .45 * (block ? x/W : y/H);
    const src = when <= t ? b : a;
    const d = Math.round(power * (hash(k + Math.floor(phase * 12)) - .5) * (block ? 48 : 128));
    if (smear) {
      const n = Math.round(power * (30 + 120 * hash(k))), start = Math.min(W-n-1, Math.floor(hash(k+5)*(W-n)));
      g.drawImage(src,0,y,W,h,0,y,W,h);
      if (n) g.drawImage(src,start,y,1,h,start,y,n,h);
    } else if (block) {
      const dx = Math.max(0, Math.min(W-w,x+d));
      g.drawImage(src,dx,y,w,h,x,y,w,h);
    } else {
      const dx = (d+W)%W;
      g.drawImage(src,dx,y,W-dx,h,0,y,W-dx,h);
      if (dx) g.drawImage(src,0,y,dx,h,W-dx,y,dx,h);
    }
  }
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

  if (faults.includes(mode)) fault(outCtx,fromCvs,toCvs,mode,eff,trans.amount ?? 1);
  else if (mode === 'CUT') {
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
  const master = proj.master || {};
  const lyricsState = (opts && opts.lyrics) || null;
  const showAutoLyrics = master.showLyrics !== false;
  renderSceneTo(rt.ctxA, state.inTrans ? proj.scenes[state.prevIdx] : sc, state.inTrans ? state.prevFrac : state.localFrac, audio, nowMs, lyricsState, showAutoLyrics);
  if (state.inTrans) {
    renderSceneTo(rt.ctxB, sc, state.localFrac, audio, nowMs, lyricsState, showAutoLyrics);
  }

  const mainCtx = targetCanvas ? targetCanvas.getContext('2d') : null;
  const GPU = root.S88VideoGPU;
  let gpuRes = null;
  if (GPU && GPU.composeFrame) {
    const pre = state.inTrans && faults.includes(state.trans.mode);
    if (pre) compositeTransition(rt.ctxM, rt.bufA, rt.bufB, state.trans, state.transProg);
    gpuRes = GPU.composeFrame(pre ? rt.bufM : rt.bufA, state.inTrans && !pre ? rt.bufB : null, {
      inTrans: state.inTrans && !pre,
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

// ---- stills: one scene, or the middle of a change between two, on a canvas of the caller's (384 x 216). The stage's own
// buffers, trails and clock are left as they were.
/** is everything the scene shows here? asks for what is not */
function sceneReady(sc) {
  let ok = true;
  for (const o of (sc.objects || [])) {
    const img = o.kind === 'PHOTO' ? getPhoto(o.photo) : o.kind === 'CLIP' && !o.clipUrl ? (o.tapePrint ? getPhoto(o.tapePrint) : getClipImage(o.clip || 'cat.png')) : null;
    if (img && !img.complete) ok = false;
    if (o.kind === 'VSE') {
      const GPU = root.S88VideoGPU, X = root.S88Vse;
      if (!(GPU && GPU.getInfo && GPU.getInfo().ready) && X && typeof X.ready === 'function' && !X.ready()) { if (typeof root.ensureVseStarted === 'function') root.ensureVseStarted(); ok = false; }
    }
  }
  return ok;
}
/** draw a scene as it is at `frac` of its length, its clock at `sec`. false: a picture it needs has not come yet */
function still(canvas, sc, frac, sec, cv) {
  if (!sceneReady(sc)) return false;
  ensureBuffers();
  const was = rt.timeSec, tick = rt.vseLastTick;
  rt.timeSec = sec;
  try {
    const g = canvas.getContext('2d');
    if ((sc.objects || []).some(o => o.kind === 'VSE')) { rt.vseLastTick = -1e9; rt.vseLastGen = ''; }
    renderSceneTo(g, sc, frac, { level: 0.35, bins: null, scope: null, bpm: 120, cv }, sec * 1000, null, false);
  } finally { rt.timeSec = was; rt.vseLastTick = tick; rt.vseLastGen = ''; }
  return true;
}
/** draw a transition from picture a to picture b at t (0 to 1) */
function change(canvas, a, b, trans, t) { ensureBuffers(); compositeTransition(canvas.getContext('2d'), a, b, trans, t); }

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
      if (o.kind === 'CLIP' && ((o.start && o.start.w >= 90) && (o.start.h >= 90))) continue;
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

// ======================================================================= WEIRD GENRE VIDEO COMPOSER
function songHasAnyLyrics(song) {
  if (!song || !Array.isArray(song.tracks)) return false;
  for (const tr of song.tracks) {
    if (!tr || !Array.isArray(tr.patterns)) continue;
    for (const pat of tr.patterns) {
      if (!pat || !Array.isArray(pat.notes)) continue;
      for (const n of pat.notes) {
        if (n && typeof n.w === 'string' && n.w.trim()) return true;
      }
    }
  }
  return false;
}

const WEIRD_SOLIDS = [
  'CREATURES/DUCK', 'CREATURES/SHARK', 'CREATURES/WHALE', 'CREATURES/PENGUIN', 'CREATURES/OWL', 'CREATURES/SNAIL',
  'FOOD/PINEAPPLE', 'FOOD/BANANA', 'FOOD/PUMPKIN', 'FOOD/STRAWBERRY', 'FOOD/BROCCOLI', 'FOOD/CORN',
  'PRIMITIVES/TEAPOT', 'VEHICLES/SUBMARINE', 'VEHICLES/RACE CAR', 'VEHICLES/TRAIN', 'VEHICLES/SAILBOAT',
  'FURNITURE/CHAIR', 'FURNITURE/SOFA', 'ARCHITECTURE/CASTLE TOWER', 'ARCHITECTURE/SPIRAL STAIRS',
  'SYMBOLS/STAR 5', 'SYMBOLS/HEART', 'SYMBOLS/MOON',
  'POLYHEDRA/ICOSIDODECAHEDRON', 'POLYHEDRA/SNUB CUBE',
  'ABSTRACT/TORUS KNOT 3-5', 'ABSTRACT/TREFOIL', 'NATURE/PALM', 'NATURE/LOLLIPOP TREE',
];

const WEIRD_PHOTOS = [
  'office-cubicle.png', 'staff-meeting.png', 'astronaut.png', 'dolphin.png', 'bread-basket.png',
  'tabby-cat.png', 'handshake.png', 'shuttle-launch.png', 'sunflowers.png', 'coffee-cup.png',
  'galaxy.png', 'city-at-night.png',
];

const WEIRD_TITLES = [
  'CHANNEL 88', 'PLEASE STAND BY', 'LATE NIGHT TRANSMISSION', 'DUCK ALERT', 'MOOD: SYNCHRONIZED',
  'NOT A DRILL', 'LIVE FROM ORBIT', 'TAPE LOOP 04', 'SIGNAL LOST', 'BROADCAST BEGINS',
];

const WEIRD_TRANS = ['SPIRAL', 'STAR', 'IRIS IN', 'CLOCK', 'CHECKER', 'DIAMOND', 'BLINDS H', 'BARN DOOR', 'ZOOM', 'CROSSFADE', 'WIPE DIAG'];

function composeVideoForSong(song, genreName, seed) {
  const gStr = String(genreName || (song && song.genre) || '').toUpperCase();
  const sName = String((song && (song.name || song.title)) || gStr || 'STELLATE 88').toUpperCase().slice(0, 22);
  let h = (Number(seed) || 1) * 2654435761;
  for (let i = 0; i < gStr.length; i++) h = Math.imul(h ^ gStr.charCodeAt(i), 2246822519);
  for (let i = 0; i < sName.length; i++) h = Math.imul(h ^ sName.charCodeAt(i), 3266489917);
  const rand = () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = arr => arr[Math.floor(rand() * arr.length) % arr.length];

  // Soft genre palette & mood bias
  let bgPool = ['#050914', '#12051f', '#02151a', '#1a0612', '#0b101e', '#141006'];
  let palPool = ['#55ddff', '#ffbb22', '#ff44aa', '#99ff66', '#a78bfa', '#ff6644'];
  let genBias = ['GRID', 'TUNNEL', 'PLASMA', 'GLOBE', 'LASER', 'FLARE', 'STARS', 'SWOOP', 'CYCLE', 'CUBE', 'NOISE', 'BARS'];
  if (/SYNTH|OUTRUN|VAPOR|WAVE/.test(gStr)) { palPool = ['#ff44aa', '#55ddff', '#a78bfa', '#ffbb22']; genBias = ['GRID', 'TUNNEL', 'GLOBE', 'LASER', 'STARS']; }
  else if (/ACID|TECHNO|RAVE|HOUSE|DRUM/.test(gStr)) { palPool = ['#99ff66', '#ff44aa', '#ffbb22', '#55ddff']; genBias = ['LASER', 'TUNNEL', 'CUBE', 'CYCLE', 'PLASMA', 'NOISE']; }
  else if (/JAZZ|LOUNGE|SOUL|FUNK|DISCO/.test(gStr)) { palPool = ['#ffbb22', '#ff6644', '#a78bfa', '#55ddff']; genBias = ['SWOOP', 'FLARE', 'PLASMA', 'GLOBE', 'BARS']; }
  else if (/AMBIENT|SPACE|DUB|CHILL|DRONE/.test(gStr)) { palPool = ['#38bdf8', '#a78bfa', '#99ff66', '#ffffff']; genBias = ['STARS', 'PLASMA', 'GLOBE', 'CYCLE', 'FLARE']; }
  else if (/CHIP|LO.?FI|BIT|ARCADE|GAME/.test(gStr)) { palPool = ['#99ff66', '#ffbb22', '#55ddff', '#ff44aa']; genBias = ['CUBE', 'BARS', 'GRID', 'STARS', 'NOISE']; }

  const hasLyrics = songHasAnyLyrics(song);
  const sceneMap = new Map();
  if (song && Array.isArray(song.scenes)) for (const ss of song.scenes) sceneMap.set(ss.id, ss);
  const secs = (song && Array.isArray(song.sections) && song.sections.length)
    ? song.sections
    : [{ name: 'INTRO', bars: 4 }, { name: 'VERSE', bars: 4 }, { name: 'DROP', bars: 4 }, { name: 'OUTRO', bars: 4 }];

  const scenes = secs.map((sec, i) => {
    const ss = sceneMap.get(sec.scene);
    const scName = String((ss && ss.name) || sec.name || ('SCENE ' + (i + 1))).slice(0, 24);
    const bars = clamp(Math.round((sec.bars || 4) * (sec.repeat || 1)), 1, 32);
    const c1 = pick(palPool);
    const c2 = pick(palPool);
    const bg = pick(bgPool);
    const clip = pick(BUILTIN_CLIPS);
    const clip2 = pick(BUILTIN_CLIPS);
    const solid = pick(WEIRD_SOLIDS);
    const photo = pick(WEIRD_PHOTOS);
    const gen = pick(genBias);
    const title = i === 0 ? sName : (rand() < 0.55 ? scName.toUpperCase() : pick(WEIRD_TITLES));
    const recipe = (i + Math.floor(rand() * 12)) % 10;
    const objs = [];

    if (recipe === 0) {
      objs.push(makeObject('CLIP', 3, { clip: clip.file, clipLook: pick(CLIP_LOOKS), color: c1, clipFps: 10 + Math.floor(rand() * 8) }));
      objs.push(makeObject('SOLID3D', 1, { solid, color: c2, style: pick(['FILL', 'NEON', 'WIRE']), spin: (rand() < 0.5 ? 1 : -1) * (40 + Math.floor(rand() * 50)) }));
      objs.push(makeObject('TEXT', 0, { text: title, font: pick(FONT_MODES), look: pick(LOOK_MODES), color: c1, start: { x: 50, y: 18, w: 80, h: 16, scale: 95, opacity: 90 }, end: { x: 50, y: 18, w: 80, h: 16, scale: 105, opacity: 100 } }));
    } else if (recipe === 1) {
      objs.push(makeObject('VSE', 3, { gen, speed: 50 + Math.floor(rand() * 60), color: c1 }));
      objs.push(makeObject('CLIP', 2, { clip: clip.file, clipLook: 'VHS', blend: 'SCREEN', start: { x: 74, y: 36, w: 42, h: 42, scale: 95, rot: -6, opacity: 88 }, end: { x: 72, y: 38, w: 42, h: 42, scale: 110, rot: 5, opacity: 92 } }));
      objs.push(makeObject('SOLID3D', 1, { solid, color: c2, style: 'WIRE', spin: 72, start: { x: 34, y: 50, w: 42, h: 42, scale: 92, rx: 18, ry: 0, opacity: 100 }, end: { x: 38, y: 48, w: 42, h: 42, scale: 112, rx: 28, ry: 260, opacity: 100 } }));
    } else if (recipe === 2) {
      objs.push(makeObject('CLIP', 3, { clip: clip.file, clipLook: 'KALEID', color: c1, clipPing: true }));
      objs.push(makeObject('WAVE', 2, { color: c2, style: 'NEON', start: { x: 50, y: 50, w: 94, h: 36, scale: 100, opacity: 90 }, end: { x: 50, y: 50, w: 94, h: 36, scale: 100, opacity: 95 } }));
      objs.push(makeObject('TEXT', 0, { text: title, font: 'STENCIL', look: 'NEON', color: c1, start: { x: 50, y: 20, w: 80, h: 16, scale: 95, opacity: 100 }, end: { x: 50, y: 20, w: 80, h: 16, scale: 105, opacity: 100 } }));
    } else if (recipe === 3) {
      objs.push(makeObject('PHOTO', 3, { name: photo.replace(/\.[^.]+$/, ''), photo, start: { x: 50, y: 50, w: 100, h: 100, scale: 104, opacity: 88 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 120, opacity: 92 } }));
      objs.push(makeObject('SOLID3D', 1, { solid, color: c1, style: 'FILL', spin: 55, start: { x: 28, y: 50, w: 38, h: 38, scale: 90, rx: 14, ry: 0, opacity: 100 }, end: { x: 72, y: 46, w: 38, h: 38, scale: 112, rx: 24, ry: 300, opacity: 100 } }));
      objs.push(makeObject('VSE', 2, { gen: 'STARS', speed: 48, blend: 'ADD', start: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 45 }, end: { x: 50, y: 50, w: 100, h: 100, scale: 100, opacity: 55 } }));
    } else if (recipe === 4) {
      objs.push(makeObject('CLIP', 3, { clip: clip.file, clipLook: 'DUOTONE', color: c1, clipRev: rand() < 0.4 }));
      objs.push(makeObject('CLIP', 2, { clip: clip2.file, clipLook: 'RAW', blend: 'DIFFERENCE', start: { x: 50, y: 50, w: 66, h: 66, scale: 92, rot: -4, opacity: 72 }, end: { x: 50, y: 50, w: 66, h: 66, scale: 112, rot: 4, opacity: 78 } }));
      objs.push(makeObject('RING', 1, { color: c2, style: 'NEON', react: 'SCALE' }));
    } else if (recipe === 5) {
      objs.push(makeObject('VSE', 3, { gen, speed: 68, color: c1 }));
      objs.push(makeObject('BARSEQ', 2, { color: c2, style: 'NEON' }));
      objs.push(makeObject('SOLID3D', 1, { solid, color: c1, style: 'NEON', spin: -64 }));
      objs.push(makeObject('TEXT', 0, { text: title, font: 'WIDE', look: 'CHROME', start: { x: 50, y: 18, w: 80, h: 16, scale: 90, opacity: 100 }, end: { x: 50, y: 18, w: 80, h: 16, scale: 104, opacity: 100 } }));
    } else if (recipe === 6) {
      objs.push(makeObject('CLIP', 3, { clip: 'f-countdown.png', clipLook: 'TINT', color: c1, clipBeat: true }));
      objs.push(makeObject('SOLID3D', 1, { solid: 'ABSTRACT/TORUS KNOT 3-5', color: c2, style: 'WIRE', spin: 82 }));
      objs.push(makeObject('SOLID3D', 2, { solid, color: c1, style: 'FILL', spin: -52, start: { x: 24, y: 68, w: 28, h: 28, scale: 85, rx: 10, ry: 0, opacity: 92 }, end: { x: 76, y: 32, w: 28, h: 28, scale: 105, rx: 32, ry: 320, opacity: 92 } }));
    } else if (recipe === 7) {
      objs.push(makeObject('VSE', 3, { gen: 'PLASMA', speed: 62, color: c1 }));
      objs.push(makeObject('CLIP', 2, { clip: 'singalong.png', clipLook: 'VHS', blend: 'SCREEN', start: { x: 50, y: 50, w: 86, h: 86, scale: 100, opacity: 70 }, end: { x: 50, y: 50, w: 86, h: 86, scale: 112, opacity: 78 } }));
      objs.push(makeObject('SOLID3D', 1, { solid, color: c2, style: 'FILL', spin: 48 }));
    } else if (recipe === 8) {
      objs.push(makeObject('CLIP', 3, { clip: 'f-weather.png', clipLook: 'RAW', clipFps: 14 }));
      objs.push(makeObject('SOLID3D', 1, { solid: 'VEHICLES/SUBMARINE', color: '#ffbb22', style: 'FILL', spin: 38, start: { x: 18, y: 46, w: 42, h: 42, scale: 90, rx: 8, ry: 20, opacity: 100 }, end: { x: 82, y: 50, w: 42, h: 42, scale: 105, rx: 14, ry: 160, opacity: 100 } }));
      objs.push(makeObject('TEXT', 0, { text: 'FORECAST: ' + gStr.slice(0, 12), font: 'MONO', look: 'SOLID', color: '#99ff66', start: { x: 50, y: 18, w: 86, h: 14, scale: 95, opacity: 100 }, end: { x: 50, y: 18, w: 86, h: 14, scale: 95, opacity: 100 } }));
    } else {
      objs.push(makeObject('CLIP', 3, { clip: clip.file, clipLook: 'TINT', color: c2, clipFps: 12 }));
      objs.push(makeObject('TORUS3D', 2, { color: c1, style: 'WIRE', react: 'SCALE', start: { x: 50, y: 48, w: 56, h: 56, scale: 90, rx: 24, ry: 0, opacity: 80 }, end: { x: 50, y: 48, w: 56, h: 56, scale: 118, rx: 64, ry: 260, opacity: 90 } }));
      objs.push(makeObject('SOLID3D', 1, { solid, color: c2, style: 'FILL', spin: 60 }));
    }

    if (hasLyrics) {
      objs.push(makeObject('LYRICS', 0, {
        name: 'Lyrics',
        lyricStyle: i % 3 === 1 ? 'MTV' : (i % 3 === 2 ? 'SUBTITLE' : 'KARAOKE'),
        color: c1,
        font: 'WIDE',
        start: { x: 50, y: 83, w: 92, h: 20, scale: 100, opacity: 100 },
        end: { x: 50, y: 83, w: 92, h: 20, scale: 100, opacity: 100 },
      }));
    }

    return makeScene(i, {
      name: scName,
      bars,
      bg,
      color: c1,
      trans: {
        mode: i === 0 ? 'CUT' : pick(WEIRD_TRANS),
        beats: i === 0 ? 1 : (rand() < 0.5 ? 2 : 3),
        soft: 18 + Math.floor(rand() * 26),
        border: rand() < 0.65 ? 3 : 0,
        bcol: c2,
        angle: Math.floor(rand() * 360),
        rev: rand() < 0.3,
      },
      objects: objs,
    });
  });

  return {
    v: 2,
    master: { trails: rand() < 0.4 ? 22 : 12, bloom: 30, vignette: 32, scan: rand() < 0.35, guides: true, showLyrics: true },
    scenes,
  };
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
  CLIP_LOOKS,
  LYRIC_STYLES,
  BUILTIN_CLIPS,
  TRANS_MODES, faults, fault,
  OBJ_KINDS,
  SWATCH_COLORS,
  BG_COLORS,
  makePose,
  makeObject,
  makeScene,
  cloneObject,
  cloneScene,
  createDefaultProject,
  composeVideoForSong,
  normalizeProject,
  normalizeObject,
  filmProject, syncScenesToSong,
  totalBars,
  evalObject,
  resolveAtBar,
  renderFrame,
  still,
  change,
  sceneReady,
  hitTestObject,
};
})(typeof window !== 'undefined' ? window : globalThis);
