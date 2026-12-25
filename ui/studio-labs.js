// The labs (#/open/lab/<id>): the Visual Lab, the play studios and the racks. The Drone Lab's page is ui/drone-lab.js and
// LifeLab's ui/life-lab.js; what
// they are all built of is ui/kit/labs.js. Each makes its controls once and tells them what changed; nothing sounds or
// starts to sound before PLAY, and what stands still is drawn as it will move.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

const APPS = [
  { id: 'gallery', get title() { return msg('studio-labs-all-studios'); }, cat: 'INDEX', col: 'amber', get about() { return msg('studio-labs-every-lab-play-studio-and-rack'); } },
  { id: 'drone', get title() { return msg('studio-labs-drone-lab'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-four-held-voices-twelve-lfos-a'); } },
  { id: 'film', get title() { return msg('studio-labs-film-lab'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-scratch-two-strips-of-film-slip'); } },
  { id: 'glitch', get title() { return msg('studio-labs-glitch-lab'); }, cat: 'LABS', col: 'violet', get about() { return msg('studio-labs-tear-rows-freeze-blocks-and-smear'); } },
  { id: 'buchla-100', get title() { return msg('studio-labs-buchla-100'); }, cat: 'PLAY', col: 'blue', get about() { return msg('studio-labs-play-twelve-touch-plates-or-patch'); } },
  { id: 'radiophonic', get title() { return msg('studio-labs-radiophonic-workshop'); }, cat: 'LABS', col: 'red', get about() { return msg('studio-labs-cut-and-splice-sounds-on-three'); } },
  { id: 'chord-harp', get title() { return msg('studio-labs-chord-harp'); }, cat: 'PLAY', col: 'amber', get about() { return msg('studio-labs-hold-a-chord-and-sweep-across'); } },
  { id: 'graphical', get title() { return msg('studio-labs-graphical-sound'); }, cat: 'PLAY', col: 'violet', get about() { return msg('studio-labs-draw-a-score-play-a-bank'); } },
  { id: 'videotape', get title() { return msg('studio-labs-videotape-lab'); }, cat: 'LABS', col: 'violet', get about() { return msg('studio-labs-play-a-scene-through-two-heads'); } },
  { id: 'tape-table', get title() { return msg('studio-labs-tape-table'); }, cat: 'LABS', col: 'red', get about() { return msg('studio-labs-a-loop-of-tape-strung-over'); } },
  { id: 'ant-farm', cat: 'LABS', col: 'violet',
    get title() { return msg('ants-title'); },
    get about() { return msg('ants-about'); } },
  { id: 'weather', cat: 'LABS', col: 'blue',
    get title() { return msg('weather-title'); },
    get about() { return msg('weather-about'); } },
  { id: 'tape-mountain', get title() { return msg('studio-labs-a-very-long-goodnight'); }, cat: 'LABS', col: 'green', get about() { return msg('studio-labs-knock-on-berts-door'); } },
  { id: 'post-office', get title() { return msg('post-office-title'); }, cat: 'LABS', col: 'red', get about() { return msg('post-office-about'); } },
  { id: 'stellate-85', get title() { return msg('studio-labs-stellate-85'); }, cat: '8-BIT', col: 'violet', get about() { return msg('studio-labs-an-8-bit-studio-of-its'); } },
  { id: 'synthbook', get title() { return msg('studio-labs-synthbook'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-22-hand-drawn-synthesizers-in-an'); } },
  { id: 'west-distributor', get title() { return msg('studio-labs-west-distributor'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-hand-drawn-west-coast-quadraphonic-modular'); } },
  { id: 'model-d', get title() { return msg('studio-labs-model-d-sketch'); }, cat: 'LABS', col: 'amber', get about() { return msg('studio-labs-hand-drawn-1970-moog-model-d'); } },
  { id: 'visuals', get title() { return msg('studio-labs-visual-lab'); }, cat: 'VISUAL', col: 'cyan', get about() { return msg('studio-labs-ten-moving-pictures-to-shape-a'); } },
  { id: 'solar', get title() { return msg('studio-labs-solar-system'); }, cat: 'PLAY', col: 'blue', get about() { return msg('studio-labs-four-rings-of-different-lengths-turning'); } },
  { id: 'life', get title() { return msg('studio-labs-lifelab'); }, cat: 'PLAY', col: 'green', get about() { return msg('studio-labs-cells-that-live-by-a-rule'); } },
  { id: 'gravity', get title() { return msg('studio-labs-gravity-pendulum'); }, cat: 'PLAY', col: 'violet', get about() { return msg('studio-labs-balls-that-play-a-note-when'); } },
  { id: 'garden', get title() { return msg('studio-labs-garden-pocket'); }, cat: 'PLAY', col: 'green', get about() { return msg('studio-labs-plant-notes-for-fireflies-to-find'); } },
  { id: 'subway', get title() { return msg('studio-labs-harmonic-subway'); }, cat: 'PLAY', col: 'amber', get about() { return msg('studio-labs-chords-as-stations-ride-a-line'); } },
  { id: 'bandstand', get title() { return msg('studio-labs-the-bandstand'); }, cat: 'PLAY', col: 'blue', get about() { return msg('studio-labs-your-tracks-on-a-stage-left'); } },
  { id: 'racks', get title() { return msg('studio-labs-tape-racks'); }, cat: 'RACKS', col: 'red', get about() { return msg('studio-labs-make-a-track-sound-old-or'); } },
];

const VISUAL_MODES = [
  { id: 'plasma', name: 'PLASMA', icon: 'vidWaves' },
  { id: 'munch', name: 'MUNCHING SQUARES', icon: 'grid16' },
  { id: 'tunnel', name: 'TUNNEL', icon: 'shBox' },
  { id: 'kaleido', name: 'KALEIDOSCOPE', icon: 'vidDiamond' },
  { id: 'orbit', name: 'ORBITS', icon: 'vidGlobe' },
  { id: 'bloom', name: 'BLOOM', icon: 'vidFlower' },
  { id: 'spiral', name: 'SPIRAL', icon: 'vidSpiral' },
  { id: 'pendwave', name: 'PENDULUMS', icon: 'bullseye' },
  { id: 'lava', name: 'LAVA', icon: 'vidLava' },
  { id: 'scope', name: 'BARS', icon: 'eqBands' },
];

const VISUAL_PALETTES = {
  STELLATE: ['#0E141A', '#1D5BFF', '#00A859', '#FFB800', '#FF4B4B', '#F4F1EA'],
  RAINBOW: ['#080814', '#FF2E63', '#FF9F1C', '#FFE600', '#00F5D4', '#4361EE'],
  PHOSPHOR: ['#041208', '#0A3317', '#136B30', '#1FD655', '#7BFF9E', '#E6FFEC'],
  HEAT: ['#14050B', '#4A0E2E', '#9E1B32', '#E85D04', '#FFBA08', '#FFF3B0'],
  MONO: ['#0B0D10', '#2B313A', '#55606E', '#8C97A4', '#C5CDD6', '#F8FAFC'],
  VAPOR: ['#120428', '#3A0CA3', '#7209B7', '#F72585', '#4CC9F0', '#F4F1EA'],
};

const PAINT_COLORS = [['Amber', '#FFB800'], ['Blue', '#1D5BFF'], ['Green', '#00A859'], ['Red', '#FF4B4B'], ['Teal', '#2DD4BF'], ['Violet', '#A78BFA'], ['Paper', '#F4F1EA'], ['Orange', '#F97316'], ['Pink', '#EC4899'], ['Sky', '#38BDF8'], ['Lime', '#84CC16'], ['Black', '#111111']];
// what the painter starts with: a flower, to change or to clear
const PAINT_START = ['..............aaaa..............', '..........rrraaaaaarrr..........', '.........rrrraaaaaarrrr.........', '.........rrrrraaaarrrrr.........', '..........rrrrryyrrrrr..........', '........aaaarryyyyrraaaa........', '........aaaaayyyyyyaaaaa........', '........aaaaarryyrraaaaa........', '.........aaarrrrrrrraaa.........', '..........rrrrraarrrrr..........', '...........rrraaaarrr...........', '..............aggga.............', '...............gg....ggg........', '........ggg....gg..ggggg........', '........ggggg..gg.gggg..........', '..........gggg.gggg.............', '............ggggg...............', '...............gg...............', 'gggggggggggggggggggggggggggggggg', 'gggggggggggggggggggggggggggggggg'];
const PAINT_KEY = { a: '#FFB800', r: '#EC4899', y: '#F4F1EA', g: '#00A859' };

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
  { id: 'GOLD', get label() { return msg('studio-labs-gold-pop'); }, col: '#FFB800', stops: [0, 3, 1, 2] },
  { id: 'BLUE', get label() { return msg('studio-labs-blue-jazz'); }, col: '#1D5BFF', stops: [4, 3, 0, 1] },
  { id: 'CORAL', get label() { return msg('studio-labs-coral-film'); }, col: '#FF4B4B', stops: [0, 6, 7, 9] },
  { id: 'GREEN', get label() { return msg('studio-labs-green-lift'); }, col: '#00A859', stops: [1, 2, 0, 5] },
];

const RACKS_CATALOG = [
  { id: 'cabinet-55-drone', get title() { return msg('studio-labs-cabinet-55-drone'); }, path: 'spl/racks/cabinet-55-drone.spl', get about() { return msg('studio-labs-three-oscillators-and-pink-noise-through'); }, cut: 48, res: 54 },
  { id: 'east-coast', get title() { return msg('studio-labs-east-coast'); }, path: 'spl/racks/east-coast.spl', get about() { return msg('studio-labs-a-ladder-filter-and-quick-envelopes'); }, cut: 62, res: 32 },
  { id: 'west-200', get title() { return msg('studio-labs-west-200'); }, path: 'spl/racks/west-200.spl', get about() { return msg('studio-labs-a-folded-wave-through-a-low'); }, cut: 78, res: 40 },
  { id: 'acid-box', get title() { return msg('studio-labs-acid-box'); }, path: 'spl/racks/acid-box.spl', get about() { return msg('studio-labs-one-saw-a-filter-near-singing'); }, cut: 42, res: 82 },
  { id: 'dnb-rig', get title() { return msg('studio-labs-dnb-rig'); }, path: 'spl/racks/dnb-rig.spl', get about() { return msg('studio-labs-a-stack-of-detuned-saws-under'); }, cut: 55, res: 48 },
  { id: 'west-vocoder', get title() { return msg('studio-labs-west-vocoder'); }, room: 'west-cabinet-vocoder', path: 'spl/racks/west-cabinet-vocoder.spl', get about() { return msg('studio-labs-two-banks-of-filters-a-drone'); }, cut: 68, res: 62 },
];

// each adds its effects to the track (ui/browse.js); wear(y, x) is its picture: what it does to a sine
const LOSS_PRESETS = [
  { id: 'tape', get label() { return msg('studio-labs-tape'); }, fx: ['DRIVE', 'FILTER'], get about() { return msg('studio-labs-rounded-and-duller'); }, wear: y => Math.tanh(y * 2.4) * 0.8 },
  { id: 'film', get label() { return msg('studio-labs-film'); }, fx: ['CRUSHER', 'FILTER'], get about() { return msg('studio-labs-grain-then-the-top-taken-off'); }, wear: (y, x) => y * 0.8 + 0.09 * Math.sin(x * 61) * Math.sin(x * 23) },
  { id: 'disc', get label() { return msg('studio-labs-disc'); }, fx: ['CRUSHER', 'DRIVE'], get about() { return msg('studio-labs-crackle-and-a-hard-edge'); }, wear: (y, x) => Math.tanh(y * 1.6) * 0.8 + (Math.sin(x * 9.7) > 0.985 ? 0.5 : 0) },
  { id: 'digital', get label() { return msg('studio-labs-digital'); }, fx: ['CRUSHER'], get about() { return msg('studio-labs-few-bits-the-wave-in-steps'); }, wear: (y, x) => Math.round(Math.sin(Math.floor(x * 5) / 5) * 3) / 3 * 0.85 },
  { id: 'room', get label() { return msg('studio-labs-room'); }, fx: ['COMPRESSOR', 'FILTER'], get about() { return msg('studio-labs-pressed-level-as-from-across-a'); }, wear: y => Math.sign(y) * Math.pow(Math.abs(y), 0.55) * 0.6 },
];

// ============================================================================
// PURE TESTABLE HELPERS
// ============================================================================
// a lab's settings as panel knobs (ui/hw-controls.js): [key, label, lowest, highest, where a double-click puts it]
function knobs(o, list, unit, after) {
  const box = LK().h('div.hw-bank'), HW = root.S88HwControls;
  box.innerHTML = list.map(([k, label, min, max, def]) => HW.renderKnobHtml({ skin: 'studio', label, min, max, value: o[k], def, unit, attrs: { 'data-lab': k } })).join('');
  HW.bindControls(box, (el, v) => { o[el.getAttribute('data-lab')] = v; if (after) after(); });
  return box;
}
const LK = () => root.S88LabKit;
const calm = () => !!(root.S88Kit && root.S88Kit.reduced());
/** a lab's page: emptied, and what is in it now */
function page(container, ...kids) { container.replaceChildren(LK().h('div.lab', null, ...kids)); return container.firstChild; }
/** draws a lab's picture for as long as it is on the page: step(seconds) while on(), paint() when that moved it, when the
 * canvas is marked dirty, or when its size changed */
function run(app, cvs, on, step, paint) {
  let was = 0, size = '';
  const tick = t => {
    if (!cvs.isConnected || runtime.activeApp !== app) return;
    const dt = Math.min(0.05, (t - (was || t)) / 1000), now = cvs.clientWidth + 'x' + cvs.clientHeight, go = on(); was = t;
    if (go) step(dt);
    if (go || cvs.dirty || now !== size) { cvs.dirty = false; size = now; paint(t / 1000); }
    runtime.raf = requestAnimationFrame(tick);
  };
  clearRafAndTimers(); runtime.raf = requestAnimationFrame(tick);
}
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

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

// ============================================================================
// RUNTIME STATE & AUDIO/ANIMATION LIFECYCLE
// ============================================================================
const START_BALLS = () => [{ x: 0.28, y: 0.32, vx: 0.34, vy: 0.42, deg: 0 }, { x: 0.66, y: 0.48, vx: -0.28, vy: 0.36, deg: 4 }, { x: 0.48, y: 0.22, vx: 0.22, vy: -0.34, deg: 6 }];
const runtime = {
  raf: 0,
  timers: [],
  activeApp: '',
  vis: {
    sub: 'shaders', // shaders | paint | pictures
    mode: 'plasma',
    palette: 'STELLATE',
    playing: true, // (still for a person who asks for less motion, until PLAY)
    speed: 55,
    paramA: 48,
    paramB: 52,
    audioReact: true,
    px: 0.5,
    py: 0.5,
    t: 0,
    picFilter: '',
    paintTool: 'draw',
    paintCol: '#1D5BFF',
    paintGrid: PAINT_START.flatMap(row => [...row].map(c => PAINT_KEY[c] || '')),
    paintPast: [],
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
  gravity: {
    sub: 'arena', // arena | pendulum
    playing: false,
    t: 0,
    deg: 0, // (the next ball's note)
    balls: START_BALLS(),
    pendulums: [
      { period: 2, deg: 0, col: '#FFB800', lastSide: 0 },
      { period: 3, deg: 2, col: '#00A859', lastSide: 0 },
      { period: 4, deg: 4, col: '#38BDF8', lastSide: 0 },
      { period: 5, deg: 5, col: '#A78BFA', lastSide: 0 },
      { period: 7, deg: 6, col: '#FF4B4B', lastSide: 0 },
    ],
  },
  garden: {
    sub: 'garden', // garden | pocket
    weather: 'DAWN',
    playing: false,
    items: [ // (the higher it stands the higher it sounds)
      { x: 0.25, y: 0.35, kind: 'stone', lastHit: 0 },
      { x: 0.52, y: 0.55, kind: 'reed', lastHit: 0 },
      { x: 0.74, y: 0.22, kind: 'stone', lastHit: 0 },
      { x: 0.38, y: 0.72, kind: 'reed', lastHit: 0 },
    ],
    flies: [
      { x: 0.2, y: 0.4, vx: 0.16, vy: 0.12 }, { x: 0.7, y: 0.6, vx: -0.14, vy: 0.15 }, { x: 0.45, y: 0.25, vx: 0.13, vy: -0.16 }, { x: 0.85, y: 0.45, vx: -0.17, vy: -0.11 }, { x: 0.12, y: 0.8, vx: 0.15, vy: -0.13 },
    ],
    tool: 'stone',
  },
  subway: {
    route: [0, 3, 1, 2],
    line: 'GOLD',
  },
  loss: { preset: 'tape', rack: 'cabinet-55-drone' },
};

function clearRafAndTimers() {
  if (runtime.raf) { cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  for (const id of runtime.timers) clearTimeout(id);
  runtime.timers = [];
}

function stopAll() {
  root.S88Workshop.stop();
  clearRafAndTimers();
  if (root.S88DroneLab) root.S88DroneLab.stop();
  if (root.S88TapeTable) root.S88TapeTable.stop();
  root.S88AntFarm?.stop();
  root.S88Weather?.stop();
  if (root.S88Goodnight) root.S88Goodnight.stop();
  if (root.S88PostOffice) root.S88PostOffice.stop();
  if (root.S88LifeLab) root.S88LifeLab.stop();
  if (root.S88Stellate85) root.S88Stellate85.stop();
  if (root.S88WestDistributor) root.S88WestDistributor.stop();
  if (root.S88ModelD) root.S88ModelD.stop();
  if (root.S88Synthbook) root.S88Synthbook.stop();
  if (root.S88StudioRunner && root.S88StudioRunner.stopAll) root.S88StudioRunner.stopAll();
  runtime.solar.playing = false;
  runtime.gravity.playing = runtime.garden.playing = false;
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
    { label: msg('studio-labs-labs'), ids: ['drone', 'tape-table', 'videotape', 'film', 'glitch', 'radiophonic', 'tape-mountain', 'post-office', 'ant-farm', 'weather', 'stellate-85', 'synthbook', 'west-distributor', 'model-d', 'visuals'] },
    { label: msg('studio-labs-play-studios'), ids: ['buchla-100', 'chord-harp', 'graphical', 'solar', 'life', 'gravity', 'garden', 'subway', 'bandstand'] },
    { label: msg('studio-labs-tape-and-racks'), ids: ['racks'] },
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
          <div class="raw-card-title">STUDIOS AND LABS</div>
          <div class="raw-fux-ask">Pick one to open it.</div>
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
// 3. VISUAL LAB: moving pictures, a pixel painter, and the picture scripts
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

const SHADER_W = 640, SHADER_H = 320;
let shaderSheet = null;
/** a generator's picture, small: the same painter, scaled down */
function shaderThumb(id) {
  return (g, w, h, t) => {
    const v = runtime.vis; shaderSheet = shaderSheet || Object.assign(document.createElement('canvas'), { width: SHADER_W, height: SHADER_H });
    renderShaderFrame(shaderSheet.getContext('2d'), SHADER_W, SHADER_H, { mode: id, palette: v.palette, paramA: 50, paramB: 50, px: 0.5, py: 0.5, t: 2 + t });
    const sh = SHADER_W * h / w; g.drawImage(shaderSheet, 0, (SHADER_H - sh) / 2, SHADER_W, sh, 0, 0, w, h);
  };
}
const VIS_TABS = [['shaders', 'MOVING', 'vidWaves'], ['paint', 'PAINT', 'pencil'], ['pictures', 'SCRIPTS', 'newdoc']];

function mountVisualLab(container, host) {
  const K = LK(), v = runtime.vis;
  const tabs = K.seg('Kind of picture', VIS_TABS, v.sub, id => { v.sub = id; clearRafAndTimers(); mountVisualLab(container, host); container.querySelector('[aria-checked=true]').focus({ preventScroll: true }); });
  if (v.sub === 'paint') paintLab(container, host, tabs);
  else if (v.sub === 'pictures') scriptLab(container, host, tabs);
  else shaderLab(container, host, tabs);
}

function shaderLab(container, host, tabs) {
  const K = LK(), v = runtime.vis; if (calm() && !v.asked) v.playing = false;
  const name = () => VISUAL_MODES.find(m => m.id === v.mode).name;
  const say = () => { cvs.setAttribute('aria-label', msg('studio-labs-picture-now', { name: name(), palette: v.palette.toLowerCase() })); cvs.dirty = true; };
  const cvs = K.stage({ name: '', cls: 'wide2', press: at, drag: at, move: at });
  cvs.width = SHADER_W; cvs.height = SHADER_H;
  function at(x, y) { v.px = clamp(x, 0.05, 0.95); v.py = clamp(y, 0.05, 0.95); }
  const modes = K.picker('Picture', VISUAL_MODES.map(m => ({ id: m.id, name: m.name, icon: m.icon, paint: shaderThumb(m.id) })), v.mode, id => { v.mode = id; say(); }, { cls: 'ten' });
  const pals = K.picker('Colours', Object.keys(VISUAL_PALETTES).map(p => ({ id: p, name: p, paint: (g, w, h) => VISUAL_PALETTES[p].forEach((c, i, all) => { g.fillStyle = c; g.fillRect(Math.floor(i * w / all.length), 0, Math.ceil(w / all.length) + 1, h); }) })), v.palette, p => { v.palette = p; modes.paint(v.t); say(); }, { cls: 'small' });
  const play = K.button('', () => { v.playing = !v.playing; v.asked = true; lit(); });
  const lit = () => play.set(v.playing ? 'PAUSE' : 'PLAY', v.playing ? 'stop' : 'play');
  const still = () => cvs.toDataURL('image/png');
  lit(); say();
  page(container, K.bar(tabs), K.group(msg('studio-labs-picture'), modes),
    K.h('div.lab-cols', null, cvs, K.h('div.lab-side', null,
      K.bar(K.button(msg('studio-labs-add-to-video'), () => host && host.sendImageToVideo && host.sendImageToVideo(still(), name()), { main: true, icon: 'pVid', title: msg('studio-labs-puts-the-picture-as-it-is') }), play),
      K.group(msg('studio-labs-shape'), knobs(v, [['speed', 'SPEED', 0, 100, 55], ['paramA', 'SLANT', 0, 100, 50], ['paramB', 'BEND', 0, 100, 50]], '%', say)),
      K.group(msg('studio-labs-colours'), pals),
      K.bar(K.button(msg('studio-labs-save-png'), () => { const link = document.createElement('a'); link.download = 'stellate-' + v.mode + '.png'; link.href = still(); link.click(); }, { icon: 'export' }),
        cvs.requestFullscreen && K.button(msg('studio-labs-full-screen'), () => cvs.requestFullscreen().catch(() => {}), { icon: 'full' })))));
  const g = cvs.getContext('2d'); let small = 0;
  run('visuals', cvs, () => v.playing, dt => { v.t += dt * 60 * (0.015 + (v.speed / 100) * 0.055); }, t => {
    renderShaderFrame(g, SHADER_W, SHADER_H, v);
    if (cvs.at) K.cross(g, v.px * SHADER_W, v.py * SHADER_H);
    if (v.playing && t - small > 0.14) { small = t; modes.paint(v.t); } // (the small ones a few times a second)
  });
}

function paintLab(container, host, tabs) {
  const K = LK(), v = runtime.vis, W = 32, H = 20; let last = null;
  const colour = () => (PAINT_COLORS.find(c => c[1] === v.paintCol) || PAINT_COLORS[0])[0].toLowerCase();
  const keep = () => { v.paintPast.push(v.paintGrid.slice()); if (v.paintPast.length > 40) v.paintPast.shift(); back.disabled = false; };
  const dab = (x, y) => { const c = v.paintTool === 'erase' ? '' : v.paintCol; v.paintGrid[y * W + x] = c; if (v.paintTool === 'mirror') v.paintGrid[y * W + W - 1 - x] = c; };
  const cell = (x, y) => [clamp(Math.floor(x * W), 0, W - 1), clamp(Math.floor(y * H), 0, H - 1)];
  const line = (x, y) => { const to = cell(x, y), from = last || to, n = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])); for (let i = 0; i <= n; ++i) dab(Math.round(from[0] + (to[0] - from[0]) * i / n), Math.round(from[1] + (to[1] - from[1]) * i / n)); last = to; };
  const cvs = K.stage({ name: 'Painting, 32 by 20. The arrow keys move, Space paints', grid: [W, H], press: (x, y) => { keep(); last = null; line(x, y); }, drag: line, up: () => { last = null; },
    key: (x, y) => { keep(); const [cx, cy] = cell(x, y); dab(cx, cy); root.S88Kit.announce((v.paintTool === 'erase' ? 'cleared' : colour()) + ', column ' + (cx + 1) + ', row ' + (cy + 1)); } });
  const back = K.button(msg('studio-labs-undo'), () => { const was = v.paintPast.pop(); if (was) v.paintGrid = was; back.disabled = !v.paintPast.length; cvs.dirty = true; }, { icon: 'undo', name: 'Undo the last stroke' }); back.disabled = !v.paintPast.length;
  const all = c => { keep(); v.paintGrid = v.paintGrid.map(() => c); cvs.dirty = true; };
  const sheet = () => { const s = Object.assign(document.createElement('canvas'), { width: W * 16, height: H * 16 }); draw(s.getContext('2d'), s.width, s.height); return s.toDataURL('image/png'); };
  const draw = (g, w, h) => { g.fillStyle = '#0E141A'; g.fillRect(0, 0, w, h); v.paintGrid.forEach((c, i) => { if (!c) return; const x = i % W, y = Math.floor(i / W); g.fillStyle = c; g.fillRect(Math.floor(x * w / W), Math.floor(y * h / H), Math.ceil(w / W) + 1, Math.ceil(h / H) + 1); }); };
  const lean = () => { cvs.style.transform = v.dveRx || v.dveRy || v.dveRz ? `perspective(900px) rotateX(${v.dveRx}deg) rotateY(${v.dveRy}deg) rotateZ(${v.dveRz}deg) scale(0.86)` : ''; };
  const swatches = K.h('div.vl-swatches.k-rove', { role: 'radiogroup', 'aria-label': msg('studio-labs-colour') });
  const chosen = () => swatches.querySelectorAll('button').forEach(b => { const is = b.dataset.v === v.paintCol; b.classList.toggle('active', is); b.setAttribute('aria-checked', String(is)); b.tabIndex = is ? 0 : -1; });
  for (const [n, c] of PAINT_COLORS) swatches.append(K.h('button.vl-sw', { role: 'radio', 'aria-label': n, title: n, 'data-v': c, style: { '--c': c }, onclick: () => { v.paintCol = c; chosen(); } }));
  chosen(); lean();
  let tilt = null; const tiltKnobs = () => knobs(v, [['dveRx', 'TILT', -45, 45, 0], ['dveRy', 'TURN', -45, 45, 0], ['dveRz', 'ROLL', -45, 45, 0]], '°', lean);
  tilt = tiltKnobs();
  page(container, K.bar(tabs), K.h('div.lab-cols', null, K.h('div.vl-sheet', null, cvs), K.h('div.lab-side', null,
    K.bar(K.button(msg('studio-labs-add-to-video'), () => host && host.sendImageToVideo && host.sendImageToVideo(sheet(), 'PAINT FRAME', { rx: v.dveRx, ry: v.dveRy, rz: v.dveRz }), { main: true, icon: 'pVid', title: msg('studio-labs-puts-the-painting-on-the-video') })),
    K.group(msg('studio-labs-brush'), K.seg('Brush', [['draw', 'DRAW', 'pencil'], ['mirror', 'MIRROR', 'flip', 'Paints both halves at once'], ['erase', 'ERASE', 'eraser']], v.paintTool, id => { v.paintTool = id; })),
    K.group(msg('studio-labs-colour'), swatches),
    K.group(msg('studio-labs-whole-picture'), back, K.button(msg('studio-labs-fill'), () => all(v.paintCol), { icon: 'fill' }), K.button(msg('studio-labs-clear'), () => all(''), { icon: 'trash' })),
    K.more('TILT', [tilt, K.button(msg('studio-labs-straighten'), () => { v.dveRx = v.dveRy = v.dveRz = 0; lean(); const next = tiltKnobs(); tilt.replaceWith(next); tilt = next; })], { open: v.tiltOpen, toggle: x => { v.tiltOpen = x; } }))));
  run('visuals', cvs, () => false, () => {}, () => {
    const f = K.fit(cvs); if (!f) return; const { g, w, h } = f; draw(g, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.1)'; g.lineWidth = 1; g.beginPath(); for (let x = 1; x < W; ++x) { g.moveTo(Math.round(x * w / W) + 0.5, 0); g.lineTo(Math.round(x * w / W) + 0.5, h); } for (let y = 1; y < H; ++y) { g.moveTo(0, Math.round(y * h / H) + 0.5); g.lineTo(w, Math.round(y * h / H) + 0.5); } g.stroke();
    if (cvs.at) { const [x, y] = cell(cvs.at.x, cvs.at.y); K.cross(g, (x + 0.5) * w / W, (y + 0.5) * h / H, w / W / 2 + 1); }
  });
}

const scripts = new Map(); // (a picture script's icon and colours, read from its text once)
function readScript(p) {
  const path = p.path || 'spl/pictures/' + p.id + '.spl';
  if (!scripts.has(path)) scripts.set(path, fetch(path).then(r => (r.ok ? r.text() : '')).catch(() => '').then(text => {
    const S = root.S88SysPreviews, read = S && S.parsePictureSpl && text ? S.parsePictureSpl(text) : { palette: [] };
    return { icon: (/^#\s*@icon\s+(.+)$/m.exec(text) || [])[1] || 'pVid', colours: read.palette.map(c => c.hex) };
  }));
  return scripts.get(path);
}
function scriptLab(container, host, tabs) {
  const K = LK(), v = runtime.vis, pics = (host && host.getPictures ? host.getPictures() : []) || [], list = K.h('div.vl-pics'), none = K.h('p.lab-say', { role: 'status' });
  const look = new root.IntersectionObserver(seen => seen.forEach(e => { if (!e.isIntersecting) return; look.unobserve(e.target); const card = e.target; readScript(card._pic).then(s => { root.S88Icons.draw(card.querySelector('.k-ico'), s.icon, 26); card.querySelector('.vl-strip').append(...s.colours.map(c => K.h('i', { style: { background: c } }))); }); }));
  const cards = pics.map(p => { const name = p.name || p.id, card = K.h('div.vl-pic', null,
    K.h('button.vl-watch', { title: p.about, 'aria-label': msg('studio-labs-watch', { name }), onclick: () => host.addPictureScene && host.addPictureScene(p.id, name) }, K.icon('pVid', 26), K.h('span', null, name, K.h('span.vl-strip', { 'aria-hidden': 'true' }))),
    K.h('button.vl-code', { title: msg('studio-labs-open-its-script'), 'aria-label': msg('studio-labs-open-the-script-of', { name }), onclick: () => host.openInIde && host.openInIde(p.path || 'spl/pictures/' + p.id + '.spl', name, 'pictures') }, K.icon('newdoc', 16)));
    card._pic = p; look.observe(card); return card; });
  const filter = () => { const q = v.picFilter.trim().toLowerCase(); let n = 0; for (const c of cards) { c.hidden = !!q && !((c._pic.name || '') + ' ' + c._pic.id + ' ' + (c._pic.about || '')).toLowerCase().includes(q); if (!c.hidden) ++n; } none.textContent = !pics.length ? msg('studio-labs-reading-the-list-of-pictures') : n ? '' : msg('studio-labs-no-picture-has-that-in-its'); };
  list.append(...cards);
  page(container, K.bar(tabs, K.h('input.vl-find', { type: 'search', value: v.picFilter, placeholder: msg('studio-labs-find-a-picture'), 'aria-label': msg('studio-labs-find-a-picture'), oninput: e => { v.picFilter = e.target.value; filter(); } })), none, list);
  filter();
  if (!pics.length) { let tries = 0; const wait = () => { if (!list.isConnected || ++tries > 20) return; if ((host.getPictures ? host.getPictures() : []).length) mountVisualLab(container, host); else runtime.timers.push(setTimeout(wait, 500)); }; runtime.timers.push(setTimeout(wait, 300)); }
}

// ============================================================================
// 4. SOLAR SYSTEM: four rings of different lengths, each a ball that plays the notes it passes
// ============================================================================
const SOLAR_CHORDS = [{ label: 'I', name: 'C', semis: [0, 4, 7] }, { label: 'vi', name: 'Am', semis: [9, 12, 16] }, { label: 'IV', name: 'F', semis: [5, 9, 12] }, { label: 'V', name: 'G', semis: [7, 11, 14] }];
const melodic = host => (host && host.melodicTrack ? host.melodicTrack() : 0);

function mountSolar(container, host) {
  const K = LK(), s = runtime.solar, ch = () => SOLAR_CHORDS[s.chordIdx % 4];
  const say = () => { cvs.setAttribute('aria-label', msg('studio-labs-rings', { chord: ch().name, rings: root.S88L10n.list(s.planets.map(p => (p.muted ? msg('studio-labs-ring-off', { name: p.name.toLowerCase() }) : msg('studio-labs-ring', { name: p.name.toLowerCase(), hits: p.hits, steps: p.steps }))), { type: 'unit' }) })); cvs.dirty = true; };
  const chord = (i, tell) => { s.chordIdx = i % 4; chords.set(s.chordIdx); say(); if (host && host.playNote) ch().semis.forEach(sm => host.playNote(melodic(host), 60 + sm, 380, 90)); if (tell) root.S88Kit.announce('Chord ' + ch().name); };
  const chords = K.seg('Chord', SOLAR_CHORDS.map((c, i) => [i, c.name, '', c.label]), s.chordIdx % 4, i => chord(i));
  const cvs = K.stage({ name: '', cursor: false, press: (x, y) => { const w = cvs.clientWidth, h = cvs.clientHeight; if (Math.hypot((x - 0.5) * w, (y - 0.5) * h) < 34) chord(s.chordIdx + 1, true); }, key: () => chord(s.chordIdx + 1, true) });
  const play = K.button('', () => { s.playing = !s.playing; lit(); }, { main: true }), lit = () => play.set(s.playing ? 'STOP RINGS' : 'PLAY RINGS', s.playing ? 'stop' : 'play', s.playing);
  const rows = s.planets.map(p => {
    const name = p.name.toLowerCase(), on = K.h('button.p-btn', { title: msg('studio-labs-silences-it-or-lets-it-play'), 'aria-pressed': String(!p.muted), onclick: () => { p.muted = !p.muted; on.setAttribute('aria-pressed', String(!p.muted)); say(); } }, K.h('span.lab-dot', { style: { '--c': p.col } }), p.name);
    const hits = K.stepper(name + ' notes', p.hits, 1, p.steps, n => { p.hits = n; say(); }), steps = K.stepper(name + ' steps', p.steps, 4, 16, n => { p.steps = n; p.hits = Math.min(p.hits, n); hits.set(p.hits, n); say(); });
    return { el: K.h('div.lab-sol-row', null, on, K.group(msg('studio-labs-notes'), hits), K.group(msg('studio-labs-in-steps'), steps)), set: () => { steps.set(p.steps); hits.set(p.hits, p.steps); } };
  });
  lit(); say();
  page(container, K.bar(play,
    K.button(msg('studio-labs-shuffle'), () => { s.planets.forEach(p => { p.steps = 4 + Math.floor(Math.random() * 13); p.hits = 1 + Math.floor(Math.random() * Math.min(8, p.steps)); }); rows.forEach(r => r.set()); say(); }, { icon: 'random', title: msg('studio-labs-every-ring-another-count') }),
    K.button(msg('studio-labs-keep-in-song'), () => {
      const notes = s.planets.filter(p => !p.isDrum && !p.muted).flatMap(p => euclidSteps(p.hits, p.steps, 0).map(st => ({ s: Math.round((st / p.steps) * 16) % 16, n: 60 + p.noteOff + ch().semis[st % 3], l: 2, v: 98 })));
      if (host && host.commitNotes) host.commitNotes('SOLAR ' + ch().label, notes.filter((n, i) => notes.findIndex(m => m.s === n.s && m.n === n.n) === i), 16);
    }, { icon: 'down', title: msg('studio-labs-adds-the-bass-keys-and-lead') })),
    K.h('div.lab-cols', null, cvs, K.h('div.lab-side', null, K.group(msg('studio-labs-chord'), chords), K.h('div.lab-sol-rows', null, ...rows.map(r => r.el)))));
  run('solar', cvs, () => s.playing, dt => {
    s.angle += dt * 1.5;
    s.planets.forEach(p => {
      const now = Math.floor(((s.angle * (16 / Math.max(4, p.steps))) % (Math.PI * 2)) / (Math.PI * 2) * p.steps);
      if (now !== p.lastStep && !p.muted && euclidSteps(p.hits, p.steps, 0).includes(now)) { p.hit = performance.now(); if (p.isDrum && host && host.playDrum) host.playDrum(p.pad, 108); else if (host && host.playNote) host.playNote(melodic(host), 60 + p.noteOff + ch().semis[now % 3], 220, 92); }
      p.lastStep = now;
    });
  }, () => {
    const f = K.fit(cvs); if (!f) return; const { g, w, h } = f, c = K.ink(), cx = w / 2, cy = h / 2, most = Math.min(w, h) / 2 - 22; g.fillStyle = c.bg; g.fillRect(0, 0, w, h);
    s.planets.forEach((p, i) => { // (the ball goes round its ring and sounds at each square)
      const rad = 46 + (most - 46) * (i + 1) / 4, turn = 2 * Math.PI / p.steps, eu = euclidSteps(p.hits, p.steps, 0), at = s.angle * (16 / Math.max(4, p.steps)), y = a => [cx + Math.sin(a) * rad, cy - Math.cos(a) * rad];
      g.strokeStyle = c.line; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.stroke();
      for (let k = 0; k < p.steps; ++k) { const on = eu.includes(k), [px, py] = y(k * turn), r = on ? 6 : 2; g.fillStyle = on && !p.muted ? p.col : c.mut; g.globalAlpha = p.muted ? 0.35 : 1; g.fillRect(px - r, py - r, 2 * r, 2 * r); if (on) { g.strokeStyle = c.ink; g.lineWidth = 1; g.strokeRect(px - r, py - r, 2 * r, 2 * r); } }
      const [bx, by] = y(at), ring = performance.now() - (p.hit || 0) < 160; g.fillStyle = p.col; g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, ring ? 14 : 10, 0, Math.PI * 2); g.fill(); g.stroke(); g.globalAlpha = 1;
    });
    g.fillStyle = '#FFB800'; g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 30, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#111'; g.font = '700 17px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch().name, cx, cy + 1);
    if (cvs.matches(':focus-visible')) { g.strokeStyle = c.ink; g.beginPath(); g.arc(cx, cy, 35, 0, Math.PI * 2); g.stroke(); }
  });
}

// ============================================================================
// 6. GRAVITY: balls that sound where they bounce, and pendulums that sound as they pass the middle
// ============================================================================
const BALL_COLS = ['#FFB800', '#F97316', '#2DD4BF', '#EC4899', '#38BDF8', '#84CC16', '#A78BFA'];
const degree = d => 60 + MAJOR_SCALE[((d % 7) + 7) % 7];
/** a ball moved on by one sixtieth of a second; true when it met a side */
function fall(b, n = 1) {
  b.vy += 0.008 * n; b.x += b.vx * 0.016 * n; b.y += b.vy * 0.016 * n; let hit = false;
  if (b.x < 0.03 || b.x > 0.97) { b.vx *= -1; b.x = clamp(b.x, 0.03, 0.97); hit = true; }
  if (b.y < 0.05 || b.y > 0.93) { b.vy *= -0.98; b.y = clamp(b.y, 0.05, 0.93); hit = true; }
  return hit;
}
function mountGravity(container, host) {
  const K = LK(), g = runtime.gravity, arena = g.sub === 'arena', MOST = 12, name = d => K.noteName(degree(d)).replace(/\d/, '');
  const tabs = K.seg('Kind', [['arena', 'BALLS'], ['pendulum', 'PENDULUMS']], g.sub, id => { g.sub = id; mountGravity(container, host); container.querySelector('.lab-bar [aria-checked=true]').focus({ preventScroll: true }); });
  const say = () => { cvs.setAttribute('aria-label', arena ? msg('studio-labs-balls-playing', { count: g.balls.length, notes: root.S88L10n.list(g.balls.map(b => name(b.deg)), { type: 'unit' }) }) : msg('studio-labs-pendulums', { list: root.S88L10n.list(g.pendulums.map(p => (p.off ? msg('studio-labs-pendulum-off', { count: p.period, note: name(p.deg) }) : msg('studio-labs-pendulum', { count: p.period, note: name(p.deg) }))), { type: 'unit' }) })); if (arena) { count.textContent = msg('studio-labs-balls-of', { count: g.balls.length, most: MOST }); add.disabled = g.balls.length >= MOST; } cvs.dirty = true; };
  const drop = (x, y, tell) => { if (g.balls.length >= MOST) return; g.balls.push({ x, y, vx: (Math.random() - 0.5) * 0.7, vy: -0.35 - Math.random() * 0.3, deg: g.deg }); say(); if (tell) root.S88Kit.announce('Ball ' + name(g.deg) + ', ' + g.balls.length + ' of ' + MOST); };
  const cvs = K.stage({ name: '', cursor: arena, press: arena ? (x, y) => drop(x, y) : null, key: arena ? (x, y) => drop(x, y, true) : null }), count = K.h('span.lab-say'), add = K.button(msg('studio-labs-add-ball'), () => drop(0.2 + Math.random() * 0.6, 0.25), { icon: 'plus' });
  const what = arena ? 'BALLS' : 'PENDULUMS', play = K.button('', () => { g.playing = !g.playing; lit(); }, { main: true }), lit = () => play.set((g.playing ? 'STOP ' : 'PLAY ') + what, g.playing ? 'stop' : 'play', g.playing);
  const reset = K.button(msg('studio-labs-start-over'), () => { if (arena) g.balls = START_BALLS(); g.t = 0; say(); }, { icon: 'left' });
  lit(); say();
  page(container, K.bar(play, reset, K.h('span.lab-gap'), tabs), cvs,
    arena ? K.h('div.lab-bar.low', null, K.group(msg('studio-labs-next-ball'), K.seg('Next ball', MAJOR_SCALE.map((_, d) => [d, name(d)]), g.deg, d => { g.deg = d; })), add, count)
      : K.group(msg('studio-labs-which-swing'), ...g.pendulums.map(p => { const b = K.h('button.p-btn', { 'aria-pressed': String(!p.off), title: msg('studio-labs-beats-there-and-back', { count: p.period }), onclick: () => { p.off = !p.off; b.setAttribute('aria-pressed', String(!p.off)); say(); } }, K.h('span.lab-dot', { style: { '--c': p.col } }), msg('studio-labs-beats-and-note', { count: p.period, note: name(p.deg) })); return b; })));
  run('gravity', cvs, () => g.playing, dt => {
    const note = (d, ms, vel) => host && host.playNote && host.playNote(melodic(host), degree(d), ms, vel);
    if (arena) g.balls.forEach(b => { if (fall(b, dt * 60)) { b.hit = performance.now(); note(b.deg, 180, 82); } });
    else { g.t += dt * 1.5; g.pendulums.forEach(p => { const side = Math.sin(g.t * 6 / p.period) >= 0 ? 1 : -1; if (side !== p.lastSide && p.lastSide && !p.off) { p.hit = performance.now(); note(p.deg, 260, 86); } p.lastSide = side; }); }
  }, () => {
    const f = K.fit(cvs); if (!f) return; const { g: G, w, h } = f, c = K.ink(), lately = x => performance.now() - (x.hit || 0) < 160; G.fillStyle = c.bg; G.fillRect(0, 0, w, h); G.textAlign = 'center'; G.textBaseline = 'middle'; G.font = '700 12px ' + MONO;
    const disc = (x, y, r, col, text, x2) => { G.fillStyle = col; G.strokeStyle = c.ink; G.lineWidth = lately(x2) ? 4 : 1.5; G.beginPath(); G.arc(x, y, r, 0, Math.PI * 2); G.fill(); G.stroke(); G.fillStyle = '#111'; G.fillText(text, x, y + 1); };
    if (arena) {
      g.balls.forEach(b => { // where it is going: the next second and a half, and where it will sound
        const q = { x: b.x, y: b.y, vx: b.vx, vy: b.vy }; G.fillStyle = BALL_COLS[b.deg % 7]; G.strokeStyle = c.ink; G.lineWidth = 1;
        for (let i = 1; i <= 100; ++i) { const hit = fall(q); if (hit) G.strokeRect(q.x * w - 5, q.y * h - 5, 10, 10); if (i % 5 === 0) G.fillRect(q.x * w - 1.5, q.y * h - 1.5, 3, 3); }
      });
      g.balls.forEach(b => disc(b.x * w, b.y * h, 15, BALL_COLS[b.deg % 7], name(b.deg), b));
      if (cvs.at) K.cross(G, cvs.at.x * w, cvs.at.y * h, 17);
    } else {
      const top = 22; G.strokeStyle = c.ink; G.lineWidth = 2; G.beginPath(); G.moveTo(0, top); G.lineTo(w, top); G.stroke();
      g.pendulums.forEach((p, i) => {
        const x = ((i + 0.5) / g.pendulums.length) * w, arm = (h - top - 34) * (0.55 + i * 0.11), reach = Math.min(0.55, Math.asin(Math.min(1, (w / g.pendulums.length / 2 - 19) / arm))), a = reach * Math.sin(g.t * 6 / p.period + (g.t ? 0 : 0.9)), bx = x + Math.sin(a) * arm, by = top + Math.cos(a) * arm;
        G.globalAlpha = p.off ? 0.35 : 1; G.strokeStyle = c.line; G.lineWidth = 1; G.setLineDash([3, 4]); G.beginPath(); G.moveTo(x, top); G.lineTo(x, top + arm); G.stroke(); G.setLineDash([]); G.beginPath(); G.arc(x, top, arm, Math.PI / 2 - reach, Math.PI / 2 + reach); G.stroke();
        G.strokeStyle = c.mut; G.lineWidth = 2; G.beginPath(); G.moveTo(x, top); G.lineTo(bx, by); G.stroke(); disc(bx, by, 17, p.col, name(p.deg), p); G.globalAlpha = 1;
      });
    }
  });
}

// ============================================================================
// 7. SOUND GARDEN & POCKET PLAY
// ============================================================================
// the weather: how many fireflies, how fast they go, how long a note rings and how far up it sounds
const WEATHER = { DAWN: { flies: 2, speed: 1, ring: 340, up: 0, sky: '#FCE9C6', ground: '#D9E3B4' }, RAIN: { flies: 4, speed: 2, ring: 160, up: 0, sky: '#D3DEE9', ground: '#B7CBBE' }, DUSK: { flies: 2, speed: 0.55, ring: 900, up: -12, sky: '#DCCFEA', ground: '#B9B4CF' }, BLOOM: { flies: 5, speed: 1.2, ring: 340, up: 12, sky: '#D7F0F2', ground: '#BFE0A8' } };
const gardenNote = it => (it.kind === 'stone' ? 60 : 48) + MAJOR_SCALE[clamp(Math.floor((1 - it.y) * 7), 0, 6)];
function gardenGround(g, w, h, kind) {
  const W = WEATHER[kind]; g.fillStyle = W.sky; g.fillRect(0, 0, w, h); g.fillStyle = W.ground; g.fillRect(0, h * 0.86, w, h);
  if (kind === 'RAIN') { g.strokeStyle = '#7F9BB5'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < w * h / 1500 + 8; ++i) { const x = (i * 97.3) % w, y = (i * 61.7) % (h * 0.84), n = Math.min(10, h / 6); g.moveTo(x, y); g.lineTo(x - n * 0.3, y + n); } g.stroke(); }
  else if (kind === 'BLOOM') { const n = Math.round(w / 24); for (let i = 0; i < n; ++i) { const x = (i + 0.5) * w / n, y = h * (0.9 + 0.05 * (i % 2)), r = Math.min(4, h / 16); g.fillStyle = ['#EC4899', '#FFB800', '#FFFFFF'][i % 3]; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
  else { const r = Math.min(26, h * 0.2); g.fillStyle = kind === 'DAWN' ? '#F5B342' : '#F4F1EA'; g.beginPath(); g.arc(w * 0.84, h * (kind === 'DAWN' ? 0.86 : 0.24), r, kind === 'DAWN' ? Math.PI : 0, 2 * Math.PI); g.fill(); }
}
function plant(g, x, y, r, kind, text, lit) {
  g.fillStyle = kind === 'stone' ? '#8FB4FF' : '#5FCB92'; g.strokeStyle = '#111'; g.lineWidth = lit ? 4 : 1.5; g.beginPath();
  if (kind === 'stone') { [[-1, 0.55], [-0.75, -0.5], [0.1, -0.85], [0.9, -0.3], [1, 0.6]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r)); g.closePath(); }
  else { g.moveTo(x, y + r * 1.6); g.lineTo(x, y + r * 0.7); g.rect(x - r * 0.9, y - r, r * 1.8, r * 1.7); }
  g.fill(); g.stroke(); if (text) { g.fillStyle = '#111'; g.font = '700 11px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1); }
}
const GARDEN_TABS = [['garden', 'GARDEN', 'vidFlower'], ['pocket', 'HARP', 'mg:STRUM']];

function mountGarden(container, host) {
  const K = LK(), gd = runtime.garden;
  const tabs = K.seg('Kind', GARDEN_TABS, gd.sub, id => { gd.sub = id; gd.playing = false; clearRafAndTimers(); mountGarden(container, host); container.querySelector('.lab-bar [aria-checked=true]').focus({ preventScroll: true }); });
  if (gd.sub === 'pocket') { harp(container, host, tabs); return; }
  const MOST = 24, W = () => WEATHER[gd.weather], sound = it => { it.lastHit = Date.now(); if (host && host.playNote) host.playNote(melodic(host), gardenNote(it) + W().up, W().ring, 82); };
  const near = (x, y) => gd.items.findIndex(it => Math.hypot((it.x - x) * cvs.clientWidth, (it.y - y) * cvs.clientHeight) < 20);
  const say = () => { cvs.setAttribute('aria-label', (gd.items.length ? msg('studio-labs-garden', { weather: gd.weather.toLowerCase(), plants: root.S88L10n.list(gd.items.map(it => msg('studio-labs-garden-plant', { kind: it.kind, note: K.noteName(gardenNote(it)) })), { type: 'unit' }) }) : msg('studio-labs-garden-empty', { weather: gd.weather.toLowerCase() }))); clear.disabled = !gd.items.length; cvs.dirty = true; };
  const act = (x, y, tell) => {
    const i = near(x, y); let what = '';
    if (gd.tool === 'dig') { if (i >= 0) { what = 'Dug up ' + K.noteName(gardenNote(gd.items[i])); gd.items.splice(i, 1); } }
    else if (i >= 0) sound(gd.items[i]);
    else if (gd.items.length < MOST) { const it = { x, y: clamp(y, 0.06, 0.94), kind: gd.tool, lastHit: 0 }; gd.items.push(it); sound(it); what = it.kind + ' ' + K.noteName(gardenNote(it)); }
    say(); if (tell && what) root.S88Kit.announce(what);
  };
  const cvs = K.stage({ name: '', grid: [24, 14], press: (x, y) => act(x, y), key: (x, y) => act(x, y, true) });
  const play = K.button('', () => { gd.playing = !gd.playing; lit(); }, { main: true }), lit = () => play.set(gd.playing ? 'STOP GARDEN' : 'PLAY GARDEN', gd.playing ? 'stop' : 'play', gd.playing);
  const clear = K.button(msg('studio-labs-clear'), () => { gd.items = []; say(); }, { icon: 'trash' });
  const weather = K.picker('Weather', Object.keys(WEATHER).map(k => ({ id: k, name: k, paint: (g, w, h) => { gardenGround(g, w, h, k); for (let i = 0; i < WEATHER[k].flies; ++i) { g.fillStyle = '#FFB800'; g.strokeStyle = '#111'; g.lineWidth = 1; g.beginPath(); g.arc(w * (0.12 + i * 0.15), h * (0.35 + 0.22 * (i % 2)), 3.5, 0, 7); g.fill(); g.stroke(); } } })), gd.weather, k => { gd.weather = k; say(); });
  lit(); say(); const sky = K.group(msg('studio-labs-weather'), weather); sky.classList.add('full');
  page(container, K.bar(play, K.h('span.lab-gap'), tabs), cvs,
    K.h('div.lab-cols', null, sky, K.group(msg('studio-labs-tool'), K.seg('Tool', [['stone', 'STONE', '', 'Plants a high note'], ['reed', 'REED', '', 'Plants a low note'], ['dig', 'DIG UP', '', 'Takes one out']], gd.tool, t => { gd.tool = t; }), clear)));
  run('garden', cvs, () => gd.playing, dt => {
    gd.flies.slice(0, W().flies).forEach(f => {
      f.x += f.vx * 0.9 * dt * W().speed; f.y += f.vy * 0.9 * dt * W().speed; if (f.x < 0.03 || f.x > 0.97) { f.vx *= -1; f.x = clamp(f.x, 0.03, 0.97); } if (f.y < 0.05 || f.y > 0.95) { f.vy *= -1; f.y = clamp(f.y, 0.05, 0.95); }
      gd.items.forEach(it => { if (Math.hypot(f.x - it.x, f.y - it.y) < 0.045 && Date.now() - it.lastHit > 350) sound(it); });
    });
  }, () => {
    const f = K.fit(cvs); if (!f) return; const { g, w, h } = f; gardenGround(g, w, h, gd.weather);
    gd.items.forEach(it => plant(g, it.x * w, it.y * h, 16, it.kind, K.noteName(gardenNote(it) + W().up), Date.now() - it.lastHit < 220));
    gd.flies.slice(0, W().flies).forEach(q => { // each firefly, and the way it is going
      g.strokeStyle = '#111'; g.lineWidth = 1; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(q.x * w, q.y * h); g.lineTo((q.x + q.vx * 0.7) * w, (q.y + q.vy * 0.7) * h); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#FFB800'; g.lineWidth = 1.5; g.beginPath(); g.arc(q.x * w, q.y * h, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    });
    if (cvs.at) K.cross(g, cvs.at.x * w, cvs.at.y * h, 18);
    if (!gd.playing && gd.items.some(it => Date.now() - it.lastHit < 400)) cvs.dirty = true; // (a plant touched lights and goes out)
  });
}
const POCKET_CHORDS = [['C', 'I', [60, 64, 67], '#FFB800'], ['G', 'V', [67, 71, 74], '#38BDF8'], ['Am', 'vi', [57, 60, 64], '#A78BFA'], ['F', 'IV', [65, 69, 72], '#2DD4BF']];
function harp(container, host, tabs) {
  const K = LK(), flash = b => { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 180); };
  // pressed: the note at once; the keyboard's press comes as a click with no pointer before it
  const pressed = (b, act) => { b.addEventListener('pointerdown', e => { if (!e.button) act(); }); b.addEventListener('click', e => { if (!e.detail) act(); }); };
  const strings = K.h('div.lab-harp.k-rove', { role: 'toolbar', 'aria-label': msg('studio-labs-harp-strings') }); let over = null;
  for (let i = 0; i < 8; ++i) {
    const n = 60 + MAJOR_SCALE[i % 7] + (i >= 7 ? 12 : 0), b = K.h('button.lab-harp-str', { 'aria-label': msg('studio-labs-string', { note: K.noteName(n) }), style: { '--l': (82 - i * 6) + '%', '--w': (4 - i * 0.35).toFixed(1) + 'px' } }, K.h('span', null, K.noteName(n)));
    b._pluck = () => { flash(b); if (host && host.playNote) host.playNote(melodic(host), n, 420, 96); }; b.addEventListener('click', e => { if (!e.detail) b._pluck(); }); strings.append(b);
  }
  const under = e => { const el = document.elementFromPoint(e.clientX, e.clientY), b = el && el.closest('.lab-harp-str'); if (b !== over) { over = b; if (b && b._pluck) b._pluck(); } };
  strings.addEventListener('pointerdown', e => { if (e.button) return; strings.setPointerCapture(e.pointerId); over = null; under(e); });
  strings.addEventListener('pointermove', e => { if (strings.hasPointerCapture(e.pointerId)) under(e); });
  const chords = K.h('div.lab-chords.k-rove', { role: 'toolbar', 'aria-label': msg('studio-labs-chords') }, POCKET_CHORDS.map(([name, , notes, col]) => { const b = K.h('button.lab-chord', { style: { '--c': col } }, name, K.h('small', null, notes.map(n => K.noteName(n).replace(/\d/, '')).join(' '))); pressed(b, () => { flash(b); notes.forEach(n => host && host.playNote && host.playNote(melodic(host), n, 520, 92)); }); return b; }));
  page(container, K.bar(K.h('span.lab-say', null, msg('studio-labs-drag-across-the-strings-to-strum')), K.h('span.lab-gap'), tabs), strings, chords);
}

// ============================================================================
// 8. HARMONIC SUBWAY: chords as stations, a route of up to eight
// ============================================================================
const chordOf = st => { const minor = /M7|m|iv/i.test(st.q) && !/MAJ7/.test(st.q), base = 60 + (st.semi != null ? st.semi : MAJOR_SCALE[st.deg % 7]); return { notes: [0, minor ? 3 : 4, 7].map(i => base + i), name: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][base % 12] + (minor ? 'm' : '') }; };
function mountSubway(container, host) {
  const K = LK(), sw = runtime.subway, NS = 'http://www.w3.org/2000/svg', MOST = 8, station = id => SUBWAY_STATIONS[id], label = id => chordOf(station(id)).name;
  const make = (tag, attrs, ...kids) => { const el = document.createElementNS(NS, tag); for (const [k, x] of Object.entries(attrs)) el.setAttribute(k, x); el.append(...kids); return el; };
  const sound = id => { if (host && host.playNote) chordOf(station(id)).notes.forEach(n => host.playNote(melodic(host), n, 520, 88)); };
  let narrow = null, map = null, riding = -1;
  const path = K.h('ol.lab-route', { 'aria-label': msg('studio-labs-route') }), play = K.button('', ride, { main: true });
  const lit = () => play.set(riding < 0 ? 'PLAY ROUTE' : 'STOP ROUTE', riding < 0 ? 'play' : 'stop', riding >= 0);
  const draw = () => {
    lit(); play.disabled = back.disabled = clear.disabled = keep.disabled = !sw.route.length;
    path.replaceChildren(...sw.route.map((id, i) => K.h('li' + (i === riding ? '.now' : ''), null, label(id))));
    if (!sw.route.length) path.append(K.h('span.lab-say', null, msg('studio-labs-press-a-station-to-begin-a')));
    const col = (SUBWAY_LINES.find(l => l.id === sw.line) || { col: '#FFB800' }).col; map.style.setProperty('--sel', col); map.style.setProperty('--sel-ink', col === '#1D5BFF' ? '#fff' : '#111');
    map.querySelectorAll('.lab-sub-node').forEach(n => { const id = Number(n.dataset.subId); n.classList.toggle('on', sw.route.includes(id)); n.classList.toggle('now', riding >= 0 && sw.route[riding] === id); });
    map.querySelectorAll('polyline').forEach(p => { const on = p.dataset.line === sw.line; p.setAttribute('stroke-width', on ? 9 : 4); p.setAttribute('opacity', on ? 1 : 0.45); });
  };
  function halt() { for (const t of runtime.timers) clearTimeout(t); runtime.timers = []; riding = -1; }
  function ride() { if (riding >= 0) { halt(); draw(); return; } const go = i => { if (!path.isConnected) return; if (i >= sw.route.length) { halt(); draw(); return; } riding = i; sound(sw.route[i]); draw(); runtime.timers = [setTimeout(() => go(i + 1), 560)]; }; go(0); }
  const visit = id => { halt(); sw.route.push(id); if (sw.route.length > MOST) sw.route.shift(); sw.line = ''; lines.set(''); sound(id); draw(); root.S88Kit.announce('Route ' + sw.route.map(label).join(', ')); };
  const back = K.button(msg('studio-labs-back-one'), () => { halt(); sw.route.pop(); draw(); }, { icon: 'left' }), clear = K.button(msg('studio-labs-clear'), () => { halt(); sw.route = []; sw.line = ''; lines.set(''); draw(); }, { icon: 'trash' });
  const keep = K.button(msg('studio-labs-keep-in-song'), () => { const n = sw.route.length, l = Math.min(16, Math.floor(64 / n / 4) * 4); if (n && host && host.commitNotes) host.commitNotes('ROUTE', sw.route.flatMap((id, i) => chordOf(station(id)).notes.map(p => ({ s: i * l, n: p, l, v: 92 }))), n * l); }, { icon: 'down', title: msg('studio-labs-adds-the-route-to-the-song') });
  const lines = K.picker('Line', SUBWAY_LINES.map(l => ({ id: l.id, name: l.label, tip: l.stops.map(label).join(', '), paint: (g, w, h) => { const c = K.ink(); g.fillStyle = l.col; g.fillRect(8, h / 2 - 3, w - 16, 6); g.font = '700 10px ' + MONO; g.textAlign = 'center'; l.stops.forEach((id, i) => { const x = 20 + i * (w - 40) / 3; g.fillStyle = c.surf; g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(x, h / 2, 5, 0, 7); g.fill(); g.stroke(); g.fillStyle = c.ink; g.fillText(label(id), x, h / 2 - 11); }); } })), sw.line, id => { halt(); sw.line = id; sw.route = SUBWAY_LINES.find(l => l.id === id).stops.slice(); draw(); });
  const build = () => { // (a phone's map stands on end, its names big enough to read)
    const W = narrow ? 400 : 860, H = narrow ? 560 : 380, xy = s => (narrow ? [(s.y - 0.2) / 0.6 * 0.72 * W + 0.14 * W, (s.x - 0.16) / 0.66 * 0.8 * H + 0.09 * H] : [s.x * W, s.y * H - 6]);
    const next = make('svg', { viewBox: `0 0 ${W} ${H}`, class: 'lab-sub-map', role: 'group', 'aria-label': msg('studio-labs-stations') });
    for (const l of SUBWAY_LINES) next.append(make('polyline', { points: l.stops.map(id => xy(station(id)).join()).join(' '), fill: 'none', stroke: l.col, 'stroke-linejoin': 'round', 'data-line': l.id }));
    for (const s of SUBWAY_STATIONS) {
      const [x, y] = xy(s), t = (dy, size, cls, text) => { const e = make('text', { x, y: y + dy, 'font-size': size, class: cls }); e.textContent = text; return e; }, name = s.name[0] + s.name.slice(1).toLowerCase();
      const n = make('g', { class: 'lab-sub-node', 'data-sub-id': s.id, tabindex: 0, role: 'button', 'aria-label': label(s.id) + ', ' + name }, make('circle', { class: 'halo', cx: x, cy: y, r: 27 }), make('circle', { class: 'stop', cx: x, cy: y, r: 21 }), t(5, 14, 'deg', label(s.id)), t(39, 12, '', name));
      n.addEventListener('click', () => visit(s.id)); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); visit(s.id); } }); next.append(n);
    }
    if (map) map.replaceWith(next); map = next; draw();
  };
  const stop = K.group(msg('studio-labs-line'), lines); stop.classList.add('full');
  const size = () => { const n = container.clientWidth < 560; if (n !== narrow) { narrow = n; build(); } }; size();
  page(container, K.bar(play, keep, back, clear), stop, path, map);
  const watch = new root.ResizeObserver(() => { if (!path.isConnected) watch.disconnect(); else size(); }); watch.observe(container);
}

// ============================================================================
// 9. THE BANDSTAND: left and right is a track's pan, front and back its level
// ============================================================================
const PLAYER_COLS = ['#ff6633', '#ffbb22', '#99dd44', '#33ccbb', '#55aaff', '#8877ff', '#cc66ee', '#ff77bb']; // (the tracks' own)
const panName = p => (p ? (p < 0 ? 'L' : 'R') + Math.abs(p) : 'C');
function mountBandstand(container, host) {
  const K = LK(), song = () => (host && host.getSong ? host.getSong() : null), tracks = () => { const s = song(); return s && Array.isArray(s.tracks) ? s.tracks : []; };
  if (!tracks().length) { page(container, K.h('div.k-empty', null, K.icon('speaker', 32), K.h('p.k-empty-txt', null, msg('studio-labs-each-track-stands-here-once-the')))); return; }
  const floor = K.h('canvas.lab-band-floor', { 'aria-hidden': 'true' }), room = K.h('div.lab-band', { id: 'st-bs-stage', role: 'group', 'aria-label': msg('studio-labs-stage-the-arrow-keys-move-a') }, floor); let told = 0; const players = [];
  const seal = () => { if (root.S88Doc && root.S88Doc.seal) root.S88Doc.seal(); };
  tracks().forEach((tr, i) => {
    const name = String(tr.name || 'T' + (i + 1)), read = K.h('small'), el = K.h('div.lab-band-p' + (tr.mute ? '.is-muted' : ''), { tabindex: 0, role: 'button', 'aria-roledescription': 'player', 'data-bs-t': i, style: { '--c': PLAYER_COLS[i % 8] }, title: msg('studio-labs-across-pan-front-louder') }, name.slice(0, 12), read);
    let pan = Number(tr.pan) || 0, level = Number(tr.level != null ? tr.level : 80), off = null;
    const show = () => { el.style.left = 50 + pan * 0.42 + '%'; el.style.top = 12 + Math.sqrt(level / 100) * 76 + '%'; read.textContent = panName(pan) + ' ' + Math.round(level) + '%'; el.setAttribute('aria-label', msg('studio-labs-player', { name, pan: panName(pan), level: root.S88Units.number(level) })); };
    const set = (p, l) => { p = p === pan ? pan : clamp(Math.round(p), -100, 100); l = l === level ? level : clamp(Math.round(l), 0, 100); if (p === pan && l === level) return; pan = p; level = l; show(); floor.dirty = true; if (host && host.setTrackMix) host.setTrackMix(i, pan, level); };
    el.addEventListener('pointerdown', e => { if (e.button) return; const r = el.getBoundingClientRect(); off = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!off) return; const r = room.getBoundingClientRect(); let p = ((e.clientX - off[0] - players[i].shift - r.left) / r.width - 0.5) / 0.0042; if (Math.abs(p) < 4) p = 0; set(p, 100 * (clamp((e.clientY - off[1] - r.top) / r.height - 0.12, 0, 0.76) / 0.76) ** 2); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (off) { seal(); apart(); } off = null; });
    el.addEventListener('keydown', e => { const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), y = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'), k = e.shiftKey ? 1 : 5; if (!x && !y) return; e.preventDefault(); e.stopPropagation(); set(pan + x * k, level + y * k); clearTimeout(told); told = setTimeout(() => { seal(); apart(); root.S88Kit.announce('Pan ' + panName(pan) + ', level ' + Math.round(level)); }, 500); });
    show(); room.append(el); players.push({ el, col: PLAYER_COLS[i % 8], y: () => 0.12 + Math.sqrt(level / 100) * 0.76, x: () => 0.5 + pan * 0.0042, shift: 0,
      follow: t => { const p = Number(t.pan) || 0, l = Number(t.level ?? 80); if (off || (p === pan && l === level && !!t.mute === el.classList.contains('is-muted'))) return false; pan = p; level = l; el.classList.toggle('is-muted', !!t.mute); show(); return true; } });
  });
  // two at one place stand side by side, each with a line to where it is
  function apart() {
    const W = room.clientWidth, H = room.clientHeight, put = []; floor.dirty = true;
    for (const p of [...players].sort((a, b) => b.y() - a.y())) {
      const w = p.el.offsetWidth + 6, h = p.el.offsetHeight + 4, y = p.y() * H, x = p.x() * W, side = p.x() < 0.5 ? -1 : 1; p.shift = 0;
      for (const d of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3]) { const at = x + d * side * w; if (at < w / 2 || at > W - w / 2 || put.some(q => Math.abs(q.x - at) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) / 2)) continue; p.shift = d * side * w; break; }
      put.push({ x: x + p.shift, y, w, h }); p.el.style.marginLeft = p.shift + 'px';
    }
  }
  page(container, room); apart(); let wide = room.clientWidth;
  run('bandstand', floor, () => { // (an undo, or the mixer, moved one: the stage follows)
    const now = tracks(); if (now.length !== players.length) { runtime.timers.push(setTimeout(() => mountBandstand(container, host), 0)); return false; }
    if (players.filter((p, i) => p.follow(now[i])).length) apart(); return false;
  }, () => {}, () => { // the stage: its rows, the middle, and which side is which
    const f = K.fit(floor); if (!f) return; const { g, w, h } = f, c = K.ink(); g.fillStyle = c.bg; g.fillRect(0, 0, w, h); g.font = '600 11px ' + MONO; g.textBaseline = 'middle';
    for (const l of [0, 10, 25, 50, 75, 100]) { const y = h * (0.12 + Math.sqrt(l / 100) * 0.76); g.strokeStyle = c.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(w * 0.5 - w * (0.32 + l * 0.0016), y - h * 0.03); g.quadraticCurveTo(w / 2, y + h * 0.03, w * 0.5 + w * (0.32 + l * 0.0016), y - h * 0.03); g.stroke(); g.fillStyle = c.mut; g.textAlign = 'left'; g.fillText(l + '%', 6, y); }
    g.strokeStyle = c.line; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); g.setLineDash([]);
    if (w !== wide) { wide = w; apart(); }
    for (const p of players) { const x = p.x() * w, y = p.y() * h; g.strokeStyle = c.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + p.shift, y); g.stroke(); g.fillStyle = p.col; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); }
    g.fillStyle = c.mut; for (const [t, x, a] of [['LEFT', w * 0.08, 'center'], ['CENTRE', w / 2 + 6, 'left'], ['RIGHT', w * 0.92, 'center']]) { g.textAlign = a; g.fillText(t, x, h - 12); }
  });
}

// ============================================================================
// 10. TAPE & RACKS: effects that make a track sound old, and the modular racks
// ============================================================================
function mountRacks(container, host) {
  const K = LK(), ls = runtime.loss, sine = x => Math.sin(x);
  const wear = p => (g, w, h) => { const c = K.ink(), curve = (fn, col, width) => { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); for (let i = 0; i <= w; ++i) { const x = i / w * 4 * Math.PI, y = h / 2 - clamp(fn(sine(x), x), -1, 1) * h * 0.42; g[i ? 'lineTo' : 'moveTo'](i, y); } g.stroke(); }; curve(y => y * 0.85, c.line, 1.5); curve(p.wear, c.ink, 2); };
  const response = r => (g, w, h) => { const c = K.ink(), fc = 40 * Math.pow(400, r.cut / 127), q = 0.6 + r.res / 127 * 7; g.beginPath(); for (let i = 0; i <= w; ++i) { const f = 30 * Math.pow(600, i / w) / fc, m = 1 / Math.sqrt((1 - f * f) ** 2 + (f / q) ** 2), y = h * 0.42 - 20 * Math.log10(m) * h / 60; g[i ? 'lineTo' : 'moveTo'](i, clamp(y, 2, h)); } g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = '#1D5BFF33'; g.fill(); g.strokeStyle = c.ink; g.lineWidth = 2; g.stroke(); };
  const age = K.h('p.lab-say'), chain = K.h('span.lab-fx'), about = K.h('p.lab-say'), open = K.h('a.p-btn', { style: { 'text-decoration': 'none' } }, K.icon('mixRoute'), K.h('span', null, msg('studio-labs-open-rack')));
  const loss = () => LOSS_PRESETS.find(p => p.id === ls.preset) || LOSS_PRESETS[0], rack = () => RACKS_CATALOG.find(r => r.id === ls.rack) || RACKS_CATALOG[0];
  const show = () => { age.textContent = loss().about; chain.replaceChildren(...loss().fx.map(n => { const el = K.h('span'); root.S88Kit.mount(el, { name: 'effect', effect: n }); return el; })); about.textContent = rack().about; open.href = '#/open/room/' + (rack().room || rack().id); };
  const ages = K.picker('Age', LOSS_PRESETS.map(p => ({ id: p.id, name: p.label, paint: wear(p) })), loss().id, id => { ls.preset = id; show(); });
  const racks = K.picker('Rack', RACKS_CATALOG.map(r => ({ id: r.id, name: r.title, paint: response(r) })), rack().id, id => { ls.rack = id; show(); });
  show();
  page(container, K.h('h3.lab-h', null, msg('studio-labs-make-a-track-sound-old')), ages, K.bar(K.button(msg('studio-labs-add-to-track'), () => { if (!host || !host.applyLossPreset) return; host.applyLossPreset(ls.preset); if (host.toast) host.toast(msg('studio-labs-loss-is-on', { name: loss().label })); }, { main: true, icon: 'plus', title: msg('studio-labs-adds-these-effects-to-the-chosen') }), chain, age),
    K.h('h3.lab-h', null, msg('studio-labs-racks')), racks, K.bar(open, K.button(msg('studio-labs-use-its-filter'), () => host && host.setTrackFilter && host.setTrackFilter(rack().cut, rack().res, 0, rack().title), { icon: 'lowcut', title: msg('studio-labs-gives-the-chosen-track-this-cutoff') }), K.button(msg('studio-labs-script'), () => host && host.openInIde && host.openInIde(rack().path, rack().title, 'racks'), { icon: 'newdoc', title: msg('studio-labs-opens-the-rack-as-a-script') }), about));
}

function mountStudioStage(container, appId, host) {
  if (!container) return;
  const id = appId || 'gallery';
  if (runtime.activeApp !== id) {
    root.S88Workshop.stop();
    clearRafAndTimers();
    if (id !== 'drone' && root.S88DroneLab) root.S88DroneLab.stop();
    if (id !== 'tape-table' && root.S88TapeTable) root.S88TapeTable.stop();
    if (id !== 'ant-farm') root.S88AntFarm?.stop();
    if (id !== 'weather') root.S88Weather?.stop();
    if (id !== 'tape-mountain' && root.S88Goodnight) root.S88Goodnight.stop();
    if (id !== 'post-office' && root.S88PostOffice) root.S88PostOffice.stop();
    if (id !== 'life' && root.S88LifeLab) root.S88LifeLab.stop();
    if (id !== 'stellate-85' && root.S88Stellate85) root.S88Stellate85.stop();
    if (id !== 'west-distributor' && root.S88WestDistributor) root.S88WestDistributor.stop();
    if (id !== 'model-d' && root.S88ModelD) root.S88ModelD.stop();
    if (id !== 'synthbook' && root.S88Synthbook) root.S88Synthbook.stop();
    if (id !== 'room' && root.S88StudioRunner && root.S88StudioRunner.stopAll) root.S88StudioRunner.stopAll();
  } else {
    clearRafAndTimers();
  }
  runtime.activeApp = id;
  if (root.S88Workshop.mount(id, container, host)) return;
  if (id === 'room' && root.S88StudioRunner && root.S88StudioRunner.mountRoom) {
    root.S88StudioRunner.mountRoom(container, (host && host.getActiveRoom) ? host.getActiveRoom() : {}, host);
  }
  else if (id === 'drone') root.S88DroneLab.mount(container, host); // (ui/drone-lab.js)
  else if (id === 'tape-table' || id === 'videotape') root.S88TapeTable.mount(container, Object.assign({}, host, { video: id === 'videotape', file: song => root.S88Takes.file(song) })); // (ui/tape-table.js)
  else if (id === 'ant-farm') root.S88AntFarm.mount(container, host);
  else if (id === 'weather') root.S88Weather.mount(container, host);
  else if (id === 'tape-mountain') root.S88Goodnight.mount(container, host);
  else if (id === 'post-office') root.S88PostOffice.mount(container, host);
  else if (id === 'stellate-85') root.S88Stellate85.mount(container, host); // (ui/stellate-85.js)
  else if (id === 'west-distributor') root.S88WestDistributor.mount(container, host); // (ui/west-distributor.js)
  else if (id === 'model-d') root.S88ModelD.mount(container, host); // (ui/model-d.js)
  else if (id === 'synthbook') root.S88Synthbook.mount(container, host); // (ui/synthbook.js)
  else if (id === 'visuals') mountVisualLab(container, host);
  else if (id === 'solar') mountSolar(container, host);
  else if (id === 'life') root.S88LifeLab.mount(container, host); // (ui/life-lab.js)
  else if (id === 'gravity') mountGravity(container, host);
  else if (id === 'garden') mountGarden(container, host);
  else if (id === 'subway') mountSubway(container, host);
  else if (id === 'bandstand') mountBandstand(container, host);
  else if (id === 'racks') mountRacks(container, host);
  else mountGallery(container, host);
}

root.S88StudioLabs = {
  APPS,
  VISUAL_MODES,
  VISUAL_PALETTES,
  SUBWAY_STATIONS,
  RACKS_CATALOG,
  LOSS_PRESETS,
  euclidSteps,
  stopAll,
  mountStudioStage,
  runtime,
};
})(typeof window !== 'undefined' ? window : globalThis);
