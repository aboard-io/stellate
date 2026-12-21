// STELLATE 88 — Studio, Drone Lab, Visual Experiments & Play Studios
// Self-contained module powering the top-bar STUDIO drawer in minimal-design style.
(function (root) {
'use strict';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const FFB_FREQS = [125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600];
const FFB_LABELS = ['125', '175', '250', '350', '500', '700', '1k', '1.4k', '2k', '2.8k', '4k', '5.6k'];

const APPS = [
  { id: 'gallery', title: 'ALL STUDIOS', cat: 'INDEX', col: 'amber', about: 'Launchpad for every lab, visual experiment, play studio, and modular rack.' },
  { id: 'drone', title: 'DRONE LAB', cat: 'LABS', col: 'amber', about: '4-voice harmonic + pink-noise drone through a 12-band Fixed Filter Bank with live scope.' },
  { id: 'visuals', title: 'VISUAL LAB', cat: 'VISUAL', col: 'cyan', about: '10 real-time generative shaders, 32×20 Pixel Paint + 3D DVE, and 47 SPL picture scripts.' },
  { id: 'solar', title: 'SOLAR SYSTEM', cat: 'PLAY', col: 'blue', about: 'Orbital Euclidean rhythm planets around a chord-cycling Sun.' },
  { id: 'life', title: 'LIFE SEQUENCER', cat: 'PLAY', col: 'green', about: 'Conway Game of Life 8×16 toroidal scale-locked cellular sequencer.' },
  { id: 'gravity', title: 'GRAVITY & PENDULUM', cat: 'PLAY', col: 'violet', about: 'Bouncing arpeggiator particles, Euclidean polygons & polyrhythmic pendulums.' },
  { id: 'garden', title: 'GARDEN & POCKET', cat: 'PLAY', col: 'green', about: 'Sound Garden with wandering fireflies, plus Pocket Harp & chord pads.' },
  { id: 'subway', title: 'HARMONIC SUBWAY', cat: 'PLAY', col: 'amber', about: '10-station chord transit map with 4 colored progression lines.' },
  { id: 'bandstand', title: 'THE BANDSTAND', cat: 'PLAY', col: 'blue', about: '2D acoustic stage controlling real stereo pan, level, and reverb depth.' },
  { id: 'racks', title: 'TAPE & RACKS', cat: 'RACKS', col: 'red', about: '4-loop generation-loss / tape wear lab and modular rack launcher.' },
];

const DRONE_PRESETS = [
  { id: 'cab55', name: 'CABINET 55 DRONE', root: 2, oct: 2, voices: [1.0, 0.7, 0.85, 0.25], noise: 0.16, detune: 9, lfoRate: 0.15, lfoDepth: 0.28, drive: 0.18, space: 0.72, bands: [0.12, 0.22, 0.92, 0.24, 0.22, 1.0, 0.22, 0.22, 0.9, 0.2, 0.12, 0.08] },
  { id: 'tanpura', name: 'TANPURA / RAGA', root: 0, oct: 2, voices: [1.0, 0.92, 0.65, 0.55], noise: 0.06, detune: 14, lfoRate: 0.24, lfoDepth: 0.35, drive: 0.34, space: 0.58, bands: [0.2, 0.35, 0.65, 0.5, 0.85, 0.75, 0.95, 0.55, 0.8, 0.6, 0.45, 0.35] },
  { id: 'west', name: 'WEST COAST DRIFT', root: 7, oct: 2, voices: [0.8, 0.6, 0.9, 0.68], noise: 0.22, detune: 19, lfoRate: 0.11, lfoDepth: 0.42, drive: 0.52, space: 0.8, bands: [0.4, 0.85, 0.3, 0.9, 0.25, 0.55, 0.9, 0.3, 0.7, 0.85, 0.35, 0.2] },
  { id: 'glass', name: 'GLASS CATHEDRAL', root: 4, oct: 3, voices: [0.72, 0.85, 0.35, 0.95], noise: 0.08, detune: 6, lfoRate: 0.09, lfoDepth: 0.22, drive: 0.08, space: 0.92, bands: [0.05, 0.08, 0.18, 0.32, 0.45, 0.7, 0.88, 0.95, 0.92, 0.84, 0.72, 0.55] },
  { id: 'sub', name: 'SUBTERRANEAN SUB', root: 2, oct: 1, voices: [0.95, 0.3, 1.0, 0.08], noise: 0.28, detune: 4, lfoRate: 0.07, lfoDepth: 0.18, drive: 0.42, space: 0.45, bands: [1.0, 0.92, 0.75, 0.45, 0.22, 0.14, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02] },
  { id: 'choir', name: 'SPECTRAL CHOIR', root: 9, oct: 2, voices: [0.9, 0.55, 0.5, 0.75], noise: 0.12, detune: 12, lfoRate: 0.19, lfoDepth: 0.32, drive: 0.16, space: 0.84, bands: [0.1, 0.15, 0.25, 0.95, 0.35, 0.98, 0.2, 0.18, 0.82, 0.7, 0.25, 0.12] },
];

const VISUAL_MODES = [
  { id: 'plasma', name: 'PLASMA' },
  { id: 'munch', name: 'MUNCHING SQUARES' },
  { id: 'tunnel', name: 'TUNNEL' },
  { id: 'kaleido', name: 'KALEIDOSCOPE' },
  { id: 'orbit', name: 'VECTOR ORBIT' },
  { id: 'bloom', name: 'BLOOM' },
  { id: 'spiral', name: 'SPIRAL' },
  { id: 'pendwave', name: 'PENDULUM WAVE' },
  { id: 'lava', name: 'LAVA / MARBLE' },
  { id: 'scope', name: 'MATRIX SCOPE' },
];

const VISUAL_PALETTES = {
  STELLATE: ['#0E141A', '#1D5BFF', '#00A859', '#FFB800', '#FF4B4B', '#F4F1EA'],
  RAINBOW: ['#080814', '#FF2E63', '#FF9F1C', '#FFE600', '#00F5D4', '#4361EE'],
  PHOSPHOR: ['#041208', '#0A3317', '#136B30', '#1FD655', '#7BFF9E', '#E6FFEC'],
  HEAT: ['#14050B', '#4A0E2E', '#9E1B32', '#E85D04', '#FFBA08', '#FFF3B0'],
  MONO: ['#0B0D10', '#2B313A', '#55606E', '#8C97A4', '#C5CDD6', '#F8FAFC'],
  VAPOR: ['#120428', '#3A0CA3', '#7209B7', '#F72585', '#4CC9F0', '#F4F1EA'],
};

const PAINT_COLORS = ['#FFB800', '#1D5BFF', '#00A859', '#FF4B4B', '#2DD4BF', '#A78BFA', '#F4F1EA', '#F97316', '#EC4899', '#38BDF8', '#84CC16', '#111111'];

const SUBWAY_STATIONS = [
  { id: 0, x: 0.16, y: 0.50, name: 'CENTRAL', roman: 'I', deg: 0, q: 'MAJ7' },
  { id: 1, x: 0.36, y: 0.24, name: 'VELVET', roman: 'vi', deg: 5, q: 'M7' },
  { id: 2, x: 0.58, y: 0.24, name: 'MEADOW', roman: 'IV', deg: 3, q: 'MAJ7' },
  { id: 3, x: 0.82, y: 0.50, name: 'GRAND', roman: 'V', deg: 4, q: '7' },
  { id: 4, x: 0.36, y: 0.76, name: 'BLUE NOTE', roman: 'ii', deg: 1, q: 'M7' },
  { id: 5, x: 0.58, y: 0.76, name: 'LANTERN', roman: 'iii', deg: 2, q: 'M7' },
  { id: 6, x: 0.16, y: 0.20, name: 'STARLIGHT', roman: 'bVI', deg: 8, q: 'MAJ7', semi: 8 },
  { id: 7, x: 0.82, y: 0.20, name: 'HORIZON', roman: 'bVII', deg: 10, q: '9', semi: 10 },
  { id: 8, x: 0.16, y: 0.80, name: 'MIDNIGHT', roman: 'iv', deg: 3, q: 'M7' },
  { id: 9, x: 0.82, y: 0.80, name: 'SKYLINE', roman: 'Iadd9', deg: 0, q: 'ADD9' },
];

const SUBWAY_LINES = [
  { id: 'GOLD', label: 'GOLD POP', col: '#FFB800', stops: [0, 3, 1, 2] },
  { id: 'BLUE', label: 'BLUE JAZZ', col: '#1D5BFF', stops: [4, 3, 0, 1] },
  { id: 'CORAL', label: 'CORAL FILM', col: '#FF4B4B', stops: [0, 6, 7, 9] },
  { id: 'GREEN', label: 'GREEN LIFT', col: '#00A859', stops: [1, 2, 0, 5] },
];

const RACKS_CATALOG = [
  { id: 'cabinet-55-drone', title: 'CABINET 55 DRONE', path: 'spl/racks/cabinet-55-drone.spl', about: '3 oscillators + pink noise through 914 fixed filter bank.', cut: 48, res: 54, rev: 78, drive: 22 },
  { id: 'east-coast', title: 'EAST COAST', path: 'spl/racks/east-coast.spl', about: 'Ladder filter, punchy envelopes & subtractive lead.', cut: 62, res: 32, rev: 28, drive: 18 },
  { id: 'west-200', title: 'WEST 200', path: 'spl/racks/west-200.spl', about: 'Wavefolder, complex oscillator & low-pass gate.', cut: 78, res: 40, rev: 48, drive: 64 },
  { id: 'acid-box', title: 'ACID BOX', path: 'spl/racks/acid-box.spl', about: 'Squelchy resonant monophonic bass machine.', cut: 42, res: 82, rev: 18, drive: 56 },
  { id: 'dnb-rig', title: 'DNB RIG', path: 'spl/racks/dnb-rig.spl', about: 'Reese detune stack & punchy breakbus.', cut: 55, res: 48, rev: 22, drive: 44 },
  { id: 'west-vocoder', title: 'WEST VOCODER', path: 'spl/racks/west-cabinet-vocoder.spl', about: 'Dual spectral filter bank talking drone.', cut: 68, res: 62, rev: 60, drive: 30 },
];

const LOSS_PRESETS = [
  { id: 'tape', label: 'TAPE', speed: 98, wow: 28, hiss: 22, drive: 34, fb: 48 },
  { id: 'film', label: 'FILM', speed: 96, wow: 38, hiss: 34, drive: 24, fb: 40 },
  { id: 'disc', label: 'DISC', speed: 100, wow: 18, hiss: 48, drive: 44, fb: 30 },
  { id: 'digital', label: 'DIGITAL', speed: 100, wow: 4, hiss: 16, drive: 68, fb: 52 },
  { id: 'room', label: 'ROOM', speed: 100, wow: 12, hiss: 10, drive: 12, fb: 72 },
];

// ============================================================================
// PURE TESTABLE HELPERS
// ============================================================================
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function midiToHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function euclidSteps(hits, steps, rot = 0) {
  const n = Math.max(1, Math.round(steps || 8));
  const k = clamp(Math.round(hits || 0), 0, n);
  if (k === 0) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * k) / n);
    const b = Math.floor(((i + 1) * k) / n);
    if (b > a) out.push((i + (rot || 0) + n) % n);
  }
  return out;
}

function evolveLifeGrid(grid, rows = 8, cols = 16) {
  const next = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const rr = (r + dr + rows) % rows;
          const cc = (c + dc + cols) % cols;
          if (grid[rr] && grid[rr][cc]) n++;
        }
      }
      const alive = !!(grid[r] && grid[r][c]);
      row.push(alive ? (n === 2 || n === 3) : n === 3);
    }
    next.push(row);
  }
  return next;
}

function makeEmptyLifeGrid(rows = 8, cols = 16) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
}

function seedLifePreset(kind) {
  const g = makeEmptyLifeGrid(8, 16);
  if (kind === 'glider') {
    [[1, 2], [2, 3], [3, 1], [3, 2], [3, 3], [4, 9], [5, 10], [6, 8], [6, 9], [6, 10]].forEach(([r, c]) => { g[r][c] = true; });
  } else if (kind === 'pulsar') {
    [[2, 4], [2, 5], [2, 6], [4, 4], [4, 5], [4, 6], [2, 10], [3, 10], [4, 10], [5, 12], [6, 12]].forEach(([r, c]) => { g[r][c] = true; });
  } else {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) g[r][c] = Math.random() < 0.28;
  }
  return g;
}

// ============================================================================
// RUNTIME STATE & AUDIO/ANIMATION LIFECYCLE
// ============================================================================
const runtime = {
  raf: 0,
  timers: [],
  activeApp: '',
  // Web Audio Drone engine
  drone: {
    ctx: null,
    nodes: null,
    running: false,
    presetId: 'cab55',
    root: 2, // D
    oct: 2,
    voices: [1.0, 0.7, 0.85, 0.25],
    noise: 0.16,
    detune: 9,
    lfoRate: 0.15,
    lfoDepth: 0.28,
    drive: 0.18,
    space: 0.72,
    bands: DRONE_PRESETS[0].bands.slice(),
    phase: 0,
  },
  vis: {
    sub: 'shaders', // shaders | paint | pictures
    mode: 'plasma',
    palette: 'STELLATE',
    playing: true,
    speed: 55,
    paramA: 48,
    paramB: 52,
    audioReact: true,
    px: 0.5,
    py: 0.5,
    t: 0,
    picFilter: '',
    paintTool: 'draw',
    paintCol: '#FFB800',
    paintGrid: Array.from({ length: 32 * 20 }, () => ''),
    dveRx: 0,
    dveRy: 0,
    dveRz: 0,
  },
  solar: {
    playing: false,
    angle: 0,
    chordIdx: 0,
    planets: [
      { name: 'KICK', hits: 4, steps: 16, r: 0.16, col: '#FF4B4B', muted: false, lastStep: -1, isDrum: true, pad: 0 },
      { name: 'BASS', hits: 3, steps: 8, r: 0.26, col: '#FFB800', muted: false, lastStep: -1, noteOff: -12 },
      { name: 'KEYS', hits: 5, steps: 16, r: 0.36, col: '#00A859', muted: false, lastStep: -1, noteOff: 0 },
      { name: 'LEAD', hits: 7, steps: 12, r: 0.44, col: '#1D5BFF', muted: false, lastStep: -1, noteOff: 12 },
    ],
  },
  life: {
    playing: false,
    step: -1,
    gen: 0,
    auto: true,
    grid: seedLifePreset('glider'),
    pitches: [74, 72, 69, 67, 64, 62, 60, 57],
  },
  gravity: {
    sub: 'arena', // arena | pendulum
    playing: true,
    t: 0,
    xyX: 0.62,
    xyY: 0.45,
    balls: [
      { x: 0.28, y: 0.32, vx: 0.34, vy: 0.42, deg: 0, label: 'I', col: '#FFB800' },
      { x: 0.66, y: 0.48, vx: -0.28, vy: 0.36, deg: 4, label: 'V', col: '#1D5BFF' },
      { x: 0.48, y: 0.22, vx: 0.22, vy: -0.34, deg: 6, label: 'VII', col: '#FF4B4B' },
    ],
    pendulums: [
      { period: 2, label: '2B', deg: 0, col: '#FFB800', lastSide: 0 },
      { period: 3, label: '3B', deg: 2, col: '#00A859', lastSide: 0 },
      { period: 4, label: '4B', deg: 4, col: '#1D5BFF', lastSide: 0 },
      { period: 5, label: '5B', deg: 5, col: '#A78BFA', lastSide: 0 },
      { period: 7, label: '7B', deg: 6, col: '#FF4B4B', lastSide: 0 },
    ],
  },
  garden: {
    sub: 'garden', // garden | pocket
    weather: 'DAWN',
    playing: true,
    items: [
      { x: 0.25, y: 0.35, kind: 'stone', deg: 0, lastHit: 0 },
      { x: 0.52, y: 0.55, kind: 'reed', deg: 2, lastHit: 0 },
      { x: 0.74, y: 0.32, kind: 'stone', deg: 4, lastHit: 0 },
      { x: 0.38, y: 0.72, kind: 'reed', deg: 5, lastHit: 0 },
    ],
    flies: [
      { x: 0.2, y: 0.4, vx: 0.16, vy: 0.12 },
      { x: 0.7, y: 0.6, vx: -0.14, vy: 0.15 },
    ],
    tool: 'stone',
    lastPad: 'I',
  },
  subway: {
    route: [0, 1, 2, 3],
    line: 'GOLD',
  },
  loss: {
    preset: 'tape',
    speed: 98,
    wow: 28,
    hiss: 22,
    drive: 34,
    fb: 48,
  },
};

function clearRafAndTimers() {
  if (runtime.raf) { cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  for (const id of runtime.timers) clearTimeout(id);
  runtime.timers = [];
}

function stopDroneAudio() {
  const d = runtime.drone;
  d.running = false;
  if (d.nodes && d.ctx) {
    try {
      const now = d.ctx.currentTime;
      d.nodes.master.gain.cancelScheduledValues(now);
      d.nodes.master.gain.setTargetAtTime(0.0001, now, 0.04);
      const oldNodes = d.nodes;
      setTimeout(() => {
        try { oldNodes.oscs.forEach(o => o.stop()); } catch (_) {}
        try { oldNodes.noise.stop(); } catch (_) {}
        try { oldNodes.lfo.stop(); } catch (_) {}
        try { oldNodes.master.disconnect(); } catch (_) {}
      }, 220);
    } catch (_) {}
  }
  d.nodes = null;
}

function stopAll() {
  clearRafAndTimers();
  stopDroneAudio();
  if (root.S88StudioRunner && root.S88StudioRunner.stopAll) root.S88StudioRunner.stopAll();
  runtime.solar.playing = false;
  runtime.life.playing = false;
  runtime.life.step = -1;
}

function makeNoiseBuffer(ctx, secs = 3) {
  const len = Math.max(1024, Math.floor(ctx.sampleRate * secs));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.05;
    b6 = w * 0.115926;
  }
  return buf;
}

function makeDriveCurve(amount) {
  const k = Math.max(1, amount * 40);
  const n = 512;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * (1 + k * 0.12));
  }
  return curve;
}

function makeImpulse(ctx, secs = 2.6) {
  const len = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
    }
  }
  return buf;
}

function startDroneAudio() {
  const AC = root.AudioContext || root.webkitAudioContext;
  if (!AC) return false;
  const d = runtime.drone;
  if (!d.ctx) d.ctx = new AC();
  if (d.ctx.state === 'suspended') {
    d.ctx.resume().catch(() => {});
  }
  stopDroneAudio();
  const ctx = d.ctx;
  const baseMidi = (d.oct + 1) * 12 + d.root;
  const ratios = [0, 7, -12, 19]; // fundamental, fifth, sub, shimmer

  const sum = ctx.createGain();
  sum.gain.value = 0.25;
  const shaper = ctx.createWaveShaper();
  shaper.curve = makeDriveCurve(d.drive);
  sum.connect(shaper);

  const bankMix = ctx.createGain();
  bankMix.gain.value = 0.9;
  const filters = FFB_FREQS.map((freq, i) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.value = d.bands[i] * 0.65;
    shaper.connect(bp);
    bp.connect(g);
    g.connect(bankMix);
    return { bp, g };
  });

  const vca = ctx.createGain();
  vca.gain.value = 0.72;
  bankMix.connect(vca);

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = Math.max(0.03, d.lfoRate);
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = d.lfoDepth * 0.35;
  lfo.connect(lfoGain);
  lfoGain.connect(vca.gain);
  lfo.start();

  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.buffer = makeImpulse(ctx, 2.8);
  dry.gain.value = 1 - d.space * 0.5;
  wet.gain.value = d.space * 0.85;
  vca.connect(dry);
  vca.connect(conv);
  conv.connect(wet);

  const master = ctx.createGain();
  master.gain.value = 0.001;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  dry.connect(master);
  wet.connect(master);
  master.connect(analyser);
  analyser.connect(ctx.destination);
  master.gain.setTargetAtTime(0.45, ctx.currentTime, 0.25);

  const oscGains = [];
  const oscs = ratios.map((semi, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sawtooth';
    o.frequency.value = midiToHz(baseMidi + semi);
    o.detune.value = (i % 2 ? 1 : -1) * d.detune * (i === 0 ? 0.2 : 0.7);
    const g = ctx.createGain();
    g.gain.value = d.voices[i] * 0.35;
    o.connect(g);
    g.connect(sum);
    o.start();
    oscGains.push(g);
    return o;
  });

  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 3);
  noise.loop = true;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = d.noise * 0.8;
  noise.connect(noiseGain);
  noiseGain.connect(sum);
  noise.start();

  d.nodes = { oscs, oscGains, noise, noiseGain, filters, shaper, lfo, lfoGain, dry, wet, master, analyser };
  d.running = true;
  return true;
}

function syncDroneParams() {
  const d = runtime.drone;
  if (!d.nodes || !d.ctx) return;
  const now = d.ctx.currentTime;
  const baseMidi = (d.oct + 1) * 12 + d.root;
  const ratios = [0, 7, -12, 19];
  d.nodes.oscs.forEach((o, i) => {
    o.frequency.setTargetAtTime(midiToHz(baseMidi + ratios[i]), now, 0.08);
    o.detune.setTargetAtTime((i % 2 ? 1 : -1) * d.detune * (i === 0 ? 0.2 : 0.7), now, 0.08);
    d.nodes.oscGains[i].gain.setTargetAtTime(d.voices[i] * 0.35, now, 0.08);
  });
  d.nodes.noiseGain.gain.setTargetAtTime(d.noise * 0.8, now, 0.08);
  d.nodes.filters.forEach((f, i) => f.g.gain.setTargetAtTime(d.bands[i] * 0.65, now, 0.06));
  d.nodes.shaper.curve = makeDriveCurve(d.drive);
  d.nodes.lfo.frequency.setTargetAtTime(Math.max(0.03, d.lfoRate), now, 0.08);
  d.nodes.lfoGain.gain.setTargetAtTime(d.lfoDepth * 0.35, now, 0.08);
  d.nodes.dry.gain.setTargetAtTime(1 - d.space * 0.5, now, 0.08);
  d.nodes.wet.gain.setTargetAtTime(d.space * 0.85, now, 0.08);
}

// ============================================================================
// 1. ALL STUDIOS GALLERY
// ============================================================================
function categorizeSplStudio(sd) {
  const id = String((sd && sd.id) || '').toLowerCase();
  if (/^tool-/.test(id)) return 'DSP TOOL WORKBENCHES';
  if (/(study|grain-keys)$/.test(id)) return 'AUDIO STUDIES';
  if (['acid', 'pulse', 'dj', 'drum-and-bass', 'dub-cartridge', 'perform-desk', 'synth-drop-lab', 'bandstand-live', 'pocket-canvas', 'life-sequencer', 'gravity-arp', 'pendulum-clock'].includes(id)) return 'GROOVEBOX & PERFORMANCE STUDIOS';
  if (['acid-line', 'breaks-resample', 'build-instrument', 'cabinet', 'east-coast', 'horns', 'piano-pedals', 'sing-a-line', 'west-200', 'west-coast'].includes(id)) return 'MODULAR RACK STUDIOS';
  if (['tape', 'mix', 'melody', 'cubes', 'genres', 'genre-ears'].includes(id)) return 'TAPE, MIX, MELODY & CUBES';
  return 'THEORY & HARMONY ROOMS';
}

function mountGallery(container, host) {
  const groups = [
    { label: 'EXPERIMENTAL LABS', ids: ['drone', 'visuals'] },
    { label: 'INTERACTIVE PLAY STUDIOS', ids: ['solar', 'life', 'gravity', 'garden', 'subway', 'bandstand'] },
    { label: 'TAPE, LOSS & MODULAR RACKS', ids: ['racks'] },
  ];
  const sections = groups.map(grp => {
    const tiles = grp.ids.map(id => {
      const app = APPS.find(a => a.id === id);
      if (!app) return '';
      return `
        <button type="button" class="st-tile st-tone-${app.col}" data-st-open="${app.id}">
          <div class="st-tile-top">
            <span class="st-tile-cat">${esc(app.cat)}</span>
            <span class="st-tile-title">${esc(app.title)}</span>
          </div>
          <div class="st-tile-about">${esc(app.about)}</div>
        </button>`;
    }).join('');
    return `<div class="raw-col"><div class="raw-card-title">${esc(grp.label)}</div><div class="st-gallery">${tiles}</div></div>`;
  }).join('');

  const splStudios = (host && host.getStudios) ? (host.getStudios() || []) : [];
  const catOrder = [
    'GROOVEBOX & PERFORMANCE STUDIOS',
    'MODULAR RACK STUDIOS',
    'TAPE, MIX, MELODY & CUBES',
    'DSP TOOL WORKBENCHES',
    'AUDIO STUDIES',
    'THEORY & HARMONY ROOMS',
  ];
  const catTones = {
    'GROOVEBOX & PERFORMANCE STUDIOS': 'amber',
    'MODULAR RACK STUDIOS': 'red',
    'TAPE, MIX, MELODY & CUBES': 'green',
    'DSP TOOL WORKBENCHES': 'cyan',
    'AUDIO STUDIES': 'violet',
    'THEORY & HARMONY ROOMS': 'blue',
  };
  let splSections = '';
  if (splStudios.length) {
    const byCat = new Map();
    for (const sd of splStudios) {
      const c = categorizeSplStudio(sd);
      if (!byCat.has(c)) byCat.set(c, []);
      byCat.get(c).push(sd);
    }
    splSections = catOrder.filter(c => byCat.has(c)).map(c => {
      const list = byCat.get(c);
      const tone = catTones[c] || 'blue';
      const tiles = list.map(sd => `
        <button type="button" class="st-tile st-tone-${tone}" data-st-room="${esc(sd.id)}" data-st-path="${esc(sd.path || ('spl/studios/' + sd.id + '.spl'))}" data-st-title="${esc(sd.name || sd.id)}">
          <div class="st-tile-top">
            <span class="st-tile-cat">STUDIO</span>
            <span class="st-tile-title">${esc(String(sd.name || sd.id).toUpperCase())}</span>
          </div>
          <div class="st-tile-about">${esc(sd.about || 'Open interactive studio room.')}</div>
        </button>`).join('');
      return `<div class="raw-col"><div class="raw-card-title">${esc(c)} (${list.length})</div><div class="st-gallery">${tiles}</div></div>`;
    }).join('');
  }

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">STELLATE 88 STUDIOS & EXPERIMENTAL LABS</div>
          <div class="raw-fux-ask">Hands-on instruments, spectral drones, real-time shaders, grooveboxes, modular racks, DSP tools, and interactive music rooms.</div>
        </div>
        <div class="raw-cluster">
          <button type="button" class="p-btn t-amber" data-st-open="drone">OPEN DRONE LAB</button>
          <button type="button" class="p-btn t-cyan" data-st-open="visuals">OPEN VISUAL LAB</button>
          <button type="button" class="p-btn t-blue" data-st-ext="fux">FUX (LEARN)</button>
        </div>
      </div>
      ${sections}
      ${splSections}
    </div>`;

  container.querySelectorAll('[data-st-open]').forEach(btn => {
    btn.addEventListener('click', () => host && host.setApp && host.setApp(btn.getAttribute('data-st-open')));
  });
  container.querySelectorAll('[data-st-room]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (host && host.openRoom) {
        host.openRoom(btn.getAttribute('data-st-room'), btn.getAttribute('data-st-path'), btn.getAttribute('data-st-title'));
      }
    });
  });
  container.querySelectorAll('[data-st-ext]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.getAttribute('data-st-ext') === 'fux' && host && host.openFux) host.openFux();
    });
  });
}

// ============================================================================
// 2. DRONE LAB (12-Band Fixed Filter Bank + Live Oscilloscope & Spectrum)
// ============================================================================
function mountDroneLab(container, host) {
  const d = runtime.drone;
  const presetBtns = DRONE_PRESETS.map(p => `<button type="button" class="p-btn ${d.presetId === p.id ? 'active t-amber' : ''}" data-dr-preset="${p.id}">${esc(p.name)}</button>`).join('');
  const pitchBtns = NOTE_NAMES.map((nm, i) => `<button type="button" class="p-btn ${d.root === i ? 'active t-blue' : ''}" data-dr-root="${i}">${nm}</button>`).join('');
  const octBtns = [1, 2, 3, 4].map(o => `<button type="button" class="p-btn ${d.oct === o ? 'active t-cyan' : ''}" data-dr-oct="${o}">OCT ${o}</button>`).join('');
  const ffbCols = FFB_LABELS.map((lbl, i) => `
    <div class="st-ffb-col" data-dr-band="${i}" title="${FFB_FREQS[i]} Hz — drag or click">
      <div class="st-ffb-track"><div class="st-ffb-fill" style="height:${Math.round(d.bands[i] * 100)}%"></div></div>
      <span class="st-ffb-lbl">${lbl}</span>
    </div>`).join('');

  const sliderRow = (key, label, val, min, max, step, fmt) => `
    <div class="st-param-row">
      <span class="st-param-lbl">${label}</span>
      <div class="st-param-bar" data-dr-bar="${key}" data-min="${min}" data-max="${max}" data-step="${step}">
        <div class="st-param-fill" style="width:${Math.round(((val - min) / (max - min)) * 100)}%"></div>
      </div>
      <span class="st-param-val" data-dr-val="${key}">${fmt(val)}</span>
    </div>`;

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">DRONE LAB · 4-VOICE SPECTRAL ENGINE + 12-BAND FIXED FILTER BANK</div>
          <div class="raw-fux-ask">Root: ${NOTE_NAMES[d.root]}${d.oct} (${midiToHz((d.oct + 1) * 12 + d.root).toFixed(1)} Hz) — Shifting the pitch moves the drone across the stationary filter bands.</div>
        </div>
        <div class="raw-cluster">
          <button type="button" class="p-btn ${d.running ? 'active t-red' : 't-green'}" data-dr-act="toggle">${d.running ? 'STOP DRONE' : 'DRONE ON'}</button>
          <button type="button" class="p-btn t-blue" data-dr-act="commit">COMMIT TO TIMELINE</button>
        </div>
      </div>
      <div class="raw-cluster">${presetBtns}</div>
      <div class="st-drone-grid">
        <div class="raw-card">
          <div class="raw-card-title">LIVE OSCILLOSCOPE & SPECTRUM</div>
          <canvas id="st-drone-cvs" class="st-canvas" width="600" height="190"></canvas>
          <div class="raw-card-title">ROOT PITCH & OCTAVE</div>
          <div class="raw-cluster">${pitchBtns}</div>
          <div class="raw-cluster">${octBtns}</div>
        </div>
        <div class="raw-card">
          <div class="raw-card-title">VOICE MIX & MODULATION</div>
          ${sliderRow('v0', 'FUND', d.voices[0], 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('v1', 'FIFTH', d.voices[1], 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('v2', 'SUB -1', d.voices[2], 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('v3', 'SHIMMER', d.voices[3], 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('noise', 'PINK NOISE', d.noise, 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('detune', 'BEATING', d.detune, 0, 40, 0.5, v => v.toFixed(1) + 'ct')}
          ${sliderRow('lfoRate', 'SWELL HZ', d.lfoRate, 0.04, 1.5, 0.01, v => v.toFixed(2) + 'Hz')}
          ${sliderRow('lfoDepth', 'SWELL AMT', d.lfoDepth, 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('drive', 'DRIVE', d.drive, 0, 1, 0.01, v => Math.round(v * 100) + '%')}
          ${sliderRow('space', 'SPACE', d.space, 0, 1, 0.01, v => Math.round(v * 100) + '%')}
        </div>
      </div>
      <div class="raw-card">
        <div class="raw-card-title">914 FIXED FILTER BANK (125 Hz — 5.6 kHz) · CLICK OR DRAG BANDS</div>
        <div class="st-ffbank">${ffbCols}</div>
      </div>
    </div>`;

  // Bind preset / root / oct / actions
  container.querySelectorAll('[data-dr-preset]').forEach(btn => btn.addEventListener('click', () => {
    const p = DRONE_PRESETS.find(x => x.id === btn.getAttribute('data-dr-preset'));
    if (!p) return;
    d.presetId = p.id; d.root = p.root; d.oct = p.oct; d.voices = p.voices.slice();
    d.noise = p.noise; d.detune = p.detune; d.lfoRate = p.lfoRate; d.lfoDepth = p.lfoDepth;
    d.drive = p.drive; d.space = p.space; d.bands = p.bands.slice();
    syncDroneParams();
    mountDroneLab(container, host);
  }));
  container.querySelectorAll('[data-dr-root]').forEach(btn => btn.addEventListener('click', () => {
    d.root = Number(btn.getAttribute('data-dr-root')) || 0;
    syncDroneParams();
    mountDroneLab(container, host);
  }));
  container.querySelectorAll('[data-dr-oct]').forEach(btn => btn.addEventListener('click', () => {
    d.oct = Number(btn.getAttribute('data-dr-oct')) || 2;
    syncDroneParams();
    mountDroneLab(container, host);
  }));
  container.querySelectorAll('[data-dr-act]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.getAttribute('data-dr-act');
    if (act === 'toggle') {
      if (d.running) stopDroneAudio(); else startDroneAudio();
      mountDroneLab(container, host);
    } else if (act === 'commit' && host && host.commitNotes) {
      const m = (d.oct + 1) * 12 + d.root;
      const notes = [{ s: 0, n: m, l: 64, v: 98 }];
      if (d.voices[1] > 0.2) notes.push({ s: 0, n: m + 7, l: 64, v: Math.round(d.voices[1] * 92) });
      if (d.voices[2] > 0.2) notes.push({ s: 0, n: Math.max(24, m - 12), l: 64, v: Math.round(d.voices[2] * 96) });
      host.commitNotes('DRONE ' + NOTE_NAMES[d.root], notes, 64);
    }
  }));

  // Click/drag 12-band Fixed Filter Bank
  const setBandFromEvent = (col, ev) => {
    const i = Number(col.getAttribute('data-dr-band'));
    const trk = col.querySelector('.st-ffb-track');
    const r = trk.getBoundingClientRect();
    const val = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0.02, 1);
    d.bands[i] = val;
    const fill = col.querySelector('.st-ffb-fill');
    if (fill) fill.style.height = Math.round(val * 100) + '%';
    syncDroneParams();
  };
  container.querySelectorAll('.st-ffb-col').forEach(col => {
    let down = false;
    col.addEventListener('pointerdown', ev => { down = true; col.setPointerCapture(ev.pointerId); setBandFromEvent(col, ev); });
    col.addEventListener('pointermove', ev => { if (down) setBandFromEvent(col, ev); });
    col.addEventListener('pointerup', () => { down = false; });
  });

  // Click/drag horizontal parameter bars (flat minimal sliders — zero <input type="range">)
  const setParamFromEvent = (bar, ev) => {
    const k = bar.getAttribute('data-dr-bar');
    const min = Number(bar.getAttribute('data-min'));
    const max = Number(bar.getAttribute('data-max'));
    const r = bar.getBoundingClientRect();
    const t = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
    const val = min + (max - min) * t;
    if (k === 'v0') d.voices[0] = val;
    else if (k === 'v1') d.voices[1] = val;
    else if (k === 'v2') d.voices[2] = val;
    else if (k === 'v3') d.voices[3] = val;
    else d[k] = val;
    const fill = bar.querySelector('.st-param-fill');
    if (fill) fill.style.width = Math.round(t * 100) + '%';
    const lbl = container.querySelector(`[data-dr-val="${k}"]`);
    if (lbl) lbl.textContent = k === 'detune' ? val.toFixed(1) + 'ct' : k === 'lfoRate' ? val.toFixed(2) + 'Hz' : Math.round(val * 100) + '%';
    syncDroneParams();
  };
  container.querySelectorAll('.st-param-bar').forEach(bar => {
    let down = false;
    bar.addEventListener('pointerdown', ev => { down = true; bar.setPointerCapture(ev.pointerId); setParamFromEvent(bar, ev); });
    bar.addEventListener('pointermove', ev => { if (down) setParamFromEvent(bar, ev); });
    bar.addEventListener('pointerup', () => { down = false; });
  });

  // Start 60fps scope/spectrum loop
  const cvs = container.querySelector('#st-drone-cvs');
  const ctx2d = cvs ? cvs.getContext('2d') : null;
  const waveBuf = new Uint8Array(256);
  const draw = () => {
    if (!container.isConnected || runtime.activeApp !== 'drone') return;
    if (ctx2d) {
      const w = cvs.width, h = cvs.height;
      ctx2d.fillStyle = '#0E141A';
      ctx2d.fillRect(0, 0, w, h);
      ctx2d.strokeStyle = '#25313D';
      ctx2d.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 60) { ctx2d.beginPath(); ctx2d.moveTo(gx, 0); ctx2d.lineTo(gx, h); ctx2d.stroke(); }
      ctx2d.beginPath(); ctx2d.moveTo(0, h / 2); ctx2d.lineTo(w, h / 2); ctx2d.stroke();

      // Background filter bank envelope bars
      const bw = w / 12;
      d.bands.forEach((b, i) => {
        ctx2d.fillStyle = d.running ? 'rgba(255,184,0,0.18)' : 'rgba(130,150,170,0.12)';
        const bh = b * (h - 24);
        ctx2d.fillRect(i * bw + 4, h - bh, bw - 8, bh);
      });

      ctx2d.strokeStyle = d.running ? '#3FE07D' : '#FFB800';
      ctx2d.lineWidth = 2.5;
      ctx2d.beginPath();
      if (d.running && d.nodes && d.nodes.analyser) {
        d.nodes.analyser.getByteTimeDomainData(waveBuf);
        for (let i = 0; i < waveBuf.length; i++) {
          const x = (i / (waveBuf.length - 1)) * w;
          const y = (waveBuf[i] / 255) * h;
          if (i === 0) ctx2d.moveTo(x, y); else ctx2d.lineTo(x, y);
        }
      } else {
        d.phase += 0.04 + d.lfoRate * 0.05;
        for (let i = 0; i <= 120; i++) {
          const x = (i / 120) * w;
          const ph = (i / 120) * Math.PI * 6 + d.phase;
          const y = h / 2 + (Math.sin(ph) * d.voices[0] + Math.sin(ph * 1.5 + 0.4) * d.voices[1] * 0.6 + Math.sin(ph * 0.5) * d.voices[2] * 0.7) * (h * 0.16);
          if (i === 0) ctx2d.moveTo(x, y); else ctx2d.lineTo(x, y);
        }
      }
      ctx2d.stroke();
      ctx2d.fillStyle = d.running ? '#3FE07D' : '#9AA7B4';
      ctx2d.font = 'bold 11px monospace';
      ctx2d.fillText(d.running ? 'LIVE AUDIO ACTIVE' : 'PREVIEW (PRESS DRONE ON)', 12, 18);
    }
    runtime.raf = requestAnimationFrame(draw);
  };
  runtime.raf = requestAnimationFrame(draw);
}

// ============================================================================
// 3. VISUAL EXPERIMENTS LAB (10 Shaders + Pixel Paint/DVE + 47 SPL Pictures)
// ============================================================================
function renderShaderFrame(ctx, w, h, v) {
  const pal = VISUAL_PALETTES[v.palette] || VISUAL_PALETTES.STELLATE;
  const a = (v.paramA / 100) * 2.5 + 0.25;
  const b = (v.paramB / 100) * 2.5 + 0.25;
  const t = v.t;
  const ox = (v.px - 0.5) * 2;
  const oy = (v.py - 0.5) * 2;

  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, w, h);

  if (v.mode === 'plasma' || v.mode === 'munch' || v.mode === 'lava') {
    const step = v.mode === 'munch' ? 10 : 12;
    const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let idx = 0;
        if (v.mode === 'munch') {
          idx = ((Math.floor(c * a) ^ Math.floor(r * b)) + Math.floor(t * 24)) % pal.length;
        } else if (v.mode === 'lava') {
          const val = Math.sin((c / cols) * 8 * a + t) + Math.cos((r / rows) * 7 * b - t * 0.8) + Math.sin(((c - cols * v.px) * 0.2 + (r - rows * v.py) * 0.2) + t * 1.2);
          idx = clamp(Math.floor(((val + 3) / 6) * pal.length), 0, pal.length - 1);
        } else {
          const val = Math.sin(c * 0.14 * a + t + ox * 2) + Math.sin(r * 0.16 * b - t) + Math.sin((c + r) * 0.09 + t * 0.7 + oy * 2) + Math.sin(Math.hypot(c - cols * v.px, r - rows * v.py) * 0.18 - t * 1.4);
          idx = clamp(Math.floor(((val + 4) / 8) * pal.length), 0, pal.length - 1);
        }
        ctx.fillStyle = pal[Math.abs(idx) % pal.length];
        ctx.fillRect(c * step, r * step, step, step);
      }
    }
  } else if (v.mode === 'tunnel') {
    const cx = w * v.px, cy = h * v.py;
    for (let i = 16; i >= 1; i--) {
      const z = ((i + t * 3) % 16) / 16;
      const rw = w * z * 1.15, rh = h * z * 1.15;
      ctx.strokeStyle = pal[(i + Math.floor(t * 2)) % pal.length];
      ctx.lineWidth = Math.max(1.5, z * 9 * (0.6 + a * 0.3));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(z * b * 0.8 + t * 0.2);
      ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }
  } else if (v.mode === 'kaleido') {
    const cx = w / 2, cy = h / 2;
    const slices = Math.max(4, Math.round(4 + a * 6));
    for (let s = 0; s < slices; s++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((s / slices) * Math.PI * 2 + t * 0.35);
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = pal[(k + s) % (pal.length - 1) + 1];
        const rx = Math.cos(t * 1.1 + k * b) * 70 + 85;
        const ry = Math.sin(t * 0.8 + k * 1.3) * 35;
        ctx.fillRect(rx - 14, ry - 10, 28 * (0.6 + oy * 0.3), 18);
      }
      ctx.restore();
    }
  } else if (v.mode === 'orbit') {
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i < 6; i++) {
      const rx = 50 + i * 38 * (0.7 + a * 0.2);
      const ry = 28 + i * 20 * (0.7 + b * 0.2);
      ctx.strokeStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, t * 0.15 * (i % 2 ? 1 : -1), 0, Math.PI * 2);
      ctx.stroke();
      const ang = t * (0.8 + i * 0.25);
      ctx.fillStyle = pal[pal.length - 1];
      ctx.fillRect(cx + Math.cos(ang) * rx - 5, cy + Math.sin(ang) * ry - 5, 10, 10);
    }
  } else if (v.mode === 'bloom') {
    const cx = w * v.px, cy = h * v.py;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + t * 0.3;
      const rad = 40 + (Math.sin(t * 2 + i * b) * 0.5 + 0.5) * 120 * (0.5 + a * 0.3);
      ctx.strokeStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
      ctx.stroke();
    }
  } else if (v.mode === 'spiral') {
    const cx = w / 2, cy = h / 2;
    ctx.lineWidth = 3;
    for (let arm = 0; arm < 4; arm++) {
      ctx.strokeStyle = pal[(arm % (pal.length - 1)) + 1];
      ctx.beginPath();
      for (let i = 0; i < 140; i++) {
        const ang = i * 0.16 * a + t * 1.4 + (arm * Math.PI) / 2;
        const r = i * 1.9 * (0.5 + b * 0.25);
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r * 0.72;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (v.mode === 'pendwave') {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * w;
      const y = h / 2 + Math.sin(t * (1.2 + i * 0.11 * a)) * (h * 0.38);
      ctx.strokeStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = pal[(i % (pal.length - 1)) + 1];
      ctx.fillRect(x - 10, y - 10, 20, 20);
    }
  } else {
    // matrix scope
    const cols = 32;
    const bw = w / cols;
    for (let i = 0; i < cols; i++) {
      const mag = Math.abs(Math.sin(i * 0.35 * a + t * 2.4) * Math.cos(i * 0.15 * b - t * 1.1));
      const bh = mag * (h - 24);
      ctx.fillStyle = pal[(Math.floor(mag * (pal.length - 1))) + 1] || pal[pal.length - 1];
      ctx.fillRect(i * bw + 2, h - bh, bw - 4, bh);
    }
  }
}

function mountVisualLab(container, host) {
  const v = runtime.vis;
  const subBtns = [
    ['shaders', 'GENERATIVE SHADERS'],
    ['paint', 'PIXEL PAINT & DVE'],
    ['pictures', 'SPL PICTURES'],
  ].map(([id, lbl]) => `<button type="button" class="p-btn ${v.sub === id ? 'active t-cyan' : ''}" data-vs-sub="${id}">${lbl}</button>`).join('');

  let body = '';
  if (v.sub === 'shaders') {
    const modeBtns = VISUAL_MODES.map(m => `<button type="button" class="p-btn ${v.mode === m.id ? 'active t-amber' : ''}" data-vs-mode="${m.id}">${m.name}</button>`).join('');
    const palBtns = Object.keys(VISUAL_PALETTES).map(p => `<button type="button" class="p-btn ${v.palette === p ? 'active t-blue' : ''}" data-vs-pal="${p}">${p}</button>`).join('');
    body = `
      <div class="raw-cluster">${modeBtns}</div>
      <div class="st-vis-layout">
        <div class="raw-card st-vis-stage-card">
          <canvas id="st-vis-cvs" class="st-canvas st-vis-cvs" width="640" height="320"></canvas>
          <div class="raw-cluster">
            <button type="button" class="p-btn ${v.playing ? 'active t-amber' : 't-green'}" data-vs-act="toggle">${v.playing ? 'PAUSE' : 'PLAY'}</button>
            <button type="button" class="p-btn t-blue" data-vs-act="send-video">SEND TO VIDEO TRACK</button>
            <button type="button" class="p-btn" data-vs-act="snap">SNAPSHOT PNG</button>
            <button type="button" class="p-btn" data-vs-act="full">FULLSCREEN</button>
          </div>
        </div>
        <div class="raw-card">
          <div class="raw-card-title">SHADER PARAMETERS</div>
          <div class="st-param-row"><span class="st-param-lbl">SPEED</span><div class="st-param-bar" data-vs-bar="speed"><div class="st-param-fill" style="width:${v.speed}%"></div></div><span class="st-param-val">${v.speed}%</span></div>
          <div class="st-param-row"><span class="st-param-lbl">SLANT / A</span><div class="st-param-bar" data-vs-bar="paramA"><div class="st-param-fill" style="width:${v.paramA}%"></div></div><span class="st-param-val">${v.paramA}%</span></div>
          <div class="st-param-row"><span class="st-param-lbl">BEND / B</span><div class="st-param-bar" data-vs-bar="paramB"><div class="st-param-fill" style="width:${v.paramB}%"></div></div><span class="st-param-val">${v.paramB}%</span></div>
          <div class="raw-card-title">PALETTE</div>
          <div class="raw-cluster">${palBtns}</div>
          <div class="raw-note-txt">Drag across the canvas to warp perspective & phase live.</div>
        </div>
      </div>`;
  } else if (v.sub === 'paint') {
    const swatches = PAINT_COLORS.map(c => `<button type="button" class="st-swatch ${v.paintCol === c ? 'is-on' : ''}" data-vp-col="${c}" style="background:${c}" title="${c}"></button>`).join('');
    body = `
      <div class="st-vis-layout">
        <div class="raw-card">
          <div class="raw-card-title">32 × 20 PIXEL PAINT & 3D DVE</div>
          <div class="st-dve-wrap">
            <canvas id="st-paint-cvs" class="st-canvas" width="512" height="320" style="transform:perspective(700px) rotateX(${v.dveRx}deg) rotateY(${v.dveRy}deg) rotateZ(${v.dveRz}deg)"></canvas>
          </div>
          <div class="raw-cluster">
            <button type="button" class="p-btn ${v.paintTool === 'draw' ? 'active t-amber' : ''}" data-vp-tool="draw">DRAW</button>
            <button type="button" class="p-btn ${v.paintTool === 'mirror' ? 'active t-blue' : ''}" data-vp-tool="mirror">MIRROR</button>
            <button type="button" class="p-btn ${v.paintTool === 'erase' ? 'active t-red' : ''}" data-vp-tool="erase">ERASE</button>
            <button type="button" class="p-btn" data-vp-act="fill">FILL</button>
            <button type="button" class="p-btn" data-vp-act="clear">CLEAR</button>
            <button type="button" class="p-btn t-green" data-vp-act="send-video">SEND TO VIDEO TRACK</button>
          </div>
        </div>
        <div class="raw-card">
          <div class="raw-card-title">PALETTE</div>
          <div class="st-swatches">${swatches}</div>
          <div class="raw-card-title">3D DVE TILT</div>
          <div class="st-param-row"><span class="st-param-lbl">TILT X</span><div class="st-param-bar" data-dve-bar="dveRx"><div class="st-param-fill" style="width:${Math.round(((v.dveRx + 45) / 90) * 100)}%"></div></div><span class="st-param-val">${v.dveRx}°</span></div>
          <div class="st-param-row"><span class="st-param-lbl">TILT Y</span><div class="st-param-bar" data-dve-bar="dveRy"><div class="st-param-fill" style="width:${Math.round(((v.dveRy + 45) / 90) * 100)}%"></div></div><span class="st-param-val">${v.dveRy}°</span></div>
          <div class="st-param-row"><span class="st-param-lbl">ROT Z</span><div class="st-param-bar" data-dve-bar="dveRz"><div class="st-param-fill" style="width:${Math.round(((v.dveRz + 45) / 90) * 100)}%"></div></div><span class="st-param-val">${v.dveRz}°</span></div>
          <button type="button" class="p-btn" data-vp-act="dve-reset">RESET DVE</button>
        </div>
      </div>`;
  } else {
    const pics = (host && host.getPictures ? host.getPictures() : []) || [];
    const q = v.picFilter.toLowerCase();
    const filtered = q ? pics.filter(p => (p.name + ' ' + p.id).toLowerCase().includes(q)) : pics;
    const cards = filtered.map(p => `
      <div class="st-pic-card">
        <div class="raw-card-title">${esc(p.name || p.id)}</div>
        <div class="raw-cluster">
          <button type="button" class="p-btn t-blue" data-vpic-add="${esc(p.id)}" data-vpic-name="${esc(p.name || p.id)}">ADD TO VIDEO</button>
          <button type="button" class="p-btn" data-vpic-ide="${esc(p.path || ('spl/pictures/' + p.id + '.spl'))}" data-vpic-name="${esc(p.name || p.id)}">EDIT SPL</button>
        </div>
      </div>`).join('');
    body = `
      <div class="raw-cluster">
        <input type="text" class="raw-search-inp" id="st-pic-search" value="${esc(v.picFilter)}" placeholder="Filter ${pics.length} SPL picture scripts...">
      </div>
      <div class="st-gallery">${cards || '<div class="raw-note-txt">Loading SPL pictures catalog…</div>'}</div>`;
  }

  container.innerHTML = `<div class="st-wrap"><div class="raw-cluster">${subBtns}</div>${body}</div>`;

  container.querySelectorAll('[data-vs-sub]').forEach(b => b.addEventListener('click', () => {
    clearRafAndTimers();
    v.sub = b.getAttribute('data-vs-sub');
    mountVisualLab(container, host);
  }));

  if (v.sub === 'shaders') {
    const cvs = container.querySelector('#st-vis-cvs');
    const ctx = cvs ? cvs.getContext('2d') : null;
    const tick = () => {
      if (!container.isConnected || runtime.activeApp !== 'visuals' || v.sub !== 'shaders') return;
      if (v.playing) v.t += 0.015 + (v.speed / 100) * 0.055;
      if (ctx) renderShaderFrame(ctx, cvs.width, cvs.height, v);
      runtime.raf = requestAnimationFrame(tick);
    };
    runtime.raf = requestAnimationFrame(tick);
    if (cvs) {
      let down = false;
      const move = ev => {
        const r = cvs.getBoundingClientRect();
        v.px = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0.05, 0.95);
        v.py = clamp((ev.clientY - r.top) / Math.max(1, r.height), 0.05, 0.95);
      };
      cvs.addEventListener('pointerdown', ev => { down = true; move(ev); });
      cvs.addEventListener('pointermove', ev => { if (down) move(ev); });
      window.addEventListener('pointerup', () => { down = false; });
    }
    container.querySelectorAll('[data-vs-mode]').forEach(b => b.addEventListener('click', () => { v.mode = b.getAttribute('data-vs-mode'); clearRafAndTimers(); mountVisualLab(container, host); }));
    container.querySelectorAll('[data-vs-pal]').forEach(b => b.addEventListener('click', () => { v.palette = b.getAttribute('data-vs-pal'); clearRafAndTimers(); mountVisualLab(container, host); }));
    container.querySelectorAll('[data-vs-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-vs-act');
      if (a === 'toggle') { v.playing = !v.playing; clearRafAndTimers(); mountVisualLab(container, host); }
      else if (a === 'send-video' && cvs && host && host.sendImageToVideo) host.sendImageToVideo(cvs.toDataURL('image/png'), v.mode.toUpperCase());
      else if (a === 'snap' && cvs) { const link = document.createElement('a'); link.download = 'stellate-' + v.mode + '.png'; link.href = cvs.toDataURL('image/png'); link.click(); }
      else if (a === 'full' && cvs && cvs.requestFullscreen) cvs.requestFullscreen().catch(() => {});
    }));
    container.querySelectorAll('[data-vs-bar]').forEach(bar => {
      const k = bar.getAttribute('data-vs-bar');
      let down = false;
      const upd = ev => {
        const r = bar.getBoundingClientRect();
        const val = Math.round(clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1) * 100);
        v[k] = val;
        bar.querySelector('.st-param-fill').style.width = val + '%';
        bar.parentElement.querySelector('.st-param-val').textContent = val + '%';
      };
      bar.addEventListener('pointerdown', ev => { down = true; bar.setPointerCapture(ev.pointerId); upd(ev); });
      bar.addEventListener('pointermove', ev => { if (down) upd(ev); });
      bar.addEventListener('pointerup', () => { down = false; });
    });
  } else if (v.sub === 'paint') {
    const cvs = container.querySelector('#st-paint-cvs');
    const ctx = cvs ? cvs.getContext('2d') : null;
    const W = 32, H = 20, px = 16;
    const drawPaint = () => {
      if (!ctx) return;
      ctx.fillStyle = '#0E141A';
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const c = v.paintGrid[y * W + x];
          if (c) { ctx.fillStyle = c; ctx.fillRect(x * px, y * px, px, px); }
        }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x++) { ctx.beginPath(); ctx.moveTo(x * px, 0); ctx.lineTo(x * px, H * px); ctx.stroke(); }
      for (let y = 0; y <= H; y++) { ctx.beginPath(); ctx.moveTo(0, y * px); ctx.lineTo(W * px, y * px); ctx.stroke(); }
    };
    drawPaint();
    if (cvs) {
      let down = false;
      const paint = ev => {
        const r = cvs.getBoundingClientRect();
        const gx = clamp(Math.floor(((ev.clientX - r.left) / r.width) * W), 0, W - 1);
        const gy = clamp(Math.floor(((ev.clientY - r.top) / r.height) * H), 0, H - 1);
        const col = v.paintTool === 'erase' ? '' : v.paintCol;
        v.paintGrid[gy * W + gx] = col;
        if (v.paintTool === 'mirror') v.paintGrid[gy * W + (W - 1 - gx)] = col;
        drawPaint();
      };
      cvs.addEventListener('pointerdown', ev => { down = true; paint(ev); });
      cvs.addEventListener('pointermove', ev => { if (down) paint(ev); });
      window.addEventListener('pointerup', () => { down = false; });
    }
    container.querySelectorAll('[data-vp-tool]').forEach(b => b.addEventListener('click', () => { v.paintTool = b.getAttribute('data-vp-tool'); mountVisualLab(container, host); }));
    container.querySelectorAll('[data-vp-col]').forEach(b => b.addEventListener('click', () => { v.paintCol = b.getAttribute('data-vp-col'); mountVisualLab(container, host); }));
    container.querySelectorAll('[data-vp-act]').forEach(b => b.addEventListener('click', () => {
      const a = b.getAttribute('data-vp-act');
      if (a === 'clear') { v.paintGrid = v.paintGrid.map(() => ''); drawPaint(); }
      else if (a === 'fill') { v.paintGrid = v.paintGrid.map(() => v.paintCol); drawPaint(); }
      else if (a === 'dve-reset') { v.dveRx = 0; v.dveRy = 0; v.dveRz = 0; mountVisualLab(container, host); }
      else if (a === 'send-video' && cvs && host && host.sendImageToVideo) host.sendImageToVideo(cvs.toDataURL('image/png'), 'PAINT FRAME', { rx: v.dveRx, ry: v.dveRy, rz: v.dveRz });
    }));
    container.querySelectorAll('[data-dve-bar]').forEach(bar => {
      const k = bar.getAttribute('data-dve-bar');
      let down = false;
      const upd = ev => {
        const r = bar.getBoundingClientRect();
        const t = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
        const deg = Math.round(t * 90 - 45);
        v[k] = deg;
        bar.querySelector('.st-param-fill').style.width = Math.round(t * 100) + '%';
        bar.parentElement.querySelector('.st-param-val').textContent = deg + '°';
        if (cvs) cvs.style.transform = `perspective(700px) rotateX(${v.dveRx}deg) rotateY(${v.dveRy}deg) rotateZ(${v.dveRz}deg)`;
      };
      bar.addEventListener('pointerdown', ev => { down = true; bar.setPointerCapture(ev.pointerId); upd(ev); });
      bar.addEventListener('pointermove', ev => { if (down) upd(ev); });
      bar.addEventListener('pointerup', () => { down = false; });
    });
  } else {
    const inp = container.querySelector('#st-pic-search');
    if (inp) inp.addEventListener('input', () => { v.picFilter = inp.value; mountVisualLab(container, host); });
    container.querySelectorAll('[data-vpic-add]').forEach(b => b.addEventListener('click', () => {
      if (host && host.addPictureScene) host.addPictureScene(b.getAttribute('data-vpic-add'), b.getAttribute('data-vpic-name'));
    }));
    container.querySelectorAll('[data-vpic-ide]').forEach(b => b.addEventListener('click', () => {
      if (host && host.openInIde) host.openInIde(b.getAttribute('data-vpic-ide'), b.getAttribute('data-vpic-name'), 'pictures');
    }));
  }
}

// ============================================================================
// 4. SOLAR SYSTEM (Orbital Euclidean Rhythm Composer)
// ============================================================================
function mountSolar(container, host) {
  const s = runtime.solar;
  const chords = [{ label: 'I', semis: [0, 4, 7] }, { label: 'vi', semis: [9, 12, 16] }, { label: 'IV', semis: [5, 9, 12] }, { label: 'V', semis: [7, 11, 14] }];
  const ch = chords[s.chordIdx % chords.length];
  const controls = s.planets.map((p, i) => `
    <div class="st-planet-row">
      <button type="button" class="p-btn ${p.muted ? '' : 'active t-amber'}" data-sol-mute="${i}">${p.name}</button>
      <span class="raw-mono">${p.hits}/${p.steps}</span>
      <button type="button" class="p-btn" data-sol-hit="${i}" data-d="-1">-H</button>
      <button type="button" class="p-btn" data-sol-hit="${i}" data-d="1">+H</button>
      <button type="button" class="p-btn" data-sol-st="${i}" data-d="-1">-S</button>
      <button type="button" class="p-btn" data-sol-st="${i}" data-d="1">+S</button>
    </div>`).join('');

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">SOLAR SYSTEM · ORBITAL EUCLIDEAN COMPOSER</div>
          <div class="raw-fux-ask">Click the Sun to cycle chords (${ch.label}). Planets trigger notes as they cross 12 o'clock on Euclidean ratios.</div>
        </div>
        <div class="raw-cluster">
          <button type="button" class="p-btn ${s.playing ? 'active t-red' : 't-green'}" data-sol-act="play">${s.playing ? 'STOP ORBITS' : 'PLAY ORBITS'}</button>
          <button type="button" class="p-btn" data-sol-act="rand">RANDOMIZE</button>
          <button type="button" class="p-btn t-blue" data-sol-act="commit">COMMIT TO SONG</button>
        </div>
      </div>
      <div class="st-vis-layout">
        <div class="raw-card"><canvas id="st-solar-cvs" class="st-canvas" width="520" height="360"></canvas></div>
        <div class="raw-card"><div class="raw-card-title">ORBITAL PLANETS (HITS / STEPS)</div>${controls}</div>
      </div>
    </div>`;

  const cvs = container.querySelector('#st-solar-cvs');
  const ctx = cvs ? cvs.getContext('2d') : null;
  if (cvs) cvs.addEventListener('click', ev => {
    const r = cvs.getBoundingClientRect();
    const dx = ((ev.clientX - r.left) / r.width) * cvs.width - cvs.width / 2;
    const dy = ((ev.clientY - r.top) / r.height) * cvs.height - cvs.height / 2;
    if (Math.hypot(dx, dy) < 42) {
      s.chordIdx = (s.chordIdx + 1) % chords.length;
      const c = chords[s.chordIdx];
      if (host && host.playNote) c.semis.forEach(sm => host.playNote(host.melodicTrack ? host.melodicTrack() : 0, 60 + sm, 380, 90));
      clearRafAndTimers();
      mountSolar(container, host);
    }
  });
  const tick = () => {
    if (!container.isConnected || runtime.activeApp !== 'solar') return;
    if (s.playing) s.angle += 0.025;
    if (ctx) {
      const w = cvs.width, h = cvs.height, cx = w / 2, cy = h / 2, maxR = Math.min(w, h) * 0.45;
      ctx.fillStyle = '#0E141A';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#33414E';
      ctx.beginPath(); ctx.moveTo(cx, 12); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.fillStyle = '#FFB800';
      ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
      ctx.fillText(ch.label, cx, cy + 5);

      s.planets.forEach(p => {
        const rad = p.r * maxR * 2.0;
        ctx.strokeStyle = p.muted ? '#25313D' : '#415161';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
        const eu = euclidSteps(p.hits, p.steps, 0);
        eu.forEach(st => {
          const a = (st / p.steps) * Math.PI * 2 - Math.PI / 2;
          ctx.fillStyle = p.col;
          ctx.fillRect(cx + Math.cos(a) * rad - 3, cy + Math.sin(a) * rad - 3, 6, 6);
        });
        const ang = s.angle * (16 / Math.max(4, p.steps)) - Math.PI / 2;
        const stepNow = Math.floor((((ang + Math.PI / 2) % (Math.PI * 2)) / (Math.PI * 2)) * p.steps);
        if (s.playing && !p.muted && stepNow !== p.lastStep && eu.includes(stepNow)) {
          if (p.isDrum && host && host.playDrum) host.playDrum(p.pad, 108);
          else if (host && host.playNote) host.playNote(host.melodicTrack ? host.melodicTrack() : 0, 60 + p.noteOff + ch.semis[stepNow % ch.semis.length], 220, 92);
        }
        p.lastStep = stepNow;
        ctx.fillStyle = p.muted ? '#55606E' : p.col;
        ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 9, 0, Math.PI * 2); ctx.fill();
      });
    }
    runtime.raf = requestAnimationFrame(tick);
  };
  runtime.raf = requestAnimationFrame(tick);

  container.querySelectorAll('[data-sol-mute]').forEach(b => b.addEventListener('click', () => { const p = s.planets[Number(b.getAttribute('data-sol-mute'))]; p.muted = !p.muted; clearRafAndTimers(); mountSolar(container, host); }));
  container.querySelectorAll('[data-sol-hit]').forEach(b => b.addEventListener('click', () => { const p = s.planets[Number(b.getAttribute('data-sol-hit'))]; p.hits = clamp(p.hits + Number(b.getAttribute('data-d')), 1, p.steps); clearRafAndTimers(); mountSolar(container, host); }));
  container.querySelectorAll('[data-sol-st]').forEach(b => b.addEventListener('click', () => { const p = s.planets[Number(b.getAttribute('data-sol-st'))]; p.steps = clamp(p.steps + Number(b.getAttribute('data-d')), 4, 16); p.hits = clamp(p.hits, 1, p.steps); clearRafAndTimers(); mountSolar(container, host); }));
  container.querySelectorAll('[data-sol-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.getAttribute('data-sol-act');
    if (a === 'play') { s.playing = !s.playing; clearRafAndTimers(); mountSolar(container, host); }
    else if (a === 'rand') { s.planets.forEach(p => { p.steps = 4 + Math.floor(Math.random() * 13); p.hits = 1 + Math.floor(Math.random() * Math.min(8, p.steps)); }); clearRafAndTimers(); mountSolar(container, host); }
    else if (a === 'commit' && host && host.commitNotes) {
      const mel = s.planets[2];
      const notes = euclidSteps(mel.hits, mel.steps, 0).map(st => ({ s: Math.round((st / mel.steps) * 16), n: 60 + ch.semis[st % ch.semis.length], l: 2, v: 98 }));
      host.commitNotes('SOLAR ' + ch.label, notes, 16);
    }
  }));
}

// ============================================================================
// 5. LIFE SEQUENCER (8x16 Conway's Game of Life)
// ============================================================================
function mountLife(container, host) {
  const lf = runtime.life;
  const rows = lf.grid.map((row, r) => {
    const cells = row.map((on, c) => `<button type="button" class="st-life-cell ${on ? 'is-on' : ''} ${c === lf.step ? 'is-col' : ''}" data-lf-r="${r}" data-lf-c="${c}"></button>`).join('');
    return `<div class="st-life-row"><span class="raw-mono st-life-lbl">${NOTE_NAMES[lf.pitches[r] % 12]}${Math.floor(lf.pitches[r] / 12) - 1}</span>${cells}</div>`;
  }).join('');

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">LIFE SEQUENCER · GENERATION ${lf.gen}</div>
          <div class="raw-fux-ask">Click cells to seed a pattern. Evolve grows living scale-locked melodies via Conway's Game of Life.</div>
        </div>
        <div class="raw-cluster">
          <button type="button" class="p-btn ${lf.playing ? 'active t-red' : 't-green'}" data-lf-act="play">${lf.playing ? 'STOP' : 'PLAY'}</button>
          <button type="button" class="p-btn t-amber" data-lf-act="evolve">EVOLVE</button>
          <button type="button" class="p-btn ${lf.auto ? 'active t-blue' : ''}" data-lf-act="auto">AUTO: ${lf.auto ? 'ON' : 'OFF'}</button>
          <button type="button" class="p-btn" data-lf-act="glider">GLIDER</button>
          <button type="button" class="p-btn" data-lf-act="pulsar">PULSAR</button>
          <button type="button" class="p-btn" data-lf-act="rand">RANDOM</button>
          <button type="button" class="p-btn" data-lf-act="clear">CLEAR</button>
          <button type="button" class="p-btn t-blue" data-lf-act="commit">COMMIT TO SONG</button>
        </div>
      </div>
      <div class="st-life-grid">${rows}</div>
    </div>`;

  const stepLoop = () => {
    if (!container.isConnected || runtime.activeApp !== 'life' || !lf.playing) return;
    lf.step = (lf.step + 1) % 16;
    if (lf.step === 0 && lf.auto) {
      lf.grid = evolveLifeGrid(lf.grid, 8, 16);
      lf.gen++;
      clearRafAndTimers();
      mountLife(container, host);
      if (lf.playing) runtime.timers.push(setTimeout(stepLoop, 150));
      return;
    }
    container.querySelectorAll('.st-life-cell').forEach(el => {
      el.classList.toggle('is-col', Number(el.getAttribute('data-lf-c')) === lf.step);
    });
    const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
    for (let r = 0; r < 8; r++) {
      if (lf.grid[r][lf.step] && host && host.playNote) host.playNote(ti, lf.pitches[r], 180, 92);
    }
    runtime.timers.push(setTimeout(stepLoop, 150));
  };
  if (lf.playing) runtime.timers.push(setTimeout(stepLoop, 150));

  container.querySelectorAll('.st-life-cell').forEach(b => b.addEventListener('click', () => {
    const r = Number(b.getAttribute('data-lf-r')), c = Number(b.getAttribute('data-lf-c'));
    lf.grid[r][c] = !lf.grid[r][c];
    b.classList.toggle('is-on', lf.grid[r][c]);
    if (lf.grid[r][c] && host && host.playNote) host.playNote(host.melodicTrack ? host.melodicTrack() : 0, lf.pitches[r], 220, 96);
  }));
  container.querySelectorAll('[data-lf-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.getAttribute('data-lf-act');
    if (a === 'play') lf.playing = !lf.playing;
    else if (a === 'evolve') { lf.grid = evolveLifeGrid(lf.grid, 8, 16); lf.gen++; }
    else if (a === 'auto') lf.auto = !lf.auto;
    else if (a === 'glider') { lf.grid = seedLifePreset('glider'); lf.gen = 0; }
    else if (a === 'pulsar') { lf.grid = seedLifePreset('pulsar'); lf.gen = 0; }
    else if (a === 'rand') { lf.grid = seedLifePreset('rand'); lf.gen = 0; }
    else if (a === 'clear') { lf.grid = makeEmptyLifeGrid(8, 16); lf.gen = 0; }
    else if (a === 'commit' && host && host.commitNotes) {
      const notes = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) if (lf.grid[r][c]) notes.push({ s: c, n: lf.pitches[r], l: 1, v: 94 });
      host.commitNotes('LIFE GEN ' + lf.gen, notes, 16);
      return;
    }
    clearRafAndTimers();
    mountLife(container, host);
  }));
}

// ============================================================================
// 6. GRAVITY ARP & PENDULUM CLOCK
// ============================================================================
function mountGravity(container, host) {
  const g = runtime.gravity;
  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">${g.sub === 'arena' ? 'GRAVITY ARENA · BOUNCING ARPEGGIATOR' : 'PENDULUM CLOCK · POLYRHYTHMS (2B..7B)'}</div>
          <div class="raw-fux-ask">${g.sub === 'arena' ? 'Click anywhere to spawn a bouncing scale particle.' : 'Five harmonic pendulums fire scale degrees as they cross center.'}</div>
        </div>
        <div class="raw-cluster">
          <button type="button" class="p-btn ${g.sub === 'arena' ? 'active t-violet' : ''}" data-gr-sub="arena">GRAVITY ARENA</button>
          <button type="button" class="p-btn ${g.sub === 'pendulum' ? 'active t-violet' : ''}" data-gr-sub="pendulum">PENDULUM CLOCK</button>
          <button type="button" class="p-btn ${g.playing ? 'active t-red' : 't-green'}" data-gr-act="play">${g.playing ? 'PAUSE' : 'PLAY'}</button>
          ${g.sub === 'arena' ? '<button type="button" class="p-btn" data-gr-act="add">ADD BALL</button>' : ''}
          <button type="button" class="p-btn" data-gr-act="reset">RESET</button>
        </div>
      </div>
      <div class="raw-card"><canvas id="st-grav-cvs" class="st-canvas" width="760" height="360"></canvas></div>
    </div>`;

  const cvs = container.querySelector('#st-grav-cvs');
  const ctx = cvs ? cvs.getContext('2d') : null;
  if (cvs && g.sub === 'arena') {
    cvs.addEventListener('click', ev => {
      if (g.balls.length >= 12) return;
      const r = cvs.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      const deg = g.balls.length % 7;
      g.balls.push({ x, y, vx: (Math.random() - 0.5) * 0.7, vy: -0.35 - Math.random() * 0.3, deg, label: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][deg], col: ['#FFB800', '#1D5BFF', '#00A859', '#FF4B4B', '#A78BFA'][deg % 5] });
    });
  }
  const tick = () => {
    if (!container.isConnected || runtime.activeApp !== 'gravity') return;
    if (ctx) {
      const w = cvs.width, h = cvs.height;
      ctx.fillStyle = '#0E141A';
      ctx.fillRect(0, 0, w, h);
      const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
      if (g.sub === 'arena') {
        g.balls.forEach(b => {
          if (g.playing) {
            b.vy += 0.008;
            b.x += b.vx * 0.016;
            b.y += b.vy * 0.016;
            let hit = false;
            if (b.x < 0.03 || b.x > 0.97) { b.vx *= -1; b.x = clamp(b.x, 0.03, 0.97); hit = true; }
            if (b.y < 0.05 || b.y > 0.93) { b.vy *= -0.98; b.y = clamp(b.y, 0.05, 0.93); hit = true; }
            if (hit && host && host.playNote) host.playNote(ti, 60 + MAJOR_SCALE[b.deg % 7], 180, 82);
          }
          ctx.fillStyle = b.col;
          ctx.fillRect(b.x * w - 13, b.y * h - 13, 26, 26);
          ctx.fillStyle = '#111'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
          ctx.fillText(b.label, b.x * w, b.y * h + 4);
        });
      } else {
        if (g.playing) g.t += 0.025;
        ctx.strokeStyle = '#33414E'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, h * 0.14); ctx.lineTo(w, h * 0.14); ctx.stroke();
        g.pendulums.forEach((p, i) => {
          const px = ((i + 1) / (g.pendulums.length + 1)) * w;
          const py = h * 0.14;
          const arm = 160 + i * 24;
          const sVal = Math.sin(g.t * (6 / p.period));
          const side = sVal >= 0 ? 1 : -1;
          if (g.playing && side !== p.lastSide && p.lastSide !== 0 && host && host.playNote) {
            host.playNote(ti, 60 + MAJOR_SCALE[p.deg % 7], 260, 86);
          }
          p.lastSide = side;
          const ang = sVal * 0.55;
          const bx = px + Math.sin(ang) * arm, by = py + Math.cos(ang) * arm;
          ctx.strokeStyle = '#6B7C8D'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
          ctx.fillStyle = p.col;
          ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#111'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
          ctx.fillText(p.label, bx, by + 4);
        });
      }
    }
    runtime.raf = requestAnimationFrame(tick);
  };
  runtime.raf = requestAnimationFrame(tick);

  container.querySelectorAll('[data-gr-sub]').forEach(b => b.addEventListener('click', () => { g.sub = b.getAttribute('data-gr-sub'); clearRafAndTimers(); mountGravity(container, host); }));
  container.querySelectorAll('[data-gr-act]').forEach(b => b.addEventListener('click', () => {
    const a = b.getAttribute('data-gr-act');
    if (a === 'play') g.playing = !g.playing;
    else if (a === 'add' && g.balls.length < 12) g.balls.push({ x: 0.5, y: 0.2, vx: (Math.random() - 0.5) * 0.7, vy: 0.1, deg: g.balls.length % 7, label: 'N', col: '#00A859' });
    else if (a === 'reset') { g.balls = g.balls.slice(0, 3); g.t = 0; }
    clearRafAndTimers();
    mountGravity(container, host);
  }));
}

// ============================================================================
// 7. SOUND GARDEN & POCKET PLAY
// ============================================================================
function mountGarden(container, host) {
  const gd = runtime.garden;
  let body = '';
  if (gd.sub === 'garden') {
    body = `
      <div class="raw-cluster">
        ${['DAWN', 'RAIN', 'DUSK', 'BLOOM'].map(w => `<button type="button" class="p-btn ${gd.weather === w ? 'active t-amber' : ''}" data-gd-w="${w}">${w}</button>`).join('')}
        <button type="button" class="p-btn ${gd.tool === 'stone' ? 'active t-blue' : ''}" data-gd-tool="stone">PLANT STONE</button>
        <button type="button" class="p-btn ${gd.tool === 'reed' ? 'active t-green' : ''}" data-gd-tool="reed">PLANT REED</button>
        <button type="button" class="p-btn" data-gd-act="clear">CLEAR</button>
      </div>
      <div class="raw-card"><canvas id="st-garden-cvs" class="st-canvas" width="760" height="330"></canvas></div>`;
  } else {
    const strings = [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<button type="button" class="st-harp-str" data-pk-str="${i}">${i + 1}</button>`).join('');
    const pads = [{ l: 'I', s: [60, 64, 67] }, { l: 'V', s: [67, 71, 74] }, { l: 'vi', s: [57, 60, 64] }, { l: 'IV', s: [65, 69, 72] }]
      .map(p => `<button type="button" class="st-st-pad" data-pk-pad="${p.l}" data-pk-n="${p.s.join(',')}">${p.l}</button>`).join('');
    body = `
      <div class="raw-card"><div class="raw-card-title">SCALE-LOCKED HARP STRINGS</div><div class="st-harp-row">${strings}</div></div>
      <div class="raw-card"><div class="raw-card-title">EXPRESSIVE CHORD PADS (LAST: ${gd.lastPad})</div><div class="raw-st-slots">${pads}</div></div>`;
  }
  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-cluster">
        <button type="button" class="p-btn ${gd.sub === 'garden' ? 'active t-green' : ''}" data-gd-sub="garden">SOUND GARDEN</button>
        <button type="button" class="p-btn ${gd.sub === 'pocket' ? 'active t-amber' : ''}" data-gd-sub="pocket">POCKET HARP</button>
      </div>
      ${body}
    </div>`;

  container.querySelectorAll('[data-gd-sub]').forEach(b => b.addEventListener('click', () => { gd.sub = b.getAttribute('data-gd-sub'); clearRafAndTimers(); mountGarden(container, host); }));
  if (gd.sub === 'garden') {
    const cvs = container.querySelector('#st-garden-cvs');
    const ctx = cvs ? cvs.getContext('2d') : null;
    if (cvs) cvs.addEventListener('click', ev => {
      const r = cvs.getBoundingClientRect();
      gd.items.push({ x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height, kind: gd.tool, deg: gd.items.length % 7, lastHit: 0 });
    });
    const tick = () => {
      if (!container.isConnected || runtime.activeApp !== 'garden' || gd.sub !== 'garden') return;
      if (ctx) {
        const w = cvs.width, h = cvs.height;
        const bg = { DAWN: '#1C242D', RAIN: '#111A26', DUSK: '#211829', BLOOM: '#15261E' }[gd.weather] || '#14191D';
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
        gd.items.forEach(it => {
          ctx.fillStyle = it.kind === 'stone' ? '#3B9EFF' : '#3FE07D';
          ctx.fillRect(it.x * w - 12, it.y * h - 12, 24, 24);
          if (Date.now() - it.lastHit < 220) {
            ctx.strokeStyle = '#FFB800'; ctx.lineWidth = 3;
            ctx.strokeRect(it.x * w - 18, it.y * h - 18, 36, 36);
          }
        });
        gd.flies.forEach(f => {
          f.x += f.vx * 0.015; f.y += f.vy * 0.015;
          if (f.x < 0.03 || f.x > 0.97) f.vx *= -1;
          if (f.y < 0.05 || f.y > 0.95) f.vy *= -1;
          gd.items.forEach(it => {
            if (Math.hypot(f.x - it.x, f.y - it.y) < 0.045 && Date.now() - it.lastHit > 350) {
              it.lastHit = Date.now();
              if (host && host.playNote) host.playNote(host.melodicTrack ? host.melodicTrack() : 0, (it.kind === 'stone' ? 60 : 48) + MAJOR_SCALE[it.deg % 7], 340, 82);
            }
          });
          ctx.fillStyle = '#FFB800';
          ctx.beginPath(); ctx.arc(f.x * w, f.y * h, 6, 0, Math.PI * 2); ctx.fill();
        });
      }
      runtime.raf = requestAnimationFrame(tick);
    };
    runtime.raf = requestAnimationFrame(tick);
    container.querySelectorAll('[data-gd-w]').forEach(b => b.addEventListener('click', () => { gd.weather = b.getAttribute('data-gd-w'); clearRafAndTimers(); mountGarden(container, host); }));
    container.querySelectorAll('[data-gd-tool]').forEach(b => b.addEventListener('click', () => { gd.tool = b.getAttribute('data-gd-tool'); clearRafAndTimers(); mountGarden(container, host); }));
    container.querySelectorAll('[data-gd-act]').forEach(b => b.addEventListener('click', () => { gd.items = []; clearRafAndTimers(); mountGarden(container, host); }));
  } else {
    const ti = host && host.melodicTrack ? host.melodicTrack() : 0;
    container.querySelectorAll('[data-pk-str]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-pk-str'));
      if (host && host.playNote) host.playNote(ti, 60 + MAJOR_SCALE[i % 7] + (i >= 7 ? 12 : 0), 420, 96);
    }));
    container.querySelectorAll('[data-pk-pad]').forEach(b => b.addEventListener('click', () => {
      gd.lastPad = b.getAttribute('data-pk-pad');
      b.getAttribute('data-pk-n').split(',').map(Number).forEach(n => host && host.playNote && host.playNote(ti, n, 520, 92));
      mountGarden(container, host);
    }));
  }
}

// ============================================================================
// 8. HARMONIC SUBWAY (Chord Transit Map)
// ============================================================================
function mountSubway(container, host) {
  const sw = runtime.subway;
  const W = 760, H = 340;
  const linesSvg = SUBWAY_LINES.map(ln => {
    const pts = ln.stops.map(id => SUBWAY_STATIONS[id]).map(st => `${st.x * W},${st.y * H}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${ln.col}" stroke-width="${sw.line === ln.id ? 8 : 3}" opacity="${sw.line === ln.id ? 1 : 0.4}"/>`;
  }).join('');
  const nodesSvg = SUBWAY_STATIONS.map(st => {
    const on = sw.route.includes(st.id);
    return `
      <g class="st-sub-node" data-sub-id="${st.id}" style="cursor:pointer">
        <circle cx="${st.x * W}" cy="${st.y * H}" r="${on ? 19 : 15}" fill="${on ? '#FFB800' : '#F4F1EA'}" stroke="#111" stroke-width="3"/>
        <text x="${st.x * W}" y="${st.y * H + 4}" text-anchor="middle" fill="#111" font-family="monospace" font-size="10" font-weight="900">${st.roman}</text>
        <text x="${st.x * W}" y="${st.y * H + 32}" text-anchor="middle" fill="#F4F1EA" font-family="monospace" font-size="9" font-weight="700">${st.name}</text>
      </g>`;
  }).join('');
  const routeTxt = sw.route.map(id => SUBWAY_STATIONS[id].roman).join(' → ') || 'EMPTY';

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">HARMONIC SUBWAY · ROUTE: ${esc(routeTxt)}</div>
          <div class="raw-fux-ask">Pick a transit line or click stations to build and audition a chord journey.</div>
        </div>
        <div class="raw-cluster">
          <button type="button" class="p-btn t-green" data-sub-act="play">PLAY ROUTE</button>
          <button type="button" class="p-btn" data-sub-act="clear">CLEAR</button>
        </div>
      </div>
      <div class="raw-cluster">${SUBWAY_LINES.map(ln => `<button type="button" class="p-btn ${sw.line === ln.id ? 'active t-amber' : ''}" data-sub-line="${ln.id}">${ln.label}</button>`).join('')}</div>
      <div class="raw-fux-board"><svg viewBox="0 0 ${W} ${H}" width="100%" class="st-subway-svg"><rect width="${W}" height="${H}" fill="#14191D"/>${linesSvg}${nodesSvg}</svg></div>
    </div>`;

  const audition = id => {
    const st = SUBWAY_STATIONS[id];
    if (!st || !host || !host.playNote) return;
    const base = 60 + (st.semi != null ? st.semi : MAJOR_SCALE[st.deg % 7]);
    const ivs = /M7|m|iv/i.test(st.q) && !/MAJ7/.test(st.q) ? [0, 3, 7] : [0, 4, 7];
    ivs.forEach(iv => host.playNote(host.melodicTrack ? host.melodicTrack() : 0, base + iv, 520, 88));
  };
  container.querySelectorAll('[data-sub-line]').forEach(b => b.addEventListener('click', () => {
    const ln = SUBWAY_LINES.find(l => l.id === b.getAttribute('data-sub-line'));
    if (ln) { sw.line = ln.id; sw.route = ln.stops.slice(); }
    mountSubway(container, host);
  }));
  container.querySelectorAll('[data-sub-id]').forEach(el => el.addEventListener('click', () => {
    const id = Number(el.getAttribute('data-sub-id'));
    sw.route.push(id);
    if (sw.route.length > 8) sw.route.shift();
    audition(id);
    mountSubway(container, host);
  }));
  container.querySelectorAll('[data-sub-act]').forEach(b => b.addEventListener('click', () => {
    if (b.getAttribute('data-sub-act') === 'clear') { sw.route = []; mountSubway(container, host); }
    else sw.route.forEach((id, i) => runtime.timers.push(setTimeout(() => audition(id), i * 560)));
  }));
}

// ============================================================================
// 9. THE BANDSTAND (2D Acoustic Stage Pan/Depth Mixer)
// ============================================================================
function mountBandstand(container, host) {
  const song = host && host.getSong ? host.getSong() : null;
  const tracks = (song && Array.isArray(song.tracks)) ? song.tracks.slice(0, 8) : [];
  const pucks = tracks.map((tr, i) => {
    const pan = Number(tr.pan) || 0;
    const lv = Number(tr.level != null ? tr.level : 80);
    const x = 50 + (pan / 100) * 42;
    const y = 85 - (lv / 100) * 68;
    return `<div class="st-bs-puck ${tr.muted ? 'is-muted' : ''}" data-bs-t="${i}" style="left:${x}%;top:${y}%" title="Drag to pan & set level/depth">${esc(String(tr.name || ('T' + (i + 1))).slice(0, 8))}</div>`;
  }).join('');

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-fux-banner">
        <div class="raw-fux-goal">
          <div class="raw-card-title">THE BANDSTAND · 2D ACOUSTIC STAGE</div>
          <div class="raw-fux-ask">Drag players left/right for stereo pan, and front/back for level & room depth directly on the live song.</div>
        </div>
      </div>
      <div class="st-bandstand" id="st-bs-stage">${pucks || '<div class="raw-note-txt">Add tracks to place players on the stage.</div>'}</div>
    </div>`;

  const stage = container.querySelector('#st-bs-stage');
  if (!stage) return;
  stage.querySelectorAll('.st-bs-puck').forEach(pk => {
    let down = false;
    const ti = Number(pk.getAttribute('data-bs-t'));
    const apply = ev => {
      const r = stage.getBoundingClientRect();
      const nx = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0.06, 0.94);
      const ny = clamp((ev.clientY - r.top) / Math.max(1, r.height), 0.1, 0.9);
      pk.style.left = (nx * 100) + '%';
      pk.style.top = (ny * 100) + '%';
      if (host && host.setTrackMix) host.setTrackMix(ti, Math.round((nx - 0.5) * 200), Math.round((1 - ny) * 100));
    };
    pk.addEventListener('pointerdown', ev => { down = true; pk.setPointerCapture(ev.pointerId); });
    pk.addEventListener('pointermove', ev => { if (down) apply(ev); });
    pk.addEventListener('pointerup', () => { down = false; });
  });
}

// ============================================================================
// 10. TAPE, LOSS & MODULAR RACKS
// ============================================================================
function mountRacks(container, host) {
  const ls = runtime.loss;
  const presetBtns = LOSS_PRESETS.map(p => `<button type="button" class="p-btn ${ls.preset === p.id ? 'active t-red' : ''}" data-ls-p="${p.id}">${p.label}</button>`).join('');
  const cards = RACKS_CATALOG.map(r => `
    <div class="st-pic-card">
      <div class="raw-card-title">${esc(r.title)}</div>
      <div class="raw-learn-prose">${esc(r.about)}</div>
      <div class="raw-cluster">
        <button type="button" class="p-btn t-amber" data-rk-load="${r.id}">LOAD PATCH</button>
        <button type="button" class="p-btn" data-rk-ide="${esc(r.path)}" data-rk-name="${esc(r.title)}">OPEN SPL</button>
      </div>
    </div>`).join('');

  container.innerHTML = `
    <div class="st-wrap">
      <div class="raw-card">
        <div class="raw-card-title">GENERATION-LOSS & TAPE WEAR LAB</div>
        <div class="raw-cluster">${presetBtns}</div>
        <div class="st-vis-layout">
          <div class="raw-col">
            <div class="st-param-row"><span class="st-param-lbl">SPEED</span><div class="st-param-bar" data-ls-k="speed"><div class="st-param-fill" style="width:${ls.speed}%"></div></div><span class="st-param-val">${ls.speed}%</span></div>
            <div class="st-param-row"><span class="st-param-lbl">WOW/FLUT</span><div class="st-param-bar" data-ls-k="wow"><div class="st-param-fill" style="width:${ls.wow}%"></div></div><span class="st-param-val">${ls.wow}%</span></div>
            <div class="st-param-row"><span class="st-param-lbl">HISS</span><div class="st-param-bar" data-ls-k="hiss"><div class="st-param-fill" style="width:${ls.hiss}%"></div></div><span class="st-param-val">${ls.hiss}%</span></div>
          </div>
          <div class="raw-col">
            <div class="st-param-row"><span class="st-param-lbl">DRIVE</span><div class="st-param-bar" data-ls-k="drive"><div class="st-param-fill" style="width:${ls.drive}%"></div></div><span class="st-param-val">${ls.drive}%</span></div>
            <div class="st-param-row"><span class="st-param-lbl">FEEDBACK</span><div class="st-param-bar" data-ls-k="fb"><div class="st-param-fill" style="width:${ls.fb}%"></div></div><span class="st-param-val">${ls.fb}%</span></div>
            <button type="button" class="p-btn t-green" data-ls-act="apply">APPLY AGING TO SONG</button>
          </div>
        </div>
      </div>
      <div class="raw-card-title">MODULAR RACKS & STUDIO RIGS</div>
      <div class="st-gallery">${cards}</div>
    </div>`;

  container.querySelectorAll('[data-ls-p]').forEach(b => b.addEventListener('click', () => {
    const p = LOSS_PRESETS.find(x => x.id === b.getAttribute('data-ls-p'));
    if (p) Object.assign(ls, { preset: p.id, speed: p.speed, wow: p.wow, hiss: p.hiss, drive: p.drive, fb: p.fb });
    mountRacks(container, host);
  }));
  container.querySelectorAll('[data-ls-k]').forEach(bar => {
    const k = bar.getAttribute('data-ls-k');
    let down = false;
    const upd = ev => {
      const r = bar.getBoundingClientRect();
      const val = Math.round(clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1) * 100);
      ls[k] = val;
      bar.querySelector('.st-param-fill').style.width = val + '%';
      bar.parentElement.querySelector('.st-param-val').textContent = val + '%';
    };
    bar.addEventListener('pointerdown', ev => { down = true; bar.setPointerCapture(ev.pointerId); upd(ev); });
    bar.addEventListener('pointermove', ev => { if (down) upd(ev); });
    bar.addEventListener('pointerup', () => { down = false; });
  });
  container.querySelectorAll('[data-ls-act]').forEach(b => b.addEventListener('click', () => {
    if (host && host.applyLossPreset) host.applyLossPreset(ls.preset);
  }));
  container.querySelectorAll('[data-rk-load]').forEach(b => b.addEventListener('click', () => {
    const rk = RACKS_CATALOG.find(x => x.id === b.getAttribute('data-rk-load'));
    if (rk && host && host.setTrackFilter) host.setTrackFilter(rk.cut, rk.res, rk.rev, rk.title);
  }));
  container.querySelectorAll('[data-rk-ide]').forEach(b => b.addEventListener('click', () => {
    if (host && host.openInIde) host.openInIde(b.getAttribute('data-rk-ide'), b.getAttribute('data-rk-name'), 'racks');
  }));
}

function mountStudioStage(container, appId, host) {
  if (!container) return;
  const id = appId || 'gallery';
  if (runtime.activeApp !== id) {
    clearRafAndTimers();
    if (id !== 'drone') stopDroneAudio();
    if (id !== 'room' && root.S88StudioRunner && root.S88StudioRunner.stopAll) root.S88StudioRunner.stopAll();
  } else {
    clearRafAndTimers();
  }
  runtime.activeApp = id;
  if (id === 'room' && root.S88StudioRunner && root.S88StudioRunner.mountRoom) {
    root.S88StudioRunner.mountRoom(container, (host && host.getActiveRoom) ? host.getActiveRoom() : {}, host);
  }
  else if (id === 'drone') mountDroneLab(container, host);
  else if (id === 'visuals') mountVisualLab(container, host);
  else if (id === 'solar') mountSolar(container, host);
  else if (id === 'life') mountLife(container, host);
  else if (id === 'gravity') mountGravity(container, host);
  else if (id === 'garden') mountGarden(container, host);
  else if (id === 'subway') mountSubway(container, host);
  else if (id === 'bandstand') mountBandstand(container, host);
  else if (id === 'racks') mountRacks(container, host);
  else mountGallery(container, host);
}

root.S88StudioLabs = {
  APPS,
  DRONE_PRESETS,
  VISUAL_MODES,
  VISUAL_PALETTES,
  SUBWAY_STATIONS,
  RACKS_CATALOG,
  LOSS_PRESETS,
  euclidSteps,
  evolveLifeGrid,
  stopAll,
  mountStudioStage,
  runtime,
};
})(typeof window !== 'undefined' ? window : globalThis);
