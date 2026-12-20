// STELLATE 88 — Thin Generic SPL-UI Host Renderer
// Renders the entire Home Page and all modals purely from the declarative UI tree returned by
// render_home() in ui/spl/libraries/ui-home.spl (via window.S88SplBridge / window.S88Spl).
// This host contains zero page/modal layout templates: it only mounts SPL DOM/SVG nodes,
// handles pointer drag gestures, and executes Stellate audio, document, and band side effects.
(function () {
'use strict';

const M = window.S88;
const O = window.S88Ops;
const E = window.S88Edits;
const Doc = window.S88Doc;
const H = window.S88Chords;
const SPL = window.S88SplBridge;

const SVG_NS = 'http://www.w3.org/2000/svg';
const BAR_W = 112;
const STEP_W = 34;
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const appEl = document.getElementById('app');

function storedLook() {
  try { return localStorage.getItem('s88.look') === 'studio' ? 'studio' : 'pixel'; }
  catch (e) { return 'pixel'; }
}

function applyLookClass(look) {
  if (document.body) {
    const isPixel = look === 'pixel';
    document.body.classList.toggle('pixel', isPixel);
    document.body.classList.toggle('studio', !isPixel);
  }
}

// ---- Pure UI State (passed into SPL render_home)
const ui = {
  ready: false,
  look: storedLook(),
  tab: 'score',        // global room: 'score' | 'arrange' | 'lanes' | 'ops' | 'sound' | 'mix' | 'learn' | 'repl'
  score_mode: 'split', // 'split' | 'staff' | 'roll'
  score_full: false,
  score_clef: 'auto',
  score_pat: null,
  score_dur: 4,
  score_abc_open: false,
  score_abc_draft: '',
  learn_kind: '',
  learn_id: '',
  learn_name: '',
  quick_repl: false,
  quick_repl_inp: '',
  local_sample_cd: '',
  local_sample_q: '',
  row_views: {},       // per-track overrides: { "0": "sound", "1": "mix", "2": "ops", ... }
  compact_all: false,  // global minimal/compact row toggle
  compact_rows: {},    // per-track minimal/compact row toggle: { "0": true }
  track_sound: {},     // per-track sound UI state: { "0": { pad, op, env, cat, gm_fam, lfo_sel } }
  track_ops: {},       // per-track inline Ops state: { "0": { sec, tab } }
  active_track: 0,     // active instrument for the shared bottom keyboard
  kbd_oct: 2,          // base octave for 61-key shared bottom keyboard (C2..C7)
  kbd_open: true,      // expand/collapse shared bottom keyboard
  expanded_lanes: {},  // per-track expanded automation point lanes: { "0": true }
  trans_pop: null,     // { sec, x, y }
  loop: null,          // { kind: 'bar'|'scene'|'chord', start_bar, end_bar, label, sec, bar, chord }
  selected_sec: 0,
  sound_tab: { track: 0, pad: 0, cat: 'ALL', env_sel: 0, gm_fam: 'ALL' },
  mix_tab: { track: 0, right_tab: 'fx' },
  suppressRender: false,
  editor: null,        // { sec, track, pat, draft_len }
  cell_pop: null,      // { sec, track, x, y }
  chord_pop: null,     // { sec, prog_idx, sel }
  sound_editor: null,  // legacy fallback
  scene_drag: null,    // { mode: 'move' | 'resize', sec }
  home_drag: null,     // { x, y, hover_pc, hover_z }
  guide: null,         // { loading, building, genre, search, seed, step, max_step, roll, sel, suspended }
  pro: null,           // { loading, genre, search, seed, step, max_step, prog_pick, note_dur, scale_only, arc_id, sel_sec, suspended }
  tf: null,            // { sec, track, tab, flash, spl_lib, spl_out, spl_err }
  home_spl: null,      // { lib, err, msg }
  cpu_open: false,     // Dual Real Host CPU + Stellate 88 Silicon Monitor modal
  patchbay_open: false, // Interactive Motherboard / Silicon Patchbay modal
  floppy_open: false,   // Optical Reed-Solomon 3.5" Floppy Export/Import modal
  floppy_density: 'AUTO',
  floppy_meta: null,
  floppy_err: '',
  viz_open: false,
  viz_mode: 'vse',     // 'vse' | 'photo' | 'scope'
  viz_gen: 'GLOBE',
  viz_backdrop: '01-the-news.json',
  viz_photo: 'city-at-night.png',
  viz_scan: true,
  viz_scope_ov: true,
  vid_sel_scene: 0,
  vid_sel_layer: 1,
  vid_sel_obj: '',
  vid_insp_tab: 'object',    // 'object' | 'trans' | 'scene'
  vid_pose_mode: 'start',    // 'start' | 'end'
  vid_sync_playhead: true,
  vid_scrub: 0,
  vid_obj_filter: -1,
  hub_open: false,
  hub_tab: 'songs',
  hub_filter: 'all',
  hub_query: '',
  hub_doc_title: '',
  hub_doc_text: '',
  hub_genre_name: '',
  hub_genre_bpm: 124,
  hub_genre_base: '',
  hub_genre_keys: 45,
  hub_genre_drums: 65,
  hub_genre_transitions: 50,
  hub_genre_cast: 'genre',
  hub_genre_scale: 'MINOR',
  hub_genre_fam: 'ELECTRONIC',
  perf_open: false,
  perf_tab: 'looper',
  vcheck_open: false,
  vcheck_idx: 0,
  vcheck_status: '',
  vcheck_answers: [],
  wb_open: false,
  wb_tab: 'repl',
  wb_cat: 'ui',
  wb_sel_id: '',
  wb_sel_name: '',
  wb_proto: '-- all --',
  wb_method: '',
  wb_view_mode: 'method',
  wb_query: '',
  wb_repl_inp: '',
  wb_paint_tool: 'draw',
  wb_paint_col: '#38d9ff',
  wb_dve_rx: 0,
  wb_dve_ry: 0,
  wb_dve_rz: 0,
  wb_solar_on: false,
  raw_drawer: '',
  raw_sound_mode: 'n9',
  arr_notation: false,
  raw_kbd_open: false,
};

const AUTO_PARAMS = [
  { id: 'cutoff', label: 'Cutoff', lo: 0, hi: 127, paramKey: 'cutoff', cat: 'Filter', icon: '🎛', cc: 'CC 74', padPath: ['filter', 'cutoff'] },
  { id: 'res', label: 'Resonance', lo: 0, hi: 127, paramKey: 'res', cat: 'Filter', icon: '〜', cc: 'CC 71', padPath: ['filter', 'res'] },
  { id: 'drive', label: 'Drive', lo: 0, hi: 100, paramKey: 'drive', cat: 'Filter', icon: '🔥', cc: 'CC 18', padPath: ['drive'] },
  { id: 'grit', label: 'Grit', lo: 0, hi: 100, paramKey: 'grit', cat: 'Filter', icon: '▒', cc: 'CC 19', padPath: ['grit'] },
  { id: 'level', label: 'Level', lo: 0, hi: 100, paramKey: 'level', cat: 'Mix', icon: '🎚', cc: 'CC 7', padPath: ['gain'] },
  { id: 'pan', label: 'Pan', lo: -100, hi: 100, paramKey: 'pan', cat: 'Mix', icon: '↔', cc: 'CC 10', padPath: ['pan'] },
  { id: 'width', label: 'Width', lo: 0, hi: 100, paramKey: 'width', cat: 'Mix', icon: '⇔', cc: 'CC 93', padPath: ['width'] },
  { id: 'decay', label: 'Decay', lo: 0, hi: 127, paramKey: 'decay', cat: 'Tone', icon: '📉', cc: 'CC 75', padPath: ['env', 'd'] },
  { id: 'pitch', label: 'Tune / Pitch', lo: -24, hi: 24, paramKey: 'pitch', cat: 'Tone', icon: '♪', cc: 'CC 24', padPath: ['tune'] },
  { id: 'eqLow', label: 'EQ Low', lo: 0, hi: 127, paramKey: 'eqLow', cat: 'Tone', icon: '▁', cc: 'CC 20' },
  { id: 'eqMid', label: 'EQ Mid', lo: 0, hi: 127, paramKey: 'eqMid', cat: 'Tone', icon: '▄', cc: 'CC 21' },
  { id: 'eqHigh', label: 'EQ High', lo: 0, hi: 127, paramKey: 'eqHigh', cat: 'Tone', icon: '█', cc: 'CC 22' },
  { id: 'sendA', label: 'Send A (Rev)', lo: 0, hi: 100, paramKey: 'send0', cat: 'FX Sends', icon: '⚡', cc: 'CC 91' },
  { id: 'sendB', label: 'Send B (Dly)', lo: 0, hi: 100, paramKey: 'send1', cat: 'FX Sends', icon: '◎', cc: 'CC 92' },
  { id: 'sendC', label: 'Send C (Aux)', lo: 0, hi: 100, paramKey: 'send2', cat: 'FX Sends', icon: '✦', cc: 'CC 94' },
  // Physical Modeling & 3D Wavecube Expression Lanes
  { id: 'n9_matter', label: 'Pos / Stops / Cube X',      lo: 0, hi: 127, paramKey: 'posY', cat: 'Expression', icon: '◆', cc: 'CC 23', opPath: ['ops', 0, 'posY'], padPath: ['ops', 0, 'posY'] },
  { id: 'n9_drive',  label: 'Bow / Snare / Cube Y',      lo: 0, hi: 127, paramKey: 'posZ', cat: 'Expression', icon: '◈', cc: 'CC 25', opPath: ['ops', 0, 'posZ'], padPath: ['ops', 0, 'posZ'] },
  { id: 'n9_unison', label: 'Open / Vibrato / Cube Z',   lo: 0, hi: 100, paramKey: 'damp', cat: 'Expression', icon: '◎', cc: 'CC 26', opPath: ['ops', 0, 'damp'], padPath: ['ops', 0, 'damp'] },
  { id: 'n9_strike', label: 'Stick / Chiff / Attack',    lo: 0, hi: 100, paramKey: 'snap', cat: 'Expression', icon: '⚡', cc: 'CC 27', opPath: ['ops', 0, 'snap'], padPath: ['ops', 0, 'snap'] },
  { id: 'n9_bright', label: 'Swell / Brightness',        lo: 0, hi: 100, paramKey: 'cons', cat: 'Expression', icon: '☀', cc: 'CC 11', opPath: ['ops', 0, 'cons'], padPath: ['ops', 0, 'cons'] },
  { id: 'n9_space',  label: 'Room / Hall / Leslie',      lo: 0, hi: 100, paramKey: 'breath', cat: 'Expression', icon: '∿', cc: 'CC 28', opPath: ['ops', 0, 'breath'], padPath: ['ops', 0, 'breath'] },
];

let lastSceneClick = { sec: -1, time: 0 };
let cofClickTimer = null;
let loopArmedForWrap = false;
let prevLoopBar = -1;

// Unified Built-in Tunings (13 temperaments & world scales, no external file needed)
const BUILT_IN_TUNINGS = (() => {
  const tw = (name, c) => ({ name, t: { name, scale: c.slice(1).concat(1200), keyed: 1 } });
  const edo = n => ({ name: n + ' EQUAL', t: { name: n + ' EQUAL', scale: Array.from({ length: n }, (_, i) => Math.round(1200 * (i + 1) / n * 1000) / 1000), root: 60 } });
  return [
    { name: 'EQUAL', t: null },
    tw('JUST', [0, 111.731, 203.91, 315.641, 386.314, 498.045, 590.224, 701.955, 813.686, 884.359, 1017.596, 1088.269]),
    tw('PYTHAGOREAN', [0, 113.685, 203.91, 294.135, 407.82, 498.045, 611.73, 701.955, 792.18, 905.865, 996.09, 1109.775]),
    tw('MEANTONE', [0, 76.049, 193.157, 310.265, 386.314, 503.422, 579.471, 696.578, 772.627, 889.735, 1006.843, 1082.892]),
    edo(19),
    edo(24),
    tw('RAST', [0, 100, 200, 300, 350, 500, 600, 700, 800, 900, 1000, 1050]),
    tw('BAYATI', [0, 100, 150, 300, 400, 500, 600, 700, 800, 900, 1000, 1100]),
    tw('SHUR', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100]),
    tw('HOMAYUN', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100]),
    tw('CHAHARGAH', [0, 150, 200, 300, 400, 500, 600, 700, 850, 900, 1000, 1100]),
    { name: 'SLENDRO', t: { name: 'SLENDRO', scale: [240, 480, 720, 960, 1200], map: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5], size: 12, octave: 5, keyed: 1 } },
    { name: 'PELOG', t: { name: 'PELOG', scale: [120, 270, 540, 670, 785, 950, 1200], map: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], size: 12, octave: 7, keyed: 1 } },
  ];
})();

const unifiedLibRuntime = {
  index: null,
  loading: false,
  micOn: false,
  dj: {
    a: { song: '__current__', playing: false, pitch: 0, lo: 0, mid: 0, hi: 0, vol: 90, bpm: 120, status: 'READY' },
    b: { song: '__current__', playing: false, pitch: 0, lo: 0, mid: 0, hi: 0, vol: 90, bpm: 120, status: 'READY' },
    xf: 50,
  },
};

function ensureUnifiedLibIndex() {
  if (unifiedLibRuntime.index || unifiedLibRuntime.loading) return;
  unifiedLibRuntime.loading = true;
  fetch('library-index.json')
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      unifiedLibRuntime.loading = false;
      if (data) {
        unifiedLibRuntime.index = data;
        scheduleRender();
      }
    })
    .catch(() => { unifiedLibRuntime.loading = false; });
}

let energyDraft=null;
let vcheckSavedSong=null;
let vcheckTimers=[];
const VCHECK_QUEUE = [
  {
    id: 'r2-vowels-clearer', engine: 4, engineName: 'VOX-ML', style: 9, voiceType: 1, mode: 'say',
    lyric: 'welcome to the stellate eighty eight synthesizer',
    patWords: ['wel-','come','to','the','stel-','late','eigh-','ty','eight','syn-','the-','si-','zer'],
    question: 'Round 2: Are the vowels clearer now?',
    params: { rate: 100, diction: 85, cons: 95, breath: 0, glide: 0, vib: 0, attack: 8, release: 90 },
  },
  {
    id: 'r2-stops', engine: 4, engineName: 'VOX-ML', style: 9, voiceType: 1, mode: 'say',
    lyric: 'peter picked a pack of crisp black peppers',
    patWords: ['pe-','ter','picked','a','pack','of','crisp','black','pep-','pers'],
    question: 'Round 2: Can you clearly hear P, T, and K now?',
    params: { rate: 100, diction: 90, cons: 100, breath: 0, glide: 0, vib: 0, attack: 6, release: 70 },
  },
  {
    id: 'r2-sibilants', engine: 4, engineName: 'VOX-ML', style: 9, voiceType: 2, mode: 'say',
    lyric: 'she sells fresh shining seashells softly',
    patWords: ['she','sells','fresh','shi-','ning','sea-','shells','soft-','ly'],
    question: 'Round 2: Are S and SH smoother (less hissy) now?',
    params: { rate: 100, diction: 85, cons: 95, breath: 0, glide: 0, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r2-pitch', engine: 4, engineName: 'VOX-ML', style: 9, voiceType: 1, mode: 'say',
    lyric: 'first, listen closely. then, tell me what changed.',
    patWords: ['first,','lis-','ten','close-','ly.','then,','tell','me','what','changed.'],
    question: 'Round 2: Does the intonation sound more natural now?',
    params: { rate: 100, diction: 85, cons: 95, breath: 0, glide: 10, vib: 0, attack: 8, release: 90 },
  },
  {
    id: 'r2-metallic', engine: 4, engineName: 'VOX-ML', style: 9, voiceType: 1, mode: 'say',
    lyric: 'peter picked a pack of crisp black peppers',
    patWords: ['pe-','ter','picked','a','pack','of','crisp','black','pep-','pers'],
    question: 'Round 2: Does it sound too metallic or overly bright?',
    params: { rate: 100, diction: 85, cons: 95, breath: 0, glide: 0, vib: 0, attack: 8, release: 90 },
  },
  {
    id: 'r2-sing', engine: 4, engineName: 'VOX-ML', style: 1, voiceType: 1, mode: 'word',
    lyric: 'dance dance lose your mind leave the world behind',
    notes: [
      { d: 0.45, k: 60 }, { d: 0.45, k: 62 }, { d: 0.35, k: 64 }, { d: 0.30, k: 62 },
      { d: 0.55, k: 67 }, { d: 0.40, k: 64 }, { d: 0.25, k: 62 }, { d: 0.45, k: 60 },
      { d: 0.32, k: 59 }, { d: 0.72, k: 60 },
    ],
    question: 'Round 2: Does the sung VOX-ML melody sound better now?',
    params: { rate: 100, diction: 80, cons: 85, breath: 14, glide: 35, vib: 28, attack: 30, release: 240 },
  },
];
function vcheckClearTimers() {
  while (vcheckTimers.length) clearTimeout(vcheckTimers.pop());
}
function vcheckPlayCurrent() {
  const q = VCHECK_QUEUE[ui.vcheck_idx];
  if (!q || !M.call) return;
  vcheckClearTimers();
  if (!vcheckSavedSong) {
    try { vcheckSavedSong = JSON.stringify(song()); } catch (e) {}
  }
  const trackObj = {
    name: 'CHECK', mode: 0, level: 95, pan: 0, sends: [0, 0, 0], lyric: q.lyric, midiCh: 1,
    patch: {
      name: 'LAB', algo: 11, filter: 0, cut: 118, res: 6, drive: 0, grit: 0, width: 20, level: 100,
      speech: { rate: q.params.rate, size: 100, vib: q.params.vib, glide: q.params.glide },
      ops: [{
        type: 'VOICE', level: 100, choir: 1, voiceType: q.voiceType, engine: q.engine, style: q.style,
        diction: q.params.diction, vel: 52, cons: q.params.cons, breath: q.params.breath / 100,
        harmony: 0, vowel: 0, env: { a: q.params.attack, d: 400, s: 98, r: q.params.release },
      }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
    },
  };
  if (q.mode === 'say') {
    trackObj.cur = 0;
    trackObj.patterns = [{ len: Math.max(16, q.patWords.length * 2), notes: q.patWords.map((w, i) => ({ s: i * 2, n: 57, l: 2, v: 95, w })) }];
  }
  try {
    M.call('allOff');
    M.call('setSong', JSON.stringify({
      v: 4, bpm: 120, machine: { dac: 'CLEAN' },
      fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
      mix: { gain: 0, comp: 0, limiter: 0, monoBass: 0, dither: 0 },
      tracks: [trackObj],
    }));
  } catch (e) {}
  ui.vcheck_status = 'Playing...';
  if (q.mode === 'say') {
    vcheckTimers.push(setTimeout(() => { try { M.call('say', 0); } catch (e) {} }, 12));
  } else {
    let ms = 18;
    for (const nt of q.notes || []) {
      const dMs = nt.d * 1000;
      const onAt = ms;
      const offAt = ms + dMs * 0.9;
      vcheckTimers.push(setTimeout(() => { try { if (M.noteOn) M.noteOn(0, nt.k, 94); } catch (e) {} }, onAt));
      vcheckTimers.push(setTimeout(() => { try { if (M.noteOff) M.noteOff(0, nt.k); } catch (e) {} }, offAt));
      ms += dMs;
    }
  }
}
let editingGenreId=null;
function loadCustomGenres() {
  try {
    const raw = localStorage.getItem('s88_custom_genres');
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter(g=>g?.name).map((g,i)=>({...g,id:g.id||'legacy-'+i+'-'+g.name})) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomGenres(list) {
  try { localStorage.setItem('s88_custom_genres', JSON.stringify(list)); return true; }
  catch { showS88Toast('Could not save the genre. Check browser storage.'); return false; }
}

// ============================================================================
// UNIFIED STUDIO WORKBENCH RUNTIME (REPL, System Browser, Macros, Paint/DVE, Driver, Play Labs)
// ============================================================================
const WB_UI_LIBS = ['ui-prim', 'ui-home'];
const WB_MUSIC_LIBS = [
  'intervals', 'pitch', 'theory-tables', 'theory', 'motif-scale', 'motif-time',
  'motif-pitch', 'motif-ops', 'transform-lanes', 'step-compose', 'pro-compose',
  'instrument', 'universal-gm',
];
const WB_SPL_LIBS = [
  'music', 'notes', 'rhythm', 'euclid', 'grooves', 'genres', 'fm', 'presets',
  'effects', 'mangles', 'lists', 'writing', 'controls', 'panels', 'sdk', 'room',
  'studio', 'cube', 'palettes', 'faces', 'course', 'lesson', 'songs',
];
const WB_PATCH_BANKS = [
  'bass', 'bell', 'brass', 'built', 'chip', 'four-op', 'fx', 'guitar', 'init',
  'keys', 'lead', 'organ', 'pad', 'pluck', 's84', 'six-op', 'strings', 'texture', 'vox',
];
const WB_SPL_KEYWORDS = new Set([
  'def', 'let', 'end', 'if', 'else', 'elif', 'for', 'in', 'while', 'repeat',
  'return', 'true', 'false', 'none', 'and', 'or', 'not', 'use', 'as', 'break', 'continue',
]);
const WB_PROTO_ORDER = [
  'header / uses', 'rendering', 'public defs', 'private helpers',
  'effects / dsp', 'presets', 'with arguments', 'no arguments', 'sections',
];

const wbRuntime = {
  replLog: [{ k: 'out', txt: 'Stellate 88 SPL Console — type help, ls, stats, play, bpm 128, add 60, or any SPL expression.' }],
  replHist: [],
  replHistIdx: -1,
  replSession: null,
  code: '',
  origCode: '',
  editBuf: '',
  dirty: false,
  modifiedLibs: new Set(),
  parsed: { protocols: [], methods: [] },
  xref: null,
  symbols: [],
  msg: '',
  err: '',
  macroRec: false,
  macroSteps: [],
  driver: { speed: 50, arp: [0, 4, 7, 12] },
  karaokeLine: 'Press Play on a song with lyrics to practice timing & pitch.',
  karaokeScore: 0,
  solarTimer: null,
  solarAngle: 0,
  paintGrid: Array.from({ length: 32 * 20 }, () => ''),
  paintDataUrl: '',
  lastSvg: '',
};

function getWbCmdSpecs() {
  return (window.S88Repl && Array.isArray(window.S88Repl.CMD_SPECS)) ? window.S88Repl.CMD_SPECS : [];
}

function getWbPackages() {
  const idx = unifiedLibRuntime.index;
  return [
    { id: 'ui', label: 'UI Libraries', count: WB_UI_LIBS.length },
    { id: 'music', label: 'Music & Theory', count: WB_MUSIC_LIBS.length },
    { id: 'spllib', label: 'SPL Core Libs', count: WB_SPL_LIBS.length },
    { id: 'patches', label: 'Patch Banks', count: WB_PATCH_BANKS.length },
    { id: 'commands', label: 'Commands', count: getWbCmdSpecs().length },
    { id: 'micro', label: 'Custom FX', count: idx?.micro?.length || 0 },
    { id: 'studios', label: 'Studios', count: idx?.studios?.length || 0 },
    { id: 'racks', label: 'Racks', count: idx?.racks?.length || 0 },
    { id: 'pictures', label: 'Video Scenes', count: idx?.pictures?.length || 0 },
    { id: 'wipes', label: 'Wipes', count: idx?.wipes?.length || 0 },
    { id: 'manual', label: 'Manual', count: idx?.manual?.length || 0 },
  ];
}

function getWbItems(cat) {
  const idx = unifiedLibRuntime.index;
  const mod = id => wbRuntime.modifiedLibs.has(id);
  if (cat === 'ui') return WB_UI_LIBS.map(n => ({ id: n, name: n + '.spl', sub: 'Live UI library', path: 'spl/libraries/' + n + '.spl', kind: 'ui', modified: mod(n) }));
  if (cat === 'music') return WB_MUSIC_LIBS.map(n => ({ id: n, name: n + '.spl', sub: 'Music / Theory library', path: 'spl/libraries/' + n + '.spl', kind: 'music', modified: mod(n) }));
  if (cat === 'spllib') return WB_SPL_LIBS.map(n => ({ id: n, name: n + '.spl', sub: 'Core SPL library', path: 'spl/libraries/' + n + '.spl', kind: 'spllib', modified: mod(n) }));
  if (cat === 'patches') return WB_PATCH_BANKS.map(n => ({ id: 'patch:' + n, name: n + '.spl', sub: 'Patch preset bank', path: 'spl/presets/patches/' + n + '.spl', kind: 'patches', modified: mod('patch:' + n) }));
  if (cat === 'commands') {
    const counts = new Map();
    for (const s of getWbCmdSpecs()) {
      const k = String(s.cat || 'SESSION');
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return [...counts.entries()].map(([k, cnt]) => ({ id: k, name: k, sub: cnt + ' commands', path: '', kind: 'commands', modified: false }));
  }
  if (!idx) return [];
  if (cat === 'micro') return (idx.micro || []).map(x => ({ id: x.id, name: x.name, sub: x.cost + ' cyc · DSP-88 FX', path: 'micro/' + x.file, kind: 'micro', modified: mod(x.id) }));
  if (cat === 'studios') return (idx.studios || []).map(x => ({ id: x.id, name: x.name, sub: 'Interactive Studio', path: x.path, kind: 'studios', modified: mod(x.id) }));
  if (cat === 'racks') return (idx.racks || []).map(x => ({ id: x.id, name: x.name, sub: 'Modular Rack', path: x.path, kind: 'racks', modified: mod(x.id) }));
  if (cat === 'pictures') return (idx.pictures || []).map(x => ({ id: x.id, name: x.name, sub: 'VSE-88 Procedural Scene', path: x.path, kind: 'pictures', modified: mod(x.id) }));
  if (cat === 'wipes') return (idx.wipes || []).map(x => ({ id: x.id, name: x.name, sub: x.family || 'WIPE', path: 'wipes/' + x.id + '.json', kind: 'wipes', modified: false }));
  if (cat === 'manual') return (idx.manual || []).map(x => ({ id: x.id, name: x.title, sub: 'Reference Chapter', path: 'manual/' + x.file, kind: 'manual', modified: false }));
  return [];
}

function wbStripSplCode(line) {
  let out = '';
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '#') break;
    out += ch;
  }
  return out;
}

function wbBuildProtocols(methods) {
  const counts = new Map();
  for (const m of methods) counts.set(m.protocol, (counts.get(m.protocol) || 0) + 1);
  const protos = [{ id: '-- all --', label: '-- all --', count: methods.length }];
  for (const p of WB_PROTO_ORDER) {
    if (counts.has(p)) protos.push({ id: p, label: p, count: counts.get(p) });
  }
  for (const [p, c] of counts.entries()) {
    if (!WB_PROTO_ORDER.includes(p)) protos.push({ id: p, label: p, count: c });
  }
  return protos;
}

function wbParseModule(text, kind, modId) {
  if (kind === 'commands') {
    const specs = getWbCmdSpecs().filter(s => String(s.cat || 'SESSION') === String(modId));
    const methods = specs.map(s => ({
      id: 'cmd:' + s.cmd,
      name: s.cmd,
      sig: s.syntax || s.cmd,
      protocol: s.takesArgs ? 'with arguments' : 'no arguments',
      startLine: 0,
      endLine: 0,
      docStartLine: 0,
      line: 1,
      lineCount: 1,
      kind: 'cmd',
      example: s.example || s.cmd,
      code: '# ' + s.cmd + ' — ' + s.cat + '\n# Syntax:  ' + s.syntax + '\n# Meaning: ' + s.desc + '\n\n# Example (click Run in REPL to try):\n' + (s.example || s.cmd) + '\n',
    }));
    return { protocols: wbBuildProtocols(methods), methods };
  }

  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const methods = [];

  if (kind === 'manual') {
    const headings = [];
    for (let i = 0; i < lines.length; i++) {
      const hm = /^(#{1,3})\s+(.+?)\s*$/.exec(lines[i]);
      if (hm) headings.push({ level: hm[1].length, title: hm[2], line: i });
    }
    let curProto = 'sections';
    for (let h = 0; h < headings.length; h++) {
      const cur = headings[h];
      if (cur.level === 1) curProto = cur.title.slice(0, 28);
      let endLine = lines.length - 1;
      for (let j = h + 1; j < headings.length; j++) {
        if (headings[j].level <= cur.level) { endLine = headings[j].line - 1; break; }
      }
      while (endLine > cur.line && lines[endLine].trim() === '') endLine--;
      methods.push({
        id: 'sec:' + h + ':' + cur.line,
        name: (cur.level > 1 ? '  ' : '') + cur.title,
        sig: cur.title,
        protocol: 'sections',
        startLine: cur.line,
        endLine,
        docStartLine: cur.line,
        line: cur.line + 1,
        lineCount: Math.max(1, endLine - cur.line + 1),
        kind: 'section',
      });
    }
    return { protocols: wbBuildProtocols(methods), methods };
  }

  // SPL, micro, patches, studios, racks, pictures
  let firstBodyLine = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const dm = /^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/.exec(raw);
    if (dm) {
      const name = dm[1];
      const args = dm[2].trim();
      let docStart = i;
      for (let k = i - 1; k >= 0; k--) {
        if (/^\s*#/.test(lines[k])) docStart = k;
        else break;
      }
      if (docStart < firstBodyLine) firstBodyLine = docStart;
      let depth = 0;
      let endLine = lines.length - 1;
      for (let k = i; k < lines.length; k++) {
        const stripped = wbStripSplCode(lines[k]);
        const opens = (stripped.match(/\b(?:def|if|for|while|repeat)\b/g) || []).length;
        const closes = (stripped.match(/\bend\b/g) || []).length;
        depth += opens - closes;
        if (k >= i && depth <= 0) { endLine = k; break; }
      }
      let proto = 'public defs';
      if (name.startsWith('render_') || name.startsWith('_render_')) proto = 'rendering';
      else if (name.startsWith('_')) proto = 'private helpers';
      methods.push({
        id: 'def:' + name + ':' + i,
        name,
        args,
        sig: 'def ' + name + '(' + args + ')',
        protocol: proto,
        startLine: i,
        endLine,
        docStartLine: docStart,
        line: i + 1,
        lineCount: Math.max(1, endLine - docStart + 1),
        kind: 'def',
      });
      i = endLine;
      continue;
    }

    const em = /^\s*effect\s+([A-Za-z0-9_-]+)/.exec(raw);
    if (em) {
      const name = em[1];
      if (i < firstBodyLine) firstBodyLine = i;
      let endLine = lines.length - 1;
      for (let k = i + 1; k < lines.length; k++) {
        if (/^\s*effect\s+[A-Za-z0-9_-]+/.test(lines[k])) { endLine = k - 1; break; }
      }
      while (endLine > i && lines[endLine].trim() === '') endLine--;
      methods.push({
        id: 'fx:' + name + ':' + i,
        name,
        sig: 'effect ' + name,
        protocol: 'effects / dsp',
        startLine: i,
        endLine,
        docStartLine: i,
        line: i + 1,
        lineCount: Math.max(1, endLine - i + 1),
        kind: 'effect',
      });
      continue;
    }

    if (kind === 'patches' && /^\s*push\s*\(\s*(?:presets|kits)\b/.test(raw)) {
      if (i < firstBodyLine) firstBodyLine = i;
      let depth = 0;
      let endLine = i;
      let pName = '';
      for (let k = i; k < lines.length; k++) {
        const sLine = wbStripSplCode(lines[k]);
        if (!pName) {
          const nm = /\bname\s*:\s*"([^"]+)"/.exec(lines[k]);
          if (nm) pName = nm[1];
        }
        depth += (sLine.match(/\(/g) || []).length - (sLine.match(/\)/g) || []).length;
        if (depth <= 0 && k >= i) { endLine = k; break; }
        endLine = k;
      }
      const label = pName || ('preset_' + (i + 1));
      methods.push({
        id: 'preset:' + label + ':' + i,
        name: label,
        sig: 'patch "' + label + '"',
        protocol: 'presets',
        startLine: i,
        endLine,
        docStartLine: i,
        line: i + 1,
        lineCount: Math.max(1, endLine - i + 1),
        kind: 'preset',
      });
      i = endLine;
    }
  }

  // Synthesize header / uses block if there is meaningful content above the first def/effect/preset
  const hdrEnd = Math.min(firstBodyLine, lines.length) - 1;
  if (hdrEnd >= 0 && methods.length > 0) {
    let realEnd = hdrEnd;
    while (realEnd >= 0 && lines[realEnd].trim() === '') realEnd--;
    if (realEnd >= 0) {
      methods.unshift({
        id: '__header__',
        name: 'header / uses',
        sig: 'imports & module constants',
        protocol: 'header / uses',
        startLine: 0,
        endLine: realEnd,
        docStartLine: 0,
        line: 1,
        lineCount: realEnd + 1,
        kind: 'header',
      });
    }
  }

  return { protocols: wbBuildProtocols(methods), methods };
}

function wbGetActiveMethod() {
  const id = ui.wb_method || '';
  if (!id) return null;
  return (wbRuntime.parsed.methods || []).find(m => m.id === id) || null;
}

function wbExtractMethodSource(fullCode, method) {
  if (!method) return String(fullCode || '');
  if (method.kind === 'cmd') return method.code || '';
  const lines = String(fullCode || '').replace(/\r\n/g, '\n').split('\n');
  return lines.slice(method.docStartLine, method.endLine + 1).join('\n');
}

function wbSpliceMethod(fullCode, method, newMethodText) {
  const lines = String(fullCode || '').replace(/\r\n/g, '\n').split('\n');
  const nextLines = String(newMethodText || '').replace(/\r\n/g, '\n').split('\n');
  const before = lines.slice(0, method.docStartLine);
  const after = lines.slice(method.endLine + 1);
  return before.concat(nextLines, after).join('\n');
}

function wbComputeEditBuf() {
  if (ui.wb_view_mode === 'full') return wbRuntime.code || '';
  const m = wbGetActiveMethod();
  return m ? wbExtractMethodSource(wbRuntime.code || '', m) : (wbRuntime.code || '');
}

function wbSyncDirtyBadge() {
  const el = document.getElementById('wb-dirty-badge');
  if (!el) return;
  if (wbRuntime.dirty) {
    el.textContent = '● UNSAVED';
    el.className = 'wb-st-dirty on';
  } else {
    el.textContent = '';
    el.className = 'wb-st-dirty';
  }
}

function wbScrollEditorToLine(line1) {
  requestAnimationFrame(() => {
    const ta = document.getElementById('wb-code-area');
    if (!ta) return;
    const text = ta.value || '';
    const lines = text.split('\n');
    const idx = clamp((line1 || 1) - 1, 0, Math.max(0, lines.length - 1));
    let charPos = 0;
    for (let i = 0; i < idx; i++) charPos += lines[i].length + 1;
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 16.5;
    ta.scrollTop = Math.max(0, (idx - 2) * lh);
    try { ta.setSelectionRange(charPos, charPos); } catch (e) {}
  });
}

function wbGetSymbolForXref() {
  const ta = document.getElementById('wb-code-area');
  if (ta) {
    const val = ta.value || '';
    let s = ta.selectionStart | 0;
    let e = ta.selectionEnd | 0;
    if (e > s && e - s <= 48) {
      const sel = val.slice(s, e).trim();
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(sel) && !WB_SPL_KEYWORDS.has(sel)) return sel;
    } else if (document.activeElement === ta && s >= 0 && s <= val.length) {
      let lo = s, hi = s;
      while (lo > 0 && /[A-Za-z0-9_]/.test(val[lo - 1])) lo--;
      while (hi < val.length && /[A-Za-z0-9_]/.test(val[hi])) hi++;
      const word = val.slice(lo, hi);
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(word) && !WB_SPL_KEYWORDS.has(word)) return word;
    }
  }
  const m = wbGetActiveMethod();
  if (m && (m.kind === 'def' || m.kind === 'cmd' || m.kind === 'effect')) return m.name;
  return '';
}

function wbFindXref(kind, sym) {
  const esc = String(sym || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!esc) return { kind, sym: '', hits: [] };
  const defRe = new RegExp('^\\s*def\\s+' + esc + '\\s*\\(');
  const callRe = new RegExp('\\b' + esc + '\\s*\\(');
  const sources = [];
  const seen = new Set();
  const libNames = (window.S88SplBridge && Array.isArray(window.S88SplBridge.LIB_NAMES)) ? window.S88SplBridge.LIB_NAMES : [];
  for (const name of libNames) {
    const src = window.S88SplBridge.getLibSource ? window.S88SplBridge.getLibSource(name) : null;
    if (typeof src === 'string' && src.length) {
      const cat = WB_UI_LIBS.includes(name) ? 'ui' : (WB_MUSIC_LIBS.includes(name) ? 'music' : 'spllib');
      sources.push({ lib: name, cat, text: src });
      seen.add(name);
    }
  }
  if (ui.wb_sel_id && !seen.has(ui.wb_sel_id) && wbRuntime.code) {
    sources.push({ lib: ui.wb_sel_id, cat: ui.wb_cat || 'ui', text: wbRuntime.code });
  }
  const hits = [];
  for (const src of sources) {
    const lines = src.text.replace(/\r\n/g, '\n').split('\n');
    let curDef = '';
    let curDefLine = 0;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const dm = /^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(ln);
      if (dm) { curDef = dm[1]; curDefLine = i; }
      const trimmed = ln.trim();
      if (trimmed.startsWith('#')) continue;
      const hit = kind === 'implementors' ? defRe.test(ln) : (callRe.test(ln) && !defRe.test(ln));
      if (hit) {
        hits.push({
          lib: src.lib,
          cat: src.cat,
          line: i + 1,
          methodId: curDef ? ('def:' + curDef + ':' + curDefLine) : '',
          methodName: curDef || '(top-level)',
          snippet: trimmed.slice(0, 72),
        });
        if (hits.length >= 80) return { kind, sym, hits };
      }
    }
  }
  return { kind, sym, hits };
}

function wbApplyLoadedSource(txt, kind, modId, opts) {
  wbRuntime.code = String(txt || '').replace(/\r\n/g, '\n');
  wbRuntime.origCode = wbRuntime.code;
  wbRuntime.parsed = wbParseModule(wbRuntime.code, kind, modId);
  wbRuntime.symbols = wbExtractSymbols(wbRuntime.code);
  const keepMethod = opts && opts.methodId;
  const targetLine = opts && opts.line;
  ui.wb_proto = '-- all --';
  if (keepMethod && wbRuntime.parsed.methods.some(m => m.id === keepMethod)) {
    ui.wb_method = keepMethod;
    ui.wb_view_mode = (opts && opts.viewMode) || 'method';
  } else if (targetLine && wbRuntime.parsed.methods.length) {
    const hitM = wbRuntime.parsed.methods.find(m => (m.docStartLine + 1) <= targetLine && (m.endLine + 1) >= targetLine);
    if (hitM) { ui.wb_method = hitM.id; ui.wb_view_mode = 'method'; }
    else { ui.wb_method = ''; ui.wb_view_mode = 'full'; }
  } else {
    const firstReal = wbRuntime.parsed.methods.find(m => m.id !== '__header__') || wbRuntime.parsed.methods[0];
    if (firstReal) { ui.wb_method = firstReal.id; ui.wb_view_mode = 'method'; }
    else { ui.wb_method = ''; ui.wb_view_mode = 'full'; }
  }
  wbRuntime.editBuf = wbComputeEditBuf();
  wbRuntime.dirty = false;
  wbRuntime.msg = (opts && opts.msg) || '';
  wbRuntime.err = '';
  scheduleRender();
  if (ui.wb_view_mode === 'full' && targetLine) wbScrollEditorToLine(targetLine);
}

function wbPushLog(k, txt) {
  wbRuntime.replLog.push({ k, txt: String(txt) });
  if (wbRuntime.replLog.length > 160) wbRuntime.replLog.splice(0, wbRuntime.replLog.length - 160);
}

function wbExtractSymbols(text) {
  const out = [];
  const re = /^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/gm;
  let m;
  while ((m = re.exec(text || '')) && out.length < 28) out.push(m[1] + '()');
  return out;
}

function wbBuildMacroScript() {
  const lines = ['# Recorded macro function', 'def my_macro()'];
  if (!wbRuntime.macroSteps.length) lines.push('  # (no steps recorded)');
  for (const st of wbRuntime.macroSteps) lines.push('  # ' + st.do + (st.detail ? ' ' + st.detail : ''));
  lines.push('end');
  return lines.join('\n');
}

function ensureReplSession() {
  if (wbRuntime.replSession || !window.S88Spl) return wbRuntime.replSession;
  wbRuntime.replSession = window.S88Spl.session({
    lib: name => (window.S88SplBridge && window.S88SplBridge.getLibSource ? window.S88SplBridge.getLibSource(name) : null),
    has: () => false,
    check: () => [],
    exec: () => false,
    whyNot: () => 'Read-only in REPL',
    song: () => song() || {},
  });
  return wbRuntime.replSession;
}

const localSamples = { probed: false, enabled: false, cds: [], files: [], loading: false };
let replEngine = null;
let localPreviewCtx = null;

function ensureReplEngine() {
  if (replEngine || !window.S88Repl) return replEngine;
  replEngine = window.S88Repl.create({
    song: () => song(),
    activeTrack: () => ui.active_track || 0,
    setActiveTrack: ti => { ui.active_track = clamp(ti, 0, Math.max(0, (song()?.tracks?.length || 1) - 1)); saveUiStateSync(); },
    selectedSec: () => ui.selected_sec || 0,
    setSelectedSec: k => { ui.selected_sec = k; },
    activePat: ti => {
      if (ui.score_pat != null && ui.score_pat >= 0) return ui.score_pat;
      const tr = song()?.tracks?.[ti];
      return tr && tr.patterns && tr.patterns.length ? 0 : -1;
    },
    setActivePat: pi => { ui.score_pat = pi; },
    isPlaying: () => isPlaying(),
    togglePlay: () => dispatchAction({ do: 'toggle_play' }, null, null),
    undo: () => dispatchAction({ do: 'undo' }, null, null),
    redo: () => dispatchAction({ do: 'redo' }, null, null),
    setTab: v => { ui.tab = v; saveUiStateSync(); },
    dispatch: (ops, label) => { Doc.dispatch(ops, { label }); },
    clearLog: () => { wbRuntime.replLog = []; },
    previewNote: (ti, midi, ms) => previewNote(ti, midi, ms),
    hearNotes: (ti, notes) => {
      const bpm = (song() && song().bpm) || 120;
      const stepMs = (60000 / bpm) / 4;
      (notes || []).slice(0, 16).forEach(nt => {
        setTimeout(() => previewNote(ti, nt.n, Math.max(110, (nt.l || 2) * stepMs * 0.9)), Math.max(0, (nt.s || 0) * stepMs));
      });
    },
    presets: () => {
      const sCur = song();
      const tr = sCur && sCur.tracks && sCur.tracks[ui.active_track || 0];
      const isDrums = !!(tr && tr.mode === 3);
      const list = isDrums ? presetCache.kits : presetCache.patches;
      if (!Array.isArray(list)) {
        try { loadPresetsFor(isDrums); } catch (e) {}
        return [];
      }
      return list;
    },
    applyPreset: (ti, p) => applyPresetToTrack(ti, p),
  });
  return replEngine;
}

async function probeLocalSamples() {
  if (localSamples.probed) return;
  localSamples.probed = true;
  try {
    const res = await fetch('/api/local-samples/cds', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.enabled && Array.isArray(data.cds)) {
      localSamples.enabled = true;
      localSamples.cds = data.cds;
      await searchLocalSamples();
      scheduleRender();
    }
  } catch (e) {}
}

async function searchLocalSamples() {
  if (!localSamples.enabled) return;
  localSamples.loading = true;
  try {
    const params = new URLSearchParams();
    if (ui.local_sample_cd) params.set('cd', ui.local_sample_cd);
    if (ui.local_sample_q) params.set('q', ui.local_sample_q);
    params.set('limit', '120');
    const res = await fetch('/api/local-samples/files?' + params.toString(), { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      localSamples.files = Array.isArray(data.files) ? data.files : [];
    }
  } catch (e) {}
  localSamples.loading = false;
  scheduleRender();
}

async function auditionLocalSample(relPath) {
  try {
    const res = await fetch('/api/local-samples/audio?path=' + encodeURIComponent(relPath));
    if (!res.ok) return;
    const buf = await res.arrayBuffer();
    if (!localPreviewCtx) localPreviewCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (localPreviewCtx.state === 'suspended') await localPreviewCtx.resume();
    const audio = await localPreviewCtx.decodeAudioData(buf.slice(0));
    const src = localPreviewCtx.createBufferSource();
    src.buffer = audio;
    const gain = localPreviewCtx.createGain();
    gain.gain.value = 0.7;
    src.connect(gain);
    gain.connect(localPreviewCtx.destination);
    src.start();
  } catch (e) {
    console.warn('Audition failed:', e);
  }
}

async function loadLocalSampleToTrack(relPath, name) {
  try {
    const res = await fetch('/api/local-samples/audio?path=' + encodeURIComponent(relPath));
    if (!res.ok) return;
    const buf = await res.arrayBuffer();
    const cleanName = String(name || 'SAMPLE').replace(/\.(wav|aiff?)$/i, '').slice(0, 24);
    if (typeof M.importSample !== 'function') {
      showS88Toast('Sample importer unavailable in this host.');
      return;
    }
    const idx = await M.importSample(buf, cleanName);
    if (idx < 0) { showS88Toast('Could not import ' + cleanName); return; }
    const s = song();
    const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s?.tracks?.length || 1) - 1));
    const tr = s && s.tracks[ti];
    if (tr && tr.mode !== 3) {
      const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: cleanName, algo: 11, ops: [] }));
      if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{ type: 'SAMPLE', level: 100 }];
      nextPatch.ops[0] = Object.assign({}, nextPatch.ops[0], { type: 'SAMPLE', sample: idx, level: nextPatch.ops[0].level ?? 100 });
      nextPatch.name = cleanName;
      Doc.dispatch([O.set(['tracks', ti, 'patch'], nextPatch)], { label: 'LOAD SAMPLE ' + cleanName });
    }
    showS88Toast('Loaded ' + cleanName + ' (PCM #' + idx + ') → ' + (tr?.name || 'Track'));
    previewNote(ti, 60, 480);
    scheduleRender();
  } catch (e) {
    console.warn('Load sample failed:', e);
    showS88Toast('Failed to load sample: ' + String(e && e.message || e));
  }
}

let pendingFocusId = null;
let pendingReplScroll = false;
const replAssistState = {
  wb: { open: false, dismissed: false, items: [], idx: -1, baseInput: '' },
  quick: { open: false, dismissed: false, items: [], idx: -1, baseInput: '' },
};

function replCommonPrefix(list) {
  if (!list || !list.length) return '';
  let pref = String(list[0] || '');
  for (let i = 1; i < list.length && pref; i++) {
    const s = String(list[i] || '');
    let k = 0;
    const lim = Math.min(pref.length, s.length);
    while (k < lim && pref[k].toLowerCase() === s[k].toLowerCase()) k++;
    pref = pref.slice(0, k);
  }
  return pref;
}

function applyReplSuggestion(item, fromQuick) {
  if (!item) return;
  const key = fromQuick ? 'quick' : 'wb';
  const st = replAssistState[key];
  const inpId = fromQuick ? 'quick-repl-inp' : 'wb-repl-inp';
  const val = String(item.insert != null ? item.insert : item.label || '');
  if (fromQuick) ui.quick_repl_inp = val;
  else ui.wb_repl_inp = val;
  st.idx = -1;
  st.baseInput = val;
  const el = document.getElementById(inpId);
  if (el) {
    el.value = val;
    try { el.focus({ preventScroll: true }); } catch (e) {}
    try { el.setSelectionRange(val.length, val.length); } catch (e) {}
  }
  updateReplAssist(fromQuick, { open: true, keepIdx: false, raw: val });
}

function updateReplAssist(fromQuick, opts = {}) {
  const key = fromQuick ? 'quick' : 'wb';
  const boxId = fromQuick ? 'quick-repl-assist' : 'wb-repl-assist';
  const inpId = fromQuick ? 'quick-repl-inp' : 'wb-repl-inp';
  const box = document.getElementById(boxId);
  if (!box) return;
  const eng = ensureReplEngine();
  if (!eng || typeof eng.suggest !== 'function') { box.innerHTML = ''; box.classList.remove('has-sugs'); return; }
  const st = replAssistState[key];
  const inpEl = document.getElementById(inpId);
  const raw = opts.raw != null ? String(opts.raw) : String(inpEl ? inpEl.value : (fromQuick ? (ui.quick_repl_inp || '') : (ui.wb_repl_inp || '')));
  const res = eng.suggest(raw);
  const help = res && res.help ? res.help : null;
  const items = opts.items || (res && Array.isArray(res.items) ? res.items : []);
  if (!opts.keepItems) st.items = items;
  if (!opts.keepIdx) st.idx = -1;
  if (opts.open === true) { st.open = true; st.dismissed = false; }
  else if (opts.open === false) { st.open = false; st.dismissed = true; }

  const showSugs = !st.dismissed && (st.open || raw.trim().length > 0) && st.items.length > 0;
  box.classList.toggle('has-sugs', showSugs);
  box.innerHTML = '';

  if (help) {
    const hRow = document.createElement('div');
    hRow.className = 'repl-help-row';
    const badge = document.createElement('span');
    badge.className = 'repl-help-cat';
    badge.textContent = help.cat || 'HELP';
    const syn = document.createElement('span');
    syn.className = 'repl-help-syn';
    syn.textContent = help.syntax || '';
    const desc = document.createElement('span');
    desc.className = 'repl-help-desc';
    desc.textContent = help.desc || '';
    hRow.appendChild(badge);
    if (help.syntax) hRow.appendChild(syn);
    if (help.desc) hRow.appendChild(desc);
    if (help.live) {
      const live = document.createElement('span');
      live.className = 'repl-help-live';
      live.textContent = help.live;
      hRow.appendChild(live);
    }
    box.appendChild(hRow);
  }

  if (showSugs) {
    const list = document.createElement('div');
    list.className = 'repl-sug-list';
    list.setAttribute('role', 'listbox');
    st.items.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repl-sug-item' + (idx === st.idx ? ' active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === st.idx ? 'true' : 'false');
      if (it.desc) btn.title = it.desc;
      const cat = document.createElement('span');
      cat.className = 'repl-sug-cat';
      cat.textContent = it.cat || 'CMD';
      const lbl = document.createElement('span');
      lbl.className = 'repl-sug-lbl';
      lbl.textContent = it.label || it.insert || '';
      btn.appendChild(cat);
      btn.appendChild(lbl);
      if (it.desc) {
        const d = document.createElement('span');
        d.className = 'repl-sug-desc';
        d.textContent = it.desc;
        btn.appendChild(d);
      }
      btn.addEventListener('mousedown', e => {
        e.preventDefault();
        applyReplSuggestion(it, fromQuick);
      });
      list.appendChild(btn);
    });
    box.appendChild(list);
    const activeEl = list.querySelector('.repl-sug-item.active');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      try { activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
    }
  }
}

function handleReplTab(el, fromQuick, shiftKey) {
  const eng = ensureReplEngine();
  if (!eng || typeof eng.suggest !== 'function') return;
  const key = fromQuick ? 'quick' : 'wb';
  const st = replAssistState[key];
  const cur = String(el ? el.value : (fromQuick ? ui.quick_repl_inp : ui.wb_repl_inp) || '');

  // If already cycling through an open suggestion list, step forward/backward
  if (st.open && st.idx >= 0 && st.items.length > 1) {
    st.idx = (st.idx + (shiftKey ? -1 : 1) + st.items.length) % st.items.length;
    const chosen = st.items[st.idx];
    const nextVal = String(chosen.insert != null ? chosen.insert : chosen.label || '');
    if (fromQuick) ui.quick_repl_inp = nextVal;
    else ui.wb_repl_inp = nextVal;
    if (el) {
      el.value = nextVal;
      try { el.setSelectionRange(nextVal.length, nextVal.length); } catch (e) {}
    }
    updateReplAssist(fromQuick, { open: true, keepItems: true, keepIdx: true, raw: nextVal });
    return;
  }

  const res = eng.suggest(cur);
  const items = (res && Array.isArray(res.items)) ? res.items : [];
  if (!items.length) {
    updateReplAssist(fromQuick, { open: true, raw: cur });
    return;
  }
  if (items.length === 1) {
    applyReplSuggestion(items[0], fromQuick);
    return;
  }

  // Multiple matches: expand common prefix first if strictly longer, else enter cycle mode
  const lcp = replCommonPrefix(items.map(i => i.insert || i.label || ''));
  if (!shiftKey && lcp.length > cur.length && lcp.toLowerCase().startsWith(cur.toLowerCase())) {
    if (fromQuick) ui.quick_repl_inp = lcp;
    else ui.wb_repl_inp = lcp;
    st.baseInput = lcp;
    st.items = items;
    st.idx = -1;
    st.open = true;
    if (el) {
      el.value = lcp;
      try { el.setSelectionRange(lcp.length, lcp.length); } catch (e) {}
    }
    updateReplAssist(fromQuick, { open: true, raw: lcp });
    return;
  }

  st.baseInput = cur;
  st.items = items;
  st.idx = shiftKey ? items.length - 1 : 0;
  st.open = true;
  const chosen = items[st.idx];
  const nextVal = String(chosen.insert != null ? chosen.insert : chosen.label || '');
  if (fromQuick) ui.quick_repl_inp = nextVal;
  else ui.wb_repl_inp = nextVal;
  if (el) {
    el.value = nextVal;
    try { el.setSelectionRange(nextVal.length, nextVal.length); } catch (e) {}
  }
  updateReplAssist(fromQuick, { open: true, keepItems: true, keepIdx: true, raw: nextVal });
}

async function runReplLine(rawLine, fromQuick = false) {
  const line = String(rawLine || '').trim();
  if (!line) return;
  const focusId = fromQuick ? 'quick-repl-inp' : 'wb-repl-inp';
  const st = replAssistState[fromQuick ? 'quick' : 'wb'];
  st.open = false; st.dismissed = false; st.idx = -1; st.items = []; st.baseInput = '';
  if (fromQuick) ui.quick_repl_inp = '';
  else ui.wb_repl_inp = '';
  const eng = ensureReplEngine();
  if (!eng) {
    wbPushLog('err', 'REPL engine not loaded.');
    pendingFocusId = focusId;
    pendingReplScroll = true;
    scheduleRender();
    return;
  }
  const res = await eng.run(line, wbPushLog);
  if (res && res.prefill) {
    if (fromQuick) ui.quick_repl_inp = res.prefill;
    else ui.wb_repl_inp = res.prefill;
  }
  wbRuntime.replHist = eng.hist();
  wbRuntime.replHistIdx = wbRuntime.replHist.length;
  pendingFocusId = focusId;
  pendingReplScroll = true;
  scheduleRender();
}

function hydrateNoteEditorStaff() {
  if (!ui.editor || ui.editor.view !== 'staff') return;
  const paper = document.getElementById('ne-staff-paper');
  const abcEl = document.getElementById('ne-staff-abc');
  if (!paper || !window.S88Abc) return;
  const s = song();
  const tr = s && s.tracks && s.tracks[ui.editor.track];
  const pat = tr && ui.editor.pat >= 0 && tr.patterns && tr.patterns[ui.editor.pat];
  if (!pat) { paper.innerHTML = '<div class="wb-staff-empty">No pattern notes yet. Switch to Draw to add notes.</div>'; return; }
  const abc = window.S88Abc.patternToAbc(pat, {
    title: (tr.name || 'Track') + ' · ' + (pat.name || 'Pattern'),
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    bpm: s.bpm || 120,
  });
  if (abcEl) abcEl.textContent = abc;
  let svg = '';
  try {
    if (window.abc2svg && window.S88Abc.renderAbc2Svg) {
      const r = window.S88Abc.renderAbc2Svg(abc, { width: Math.max(640, paper.clientWidth - 28 || 820) });
      if (r && r.svg) svg = r.svg;
    }
    if (!svg && window.S88Abc.engrave) {
      const eng = window.S88Abc.engrave(pat, { width: Math.max(640, paper.clientWidth - 28 || 820), key: s.key || 0, bpm: s.bpm || 120 });
      svg = eng && eng.svg ? eng.svg : '';
    }
  } catch (e) {
    svg = '<div class="wb-staff-empty">Engrave error: ' + String(e) + '</div>';
  }
  wbRuntime.lastSvg = svg;
  paper.innerHTML = svg || '<div class="wb-staff-empty">No renderable notation.</div>';
}

function getScoreActivePat(s, ti) {
  const tr = s && s.tracks && s.tracks[ti];
  if (!tr || !Array.isArray(tr.patterns) || !tr.patterns.length) return { idx: -1, pat: null };
  let pidx = 0;
  if (s.sections && s.sections.length) {
    const sec = s.sections[clamp(ui.selected_sec || 0, 0, s.sections.length - 1)];
    const sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
    if (sc && Array.isArray(sc.pats) && sc.pats[ti] >= 0) pidx = sc.pats[ti];
  }
  if (ui.score_pat != null && ui.score_pat >= 0 && ui.score_pat < tr.patterns.length) pidx = ui.score_pat;
  pidx = clamp(pidx, 0, tr.patterns.length - 1);
  return { idx: pidx, pat: tr.patterns[pidx] };
}

function buildFullScoreAbc(s) {
  const KEY_MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const KEY_MIN = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  const minor = /MIN/i.test(String(s.scale || ''));
  const kName = (minor ? KEY_MIN : KEY_MAJ)[((s.key || 0) % 12 + 12) % 12];
  const lines = [
    'X:1',
    'T:' + String(s.name || 'Stellate 88 Score'),
    'M:4/4',
    'L:1/16',
    'Q:1/4=' + Math.round(s.bpm || 120),
    'K:' + kName,
  ];
  let vn = 0;
  for (let ti = 0; ti < (s.tracks || []).length; ti++) {
    const tr = s.tracks[ti];
    if (!tr) continue;
    const isDrums = tr.mode === 3;
    const { pat } = getScoreActivePat(s, ti);
    if (!pat) continue;
    vn++;
    const raw = window.S88Abc.patternToAbc(pat, {
      key: s.key || 0,
      minor,
      bpm: s.bpm || 120,
      isDrums,
      dynamics: true,
      clef: isDrums ? 'perc' : (ui.score_clef && ui.score_clef !== 'auto' ? ui.score_clef : undefined),
    });
    const rawLines = raw.split('\n');
    const kLine = rawLines.find(l => l.startsWith('K:')) || ('K:' + kName);
    const clefMatch = kLine.match(/clef=\w+/);
    const mapLines = rawLines.filter(l => l.startsWith('%%map ') || l.startsWith('%%voicemap '));
    const body = rawLines.filter(l => !/^[XTMQLK]:/.test(l) && !l.startsWith('%%') && l.trim()).join('\n') || 'z16|';
    lines.push('V:' + vn + ' name="' + String(tr.name || ('Part ' + vn)).replace(/"/g, '') + '"' + (clefMatch ? ' ' + clefMatch[0] : ''));
    for (const ml of mapLines) lines.push(ml);
    lines.push(body);
  }
  return vn ? lines.join('\n') : '';
}

let arrNoteEls = [];
let arrLitNotes = new Set();
let arrLocatedStep = null;

function trackPreferredClef(tr) {
  if (!tr || tr.mode === 3) return 'perc';
  const pitches = [];
  for (const p of (tr.patterns || [])) {
    for (const nt of (p && p.notes) || []) {
      if (nt && Number.isFinite(Number(nt.n))) pitches.push(Number(nt.n));
    }
  }
  if (!pitches.length) return 'treble';
  pitches.sort((a, b) => a - b);
  return pitches[Math.floor(pitches.length / 2)] < 57 ? 'bass' : 'treble';
}

function hydrateArrangeNotation() {
  arrNoteEls = [];
  arrLitNotes = new Set();
  const wrap = appEl.querySelector('.arrange-wrap');
  if (!wrap || ui.arr_notation === false || !window.S88Abc || !window.S88Abc.engraveTimelineStrip) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const minor = /MIN/i.test(String(s.scale || ''));
  const clefs = s.tracks.map(trackPreferredClef);
  wrap.querySelectorAll('.arr-clef-gutter[data-arr-clef-track]').forEach(el => {
    const ti = Number(el.getAttribute('data-arr-clef-track'));
    const tr = s.tracks[ti];
    if (!tr || !window.S88Abc.engraveTimelineGutter) return;
    const g = window.S88Abc.engraveTimelineGutter({
      width: 52, height: 78, space: 7.5,
      clef: clefs[ti], isDrums: tr.mode === 3,
      key: s.key || 0, minor,
    });
    if (g && g.svg) el.innerHTML = g.svg;
  });
  wrap.querySelectorAll('.arr-staff-mount[data-arr-staff]').forEach(el => {
    const parts = (el.getAttribute('data-arr-staff') || '').split(':').map(Number);
    const [ti, , startBar, bars, patIdx] = parts;
    const tr = s.tracks[ti];
    const pat = tr && tr.patterns && tr.patterns[patIdx];
    if (!tr || !pat) return;
    const r = window.S88Abc.engraveTimelineStrip(pat, {
      bars: Math.max(1, bars || 4),
      barWidth: BAR_W,
      height: 78,
      space: 7.5,
      startBar: Math.max(0, startBar || 0),
      key: s.key || 0,
      minor,
      clef: clefs[ti],
      isDrums: tr.mode === 3,
    });
    if (r && r.svg) el.innerHTML = r.svg;
  });
  wrap.querySelectorAll('.arr-note-g[data-abs-s0]').forEach(el => {
    const s0 = Number(el.getAttribute('data-abs-s0'));
    const s1 = Number(el.getAttribute('data-abs-s1'));
    if (Number.isFinite(s0) && Number.isFinite(s1)) arrNoteEls.push({ el, s0, s1 });
  });
}

function hydrateScoreRoom() {
  if (ui.tab !== 'score' && ui.raw_drawer !== 'score') return;
  const s = song();
  if (!s || !s.tracks || !s.tracks.length) return;
  const ti = clamp(ui.active_track || 0, 0, s.tracks.length - 1);
  const tr = s.tracks[ti];
  const { idx: pidx, pat } = getScoreActivePat(s, ti);

  // 1. Engrave crisp ABC 2.2 vector sheet music
  const paper = document.getElementById('score-staff-paper');
  if (paper && window.S88Abc) {
    let abc = '';
    if (ui.score_full) {
      abc = buildFullScoreAbc(s);
    } else if (pat) {
      const isDrums = tr.mode === 3;
      abc = window.S88Abc.patternToAbc(pat, {
        title: (tr.name || 'Part') + ' · ' + (pat.name || 'A'),
        key: s.key || 0,
        minor: /MIN/i.test(String(s.scale || '')),
        bpm: s.bpm || 120,
        isDrums,
        dynamics: true,
        clef: isDrums ? 'perc' : (ui.score_clef && ui.score_clef !== 'auto' ? ui.score_clef : undefined),
      });
    }
    wbRuntime.lastAbc = abc;
    if (ui.score_abc_open && !ui.score_abc_draft) ui.score_abc_draft = abc;
    let svg = '';
    const targetW = Math.max(540, (paper.clientWidth || 900) - 28);
    if (abc) {
      try {
        if (window.abc2svg && window.S88Abc.renderAbc2Svg) {
          const r = window.S88Abc.renderAbc2Svg(abc, { width: targetW });
          if (r && r.svg) svg = r.svg;
        }
        if (!svg && !ui.score_full && pat && window.S88Abc.engrave) {
          const eng = window.S88Abc.engrave(pat, { width: targetW, key: s.key || 0, bpm: s.bpm || 120, isDrums: tr.mode === 3, clef: tr.mode === 3 ? 'perc' : undefined, dynamics: true });
          if (eng && eng.svg) svg = eng.svg;
        }
      } catch (e) {
        svg = '<div class="wb-staff-empty">Notation error: ' + String(e && e.message || e) + '</div>';
      }
    }
    wbRuntime.lastSvg = svg;
    paper.innerHTML = svg || '<div class="wb-staff-empty">No notes yet — click cells in the roll below or type <code>= c4 e g c5</code> in › CMD.</div>';
    paper.onclick = () => {
      if (pat && pat.notes && pat.notes.length) {
        const bpm = s.bpm || 120;
        const stepMs = (60000 / bpm) / 4;
        pat.notes.slice(0, 12).forEach(nt => {
          setTimeout(() => previewNote(ti, nt.n, Math.max(100, (nt.l || 2) * stepMs * 0.85)), Math.max(0, (nt.s || 0) * stepMs));
        });
      }
    };
  }

  // 2. Render synced interactive Piano Roll / Drum Grid
  const stage = document.getElementById('score-roll-stage');
  if (!stage || !pat) return;
  const isDrum = tr.mode === 3;
  const plen = Math.max(16, Math.min(64, pat.len || 16));
  const notes = Array.isArray(pat.notes) ? pat.notes : [];
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const DRUM_NAMES = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
  let rows = [];
  if (isDrum) {
    rows = DRUM_NAMES.map((label, idx) => ({ pitch: idx, label, dark: idx % 2 === 1 }));
  } else {
    let center = 64;
    if (notes.length) {
      const sorted = notes.map(n => n.n).sort((a, b) => a - b);
      center = sorted[Math.floor(sorted.length / 2)];
    }
    const lo = clamp(Math.floor(center - 10), 24, 96);
    const hi = lo + 20;
    for (let p = hi; p >= lo; p--) {
      const pc = p % 12;
      const isBlk = pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
      rows.push({ pitch: p, label: NOTE_NAMES[pc] + (Math.floor(p / 12) - 1), dark: isBlk, isC: pc === 0 });
    }
  }
  const colStyle = `grid-template-columns: 54px repeat(${plen}, minmax(18px, 1fr))`;
  const frag = document.createDocumentFragment();
  const grid = document.createElement('div');
  grid.className = 'sr-grid';
  grid.style.cssText = colStyle;

  // Step ruler
  const corner = document.createElement('div');
  corner.className = 'sr-corner';
  corner.textContent = isDrum ? 'PAD' : 'NOTE';
  grid.appendChild(corner);
  for (let stp = 0; stp < plen; stp++) {
    const hd = document.createElement('div');
    hd.className = 'sr-step-hd' + (stp % 16 === 0 ? ' bar' : stp % 4 === 0 ? ' beat' : '');
    hd.textContent = stp % 4 === 0 ? String(Math.floor(stp / 4) + 1) : '';
    grid.appendChild(hd);
  }

  // Note rows
  const trCol = trackCol(ti);
  for (const row of rows) {
    const lbl = document.createElement('button');
    lbl.type = 'button';
    lbl.className = 'sr-row-lbl' + (row.dark ? ' dark' : '') + (row.isC ? ' is-c' : '');
    lbl.textContent = row.label;
    lbl.onclick = () => previewNote(ti, row.pitch, 240);
    grid.appendChild(lbl);
    for (let stp = 0; stp < plen; stp++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      const hitIdx = notes.findIndex(n => (n.n | 0) === row.pitch && stp >= (n.s | 0) && stp < (n.s | 0) + Math.max(1, n.l | 0));
      const isHead = hitIdx >= 0 && (notes[hitIdx].s | 0) === stp;
      let cls = 'sr-cell' + (row.dark ? ' dark' : '') + (stp % 16 === 0 ? ' bar' : stp % 4 === 0 ? ' beat' : '');
      if (hitIdx >= 0) cls += isHead ? ' on head' : ' on tail';
      cell.className = cls;
      if (hitIdx >= 0) cell.style.setProperty('--note-col', trCol);
      cell.setAttribute('aria-label', `${row.label} step ${stp + 1}`);
      cell.onclick = () => {
        const cur = (song().tracks[ti].patterns[pidx].notes || []).slice();
        const existing = cur.findIndex(n => (n.n | 0) === row.pitch && stp >= (n.s | 0) && stp < (n.s | 0) + Math.max(1, n.l | 0));
        if (existing >= 0) {
          cur.splice(existing, 1);
          Doc.dispatch([O.set(['tracks', ti, 'patterns', pidx, 'notes'], cur)], { label: 'REMOVE NOTE' });
        } else {
          const dur = isDrum ? 1 : clamp(ui.score_dur || 4, 1, 16);
          cur.push({ s: stp, n: row.pitch, l: dur, v: 100 });
          cur.sort((a, b) => a.s - b.s || a.n - b.n);
          Doc.dispatch([O.set(['tracks', ti, 'patterns', pidx, 'notes'], cur)], { label: 'ADD NOTE' });
          previewNote(ti, row.pitch, Math.max(160, dur * 70));
        }
        scheduleRender();
      };
      grid.appendChild(cell);
    }
  }
  frag.appendChild(grid);
  stage.innerHTML = '';
  stage.appendChild(frag);
}

function hydrateWorkbenchWidgets() {
  if (!ui.wb_open && ui.tab !== 'repl') return;
  if (ui.wb_tab === 'repl') {
    const log = document.getElementById('wb-repl-log');
    if (log) log.scrollTop = log.scrollHeight;
  } else if (ui.wb_tab === 'paint') {
    const cvs = document.getElementById('wb-paint-cvs');
    if (cvs) {
      const ctx = cvs.getContext('2d');
      const W = 32, H = 20, px = 10;
      const drawGrid = () => {
        ctx.fillStyle = '#070b12';
        ctx.fillRect(0, 0, cvs.width, cvs.height);
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const c = wbRuntime.paintGrid[y * W + x];
            if (c) { ctx.fillStyle = c; ctx.fillRect(x * px, y * px, px, px); }
          }
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x++) { ctx.beginPath(); ctx.moveTo(x * px, 0); ctx.lineTo(x * px, H * px); ctx.stroke(); }
        for (let y = 0; y <= H; y++) { ctx.beginPath(); ctx.moveTo(0, y * px); ctx.lineTo(W * px, y * px); ctx.stroke(); }
      };
      drawGrid();
      if (!cvs._wbBound) {
        cvs._wbBound = true;
        let drawing = false;
        const paintAt = ev => {
          const r = cvs.getBoundingClientRect();
          const gx = clamp(Math.floor(((ev.clientX - r.left) / r.width) * W), 0, W - 1);
          const gy = clamp(Math.floor(((ev.clientY - r.top) / r.height) * H), 0, H - 1);
          const col = ui.wb_paint_tool === 'erase' ? '' : (ui.wb_paint_col || '#38d9ff');
          wbRuntime.paintGrid[gy * W + gx] = col;
          if (ui.wb_paint_tool === 'mirror') wbRuntime.paintGrid[gy * W + (W - 1 - gx)] = col;
          drawGrid();
        };
        cvs.addEventListener('pointerdown', ev => { drawing = true; paintAt(ev); });
        cvs.addEventListener('pointermove', ev => { if (drawing) paintAt(ev); });
        window.addEventListener('pointerup', () => { drawing = false; });
      }
    }
  } else if (ui.wb_tab === 'labs') {
    const pad = document.getElementById('wb-garden-pad');
    if (pad && !pad._wbBound) {
      pad._wbBound = true;
      let down = false, lastNote = -1;
      const playAt = ev => {
        const r = pad.getBoundingClientRect();
        const nx = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
        const ny = clamp(1 - (ev.clientY - r.top) / Math.max(1, r.height), 0, 1);
        const midi = 48 + Math.round(nx * 36);
        if (midi !== lastNote) {
          lastNote = midi;
          previewNote(clamp(ui.active_track || 0, 0, Math.max(0, (song().tracks || []).length - 1)), midi, Math.round(140 + ny * 260));
        }
      };
      pad.addEventListener('pointerdown', ev => { down = true; lastNote = -1; playAt(ev); });
      pad.addEventListener('pointermove', ev => { if (down) playAt(ev); });
      window.addEventListener('pointerup', () => { down = false; lastNote = -1; });
    }
    const sc = document.getElementById('wb-solar-cvs');
    if (sc) drawSolarFrame(sc);
  }
}

function drawSolarFrame(cvs) {
  const ctx = cvs.getContext('2d');
  const w = cvs.width, h = cvs.height, cx = w * 0.5, cy = h * 0.5;
  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffba33';
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
  const rings = [24, 38, 52], cols = ['#38d9ff', '#34d399', '#a78bfa'], speeds = [1.0, 1.5, 2.25];
  rings.forEach((r, i) => {
    ctx.strokeStyle = 'rgba(154,180,218,0.22)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    const ang = wbRuntime.solarAngle * speeds[i];
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 4.5, 0, Math.PI * 2); ctx.fill();
  });
}
let statusClock = { steps: 0, atMs: 0, bpm: 120, valid: false };
const lastAutoApplied = {};

function getTrackSoundState(ti) {
  const k = String(ti);
  if (!ui.track_sound[k]) {
    ui.track_sound[k] = { pad: 0, op: 0, env: 0, cat: 'ALL', gm_fam: 'ALL', n9_slot: 'A' };
  }
  return ui.track_sound[k];
}

function effectiveRowView(ti) {
  const k = String(ti);
  const ov = ui.row_views && ui.row_views[k];
  if (ov === 'arrange' || ov === 'lanes' || ov === 'ops' || ov === 'sound' || ov === 'mix') return ov;
  return (ui.tab === 'lanes' || ui.tab === 'ops' || ui.tab === 'sound' || ui.tab === 'mix') ? ui.tab : 'arrange';
}

function uniqueLayerKey(layers, op) {
  const used = new Set((layers || []).map(l => l && l.key));
  if (!used.has(op)) return op;
  let n = 2;
  while (used.has(op + '#' + n)) n++;
  return op + '#' + n;
}

function getTrackOpsState(s, ti) {
  const k = String(ti);
  const secs = (s && s.sections) || [];
  const tr = s && s.tracks && s.tracks[ti];
  const isDrums = !!(tr && tr.mode === 3);
  const defaultOps = isDrums ? ['slice', 'dense'] : ['trans', 'stacc'];
  if (!ui.track_ops[k]) {
    let pick = clamp(ui.selected_sec || 0, 0, Math.max(0, secs.length - 1));
    const hasPatAt = idx => {
      const sc = E.sceneOf(s, idx);
      return !!(sc && sc.pats && sc.pats[ti] != null && sc.pats[ti] >= 0);
    };
    if (secs.length && !hasPatAt(pick)) {
      for (let i = 0; i < secs.length; ++i) {
        if (hasPatAt(i)) { pick = i; break; }
      }
    }
    ui.track_ops[k] = {
      sec: pick,
      comb_voice: -1,
      active_layers: defaultOps.map(op => ({ key: op, op, voice: -1 })),
    };
  }
  const st = ui.track_ops[k];
  if (!Array.isArray(st.active_layers) || !st.active_layers.length) {
    if (Array.isArray(st.active_lanes) && st.active_lanes.length) {
      st.active_layers = st.active_lanes.map(op => ({ key: op, op, voice: -1 }));
    } else {
      st.active_layers = defaultOps.map(op => ({ key: op, op, voice: -1 }));
    }
  }
  if (st.comb_voice == null) st.comb_voice = -1;
  if (secs.length) st.sec = clamp(st.sec || 0, 0, secs.length - 1);
  else st.sec = 0;
  return st;
}

function flatDeckOps(isDrums) {
  const deck = SPL.meta.deck || {};
  const cats = isDrums ? ['time', 'order', 'shape'] : ['time', 'pitch', 'order', 'shape'];
  const catNames = { time: 'Time', pitch: 'Pitch', order: 'Order', shape: 'Shape' };
  const out = [];
  for (const cat of cats) {
    const arr = deck[cat] || [];
    for (const item of arr) {
      if (item && item.op) {
        out.push({
          label: item.title || item.l || item.op,
          cat: catNames[cat] || cat,
          sub: item.op,
          op: item.op,
          args: item.args ? Object.assign({}, item.args) : {},
        });
      }
    }
  }
  return out;
}

function clampGridDiv(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 1;
  if (n <= 0.35) return 0.25;
  if (n <= 0.75) return 0.5;
  return clamp(Math.round(n), 1, 32);
}

function gridDesc(div) {
  const d = clampGridDiv(div);
  if (d <= 0.26) return '4 bars/step';
  if (d <= 0.51) return '2 bars/step';
  if (d <= 1.01) return '1 bar/step';
  if (d === 2) return '1/2 note';
  if (d === 3) return '1/2T triplet';
  if (d === 4) return '1/4 beat';
  if (d === 6) return '1/4T triplet';
  if (d === 8) return '1/8 note';
  if (d === 12) return '1/8T triplet';
  if (d === 16) return '1/16 step';
  if (d === 24) return '1/16T triplet';
  if (d >= 32) return '1/32 step';
  return d + '/bar';
}

function noteOnsetsForSection(baseNotes, baseLen, nBars) {
  const span = Math.max(16, baseLen || 16);
  const total = Math.max(16, nBars * 16);
  const seen = new Set();
  const out = [];
  for (let off = 0; off < total; off += span) {
    for (const nt of (baseNotes || [])) {
      if (!nt || nt.s >= span) continue;
      const absS = off + nt.s;
      if (absS >= total) continue;
      const k = Math.round(absS * 4);
      if (!seen.has(k)) { seen.add(k); out.push(absS); }
    }
  }
  return out;
}

function resampleLaneCurve(oldArr, oldDiv, newDiv, nBars, ident) {
  const oDiv = clampGridDiv(oldDiv || 1);
  const nDiv = clampGridDiv(newDiv || 1);
  const total = Math.max(1, Math.ceil(nBars * nDiv));
  const src = Array.isArray(oldArr) && oldArr.length ? oldArr : [ident];
  return Array.from({ length: total }, (_, i) => {
    const srcIdx = Math.min(src.length - 1, Math.floor((i * oDiv) / nDiv));
    return src[srcIdx] != null ? src[srcIdx] : ident;
  });
}

// Host-side caches (kept out of SPL snapshots until needed)
const presetCache = { patches: null, kits: null, loadingPatches: false, loadingKits: false };
const bandState = { ready: false, loading: false, error: null };
const chordLoop = { on: false, progIdx: -1, chordIdx: -1, timer: null, activeNotes: null };
const tfMemory = new Map();
let guideRuntime = null; // { originalSong, workingSong, cands: [{...song, preview}] }
let guideBuildGen = 0;
let proRuntime = null;   // { originalSong, genreSong, roleTracks, progOptions, motifs, sections, secPreview, buildGen }
let tfRuntime = { view: null, splCode: '', customSplDirty: false, gen: 0 };
let homeSplDraft = '';
const voxLyricDrafts = {};
let neLyrFlowDraft = '';

function parseSingleNoteLyric(raw) {
  const txt = String(raw == null ? '' : raw).trim();
  if (!txt) return { w: '', ph: '' };
  if (txt.startsWith('/') && txt.endsWith('/') && txt.length >= 2) {
    return { w: '', ph: txt.slice(1, -1).trim().toUpperCase().slice(0, 64) };
  }
  return { w: txt.slice(0, 24), ph: '' };
}

function syncTrackLyricFromNotes(songObj, trackIdx, patOverrides) {
  const tr = songObj && songObj.tracks && songObj.tracks[trackIdx];
  if (!tr || !Array.isArray(tr.patterns)) return '';
  const pats = tr.patterns;
  const order = [];
  const addP = p => { if (p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
  for (const sec of (songObj.sections || [])) {
    const sc = songObj.scenes && songObj.scenes[sec.scene];
    if (sc && Array.isArray(sc.pats)) addP(sc.pats[trackIdx]);
  }
  addP(clamp(tr.cur || 0, 0, Math.max(0, pats.length - 1)));
  for (let pi = 0; pi < pats.length; pi++) addP(pi);
  const toks = [];
  for (const pIdx of order) {
    const notes = (patOverrides && patOverrides[pIdx]) || (pats[pIdx] && pats[pIdx].notes) || [];
    const steps = [...new Set(notes.map(n => n.s))].sort((a, b) => a - b);
    for (const stp of steps) {
      const top = notes.filter(n => n.s === stp).sort((a, b) => (b.n || 0) - (a.n || 0));
      const picked = top.find(n => (n.ph && n.ph !== '') || (n.w && n.w !== ''));
      if (picked) {
        toks.push(picked.ph ? ('/' + picked.ph + '/') : String(picked.w));
      }
    }
  }
  const joined = toks.join(' ').slice(0, 2000);
  voxLyricDrafts[trackIdx] = joined;
  return joined;
}

function neOrderedNoteIndices(pat) {
  if (!pat || !Array.isArray(pat.notes)) return [];
  const steps = Math.max(16, pat.len || 16);
  return pat.notes
    .map((nt, idx) => ({ idx, s: nt.s | 0, n: nt.n | 0 }))
    .filter(x => x.s < steps)
    .sort((a, b) => (a.s !== b.s ? a.s - b.s : b.n - a.n))
    .map(x => x.idx);
}

function focusNeLyricInput(noteIdx) {
  const tryFocus = (tries) => {
    const inp = document.querySelector(`.ne-lyr-inp[data-lyr-inp="${noteIdx}"]`);
    if (inp) {
      inp.focus();
      try { inp.select(); } catch (_) {}
      if (inp.scrollIntoView) inp.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (tries > 0) {
      setTimeout(() => tryFocus(tries - 1), 24);
    }
  };
  setTimeout(() => tryFocus(4), 16);
}
let initialDemoSong = null;
let saveStatus = 'SAVED';
let saveTimer = null;
let lastDotClick = { progIdx: -1, idx: -1, time: 0 };
let lastLaneTap = { op: '', time: 0 };
let previewChordRelease = null;
let renderGen = 0;
let renderScheduled = false;

const song = () => M.song;
const isPlaying = () => !!(M.transport && M.transport.playing);
const clone = x => JSON.parse(JSON.stringify(x));

// ======================================================================= AUTOMATIC SONG & WORKSPACE PERSISTENCE
const LS_SONG_KEY = 's88.home.song.v1';
const LS_UI_KEY = 's88.home.ui.v1';
const LS_VIDEO_KEY = 's88.home.video.v1';
const IDB_NAME = 'stellate88_home_v1';
const IDB_STORE = 'drafts';

function openDraftDb() {
  return new Promise(resolve => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}

async function idbPutDraft(key, val) {
  const db = await openDraftDb();
  if (!db) return;
  try {
    await new Promise(resolve => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (e) {}
}

async function idbGetDraft(key) {
  const db = await openDraftDb();
  if (!db) return null;
  try {
    return await new Promise(resolve => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const r = tx.objectStore(IDB_STORE).get(key);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    });
  } catch (e) { return null; }
}

function saveUiStateSync() {
  try {
    const tfLayers = {};
    for (const [k, v] of tfMemory.entries()) {
      if (v) tfLayers[k] = v;
    }
    localStorage.setItem(LS_UI_KEY, JSON.stringify({
      tab: ui.tab,
      row_views: ui.row_views,
      compact_all: !!ui.compact_all,
      compact_rows: ui.compact_rows,
      track_sound: ui.track_sound,
      track_ops: ui.track_ops,
      tf_layers: tfLayers,
      active_track: ui.active_track,
      kbd_oct: ui.kbd_oct,
      kbd_open: ui.kbd_open,
      expanded_lanes: ui.expanded_lanes,
      selected_sec: ui.selected_sec,
      sound_tab: ui.sound_tab,
      mix_tab: ui.mix_tab,
      viz_open: !!ui.viz_open,
      viz_mode: ui.viz_mode,
      viz_gen: ui.viz_gen,
      viz_backdrop: ui.viz_backdrop,
      viz_photo: ui.viz_photo,
      viz_scan: ui.viz_scan !== false,
      viz_scope_ov: ui.viz_scope_ov !== false,
      vid_sel_scene: ui.vid_sel_scene,
      vid_sel_obj: ui.vid_sel_obj,
      vid_insp_tab: ui.vid_insp_tab,
      vid_pose_mode: ui.vid_pose_mode,
      vid_sync_playhead: ui.vid_sync_playhead !== false,
    }));
    if (videoRuntime.proj) {
      localStorage.setItem(LS_VIDEO_KEY, JSON.stringify(videoRuntime.proj));
    }
  } catch (e) {}
}

function flushDraftSync() {
  if (!ui.ready || !song()) return;
  saveUiStateSync();
  try {
    const raw = JSON.stringify(song());
    try { localStorage.setItem(LS_SONG_KEY, raw); } catch (e) {}
    idbPutDraft('current_song', raw);
    saveStatus = 'SAVED';
    document.querySelectorAll('.bottom-saved-pill').forEach(el => { el.textContent = 'SAVED'; });
  } catch (e) {}
}

function scheduleSaveDraft() {
  if (!ui.ready || !song()) return;
  saveUiStateSync();
  saveStatus = 'SAVING…';
  document.querySelectorAll('.bottom-saved-pill').forEach(el => { el.textContent = 'SAVING…'; });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushDraftSync();
  }, 220);
}

async function loadSavedDraft() {
  let raw = null;
  try { raw = localStorage.getItem(LS_SONG_KEY); } catch (e) {}
  if (!raw) raw = await idbGetDraft('current_song');
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (parsed && Array.isArray(parsed.tracks) && parsed.tracks.length) {
      return (window.S88Schema && window.S88Schema.migrate) ? window.S88Schema.migrate(parsed) : parsed;
    }
  } catch (e) {}
  return null;
}

function restoreUiState(s) {
  try {
    const raw = localStorage.getItem(LS_UI_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return;
    if (saved.tab === 'arrange' || saved.tab === 'lanes' || saved.tab === 'ops' || saved.tab === 'sound' || saved.tab === 'mix') ui.tab = saved.tab;
    if (saved.row_views && typeof saved.row_views === 'object') {
      const clean = {};
      for (const [k, v] of Object.entries(saved.row_views)) {
        const ti = Number(k);
        if (Number.isInteger(ti) && ti >= 0 && ti < (s.tracks || []).length && (v === 'arrange' || v === 'lanes' || v === 'ops' || v === 'sound' || v === 'mix')) {
          clean[String(ti)] = v;
        }
      }
      ui.row_views = clean;
    }
    if (saved.track_sound && typeof saved.track_sound === 'object') {
      ui.track_sound = Object.assign({}, saved.track_sound);
    }
    if (saved.track_ops && typeof saved.track_ops === 'object') {
      ui.track_ops = Object.assign({}, saved.track_ops);
    }
    if (typeof saved.compact_all === 'boolean') {
      ui.compact_all = saved.compact_all;
    }
    if (saved.compact_rows && typeof saved.compact_rows === 'object') {
      ui.compact_rows = Object.assign({}, saved.compact_rows);
    }
    if (saved.tf_layers && typeof saved.tf_layers === 'object') {
      for (const [k, v] of Object.entries(saved.tf_layers)) {
        if (v && typeof v === 'object' && Array.isArray(v.baseNotes)) {
          if (!v.grids || typeof v.grids !== 'object') v.grids = {};
          tfMemory.set(k, v);
        }
      }
    }
    if (typeof saved.active_track === 'number') ui.active_track = clamp(saved.active_track, 0, Math.max(0, (s.tracks || []).length - 1));
    if (typeof saved.kbd_oct === 'number') ui.kbd_oct = clamp(saved.kbd_oct, 1, 3);
    if (typeof saved.kbd_open === 'boolean') ui.kbd_open = saved.kbd_open;
    if (saved.expanded_lanes && typeof saved.expanded_lanes === 'object') ui.expanded_lanes = Object.assign({}, saved.expanded_lanes);
    if (typeof saved.selected_sec === 'number') ui.selected_sec = clamp(saved.selected_sec, 0, Math.max(0, (s.sections || []).length - 1));
    if (saved.sound_tab && typeof saved.sound_tab === 'object') {
      ui.sound_tab = Object.assign(ui.sound_tab, saved.sound_tab);
      ui.sound_tab.track = clamp(ui.sound_tab.track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
    }
    if (saved.mix_tab && typeof saved.mix_tab === 'object') {
      ui.mix_tab = Object.assign(ui.mix_tab, saved.mix_tab);
      ui.mix_tab.track = clamp(ui.mix_tab.track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
    }
    if (typeof saved.viz_open === 'boolean') ui.viz_open = saved.viz_open;
    if (saved.viz_mode === 'vse' || saved.viz_mode === 'photo' || saved.viz_mode === 'scope') ui.viz_mode = saved.viz_mode;
    if (typeof saved.viz_gen === 'string' && saved.viz_gen) ui.viz_gen = saved.viz_gen;
    if (typeof saved.viz_backdrop === 'string') ui.viz_backdrop = saved.viz_backdrop;
    if (typeof saved.viz_photo === 'string' && saved.viz_photo) ui.viz_photo = saved.viz_photo;
    if (typeof saved.viz_scan === 'boolean') ui.viz_scan = saved.viz_scan;
    if (typeof saved.viz_scope_ov === 'boolean') ui.viz_scope_ov = saved.viz_scope_ov;
    if (typeof saved.vid_sel_scene === 'number') ui.vid_sel_scene = Math.max(0, Math.floor(saved.vid_sel_scene));
    if (typeof saved.vid_sel_obj === 'string') ui.vid_sel_obj = saved.vid_sel_obj;
    if (saved.vid_insp_tab === 'object' || saved.vid_insp_tab === 'trans' || saved.vid_insp_tab === 'scene') ui.vid_insp_tab = saved.vid_insp_tab;
    if (saved.vid_pose_mode === 'start' || saved.vid_pose_mode === 'end') ui.vid_pose_mode = saved.vid_pose_mode;
    if (typeof saved.vid_sync_playhead === 'boolean') ui.vid_sync_playhead = saved.vid_sync_playhead;
    restoreVideoProject();
  } catch (e) {}
}

window.addEventListener('pagehide', flushDraftSync);
window.addEventListener('beforeunload', flushDraftSync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushDraftSync(); });

// ======================================================================= AUDIO & TRANSPORT HELPERS
function stopPlayback() {
  if (isPlaying() && M.stop) M.stop();
}

function togglePlay() {
  const s = song();
  if (!s) return;
  if (isPlaying()) {
    if (M.stop) M.stop();
  } else {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) M.transport.mode = (s.sections && s.sections.length) ? 'SONG' : 'PATTERN';
    if (M.play) M.play();
  }
  scheduleRender();
}

function playFromBar(bar) {
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) M.transport.mode = 'SONG';
    if (M.locate) M.locate({ bar: Math.max(0, bar || 0) });
    if (!isPlaying() && M.play) M.play();
  } catch (e) {}
}

function locateBar(bar) {
  const b = Math.max(0, Math.floor(bar || 0));
  arrLocatedStep = b * 16;
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) {
      M.transport.mode = 'SONG';
      M.transport.posSteps = b * 16;
    }
    statusClock.valid = false;
    if (M.locate) M.locate({ bar: b });
  } catch (e) {}
}

function startLoopRange(spec) {
  const s = song();
  if (!s) return;
  const startBar = Math.max(0, Math.floor(Number(spec.start_bar) || 0));
  const endBar = Math.max(startBar + 1, Math.ceil(Number(spec.end_bar) || (startBar + 1)));
  if (ui.loop && ui.loop.start_bar === startBar && ui.loop.end_bar === endBar) {
    clearLoop();
    try {
      if (!isPlaying()) {
        if (M.start) M.start();
        if (M.transport) M.transport.mode = 'SONG';
        if (M.play) M.play();
      }
    } catch (e) {}
    showS88Toast('Loop off — continuing song');
    return;
  }
  ui.loop = {
    kind: spec.kind || 'bar',
    start_bar: startBar,
    end_bar: endBar,
    label: String(spec.label || ('Bar ' + (startBar + 1))),
    sec: spec.sec != null ? spec.sec : -1,
    bar: spec.bar != null ? spec.bar : startBar,
    chord: spec.chord != null ? spec.chord : -1,
  };
  loopArmedForWrap = false;
  prevLoopBar = -1;
  statusClock.valid = false;
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    // Restart cleanly from Beat 1 of the requested bar/scene/chord immediately
    if (isPlaying() && M.stop) M.stop();
    if (M.transport) M.transport.mode = 'SONG';
    if (M.locate) M.locate({ bar: startBar });
    if (M.play) M.play();
  } catch (e) {}
  scheduleRender();
}

function clearLoop() {
  if (!ui.loop) return;
  const wasArmed = loopArmedForWrap;
  const endBar = ui.loop.end_bar;
  ui.loop = null;
  loopArmedForWrap = false;
  prevLoopBar = -1;
  if (wasArmed && isPlaying() && M.locate) {
    try {
      const tb = totalSongBars(song());
      const nextBar = tb > 0 ? (Math.floor(endBar) % tb) : Math.floor(endBar);
      M.locate({ bar: nextBar });
    } catch (e) {}
  }
  scheduleRender();
}

function projectBars(s) {
  return Math.max(1,s.sections.reduce((sum,sec)=>sum+(sec.bars||4)*(sec.repeat||1),0));
}

function totalSongBars(s) {
  return Math.max(8, (s && s.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0));
}

function cleanAutoPoints(pts) {
  const sorted = (pts || []).map(p => ({
    bar: Math.max(0, Math.round((Number(p.bar) || 0) * 4) / 4),
    val: clamp(Math.round((Number(p.val) || 0) * 1000) / 1000, 0, 1),
    curve: p.curve || 'linear',
  })).sort((a, b) => a.bar - b.bar);
  const out = [];
  for (const p of sorted) {
    if (out.length && Math.abs(out[out.length - 1].bar - p.bar) < 0.08) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

function evalAutoLane(lane, bar) {
  const pts = lane && Array.isArray(lane.points) ? lane.points : [];
  if (!pts.length) return null;
  if (pts.length === 1 || bar <= pts[0].bar) return clamp(Number(pts[0].val) || 0, 0, 1);
  const last = pts[pts.length - 1];
  if (bar >= last.bar) return clamp(Number(last.val) || 0, 0, 1);
  for (let i = 0; i < pts.length - 1; ++i) {
    const a = pts[i], b = pts[i + 1];
    if (bar >= a.bar && bar <= b.bar) {
      const t = clamp((bar - a.bar) / Math.max(1e-6, b.bar - a.bar), 0, 1);
      return clamp(a.val + (b.val - a.val) * t, 0, 1);
    }
  }
  return clamp(Number(last.val) || 0, 0, 1);
}

function findEngineParamIdx(track, paramId) {
  if (!Array.isArray(M.PARAMS)) return -1;
  const pDef = AUTO_PARAMS.find(x => x.id === paramId);
  const want = pDef ? pDef.paramKey : paramId;
  for (let i = 0; i < M.PARAMS.length; ++i) {
    const p = M.PARAMS[i];
    if (!p || p.track !== track) continue;
    const at = Array.isArray(p.at) ? p.at : [];
    const last = at[at.length - 1];
    if (want === 'send0' && at[0] === 'sends' && at[1] === 0) return i;
    if (want === 'send1' && at[0] === 'sends' && at[1] === 1) return i;
    if (want === 'send2' && at[0] === 'sends' && at[1] === 2) return i;
    if (p.id === 't'+(track+1)+'_'+paramId) return i;
    if (last === want || p.id === want) return i;
  }
  return -1;
}

function applyAutomationAtBar(s, bar) {
  if (!s || !Array.isArray(s.automation) || !s.automation.length) return;
  for (const lane of s.automation) {
    if (!lane || lane.on === 0 || lane.on === false || !lane.target) continue;
    const norm = evalAutoLane(lane, bar);
    if (norm == null) continue;
    const ti = lane.target.track | 0;
    const tr = s.tracks && s.tracks[ti];
    const pid = lane.target.param || 'cutoff';
    const pad = (tr && tr.mode === 3 && lane.target.pad != null) ? (lane.target.pad | 0) : -1;
    const pDef = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 };
    const lo = lane.target.lo != null ? lane.target.lo : pDef.lo;
    const hi = lane.target.hi != null ? lane.target.hi : pDef.hi;
    const scaled = Math.round(lo + norm * (hi - lo));
    const key = lane.id + ':' + ti + ':' + pad + ':' + pid;
    if (lastAutoApplied[key] === scaled) continue;
    lastAutoApplied[key] = scaled;
    if (tr && tr.mode === 3 && pad >= 0 && pad < 8 && Array.isArray(pDef.padPath)) {
      setPatchField(ti, pad, pDef.padPath, scaled, 'AUTO PAD', 'auto:' + lane.id, true);
    } else if (tr && tr.mode !== 3 && Array.isArray(pDef.opPath)) {
      setPatchField(ti, 0, pDef.opPath, scaled, 'AUTO EXPR', 'auto:' + lane.id, true);
    } else if (M.ramp) {
      const eIdx = findEngineParamIdx(ti, pid);
      if (eIdx >= 0) M.ramp(eIdx, scaled, 'SMOOTH');
    }
  }
}

function previewTrackIndex(s) {
  const poly = s.tracks.findIndex(t => t && t.mode === 0 && !t.mute);
  if (poly >= 0) return poly;
  const pitched = s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4 && !t.mute);
  if (pitched >= 0) return pitched;
  return Math.max(0, s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4));
}

function previewNote(track, midi, ms = 260) {
  try {
    if (M.start) M.start();
    const sNow = song();
    const zones = sNow && Array.isArray(sNow.zones) && sNow.zones.length ? sNow.zones : null;
    const targets = zones
      ? zones.filter(z => midi >= (z.lo || 0) && midi <= (z.hi == null ? 127 : z.hi)).map(z => z.track)
      : [track];
    const finalTargets = targets.length ? Array.from(new Set(targets)) : [track];
    if (M.noteOn) finalTargets.forEach(t => M.noteOn(t, midi, 104));
    setTimeout(() => { try { if (M.noteOff) finalTargets.forEach(t => M.noteOff(t, midi)); } catch (e) {} }, ms);
  } catch (e) {}
}

function previewChord(ch) {
  const s = song();
  if (!s) return;
  const track = previewTrackIndex(s);
  const notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
  try {
    if (previewChordRelease) previewChordRelease();
    if (M.start) M.start();
    if (M.noteOn) notes.forEach(n => M.noteOn(track, n, 92));
    const timer = setTimeout(() => {
      try { if (M.noteOff) notes.forEach(n => M.noteOff(track, n)); } catch (e) {}
      if (previewChordRelease === release) previewChordRelease = null;
    }, 520);
    const release = () => {
      clearTimeout(timer);
      try { if (M.noteOff) notes.forEach(n => M.noteOff(track, n)); } catch (e) {}
    };
    previewChordRelease = release;
  } catch (e) {}
}

function stopChordLoop(rerender = true) {
  chordLoop.on = false;
  chordLoop.progIdx = -1;
  chordLoop.chordIdx = -1;
  if (chordLoop.timer) { clearTimeout(chordLoop.timer); chordLoop.timer = null; }
  if (chordLoop.activeNotes) {
    try {
      const { track, notes } = chordLoop.activeNotes;
      if (M.noteOff) notes.forEach(n => M.noteOff(track, n));
    } catch (e) {}
    chordLoop.activeNotes = null;
  }
  if (rerender) scheduleRender();
}

function stepChordLoop() {
  if (!chordLoop.on) return;
  const s = song();
  const pr = s && s.progs && s.progs[chordLoop.progIdx];
  if (!pr || !pr.chords || !pr.chords.length) { stopChordLoop(true); return; }
  if (chordLoop.activeNotes) {
    try {
      const { track, notes } = chordLoop.activeNotes;
      if (M.noteOff) notes.forEach(n => M.noteOff(track, n));
    } catch (e) {}
    chordLoop.activeNotes = null;
  }
  chordLoop.chordIdx = (chordLoop.chordIdx + 1) % pr.chords.length;
  const ch = pr.chords[chordLoop.chordIdx];
  const track = previewTrackIndex(s);
  const notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
  try {
    if (M.start) M.start();
    if (M.noteOn) notes.forEach(n => M.noteOn(track, n, 92));
    chordLoop.activeNotes = { track, notes };
  } catch (e) {}
  scheduleRender();
  const bpm = Math.max(40, Math.min(240, s.bpm || 120));
  const ms = Math.max(180, (ch.beats || 4) * (60000 / bpm));
  chordLoop.timer = setTimeout(stepChordLoop, ms);
}

function toggleChordLoop(progIdx) {
  if (chordLoop.on && chordLoop.progIdx === progIdx) { stopChordLoop(true); return; }
  stopChordLoop(false);
  if (isPlaying() && M.stop) M.stop();
  const pr = song().progs[progIdx];
  if (!pr || !pr.chords.length) return;
  chordLoop.on = true;
  chordLoop.progIdx = progIdx;
  chordLoop.chordIdx = -1;
  stepChordLoop();
}

// ======================================================================= PRESETS & BAND LOADING
function neural9DefaultEnv(ca, cb, pa, cat, drive) {
  const cStr = String(cat || '');
  const isPad = /Pad|Granular|FX|Drone|Atmos/i.test(cStr) || ca === 4 || (pa >= 88 && pa <= 95);
  const isBowed = /Strings|Bowed/i.test(cStr) || (ca === 5 && (drive || 0) >= 49) || (pa >= 40 && pa <= 44) || (pa >= 48 && pa <= 51);
  const isChoir = /Vocal|Choir/i.test(cStr) || ca === 7 || (pa >= 52 && pa <= 55);
  const isOrgan = /Organ/i.test(cStr) || (pa >= 16 && pa <= 23);
  const isBass = /Bass/i.test(cStr) || (pa >= 32 && pa <= 39);
  const isLeadOrWind = /Lead|Brass|Winds|Synth/i.test(cStr) || ca === 1 || ca === 3 || ca === 8 || (pa >= 56 && pa <= 87);
  const isPluck = /Bell|Modal|Guitar|Pluck|Piano/i.test(cStr) || ca === 6 || (ca === 5 && (drive || 0) < 49) || (pa >= 0 && pa <= 15) || (pa >= 24 && pa <= 31) || (pa >= 45 && pa <= 47);

  if (isPad) return { a: 140, d: 900, s: 92, r: 850 };
  if (isBowed) return { a: 75, d: 600, s: 92, r: 520 };
  if (isChoir) return { a: 90, d: 600, s: 92, r: 620 };
  if (isOrgan) return { a: 12, d: 200, s: 96, r: 160 };
  if (isBass && !isPluck) return { a: 3, d: 420, s: 78, r: 180 };
  if (isLeadOrWind && !isPluck) return { a: 6, d: 500, s: 88, r: 320 };
  if (isPluck) return { a: 2, d: 1600, s: 22, r: 450 };
  if (ca === 2) return { a: 6, d: 500, s: 88, r: 320 };
  return { a: 4, d: 520, s: 86, r: 300 };
}

async function applyPhysModelPreset(trackIdx, phys) {
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr || !phys) return;
  if (phys.kind === 'ACU') {
    const kit = window.S88ModelKit.build(SPL.meta, SPL.neural9Instrument);
    applyPresetToTrack(trackIdx,await kit.preset(phys.id));
    return;
  }
  const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: phys.name, algo: 11, filter: 0, ops: [] }));
  nextPatch.name = String(phys.name || phys.kind).slice(0, 24);
  nextPatch.algo = 11;
  nextPatch.filter = 0;
  if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
  while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
  nextPatch.ops[0] = Object.assign({}, nextPatch.ops[0], buildPhysOp0FromSpec(phys));
  for (let oi = 1; oi < 4; ++oi) nextPatch.ops[oi] = Object.assign({}, nextPatch.ops[oi], { type: 'OFF' });
  Doc.dispatch([O.set(['tracks', trackIdx, 'patch'], nextPatch)], { label: 'LOAD ' + nextPatch.name });
  previewNote(trackIdx, 60, 650);
}

function buildPhysOp0FromSpec(phys) {
  return window.S88ModelKit.native(phys);
}

// An explicit change from a sampled pad to a circuit. Kit slots retain
// their own decay and space overrides. Sound parameters live in SPL.
function matchDrumDefByName(name, pi, kit) {
  const u = String(name || '').toUpperCase();
  const is808 = u.includes('808');
  const choices = [
    [/\b(KICK|BD)\b|BASS\s*DRUM/, is808 ? 147 : 148],
    [/\b(SNARE|SD)\b/, is808 ? 149 : 150],
    [/\b(CLAP|CP)\b/, 154], [/\b(OPEN|OH)\b/, 156],
    [/\b(HAT|CH|HH|SHAKER|MARACA)\b/, 155], [/TOM/, 151],
    [/\b(CONGA|BONGO)\b/, 152], [/\b(RIM|RS|SIDESTICK|STICK|WOOD|CLAVE)\b/, 153],
    [/COWBELL|\b(CB|BELL)\b/, 158], [/\b(CYMBAL|CRASH|RIDE|GONG)\b/, 157],
  ];
  const match = choices.find(([pattern]) => pattern.test(u));
  if (!match) return kit[pi];
  const prog = match[1];
  return kit.find(d => d.pa === prog) ||
    SPL.meta.n9Recipes.find(r => r.ca === 0 && r.cb === 0 && r.pa === prog && r.pb === prog);
}

// Only new band arrangements get palette and automation defaults. The engine
// compiles every instrument directly, including mixed patches and kit pads.
async function applyBandPalette(songObj, onlyTrack = -1) {
  const arch = genreArchetypeFor(songObj);
  const palette = (songObj.band && songObj.band.palette) || 'classic';
  const useModeledDrums = palette === 'reharm'
    && ['JAZZ_BOSSA', 'SOUL_FUNK_RNB', 'FOLK_COUNTRY_BLUES', 'ROCK_INDIE_METAL', 'CLASSICAL_ORCH'].includes(arch);
  const wantsExpMorph = palette === 'experimental' || palette === 'fusion'
    || ['AMBIENT_DREAM', 'EXPERIMENTAL_IDM', 'TECHNO_RAVE', 'BREAKS_DNB', 'SYNTH_POP_WAVE'].includes(arch);

  for (let ti = 0; ti < songObj.tracks.length; ++ti) {
    if (onlyTrack >= 0 && ti !== onlyTrack) continue;
    const tr = songObj.tracks[ti];
    if (!tr) continue;
    const nmUpper = String((tr.name || '') + ' ' + ((tr.patch && tr.patch.name) || '')).toUpperCase();
    if (tr.mode === 3 && useModeledDrums) {
      const mKit = await buildModeledAcousticKit(arch === 'JAZZ_BOSSA' || /JAZZ|BRUSH/.test(nmUpper));
      if (mKit && mKit.length === 8) {
        tr.kit = mKit;
      }
      continue;
    }
    if (tr.mode !== 3 && wantsExpMorph && ti >= 2 && tr.patch && Array.isArray(tr.patch.ops)) {
      const isVox = /\b(CHOIR|CHORAL|VOX|VOICE|VOCAL|SING|SINGER)\b/.test(nmUpper);
      const isAcousticLead = palette !== 'experimental' && /\b(PIANO|GRAND|VIOLIN|CELLO|FLUTE|SAX|TRUMPET|GUITAR)\b/.test(nmUpper);
      if (!isVox && !isAcousticLead) {
        await applyExperimentalMorphLayer(tr, arch, palette, ti, nmUpper);
      }
    }
  }

  // Seed genre-informed LNE automation lanes on newly built songs (when none exist yet)
  if (!Array.isArray(songObj.automation) || songObj.automation.length === 0) {
    const seeded = seedGenreAutomationLanes(songObj, arch, palette);
    if (seeded.length) {
      songObj.automation = seeded;
    }
  }
}

function genreArchetypeFor(songObj) {
  if (songObj && songObj.band && songObj.band.archetype) return String(songObj.band.archetype);
  const gName = songObj && songObj.band && songObj.band.genre;
  const gObj = gName && M.band && M.band.genre ? M.band.genre(gName) : null;
  if (gObj && M.band && typeof M.band.classifyArchetype === 'function') {
    return M.band.classifyArchetype(gObj);
  }
  const nm = String((gName || (songObj && songObj.name) || '')).toUpperCase();
  if (/JAZZ|BOSSA|SWING|BEBOP/.test(nm)) return 'JAZZ_BOSSA';
  if (/AMBIENT|DRONE|DREAM|CHILL|DOWNTEMPO/.test(nm)) return 'AMBIENT_DREAM';
  if (/ACID|HOUSE|DISCO|GARAGE/.test(nm)) return 'HOUSE_ACID';
  if (/TECHNO|TRANCE|RAVE/.test(nm)) return 'TECHNO_RAVE';
  if (/DUB|REGGAE|SKA|SALSA|SAMBA/.test(nm)) return 'DUB_REGGAE_LATIN';
  if (/IDM|GLITCH|EXPERIMENTAL|HYPERPOP/.test(nm)) return 'EXPERIMENTAL_IDM';
  if (/DRUM\+BASS|JUNGLE|BREAK/.test(nm)) return 'BREAKS_DNB';
  if (/SYNTHWAVE|SYNTHPOP|NEW WAVE|CITY POP/.test(nm)) return 'SYNTH_POP_WAVE';
  if (/SOUL|FUNK|R&B|GOSPEL/.test(nm)) return 'SOUL_FUNK_RNB';
  if (/ORCHEST|CLASSICAL|BAROQUE|CHORALE|SYMPHON/.test(nm)) return 'CLASSICAL_ORCH';
  if (/LO-FI|HIP|BOOM BAP|TRAP|DRILL|GRIME/.test(nm)) return 'HIPHOP_LOFI';
  if (/ROCK|METAL|PUNK|INDIE|SURF/.test(nm)) return 'ROCK_INDIE_METAL';
  if (/FOLK|COUNTRY|BLUES|CELTIC|FLAMENCO|FADO/.test(nm)) return 'FOLK_COUNTRY_BLUES';
  return 'WORLD_TRAD';
}

async function buildModeledAcousticKit(isJazz) {
  const defs = isJazz
    ? [
        { name: 'JAZZ KICK',   prog: 159, level: 90, pan: 0,   posY: 50, posZ: 44, damp: 54, snap: 52, cons: 54, breath: 24, d: 340 },
        { name: 'JAZZ SNARE',  prog: 161, level: 86, pan: -4,  posY: 56, posZ: 64, damp: 50, snap: 66, cons: 62, breath: 28, d: 280 },
        { name: 'BRUSH SNARE', prog: 163, level: 82, pan: -6,  posY: 58, posZ: 62, damp: 56, snap: 52, cons: 58, breath: 34, d: 300 },
        { name: 'JAZZ HAT',    prog: 167, level: 78, pan: 16,  posY: 50, posZ: 52, damp: 24, snap: 64, cons: 68, breath: 22, d: 140 },
        { name: 'OPEN HAT',    prog: 168, level: 80, pan: 18,  posY: 50, posZ: 56, damp: 72, snap: 58, cons: 66, breath: 32, d: 460 },
        { name: 'JAZZ TOM',    prog: 164, level: 84, pan: 12,  posY: 52, posZ: 48, damp: 58, snap: 56, cons: 56, breath: 26, d: 380 },
        { name: 'SIDE STICK',  prog: 166, level: 82, pan: -10, posY: 54, posZ: 50, damp: 32, snap: 72, cons: 66, breath: 20, d: 160 },
        { name: 'JAZZ RIDE',   prog: 169, level: 82, pan: 22,  posY: 46, posZ: 58, damp: 70, snap: 54, cons: 70, breath: 36, d: 680 },
      ]
    : [
        { name: 'ROOM KICK',   prog: 160, level: 90, pan: 0,   posY: 48, posZ: 46, damp: 58, snap: 58, cons: 56, breath: 30, d: 380 },
        { name: 'ROOM SNARE',  prog: 162, level: 88, pan: -4,  posY: 52, posZ: 70, damp: 54, snap: 72, cons: 64, breath: 34, d: 320 },
        { name: 'SIDE STICK',  prog: 166, level: 80, pan: -8,  posY: 54, posZ: 50, damp: 30, snap: 72, cons: 64, breath: 22, d: 160 },
        { name: 'JAZZ HAT',    prog: 167, level: 76, pan: 16,  posY: 50, posZ: 54, damp: 22, snap: 66, cons: 68, breath: 24, d: 130 },
        { name: 'OPEN HAT',    prog: 168, level: 78, pan: 18,  posY: 50, posZ: 58, damp: 74, snap: 60, cons: 66, breath: 34, d: 480 },
        { name: 'FLOOR TOM',   prog: 165, level: 84, pan: 16,  posY: 48, posZ: 50, damp: 64, snap: 58, cons: 52, breath: 32, d: 460 },
        { name: 'JAZZ TOM',    prog: 164, level: 84, pan: -12, posY: 52, posZ: 48, damp: 56, snap: 58, cons: 58, breath: 28, d: 360 },
        { name: 'AC CRASH',    prog: 170, level: 80, pan: -20, posY: 52, posZ: 64, damp: 80, snap: 60, cons: 72, breath: 42, d: 880 },
      ];
  const kit = [];
  for (const d of defs) {
    const instObj = await SPL.neural9Instrument(0, 0, d.prog, d.prog);
    if (!instObj) return null;
    kit.push({
      name: d.name, algo: 11, filter: 0, cut: 127, res: 0, drive: 0, grit: 0,
      keytrack: 0, fenv: 0, menv: { a: 1, d: d.d, s: 0, r: 120 },
      glide: 0, glideMode: 0, accent: 50, panMode: 0, width: 100,
      bits: 16, rate: 0, crush: 0, age: 0, level: d.level, note: 60, choke: 0,
      speech: { rate: 100, size: 100, vib: 30, glide: 35 },
      lfo: [], mod: [],
      ops: [
        {
          type: 'BUILT', inst: instObj, level: 100, pan: d.pan, coarse: 0, fine: 0,
          fixed: 0, hz: 440, ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 68,
          pos: 0, posY: d.posY, posZ: d.posZ, damp: d.damp, snap: d.snap, cons: d.cons, breath: d.breath,
          pw: 50, fb: 50, env: { a: 1, d: d.d, s: 0, r: 120 },
        },
        { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' },
      ],
    });
  }
  return kit;
}

async function applyExperimentalMorphLayer(tr, arch, palette, ti, nmUpper) {
  const cubeChoices = {
    AMBIENT_DREAM:    { cubeA: 35, coreB: 4, progB: 46, cubeB: 0,  matMode: 1, matAmt: 22 }, // VOWEL CUBE + Grain
    EXPERIMENTAL_IDM: { cubeA: 36, coreB: 8, progB: 11, cubeB: 0,  matMode: 5, matAmt: 32 }, // ANALOG CUBE + West Coast fold
    TECHNO_RAVE:      { cubeA: 36, coreB: 6, progB: 14, cubeB: 0,  matMode: 2, matAmt: 24 }, // ANALOG CUBE + Modal ring
    BREAKS_DNB:       { cubeA: 39, coreB: 8, progB: 80, cubeB: 0,  matMode: 1, matAmt: 28 }, // ORGAN CUBE + West Coast
    SYNTH_POP_WAVE:   { cubeA: 36, coreB: 10, progB: 3, cubeB: 0,  matMode: 0, matAmt: 0  }, // ANALOG CUBE + ADD B3
    JAZZ_BOSSA:       { cubeA: 58, coreB: 4, progB: 11, cubeB: 0,  matMode: 0, matAmt: 0  }, // GRAND CUBE + Grain vibes
    SOUL_FUNK_RNB:    { cubeA: 39, coreB: 10, progB: 4, cubeB: 0,  matMode: 0, matAmt: 0  }, // ORGAN CUBE + ADD Organ
  };
  const cfg = cubeChoices[arch] || { cubeA: 36, coreB: 4, progB: 46, cubeB: 0, matMode: 1, matAmt: 24 };
  const isPad = ti === 2 || /PAD|KEYS|CHORD|STRING|ORGAN|PIANO/.test(nmUpper);
  const instA = await SPL.neural9Instrument(11, 11, 0, 0);
  const instB = await SPL.neural9Instrument(cfg.coreB, cfg.coreB, cfg.progB, cfg.progB);
  if (!instA || !instB) return false;
  const ddA = instA.parts && instA.parts.find(pt => pt && pt.kind === 'ddsp');
  if (ddA) {
    ddA.set = Object.assign({}, ddA.set || {}, {
      coreA: 11, coreB: 11, cubeIdx: cfg.cubeA, pcmA: -1, pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0,
    });
  }
  const ddB = instB.parts && instB.parts.find(pt => pt && pt.kind === 'ddsp');
  if (ddB && cfg.coreB === 11) {
    ddB.set = Object.assign({}, ddB.set || {}, { coreA: 11, coreB: 11, cubeIdx: cfg.cubeB });
  }
  const np = clone(tr.patch);
  np.algo = 11;
  if (!Array.isArray(np.ops)) np.ops = [];
  while (np.ops.length < 4) np.ops.push({ type: 'OFF', level: 0 });
  const envA = isPad ? { a: 28, d: 800, s: 88, r: 520 } : { a: 6, d: 600, s: 78, r: 360 };
  const envB = isPad ? { a: 45, d: 950, s: 84, r: 640 } : { a: 12, d: 750, s: 72, r: 420 };
  np.ops[0] = {
    type: 'BUILT', inst: instA, level: 96, pan: -14, coarse: 0, fine: 0, fixed: 0, hz: 440,
    ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 55,
    pos: 0, posY: 60, posZ: 62, damp: 50, snap: 24, cons: 66, breath: 44, pw: 50, fb: 50, env: envA,
  };
  np.ops[1] = {
    type: 'BUILT', inst: instB, level: 82, pan: 14, coarse: 0, fine: 6, fixed: 0, hz: 440,
    ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
    pos: 0, posY: 54, posZ: 56, damp: 58, snap: 28, cons: 62, breath: 52, pw: 50, fb: 50, env: envB,
  };
  np.ops[2] = { type: 'OFF', level: 0 };
  np.ops[3] = { type: 'OFF', level: 0 };
  np.lfo = [
    { shape: 0, rate: 18, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 },
    { shape: 1, rate: 11, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 },
    { shape: 0, rate: 7,  div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 },
  ];
  np.mod = [
    { src: 2,  dst: 'OP A TABLE Y', amt: 62, via: 0 },
    { src: 3,  dst: 'OP A TABLE Z', amt: 52, via: 0 },
    { src: 12, dst: 'OP A DAMP',    amt: 42, via: 0 },
  ];
  np.n9Mat = (palette === 'experimental' && cfg.matMode > 0) ? [[1, 0, cfg.matMode, cfg.matAmt]] : [];
  tr.patch = np;
  tr.vecOn = 1;
  tr.vecX = 46;
  tr.vecY = 50;
  tr.vecOrbit = 1;
  return true;
}

function seedGenreAutomationLanes(songObj, arch, palette) {
  if (!songObj || !Array.isArray(songObj.tracks) || !Array.isArray(songObj.sections) || !songObj.sections.length) return [];
  const totalBars = Math.max(8, songObj.sections.reduce((acc, sc) => acc + (sc.bars || 4) * (sc.repeat || 1), 0));
  const melodicIdx = songObj.tracks.findIndex((t, i) => t && t.mode !== 3 && i >= 2);
  const tKeys = melodicIdx >= 0 ? melodicIdx : songObj.tracks.findIndex(t => t && t.mode !== 3);
  if (tKeys < 0) return [];
  const tLead = (songObj.tracks.length - 1 !== tKeys && songObj.tracks[songObj.tracks.length - 1].mode !== 3)
    ? songObj.tracks.length - 1
    : tKeys;
  const pDef = id => AUTO_PARAMS.find(p => p.id === id);
  const mkLane = (idx, paramId, track, pts) => {
    const pd = pDef(paramId);
    if (!pd || track < 0) return null;
    return {
      id: 'auto_' + (idx + 1),
      name: pd.label,
      target: { track, param: pd.id, label: pd.label.slice(0, 24), k: 0, lo: pd.lo, hi: pd.hi, module: '', knob: '' },
      mode: 'override',
      on: 1,
      points: pts.map(p => ({ bar: clamp(Number(p[0].toFixed(2)), 0, totalBars), val: clamp(Number(p[1].toFixed(3)), 0, 1), curve: p[2] || 'smooth' })),
    };
  };
  const b1 = totalBars * 0.25, b2 = totalBars * 0.50, b3 = totalBars * 0.75;
  const out = [];
  if (palette === 'experimental' || arch === 'AMBIENT_DREAM' || arch === 'EXPERIMENTAL_IDM') {
    out.push(mkLane(0, 'n9_matter', tKeys, [[0, 0.18, 'smooth'], [b1, 0.72, 'smooth'], [b2, 0.34, 'smooth'], [b3, 0.88, 'smooth'], [totalBars, 0.22, 'smooth']]));
    out.push(mkLane(1, 'n9_drive',  tKeys, [[0, 0.30, 'smooth'], [b1, 0.58, 'smooth'], [b2, 0.82, 'smooth'], [b3, 0.42, 'smooth'], [totalBars, 0.28, 'smooth']]));
    out.push(mkLane(2, 'n9_bright', tLead, [[0, 0.42, 'smooth'], [b2, 0.84, 'smooth'], [b3, 0.90, 'smooth'], [totalBars, 0.46, 'smooth']]));
  } else if (arch === 'HOUSE_ACID' || arch === 'TECHNO_RAVE' || arch === 'BREAKS_DNB' || arch === 'SYNTH_POP_WAVE') {
    out.push(mkLane(0, 'cutoff',    tKeys, [[0, 0.34, 'linear'], [b1, 0.78, 'linear'], [b2, 0.52, 'smooth'], [b3, 0.92, 'linear'], [totalBars, 0.36, 'linear']]));
    out.push(mkLane(1, 'n9_matter', tLead, [[0, 0.26, 'smooth'], [b1, 0.68, 'smooth'], [b2, 0.44, 'smooth'], [b3, 0.86, 'smooth'], [totalBars, 0.30, 'smooth']]));
    out.push(mkLane(2, 'sendA',     tKeys, [[0, 0.22, 'linear'], [b1 - 1, 0.62, 'linear'], [b1, 0.28, 'step'], [b3 - 1, 0.68, 'linear'], [totalBars, 0.40, 'smooth']]));
  } else if (arch === 'DUB_REGGAE_LATIN') {
    out.push(mkLane(0, 'sendB',  tKeys, [[0, 0.18, 'step'], [b1 - 1, 0.78, 'step'], [b1, 0.22, 'step'], [b2 - 1, 0.82, 'step'], [b2, 0.20, 'step'], [b3 - 1, 0.80, 'step'], [totalBars, 0.35, 'smooth']]));
    out.push(mkLane(1, 'cutoff', tKeys, [[0, 0.56, 'smooth'], [b1, 0.74, 'smooth'], [b2, 0.48, 'smooth'], [b3, 0.78, 'smooth'], [totalBars, 0.52, 'smooth']]));
  } else {
    out.push(mkLane(0, 'n9_bright', tLead, [[0, 0.48, 'smooth'], [b1, 0.72, 'smooth'], [b2, 0.60, 'smooth'], [b3, 0.82, 'smooth'], [totalBars, 0.46, 'smooth']]));
    out.push(mkLane(1, 'n9_matter', tKeys, [[0, 0.42, 'smooth'], [b1, 0.64, 'smooth'], [b2, 0.50, 'smooth'], [b3, 0.70, 'smooth'], [totalBars, 0.44, 'smooth']]));
    out.push(mkLane(2, 'n9_space',  tKeys, [[0, 0.30, 'smooth'], [b2, 0.56, 'smooth'], [b3, 0.62, 'smooth'], [totalBars, 0.36, 'smooth']]));
  }
  return out.filter(Boolean);
}

function seedGenreOpsLanes(songObj) {
  if (!songObj || !Array.isArray(songObj.tracks) || !Array.isArray(songObj.sections) || !songObj.sections.length) return;
  const arch = genreArchetypeFor(songObj);
  const tDrum = songObj.tracks.findIndex(t => t && t.mode === 3);
  const tLead = songObj.tracks.length - 1;
  const key = (ti, op, slot, label) => {
    const opsSt = getTrackOpsState(songObj, ti);
    if (!opsSt.active_layers.some(l => l.op === op)) {
      opsSt.active_layers.push({ key: op + ':' + slot, op, voice: -1, label });
    }
  };
  if (tDrum >= 0) {
    if (arch === 'JAZZ_BOSSA' || arch === 'SOUL_FUNK_RNB' || arch === 'FOLK_COUNTRY_BLUES') {
      key(tDrum, 'human', 0, 'Humanize');
    } else if (arch === 'HOUSE_ACID' || arch === 'TECHNO_RAVE' || arch === 'BREAKS_DNB') {
      key(tDrum, 'ratch', 0, 'Ratchet');
    }
  }
  if (tLead >= 0 && songObj.tracks[tLead] && songObj.tracks[tLead].mode !== 3) {
    if (arch === 'AMBIENT_DREAM' || arch === 'CLASSICAL_ORCH') {
      key(tLead, 'stretch', 0, 'Stretch');
    } else if (arch === 'EXPERIMENTAL_IDM' || arch === 'DUB_REGGAE_LATIN') {
      key(tLead, 'echo', 0, 'Note Echo');
    } else {
      key(tLead, 'vel', 0, 'Velocity');
    }
  }
}

function loadPresetsFor(isDrums) {
  const key = isDrums ? 'kits' : 'patches';
  const loadKey = isDrums ? 'loadingKits' : 'loadingPatches';
  if (presetCache[key] || presetCache[loadKey]) return;
  presetCache[loadKey] = true;
  fetch('presets/' + key + '.json')
    .then(r => r.json())
    .then(data => {
      presetCache[key] = Array.isArray(data) ? data : (data.kits || data.patches || []);
      presetCache[loadKey] = false;
      scheduleRender();
    })
    .catch(() => { presetCache[loadKey] = false; });
}

async function ensureBandReady() {
  if (bandState.ready) { await SPL.ensureReady(); return true; }
  if (bandState.loading) {
    while (bandState.loading) await new Promise(r => setTimeout(r, 40));
    return bandState.ready;
  }
  const B = M && M.band;
  if (!B || typeof B.build !== 'function') {
    bandState.error = 'Band composer (stellate.js) is not loaded.';
    return false;
  }
  bandState.loading = true;
  try {
    const [genresDoc, castDoc, patchesDoc, kitsDoc] = await Promise.all([
      fetch('genres.json').then(r => r.json()),
      fetch('cast.json').then(r => r.json()),
      fetch('presets/patches.json').then(r => r.json()),
      fetch('presets/kits.json').then(r => r.json()),
      SPL.ensureReady(),
    ]);
    B.setGenres(genresDoc);
    if (B.setCast) B.setCast(castDoc);
    B.usePresets({ patches: patchesDoc, kits: kitsDoc });
    bandState.ready = true;
    bandState.error = null;
    return true;
  } catch (e) {
    bandState.error = String((e && e.message) || e);
    return false;
  } finally {
    bandState.loading = false;
  }
}

// ======================================================================= DOC & SONG MUTATIONS
function syncChordTextOps(s0, ops) {
  const s1 = O.applyAll(s0, ops);
  const first = s1.progs && s1.progs[0];
  if (!first) return ops;
  const text = H.toText(first.chords);
  const bars = clamp(Math.round(((first.chords[0] || {}).beats || 8) / 4), 1, 16);
  if (s1.prog && s1.prog.text === text && s1.prog.bars === bars) return ops;
  return ops.concat([O.set(['prog'], { text, bars })]);
}

function chordLetters(ch, s) {
  const pc = M.chordPcs ? M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR') : null;
  const names = H.rootNames ? H.rootNames(s, ch.root) : H.ROOTS;
  const root = pc ? names[pc.root] : (ch.root || 'C');
  const q = ch.q || (pc && pc.tones.includes(3) && !pc.tones.includes(4) ? 'MIN' : 'MAJ');
  return H.name({ root, q, inv: ch.inv, bass: ch.bass }, s);
}

function dispatchQuiet(ops, opts) {
  ui.suppressRender = true;
  try { return Doc.dispatch(ops, opts); } finally { ui.suppressRender = false; }
}

function activePatchFor(tr, padIdx) {
  if (!tr) return null;
  return tr.mode === 3 ? (tr.kit && tr.kit[padIdx]) || null : tr.patch || null;
}

function setPatchField(trackIdx, padIdx, relPath, value, label, mergeKey, quiet = false) {
  const tr = song().tracks[trackIdx];
  if (!tr) return;
  const base = tr.mode === 3 ? ['tracks', trackIdx, 'kit', padIdx] : ['tracks', trackIdx, 'patch'];
  const ops = [O.set(base.concat(relPath), value)];
  const opts = mergeKey ? { label, merge: mergeKey } : { label };
  if (quiet) dispatchQuiet(ops, opts);
  else Doc.dispatch(ops, opts);
}

function applyPresetToTrack(trackIdx, preset) {
  const s = song();
  const tr = s.tracks[trackIdx];
  if (!tr || !preset) return;
  const ops = [];
  if (tr.mode === 3) {
    const kit = clone(preset.kit || preset.pads || preset);
    if (Array.isArray(kit)) {
      ops.push(O.set(['tracks', trackIdx, 'kit'], kit));
      if (preset.name) ops.push(O.set(['tracks', trackIdx, 'name'], String(preset.name).slice(0, 24)));
    }
  } else {
    const patch = clone(preset.patch || preset);
    if (preset.name && !patch.name) patch.name = preset.name;
    ops.push(O.set(['tracks', trackIdx, 'patch'], patch));
    if (preset.name) ops.push(O.set(['tracks', trackIdx, 'name'], String(preset.name).slice(0, 24)));
  }
  if (ops.length) {
    Doc.dispatch(ops, { label: 'LOAD PRESET ' + (preset.name || '') });
    previewNote(trackIdx, tr.mode === 3 ? (ui.sound_editor ? ui.sound_editor.pad : 0) : 60, 340);
  }
}

const SECTIONS_MAX = 512;
const BARS_MAX = 64;

function insertSceneAt(at, opts = {}) {
  const s = song();
  const maxScenes = E.MAX_SCENES || E.SCENES_MAX || 64;
  if (s.sections.length >= SECTIONS_MAX || s.scenes.length >= maxScenes) return;
  const idx = clamp(at, 0, s.sections.length);
  const used = new Set((s.scenes || []).map(x => String(x.name || '').toUpperCase()));
  let sceneName = opts.name;
  if (!sceneName) {
    let n = (s.scenes || []).length + 1;
    while (used.has('SCENE ' + n)) n++;
    sceneName = 'SCENE ' + n;
  }
  const id = E.newSceneId ? E.newSceneId(s) : ('s' + (s.scenes.length + 1));
  const color = 't' + ((s.scenes || []).length % 8);
  const refSec = s.sections[Math.min(Math.max(0, idx - 1), Math.max(0, s.sections.length - 1))];
  const refSc = refSec && s.scenes.find(x => x.id === refSec.scene);
  const progId = (refSc && refSc.prog) || (s.progs && s.progs[0] && s.progs[0].id) || '';
  const pats = opts.blank !== false
    ? s.tracks.map(() => -1)
    : s.tracks.map(t => (t.mute ? -1 : (t.cur || 0)));
  const newScene = { id, name: sceneName.slice(0, 16), color, pats, prog: progId };
  const bars = clamp(Math.round(opts.bars || 4), 1, BARS_MAX);
  const ops = [
    O.insert(['scenes'], s.scenes.length, newScene),
    O.insert(['sections'], idx, { scene: id, bars, repeat: 1 }),
  ];
  if (Doc.dispatch(ops, { label: 'INSERT SCENE' })) {
    ui.selected_sec = idx;
    saveUiStateSync();
  }
}

function duplicateScene(secIdx) {
  const s = song();
  if (!s.sections[secIdx] || s.sections.length >= SECTIONS_MAX) return;
  const ops = E.copySection(s, secIdx);
  if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE SCENE' })) {
    ui.selected_sec = secIdx + 1;
    saveUiStateSync();
  }
}

function removeScene(secIdx) {
  const s = song();
  if (!s.sections[secIdx]) return;
  if (ui.editor && ui.editor.sec === secIdx) ui.editor = null;
  if (ui.cell_pop && ui.cell_pop.sec === secIdx) ui.cell_pop = null;
  if (ui.chord_pop && ui.chord_pop.sec === secIdx) { stopChordLoop(false); ui.chord_pop = null; }
  const ops = E.removeSection(s, secIdx);
  if (ops.length && Doc.dispatch(ops, { label: 'ERASE SCENE' })) {
    ui.selected_sec = clamp(secIdx, 0, Math.max(0, song().sections.length - 1));
  }
}

function moveScene(from, to, dragId) {
  const s = song();
  if (from === to || !s.sections[from] || to < 0 || to >= s.sections.length) return false;
  const ops = E.moveSection(s, from, to);
  if (!ops.length) return false;
  const ok = Doc.dispatch(ops, { label: 'REORDER SCENES', merge: dragId ? 'move:' + dragId : undefined });
  if (ok) {
    ui.selected_sec = to;
    if (ui.editor) {
      if (ui.editor.sec === from) ui.editor.sec = to;
      else if (from < ui.editor.sec && to >= ui.editor.sec) ui.editor.sec -= 1;
      else if (from > ui.editor.sec && to <= ui.editor.sec) ui.editor.sec += 1;
    }
  }
  return ok;
}

function resizeScene(secIdx, newBars, dragId) {
  const s = song();
  const sec = s.sections[secIdx];
  if (!sec) return false;
  const bars = clamp(Math.round(newBars), 1, BARS_MAX);
  if (bars === (sec.bars || 4)) return false;
  const ops = E.sectionBars(s, secIdx, bars);
  if (!ops.length) return false;
  return Doc.dispatch(ops, { label: 'SCENE LENGTH', merge: dragId ? 'resize:' + dragId : undefined });
}

function modulateSong(nextKey, nextScale) {
  const s = song();
  const k = mod(nextKey | 0, 12);
  const scName = nextScale || s.scale || 'MAJOR';
  if (k === (s.key || 0) && scName === (s.scale || 'MAJOR')) return;
  const oldKey = s.key || 0;
  let delta = k - oldKey;
  if (delta > 6) delta -= 12;
  if (delta < -6) delta += 12;
  const ops = [];
  if (k !== oldKey) ops.push(O.set(['key'], k));
  if (scName !== (s.scale || 'MAJOR')) ops.push(O.set(['scale'], scName));
  if (delta !== 0) {
    s.tracks.forEach((tr, ti) => {
      if (!tr || tr.mode === 3 || tr.mode === 4) return;
      tr.patterns.forEach((pat, pi) => {
        if (!pat || !pat.notes || !pat.notes.length) return;
        const moved = pat.notes.map(nt => Object.assign({}, nt, { n: clamp((nt.n | 0) + delta, 24, 108) }));
        ops.push(O.set(['tracks', ti, 'patterns', pi, 'notes'], moved));
      });
    });
  }
  Doc.dispatch(syncChordTextOps(s, ops), { label: 'KEY & SCALE' });
}

function setProgChords(progIdx, chords, label, mergeKey) {
  const s = song();
  const pr = s.progs && s.progs[progIdx];
  if (!pr) return false;
  const ops = syncChordTextOps(s, [O.set(['progs', progIdx, 'chords'], chords)]);
  return Doc.dispatch(ops, mergeKey ? { label, merge: mergeKey } : { label });
}

function addChordAfter(progIdx, afterIdx, chordObj) {
  const s = song();
  const pr = s.progs && s.progs[progIdx];
  if (!pr || pr.chords.length >= 64) return;
  const at = afterIdx >= 0 && afterIdx < pr.chords.length ? afterIdx + 1 : pr.chords.length;
  const next = pr.chords.slice();
  next.splice(at, 0, chordObj);
  if (setProgChords(progIdx, next, 'ADD CHORD')) {
    if (ui.chord_pop && ui.chord_pop.prog_idx === progIdx) ui.chord_pop.sel = at;
    previewChord(chordObj);
  }
}

function updateChordAt(progIdx, chordIdx, patch, label = 'EDIT CHORD', mergeKey = null, play = true) {
  const s = song();
  const pr = s.progs && s.progs[progIdx];
  if (!pr || !pr.chords[chordIdx]) return false;
  const updated = Object.assign({}, pr.chords[chordIdx], patch);
  const next = pr.chords.slice();
  next[chordIdx] = updated;
  const ok = setProgChords(progIdx, next, label, mergeKey);
  if (ok && play) previewChord(updated);
  return ok;
}

function removeChordAt(progIdx, chordIdx) {
  const s = song();
  const pr = s.progs && s.progs[progIdx];
  if (!pr || !pr.chords[chordIdx]) return;
  const next = pr.chords.slice();
  next.splice(chordIdx, 1);
  if (setProgChords(progIdx, next, 'REMOVE CHORD') && ui.chord_pop && ui.chord_pop.prog_idx === progIdx) {
    ui.chord_pop.sel = clamp(chordIdx, 0, next.length - 1);
  }
}

function moveChord(progIdx, from, to, dragId) {
  const s = song();
  const pr = s.progs && s.progs[progIdx];
  if (!pr || from === to || !pr.chords[from] || to < 0 || to >= pr.chords.length) return false;
  const next = pr.chords.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  const ok = setProgChords(progIdx, next, 'REORDER CHORDS', dragId ? 'creorder:' + dragId : null);
  if (ok && ui.chord_pop && ui.chord_pop.prog_idx === progIdx) ui.chord_pop.sel = to;
  return ok;
}

function openCellEditor(secIdx, trackIdx, forceNew = false, explicitPatIdx = null) {
  const s = song();
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  if (!sc || !tr) return;
  ui.cell_pop = null;
  stopChordLoop(false);
  ui.chord_pop = null;
  ui.sound_editor = null;
  let patIdx = -1;
  if (!forceNew) {
    const cand = explicitPatIdx != null ? explicitPatIdx : sc.pats[trackIdx];
    if (cand != null && cand >= 0 && tr.patterns[cand]) patIdx = cand;
  }
  ui.selected_sec = secIdx;
  ui.editor = { sec: secIdx, track: trackIdx, pat: patIdx, draft_len: 16, tool: 'draw', adj_mode: 'v', sel: [], sel_sub: 0, just_opened: true };
  scheduleRender();
}

function toggleNote(step, pitch, defaultLen) {
  const ed = ui.editor;
  if (!ed) return;
  let s = song();
  let tr = s.tracks[ed.track];
  if (!tr) return;
  if (ed.pat < 0) {
    if (tr.patterns.length >= E.PATTERNS_MAX) return;
    const newPat = { name: E.nextPatternName(tr), len: ed.draft_len || 16, notes: [{ s: step, n: pitch, l: defaultLen, v: 100 }], mangles: [], lanes: [] };
    const newIdx = tr.patterns.length;
    const addOp = O.insert(['tracks', ed.track, 'patterns'], newIdx, newPat);
    const s1 = O.applyAll(s, [addOp]);
    const ops = [addOp].concat(E.setCell(s1, ed.sec, ed.track, newIdx, false));
    if (Doc.dispatch(ops, { label: 'NEW PATTERN' })) {
      ed.pat = newIdx;
      previewNote(ed.track, pitch);
    }
    return;
  }
  const pat = tr.patterns[ed.pat];
  if (!pat) return;
  const hit = pat.notes.findIndex(n => n.n === pitch && step >= n.s && step < n.s + (n.l || 1));
  if (hit >= 0) {
    const ops = E.removeNotes(s, ed.track, ed.pat, [hit]);
    if (ops.length) Doc.dispatch(ops, { label: 'REMOVE NOTE' });
  } else {
    const ops = E.addNotes(s, ed.track, ed.pat, [{ s: step, n: pitch, l: defaultLen, v: 100 }]);
    if (ops.length) {
      Doc.dispatch(ops, { label: 'ADD NOTE' });
      previewNote(ed.track, pitch);
    }
  }
}

function resizeNote(trackIdx, patIdx, noteIdx, newLen) {
  const s = song();
  const pat = s.tracks[trackIdx] && s.tracks[trackIdx].patterns[patIdx];
  const nt = pat && pat.notes[noteIdx];
  if (!nt) return;
  const clamped = clamp(Math.round(newLen), 1, Math.max(1, (pat.len || 16) - nt.s));
  if (clamped === (nt.l || 1)) return;
  const ops = E.setNote(s, trackIdx, patIdx, noteIdx, { l: clamped });
  if (ops.length) Doc.dispatch(ops, { label: 'NOTE LENGTH', merge: 'nlen:' + trackIdx + ':' + patIdx + ':' + noteIdx });
}

// ======================================================================= STEP-BY-STEP COMPOSER (SPL-BACKED)
async function buildSongPreviewData(s, secIdx, focusTrackIdx, includeChords) {
  const sec = s && s.sections && s.sections[secIdx];
  const sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
  if (!sec || !sc) return { nBars: 4, layers: [], chordNames: [] };
  const nBars = clamp((sec.bars || 4) * (sec.repeat || 1), 1, 8);
  const layers = [];
  for (let ti = 0; ti < (s.tracks || []).length; ++ti) {
    const tr = s.tracks[ti];
    if (!tr) continue;
    if (focusTrackIdx != null && focusTrackIdx >= 0 && ti !== focusTrackIdx && !includeChords) continue;
    const pIdx = sc.pats && sc.pats[ti];
    const pat = pIdx != null && pIdx >= 0 ? tr.patterns[pIdx] : null;
    if (!pat || !pat.notes || !pat.notes.length) continue;
    const bars = await SPL.expandPatternBars(pat.notes, pat.len || 16, nBars, 16);
    const flat = [];
    for (let b = 0; b < bars.length; ++b) {
      for (const nt of bars[b]) flat.push({ s: b * 16 + nt.s, n: nt.n, l: nt.l || 1 });
    }
    layers.push({ ti, isDrums: tr.mode === 3, notes: flat, focus: focusTrackIdx == null || ti === focusTrackIdx });
  }
  const chordNames = [];
  if (includeChords) {
    const chObjs = await SPL.chordsForBars(s, secIdx, nBars);
    for (const ch of chObjs) chordNames.push(ch ? (H && H.name ? H.name(ch, s) : (ch.deg || ch.root || 'I')) : '');
  }
  return { nBars, layers, chordNames };
}

async function applyProgIdiomToSong(s, seqItem) {
  const out = clone(s);
  const chords = seqItem.chords.map(c => Object.assign({ inv: 0, beats: 4 }, c));
  const secIdx = await SPL.featuredSectionIndex(out.sections, out.scenes);
  const sec = out.sections[secIdx];
  const sc = sec && out.scenes.find(x => x.id === sec.scene);
  const pIdx = Math.max(0, out.progs.findIndex(p => sc && p.id === sc.prog));
  out.progs[pIdx].chords = chords;
  out.progs[pIdx].name = String(seqItem.name || out.progs[pIdx].name || 'CHORDS').slice(0, 24);
  if (pIdx === 0 && H && H.toText) {
    out.prog = { text: H.toText(chords), bars: clamp(Math.round((chords[0].beats || 4) / 4), 1, 16) };
  }
  return out;
}

async function buildGuideCandidates() {
  if (!ui.guide || !guideRuntime || !bandState.ready) return;
  const myGen = ++guideBuildGen;
  ui.guide.building = true;
  scheduleRender();
  await SPL.ensureReady();
  const B = M.band;
  const gName = ui.guide.genre;
  const steps = SPL.meta.steps;
  const stepId = steps[ui.guide.step].id;
  if (ui.guide.seedGenre !== gName) {
    ui.guide.seedGenre = gName;
    ui.guide.seed = guideSeed(gName);
  }
  const baseSeed = ((ui.guide.seed - 1 + ui.guide.roll * 137) % 9000) + 1;

  const gObj = B.genre(gName);
  const allSlim = B.genres().map(x => ({ name: x.name, family: x.family || '', bpm: x.bpm || 120 }));
  const gSlim = gObj ? { name: gObj.name, family: gObj.family || '', bpm: gObj.bpm || 120, kin: gObj.kin || [] } : null;
  const siblings = gSlim ? await SPL.findSiblingGenres(gSlim, allSlim, 4) : [];

  let pickA = null;
  if (stepId === 'keys' && guideRuntime.workingSong && B.genreSequences) {
    const seqs = B.genreSequences(gName, guideRuntime.workingSong) || [];
    const curText = guideRuntime.workingSong.progs && guideRuntime.workingSong.progs[0] ? H.toText(guideRuntime.workingSong.progs[0].chords) : '';
    const altSeqs = seqs.filter(q => q.text && q.text !== curText);
    pickA = altSeqs[ui.guide.roll % Math.max(1, altSeqs.length)] || null;
  }

  const plan = await SPL.stepVariationPlan(
    stepId, gName, siblings, baseSeed, ui.guide.roll,
    !!pickA, pickA ? (pickA.name || 'Genre Progression') : '', pickA ? (pickA.text || '') : ''
  );

  const cands = [];
  const base = guideRuntime.workingSong ? clone(guideRuntime.workingSong) : null;
  const roleMap = { drums: 0, bass: 1, keys: 2, lead: 3 };
  const roleIdx = roleMap[stepId];
  const baseTrackIdx = base && roleIdx != null
    ? await SPL.roleTrackIndex(base.tracks, base.band && base.band.members, roleIdx) : -1;
  const baseFSec = base ? await SPL.featuredSectionIndex(base.sections, base.scenes) : 0;

  for (const item of plan) {
    if (myGen !== guideBuildGen || !ui.guide) return;
    if (item.kind === 'build') {
      let built;
      const gBase = B.genre(item.genre);
      const buildOpts = { genre: item.genre, curve:studioHost.composerCurve(item.genre), seed: item.seed, palette: item.palette || 'classic' };
      if (gBase) {
        if (item.keyShift) buildOpts.key = ((gBase.key || 0) + item.keyShift + 12) % 12;
        if (item.bpmScale && item.bpmScale !== 1) buildOpts.bpm = clamp(Math.round((gBase.bpm || 120) * item.bpmScale), 48, 210);
        if (item.cycleRot) buildOpts.cycleRot = item.cycleRot;
        if (item.modeAlt) {
          const altMode = { ION: 'LYD', AEO: 'DOR', DOR: 'AEO', MIX: 'ION', PHR: 'HAR', HAR: 'AEO', LYD: 'ION' }[gBase.mode] || 'DOR';
          buildOpts.mode = altMode;
        }
        if (item.chordRich) {
          buildOpts.chord = (gBase.chord === 'PLAIN' || !gBase.chord) ? 'SEVENS' : (gBase.chord === 'SEVENS' ? 'NINE' : 'JAZZ');
        }
      }
      try { built = B.build(null, buildOpts); } catch (e) { continue; }
      if (item.palette === 'fusion' && item.kinGenre && built.tracks && built.tracks.length > 0) {
        try {
          built = B.addMember(built, { role: 'drums', genre: item.kinGenre, track: 0, seed: item.seed + 17 });
          if (built.band) built.band.palette = 'fusion';
        } catch (e) {}
      }
      await applyBandPalette(built);
      const keyName = (H.rootNames ? H.rootNames(built) : H.ROOTS)[built.key || 0] || 'C';
      const fSec = await SPL.featuredSectionIndex(built.sections, built.scenes);
      const startBar = await SPL.sectionStartBar(built.sections, fSec);
      const pr = built.progs && built.progs[0];
      const chText = pr && pr.chords ? pr.chords.slice(0, 4).map(c => H.name(c, built)).join(' · ') : '';
      const palTag = item.palette === 'reharm' ? 'Modeled'
        : (item.palette === 'fusion' && item.kinGenre ? ('+' + item.kinGenre)
        : (item.palette === 'experimental' ? 'Wavecube XY' : 'Original'));
      const preview = await buildSongPreviewData(built, fSec, null, true);
      cands.push({
        label: `${keyName} ${built.scale || 'MAJOR'} · ${built.bpm} BPM`,
        sub: (chText ? chText + ' · ' : '') + palTag,
        badge: item.badge, song: built, secIdx: fSec, startBar, preview,
      });
    } else if (item.kind === 'modeled_kit' && base && baseTrackIdx >= 0) {
      const mSong = clone(base);
      const mArch = genreArchetypeFor(mSong);
      const mKit = await buildModeledAcousticKit(mArch === 'JAZZ_BOSSA');
      if (mKit && mKit.length === 8) {
        mSong.tracks[baseTrackIdx].kit = mKit;
        const startBar = await SPL.sectionStartBar(mSong.sections, baseFSec);
        const preview = await buildSongPreviewData(mSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: mSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      }
    } else if (item.kind === 'wavecube_keys' && base && baseTrackIdx >= 0) {
      const wSong = clone(base);
      const wTr = wSong.tracks[baseTrackIdx];
      if (wTr && wTr.mode !== 3) {
        await applyExperimentalMorphLayer(wTr, genreArchetypeFor(wSong), 'experimental', baseTrackIdx, String(wTr.name || '').toUpperCase());
        const startBar = await SPL.sectionStartBar(wSong.sections, baseFSec);
        const preview = await buildSongPreviewData(wSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: wSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      }
    } else if (item.kind === 'exp_morph' && base && baseTrackIdx >= 0) {
      const eSong = clone(base);
      const eTr = eSong.tracks[baseTrackIdx];
      if (eTr && eTr.mode !== 3) {
        await applyExperimentalMorphLayer(eTr, 'EXPERIMENTAL_IDM', 'experimental', baseTrackIdx, String(eTr.name || '').toUpperCase());
        const startBar = await SPL.sectionStartBar(eSong.sections, baseFSec);
        const preview = await buildSongPreviewData(eSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: eSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      }
    } else if (item.kind === 'native' && base) {
      const startBar = await SPL.sectionStartBar(base.sections, baseFSec);
      const preview = await buildSongPreviewData(base, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: clone(base), secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'member' && base && baseTrackIdx >= 0) {
      try {
        const memSong = B.addMember(clone(base), { role: item.role, genre: item.genre, track: baseTrackIdx, seed: item.seed });
        await applyBandPalette(memSong, baseTrackIdx);
        const startBar = await SPL.sectionStartBar(memSong.sections, baseFSec);
        const preview = await buildSongPreviewData(memSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: memSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      } catch (e) {}
    } else if (item.kind === 'transform' && base && baseTrackIdx >= 0) {
      const xSong = await SPL.transformTrackPatterns(clone(base), baseTrackIdx, item.ops || [], item.fit_strong !== false);
      const startBar = await SPL.sectionStartBar(xSong.sections, baseFSec);
      const preview = await buildSongPreviewData(xSong, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: xSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'prog' && base && pickA) {
      const pSong = await applyProgIdiomToSong(base, pickA);
      const startBar = await SPL.sectionStartBar(pSong.sections, baseFSec);
      const preview = await buildSongPreviewData(pSong, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: pSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'full' && base) {
      const preview = await buildSongPreviewData(base, baseFSec, null, true);
      cands.push({ label: item.label, sub: `${base.sections.length} scenes · ${E.songBars(base)} bars`, badge: item.badge, song: clone(base), secIdx: baseFSec, startBar: 0, preview });
    } else if (item.kind === 'compact' && base && base.sections.length > 4) {
      const compact = clone(base);
      compact.sections = await SPL.compactSections(base.sections, item.max_bars || 28);
      const secI = Math.min(baseFSec, compact.sections.length - 1);
      const preview = await buildSongPreviewData(compact, secI, null, true);
      cands.push({ label: item.label, sub: `${compact.sections.length} scenes · ${E.songBars(compact)} bars`, badge: item.badge, song: compact, secIdx: secI, startBar: 0, preview });
    } else if (item.kind === 'lift' && base) {
      const lifted = clone(base);
      const leadIdx = await SPL.roleTrackIndex(lifted.tracks, lifted.band && lifted.band.members, 3);
      if (leadIdx >= 0) {
        const sec = lifted.sections[baseFSec];
        const sc = sec && lifted.scenes.find(x => x.id === sec.scene);
        const pIdx = sc && sc.pats[leadIdx];
        const pat = pIdx != null && pIdx >= 0 ? lifted.tracks[leadIdx].patterns[pIdx] : null;
        if (pat && pat.notes && pat.notes.length) {
          const nBars = clamp((sec.bars || 4) * (sec.repeat || 1), 1, 8);
          const stepCurve = await SPL.risingLiftCurve(nBars);
          pat.len = Math.max(pat.len || 16, nBars * 16);
          pat.notes = await SPL.applyLanesToPattern(lifted, baseFSec, leadIdx, pat.notes, pat.len, nBars, {
            lanes: { trans: stepCurve }, locked: [], fitOn: true, ops: [],
          });
        }
        const preview = await buildSongPreviewData(lifted, baseFSec, null, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: lifted, secIdx: baseFSec, startBar: 0, preview });
      }
    }
  }
  if (myGen !== guideBuildGen || !ui.guide) return;
  ui.guide.building = false;
  ui.guide.sel = 0;
  guideRuntime.cands = cands;
  if (cands[0]) selectGuideCandidate(0, false);
  scheduleRender();
}

function selectGuideCandidate(idx, shouldPlay = true) {
  if (!ui.guide || !guideRuntime || !guideRuntime.cands[idx]) return;
  ui.guide.sel = idx;
  const cand = guideRuntime.cands[idx];
  Doc.load(clone(cand.song), { keepHistory: true });
  if (shouldPlay || isPlaying()) {
    const stepDef = SPL.meta.steps[ui.guide.step];
    playFromBar(stepDef && stepDef.id === 'finish' ? 0 : (cand.startBar || 0));
  }
  scheduleRender();
}

const studioHost=window.S88Control.createHost({
  read:()=>song(),band:M.band,
  storage:{getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)},
  replace:(next,label)=>{
    stopPlayback();
    clearLoop();
    Doc.load(next,{undoable:true,label});
    ui.active_track=0;
    ui.selected_sec=0;
    ui.row_views={};
    ui.tab='arrange';
    scheduleRender();
  },
  set:(path,value,label)=>Doc.dispatch([O.set(path,value)],{label})
});
const {guideSeed}=studioHost;

async function openGuide(initialGenre) {
  ui.cell_pop = null; ui.editor = null; ui.sound_editor = null; ui.chord_pop = null; ui.tf = null; ui.home_spl = null;
  stopChordLoop(false);
  guideRuntime = { originalSong: clone(song()), workingSong: null, cands: [] };
  ui.guide = {
    loading: !bandState.ready,
    building: false,
    genre: initialGenre || studioHost.composerGenre() || (song() && song().band && song().band.genre) || 'SYNTHWAVE',
    search: '',
    seed: Math.floor(Math.random() * 8900) + 100,
    step: 0,
    max_step: 0,
    roll: 0,
    sel: 0,
    suspended: false,
  };
  scheduleRender();
  const ok = await ensureBandReady();
  if (!ui.guide) return;
  ui.guide.loading = false;
  if (!ok) { scheduleRender(); return; }
  const all = M.band.genres();
  if (!all.some(g => g.name === ui.guide.genre)) {
    ui.guide.genre = (all.find(g => g.name === 'SYNTHWAVE') || all[0]).name;
  }
  await buildGuideCandidates();
}

function closeGuide(keepSong) {
  if (!ui.guide || !guideRuntime) return;
  const g = ui.guide;
  const rt = guideRuntime;
  ui.guide = null;
  guideRuntime = null;
  stopPlayback();
  if (keepSong && rt.cands[g.sel]) {
    const finalSong = clone(M.song);
    Doc.load(rt.originalSong, { keepHistory: true });
    Doc.load(finalSong, { undoable: true, label: 'COMPOSE ' + g.genre });
    seedGenreOpsLanes(M.song);
    composeAndSetVideo(M.song, g.genre);
  } else {
    Doc.load(rt.originalSong, { keepHistory: true });
  }
  ui.selected_sec = 0;
  scheduleRender();
}

// ======================================================================= PRO MOTIF COMPOSER (SPL-BACKED)
async function resolveProRoleTracks(s) {
  const members = s.band && s.band.members;
  const drums = await SPL.roleTrackIndex(s.tracks, members, 0);
  const bass = await SPL.roleTrackIndex(s.tracks, members, 1);
  const keys = await SPL.roleTrackIndex(s.tracks, members, 2);
  const lead = await SPL.roleTrackIndex(s.tracks, members, 3);
  return { drums, bass, keys, lead };
}

function extractGenreBar1Motif(genreSong, trackIdx, isDrums) {
  if (!genreSong || trackIdx < 0 || !genreSong.tracks[trackIdx]) return [];
  const tr = genreSong.tracks[trackIdx];
  const pat = (tr.patterns || []).find(p => p && p.notes && p.notes.length);
  if (!pat) return [];
  const out = [];
  const seen = new Set();
  for (const nt of pat.notes) {
    if (nt.s < 0 || nt.s >= 16) continue;
    const p = isDrums ? clamp(nt.n | 0, 0, 7) : clamp(nt.n | 0, 33, 76);
    const k = nt.s + ':' + p;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ s: nt.s, n: p, l: clamp(Math.round(nt.l || (isDrums ? 1 : 2)), 1, 16 - nt.s), v: nt.v || 104 });
  }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
}

async function composerSong(genre,curve,seed){
  const built=M.band.build(null,{genre,curve,seed});
  await applyBandPalette(built);
  return built;
}

async function initProGenre(genreName, preserveMotifs = false) {
  if (!ui.pro || !proRuntime || !bandState.ready) return;
  const B = M.band;
  const curve=studioHost.composerCurve(genreName);
  const built=await composerSong(genreName,curve,Array.isArray(curve)?guideSeed(genreName):ui.pro.seed);
  proRuntime.genreSong = built;
  proRuntime.roleTracks = await resolveProRoleTracks(built);
  const seqs = B.genreSequences ? (B.genreSequences(genreName, built) || []) : [];
  const nativeChords = (built.progs && built.progs[0] && built.progs[0].chords) || [];
  const nativeText = H && H.toText ? H.toText(nativeChords) : '';
  const opts = [{ name: genreName + ' Native', text: nativeText, chords: clone(nativeChords) }];
  for (const sq of seqs) {
    if (sq && sq.chords && sq.chords.length && sq.text !== nativeText) {
      opts.push({ name: sq.name || 'Progression', text: sq.text || '', chords: clone(sq.chords) });
    }
  }
  proRuntime.progOptions = opts;
  ui.pro.prog_pick = 0;
  if (!preserveMotifs) {
    proRuntime.motifs = { bass: [], lead: [], drums: [] };
  }
  await syncProLiveSong();
}

async function proBarChordsFor(s, numBars) {
  const pr = s.progs && s.progs[0];
  const chords = (pr && pr.chords) || [];
  const infos = [];
  for (let b = 0; b < numBars; ++b) {
    const idx = chords.length ? await SPL.call('chord_at_bar_index', chords, b) : -1;
    const ch = idx >= 0 ? chords[idx] : chords[0];
    infos.push(SPL.chordInfoFor(s, ch));
  }
  return infos;
}

// Build either the 4-bar motif audition loop (Steps 1-4) or the full transformed song (Steps 5-6) via SPL
async function syncProLiveSong() {
  if (!ui.pro || !proRuntime || !proRuntime.genreSong) return;
  const myGen = ++proRuntime.buildGen;
  const base = clone(proRuntime.genreSong);
  const rt = proRuntime.roleTracks;
  const key = base.key || 0;
  const scaleName = base.scale || 'MAJOR';
  const progId = (base.progs && base.progs[0] && base.progs[0].id) || 'p1';
  const stepId = (SPL.meta.proSteps[ui.pro.step] || { id: 'setup' }).id;

  // Clear existing patterns/scenes so every track only holds patterns built from the user's motifs
  base.tracks.forEach(tr => { tr.patterns = []; });
  base.scenes = [];
  base.sections = [];

  if (stepId !== 'develop' && stepId !== 'finish') {
    const nBars = 4;
    const barChords = await proBarChordsFor(base, nBars);
    const scPats = base.tracks.map(() => -1);

    const addRolePat = async (role, tIdx, motif, recipeId) => {
      if (tIdx < 0 || !base.tracks[tIdx]) return;
      const notes = await SPL.proBuildSectionNotes(role, motif, nBars, 16, key, scaleName, barChords, recipeId);
      if (!notes || !notes.length) return;
      const pIdx = base.tracks[tIdx].patterns.length;
      base.tracks[tIdx].patterns.push({ name: 'MOTIF', len: nBars * 16, notes });
      scPats[tIdx] = pIdx;
    };

    await addRolePat('keys', rt.keys, [], 'pad');
    if (proRuntime.motifs.bass.length) await addRolePat('bass', rt.bass, proRuntime.motifs.bass, 'orig');
    if (proRuntime.motifs.lead.length) await addRolePat('lead', rt.lead, proRuntime.motifs.lead, 'orig');
    if (proRuntime.motifs.drums.length) await addRolePat('drums', rt.drums, proRuntime.motifs.drums, 'orig');

    base.scenes.push({ id: 'sc1', name: 'MOTIF SKETCH', color: 't0', prog: progId, pats: scPats });
    base.sections.push({ scene: 'sc1', bars: nBars, repeat: 1 });
    if (myGen !== proRuntime.buildGen || !ui.pro) return;
    Doc.load(base, { keepHistory: true });
    proRuntime.secPreview = null;
    scheduleRender();
    return;
  }

  // Steps 5 & 6: Develop every section by applying SPL transforms to the user's motifs!
  const bassSeed = proRuntime.motifs.bass.length
    ? proRuntime.motifs.bass
    : await SPL.proStarterMotif('bass', key, scaleName, 'pulse');
  const leadSeed = proRuntime.motifs.lead.length
    ? proRuntime.motifs.lead
    : await SPL.proStarterMotif('lead', key, scaleName, 'call');
  const drumSeed = proRuntime.motifs.drums.length
    ? proRuntime.motifs.drums
    : await SPL.proStarterMotif('drums', key, scaleName, 'backbeat');

  for (let si = 0; si < proRuntime.sections.length; ++si) {
    const scDef = proRuntime.sections[si];
    const nBars = clamp(scDef.bars || 4, 1, 8);
    const barChords = await proBarChordsFor(base, nBars);
    const scPats = base.tracks.map(() => -1);

    const roleSeeds = { drums: drumSeed, bass: bassSeed, keys: [], lead: leadSeed };
    for (const role of ['drums', 'bass', 'keys', 'lead']) {
      const tIdx = rt[role];
      if (!scDef.on[role] || tIdx < 0 || !base.tracks[tIdx]) continue;
      const recId = scDef.rec[role] || 'orig';
      const notes = await SPL.proBuildSectionNotes(role, roleSeeds[role], nBars, 16, key, scaleName, barChords, recId);
      if (!notes || !notes.length) continue;
      const pIdx = base.tracks[tIdx].patterns.length;
      base.tracks[tIdx].patterns.push({ name: scDef.name.slice(0, 12), len: nBars * 16, notes });
      scPats[tIdx] = pIdx;
    }

    const scId = 'psc' + (si + 1);
    base.scenes.push({ id: scId, name: scDef.name, color: scDef.color || ('t' + (si % 8)), prog: progId, pats: scPats });
    base.sections.push({ scene: scId, bars: nBars, repeat: 1 });
    if (myGen !== proRuntime.buildGen || !ui.pro) return;
  }

  Doc.load(base, { keepHistory: true });
  const selSec = clamp(ui.pro.sel_sec || 0, 0, Math.max(0, base.sections.length - 1));
  proRuntime.secPreview = await buildSongPreviewData(base, selSec, null, true);
  if (myGen !== proRuntime.buildGen || !ui.pro) return;
  scheduleRender();
}

async function openPro(initialGenre) {
  ui.cell_pop = null; ui.editor = null; ui.sound_editor = null; ui.chord_pop = null; ui.tf = null; ui.home_spl = null; ui.guide = null;
  guideRuntime = null;
  stopChordLoop(false);
  stopPlayback();

  const defaultArc = (SPL.meta.proArcs && SPL.meta.proArcs[0]) || { id: 'classic', sections: [] };
  proRuntime = {
    originalSong: clone(song()),
    genreSong: null,
    roleTracks: { drums: 0, bass: 1, keys: 2, lead: 3 },
    progOptions: [],
    motifs: { bass: [], lead: [], drums: [] },
    sections: clone(defaultArc.sections || []),
    secPreview: null,
    buildGen: 0,
  };
  ui.pro = {
    loading: !bandState.ready,
    genre: initialGenre || studioHost.composerGenre() || (song() && song().band && song().band.genre) || 'SYNTHWAVE',
    search: '',
    seed: Math.floor(Math.random() * 8900) + 100,
    step: 0,
    max_step: 0,
    prog_pick: 0,
    note_dur: 2,
    scale_only: true,
    arc_id: defaultArc.id,
    sel_sec: 1,
    suspended: false,
  };
  scheduleRender();

  const ok = await ensureBandReady();
  if (!ui.pro) return;
  ui.pro.loading = false;
  if (!ok) { scheduleRender(); return; }
  const all = M.band.genres();
  if (!all.some(g => g.name === ui.pro.genre)) {
    ui.pro.genre = (all.find(g => g.name === 'SYNTHWAVE') || all[0]).name;
  }
  const arc0 = (SPL.meta.proArcs && SPL.meta.proArcs[0]) || { id: 'classic', sections: [] };
  proRuntime.sections = clone(arc0.sections || []);
  ui.pro.arc_id = arc0.id;
  ui.pro.sel_sec = Math.min(1, Math.max(0, proRuntime.sections.length - 1));
  await initProGenre(ui.pro.genre, false);
}

function closePro(keepSong) {
  if (!ui.pro || !proRuntime) return;
  const p = ui.pro;
  const rt = proRuntime;
  ui.pro = null;
  proRuntime = null;
  stopPlayback();
  if (keepSong) {
    const finalSong = clone(M.song);
    Doc.load(rt.originalSong, { keepHistory: true });
    Doc.load(finalSong, { undoable: true, label: 'PRO COMPOSE ' + p.genre });
    seedGenreOpsLanes(M.song);
    composeAndSetVideo(M.song, p.genre);
  } else {
    Doc.load(rt.originalSong, { keepHistory: true });
  }
  ui.selected_sec = 0;
  scheduleRender();
}

// ======================================================================= TRANSFORM AUTOMATION LANES (SPL-BACKED)
function tfStateKey(s, secIdx, trackIdx) {
  const sec = s.sections && s.sections[secIdx];
  return (sec ? sec.scene : secIdx) + ':' + trackIdx;
}

function getOrCreateTfState(s, secIdx, trackIdx) {
  const key = tfStateKey(s, secIdx, trackIdx);
  const sec = s.sections[secIdx];
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  const nBars = clamp((sec ? (sec.bars || 4) * (sec.repeat || 1) : 4), 1, 16);
  const pIdx = sc && sc.pats ? sc.pats[trackIdx] : -1;
  const pat = tr && pIdx >= 0 ? tr.patterns[pIdx] : null;
  let st = tfMemory.get(key);
  if (!st || st.patIdx !== pIdx) {
    st = {
      patIdx: pIdx,
      baseNotes: pat ? clone(pat.notes || []) : [],
      baseLen: pat ? (pat.len || 16) : 16,
      lanes: {}, grids: {}, cycle: {}, locked: [], fitOn: true, ops: [],
    };
    tfMemory.set(key, st);
  }
  if (!st.grids || typeof st.grids !== 'object') st.grids = {};
  const opsSt = getTrackOpsState(s, trackIdx);
  st.layers = opsSt.active_layers.map(ly => ({ key: ly.key, op: ly.op, voice: ly.voice != null ? ly.voice : -1 }));
  (SPL.meta.lanes || []).forEach(l => {
    const div = clamp(Math.round(Number(st.grids[l.op]) || 1), 1, 16);
    st.grids[l.op] = div;
    const needLen = nBars * div;
    const cur = st.lanes[l.op] || [];
    st.lanes[l.op] = Array.from({ length: needLen }, (_, i) => (cur[i] != null ? cur[i] : l.ident));
  });
  for (const ly of st.layers) {
    const lDef = (SPL.meta.lanes || []).find(l => l.op === ly.op);
    if (!lDef) continue;
    const div = clamp(Math.round(Number(st.grids[ly.key] || st.grids[ly.op]) || 1), 1, 16);
    st.grids[ly.key] = div;
    const needLen = nBars * div;
    const cur = st.lanes[ly.key] || st.lanes[ly.op] || [];
    st.lanes[ly.key] = Array.from({ length: needLen }, (_, i) => (cur[i] != null ? cur[i] : lDef.ident));
  }
  st.nBars = nBars;
  return st;
}

function ensureWritableSlotPattern(secIdx, trackIdx, needLen) {
  const s = song();
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  if (!sc || !tr) return -1;
  let pIdx = sc.pats[trackIdx];
  if (pIdx == null || pIdx < 0 || !tr.patterns[pIdx]) return -1;
  const shared = (s.scenes || []).filter(x => x.pats && x.pats[trackIdx] === pIdx).length > 1
    || E.sceneSections(s, secIdx).length > 1;
  if (shared && tr.patterns.length < E.PATTERNS_MAX) {
    const copyOps = E.copyCell(s, secIdx, trackIdx);
    if (copyOps.length && Doc.dispatch(copyOps, { label: 'FORK PATTERN FOR TRANSFORMS' })) {
      const sc2 = E.sceneOf(song(), secIdx);
      pIdx = sc2 ? sc2.pats[trackIdx] : pIdx;
    }
  }
  const sNow = song();
  const patNow = sNow.tracks[trackIdx].patterns[pIdx];
  if (patNow && (patNow.len || 16) < needLen) {
    const lenOps = E.setPatternLength(sNow, trackIdx, pIdx, clamp(needLen, 16, 256));
    if (lenOps.length) Doc.dispatch(lenOps, { label: 'EXPAND PATTERN', merge: 'tf:expand:' + secIdx + ':' + trackIdx });
  }
  return pIdx;
}

async function refreshTfView(rerender = true) {
  if (!ui.tf) return;
  const myGen = ++tfRuntime.gen;
  await SPL.ensureReady();
  const s = song();
  if (!s || !s.sections[ui.tf.sec]) return;
  const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
  const tr = s.tracks[ui.tf.track];
  const sc = E.sceneOf(s, ui.tf.sec);
  const pIdx = sc && sc.pats ? sc.pats[ui.tf.track] : -1;
  const pat = tr && pIdx >= 0 ? tr.patterns[pIdx] : null;
  const raw_bars = await SPL.expandPatternBars(st.baseNotes, st.baseLen, st.nBars, 16);
  const cur_bars = pat ? await SPL.expandPatternBars(pat.notes || [], pat.len || 16, st.nBars, 16) : [];
  const chObjs = await SPL.chordsForBars(s, ui.tf.sec, st.nBars);
  const chord_names = chObjs.map(ch => (ch && H && H.name ? H.name(ch, s) : ''));
  const start_bar = await SPL.sectionStartBar(s.sections, ui.tf.sec);
  if (!ui.tf || myGen !== tfRuntime.gen) return;
  tfRuntime.view = { raw_bars, cur_bars, chord_names, start_bar };
  if (!tfRuntime.customSplDirty) {
    tfRuntime.splCode = SPL.formatLaneScript({
      trackName: (tr && tr.name) || 'Track',
      sceneName: (sc && sc.name) || 'Scene',
      numBars: st.nBars, key: s.key || 0, scaleName: s.scale || 'MAJOR',
      isDrums: !!(tr && tr.mode === 3), state: st,
    });
  }
  if (rerender) scheduleRender();
}

async function commitTransforms(secIdx, trackIdx, st, mergeKey, label = 'TRANSFORM PATTERN') {
  const pIdx = ensureWritableSlotPattern(secIdx, trackIdx, clamp(st.nBars * 16, 16, 256));
  if (pIdx < 0) return false;
  st.patIdx = pIdx;
  tfMemory.set(tfStateKey(song(), secIdx, trackIdx), st);
  const newNotes = await SPL.applyLanesToPattern(song(), secIdx, trackIdx, st.baseNotes, st.baseLen, st.nBars, st);
  const ops = [O.set(['tracks', trackIdx, 'patterns', pIdx, 'notes'], newNotes)];
  const opts = mergeKey ? { label, merge: mergeKey } : { label };
  return mergeKey ? dispatchQuiet(ops, opts) : Doc.dispatch(ops, opts);
}

async function openTransforms(secIdx, trackIdx) {
  const s = song();
  if (!s || !s.sections.length) return;
  ui.cell_pop = null; ui.editor = null; ui.sound_editor = null; ui.chord_pop = null; ui.home_spl = null;
  stopChordLoop(false);
  const sec = clamp(secIdx != null ? secIdx : ui.selected_sec, 0, s.sections.length - 1);
  let trk = trackIdx;
  if (trk == null || !s.tracks[trk]) {
    const sc = E.sceneOf(s, sec);
    trk = s.tracks.findIndex((t, i) => t && t.mode !== 4 && sc && sc.pats[i] >= 0);
    if (trk < 0) trk = 0;
  }
  tfRuntime = { view: null, splCode: '', customSplDirty: false, gen: tfRuntime.gen };
  ui.tf = { sec, track: trk, tab: 'lanes', flash: '', spl_lib: 'live', spl_out: '', spl_err: '' };
  scheduleRender();
  await refreshTfView(true);
}

// ======================================================================= COMPACT SONG SNAPSHOT & HOST CONTEXT FOR SPL
function buildSongSnapshot(s) {
  const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
  const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
  const rawMix = Object.assign({}, defMix, s.mix || {});
  const masterEq = Object.assign({}, defEq, (s.mix && s.mix.eq) || {});
  return {
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    bpm: s.bpm || 120,
    master: s.master != null ? s.master : 85,
    machine: { expanded: clamp(Math.round((s.machine && s.machine.expanded) || 0), 0, 2) },
    mix: {
      gain: rawMix.gain != null ? rawMix.gain : 0,
      monoBass: !!rawMix.monoBass,
      monoHz: rawMix.monoHz != null ? rawMix.monoHz : 120,
      comp: !!rawMix.comp,
      glue: rawMix.glue != null ? rawMix.glue : 30,
      tape: rawMix.tape != null ? rawMix.tape : 20,
      limiter: !!rawMix.limiter,
      ceiling: rawMix.ceiling != null ? rawMix.ceiling : -1,
      bits: rawMix.bits != null ? rawMix.bits : 16,
      dither: !!rawMix.dither,
      eq: {
        on: masterEq.on !== 0 && masterEq.on !== false,
        low: masterEq.low != null ? masterEq.low : 64,
        lowF: masterEq.lowF != null ? masterEq.lowF : 64,
        mid: masterEq.mid != null ? masterEq.mid : 64,
        midF: masterEq.midF != null ? masterEq.midF : 55,
        midQ: masterEq.midQ != null ? masterEq.midQ : 51,
        high: masterEq.high != null ? masterEq.high : 64,
        highF: masterEq.highF != null ? masterEq.highF : 90,
        cut: masterEq.cut != null ? masterEq.cut : 0,
      },
    },
    fx: [0, 1, 2].map(fi => {
      const f = (s.fx && s.fx[fi]) || {};
      return {
        type: f.type || 'OFF',
        ret: f.ret != null ? f.ret : 70,
        feed: f.feed != null ? f.feed : 0,
        sync: !!(f.sync),
        div: f.div != null ? f.div : 3,
        p: Array.isArray(f.p) ? f.p.slice(0, 4) : [50, 50, 50, 50],
      };
    }),
    groups: (Array.isArray(s.groups) ? s.groups.slice(0, 4) : []).map((g, gi) => ({
      name: (g && g.name) || ('SUB ' + (gi + 1)),
      level: g && g.level != null ? g.level : 80,
      pan: g && g.pan != null ? g.pan : 0,
      out: g && g.out != null ? clamp(Math.round(g.out), 0, 4) : 0,
      fbLoop: g && g.fbLoop != null ? clamp(Math.round(g.fbLoop), 0, 100) : 0,
      mute: !!(g && g.mute),
      solo: !!(g && g.solo),
      sends: g && Array.isArray(g.sends) ? [g.sends[0] || 0, g.sends[1] || 0, g.sends[2] || 0] : [0, 0, 0],
      inserts: g && Array.isArray(g.inserts) ? g.inserts.slice(0, 3).map(ins => ({
        type: (ins && ins.type) || 'OFF',
        on: ins ? (ins.on !== 0 && ins.on !== false) : true,
        mix: ins && ins.mix != null ? ins.mix : 100,
        p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 4) : [50, 50, 50, 50],
      })) : [],
    })),
    sections: (s.sections || []).map(sec => ({
      scene: sec.scene,
      bars: sec.bars || 4,
      repeat: sec.repeat || 1,
      transition: sec.transition && sec.transition.mode ? {
        mode: sec.transition.mode,
        length: sec.transition.length || '1 BAR',
        mix: sec.transition.mix != null ? sec.transition.mix : 100,
        amount: sec.transition.amount != null ? sec.transition.amount : 50,
      } : null,
    })),
    automation: (s.automation || []).map(l => ({
      id: l.id || 'a1',
      name: l.name || '',
      on: l.on !== 0 && l.on !== false,
      target: {
        track: l.target ? (l.target.track | 0) : 0,
        param: (l.target && l.target.param) || 'cutoff',
        label: (l.target && l.target.label) || '',
      },
      points: Array.isArray(l.points) ? l.points.map(p => ({
        bar: Number(p.bar) || 0,
        val: clamp(Number(p.val) || 0, 0, 1),
        curve: p.curve || 'linear',
      })) : [],
    })),
    scenes: (s.scenes || []).map(sc => ({
      id: sc.id, name: sc.name || '', color: sc.color || '', prog: sc.prog || '',
      pats: Array.isArray(sc.pats) ? sc.pats.slice() : [],
    })),
    progs: (s.progs || []).map(pr => ({
      id: pr.id, name: pr.name || '',
      chords: (pr.chords || []).map(ch => ({
        deg: ch.deg || '', root: ch.root || '', q: ch.q || 'MAJ',
        inv: ch.inv || 0, beats: ch.beats || 4,
        label: H && H.name ? H.name(ch, s) : (ch.deg || ch.root || 'I'),
        letters: chordLetters(ch, s),
      })),
    })),
    tracks: (s.tracks || []).map(tr => {
      const teq = Object.assign({}, defEq, tr.eq || {});
      const insList = Array.isArray(tr.inserts)
        ? tr.inserts
        : (tr.insert && tr.insert.type && tr.insert.type !== 'OFF' ? [tr.insert] : []);
      return {
        name: tr.name || '',
        mode: tr.mode || 0,
        mute: !!tr.mute,
        solo: !!tr.solo,
        level: tr.level != null ? tr.level : 80,
        pan: tr.pan != null ? tr.pan : 0,
        width: tr.width != null ? tr.width : 100,
        phase: !!tr.phase,
        out: tr.out != null ? clamp(Math.round(tr.out), 0, 4) : 0,
        sends: Array.isArray(tr.sends) ? [tr.sends[0] || 0, tr.sends[1] || 0, tr.sends[2] || 0] : [0, 0, 0],
        eq: {
          on: teq.on !== 0 && teq.on !== false,
          low: teq.low != null ? teq.low : 64,
          lowF: teq.lowF != null ? teq.lowF : 64,
          mid: teq.mid != null ? teq.mid : 64,
          midF: teq.midF != null ? teq.midF : 55,
          midQ: teq.midQ != null ? teq.midQ : 51,
          high: teq.high != null ? teq.high : 64,
          highF: teq.highF != null ? teq.highF : 90,
          cut: teq.cut != null ? teq.cut : 0,
        },
        inserts: insList.slice(0, 3).map(ins => ({
          type: (ins && ins.type) || 'OFF',
          on: ins ? (ins.on !== 0 && ins.on !== false) : true,
          mix: ins && ins.mix != null ? ins.mix : 100,
          mode: ins && ins.mode != null ? ins.mode : 0,
          p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 4) : [50, 50, 50, 50],
        })),
        follow: tr.follow || 'DEGREE',
        lyric: tr.lyric || '',
        patch_name: (tr.patch && tr.patch.name) || '',
        patch: tr.patch ? {
          cutoff: tr.patch.cutoff != null ? tr.patch.cutoff : 100,
          res: tr.patch.res != null ? tr.patch.res : 20,
          drive: tr.patch.drive != null ? tr.patch.drive : 0,
          grit: tr.patch.grit != null ? tr.patch.grit : 0,
          env: (tr.patch.env && typeof tr.patch.env === 'object') ? {
            a: tr.patch.env.a != null ? tr.patch.env.a : 10,
            d: tr.patch.env.d != null ? tr.patch.env.d : 220,
            s: tr.patch.env.s != null ? tr.patch.env.s : 80,
            r: tr.patch.env.r != null ? tr.patch.env.r : 240,
          } : { a: 10, d: 220, s: 80, r: 240 },
          mod: Array.isArray(tr.patch.mod)
            ? tr.patch.mod.filter(r => r && r.amt && r.dst && r.dst !== 'OFF').map(r => ({ src: r.src || 0, dst: r.dst, amt: r.amt }))
            : [],
        } : null,
        kit_len: (tr.kit && tr.kit.length) || 8,
        patterns: (tr.patterns || []).map(p => ({
          name: (p && p.name) || '',
          len: (p && p.len) || 16,
          padSteps: Array.isArray(p && p.padSteps) ? p.padSteps.slice(0, 8).map(v => Math.max(0, v | 0)) : [],
          notes: (p && p.notes) ? p.notes.map(n => ({
            s: n.s, n: n.n, l: n.l || 1,
            v: n.v != null ? n.v : 100,
            p: n.p != null ? n.p : 100,
            o: n.o != null ? n.o : 0,
            r: n.r != null ? n.r : 1,
            rv: n.rv != null ? n.rv : 64,
            a: n.a ? 1 : 0,
            g: n.g ? 1 : 0,
            w: n.w || '',
            ph: n.ph || '',
            cl: n.cl != null ? n.cl : -1,
          })) : [],
          subs: Array.isArray(p && p.subs) ? p.subs.map(u => ({
            s: u.s | 0,
            len: Math.max(1, u.len | 0),
            lo: u.lo | 0,
            hi: u.hi | 0,
            sel: u.sel | 0,
            vars: Array.isArray(u.vars) ? u.vars.map(v => ({
              rep: Math.max(1, v && v.rep != null ? v.rep : 1),
              count: Array.isArray(v && v.notes) ? v.notes.length : 0,
            })) : [{ rep: 1, count: 0 }],
          })) : [],
        })),
      };
    }),
  };
}

function buildHostContext(s) {
  const keyNames = H.rootNames ? H.rootNames(s) : H.ROOTS;
  const curKey = s.key || 0;
  const curScale = s.scale || 'MAJOR';
  const scaleSteps = (M.SCALES && M.SCALES[curScale]) || [0, 2, 4, 5, 7, 9, 11];
  const scaleNotesStr = scaleSteps.map(d => keyNames[mod(curKey + d, 12)]).join(' ');
  const splSt = SPL.stats();

  const ctx = {
    playing: isPlaying(),
    can_undo: !!(Doc.canUndo && Doc.canUndo()),
    can_redo: !!(Doc.canRedo && Doc.canRedo()),
    key_names: keyNames,
    scale_names: M.SCALE_NAMES || ['MAJOR', 'MINOR'],
    scale_steps: scaleSteps,
    scale_notes_str: scaleNotesStr,
    spl_lib_count: splSt.loadedLibs.length,
    spl_runs: splSt.runs,
    spl_last_steps: splSt.lastRenderSteps || splSt.lastSteps,
    save_status: saveStatus,
    next_pat_name: 'A',
    ne_lyr_flow_draft: neLyrFlowDraft,
    ne_playing_vars: (() => {
      const ed = ui.editor;
      if (!ed || !isPlaying() || ed.pat < 0) return [];
      const tr = s.tracks && s.tracks[ed.track];
      const pat = tr && tr.patterns && tr.patterns[ed.pat];
      if (!pat || !Array.isArray(pat.subs) || !pat.subs.length) return [];
      const ts = (M.trackState && M.trackState[ed.track]) || null;
      const pass = ts && ts.pass != null ? ts.pass : 0;
      return pat.subs.map(u => (E.variantAt ? E.variantAt(u, pass) : 0));
    })(),
    drum_pad_names: [],
    drum_pad_mutes: [],
    drum_pad_solos: [],
    ghost_tracks: (s.tracks || []).map((t2, i2) => ({ v: i2, label: (t2 && t2.name) || ('Track ' + (i2 + 1)) })),
    ghost_notes: (() => {
      if (!ui.editor || ui.editor.ghost_track == null || ui.editor.ghost_track < 0) return [];
      const gt = s.tracks && s.tracks[ui.editor.ghost_track];
      if (!gt || ui.editor.ghost_track === ui.editor.track) return [];
      const sc2 = E.sceneOf ? E.sceneOf(s, ui.editor.sec) : null;
      const gpi = sc2 && sc2.pats ? sc2.pats[ui.editor.ghost_track] : 0;
      const gp = gt.patterns && gt.patterns[gpi >= 0 ? gpi : 0];
      if (!gp || !Array.isArray(gp.notes)) return [];
      return gp.notes.map(n => ({ s: n.s | 0, n: n.n | 0, l: Math.max(1, n.l || 1) }));
    })(),
    chord_pcs: (() => {
      const pr = s.progs && s.progs[0];
      const ch = pr && pr.chords && pr.chords[0];
      if (!ch || !M.chordPcs) return [];
      const info = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR');
      if (!info || !Array.isArray(info.tones)) return [];
      return info.tones.map(t2 => mod((info.root || 0) + t2, 12));
    })(),
    sound_patch: null,
    voice_ui: null,
    voice_types: M.VOICE_TYPES || ['BASS', 'TENOR', 'ALTO', 'SOPRANO', 'ROBOT', 'WHISPER'],
    universal_ml: null,
    gm_families: SPL.meta.gmFamilies || [],
    n9_cores: SPL.meta.n9Cores || [],
    n9_recipes: SPL.meta.n9Recipes || [],
    n9_sound_presets: SPL.meta.n9SoundPresets || [],
    n9_core_voices: SPL.meta.n9CoreVoices || [],
    phys_presets: SPL.meta.physPresets || [],
    drum_circuits: SPL.meta.drumCircuits || [],
    acoustic_drums: SPL.meta.acousticDrums || [],
    wavecubes: (() => {
      const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
      return rom.map((tb, idx) => {
        const d = Array.isArray(tb.dims) ? tb.dims : [tb.frames ? tb.frames.length : 1, 1, 1];
        const isCube = (d[1] > 1 || d[2] > 1 || /CUBE/i.test(tb.name || ''));
        return {
          idx,
          name: String(tb.name || ('TABLE ' + idx)),
          cat: String(tb.cat || 'ROM'),
          is_cube: isCube,
          dim_str: d[0] + '×' + d[1] + '×' + d[2],
        };
      });
    })(),
    pcm_samples: (() => {
      if (!Array.isArray(M.samples)) return [];
      const seen = new Set();
      const out = [];
      for (let idx = 0; idx < M.samples.length; idx++) {
        const sp = M.samples[idx];
        const key = (sp && (sp.group || sp.name)) ? String(sp.group || sp.name) : ('SMP ' + idx);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          idx,
          name: key.slice(0, 20),
          cat: (sp && sp.cat) || 'PCM',
        });
      }
      return out;
    })(),
    gm_programs: (SPL.meta.gmNames || []).map((nm, p) => {
      const fam = Math.floor(p / 8);
      const fams = SPL.meta.gmFamilies || [];
      return {
        p,
        fam,
        label: nm,
        cat: fams[fam] || ('Family ' + (fam + 1)),
        sub: 'GM ' + String(p + 1).padStart(3, '0'),
      };
    }),
    presets_loaded: false,
    preset_cats: ['ALL'],
    preset_items: [],
    filter_names: M.FILTERS || ['OFF', 'LP', 'LADDER', 'BP', 'HP'],
    wave_names: M.WAVE_NAMES || {},
    algos: (M.ALGOS || []).map(a => ({ name: a.name, mods: a.mods || [], out: a.out || [], ring: a.ring || [] })),
    op_types: M.OPTYPES || ['OFF', 'OSC', 'FM', 'TABLE', 'PD', 'PLUCK', 'SAMPLE', 'VOICE', 'DRUM'],
    lfo_shapes: M.LFO_SHAPES || ['SINE', 'TRIANGLE', 'SAW UP', 'SQUARE'],
    lfo_divs: M.LFO_DIVS || ['FREE', '1/16', '1/8', '1/4', '1/2', '1 BAR'],
    fx_types: M.FX_TYPES || ['OFF', 'HALL', 'PLATE', 'ROOM', 'ECHO', 'PING-PONG', 'ENSEMBLE'],
    fx_params: M.FX_PARAMS || {},
    fx_sync: M.FX_SYNC || {},
    echo_sync: M.ECHO_SYNC || ['1/16', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2', '1 BAR'],
    rate_sync: M.RATE_SYNC || ['4 BARS', '2 BARS', '1 BAR', '1/2', '1/4', '1/8', '1/16', '1/32'],
    fx_param_defs: Object.fromEntries(
      Object.entries(M.FX_PARAM_DEFS || {}).map(([k, arr]) => [
        k,
        (arr || []).slice(0, 4).map(p => ({
          label: p.label || p.id || 'P',
          min: p.min != null ? p.min : 0,
          max: p.max != null ? p.max : 100,
          list: Array.isArray(p.list) ? p.list.slice() : null,
        }))
      ])
    ),
    remix_modes: (M.REMIX_MODES && M.REMIX_MODES.length) ? M.REMIX_MODES : ['STUTTER', 'ROLL', 'TAPE STOP', 'WASH', 'FILTER SWEEP', 'HALF TIME', 'REVERSE'],
    remix_lengths: (M.REMIX_LENGTHS && M.REMIX_LENGTHS.length) ? M.REMIX_LENGTHS : ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS'],
    auto_params: AUTO_PARAMS.map(p => ({ id: p.id, label: p.label, cat: p.cat, icon: p.icon, sub: p.cc })),
    track_drum_pads: (s.tracks || []).map(tr => {
      if (!tr || tr.mode !== 3) return [];
      const fallback = ['KICK', 'SNARE', 'HAT', 'OHAT', 'CLAP', 'TOM', 'PERC', 'CYM'];
      return Array.isArray(tr.kit) && tr.kit.length
        ? tr.kit.slice(0, 8).map((k, i) => (k && k.name) || fallback[i])
        : fallback;
    }),
    active_drum_pads: (() => {
      const tr = s.tracks && s.tracks[clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1))];
      if (tr && tr.mode === 3 && Array.isArray(tr.kit)) {
        return tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
      }
      return ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
    })(),
    track_ops_summary: (s.tracks || []).map((tr, ti) => (s.sections || []).map((sec, k) => {
      const badges = [];
      const sc = E.sceneOf(s, k);
      const pIdx = sc && sc.pats ? sc.pats[ti] : -1;
      const pat = pIdx >= 0 && tr.patterns && tr.patterns[pIdx];
      if (pat && Array.isArray(pat.mangles)) {
        for (const mg of pat.mangles) {
          if (mg && mg.on !== 0 && mg.type) badges.push(String(mg.type));
        }
      }
      const mem = tfMemory.get(k + ':' + ti);
      if (mem) {
        for (const op of (mem.ops || [])) {
          if (op && op.op) badges.push(String(op.op).toUpperCase());
        }
        for (const ld of (SPL.meta.lanes || [])) {
          const arr = mem.lanes && mem.lanes[ld.op];
          if (Array.isArray(arr) && arr.some(v => v !== ld.ident)) {
            badges.push(String(ld.name || ld.op).toUpperCase());
          }
        }
      }
      return Array.from(new Set(badges)).slice(0, 4);
    })),
    insert_types: (M.INSERT_TYPES || []).filter(x => x && x.name && x.name !== 'OFF' && x.name !== 'USER').map(x => x.name),
    insert_modes: Object.fromEntries(
      (M.INSERT_TYPES || []).filter(x => x && x.name && Array.isArray(x.modes)).map(x => [x.name, x.modes.slice()])
    ),
    insert_param_defs: Object.fromEntries(
      (M.INSERT_TYPES || []).filter(x => x && x.name).map(x => [
        x.name,
        (x.params || []).slice(0, 4).map(p => ({
          label: p.label || p.id || 'P',
          min: p.min != null ? p.min : 0,
          max: p.max != null ? p.max : 100,
          list: Array.isArray(p.list) ? p.list.slice() : null,
        }))
      ])
    ),
    cof_places: [],
    cof_suggestions: [],
    cof_playing_idx: chordLoop.on && ui.chord_pop && chordLoop.progIdx === ui.chord_pop.prog_idx ? chordLoop.chordIdx : -1,
    cof_loop_on: !!(chordLoop.on && ui.chord_pop && chordLoop.progIdx === ui.chord_pop.prog_idx),
    chord_library: (H.LIBRARY || []).map(x => ({ name: x.name })),
    chord_quals: H.QUALS || ['MAJ', 'MIN', '7', 'MAJ7', 'M7'],
    band_error: bandState.error || '',
    genre_count: 0,
    genre_options: [],
    guide_cands: [],
    pro_prog_options: [],
    pro_bar_chord_labels: ['I', 'I', 'I', 'I'],
    pro_bar1_chord_label: 'I',
    pro_bar1_root: curKey,
    pro_bar1_tones: [0, 4, 7],
    pro_motifs: { bass: [], lead: [], drums: [] },
    pro_drum_pads: ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'],
    pro_sections: [],
    pro_sec_preview: null,
    tf_state: null,
    tf_view: null,
    tf_spl_text: '',
    home_spl_text: '',
    viz_backdrops: VIZ_BACKDROPS,
    viz_photos: vizRuntime.photos,
    video_proj: ensureVideoProject(),
    vid_photos: vizRuntime.photos,
    vid_clips: (Array.isArray(vizRuntime.clips) && vizRuntime.clips.length)
      ? vizRuntime.clips
      : ((window.S88VideoEngine && window.S88VideoEngine.BUILTIN_CLIPS) || []),
    vid_solid_folders: (window.S88SolidLib && Array.isArray(window.S88SolidLib.FOLDERS))
      ? window.S88SolidLib.FOLDERS
      : ['CREATURES', 'FOOD', 'VEHICLES', 'PRIMITIVES'],
    vid_solids: getSolidLibCatalog(),
    vid_trans_modes: (window.S88VideoEngine && window.S88VideoEngine.TRANS_MODES) || [],
    bus_track_opts: (s.tracks || []).slice(0, 8).map((t2, i2) => ({
      v: 5 + i2,
      label: 'IN:T' + (i2 + 1) + (t2 && t2.name ? '·' + String(t2.name).slice(0, 3).toUpperCase() : ''),
    })),
    host_cores: (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 1,
    sab_ready: !!(typeof window !== 'undefined' && window.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'),
    lib_index: unifiedLibRuntime.index,
    custom_genres: ui.hub_open && ui.hub_tab==='genres'
      ? loadCustomGenres().map(({name,family,bpm,scale})=>({name,family,bpm,scale})) : [],
    tuning_names: BUILT_IN_TUNINGS.map(t => t.name),
    looper: M.looper || null,
    vcheck_item: ui.vcheck_open && ui.vcheck_idx < VCHECK_QUEUE.length ? VCHECK_QUEUE[ui.vcheck_idx] : null,
    vcheck_total: VCHECK_QUEUE.length,
    mic_on: unifiedLibRuntime.micOn,
    dj: {
      a: unifiedLibRuntime.dj.a,
      b: unifiedLibRuntime.dj.b,
      xf: unifiedLibRuntime.dj.xf,
    },
    repl_log: wbRuntime.replLog,
    repl_prompt: ensureReplEngine() ? ensureReplEngine().prompt() : 'STELLATE ›',
    repl_links: ensureReplEngine() ? ensureReplEngine().links() : [],
    repl_last: wbRuntime.replLog.length ? wbRuntime.replLog[wbRuntime.replLog.length - 1].txt : '',
    learn_src: ui.learn_id ? ('learn.html?' + (ui.learn_kind || 'room') + '=' + encodeURIComponent(ui.learn_id) + (((ui.learn_id === 'genres' || ui.learn_id === 'genre-ears') && (studioHost.composerGenre() || s.band?.genre)) ? '&genre=' + encodeURIComponent(studioHost.composerGenre() || s.band?.genre) : '')) : '',
    local_samples_enabled: localSamples.enabled,
    local_sample_cds: localSamples.cds,
    local_sample_files: localSamples.files,
    wb_packages: getWbPackages(),
    wb_items: getWbItems(ui.wb_cat || 'ui'),
    wb_protocols: wbRuntime.parsed.protocols || [],
    wb_methods: (() => {
      const proto = ui.wb_proto || '-- all --';
      const all = wbRuntime.parsed.methods || [];
      return all.filter(m => proto === '-- all --' || m.protocol === proto).map(m => ({
        id: m.id,
        name: m.name,
        sig: m.sig,
        line: m.line,
        lineCount: m.lineCount,
        protocol: m.protocol,
        kind: m.kind,
      }));
    })(),
    wb_sel_method: (() => {
      const m = wbGetActiveMethod();
      if (!m) return null;
      return { id: m.id, name: m.name, sig: m.sig, line: m.line, endLine: m.endLine + 1, docLine: m.docStartLine + 1, lineCount: m.lineCount, protocol: m.protocol, kind: m.kind, example: m.example || '' };
    })(),
    wb_code: wbRuntime.editBuf,
    wb_dirty: !!wbRuntime.dirty,
    wb_full_lines: (wbRuntime.code || '').split('\n').length,
    wb_can_reload: ui.wb_cat === 'ui' || ui.wb_cat === 'music',
    wb_xref: wbRuntime.xref,
    wb_symbols: wbRuntime.symbols,
    wb_msg: wbRuntime.msg,
    wb_err: wbRuntime.err,
    macro_rec: wbRuntime.macroRec,
    macro_steps: wbRuntime.macroSteps,
    macro_script: wbBuildMacroScript(),
    driver: wbRuntime.driver,
    karaoke_line: wbRuntime.karaokeLine,
    karaoke_score: wbRuntime.karaokeScore,
    patchbay_tracks: (s.tracks || []).map((tr2, ti2) => {
      const p2 = tr2 && tr2.mode === 3 && Array.isArray(tr2.kit) && tr2.kit[0] ? tr2.kit[0] : (tr2 && tr2.patch);
      const ops2 = (p2 && Array.isArray(p2.ops)) ? p2.ops : [];
      const op0 = ops2[0];
      const dd0 = op0 && op0.inst && Array.isArray(op0.inst.parts) ? op0.inst.parts.find(pt => pt && pt.kind === 'ddsp') : null;
      const dset = dd0 ? (dd0.set || dd0.params || {}) : {};
      return {
        bus_in: dset.busIn != null ? clamp(Math.round(dset.busIn), 0, 12) : 0,
        bus_fx: dset.busFx >= 0.5 ? 1 : 0,
        vec_on: tr2 && tr2.vecOn ? 1 : 0,
        ops: ops2.slice(0, 4).map((o, oi) => ({
          idx: oi,
          active: !!(o && o.type && o.type !== 'OFF'),
          out: o && o.out != null ? clamp(Math.round(o.out), 0, 4) : 0,
        })),
      };
    }),
  };

  if (ui.editor && s.tracks[ui.editor.track]) {
    const tr = s.tracks[ui.editor.track];
    ctx.next_pat_name = E.nextPatternName(tr);
    if (tr.mode === 3 && Array.isArray(tr.kit)) {
      ctx.drum_pad_names = tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
      ctx.drum_pad_mutes = tr.kit.slice(0, 8).map(k => (k && k.mute ? 1 : 0));
      ctx.drum_pad_solos = tr.kit.slice(0, 8).map(k => (k && k.solo ? 1 : 0));
    }
  }

  ctx.track_sound_data = [];
  const gmNames = SPL.meta.gmNames || [];
  let needPatches = false;
  let needKits = false;
  for (let ti = 0; ti < (s.tracks || []).length; ++ti) {
    if (effectiveRowView(ti) !== 'sound') {
      ctx.track_sound_data.push(null);
      continue;
    }
    const tr = s.tracks[ti];
    const tSt = getTrackSoundState(ti);
    const isDrums = tr.mode === 3;
    const padIdx = isDrums ? clamp(tSt.pad || 0, 0, Math.max(0, (tr.kit ? tr.kit.length : 1) - 1)) : 0;
    tSt.pad = padIdx;
    const patch = activePatchFor(tr, padIdx);
    const gatherTrackLyricInfo = trObj => {
      const pats = Array.isArray(trObj.patterns) ? trObj.patterns : [];
      const order = [];
      const addP = p => { if (p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
      for (const sec of (s.sections || [])) {
        const sc = s.scenes && s.scenes[sec.scene];
        if (sc && Array.isArray(sc.pats)) addP(sc.pats[ti]);
      }
      addP(trObj.cur || 0);
      for (let pi = 0; pi < pats.length; pi++) addP(pi);
      let onsetCount = 0;
      const words = [];
      for (const pi of order) {
        const p = pats[pi];
        if (!p || !Array.isArray(p.notes) || !p.notes.length) continue;
        const steps = new Set();
        for (const nt of p.notes) {
          if (!nt) continue;
          steps.add(nt.s);
          if (nt.w) words.push(nt.w);
        }
        onsetCount += steps.size;
      }
      return { order, onsetCount, fromNotes: words.join(' ') };
    };
    let voiceUi = null;
    if (!isDrums && patch && Array.isArray(patch.ops)) {
      const vIdx = patch.ops.findIndex(o => o && o.type === 'VOICE');
      if (vIdx >= 0) {
        const vo = patch.ops[vIdx];
        const liInfo = gatherTrackLyricInfo(tr);
        if (voxLyricDrafts[ti] == null) {
          voxLyricDrafts[ti] = tr.lyric || liInfo.fromNotes || '';
        }
        voiceUi = {
          op_idx: vIdx,
          op_letter: 'ABCD'[vIdx] || 'A',
          engine: vo.engine != null ? vo.engine : 3,
          voice_type: vo.voiceType != null ? vo.voiceType : 1,
          style: vo.style != null ? Math.round(vo.style) : 0,
          choir: vo.choir != null ? Math.round(vo.choir) : 1,
          harmony: vo.harmony != null ? Math.round(vo.harmony) : 0,
          lang: tr.lang || 'EN',
          effort: Math.round(vo.effort != null ? vo.effort : 50),
          diction: Math.round(vo.diction != null ? vo.diction : 50),
          breath: Math.round(vo.breath != null ? vo.breath : 10),
          vowel: Math.round(vo.vowel != null ? vo.vowel : 0),
          ring: Math.round(vo.singRing != null ? vo.singRing : 15),
          growl: Math.round(vo.growl != null ? vo.growl : 0),
          vib_rate: Math.round((vo.vibRate != null ? vo.vibRate : 5.5) * 10) / 10,
          legato: Math.round(vo.legato != null ? vo.legato : 50),
          lyric_draft: voxLyricDrafts[ti],
          note_count: liInfo.onsetCount,
        };
      }
    }
    let umlUi = null;
    let physUi = null;
    let sampleUi = null;
    let n9Instances = [];
    const physList = SPL.meta.physPresets || [];
    const drumList = SPL.meta.drumCircuits || [];
    const adrumList = SPL.meta.acousticDrums || [];
    const n9Tags = SPL.meta.n9Cores.map(c => c.tag);
    const labelForProg = p => {
      const physical = physList.find(m => m.prog === (p >= 128 && p <= 130 ? 131 : p));
      if (physical) return physical.name;
      if (p >= 159 && adrumList[p - 159]) return adrumList[p - 159].name;
      if (p >= 147 && drumList[p - 147]) return drumList[p - 147].name;
      return gmNames[p] || ('GM ' + (p + 1));
    };
    const shortTagForOp = o => {
      if (!o || o.type !== 'BUILT' || !o.inst || !Array.isArray(o.inst.parts)) return 'OFF';
      const dp = o.inst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!dp) return 'OFF';
      const s0 = dp.set || dp.params || {};
      if (s0.pcmA != null && Math.round(s0.pcmA) >= 0) return 'PCM';
      const ca = clamp(Math.round(s0.coreA != null ? s0.coreA : 0), 0, 11);
      const pa = clamp(Math.round(s0.program != null ? s0.program : 0), 0, 182);
      if (ca === 0 && pa >= 159 && pa <= 170) return 'ADRUM';
      if (ca === 0 && pa >= 171 && pa <= 173) return 'EP';
      if (ca === 0 && pa >= 174 && pa <= 176) return 'ORGAN';
      if (ca === 0 && pa >= 177 && pa <= 179) return 'BOW';
      if (ca === 0 && pa >= 180 && pa <= 182) return 'MAL';
      if (ca === 0 && pa >= 147) return 'DRUM';
      if (ca === 0 && pa >= 128) {
        if (pa <= 131) return 'PIANO';
        if (pa <= 137) return 'GTR';
        if (pa <= 142) return 'BRASS';
        return 'SAX';
      }
      return n9Tags[ca] || 'N9';
    };
    const coreVoiceLabel = (ca, pa, matter, drive) => {
      if (ca === 0) return pa >= 128 ? labelForProg(pa).replace(/^Model\s+/i, '') : labelForProg(pa);
      const vList = (SPL.meta.n9CoreVoices || [])[ca] || [];
      if (!vList.length) return n9Tags[ca] || ('CORE ' + ca);
      let best = vList[0];
      let bestD = Infinity;
      for (const vc of vList) {
        const d = Math.abs((matter != null ? matter : 50) - (vc.matter != null ? vc.matter : 50))
          + Math.abs((drive != null ? drive : 50) - (vc.drive != null ? vc.drive : 50))
          + (vc.prog === pa ? -0.5 : 0);
        if (d < bestD) { bestD = d; best = vc; }
      }
      return best ? best.name : (n9Tags[ca] || 'N9');
    };
    const targetOpIdx = isDrums ? 0 : clamp(tSt.op || 0, 0, 3);
    const activeOp = (patch && Array.isArray(patch.ops) && patch.ops[targetOpIdx]) || null;
    const voicesArr = [];
    if (!isDrums && patch && Array.isArray(patch.ops)) {
      for (let oi = 0; oi < 4; ++oi) {
        const io = patch.ops[oi];
        const ddP0 = io && io.type === 'BUILT' && io.inst && Array.isArray(io.inst.parts)
          ? io.inst.parts.find(pt => pt && pt.kind === 'ddsp')
          : null;
        const on = !!ddP0;
        const ps = ddP0 ? (ddP0.set || ddP0.params || {}) : {};
        const pcm0 = ps.pcmA != null ? Math.round(ps.pcmA) : -1;
        const pa0 = clamp(Math.round(ps.program != null ? ps.program : 0), 0, 182);
        const ca0 = clamp(Math.round(ps.coreA != null ? ps.coreA : 0), 0, 11);
        const cubeIdx0 = ps.cubeIdx != null ? Math.max(0, Math.round(ps.cubeIdx)) : 0;
        const cubeName = (ca0 === 11 && Array.isArray(M.TABLE_ROM) && M.TABLE_ROM[cubeIdx0] && M.TABLE_ROM[cubeIdx0].name)
          ? String(M.TABLE_ROM[cubeIdx0].name).slice(0, 14)
          : ('CUBE ' + cubeIdx0);
        const dispCore = pcm0 >= 0 ? 9 : ca0;
        const smpName = pcm0 >= 0 && Array.isArray(M.samples) && M.samples[pcm0] && M.samples[pcm0].name
          ? String(M.samples[pcm0].name).slice(0, 14)
          : ('SMP ' + pcm0);
        const lbl = on
          ? (pcm0 >= 0 ? smpName : (ca0 === 11 ? cubeName : coreVoiceLabel(ca0, pa0, io && io.posY, io && io.posZ)))
          : '—';
        n9Instances.push({
          idx: oi,
          on,
          tag: shortTagForOp(io),
          label: on ? (pcm0 >= 0 ? smpName : (ca0 === 11 ? cubeName : (ca0 === 0 && pa0 >= 128 ? labelForProg(pa0).replace(/^Model\s+/i, '') : shortTagForOp(io)))) : '+ ADD',
          level: Math.round(io && io.level != null ? io.level : 85),
          pan: Math.round(io && io.pan != null ? io.pan : 0),
          ratio: Math.round(io && io.ratio != null ? io.ratio : 3),
          fine: Math.round(io && io.fine != null ? io.fine : 0),
        });
        voicesArr.push({
          idx: oi,
          on: on ? 1 : 0,
          core: dispCore,
          prog: pa0,
          pcm: pcm0,
          pcm_start: ps.pcmStart != null ? Number(ps.pcmStart) : 0,
          pcm_loop: ps.pcmLoop != null ? (ps.pcmLoop >= 0.5 ? 1 : 0) : 1,
          pcm_rev: ps.pcmRev != null ? (ps.pcmRev >= 0.5 ? 1 : 0) : 0,
          label: lbl,
          semi: Math.round(io && io.coarse != null ? io.coarse : 0),
          fine: Math.round(io && io.fine != null ? io.fine : 0),
          fixed: io && io.fixed ? 1 : 0,
          hz: Math.round(io && io.hz != null ? io.hz : 440),
          level: Math.round(io && io.level != null ? io.level : 100),
          pan: Math.round(io && io.pan != null ? io.pan : 0),
          env: (io && io.env) ? io.env : { a: 4, d: 300, s: 80, r: 250 },
        });
      }
    }
    if (isDrums && activeOp && activeOp.type === 'SAMPLE') {
      sampleUi = {
        sample: activeOp.sample != null ? String(activeOp.sample) : '',
        level: Math.round(activeOp.level != null ? activeOp.level : 100),
        pan: Math.round(activeOp.pan != null ? activeOp.pan : 0),
        coarse: Math.round(activeOp.coarse != null ? activeOp.coarse : 0),
        fine: Math.round(activeOp.fine != null ? activeOp.fine : 0),
        start: Math.round(activeOp.start != null ? activeOp.start : 0),
        rev: activeOp.rev ? 1 : 0,
      };
    }
    if (!isDrums && activeOp && (activeOp.type === 'PIANO' || activeOp.type === 'GUITAR' || activeOp.type === 'BRASS' || activeOp.type === 'WIND')) {
      physUi = {
        kind: activeOp.type,
        wave: Math.round(activeOp.wave != null ? activeOp.wave : 0),
        pos: Math.round(activeOp.pos != null ? activeOp.pos : 64),
        posY: Math.round(activeOp.posY != null ? activeOp.posY : 64),
        posZ: Math.round(activeOp.posZ != null ? activeOp.posZ : 64),
        damp: Math.round(activeOp.damp != null ? activeOp.damp : 50),
        snap: Math.round(activeOp.snap != null ? activeOp.snap : 50),
        cons: Math.round(activeOp.cons != null ? activeOp.cons : 60),
        breath: Math.round(activeOp.breath != null ? activeOp.breath : 0),
        detune: Math.round(activeOp.detune != null ? activeOp.detune : 12),
        sub: Math.round(activeOp.sub != null ? activeOp.sub : 0),
      };
    }
    // Resolve active Neural9 instance (melodic ops[opIdx] OR drum pad kit[padIdx].ops[0])
    const umlOp = (activeOp && activeOp.type === 'BUILT' && activeOp.inst && Array.isArray(activeOp.inst.parts)
      && activeOp.inst.parts.some(pt => pt && pt.kind === 'ddsp'))
      ? activeOp
      : ((!isDrums && patch && Array.isArray(patch.ops)) ? patch.ops.find(io => io && io.type === 'BUILT' && io.inst && Array.isArray(io.inst.parts) && io.inst.parts.some(pt => pt && pt.kind === 'ddsp')) : null);
    if (umlOp) {
      const ddPart = umlOp.inst.parts.find(pt => pt && pt.kind === 'ddsp');
      const ddP = ddPart.set || ddPart.params || {};
      const prog = clamp(Math.round(ddP.program != null ? ddP.program : 0), 0, 182);
      const target = clamp(Math.round(ddP.morphTarget != null ? ddP.morphTarget : 56), 0, 182);
      const coreA = clamp(Math.round(ddP.coreA != null ? ddP.coreA : (ddP.chipMode != null ? ddP.chipMode : 0)), 0, 11);
      const coreB = clamp(Math.round(ddP.coreB != null ? ddP.coreB : coreA), 0, 11);
      const actualOpIdx = (patch && Array.isArray(patch.ops)) ? Math.max(0, patch.ops.indexOf(umlOp)) : 0;
      if (!isDrums && tSt.op !== actualOpIdx) { tSt.op = actualOpIdx; tSt.env = actualOpIdx; }
      umlUi = {
        op_idx: isDrums ? 0 : actualOpIdx,
        level: Math.round(umlOp.level != null ? umlOp.level : 100),
        pan: Math.round(umlOp.pan != null ? umlOp.pan : 0),
        ratio: Math.round(umlOp.ratio != null ? umlOp.ratio : 3),
        coarse: Math.round(umlOp.coarse != null ? umlOp.coarse : 0),
        fine: Math.round(umlOp.fine != null ? umlOp.fine : 0),
        fixed: umlOp.fixed ? 1 : 0,
        hz: Math.round(umlOp.hz != null ? umlOp.hz : 440),
        prog,
        target,
        core_a: coreA,
        core_b: coreB,
        couple: clamp(Math.round(ddP.couple != null ? ddP.couple : 0), 0, 4),
        pcm_a: ddP.pcmA != null ? Math.round(ddP.pcmA) : -1,
        pcm_b: ddP.pcmB != null ? Math.round(ddP.pcmB) : -1,
        pcm_start: ddP.pcmStart != null ? Number(ddP.pcmStart) : 0,
        pcm_loop: ddP.pcmLoop != null ? (ddP.pcmLoop >= 0.5 ? 1 : 0) : 1,
        pcm_rev: ddP.pcmRev != null ? (ddP.pcmRev >= 0.5 ? 1 : 0) : 0,
        bus_in: ddP.busIn != null ? clamp(Math.round(ddP.busIn), 0, 12) : 0,
        bus_fx: ddP.busFx != null ? (ddP.busFx >= 0.5 ? 1 : 0) : 0,
        cube_idx: ddP.cubeIdx != null ? Math.round(ddP.cubeIdx) : 0,
        cube_name: (() => {
          const ci = ddP.cubeIdx != null ? Math.max(0, Math.round(ddP.cubeIdx)) : 0;
          const set = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM[ci] : null;
          return set && set.name ? String(set.name).slice(0, 16) : ('CUBE ' + ci);
        })(),
        cube_dims: (() => {
          const ci = ddP.cubeIdx != null ? Math.max(0, Math.round(ddP.cubeIdx)) : 0;
          const set = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM[ci] : null;
          if (!set) return '';
          const d = Array.isArray(set.dims) && set.dims.length >= 3 ? set.dims : [Array.isArray(set.frames) ? set.frames.length : 1, 1, 1];
          return d[0] + '×' + d[1] + '×' + d[2];
        })(),
        inst_out: clamp(Math.round(umlOp.out != null ? umlOp.out : 0), 0, 4),
        vec_on: tr.vecOn ? 1 : 0,
        vec_x: tr.vecX != null ? clamp(Math.round(tr.vecX), 0, 100) : 50,
        vec_y: tr.vecY != null ? clamp(Math.round(tr.vecY), 0, 100) : 50,
        vec_orbit: tr.vecOrbit != null ? clamp(Math.round(tr.vecOrbit), 0, 3) : 0,
        prog_name: labelForProg(prog),
        target_name: labelForProg(target),
        morph: Math.round(umlOp.pos != null ? umlOp.pos : 0),
        matter: Math.round(umlOp.posY != null ? umlOp.posY : 0),
        brass: Math.round(umlOp.posZ != null ? umlOp.posZ : 64),
        matter_b: Math.round(umlOp.pw != null ? umlOp.pw : 50),
        drive_b: Math.round(umlOp.fb != null ? umlOp.fb : 50),
        unison: Math.round(umlOp.damp != null ? umlOp.damp : 50),
        strike: Math.round(umlOp.snap != null ? umlOp.snap : 0),
        bright: Math.round(umlOp.cons != null ? umlOp.cons : 58),
        space: Math.round(umlOp.breath != null ? umlOp.breath : 45),
        active_count: isDrums ? 8 : n9Instances.filter(x => x.on).length,
      };
      // Populate voice_ui whenever Neural9 VOX (core 7) is active on Core A or Core B!
      if (!isDrums && (coreA === 7 || coreB === 7)) {
        const liInfoV = gatherTrackLyricInfo(tr);
        if (voxLyricDrafts[ti] == null) {
          voxLyricDrafts[ti] = tr.lyric || liInfoV.fromNotes || '';
        }
        voiceUi = {
          op_idx: actualOpIdx,
          op_letter: 'ABCD'[actualOpIdx] || 'A',
          engine: umlOp.engine != null ? umlOp.engine : 3,
          voice_type: umlOp.voiceType != null ? umlOp.voiceType : 2,
          style: umlOp.style != null ? Math.round(umlOp.style) : 1,
          choir: umlOp.choir != null ? Math.round(umlOp.choir) : 1,
          harmony: umlOp.harmony != null ? Math.round(umlOp.harmony) : 0,
          lang: tr.lang || 'EN',
          effort: Math.round(umlOp.effort != null ? umlOp.effort : 60),
          diction: Math.round(umlOp.diction != null ? umlOp.diction : 72),
          breath: Math.round(umlOp.breath != null ? umlOp.breath : 28),
          vowel: Math.round(umlOp.vowel != null ? umlOp.vowel : 0),
          ring: Math.round(umlOp.singRing != null ? umlOp.singRing : 28),
          growl: Math.round(umlOp.growl != null ? umlOp.growl : 0),
          vib_rate: Math.round((umlOp.vibRate != null ? umlOp.vibRate : 5.5) * 10) / 10,
          legato: Math.round(umlOp.legato != null ? umlOp.legato : 50),
          lyric_draft: voxLyricDrafts[ti],
          note_count: liInfoV.onsetCount,
        };
      }
    }
    const drumPads = isDrums && Array.isArray(tr.kit)
      ? tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)))
      : [];
    const list = isDrums ? presetCache.kits : presetCache.patches;
    let cats = ['ALL'];
    let items = [];
    if (list) {
      cats = ['ALL'].concat(Array.from(new Set(list.map(x => x.cat || 'OTHER'))));
      if (!cats.includes(tSt.cat)) tSt.cat = 'ALL';
      const filtered = tSt.cat === 'ALL' ? list : list.filter(x => (x.cat || 'OTHER') === tSt.cat);
      items = filtered.map(p => ({ name: p.name || '', cat: p.cat || '' }));
    } else {
      if (isDrums) needKits = true; else needPatches = true;
    }
    const n9MatGrid = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ({ mode: 0, amt: 0 })));
    if (patch && Array.isArray(patch.n9Mat)) {
      for (const e of patch.n9Mat) {
        if (Array.isArray(e) && e.length >= 4) {
          const sr = clamp(Math.round(Number(e[0]) || 0), 0, 3);
          const ds = clamp(Math.round(Number(e[1]) || 0), 0, 3);
          if (sr !== ds) {
            n9MatGrid[sr][ds] = {
              mode: clamp(Math.round(Number(e[2]) || 0), 0, 6),
              amt: clamp(Math.round(Number(e[3]) || 0), -100, 100),
            };
          }
        }
      }
    }
    const lfoIdxFromSrc = src => Math.max(0,N9_LFO_SRCS.indexOf(src));
    const findVecMod = dstName => {
      if (!patch || !Array.isArray(patch.mod)) return { lfo: 0, amt: 0 };
      const r = patch.mod.find(x => x && x.dst === dstName && Math.abs(Number(x.amt) || 0) > 0);
      return r ? { lfo: lfoIdxFromSrc(r.src), amt: Math.round(Number(r.amt) || 0) } : { lfo: 0, amt: 0 };
    };
    ctx.track_sound_data.push({
      pad: padIdx,
      op: isDrums ? 0 : (umlUi ? umlUi.op_idx : clamp(tSt.op || 0, 0, 3)),
      env: isDrums ? 0 : clamp(tSt.env != null ? tSt.env : (umlUi ? umlUi.op_idx : 0), 0, 4),
      lfo_sel: clamp(tSt.lfo_sel || 0, 0, 3),
      cat: tSt.cat || 'ALL',
      gm_fam: tSt.gm_fam || 'ALL',
      n9_slot: tSt.n9_slot === 'B' ? 'B' : 'A',
      patch,
      drum_pads: drumPads,
      n9_instances: n9Instances,
      voices: voicesArr,
      n9_mat: n9MatGrid,
      vec_mod_x: findVecMod('VEC X'),
      vec_mod_y: findVecMod('VEC Y'),
      voice_ui: voiceUi,
      universal_ml: umlUi,
      phys_ui: physUi,
      sample_ui: sampleUi,
      pad_level: isDrums && activeOp && activeOp.level != null ? Math.round(activeOp.level) : 100,
      pad_pan: isDrums && activeOp && activeOp.pan != null ? Math.round(activeOp.pan) : 0,
      pad_fine: isDrums && activeOp && activeOp.fine != null ? Math.round(activeOp.fine) : 0,
      presets_loaded: !!list,
      preset_cats: cats,
      preset_items: items,
    });
  }
  if (needPatches) loadPresetsFor(false);
  if (needKits) loadPresetsFor(true);

  ctx.track_ops_data = [];
  for (let ti = 0; ti < (s.tracks || []).length; ++ti) {
    if (effectiveRowView(ti) !== 'ops') {
      ctx.track_ops_data.push(null);
      continue;
    }
    const tr = s.tracks[ti];
    const opsSt = getTrackOpsState(s, ti);
    const bySec = (s.sections || []).map((sec, k) => {
      const sc = E.sceneOf(s, k);
      const pIdx = sc && sc.pats ? sc.pats[ti] : -1;
      const hasPat = pIdx != null && pIdx >= 0 && tr && tr.patterns && !!tr.patterns[pIdx];
      if (!hasPat) return { has_pat: false };
      const tfSt = getOrCreateTfState(s, k, ti);
      return {
        has_pat: true,
        n_bars: tfSt.nBars,
        lanes: tfSt.lanes,
        grids: tfSt.grids || {},
        cycle: tfSt.cycle,
        locked: tfSt.locked,
        fit_on: tfSt.fitOn,
        ops: tfSt.ops,
        note_ts: noteOnsetsForSection(tfSt.baseNotes, tfSt.baseLen, tfSt.nBars),
      };
    });
    const fallbackPads = ['KICK', 'SNARE', 'HAT', 'OHAT', 'CLAP', 'TOM', 'PERC', 'CYM'];
    const drumPads = (tr && tr.mode === 3 && Array.isArray(tr.kit) && tr.kit.length)
      ? tr.kit.slice(0, 8).map((k, i) => (k && k.name) || fallbackPads[i])
      : fallbackPads;
    ctx.track_ops_data.push({
      sec: opsSt.sec,
      comb_voice: opsSt.comb_voice != null ? opsSt.comb_voice : -1,
      drum_pads: drumPads,
      active_layers: opsSt.active_layers.map(ly => ({ key: ly.key, op: ly.op, voice: ly.voice != null ? ly.voice : -1 })),
      by_sec: bySec,
      deck_ops: flatDeckOps(!!(tr && tr.mode === 3)),
    });
  }

  if (ui.chord_pop && s.progs && s.progs[ui.chord_pop.prog_idx]) {
    const pr = s.progs[ui.chord_pop.prog_idx];
    const path = H.pathOf(pr.chords, s);
    ctx.cof_places = path.map(e => ({
      pc: mod(curKey + H.latticePc(e.at[0], e.at[1]), 12),
      z: e.at[2] ? 1 : 0,
    }));
    const sel = ui.chord_pop.sel >= 0 && ui.chord_pop.sel < pr.chords.length ? ui.chord_pop.sel : pr.chords.length - 1;
    ui.chord_pop.sel = sel;
    if (sel >= 0 && pr.chords[sel] && H.suggest) {
      ctx.cof_suggestions = H.suggest(pr.chords[sel], s).slice(0, 4).map(sg => ({ label: chordLetters(sg, s) }));
    }
  }

  if(ui.hub_open && ui.hub_tab==='genres' && M.band)ctx.genre_options=buildGenrePickerOptions(M.band.genres(),'');
  if (ui.guide && bandState.ready && M.band) {
    const allG = M.band.genres();
    ctx.genre_count = allG.length;
    ctx.genre_options = buildGenrePickerOptions(allG, ui.guide.search);
    ctx.guide_cands = (guideRuntime ? guideRuntime.cands : []).map(c => ({
      label: c.label, sub: c.sub || '', badge: c.badge || '', preview: c.preview,
    }));
  }

  if (ui.pro && proRuntime) {
    if (bandState.ready && M.band) {
      const allG = M.band.genres();
      ctx.genre_count = allG.length;
      ctx.genre_options = buildGenrePickerOptions(allG, ui.pro.search);
    }
    ctx.pro_prog_options = (proRuntime.progOptions || []).map(o => ({
      label: o.name + (o.text ? ' — ' + o.text : ''),
    }));
    const gs = proRuntime.genreSong || s;
    const pr0 = gs.progs && gs.progs[0];
    const chs = (pr0 && pr0.chords) || [];
    const barLabels = [];
    for (let b = 0; b < 4; ++b) {
      const ch = chs.length ? chs[b % chs.length] : null;
      barLabels.push(ch && H && H.name ? H.name(ch, gs) : 'I');
    }
    ctx.pro_bar_chord_labels = barLabels;
    ctx.pro_bar1_chord_label = barLabels[0] || 'I';
    const c0Info = chs[0] ? SPL.chordInfoFor(gs, chs[0]) : null;
    if (c0Info) {
      ctx.pro_bar1_root = c0Info.root;
      ctx.pro_bar1_tones = c0Info.tones;
    }
    const dIdx = proRuntime.roleTracks.drums;
    const dTr = dIdx >= 0 && gs.tracks[dIdx];
    if (dTr && Array.isArray(dTr.kit)) {
      ctx.pro_drum_pads = dTr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
    }
    ctx.pro_motifs = proRuntime.motifs;
    ctx.pro_sections = proRuntime.sections;
    ctx.pro_sec_preview = proRuntime.secPreview;
  }

  if (ui.tf && s.sections[ui.tf.sec] && s.tracks[ui.tf.track]) {
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    ctx.tf_state = {
      n_bars: st.nBars,
      lanes: st.lanes,
      cycle: st.cycle,
      locked: st.locked,
      fit_on: st.fitOn,
      ops: st.ops,
    };
    ctx.tf_view = tfRuntime.view;
    ctx.tf_spl_text = ui.tf.spl_lib === 'live' ? tfRuntime.splCode : SPL.getLibrarySource(ui.tf.spl_lib);
  }

  if (ui.home_spl) {
    ctx.home_spl_text = homeSplDraft;
  }

  return ctx;
}

// ======================================================================= GENERIC SPL-NODE -> DOM/SVG MOUNTER
// Reuse the SPL renderer for just the active strip. Leave the pointer target
// mounted and coalesce moves while a previous frame is in flight.
let pendingStrip=null,paintingStrip=false;
function previewRow(el){
  const row=el.closest('.row-track,.desk-detail>.lane-body-sig');
  if(!row?.querySelector('svg:not(.ds-icon)'))return;
  pendingStrip=row;
  if(paintingStrip)return;
  paintingStrip=true;
  requestAnimationFrame(async ()=>{
    const root=pendingStrip;
    pendingStrip=null;
    try{
      if(!root.isConnected)return;
      const s=song(),snap=buildSongSnapshot(s),ctx=buildHostContext(s);
      const id=root.dataset.track??root.dataset.sigTrack,ti=Number(id);
      const fn=({submix:'render_submix_row',fxrack:'render_fx_rack_row',master:'render_master_mix_row'})[id];
      const channel=root.matches('.desk-detail>.lane-body-sig');
      const body=fn||channel?root:root.querySelector('.lane-body-sig');
      if(!body)return;
      const tree=fn?await SPL.call(fn,snap,ui,ctx):
        await SPL.call(root.dataset.rowView==='sound'?'render_sound_row':'render_mix_row',snap,snap.tracks[ti],ti,channel?{...ui,compact_all:false,compact_rows:{}}:ui,ctx);
      if(!body.isConnected)return;
      const previews=[];
      function visit(node){
        if(node?.t==='svg' && !node.c?.includes('ds-icon'))previews.push(node);
        else node?.ch?.forEach(visit);
      }
      visit(tree);
      const old=body.querySelectorAll('svg:not(.ds-icon)');
      if(old.length===previews.length)old.forEach((svg,i)=>svg.replaceWith(mountNode(previews[i],true)));
      if(channel){
        const eq=body.querySelector('.eq-oled-wrap svg');
        const mini=appEl.querySelector('.desk-strip.selected .desk-eq');
        if(eq && mini)mini.replaceChildren(eq.cloneNode(true));
      }
    }finally{
      paintingStrip=false;
      if(pendingStrip)previewRow(pendingStrip);
    }
  });
}

function mountNode(node, parentSvg = false) {
  if (node == null) return null;
  if (node.t === 'frag') {
    const frag = document.createDocumentFragment();
    for (const child of node.ch || []) {
      const el = mountNode(child, parentSvg);
      if (el) frag.appendChild(el);
    }
    return frag;
  }
  const isSvg = !!(node.svg || parentSvg);
  const el = isSvg ? document.createElementNS(SVG_NS, node.t) : document.createElement(node.t);

  if (node.c) {
    if (isSvg) el.setAttribute('class', node.c);
    else el.className = node.c;
  }
  if (node.a) {
    for (const [k, val] of Object.entries(node.a)) {
      if (val === false || val == null) continue;
      if (val === true) {
        if (!isSvg && (k === 'disabled' || k === 'selected' || k === 'readonly' || k === 'checked')) {
          el[k === 'readonly' ? 'readOnly' : k] = true;
        } else {
          el.setAttribute(k, '');
        }
      } else {
        el.setAttribute(k, String(val));
      }
    }
  }
  if (node.s) {
    for (const [k, val] of Object.entries(node.s)) {
      if (k.startsWith('--')) el.style.setProperty(k, String(val));
      else el.style[k] = String(val);
    }
  }
  if (node.txt != null) el.textContent = String(node.txt);
  if (node.infoSlider) window.S88Studio.infoSlider = window.S88Studio.infoSliderFactory(node.infoSlider,mountNode);
  if (node.icon) window.S88Studio.icon(el, node.icon);

  if (Array.isArray(node.ch)) {
    for (const child of node.ch) {
      const cEl = mountNode(child, isSvg);
      if (cEl) el.appendChild(cEl);
    }
  }
  if (node.v != null && !isSvg) el.value = String(node.v);

  if (node.on) {
    for (const [evName, act] of Object.entries(node.on)) {
      const opts = evName === 'wheel' ? { passive: false } : undefined;
      el.addEventListener(evName, ev => {
        if (act.stop) ev.stopPropagation();
        if (act.prevent || evName === 'wheel' || evName === 'contextmenu') ev.preventDefault();
        if (act.do && act.do !== 'noop') dispatchAction(act, ev, el);
      }, opts);
    }
  }
  if (node.drag) attachDrag(el, node.drag);
  if (node.picker) attachPicker(el, node.picker);
  return el;
}

// ======================================================================= CUSTOM HORIZONTAL HIERARCHICAL PICKER & COMPACT SHEETS
const LS_PICKER_FAVS = 's88.picker.favs.v1';
let activePicker = null; // { rootEl, close }

function loadPickerFavs() {
  try {
    const raw = localStorage.getItem(LS_PICKER_FAVS);
    const parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) { return {}; }
}

function savePickerFavs(map) {
  try { localStorage.setItem(LS_PICKER_FAVS, JSON.stringify(map)); } catch (e) {}
}

function pickerCatIcon(cat) {
  const c = String(cat || '').toLowerCase();
  if (c.includes('fav')) return '★';
  if (c.includes('time') || c.includes('rhythm')) return '⏱';
  if (c.includes('pitch') || c.includes('harm') || c.includes('scale') || c.includes('key')) return '🎵';
  if (c.includes('chop') || c.includes('slice') || c.includes('gate')) return '✂';
  if (c.includes('order') || c.includes('seq')) return '⇄';
  if (c.includes('shape') || c.includes('dyn') || c.includes('expr')) return '✦';
  if (c.includes('filter')) return '🎛';
  if (c.includes('mix') || c.includes('send') || c.includes('fx')) return '⚡';
  if (c.includes('tone') || c.includes('eq')) return '🎚';
  if (c.includes('drum') || c.includes('kit') || c.includes('perc')) return '🥁';
  if (c.includes('bass')) return '🎸';
  if (c.includes('lead') || c.includes('synth')) return '⚡';
  if (c.includes('pad') || c.includes('atm') || c.includes('string')) return '🌊';
  if (c.includes('piano') || c.includes('key') || c.includes('organ')) return '🎹';
  if (c.includes('brass') || c.includes('wind') || c.includes('reed')) return '🎺';
  if (c.includes('vox') || c.includes('voice')) return '🎤';
  return '◆';
}

function closeStellatePicker() {
  if (!activePicker) return;
  const cur = activePicker;
  activePicker = null;
  if (cur.rootEl && cur.rootEl.parentNode) cur.rootEl.parentNode.removeChild(cur.rootEl);
}

function normalizePickerItems(spec) {
  const raw = Array.isArray(spec.opts) ? spec.opts : [];
  const actDo = (spec.act && spec.act.do) || 'generic';
  const out = [];
  for (const o of raw) {
    if (!o) continue;
    const v = String(o.v != null ? o.v : '');
    let label = String(o.label != null ? o.label : v);
    if (v === '' && (/^[+]|^load\b/i.test(label.trim()) || label.includes('…'))) continue;
    let cat = o.cat ? String(o.cat) : '';
    let sub = o.sub ? String(o.sub) : '';
    let icon = o.icon ? String(o.icon) : '';
    // Parse "CAT: Title" prefixes cleanly into hierarchy categories
    const colon = label.indexOf(': ');
    if (!cat && colon > 0 && colon <= 14 && label.slice(0, colon) === label.slice(0, colon).toUpperCase()) {
      cat = label.slice(0, colon).charAt(0) + label.slice(1, colon).toLowerCase();
      label = label.slice(colon + 2);
    }
    // Parse "Name [Category]" suffix
    const br = !cat ? label.match(/^(.+?)\s+\[([^\]]+)\]$/) : null;
    if (br) {
      label = br[1];
      cat = br[2];
    }
    if (!cat) {
      if (actDo === 'modulate_scale' || actDo === 'pro_set_scale') {
        const up = label.toUpperCase();
        if (up.includes('MAJOR') || up.includes('LYDIAN') || up.includes('MIXOLYDIAN') || up.includes('IONIAN')) cat = 'Major / Bright';
        else if (up.includes('MINOR') || up.includes('DORIAN') || up.includes('PHRYGIAN') || up.includes('AEOLIAN') || up.includes('LOCRIAN')) cat = 'Minor / Dark';
        else if (up.includes('PENTA') || up.includes('BLUES')) cat = 'Penta / Blues';
        else cat = 'Exotic / Modal';
      } else if (actDo === 'mix_ins_type' || actDo === 'mix_fx_type') {
        const up = label.toUpperCase();
        if (up.includes('REV') || up.includes('ROOM') || up.includes('HALL') || up.includes('PLATE') || up.includes('SPRING') || up.includes('SHIM')) cat = 'Reverb';
        else if (up.includes('DEL') || up.includes('ECHO') || up.includes('TAPE') || up.includes('PING') || up.includes('DUB')) cat = 'Delay';
        else if (up.includes('CHOR') || up.includes('FLANG') || up.includes('PHAS') || up.includes('TREM') || up.includes('VIB')) cat = 'Modulation';
        else if (up.includes('COMP') || up.includes('LIM') || up.includes('EQ') || up.includes('FILT') || up.includes('GATE')) cat = 'Dynamics / EQ';
        else cat = 'Drive / FX';
      } else if (actDo === 'set_section_trans') {
        cat = 'Transitions';
      }
    }
    if (!icon) icon = pickerCatIcon(cat || label);
    out.push({ v, label, cat, icon, sub });
  }
  return out;
}

function openStellatePicker(ev, triggerEl, spec) {
  closeStellatePicker();
  if (!spec || !spec.act) return;
  const items = normalizePickerItems(spec);
  if (!items.length) return;
  const actDo = spec.act.do || 'pick';
  const ns = actDo.replace(/_sel$/, '');
  const cats = [];
  for (const it of items) {
    if (it.cat && !cats.includes(it.cat)) cats.push(it.cat);
  }
  const isBrowser = items.length > 9 || cats.length > 1;
  const favMap = loadPickerFavs();
  const favSet = new Set(Array.isArray(favMap[ns]) ? favMap[ns] : []);

  const root = document.createElement('div');
  root.id = 's88-picker-root';
  root.className = 's88-picker-root';

  const backdrop = document.createElement('div');
  backdrop.className = 's88-picker-backdrop';
  backdrop.addEventListener('mousedown', e => { e.stopPropagation(); closeStellatePicker(); });
  root.appendChild(backdrop);

  const panel = document.createElement('section');
  panel.className = 's88-picker ' + (isBrowser ? 'browser' : 'compact');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', spec.title || 'Select option');
  panel.addEventListener('mousedown', e => e.stopPropagation());
  panel.addEventListener('click', e => e.stopPropagation());

  const choose = item => {
    closeStellatePicker();
    const fakeEl = {
      value: String(item.v),
      closest: sel => (triggerEl && triggerEl.closest ? triggerEl.closest(sel) : null),
    };
    dispatchAction(spec.act, { stopPropagation() {}, preventDefault() {}, target: fakeEl }, fakeEl);
  };

  if (!isBrowser) {
    // Sleek, simple compact option sheet directly under the mouse
    if (spec.title) {
      const hdr = document.createElement('div');
      hdr.className = 'pk-compact-head';
      hdr.textContent = spec.title;
      panel.appendChild(hdr);
    }
    const row = document.createElement('div');
    row.className = 'pk-compact-grid';
    for (const it of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pk-compact-item' + (String(it.v) === String(spec.cur) ? ' active' : '');
      btn.setAttribute('data-pick-opt', String(it.v));
      const ico = document.createElement('span');
      ico.className = 'pk-item-ico';
      ico.textContent = it.icon;
      const lbl = document.createElement('span');
      lbl.className = 'pk-item-lbl';
      lbl.textContent = it.label;
      btn.appendChild(ico);
      btn.appendChild(lbl);
      if (it.sub) {
        const sb = document.createElement('span');
        sb.className = 'pk-item-sub';
        sb.textContent = it.sub;
        btn.appendChild(sb);
      }
      btn.addEventListener('click', () => choose(it));
      row.appendChild(btn);
    }
    panel.appendChild(row);
  } else {
    // Rich horizontal scrollable hierarchical browser with search + favorites
    let activeCat = 'ALL';
    let query = '';

    const top = document.createElement('div');
    top.className = 'pk-head';
    const titleEl = document.createElement('span');
    titleEl.className = 'pk-title';
    titleEl.textContent = spec.title || 'Browse';
    const countEl = document.createElement('span');
    countEl.className = 'pk-count';
    const searchEl = document.createElement('input');
    searchEl.type = 'search';
    searchEl.className = 'pk-search';
    searchEl.placeholder = 'Search…';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn xs';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeStellatePicker);
    top.appendChild(titleEl);
    top.appendChild(countEl);
    top.appendChild(searchEl);
    top.appendChild(closeBtn);
    panel.appendChild(top);

    const tabBar = document.createElement('div');
    tabBar.className = 'pk-tabs';
    panel.appendChild(tabBar);

    const scroller = document.createElement('div');
    scroller.className = 'pk-hscroll';
    scroller.addEventListener('wheel', we => {
      if (Math.abs(we.deltaY) > Math.abs(we.deltaX)) {
        we.preventDefault();
        scroller.scrollLeft += we.deltaY;
      }
    }, { passive: false });
    panel.appendChild(scroller);

    const renderTabs = () => {
      tabBar.innerHTML = '';
      const defs = [
        { id: 'FAVS', label: 'Favorites (' + favSet.size + ')', icon: '★' },
        { id: 'ALL', label: 'All (' + items.length + ')', icon: '◈' },
      ];
      for (const c of cats) defs.push({ id: c, label: c, icon: pickerCatIcon(c) });
      for (const d of defs) {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'pk-tab' + (activeCat === d.id ? ' active' : '') + (d.id === 'FAVS' ? ' fav-tab' : '');
        tb.setAttribute('data-pk-cat', d.id);
        tb.textContent = d.icon + ' ' + d.label;
        tb.addEventListener('click', () => {
          activeCat = d.id;
          renderTabs();
          renderCards();
        });
        tabBar.appendChild(tb);
      }
    };

    const getFiltered = () => {
      const q = query.trim().toLowerCase();
      return items.filter(it => {
        if (activeCat === 'FAVS' && !favSet.has(it.v)) return false;
        if (activeCat !== 'ALL' && activeCat !== 'FAVS' && it.cat !== activeCat) return false;
        if (q) {
          const hay = (it.label + ' ' + it.cat + ' ' + it.sub + ' ' + it.v).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    };

    const renderCards = () => {
      const list = getFiltered();
      countEl.textContent = String(list.length);
      scroller.innerHTML = '';
      if (!list.length) {
        const emp = document.createElement('div');
        emp.className = 'pk-empty';
        emp.textContent = activeCat === 'FAVS' ? 'Star ★ any item to pin it to Favorites' : 'No matching options';
        scroller.appendChild(emp);
        return;
      }
      const grid = document.createElement('div');
      grid.className = 'pk-hgrid';
      const rows = list.length <= 6 ? Math.min(2, list.length) : (list.length <= 15 ? 3 : 4);
      grid.style.gridTemplateRows = 'repeat(' + rows + ', minmax(40px, auto))';
      for (const it of list) {
        const card = document.createElement('div');
        card.className = 'pk-card' + (String(it.v) === String(spec.cur) ? ' active' : '');
        card.setAttribute('data-pick-opt', String(it.v));
        card.setAttribute('role', 'button');
        card.tabIndex = 0;

        const ico = document.createElement('span');
        ico.className = 'pk-card-ico';
        ico.textContent = it.icon;

        const txt = document.createElement('div');
        txt.className = 'pk-card-txt';
        const nm = document.createElement('div');
        nm.className = 'pk-card-nm';
        nm.textContent = it.label;
        txt.appendChild(nm);
        if (it.sub || it.cat) {
          const sb = document.createElement('div');
          sb.className = 'pk-card-sub';
          sb.textContent = it.sub || it.cat;
          txt.appendChild(sb);
        }

        const star = document.createElement('button');
        star.type = 'button';
        const isFav = favSet.has(it.v);
        star.className = 'pk-star' + (isFav ? ' on' : '');
        star.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
        star.textContent = isFav ? '★' : '☆';
        star.addEventListener('click', se => {
          se.stopPropagation();
          if (favSet.has(it.v)) favSet.delete(it.v);
          else favSet.add(it.v);
          const allFavs = loadPickerFavs();
          allFavs[ns] = Array.from(favSet);
          savePickerFavs(allFavs);
          renderTabs();
          renderCards();
        });

        card.appendChild(ico);
        card.appendChild(txt);
        card.appendChild(star);
        card.addEventListener('click', () => choose(it));
        card.addEventListener('keydown', ke => {
          if (ke.key === 'Enter' || ke.key === ' ') { ke.preventDefault(); choose(it); }
        });
        grid.appendChild(card);
      }
      scroller.appendChild(grid);
    };

    searchEl.addEventListener('input', () => {
      query = searchEl.value;
      renderCards();
    });
    searchEl.addEventListener('keydown', ke => {
      if (ke.key === 'Escape') { ke.stopPropagation(); closeStellatePicker(); }
      else if (ke.key === 'Enter') {
        const list = getFiltered();
        if (list.length) choose(list[0]);
      }
    });

    renderTabs();
    renderCards();
    setTimeout(() => { try { searchEl.focus(); } catch (e) {} }, 0);
  }

  root.appendChild(panel);
  document.body.appendChild(root);

  // Position cleanly right under the mouse pointer (and strictly above #screen-bottom!)
  const rect = panel.getBoundingClientRect();
  const botEl = document.getElementById('screen-bottom');
  const maxBottom = botEl ? botEl.getBoundingClientRect().top - 8 : window.innerHeight - 44;
  const px = (ev && typeof ev.clientX === 'number' && ev.clientX > 0)
    ? ev.clientX - 16
    : (triggerEl ? triggerEl.getBoundingClientRect().left : 40);
  const py = (ev && typeof ev.clientY === 'number' && ev.clientY > 0)
    ? ev.clientY + 8
    : (triggerEl ? triggerEl.getBoundingClientRect().bottom + 4 : 80);
  const clampedX = clamp(Math.round(px), 10, Math.max(10, window.innerWidth - rect.width - 10));
  let clampedY = Math.round(py);
  if (clampedY + rect.height > maxBottom) {
    clampedY = Math.max(8, Math.round((ev && ev.clientY ? ev.clientY - rect.height - 8 : maxBottom - rect.height)));
  }
  clampedY = clamp(clampedY, 8, Math.max(8, maxBottom - rect.height));
  panel.style.left = clampedX + 'px';
  panel.style.top = clampedY + 'px';

  activePicker = { rootEl: root, close: closeStellatePicker };
}

function buildGenrePickerOptions(allG, query) {
  const q = String(query || '').trim().toUpperCase();
  const filtered = q
    ? allG.filter(g => [g.name, g.family, g.tradition, g.place, g.mode, g.tag].some(v => v && String(v).toUpperCase().includes(q)))
    : allG.slice();
  filtered.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  return filtered.map(g => ({
    name: g.name,
    label: g.name,
    cat: String(g.tradition || g.family || 'STYLE'),
    sub: `${g.bpm || '?'} BPM${g.place ? ' · ' + g.place : ''}`,
  }));
}

function attachPicker(el, spec) {
  el._s88PickerSpec = spec;
  el.addEventListener('click', ev => {
    ev.stopPropagation();
    if (el.disabled) return;
    openStellatePicker(ev, el, el._s88PickerSpec);
  });
}

// ======================================================================= GENERIC POINTER DRAG BINDINGS
function clientToSvg(svg, clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  return [
    ((clientX - rect.left) / Math.max(1, rect.width)) * 360,
    ((clientY - rect.top) / Math.max(1, rect.height)) * 360,
  ];
}

function fmtMs(ms) {
  const r = Math.round(Number(ms) || 0);
  if (r < 1000) return r + 'ms';
  if (r < 10000) return (r / 1000).toFixed(2) + 's';
  return (r / 1000).toFixed(1) + 's';
}

function showToast(msg) {
  showS88Toast(msg);
}

function eqLogThrough(v, lo, mid, hi, d) {
  return v <= d ? lo * Math.pow(mid / lo, v / d) : mid * Math.pow(hi / mid, (v - d) / (127 - d));
}

function fmtEqHz(hz) {
  return hz >= 1000 ? (hz >= 9950 ? Math.round(hz / 1000) + 'k' : (hz / 1000).toFixed(1) + 'k') : Math.round(hz) + 'Hz';
}

function formatInfoSliderVal(v, fmt, unit) {
  if (fmt === 'time') {
    return fmtMs(v);
  }
  if (fmt === 'pan') {
    const r = Math.round(v);
    return r === 0 ? 'C' : (r < 0 ? 'L' + Math.abs(r) : 'R' + r);
  }
  if (fmt === 'eq_db') {
    const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
    return (db > 0 ? '+' : '') + db + 'dB';
  }
  if (fmt === 'eq_cut') {
    return v <= 0.5 ? 'OFF' : fmtEqHz(eqLogThrough(clamp(v, 0, 127), 20, 100, 500, 64));
  }
  if (fmt === 'eq_lo_hz') {
    return fmtEqHz(eqLogThrough(clamp(v, 0, 127), 20, 100, 500, 64));
  }
  if (fmt === 'eq_mid_hz') {
    return fmtEqHz(eqLogThrough(clamp(v, 0, 127), 200, 1000, 8000, 55));
  }
  if (fmt === 'eq_hi_hz') {
    return fmtEqHz(eqLogThrough(clamp(v, 0, 127), 1500, 8000, 16000, 90));
  }
  if (fmt === 'eq_q') {
    return 'Q' + eqLogThrough(clamp(v, 0, 127), 0.3, 1, 6, 51).toFixed(1);
  }
  if (fmt === 'pct127') {
    return Math.round(clamp(v, 0, 127) / 127 * 100) + '%';
  }
  if (fmt === 'dx7alg') {
    const algs = ['ALG 5 E.PNO', 'ALG 1 BRASS', 'ALG 16 BELL', 'ALG 18 LEAD', 'ALG 22 CLAV', 'ALG 32 ORGAN'];
    return algs[clamp(Math.round((clamp(v, 0, 127) / 127) * 5), 0, 5)];
  }
  if (fmt === 'dx7alg100') {
    const algs = ['ALG 5 E.PNO', 'ALG 1 BRASS', 'ALG 16 BELL', 'ALG 18 LEAD', 'ALG 22 CLAV', 'ALG 32 ORGAN'];
    return algs[clamp(Math.round((clamp(v, 0, 100) / 100) * 5), 0, 5)];
  }
  const clean = Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
  return clean + (unit || '');
}

function attachDrag(el, spec) {
  if (spec.kind === 'infoslider') {
    return window.S88Studio.attachInfoSlider(el,spec,{formatInfoSliderVal,dispatchAction,scheduleRender,preview:previewRow});
  }
  el.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (spec.kind === 'auto_point') {
      e.preventDefault();
      e.stopPropagation();
      const canvas = el.closest('.auto-lane-canvas');
      if (!canvas) return;
      const s0 = song();
      const lanes = Array.isArray(s0.automation) ? clone(s0.automation) : [];
      const lIdx = lanes.findIndex(l => l && l.id === spec.lane_id);
      if (lIdx < 0 || !lanes[lIdx].points || !lanes[lIdx].points[spec.pt_idx]) return;
      const rect = canvas.getBoundingClientRect();
      const dragId = 'autopt:' + spec.lane_id + ':' + spec.pt_idx + ':' + Date.now();
      const svgEl = canvas.querySelector('.auto-lane-svg');
      const polyEl = svgEl && svgEl.querySelector('polyline');
      const fillEl = svgEl && svgEl.querySelector('polygon');
      let moved = false;
      const onMove = mv => {
        moved = true;
        const bar = clamp(Math.round(((mv.clientX - rect.left) / Math.max(1, spec.bar_w)) * 4) / 4, 0, spec.total_bars);
        const val = clamp(1 - (mv.clientY - rect.top - 6) / Math.max(1, spec.lane_h - 12), 0, 1);
        el.style.left = (bar * spec.bar_w).toFixed(1) + 'px';
        el.style.top = ((1 - val) * (spec.lane_h - 12) + 6).toFixed(1) + 'px';
        const pt = lanes[lIdx].points[spec.pt_idx];
        pt.bar = bar;
        pt.val = Math.round(val * 1000) / 1000;
        const sortedPts = lanes[lIdx].points.slice().sort((a, b) => a.bar - b.bar);
        if (sortedPts.length && polyEl) {
          const coords = sortedPts.map(p => [
            (clamp(p.bar, 0, spec.total_bars) * spec.bar_w).toFixed(1),
            ((1 - clamp(p.val, 0, 1)) * (spec.lane_h - 12) + 6).toFixed(1),
          ]);
          const lineStr = coords.map(c => c[0] + ',' + c[1]).join(' ');
          polyEl.setAttribute('points', lineStr);
          if (fillEl) {
            fillEl.setAttribute('points', coords[0][0] + ',' + spec.lane_h + ' ' + lineStr + ' ' + coords[coords.length - 1][0] + ',' + spec.lane_h);
          }
        }
        dispatchQuiet([O.set(['automation'], clone(lanes))], { label: 'MOVE AUTOMATION POINT', merge: dragId });
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (moved) {
          lanes[lIdx].points = cleanAutoPoints(lanes[lIdx].points);
          Doc.dispatch([O.set(['automation'], clone(lanes))], { label: 'AUTOMATION CURVE', merge: dragId });
          scheduleRender();
        }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'auto_lane_add') {
      if (e.target && e.target.closest('.auto-pt')) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const bar = clamp(Math.round(((e.clientX - rect.left) / Math.max(1, spec.bar_w)) * 4) / 4, 0, spec.total_bars);
      const val = clamp(1 - (e.clientY - rect.top - 6) / Math.max(1, spec.lane_h - 12), 0, 1);
      const curLanes = Array.isArray(song().automation) ? clone(song().automation) : [];
      const li = curLanes.findIndex(l => l && l.id === spec.lane_id);
      if (li >= 0) {
        curLanes[li].points = cleanAutoPoints((curLanes[li].points || []).concat([{ bar, val: Math.round(val * 1000) / 1000, curve: 'linear' }]));
        Doc.dispatch([O.set(['automation'], curLanes)], { label: 'ADD AUTOMATION POINT' });
      }
      return;
    }

    if (spec.kind === 'scene_move') {
      if (e.target.closest('button') || e.target.closest('.scene-resize')) return;
      e.preventDefault();
      let curIdx = spec.sec;
      const prevSel = ui.selected_sec;
      const x0 = e.clientX;
      let moved = false;
      const dragId = Date.now() + ':' + Math.random();
      ui.selected_sec = curIdx;
      const onMove = mv => {
        if (!moved && Math.abs(mv.clientX - x0) >= 6) {
          moved = true;
          ui.scene_drag = { mode: 'move', sec: curIdx };
          scheduleRender();
        }
        if (!moved) return;
        const blocks = Array.from(document.querySelectorAll('.scene-block'));
        for (const b of blocks) {
          const idx = Number(b.getAttribute('data-sec'));
          const r = b.getBoundingClientRect();
          const mid = r.left + r.width / 2;
          if ((idx > curIdx && mv.clientX > mid) || (idx < curIdx && mv.clientX < mid)) {
            if (moveScene(curIdx, idx, dragId)) {
              curIdx = idx;
              if (ui.scene_drag) ui.scene_drag.sec = curIdx;
            }
            break;
          }
        }
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        ui.scene_drag = null;
        if (!moved) {
          const now = Date.now();
          if (lastSceneClick.sec === curIdx && now - lastSceneClick.time < 340) {
            lastSceneClick = { sec: -1, time: 0 };
            const sNow = song();
            let sb = 0;
            for (let i = 0; i < curIdx && i < (sNow.sections || []).length; ++i) {
              sb += (sNow.sections[i].bars || 4) * (sNow.sections[i].repeat || 1);
            }
            const secObj = sNow.sections && sNow.sections[curIdx];
            const bars = secObj ? (secObj.bars || 4) * (secObj.repeat || 1) : 4;
            const sc = E.sceneOf(sNow, curIdx);
            startLoopRange({ kind: 'scene', sec: curIdx, start_bar: sb, end_bar: sb + bars, label: (sc && sc.name) || ('Scene ' + (curIdx + 1)) });
            return;
          }
          lastSceneClick = { sec: curIdx, time: now };
          if (curIdx !== prevSel) scheduleRender();
        } else {
          scheduleRender();
        }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'scene_resize') {
      e.preventDefault();
      e.stopPropagation();
      const sec = song().sections[spec.sec];
      if (!sec) return;
      const x0 = e.clientX;
      const startBars = sec.bars || 4;
      const dragId = Date.now() + ':' + Math.random();
      ui.selected_sec = spec.sec;
      ui.scene_drag = { mode: 'resize', sec: spec.sec };
      scheduleRender();
      const onMove = mv => {
        const nextBars = clamp(startBars + Math.round((mv.clientX - x0) / BAR_W), 1, BARS_MAX);
        resizeScene(spec.sec, nextBars, dragId);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        ui.scene_drag = null;
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'drum_vel') {
      if (e.button !== 0 || spec.pat < 0) return;
      e.preventDefault();
      e.stopPropagation();
      const s0 = song();
      const pat0 = s0 && s0.tracks[spec.track] && s0.tracks[spec.track].patterns[spec.pat];
      const nt0 = pat0 && pat0.notes && pat0.notes[spec.note_idx];
      if (!nt0) return;
      const y0 = e.clientY;
      const v0 = nt0.v != null ? nt0.v : 100;
      const onMove = mv => {
        const nv = clamp(Math.round(v0 + (y0 - mv.clientY) * 1.6), 12, 127);
        dispatchQuiet(E.setNote(song(), spec.track, spec.pat, spec.note_idx, { v: nv }), { label: 'DRUM VEL', merge: 'dv:' + spec.note_idx });
        const bar = el.parentElement && el.parentElement.querySelector('.ne-drum-hit-bar');
        if (bar) bar.style.height = Math.round((nv / 127) * 100) + '%';
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (M.flush) M.flush();
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'note_adj') {
      if (spec.pat < 0) return;
      e.preventDefault();
      e.stopPropagation();
      const s0 = song();
      const tr0 = s0 && s0.tracks && s0.tracks[spec.track];
      const pat0 = tr0 && tr0.patterns && tr0.patterns[spec.pat];
      if (!pat0 || !Array.isArray(pat0.notes) || !pat0.notes.length) return;

      const mode = spec.mode || 'v';
      const rect = el.getBoundingClientRect();
      const laneH = Math.max(24, spec.lane_h || rect.height || 92);
      const stepW = Math.max(12, spec.step_w || STEP_W);
      const dragId = 'noteadj:' + spec.track + ':' + spec.pat + ':' + mode + ':' + Date.now();
      let workingNotes = clone(pat0.notes);
      let changed = false;

      const hitStem = e.target && e.target.closest ? e.target.closest('.ne-adj-stem') : null;
      const lockedIdx = hitStem ? Number(hitStem.getAttribute('data-note-idx')) : -1;
      const startStep = clamp(Math.floor((e.clientX - rect.left) / stepW), 0, Math.max(0, spec.steps - 1));
      let sweptSteps = false;

      const computeVal = (clientY, isToggleClick, prevVal) => {
        const frac = clamp(1 - (clientY - rect.top - 12) / Math.max(1, laneH - 18), 0, 1);
        if (mode === 'p') return clamp(Math.round(frac * 100), 0, 100);
        if (mode === 'o') {
          const raw = clamp(Math.round((frac - 0.5) * 100), -50, 50);
          return Math.abs(raw) <= 3 ? 0 : raw;
        }
        if (mode === 'r') return clamp(Math.round(1 + frac * 7), 1, 8);
        if (mode === 'rv') return clamp(Math.round(frac * 127), 0, 127);
        if (mode === 'a' || mode === 'g') {
          if (isToggleClick && prevVal != null) return prevVal ? 0 : 1;
          return frac >= 0.45 ? 1 : 0;
        }
        return clamp(Math.round(1 + frac * 126), 1, 127);
      };

      const fmtAdjVal = val => {
        if (mode === 'p') return val + '%';
        if (mode === 'o') return (val > 0 ? '+' : '') + val;
        if (mode === 'r') return val + 'x';
        if (mode === 'a' || mode === 'g') return val ? 'ON' : '·';
        return String(val);
      };

      const paintStemDom = (idx, val) => {
        const stEl = el.querySelector('.ne-adj-stem[data-note-idx="' + idx + '"]');
        if (!stEl) return;
        stEl.setAttribute('data-val', String(val));
        const valNode = stEl.querySelector('.ne-adj-val');
        if (valNode) valNode.textContent = fmtAdjVal(val);
        const barEl = stEl.querySelector('.ne-adj-bar');
        if (barEl) {
          if (mode === 'o') {
            const midY = Math.round(laneH / 2);
            const mag = Math.max(3, Math.round((Math.abs(val) / 50) * (midY - 10)));
            barEl.style.height = mag + 'px';
            barEl.style.bottom = (val >= 0 ? midY : midY - mag) + 'px';
            barEl.style.background = val >= 0 ? '#4ad295' : '#f08a46';
          } else {
            const norm = mode === 'p' ? val / 100 : (mode === 'r' ? (val - 1) / 7 : (mode === 'a' || mode === 'g' ? (val ? 1 : 0) : val / 127));
            barEl.style.height = Math.max(4, Math.round(clamp(norm, 0, 1) * (laneH - 18))) + 'px';
          }
        }
        if (mode === 'a' || mode === 'g') stEl.classList.toggle('off', !val);
        if (mode === 'v') {
          const noteEl = document.querySelector('.ne-note[data-note-idx="' + idx + '"]');
          if (noteEl) noteEl.style.opacity = (0.42 + (val / 127) * 0.58).toFixed(2);
        }
      };

      const applyAt = (ev, isInitialClick) => {
        const curStep = clamp(Math.floor((ev.clientX - rect.left) / stepW), 0, Math.max(0, spec.steps - 1));
        if (curStep !== startStep) sweptSteps = true;
        const targetIdxs = [];
        if (!sweptSteps && lockedIdx >= 0 && lockedIdx < workingNotes.length) {
          targetIdxs.push(lockedIdx);
        } else {
          for (let i = 0; i < workingNotes.length; ++i) {
            if (workingNotes[i] && workingNotes[i].s === curStep) targetIdxs.push(i);
          }
        }
        if (!targetIdxs.length) return;
        let lastVal = null;
        for (const ni of targetIdxs) {
          const curNote = workingNotes[ni];
          const prev = curNote[mode] != null ? Number(curNote[mode]) : (mode === 'v' ? 100 : (mode === 'p' ? 100 : (mode === 'r' ? 1 : (mode === 'rv' ? 64 : 0))));
          const nextVal = computeVal(ev.clientY, isInitialClick, prev);
          if (curNote[mode] !== nextVal) {
            curNote[mode] = nextVal;
            changed = true;
          }
          lastVal = nextVal;
          paintStemDom(ni, nextVal);
        }
        const readout = document.querySelector('.ne-adj-readout');
        if (readout && lastVal != null) {
          const names = { v: 'Velocity', p: 'Probability', o: 'Timing', r: 'Ratchet', rv: 'Release', a: 'Accent', g: 'Glide' };
          readout.textContent = 'Step ' + (curStep + 1) + ' · ' + (names[mode] || mode) + ' ' + fmtAdjVal(lastVal);
        }
        if (changed) {
          dispatchQuiet([O.set(['tracks', spec.track, 'patterns', spec.pat, 'notes'], clone(workingNotes))], {
            label: 'NOTE ' + mode.toUpperCase(),
            merge: dragId,
          });
          if (M.flush) M.flush();
        }
      };

      applyAt(e, true);
      const onMove = mv => applyAt(mv, false);
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (changed) {
          Doc.dispatch([O.set(['tracks', spec.track, 'patterns', spec.pat, 'notes'], clone(workingNotes))], {
            label: 'NOTE ' + mode.toUpperCase(),
            merge: dragId,
          });
          if (M.flush) M.flush();
          scheduleRender();
        }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'sub_move' || spec.kind === 'sub_resize') {
      if (e.button !== 0 || spec.pat < 0) return;
      e.preventDefault();
      e.stopPropagation();
      const ed = ui.editor;
      if (!ed) return;
      const grid = el.closest('.ne-grid');
      if (!grid) return;
      const keyW = spec.key_w || 78;
      const headH = 24;
      const stepW = spec.step_w || 34;
      const rowH = grid.querySelector('.ne-row')?.getBoundingClientRect().height || spec.row_h || 22;
      const isDrums = !!spec.is_drums;
      const topLim = isDrums ? 7 : 127;
      const isMove = spec.kind === 'sub_move';
      const edge = spec.edge || '';
      const subIdx = Number(spec.sub_idx || 0);
      const startX = e.clientX;
      const startY = e.clientY;
      const s0 = song();
      const pat0 = s0 && s0.tracks[spec.track] && s0.tracks[spec.track].patterns[spec.pat];
      if (!pat0 || !pat0.subs || !pat0.subs[subIdx]) return;
      const u0 = pat0.subs[subIdx];
      let targetRect = { s: u0.s | 0, len: Math.max(1, u0.len | 0), lo: u0.lo | 0, hi: u0.hi | 0 };
      const rubber = document.getElementById('ne-rubber');

      const updateGhost = (mv) => {
        const dS = Math.round((mv.clientX - startX) / stepW);
        const dR = Math.round((mv.clientY - startY) / rowH);
        const dP = isDrums ? dR : -dR;
        let want = { s: u0.s | 0, len: Math.max(1, u0.len | 0), lo: u0.lo | 0, hi: u0.hi | 0 };
        if (isMove) {
          want.s = clamp(want.s + dS, 0, Math.max(0, (spec.steps || 16) - want.len));
          const span = want.hi - want.lo;
          want.lo = clamp(want.lo + dP, isDrums ? 0 : 36, (isDrums ? 7 : 84) - span);
          want.hi = want.lo + span;
        } else {
          if (edge === 'l') {
            const ns = clamp(u0.s + dS, 0, u0.s + u0.len - 1);
            want.s = ns; want.len = (u0.s + u0.len) - ns;
          } else if (edge === 'r') {
            want.len = clamp(u0.len + dS, 1, Math.max(1, (spec.steps || 16) - u0.s));
          } else if (edge === 't') {
            if (isDrums) {
              want.lo = clamp(u0.lo + dR, 0, u0.hi);
            } else {
              want.hi = clamp(u0.hi - dR, u0.lo, 84);
            }
          } else if (edge === 'b') {
            if (isDrums) {
              want.hi = clamp(u0.hi + dR, u0.lo, 7);
            } else {
              want.lo = clamp(u0.lo - dR, 36, u0.hi);
            }
          }
        }
        const reached = (E.subReach && E.subReach(pat0, subIdx, want, topLim, isMove)) || want;
        targetRect = reached;
        if (rubber) {
          const rTop = isDrums ? clamp(reached.lo, 0, 7) : clamp(84 - reached.hi, 0, 48);
          const rBot = isDrums ? clamp(reached.hi, 0, 7) : clamp(84 - reached.lo, 0, 48);
          const drops = (!isMove && E.subDrops) ? E.subDrops(pat0, subIdx, reached) : 0;
          rubber.className = 'ne-rubber on sub' + (drops > 0 ? ' warn' : '');
          rubber.style.left = (keyW + reached.s * stepW) + 'px';
          rubber.style.top = (headH + rTop * rowH) + 'px';
          rubber.style.width = (reached.len * stepW) + 'px';
          rubber.style.height = ((rBot - rTop + 1) * rowH) + 'px';
          const info = 'S' + (reached.s + 1) + '–' + (reached.s + reached.len) + ' (' + reached.len + 'st)' + (drops > 0 ? ' · −' + drops + ' hidden' : '');
          rubber.setAttribute('data-info', info);
        }
      };
      const onMove = mv => updateGhost(mv);
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (rubber) { rubber.className = 'ne-rubber'; rubber.removeAttribute('data-info'); }
        ed.sel_sub = subIdx;
        if (isMove) {
          const ops = E.moveSub(song(), spec.track, spec.pat, subIdx, { s: targetRect.s, lo: targetRect.lo }, topLim);
          if (ops.length) Doc.dispatch(ops, { label: 'MOVE SUB' });
        } else {
          const mode = ed.sub_resize_mode || 'crop';
          neApplySubResizeMode(song(), spec.track, spec.pat, subIdx, targetRect, mode, topLim);
        }
        if (M.flush) M.flush();
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'note_resize') {
      e.preventDefault();
      e.stopPropagation();
      const x0 = e.clientX;
      const stepW = spec.step_w || 34;
      const edge = spec.edge || 'r';
      const s0 = spec.step0 != null ? spec.step0 : 0;
      const len0 = spec.len0 || 1;
      const steps = spec.steps || 16;
      const onMove = mv => {
        const ds = Math.round((mv.clientX - x0) / stepW);
        if (edge === 'l') {
          const ns = clamp(s0 + ds, 0, s0 + len0 - 1);
          const nl = (s0 + len0) - ns;
          const ps = song().tracks[spec.track].patterns[spec.pat];
          if (ps && ps.notes[spec.note_idx]) {
            dispatchQuiet(E.setNote(song(), spec.track, spec.pat, spec.note_idx, { s: ns, l: nl }), { label: 'RESIZE NOTE', merge: 'nr:' + spec.note_idx });
          }
        } else {
          resizeNote(spec.track, spec.pat, spec.note_idx, clamp(len0 + ds, 1, Math.max(1, steps - s0)));
        }
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (M.flush) M.flush();
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'note_move') {
      if (e.button !== 0 || spec.pat < 0) return;
      if (e.target && e.target.closest && e.target.closest('.ne-note-resize')) return;
      e.preventDefault();
      e.stopPropagation();
      const ed = ui.editor;
      if (!ed) return;
      const idx = spec.note_idx;
      let sel = Array.isArray(ed.sel) ? ed.sel.slice() : [];
      if (e.shiftKey) {
        if (sel.includes(idx)) sel = sel.filter(x => x !== idx);
        else sel.push(idx);
        ed.sel = sel;
        scheduleRender();
        return;
      }
      if (!sel.includes(idx)) {
        sel = [idx];
        ed.sel = sel;
      }
      const s0 = song();
      const tr0 = s0 && s0.tracks && s0.tracks[spec.track];
      const pat0 = tr0 && tr0.patterns && tr0.patterns[spec.pat];
      if (!pat0 || !Array.isArray(pat0.notes)) return;

      const movingIdxs = sel.filter(i => i >= 0 && i < pat0.notes.length && pat0.notes[i]);
      if (!movingIdxs.length) return;
      const startNotes = movingIdxs.map(i => ({ idx: i, s: pat0.notes[i].s | 0, n: pat0.notes[i].n | 0 }));
      const stepW = spec.step_w || 34;
      const rowH = el.closest('.ne-row')?.getBoundingClientRect().height || spec.row_h || 22;
      const minPitch = spec.is_drums ? 0 : 36;
      const maxPitch = spec.is_drums ? 7 : 84;
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;
      let curDS = 0;
      let curDP = 0;
      let lastAudPitch = spec.pitch0;

      const noteEls = movingIdxs.map(i => document.querySelector('.ne-note[data-note-idx="' + i + '"]')).filter(Boolean);

      const onMove = mv => {
        const dx = mv.clientX - startX;
        const dy = mv.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 4) return;
        moved = true;
        let dStep = Math.round(dx / stepW);
        let dRow = Math.round(dy / rowH);
        let dPitch = spec.is_drums ? dRow : -dRow;
        for (const sn of startNotes) {
          dStep = clamp(dStep, -sn.s, Math.max(0, (spec.steps || 16) - 1 - sn.s));
          dPitch = clamp(dPitch, minPitch - sn.n, maxPitch - sn.n);
        }
        curDS = dStep;
        curDP = dPitch;
        const drawDR = spec.is_drums ? dPitch : -dPitch;
        noteEls.forEach(ne => {
          ne.classList.add('dragging');
          ne.style.transform = 'translate(' + (dStep * stepW) + 'px,' + (drawDR * rowH) + 'px)';
        });
        const newAud = spec.pitch0 + dPitch;
        if (newAud !== lastAudPitch) {
          lastAudPitch = newAud;
          previewNote(spec.track, newAud, 160);
        }
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        noteEls.forEach(ne => {
          ne.classList.remove('dragging');
          ne.style.transform = '';
        });
        if (moved && (curDS !== 0 || curDP !== 0)) {
          if (e.altKey) {
            const sCur = song();
            const patCur = sCur.tracks[spec.track].patterns[spec.pat];
            const baseLen = patCur.notes.length;
            const copies = movingIdxs.map(i => {
              const c = clone(patCur.notes[i]);
              c.s = clamp((c.s | 0) + curDS, 0, Math.max(0, (spec.steps || 16) - 1));
              c.n = clamp((c.n | 0) + curDP, minPitch, maxPitch);
              return c;
            });
            const ops = E.addNotes(sCur, spec.track, spec.pat, copies);
            if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE NOTES' })) {
              ed.sel = copies.map((_, k) => baseLen + k);
            }
          } else {
            const ops = E.setNotes(song(), spec.track, spec.pat, movingIdxs, nt => ({
              s: clamp((nt.s | 0) + curDS, 0, Math.max(0, (spec.steps || 16) - 1)),
              n: clamp((nt.n | 0) + curDP, minPitch, maxPitch),
            }));
            if (ops.length) {
              Doc.dispatch(ops, { label: 'MOVE NOTES' });
              if (M.flush) M.flush();
            }
            ed.sel = movingIdxs.slice();
          }
        }
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'ne_grid') {
      if (e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('.ne-key, .ne-step-head, .ne-note, .ne-sub-tag, .ne-sub-edge')) return;
      const ed = ui.editor;
      if (!ed) return;
      e.preventDefault();
      const keyW = spec.key_w || (spec.is_drums ? 170 : 78);
      const headH = 24;
      const stepW = spec.step_w || 34;
      const rowH = el.querySelector('.ne-row')?.getBoundingClientRect().height || spec.row_h || 22;
      const numRows = spec.is_drums ? 8 : (84 - 36 + 1);
      const steps = spec.steps || 16;
      const tool = spec.tool || ed.tool || 'draw';
      const rect = el.getBoundingClientRect();

      const coordsAt = (cx, cy) => {
        const sIdx = clamp(Math.floor((cx - rect.left - keyW) / stepW), 0, Math.max(0, steps - 1));
        const rIdx = clamp(Math.floor((cy - rect.top - headH) / rowH), 0, numRows - 1);
        const pitch = spec.is_drums ? rIdx : (84 - rIdx);
        return { sIdx, rIdx, pitch };
      };
      const startPt = coordsAt(e.clientX, e.clientY);
      if (e.clientX - rect.left < keyW || e.clientY - rect.top < headH) return;

      const ensurePatForEdit = () => {
        if (ed.pat >= 0) return ed.pat;
        const s0 = song();
        const tr0 = s0.tracks[ed.track];
        if (!tr0 || tr0.patterns.length >= E.PATTERNS_MAX) return -1;
        const newPat = { name: E.nextPatternName(tr0), len: ed.draft_len || 16, notes: [], mangles: [], lanes: [] };
        const newIdx = tr0.patterns.length;
        const addOp = O.insert(['tracks', ed.track, 'patterns'], newIdx, newPat);
        const s1 = O.applyAll(s0, [addOp]);
        const ops = [addOp].concat(E.setCell(s1, ed.sec, ed.track, newIdx, false));
        if (Doc.dispatch(ops, { label: 'NEW PATTERN' })) {
          ed.pat = newIdx;
          return newIdx;
        }
        return -1;
      };

      if (tool === 'erase') {
        if (ed.pat < 0) return;
        const eraseAt = pt => {
          const sCur = song();
          const patCur = sCur.tracks[ed.track].patterns[ed.pat];
          const hit = (patCur.notes || []).findIndex(n => n.n === pt.pitch && pt.sIdx >= n.s && pt.sIdx < n.s + (n.l || 1));
          if (hit >= 0) dispatchQuiet(E.removeNotes(sCur, ed.track, ed.pat, [hit]), { label: 'ERASE NOTE' });
        };
        eraseAt(startPt);
        const onMove = mv => eraseAt(coordsAt(mv.clientX, mv.clientY));
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          if (M.flush) M.flush();
          scheduleRender();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return;
      }

      if (tool === 'slice') {
        if (ed.pat < 0) return;
        const sCur = song();
        const patCur = sCur.tracks[ed.track].patterns[ed.pat];
        const hit = (patCur.notes || []).findIndex(n => n.n === startPt.pitch && startPt.sIdx > n.s && startPt.sIdx < n.s + (n.l || 1));
        if (hit >= 0) {
          const nt = patCur.notes[hit];
          const leftLen = startPt.sIdx - nt.s;
          const rightLen = (nt.s + (nt.l || 1)) - startPt.sIdx;
          const rightNote = Object.assign(clone(nt), { s: startPt.sIdx, l: rightLen });
          const ops = E.setNote(sCur, ed.track, ed.pat, hit, { l: leftLen }).concat(E.addNotes(O.applyAll(sCur, E.setNote(sCur, ed.track, ed.pat, hit, { l: leftLen })), ed.track, ed.pat, [rightNote]));
          if (ops.length) Doc.dispatch(ops, { label: 'SLICE NOTE' });
          scheduleRender();
        }
        return;
      }

      if (tool === 'chord' && !spec.is_drums) {
        const pIdx = ensurePatForEdit();
        if (pIdx < 0) return;
        const sNow = song();
        const keyPc = sNow.key || 0;
        const scSteps = (M.SCALES && M.SCALES[sNow.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
        const absScale = scSteps.map(iv => mod(keyPc + iv, 12));
        const ctype = ed.chord_type || 'triad';
        const stamp = [];
        const addDeg = (semiOff, stepDeg) => {
          if (stepDeg === 0) { stamp.push(startPt.pitch); return; }
          if (semiOff != null) { stamp.push(clamp(startPt.pitch + semiOff, 36, 84)); return; }
          const rel = mod(startPt.pitch - keyPc, 12);
          let di = 0;
          for (let i = 0; i < scSteps.length; i++) if (scSteps[i] <= rel) di = i;
          const target = di + stepDeg;
          const octAdd = Math.floor(target / scSteps.length);
          const dMod = mod(target, scSteps.length);
          const base = startPt.pitch - rel + octAdd * 12 + scSteps[dMod];
          stamp.push(clamp(base, 36, 84));
        };
        if (ctype === 'power') { addDeg(0, 0); addDeg(7, 0); addDeg(12, 0); }
        else if (ctype === 'sus2') { addDeg(0, 0); addDeg(2, 0); addDeg(7, 0); }
        else if (ctype === '7th') { addDeg(0, 0); addDeg(null, 2); addDeg(null, 4); addDeg(null, 6); }
        else { addDeg(0, 0); addDeg(null, 2); addDeg(null, 4); }
        const uniq = [...new Set(stamp)];
        const defDur = spec.def_dur || 4;
        const notes = uniq.map(n => ({ s: startPt.sIdx, n, l: defDur, v: 96 }));
        if (Doc.dispatch(E.addNotes(sNow, ed.track, pIdx, notes), { label: 'STAMP CHORD' })) {
          previewNote(ed.track, startPt.pitch, 260);
        }
        scheduleRender();
        return;
      }

      if (tool === 'draw') {
        const pIdx = ensurePatForEdit();
        if (pIdx < 0) return;
        const defDur = spec.is_drums ? 1 : (spec.def_dur || 2);
        const sNow = song();
        const patNow = sNow.tracks[ed.track].patterns[pIdx];
        const newNote = { s: startPt.sIdx, n: startPt.pitch, l: defDur, v: 100 };
        const existingHit = patNow.notes.findIndex(n => n.n === startPt.pitch && startPt.sIdx >= n.s && startPt.sIdx < n.s + (n.l || 1));
        if (existingHit >= 0 && !spec.is_drums) {
          ed.sel = [existingHit];
          scheduleRender();
          return;
        }
        const newNoteIdx = patNow.notes.length;
        const painted = new Set([startPt.sIdx + ':' + startPt.pitch]);
        let curDur = defDur;
        if (existingHit < 0) {
          Doc.dispatch(E.addNotes(sNow, ed.track, pIdx, [newNote]), { label: 'ADD NOTE' });
          ed.sel = [newNoteIdx];
          previewNote(ed.track, startPt.pitch, 200);
        }
        const rubber = document.getElementById('ne-rubber');
        const onMove = mv => {
          const pt = coordsAt(mv.clientX, mv.clientY);
          if (spec.is_drums) {
            const k = pt.sIdx + ':' + pt.pitch;
            if (painted.has(k)) return;
            painted.add(k);
            const ps = song().tracks[ed.track].patterns[pIdx];
            if (!ps.notes.some(n => n.n === pt.pitch && n.s === pt.sIdx)) {
              dispatchQuiet(E.addNotes(song(), ed.track, pIdx, [{ s: pt.sIdx, n: pt.pitch, l: 1, v: 100 }]), { label: 'DRAW DRUM' });
              previewNote(ed.track, pt.pitch, 120);
            }
          } else {
            const nextDur = clamp(pt.sIdx - startPt.sIdx + 1, 1, steps - startPt.sIdx);
            if (nextDur !== curDur) {
              curDur = nextDur;
              if (rubber) {
                rubber.className = 'ne-rubber on draw';
                rubber.style.left = (keyW + startPt.sIdx * stepW + 1) + 'px';
                rubber.style.top = (headH + startPt.rIdx * rowH + 2) + 'px';
                rubber.style.width = (curDur * stepW - 2) + 'px';
                rubber.style.height = (rowH - 4) + 'px';
              }
            }
          }
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          if (rubber) rubber.className = 'ne-rubber';
          if (!spec.is_drums && curDur !== defDur && existingHit < 0) {
            const ps = song().tracks[ed.track].patterns[pIdx];
            if (ps && ps.notes[newNoteIdx]) {
              Doc.dispatch(E.setNote(song(), ed.track, pIdx, newNoteIdx, { l: curDur }), { label: 'RESIZE NOTE' });
            }
          }
          if (M.flush) M.flush();
          scheduleRender();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return;
      }

      if (tool === 'select' || tool === 'sub') {
        const rubber = document.getElementById('ne-rubber');
        let dragged = false;
        let lastRect = { s: startPt.sIdx, len: 1, r0: startPt.rIdx, r1: startPt.rIdx, lo: startPt.pitch, hi: startPt.pitch };
        const updateBox = (mv) => {
          const pt = coordsAt(mv.clientX, mv.clientY);
          const sMin = Math.min(startPt.sIdx, pt.sIdx);
          const sMax = Math.max(startPt.sIdx, pt.sIdx);
          const rMin = Math.min(startPt.rIdx, pt.rIdx);
          const rMax = Math.max(startPt.rIdx, pt.rIdx);
          const lo = spec.is_drums ? rMin : (84 - rMax);
          const hi = spec.is_drums ? rMax : (84 - rMin);
          lastRect = { s: sMin, len: sMax - sMin + 1, r0: rMin, r1: rMax, lo, hi };
          if (rubber) {
            let cls = 'ne-rubber on ' + (tool === 'sub' ? 'sub' : 'sel');
            if (tool === 'sub' && ed.pat >= 0) {
              const patChk = song().tracks[ed.track].patterns[ed.pat];
              if (patChk && E.subFits && !E.subFits(patChk, lastRect)) cls += ' invalid';
            }
            rubber.className = cls;
            rubber.style.left = (keyW + sMin * stepW) + 'px';
            rubber.style.top = (headH + rMin * rowH) + 'px';
            rubber.style.width = ((sMax - sMin + 1) * stepW) + 'px';
            rubber.style.height = ((rMax - rMin + 1) * rowH) + 'px';
          }
        };
        const onMove = mv => {
          if (!dragged && Math.hypot(mv.clientX - e.clientX, mv.clientY - e.clientY) < 4) return;
          dragged = true;
          updateBox(mv);
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          if (rubber) rubber.className = 'ne-rubber';
          if (tool === 'select') {
            if (!dragged || ed.pat < 0) {
              ed.sel = [];
            } else {
              const pat = song().tracks[ed.track].patterns[ed.pat];
              const picked = [];
              (pat.notes || []).forEach((nt, ni) => {
                const ns = nt.s | 0;
                const ne = ns + (nt.l || 1);
                if (ne > lastRect.s && ns < lastRect.s + lastRect.len && nt.n >= lastRect.lo && nt.n <= lastRect.hi) {
                  picked.push(ni);
                }
              });
              ed.sel = picked;
            }
            scheduleRender();
            return;
          }
          // SUB tool
          if (!dragged) {
            if (ed.pat >= 0) {
              const pat = song().tracks[ed.track].patterns[ed.pat];
              const hitSub = (pat.subs || []).findIndex(u =>
                startPt.sIdx >= u.s && startPt.sIdx < u.s + u.len && startPt.pitch >= u.lo && startPt.pitch <= u.hi
              );
              if (hitSub >= 0) ed.sel_sub = hitSub;
            }
            scheduleRender();
            return;
          }
          const pIdx = ensurePatForEdit();
          if (pIdx < 0) return;
          const sNow = song();
          const patNow = sNow.tracks[ed.track].patterns[pIdx];
          const subRect = { s: lastRect.s, len: lastRect.len, lo: lastRect.lo, hi: lastRect.hi };
          if (E.subFits && E.subFits(patNow, subRect)) {
            const ops = E.addSub(sNow, ed.track, pIdx, subRect);
            if (ops.length && Doc.dispatch(ops, { label: 'ADD SUB' })) {
              ed.sel_sub = (patNow.subs ? patNow.subs.length : 0);
            }
          }
          scheduleRender();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return;
      }
    }

    if (spec.kind === 'inline_ops_lane') {
      e.preventDefault();
      e.stopPropagation();
      const s = song();
      if (!s || !s.sections[spec.sec] || !s.tracks[spec.track]) return;
      const st = getOrCreateTfState(s, spec.sec, spec.track);
      const lane = (SPL.meta.lanes || []).find(l => l.op === spec.op);
      if (!lane) return;
      const layerKey = spec.key || lane.op;
      const div = clampGridDiv((st.grids && st.grids[layerKey]) || 1);
      const totalCells = Math.max(1, Math.ceil(st.nBars * div));
      const noteTs = noteOnsetsForSection(st.baseNotes, st.baseLen, st.nBars);
      const now = Date.now();
      const tapKey = spec.track + ':' + spec.sec + ':' + layerKey;
      if (lastLaneTap.op === tapKey && now - lastLaneTap.time < 320) {
        lastLaneTap = { op: '', time: 0 };
        st.lanes[layerKey] = Array(totalCells).fill(lane.ident);
        commitTransforms(spec.sec, spec.track, st, null, 'CLEAR ' + lane.name.toUpperCase()).then(() => {
          if (M.flush) M.flush();
          saveUiStateSync();
          scheduleRender();
        });
        return;
      }
      lastLaneTap = { op: tapKey, time: now };
      const dragId = 'iops:' + spec.track + ':' + spec.sec + ':' + layerKey + ':' + now;
      const locked = new Set(st.locked || []);
      const cyc = st.cycle[layerKey] || 0;
      const cycCells = Math.max(0, Math.round(cyc * div));
      let last = null;
      let dragTick = 0;

      const updateClipPreviewLive = async () => {
        const sNow = song();
        const trNow = sNow && sNow.tracks[spec.track];
        const scNow = E.sceneOf(sNow, spec.sec);
        const secNow = sNow && sNow.sections[spec.sec];
        const pIdx = scNow && scNow.pats ? scNow.pats[spec.track] : -1;
        const patNow = trNow && pIdx >= 0 ? trNow.patterns[pIdx] : null;
        if (!patNow || !secNow) return;
        const bars = (secNow.bars || 4) * (secNow.repeat || 1);
        const col = ['#ff6633', '#ffbb22', '#99dd44', '#33ccbb', '#55aaff', '#8877ff', '#cc66ee', '#ff77bb'][spec.track % 8];
        const svgTree = await SPL.call('ui_clip_notes_svg', {
          name: patNow.name || 'A',
          len: patNow.len || 16,
          notes: (patNow.notes || []).map(n => ({ s: n.s, n: n.n, l: n.l || 1, v: n.v != null ? n.v : 100, o: n.o || 0, r: n.r || 1 })),
        }, trNow.mode === 3, bars, col);
        const cell = document.querySelector('.track-cell[data-sec="' + spec.sec + '"][data-track="' + spec.track + '"] .clip-box');
        if (cell && svgTree) {
          const oldSvg = cell.querySelector('.clip-notes, svg');
          const mounted = mountNode(svgTree, false);
          if (oldSvg && mounted) oldSvg.replaceWith(mounted);
        }
      };

      const paintAt = async ev => {
        const tickId = ++dragTick;
        const r = el.getBoundingClientRect();
        const k = clamp(Math.floor(((ev.clientX - r.left) / Math.max(1, r.width)) * totalCells), 0, totalCells - 1);
        const f = clamp(1 - ((ev.clientY - r.top) / Math.max(1, r.height) - 0.10) / 0.76, 0, 1);
        const targets = [];
        if (last && last.k !== k) {
          const dir = k > last.k ? 1 : -1;
          for (let j = last.k + dir; j !== k + dir; j += dir) {
            targets.push([j, last.f + ((f - last.f) * (j - last.k)) / (k - last.k)]);
          }
        } else targets.push([k, f]);
        last = { k, f };
        for (const [cellK, fracVal] of targets) {
          const v = await SPL.laneF2V(lane, fracVal);
          for (let j = 0; j < totalCells; ++j) {
            if (locked.has(Math.floor(j / Math.max(0.25, div)))) continue;
            if (cycCells ? (j % cycCells !== cellK % cycCells) : j !== cellK) continue;
            st.lanes[layerKey][j] = v;
          }
        }
        if (tickId !== dragTick) return;
        await commitTransforms(spec.sec, spec.track, st, dragId, 'DRAW ' + lane.name.toUpperCase());
        if (M.flush) M.flush();
        if (tickId !== dragTick) return;
        const rendered = await SPL.renderLaneSvg(lane, st.nBars, cyc, st.locked, st.lanes[layerKey], div, noteTs);
        if (tickId !== dragTick) return;
        el.innerHTML = '';
        el.appendChild(mountNode(rendered.svg, true));
        if (Array.isArray(rendered.labels) && rendered.labels.length) {
          const segW = Math.max(1, r.width);
          const wrap = document.createElement('div');
          wrap.className = 'op-cell-labels';
          for (const lb of rendered.labels) {
            if ((lb.width / 100) * segW < 26) continue;
            const sp = document.createElement('span');
            sp.className = 'op-cell-lbl';
            sp.style.left = lb.left.toFixed(1) + '%';
            sp.style.width = lb.width.toFixed(1) + '%';
            sp.style.top = lb.top.toFixed(1) + '%';
            sp.textContent = lb.text;
            wrap.appendChild(sp);
          }
          el.appendChild(wrap);
        }
        const rowEl = el.closest('.row-op-lane');
        const valEl = rowEl && rowEl.querySelector('.op-lane-readout, .op-lane-sum');
        if (valEl) valEl.textContent = gridDesc(div) + ' · ' + (rendered.summary || lane.sub || 'drag cells');
        await updateClipPreviewLive();
      };

      paintAt(e);
      const onMove = mv => { paintAt(mv); };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        saveUiStateSync();
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'lane_draw') {
      e.preventDefault();
      if (!ui.tf) return;
      const s = song();
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const lane = (SPL.meta.lanes || []).find(l => l.op === spec.op);
      if (!lane) return;
      const now = Date.now();
      if (lastLaneTap.op === lane.op && now - lastLaneTap.time < 320) {
        lastLaneTap = { op: '', time: 0 };
        st.lanes[lane.op] = Array(st.nBars).fill(lane.ident);
        ui.tf.flash = lane.name + ' lane cleared';
        tfRuntime.customSplDirty = false;
        commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'CLEAR LANE').then(() => refreshTfView(true));
        return;
      }
      lastLaneTap = { op: lane.op, time: now };
      const dragId = 'lane:' + lane.op + ':' + now;
      const locked = new Set(st.locked || []);
      const cyc = st.cycle[lane.op] || 0;
      let last = null;
      let dragTick = 0;

      const paintAt = async ev => {
        const tickId = ++dragTick;
        const r = el.getBoundingClientRect();
        const k = clamp(Math.floor(((ev.clientX - r.left) / Math.max(1, r.width)) * st.nBars), 0, st.nBars - 1);
        const f = clamp(1 - ((ev.clientY - r.top) / Math.max(1, r.height) - 0.06) / 0.88, 0, 1);
        const targets = [];
        if (last && last.k !== k) {
          const dir = k > last.k ? 1 : -1;
          for (let j = last.k + dir; j !== k + dir; j += dir) {
            targets.push([j, last.f + ((f - last.f) * (j - last.k)) / (k - last.k)]);
          }
        } else targets.push([k, f]);
        last = { k, f };
        for (const [barK, fracVal] of targets) {
          const v = await SPL.laneF2V(lane, fracVal);
          for (let j = 0; j < st.nBars; ++j) {
            if (locked.has(j)) continue;
            if (cyc ? (j % cyc !== barK % cyc) : j !== barK) continue;
            st.lanes[lane.op][j] = v;
          }
        }
        if (tickId !== dragTick || !ui.tf) return;
        tfRuntime.customSplDirty = false;
        await commitTransforms(ui.tf.sec, ui.tf.track, st, dragId, 'DRAW ' + lane.name.toUpperCase());
        if (tickId !== dragTick || !ui.tf) return;
        const rendered = await SPL.renderLaneSvg(lane, st.nBars, cyc, st.locked, st.lanes[lane.op]);
        if (tickId !== dragTick || !ui.tf) return;
        el.innerHTML = '';
        el.appendChild(mountNode(rendered.svg, true));
        const valEl = el.parentElement && el.parentElement.querySelector('.tf-lane-val');
        if (valEl) valEl.textContent = rendered.summary;
        await refreshTfView(false);
        const liveCard = document.querySelector('.tf-card');
        if (liveCard && tfRuntime.view) {
          const sNow = song();
          const trNow = sNow.tracks[ui.tf.track];
          const cardNode = await SPL.call('_render_tf_card_svg', ui.tf.track, !!(trNow && trNow.mode === 3), st.nBars, st.locked, tfRuntime.view);
          if (tickId === dragTick && cardNode) {
            liveCard.innerHTML = '';
            liveCard.appendChild(mountNode(cardNode, true));
          }
        }
      };
      paintAt(e);
      const onMove = mv => { paintAt(mv); };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        refreshTfView(true);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'cof_row') {
      e.preventDefault();
      e.stopPropagation();
      let cur = spec.idx;
      const dragId = Date.now() + ':' + Math.random();
      const onMove = mv => {
        for (const row of Array.from(document.querySelectorAll('.cof-row'))) {
          const idx = Number(row.getAttribute('data-idx'));
          const r = row.getBoundingClientRect();
          const midY = r.top + r.height / 2;
          if ((idx > cur && mv.clientY > midY) || (idx < cur && mv.clientY < midY)) {
            if (moveChord(spec.prog_idx, cur, idx, dragId)) cur = idx;
            break;
          }
        }
      };
      const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'cof_dot') {
      e.preventDefault();
      e.stopPropagation();
      const svg = document.querySelector('.cof-svg');
      if (!svg) return;
      const [sx0, sy0] = clientToSvg(svg, e.clientX, e.clientY);
      const isRing = Math.hypot(sx0 - spec.px, sy0 - spec.py) > 9;
      const dragId = Date.now() + ':' + Math.random();
      let a0 = Math.atan2(sy0 - spec.py, sx0 - spec.px);
      let turn = 0;
      let moved = false;
      if (ui.chord_pop && ui.chord_pop.sel !== spec.idx) ui.chord_pop.sel = spec.idx;
      const onMove = async mv => {
        if (!moved && Math.hypot(mv.clientX - e.clientX, mv.clientY - e.clientY) >= 4) moved = true;
        if (!moved) return;
        const liveSvg = document.querySelector('.cof-svg');
        if (!liveSvg) return;
        const [sx, sy] = clientToSvg(liveSvg, mv.clientX, mv.clientY);
        const sNow = song();
        const curChord = sNow.progs[spec.prog_idx] && sNow.progs[spec.prog_idx].chords[spec.idx];
        if (!curChord) return;
        if (isRing) {
          const a = Math.atan2(sy - spec.py, sx - spec.px);
          let da = a - a0;
          if (da > Math.PI) da -= 2 * Math.PI;
          if (da < -Math.PI) da += 2 * Math.PI;
          a0 = a;
          turn += da;
          const b = clamp(spec.beats0 + 2 * Math.round(turn / (Math.PI / 4)), 1, 64);
          if (b !== curChord.beats) updateChordAt(spec.prog_idx, spec.idx, { beats: b }, 'CHORD LENGTH', 'ring:' + dragId, false);
          return;
        }
        const scaleSteps = (M.SCALES && M.SCALES[sNow.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
        const names = H.rootNames ? H.rootNames(sNow) : H.ROOTS;
        const cq = await SPL.cofCellFromPoint(sNow.key || 0, scaleSteps, names, sx, sy);
        if (!cq) return;
        const eNow = H.place(curChord, sNow);
        const curPc = mod((sNow.key || 0) + H.latticePc(eNow.at[0], eNow.at[1]), 12);
        const curZ = eNow.at[2] ? 1 : 0;
        if (curPc === cq.pc && curZ === cq.z) return;
        const aLat = H.latticeOf(cq.pc - (sNow.key || 0));
        const ne = Object.assign({}, eNow, { at: [aLat[0], aLat[1], cq.z] });
        delete ne.q; delete ne.bass;
        const nc = Object.assign(H.chordAt(ne, sNow), curChord.pedal ? { pedal: curChord.pedal } : {}, curChord.addBass ? { addBass: 1 } : {});
        const nextList = sNow.progs[spec.prog_idx].chords.map((c2, k) => k === spec.idx ? nc : c2);
        if (setProgChords(spec.prog_idx, nextList, 'MOVE CHORD TRIAD', 'triad:' + dragId)) previewChord(nc);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (!moved) {
          const now = Date.now();
          if (!isRing && lastDotClick.progIdx === spec.prog_idx && lastDotClick.idx === spec.idx && now - lastDotClick.time < 340) {
            lastDotClick = { progIdx: -1, idx: -1, time: 0 };
            removeChordAt(spec.prog_idx, spec.idx);
          } else {
            lastDotClick = { progIdx: spec.prog_idx, idx: spec.idx, time: now };
            if (ui.chord_pop) ui.chord_pop.sel = spec.idx;
            const cur = song().progs[spec.prog_idx] && song().progs[spec.prog_idx].chords[spec.idx];
            if (cur) previewChord(cur);
            scheduleRender();
          }
        }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'cof_home') {
      e.preventDefault();
      e.stopPropagation();
      const onMove = async mv => {
        const liveSvg = document.querySelector('.cof-svg');
        if (!liveSvg) return;
        const [sx, sy] = clientToSvg(liveSvg, mv.clientX, mv.clientY);
        const sNow = song();
        const scaleSteps = (M.SCALES && M.SCALES[sNow.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
        const names = H.rootNames ? H.rootNames(sNow) : H.ROOTS;
        const q = await SPL.cofCellFromPoint(sNow.key || 0, scaleSteps, names, sx, sy);
        ui.home_drag = { x: clamp(sx, 24, 336), y: clamp(sy, 10, 350), hover_pc: q ? q.pc : -1, hover_z: q ? q.z : -1 };
        scheduleRender();
      };
      const onUp = async mv => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        const liveSvg = document.querySelector('.cof-svg');
        const drag = ui.home_drag;
        ui.home_drag = null;
        if (liveSvg && drag) {
          const [sx, sy] = clientToSvg(liveSvg, mv.clientX, mv.clientY);
          const sNow = song();
          const scaleSteps = (M.SCALES && M.SCALES[sNow.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
          const names = H.rootNames ? H.rootNames(sNow) : H.ROOTS;
          const q = await SPL.cofCellFromPoint(sNow.key || 0, scaleSteps, names, sx, sy);
          const isMinor = scaleSteps.includes(3) && !scaleSteps.includes(4);
          if (q && (q.pc !== (sNow.key || 0) || q.z !== (isMinor ? 1 : 0))) {
            const targetScale = q.z === (isMinor ? 1 : 0)
              ? (sNow.scale || 'MAJOR')
              : H.frameMove({ key: q.pc, scale: sNow.scale || 'MAJOR' }, 'PARALLEL').scale;
            modulateSong(q.pc, targetScale);
            return;
          }
        }
        scheduleRender();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }
  });
}

// ======================================================================= SPL ACTION DISPATCHER
// Resize a Sub box in 'crop' (default E.resizeSub), 'tile' (repeat variant contents), or 'stretch' (scale time) mode.
function neApplySubResizeMode(s, ti, pi, subIdx, newRect, mode, topLim) {
  const tr = s && s.tracks && s.tracks[ti];
  const pat = tr && tr.patterns && tr.patterns[pi];
  const u = pat && pat.subs && pat.subs[subIdx];
  if (!u) return false;
  const oldLen = Math.max(1, u.len | 0);
  const newLen = Math.max(1, newRect.len | 0);
  const ops = E.resizeSub(s, ti, pi, subIdx, newRect, topLim);
  if (!ops.length) return false;
  if (mode === 'crop' || oldLen === newLen) {
    return Doc.dispatch(ops, { label: 'RESIZE SUB' });
  }
  const s1 = O.applyAll(s, ops);
  const pat1 = s1.tracks[ti].patterns[pi];
  const u1 = pat1.subs[subIdx];
  const extraOps = [];
  if (mode === 'tile' && newLen > oldLen) {
    // Tile shown variant (live notes inside u1)
    const shownBase = pat1.notes.filter(n => E.subInside(u1, n) && (n.s - u1.s) < oldLen);
    const outside = pat1.notes.filter(n => !E.subInside(u1, n));
    const tiledShown = [];
    for (let rep = 0; rep * oldLen < newLen; rep++) {
      const off = rep * oldLen;
      for (const nt of shownBase) {
        const ns = nt.s + off;
        if (ns < u1.s + newLen) {
          const c = clone(nt);
          c.s = ns;
          c.l = Math.min(c.l || 1, u1.s + newLen - ns);
          tiledShown.push(c);
        }
      }
    }
    extraOps.push(O.set(['tracks', ti, 'patterns', pi, 'notes'], outside.concat(tiledShown)));
    // Tile hidden variants
    u1.vars.forEach((v, vi) => {
      if (vi === (u1.sel || 0)) return;
      const base = (v.notes || []).filter(n => n.s < oldLen);
      const outV = [];
      for (let rep = 0; rep * oldLen < newLen; rep++) {
        const off = rep * oldLen;
        for (const nt of base) {
          const ns = nt.s + off;
          if (ns < newLen) {
            const c = clone(nt);
            c.s = ns;
            c.l = Math.min(c.l || 1, newLen - ns);
            outV.push(c);
          }
        }
      }
      extraOps.push(O.set(['tracks', ti, 'patterns', pi, 'subs', subIdx, 'vars', vi, 'notes'], outV));
    });
  } else if (mode === 'stretch') {
    const ratio = newLen / oldLen;
    const shownBase = pat.notes.filter(n => E.subInside(u, n));
    const outside = pat1.notes.filter(n => !E.subInside(u1, n));
    const stretchedShown = shownBase.map(nt => {
      const c = clone(nt);
      const rel = Math.max(0, c.s - u.s);
      c.s = clamp(u1.s + Math.round(rel * ratio), u1.s, u1.s + newLen - 1);
      c.l = clamp(Math.max(1, Math.round((c.l || 1) * ratio)), 1, u1.s + newLen - c.s);
      return c;
    });
    extraOps.push(O.set(['tracks', ti, 'patterns', pi, 'notes'], outside.concat(stretchedShown)));
    u.vars.forEach((v, vi) => {
      if (vi === (u.sel || 0)) return;
      const outV = (v.notes || []).map(nt => {
        const c = clone(nt);
        c.s = clamp(Math.round(c.s * ratio), 0, newLen - 1);
        c.l = clamp(Math.max(1, Math.round((c.l || 1) * ratio)), 1, newLen - c.s);
        return c;
      }).filter(n => n.n >= 0 && n.n <= (u1.hi - u1.lo));
      extraOps.push(O.set(['tracks', ti, 'patterns', pi, 'subs', subIdx, 'vars', vi, 'notes'], outV));
    });
  }
  return Doc.dispatch(ops.concat(extraOps), { label: 'RESIZE SUB (' + mode.toUpperCase() + ')' });
}

async function dispatchAction(act, ev, el) {
  if (wbRuntime.macroRec && act && act.do && !String(act.do).startsWith('wb_macro')) {
    wbRuntime.macroSteps.push({ do: act.do, label: String(act.do), detail: act.val != null ? ('val=' + act.val) : (act.track != null ? ('track=' + act.track) : '') });
    if (wbRuntime.macroSteps.length > 60) wbRuntime.macroSteps.shift();
  }
  const s = song();
  switch (act.do) {
    case 'rerender': scheduleRender(); return;
    case 'toggle_look': {
      ui.look = ui.look === 'pixel' ? 'studio' : 'pixel';
      try { localStorage.setItem('s88.look', ui.look); } catch (e) {}
      applyLookClass(ui.look);
  probeLocalSamples();
      scheduleRender();
      return;
    }
    case 'phone_scene':
      ui.selected_sec=act.sec;
      saveUiStateSync();scheduleRender();return;
    case 'mix_layout':
      ui.mix_rows=!ui.mix_rows;
      scheduleRender();
      return;
    case 'sound_layout':
      ui.sound_rows = !ui.sound_rows;
      scheduleRender();
      return;
    case 'toggle_arr_notation': {
      ui.arr_notation = ui.arr_notation === false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'raw_toggle_kbd': {
      ui.raw_kbd_open = !ui.raw_kbd_open;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'raw_open_drawer': {
      closeRawDeepMenu();
      const d = act.drawer || '';
      ui.raw_drawer = (d === 'repl' || d === 'browser' || d === 'score' || d === 'learn') ? d : '';
      if (act.track != null) ui.active_track = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      if (d === 'sound' && act.track != null) {
        ui.row_views[String(ui.active_track)] = 'sound';
        loadPresetsFor(false);
        loadPresetsFor(true);
      } else if (d === 'repl') {
        ui.wb_tab = 'repl';
        ensureUnifiedLibIndex();
      } else if (d === 'browser') {
        ui.wb_tab = 'browser';
        ensureUnifiedLibIndex();
      } else if (d === 'score') {
        ui.tab = 'score';
      } else if (d === 'learn' && !ui.learn_id) {
        ui.learn_kind = 'room';
        ui.learn_id = 'genres';
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'raw_close_drawer': {
      closeRawDeepMenu();
      ui.raw_drawer = '';
      ui.wb_open = false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'raw_sound_mode': {
      ui.raw_sound_mode = act.mode === 'rows' ? 'rows' : 'n9';
      scheduleRender();
      return;
    }
    case 'raw_open_menu': {
      rawOpenDeepMenu(act, el);
      return;
    }
    case 'set_tab': {
      const allowed = new Set(['score', 'arrange', 'lanes', 'ops', 'sound', 'mix', 'learn', 'repl']);
      const nextTab = allowed.has(act.tab) ? act.tab : 'score';
      ui.tab = nextTab;
      ui.phone_timeline=false;
      ui.phone_all=false;
      ui.mix_rows=false;
      ui.mix_detail='';
      ui.sound_rows = false;
      ui.row_views = {};
      ui.cell_pop = null;
      if (nextTab === 'sound' && s.tracks.length) {
        loadPresetsFor(false);
        loadPresetsFor(true);
      }
      if (nextTab === 'repl') ensureUnifiedLibIndex();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'set_all_row_views': {
      const nextView = (act.view === 'lanes' || act.view === 'ops' || act.view === 'sound' || act.view === 'mix') ? act.view : 'arrange';
      ui.row_views = {};
      if (nextView !== 'arrange') {
        for (let i = 0; i < (s.tracks || []).length; i++) {
          ui.row_views[String(i)] = nextView;
          if (nextView === 'lanes') {
            const cur = Array.isArray(s.automation) ? s.automation : [];
            if (!cur.some(l => l && l.target && (l.target.track | 0) === i)) {
              const bars = totalSongBars(s);
              const nextList = clone(cur);
              nextList.push({
                id: 'a' + (nextList.length + 1) + '_' + Math.floor(Math.random() * 999),
                name: ((s.tracks[i] && s.tracks[i].name) || ('T' + (i + 1))) + ' CUTOFF',
                target: { track: i, param: 'cutoff', label: 'Cutoff', lo: 0, hi: 127 },
                mode: 'override', on: 1,
                points: cleanAutoPoints([{ bar: 0, val: 0.35, curve: 'linear' }, { bar: Math.min(4, bars), val: 0.85, curve: 'linear' }, { bar: Math.min(8, bars), val: 0.55, curve: 'linear' }]),
              });
              Doc.dispatch([O.set(['automation'], nextList)], { label: 'ADD POINT LANE' });
            }
          }
        }
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'raw_track_op': {
      const ti = clamp(Number(act.track ?? ui.active_track ?? 0), 0, Math.max(0, s.tracks.length - 1));
      const tr = s.tracks[ti];
      if (!tr) return;
      if (act.follow) {
        Doc.dispatch([O.set(['tracks', ti, 'follow'], String(act.follow))], { label: 'CHORD FOLLOW ' + act.follow });
        scheduleRender();
        return;
      }
      const sec = s.sections[clamp(ui.selected_sec || 0, 0, Math.max(0, s.sections.length - 1))];
      const sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
      const pi = (sc && Array.isArray(sc.pats) && sc.pats[ti] >= 0) ? sc.pats[ti] : 0;
      const pat = tr.patterns && tr.patterns[pi];
      if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) return;
      const plen = Math.max(16, pat.len || 16);
      const isDrums = tr.mode === 3;
      const op = String(act.op || '');
      let nextNotes = clone(pat.notes);
      if (op === 'up12' && !isDrums) nextNotes.forEach(n => { n.n = clamp((n.n | 0) + 12, 24, 108); });
      else if (op === 'dn12' && !isDrums) nextNotes.forEach(n => { n.n = clamp((n.n | 0) - 12, 24, 108); });
      else if (op === 'up1' && !isDrums) nextNotes.forEach(n => { n.n = clamp((n.n | 0) + 1, 24, 108); });
      else if (op === 'dn1' && !isDrums) nextNotes.forEach(n => { n.n = clamp((n.n | 0) - 1, 24, 108); });
      else if (op === 'rev') nextNotes.forEach(n => { n.s = Math.max(0, plen - (n.s | 0) - Math.max(1, n.l | 0)); });
      else if (op === 'inv' && !isDrums) {
        const avg = Math.round(nextNotes.reduce((a, b) => a + (b.n | 0), 0) / nextNotes.length);
        nextNotes.forEach(n => { n.n = clamp(2 * avg - (n.n | 0), 24, 108); });
      } else if (op === 'quantize') nextNotes.forEach(n => { n.o = 0; });
      else if (op === 'humanize') nextNotes.forEach((n, idx) => {
        n.v = clamp(Math.round((n.v || 100) + (((idx * 37) % 19) - 9)), 24, 127);
        n.o = clamp(Math.round(((idx * 53) % 17) - 8), -50, 50);
      });
      else if (op === 'half') nextNotes.forEach(n => { n.s = Math.floor((n.s | 0) / 2); n.l = Math.max(1, Math.floor((n.l | 0) / 2)); });
      else if (op === 'double') nextNotes.forEach(n => { n.s = ((n.s | 0) * 2) % plen; n.l = Math.max(1, Math.min(plen, (n.l | 0) * 2)); });
      Doc.dispatch([O.set(['tracks', ti, 'patterns', pi, 'notes'], nextNotes)], { label: 'OP ' + op.toUpperCase() });
      scheduleRender();
      return;
    }
    case 'set_row_view': {
      const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
      const nextView = (act.view === 'lanes' || act.view === 'ops' || act.view === 'sound' || act.view === 'mix') ? act.view : 'arrange';
      ui.active_track = ti;
      if (nextView === 'arrange') delete ui.row_views[String(ti)];
      else ui.row_views[String(ti)] = nextView;
      ui.cell_pop = null;
      if (nextView === 'sound' && s.tracks[ti]) loadPresetsFor(s.tracks[ti].mode === 3);
      if (nextView === 'lanes') {
        const cur = Array.isArray(s.automation) ? s.automation : [];
        const hasAny = cur.some(l => l && l.target && (l.target.track | 0) === ti);
        if (!hasAny) {
          const bars = totalSongBars(s);
          const nextList = clone(cur);
          nextList.push({
            id: 'a' + (nextList.length + 1) + '_' + Math.floor(Math.random() * 999),
            name: ((s.tracks[ti] && s.tracks[ti].name) || ('T' + (ti + 1))) + ' CUTOFF',
            target: { track: ti, param: 'cutoff', label: 'Cutoff', lo: 0, hi: 127 },
            mode: 'override',
            on: 1,
            points: cleanAutoPoints([{ bar: 0, val: 0.35, curve: 'linear' }, { bar: Math.min(4, bars), val: 0.85, curve: 'linear' }, { bar: Math.min(8, bars), val: 0.55, curve: 'linear' }]),
          });
          Doc.dispatch([O.set(['automation'], nextList)], { label: 'ADD POINT LANE' });
        }
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'open_ops_inline': {
      const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
      ui.editor = null;
      ui.cell_pop = null;
      ui.chord_pop = null;
      ui.tf = null;
      ui.active_track = ti;
      if (ui.tab !== 'ops') ui.row_views[String(ti)] = 'ops';
      else delete ui.row_views[String(ti)];
      const opsSt = getTrackOpsState(s, ti);
      if (act.sec != null && s.sections[act.sec]) opsSt.sec = act.sec;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_add_lane': {
      const tr = s.tracks[act.track];
      const isDrums = !!(tr && tr.mode === 3);
      const opsSt = getTrackOpsState(s, act.track);
      const allL = (SPL.meta.lanes || []).filter(l => !(isDrums && l.pitch));
      const existingOps = new Set(opsSt.active_layers.map(ly => ly.op));
      const next = allL.find(l => !existingOps.has(l.op)) || allL[0];
      if (next) {
        const key = uniqueLayerKey(opsSt.active_layers, next.op);
        opsSt.active_layers.push({ key, op: next.op, voice: isDrums ? (opsSt.comb_voice != null ? opsSt.comb_voice : -1) : -1 });
        saveUiStateSync();
        scheduleRender();
      }
      return;
    }
    case 'iops_add_lane_sel': {
      const val = String(el.value || '');
      if (!val) return;
      const tr = s.tracks[act.track];
      const isDrums = !!(tr && tr.mode === 3);
      const opsSt = getTrackOpsState(s, act.track);
      const key = uniqueLayerKey(opsSt.active_layers, val);
      opsSt.active_layers.push({ key, op: val, voice: isDrums ? (opsSt.comb_voice != null ? opsSt.comb_voice : -1) : -1 });
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_change_lane': {
      const val = String(el.value || '');
      if (!val) return;
      const opsSt = getTrackOpsState(s, act.track);
      if (act.idx >= 0 && act.idx < opsSt.active_layers.length) {
        const old = opsSt.active_layers[act.idx];
        const nextKey = uniqueLayerKey(opsSt.active_layers.filter((_, i) => i !== act.idx), val);
        opsSt.active_layers[act.idx] = { key: nextKey, op: val, voice: old.voice != null ? old.voice : -1 };
        saveUiStateSync();
        scheduleRender();
      }
      return;
    }
    case 'iops_remove_lane': {
      const opsSt = getTrackOpsState(s, act.track);
      if (act.idx >= 0 && act.idx < opsSt.active_layers.length) {
        const removed = opsSt.active_layers.splice(act.idx, 1)[0];
        if (!opsSt.active_layers.length) {
          if (ui.tab !== 'arrange') ui.row_views[String(act.track)] = 'arrange';
          else delete ui.row_views[String(act.track)];
        }
        const tr = s.tracks[act.track];
        for (let k = 0; k < (s.sections || []).length; ++k) {
          const sc = E.sceneOf(s, k);
          const pIdx = sc && sc.pats ? sc.pats[act.track] : -1;
          if (pIdx == null || pIdx < 0 || !tr || !tr.patterns[pIdx]) continue;
          const st = getOrCreateTfState(s, k, act.track);
          if (removed && st.lanes[removed.key]) delete st.lanes[removed.key];
          await commitTransforms(k, act.track, st, null, 'REMOVE OP LANE');
        }
        if (M.flush) M.flush();
        saveUiStateSync();
        scheduleRender();
      }
      return;
    }
    case 'iops_set_voice': {
      const nextVoice = Math.round(Number(el.value));
      const opsSt = getTrackOpsState(s, act.track);
      if (act.idx >= 0 && act.idx < opsSt.active_layers.length) {
        opsSt.active_layers[act.idx].voice = Number.isFinite(nextVoice) ? nextVoice : -1;
        const tr = s.tracks[act.track];
        for (let k = 0; k < (s.sections || []).length; ++k) {
          const sc = E.sceneOf(s, k);
          const pIdx = sc && sc.pats ? sc.pats[act.track] : -1;
          if (pIdx == null || pIdx < 0 || !tr || !tr.patterns[pIdx]) continue;
          const st = getOrCreateTfState(s, k, act.track);
          await commitTransforms(k, act.track, st, null, 'DRUM VOICE SCOPE');
        }
        if (M.flush) M.flush();
        saveUiStateSync();
        scheduleRender();
      }
      return;
    }
    case 'iops_set_comb_voice': {
      const nextVoice = Math.round(Number(el.value));
      const opsSt = getTrackOpsState(s, act.track);
      opsSt.comb_voice = Number.isFinite(nextVoice) ? nextVoice : -1;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_set_grid': {
      const newDiv = clampGridDiv(el.value);
      const lane = (SPL.meta.lanes || []).find(l => l.op === act.op);
      const layerKey = act.key || act.op;
      if (!lane) return;
      const tr = s.tracks[act.track];
      for (let k = 0; k < (s.sections || []).length; ++k) {
        const sc = E.sceneOf(s, k);
        const pIdx = sc && sc.pats ? sc.pats[act.track] : -1;
        if (pIdx == null || pIdx < 0 || !tr || !tr.patterns[pIdx]) continue;
        const st = getOrCreateTfState(s, k, act.track);
        const oldDiv = clampGridDiv((st.grids && st.grids[layerKey]) || 1);
        st.grids[layerKey] = newDiv;
        st.lanes[layerKey] = resampleLaneCurve(st.lanes[layerKey], oldDiv, newDiv, st.nBars, lane.ident);
        const anyActive = st.lanes[layerKey].some(v => Math.abs(v - lane.ident) > 1e-6);
        if (anyActive) {
          await commitTransforms(k, act.track, st, null, 'OP GRID ' + gridDesc(newDiv));
        }
      }
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_apply_op_sel': {
      if (el.value === '') return;
      const tr = s.tracks[act.track];
      const isDrums = !!(tr && tr.mode === 3);
      const list = flatDeckOps(isDrums);
      const chosen = list[Number(el.value)];
      if (!chosen || !s.sections[act.sec] || !tr) return;
      const opsSt = getTrackOpsState(s, act.track);
      const st = getOrCreateTfState(s, act.sec, act.track);
      const spec = Object.assign({ op: chosen.op }, chosen.args || {});
      if (isDrums && opsSt.comb_voice != null && opsSt.comb_voice >= 0) spec.voice = opsSt.comb_voice;
      st.ops = (st.ops || []).concat([spec]);
      await commitTransforms(act.sec, act.track, st, null, 'ADD OP ' + String(chosen.op || '').toUpperCase());
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_set_sec': {
      const opsSt = getTrackOpsState(s, act.track);
      opsSt.sec = clamp(Math.round(Number(el.value)), 0, Math.max(0, s.sections.length - 1));
      scheduleRender();
      return;
    }
    case 'iops_jump_sec': {
      const opsSt = getTrackOpsState(s, act.track);
      opsSt.sec = clamp(act.sec || 0, 0, Math.max(0, s.sections.length - 1));
      scheduleRender();
      return;
    }
    case 'iops_set_tab': {
      const opsSt = getTrackOpsState(s, act.track);
      opsSt.tab = act.tab || 'lanes';
      scheduleRender();
      return;
    }
    case 'iops_apply_op': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      const spec = Object.assign({ op: act.op }, act.args || (act.val != null ? { v: act.val } : {}));
      st.ops = (st.ops || []).concat([spec]);
      await commitTransforms(act.sec, act.track, st, null, 'ADD OP ' + String(act.op || '').toUpperCase());
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_remove_op': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      if (Array.isArray(st.ops) && act.idx >= 0 && act.idx < st.ops.length) {
        st.ops.splice(act.idx, 1);
        await commitTransforms(act.sec, act.track, st, null, 'REMOVE OP');
        if (M.flush) M.flush();
        saveUiStateSync();
        scheduleRender();
      }
      return;
    }
    case 'iops_cycle': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      const layerKey = act.key || act.op;
      const cur = st.cycle[layerKey] || 0;
      const nextCyc = cur === 0 ? 1 : (cur === 1 ? 2 : (cur === 2 ? 4 : 0));
      st.cycle[layerKey] = nextCyc;
      const div = clampGridDiv((st.grids && st.grids[layerKey]) || 1);
      const cycCells = Math.max(0, Math.round(nextCyc * div));
      const totalCells = Math.max(1, Math.ceil(st.nBars * div));
      if (cycCells > 0 && Array.isArray(st.lanes[layerKey])) {
        const arr = st.lanes[layerKey];
        for (let j = cycCells; j < totalCells; ++j) arr[j] = arr[j % cycCells];
      }
      await commitTransforms(act.sec, act.track, st, null, 'CYCLE LANE');
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_toggle_fit': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      st.fitOn = !st.fitOn;
      await commitTransforms(act.sec, act.track, st, null, 'FIT SCALE');
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_surprise': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const tr = s.tracks[act.track];
      const st = getOrCreateTfState(s, act.sec, act.track);
      const pool = (tr.mode === 3 ? SPL.meta.surpriseDrums : SPL.meta.surpriseMelodic) || [];
      if (pool.length) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        st.ops = Array.isArray(pick) ? clone(pick) : (Array.isArray(pick.ops) ? clone(pick.ops) : []);
        await commitTransforms(act.sec, act.track, st, null, 'SURPRISE OPS');
        if (M.flush) M.flush();
        saveUiStateSync();
        scheduleRender();
      }
      return;
    }
    case 'iops_clear': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      (SPL.meta.lanes || []).forEach(l => {
        const div = clampGridDiv((st.grids && st.grids[l.op]) || 1);
        st.lanes[l.op] = Array(Math.max(1, Math.ceil(st.nBars * div))).fill(l.ident);
      });
      for (const ly of (st.layers || [])) {
        const lDef = (SPL.meta.lanes || []).find(l => l.op === ly.op);
        if (!lDef) continue;
        const div = clampGridDiv((st.grids && st.grids[ly.key]) || 1);
        st.lanes[ly.key] = Array(Math.max(1, Math.ceil(st.nBars * div))).fill(lDef.ident);
      }
      st.ops = [];
      st.cycle = {};
      await commitTransforms(act.sec, act.track, st, null, 'CLEAR OPS');
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'toggle_row_sound': {
      const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
      ui.active_track = ti;
      const curView = effectiveRowView(ti);
      const nextView = curView === 'sound' ? (ui.tab === 'sound' ? 'arrange' : ui.tab) : 'sound';
      if (nextView === ui.tab) delete ui.row_views[String(ti)];
      else ui.row_views[String(ti)] = nextView;
      ui.cell_pop = null;
      if (nextView === 'sound' && s.tracks[ti]) loadPresetsFor(s.tracks[ti].mode === 3);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'select_active_track': {
      const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
      if (ui.active_track !== ti) { ui.active_track = ti; saveUiStateSync(); scheduleRender(); }
      return;
    }
    case 'select_active_track_sel': {
      ui.active_track = clamp(Math.round(Number(el.value)), 0, Math.max(0, s.tracks.length - 1));
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'kbd_oct_delta': {
      ui.kbd_oct = clamp((ui.kbd_oct || 2) + (act.delta || 0), 1, 3);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'toggle_kbd': {
      ui.kbd_open = !ui.kbd_open;
      saveUiStateSync();
      scheduleRender();
      return;
    }

    // Double-click Looping (Bar, Scene, Chord)
    case 'loop_bar': {
      const b = Math.max(0, Math.floor(act.bar || 0));
      startLoopRange({ kind: 'bar', bar: b, start_bar: b, end_bar: b + 1, label: 'Bar ' + (b + 1) });
      return;
    }
    case 'loop_scene': {
      const sb = Math.max(0, Number(act.start_bar) || 0);
      const bars = Math.max(1, Number(act.bars) || 4);
      startLoopRange({ kind: 'scene', sec: act.sec, start_bar: sb, end_bar: sb + bars, label: act.label || ('Scene ' + ((act.sec || 0) + 1)) });
      return;
    }
    case 'loop_chord': {
      if (cofClickTimer) { clearTimeout(cofClickTimer); cofClickTimer = null; }
      ui.chord_pop = null;
      const b0 = Math.max(0, Number(act.start_bar) || 0);
      const b1 = Math.max(b0 + 0.25, Number(act.end_bar) || (b0 + 1));
      startLoopRange({ kind: 'chord', sec: act.sec, chord: act.chord, start_bar: b0, end_bar: b1, label: 'Chord ' + (act.label || 'I') });
      return;
    }
    case 'clear_loop': clearLoop(); return;
    case 'open_cof_click': {
      if (cofClickTimer) clearTimeout(cofClickTimer);
      cofClickTimer = setTimeout(() => {
        cofClickTimer = null;
        dispatchAction({ do: 'open_cof', sec: act.sec, chord: act.chord }, ev, el);
      }, 210);
      return;
    }

    // Permanent Transitions Row
    case 'open_trans_pop': {
      const rect = el.getBoundingClientRect();
      ui.cell_pop = null; ui.editor = null; ui.chord_pop = null; stopChordLoop(false);
      const bottomBar = document.getElementById('bottom-kbd') || document.getElementById('screen-bottom');
      const bottomLimit = bottomBar ? bottomBar.getBoundingClientRect().top : (window.innerHeight - 92);
      const popW = 248;
      const popH = 196;
      const x = clamp(Math.round(rect.left + 6), 10, Math.max(10, window.innerWidth - popW - 12));
      const y = clamp(Math.round(rect.bottom + 4), 48, Math.max(48, bottomLimit - popH - 8));
      ui.trans_pop = { sec: act.sec, x, y };
      scheduleRender();
      return;
    }
    case 'close_trans_pop': ui.trans_pop = null; scheduleRender(); return;
    case 'set_section_trans': {
      const sec = s.sections[act.sec];
      if (!sec) return;
      // Omit `beat` & `beats` so C++ Model.cpp sets tBeat = -1 (pinned to END of section) and uses `length`!
      const cur = sec.transition ? clone(sec.transition) : { mode: 'STUTTER', length: '1 BAR', mix: 100, amount: 50 };
      delete cur.beat;
      delete cur.beats;
      if (act.field === 'mode') cur.mode = el.value;
      else if (act.field === 'length') cur.length = el.value;
      else if (act.field === 'mix') cur.mix = clamp(Math.round(Number(el.value)), 0, 100);
      else if (act.field === 'amount') cur.amount = clamp(Math.round(Number(el.value)), 0, 100);
      const ops = [O.set(['sections', act.sec, 'transition'], cur)];
      if (act.quiet) dispatchQuiet(ops, { label: 'TRANSITION', merge: 'trans:' + act.sec + ':' + act.field });
      else Doc.dispatch(ops, { label: 'TRANSITION' });
      if (M.flush) M.flush();
      if (act.field === 'enable') ui.trans_pop = null;
      return;
    }
    case 'clear_section_trans': {
      if (!s.sections[act.sec]) return;
      Doc.dispatch([O.set(['sections', act.sec, 'transition'], null)], { label: 'CLEAR TRANSITION' });
      ui.trans_pop = null;
      return;
    }

    // Expandable Per-Track Point Automation Lanes
    case 'toggle_track_lanes': {
      const k = String(act.track);
      const nextOpen = !ui.expanded_lanes[k];
      ui.expanded_lanes[k] = nextOpen;
      if (nextOpen) {
        const cur = Array.isArray(s.automation) ? s.automation : [];
        const hasAny = cur.some(l => l && l.target && (l.target.track | 0) === act.track);
        if (!hasAny) {
          const bars = totalSongBars(s);
          const nextList = clone(cur);
          nextList.push({
            id: 'a' + (nextList.length + 1) + '_' + Math.floor(Math.random() * 999),
            name: ((s.tracks[act.track] && s.tracks[act.track].name) || ('T' + (act.track + 1))) + ' CUTOFF',
            target: { track: act.track, param: 'cutoff', label: 'Cutoff', lo: 0, hi: 127 },
            mode: 'override',
            on: 1,
            points: cleanAutoPoints([{ bar: 0, val: 0.35, curve: 'linear' }, { bar: Math.min(4, bars), val: 0.85, curve: 'linear' }, { bar: Math.min(8, bars), val: 0.55, curve: 'linear' }]),
          });
          Doc.dispatch([O.set(['automation'], nextList)], { label: 'ADD POINT LANE' });
        }
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'add_auto_lane': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const pid = act.param || 'cutoff';
      const pDef = AUTO_PARAMS.find(x => x.id === pid) || AUTO_PARAMS[0];
      const bars = totalSongBars(s);
      cur.push({
        id: 'a' + (cur.length + 1) + '_' + Math.floor(Math.random() * 999),
        name: ((s.tracks[act.track] && s.tracks[act.track].name) || ('T' + (act.track + 1))) + ' ' + pDef.label.toUpperCase(),
        target: { track: act.track, param: pDef.id, label: pDef.label, lo: pDef.lo, hi: pDef.hi },
        mode: 'override',
        on: 1,
        points: cleanAutoPoints([{ bar: 0, val: 0.4, curve: 'linear' }, { bar: Math.min(4, bars), val: 0.8, curve: 'linear' }]),
      });
      if (ui.tab !== 'lanes') ui.row_views[String(act.track)] = 'lanes';
      else delete ui.row_views[String(act.track)];
      Doc.dispatch([O.set(['automation'], cur)], { label: 'ADD POINT LANE' });
      saveUiStateSync();
      return;
    }
    case 'remove_auto_lane': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const next = cur.filter(l => l && l.id !== act.lane_id);
      Doc.dispatch([O.set(['automation'], next)], { label: 'REMOVE POINT LANE' });
      return;
    }
    case 'set_auto_param': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const ln = cur.find(l => l && l.id === act.lane_id);
      if (!ln) return;
      const pDef = AUTO_PARAMS.find(x => x.id === el.value) || AUTO_PARAMS[0];
      ln.target = Object.assign({}, ln.target || { track: 0 }, { param: pDef.id, label: pDef.label, lo: pDef.lo, hi: pDef.hi });
      ln.name = (((s.tracks[ln.target.track] && s.tracks[ln.target.track].name) || ('T' + (ln.target.track + 1))) + ' ' + pDef.label.toUpperCase()).slice(0, 32);
      Doc.dispatch([O.set(['automation'], cur)], { label: 'AUTOMATION PARAM' });
      return;
    }
    case 'set_auto_pad': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const ln = cur.find(l => l && l.id === act.lane_id);
      if (!ln) return;
      const padVal = Math.round(Number(el.value));
      ln.target = Object.assign({}, ln.target || { track: 0 }, { pad: Number.isFinite(padVal) ? padVal : -1 });
      Doc.dispatch([O.set(['automation'], cur)], { label: 'DRUM VOICE SCOPE' });
      return;
    }
    case 'toggle_auto_lane': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const ln = cur.find(l => l && l.id === act.lane_id);
      if (!ln) return;
      ln.on = (ln.on === 0 || ln.on === false) ? 1 : 0;
      Doc.dispatch([O.set(['automation'], cur)], { label: 'TOGGLE POINT LANE' });
      return;
    }
    case 'preset_auto_lane': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const ln = cur.find(l => l && l.id === act.lane_id);
      if (!ln) return;
      const b = Math.min(8, totalSongBars(s));
      const kind = act.kind || 'RISE';
      if (kind === 'FALL') ln.points = cleanAutoPoints([{ bar: 0, val: 0.9, curve: 'linear' }, { bar: b, val: 0.15, curve: 'linear' }]);
      else if (kind === 'WAVE') ln.points = cleanAutoPoints([
        { bar: 0, val: 0.25, curve: 'linear' }, { bar: b * 0.25, val: 0.85, curve: 'linear' },
        { bar: b * 0.5, val: 0.25, curve: 'linear' }, { bar: b * 0.75, val: 0.85, curve: 'linear' }, { bar: b, val: 0.3, curve: 'linear' },
      ]);
      else ln.points = cleanAutoPoints([{ bar: 0, val: 0.2, curve: 'linear' }, { bar: b, val: 0.92, curve: 'linear' }]);
      Doc.dispatch([O.set(['automation'], cur)], { label: 'AUTOMATION PRESET' });
      return;
    }
    case 'delete_auto_point': {
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const ln = cur.find(l => l && l.id === act.lane_id);
      if (!ln || !Array.isArray(ln.points) || act.pt_idx < 0 || act.pt_idx >= ln.points.length) return;
      ln.points.splice(act.pt_idx, 1);
      Doc.dispatch([O.set(['automation'], cur)], { label: 'DELETE AUTOMATION POINT' });
      return;
    }
    case 'open_floppy': {
      ui.floppy_open = true;
      ui.floppy_err = '';
      ui.patchbay_open = false;
      ui.cpu_open = false;
      scheduleRender();
      return;
    }
    case 'close_floppy': {
      ui.floppy_open = false;
      scheduleRender();
      return;
    }
    case 'floppy_set_density': {
      ui.floppy_density = String(el.value || 'AUTO');
      ui.floppy_err = '';
      floppyCache.key = '';
      scheduleRender();
      return;
    }
    case 'floppy_download': {
      ensureFloppyCanvas().then(res => {
        if (!res || !res.canvas) return;
        const cur = song();
        const slug = String((cur && (cur.name || cur.title)) || 'stellate-song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stellate-song';
        res.canvas.toBlob(blob => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = slug + '.floppy.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showS88Toast(`Saved ${slug}.floppy.png (${res.meta.rawBytes} B · ${res.meta.cellPx}×${res.meta.cellPx} ${res.meta.mode})`);
        }, 'image/png');
      }).catch(err => showS88Toast('Floppy export failed: ' + (err && err.message || err)));
      return;
    }
    case 'floppy_copy_img': {
      ensureFloppyCanvas().then(res => {
        if (!res || !res.canvas) return;
        res.canvas.toBlob(async blob => {
          if (!blob) return;
          if (navigator.clipboard && window.ClipboardItem) {
            try {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              showS88Toast(`Copied floppy PNG (${res.meta.rawBytes} B) to clipboard`);
              return;
            } catch (e) {}
          }
          showS88Toast('Clipboard image copy unavailable — use Download PNG');
        }, 'image/png');
      }).catch(err => showS88Toast('Copy failed: ' + (err && err.message || err)));
      return;
    }
    case 'floppy_pick_file': {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/png,image/jpeg,image/webp,image/*';
      inp.onchange = async () => {
        const file = inp.files && inp.files[0];
        if (file) await importFloppyImageFile(file);
      };
      inp.click();
      return;
    }
    case 'share_song_url': {
      const cur = song();
      const NP = window.S88N9Pack;
      if (!cur || !NP) return;
      NP.encodeSongUrl(cur).then(res => {
        try { history.replaceState(null, '', res.hash); } catch (e) {}
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(res.url).catch(() => {});
        }
        const pct = Math.round((1 - res.packedBytes / Math.max(1, res.rawBytes)) * 100);
        showS88Toast(`Copied Song URL · ${res.chars} chars (${res.packedBytes} B, ${pct}% smaller)`);
      }).catch(err => showS88Toast('Share URL failed: ' + (err && err.message || err)));
      return;
    }
    case 'snd_n9_copy_preset_url': {
      const trS = s.tracks && s.tracks[act.track];
      const NP = window.S88N9Pack;
      if (!trS || !NP) return;
      const res = NP.encodePresetUrl(trS);
      try { history.replaceState(null, '', res.hash); } catch (e) {}
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(res.url).catch(() => {});
      }
      showS88Toast(`Copied N9P1 Preset URL · ${res.bytes} B (${res.chars} chars)`);
      return;
    }
    case 'export_song_json': {
      const cur = song();
      if (!cur) return;
      const slug = String(cur.name || 'stellate-song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stellate-song';
      const blob = new Blob([JSON.stringify(cur, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = slug + '.s88.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    case 'import_song_json': {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,.s88,.s88.json,application/json';
      inp.onchange = async () => {
        const file = inp.files && inp.files[0];
        if (!file) return;
        try {
          const txt = await file.text();
          const parsed = JSON.parse(txt);
          if (!parsed || !Array.isArray(parsed.tracks) || !parsed.tracks.length) return;
          const clean = (window.S88Schema && window.S88Schema.migrate) ? window.S88Schema.migrate(parsed) : parsed;
          stopPlayback();
          for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
          Doc.load(clean, { undoable: true, label: 'LOAD SONG' });
          flushDraftSync();
          scheduleRender();
        } catch (e) { console.error('Load song failed:', e); }
      };
      inp.click();
      return;
    }
    case 'reset_demo_song': {
      if (!initialDemoSong) return;
      stopPlayback();
      for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
      Doc.load(clone(initialDemoSong), { undoable: true, label: 'RESET DEMO SONG' });
      flushDraftSync();
      scheduleRender();
      return;
    }
    case 'open_sound_tab': {
      if (s.tracks.length) {
        const ti = clamp(act.track != null ? act.track : 0, 0, s.tracks.length - 1);
        if (ui.tab !== 'sound') ui.row_views[String(ti)] = 'sound';
        else delete ui.row_views[String(ti)];
        loadPresetsFor(s.tracks[ti].mode === 3);
      }
      stopChordLoop(false);
      ui.cell_pop = null;
      ui.chord_pop = null;
      ui.editor = null;
      ui.sound_editor = null;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'toggle_play': togglePlay(); return;
    case 'set_tempo': {
      const ops=[O.set(['bpm'],clamp(Math.round(Number(el.value)),20,300))];
      const edit={label:'TEMPO',merge:'transport:bpm'};
      if(act.quiet)dispatchQuiet(ops,edit);
      else Doc.dispatch(ops,edit);
      return;
    }
    case 'console_color': {
      const ops=[];
      if(act.enable!=null)ops.push(O.set(['mix','consoleOn'],act.enable?1:0));
      if(act.amount!=null)ops.push(O.set(['mix','consoleDrive'],clamp(act.amount,0,100)));
      const edit={label:'CONSOLE COLOR',merge:act.amount!=null?'mix:color':'mix:color-bypass'};
      if(act.quiet)dispatchQuiet(ops,edit);
      else {Doc.dispatch(ops,edit);scheduleRender();}
      return;
    }
    case 'set_master_vol': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      document.querySelectorAll('.master-vol-isl').forEach(node => {
        node.setAttribute('aria-valuenow', String(v));
        const isVert = node.getAttribute('aria-orientation') === 'vertical';
        const fillEl = node.querySelector('.isl-fill');
        if (fillEl) {
          if (isVert) { fillEl.style.height = v + '%'; fillEl.style.width = '100%'; }
          else fillEl.style.width = v + '%';
        }
        const barFill = node.querySelector('.isl-bar-fill');
        if (barFill) {
          if (isVert) barFill.style.height = v + '%';
          else barFill.style.width = v + '%';
        }
        const valEl = node.querySelector('.isl-val');
        if (valEl) valEl.textContent = v + '%';
        if (node.classList.contains('dragging')) {
          const txtEl = node.querySelector('.isl-txt');
          if (txtEl && !valEl) txtEl.textContent = v + '%';
        }
      });
      const ops = [O.set(['master'], v)];
      if (act.quiet) dispatchQuiet(ops, { label: 'MASTER VOLUME', merge: 'master:vol' });
      else Doc.dispatch(ops, { label: 'MASTER VOLUME', merge: 'master:vol' });
      return;
    }
    case 'locate_bar': locateBar(act.bar); return;
    case 'preview_note': previewNote(act.track, act.pitch, act.ms || 260); return;
    case 'undo': if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } return;
    case 'redo': if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } return;

    // Scenes
    case 'add_scene': insertSceneAt(s.sections.length ? ui.selected_sec + 1 : 0); return;
    case 'insert_scene': insertSceneAt(act.at); return;
    case 'dup_scene': duplicateScene(act.sec); return;
    case 'remove_scene': removeScene(act.sec); return;
    case 'resize_scene_delta': {
      const sec = s.sections[act.sec];
      if (sec) resizeScene(act.sec, (sec.bars || 4) + act.delta * (ev && ev.shiftKey ? 4 : 1));
      return;
    }

    // Key & Scale
    case 'modulate_key': modulateSong(Number(el.value), s.scale); return;
    case 'modulate_scale': modulateSong(s.key || 0, el.value); return;
    case 'modulate_song': modulateSong(act.key, act.scale); return;
    case 'frame_move': { const mv = H.frameMove(s, act.dir); modulateSong(mv.key, mv.scale); return; }

    // Tracks
    case 'toggle_mute': {
      const tr = s.tracks[act.track];
      if (tr) {
        Doc.dispatch([O.set(['tracks', act.track, 'mute'], tr.mute ? 0 : 1)], { label: tr.mute ? 'UNMUTE' : 'MUTE' });
        if (M.flush) M.flush();
      }
      return;
    }
    case 'toggle_solo': {
      const tr = s.tracks[act.track];
      if (tr) {
        Doc.dispatch([O.set(['tracks', act.track, 'solo'], tr.solo ? 0 : 1)], { label: tr.solo ? 'UNSOLO' : 'SOLO' });
        if (M.flush) M.flush();
      }
      return;
    }
    case 'rename_track': {
      const tr = s.tracks[act.track];
      const v = String(el.value || '').trim().slice(0, 24);
      if (tr && v && v !== tr.name) Doc.dispatch([O.set(['tracks', act.track, 'name'], v)], { label: 'RENAME TRACK' });
      return;
    }

    // Cell Picker & Note Editor
    case 'open_cell_picker': {
      const rect = el.getBoundingClientRect();
      ui.editor = null; ui.chord_pop = null; ui.sound_editor = null; stopChordLoop(false);
      ui.selected_sec = act.sec;
      const bottomBar = document.getElementById('screen-bottom');
      const bottomLimit = bottomBar ? bottomBar.getBoundingClientRect().top : (window.innerHeight - 36);
      const popW = 290;
      const popH = Math.min(340, Math.max(180, bottomLimit - 64));
      const x = clamp(Math.round(rect.left + 6), 10, Math.max(10, window.innerWidth - popW - 12));
      let y = Math.round(rect.bottom + 4);
      if (y + popH > bottomLimit - 8) y = Math.round(rect.top - popH - 4);
      y = clamp(y, 48, Math.max(48, bottomLimit - popH - 8));
      ui.cell_pop = { sec: act.sec, track: act.track, x, y };
      scheduleRender();
      return;
    }
    case 'close_cell_picker': ui.cell_pop = null; scheduleRender(); return;
    case 'assign_cell_pattern': {
      const ops = E.setCell(s, act.sec, act.track, act.pat, false);
      if (ops.length) Doc.dispatch(ops, { label: act.pat < 0 ? 'CLEAR SLOT' : 'SET PATTERN' });
      ui.cell_pop = null;
      scheduleRender();
      return;
    }
    case 'assign_and_edit_pattern': {
      const sc = E.sceneOf(s, act.sec);
      if (sc && sc.pats[act.track] !== act.pat) {
        const ops = E.setCell(s, act.sec, act.track, act.pat, false);
        if (ops.length) Doc.dispatch(ops, { label: 'SET PATTERN' });
      }
      openCellEditor(act.sec, act.track, false, act.pat);
      return;
    }
    case 'copy_cell_and_edit': {
      const ops = E.copyCell(s, act.sec, act.track);
      if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE PATTERN' })) {
        const sc2 = E.sceneOf(song(), act.sec);
        openCellEditor(act.sec, act.track, false, sc2 ? sc2.pats[act.track] : null);
      }
      return;
    }
    case 'open_cell_editor': openCellEditor(act.sec, act.track, !!act.force_new, act.pat != null ? act.pat : null); return;
    case 'close_editor': {
      ui.editor = null;
      if (ui.guide && ui.guide.suspended) await resumeGuideFromSubEditor();
      else scheduleRender();
      return;
    }
    case 'ne_apply_pattern': {
      if (!ui.editor) return;
      const val = String(el.value);
      if (val === '__new__') {
        ui.editor.pat = -1;
        ui.editor.sel = [];
        ui.editor.sel_sub = 0;
        scheduleRender();
        return;
      }
      if (val === '__clear_slot__') {
        const ops = E.setCell(s, ui.editor.sec, ui.editor.track, -1, false);
        if (ops.length) Doc.dispatch(ops, { label: 'CLEAR SLOT' });
        ui.editor.pat = -1;
        ui.editor.sel = [];
        ui.editor.sel_sub = 0;
        scheduleRender();
        return;
      }
      const pi = Number(val);
      if (Number.isFinite(pi) && pi >= 0) {
        const ops = E.setCell(s, ui.editor.sec, ui.editor.track, pi, false);
        if (ops.length) Doc.dispatch(ops, { label: 'SET PATTERN' });
        ui.editor.pat = pi;
        ui.editor.sel = [];
        ui.editor.sel_sub = 0;
        ui.editor.just_opened = true;
        scheduleRender();
      }
      return;
    }
    case 'ne_dup_pattern': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.copyCell(s, ui.editor.sec, ui.editor.track);
      if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE PATTERN' })) {
        const sc2 = E.sceneOf(song(), ui.editor.sec);
        ui.editor.pat = sc2 ? sc2.pats[ui.editor.track] : ui.editor.pat;
        ui.editor.sel = [];
        scheduleRender();
      }
      return;
    }
    case 'ne_set_tool': {
      if (ui.editor) {
        ui.editor.tool = act.tool || 'draw';
        scheduleRender();
      }
      return;
    }
    case 'ne_del_note_idx': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const idx = Number(act.idx);
      const ops = E.removeNotes(s, ui.editor.track, ui.editor.pat, [idx]);
      if (ops.length) Doc.dispatch(ops, { label: 'REMOVE NOTE' });
      ui.editor.sel = (ui.editor.sel || []).filter(i => i !== idx).map(i => (i > idx ? i - 1 : i));
      scheduleRender();
      return;
    }
    case 'ne_del_selected': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const sel = (ui.editor.sel || []).slice();
      if (!sel.length) return;
      const ops = E.removeNotes(s, ui.editor.track, ui.editor.pat, sel);
      if (ops.length) Doc.dispatch(ops, { label: 'DELETE NOTES' });
      ui.editor.sel = [];
      scheduleRender();
      return;
    }
    case 'ne_transpose': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !pat.notes.length) return;
      const isDrums = tr.mode === 3;
      const minP = isDrums ? 0 : 24;
      const maxP = isDrums ? 7 : 108;
      const target = (ui.editor.sel && ui.editor.sel.length)
        ? ui.editor.sel.filter(i => i >= 0 && i < pat.notes.length)
        : pat.notes.map((_, i) => i);
      const semi = Number(act.semi || 0);
      const ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
        n: clamp((nt.n | 0) + semi, minP, maxP),
      }));
      if (ops.length) Doc.dispatch(ops, { label: 'TRANSPOSE NOTES' });
      return;
    }
    case 'ne_nudge': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !pat.notes.length) return;
      const steps = Math.max(16, pat.len || 16);
      const target = (ui.editor.sel && ui.editor.sel.length)
        ? ui.editor.sel.filter(i => i >= 0 && i < pat.notes.length)
        : pat.notes.map((_, i) => i);
      const delta = Number(act.delta || 0);
      const ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
        s: mod((nt.s | 0) + delta, steps),
      }));
      if (ops.length) Doc.dispatch(ops, { label: 'NUDGE NOTES' });
      return;
    }
    case 'ne_split': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !pat.notes.length) return;
      const target = (ui.editor.sel && ui.editor.sel.length)
        ? ui.editor.sel.filter(i => i >= 0 && i < pat.notes.length)
        : pat.notes.map((_, i) => i);
      const ops = E.splitNotes(s, ui.editor.track, ui.editor.pat, target, 2);
      if (ops.length) Doc.dispatch(ops, { label: 'SPLIT NOTES' });
      return;
    }
    case 'ne_join': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !pat.notes.length) return;
      const target = (ui.editor.sel && ui.editor.sel.length)
        ? ui.editor.sel.filter(i => i >= 0 && i < pat.notes.length)
        : pat.notes.map((_, i) => i);
      const ops = E.joinNotes(s, ui.editor.track, ui.editor.pat, target);
      if (ops.length) {
        Doc.dispatch(ops, { label: 'JOIN NOTES' });
        ui.editor.sel = [];
      }
      return;
    }
    case 'ne_dup_notes': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !pat.notes.length) return;
      const steps = Math.max(16, pat.len || 16);
      const sel = (ui.editor.sel || []).filter(i => i >= 0 && i < pat.notes.length);
      if (sel.length) {
        const minS = Math.min(...sel.map(i => pat.notes[i].s | 0));
        const maxEnd = Math.max(...sel.map(i => (pat.notes[i].s | 0) + (pat.notes[i].l || 1)));
        const span = Math.max(1, maxEnd - minS);
        const shift = (maxEnd + span <= steps) ? span : 1;
        const copies = sel.map(i => {
          const c = clone(pat.notes[i]);
          c.s = clamp((c.s | 0) + shift, 0, Math.max(0, steps - 1));
          return c;
        });
        const baseLen = pat.notes.length;
        const ops = E.addNotes(s, ui.editor.track, ui.editor.pat, copies);
        if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE NOTES' })) {
          ui.editor.sel = copies.map((_, k) => baseLen + k);
        }
      } else if (steps <= 32) {
        const newLen = steps * 2;
        const copies = pat.notes.map(nt => Object.assign(clone(nt), { s: (nt.s | 0) + steps }));
        const ops = E.setPatternLength(s, ui.editor.track, ui.editor.pat, newLen)
          .concat(E.addNotes(O.applyAll(s, E.setPatternLength(s, ui.editor.track, ui.editor.pat, newLen)), ui.editor.track, ui.editor.pat, copies));
        if (ops.length) Doc.dispatch(ops, { label: 'DOUBLE PATTERN' });
      }
      return;
    }
    case 'ne_clear_pattern': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.clearPattern(s, ui.editor.track, ui.editor.pat);
      if (ops.length) Doc.dispatch(ops, { label: 'CLEAR PATTERN' });
      ui.editor.sel = [];
      ui.editor.sel_sub = 0;
      scheduleRender();
      return;
    }
    case 'ne_sub_pick': {
      if (ui.editor) {
        ui.editor.sel_sub = Math.max(0, Number(act.sub_idx || 0));
        scheduleRender();
      }
      return;
    }
    case 'ne_sub_show': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.showVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx);
      if (ops.length) Doc.dispatch(ops, { label: 'SHOW SUB VARIANT' });
      ui.editor.sel = [];
      scheduleRender();
      return;
    }
    case 'ne_sub_add_var': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.addVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, !!act.dup);
      if (ops.length) Doc.dispatch(ops, { label: act.dup ? 'DUPLICATE SUB VARIANT' : 'ADD SUB VARIANT' });
      ui.editor.sel = [];
      scheduleRender();
      return;
    }
    case 'ne_sub_del_var': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.removeVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx);
      if (ops.length) Doc.dispatch(ops, { label: 'DELETE SUB VARIANT' });
      ui.editor.sel = [];
      scheduleRender();
      return;
    }
    case 'ne_sub_move_var': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.moveVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.from, act.to);
      if (ops.length) Doc.dispatch(ops, { label: 'REORDER SUB VARIANT' });
      scheduleRender();
      return;
    }
    case 'ne_sub_rep': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const v = clamp(Math.round(Number(el.value)), 1, 16);
      const ops = E.setRepeat(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx, v);
      if (ops.length) {
        if (act.quiet) dispatchQuiet(ops, { label: 'SUB REPEATS', merge: 'subrep:' + act.sub_idx + ':' + act.var_idx });
        else Doc.dispatch(ops, { label: 'SUB REPEATS', merge: 'subrep:' + act.sub_idx + ':' + act.var_idx });
      }
      return;
    }
    case 'ne_sub_dissolve': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.dissolveSub(s, ui.editor.track, ui.editor.pat, act.sub_idx);
      if (ops.length) Doc.dispatch(ops, { label: 'DISSOLVE SUB' });
      ui.editor.sel_sub = Math.max(0, (ui.editor.sel_sub || 0) - 1);
      scheduleRender();
      return;
    }
    case 'ne_sub_resize_mode': {
      if (ui.editor) {
        ui.editor.sub_resize_mode = String(act.mode || 'crop');
        scheduleRender();
      }
      return;
    }
    case 'ne_sub_geom': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      const si = Number(act.sub_idx || 0);
      const u = pat && pat.subs && pat.subs[si];
      if (!u) return;
      const isDrums = tr.mode === 3;
      const steps = Math.max(16, pat.len || 16);
      const topLim = isDrums ? 7 : 127;
      let next = { s: u.s | 0, len: Math.max(1, u.len | 0), lo: u.lo | 0, hi: u.hi | 0 };
      if (act.field === 'start') {
        const val = clamp(Math.round(Number(el ? el.value : act.val)) - 1, 0, Math.max(0, steps - next.len));
        next.s = val;
      } else if (act.field === 'len') {
        const val = clamp(Math.round(Number(el ? el.value : act.val)), 1, Math.max(1, steps - next.s));
        next.len = val;
      } else if (act.field === 'delta_len') {
        next.len = clamp(next.len + Number(act.delta || 0), 1, Math.max(1, steps - next.s));
      } else if (act.field === 'mult_len') {
        const mult = Number(act.mult || 1);
        const wantLen = clamp(Math.round(next.len * mult), 1, Math.max(1, steps - next.s));
        if (mult > 1 && next.s + wantLen > steps && steps * 2 <= 64) {
          Doc.dispatch(E.setPatternLength(s, ui.editor.track, ui.editor.pat, steps * 2), { label: 'EXTEND PATTERN' });
        }
        next.len = clamp(Math.round(u.len * mult), 1, Math.max(1, (song().tracks[ui.editor.track].patterns[ui.editor.pat].len || steps) - next.s));
      } else if (act.field === 'full_h') {
        next.lo = isDrums ? 0 : 36;
        next.hi = isDrums ? 7 : 84;
      }
      const mode = ui.editor.sub_resize_mode || 'crop';
      const sNow = song();
      const patNow = sNow.tracks[ui.editor.track].patterns[ui.editor.pat];
      if (act.field === 'start') {
        const reached = (E.subReach && E.subReach(patNow, si, next, topLim, true)) || next;
        const ops = E.moveSub(sNow, ui.editor.track, ui.editor.pat, si, { s: reached.s, lo: reached.lo }, topLim);
        if (ops.length) Doc.dispatch(ops, { label: 'MOVE SUB' });
      } else {
        const reached = (E.subReach && E.subReach(patNow, si, next, topLim, false)) || next;
        neApplySubResizeMode(sNow, ui.editor.track, ui.editor.pat, si, reached, mode, topLim);
      }
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'ne_sub_mutate': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      const si = Number(act.sub_idx || 0);
      const u = pat && pat.subs && pat.subs[si];
      if (!u) return;
      const isDrums = tr.mode === 3;
      const scSteps = (M.SCALES && M.SCALES[s.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
      const keyPc = s.key || 0;
      const seed = (Date.now() & 0xFFFF) ^ (si * 131);
      const rnd = i => ((Math.sin(seed + i * 97.3) * 43758.5453) % 1 + 1) % 1;
      const selNotes = (pat.notes || []).filter(n => E.subInside(u, n));
      const mutNotes = selNotes.map((nt, i) => {
        const c = clone(nt);
        const r = rnd(i);
        if (isDrums) {
          c.v = clamp(Math.round((c.v || 100) + (r - 0.5) * 44), 35, 127);
          if (r > 0.72) c.r = (c.r || 1) >= 2 ? 1 : 2;
          else if (r < 0.18 && u.len >= 4) c.s = u.s + mod((c.s - u.s) + 1, u.len);
        } else {
          if (r < 0.35) {
            const dir = r < 0.17 ? -1 : 1;
            const np = clamp((c.n | 0) + dir * 2, u.lo, u.hi);
            const rel = mod(np - keyPc, 12);
            const snap = scSteps.reduce((best, iv) => Math.abs(iv - rel) < Math.abs(best - rel) ? iv : best, scSteps[0]);
            c.n = clamp(np - rel + snap, u.lo, u.hi);
          } else if (r > 0.75) {
            c.v = clamp(Math.round((c.v || 100) + (r - 0.85) * 160), 48, 127);
          }
        }
        return c;
      });
      if (isDrums && mutNotes.length < u.len) {
        const extraS = u.s + Math.floor(rnd(99) * u.len);
        mutNotes.push({ s: extraS, n: clamp(u.lo + (seed % Math.max(1, u.hi - u.lo + 1)), u.lo, u.hi), l: 1, v: 92, p: 80 });
      }
      const outside = (pat.notes || []).filter(n => !E.subInside(u, n));
      const ops = [O.set(['tracks', ui.editor.track, 'patterns', ui.editor.pat, 'notes'], outside.concat(mutNotes))];
      Doc.dispatch(ops, { label: 'MUTATE SUB' });
      scheduleRender();
      return;
    }
    case 'ne_zoom_step': {
      if (!ui.editor) return;
      const cur = ui.editor.step_w || 34;
      ui.editor.step_w = clamp(cur + Number(act.delta || 0), 18, 52);
      scheduleRender();
      return;
    }
    case 'ne_zoom_row': {
      if (!ui.editor) return;
      const tr = s.tracks[ui.editor.track];
      const def = (tr && tr.mode === 3) ? 38 : 22;
      const cur = ui.editor.row_h || def;
      ui.editor.row_h = clamp(cur + Number(act.delta || 0), tr && tr.mode === 3 ? 28 : 16, tr && tr.mode === 3 ? 52 : 32);
      scheduleRender();
      return;
    }
    case 'ne_toggle_fold': {
      if (!ui.editor) return;
      ui.editor.scale_fold = !ui.editor.scale_fold;
      scheduleRender();
      return;
    }
    case 'ne_set_ghost': {
      if (!ui.editor) return;
      ui.editor.ghost_track = el ? Number(el.value) : Number(act.track ?? -1);
      scheduleRender();
      return;
    }
    case 'ne_set_chord_type': {
      if (!ui.editor) return;
      ui.editor.chord_type = String(act.ctype || 'triad');
      ui.editor.tool = 'chord';
      scheduleRender();
      return;
    }
    case 'ne_transform': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !pat.notes || !pat.notes.length) return;
      const steps = Math.max(16, pat.len || 16);
      const isDrums = tr.mode === 3;
      const sel = (ui.editor.sel || []).filter(i => i >= 0 && i < pat.notes.length);
      const target = sel.length ? sel : pat.notes.map((_, i) => i);
      const kind = String(act.kind || '');
      let ops = [];
      if (kind === 'quantize') {
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({ o: 0 }));
      } else if (kind === 'humanize') {
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, (nt, idx) => ({
          v: clamp(Math.round((nt.v || 100) + (((idx * 37) % 19) - 9)), 24, 127),
          o: clamp(Math.round(((idx * 53) % 17) - 8), -50, 50),
        }));
      } else if (kind === 'legato' && !isDrums) {
        const sorted = target.slice().sort((a, b) => (pat.notes[a].s - pat.notes[b].s) || (pat.notes[a].n - pat.notes[b].n));
        ops = [];
        for (let i = 0; i < sorted.length; i++) {
          const ni = sorted[i];
          const nt = pat.notes[ni];
          const next = sorted.slice(i + 1).map(j => pat.notes[j]).find(x => x.s > nt.s);
          const newL = clamp(next ? (next.s - nt.s) : (steps - nt.s), 1, steps - nt.s);
          if (newL !== (nt.l || 1)) ops = ops.concat(E.setNote(s, ui.editor.track, ui.editor.pat, ni, { l: newL }));
        }
      } else if (kind === 'reverse') {
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
          s: clamp(steps - (nt.s | 0) - Math.max(1, nt.l || 1), 0, steps - 1),
        }));
      } else if (kind === 'invert' && !isDrums) {
        const ps = target.map(i => pat.notes[i].n | 0);
        const mid = Math.round((Math.min(...ps) + Math.max(...ps)) / 2);
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
          n: clamp(mid * 2 - (nt.n | 0), 36, 84),
        }));
      } else if (kind === 'half') {
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
          s: clamp(Math.round((nt.s | 0) / 2), 0, steps - 1),
          l: Math.max(1, Math.round((nt.l || 1) / 2)),
        }));
      } else if (kind === 'double') {
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
          s: clamp((nt.s | 0) * 2, 0, steps - 1),
          l: clamp((nt.l || 1) * 2, 1, steps - Math.min(steps - 1, (nt.s | 0) * 2)),
        }));
      }
      if (ops.length) Doc.dispatch(ops, { label: 'TRANSFORM ' + kind.toUpperCase() });
      scheduleRender();
      return;
    }
    case 'ne_drum_pad_len': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || tr.mode !== 3) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      const curArr = Array.isArray(pat.padSteps) ? pat.padSteps.slice(0, 8) : Array(8).fill(0);
      while (curArr.length < 8) curArr.push(0);
      const curLen = curArr[pad] > 0 ? curArr[pad] : Math.max(16, pat.len || 16);
      const choices = [4, 6, 8, 12, 16, 24, 32];
      let nextLen = act.val != null ? clamp(Number(act.val), 0, 64) : choices[(choices.indexOf(curLen) + 1) % choices.length];
      curArr[pad] = nextLen === (pat.len || 16) ? 0 : nextLen;
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'patterns', ui.editor.pat, 'padSteps'], curArr)], { label: 'PAD LOOP LEN' });
      scheduleRender();
      return;
    }
    case 'ne_drum_pad_euclid': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || tr.mode !== 3) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      const ps = (Array.isArray(pat.padSteps) && pat.padSteps[pad] > 0) ? pat.padSteps[pad] : Math.max(16, pat.len || 16);
      const curHits = (pat.notes || []).filter(n => n.n === pad).length;
      const wantHits = act.hits != null ? Number(act.hits) : (curHits < 3 ? 3 : curHits < 4 ? 4 : curHits < 5 ? 5 : curHits < 7 ? 7 : 2);
      const kept = (pat.notes || []).filter(n => n.n !== pad);
      const add = [];
      for (let i = 0; i < ps; i++) {
        if (((i * wantHits) % ps) < wantHits) add.push({ s: i, n: pad, l: 1, v: (i % 4 === 0 ? 114 : 92) });
      }
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'patterns', ui.editor.pat, 'notes'], kept.concat(add))], { label: 'DRUM EUCLID' });
      scheduleRender();
      return;
    }
    case 'ne_drum_pad_fill': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || tr.mode !== 3) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      const ps = (Array.isArray(pat.padSteps) && pat.padSteps[pad] > 0) ? pat.padSteps[pad] : Math.max(16, pat.len || 16);
      const kept = (pat.notes || []).filter(n => n.n !== pad);
      const add = [];
      for (let i = 0; i < ps; i++) add.push({ s: i, n: pad, l: 1, v: (i % 4 === 0 ? 110 : (i % 2 === 0 ? 86 : 68)) });
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'patterns', ui.editor.pat, 'notes'], kept.concat(add))], { label: 'DRUM FILL' });
      scheduleRender();
      return;
    }
    case 'ne_drum_pad_clear': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || tr.mode !== 3) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      const kept = (pat.notes || []).filter(n => n.n !== pad);
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'patterns', ui.editor.pat, 'notes'], kept)], { label: 'CLEAR PAD' });
      scheduleRender();
      return;
    }
    case 'ne_drum_mute': {
      const tr = s.tracks[ui.editor ? ui.editor.track : 0];
      if (!tr || tr.mode !== 3 || !tr.kit) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      if (!tr.kit[pad]) return;
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'kit', pad, 'mute'], tr.kit[pad].mute ? 0 : 1)], { label: 'PAD MUTE' });
      scheduleRender();
      return;
    }
    case 'ne_drum_solo': {
      const tr = s.tracks[ui.editor ? ui.editor.track : 0];
      if (!tr || tr.mode !== 3 || !tr.kit) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      if (!tr.kit[pad]) return;
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'kit', pad, 'solo'], tr.kit[pad].solo ? 0 : 1)], { label: 'PAD SOLO' });
      scheduleRender();
      return;
    }
    case 'ne_drum_cycle_ratchet': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const idx = Number(act.idx);
      const pat = s.tracks[ui.editor.track].patterns[ui.editor.pat];
      const nt = pat && pat.notes && pat.notes[idx];
      if (!nt) return;
      const curR = Math.max(1, nt.r || 1);
      const nextR = curR >= 4 ? 1 : curR + 1;
      Doc.dispatch(E.setNote(s, ui.editor.track, ui.editor.pat, idx, { r: nextR }), { label: 'DRUM RATCHET' });
      scheduleRender();
      return;
    }
    case 'ne_sub_from_sel': {
      if (!ui.editor) return;
      if (ui.editor.pat < 0) {
        const tr0 = s.tracks[ui.editor.track];
        if (!tr0 || tr0.patterns.length >= E.PATTERNS_MAX) return;
        const newPat = { name: E.nextPatternName(tr0), len: ui.editor.draft_len || 16, notes: [], mangles: [], lanes: [] };
        const newIdx = tr0.patterns.length;
        const addOp = O.insert(['tracks', ui.editor.track, 'patterns'], newIdx, newPat);
        const s1 = O.applyAll(s, [addOp]);
        if (Doc.dispatch([addOp].concat(E.setCell(s1, ui.editor.sec, ui.editor.track, newIdx, false)), { label: 'NEW PATTERN' })) {
          ui.editor.pat = newIdx;
        } else return;
      }
      const sNow = song();
      const tr = sNow.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat) return;
      const isDrums = tr.mode === 3;
      const steps = Math.max(16, pat.len || 16);
      const sel = (ui.editor.sel || []).filter(i => i >= 0 && i < pat.notes.length);
      let rect;
      if (sel.length) {
        const sMin = Math.min(...sel.map(i => pat.notes[i].s | 0));
        const sMax = Math.max(...sel.map(i => (pat.notes[i].s | 0) + (pat.notes[i].l || 1) - 1));
        const nMin = Math.min(...sel.map(i => pat.notes[i].n | 0));
        const nMax = Math.max(...sel.map(i => pat.notes[i].n | 0));
        rect = { s: sMin, len: clamp(sMax - sMin + 1, 1, steps - sMin), lo: nMin, hi: nMax };
      } else {
        const existingSubs = pat.subs || [];
        let startS = 0;
        if (existingSubs.length && steps > 16) startS = 16;
        const lo = isDrums ? 0 : 48;
        const hi = isDrums ? 7 : 72;
        rect = { s: startS, len: Math.min(16, steps - startS), lo, hi };
      }
      if (E.subFits && E.subFits(pat, rect)) {
        const ops = E.addSub(sNow, ui.editor.track, ui.editor.pat, rect);
        if (ops.length && Doc.dispatch(ops, { label: 'ADD SUB' })) {
          ui.editor.sel_sub = (pat.subs ? pat.subs.length : 0);
          ui.editor.tool = 'sub';
        }
      }
      scheduleRender();
      return;
    }
    case 'toggle_note': toggleNote(act.step, act.pitch, act.dur || 2); return;
    case 'ne_set_adj_mode': {
      if (ui.editor) {
        ui.editor.adj_mode = act.mode || 'v';
        scheduleRender();
      }
      return;
    }
    case 'vox_open_note_lyrics': {
      const ti = clamp(Number(act.track) || 0, 0, Math.max(0, (s.tracks || []).length - 1));
      const tr = s.tracks && s.tracks[ti];
      if (!tr) return;
      let secIdx = (s.sections || []).findIndex(sec => {
        const sc = s.scenes && s.scenes[sec.scene];
        return sc && Array.isArray(sc.pats) && sc.pats[ti] != null && sc.pats[ti] >= 0;
      });
      if (secIdx < 0) secIdx = 0;
      const sc0 = s.sections && s.sections[secIdx] && s.scenes && s.scenes[s.sections[secIdx].scene];
      const patIdx = (sc0 && Array.isArray(sc0.pats) && sc0.pats[ti] >= 0) ? sc0.pats[ti] : (tr.cur || 0);
      openCellEditor(secIdx, ti, false, patIdx);
      if (ui.editor) ui.editor.adj_mode = 'w';
      scheduleRender();
      return;
    }
    case 'ne_focus_note_lyric': {
      if (!ui.editor) return;
      ui.editor.sel = [act.idx];
      focusNeLyricInput(act.idx);
      document.querySelectorAll('.ne-lyr-pill').forEach(p => {
        p.classList.toggle('selected', Number(p.getAttribute('data-lyr-note')) === act.idx);
      });
      return;
    }
    case 'ne_lyric_inp_focus': {
      if (!ui.editor) return;
      ui.editor.sel = [act.idx];
      document.querySelectorAll('.ne-note').forEach(n => {
        n.classList.toggle('selected', Number(n.getAttribute('data-note-idx')) === act.idx);
      });
      document.querySelectorAll('.ne-lyr-pill').forEach(p => {
        p.classList.toggle('selected', Number(p.getAttribute('data-lyr-note')) === act.idx);
      });
      return;
    }
    case 'ne_lyric_inp_keydown': {
      if (!ev) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        if (el && el.blur) el.blur();
        return;
      }
      const goNext = (ev.key === ' ' || ev.code === 'Space' || ev.key === 'Enter' || (ev.key === 'Tab' && !ev.shiftKey));
      const goPrev = (ev.key === 'Tab' && ev.shiftKey);
      if (goNext || goPrev) {
        ev.preventDefault();
        ev.stopPropagation();
        dispatchAction({ do: 'ne_set_note_lyric', idx: act.idx, advance: goNext ? 1 : -1 }, ev, el);
      }
      return;
    }
    case 'ne_set_note_lyric': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ti = ui.editor.track;
      const pIdx = ui.editor.pat;
      const tr = s.tracks && s.tracks[ti];
      const pat = tr && tr.patterns && tr.patterns[pIdx];
      if (!pat || !Array.isArray(pat.notes) || !pat.notes[act.idx]) return;
      const parsed = parseSingleNoteLyric(el ? el.value : '');
      const nextNotes = clone(pat.notes);
      const nt = nextNotes[act.idx];
      const prevW = nt.w || '';
      const prevPh = nt.ph || '';
      if (parsed.ph) { nt.ph = parsed.ph; delete nt.w; }
      else if (parsed.w) { nt.w = parsed.w; delete nt.ph; }
      else { delete nt.w; delete nt.ph; }
      const changed = (nt.w || '') !== prevW || (nt.ph || '') !== prevPh;
      if (changed) {
        const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
        Doc.dispatch([
          O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
          O.set(['tracks', ti, 'lyric'], synced),
        ], { label: parsed.w || parsed.ph ? ('LYRIC ' + (parsed.w || '/' + parsed.ph + '/')) : 'CLEAR NOTE LYRIC' });
      }
      if (act.advance) {
        const order = neOrderedNoteIndices(pat);
        const pos = order.indexOf(act.idx);
        if (pos >= 0) {
          const nxtPos = clamp(pos + act.advance, 0, order.length - 1);
          const nxtIdx = order[nxtPos];
          if (nxtIdx !== act.idx) {
            ui.editor.sel = [nxtIdx];
            focusNeLyricInput(nxtIdx);
          }
        }
      }
      if (changed) scheduleRender();
      return;
    }
    case 'ne_lyr_flow_edit': {
      neLyrFlowDraft = el ? String(el.value || '') : '';
      return;
    }
    case 'ne_lyr_flow_keydown': {
      if (ev && ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        ev.stopPropagation();
        neLyrFlowDraft = el ? String(el.value || '') : '';
        dispatchAction({ do: 'ne_lyr_flow_apply' }, ev, el);
      } else if (ev && ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        if (el && el.blur) el.blur();
      }
      return;
    }
    case 'ne_lyr_flow_apply': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ti = ui.editor.track;
      const pIdx = ui.editor.pat;
      const tr = s.tracks && s.tracks[ti];
      const pat = tr && tr.patterns && tr.patterns[pIdx];
      const text = String(neLyrFlowDraft || '').trim();
      if (!tr || !pat || !Array.isArray(pat.notes) || !pat.notes.length || !text) return;
      let syls = [];
      try {
        if (M.call) {
          const res = await M.call('lyricSplit', text, tr.lang || 'EN');
          if (Array.isArray(res)) syls = res;
        }
      } catch (e) {}
      if (!syls.length) {
        for (const tok of text.split(/\s+/).filter(Boolean)) {
          const parts = tok.split('-').filter(Boolean);
          parts.forEach((p, idx) => syls.push({ w: p.toLowerCase() + (idx < parts.length - 1 || tok.endsWith('-') ? '-' : '') }));
        }
      }
      const nextNotes = clone(pat.notes);
      const byStep = [...new Set(nextNotes.map(n => n.s))].sort((a, b) => a - b);
      let startOnset = 0;
      if (Array.isArray(ui.editor.sel) && ui.editor.sel.length) {
        const firstSel = nextNotes[ui.editor.sel[0]];
        if (firstSel) {
          const idxAt = byStep.indexOf(firstSel.s);
          if (idxAt >= 0) startOnset = idxAt;
        }
      }
      let assigned = 0;
      for (let k = 0; k < syls.length && (startOnset + k) < byStep.length; k++) {
        const stp = byStep[startOnset + k];
        const onsetNotes = nextNotes.filter(n => n.s === stp).sort((a, b) => (b.n || 0) - (a.n || 0));
        const top = onsetNotes[0];
        const sy = syls[k];
        if (!top || !sy) continue;
        if (sy.ph) { top.ph = String(sy.ph).slice(0, 64); delete top.w; }
        else if (sy.w) { top.w = String(sy.w).slice(0, 24); delete top.ph; }
        assigned++;
      }
      const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
      neLyrFlowDraft = '';
      Doc.dispatch([
        O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
        O.set(['tracks', ti, 'lyric'], synced),
      ], { label: 'FLOW NOTE LYRICS' });
      showS88Toast('Assigned ' + assigned + ' syllable(s) to notes');
      scheduleRender();
      return;
    }
    case 'ne_lyr_set_sel': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ti = ui.editor.track;
      const pIdx = ui.editor.pat;
      const tr = s.tracks && s.tracks[ti];
      const pat = tr && tr.patterns && tr.patterns[pIdx];
      if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) return;
      const targets = (Array.isArray(ui.editor.sel) && ui.editor.sel.length)
        ? ui.editor.sel.filter(i => pat.notes[i])
        : [neOrderedNoteIndices(pat)[0]].filter(i => i != null && pat.notes[i]);
      if (!targets.length) return;
      const val = String(act.val || '-');
      const nextNotes = clone(pat.notes);
      targets.forEach(i => { nextNotes[i].w = val; delete nextNotes[i].ph; });
      const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
      Doc.dispatch([
        O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
        O.set(['tracks', ti, 'lyric'], synced),
      ], { label: val === '-' ? 'MELISMA (-)' : 'BREATH (_)' });
      scheduleRender();
      return;
    }
    case 'ne_lyr_clear_pat': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ti = ui.editor.track;
      const pIdx = ui.editor.pat;
      const tr = s.tracks && s.tracks[ti];
      const pat = tr && tr.patterns && tr.patterns[pIdx];
      if (!pat || !Array.isArray(pat.notes)) return;
      const nextNotes = clone(pat.notes);
      nextNotes.forEach(nt => { delete nt.w; delete nt.ph; });
      const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
      Doc.dispatch([
        O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
        O.set(['tracks', ti, 'lyric'], synced),
      ], { label: 'CLEAR PATTERN LYRICS' });
      scheduleRender();
      return;
    }
    case 'ne_adj_preset': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const tr = s.tracks[ui.editor.track];
      const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
      if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) return;
      const mode = act.mode || 'v';
      const kind = act.kind || 'flat';
      const steps = Math.max(16, pat.len || 16);
      const nextNotes = clone(pat.notes);
      nextNotes.forEach((nt, idx) => {
        const t = steps > 1 ? clamp((nt.s || 0) / (steps - 1), 0, 1) : 0;
        const jitter = ((Math.sin((idx + 1) * 12.9898 + (nt.s || 0) * 78.233) * 43758.5453) % 1);
        const rNorm = jitter < 0 ? jitter + 1 : jitter;
        if (mode === 'v') {
          if (kind === 'flat') nt.v = 100;
          else if (kind === 'up') nt.v = Math.round(45 + t * 80);
          else if (kind === 'down') nt.v = Math.round(122 - t * 76);
          else nt.v = clamp(Math.round((nt.v != null ? nt.v : 100) + (rNorm - 0.5) * 34), 24, 127);
        } else if (mode === 'p') {
          if (kind === 'flat') nt.p = 100;
          else if (kind === 'up') nt.p = Math.round(35 + t * 65);
          else if (kind === 'down') nt.p = Math.round(100 - t * 65);
          else nt.p = clamp(Math.round(55 + rNorm * 45), 10, 100);
        } else if (mode === 'o') {
          if (kind === 'flat') nt.o = 0;
          else if (kind === 'up') nt.o = Math.round(-20 + t * 40);
          else if (kind === 'down') nt.o = Math.round(20 - t * 40);
          else nt.o = clamp(Math.round((rNorm - 0.5) * 28), -50, 50);
        } else if (mode === 'r') {
          if (kind === 'flat') nt.r = 1;
          else if (kind === 'up') nt.r = clamp(Math.round(1 + t * 3), 1, 8);
          else if (kind === 'down') nt.r = clamp(Math.round(4 - t * 3), 1, 8);
          else nt.r = rNorm > 0.72 ? 2 : 1;
        } else if (mode === 'rv') {
          if (kind === 'flat') nt.rv = 64;
          else if (kind === 'up') nt.rv = Math.round(24 + t * 100);
          else if (kind === 'down') nt.rv = Math.round(120 - t * 96);
          else nt.rv = clamp(Math.round(40 + rNorm * 64), 0, 127);
        } else if (mode === 'a' || mode === 'g') {
          if (kind === 'flat') nt[mode] = 0;
          else if (kind === 'up') nt[mode] = t >= 0.5 ? 1 : 0;
          else if (kind === 'down') nt[mode] = t < 0.5 ? 1 : 0;
          else nt[mode] = rNorm > 0.65 ? 1 : 0;
        }
      });
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'patterns', ui.editor.pat, 'notes'], nextNotes)], { label: 'NOTE ' + mode.toUpperCase() + ' ' + kind.toUpperCase() });
      if (M.flush) M.flush();
      return;
    }
    case 'set_editor_len': {
      if (!ui.editor) return;
      const steps = clamp(Number(el.value), 16, 64);
      if (ui.editor.pat < 0) { ui.editor.draft_len = steps; scheduleRender(); return; }
      const ops = E.setPatternLength(s, ui.editor.track, ui.editor.pat, steps);
      if (ops.length) Doc.dispatch(ops, { label: 'PATTERN LENGTH' });
      return;
    }

    // Sound Editor -> open inline Sound signal path for that track row
    case 'open_sound_editor': {
      if (s.tracks.length) {
        const ti = clamp(act.track != null ? act.track : 0, 0, s.tracks.length - 1);
        if (ui.tab !== 'sound') ui.row_views[String(ti)] = 'sound';
        else delete ui.row_views[String(ti)];
        loadPresetsFor(s.tracks[ti].mode === 3);
      }
      stopChordLoop(false);
      ui.cell_pop = null;
      ui.chord_pop = null;
      ui.editor = null;
      ui.sound_editor = null;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'close_sound_editor': ui.sound_editor = null; scheduleRender(); return;
    case 'se_set_cat': if (ui.sound_editor) { ui.sound_editor.cat = el.value; scheduleRender(); } return;
    case 'se_apply_preset': {
      if (!ui.sound_editor || el.value === '') return;
      const tr = s.tracks[act.track];
      const list = tr && tr.mode === 3 ? presetCache.kits : presetCache.patches;
      if (!list) return;
      const filtered = ui.sound_editor.cat === 'ALL' ? list : list.filter(x => (x.cat || 'OTHER') === ui.sound_editor.cat);
      const chosen = filtered[Number(el.value)];
      if (chosen) applyPresetToTrack(act.track, chosen);
      return;
    }
    case 'se_select_pad': {
      if (ui.sound_editor) { ui.sound_editor.pad = act.pad; previewNote(act.track, act.pad, 240); scheduleRender(); }
      return;
    }
    case 'se_patch_field': {
      const rawVal = act.value !== undefined ? act.value : el.value;
      const val = act.num ? Number(rawVal) : rawVal;
      if (act.quiet && el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
        if (act.pan_fmt) {
          el.nextElementSibling.textContent = val === 0 ? 'C' : (val < 0 ? 'L' + Math.abs(val) : 'R' + val);
        } else {
          el.nextElementSibling.textContent = String(val) + (act.unit || '');
        }
      }
      setPatchField(act.track, act.pad, act.path, val, act.label, act.merge || null, !!act.quiet);
      return;
    }
    case 'se_set_follow': Doc.dispatch([O.set(['tracks', act.track, 'follow'], el.value)], { label: 'FOLLOW CHORDS' }); return;

    // Per-row horizontal Sound strip actions
    case 'snd_select_track': {
      const ti = clamp(act.track, 0, Math.max(0, s.tracks.length - 1));
      if (ui.tab !== 'sound') ui.row_views[String(ti)] = 'sound';
      if (s.tracks[ti]) loadPresetsFor(s.tracks[ti].mode === 3);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_select_pad': {
      const tSt = getTrackSoundState(act.track);
      tSt.pad = clamp(act.pad || 0, 0, 7);
      previewNote(act.track, tSt.pad, 240);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_select_op': {
      const tSt = getTrackSoundState(act.track);
      tSt.op = clamp(act.op || 0, 0, 3);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_select_env': {
      const tSt = getTrackSoundState(act.track);
      tSt.env = clamp(act.env || 0, 0, 4);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_set_cat': {
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      tSt.cat = el.value;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_set_env_sel': {
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      tSt.env = clamp(act.sel || 0, 0, 4);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'vox_enable_track':
    case 'snd_load_voice_ml': {
      // Switch active Neural9 instance into Lyric VOX (coreA=7, coreB=7)
      const tr = s.tracks[act.track];
      if (!tr || tr.mode === 3) return;
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      const opIdx = clamp(tSt.op || 0, 0, 3);
      const instObj = await SPL.neural9Instrument(7, 7, 52, 52);
      if (!instObj) return;
      const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'N9 LYRIC VOX', algo: 11, filter: 0, ops: [] }));
      if (opIdx === 0) nextPatch.name = 'N9 LYRIC VOX';
      nextPatch.algo = 11;
      nextPatch.filter = 0;
      if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      nextPatch.ops[opIdx] = Object.assign({}, nextPatch.ops[opIdx], {
        type: 'BUILT', inst: instObj, level: 100, ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: 0, vel: 50,
        pw: 50, fb: 50, pos: 0, posY: 44, posZ: 52, damp: 50, snap: 0, cons: 80, breath: 25,
        engine: 5, voiceType: 2, style: 1, choir: 1, harmony: 0,
        effort: 60, diction: 78, singRing: 28, growl: 0, legato: 50, vowel: 0, vibRate: 5.5,
        env: { a: 8, d: 600, s: 90, r: 350 },
      });
      delete voxLyricDrafts[act.track];
      Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'LOAD NEURAL9 VOX' });
      previewNote(act.track, 60, 520);
      return;
    }
    case 'vox_set_singer': {
      const vt = clamp(Math.round(Number(el.value)), 0, (M.VOICE_TYPES || []).length - 1);
      const presetV = M.VOICES && M.VOICES[vt] ? clone(M.VOICES[vt]) : null;
      const ops = [O.set(['tracks', act.track, 'patch', 'ops', act.op_idx, 'voiceType'], vt)];
      if (presetV) ops.push(O.set(['tracks', act.track, 'patch', 'ops', act.op_idx, 'voice'], presetV));
      Doc.dispatch(ops, { label: 'SINGER VOICE' });
      previewNote(act.track, 60, 420);
      return;
    }
    case 'vox_set_lang': {
      Doc.dispatch([O.set(['tracks', act.track, 'lang'], el.value)], { label: 'VOICE LANGUAGE' });
      return;
    }
    case 'vox_lyric_edit': {
      voxLyricDrafts[act.track != null ? act.track : 0] = el.value;
      return;
    }
    case 'vox_lyric_keydown': {
      if (ev && ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        voxLyricDrafts[act.track != null ? act.track : 0] = el.value;
        dispatchAction({ do: 'vox_apply_lyrics', track: act.track }, ev, el);
      }
      return;
    }
    case 'vox_apply_lyrics': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const text = String(voxLyricDrafts[act.track] != null ? voxLyricDrafts[act.track] : (tr.lyric || '')).trim();
      const ops = [
        O.set(['tracks', act.track, 'lyric'], text.slice(0, 2000)),
        O.set(['tracks', act.track, 'word'], 0),
      ];
      const pats = Array.isArray(tr.patterns) ? tr.patterns : [];
      let syls = [];
      if (text) {
        try {
          if (M.call) {
            const res = await M.call('lyricSplit', text, tr.lang || 'EN');
            if (Array.isArray(res)) syls = res;
          }
        } catch (e) {}
        if (!syls.length) {
          for (const tok of text.split(/\s+/).filter(Boolean)) {
            const parts = tok.split('-').filter(Boolean);
            parts.forEach((p, idx) => syls.push({ w: p.toLowerCase() + (idx < parts.length - 1 || tok.endsWith('-') ? '-' : '') }));
          }
        }
      }
      // Flow continuously across ALL track patterns in song section order so later scenes never revert to "ahhhhs"
      const order = [];
      const addP = p => { if (p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
      for (const sec of (s.sections || [])) {
        const sc = s.scenes && s.scenes[sec.scene];
        if (sc && Array.isArray(sc.pats)) addP(sc.pats[act.track]);
      }
      addP(clamp(tr.cur || 0, 0, Math.max(0, pats.length - 1)));
      for (let pi = 0; pi < pats.length; pi++) addP(pi);
      let sylIdx = 0;
      let totalOnsets = 0;
      for (const pIdx of order) {
        const pat = pats[pIdx];
        if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
        const nextNotes = clone(pat.notes);
        for (const nt of nextNotes) { delete nt.w; delete nt.ph; }
        const byStep = [...new Set(nextNotes.map(n => n.s))].sort((a, b) => a - b);
        for (const stp of byStep) {
          totalOnsets++;
          if (!syls.length) continue;
          const sy = syls[sylIdx % syls.length];
          sylIdx++;
          const onsetNotes = nextNotes.filter(n => n.s === stp).sort((a, b) => (b.n || 0) - (a.n || 0));
          const noteAt = onsetNotes[0];
          if (noteAt && sy) {
            if (sy.ph) noteAt.ph = String(sy.ph).slice(0, 64);
            else if (sy.w) noteAt.w = String(sy.w).slice(0, 24);
          }
        }
        ops.push(O.set(['tracks', act.track, 'patterns', pIdx, 'notes'], nextNotes));
      }
      Doc.dispatch(ops, { label: 'APPLY LYRICS' });
      if (text) showS88Toast('Synced ' + syls.length + ' syl across ' + totalOnsets + ' notes');
      return;
    }
    case 'vox_audition_phrase': {
      const trAud = s.tracks[act.track];
      const textAud = String(voxLyricDrafts[act.track] != null ? voxLyricDrafts[act.track] : (trAud && trAud.lyric) || '').trim();
      const opsAud = (trAud && trAud.patch && Array.isArray(trAud.patch.ops)) ? trAud.patch.ops : [];
      const vOp = opsAud.find(o => o && (o.type === 'VOICE' || (o.type === 'BUILT' && o.inst && o.inst.n9 && (o.inst.n9.coreA === 7 || o.inst.n9.coreB === 7)))) || opsAud[0] || {};
      const stAud = Number(vOp.style || 0);
      const vtAud = Number(vOp.voiceType != null ? vOp.voiceType : 1);
      const isSpoken = stAud === 8 || stAud === 9 || vtAud === 4;
      let sylCount = 0;
      if (textAud) {
        try {
          if (M.call) {
            const res = await M.call('lyricSplit', textAud, (trAud && trAud.lang) || 'EN');
            if (Array.isArray(res) && res.length) sylCount = res.length;
          }
        } catch (e) {}
        if (!sylCount) sylCount = textAud.split(/[\s-]+/).filter(Boolean).length;
      }
      const nNotes = clamp(sylCount || 4, 1, isSpoken ? 24 : 16);
      if (trAud) {
        try { Doc.dispatch([O.set(['tracks', act.track, 'word'], 0)], { label: 'AUDITION RESET', quiet: true }); } catch (e) {}
      }
      if (isSpoken) {
        const spkKeys = { 0: 45, 1: 50, 2: 57, 3: 62, 4: 50, 5: 50 };
        const info = M.VOICES && M.VOICES[vtAud];
        const key = spkKeys[vtAud] != null ? spkKeys[vtAud] : (info ? clamp(Math.round((info.lo + info.hi) / 2), 45, 62) : 50);
        for (let idx = 0; idx < nNotes; idx++) {
          setTimeout(() => previewNote(act.track, key, 195), idx * 210);
        }
      } else {
        const contour = [60, 62, 64, 67, 65, 64, 62, 60, 64, 67, 69, 67, 64, 62, 60, 60];
        for (let idx = 0; idx < nNotes; idx++) {
          const pitch = contour[idx % contour.length];
          setTimeout(() => previewNote(act.track, pitch, 240), idx * 260);
        }
      }
      return;
    }
    case 'snd_uml_set_fam': {
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      tSt.gm_fam = el.value;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_n9_set_slot': {
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      tSt.n9_slot = act.slot === 'B' ? 'B' : 'A';
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'kbd_note_down': {
      if (act.track == null || act.pitch == null) return;
      const track = act.track;
      const pitch = act.pitch;
      try {
        if (M.noteOn) M.noteOn(track, pitch, 104);
      } catch (e) {}
      if (el && el.classList) el.classList.add('held');
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        window.removeEventListener('mouseup', release);
        window.removeEventListener('touchend', release);
        window.removeEventListener('touchcancel', release);
        if (el && el.removeEventListener) el.removeEventListener('mouseleave', release);
        if (el && el.classList) el.classList.remove('held');
        try { if (M.noteOff) M.noteOff(track, pitch); } catch (e) {}
      };
      window.addEventListener('mouseup', release);
      window.addEventListener('touchend', release);
      window.addEventListener('touchcancel', release);
      if (el && el.addEventListener) el.addEventListener('mouseleave', release);
      return;
    }
    case 'snd_n9_audition_down': {
      if (act.track == null) return;
      const track = act.track;
      const trAud = s.tracks && s.tracks[track];
      const tStAud = getTrackSoundState(track);
      const audNote = (trAud && trAud.mode === 3) ? clamp(tStAud.pad || 0, 0, 7) : 60;
      const startedAt = performance.now();
      try { if (M.noteOn) M.noteOn(track, audNote, 108); } catch (e) {}
      if (el && el.classList) el.classList.add('held');
      let released = false;
      const doOff = () => {
        if (el && el.classList) el.classList.remove('held');
        try { if (M.noteOff) M.noteOff(track, audNote); } catch (e) {}
      };
      const release = () => {
        if (released) return;
        released = true;
        window.removeEventListener('mouseup', release);
        window.removeEventListener('touchend', release);
        window.removeEventListener('touchcancel', release);
        const heldMs = performance.now() - startedAt;
        const minMs = (trAud && trAud.mode === 3) ? 350 : 900;
        if (heldMs >= minMs) doOff();
        else setTimeout(doOff, Math.max(0, minMs - heldMs));
      };
      window.addEventListener('mouseup', release);
      window.addEventListener('touchend', release);
      window.addEventListener('touchcancel', release);
      return;
    }
    case 'snd_n9_audition': {
      const trAud = s.tracks && s.tracks[act.track];
      const tStAud = getTrackSoundState(act.track);
      previewNote(act.track, (trAud && trAud.mode === 3) ? clamp(tStAud.pad || 0, 0, 7) : 60, 700);
      return;
    }
    case 'snd_n9_snap_morph': {
      const trM = s.tracks && s.tracks[act.track];
      const tStM = getTrackSoundState(act.track);
      const isDrM = !!(trM && trM.mode === 3);
      const padM = isDrM ? clamp(tStM.pad || 0, 0, 7) : 0;
      const opM = isDrM ? 0 : clamp(tStM.op || 0, 0, 3);
      const v = clamp(Math.round(Number(act.val)), 0, 127);
      setPatchField(act.track, padM, ['ops', opM, 'pos'], v, 'NEURAL9 MORPH', 'uml:morph:' + act.track + ':' + padM + ':' + opM, false);
      scheduleRender();
      previewNote(act.track, isDrM ? padM : 60, 420);
      return;
    }
    case 'snd_n9_select_inst': {
      const tr = s.tracks && s.tracks[act.track];
      if (!tr || tr.mode === 3) return;
      const idx = clamp(Math.round(Number(act.idx)), 0, 3);
      const tSt = getTrackSoundState(act.track);
      tSt.op = idx;
      tSt.env = idx;
      const ops = tr.patch && Array.isArray(tr.patch.ops) ? tr.patch.ops : [];
      const targetOp = ops[idx];
      const isActive = !!(targetOp && targetOp.type === 'BUILT' && targetOp.inst && Array.isArray(targetOp.inst.parts)
        && targetOp.inst.parts.some(pt => pt && pt.kind === 'ddsp'));
      if (!isActive) {
        const defaults = [
          { ca: 0, cb: 0, pa: 128, pb: 128, morph: 0, my: 64, dz: 64, damp: 50, snap: 50, cons: 50, br: 100, lv: 90 },
          { ca: 4, cb: 4, pa: 98,  pb: 98,  morph: 0, my: 72, dz: 58, damp: 80, snap: 0,  cons: 66, br: 78,  lv: 68 },
          { ca: 1, cb: 1, pa: 38,  pb: 38,  morph: 0, my: 96, dz: 74, damp: 30, snap: 0,  cons: 46, br: 14,  lv: 72 },
          { ca: 7, cb: 7, pa: 52,  pb: 52,  morph: 0, my: 16, dz: 48, damp: 80, snap: 0,  cons: 58, br: 68,  lv: 64 },
        ][idx];
        const instObj = await SPL.neural9Instrument(defaults.ca, defaults.cb, defaults.pa, defaults.pb);
        if (!instObj) return;
        const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
        nextPatch.algo = 11;
        if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
        while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
        nextPatch.ops[idx] = Object.assign({}, nextPatch.ops[idx], {
          type: 'BUILT', inst: instObj, level: defaults.lv, ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: 0, vel: 50,
          pw: 50, fb: 50, env: { a: 6, d: 650, s: 88, r: 380 },
          pos: defaults.morph, posY: defaults.my, posZ: defaults.dz, damp: defaults.damp, snap: defaults.snap, cons: defaults.cons, breath: defaults.br,
        });
        Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'NEURAL9 INST ' + (idx + 1) + ' ON' });
        previewNote(act.track, 60, 480);
      } else {
        scheduleRender();
      }
      return;
    }
    case 'snd_n9_toggle_inst': {
      const tr = s.tracks && s.tracks[act.track];
      if (!tr || tr.mode === 3) return;
      const idx = clamp(Math.round(Number(act.idx)), 0, 3);
      const tSt = getTrackSoundState(act.track);
      const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
      if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      const curOp = nextPatch.ops[idx];
      const isOn = !!(curOp && curOp.type === 'BUILT');
      const onCount = nextPatch.ops.slice(0, 4).filter(o => o && o.type === 'BUILT').length;
      if (isOn && onCount <= 1) {
        // Never leave a dead power button when only 1 voice is active: reset that voice cleanly!
        dispatchAction({ do: 'snd_n9_reset_voice', track: act.track, op: idx, pad: 0 }, ev, el);
        showS88Toast('Reset single voice (at least 1 voice stays on)');
        return;
      }
      if (isOn) {
        nextPatch.ops[idx] = Object.assign({}, curOp, { type: 'OFF' });
        if ((tSt.op || 0) === idx) {
          const firstOn = nextPatch.ops.slice(0, 4).findIndex(o => o && o.type === 'BUILT');
          tSt.op = firstOn >= 0 ? firstOn : 0;
          tSt.env = tSt.op;
        }
        Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'NEURAL9 INST ' + (idx + 1) + ' OFF' });
      } else {
        const instObj = await SPL.neural9Instrument(idx === 1 ? 4 : idx === 2 ? 1 : idx === 3 ? 7 : 0, idx === 1 ? 4 : idx === 2 ? 1 : idx === 3 ? 7 : 0, idx === 1 ? 98 : idx === 2 ? 38 : idx === 3 ? 52 : 128, idx === 1 ? 98 : idx === 2 ? 38 : idx === 3 ? 52 : 128);
        if (!instObj) return;
        nextPatch.algo = 11;
        nextPatch.ops[idx] = Object.assign({}, curOp, {
          type: 'BUILT', inst: instObj, level: curOp && curOp.level ? curOp.level : 70, ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: 0, vel: 50,
          pw: 50, fb: 50, env: { a: 6, d: 650, s: 88, r: 380 }, pos: 0, posY: 64, posZ: 64, damp: 50, snap: 0, cons: 58, breath: 45,
        });
        tSt.op = idx;
        tSt.env = idx;
        Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'NEURAL9 INST ' + (idx + 1) + ' ON' });
        previewNote(act.track, 60, 420);
      }
      return;
    }
    case 'snd_n9_inst_oct': {
      const val = Number(el.value);
      setPatchField(act.track, act.pad || 0, ['ops', act.op || 0, 'ratio'], val, 'NEURAL9 OCT', 'n9:oct:' + act.track + ':' + (act.op || 0), false);
      return;
    }
    case 'snd_load_phys_model': {
      const physList = SPL.meta.physPresets || [];
      let phys = null;
      if (act.id) phys = physList.find(p => p && p.id === act.id);
      else if (act.idx != null) phys = physList[Number(act.idx)];
      else if (act.kind) phys = physList.find(p => p && p.kind === act.kind && (act.wave == null || p.wave === Number(act.wave)));
      if (phys) applyPhysModelPreset(act.track, phys);
      return;
    }
    case 'snd_load_universal_ml':
    case 'snd_uml_set_prog':
    case 'snd_uml_set_target':
    case 'snd_n9_set_core_a':
    case 'snd_n9_set_core_b':
    case 'snd_n9_click_core':
    case 'snd_n9_core_voice':
    case 'snd_n9_swap':
    case 'snd_n9_pure':
    case 'snd_n9_recipe': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const isDrums = tr.mode === 3;
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      const padIdx = isDrums ? clamp(tSt.pad || 0, 0, 7) : 0;
      const opIdx = isDrums ? 0 : clamp(act.op != null ? Number(act.op) : (tSt.op || 0), 0, 3);
      if (!isDrums) { tSt.op = opIdx; tSt.env = opIdx; }
      const curPatch = isDrums ? (tr.kit && tr.kit[padIdx]) : tr.patch;
      const curOp0 = curPatch && curPatch.ops && curPatch.ops[opIdx];
      const curDd = curOp0 && curOp0.type === 'BUILT' && curOp0.inst && Array.isArray(curOp0.inst.parts)
        ? curOp0.inst.parts.find(pt => pt && pt.kind === 'ddsp')
        : null;
      const curDdP = curDd ? (curDd.set || curDd.params || {}) : {};
      const curA = curDdP.program != null ? clamp(Math.round(curDdP.program), 0, 182) : (isDrums ? 148 : 0);
      const curB = curDdP.morphTarget != null ? clamp(Math.round(curDdP.morphTarget), 0, 182) : (isDrums ? 148 : 56);
      const curCA = curDdP.coreA != null ? clamp(Math.round(curDdP.coreA), 0, 11) : 0;
      const curCB = curDdP.coreB != null ? clamp(Math.round(curDdP.coreB), 0, 11) : curCA;
      const curMorph = (curDd && curOp0 && curOp0.pos != null) ? clamp(Math.round(curOp0.pos), 0, 127) : 0;
      const curMY = (curDd && curOp0 && curOp0.posY != null) ? clamp(Math.round(curOp0.posY), 0, 127) : 45;
      const curDZ = (curDd && curOp0 && curOp0.posZ != null) ? clamp(Math.round(curOp0.posZ), 0, 127) : 64;
      const curPW = (curDd && curOp0 && curOp0.pw != null) ? clamp(Math.round(curOp0.pw), 0, 100) : 50;
      const curFB = (curDd && curOp0 && curOp0.fb != null) ? clamp(Math.round(curOp0.fb), 0, 100) : 50;
      let coreA = curCA, coreB = curCB, progA = curA, progB = curB;
      let nextMorph = curMorph;
      let nextMY = curMY, nextDZ = curDZ, nextPW = curPW, nextFB = curFB;
      let rec = null;
      let voxPreset = null;
      let pickedName = null;
      if (act.do === 'snd_n9_recipe') {
        if (el.value === '') return;
        if (el.value.startsWith('phys:')) {
          const phys = SPL.meta.physPresets[Number(el.value.slice(5))];
          if (!phys) return;
          if (phys.kind !== 'ACU') return applyPhysModelPreset(act.track, phys);
          rec = { name: phys.name, ca: 0, cb: 0, pa: phys.wave, pb: phys.wave, morph: 0,
            matter: phys.pos, drive: phys.posY, uni: phys.damp, strike: phys.snap,
            bright: phys.posZ, space: phys.cons, env: phys.env };
        } else rec = (SPL.meta.n9Recipes || [])[Number(el.value)] || null;
        if (!rec) return;
        if (rec.vt != null) voxPreset = rec;
        pickedName = rec.name;
        coreA = clamp(Math.round(rec.ca), 0, 11);
        coreB = clamp(Math.round(rec.cb), 0, 11);
        progA = clamp(Math.round(rec.pa), 0, 182);
        progB = clamp(Math.round(rec.pb), 0, 182);
        nextMorph = clamp(Math.round(rec.morph), 0, 127);
        nextMY = clamp(Math.round(rec.matter), 0, 127);
        nextDZ = clamp(Math.round(rec.drive), 0, 127);
        nextPW = rec.matter_b != null ? clamp(Math.round(rec.matter_b), 0, 100) : clamp(Math.round(rec.matter * 100 / 127), 0, 100);
        nextFB = rec.drive_b != null ? clamp(Math.round(rec.drive_b), 0, 100) : clamp(Math.round(rec.drive * 100 / 127), 0, 100);
      } else if (act.do === 'snd_n9_core_voice') {
        const slot = act.slot === 'B' ? 'B' : 'A';
        const slotCore = slot === 'B' ? curCB : curCA;
        const vList = (SPL.meta.n9CoreVoices || [])[slotCore] || [];
        const v = vList[Number(el.value)];
        if (!v) return;
        if (slotCore === 7 && v.vt != null) voxPreset = v;
        if (slot === 'A') pickedName = v.name;
        if (slot === 'B') {
          progB = clamp(Math.round(v.prog != null ? v.prog : curB), 0, 127);
          nextPW = clamp(Math.round((v.matter != null ? v.matter : 64) * 100 / 127), 0, 100);
          nextFB = clamp(Math.round((v.drive != null ? v.drive : 64) * 100 / 127), 0, 100);
          nextMorph = curMorph > 5 ? curMorph : 64;
        } else {
          progA = clamp(Math.round(v.prog != null ? v.prog : curA), 0, 127);
          nextMY = clamp(Math.round(v.matter != null ? v.matter : 64), 0, 127);
          nextDZ = clamp(Math.round(v.drive != null ? v.drive : 64), 0, 127);
        }
      } else if (act.do === 'snd_n9_click_core') {
        const clickedCore = clamp(Math.round(Number(act.core)), 0, 11);
        const targetSlot = (act.force_slot === 'B' || (ev && ev.shiftKey))
          ? 'B'
          : (tSt.n9_slot === 'B' ? 'B' : 'A');
        if (targetSlot === 'B') {
          coreB = clickedCore;
          if (coreB !== coreA && curMorph <= 5) nextMorph = 64;
        } else {
          coreA = clickedCore;
        }
      } else if (act.do === 'snd_n9_swap') {
        coreA = curCB;
        coreB = curCA;
        progA = curB;
        progB = curA;
        nextMorph = clamp(127 - curMorph, 0, 127);
        nextMY = clamp(Math.round(curPW * 127 / 100), 0, 127);
        nextDZ = clamp(Math.round(curFB * 127 / 100), 0, 127);
        nextPW = clamp(Math.round(curMY * 100 / 127), 0, 100);
        nextFB = clamp(Math.round(curDZ * 100 / 127), 0, 100);
      } else if (act.do === 'snd_n9_pure') {
        coreB = coreA;
        progB = progA;
        nextMorph = 0;
        nextPW = clamp(Math.round(curMY * 100 / 127), 0, 100);
        nextFB = clamp(Math.round(curDZ * 100 / 127), 0, 100);
      } else {
        if (act.do === 'snd_n9_set_core_a') coreA = clamp(Math.round(Number(el.value)), 0, 11);
        if (act.do === 'snd_n9_set_core_b') coreB = clamp(Math.round(Number(el.value)), 0, 11);
        if (act.do === 'snd_uml_set_prog') {
          progA = clamp(Math.round(Number(el.value)), 0, 182);
          const physL = SPL.meta.physPresets || [];
          const drmL = SPL.meta.drumCircuits || [];
          const adrmL = SPL.meta.acousticDrums || [];
          const gmN = SPL.meta.gmNames || [];
          pickedName = physL.find(m => m.prog === progA)?.name ?? ((progA >= 159 && adrmL[progA - 159] ? adrmL[progA - 159].name
            : (progA >= 147 && drmL[progA - 147] ? drmL[progA - 147].name
            : (gmN[progA] || null))));
        }
        if (act.do === 'snd_uml_set_target') progB = clamp(Math.round(Number(el.value)), 0, 182);
        if (act.do === 'snd_uml_set_target' || act.do === 'snd_n9_set_core_b') {
          nextMorph = curMorph > 5 ? curMorph : 64;
        }
        if (act.do === 'snd_uml_set_prog' && progA >= 128 && curA < 128) {
          nextMY = 64; nextDZ = 64;
        }
        if (act.do === 'snd_uml_set_target' && progB >= 128 && curB < 128) {
          nextPW = 50; nextFB = 50;
        }
      }
      const instObj = await SPL.neural9Instrument(coreA, coreB, progA, progB);
      if (!instObj) return;
      const nextPatch = clone(curPatch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
      if (!isDrums && opIdx === 0) {
        nextPatch.name = ((pickedName || (rec && rec.name) || instObj.instrument || 'NEURAL9') + '').slice(0, 24);
      } else if (isDrums && !nextPatch.name) {
        nextPatch.name = (rec && rec.name ? rec.name.slice(0, 10) : null) || ('PAD ' + (padIdx + 1));
      }
      if (isDrums) nextPatch.note = 60;
      nextPatch.algo = 11;
      nextPatch.filter = 0;
      if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      const curEnv = (curOp0 && curOp0.env) ? clone(curOp0.env) : { a: 4, d: 500, s: 86, r: 320 };
      let nextEnv = curEnv;
      if (rec) {
        nextEnv = rec.env || neural9DefaultEnv(coreA, coreB, progA, rec.cat, rec.drive);
      } else if (act.do === 'snd_n9_click_core') {
        const clickedCore = clamp(Math.round(Number(act.core)), 0, 11);
        if ([1, 2, 3, 4, 7, 8].includes(clickedCore) && (curEnv.s == null || curEnv.s < 45)) {
          nextEnv = Object.assign({}, curEnv, { s: 86, r: Math.max(curEnv.r || 250, 320) });
        }
      }
      nextPatch.ops[opIdx] = Object.assign({}, nextPatch.ops[opIdx], {
        type: 'BUILT',
        inst: instObj,
        level: (curOp0 && curOp0.level != null && curOp0.level > 0) ? curOp0.level : 100,
        ratio: (curOp0 && curOp0.ratio != null) ? curOp0.ratio : 3,
        fixed: 0,
        fine: (curOp0 && curOp0.fine != null) ? curOp0.fine : 0,
        keytrack: 1,
        unison: 1,
        detune: 0,
        pan: (curOp0 && curOp0.pan != null) ? curOp0.pan : 0,
        vel: 50,
        pw: nextPW,
        fb: nextFB,
        env: nextEnv,
        pos: nextMorph,
        posY: nextMY,
        posZ: nextDZ,
        damp: rec ? clamp(Math.round(rec.uni), 0, 100) : (curDd && curOp0 && curOp0.damp != null ? curOp0.damp : 50),
        snap: rec ? clamp(Math.round(rec.strike), 0, 100) : (curDd && curOp0 && curOp0.snap != null ? curOp0.snap : 0),
        cons: (rec && rec.bright != null) ? clamp(Math.round(rec.bright), 0, 100) : (curDd && curOp0 && curOp0.cons != null ? curOp0.cons : 58),
        breath: (rec && rec.space != null) ? clamp(Math.round(rec.space), 0, 100) : (curDd && curOp0 && curOp0.breath != null ? curOp0.breath : 45),
        voiceType: voxPreset ? voxPreset.vt : ((curOp0 && curOp0.voiceType != null) ? curOp0.voiceType : 2),
        style: voxPreset && voxPreset.style != null ? voxPreset.style : ((curOp0 && curOp0.style != null) ? curOp0.style : 1),
        choir: voxPreset && voxPreset.choir != null ? voxPreset.choir : ((curOp0 && curOp0.choir != null) ? curOp0.choir : 1),
        harmony: voxPreset && voxPreset.harmony != null ? voxPreset.harmony : ((curOp0 && curOp0.harmony != null) ? curOp0.harmony : 0),
        effort: voxPreset && voxPreset.effort != null ? voxPreset.effort : ((curOp0 && curOp0.effort != null) ? curOp0.effort : 60),
        diction: (curOp0 && curOp0.diction != null) ? curOp0.diction : 72,
        singRing: voxPreset && voxPreset.ring != null ? voxPreset.ring : ((curOp0 && curOp0.singRing != null) ? curOp0.singRing : 28),
        growl: voxPreset && voxPreset.growl != null ? voxPreset.growl : ((curOp0 && curOp0.growl != null) ? curOp0.growl : 0),
        legato: (curOp0 && curOp0.legato != null) ? curOp0.legato : 50,
        vowel: (curOp0 && curOp0.vowel != null) ? curOp0.vowel : 0,
        vibRate: (curOp0 && curOp0.vibRate != null) ? curOp0.vibRate : 5.5,
        engine: (curOp0 && curOp0.engine != null) ? curOp0.engine : 3,
      });
      // Only clear other ops when converting a non-Neural9 legacy melodic track or drum pad
      if (isDrums || act.do === 'snd_load_universal_ml') {
        for (let oi = 0; oi < 4; ++oi) {
          if (oi !== opIdx && (!nextPatch.ops[oi] || nextPatch.ops[oi].type !== 'BUILT')) {
            nextPatch.ops[oi] = Object.assign({}, nextPatch.ops[oi], { type: 'OFF' });
          }
        }
      }
      const patchPath = isDrums ? ['tracks', act.track, 'kit', padIdx] : ['tracks', act.track, 'patch'];
      Doc.dispatch([O.set(patchPath, nextPatch)], { label: 'NEURAL9 ' + (nextPatch.name || '') });
      previewNote(act.track, isDrums ? padIdx : 60, 480);
      return;
    }
    case 'snd_n9_couple': {
      const trC = s.tracks && s.tracks[act.track];
      const tStC = getTrackSoundState(act.track);
      const isDrC = !!(trC && trC.mode === 3);
      const padC = isDrC ? clamp(tStC.pad || 0, 0, 7) : 0;
      const opC = isDrC ? 0 : clamp(tStC.op || 0, 0, 3);
      const patchC = activePatchFor(trC, padC);
      const curOp = patchC && Array.isArray(patchC.ops) ? patchC.ops[opC] : null;
      if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
      const nextInst = clone(curOp.inst);
      const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddP) return;
      ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { couple: clamp(Math.round(act.val || 0), 0, 4) });
      const labels = ['XFADE', 'EXCITE', 'FM·PM', 'RING', 'FOLLOW'];
      setPatchField(act.track, padC, ['ops', opC, 'inst'], nextInst, 'COUPLE ' + (labels[ddP.set.couple] || 'XFADE'));
      previewNote(act.track, isDrC ? padC : 60, 480);
      return;
    }
    case 'snd_n9_bus_in': {
      const trB = s.tracks && s.tracks[act.track];
      const tStB = getTrackSoundState(act.track);
      const isDrB = !!(trB && trB.mode === 3);
      const padB = isDrB ? clamp(tStB.pad || 0, 0, 7) : 0;
      const opB = isDrB ? 0 : clamp(tStB.op || 0, 0, 3);
      const patchB = activePatchFor(trB, padB);
      const curOp = patchB && Array.isArray(patchB.ops) ? patchB.ops[opB] : null;
      if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
      const nextInst = clone(curOp.inst);
      const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddP) return;
      const v = clamp(Math.round(Number(el.value) || 0), 0, 12);
      ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { busIn: v });
      const bLbl = v === 0 ? 'BUS IN OFF' : (v <= 4 ? ('BUS IN SUB ' + v) : ('BUS IN TRK ' + (v - 4)));
      setPatchField(act.track, padB, ['ops', opB, 'inst'], nextInst, bLbl);
      return;
    }
    case 'snd_n9_inst_out': {
      const trO = s.tracks && s.tracks[act.track];
      const tStO = getTrackSoundState(act.track);
      const isDrO = !!(trO && trO.mode === 3);
      const padO = isDrO ? clamp(tStO.pad || 0, 0, 7) : 0;
      const opO = act.op != null ? clamp(Number(act.op), 0, 3) : (isDrO ? 0 : clamp(tStO.op || 0, 0, 3));
      const v = clamp(Math.round(Number(el.value) || 0), 0, 4);
      setPatchField(act.track, padO, ['ops', opO, 'out'], v, v > 0 ? ('INST SPLIT → SUB ' + v) : 'INST → TRACK');
      return;
    }
    case 'snd_n9_inst_out_cycle': {
      const trC = s.tracks && s.tracks[act.track];
      if (!trC || !trC.patch || !Array.isArray(trC.patch.ops)) return;
      const opC = clamp(Number(act.op || 0), 0, 3);
      const curO = clamp(Math.round((trC.patch.ops[opC] && trC.patch.ops[opC].out) || 0), 0, 4);
      const maxG = Math.max(0, (Array.isArray(s.groups) ? s.groups.length : 0));
      const nxtO = maxG === 0 ? 0 : ((curO + 1) % (maxG + 1));
      setPatchField(act.track, 0, ['ops', opC, 'out'], nxtO, nxtO > 0 ? ('INST ' + (opC + 1) + ' → SUB ' + nxtO) : ('INST ' + (opC + 1) + ' → TRACK'));
      return;
    }
    case 'snd_n9_vec_toggle': {
      const trV = s.tracks && s.tracks[act.track];
      if (!trV) return;
      const nxt = trV.vecOn ? 0 : 1;
      Doc.dispatch([O.set(['tracks', act.track, 'vecOn'], nxt)], { label: nxt ? 'VECTOR XY ON' : 'VECTOR XY OFF' });
      scheduleRender();
      return;
    }
    case 'toggle_compact_all': {
      ui.compact_all = !ui.compact_all;
      ui.compact_rows = {};
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'toggle_row_compact': {
      const k = String(act.track);
      if (!ui.compact_rows) ui.compact_rows = {};
      const cur = ui.compact_rows[k] != null ? !!ui.compact_rows[k] : !!ui.compact_all;
      ui.compact_rows[k] = !cur;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_select_lfo': {
      const tSt = getTrackSoundState(act.track);
      tSt.lfo_sel = clamp(Math.round(Number(act.idx) || 0), 0, 3);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_open_lfo_pop': {
      const li = clamp(Math.round(Number(act.idx) || 0), 0, 3);
      const tSt = getTrackSoundState(act.track);
      tSt.lfo_sel = li;
      openN9LfoPopup(act.track, li, el);
      return;
    }
    case 'snd_toggle_poly_mono': {
      const trPm = s.tracks && s.tracks[act.track];
      if (!trPm || trPm.mode === 3 || trPm.mode === 4) return;
      const nxtMode = trPm.mode === 1 ? 0 : 1;
      Doc.dispatch([O.set(['tracks', act.track, 'mode'], nxtMode)], { label: nxtMode === 1 ? 'MONO VOICE MODE' : 'POLY VOICE MODE' });
      scheduleRender();
      return;
    }
    case 'snd_env_toggle_mseg': {
      const trE = s.tracks && s.tracks[act.track];
      const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
      const patchE = activePatchFor(trE, padE);
      if (!patchE) return;
      const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
      const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
      const nxtE = Object.assign({ a: 4, d: 300, s: envIdx === 4 ? 0 : 80, r: 250 }, clone(curE));
      if (act.mode === 'mseg') {
        if (!Array.isArray(nxtE.pts) || nxtE.pts.length < 2) {
          nxtE.pts = clone(MSEG_PRESETS.swell.pts);
          nxtE.sus = MSEG_PRESETS.swell.sus;
          nxtE.ls = MSEG_PRESETS.swell.ls;
          nxtE.le = MSEG_PRESETS.swell.le;
          nxtE.loop = MSEG_PRESETS.swell.loop;
        }
      } else {
        delete nxtE.pts;
        delete nxtE.sus;
        delete nxtE.ls;
        delete nxtE.le;
        delete nxtE.loop;
      }
      setPatchField(act.track, padE, pathE, nxtE, act.mode === 'mseg' ? 'MSEG MODE' : 'ADSR MODE');
      scheduleRender();
      return;
    }
    case 'snd_mseg_preset': {
      const key = el && el.value;
      if (!key || !MSEG_PRESETS[key]) return;
      const trE = s.tracks && s.tracks[act.track];
      const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
      const patchE = activePatchFor(trE, padE);
      if (!patchE) return;
      const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
      const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
      const pr = MSEG_PRESETS[key];
      const nxtE = Object.assign(clone(curE), { pts: clone(pr.pts), sus: pr.sus, ls: pr.ls, le: pr.le, loop: pr.loop, r: pr.r != null ? pr.r : (curE.r || 400) });
      setPatchField(act.track, padE, pathE, nxtE, 'MSEG ' + key.toUpperCase());
      scheduleRender();
      return;
    }
    case 'snd_mseg_field': {
      const trE = s.tracks && s.tracks[act.track];
      const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
      const patchE = activePatchFor(trE, padE);
      if (!patchE) return;
      const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
      const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
      const nxtE = clone(curE);
      const val = act.num ? Math.round(Number(el.value)) : String(el.value);
      nxtE[act.field] = val;
      if (act.field === 'loop' && (val === 'REPEAT' || val === 'ALTERNATE') && Array.isArray(nxtE.pts) && nxtE.pts.length >= 2) {
        if (nxtE.ls == null || nxtE.ls < 0 || nxtE.le == null || nxtE.le <= nxtE.ls || nxtE.le >= nxtE.pts.length) {
          nxtE.ls = 0;
          nxtE.le = Math.max(1, nxtE.pts.length - 2);
        }
      }
      setPatchField(act.track, padE, pathE, nxtE, 'MSEG ' + act.field.toUpperCase());
      scheduleRender();
      return;
    }
    case 'snd_mseg_add_pt': {
      const trE = s.tracks && s.tracks[act.track];
      const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
      const patchE = activePatchFor(trE, padE);
      if (!patchE) return;
      const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
      const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
      const nxtE = clone(curE);
      const pts = Array.isArray(nxtE.pts) ? nxtE.pts : clone(MSEG_PRESETS.swell.pts);
      if (pts.length >= 16) { showS88Toast('MSEG max 16 points'); return; }
      const insAt = Math.max(1, pts.length - 1);
      const prevLv = pts[insAt - 1] ? pts[insAt - 1][1] : 50;
      const nextLv = pts[insAt] ? pts[insAt][1] : 0;
      pts.splice(insAt, 0, [250, Math.round((prevLv + nextLv) * 0.5), 0]);
      nxtE.pts = pts;
      setPatchField(act.track, padE, pathE, nxtE, 'MSEG +POINT');
      scheduleRender();
      return;
    }
    case 'snd_mseg_scale_len': {
      const targetMs = clamp(Math.round(Number(el.value) || 1000), 100, 30000);
      const trE = s.tracks && s.tracks[act.track];
      const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
      const patchE = activePatchFor(trE, padE);
      if (!patchE) return;
      const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
      const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
      if (!Array.isArray(curE.pts) || curE.pts.length < 2) return;
      const curTot = curE.pts.reduce((a, p) => a + Math.max(0, Number(p[0]) || 0), 0);
      const k = curTot > 0 ? targetMs / curTot : 1;
      const nxtE = clone(curE);
      nxtE.pts = nxtE.pts.map(p => [clamp(Math.round(Math.max(1, Number(p[0]) || 10) * k), 0, 30000), p[1], p[2] || 0]);
      setPatchField(act.track, padE, pathE, nxtE, 'MSEG LEN', act.merge || null, !!act.quiet);
      return;
    }
    case 'mix_toggle_mono': {
      const trW = s.tracks && s.tracks[act.track];
      if (!trW) return;
      const curW = trW.width != null ? clamp(Math.round(trW.width), 0, 200) : 100;
      let nxtW = 0;
      if (curW === 0) {
        nxtW = prevTrackWidth[act.track] > 0 ? prevTrackWidth[act.track] : 100;
      } else {
        prevTrackWidth[act.track] = curW;
        nxtW = 0;
      }
      Doc.dispatch([O.set(['tracks', act.track, 'width'], nxtW)], { label: nxtW === 0 ? 'MONO' : ('STEREO ' + nxtW + '%') });
      scheduleRender();
      return;
    }
    case 'snd_n9_toggle_fixed': {
      const trFx = s.tracks && s.tracks[act.track];
      const padFx = trFx && trFx.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const opFx = trFx && trFx.mode === 3 ? 0 : clamp(act.op || 0, 0, 3);
      const pFx = activePatchFor(trFx, padFx);
      const oFx = pFx && Array.isArray(pFx.ops) ? pFx.ops[opFx] : null;
      if (!oFx) return;
      const nxtFx = oFx.fixed ? 0 : 1;
      setPatchField(act.track, padFx, ['ops', opFx, 'fixed'], nxtFx, nxtFx ? 'FIXED HZ' : 'SEMITONE MODE');
      return;
    }
    case 'snd_n9_pcm_param': {
      const trPm = s.tracks && s.tracks[act.track];
      const padPm = trPm && trPm.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
      const opPm = trPm && trPm.mode === 3 ? 0 : clamp(act.op || 0, 0, 3);
      const pPm = activePatchFor(trPm, padPm);
      const oPm = pPm && Array.isArray(pPm.ops) ? pPm.ops[opPm] : null;
      if (!oPm || oPm.type !== 'BUILT' || !oPm.inst || !Array.isArray(oPm.inst.parts)) return;
      const nextInst = clone(oPm.inst);
      const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddP) return;
      const curSet = Object.assign({}, ddP.set || ddP.params || {});
      if (act.toggle) {
        const curV = curSet[act.key] != null ? Number(curSet[act.key]) : (act.key === 'pcmLoop' ? 1 : 0);
        curSet[act.key] = curV >= 0.5 ? 0 : 1;
      } else {
        const scale = act.scale != null ? Number(act.scale) : 1;
        curSet[act.key] = Number(el.value) * scale;
      }
      ddP.set = curSet;
      setPatchField(act.track, padPm, ['ops', opPm, 'inst'], nextInst, 'PCM ' + act.key, act.merge || null, !!act.quiet);
      return;
    }
    case 'snd_n9_mat_click': {
      if (ev && ev.target && ev.target.dataset && ev.target.dataset.dragged === '1') {
        delete ev.target.dataset.dragged;
        return;
      }
      openN9MatrixPopup(act.track, act.src, act.dst, el);
      return;
    }
    case 'snd_n9_mat_clear': {
      closeN9MatrixPopup();
      Doc.dispatch([O.set(['tracks', act.track, 'patch', 'n9Mat'], [])], { label: 'CLEAR N9 MATRIX' });
      return;
    }
    case 'snd_n9_cube_random': {
      const trCr = s.tracks && s.tracks[act.track];
      const padCr = act.pad || 0;
      const opCr = clamp(Math.round(act.op || 0), 0, 3);
      const patchCr = activePatchFor(trCr, padCr);
      const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
      if (!patchCr || !patchCr.ops || !patchCr.ops[opCr] || !rom.length) return;
      const multi = [];
      for (let i = 0; i < rom.length; i++) {
        const d = rom[i] && rom[i].dims;
        if (d && (d[1] > 1 || d[2] > 1 || /CUBE/i.test(rom[i].name || ''))) multi.push(i);
      }
      const pool = multi.length ? multi : rom.map((_, i) => i);
      const nextIdx = pool[Math.floor(Math.random() * pool.length)];
      const basePath = trCr.mode === 3 ? ['tracks', act.track, 'kit', padCr] : ['tracks', act.track, 'patch'];
      const pOp = clone(patchCr.ops[opCr]);
      const dd = pOp.inst && Array.isArray(pOp.inst.parts) ? pOp.inst.parts.find(pt => pt && pt.kind === 'ddsp') : null;
      if (dd) dd.set = Object.assign({}, dd.set || {}, { cubeIdx: nextIdx });
      pOp.posY = Math.round(16 + Math.random() * 96);
      pOp.posZ = Math.round(16 + Math.random() * 96);
      pOp.damp = Math.round(12 + Math.random() * 76);
      Doc.dispatch([O.set([...basePath, 'ops', opCr], pOp)], { label: 'RANDOM WAVECUBE' });
      const cname = (rom[nextIdx] && rom[nextIdx].name) || ('CUBE ' + nextIdx);
      showS88Toast('Wavecube: ' + cname);
      previewNote(act.track, 60, 480);
      return;
    }
    case 'snd_n9_cube_axis_mod': {
      const trCa = s.tracks && s.tracks[act.track];
      const padCa = act.pad || 0;
      const opCa = clamp(Math.round(act.op || 0), 0, 3);
      const patchCa = activePatchFor(trCa, padCa);
      if (!patchCa) return;
      const opLet = ['A', 'B', 'C', 'D'][opCa];
      const axis = String(act.axis || 'X').toUpperCase();
      const dst = axis === 'X' ? ('OP ' + opLet + ' TABLE Y') : (axis === 'Y' ? ('OP ' + opLet + ' TABLE Z') : ('OP ' + opLet + ' DAMP'));
      const lfoIdx = axis === 'X' ? 0 : (axis === 'Y' ? 1 : 2);
      const curR = Array.isArray(patchCa.mod) ? patchCa.mod.find(r => r && r.dst === dst) : null;
      const curAmt = curR ? Math.round(Number(curR.amt) || 0) : 0;
      const nextAmt = curAmt === 0 ? 65 : (curAmt > 0 ? -65 : 0);
      const basePath = trCa.mode === 3 ? ['tracks', act.track, 'kit', padCa] : ['tracks', act.track, 'patch'];
      if (nextAmt !== 0) {
        const nextLfo = Array.isArray(patchCa.lfo) ? clone(patchCa.lfo) : [];
        const defRates = [22, 15, 9];
        if (!nextLfo[lfoIdx]) {
          nextLfo[lfoIdx] = { shape: lfoIdx === 1 ? 1 : 0, rate: defRates[lfoIdx], div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
          Doc.dispatch([O.set([...basePath, 'lfo'], nextLfo.slice(0, 4))], { label: 'SEED LFO' });
        }
      }
      setPatchModRoute(act.track, padCa, lfoIdx, dst, nextAmt, false);
      showS88Toast(nextAmt === 0 ? ('CUBE ' + axis + ' LFO OFF') : ('L' + (lfoIdx + 1) + ' → CUBE ' + axis + ' (' + (nextAmt > 0 ? '+' : '') + nextAmt + '%)'));
      return;
    }
    case 'snd_n9_toggle_wave_sweep': {
      const trSw = s.tracks && s.tracks[act.track];
      const padSw = act.pad || 0;
      const patchSw = activePatchFor(trSw, padSw);
      if (!patchSw) return;
      const opLet = ['A', 'B', 'C', 'D'][clamp(Math.round(act.op || 0), 0, 3)];
      const dX = 'OP ' + opLet + ' TABLE Y';
      const dY = 'OP ' + opLet + ' TABLE Z';
      const dZ = 'OP ' + opLet + ' DAMP';
      const curMod = Array.isArray(patchSw.mod) ? clone(patchSw.mod) : [];
      const hasSweep = curMod.some(r => r && r.amt !== 0 && (r.dst === dX || r.dst === dY || r.dst === dZ));
      const basePath = trSw.mode === 3 ? ['tracks', act.track, 'kit', padSw] : ['tracks', act.track, 'patch'];
      if (hasSweep) {
        const nextMod = curMod.filter(r => !(r && (r.dst === dX || r.dst === dY || r.dst === dZ)));
        Doc.dispatch([O.set([...basePath, 'mod'], nextMod)], { label: 'WAVE SWEEP OFF' });
        showS88Toast('Wave sweep OFF');
        return;
      }
      const nextMod = curMod.filter(r => !(r && (r.dst === dX || r.dst === dY || r.dst === dZ)));
      const nextLfo = Array.isArray(patchSw.lfo) ? clone(patchSw.lfo) : [];
      const seedLfo = (idx, shape, rate) => {
        const existing = nextLfo[idx];
        if (!existing) {
          nextLfo[idx] = { shape, rate, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
        } else if (existing.rate == null || existing.rate === 50) {
          nextLfo[idx] = Object.assign({}, existing, { shape, rate, depth: existing.depth != null ? existing.depth : 100 });
        }
      };
      const isCubeCore = Number(act.core) === 11;
      seedLfo(0, 0, 22);
      seedLfo(1, 1, 15);
      if (isCubeCore) {
        seedLfo(2, 0, 9);
        nextMod.push({ src: 2, dst: dX, amt: 68, via: 0 });
        nextMod.push({ src: 3, dst: dY, amt: 58, via: 0 });
        nextMod.push({ src: 12, dst: dZ, amt: 52, via: 0 });
      } else {
        nextMod.push({ src: 2, dst: dX, amt: 72, via: 0 });
        nextMod.push({ src: 3, dst: dY, amt: 42, via: 0 });
      }
      Doc.dispatch([
        O.set([...basePath, 'lfo'], nextLfo.slice(0, 4)),
        O.set([...basePath, 'mod'], nextMod.slice(0, 32)),
      ], { label: isCubeCore ? '3D WAVECUBE SWEEP ON' : 'WAVETABLE SWEEP ON' });
      showS88Toast(isCubeCore ? '3D Wavecube Sweep ON (L1→X, L2→Y, L3→Z)' : 'Wavetable Sweep ON (L1→POS, L2→RES)');
      return;
    }
    case 'snd_n9_vec_mod': {
      const trVm = s.tracks && s.tracks[act.track];
      if (!trVm || !trVm.patch) return;
      const dst = act.axis === 'Y' ? 'VEC Y' : 'VEC X';
      const curR = Array.isArray(trVm.patch.mod) ? trVm.patch.mod.find(x => x && x.dst === dst) : null;
      const curAmt = curR ? Math.round(Number(curR.amt) || 0) : 0;
      const lfoIdx = curR ? Math.max(0,N9_LFO_SRCS.indexOf(curR.src)) : (act.axis === 'Y' ? 1 : 0);
      const cycle = [0, 35, 70, 100, -50, -100];
      const ci = cycle.findIndex(v => Math.abs(v - curAmt) <= 10);
      const nxtAmt = cycle[(ci + 1) % cycle.length];
      setPatchModRoute(act.track, 0, lfoIdx, dst, nxtAmt, false);
      if (nxtAmt !== 0 && !trVm.vecOn) {
        Doc.dispatch([O.set(['tracks', act.track, 'vecOn'], 1)], { label: 'VECTOR XY ON' });
      }
      return;
    }
    case 'snd_n9_set_voice_core': {
      const trC = s.tracks && s.tracks[act.track];
      if (!trC) return;
      const isDrC = trC.mode === 3;
      const tStC = getTrackSoundState(act.track);
      const padC = isDrC ? clamp(act.pad != null ? act.pad : (tStC.pad || 0), 0, 7) : 0;
      const opC = clamp(act.op != null ? act.op : (isDrC ? 0 : tStC.op || 0), 0, 3);
      if (!isDrC) { tStC.op = opC; tStC.env = opC; }
      const selCore = clamp(Math.round(Number(el.value) || 0), 0, 11);
      const curPatch = activePatchFor(trC, padC);
      const curOp = curPatch && Array.isArray(curPatch.ops) ? curPatch.ops[opC] : null;
      const curDd = curOp && curOp.type === 'BUILT' && curOp.inst && Array.isArray(curOp.inst.parts)
        ? curOp.inst.parts.find(pt => pt && pt.kind === 'ddsp')
        : null;
      const curSet = curDd ? (curDd.set || curDd.params || {}) : {};
      const curProg = curSet.program != null ? clamp(Math.round(curSet.program), 0, 182) : (isDrC ? 148 : 0);
      const prevCore = curSet.coreA != null ? Math.round(curSet.coreA) : 0;
      const isPcm = selCore === 9;
      const coreA = isPcm ? 0 : selCore;
      // Pick the target core's first authentic archetype so switching cores never leaves stale GM/Choir mappings
      const v0 = (!isPcm && coreA >= 1 && coreA <= 10) ? ((SPL.meta.n9CoreVoices || [])[coreA] || [])[0] : null;
      const nextProg = v0 && v0.prog != null
        ? clamp(Math.round(v0.prog), 0, 182)
        : (coreA === 0 && !isPcm && prevCore !== 0 && curProg < 128 && !isDrC ? 128 : (coreA === 11 ? 0 : curProg));
      const instObj = await SPL.neural9Instrument(coreA, coreA, nextProg, nextProg);
      if (!instObj) return;
      const ddNew = instObj.parts && instObj.parts.find(pt => pt && pt.kind === 'ddsp');
      if (ddNew) {
        ddNew.set = Object.assign({}, ddNew.set || {}, {
          coreA, coreB: coreA,
          cubeIdx: coreA === 11 ? (curSet.cubeIdx != null ? Math.round(curSet.cubeIdx) : 36) : 0,
          pcmA: isPcm ? (curSet.pcmA != null && curSet.pcmA >= 0 ? Math.round(curSet.pcmA) : 0) : -1,
          pcmB: -1,
          pcmStart: curSet.pcmStart != null ? Number(curSet.pcmStart) : 0,
          pcmLoop: curSet.pcmLoop != null ? Number(curSet.pcmLoop) : 1,
          pcmRev: curSet.pcmRev != null ? Number(curSet.pcmRev) : 0,
        });
      }
      const nextPatch = clone(curPatch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
      if (nextPatch.algo == null) nextPatch.algo = 11;
      if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      const curEnv = (curOp && curOp.env) ? clone(curOp.env) : { a: 4, d: 500, s: 86, r: 320 };
      const nextEnv = (!isPcm && [1, 2, 3, 4, 7, 8].includes(coreA) && (curEnv.s == null || curEnv.s < 45))
        ? Object.assign({}, curEnv, { s: 86, r: Math.max(curEnv.r || 250, 320) })
        : curEnv;
      const opUpdate = {
        type: 'BUILT', inst: instObj, pos: 0, env: nextEnv,
        level: (curOp && curOp.level != null && curOp.level > 0) ? curOp.level : 100,
      };
      if (v0) {
        opUpdate.posY = clamp(Math.round(v0.matter != null ? v0.matter : 50), 0, 127);
        opUpdate.posZ = clamp(Math.round(v0.drive != null ? v0.drive : 50), 0, 127);
        if (coreA === 7 && v0.vt != null) {
          opUpdate.voiceType = v0.vt;
          opUpdate.style = v0.style != null ? v0.style : 0;
          opUpdate.choir = v0.choir != null ? v0.choir : 1;
          opUpdate.harmony = v0.harmony != null ? v0.harmony : 0;
          opUpdate.effort = v0.effort != null ? v0.effort : 60;
          opUpdate.singRing = v0.ring != null ? v0.ring : 28;
          opUpdate.growl = v0.growl != null ? v0.growl : 0;
        }
      }
      nextPatch.ops[opC] = Object.assign({}, nextPatch.ops[opC], opUpdate);
      if (!isDrC && opC === 0) {
        const coreTag = coreA === 11 ? M.TABLE_ROM[ddNew?.set?.cubeIdx]?.name : isPcm ? 'PCM Sample' : (v0 ? v0.name : (nextProg >= 128 ? SPL.meta.physPresets.find(m => m.prog === nextProg)?.name : ((SPL.meta.gmNames || [])[nextProg] || 'NEURAL9')));
        if (coreTag) nextPatch.name = String(coreTag).slice(0, 24);
      }
      const patchPath = isDrC ? ['tracks', act.track, 'kit', padC] : ['tracks', act.track, 'patch'];
      Doc.dispatch([O.set(patchPath, nextPatch)], { label: 'VOICE CORE ' + (isPcm ? 'PCM' : coreA) });
      previewNote(act.track, isDrC ? padC : 60, 460);
      return;
    }
    case 'snd_n9_reset_voice': {
      const trR = s.tracks && s.tracks[act.track];
      if (!trR) return;
      const isDrR = trR.mode === 3;
      const tStR = getTrackSoundState(act.track);
      const padR = isDrR ? clamp(act.pad != null ? act.pad : (tStR.pad || 0), 0, 7) : 0;
      const opR = isDrR ? 0 : clamp(act.op != null ? act.op : (tStR.op || 0), 0, 3);
      const curPatch = activePatchFor(trR, padR);
      const curOp = curPatch && Array.isArray(curPatch.ops) ? curPatch.ops[opR] : null;
      const curDd = curOp && curOp.type === 'BUILT' && curOp.inst && Array.isArray(curOp.inst.parts)
        ? curOp.inst.parts.find(pt => pt && pt.kind === 'ddsp')
        : null;
      const curSet = curDd ? (curDd.set || curDd.params || {}) : {};
      const coreA = clamp(Math.round(curSet.coreA != null ? curSet.coreA : 1), 0, 11);
      const v0 = (coreA >= 1 && coreA <= 8) ? ((SPL.meta.n9CoreVoices || [])[coreA] || [])[0] : null;
      const nextProg = isDrR ? (curSet.program != null ? Math.round(curSet.program) : 148) : (v0 ? v0.prog : (coreA === 0 ? 128 : 81));
      const instObj = await SPL.neural9Instrument(coreA, coreA, nextProg, nextProg);
      if (!instObj) return;
      const nextPatch = clone(curPatch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
      if (nextPatch.algo == null) nextPatch.algo = 11;
      if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      const defEnv = isDrR ? { a: 1, d: 280, s: 0, r: 120 } : neural9DefaultEnv(coreA, coreA, nextProg, '', 50);
      nextPatch.ops[opR] = Object.assign({}, nextPatch.ops[opR], {
        type: 'BUILT', inst: instObj,
        level: 100, pan: 0, coarse: 0, fine: 0, fixed: 0, hz: 440,
        ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
        pos: 0,
        posY: v0 ? v0.matter : 64,
        posZ: v0 ? v0.drive : 64,
        damp: 50, snap: isDrR ? 72 : 0, cons: 58, breath: 25,
        pw: 50, fb: 50,
        env: defEnv,
        ...(coreA === 7 ? { voiceType: 2, style: 0, choir: 4, harmony: 2, effort: 58, diction: 72, singRing: 38, growl: 0, legato: 50, vowel: 0, vibRate: 5.5 } : {}),
      });
      if (!isDrR && opR === 0) {
        const lblR = v0 ? v0.name : (coreA === 0 ? 'Model Grand Piano' : 'Init Voice');
        nextPatch.name = String(lblR).slice(0, 24);
      }
      Doc.dispatch([O.set(isDrR ? ['tracks', act.track, 'kit', padR] : ['tracks', act.track, 'patch'], nextPatch)], { label: 'RESET VOICE ' + (opR + 1) });
      previewNote(act.track, isDrR ? padR : 60, 460);
      showS88Toast('Reset Voice ' + (opR + 1) + ' to clean defaults');
      return;
    }
    case 'snd_n9_reset_sound': {
      const trRs = s.tracks && s.tracks[act.track];
      if (!trRs || trRs.mode === 3) return;
      const instObj = await SPL.neural9Instrument(1, 1, 81, 81);
      if (!instObj) return;
      const nextPatch = clone(trRs.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'Init Clean Synth', algo: 11, ops: [] }));
      nextPatch.name = 'Init Clean Synth';
      nextPatch.algo = 11;
      nextPatch.filter = 1;
      nextPatch.cut = 112;
      nextPatch.res = 8;
      nextPatch.fenv = 0;
      nextPatch.drive = 0;
      nextPatch.menv = { a: 4, d: 350, s: 0, r: 220 };
      nextPatch.n9Input = [];
      nextPatch.n9Mat = [];
      nextPatch.mod = [];
      nextPatch.ops = [
        {
          type: 'BUILT', inst: instObj, level: 100, pan: 0, coarse: 0, fine: 0, fixed: 0, hz: 440,
          ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
          pos: 0, posY: 12, posZ: 48, damp: 35, snap: 0, cons: 62, breath: 20, pw: 50, fb: 50,
          env: { a: 4, d: 400, s: 88, r: 260 },
        },
        { type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } },
        { type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } },
        { type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } },
      ];
      const tStRs = getTrackSoundState(act.track);
      tStRs.op = 0;
      tStRs.env = 0;
      Doc.dispatch([
        O.set(['tracks', act.track, 'patch'], nextPatch),
        O.set(['tracks', act.track, 'vecOn'], 0),
        O.set(['tracks', act.track, 'vecX'], 0),
        O.set(['tracks', act.track, 'vecY'], 0),
        O.set(['tracks', act.track, 'vecOrbit'], 0),
      ], { label: 'RESET SOUND' });
      previewNote(act.track, 60, 480);
      showS88Toast('Reset track sound to Init Clean Synth');
      return;
    }
    case 'snd_n9_load_sound_preset': {
      if (el.value === '') return;
      const trSp = s.tracks && s.tracks[act.track];
      if (!trSp || trSp.mode === 3) return;
      const preset = (SPL.meta.n9SoundPresets || [])[Number(el.value)];
      if (!preset) return;
      const nextPatch = clone(trSp.patch || (M.defaultPatch ? M.defaultPatch() : { name: preset.name, algo: 11, ops: [] }));
      nextPatch.name = String(preset.name || 'NEURAL9').slice(0, 24);
      nextPatch.algo = 11;
      nextPatch.filter = preset.filter != null ? preset.filter : 0;
      nextPatch.cut = preset.cut != null ? preset.cut : 127;
      nextPatch.res = preset.res != null ? preset.res : 0;
      nextPatch.fenv = preset.fenv != null ? preset.fenv : 0;
      nextPatch.drive = preset.drive != null ? preset.drive : 0;
      if (preset.menv) nextPatch.menv = clone(preset.menv);
      nextPatch.n9Input = [];
      nextPatch.n9Mat = Array.isArray(preset.n9_mat) ? clone(preset.n9_mat) : [];
      nextPatch.mod = Array.isArray(preset.mod) ? clone(preset.mod) : [];
      if (Array.isArray(preset.lfo) && preset.lfo.length > 0) {
        const baseLfo = Array.isArray(nextPatch.lfo) ? clone(nextPatch.lfo) : [];
        for (let li = 0; li < preset.lfo.length; li++) {
          const pl = preset.lfo[li];
          if (!pl) continue;
          const prev = baseLfo[li] || { shape: 0, rate: 50, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
          baseLfo[li] = Object.assign({}, prev, {
            shape: pl.shape != null ? clamp(Math.round(pl.shape), 0, 13) : prev.shape,
            rate: pl.rate != null ? clamp(Number(pl.rate), 0, 127) : prev.rate,
            div: pl.div != null ? clamp(Math.round(pl.div), 0, 20) : prev.div,
            delay: pl.delay != null ? clamp(Number(pl.delay), 0, 10000) : prev.delay,
            retrig: pl.retrig != null ? (pl.retrig ? 1 : 0) : prev.retrig,
            uni: pl.uni != null ? (pl.uni ? 1 : 0) : prev.uni,
            depth: pl.depth != null ? clamp(Number(pl.depth), 0, 100) : (prev.depth != null ? prev.depth : 100),
          });
        }
        nextPatch.lfo = baseLfo;
      }
      nextPatch.ops = [];
      const pv = Array.isArray(preset.voices) ? preset.voices : [];
      for (let oi = 0; oi < 4; oi++) {
        const vp = pv[oi];
        if (!vp || !vp.on) {
          nextPatch.ops.push({ type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } });
          continue;
        }
        const isPcm = vp.core === 9;
        const coreA = isPcm ? 0 : clamp(Math.round(vp.core || 0), 0, 11);
        const progA = clamp(Math.round(vp.prog || 0), 0, 182);
        const instObj = await SPL.neural9Instrument(coreA, coreA, progA, progA);
        if (instObj && Array.isArray(instObj.parts)) {
          const ddNew = instObj.parts.find(pt => pt && pt.kind === 'ddsp');
          if (ddNew) {
            ddNew.set = Object.assign({}, ddNew.set || {}, {
              coreA, coreB: coreA,
              cubeIdx: vp.cube != null ? Math.round(vp.cube) : 0,
              pcmA: isPcm ? (vp.pcm != null ? vp.pcm : 0) : -1,
              pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0,
            });
          }
        }
        nextPatch.ops.push({
          type: 'BUILT', inst: instObj,
          level: vp.level != null ? vp.level : 100,
          pan: vp.pan != null ? vp.pan : 0,
          coarse: vp.semi != null ? vp.semi : 0,
          fine: vp.fine != null ? vp.fine : 0,
          fixed: vp.fixed ? 1 : 0,
          hz: vp.hz != null ? vp.hz : 440,
          ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
          pos: 0,
          posY: vp.matter != null ? vp.matter : 50,
          posZ: vp.drive != null ? vp.drive : 64,
          damp: vp.uni != null ? vp.uni : 50,
          snap: vp.strike != null ? vp.strike : 0,
          cons: vp.bright != null ? vp.bright : 58,
          breath: vp.space != null ? vp.space : 40,
          pw: 50, fb: 50,
          env: vp.env ? clone(vp.env) : { a: 4, d: 500, s: 80, r: 300 },
          ...(coreA === 7 ? {
            voiceType: vp.vt != null ? vp.vt : 2,
            style: vp.style != null ? vp.style : 0,
            choir: vp.choir != null ? vp.choir : 4,
            harmony: vp.harmony != null ? vp.harmony : 0,
            effort: vp.effort != null ? vp.effort : 58,
            diction: 72,
            singRing: vp.ring != null ? vp.ring : 30,
            growl: vp.growl != null ? vp.growl : 0,
            legato: 50, vowel: 0, vibRate: 5.5,
          } : {}),
        });
      }
      const tStSp = getTrackSoundState(act.track);
      tStSp.op = 0;
      tStSp.env = 0;
      Doc.dispatch([
        O.set(['tracks', act.track, 'patch'], nextPatch),
        O.set(['tracks', act.track, 'vecOn'], preset.vec_on ? 1 : 0),
        O.set(['tracks', act.track, 'vecX'], preset.vec_x != null ? preset.vec_x : 0),
        O.set(['tracks', act.track, 'vecY'], preset.vec_y != null ? preset.vec_y : 0),
        O.set(['tracks', act.track, 'vecOrbit'], preset.vec_orbit || 0),
      ], { label: 'PRESET ' + nextPatch.name });
      previewNote(act.track, 60, 620);
      return;
    }
    case 'snd_n9_vec_orbit': {
      const trV = s.tracks && s.tracks[act.track];
      if (!trV) return;
      const v = clamp(Math.round(Number(el.value) || 0), 0, 3);
      Doc.dispatch([O.set(['tracks', act.track, 'vecOrbit'], v)], { label: 'VECTOR ORBIT' });
      scheduleRender();
      return;
    }
    case 'open_patchbay': {
      ui.patchbay_open = true;
      ui.cpu_open = false;
      scheduleRender();
      return;
    }
    case 'open_vcheck': {
      ui.vcheck_open = true;
      ui.vcheck_idx = 0;
      ui.vcheck_answers = [];
      ui.vcheck_status = 'Tap PLAY to listen';
      vcheckSavedSong = null;
      scheduleRender();
      return;
    }
    case 'close_vcheck': {
      vcheckClearTimers();
      ui.vcheck_open = false;
      if (vcheckSavedSong && M.call) {
        try { M.call('allOff'); M.call('setSong', vcheckSavedSong); } catch (e) {}
      }
      vcheckSavedSong = null;
      scheduleRender();
      return;
    }
    case 'vcheck_play': {
      vcheckPlayCurrent();
      scheduleRender();
      return;
    }
    case 'vcheck_answer': {
      const val = String(act.answer || 'NO');
      const q = VCHECK_QUEUE[ui.vcheck_idx];
      if (!q) return;
      const entry = {
        kind: 'yn', ts: new Date().toISOString(), id: q.id,
        engineName: q.engineName, question: q.question, lyric: q.lyric, answer: val,
      };
      ui.vcheck_answers = [...(ui.vcheck_answers || []), entry];
      fetch('/api/voice-lab/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry),
      }).catch(() => {});
      ui.vcheck_idx++;
      if (ui.vcheck_idx < VCHECK_QUEUE.length) {
        vcheckPlayCurrent();
      } else {
        vcheckClearTimers();
        if (M.call) try { M.call('allOff'); } catch (e) {}
        ui.vcheck_status = 'Done — saved to /api/voice-lab/feedback';
      }
      scheduleRender();
      return;
    }
    case 'vcheck_copy': {
      const txt = (ui.vcheck_answers || []).map(a => a.id + ': ' + a.answer).join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
      else window.prompt('Voice Check answers:', txt);
      return;
    }
    case 'vcheck_restart': {
      ui.vcheck_idx = 0;
      ui.vcheck_answers = [];
      ui.vcheck_status = 'Tap PLAY to listen';
      scheduleRender();
      return;
    }
    case 'close_patchbay': {
      ui.patchbay_open = false;
      scheduleRender();
      return;
    }
    case 'open_cpu_from_pb': {
      ui.patchbay_open = false;
      ui.cpu_open = true;
      pollCpuAndBudget(performance.now(), true);
      scheduleRender();
      return;
    }
    case 'open_hub': {
      if(act.tab==='genres')await ensureBandReady();
      else energyDraft=null;
      ui.hub_open = true;
      ui.perf_open = false;
      if (act.tab) ui.hub_tab = String(act.tab);
      if (act.filter) ui.hub_filter = String(act.filter);
      else if (ui.hub_tab === 'songs') ui.hub_filter = 'all';
      else if (ui.hub_tab === 'studios') ui.hub_filter = 'studios';
      else if (ui.hub_tab === 'guide') ui.hub_filter = 'tutorials';
      ensureUnifiedLibIndex();
      if (ui.hub_tab === 'samples') probeLocalSamples();
      scheduleRender();
      return;
    }
    case 'close_hub': {
      ui.hub_open = false;
      if(energyDraft)return dispatchAction({do:'energy_open'});
      scheduleRender();
      return;
    }
    case 'hub_set_tab': {
      if(act.tab==='genres')await ensureBandReady();
      if(act.tab!=='genres')energyDraft=null;
      ui.hub_tab = String(act.tab || 'songs');
      ui.hub_doc_title = '';
      ui.hub_doc_text = '';
      if (ui.hub_tab === 'songs') ui.hub_filter = 'all';
      else if (ui.hub_tab === 'studios') ui.hub_filter = 'studios';
      else if (ui.hub_tab === 'guide') ui.hub_filter = 'tutorials';
      else ui.hub_filter = 'all';
      ensureUnifiedLibIndex();
      if (ui.hub_tab === 'samples') probeLocalSamples();
      scheduleRender();
      return;
    }
    case 'hub_set_filter': {
      ui.hub_filter = String(act.tab || 'all');
      scheduleRender();
      return;
    }
    case 'hub_search': {
      ui.hub_query = el ? String(el.value || '') : '';
      scheduleRender();
      return;
    }
    case 'hub_load_song': {
      const fname = String(act.file || '');
      if (!fname) return;
      fetch('songs/' + fname)
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(data => {
          stopPlayback();
          for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
          Doc.load(data, { undoable: true, label: 'LOAD ' + String(act.name || fname).toUpperCase() });
          ui.hub_open = false;
          flushDraftSync();
          scheduleRender();
        })
        .catch(err => console.warn('Could not load song:', fname, err));
      return;
    }
    case 'hub_install_micro': {
      const fname = String(act.file || '');
      const ti = clamp(act.track != null ? Number(act.track) : (ui.active_track || 0), 0, Math.max(0, (s.tracks || []).length - 1));
      if (!fname || !s.tracks[ti]) return;
      fetch('micro/' + fname)
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(prog => {
          const curMicro = Array.isArray(s.micro) ? s.micro.slice() : [];
          let progIdx = curMicro.findIndex(m => m && m.name === prog.name);
          if (progIdx < 0) {
            progIdx = curMicro.length;
            curMicro.push(prog);
          }
          const curIns = Array.isArray(s.tracks[ti].inserts) ? s.tracks[ti].inserts.slice() : [];
          let slot = curIns.findIndex(x => !x || x.type === 'OFF');
          if (slot < 0) slot = Math.min(2, curIns.length);
          const defs = Array.isArray(prog.defaults) ? prog.defaults : [50, 50, 50, 50];
          curIns[slot] = { type: 'USER', on: true, mix: 100, prog: progIdx, p: defs.slice(0, 4) };
          Doc.dispatch([
            O.set(['micro'], curMicro),
            O.set(['tracks', ti, 'inserts'], curIns),
          ], { label: 'ADD FX ' + String(prog.name || act.id) });
          ui.row_views[String(ti)] = 'mix';
          ui.hub_open = false;
          flushDraftSync();
          scheduleRender();
        })
        .catch(err => console.warn('Could not load custom FX:', fname, err));
      return;
    }
    case 'hub_toggle_archive': {
      const next = !(s.machine && s.machine.archive === true);
      Doc.dispatch([O.set(['machine', 'archive'], next)], { label: next ? 'ENABLE ARCHIVE SAMPLES' : 'DISABLE ARCHIVE SAMPLES' });
      scheduleRender();
      return;
    }
    case 'hub_enable_archive_and_sound': {
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
      Doc.dispatch([O.set(['machine', 'archive'], true)], { label: 'ENABLE ARCHIVE SAMPLES' });
      ui.row_views[String(ti)] = 'sound';
      ui.hub_open = false;
      scheduleRender();
      return;
    }
    case 'hub_apply_loss': {
      const id = String(act.id || 'tape');
      const presetMap = {
        tape:     [{ type: 'DRIVE', on: true, mix: 65, p: [38, 46, 30, 72] }, { type: 'FILTER', on: true, mix: 55, p: [62, 18, 20, 40] }],
        film:     [{ type: 'CRUSHER', on: true, mix: 45, p: [72, 48, 28, 52] }, { type: 'FILTER', on: true, mix: 60, p: [54, 24, 10, 28] }],
        disc:     [{ type: 'CRUSHER', on: true, mix: 52, p: [64, 58, 32, 48] }, { type: 'DRIVE', on: true, mix: 40, p: [28, 50, 18, 70] }],
        digital:  [{ type: 'CRUSHER', on: true, mix: 70, p: [38, 32, 22, 65] }],
        machines: [{ type: 'CHOPPER', on: true, mix: 35, p: [45, 35, 18, 20] }, { type: 'DRIVE', on: true, mix: 55, p: [52, 40, 45, 68] }],
        motion:   [{ type: 'AUTOPAN', on: true, mix: 65, p: [32, 58, 25, 40] }, { type: 'FILTER', on: true, mix: 45, p: [66, 34, 48, 52] }],
        room:     [{ type: 'COMPRESSOR', on: true, mix: 70, p: [56, 48, 32, 64] }, { type: 'FILTER', on: true, mix: 40, p: [68, 12, 10, 20] }],
      };
      const chain = presetMap[id] || presetMap.tape;
      if (act.target === 'master') {
        const curFx = Array.isArray(s.fx) ? s.fx.slice() : [];
        curFx[0] = { type: id === 'room' ? 'ROOM' : 'TAPE ECHO', on: true, p: [42, 48, 56, 52] };
        Doc.dispatch([O.set(['fx'], curFx)], { label: 'AGING: ' + id.toUpperCase() + ' (MASTER)' });
      } else {
        const ti = clamp(act.track != null ? Number(act.track) : (ui.active_track || 0), 0, Math.max(0, (s.tracks || []).length - 1));
        if (!s.tracks[ti]) return;
        const curIns = Array.isArray(s.tracks[ti].inserts) ? s.tracks[ti].inserts.slice() : [];
        chain.forEach((fx, i) => { if (i < 3) curIns[i] = fx; });
        Doc.dispatch([O.set(['tracks', ti, 'inserts'], curIns)], { label: 'AGING: ' + id.toUpperCase() });
        ui.row_views[String(ti)] = 'mix';
      }
      ui.hub_open = false;
      flushDraftSync();
      scheduleRender();
      return;
    }
    case 'hub_inspect_file': {
      const path = String(act.path || '');
      if (!path) return;
      ui.hub_doc_title = String(act.title || path);
      ui.hub_doc_text = 'Loading ' + path + '…';
      scheduleRender();
      fetch(path)
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(txt => {
          ui.hub_doc_text = txt;
          scheduleRender();
        })
        .catch(err => {
          ui.hub_doc_text = 'Could not load ' + path + ': ' + err;
          scheduleRender();
        });
      return;
    }
    case 'hub_close_doc': {
      ui.hub_doc_title = '';
      ui.hub_doc_text = '';
      scheduleRender();
      return;
    }
    case 'hub_add_picture_scene': {
      const proj = ensureVideoProject();
      const nm = String(act.name || act.id || 'SCENE');
      const scIdx = proj.scenes.length;
      const bgMap = ['PLASMA', 'TUNNEL', 'SPIRAL', 'SUNSET', 'STARFIELD', 'GRID'];
      const bg = bgMap[scIdx % bgMap.length];
      proj.scenes.push({
        id: 'pic_' + Date.now(),
        name: nm,
        bars: 4,
        bg,
        palette: scIdx % 6,
        trans: 'IRIS',
        transBeats: 2,
        objects: [
          {
            id: 'obj_' + Date.now(),
            name: nm,
            k: 'TEXT',
            layer: 2,
            text: nm,
            size: 38,
            col: '#38d9ff',
            s: { x: 0.5, y: 0.5, sc: 1, rot: 0, a: 1 },
            e: { x: 0.5, y: 0.5, sc: 1.08, rot: 0, a: 1 },
          }
        ],
      });
      ui.viz_open = true;
      ui.vid_sel_scene = proj.scenes.length - 1;
      ui.hub_open = false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'hub_genre_input': {
      const val = el ? String(el.value || '') : '';
      if (act.field === 'name') ui.hub_genre_name = val;
      else if (act.field === 'fam') {ui.hub_genre_fam=val;ui.hub_genre_base='';}
      else if (act.field === 'base') ui.hub_genre_base=val;
      else if (act.field === 'cast') ui.hub_genre_cast=val;
      else if (act.field === 'scale') ui.hub_genre_scale = val;
      if (act.field !== 'name') scheduleRender();
      return;
    }
    case 'hub_genre_control': {
      const bpm=act.field==='bpm';
      ui['hub_genre_'+act.field]=clamp(Math.round(Number(el.value)),bpm?55:0,bpm?200:100);
      if(!act.quiet)scheduleRender();
      return;
    }
    case 'hub_edit_genre': {
      const g=loadCustomGenres()[act.idx];
      if(!g)return;
      editingGenreId=g.id;
      Object.assign(ui,{hub_genre_name:g.name,hub_genre_fam:g.family,hub_genre_bpm:g.bpm,
        hub_genre_scale:g.scale,hub_genre_base:g.base||'',hub_genre_keys:g.keys??45,
        hub_genre_drums:g.drums??65,hub_genre_transitions:g.transitions??50,
        hub_genre_cast:g.cast?'saved':'genre'});
      scheduleRender();
      return;
    }
    case 'hub_save_custom_genre': {
      const name=String(ui.hub_genre_name||'').trim().toUpperCase();
      if(!name){showS88Toast('Name your genre first');return;}
      const list=loadCustomGenres();
      const previous=list.find(g=>g.name===name);
      if(previous && previous.id!==editingGenreId){
        showS88Toast('That genre exists. Choose Edit or use a different name.');return;
      }
      if(!previous && list.length>=40){showS88Toast('Genre Lab is full. Remove a genre to make space.');return;}
      const cast=ui.hub_genre_cast==='current'?window.S88Control.captureCast(s):
        ui.hub_genre_cast==='saved'?(list.find(g=>g.id===editingGenreId)?.cast??energyDraft?.profile?.cast):undefined;
      const profile={id:previous?.id||crypto.randomUUID?.()||String(Date.now()),name,family:ui.hub_genre_fam,
        base:ui.hub_genre_base,scale:ui.hub_genre_scale,bpm:ui.hub_genre_bpm,cast,
        keys:ui.hub_genre_keys,drums:ui.hub_genre_drums,transitions:ui.hub_genre_transitions};
      if(!saveCustomGenres([profile,...list.filter(g=>g.id!==profile.id)].slice(0,40)))return;
      ui.hub_genre_name='';
      ui.hub_genre_cast='genre';
      editingGenreId=null;
      if(act.energy)return dispatchAction({do:'energy_open',profile:profile.id});
      scheduleRender();
      return;
    }
    case 'hub_energy_genre': {
      const profile=loadCustomGenres()[act.idx];
      if(profile)return dispatchAction({do:'energy_open',profile:profile.id});
      return;
    }
    case 'hub_use_custom_genre': {
      const list = loadCustomGenres();
      const cg = list[act.idx];
      if (!cg) return;
      Doc.dispatch([
        O.set(['bpm'], cg.bpm || 124),
        O.set(['scale'], cg.scale || 'MINOR'),
      ], { label: 'GENRE: ' + cg.name });
      ui.hub_open = false;
      scheduleRender();
      return;
    }
    case 'hub_del_custom_genre': {
      const list = loadCustomGenres();
      list.splice(act.idx, 1);
      saveCustomGenres(list);
      scheduleRender();
      return;
    }
    case 'open_perform': {
      ui.perf_open = true;
      ui.hub_open = false;
      if (act.tab) ui.perf_tab = String(act.tab);
      ensureUnifiedLibIndex();
      scheduleRender();
      return;
    }
    case 'close_perform': {
      ui.perf_open = false;
      scheduleRender();
      return;
    }
    case 'perf_set_tab': {
      ui.perf_tab = String(act.tab || 'looper');
      ensureUnifiedLibIndex();
      scheduleRender();
      return;
    }
    case 'perf_loop_cmd': {
      try {
        if (M.start) M.start();
        if (typeof M.loop === 'function') M.loop(act.idx || 0, String(act.cmd || 'play'));
      } catch (e) { console.warn('Looper cmd:', e); }
      scheduleRender();
      return;
    }
    case 'perf_loop_param': {
      try {
        if (typeof M.loop === 'function') {
          M.loop(act.idx || 0, act.field + ':' + Math.round(Number(act.val) || 0));
        }
      } catch (e) {}
      scheduleRender();
      return;
    }
    case 'perf_toggle_mic': {
      const want = !unifiedLibRuntime.micOn;
      unifiedLibRuntime.micOn = want;
      try { if (M.audioInput) M.audioInput(want); } catch (e) {}
      scheduleRender();
      return;
    }
    case 'perf_dj_load': {
      const d = unifiedLibRuntime.dj[act.deck === 'b' ? 'b' : 'a'];
      const val = el ? String(el.value || '__current__') : '__current__';
      d.song = val;
      if (val === '__current__') {
        d.bpm = Math.round(s.bpm || 120);
        d.status = 'READY';
      } else {
        const hit = unifiedLibRuntime.index && (unifiedLibRuntime.index.songs || []).find(x => x.file === val);
        d.bpm = hit ? hit.bpm : 120;
        d.status = 'CUED';
      }
      scheduleRender();
      return;
    }
    case 'perf_dj_play': {
      const dk = act.deck === 'b' ? 'b' : 'a';
      const d = unifiedLibRuntime.dj[dk];
      d.playing = !d.playing;
      d.status = d.playing ? 'PLAYING' : 'PAUSED';
      if (d.playing && d.song === '__current__') {
        try { if (M.start) M.start(); } catch (e) {}
      }
      scheduleRender();
      return;
    }
    case 'perf_dj_cue': {
      const d = unifiedLibRuntime.dj[act.deck === 'b' ? 'b' : 'a'];
      d.playing = false;
      d.status = 'CUED';
      scheduleRender();
      return;
    }
    case 'perf_dj_sync': {
      const dk = act.deck === 'b' ? 'b' : 'a';
      const other = unifiedLibRuntime.dj[dk === 'a' ? 'b' : 'a'];
      const d = unifiedLibRuntime.dj[dk];
      if (other.bpm > 0 && d.bpm > 0) {
        const targetBpm = other.bpm * (1 + (other.pitch || 0) / 100);
        d.pitch = clamp((targetBpm / d.bpm - 1) * 100, -8, 8);
        d.status = 'SYNCED';
      }
      scheduleRender();
      return;
    }
    case 'perf_dj_param': {
      const v = Number(act.val) || 0;
      if (act.deck === 'xf' || act.field === 'xf') unifiedLibRuntime.dj.xf = clamp(v, 0, 100);
      else {
        const d = unifiedLibRuntime.dj[act.deck === 'b' ? 'b' : 'a'];
        d[act.field] = v;
      }
      scheduleRender();
      return;
    }
    case 'perf_zone_add': {
      const z = Array.isArray(s.zones) ? s.zones.slice() : [];
      z.push({ track: clamp(ui.active_track || 0, 0, Math.max(0, s.tracks.length - 1)), ch: 0, lo: 0, hi: 127 });
      Doc.dispatch([O.set(['zones'], z)], { label: 'ADD KEY ZONE' });
      scheduleRender();
      return;
    }
    case 'perf_zone_del': {
      const z = Array.isArray(s.zones) ? s.zones.slice() : [];
      z.splice(act.idx, 1);
      Doc.dispatch([O.set(['zones'], z.length ? z : undefined)], { label: 'REMOVE KEY ZONE' });
      scheduleRender();
      return;
    }
    case 'perf_zone_set': {
      const z = Array.isArray(s.zones) ? s.zones.map(x => Object.assign({}, x)) : [];
      if (!z[act.idx]) return;
      z[act.idx][act.field] = Math.round(Number(el ? el.value : 0) || 0);
      Doc.dispatch([O.set(['zones'], z)], { label: 'EDIT KEY ZONE' });
      scheduleRender();
      return;
    }
    case 'perf_zone_num': {
      const z = Array.isArray(s.zones) ? s.zones.map(x => Object.assign({}, x)) : [];
      if (!z[act.idx]) return;
      z[act.idx][act.field] = clamp(Math.round(Number(act.val) || 0), 0, 127);
      Doc.dispatch([O.set(['zones'], z)], { label: 'EDIT KEY ZONE' });
      scheduleRender();
      return;
    }
    case 'set_song_tuning': {
      const nm = el ? String(el.value || 'EQUAL') : 'EQUAL';
      const hit = BUILT_IN_TUNINGS.find(t => t.name === nm);
      Doc.dispatch([O.set(['tuning'], hit ? hit.t : null)], { label: 'TUNING: ' + nm });
      scheduleRender();
      return;
    }
    case 'ne_toggle_staff': {
      if (!ui.editor) return;
      ui.editor.view = ui.editor.view === 'staff' ? 'roll' : 'staff';
      scheduleRender();
      return;
    }
    case 'ne_export_svg': {
      if (!wbRuntime.lastSvg) return;
      const blob = new Blob([wbRuntime.lastSvg], { type: 'image/svg+xml' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'stellate-score.svg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
    case 'open_workbench': {
      ui.wb_open = false;
      ui.hub_open = false;
      ui.perf_open = false;
      ui.tab = 'repl';
      if (act.tab) ui.wb_tab = String(act.tab);
      ensureUnifiedLibIndex();
      if (ui.wb_tab === 'browser' && !ui.wb_sel_id) {
        const first = getWbItems(ui.wb_cat || 'ui')[0];
        if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
      }
      scheduleRender();
      return;
    }
    case 'toggle_quick_repl': {
      ui.quick_repl = !ui.quick_repl;
      scheduleRender();
      if (ui.quick_repl) setTimeout(() => document.getElementById('quick-repl-inp')?.focus(), 30);
      return;
    }
    case 'quick_repl_focus': {
      updateReplAssist(true);
      return;
    }
    case 'quick_repl_input': {
      ui.quick_repl_inp = el ? String(el.value || '') : '';
      replAssistState.quick.idx = -1;
      replAssistState.quick.dismissed = false;
      replAssistState.quick.baseInput = ui.quick_repl_inp;
      updateReplAssist(true, { raw: ui.quick_repl_inp });
      return;
    }
    case 'quick_repl_keydown': {
      if (!ev) return;
      if (ev.key === 'Enter') { ev.preventDefault(); runReplLine(el ? el.value : ui.quick_repl_inp, true); }
      else if (ev.key === 'Tab') { ev.preventDefault(); handleReplTab(el, true, !!ev.shiftKey); }
      else if (ev.key === 'Escape') {
        ev.preventDefault();
        const stq = replAssistState.quick;
        if (!stq.dismissed && (stq.open || (el && el.value.trim()))) {
          if (stq.idx >= 0 && el) {
            ui.quick_repl_inp = stq.baseInput || '';
            el.value = ui.quick_repl_inp;
          }
          stq.idx = -1;
          updateReplAssist(true, { open: false, raw: ui.quick_repl_inp });
        } else {
          ui.quick_repl = false;
          scheduleRender();
        }
      } else if (ev.key === 'ArrowUp' && ensureReplEngine()) {
        ev.preventDefault();
        ui.quick_repl_inp = ensureReplEngine().histUp();
        if (el) el.value = ui.quick_repl_inp;
        updateReplAssist(true, { raw: ui.quick_repl_inp });
      } else if (ev.key === 'ArrowDown' && ensureReplEngine()) {
        ev.preventDefault();
        ui.quick_repl_inp = ensureReplEngine().histDown();
        if (el) el.value = ui.quick_repl_inp;
        updateReplAssist(true, { raw: ui.quick_repl_inp });
      }
      return;
    }
    case 'quick_repl_run': {
      runReplLine(ui.quick_repl_inp, true);
      return;
    }
    case 'score_select_track': {
      ui.active_track = clamp(Number(act.track || 0), 0, Math.max(0, (song()?.tracks?.length || 1) - 1));
      ui.score_pat = null;
      ui.score_abc_draft = '';
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'score_select_pat': {
      ui.score_pat = Number(el ? el.value : act.pat || 0);
      ui.score_abc_draft = '';
      scheduleRender();
      return;
    }
    case 'score_set_mode': {
      ui.score_mode = String(act.mode || 'split');
      scheduleRender();
      return;
    }
    case 'score_set_clef': {
      ui.score_clef = String(el ? el.value : act.clef || 'auto');
      scheduleRender();
      return;
    }
    case 'score_toggle_full': {
      ui.score_full = !ui.score_full;
      ui.score_abc_draft = '';
      scheduleRender();
      return;
    }
    case 'score_toggle_abc': {
      ui.score_abc_open = !ui.score_abc_open;
      if (ui.score_abc_open) ui.score_abc_draft = wbRuntime.lastAbc || '';
      scheduleRender();
      return;
    }
    case 'score_abc_input': {
      ui.score_abc_draft = el ? String(el.value || '') : '';
      return;
    }
    case 'score_refresh_abc': {
      ui.score_abc_draft = wbRuntime.lastAbc || '';
      scheduleRender();
      return;
    }
    case 'score_copy_abc': {
      if (wbRuntime.lastAbc && navigator.clipboard) {
        navigator.clipboard.writeText(wbRuntime.lastAbc).catch(() => {});
        showS88Toast('Copied ABC 2.2 notation.');
      }
      return;
    }
    case 'score_apply_abc': {
      if (!window.S88Abc || !ui.score_abc_draft) return;
      const parsed = window.S88Abc.abcToPattern(ui.score_abc_draft);
      if (!parsed || !parsed.notes || !parsed.notes.length) {
        showS88Toast('No parseable notes in ABC.');
        return;
      }
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (song()?.tracks?.length || 1) - 1));
      const { idx: pidx } = getScoreActivePat(song(), ti);
      if (pidx >= 0) {
        Doc.dispatch([
          O.set(['tracks', ti, 'patterns', pidx, 'notes'], parsed.notes),
          O.set(['tracks', ti, 'patterns', pidx, 'len'], Math.max(16, parsed.len || 16)),
        ], { label: 'APPLY ABC' });
        showS88Toast('Applied ' + parsed.notes.length + ' notes from ABC.');
        scheduleRender();
      }
      return;
    }
    case 'score_set_dur': {
      ui.score_dur = clamp(Number(act.dur || 4), 1, 16);
      scheduleRender();
      return;
    }
    case 'score_clear_pat': {
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (song()?.tracks?.length || 1) - 1));
      const { idx: pidx } = getScoreActivePat(song(), ti);
      if (pidx >= 0) {
        Doc.dispatch([O.set(['tracks', ti, 'patterns', pidx, 'notes'], [])], { label: 'CLEAR SCORE PATTERN' });
        scheduleRender();
      }
      return;
    }
    case 'score_open_full_editor': {
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (song()?.tracks?.length || 1) - 1));
      const { idx: pidx } = getScoreActivePat(song(), ti);
      ui.editor = { sec: ui.selected_sec || 0, track: ti, pat: pidx, draft_len: 16, view: 'draw', just_opened: true };
      scheduleRender();
      return;
    }
    case 'learn_select': {
      stopPlayback();
      ui.learn_kind = String(act.kind || 'room');
      ui.learn_id = String(act.id || '');
      ui.learn_name = String(act.name || act.id || '');
      ui.tab = 'learn';
      scheduleRender();
      return;
    }
    case 'learn_leave': {
      const fr = document.getElementById('learn-room-frame');
      try { if (fr?.contentWindow?.S88State?.U?.room?.id) fr.contentWindow.S88C.exec('room.leave'); } catch (e) {}
      ui.learn_id = '';
      ui.learn_kind = '';
      ui.learn_name = '';
      scheduleRender();
      return;
    }
    case 'local_sample_cd': {
      ui.local_sample_cd = act.cd !== undefined ? String(act.cd || '') : (el ? String(el.value || '') : '');
      searchLocalSamples();
      return;
    }
    case 'local_sample_q_input': {
      ui.local_sample_q = el ? String(el.value || '') : '';
      return;
    }
    case 'local_sample_q_key': {
      if (ev && ev.key === 'Enter') { ev.preventDefault(); searchLocalSamples(); }
      return;
    }
    case 'local_sample_search': {
      searchLocalSamples();
      return;
    }
    case 'local_sample_audition': {
      if (act.path) auditionLocalSample(act.path);
      return;
    }
    case 'local_sample_load': {
      if (act.path) loadLocalSampleToTrack(act.path, act.name);
      return;
    }
    case 'close_workbench': {
      ui.wb_open = false;
      if (wbRuntime.solarTimer) { clearInterval(wbRuntime.solarTimer); wbRuntime.solarTimer = null; ui.wb_solar_on = false; }
      scheduleRender();
      return;
    }
    case 'wb_set_tab': {
      ui.wb_tab = String(act.tab || 'repl');
      ensureUnifiedLibIndex();
      if (ui.wb_tab === 'browser' && !ui.wb_sel_id) {
        const first = getWbItems(ui.wb_cat || 'ui')[0];
        if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
      }
      scheduleRender();
      return;
    }
    case 'wb_repl_focus': {
      updateReplAssist(false);
      return;
    }
    case 'wb_repl_input': {
      ui.wb_repl_inp = el ? String(el.value || '') : '';
      replAssistState.wb.idx = -1;
      replAssistState.wb.dismissed = false;
      replAssistState.wb.baseInput = ui.wb_repl_inp;
      updateReplAssist(false, { raw: ui.wb_repl_inp });
      return;
    }
    case 'wb_repl_keydown': {
      if (!ev) return;
      const eng = ensureReplEngine();
      if (ev.key === 'Enter') { ev.preventDefault(); runReplLine(el ? el.value : ui.wb_repl_inp, false); }
      else if (ev.key === 'Tab') { ev.preventDefault(); handleReplTab(el, false, !!ev.shiftKey); }
      else if (ev.key === 'Escape') {
        const stw = replAssistState.wb;
        if (!stw.dismissed && (stw.open || (el && el.value.trim()))) {
          ev.preventDefault();
          if (stw.idx >= 0 && el) {
            ui.wb_repl_inp = stw.baseInput || '';
            el.value = ui.wb_repl_inp;
          }
          stw.idx = -1;
          updateReplAssist(false, { open: false, raw: ui.wb_repl_inp });
        }
      } else if (ev.key === 'ArrowUp' && eng) {
        ev.preventDefault();
        ui.wb_repl_inp = eng.histUp();
        if (el) el.value = ui.wb_repl_inp;
        updateReplAssist(false, { raw: ui.wb_repl_inp });
      } else if (ev.key === 'ArrowDown' && eng) {
        ev.preventDefault();
        ui.wb_repl_inp = eng.histDown();
        if (el) el.value = ui.wb_repl_inp;
        updateReplAssist(false, { raw: ui.wb_repl_inp });
      }
      return;
    }
    case 'wb_repl_run': {
      runReplLine(ui.wb_repl_inp);
      return;
    }
    case 'wb_repl_quick': {
      runReplLine(act.cmd || 'help');
      return;
    }
    case 'wb_repl_clear': {
      wbRuntime.replLog = [];
      scheduleRender();
      return;
    }
    case 'wb_set_cat': {
      ui.wb_cat = String(act.cat || 'ui');
      ui.wb_sel_id = '';
      ui.wb_proto = '-- all --';
      ui.wb_method = '';
      ui.wb_query = '';
      wbRuntime.xref = null;
      wbRuntime.msg = ''; wbRuntime.err = '';
      const first = getWbItems(ui.wb_cat)[0];
      if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
      else { wbRuntime.code = ''; wbRuntime.editBuf = ''; wbRuntime.parsed = { protocols: [], methods: [] }; scheduleRender(); }
      return;
    }
    case 'wb_search': {
      ui.wb_query = el ? String(el.value || '') : '';
      scheduleRender();
      return;
    }
    case 'wb_select_item': {
      const id = String(act.id || '');
      const kind = String(act.kind || ui.wb_cat || 'ui');
      const path = String(act.path || '');
      ui.wb_sel_id = id;
      ui.wb_sel_name = String(act.name || id);
      wbRuntime.xref = act.keepXref ? wbRuntime.xref : null;
      wbRuntime.msg = ''; wbRuntime.err = '';
      const opts = { methodId: act.methodId || '', line: act.line || 0, viewMode: act.viewMode || '' };
      if (kind === 'commands') {
        const specs = getWbCmdSpecs().filter(s => String(s.cat || 'SESSION') === id);
        const doc = specs.map(s => '# ' + s.cmd + '\n#   ' + s.syntax + '\n#   ' + s.desc + '\n' + (s.example || s.cmd)).join('\n\n');
        wbApplyLoadedSource(doc, 'commands', id, opts);
        return;
      }
      if ((kind === 'ui' || kind === 'music') && window.S88SplBridge && window.S88SplBridge.getLibSource) {
        const live = window.S88SplBridge.getLibSource(id);
        if (typeof live === 'string' && live.length) {
          wbApplyLoadedSource(live, kind, id, opts);
          return;
        }
      }
      wbRuntime.editBuf = 'Loading ' + path + '…';
      wbRuntime.parsed = { protocols: [], methods: [] };
      scheduleRender();
      fetch(path)
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(txt => {
          if (ui.wb_sel_id !== id) return;
          wbApplyLoadedSource(txt, kind, id, opts);
        })
        .catch(e => { wbRuntime.err = String(e.message || e); scheduleRender(); });
      return;
    }
    case 'wb_set_proto': {
      ui.wb_proto = String(act.proto || '-- all --');
      const all = wbRuntime.parsed.methods || [];
      const matching = all.filter(m => ui.wb_proto === '-- all --' || m.protocol === ui.wb_proto);
      if (!matching.some(m => m.id === ui.wb_method)) {
        const next = matching.find(m => m.id !== '__header__') || matching[0];
        ui.wb_method = next ? next.id : '';
      }
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      scheduleRender();
      return;
    }
    case 'wb_select_method': {
      const mid = String(act.id || '');
      if (wbRuntime.dirty && ui.wb_view_mode === 'method') {
        const prevM = wbGetActiveMethod();
        if (prevM && prevM.kind !== 'cmd') {
          wbRuntime.code = wbSpliceMethod(wbRuntime.code, prevM, wbRuntime.editBuf);
          wbRuntime.parsed = wbParseModule(wbRuntime.code, ui.wb_cat || 'ui', ui.wb_sel_id);
        }
      }
      ui.wb_method = mid;
      if (!mid) ui.wb_view_mode = 'full';
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      wbRuntime.err = '';
      scheduleRender();
      if (ui.wb_view_mode === 'full' && mid) {
        const m = wbGetActiveMethod();
        if (m) wbScrollEditorToLine(m.line);
      }
      return;
    }
    case 'wb_set_view_mode': {
      const nextMode = act.mode === 'full' ? 'full' : 'method';
      if (nextMode === ui.wb_view_mode) return;
      if (wbRuntime.dirty && ui.wb_view_mode === 'method') {
        const m = wbGetActiveMethod();
        if (m && m.kind !== 'cmd') {
          wbRuntime.code = wbSpliceMethod(wbRuntime.code, m, wbRuntime.editBuf);
          wbRuntime.parsed = wbParseModule(wbRuntime.code, ui.wb_cat || 'ui', ui.wb_sel_id);
        }
      } else if (wbRuntime.dirty && ui.wb_view_mode === 'full') {
        wbRuntime.code = wbRuntime.editBuf;
        wbRuntime.parsed = wbParseModule(wbRuntime.code, ui.wb_cat || 'ui', ui.wb_sel_id);
      }
      ui.wb_view_mode = nextMode;
      if (nextMode === 'method' && !ui.wb_method) {
        const firstReal = (wbRuntime.parsed.methods || []).find(m => m.id !== '__header__') || wbRuntime.parsed.methods[0];
        if (firstReal) ui.wb_method = firstReal.id;
      }
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      scheduleRender();
      if (nextMode === 'full') {
        const m = wbGetActiveMethod();
        if (m) wbScrollEditorToLine(m.line);
      }
      return;
    }
    case 'wb_code_input': {
      wbRuntime.editBuf = el ? String(el.value || '') : '';
      wbRuntime.dirty = true;
      wbSyncDirtyBadge();
      return;
    }
    case 'wb_code_keydown': {
      if (!ev) return;
      if ((ev.metaKey || ev.ctrlKey) && String(ev.key || '').toLowerCase() === 's') {
        ev.preventDefault();
        dispatchAction({ do: 'wb_accept' }, null, null);
        return;
      }
      if (ev.key === 'Tab' && el) {
        ev.preventDefault();
        const s = el.selectionStart | 0;
        const e = el.selectionEnd | 0;
        const v = el.value || '';
        el.value = v.slice(0, s) + '  ' + v.slice(e);
        el.selectionStart = el.selectionEnd = s + 2;
        wbRuntime.editBuf = el.value;
        wbRuntime.dirty = true;
        wbSyncDirtyBadge();
        return;
      }
      if (ev.key === 'Escape' && wbRuntime.xref) {
        ev.preventDefault();
        wbRuntime.xref = null;
        scheduleRender();
      }
      return;
    }
    case 'wb_accept':
    case 'wb_reload_lib': {
      const cat = ui.wb_cat || 'ui';
      const libName = ui.wb_sel_id;
      if (!libName) return;
      if (cat === 'commands') {
        wbRuntime.msg = 'Commands are read-only — click Run in REPL';
        scheduleRender();
        return;
      }
      let nextFull = wbRuntime.code;
      const activeM = wbGetActiveMethod();
      if (ui.wb_view_mode === 'method' && activeM && activeM.kind !== 'cmd') {
        nextFull = wbSpliceMethod(wbRuntime.code, activeM, wbRuntime.editBuf);
      } else {
        nextFull = wbRuntime.editBuf;
      }
      if ((cat === 'ui' || cat === 'music') && window.S88SplBridge && window.S88SplBridge.reloadLibrary) {
        wbRuntime.msg = 'Accepting…'; wbRuntime.err = '';
        const prevMethodName = activeM ? activeM.name : '';
        window.S88SplBridge.reloadLibrary(libName, nextFull)
          .then(res => {
            if (res && res.ok) {
              wbRuntime.code = nextFull;
              wbRuntime.parsed = wbParseModule(wbRuntime.code, cat, libName);
              wbRuntime.symbols = wbExtractSymbols(wbRuntime.code);
              if (prevMethodName && ui.wb_view_mode === 'method') {
                const reM = wbRuntime.parsed.methods.find(m => m.name === prevMethodName);
                if (reM) ui.wb_method = reM.id;
              }
              wbRuntime.editBuf = wbComputeEditBuf();
              wbRuntime.modifiedLibs.add(libName);
              wbRuntime.dirty = false;
              wbRuntime.msg = 'Accepted & live-reloaded ' + libName;
              wbRuntime.err = '';
            } else {
              wbRuntime.err = (res && res.error) || 'Reload failed';
              wbRuntime.msg = '';
            }
            scheduleRender();
          })
          .catch(e => { wbRuntime.err = String(e.message || e); wbRuntime.msg = ''; scheduleRender(); });
        return;
      }
      // Non-live SPL file: syntax-check if SPL
      if ((cat === 'spllib' || cat === 'patches' || cat === 'studios' || cat === 'racks' || cat === 'pictures') && window.S88Spl && window.S88Spl.parse) {
        const pr = window.S88Spl.parse(nextFull);
        if (pr && !pr.ok) {
          wbRuntime.err = 'Line ' + (pr.line || '?') + ': ' + (pr.error || 'Parse error');
          wbRuntime.msg = '';
          scheduleRender();
          return;
        }
      }
      const prevMethodName = activeM ? activeM.name : '';
      wbRuntime.code = nextFull;
      wbRuntime.parsed = wbParseModule(wbRuntime.code, cat, libName);
      if (prevMethodName && ui.wb_view_mode === 'method') {
        const reM = wbRuntime.parsed.methods.find(m => m.name === prevMethodName);
        if (reM) ui.wb_method = reM.id;
      }
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      wbRuntime.err = '';
      wbRuntime.msg = 'Accepted in buffer (syntax OK)';
      scheduleRender();
      return;
    }
    case 'wb_revert': {
      const cat = ui.wb_cat || 'ui';
      const libName = ui.wb_sel_id;
      if (!libName) return;
      if (wbRuntime.dirty) {
        wbRuntime.editBuf = wbComputeEditBuf();
        wbRuntime.dirty = false;
        wbRuntime.err = '';
        wbRuntime.msg = 'Reverted unsaved edits';
        scheduleRender();
        return;
      }
      if (wbRuntime.modifiedLibs.has(libName) && (cat === 'ui' || cat === 'music') && window.S88SplBridge && window.S88SplBridge.restoreLibrary) {
        wbRuntime.msg = 'Restoring from disk…'; wbRuntime.err = '';
        window.S88SplBridge.restoreLibrary(libName)
          .then(res => {
            if (res && res.ok) {
              wbRuntime.modifiedLibs.delete(libName);
              wbApplyLoadedSource(res.text || '', cat, libName, { msg: 'Restored ' + libName + ' from disk' });
            } else {
              wbRuntime.err = (res && res.error) || 'Restore failed';
              wbRuntime.msg = '';
              scheduleRender();
            }
          })
          .catch(e => { wbRuntime.err = String(e.message || e); wbRuntime.msg = ''; scheduleRender(); });
        return;
      }
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      wbRuntime.msg = 'Already clean';
      wbRuntime.err = '';
      scheduleRender();
      return;
    }
    case 'wb_xref': {
      const kind = act.kind === 'implementors' ? 'implementors' : 'senders';
      const sym = wbGetSymbolForXref();
      if (!sym) {
        wbRuntime.err = 'Select a method or place cursor on a symbol first';
        wbRuntime.msg = '';
        scheduleRender();
        return;
      }
      wbRuntime.xref = wbFindXref(kind, sym);
      wbRuntime.err = '';
      wbRuntime.msg = wbRuntime.xref.hits.length + ' ' + kind + ' of ' + sym;
      scheduleRender();
      return;
    }
    case 'wb_xref_close': {
      wbRuntime.xref = null;
      scheduleRender();
      return;
    }
    case 'wb_xref_jump': {
      const cat = String(act.cat || 'ui');
      const lib = String(act.lib || '');
      if (!lib) return;
      ui.wb_cat = cat;
      const items = getWbItems(cat);
      const hitItem = items.find(x => x.id === lib);
      dispatchAction({
        do: 'wb_select_item',
        id: lib,
        name: hitItem ? hitItem.name : (lib + '.spl'),
        path: hitItem ? hitItem.path : ('spl/libraries/' + lib + '.spl'),
        kind: cat,
        methodId: act.methodId || '',
        line: act.line || 0,
        keepXref: true,
      }, null, null);
      return;
    }
    case 'wb_send_to_repl': {
      const m = wbGetActiveMethod();
      ui.wb_tab = 'repl';
      if (m && m.kind === 'cmd' && m.example) ui.wb_repl_inp = m.example;
      else if (m && m.kind === 'def') ui.wb_repl_inp = 'say ' + m.name + '(' + (m.args || '') + ')';
      else ui.wb_repl_inp = 'say "' + (ui.wb_sel_name || '') + '"';
      pendingFocusId = 'wb-repl-inp';
      scheduleRender();
      return;
    }
    case 'wb_copy_code': {
      try { navigator.clipboard.writeText(wbRuntime.editBuf || wbRuntime.code || ''); wbRuntime.msg = 'Copied'; } catch (e) { wbRuntime.err = 'Copy blocked'; }
      scheduleRender();
      return;
    }
    case 'wb_macro_toggle': {
      wbRuntime.macroRec = !wbRuntime.macroRec;
      scheduleRender();
      return;
    }
    case 'wb_macro_clear': {
      wbRuntime.macroSteps = [];
      scheduleRender();
      return;
    }
    case 'wb_macro_run': {
      ui.wb_tab = 'repl';
      runReplLine(wbBuildMacroScript());
      return;
    }
    case 'wb_paint_tool': {
      ui.wb_paint_tool = String(act.tool || 'draw');
      scheduleRender();
      return;
    }
    case 'wb_paint_col': {
      ui.wb_paint_col = String(act.col || '#38d9ff');
      scheduleRender();
      return;
    }
    case 'wb_paint_clear': {
      const fill = act.fill ? (ui.wb_paint_col || '#38d9ff') : '';
      wbRuntime.paintGrid = wbRuntime.paintGrid.map(() => fill);
      scheduleRender();
      return;
    }
    case 'wb_paint_to_video': {
      const cvs = document.getElementById('wb-paint-cvs');
      if (!cvs) return;
      const dataUrl = cvs.toDataURL('image/png');
      const proj = ensureVideoProject();
      const si = clamp(ui.vid_sel_scene || 0, 0, Math.max(0, proj.scenes.length - 1));
      if (proj.scenes[si]) {
        proj.scenes[si].objects.push({
          id: 'paint_' + Date.now(), name: 'PAINT FRAME', k: 'PHOTO', layer: 2, src: dataUrl,
          s: { x: 0.5, y: 0.5, sc: 0.8, rot: ui.wb_dve_rz || 0, a: 1 },
          e: { x: 0.5, y: 0.5, sc: 0.9, rot: (ui.wb_dve_rz || 0) + (ui.wb_dve_ry || 0) * 0.2, a: 1 },
        });
      }
      ui.viz_open = true;
      ui.wb_open = false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'wb_dve_set': {
      const k = 'wb_dve_' + act.axis;
      ui[k] = Math.round(Number(act.val) || 0);
      scheduleRender();
      return;
    }
    case 'wb_dve_reset': {
      ui.wb_dve_rx = 0; ui.wb_dve_ry = 0; ui.wb_dve_rz = 0;
      scheduleRender();
      return;
    }
    case 'wb_drv_speed': {
      wbRuntime.driver.speed = clamp(Math.round(Number(act.val) || 50), 15, 100);
      scheduleRender();
      return;
    }
    case 'wb_drv_arp': {
      wbRuntime.driver.arp[act.idx] = clamp(Math.round(Number(act.val) || 0), -12, 24);
      scheduleRender();
      return;
    }
    case 'wb_drv_test': {
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
      const ms = Math.max(20, Math.round(1000 / (wbRuntime.driver.speed || 50)) * 4);
      wbRuntime.driver.arp.forEach((st, i) => setTimeout(() => previewNote(ti, 60 + st, ms), i * ms));
      return;
    }
    case 'wb_load_rack': {
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
      if (!s.tracks[ti]) return;
      const cutMap = { east: 62, west: 78, acid: 42, dnb: 55 };
      const resMap = { east: 28, west: 40, acid: 76, dnb: 48 };
      Doc.dispatch([
        O.set(['tracks', ti, 'patch', 'filter', 'cutoff'], cutMap[act.id] || 60),
        O.set(['tracks', ti, 'patch', 'filter', 'res'], resMap[act.id] || 30),
      ], { label: 'LOAD RACK ' + String(act.id || '').toUpperCase() });
      ui.row_views[String(ti)] = 'sound';
      ui.wb_open = false;
      scheduleRender();
      return;
    }
    case 'wb_band_chord': {
      const key = s.key || 0;
      const root = 60 + ((key + (act.semi || 0)) % 12);
      const ivs = act.q === 'MIN' ? [0, 3, 7] : (act.q === 'DIM' ? [0, 3, 6] : [0, 4, 7]);
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
      ivs.forEach(iv => previewNote(ti, root + iv, 460));
      return;
    }
    case 'wb_karaoke_reset': {
      wbRuntime.karaokeScore = 0;
      scheduleRender();
      return;
    }
    case 'wb_solar_toggle': {
      ui.wb_solar_on = !ui.wb_solar_on;
      if (ui.wb_solar_on) {
        let tick = 0;
        const scale = [0, 3, 7, 10, 12, 15];
        wbRuntime.solarTimer = setInterval(() => {
          wbRuntime.solarAngle += 0.14;
          const sc = document.getElementById('wb-solar-cvs');
          if (sc) drawSolarFrame(sc);
          tick++;
          const ti = clamp(ui.active_track || 0, 0, Math.max(0, (song().tracks || []).length - 1));
          if (tick % 8 === 0) previewNote(ti, 60 + scale[0], 140);
          if (tick % 12 === 0) previewNote(ti, 60 + scale[2], 140);
          if (tick % 16 === 0) previewNote(ti, 60 + scale[4], 140);
        }, 55);
      } else if (wbRuntime.solarTimer) {
        clearInterval(wbRuntime.solarTimer);
        wbRuntime.solarTimer = null;
      }
      scheduleRender();
      return;
    }
    case 'snd_n9_bus_fx': {
      const trF = s.tracks && s.tracks[act.track];
      const tStF = getTrackSoundState(act.track);
      const isDrF = !!(trF && trF.mode === 3);
      const padF = isDrF ? clamp(tStF.pad || 0, 0, 7) : 0;
      const opF = isDrF ? 0 : clamp(tStF.op || 0, 0, 3);
      const patchF = activePatchFor(trF, padF);
      const curOp = patchF && Array.isArray(patchF.ops) ? patchF.ops[opF] : null;
      if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
      const nextInst = clone(curOp.inst);
      const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddP) return;
      const curB = (ddP.set && ddP.set.busFx >= 0.5) ? 1 : 0;
      const nxtB = curB ? 0 : 1;
      ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { busFx: nxtB });
      setPatchField(act.track, padF, ['ops', opF, 'inst'], nextInst, nxtB ? 'SHARED BUS FX' : 'PER-VOICE FX');
      return;
    }
    case 'snd_n9_cube': {
      const trW = s.tracks && s.tracks[act.track];
      if (!trW) return;
      const isDrW = trW.mode === 3;
      const tStW = getTrackSoundState(act.track);
      const padW = isDrW ? clamp(act.pad != null ? act.pad : (tStW.pad || 0), 0, 7) : 0;
      const opW = isDrW ? 0 : clamp(act.op != null ? act.op : (tStW.op || 0), 0, 3);
      const nextCube = clamp(Math.round(Number(el.value) || 0), 0, 255);
      const pW = clone(activePatchFor(trW, padW) || {});
      if (!Array.isArray(pW.ops) || !pW.ops[opW]) return;
      const oW = pW.ops[opW];
      if (!oW.inst || !Array.isArray(oW.inst.parts)) return;
      const ddW = oW.inst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddW) return;
      ddW.set = Object.assign({}, ddW.set || {}, { coreA: 11, coreB: 11, cubeIdx: nextCube });
      const basePath = isDrW ? ['tracks', act.track, 'kit', padW] : ['tracks', act.track, 'patch'];
      Doc.dispatch([O.set(basePath, pW)], { label: 'SELECT WAVECUBE' });
      previewNote(act.track, isDrW ? padW : 60, 420);
      return;
    }
    case 'snd_n9_pcm': {
      const trP = s.tracks && s.tracks[act.track];
      const tStP = getTrackSoundState(act.track);
      const isDrP = !!(trP && trP.mode === 3);
      const padP = isDrP ? clamp(tStP.pad || 0, 0, 7) : 0;
      const opP = isDrP ? 0 : clamp(act.op != null ? Number(act.op) : (tStP.op || 0), 0, 3);
      const key = act.slot === 'B' ? 'pcmB' : 'pcmA';
      const val = Math.round(Number(el.value));
      const applyIdx = si => {
        const pNow = activePatchFor(song().tracks[act.track], padP);
        const curOp = pNow && Array.isArray(pNow.ops) ? pNow.ops[opP] : null;
        if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
        const nextInst = clone(curOp.inst);
        const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
        if (!ddP) return;
        ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { [key]: si });
        setPatchField(act.track, padP, ['ops', opP, 'inst'], nextInst, si >= 0 ? ('PCM #' + si) : 'SYNTH');
        previewNote(act.track, isDrP ? padP : 60, 480);
      };
      if (val === -999 && typeof M.importSample === 'function') {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'audio/*,.wav,.aiff,.mp3,.ogg,.flac';
        inp.onchange = async () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          try {
            const ab = await f.arrayBuffer();
            const si = await M.importSample(ab, f.name.replace(/\.[^.]+$/, '').slice(0, 14));
            if (typeof si === 'number' && si >= 0) applyIdx(si);
          } catch (e) { console.error('PCM import failed:', e); }
        };
        inp.click();
        return;
      }
      applyIdx(val);
      return;
    }
    case 'mix_track_out': {
      const v = clamp(Math.round(Number(el.value) || 0), 0, 4);
      const ops = [O.set(['tracks', act.track, 'out'], v)];
      // Auto-create needed Submix Chips up to v so routing immediately works
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      if (v > curG.length && M.GROUP_DEFAULTS) {
        while (curG.length < v && curG.length < 4) curG.push(M.GROUP_DEFAULTS(curG.length));
        ops.push(O.set(['groups'], curG));
      }
      Doc.dispatch(ops, { label: v > 0 ? ('ROUTE TO SUB ' + v) : 'ROUTE TO MASTER' });
      scheduleRender();
      return;
    }
    case 'sub_add_studio_buses': {
      const mkBus = (name, insType, insP, insMix, sndA) => ({
        name,
        level: 85,
        pan: 0,
        out: 0,
        sends: [sndA, 0, 0],
        sendPre: [0, 0, 0],
        mute: 0,
        solo: 0,
        fbLoop: 0,
        inserts: insType ? [{ type: insType, p: insP, steps: 0xFFFF, mix: insMix, mode: 0, on: 1 }] : [],
      });
      const buses = [
        mkBus('DRUMS', 'COMPRESSOR', [52, 62, 42, 58], 38, 12),
        mkBus('BASS',  'DRIVE',      [30, 54, 40, 62], 22, 4),
        mkBus('MUSIC', 'ENSEMBLE',   [36, 48, 50, 50], 18, 22),
      ];
      const ops = [O.set(['groups'], buses)];
      (s.tracks || []).forEach((tr, ti) => {
        if (!tr) return;
        const nm = String(tr.name || '').toUpperCase();
        const dst = tr.mode === 3 ? 1 : (/BASS|SUB|UPRIGHT|303|ACID/.test(nm) && ti === 1 ? 2 : 3);
        ops.push(O.set(['tracks', ti, 'out'], dst));
      });
      Doc.dispatch(ops, { label: 'ADD STUDIO BUSES' });
      showS88Toast('Created DRUMS, BASS & MUSIC buses and routed tracks');
      scheduleRender();
      return;
    }
    case 'sub_add': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      if (curG.length >= 4) return;
      const g = M.GROUP_DEFAULTS ? M.GROUP_DEFAULTS(curG.length) : { name: 'SUB ' + (curG.length + 1), level: 80, pan: 0, out: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], mute: 0, solo: 0, inserts: [] };
      curG.push(g);
      Doc.dispatch([O.set(['groups'], curG)], { label: 'ADD ' + g.name });
      scheduleRender();
      return;
    }
    case 'sub_remove': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (idx < 0 || idx >= curG.length) return;
      curG.splice(idx, 1);
      const ops = [O.set(['groups'], curG)];
      (s.tracks || []).forEach((tr, ti) => {
        if (tr.out === idx + 1) ops.push(O.set(['tracks', ti, 'out'], 0));
        else if (tr.out > idx + 1) ops.push(O.set(['tracks', ti, 'out'], tr.out - 1));
      });
      Doc.dispatch(ops, { label: 'REMOVE SUB ' + (idx + 1) });
      scheduleRender();
      return;
    }
    case 'sub_toggle': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      curG[idx][act.field] = curG[idx][act.field] ? 0 : 1;
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' ' + act.field.toUpperCase() });
      scheduleRender();
      return;
    }
    case 'sub_out': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      const v = clamp(Math.round(Number(el.value) || 0), 0, 4);
      curG[idx].out = (v === 0 || v > idx + 1) ? v : 0;
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' CASCADE' });
      scheduleRender();
      return;
    }
    case 'sub_field': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      curG[idx][act.field] = Number(el.value);
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' ' + act.field.toUpperCase(), merge: 'sub:' + idx + ':' + act.field });
      return;
    }
    case 'sub_send': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      if (!Array.isArray(curG[idx].sends)) curG[idx].sends = [0, 0, 0];
      curG[idx].sends[act.sidx | 0] = clamp(Number(el.value) || 0, 0, 100);
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' SEND', merge: 'sub:' + idx + ':s' + act.sidx });
      return;
    }
    case 'sub_ins_type': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      const tp = String(el.value || 'OFF');
      if (tp === 'OFF') curG[idx].inserts = [];
      else {
        const cur0 = (Array.isArray(curG[idx].inserts) && curG[idx].inserts[0]) || { type: tp, on: 1, mix: 100, mode: 0, p: [50, 50, 50, 50] };
        cur0.type = tp; cur0.on = 1;
        curG[idx].inserts = [cur0];
      }
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' DSP-88 ' + tp });
      scheduleRender();
      return;
    }
    case 'sub_ins_mix': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx] || !Array.isArray(curG[idx].inserts) || !curG[idx].inserts[0]) return;
      curG[idx].inserts[0].mix = clamp(Math.round(Number(el.value) || 0), 0, 100);
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FX MIX', merge: 'sub:' + idx + ':mix' });
      return;
    }
    case 'sub_fb_loop': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      const v = clamp(Math.round(Number(el.value) || 0), 0, 100);
      curG[idx].fbLoop = v;
      if (act.quiet) dispatchQuiet([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FB LIM', merge: 'sub:' + idx + ':fb' });
      else Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FB LIM', merge: 'sub:' + idx + ':fb' });
      return;
    }
    case 'snd_uml_morph': {
      const trM = s.tracks && s.tracks[act.track];
      const tStM = getTrackSoundState(act.track);
      const isDrM = !!(trM && trM.mode === 3);
      const padM = isDrM ? clamp(tStM.pad || 0, 0, 7) : 0;
      const opM = isDrM ? 0 : clamp(tStM.op || 0, 0, 3);
      const v = clamp(Math.round(Number(el.value)), 0, 127);
      setPatchField(act.track, padM, ['ops', opM, 'pos'], v, 'UNIVERSAL MORPH', 'uml:morph:' + act.track + ':' + padM + ':' + opM, !!act.quiet);
      return;
    }
    case 'snd_apply_preset': {
      if (el.value === '') return;
      const tr = s.tracks[act.track];
      const list = tr && tr.mode === 3 ? presetCache.kits : presetCache.patches;
      if (!list) return;
      const tSt = getTrackSoundState(act.track);
      const filtered = tSt.cat === 'ALL' ? list : list.filter(x => (x.cat || 'OTHER') === tSt.cat);
      const chosen = filtered[Number(el.value)];
      if (chosen) applyPresetToTrack(act.track, chosen);
      return;
    }
    case 'snd_drum_pad_to_sample': {
      const tr = s.tracks[act.track];
      if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) return;
      const pi = clamp(act.pad | 0, 0, 7);
      const kp = clone(tr.kit[pi] || { name: 'PAD ' + (pi + 1), note: 60, algo: 11, filter: 0, ops: [] });
      const u = String(kp.name || '').toUpperCase();
      const pick =
        /KICK|BD/.test(u) ? 'ROOM KICK' :
        /SNARE|SD/.test(u) ? 'ROOM SNARE' :
        /OPEN/.test(u) ? 'ROOM OPEN HAT' :
        /HAT|HH/.test(u) ? 'ROOM HAT' :
        /CLAP|CP/.test(u) ? 'ROOM CLAP' :
        /RIM|RS|STICK/.test(u) ? 'ROOM RIM' :
        /TOM/.test(u) ? 'ROOM TOM MID' :
        /CRASH|CYM|RIDE/.test(u) ? 'ROOM RIDE' :
        /COWBELL|CB/.test(u) ? 'ROOM COWBELL' :
        /CONGA/.test(u) ? 'CONGA' :
        /BONGO/.test(u) ? 'BONGO' :
        /SHAKER/.test(u) ? 'SHAKER' : 'ROOM KICK';
      const oldOp = kp.ops && kp.ops[0] ? kp.ops[0] : {};
      kp.ops = [{
        type: 'SAMPLE', sample: pick, level: oldOp.level != null ? clamp(Math.round(oldOp.level), 10, 100) : 100,
        pan: oldOp.pan || 0, coarse: 0, fine: 0, start: 0, end: 100, slice: -1, rev: 0,
        ratio: 3, keytrack: 0, vel: 80, env: { a: 0, d: 350, s: 0, r: 80 }
      }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }];
      kp.algo = 11;
      Doc.dispatch([O.set(['tracks', act.track, 'kit', pi], kp)], { label: 'PAD TO SAMPLE' });
      previewNote(act.track, pi, 320);
      showToast('Pad ' + (pi + 1) + ' → ' + pick);
      return;
    }
    case 'snd_drum_pad_to_n9': {
      const tr = s.tracks[act.track];
      if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) return;
      const pi = clamp(act.pad | 0, 0, 7);
      const kp = clone(tr.kit[pi] || { name: 'PAD ' + (pi + 1), note: 60, algo: 11, filter: 0, ops: [] });
      const def = matchDrumDefByName(kp.name, pi, SPL.meta.n9DrumKit || []);
      if (!def) return;
      const instObj = await SPL.neural9Instrument(def.ca, def.cb, def.pa, def.pb);
      if (!instObj) return;
      const oldOp = kp.ops && kp.ops[0] ? kp.ops[0] : {};
      kp.ops = [{
        type: 'BUILT', inst: instObj,
        level: oldOp.level != null ? clamp(Math.round(oldOp.level), 10, 100) : 100,
        ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: oldOp.pan || 0, vel: 50,
        pw: 50, fb: 50, env: { a: 1, d: 280, s: 0, r: 120 },
        pos: 0, posY: def.matter != null ? def.matter : 64, posZ: def.drive != null ? def.drive : 64,
        damp: def.uni != null ? def.uni : 50, snap: def.strike != null ? def.strike : 72,
        cons: 50, breath: def.space != null ? def.space : 14,
      }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }];
      kp.algo = 11;
      Doc.dispatch([O.set(['tracks', act.track, 'kit', pi], kp)], { label: 'PAD TO NEURAL9' });
      previewNote(act.track, pi, 320);
      showToast('Pad ' + (pi + 1) + ' → Neural9 ' + (def.name || 'DRUM'));
      return;
    }
    case 'snd_lfo_field': {
      const tr = s.tracks[act.track];
      const patch = activePatchFor(tr, act.pad || 0);
      if (!patch) return;
      const val = act.num ? Number(el.value) : el.value;
      if (act.quiet && el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
        el.nextElementSibling.textContent = String(val) + (act.unit || '');
      }
      const lfos = Array.isArray(patch.lfo) ? clone(patch.lfo) : [];
      while (lfos.length <= act.idx) {
        lfos.push({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0 });
      }
      lfos[act.idx][act.field] = val;
      setPatchField(act.track, act.pad || 0, ['lfo'], lfos, 'LFO ' + (act.idx + 1), act.merge || null, !!act.quiet);
      return;
    }


    // Redesigned Mix Tab actions
    case 'mix_select_track': {
      ui.mix_tab.track = clamp(act.track, 0, Math.max(0, s.tracks.length - 1));
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'mix_set_right_tab': {
      ui.mix_tab.right_tab = act.tab === 'master' ? 'master' : 'fx';
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'mix_track_level': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      document.querySelectorAll('.row-track[data-track="' + act.track + '"] .isl[aria-label="LEVEL"]').forEach(node => {
        node.setAttribute('aria-valuenow', String(v));
        const f = node.querySelector('.isl-fill');
        if (f) f.style.width = v + '%';
        const bf = node.querySelector('.isl-bar-fill');
        if (bf) bf.style.width = v + '%';
      });
      const ops = [O.set(['tracks', act.track, 'level'], v)];
      if (act.quiet) dispatchQuiet(ops, { label: 'TRACK LEVEL', merge: 'mix:lvl:' + act.track });
      else Doc.dispatch(ops, { label: 'TRACK LEVEL', merge: 'mix:lvl:' + act.track });
      return;
    }
    case 'mix_track_pan': {
      const v = clamp(Math.round(Number(el.value)), -100, 100);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('mix-pan-val')) {
        el.nextElementSibling.textContent = v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(v) : 'R' + v);
      }
      const ops = [O.set(['tracks', act.track, 'pan'], v)];
      if (act.quiet) dispatchQuiet(ops, { label: 'TRACK PAN', merge: 'mix:pan:' + act.track });
      else Doc.dispatch(ops, { label: 'TRACK PAN', merge: 'mix:pan:' + act.track });
      return;
    }
    case 'mix_track_width': {
      const v = clamp(Math.round(Number(el.value)), 0, 200);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
        el.nextElementSibling.textContent = v + '%';
      }
      const ops = [O.set(['tracks', act.track, 'width'], v)];
      if (act.quiet) dispatchQuiet(ops, { label: 'STEREO WIDTH', merge: 'mix:wid:' + act.track });
      else Doc.dispatch(ops, { label: 'STEREO WIDTH', merge: 'mix:wid:' + act.track });
      return;
    }
    case 'mix_track_send': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('mix-send-val')) {
        el.nextElementSibling.textContent = String(v);
      }
      const tr = s.tracks[act.track];
      if (!tr) return;
      const sends = Array.isArray(tr.sends) ? tr.sends.slice(0, 3) : [0, 0, 0];
      while (sends.length < 3) sends.push(0);
      sends[act.send] = v;
      const ops = [O.set(['tracks', act.track, 'sends'], sends)];
      if (act.quiet) dispatchQuiet(ops, { label: 'TRACK SEND', merge: 'mix:snd:' + act.track + ':' + act.send });
      else Doc.dispatch(ops, { label: 'TRACK SEND', merge: 'mix:snd:' + act.track + ':' + act.send });
      return;
    }
    case 'mix_toggle_phase': {
      const tr = s.tracks[act.track];
      if (tr) Doc.dispatch([O.set(['tracks', act.track, 'phase'], tr.phase ? 0 : 1)], { label: 'TRACK PHASE' });
      return;
    }
    case 'mix_eq_toggle':
    case 'mix_toggle_eq': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      const nextEq = Object.assign({ cut: 0 }, defEq, tr.eq || {});
      nextEq.on = nextEq.on === 0 || nextEq.on === false ? 1 : 0;
      Doc.dispatch([O.set(['tracks', act.track, 'eq'], nextEq)], { label: 'TRACK EQ' });
      return;
    }
    case 'mix_eq_flat':
    case 'mix_reset_eq': {
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      Doc.dispatch([O.set(['tracks', act.track, 'eq'], Object.assign({ on: 1, cut: 0 }, defEq))], { label: 'FLAT TRACK EQ' });
      return;
    }
    case 'mix_expand_row': {
      const k = String(act.track);
      if (!ui.compact_rows) ui.compact_rows = {};
      ui.compact_rows[k] = false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'mix_eq_field': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const v = clamp(Math.round(Number(el.value)), 0, 127);
      if (act.quiet && el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
        if (act.eq_db) {
          const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
          el.nextElementSibling.textContent = (db > 0 ? '+' : '') + db + 'dB';
        } else {
          el.nextElementSibling.textContent = String(v);
        }
      }
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
      const nextEq = Object.assign({ cut: 0 }, defEq, tr.eq || {});
      nextEq[act.field] = v;
      const ops = [O.set(['tracks', act.track, 'eq'], nextEq)];
      if (act.quiet) dispatchQuiet(ops, { label: 'TRACK EQ', merge: 'mix:eq:' + act.track + ':' + act.field });
      else Doc.dispatch(ops, { label: 'TRACK EQ', merge: 'mix:eq:' + act.track + ':' + act.field });
      return;
    }
    case 'mix_ins_add': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const list = Array.isArray(tr.inserts) ? clone(tr.inserts) : [];
      if (list.length >= 3) return;
      const nextIns = M.insert ? M.insert({ type: 'COMPRESSOR' }) : { type: 'COMPRESSOR', p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100, mode: 0, on: 1 };
      list.push(nextIns);
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'ADD INSERT' });
      return;
    }
    case 'mix_ins_remove': {
      const tr = s.tracks[act.track];
      if (!tr || !Array.isArray(tr.inserts)) return;
      const list = clone(tr.inserts);
      list.splice(act.slot, 1);
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'REMOVE INSERT' });
      return;
    }
    case 'mix_ins_toggle': {
      const tr = s.tracks[act.track];
      if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
      const list = clone(tr.inserts);
      list[act.slot].on = list[act.slot].on === 0 || list[act.slot].on === false ? 1 : 0;
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'TOGGLE INSERT' });
      return;
    }
    case 'mix_ins_type': {
      const tr = s.tracks[act.track];
      if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
      const list = clone(tr.inserts);
      list[act.slot] = M.insert ? M.insert({ type: el.value }) : { type: el.value, p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100, mode: 0, on: 1 };
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'INSERT TYPE' });
      return;
    }
    case 'mix_ins_mix': {
      const tr = s.tracks[act.track];
      if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = v + '%';
      const list = clone(tr.inserts);
      list[act.slot].mix = v;
      const ops = [O.set(['tracks', act.track, 'inserts'], list)];
      if (act.quiet) dispatchQuiet(ops, { label: 'INSERT MIX', merge: 'mix:imix:' + act.track + ':' + act.slot });
      else Doc.dispatch(ops, { label: 'INSERT MIX', merge: 'mix:imix:' + act.track + ':' + act.slot });
      return;
    }
    case 'mix_ins_param': {
      const tr = s.tracks[act.track];
      if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
      const v = Math.round(Number(el.value));
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = String(v);
      const list = clone(tr.inserts);
      if (!Array.isArray(list[act.slot].p)) list[act.slot].p = [50, 50, 50, 50];
      list[act.slot].p[act.idx] = v;
      const ops = [O.set(['tracks', act.track, 'inserts'], list)];
      if (act.quiet) dispatchQuiet(ops, { label: 'INSERT PARAM', merge: 'mix:ip:' + act.track + ':' + act.slot + ':' + act.idx });
      else Doc.dispatch(ops, { label: 'INSERT PARAM', merge: 'mix:ip:' + act.track + ':' + act.slot + ':' + act.idx });
      return;
    }
    case 'mix_ins_mode': {
      const tr = s.tracks[act.track];
      if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
      const list = clone(tr.inserts);
      list[act.slot].mode = Math.max(0, Math.round(Number(el.value) || 0));
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'INSERT MODE' });
      return;
    }
    case 'mix_fx_type': {
      const nextType = String(el.value || 'OFF');
      const syncKind = M.FX_SYNC && M.FX_SYNC[nextType];
      const ops = [O.set(['fx', act.idx, 'type'], nextType)];
      if (syncKind === 'ECHO') {
        ops.push(O.set(['fx', act.idx, 'sync'], 1));
        ops.push(O.set(['fx', act.idx, 'div'], 3)); // 1/8 DOT default
      } else if (syncKind === 'RATE') {
        ops.push(O.set(['fx', act.idx, 'sync'], 1));
        ops.push(O.set(['fx', act.idx, 'div'], 2)); // 1 BAR default
      } else {
        ops.push(O.set(['fx', act.idx, 'sync'], 0));
      }
      Doc.dispatch(ops, { label: 'SEND FX TYPE' });
      return;
    }
    case 'mix_fx_toggle_sync': {
      const curFx = (s.fx && s.fx[act.idx]) || {};
      const nextSync = curFx.sync ? 0 : 1;
      const ops = [O.set(['fx', act.idx, 'sync'], nextSync)];
      if (nextSync && curFx.div == null) ops.push(O.set(['fx', act.idx, 'div'], 3));
      Doc.dispatch(ops, { label: nextSync ? 'SEND FX SYNC ON' : 'SEND FX FREE' });
      return;
    }
    case 'mix_fx_div': {
      const v = Math.max(0, Math.round(Number(el.value) || 0));
      Doc.dispatch([
        O.set(['fx', act.idx, 'sync'], 1),
        O.set(['fx', act.idx, 'div'], v),
      ], { label: 'SEND FX SYNC DIV' });
      return;
    }
    case 'mix_fx_field': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = v + (act.unit || '');
      const ops = [O.set(['fx', act.idx, act.field], v)];
      if (act.quiet) dispatchQuiet(ops, { label: 'SEND FX', merge: 'mix:fxf:' + act.idx + ':' + act.field });
      else Doc.dispatch(ops, { label: 'SEND FX', merge: 'mix:fxf:' + act.idx + ':' + act.field });
      return;
    }
    case 'mix_fx_param': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = String(v);
      const cur = (s.fx && s.fx[act.idx] && Array.isArray(s.fx[act.idx].p)) ? s.fx[act.idx].p.slice(0, 4) : [50, 50, 50, 50];
      while (cur.length < 4) cur.push(50);
      cur[act.param] = v;
      const ops = [O.set(['fx', act.idx, 'p'], cur)];
      if (act.quiet) dispatchQuiet(ops, { label: 'SEND FX PARAM', merge: 'mix:fxp:' + act.idx + ':' + act.param });
      else Doc.dispatch(ops, { label: 'SEND FX PARAM', merge: 'mix:fxp:' + act.idx + ':' + act.param });
      return;
    }
    case 'mix_toggle_bus': {
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur[act.field] = cur[act.field] ? 0 : 1;
      Doc.dispatch([O.set(['mix'], cur)], { label: 'MASTER BUS' });
      return;
    }
    case 'mix_bus_field': {
      const v = Number(el.value);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = String(v) + (act.unit || '');
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur[act.field] = v;
      const ops = [O.set(['mix'], cur)];
      if (act.quiet) dispatchQuiet(ops, { label: 'MASTER BUS', merge: 'mix:bus:' + act.field });
      else Doc.dispatch(ops, { label: 'MASTER BUS', merge: 'mix:bus:' + act.field });
      return;
    }
    case 'mix_master_eq_field': {
      const v = clamp(Math.round(Number(el.value)), 0, 127);
      if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
        const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
        el.nextElementSibling.textContent = (db > 0 ? '+' : '') + db + 'dB';
      }
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {};
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur.eq = Object.assign({ cut: 0 }, defEq, cur.eq || {});
      cur.eq[act.field] = v;
      const ops = [O.set(['mix'], cur)];
      if (act.quiet) dispatchQuiet(ops, { label: 'MASTER EQ', merge: 'mix:meq:' + act.field });
      else Doc.dispatch(ops, { label: 'MASTER EQ', merge: 'mix:meq:' + act.field });
      return;
    }
    case 'mix_master_eq_toggle': {
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur.eq = Object.assign({ cut: 0 }, defEq, cur.eq || {});
      cur.eq.on = cur.eq.on === 0 || cur.eq.on === false ? 1 : 0;
      Doc.dispatch([O.set(['mix'], cur)], { label: 'MASTER EQ' });
      return;
    }
    case 'mix_master_eq_flat':
    case 'mix_reset_master_eq': {
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur.eq = Object.assign({ on: 1, cut: 0 }, defEq);
      Doc.dispatch([O.set(['mix'], cur)], { label: 'FLAT MASTER EQ' });
      return;
    }
    case 'mix_smart_eq':
    case 'mix_smart_mix': {
      if (!M.call) { showToast('Engine not ready'); return; }
      const isEqOnly = act.do === 'mix_smart_eq';
      const opts = isEqOnly ? { levels: 0, inserts: 0, eq: 1 } : { levels: 1, inserts: 0, eq: 1 };
      try {
        const res = await M.call('smartMix', opts);
        const rawOps = (res && Array.isArray(res.ops)) ? res.ops : [];
        if (!rawOps.length) {
          showToast(isEqOnly ? 'EQ already balanced' : 'Mix already balanced');
          return;
        }
        const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
        const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
        const eqByTrack = new Map();
        const mixPatch = {};
        let mixTouched = false;
        const docOps = [];
        for (const op of rawOps) {
          if (!op || op.op !== 'set' || !Array.isArray(op.path)) continue;
          const p = op.path;
          if (p[0] === 'tracks' && typeof p[1] === 'number' && p[2] === 'eq') {
            const ti = p[1];
            const tr = s.tracks[ti];
            if (!tr) continue;
            if (!eqByTrack.has(ti)) eqByTrack.set(ti, Object.assign({ on: 1, cut: 0 }, defEq, tr.eq || {}));
            if (p.length === 3 && op.value && typeof op.value === 'object') {
              Object.assign(eqByTrack.get(ti), op.value);
            } else if (p.length === 4) {
              eqByTrack.get(ti)[p[3]] = op.value;
            }
          } else if (p[0] === 'mix') {
            mixTouched = true;
            if (p.length === 1 && op.value && typeof op.value === 'object') {
              Object.assign(mixPatch, op.value);
            } else if (p.length === 2) {
              mixPatch[p[1]] = op.value;
            }
          } else {
            docOps.push(O.set(p, op.value));
          }
        }
        const eqTracks = eqByTrack.size;
        for (const [ti, eqObj] of eqByTrack.entries()) {
          docOps.push(O.set(['tracks', ti, 'eq'], eqObj));
        }
        if (mixTouched) {
          docOps.push(O.set(['mix'], Object.assign({}, defMix, s.mix || {}, mixPatch)));
        }
        if (docOps.length) {
          Doc.dispatch(docOps, { label: isEqOnly ? 'AUTO EQ' : 'AUTO MIX' });
        }
        const lvlCount = rawOps.filter(o => o && o.path && o.path[0] === 'tracks' && o.path[2] === 'level').length;
        showToast(isEqOnly
          ? `Auto EQ: equalized ${eqTracks} track${eqTracks === 1 ? '' : 's'}`
          : `Auto Mix: balanced ${lvlCount} level${lvlCount === 1 ? '' : 's'} & EQ on ${eqTracks} track${eqTracks === 1 ? '' : 's'} (-14 LUFS)`);
      } catch (err) {
        console.error('smartMix error:', err);
        showToast('Auto EQ failed');
      }
      return;
    }

    // Circle of Fifths
    case 'open_cof': {
      const sc = E.sceneOf(s, act.sec);
      let progIdx = (s.progs || []).findIndex(p => p && sc && p.id === sc.prog);
      if (progIdx < 0) progIdx = 0;
      const pr = s.progs[progIdx];
      ui.cell_pop = null; ui.editor = null; ui.sound_editor = null;
      ui.selected_sec = act.sec;
      const sel = act.chord >= 0 && pr && act.chord < pr.chords.length ? act.chord : (pr && pr.chords.length ? pr.chords.length - 1 : -1);
      ui.chord_pop = { sec: act.sec, prog_idx: progIdx, sel };
      scheduleRender();
      return;
    }
    case 'close_cof': {
      stopChordLoop(false);
      ui.chord_pop = null;
      ui.home_drag = null;
      if (ui.guide && ui.guide.suspended) await resumeGuideFromSubEditor();
      else if (ui.pro && ui.pro.suspended) await resumeProFromCof();
      else scheduleRender();
      return;
    }
    case 'cof_assign_prog': {
      const pIdx = Number(el.value);
      const sc = E.sceneOf(s, act.sec);
      const pr = s.progs[pIdx];
      if (!sc || !pr) return;
      const scIdx = s.scenes.findIndex(x => x.id === sc.id);
      if (scIdx >= 0 && Doc.dispatch([O.set(['scenes', scIdx, 'prog'], pr.id)], { label: 'SCENE PROGRESSION' })) {
        if (ui.chord_pop) { ui.chord_pop.prog_idx = pIdx; ui.chord_pop.sel = pr.chords.length ? 0 : -1; }
      }
      return;
    }
    case 'cof_fork_prog': {
      const sc = E.sceneOf(s, act.sec);
      if (!sc || s.progs.length >= 64) return;
      const srcIdx = Math.max(0, s.progs.findIndex(p => p.id === sc.prog));
      const src = s.progs[srcIdx];
      const used = new Set(s.progs.map(p => p.id));
      let n = s.progs.length + 1;
      while (used.has('p' + n)) n++;
      const newProg = { id: 'p' + n, name: (sc.name || ('SCENE ' + (act.sec + 1))).slice(0, 24), chords: clone(src.chords || []) };
      const scIdx = s.scenes.findIndex(x => x.id === sc.id);
      const ops = [O.insert(['progs'], s.progs.length, newProg), O.set(['scenes', scIdx, 'prog'], newProg.id)];
      if (Doc.dispatch(ops, { label: 'UNIQUE CHORDS FOR SCENE' }) && ui.chord_pop) {
        ui.chord_pop.prog_idx = song().progs.length - 1;
      }
      return;
    }
    case 'cof_load_preset': {
      if (el.value === '') return;
      const ent = H.LIBRARY && H.LIBRARY[Number(el.value)];
      if (ent) setProgChords(act.prog_idx, H.fromText(ent.text, ent.bars || 1, s), 'LOAD PROGRESSION');
      return;
    }
    case 'cof_toggle_loop': toggleChordLoop(act.prog_idx); return;
    case 'cof_add_wedge': {
      const pr = s.progs[act.prog_idx];
      if (!pr) return;
      const a = H.latticeOf(act.pc - (s.key || 0));
      const ch = H.chordAt({ at: [a[0], a[1], act.z], beats: 4 }, s);
      const sel = ui.chord_pop ? ui.chord_pop.sel : -1;
      addChordAfter(act.prog_idx, sel >= 0 && sel < pr.chords.length ? sel : pr.chords.length - 1, ch);
      return;
    }
    case 'cof_all_op': {
      const pr = s.progs[act.prog_idx];
      if (!pr || !pr.chords.length) return;
      const map = {
        semi_dn: () => pr.chords.map(c => H.transpose(c, s, -1, true)),
        semi_up: () => pr.chords.map(c => H.transpose(c, s, 1, true)),
        fifth_dn: () => pr.chords.map(c => H.transpose(c, s, -7, true)),
        fifth_up: () => pr.chords.map(c => H.transpose(c, s, 7, true)),
        rel: () => pr.chords.map(c => H.flip(c, s, 'R')),
        par: () => pr.chords.map(c => H.flip(c, s, 'P')),
        rev: () => H.reverse(pr.chords),
        rot: () => H.rotate(pr.chords, 1),
        dbl: () => H.retime(pr.chords, 0.5),
        half: () => H.retime(pr.chords, 2),
      };
      if (map[act.op]) setProgChords(act.prog_idx, map[act.op](), 'CHORD OP');
      return;
    }
    case 'cof_one_op': {
      const pr = s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (!ch) return;
      const delta = { semi_dn: -1, semi_up: 1, fifth_dn: -7, fifth_up: 7 }[act.op];
      if (delta != null) updateChordAt(act.prog_idx, act.idx, H.transpose(ch, s, delta));
      return;
    }
    case 'cof_walk': {
      const pr = s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (ch) addChordAfter(act.prog_idx, act.idx, H.walk(ch, s, act.move));
      return;
    }
    case 'cof_add_suggestion': {
      const pr = s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      const sg = ch && H.suggest && H.suggest(ch, s)[act.sug];
      if (sg) addChordAfter(act.prog_idx, act.idx, sg);
      return;
    }
    case 'cof_select_chord': {
      if (ui.chord_pop) ui.chord_pop.sel = act.idx;
      const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
      if (ch) previewChord(ch);
      scheduleRender();
      return;
    }
    case 'cof_set_q': updateChordAt(act.prog_idx, act.idx, { q: el.value }); return;
    case 'cof_set_inv': updateChordAt(act.prog_idx, act.idx, { inv: Number(el.value) }); return;
    case 'cof_beats_delta': {
      const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
      if (ch) updateChordAt(act.prog_idx, act.idx, { beats: clamp((ch.beats || 4) + act.delta * (ev && ev.shiftKey ? 2 : 1), 1, 64) }, 'CHORD LENGTH', null, false);
      return;
    }
    case 'cof_wheel_beats': {
      const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
      if (!ch) return;
      const nextB = clamp(Math.round((ch.beats || 4) + (ev.deltaY < 0 ? 2 : -2)), 1, 64);
      if (nextB !== ch.beats) updateChordAt(act.prog_idx, act.idx, { beats: nextB }, 'CHORD LENGTH', null, false);
      return;
    }
    case 'cof_dup_chord': {
      const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
      if (ch) addChordAfter(act.prog_idx, act.idx, clone(ch));
      return;
    }
    case 'cof_remove_chord': removeChordAt(act.prog_idx, act.idx); return;
    case 'cof_add_default': {
      const pr = s.progs[act.prog_idx];
      if (!pr) return;
      const sel = ui.chord_pop ? ui.chord_pop.sel : -1;
      const prev = sel >= 0 ? pr.chords[sel] : pr.chords[pr.chords.length - 1];
      const nextCh = prev ? (H.suggest(prev, s)[0] || { deg: 'I', q: H.diatonic('I', s), inv: 0, beats: 4 })
        : { deg: 'I', q: H.diatonic('I', s), inv: 0, beats: 4 };
      addChordAfter(act.prog_idx, sel >= 0 ? sel : pr.chords.length - 1, nextCh);
      return;
    }
    case 'cof_clear': setProgChords(act.prog_idx, [], 'CLEAR CHORDS'); return;

    // Step-by-Step Composer
    case 'open_guide': await openGuide(); return;
    case 'guide_close': closeGuide(!!act.keep); return;
    case 'guide_resume': await resumeGuideFromSubEditor(); return;
    case 'guide_toggle_play': {
      if (isPlaying()) { stopPlayback(); scheduleRender(); }
      else if (ui.guide && guideRuntime) {
        const cand = guideRuntime.cands[ui.guide.sel];
        const stepDef = SPL.meta.steps[ui.guide.step];
        playFromBar(stepDef && stepDef.id === 'finish' ? 0 : ((cand && cand.startBar) || 0));
        scheduleRender();
      }
      return;
    }
    case 'guide_jump_step': {
      if (!ui.guide || !guideRuntime) return;
      if (guideRuntime.cands[ui.guide.sel]) guideRuntime.workingSong = clone(M.song);
      ui.guide.step = act.step; ui.guide.roll = 0;
      await buildGuideCandidates();
      return;
    }
    case 'guide_search': {
      if (!ui.guide) return;
      ui.guide.search = el.value;
      const selEl = document.querySelector('.cmp-genre-select');
      if (selEl && M.band) {
        const opts = buildGenrePickerOptions(M.band.genres(), el.value);
        const mapped = opts.map(g => ({ v: g.name, label: g.label, cat: g.cat, sub: g.sub }));
        if (selEl._s88PickerSpec) selEl._s88PickerSpec.opts = mapped;
        const lblEl = selEl.querySelector('.pick-btn-lbl');
        if (lblEl) {
          const q = String(el.value || '').trim();
          lblEl.textContent = q
            ? (mapped.length ? `${mapped.length} match${mapped.length === 1 ? '' : 'es'} (${mapped[0].label}${mapped.length > 1 ? '…' : ''})` : 'No matching genres')
            : ui.guide.genre;
        }
      }
      return;
    }
    case 'guide_seed':
    case 'guide_new_seed': {
      const g = ui.guide;
      if (!g) return;
      const v = act.do === 'guide_seed' ? clamp(Math.round(Number(el.value)), 1, 9000)
        : 1 + ((g.seed + Math.floor(Math.random()*8999)) % 9000);
      g.seed = guideSeed(g.genre, v);
      g.roll = g.max_step = 0;
      await buildGuideCandidates();
      return;
    }
    case 'guide_set_genre': {
      if (!ui.guide || !el.value) return;
      ui.guide.genre = el.value; ui.guide.roll = 0; ui.guide.max_step = 0;
      await buildGuideCandidates();
      return;
    }
    case 'guide_pick_genre': {
      if (!ui.guide) return;
      ui.guide.genre = act.genre; ui.guide.roll = 0; ui.guide.max_step = 0;
      await buildGuideCandidates();
      return;
    }
    case 'guide_random_genre': {
      if (!ui.guide || !M.band) return;
      const allG = M.band.genres();
      const pick = allG[Math.floor(Math.random() * allG.length)];
      if (pick) { ui.guide.genre = pick.name; ui.guide.search = ''; ui.guide.roll = 0; ui.guide.max_step = 0; await buildGuideCandidates(); }
      return;
    }
    case 'guide_open_cof': {
      if (!ui.guide || !guideRuntime) return;
      const cand = guideRuntime.cands[ui.guide.sel];
      const secIdx = cand && cand.secIdx != null ? cand.secIdx : await SPL.featuredSectionIndex(M.song.sections, M.song.scenes);
      ui.guide.suspended = true;
      dispatchAction({ do: 'open_cof', sec: secIdx, chord: 0 }, ev, el);
      return;
    }
    case 'guide_open_ne': {
      if (!ui.guide || !guideRuntime) return;
      const cand = guideRuntime.cands[ui.guide.sel];
      const stepId = SPL.meta.steps[ui.guide.step].id;
      const roleMap = { drums: 0, bass: 1, keys: 2, lead: 3 };
      let tIdx = cand && cand.focusTrack != null && cand.focusTrack >= 0
        ? cand.focusTrack : await SPL.roleTrackIndex(M.song.tracks, M.song.band && M.song.band.members, roleMap[stepId] ?? 3);
      if (tIdx < 0) tIdx = 0;
      const secIdx = cand && cand.secIdx != null ? cand.secIdx : await SPL.featuredSectionIndex(M.song.sections, M.song.scenes);
      ui.guide.suspended = true;
      openCellEditor(secIdx, tIdx);
      return;
    }
    case 'guide_select_cand': selectGuideCandidate(act.idx, true); return;
    case 'guide_back': { if (!ui.guide) return; ui.guide.step -= 1; ui.guide.roll = 0; await buildGuideCandidates(); return; }
    case 'guide_more': { if (!ui.guide) return; ui.guide.roll += 1; await buildGuideCandidates(); return; }
    case 'guide_next': {
      if (!ui.guide || !guideRuntime) return;
      guideRuntime.workingSong = clone(M.song);
      ui.guide.step += 1;
      ui.guide.max_step = Math.max(ui.guide.max_step, ui.guide.step);
      ui.guide.roll = 0;
      await buildGuideCandidates();
      return;
    }
    case 'guide_finish_transforms': {
      const cand = guideRuntime && ui.guide && guideRuntime.cands[ui.guide.sel];
      const fSec = cand ? (cand.secIdx || 0) : 0;
      const leadIdx = Math.max(0, await SPL.roleTrackIndex(M.song.tracks, M.song.band && M.song.band.members, 3));
      closeGuide(true);
      await openTransforms(fSec, leadIdx);
      return;
    }
    case 'switch_to_pro_composer': {
      const gName = ui.guide ? ui.guide.genre : undefined;
      closeGuide(false);
      await openPro(gName);
      return;
    }
    case 'switch_to_quick_guide': {
      const gName = ui.pro ? ui.pro.genre : undefined;
      closePro(false);
      await openGuide(gName);
      return;
    }

    // Pro Note-by-Note Motif Composer
    case 'open_pro': await openPro(); return;
    case 'pro_close': closePro(!!act.keep); return;
    case 'pro_resume': await resumeProFromCof(); return;
    case 'pro_toggle_play': {
      if (isPlaying()) { stopPlayback(); scheduleRender(); }
      else { playFromBar(0); scheduleRender(); }
      return;
    }
    case 'pro_jump_step': {
      if (!ui.pro) return;
      ui.pro.step = act.step;
      ui.pro.max_step = Math.max(ui.pro.max_step, act.step);
      await syncProLiveSong();
      return;
    }
    case 'pro_back': {
      if (!ui.pro || ui.pro.step <= 0) return;
      ui.pro.step -= 1;
      await syncProLiveSong();
      return;
    }
    case 'pro_next': {
      if (!ui.pro) return;
      const maxS = Math.max(0, (SPL.meta.proSteps || []).length - 1);
      ui.pro.step = Math.min(maxS, ui.pro.step + 1);
      ui.pro.max_step = Math.max(ui.pro.max_step, ui.pro.step);
      await syncProLiveSong();
      return;
    }
    case 'pro_search': {
      if (!ui.pro) return;
      ui.pro.search = el.value;
      const selEl = document.querySelector('.cmp-genre-select');
      if (selEl && M.band) {
        const opts = buildGenrePickerOptions(M.band.genres(), el.value);
        const mapped = opts.map(g => ({ v: g.name, label: g.label, cat: g.cat, sub: g.sub }));
        if (selEl._s88PickerSpec) selEl._s88PickerSpec.opts = mapped;
        const lblEl = selEl.querySelector('.pick-btn-lbl');
        if (lblEl) {
          const q = String(el.value || '').trim();
          lblEl.textContent = q
            ? (mapped.length ? `${mapped.length} match${mapped.length === 1 ? '' : 'es'} (${mapped[0].label}${mapped.length > 1 ? '…' : ''})` : 'No matching genres')
            : ui.pro.genre;
        }
      }
      return;
    }
    case 'pro_set_genre': {
      if (!ui.pro || !el.value) return;
      ui.pro.genre = el.value;
      await initProGenre(ui.pro.genre, true);
      return;
    }
    case 'pro_pick_genre': {
      if (!ui.pro) return;
      ui.pro.genre = act.genre;
      await initProGenre(ui.pro.genre, true);
      return;
    }
    case 'pro_random_genre': {
      if (!ui.pro || !M.band) return;
      const allG = M.band.genres();
      const pick = allG[Math.floor(Math.random() * allG.length)];
      if (pick) { ui.pro.genre = pick.name; ui.pro.search = ''; await initProGenre(ui.pro.genre, true); }
      return;
    }
    case 'pro_set_key': {
      if (!ui.pro || !proRuntime || !proRuntime.genreSong) return;
      proRuntime.genreSong.key = mod(Number(el.value), 12);
      await syncProLiveSong();
      return;
    }
    case 'pro_set_scale': {
      if (!ui.pro || !proRuntime || !proRuntime.genreSong) return;
      proRuntime.genreSong.scale = el.value;
      await syncProLiveSong();
      return;
    }
    case 'pro_set_prog': {
      if (!ui.pro || !proRuntime || !proRuntime.genreSong) return;
      const idx = Number(el.value);
      const opt = proRuntime.progOptions[idx];
      if (!opt) return;
      ui.pro.prog_pick = idx;
      const chords = opt.chords.map(c => Object.assign({ inv: 0, beats: 4 }, c));
      proRuntime.genreSong.progs[0].chords = chords;
      if (H && H.toText) proRuntime.genreSong.prog = { text: H.toText(chords), bars: 1 };
      await syncProLiveSong();
      return;
    }
    case 'pro_open_cof': {
      if (!ui.pro) return;
      ui.pro.suspended = true;
      dispatchAction({ do: 'open_cof', sec: 0, chord: 0 }, ev, el);
      return;
    }
    case 'pro_set_dur': { if (ui.pro) { ui.pro.note_dur = clamp(Number(el.value), 1, 8); scheduleRender(); } return; }
    case 'pro_toggle_scale_only': { if (ui.pro) { ui.pro.scale_only = !ui.pro.scale_only; scheduleRender(); } return; }
    case 'pro_audition_pitch': {
      if (!proRuntime) return;
      const tIdx = proRuntime.roleTracks[act.role];
      if (tIdx >= 0) previewNote(tIdx, act.pitch, 280);
      return;
    }
    case 'pro_toggle_note': {
      if (!ui.pro || !proRuntime) return;
      const list = proRuntime.motifs[act.role];
      if (!Array.isArray(list)) return;
      const hit = list.findIndex(n => n.n === act.pitch && act.step >= n.s && act.step < n.s + (n.l || 1));
      if (hit >= 0) {
        list.splice(hit, 1);
      } else {
        const dur = clamp(act.dur || 2, 1, 16 - act.step);
        list.push({ s: act.step, n: act.pitch, l: dur, v: 106 });
        list.sort((a, b) => a.s - b.s || a.n - b.n);
        const tIdx = proRuntime.roleTracks[act.role];
        if (tIdx >= 0) previewNote(tIdx, act.pitch, 260);
      }
      await syncProLiveSong();
      return;
    }
    case 'pro_seed_genre': {
      if (!proRuntime || !proRuntime.genreSong) return;
      const tIdx = proRuntime.roleTracks[act.role];
      proRuntime.motifs[act.role] = extractGenreBar1Motif(proRuntime.genreSong, tIdx, act.role === 'drums');
      await syncProLiveSong();
      return;
    }
    case 'pro_starter': {
      if (!proRuntime || !proRuntime.genreSong) return;
      const gs = proRuntime.genreSong;
      proRuntime.motifs[act.role] = await SPL.proStarterMotif(act.role, gs.key || 0, gs.scale || 'MAJOR', act.style);
      await syncProLiveSong();
      return;
    }
    case 'pro_set_arc': {
      if (!ui.pro || !proRuntime) return;
      const arc = (SPL.meta.proArcs || []).find(a => a.id === act.arc_id);
      if (!arc) return;
      ui.pro.arc_id = arc.id;
      proRuntime.sections = clone(arc.sections || []);
      ui.pro.sel_sec = Math.min(ui.pro.sel_sec, Math.max(0, proRuntime.sections.length - 1));
      await syncProLiveSong();
      return;
    }
    case 'pro_select_sec': {
      if (!ui.pro || !proRuntime) return;
      ui.pro.sel_sec = act.sec;
      proRuntime.secPreview = await buildSongPreviewData(M.song, act.sec, null, true);
      scheduleRender();
      return;
    }
    case 'pro_toggle_role': {
      if (!proRuntime || !proRuntime.sections[act.sec]) return;
      const cur = proRuntime.sections[act.sec].on[act.role];
      proRuntime.sections[act.sec].on[act.role] = !cur;
      await syncProLiveSong();
      return;
    }
    case 'pro_set_recipe': {
      if (!proRuntime || !proRuntime.sections[act.sec]) return;
      proRuntime.sections[act.sec].rec[act.role] = el.value;
      await syncProLiveSong();
      return;
    }
    case 'pro_play_section': {
      if (!ui.pro) return;
      const startBar = await SPL.sectionStartBar(M.song.sections, ui.pro.sel_sec || 0);
      playFromBar(startBar);
      scheduleRender();
      return;
    }
    case 'pro_finish_transforms': {
      const fSec = ui.pro ? Math.min(ui.pro.sel_sec || 0, Math.max(0, M.song.sections.length - 1)) : 0;
      const leadIdx = proRuntime ? Math.max(0, proRuntime.roleTracks.lead) : 0;
      closePro(true);
      await openTransforms(fSec, leadIdx);
      return;
    }

    // Transform Automation Lanes
    case 'open_transforms': await openTransforms(act.sec, act.track); return;
    case 'open_transforms_from_editor': { ui.editor = null; await openTransforms(act.sec, act.track); return; }
    case 'tf_close': ui.tf = null; scheduleRender(); return;
    case 'tf_set_sec': { if (!ui.tf) return; ui.tf.sec = Number(el.value); ui.tf.flash = ''; tfRuntime.customSplDirty = false; await refreshTfView(true); return; }
    case 'tf_set_track': { if (!ui.tf) return; ui.tf.track = act.track; ui.tf.flash = ''; tfRuntime.customSplDirty = false; await refreshTfView(true); return; }
    case 'tf_toggle_play': {
      if (isPlaying()) { stopPlayback(); scheduleRender(); }
      else { playFromBar((tfRuntime.view && tfRuntime.view.start_bar) || 0); scheduleRender(); }
      return;
    }
    case 'tf_edit_notes': { if (!ui.tf) return; const secI = ui.tf.sec, trkI = ui.tf.track; ui.tf = null; openCellEditor(secI, trkI); return; }
    case 'tf_create_notes': { if (!ui.tf) return; const secI = ui.tf.sec, trkI = ui.tf.track; ui.tf = null; openCellEditor(secI, trkI, true); return; }
    case 'tf_set_tab': { if (!ui.tf) return; ui.tf.tab = act.tab; scheduleRender(); return; }
    case 'tf_remove_op': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const removed = st.ops.splice(act.idx, 1);
      const labs = await SPL.opLabels(removed);
      ui.tf.flash = 'Removed ' + (labs[0] || '');
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'REMOVE TRANSFORM');
      await refreshTfView(true);
      return;
    }
    case 'tf_toggle_lock': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const idx = st.locked.indexOf(act.bar);
      if (idx >= 0) { st.locked.splice(idx, 1); ui.tf.flash = `Bar ${act.bar + 1} unlocked`; }
      else {
        st.locked.push(act.bar);
        (SPL.meta.lanes || []).forEach(l => { if (st.lanes[l.op]) st.lanes[l.op][act.bar] = l.ident; });
        ui.tf.flash = `Bar ${act.bar + 1} locked`;
      }
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'LOCK BAR');
      await refreshTfView(true);
      return;
    }
    case 'tf_cycle_lane': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const lane = (SPL.meta.lanes || []).find(l => l.op === act.op);
      const curCyc = st.cycle[act.op] || 0;
      const opts = [0, 2, 4, 8].filter(x => x < st.nBars);
      const nextCyc = opts[(opts.indexOf(curCyc) + 1) % opts.length] || 0;
      st.cycle[act.op] = nextCyc;
      if (nextCyc) {
        const rep = await SPL.laneRepeatCycle(st.lanes[act.op], nextCyc, st.nBars);
        const lck = new Set(st.locked || []);
        for (let j = 0; j < st.nBars; ++j) if (!lck.has(j)) st.lanes[act.op][j] = rep[j];
      }
      ui.tf.flash = (lane ? lane.name : act.op) + (nextCyc ? `: repeats every ${nextCyc} bars` : ': whole scene');
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'LANE CYCLE');
      await refreshTfView(true);
      return;
    }
    case 'tf_add_tile': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const tile = SPL.meta.deck && SPL.meta.deck[act.tab] && SPL.meta.deck[act.tab][act.idx];
      if (!tile) return;
      const spec = Object.assign({ op: tile.op }, tile.args || {});
      if (tile.op === 'shuffle') spec.v = 1 + Math.floor(Math.random() * 98);
      st.ops.push(spec);
      const labs = await SPL.opLabels([spec]);
      ui.tf.flash = 'Added ' + (labs[0] || tile.title);
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'ADD TRANSFORM');
      await refreshTfView(true);
      return;
    }
    case 'tf_toggle_fit': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      st.fitOn = !st.fitOn;
      ui.tf.flash = st.fitOn ? 'Strong beats stay locked to chords' : 'Pitch lanes move freely';
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'TOGGLE CHORD SNAP');
      await refreshTfView(true);
      return;
    }
    case 'tf_surprise': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const tr = s.tracks[ui.tf.track];
      const pool = tr && tr.mode === 3 ? SPL.meta.surpriseDrums : SPL.meta.surpriseMelodic;
      if (!pool || !pool.length) return;
      st.ops = pool[Math.floor(Math.random() * pool.length)].map(o => Object.assign({}, o));
      const labs = await SPL.opLabels(st.ops);
      ui.tf.flash = '🎲 ' + labs.join(' + ');
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'SURPRISE VARIATION');
      await refreshTfView(true);
      return;
    }
    case 'tf_bake': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const curPat = s.tracks[ui.tf.track].patterns[st.patIdx];
      if (curPat) {
        st.baseNotes = clone(curPat.notes || []);
        st.baseLen = curPat.len || 16;
        (SPL.meta.lanes || []).forEach(l => { st.lanes[l.op] = Array(st.nBars).fill(l.ident); });
        st.ops = []; st.locked = [];
        ui.tf.flash = 'Baked into pattern base';
        tfRuntime.customSplDirty = false;
        await refreshTfView(true);
      }
      return;
    }
    case 'tf_reset': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      (SPL.meta.lanes || []).forEach(l => { st.lanes[l.op] = Array(st.nBars).fill(l.ident); });
      st.ops = []; st.locked = [];
      ui.tf.flash = 'Restored original pattern';
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'RESET TRANSFORMS');
      await refreshTfView(true);
      return;
    }
    case 'tf_set_spl_lib': { if (ui.tf) { ui.tf.spl_lib = el.value; scheduleRender(); } return; }
    case 'tf_edit_spl': { tfRuntime.splCode = el.value; tfRuntime.customSplDirty = true; return; }
    case 'tf_sync_spl': { if (ui.tf) { tfRuntime.customSplDirty = false; ui.tf.spl_err = ''; await refreshTfView(true); } return; }
    case 'tf_run_spl': {
      if (!ui.tf) return;
      const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
      const tr = s.tracks[ui.tf.track];
      const barChordObjs = await SPL.chordsForBars(s, ui.tf.sec, st.nBars);
      const barChords = barChordObjs.map(ch => SPL.chordInfoFor(s, ch));
      const res = await SPL.runScript(tfRuntime.splCode, {
        base_notes: st.baseNotes, base_len: st.baseLen, bar_chords: barChords,
        track: ui.tf.track, section: ui.tf.sec, is_drums: !!(tr && tr.mode === 3),
      });
      if (!res.ok) { ui.tf.spl_err = `Line ${res.line}: ${res.error}`; ui.tf.spl_out = ''; scheduleRender(); return; }
      ui.tf.spl_err = '';
      const outNotes = res.vars.get('out');
      if (Array.isArray(outNotes)) {
        const pIdx = ensureWritableSlotPattern(ui.tf.sec, ui.tf.track, clamp(st.nBars * 16, 16, 256));
        if (pIdx >= 0) {
          st.patIdx = pIdx;
          tfMemory.set(tfStateKey(song(), ui.tf.sec, ui.tf.track), st);
          Doc.dispatch([O.set(['tracks', ui.tf.track, 'patterns', pIdx, 'notes'], outNotes)], { label: 'RUN SPL TRANSFORM' });
        }
        ui.tf.flash = `SPL ran (${outNotes.length} notes · ${res.steps} steps)`;
      }
      ui.tf.spl_out = (res.out && res.out.length ? res.out.join('\n') : 'OK') + `  [${res.steps} SPL steps]`;
      await refreshTfView(true);
      return;
    }

    // Home SPL Inspector (live hot-reload any home page .spl library!)
    case 'open_home_spl': {
      ui.cell_pop = null; ui.editor = null; ui.chord_pop = null; ui.sound_editor = null; ui.tf = null; ui.cpu_open = false;
      stopChordLoop(false);
      homeSplDraft = SPL.getLibrarySource('ui-home');
      ui.home_spl = { lib: 'ui-home', err: '', msg: '' };
      scheduleRender();
      return;
    }
    case 'close_home_spl': ui.home_spl = null; scheduleRender(); return;
    case 'home_spl_select': {
      if (!ui.home_spl) return;
      ui.home_spl.lib = el.value;
      ui.home_spl.err = '';
      ui.home_spl.msg = '';
      homeSplDraft = SPL.getLibrarySource(el.value);
      scheduleRender();
      return;
    }
    case 'home_spl_edit': homeSplDraft = el.value; return;
    case 'home_spl_apply': {
      if (!ui.home_spl) return;
      const res = await SPL.reloadLibrary(ui.home_spl.lib, homeSplDraft);
      if (!res.ok) { ui.home_spl.err = res.error; ui.home_spl.msg = ''; }
      else { ui.home_spl.err = ''; ui.home_spl.msg = `Recompiled ${ui.home_spl.lib}.spl live [${res.steps} SPL steps]`; }
      scheduleRender();
      return;
    }
    case 'home_spl_reset': {
      if (!ui.home_spl) return;
      const res = await SPL.restoreLibrary(ui.home_spl.lib);
      if (!res.ok) { ui.home_spl.err = res.error; ui.home_spl.msg = ''; }
      else { homeSplDraft = res.text; ui.home_spl.err = ''; ui.home_spl.msg = `Restored ${ui.home_spl.lib}.spl from disk`; }
      scheduleRender();
      return;
    }
    case 'toggle_cpu': {
      ui.cpu_open = !ui.cpu_open;
      if (ui.cpu_open) {
        pollCpuAndBudget(performance.now(), true);
        scheduleRender();
        requestAnimationFrame(() => updateCpuMonitorDom(performance.now(), true));
      } else {
        scheduleRender();
      }
      return;
    }
    case 'close_cpu': ui.cpu_open = false; scheduleRender(); return;
    case 'cpu_reset': {
      cpuMon.lateAll = 0;
      cpuMon.lateAt = 0;
      cpuMon.peakHold = 0;
      cpuMon.hist = [];
      updateCpuMonitorDom(performance.now(), true);
      return;
    }
    case 'toggle_machine_expanded': {
      const sNow = song();
      if (!sNow) return;
      const curTier = clamp(Math.round((sNow.machine && sNow.machine.expanded) || 0), 0, 2);
      const nextTier = (curTier + 1) % 3;
      const tierNames = ['PERIOD 256', 'EXPANDED 512', 'ULTRA 2048'];
      const nextM = Object.assign({}, sNow.machine || {}, { expanded: nextTier });
      Doc.dispatch([O.set(['machine'], nextM)], { label: tierNames[nextTier] });
      cpuMon.budgetAt = 0;
      pollCpuAndBudget(performance.now(), true);
      scheduleRender();
      requestAnimationFrame(() => updateCpuMonitorDom(performance.now(), true));
      return;
    }
    case 'learn_open':
      ui.tab = 'learn';
      ui.hub_open = false;
      ui.perf_open = false;
      scheduleRender();
      return;
    case 'energy_open': {
      const ready=await ensureBandReady();
      const B=M.band;
      if(ui.hub_open){ui.hub_open=false;scheduleRender();}
      const draft=energyDraft;
      energyDraft=null;
      window.S88Studio.energy({
        profiles:loadCustomGenres(),selectedProfile:act.profile,draft,
        composerGenre:studioHost.composerGenre(),composerCurve:studioHost.composerCurve,
        curves:B.CURVES,formOf:B.formOf,sectionLevels:B.sectionLevels,genreDefault:name=>B.genre(name)?.curve,
        coach:genre=>window.S88Studio.learn({room:'genres',genre,stop:stopPlayback}),
        audition:async(genre,curve,signal,position,ended)=>{
          M.start();
          const preview=await composerSong(genre,curve,guideSeed(genre));
          if(signal.aborted)return;
          stopPlayback();
          const stop=window.S88Web.previewSong(M.songForEngine(preview),position,ended);
          signal.addEventListener('abort',stop,{once:true});
        },
        creator:settings=>{
          energyDraft=settings;
          if(settings.profile)settings.base=B.energyBase(settings.profile);
          const idx=loadCustomGenres().findIndex(g=>'custom/'+g.id===settings.genre);
          if(idx>=0)dispatchAction({do:'hub_edit_genre',idx});
          else {
            editingGenreId=null;
            Object.assign(ui,{hub_genre_base:settings.base,hub_genre_name:'',hub_genre_cast:'genre',
              hub_genre_bpm:clamp(B.genre(settings.base)?.bpm||124,55,200),
              hub_genre_keys:45,hub_genre_drums:65,hub_genre_transitions:50});
          }
          if(settings.profile && idx<0){
            const g=settings.profile;
            Object.assign(ui,{hub_genre_name:g.name,hub_genre_fam:g.family,hub_genre_scale:g.scale,
              hub_genre_bpm:g.bpm,hub_genre_transitions:g.transitions,hub_genre_cast:g.cast?'saved':'genre'});
          }
          ui.hub_genre_keys=settings.keys;
          ui.hub_genre_drums=settings.drums;
          dispatchAction({do:'open_hub',tab:'genres'});
        },
        song:s, track:-1, bars:Math.ceil(projectBars(s)), guideSeed,
        genres:ready?B.genres():[], studies:ready?B.studies:[],
        arrange:studioHost.arrange,plan:studioHost.plan,dynamics:B.studyDynamics,transition:B.studyTransition,
        apply:plan=>{
          const count=studioHost.apply(plan);
          showS88Toast('Updated '+count+' lanes · Open LNE to edit');
          scheduleRender();
        }
      });
      return;
    }
    case 'video_full':
      window.S88Studio.fullVideo();
      renderVideoFrameNow(performance.now());
      return;
    case 'toggle_viz': {
      ui.viz_open = !ui.viz_open;
      if (ui.viz_open) {
        ensureVideoProject();
        ensureVizLoaded();
        ensureVseStarted();
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'viz_set_mode': {
      ui.viz_mode = act.mode === 'photo' ? 'photo' : (act.mode === 'scope' ? 'scope' : 'vse');
      if (ui.viz_mode !== 'scope') ensureVseStarted();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'viz_set_gen': {
      ui.viz_gen = String(el.value || 'GLOBE');
      ui.viz_backdrop = '';
      applyVseSettings();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'viz_set_backdrop': {
      const f = String(el.value || '');
      ui.viz_backdrop = f;
      if (f) {
        const bd = VIZ_BACKDROPS.find(x => x.file === f);
        if (bd) ui.viz_gen = bd.gen;
        fetch('backdrops/' + f).then(r => r.ok ? r.json() : null).then(j => {
          if (j) {
            vizRuntime.backdropData = j;
            if (j.gen) ui.viz_gen = j.gen;
            applyVseSettings();
            scheduleRender();
          }
        }).catch(() => {});
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'viz_set_photo': {
      ui.viz_photo = String(act.file || 'city-at-night.png');
      ui.viz_mode = 'photo';
      loadVizPhoto(ui.viz_photo);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'viz_toggle_scan': {
      ui.viz_scan = !ui.viz_scan;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'viz_toggle_scope': {
      ui.viz_scope_ov = !ui.viz_scope_ov;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    // ----- Collapsible Multi-Layer Video Track Editor actions -----
    case 'vid_scene_select': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
      ui.vid_sel_scene = si;
      const sc = vp.scenes[si];
      ui.vid_sel_obj = (sc && sc.objects && sc.objects.length) ? sc.objects[0].id : '';
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'vid_open_trans': {
      const vp = ensureVideoProject();
      if (!vp) return;
      ui.vid_sel_scene = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
      ui.vid_insp_tab = 'trans';
      ui.viz_open = true;
      ensureVizLoaded();
      ensureVseStarted();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'vid_scene_add': {
      const vp = ensureVideoProject();
      const VE = window.S88VideoEngine;
      if (!vp || !VE) return;
      const nsc = VE.makeScene(vp.scenes.length);
      vp.scenes.push(nsc);
      ui.vid_sel_scene = vp.scenes.length - 1;
      ui.vid_sel_obj = nsc.objects.length ? nsc.objects[0].id : '';
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_scene_dup': {
      const vp = ensureVideoProject();
      const VE = window.S88VideoEngine;
      if (!vp || !VE) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      const copySc = VE.cloneScene(vp.scenes[si]);
      vp.scenes.splice(si + 1, 0, copySc);
      ui.vid_sel_scene = si + 1;
      ui.vid_sel_obj = copySc.objects.length ? copySc.objects[0].id : '';
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_scene_del': {
      const vp = ensureVideoProject();
      if (!vp || vp.scenes.length <= 1) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes.splice(si, 1);
      ui.vid_sel_scene = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
      const sc = vp.scenes[ui.vid_sel_scene];
      ui.vid_sel_obj = (sc && sc.objects && sc.objects.length) ? sc.objects[0].id : '';
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_scene_move': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
      const dir = Number(act.dir) < 0 ? -1 : 1;
      const ni = si + dir;
      if (ni < 0 || ni >= vp.scenes.length) return;
      const tmp = vp.scenes[si];
      vp.scenes[si] = vp.scenes[ni];
      vp.scenes[ni] = tmp;
      ui.vid_sel_scene = ni;
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_scene_bars_delta': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
      vp.scenes[si].bars = clamp((vp.scenes[si].bars || 4) + (Number(act.delta) || 0), 1, 32);
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_scene_bars_val': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].bars = clamp(Math.round(Number(el.value)), 1, 32);
      saveVideoProject();
      if (!act.quiet) scheduleRender();
      else renderVideoFrameNow(performance.now());
      return;
    }
    case 'vid_scene_rename': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].name = String(el.value || 'SCENE').slice(0, 28);
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_scene_bg': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].bg = String(act.color || '#050914');
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_sync_song': {
      const vp = ensureVideoProject();
      const VE = window.S88VideoEngine;
      if (!vp || !VE || !song()) return;
      VE.syncScenesToSong(vp, song());
      ui.vid_sel_scene = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
      const sc = vp.scenes[ui.vid_sel_scene];
      ui.vid_sel_obj = (sc && sc.objects && sc.objects.length) ? sc.objects[0].id : '';
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_reset': {
      const VE = window.S88VideoEngine;
      if (!VE) return;
      videoRuntime.proj = VE.createDefaultProject();
      ui.vid_sel_scene = 0;
      ui.vid_sel_obj = videoRuntime.proj.scenes[0].objects[0] ? videoRuntime.proj.scenes[0].objects[0].id : '';
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_layer_toggle': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const l = sc && sc.layers && sc.layers[clamp(Number(act.layer || 0), 0, 3)];
      if (!l) return;
      if (act.field === 'solo') l.solo = !l.solo;
      else l.mute = !l.mute;
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_layer_blend': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const l = sc && sc.layers && sc.layers[clamp(Number(act.layer || 0), 0, 3)];
      if (!l) return;
      l.blend = String(el.value || 'NORMAL');
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_layer_opac': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const l = sc && sc.layers && sc.layers[clamp(Number(act.layer || 0), 0, 3)];
      if (!l) return;
      l.opacity = clamp(Math.round(Number(el.value)), 0, 100);
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'vid_obj_add':
    case 'vid_obj_add_layer':
    case 'vid_obj_add_in_scene': {
      const vp = ensureVideoProject();
      const VE = window.S88VideoEngine;
      if (!vp || !VE) return;
      if (act.scene != null) ui.vid_sel_scene = clamp(Math.round(Number(act.scene)), 0, vp.scenes.length - 1);
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const kind = act.kind || 'BOX';
      const lyr = act.layer != null ? clamp(Math.round(Number(act.layer)), 0, 3) : undefined;
      const o = VE.makeObject(kind, lyr);
      sc.objects.push(o);
      ui.vid_sel_obj = o.id;
      ui.vid_insp_tab = 'object';
      if (kind === 'PHOTO') ensureVizLoaded();
      if (kind === 'VSE') ensureVseStarted();
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_obj_select': {
      ui.vid_sel_obj = String(act.obj || '');
      ui.vid_insp_tab = 'object';
      saveUiStateSync();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_obj_select_in_scene': {
      const vp = ensureVideoProject();
      if (!vp) return;
      ui.vid_sel_scene = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
      ui.vid_sel_obj = String(act.obj || '');
      ui.vid_insp_tab = 'object';
      saveUiStateSync();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_obj_toggle_vis': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      if (!o) return;
      o.visible = !o.visible;
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_obj_dup': {
      const vp = ensureVideoProject();
      const VE = window.S88VideoEngine;
      if (!vp || !VE) return;
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const idx = sc.objects.findIndex(x => x.id === act.obj);
      if (idx < 0) return;
      const copyO = VE.cloneObject(sc.objects[idx]);
      sc.objects.splice(idx + 1, 0, copyO);
      ui.vid_sel_obj = copyO.id;
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_obj_del': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const idx = sc.objects.findIndex(x => x.id === act.obj);
      if (idx < 0) return;
      sc.objects.splice(idx, 1);
      if (ui.vid_sel_obj === act.obj) {
        ui.vid_sel_obj = sc.objects.length ? sc.objects[Math.min(idx, sc.objects.length - 1)].id : '';
      }
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_obj_move_z': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
      const idx = sc.objects.findIndex(x => x.id === act.obj);
      if (idx < 0) return;
      const ni = idx + (Number(act.dir) > 0 ? 1 : -1);
      if (ni < 0 || ni >= sc.objects.length) return;
      const tmp = sc.objects[idx];
      sc.objects[idx] = sc.objects[ni];
      sc.objects[ni] = tmp;
      saveVideoProject();
      scheduleRender();
      return;
    }
    case 'vid_obj_field': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      if (!o) return;
      const f = String(act.field || '');
      let v = el.value;
      if (act.num) v = Number(v);
      if (f === 'layer') v = clamp(Math.round(Number(v)), 0, 3);
      else if (f === 'fadeIn' || f === 'fadeOut') v = clamp(Number(v), 0, 16);
      else if (f === 'speed') v = clamp(Math.round(Number(v)), 0, 255);
      else if (f === 'clipFps') v = clamp(Math.round(Number(v)), 2, 30);
      else if (f === 'spin') v = clamp(Math.round(Number(v)), -240, 240);
      o[f] = v;
      if (f === 'gen') ensureVseStarted();
      if (f === 'clip') {
        o.clipUrl = '';
        const list = (Array.isArray(vizRuntime.clips) && vizRuntime.clips.length)
          ? vizRuntime.clips
          : ((window.S88VideoEngine && window.S88VideoEngine.BUILTIN_CLIPS) || []);
        const hit = list.find(c => c && c.file === v);
        if (hit && hit.name) o.name = String(hit.name).slice(0, 24);
      }
      if (f === 'solidFolder') {
        const cat = getSolidLibCatalog();
        const first = cat.find(sd => sd.folder === v);
        if (first) {
          o.solid = first.id;
          o.solidPacked = '';
          o.name = String(first.name).slice(0, 24);
        }
      }
      if (f === 'solid') {
        o.solidPacked = '';
        const parts = String(v).split('/');
        if (parts.length >= 2) {
          o.solidFolder = parts[0];
          o.name = String(parts[parts.length - 1]).slice(0, 24);
        }
      }
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'vid_obj_toggle_field': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      if (!o || !act.field) return;
      o[act.field] = !o[act.field];
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_random_solid': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      const cat = getSolidLibCatalog().filter(sd => sd.folder !== 'LETTERS & NUMBERS');
      if (!o || !cat.length) return;
      const pick = cat[Math.floor(Math.random() * cat.length)];
      o.solid = pick.id;
      o.solidFolder = pick.folder;
      o.solidPacked = '';
      o.name = String(pick.name).slice(0, 24);
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_compose_weird': {
      const s = song();
      videoRuntime.composeSeed = (videoRuntime.composeSeed || 1) + 1;
      const gName = (s && (s.genre || s.name)) || 'WEIRD';
      const proj = composeAndSetVideo(s, gName, videoRuntime.composeSeed);
      if (proj) {
        const hasL = !!(extractSongLyrics(s, 0).hasLyrics);
        showS88Toast(`Composed ${proj.scenes.length} weird scenes for ${gName}${hasL ? ' + LYRICS' : ''}`);
      }
      scheduleRender();
      return;
    }
    case 'vid_import_clip': {
      const oid = act.obj;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'video/*';
      inp.onchange = () => {
        const file = inp.files && inp.files[0];
        if (!file) return;
        const vp = ensureVideoProject();
        const o = vp && findVideoObj(vp, oid);
        if (!o) return;
        o.clipUrl = URL.createObjectURL(file);
        o.name = String(file.name || 'Clip').replace(/\.[^.]+$/, '').slice(0, 24);
        saveVideoProject();
        renderVideoFrameNow(performance.now());
        scheduleRender();
      };
      inp.click();
      return;
    }
    case 'vid_import_solid': {
      const oid = act.obj;
      const LIB = window.S88SolidLib;
      if (!LIB || !LIB.parse || !LIB.pack) return;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.obj,.stl';
      inp.onchange = () => {
        const file = inp.files && inp.files[0];
        if (!file) return;
        const fr = new FileReader();
        fr.onload = () => {
          try {
            const raw = LIB.parse(file.name, fr.result);
            if (!raw) { showS88Toast('Could not parse 3D mesh'); return; }
            const mesh = LIB.decimate ? LIB.decimate(raw) : raw;
            const packed = LIB.pack(mesh);
            const vp = ensureVideoProject();
            const o = vp && findVideoObj(vp, oid);
            if (!o) return;
            o.solidPacked = packed;
            o.name = String(file.name || 'Mesh').replace(/\.[^.]+$/, '').slice(0, 24);
            saveVideoProject();
            renderVideoFrameNow(performance.now());
            scheduleRender();
            showS88Toast('Imported 3D mesh: ' + o.name);
          } catch (e) {
            showS88Toast('3D import failed');
          }
        };
        if (/\.stl$/i.test(file.name)) fr.readAsArrayBuffer(file);
        else fr.readAsText(file);
      };
      inp.click();
      return;
    }
    case 'vid_obj_pose_field': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      if (!o) return;
      const pk = act.pose === 'end' ? 'end' : 'start';
      if (!o[pk]) o[pk] = window.S88VideoEngine.makePose();
      o[pk][act.field] = Number(el.value);
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'vid_obj_color': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      if (!o) return;
      o.color = String(act.color || '#55ddff');
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_set_pose_mode': {
      ui.vid_pose_mode = act.mode === 'end' ? 'end' : 'start';
      ui.vid_scrub = ui.vid_pose_mode === 'end' ? 1 : 0;
      saveUiStateSync();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_copy_pose': {
      const vp = ensureVideoProject();
      const o = vp && findVideoObj(vp, act.obj);
      if (!o) return;
      o.end = Object.assign({}, o.start);
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_import_photo': {
      const oid = act.obj;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.onchange = () => {
        const file = inp.files && inp.files[0];
        if (!file) return;
        const fr = new FileReader();
        fr.onload = () => {
          const vp = ensureVideoProject();
          const o = vp && findVideoObj(vp, oid);
          if (!o || typeof fr.result !== 'string') return;
          o.photo = fr.result;
          o.name = String(file.name || 'Photo').replace(/\.[^.]+$/, '').slice(0, 24);
          saveVideoProject();
          renderVideoFrameNow(performance.now());
          scheduleRender();
        };
        fr.readAsDataURL(file);
      };
      inp.click();
      return;
    }
    case 'vid_set_insp_tab': {
      ui.vid_insp_tab = (act.tab === 'trans' || act.tab === 'scene') ? act.tab : 'object';
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'vid_set_obj_filter': {
      ui.vid_obj_filter = Number(act.val);
      scheduleRender();
      return;
    }
    case 'vid_trans_mode': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].trans.mode = String(act.mode || 'CROSSFADE');
      saveVideoProject();
      startVideoTransPreview(si);
      scheduleRender();
      return;
    }
    case 'vid_trans_field': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].trans[act.field] = Number(el.value);
      saveVideoProject();
      videoRuntime.previewTrans = { active: true, scene: si, startMs: performance.now() - 480, durMs: 1200, progress: 0.45, hold: true };
      renderVideoFrameNow(performance.now());
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'vid_trans_bcol': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].trans.bcol = String(act.color || '#55ddff');
      saveVideoProject();
      videoRuntime.previewTrans = { active: true, scene: si, startMs: performance.now() - 480, durMs: 1200, progress: 0.45, hold: true };
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_trans_rev': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
      vp.scenes[si].trans.rev = !vp.scenes[si].trans.rev;
      saveVideoProject();
      startVideoTransPreview(si);
      scheduleRender();
      return;
    }
    case 'vid_preview_trans': {
      const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, (ensureVideoProject().scenes.length - 1));
      startVideoTransPreview(si);
      return;
    }
    case 'vid_toggle_sync': {
      ui.vid_sync_playhead = ui.vid_sync_playhead === false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'vid_master_toggle': {
      const vp = ensureVideoProject();
      if (!vp) return;
      vp.master[act.field] = !vp.master[act.field];
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      scheduleRender();
      return;
    }
    case 'vid_master_field': {
      const vp = ensureVideoProject();
      if (!vp) return;
      vp.master[act.field] = clamp(Math.round(Number(el.value)), 0, 100);
      saveVideoProject();
      renderVideoFrameNow(performance.now());
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'vid_scrub': {
      ui.vid_scrub = clamp(Number(el.value) / 100, 0, 1);
      videoRuntime.previewTrans = null;
      renderVideoFrameNow(performance.now());
      return;
    }
  }
}

async function resumeGuideFromSubEditor() {
  if (!ui.guide || !ui.guide.suspended || !guideRuntime) return;
  ui.guide.suspended = false;
  ui.editor = null;
  ui.chord_pop = null;
  stopChordLoop(false);
  if (guideRuntime.cands[ui.guide.sel]) {
    const cand = guideRuntime.cands[ui.guide.sel];
    cand.song = clone(M.song);
    cand.badge = 'Edited';
    cand.preview = await buildSongPreviewData(cand.song, cand.secIdx || 0, cand.focusTrack != null ? cand.focusTrack : null, true);
  }
  scheduleRender();
}

async function resumeProFromCof() {
  if (!ui.pro || !ui.pro.suspended || !proRuntime) return;
  ui.pro.suspended = false;
  ui.chord_pop = null;
  stopChordLoop(false);
  if (proRuntime.genreSong && M.song && M.song.progs && M.song.progs[0]) {
    proRuntime.genreSong.key = M.song.key || 0;
    proRuntime.genreSong.scale = M.song.scale || 'MAJOR';
    proRuntime.genreSong.progs[0].chords = clone(M.song.progs[0].chords);
    if (M.song.prog) proRuntime.genreSong.prog = clone(M.song.prog);
  }
  await syncProLiveSong();
}

// ======================================================================= ASYNC SPL RENDER LOOP
const phoneWidth=matchMedia('(max-width:720px)');
phoneWidth.addEventListener('change',()=>scheduleRender());
function scheduleRender() {
  if (renderScheduled || ui.suppressRender) return;
  renderScheduled = true;
  Promise.resolve().then(() => {
    renderScheduled = false;
    renderNow();
  });
}

async function renderNow() {
  if (!appEl || ui.suppressRender) return;
  if (!ui.ready || !song()) {
    appEl.innerHTML = '<div class="loading">Starting Stellate 88 (SPL)…</div>';
    return;
  }
  const myGen = ++renderGen;
  const s = song();
  if (s.sections.length > 0) ui.selected_sec = clamp(ui.selected_sec, 0, s.sections.length - 1);
  else ui.selected_sec = 0;

  const songSnap = buildSongSnapshot(s);
  const hostCtx = buildHostContext(s);
  hostCtx.phone=phoneWidth.matches && ui.look!=='pixel';

  let tree;
  try {
    tree = await SPL.renderHome(songSnap, ui, hostCtx);
  } catch (e) {
    console.error('SPL render_home error:', e);
    return;
  }
  if (myGen !== renderGen) return;

  // Capture focus + selection before replacing appEl's DOM
  const prevActive = document.activeElement;
  let prevFocusId = null, prevSelStart = null, prevSelEnd = null, prevVal = null;
  if (prevActive && appEl.contains(prevActive) && prevActive.id) {
    prevFocusId = prevActive.id;
    try {
      if (typeof prevActive.value === 'string') prevVal = prevActive.value;
      if (typeof prevActive.selectionStart === 'number') prevSelStart = prevActive.selectionStart;
      if (typeof prevActive.selectionEnd === 'number') prevSelEnd = prevActive.selectionEnd;
    } catch (e) {}
  }

  // Capture scroll positions before mounting the fresh SPL tree
  const scrolls = {};
  for (const sel of ['.raw-mixer-rack','.pocket-scenes','.pocket-list','.desk-bank','.desk-detail','.ds-console','.ds-edit-strip','.n9-editor', '.n9-tracks', '.n9-pads', '.arrange-wrap', '.ne-body', '.ne-adj-scroll', '.cof-table', '.cof-scales', '.se-body', '.tf-body', '.cmp-body', '.pro-grid-wrap']) {
    const node = appEl.querySelector(sel);
    if (node) scrolls[sel] = { l: node.scrollLeft, t: node.scrollTop };
  }
  const sigScrolls = {};
  appEl.querySelectorAll('.lane-body-sig[data-sig-track]').forEach(node => {
    sigScrolls[node.getAttribute('data-sig-track')] = node.scrollLeft;
  });

  const dom = mountNode(tree, false);
  appEl.innerHTML = '';
  if (dom) appEl.appendChild(dom);
  const hubTabs=appEl.querySelector('.hub-main-tabs');
  const activeTab=hubTabs?.querySelector('.active');
  if(activeTab && hubTabs.scrollWidth>hubTabs.clientWidth){
    hubTabs.scrollLeft=activeTab.getBoundingClientRect().left-hubTabs.getBoundingClientRect().left
      -(hubTabs.clientWidth-activeTab.offsetWidth)/2;
  }
  appEl.querySelectorAll('[data-art-track]').forEach(root => {
    const ti = Number(root.dataset.artTrack);
    window.S88Studio.articulations(root, s.tracks[ti], (pi, lanes, label) => {
      Doc.dispatch([O.set(['tracks', ti, 'patterns', pi, 'lanes'], lanes)], {label});
      scheduleRender();
    });
  });
  const desk=appEl.querySelector('.mix-desk');
  if(desk)window.S88Studio.console(desk,s,{
    active:ui.active_track,detail:ui.mix_detail,color:trackCol,
    select:(index,detail)=>{
      ui.active_track=index;
      ui.mix_detail=detail;
      saveUiStateSync();scheduleRender();
    },
    control:(act,value,quiet=false)=>dispatchAction({...act,quiet},null,{value})
  });
  const editor = appEl.querySelector('.n9-editor');
  if (editor) {
    const ti = clamp(ui.active_track || 0, 0, s.tracks.length - 1);
    const state = getTrackSoundState(ti);
    const tr = s.tracks[ti];
    const pad = tr.mode === 3 ? state.pad : 0;
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad] : ['tracks', ti, 'patch'];
    window.S88Neural9.mount(editor, {
      song: s, ti, state, pad, trackCol, presets: presetCache,
      select: i => { ui.active_track = i; saveUiStateSync(); scheduleRender(); },
      audition: () => previewNote(ti, tr.mode === 3 ? pad : 60, 680),
      preset: p => applyPresetToTrack(ti, p),
      action: (name, value, opts) => dispatchAction({ do: name, track: ti, pad, op: state.op, ...opts }, null, { value: String(value) }),
      refresh: scheduleRender,
      edit: (fields, label, quiet) => {
        const ops = fields.map(([key, value]) => O.set(base.concat(key), value));
        const opts = {label, merge: ['n9', ti, pad, state.op, label].join(':')};
        if (quiet) dispatchQuiet(ops, opts);
        else { Doc.dispatch(ops, opts); scheduleRender(); }
      },
    });
  }

  if(hostCtx.phone)window.S88Studio.phone(appEl,ui,s.tracks,trackCol,scheduleRender);
  for (const [sel, pos] of Object.entries(scrolls)) {
    const node = appEl.querySelector(sel);
    if (node) { node.scrollLeft = pos.l; node.scrollTop = pos.t; }
  }
  for (const [tk, sl] of Object.entries(sigScrolls)) {
    const node = appEl.querySelector('.lane-body-sig[data-sig-track="' + tk + '"]');
    if (node) node.scrollLeft = sl;
  }

  // Restore REPL / active element focus and scroll REPL log to bottom
  const targetFocusId = pendingFocusId || prevFocusId;
  pendingFocusId = null;
  if (targetFocusId) {
    const fEl = document.getElementById(targetFocusId);
    if (fEl && typeof fEl.focus === 'function') {
      try { fEl.focus({ preventScroll: true }); } catch (e) {}
      if (typeof fEl.setSelectionRange === 'function') {
        try {
          if (fEl.id === prevFocusId && fEl.value === prevVal && prevSelStart != null) {
            fEl.setSelectionRange(prevSelStart, prevSelEnd != null ? prevSelEnd : prevSelStart);
          } else {
            const endPos = String(fEl.value || '').length;
            fEl.setSelectionRange(endPos, endPos);
          }
        } catch (e) {}
      }
    }
  }
  if (pendingReplScroll) {
    pendingReplScroll = false;
    const logEl = appEl.querySelector('.wb-repl-log');
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }
  if (document.getElementById('wb-repl-assist')) updateReplAssist(false);
  if (document.getElementById('quick-repl-assist')) updateReplAssist(true);

  // Keep Note Editor piano roll and per-note adjustment lane horizontally scroll-synced
  const neBody = appEl.querySelector('.ne-body');
  const drumGrid = neBody?.querySelector('.ne-grid:has(.ne-row.drum)');
  if(drumGrid && ui.look==='studio'){
    for(const box of drumGrid.querySelectorAll('.ne-sub-box')){
      box.style.top='calc(24px + '+Number(box.dataset.startRow)+' * var(--drum-height))';
      box.style.height='calc('+Number(box.dataset.rowCount)+' * var(--drum-height))';
    }
  }
  const neAdjScroll = appEl.querySelector('.ne-adj-scroll');
  if (neBody && neAdjScroll) {
    let syncing = false;
    neBody.addEventListener('scroll', () => {
      if (syncing) return;
      syncing = true;
      neAdjScroll.scrollLeft = neBody.scrollLeft;
      syncing = false;
    }, { passive: true });
    neAdjScroll.addEventListener('scroll', () => {
      if (syncing) return;
      syncing = true;
      neBody.scrollLeft = neAdjScroll.scrollLeft;
      syncing = false;
    }, { passive: true });
  }
  // Auto-scroll Note Editor vertically to center the pattern's notes (or C4) when freshly opened
  if (neBody && ui.editor && ui.editor.just_opened) {
    ui.editor.just_opened = false;
    const sCur = song();
    const trCur = sCur && sCur.tracks && sCur.tracks[ui.editor.track];
    if (trCur && trCur.mode !== 3) {
      const patCur = ui.editor.pat >= 0 && trCur.patterns && trCur.patterns[ui.editor.pat];
      let targetMidi = 60;
      if (patCur && Array.isArray(patCur.notes) && patCur.notes.length) {
        const pitches = patCur.notes.map(n => n.n | 0).sort((a, b) => a - b);
        targetMidi = pitches[Math.floor(pitches.length / 2)];
      }
      const rowY = 24 + (84 - clamp(targetMidi, 36, 84)) * 22;
      neBody.scrollTop = Math.max(0, Math.round(rowY - neBody.clientHeight * 0.45));
    }
  }
  // Stamp 16x16 authentic Stellate 88 pixel-art clipart icons onto track headers
  stampClipartIcons();
  hydrateScoreRoom();
  hydrateNoteEditorStaff();
  hydrateArrangeNotation();
  hydrateWorkbenchWidgets();
  if (ui.viz_open) {
    ensureVizLoaded();
    ensureVseStarted();
  }
  if (ui.floppy_open) {
    paintFloppyPreview();
  }
}

const floppyCache = { key: '', canvas: null, meta: null, busy: false };
async function ensureFloppyCanvas() {
  const FL = window.S88Floppy;
  const cur = song();
  if (!FL || !cur) throw new Error('S88Floppy not loaded');
  const key = JSON.stringify([ui.floppy_density || 'AUTO', cur.name, cur.bpm, cur.key, cur.scale, cur.tracks.length, cur.sections.length, cur.tracks.map(t => (t.patterns || []).length + ':' + (t.patterns || []).reduce((a, p) => a + ((p && p.notes && p.notes.length) || 0), 0)).join(',')]);
  if (floppyCache.canvas && floppyCache.key === key) {
    return { canvas: floppyCache.canvas, meta: floppyCache.meta };
  }
  const res = await FL.encodeFloppyCanvas(cur, { density: ui.floppy_density || 'AUTO' });
  floppyCache.key = key;
  floppyCache.canvas = res.canvas;
  floppyCache.meta = res.meta;
  ui.floppy_meta = res.meta;
  ui.floppy_err = '';
  return res;
}

async function paintFloppyPreview() {
  const cvs = document.getElementById('floppy-preview-cvs');
  if (!cvs || floppyCache.busy) return;
  floppyCache.busy = true;
  try {
    const res = await ensureFloppyCanvas();
    const target = document.getElementById('floppy-preview-cvs');
    if (target && res && res.canvas) {
      const ctx = target.getContext('2d');
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(res.canvas, 0, 0, target.width, target.height);
    }
    const statEl = document.querySelector('.floppy-stat');
    if (statEl && res && res.meta) {
      statEl.className = 'floppy-stat';
      statEl.textContent = `${res.meta.rawBytes} B song (from ${res.meta.jsonBytes} B JSON) · ${res.meta.cellPx}×${res.meta.cellPx} ${res.meta.mode} · RS ${res.meta.fecPct}% (${res.meta.blocks} blk) · ${res.meta.fillPct}% full`;
    }
  } catch (e) {
    ui.floppy_err = String(e && e.message || e);
    ui.floppy_meta = null;
    const statEl = document.querySelector('.floppy-stat');
    if (statEl) { statEl.className = 'floppy-stat err'; statEl.textContent = 'Error: ' + ui.floppy_err; }
  } finally {
    floppyCache.busy = false;
  }
}

async function importFloppyImageFile(file) {
  const FL = window.S88Floppy;
  if (!FL || !file) return;
  try {
    showS88Toast('Scanning optical floppy image…');
    const res = await FL.decodeFloppyBlob(file);
    if (!res || !res.ok || !res.song) {
      showS88Toast('Floppy decode failed: ' + (res && res.error || 'Unknown error'));
      return;
    }
    const clean = (window.S88Schema && window.S88Schema.migrate) ? window.S88Schema.migrate(res.song) : res.song;
    stopPlayback();
    for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
    Doc.load(clean, { undoable: true, label: 'LOAD FLOPPY SONG' });
    flushDraftSync();
    ui.floppy_open = false;
    const ec = res.correctedErrors > 0 ? ` · ${res.correctedErrors} RS errors corrected` : ' · 0 errors';
    showS88Toast(`Loaded "${clean.name || clean.title || 'UNTITLED'}" from floppy (${res.meta.mode} ${res.meta.cellPx}px${ec})`);
    scheduleRender();
  } catch (e) {
    showS88Toast('Floppy import error: ' + (e && e.message || e));
  }
}

const videoRuntime = {
  proj: null,
  previewTrans: null, // { active, scene, startMs, durMs, progress, hold }
  drag: null,         // { obj, handle, startX, startY, origX, origY, origScale }
  lastBadge: '',
  composeSeed: 1,
};

let _solidCatalogCache = null;
function getSolidLibCatalog() {
  if (_solidCatalogCache) return _solidCatalogCache;
  const LIB = window.S88SolidLib;
  if (!LIB || typeof LIB.items !== 'function') return [];
  try {
    _solidCatalogCache = LIB.items().map(it => ({
      id: it.id,
      folder: it.folder,
      name: String(it.name || String(it.id).split('/').pop() || it.id),
    }));
    return _solidCatalogCache;
  } catch (e) {
    return [];
  }
}

function composeAndSetVideo(s, genreName, seed) {
  const VE = window.S88VideoEngine;
  if (!VE || typeof VE.composeVideoForSong !== 'function') return null;
  const proj = VE.composeVideoForSong(s, genreName || (s && s.genre) || '', seed != null ? seed : (++videoRuntime.composeSeed));
  videoRuntime.proj = proj;
  ui.vid_sel_scene = 0;
  ui.vid_sel_obj = (proj.scenes[0] && proj.scenes[0].objects && proj.scenes[0].objects[0]) ? proj.scenes[0].objects[0].id : '';
  saveVideoProject();
  renderVideoFrameNow(performance.now());
  return proj;
}

function extractSongLyrics(s, barFloat) {
  const empty = { hasLyrics: false, curLine: '', nextLine: '', activeWordIdx: 0, curWord: '' };
  if (!s || !Array.isArray(s.tracks) || !Array.isArray(s.sections) || !s.sections.length) return empty;
  const sceneMap = new Map();
  for (const sc of (s.scenes || [])) sceneMap.set(sc.id, sc);

  // Collect chronological lyric events: { bar, word }
  const events = [];
  let cursorBar = 0;
  for (const sec of s.sections) {
    const sc = sceneMap.get(sec.scene);
    const rep = Math.max(1, sec.repeat || 1);
    const bars = Math.max(1, sec.bars || 4);
    for (let r = 0; r < rep; r++) {
      if (sc && Array.isArray(sc.pats)) {
        for (let ti = 0; ti < s.tracks.length; ti++) {
          const tr = s.tracks[ti];
          if (!tr || !Array.isArray(tr.patterns)) continue;
          const pi = sc.pats[ti];
          const pat = (pi != null && pi >= 0) ? tr.patterns[pi] : null;
          if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
          const patLen = Math.max(16, pat.len || 16);
          const hasWords = pat.notes.some(n => n && typeof n.w === 'string' && n.w.trim());
          if (!hasWords) continue;
          for (let b = 0; b < bars; b++) {
            const pBarOff = (b * 16) % patLen;
            for (const n of pat.notes) {
              if (!n || typeof n.w !== 'string' || !n.w.trim()) continue;
              const ns = (n.s | 0);
              if (ns >= pBarOff && ns < pBarOff + 16) {
                events.push({ bar: cursorBar + b + ((ns - pBarOff) / 16), word: n.w.trim() });
              }
            }
          }
        }
      }
      cursorBar += bars;
    }
  }
  if (!events.length) return empty;
  events.sort((a, b) => a.bar - b.bar);

  // Group into readable display lines (up to 6 words or gap > 1.5 bars)
  const lines = [];
  for (const ev of events) {
    const last = lines[lines.length - 1];
    if (!last || last.words.length >= 6 || (ev.bar - last.endBar) > 1.5) {
      lines.push({ startBar: ev.bar, endBar: ev.bar, words: [ev] });
    } else {
      last.words.push(ev);
      last.endBar = ev.bar;
    }
  }
  const totalBars = Math.max(1, cursorBar);
  const bf = ((Number(barFloat) || 0) % totalBars + totalBars) % totalBars;
  let lineIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    if (bf >= lines[i].startBar - 0.1) lineIdx = i;
  }
  const cur = lines[lineIdx];
  const nxt = lines[(lineIdx + 1) % lines.length];
  let activeWordIdx = 0;
  for (let wi = 0; wi < cur.words.length; wi++) {
    if (bf >= cur.words[wi].bar - 0.08) activeWordIdx = wi;
  }
  return {
    hasLyrics: true,
    curLine: cur.words.map(w => w.word).join(' '),
    nextLine: (nxt && nxt !== cur) ? nxt.words.map(w => w.word).join(' ') : '',
    activeWordIdx,
    curWord: (cur.words[activeWordIdx] && cur.words[activeWordIdx].word) || '',
  };
}

function restoreVideoProject() {
  const VE = window.S88VideoEngine;
  if (!VE) return;
  try {
    const raw = localStorage.getItem(LS_VIDEO_KEY);
    if (raw) {
      videoRuntime.proj = VE.normalizeProject(JSON.parse(raw));
      return;
    }
  } catch (e) {}
  videoRuntime.proj = VE.createDefaultProject();
}

function ensureVideoProject() {
  if (!videoRuntime.proj) restoreVideoProject();
  return videoRuntime.proj;
}

function saveVideoProject() {
  try {
    if (videoRuntime.proj) localStorage.setItem(LS_VIDEO_KEY, JSON.stringify(videoRuntime.proj));
  } catch (e) {}
  saveUiStateSync();
}

function findVideoObj(vp, oid) {
  if (!vp || !oid) return null;
  const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
  if (!sc || !Array.isArray(sc.objects)) return null;
  return sc.objects.find(x => x && x.id === oid) || null;
}

function startVideoTransPreview(sceneIdx) {
  const vp = ensureVideoProject();
  if (!vp) return;
  const si = clamp(sceneIdx, 0, vp.scenes.length - 1);
  ui.vid_sel_scene = si;
  const sc = vp.scenes[si];
  const bpm = (song() && song().bpm) || 120;
  const beats = (sc && sc.trans && sc.trans.beats) || 2;
  const durMs = clamp((beats * 60000) / Math.max(40, bpm), 650, 3200);
  videoRuntime.previewTrans = { active: true, scene: si, startMs: performance.now(), durMs, progress: 0, hold: false };
}

function currentSongBarFloat() {
  const s = song();
  if (!s || !isPlaying()) return 0;
  const totalBars = (s.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0);
  let steps = typeof M.heardSteps === 'function' ? M.heardSteps() : ((M.transport && M.transport.posSteps) || 0);
  if (statusClock.valid) {
    const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
    steps = statusClock.steps + dtSec * ((statusClock.bpm / 60) * 4);
  }
  return totalBars > 0 ? mod(steps / 16, totalBars) : (steps / 16);
}

function renderVideoFrameNow(nowMs, samples, bins) {
  const VE = window.S88VideoEngine;
  const vp = ensureVideoProject();
  if (!VE || !vp) return;
  const full = document.getElementById('video-full-output');
  const stageCvs = full || document.getElementById('vid-stage-cvs');
  const miniCvs = document.getElementById('vid-mini-cvs');
  if (!stageCvs && !miniCvs) return;

  const pt = videoRuntime.previewTrans;
  if (pt && pt.active && !pt.hold) {
    const prog = (nowMs - pt.startMs) / Math.max(100, pt.durMs);
    if (prog >= 1) {
      videoRuntime.previewTrans = null;
    } else {
      pt.progress = clamp(prog, 0, 1);
    }
  }

  const playing = isPlaying();
  let effBar = 0;
  if (playing) {
    effBar = currentSongBarFloat();
  } else {
    const si = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
    let acc = 0;
    for (let k = 0; k < si; k++) acc += Math.max(1, (vp.scenes[k] && vp.scenes[k].bars) || 4);
    const scLen = Math.max(1, (vp.scenes[si] && vp.scenes[si].bars) || 4);
    effBar = acc + clamp(Number(ui.vid_scrub || 0), 0, 1) * scLen;
  }
  const lyricsState = extractSongLyrics(song(), effBar);

  const info = VE.renderFrame(vp, {
    nowMs,
    selScene: clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1),
    selObjId: full ? '' : ui.vid_sel_obj || '',
    scrubFrac: clamp(Number(ui.vid_scrub || 0), 0, 1),
    syncPlayhead: ui.vid_sync_playhead !== false,
    playing,
    songBar: effBar,
    previewTrans: videoRuntime.previewTrans,
    lyrics: lyricsState,
    audio: {
      level: clamp(Number(M.masterMeter || 0), 0, 1),
      scope: samples || null,
      bins: bins || null,
      bpm: (song() && song().bpm) || 120,
    },
  }, stageCvs, miniCvs);

  if (info && stageCvs) {
    const badge = document.getElementById('vid-stage-badge');
    if (badge) {
      const txt = info.inTrans
        ? `${info.transMode} ${Math.round(info.transProg * 100)}% → ${info.sceneName}`
        : `${info.sceneName} · ${Math.round(info.localFrac * 100)}%`;
      if (txt !== videoRuntime.lastBadge) {
        videoRuntime.lastBadge = txt;
        badge.textContent = txt;
      }
    }
    const gBadge = document.getElementById('vid-gpu-badge');
    if (gBadge && info.backend) {
      const bTxt = info.backend;
      if (gBadge.textContent !== bTxt) {
        videoRuntime.lastGpuBadge = bTxt;
        gBadge.textContent = bTxt;
        gBadge.className = 'vid-gpu-badge ' + bTxt.toLowerCase();
        const gi = window.S88VideoGPU && window.S88VideoGPU.getInfo ? window.S88VideoGPU.getInfo() : null;
        if (gi) gBadge.title = `Video Compositor: ${bTxt} · ${gi.width}×${gi.height} HD · ${gi.adapterName || 'GPU'}`;
      }
    }
  }
}

function bindVideoStagePointer() {
  if (videoRuntime.pointerBound) return;
  videoRuntime.pointerBound = true;
  document.addEventListener('pointerdown', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('#vid-stage-cvs') : null;
    if (!cvs) return;
    const VE = window.S88VideoEngine;
    const vp = ensureVideoProject();
    if (!VE || !vp) return;
    const rect = cvs.getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * VE.W;
    const sy = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * VE.H;
    const si = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
    const hit = VE.hitTestObject(vp, si, clamp(Number(ui.vid_scrub || 0), 0, 1), sx, sy);
    if (!hit) return;
    ev.preventDefault();
    ui.vid_sel_obj = hit.obj.id;
    ui.vid_insp_tab = 'object';
    const pk = ui.vid_pose_mode === 'end' ? 'end' : 'start';
    const pose = hit.obj[pk] || VE.makePose();
    videoRuntime.drag = {
      obj: hit.obj,
      handle: hit.handle,
      poseKey: pk,
      startX: sx,
      startY: sy,
      origX: pose.x,
      origY: pose.y,
      origScale: pose.scale,
      cvs,
    };
    renderVideoFrameNow(performance.now());
  });
  document.addEventListener('pointermove', ev => {
    const d = videoRuntime.drag;
    if (!d) return;
    const VE = window.S88VideoEngine;
    if (!VE) return;
    const rect = d.cvs.getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * VE.W;
    const sy = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * VE.H;
    const dx = sx - d.startX;
    const dy = sy - d.startY;
    const pose = d.obj[d.poseKey];
    if (d.handle === 'scale') {
      pose.scale = clamp(Math.round(d.origScale + (dx + dy) * 0.8), 10, 300);
    } else {
      pose.x = clamp(Math.round(d.origX + (dx / VE.W) * 100), 0, 100);
      pose.y = clamp(Math.round(d.origY + (dy / VE.H) * 100), 0, 100);
    }
    videoRuntime.previewTrans = null;
    renderVideoFrameNow(performance.now());
  });
  document.addEventListener('pointerup', () => {
    if (!videoRuntime.drag) return;
    videoRuntime.drag = null;
    saveVideoProject();
    scheduleRender();
  });
}

// ======================================================================= VSE-88 VISUALS, IMAGERY, CLIPART & METERS
const VSE_GENS = ['BARS', 'PLASMA', 'CYCLE', 'TUNNEL', 'STARS', 'NOISE', 'CUBE', 'WORDS', 'CLIP', 'GRID', 'SWOOP', 'GLOBE', 'FLARE', 'LASER', 'USER'];
const VIZ_BACKDROPS = [
  { file: '01-the-news.json', name: '01 THE NEWS', gen: 'GLOBE' },
  { file: '02-sunrise.json', name: '02 SUNRISE', gen: 'PLASMA' },
  { file: '03-snowfall.json', name: '03 SNOWFALL', gen: 'STARS' },
  { file: '04-sunset-drive.json', name: '04 SUNSET DRIVE', gen: 'GRID' },
  { file: '05-waves.json', name: '05 WAVES', gen: 'PLASMA' },
  { file: '06-lava-lamp.json', name: '06 LAVA LAMP', gen: 'CYCLE' },
  { file: '07-test-card.json', name: '07 TEST CARD', gen: 'BARS' },
  { file: '08-worn-tape.json', name: '08 WORN TAPE', gen: 'NOISE' },
  { file: '09-hypno-spiral.json', name: '09 HYPNO SPIRAL', gen: 'TUNNEL' },
  { file: '10-diamond.json', name: '10 DIAMOND', gen: 'CUBE' },
  { file: '11-flower.json', name: '11 FLOWER', gen: 'FLARE' },
  { file: '12-stadium.json', name: '12 STADIUM', gen: 'LASER' },
  { file: '13-night-orbit.json', name: '13 NIGHT ORBIT', gen: 'GLOBE' },
];

const PAINT_PAL = (() => {
  const HUES = [[15, 0, 0], [15, 5, 0], [15, 9, 0], [15, 13, 0], [12, 15, 0], [5, 15, 0], [0, 15, 4], [0, 15, 11], [0, 12, 15], [0, 6, 15], [3, 0, 15], [9, 0, 15], [15, 0, 15], [15, 0, 8]];
  const p = [0x000, 0xFFF, 0xF00, 0x0F0, 0x00F, 0xFF0, 0x0FF, 0xF0F, 0xF80, 0x8F0, 0x08F, 0xF08, 0x80F, 0x0F8, 0x964, 0x888];
  for (let k = 0; k < 16; ++k) p.push(k * 0x111);
  for (const h of HUES) for (let k = 0; k < 16; ++k) {
    const g = h.map(v => k < 10 ? Math.round(v * (k + 1) / 10) : Math.round(v + (15 - v) * (k - 9) / 8));
    p.push((g[0] << 8) | (g[1] << 4) | g[2]);
  }
  return p;
})();

const vizRuntime = {
  icons: new Map(),
  iconsLoaded: false,
  iconsLoading: false,
  photos: [],
  photosLoaded: false,
  photosLoading: false,
  photoImgCache: new Map(),
  vseStarted: false,
  vseLoading: false,
  vseImg: null,
  vseOff: null,
  lastVseTickMs: 0,
  backdropData: null,
  phase: 0,
};

function ensureClipartLoaded() {
  if (vizRuntime.iconsLoaded || vizRuntime.iconsLoading) return;
  vizRuntime.iconsLoading = true;
  fetch('clipart/icons.json').then(r => r.ok ? r.json() : null).then(data => {
    if (data && Array.isArray(data.icons)) {
      for (const ic of data.icons) {
        if (!ic || !ic.id || !ic.px) continue;
        try {
          const bin = atob(ic.px);
          const rgba = new Uint8ClampedArray(16 * 16 * 4);
          for (let i = 0; i < Math.min(256, bin.length); ++i) {
            const idx = bin.charCodeAt(i);
            if (idx === 0) continue;
            const c = PAINT_PAL[idx] || 0;
            rgba[i * 4] = ((c >> 8) & 15) * 17;
            rgba[i * 4 + 1] = ((c >> 4) & 15) * 17;
            rgba[i * 4 + 2] = (c & 15) * 17;
            rgba[i * 4 + 3] = 255;
          }
          vizRuntime.icons.set(ic.id, new ImageData(rgba, 16, 16));
        } catch (e) {}
      }
      vizRuntime.iconsLoaded = true;
      stampClipartIcons();
    }
  }).catch(() => {});
}

function stampClipartIcons() {
  if (!vizRuntime.iconsLoaded) { ensureClipartLoaded(); return; }
  document.querySelectorAll('canvas.track-art-icon[data-art-icon]').forEach(cvs => {
    const id = cvs.getAttribute('data-art-icon');
    const img = vizRuntime.icons.get(id) || vizRuntime.icons.get('synthesizer');
    if (!img) return;
    const g = cvs.getContext('2d');
    if (g) { g.clearRect(0, 0, 16, 16); g.putImageData(img, 0, 0); }
  });
}

function loadVizPhoto(file) {
  if (!file || vizRuntime.photoImgCache.has(file)) return;
  const img = new Image();
  img.src = 'photos/' + file;
  vizRuntime.photoImgCache.set(file, img);
}

function ensureVizLoaded() {
  ensureClipartLoaded();
  if (!vizRuntime.photosLoaded && !vizRuntime.photosLoading) {
    vizRuntime.photosLoading = true;
    fetch('photos/index.json').then(r => r.ok ? r.json() : null).then(arr => {
      if (Array.isArray(arr)) {
        vizRuntime.photos = arr.map(x => ({ id: x.id, name: x.name, cat: x.cat || 'PHOTO', file: x.file }));
        vizRuntime.photosLoaded = true;
        loadVizPhoto(ui.viz_photo || 'city-at-night.png');
        scheduleRender();
      }
    }).catch(() => {});
  }
  if (!vizRuntime.clipsLoaded && !vizRuntime.clipsLoading) {
    vizRuntime.clipsLoading = true;
    fetch('clips/index.json').then(r => r.ok ? r.json() : null).then(arr => {
      if (Array.isArray(arr)) {
        vizRuntime.clips = arr.map(x => ({ id: x.id, name: x.name, file: x.file, fps: x.fps || 12 }));
        vizRuntime.clipsLoaded = true;
        scheduleRender();
      }
    }).catch(() => {});
  }
  loadVizPhoto(ui.viz_photo || 'city-at-night.png');
}

function applyVseSettings() {
  const X = window.S88Vse;
  if (!X || !X.ready() || !vizRuntime.vseStarted) return;
  const P = X.P, MS = X.MS;
  const genIdx = Math.max(0, VSE_GENS.indexOf(ui.viz_gen || 'GLOBE'));
  const bd = vizRuntime.backdropData;
  const spd = bd && bd.speed != null ? bd.speed : 52;
  X.set(0, P.GEN, genIdx);
  X.set(0, P.FADER, 255);
  X.set(0, P.SPEED, spd);
  X.set(0, P.BLEND, 0);
  X.set(0, P.SEED, 7);
  if (bd && Array.isArray(bd.knobs)) {
    for (let k = 0; k < Math.min(8, bd.knobs.length); ++k) X.set(0, P.K0 + k, bd.knobs[k] | 0);
  }
  X.set(1, P.GEN, 4);
  X.set(1, P.FADER, genIdx === 4 ? 0 : 96);
  X.set(1, P.SPEED, 36);
  X.set(1, P.BLEND, 0);
  X.set(2, P.FADER, 0);
  X.set(3, P.FADER, 0);
  X.master(MS.SCAN, ui.viz_scan ? 1 : 0);
  X.master(MS.TRAILS, 64);
  X.master(MS.PULSE, 3);
  const s = song();
  X.master(MS.TEMPO, Math.round(((s && s.bpm) || 120) * 100));
}

function ensureVseStarted() {
  const X = window.S88Vse;
  if (!X || vizRuntime.vseStarted || vizRuntime.vseLoading) return;
  vizRuntime.vseLoading = true;
  X.load().then(() => {
    vizRuntime.vseLoading = false;
    if (!X.ready()) return;
    X.start(30, true);
    vizRuntime.vseStarted = true;
    applyVseSettings();
  }).catch(() => { vizRuntime.vseLoading = false; });
}
window.ensureVseStarted = ensureVseStarted;

function drawMiniScope(samples) {
  const cvs = document.getElementById('mini-scope-cvs');
  if (!cvs) return;
  const g = cvs.getContext('2d');
  if (!g) return;
  const w = cvs.width, h = cvs.height;
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#D4D1C7';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, h * 0.5);
  g.lineTo(w, h * 0.5);
  g.stroke();
  g.strokeStyle = '#111111';
  g.lineWidth = 2.5;
  g.beginPath();
  if (samples && samples.length) {
    const step = Math.max(1, Math.floor(samples.length / w));
    for (let x = 0; x < w; ++x) {
      const v = clamp(samples[x * step] || 0, -1, 1);
      const y = h * 0.5 - v * (h * 0.42);
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
  } else {
    g.moveTo(0, h * 0.5);
    g.lineTo(w, h * 0.5);
  }
  g.stroke();
}

function drawVizStage(nowMs, samples, bins) {
  const cvs = document.getElementById('vse-stage-cvs');
  if (!cvs) return;
  const g = cvs.getContext('2d');
  if (!g) return;
  const w = cvs.width, h = cvs.height;
  const masterLvl = Math.min(1, Number(M.masterMeter || 0));
  vizRuntime.phase += 0.04 + masterLvl * 0.14;

  if (ui.viz_mode === 'scope') {
    g.fillStyle = '#031018';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60, 140, 180, 0.14)';
    g.lineWidth = 1;
    for (let gx = 40; gx < w; gx += 40) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, h); g.stroke(); }
    for (let gy = 40; gy < h; gy += 40) { g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke(); }
  } else {
    let drewPhoto = false;
    if (ui.viz_mode === 'photo') {
      const img = vizRuntime.photoImgCache.get(ui.viz_photo);
      if (img && img.complete && img.naturalWidth > 0) {
        const zoom = 1.0 + masterLvl * 0.08;
        const dw = w * zoom, dh = h * zoom;
        g.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
        drewPhoto = true;
      }
    }
    const X = window.S88Vse;
    if (X && X.ready() && vizRuntime.vseStarted) {
      if (nowMs - vizRuntime.lastVseTickMs >= 32) {
        vizRuntime.lastVseTickMs = nowMs;
        const s = song();
        X.master(X.MS.TEMPO, Math.round(((s && s.bpm) || 120) * 100));
        X.set(0, X.P.LEVEL, Math.round(clamp(masterLvl * 255, 0, 255)));
        if (masterLvl > 0.12) X.noteOn(0, 48 + Math.round(masterLvl * 24), Math.round(masterLvl * 127));
        X.tick();
      }
      const rgba = X.rgba(false);
      if (rgba && rgba.length >= w * h * 4) {
        if (!vizRuntime.vseOff) {
          vizRuntime.vseOff = document.createElement('canvas');
          vizRuntime.vseOff.width = w;
          vizRuntime.vseOff.height = h;
          vizRuntime.vseImg = vizRuntime.vseOff.getContext('2d').createImageData(w, h);
        }
        vizRuntime.vseImg.data.set(rgba.subarray(0, w * h * 4));
        vizRuntime.vseOff.getContext('2d').putImageData(vizRuntime.vseImg, 0, 0);
        if (drewPhoto) {
          g.save();
          g.globalCompositeOperation = 'screen';
          g.globalAlpha = 0.55;
          g.drawImage(vizRuntime.vseOff, 0, 0);
          g.restore();
        } else {
          g.drawImage(vizRuntime.vseOff, 0, 0);
        }
      }
    } else if (!drewPhoto) {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#07142b');
      grad.addColorStop(0.5, '#19103c');
      grad.addColorStop(1, '#082633');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
  }

  if (ui.viz_mode === 'scope' || ui.viz_scope_ov) {
    if (bins && bins.length) {
      const bars = 32;
      const bw = w / bars;
      for (let i = 0; i < bars; ++i) {
        const v = (bins[i * 4] || 0) / 255;
        const bh = v * (ui.viz_mode === 'scope' ? h * 0.72 : h * 0.34);
        g.fillStyle = i % 2 === 0 ? 'rgba(85, 221, 255, 0.58)' : 'rgba(255, 187, 51, 0.52)';
        g.fillRect(i * bw + 1, h - bh, Math.max(2, bw - 2), bh);
      }
    }
    if (samples && samples.length) {
      g.strokeStyle = '#99ff66';
      g.lineWidth = ui.viz_mode === 'scope' ? 2.0 : 1.5;
      g.beginPath();
      const step = Math.max(1, Math.floor(samples.length / w));
      const amp = ui.viz_mode === 'scope' ? h * 0.42 : h * 0.26;
      for (let x = 0; x < w; ++x) {
        const v = clamp(samples[x * step] || 0, -1, 1);
        const y = h * 0.5 - v * amp;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }

  if (ui.viz_scan) {
    g.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < h; y += 2) g.fillRect(0, y, w, 1);
  }
}

// ======================================================================= DUAL CPU & SILICON MONITOR

const cpuMon = {
  lastCpu: null,
  lastBudget: null,
  hist: [],
  lateAll: 0,
  lateAt: 0,
  peakHold: 0,
  pollAt: 0,
  budgetAt: 0,
  waitingCpu: false,
  waitingBudget: false,
  domAt: 0,
  stolenPrev: [],
  stolenAt: [],
  uiPerf: { frames: 0, secAt: 0, fps: 0, workMs: 0, avgMs: 0, busyPct: 0 },
};

const cpuSum = arr => Array.isArray(arr) ? arr.reduce((a, b) => a + (Number(b) || 0), 0) : 0;
const cpuWinMs = r => Math.max(1e-6, (Number(r && r.seconds) || 1) * 1000);
const cpuPct = (r, ms) => (100 * (Number(ms) || 0)) / cpuWinMs(r);
const cpuHostLoad = r => (r && r.worklet && r.worklet.blocks)
  ? (100 * Number(r.worklet.ms || 0)) / Math.max(1e-6, r.worklet.blocks * (Number(r.blockMs) || 2.667))
  : cpuPct(r, r && r.total);
const cpuHostPeak = r => (100 * Math.max(Number(r && r.peak) || 0, (r && r.worklet ? Number(r.worklet.peak) || 0 : 0))) / Math.max(1e-6, Number(r && r.blockMs) || 2.667);
const cpuHostLate = r => (r && r.worklet && r.worklet.blocks) ? (Number(r.worklet.late) || 0) : (Number(r && r.late) || 0);
const cpuHeatClass = v => (v < 50 ? 'heat-ok' : (v < 80 ? 'heat-warn' : 'heat-hot'));
const cpuFmtPct = v => {
  const n = Math.max(0, Number(v) || 0);
  return (n < 10 ? n.toFixed(1) : String(Math.round(n))) + '%';
};
const cpuFmtBytes = b => (M.bytesText ? M.bytesText(b || 0) : ((Number(b) || 0) / 1048576).toFixed(1) + ' MB');

function pollCpuAndBudget(nowMs, force) {
  if (!M.call) return;
  if (!cpuMon.waitingCpu && (force || nowMs - cpuMon.pollAt >= 1000)) {
    cpuMon.pollAt = nowMs;
    cpuMon.waitingCpu = true;
    Promise.resolve(M.call('cpu')).then(r => {
      cpuMon.waitingCpu = false;
      if (!r || typeof r !== 'object') return;
      cpuMon.lastCpu = r;
      if (r.ready) {
        const lVal = cpuHostLoad(r);
        const pVal = cpuHostPeak(r);
        const lateN = cpuHostLate(r);
        cpuMon.lateAll += lateN;
        if (lateN > 0) cpuMon.lateAt = performance.now();
        if (pVal > cpuMon.peakHold) cpuMon.peakHold = pVal;
        const sNow = song();
        const exTier = clamp(Math.round((sNow && sNow.machine && sNow.machine.expanded) || 0), 0, 2);
        const poolMax = Number((M.status && M.status.slotsMax) || r.pool || (exTier >= 2 ? 2048 : (exTier === 1 ? 512 : 256))) || 256;
        const slotsNow = Number((M.status && M.status.slots != null) ? M.status.slots : (r.slots || 0)) || 0;
        const chipPct = clamp((100 * slotsNow) / Math.max(1, poolMax), 0, 100);
        cpuMon.hist.push({ load: lVal, peak: pVal, chip: chipPct });
        if (cpuMon.hist.length > 60) cpuMon.hist.shift();
      }
    }, () => { cpuMon.waitingCpu = false; });
  }
  if (!cpuMon.waitingBudget && (force || (ui.cpu_open && nowMs - cpuMon.budgetAt >= 2500) || (!cpuMon.lastBudget && nowMs - cpuMon.budgetAt >= 2500))) {
    cpuMon.budgetAt = nowMs;
    cpuMon.waitingBudget = true;
    Promise.resolve(M.call('budget')).then(b => {
      cpuMon.waitingBudget = false;
      if (b && typeof b === 'object') cpuMon.lastBudget = b;
    }, () => { cpuMon.waitingBudget = false; });
  }
}

function computeChipStats(s) {
  const st = M.status || {};
  const r = cpuMon.lastCpu && cpuMon.lastCpu.ready ? cpuMon.lastCpu : null;
  const exTier = clamp(Math.round((s && s.machine && s.machine.expanded) || 0), 0, 2);
  const ex = exTier > 0;
  const tierLabel = exTier >= 2 ? 'ULTRA' : (exTier === 1 ? 'EXPANDED' : 'PERIOD');
  const pool = Number(st.slotsMax || (cpuMon.lastBudget && cpuMon.lastBudget.pool) || (r && r.pool) || (exTier >= 2 ? 2048 : (exTier === 1 ? 512 : 256))) || 256;
  const slots = Number(st.slots != null ? st.slots : (r ? r.slots : 0)) || 0;
  const slotsPeak = Number(r ? r.slotsPeak : slots) || slots;
  const isdPct = clamp((100 * slots) / Math.max(1, pool), 0, 100);
  const stolenArr = Array.isArray(st.stolen) ? st.stolen : [];
  const stolenTotal = stolenArr.reduce((a, b) => a + (Number(b) || 0), 0);

  let activeVoices = 0;
  if (Array.isArray(M.activity)) {
    for (let t = 0; t < M.activity.length; t++) {
      const a = M.activity[t];
      if (!a) continue;
      for (let v = 0; v < a.length; v++) {
        if ((Number(a[v]) || 0) > 0.005) activeVoices++;
      }
    }
  }

  // Neural9 coprocessor: scan tracks/ops/kits for active cores & instances
  const tracks = (s && Array.isArray(s.tracks)) ? s.tracks : [];
  const coreCfg = new Array(SPL.meta.n9Cores.length).fill(0);
  const coreFire = new Array(SPL.meta.n9Cores.length).fill(0);
  let n9Instances = 0;
  let n9ActiveTracks = 0;
  let n9SoundingSlots = 0;
  let dspInserts = 0;
  let dspActiveTracks = 0;
  let mxaUnmuted = 0;
  let mxaEqOn = 0;
  let mxaDynActive = 0;
  const mixDyn = (st.mix && Array.isArray(st.mix.dyn)) ? st.mix.dyn : [];

  const markCore = (c, isFiring) => {
    const ci = Number(c);
    if (ci >= 0 && ci < coreCfg.length) {
      coreCfg[ci] = 1;
      if (isFiring) coreFire[ci] = 1;
    }
  };
  const coreFromOp = op => {
    if (!op || !op.type || op.type === 'OFF' || op.type === 'MANGLE') return null;
    // Native programs and custom graphs count as instances too. Only A/B
    // programs have selectable core ids. Never guess one from a patch name.
    const cores = [];
    if (op.type !== 'BUILT' || !Array.isArray(op.inst?.parts)) return cores;
    for (const part of op.inst.parts) {
      if (part.kind !== 'ddsp') continue;
      const p = part.set || part.params || {};
      cores.push(p.pcmA >= 0 ? 9 : Math.round(p.coreA || 0));
      if ((op.pos ?? p.morph ?? 0) > 0) cores.push(p.pcmB >= 0 ? 9 : Math.round(p.coreB || 0));
    }
    return cores;
  };

  for (let ti = 0; ti < tracks.length; ti++) {
    const tr = tracks[ti];
    if (!tr) continue;
    const meter = Number((M.meters && M.meters[ti]) || 0);
    const tSlots = Number((M.pool && M.pool[ti]) || 0);
    const isFiring = meter > 0.008 || tSlots > 0;
    let trHasN9 = false;
    if (tr.mode === 3 && Array.isArray(tr.kit)) {
      for (let pi = 0; pi < Math.min(8, tr.kit.length); pi++) {
        const kp = tr.kit[pi];
        if (!kp) continue;
        const ops = Array.isArray(kp.ops) ? kp.ops : [];
        let padN9 = false;
        for (const op of ops) {
          const cs = coreFromOp(op);
          if (cs) {
            padN9 = true;
            for (const c of cs) markCore(c, isFiring);
          }
        }
        if (padN9) { n9Instances++; trHasN9 = true; }
      }
    } else if (tr.patch && Array.isArray(tr.patch.ops)) {
      for (let oi = 0; oi < Math.min(4, tr.patch.ops.length); oi++) {
        const cs = coreFromOp(tr.patch.ops[oi]);
        if (cs) {
          n9Instances++;
          trHasN9 = true;
          for (const c of cs) markCore(c, isFiring);
        }
      }
    }
    if (trHasN9) {
      n9ActiveTracks++;
      if (isFiring) n9SoundingSlots += Math.max(1, tSlots);
    }
    if (Array.isArray(tr.inserts)) {
      let trIns = 0;
      for (const ins of tr.inserts) {
        if (ins && ins.on !== false && ins.type && ins.type !== 'OFF') trIns++;
      }
      if (trIns > 0) {
        dspInserts += trIns;
        if (isFiring) dspActiveTracks++;
      }
    }
    if (!tr.mute) mxaUnmuted++;
    if (tr.eq && tr.eq.on !== false) mxaEqOn++;
    if (Math.abs(Number(mixDyn[ti]) || 0) > 0.1) mxaDynActive++;
  }

  let dspSends = 0;
  const fxList = (s && Array.isArray(s.fx)) ? s.fx : ((s && Array.isArray(s.sends)) ? s.sends : []);
  for (const sd of fxList) {
    if (sd && sd.type && sd.type !== 'OFF') dspSends++;
  }
  const n9Pct = clamp(Math.round(n9Instances * 1.8 + n9SoundingSlots * 2.2), 0, 100);
  const dspRealPct = r ? cpuPct(r, (r.sends || 0) + cpuSum(r.inserts)) : 0;
  const dspPct = clamp(Math.round(Math.max(dspRealPct * 2.2, (dspInserts * 4 + dspSends * 9) * (isPlaying() ? 1 : 0.45) + dspActiveTracks * 4)), 0, 100);
  const limDb = (st.mix && st.mix.limiter != null) ? Number(st.mix.limiter) : 0;
  const lufsM = (st.mix && st.mix.lufsM != null) ? Number(st.mix.lufsM) : -100;
  const mxaPct = clamp(Math.round(mxaUnmuted * 4 + mxaEqOn * 2 + mxaDynActive * 6 + Math.min(25, Math.abs(limDb) * 4) + (isPlaying() ? 10 : 3)), 0, 100);

  let vse = { active: false, pct: 0, text: 'STANDBY' };
  const X = window.S88Vse;
  if (X && typeof X.ready === 'function' && X.ready() && typeof X.stats === 'function') {
    const vst = X.stats();
    const budget = Math.max(1, Number(vst.budget) || 1);
    const pct = clamp(Math.round((100 * (Number(vst.cost) || 0)) / budget), 0, 100);
    vse = { active: true, pct, text: `frame ${vst.frame || 0} · ${vst.cost || 0}/${budget} cyc · VRAM ${cpuFmtBytes(vst.vram || 0)}` };
  }

  return {
    pool, ex, tierLabel, slots, slotsPeak, isdPct, stolenTotal, activeVoices,
    coreCfg, coreFire, n9Instances, n9ActiveTracks, n9Pct,
    dspInserts, dspSends, dspPct,
    mxaUnmuted, mxaEqOn, mxaPct, limDb, lufsM,
    vse,
  };
}

function drawCpuHistory(cvs) {
  if (!cvs) return;
  const g = cvs.getContext('2d');
  if (!g) return;
  const w = cvs.width, h = cvs.height;
  const isPx = document.body && document.body.classList.contains('pixel');
  g.clearRect(0, 0, w, h);
  g.fillStyle = isPx ? '#161622' : '#090b10';
  g.fillRect(0, 0, w, h);

  // Horizontal guide grid (25 / 50 / 75 / 100%)
  g.strokeStyle = isPx ? 'rgba(130, 145, 190, 0.22)' : 'rgba(148, 163, 184, 0.16)';
  g.lineWidth = 1;
  for (let p = 25; p <= 75; p += 25) {
    const y = Math.round(h - (p / 100) * (h - 6) - 3) + 0.5;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }

  const hist = cpuMon.hist;
  if (!hist.length) {
    g.fillStyle = isPx ? '#8b93ad' : '#64748b';
    g.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.textAlign = 'center';
    g.fillText('Press Play to record live Audio Thread CPU history', w / 2, h / 2 + 4);
    g.textAlign = 'left';
    return;
  }

  const nMax = 60;
  const xFor = i => (w - 4) * ((nMax - hist.length + i) / Math.max(1, nMax - 1)) + 2;
  const yFor = v => h - 3 - (clamp(v, 0, 100) / 100) * (h - 8);

  // Chip slots % curve (cyan dashed/thin)
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1.4;
  g.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xFor(i), y = yFor(hist[i].chip || 0);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // Host load filled area
  const lastLoad = hist[hist.length - 1].load || 0;
  const loadCol = lastLoad < 50 ? '#34d399' : (lastLoad < 80 ? '#fbbf24' : '#f87171');
  const fillCol = lastLoad < 50 ? 'rgba(52, 211, 153, 0.22)' : (lastLoad < 80 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(248, 113, 113, 0.26)');
  g.beginPath();
  g.moveTo(xFor(0), h - 2);
  for (let i = 0; i < hist.length; i++) g.lineTo(xFor(i), yFor(hist[i].load || 0));
  g.lineTo(xFor(hist.length - 1), h - 2);
  g.closePath();
  g.fillStyle = fillCol;
  g.fill();

  g.strokeStyle = loadCol;
  g.lineWidth = 1.8;
  g.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xFor(i), y = yFor(hist[i].load || 0);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // Peak line (amber)
  g.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xFor(i), y = yFor(hist[i].peak || 0);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // Right-edge scale hint
  g.fillStyle = 'rgba(226, 232, 240, 0.55)';
  g.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.fillText('100%', 4, 10);
  g.fillText('50%', 4, Math.round(h / 2) + 2);
}

function setHeatBar(el, pctVal, baseCls) {
  if (!el) return;
  el.style.width = clamp(pctVal, 0, 100).toFixed(1) + '%';
  el.className = baseCls + ' ' + cpuHeatClass(pctVal);
}

function updateCpuMonitorDom(nowMs, force) {
  if (!force && nowMs - cpuMon.domAt < 150) return;
  cpuMon.domAt = nowMs;
  pollCpuAndBudget(nowMs, false);

  const s = song();
  const r = (cpuMon.lastCpu && cpuMon.lastCpu.ready) ? cpuMon.lastCpu : null;
  const load = r ? cpuHostLoad(r) : 0;
  const peak = r ? cpuHostPeak(r) : 0;
  const ch = computeChipStats(s);

  // ---- Compact bottom bar strip
  const hv = document.querySelector('[data-cpu="host-val"]');
  if (hv) hv.textContent = r ? cpuFmtPct(load) : 'IDLE';
  const hb = document.querySelector('[data-cpu="host-bar"]');
  setHeatBar(hb, r ? load : 0, 'cpu-mini-fill');
  const hp = document.querySelector('[data-cpu="host-peak"]');
  if (hp) {
    hp.style.left = clamp(r ? Math.max(peak, cpuMon.peakHold) : 0, 0, 100).toFixed(1) + '%';
    hp.style.opacity = r ? '1' : '0';
  }
  const hl = document.querySelector('[data-cpu="host-late"]');
  if (hl) {
    hl.classList.toggle('on', cpuMon.lateAll > 0);
    hl.title = cpuMon.lateAll > 0 ? `${cpuMon.lateAll} late audio block(s) since page load` : 'Zero late audio blocks';
  }
  const cv = document.querySelector('[data-cpu="chip-val"]');
  if (cv) cv.textContent = `${ch.slots}/${ch.pool}`;
  const cb = document.querySelector('[data-cpu="chip-bar"]');
  if (cb) cb.style.width = clamp(ch.isdPct, 0, 100).toFixed(1) + '%';

  const setLed = (id, on, hot) => {
    const el = document.querySelector(`[data-cpu-led="${id}"]`);
    if (!el) return;
    el.classList.toggle('on', !!on);
    el.classList.toggle('hot', !!hot);
  };
  setLed('n9', ch.n9Instances > 0, ch.coreFire.some(Boolean));
  setLed('isd', ch.slots > 0, ch.isdPct >= 75);
  setLed('dsp', ch.dspInserts > 0 || ch.dspSends > 0, ch.dspPct >= 55 && isPlaying());
  setLed('mxa', ch.mxaUnmuted > 0, Math.abs(ch.limDb) > 0.5);

  if (!ui.cpu_open) return;

  // ---- Modal Header
  const eb = document.querySelector('[data-cpu-m="engine-badge"]');
  if (eb) eb.textContent = M.backend === 'web' ? 'WASM · AudioWorklet' : 'Native C++ · Audio Thread';
  const vd = document.querySelector('[data-cpu-m="verdict"]');
  if (vd) {
    if (!r) { vd.textContent = 'IDLE · START PLAY'; vd.className = 'cpu-verdict-pill'; }
    else if (cpuMon.lateAll > 0 && performance.now() - cpuMon.lateAt < 10000) {
      vd.textContent = `XRUN · ${cpuMon.lateAll} LATE`; vd.className = 'cpu-verdict-pill heat-hot';
    } else if (load < 35 && peak < 65) {
      vd.textContent = 'HEALTHY HEADROOM'; vd.className = 'cpu-verdict-pill heat-ok';
    } else if (load < 65 && peak < 90) {
      vd.textContent = 'MODERATE LOAD'; vd.className = 'cpu-verdict-pill heat-warn';
    } else {
      vd.textContent = 'HIGH CPU LOAD'; vd.className = 'cpu-verdict-pill heat-hot';
    }
  }

  // ---- Left Column: Real Host CPU
  const hlNum = document.querySelector('[data-cpu-m="host-load"]');
  if (hlNum) {
    hlNum.textContent = r ? cpuFmtPct(load) : 'IDLE';
    hlNum.className = 'cpu-hero-num ' + (r ? cpuHeatClass(load) : '');
  }
  const hpkNum = document.querySelector('[data-cpu-m="host-peak"]');
  if (hpkNum) hpkNum.textContent = r ? `${cpuFmtPct(peak)} / ${cpuFmtPct(cpuMon.peakHold)}` : '—';
  const hltNum = document.querySelector('[data-cpu-m="host-late"]');
  if (hltNum) {
    hltNum.textContent = String(cpuMon.lateAll);
    hltNum.className = 'cpu-kpi-val' + (cpuMon.lateAll > 0 ? ' heat-hot' : '');
  }
  const ufps = document.querySelector('[data-cpu-m="ui-fps"]');
  if (ufps) ufps.textContent = cpuMon.uiPerf.fps > 0 ? `${Math.round(cpuMon.uiPerf.fps)} · ${cpuMon.uiPerf.avgMs.toFixed(1)}ms` : '—';

  setHeatBar(document.querySelector('[data-cpu-m="host-bar"]'), r ? load : 0, 'cpu-bar-fill');
  const hpm = document.querySelector('[data-cpu-m="host-peak-mark"]');
  if (hpm) {
    hpm.style.left = clamp(r ? cpuMon.peakHold : 0, 0, 100).toFixed(1) + '%';
    hpm.style.opacity = r ? '1' : '0';
  }

  drawCpuHistory(document.getElementById('cpu-hist-cvs'));

  const voicesMs = r ? cpuSum(r.voices) : 0;
  const deskMs = r ? (cpuSum(r.inserts) + (Number(r.strips) || 0) + (Number(r.groups) || 0)) : 0;
  const sendsMs = r ? (Number(r.sends) || 0) : 0;
  const masterMs = r ? (Number(r.master) || 0) : 0;
  const seqMs = r ? Math.max(0, (Number(r.total) || 0) - (voicesMs + deskMs + sendsMs + masterMs)) : 0;
  const workletMs = (r && r.worklet && r.worklet.blocks)
    ? Math.max(0, Number(r.worklet.ms || 0) - (Number(r.total) || 0) * r.worklet.blocks / Math.max(1, r.blocks))
    : 0;
  const stageMs = [voicesMs, deskMs, sendsMs, masterMs, seqMs, workletMs];
  const stageWin = r ? cpuWinMs(r) : 1000;
  for (let i = 0; i < 6; i++) {
    const sp = r ? (i === 5 && r.worklet && r.worklet.blocks
      ? (100 * stageMs[i]) / Math.max(1e-6, r.worklet.blocks * (Number(r.blockMs) || 2.667))
      : (100 * stageMs[i]) / stageWin) : 0;
    setHeatBar(document.querySelector(`[data-cpu-stage-bar="${i}"]`), sp, 'cpu-bar-fill');
    const sv = document.querySelector(`[data-cpu-stage-val="${i}"]`);
    if (sv) sv.textContent = r ? cpuFmtPct(sp) : '—';
  }

  // Track real CPU list
  const hostTrEl = document.getElementById('cpu-host-tracks');
  if (hostTrEl && s && Array.isArray(s.tracks)) {
    const rows = s.tracks.map((tr, ti) => {
      const ms = r ? ((Number(r.voices && r.voices[ti]) || 0) + (Number(r.inserts && r.inserts[ti]) || 0)) : 0;
      const p = r ? cpuPct(r, ms) : 0;
      return { ti, name: (tr && tr.name) || `Track ${ti + 1}`, p };
    }).sort((a, b) => b.p - a.p);
    hostTrEl.innerHTML = rows.map(row => {
      const col = trackCol(row.ti);
      const cls = cpuHeatClass(row.p);
      return `<div class="cpu-tr-row"><span class="cpu-tr-dot" style="background:${col}"></span><span class="cpu-tr-name">${escHtml(row.name)}</span><span class="cpu-bar-track"><span class="cpu-bar-fill ${cls}" style="width:${clamp(row.p * 2, 0, 100).toFixed(1)}%"></span></span><span class="cpu-tr-val">${r ? cpuFmtPct(row.p) : '—'}</span></div>`;
    }).join('');
  }

  // Host runtime specs
  const specsEl = document.getElementById('cpu-host-specs');
  if (specsEl) {
    const nav = (typeof navigator !== 'undefined') ? navigator : {};
    const ac = (window.S88Web && typeof window.S88Web.context === 'function') ? window.S88Web.context() : null;
    const lat = (ac && ac.baseLatency != null) ? `${Math.round(1000 * (ac.baseLatency + (ac.outputLatency || 0)))} ms` : 'Host';
    const sr = (r && r.sampleRate) || (M.sampleRate ? M.sampleRate() : 48000);
    const blk = (r && r.block) || 128;
    const blkMs = r && r.blockMs ? `${Number(r.blockMs).toFixed(2)} ms` : `${(blk * 1000 / sr).toFixed(2)} ms`;
    const slowCmd = (r && r.worklet && r.worklet.slow) ? `${r.worklet.slow.cmd} (${r.worklet.slow.ms} ms)` : 'None';
    const specs = [
      ['Sample Rate', `${sr} Hz · ${blk} smp (${blkMs})`],
      ['Output Latency', lat],
      ['WASM Heap', r && r.heap ? cpuFmtBytes(r.heap) : 'Native'],
      ['Clock', (r && r.clock) || 'steady_clock'],
      ['Slowest Call', slowCmd],
      ['Host Cores', `${nav.hardwareConcurrency || '?'}${nav.deviceMemory ? ` · ${nav.deviceMemory} GB` : ''} · ${window.devicePixelRatio || 1}×`],
    ];
    specsEl.innerHTML = specs.map(([k, v]) => `<div class="cpu-spec"><span class="cpu-spec-k">${escHtml(k)}</span><span class="cpu-spec-v">${escHtml(v)}</span></div>`).join('');
  }

  // ---- Right Column: Fake Stellate 88 Hardware Chips
  const isdSlotsEl = document.querySelector('[data-cpu-m="isd-slots"]');
  if (isdSlotsEl) isdSlotsEl.textContent = `${ch.slots} / ${ch.pool}`;
  const isdPkEl = document.querySelector('[data-cpu-m="isd-peak"]');
  if (isdPkEl) isdPkEl.textContent = String(ch.slotsPeak);
  const isdStEl = document.querySelector('[data-cpu-m="isd-stolen"]');
  if (isdStEl) {
    isdStEl.textContent = String(ch.stolenTotal);
    isdStEl.className = 'cpu-kpi-val' + (ch.stolenTotal > 0 ? ' heat-warn' : '');
  }
  const isdVxEl = document.querySelector('[data-cpu-m="isd-voices"]');
  if (isdVxEl) isdVxEl.textContent = String(ch.activeVoices);
  const isdBar = document.querySelector('[data-cpu-m="isd-bar"]');
  if (isdBar) {
    isdBar.style.width = clamp(ch.isdPct, 0, 100).toFixed(1) + '%';
    isdBar.className = 'cpu-bar-fill ' + (ch.isdPct >= 85 ? 'heat-hot' : (ch.isdPct >= 60 ? 'heat-warn' : 'chip'));
  }
  const sabEl = document.querySelector('[data-cpu-m="sab-status"]');
  if (sabEl) {
    const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 1;
    const iso = !!(typeof window !== 'undefined' && window.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined');
    sabEl.textContent = `${cores} cores · SAB ${iso ? 'READY (COOP/COEP)' : 'OFF (plain HTTP)'}`;
    sabEl.className = 'cpu-stage-val ' + (iso ? 'heat-ok' : 'heat-warn');
  }

  const updateChipCard = (id, pctVal, subTxt, barCls) => {
    const ve = document.querySelector(`[data-cpu-chip-val="${id}"]`);
    if (ve) ve.textContent = `${Math.round(pctVal)}%`;
    const be = document.querySelector(`[data-cpu-chip-bar="${id}"]`);
    if (be) { be.style.width = clamp(pctVal, 0, 100).toFixed(1) + '%'; be.className = 'cpu-bar-fill ' + barCls; }
    const se = document.querySelector(`[data-cpu-chip-sub="${id}"]`);
    if (se) se.textContent = subTxt;
  };
  const cfgCount = ch.coreCfg.reduce((a, b) => a + b, 0);
  const fireNames = SPL.meta.n9Cores.map(c => c.tag).filter((_, i) => ch.coreFire[i]);
  updateChipCard('n9', ch.n9Pct,
    `${ch.n9Instances} inst · ${ch.n9ActiveTracks} tracks · ${cfgCount}/${ch.coreCfg.length} cores${fireNames.length ? ' · firing ' + fireNames.join(' ') : ''}`, 'n9');
  for (let ci = 0; ci < ch.coreCfg.length; ci++) {
    const ce = document.querySelector(`[data-cpu-n9-core="${ci}"]`);
    if (!ce) continue;
    ce.classList.toggle('configured', !!ch.coreCfg[ci]);
    ce.classList.toggle('firing', !!ch.coreFire[ci]);
  }
  updateChipCard('isd', ch.isdPct,
    `${ch.slots} of ${ch.pool} slots (${ch.tierLabel}) · ${ch.activeVoices} active voices`,
    ch.isdPct >= 85 ? 'heat-hot' : (ch.isdPct >= 60 ? 'heat-warn' : 'chip'));
  const nSub = (s && Array.isArray(s.groups)) ? s.groups.length : 0;
  const dspCards = 1 + nSub;
  updateChipCard('dsp', ch.dspPct,
    `${dspCards} DSP-88 card(s) (${dspCards * 1536} cyc) · ${ch.dspInserts} ins · ${ch.dspSends}/3 sends`, 'chip');
  updateChipCard('mxa', ch.mxaPct,
    `${ch.mxaUnmuted} strips · ${ch.mxaEqOn} EQ · LIM ${ch.limDb.toFixed(1)} dB${ch.lufsM > -90 ? ` · ${ch.lufsM.toFixed(1)} LUFS` : ''}`, 'chip');
  updateChipCard('vse', ch.vse.pct, ch.vse.text, ch.vse.active ? 'n9' : 'chip');

  // ROM / RAM / DISK banks
  const bud = cpuMon.lastBudget || {};
  const setMem = (id, used, cap) => {
    const ve = document.querySelector(`[data-cpu-mem-val="${id}"]`);
    const be = document.querySelector(`[data-cpu-mem-bar="${id}"]`);
    if (!cap) {
      if (ve) ve.textContent = id === 'disk' ? 'NO CARD' : '—';
      if (be) be.style.width = '0%';
      return;
    }
    const p = clamp((100 * (used || 0)) / Math.max(1, cap), 0, 100);
    if (ve) ve.textContent = `${cpuFmtBytes(used)} / ${cpuFmtBytes(cap)}`;
    const barCls = id === 'rom' ? 'chip' : (p >= 85 ? 'heat-hot' : (p >= 65 ? 'heat-warn' : 'chip'));
    if (be) { be.style.width = p.toFixed(1) + '%'; be.className = 'cpu-bar-fill ' + barCls; }
  };
  setMem('rom', bud.romUsed || 0, bud.rom || (16 << 20));
  setMem('ram', bud.ramUsed || 0, bud.ram || (ch.ex ? (8 << 20) : (2 << 20)));
  setMem('disk', bud.diskUsed || 0, bud.disk || 0);

  // Per-track ISD-88 slots
  const chipTrEl = document.getElementById('cpu-chip-tracks');
  if (chipTrEl && s && Array.isArray(s.tracks)) {
    const tNow = performance.now();
    chipTrEl.innerHTML = s.tracks.map((tr, ti) => {
      const col = trackCol(ti);
      const nm = (tr && tr.name) || `Track ${ti + 1}`;
      const sl = Number((M.pool && M.pool[ti]) || 0);
      const stolenFlash = (tNow - (cpuMon.stolenAt[ti] || -1e9)) < 450;
      const pctW = clamp((100 * sl) / Math.max(1, ch.pool / 4), 0, 100);
      return `<div class="cpu-tr-row${stolenFlash ? ' stolen' : ''}"><span class="cpu-tr-dot" style="background:${col}"></span><span class="cpu-tr-name">${escHtml(nm)}</span><span class="cpu-bar-track"><span class="cpu-bar-fill ${stolenFlash ? 'heat-hot' : 'chip'}" style="width:${pctW.toFixed(1)}%"></span></span><span class="cpu-tr-val">${sl} sl${stolenFlash ? '!' : ''}</span></div>`;
    }).join('');
  }
}

const TRACK_COLS = ['#ff6633', '#ffbb22', '#99dd44', '#33ccbb', '#55aaff', '#8877ff', '#cc66ee', '#ff77bb'];
function trackCol(ti) { return TRACK_COLS[((ti | 0) % 8 + 8) % 8]; }
function escHtml(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const prevTrackWidth = {};
const N9_LFO_SRCS = [2, 3, 12, 13]; // Synth.cpp src[]
const N9_MAT_MODES = [
  { v: 0, tag: 'OFF', name: 'Off' },
  { v: 1, tag: 'FM',  name: 'Phase FM' },
  { v: 2, tag: 'RNG', name: 'Ring Mod' },
  { v: 3, tag: 'SUB', name: 'Subtract' },
  { v: 4, tag: 'EXC', name: 'Excite' },
  { v: 5, tag: 'FLD', name: 'Wavefold' },
  { v: 6, tag: 'MSK', name: 'Env Mask' },
];
let n9MatPopState = null;

function setN9MatrixEntry(trackIdx, src, dst, mode, amt, quiet = false) {
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr || !tr.patch || src === dst) return;
  const sr = clamp(Math.round(src), 0, 3);
  const ds = clamp(Math.round(dst), 0, 3);
  const mm = clamp(Math.round(mode), 0, 6);
  const ma = clamp(Math.round(amt), -100, 100);
  const cur = Array.isArray(tr.patch.n9Mat) ? tr.patch.n9Mat.filter(e => Array.isArray(e) && e.length >= 4 && !(e[0] === sr && e[1] === ds) && e[0] !== e[1]) : [];
  if (mm > 0 && ma !== 0) cur.push([sr, ds, mm, ma]);
  const ops = [O.set(['tracks', trackIdx, 'patch', 'n9Mat'], cur.slice(0, 12))];
  const opts = { label: 'N9 MATRIX V' + (sr + 1) + '→V' + (ds + 1), merge: 'n9mat:' + trackIdx + ':' + sr + ':' + ds };
  if (quiet) dispatchQuiet(ops, opts);
  else Doc.dispatch(ops, opts);
}

function setPatchModRoute(trackIdx, padIdx, lfoIdx, dstName, amt, quiet = false, fromTrackIdx = null) {
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  const pIdx = padIdx || 0;
  const patch = activePatchFor(tr, pIdx);
  if (!patch) return false;
  const validDst = (typeof M !== 'undefined' && typeof M.destId === 'function') ? M.destId(dstName) : dstName;
  if (!validDst || validDst === 'OFF') {
    console.warn('Ignored unknown modulation destination:', dstName);
    return false;
  }
  const li = clamp(Math.round(lfoIdx), 0, 3);
  const src = N9_LFO_SRCS[li];
  const a = clamp(Math.round(amt), -100, 100);
  const cur = Array.isArray(patch.mod) ? clone(patch.mod) : [];
  const idx = cur.findIndex(r => r && r.dst === validDst);
  const lfoWasUnused = !cur.some(r => r && r.src === src && r.amt);
  if (a === 0) {
    if (idx >= 0) cur.splice(idx, 1);
  } else if (idx >= 0) {
    cur[idx].src = src;
    cur[idx].amt = a;
  } else {
    const slot=cur.findIndex(r=>!r?.src||r.dst==='OFF');
    if(slot<0 && cur.length>=M.MAX_ROUTES)return false;
    cur[slot<0?cur.length:slot]={src,dst:validDst,amt:a,via:0};
  }
  const base = tr.mode === 3 ? ['tracks', trackIdx, 'kit', pIdx] : ['tracks', trackIdx, 'patch'];
  const ops = [O.set(base.concat(['mod']), cur.slice(0, 32))];
  if (a !== 0) {
    const lfos = Array.isArray(patch.lfo) ? clone(patch.lfo) : [];
    while (lfos.length <= li) {
      lfos.push({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0 });
    }
    let lfoDirty = !Array.isArray(patch.lfo) || patch.lfo.length <= li;
    if (fromTrackIdx != null && fromTrackIdx !== trackIdx && lfoWasUnused) {
      const srcTr = s.tracks && s.tracks[fromTrackIdx];
      const srcPatch = activePatchFor(srcTr, srcTr?.mode === 3 ? getTrackSoundState(fromTrackIdx).pad||0 : 0);
      const srcLfo = srcPatch && Array.isArray(srcPatch.lfo) && srcPatch.lfo[li];
      if (srcLfo) {
        lfos[li] = clone(srcLfo);
        lfoDirty = true;
      }
    }
    if (lfos[li] && !(Number(lfos[li].depth) > 0)) {
      lfos[li].depth = 100;
      lfoDirty = true;
    }
    if (lfoDirty) ops.push(O.set(base.concat(['lfo']), lfos));
  }
  const opts = { label: 'MOD → ' + validDst, merge: 'mod:' + trackIdx + ':' + validDst };
  if (quiet) dispatchQuiet(ops, opts);
  else Doc.dispatch(ops, opts);
  return true;
}

function closeN9MatrixPopup() {
  const old = document.getElementById('n9-mat-pop');
  if (old) old.remove();
  n9MatPopState = null;
}

function openN9MatrixPopup(trackIdx, src, dst, anchorEl) {
  closeN9MatrixPopup();
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr || !tr.patch) return;
  const existing = Array.isArray(tr.patch.n9Mat) ? tr.patch.n9Mat.find(e => Array.isArray(e) && e[0] === src && e[1] === dst) : null;
  let curMode = existing ? clamp(Math.round(existing[2]), 0, 6) : 0;
  let curAmt = existing ? clamp(Math.round(existing[3]), -100, 100) : 60;
  const pop = document.createElement('div');
  pop.id = 'n9-mat-pop';
  pop.className = 'n9-mat-pop';
  const hdr = document.createElement('div');
  hdr.className = 'n9-mat-pop-hdr';
  hdr.innerHTML = '<span>V' + (src + 1) + ' → V' + (dst + 1) + '</span>';
  const clsBtn = document.createElement('button');
  clsBtn.type = 'button';
  clsBtn.className = 'n9-mini-btn';
  clsBtn.textContent = '×';
  clsBtn.onclick = closeN9MatrixPopup;
  hdr.appendChild(clsBtn);
  pop.appendChild(hdr);
  const pills = document.createElement('div');
  pills.className = 'n9-mat-pop-modes';
  const amtRow = document.createElement('div');
  amtRow.className = 'n9-mat-pop-amt';
  const dragBar = document.createElement('div');
  dragBar.className = 'n9-mat-dragbar';
  dragBar.setAttribute('role', 'slider');
  dragBar.setAttribute('aria-label', 'Matrix Depth');
  dragBar.setAttribute('aria-valuemin', '-100');
  dragBar.setAttribute('aria-valuemax', '100');
  dragBar.setAttribute('aria-valuenow', String(curAmt));
  const dragFill = document.createElement('div');
  dragFill.className = 'n9-mat-dragbar-fill';
  const dragLbl = document.createElement('span');
  dragLbl.className = 'n9-mat-dragbar-lbl';
  let barDragging = false;
  const syncAmtBar = () => {
    dragBar.setAttribute('aria-valuenow', String(curAmt));
    const pct = Math.abs(curAmt) * 0.5;
    if (curAmt >= 0) {
      dragFill.style.left = '50%';
      dragFill.style.width = pct.toFixed(1) + '%';
    } else {
      dragFill.style.left = (50 - pct).toFixed(1) + '%';
      dragFill.style.width = pct.toFixed(1) + '%';
    }
    dragFill.classList.toggle('neg', curAmt < 0);
    dragLbl.textContent = barDragging ? ((curAmt > 0 ? '+' : '') + curAmt + '%') : 'DEPTH';
  };
  syncAmtBar();
  const applyBarX = (ev, quiet) => {
    const r = dragBar.getBoundingClientRect();
    const norm = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
    curAmt = clamp(Math.round(norm * 200 - 100), -100, 100);
    if (curMode === 0 && curAmt !== 0) { curMode = 1; refreshBtns(); }
    syncAmtBar();
    setN9MatrixEntry(trackIdx, src, dst, curMode, curAmt, quiet);
  };
  dragBar.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    barDragging = true;
    try { dragBar.setPointerCapture(ev.pointerId); } catch (_) {}
    applyBarX(ev, true);
  });
  dragBar.addEventListener('pointermove', ev => {
    if (!barDragging) return;
    applyBarX(ev, true);
  });
  dragBar.addEventListener('pointerup', ev => {
    if (!barDragging) return;
    barDragging = false;
    try { dragBar.releasePointerCapture(ev.pointerId); } catch (_) {}
    applyBarX(ev, false);
    syncAmtBar();
  });
  dragBar.addEventListener('pointercancel', () => {
    barDragging = false;
    syncAmtBar();
  });
  dragBar.appendChild(dragFill);
  dragBar.appendChild(dragLbl);
  const refreshBtns = () => {
    pills.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.m) === curMode);
    });
  };
  N9_MAT_MODES.forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'n9-mat-mpill m-' + m.tag.toLowerCase();
    b.dataset.m = String(m.v);
    b.title = m.name;
    b.textContent = m.tag;
    b.onclick = () => {
      curMode = m.v;
      if (curMode > 0 && curAmt === 0) { curAmt = 60; syncAmtBar(); }
      refreshBtns();
      setN9MatrixEntry(trackIdx, src, dst, curMode, curMode === 0 ? 0 : curAmt, false);
      previewNote(trackIdx, 60, 420);
    };
    pills.appendChild(b);
  });
  refreshBtns();
  amtRow.appendChild(dragBar);
  pop.appendChild(pills);
  pop.appendChild(amtRow);
  const quick = document.createElement('div');
  quick.className = 'n9-mat-pop-quick';
  [-100, -50, 0, 50, 100].forEach(qv => {
    const qb = document.createElement('button');
    qb.type = 'button';
    qb.className = 'n9-mini-btn';
    qb.textContent = qv > 0 ? '+' + qv : String(qv);
    qb.onclick = () => {
      curAmt = qv;
      syncAmtBar();
      if (qv === 0) curMode = 0;
      else if (curMode === 0) curMode = 1;
      refreshBtns();
      setN9MatrixEntry(trackIdx, src, dst, curMode, curAmt, false);
    };
    quick.appendChild(qb);
  });
  pop.appendChild(quick);
  document.body.appendChild(pop);
  // Clamp strictly inside viewport and above #screen-bottom
  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 200, bottom: 200, right: 240, top: 180 };
  const botEl = document.getElementById('screen-bottom');
  const maxBot = (botEl ? botEl.getBoundingClientRect().top : window.innerHeight) - 8;
  const pw = pop.offsetWidth || 236;
  const ph = pop.offsetHeight || 138;
  const x = clamp(Math.round(rect.left - pw / 2 + (rect.width || 30) / 2), 8, Math.max(8, window.innerWidth - pw - 8));
  let y = Math.round(rect.bottom + 6);
  if (y + ph > maxBot) y = Math.max(8, Math.round(rect.top - ph - 6));
  if (y + ph > maxBot) y = Math.max(8, maxBot - ph);
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  n9MatPopState = { trackIdx, src, dst, pop };
}


const MSEG_PRESETS = {
  pluck:  { pts: [[8, 100, -40], [260, 12, -55], [480, 0, -35]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 300 },
  swell:  { pts: [[1800, 100, -25], [2200, 68, 15], [3500, 0, -30]], sus: 1, ls: -1, le: -1, loop: 'NONE', r: 4200 },
  tail30: { pts: [[40, 100, -50], [2500, 72, -10], [8000, 42, -15], [19000, 0, -35]], sus: 1, ls: -1, le: -1, loop: 'NONE', r: 28000 },
  pulse:  { pts: [[10, 100, 0], [180, 15, -45], [10, 100, 0], [180, 15, -45], [320, 0, -20]], sus: -1, ls: 0, le: 2, loop: 'REPEAT', r: 450 },
  bounce: { pts: [[10, 100, -30], [240, 0, 50], [180, 72, -30], [200, 0, 50], [140, 46, -30], [220, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 220 },
  stair:  { pts: [[15, 100, -85], [320, 70, -85], [320, 42, -85], [320, 18, -85], [450, 0, 0]], sus: -1, ls: -1, le: -1, loop: 'NONE', r: 380 },
};

const LFO_SHAPE_TAGS = M.LFO_SHAPES;
function lfoFreqHz(lfo,bpm) {
  const beats=M._internal.LFO_DIV_BEATS[lfo.div];
  return beats ? (bpm||120)/(60*beats) : .02*2**(12*(lfo.rate??50)/127);
}

// Sample the same shape used by the editor, including custom and cube shapes.
// Document edits replace the LFO object, invalidating only its own table.
const lfoPictures = new WeakMap();
function previewLfo(lfo,phase) {
  let values=lfoPictures.get(lfo);
  if(!values){
    values=M.lfoPicture(lfo,[6,7,12].includes(lfo.shape)?4:1,256);
    lfoPictures.set(lfo,values);
  }
  const value=values[Math.floor((phase-Math.floor(phase))*256)];
  return lfo.uni?(value+1)*.5:value;
}

const LFO_COLORS = ['#38d9ff', '#ffba33', '#cc66ee', '#62dbc2'];

// Real 8-corner trilinear Wavecube sampler from decoded M.TABLE_ROM[cubeIdx].frames
const _wcBufA = new Float32Array(128);
const _wcBufSlice = new Float32Array(128);
function sampleWavecubeFrame(set, x, y, z, outBuf) {
  const nOut = outBuf.length;
  const frames = set && Array.isArray(set.frames) ? set.frames : null;
  if (!frames || !frames.length) {
    for (let i = 0; i < nOut; i++) outBuf[i] = Math.sin((i / nOut) * Math.PI * 2) * 0.7;
    return;
  }
  const d = Array.isArray(set.dims) && set.dims.length >= 3 ? set.dims : [frames.length, 1, 1];
  const nx = Math.max(1, d[0] | 0);
  const ny = Math.max(1, d[1] | 0);
  const nz = Math.max(1, d[2] | 0);
  const fx = clamp(x, 0, 1) * Math.max(0, nx - 1);
  const fy = clamp(y, 0, 1) * Math.max(0, ny - 1);
  const fz = clamp(z, 0, 1) * Math.max(0, nz - 1);
  const x0 = Math.floor(fx), x1 = Math.min(nx - 1, x0 + 1), tx = fx - x0;
  const y0 = Math.floor(fy), y1 = Math.min(ny - 1, y0 + 1), ty = fy - y0;
  const z0 = Math.floor(fz), z1 = Math.min(nz - 1, z0 + 1), tz = fz - z0;
  const getF = (ix, iy, iz) => {
    const idx = Math.min(frames.length - 1, Math.max(0, (iz * ny + iy) * nx + ix));
    return frames[idx];
  };
  const f000 = getF(x0, y0, z0), f100 = getF(x1, y0, z0);
  const f010 = getF(x0, y1, z0), f110 = getF(x1, y1, z0);
  const f001 = getF(x0, y0, z1), f101 = getF(x1, y0, z1);
  const f011 = getF(x0, y1, z1), f111 = getF(x1, y1, z1);
  const srcLen = (f000 && f000.length) || 256;
  for (let i = 0; i < nOut; i++) {
    const si = Math.min(srcLen - 1, Math.floor((i / nOut) * srcLen));
    const c000 = f000 ? (f000[si] || 0) : 0, c100 = f100 ? (f100[si] || 0) : 0;
    const c010 = f010 ? (f010[si] || 0) : 0, c110 = f110 ? (f110[si] || 0) : 0;
    const c001 = f001 ? (f001[si] || 0) : 0, c101 = f101 ? (f101[si] || 0) : 0;
    const c011 = f011 ? (f011[si] || 0) : 0, c111 = f111 ? (f111[si] || 0) : 0;
    const c00 = c000 + (c100 - c000) * tx;
    const c10 = c010 + (c110 - c010) * tx;
    const c01 = c001 + (c101 - c001) * tx;
    const c11 = c011 + (c111 - c011) * tx;
    const c0 = c00 + (c10 - c00) * ty;
    const c1 = c01 + (c11 - c01) * ty;
    outBuf[i] = c0 + (c1 - c0) * tz;
  }
}

function drawAllWavecubeCanvases(nowMs) {
  const nodes = document.querySelectorAll('canvas[data-cube-cvs]');
  if (!nodes.length) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
  nodes.forEach(cvs => {
    const parts = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(parts[0]) || 0;
    const pad = Number(parts[1]) || 0;
    const opIdx = clamp(Number(parts[2]) || 0, 0, 3);
    const cubeIdx = Math.max(0, Number(cvs.getAttribute('data-cube-idx')) || 0);
    const tr = s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const op = patch && Array.isArray(patch.ops) && patch.ops[opIdx];
    if (!op) return;
    const ctx = cvs.getContext && cvs.getContext('2d');
    if (!ctx) return;
    const w = cvs.width || 296;
    const h = cvs.height || 148;
    const opLet = ['A', 'B', 'C', 'D'][opIdx];
    const x0 = clamp((op.posY != null ? Number(op.posY) : 64) / 127, 0, 1);
    const y0 = clamp((op.posZ != null ? Number(op.posZ) : 64) / 127, 0, 1);
    const z0 = clamp((op.damp != null ? Number(op.damp) : 50) / 100, 0, 1);

    // Live phase-synced LFO modulation offset for X, Y, Z
    const lfoOff = (dst, dtSec) => {
      if (!patch || !Array.isArray(patch.mod)) return 0;
      let sum = 0;
      for (const r of patch.mod) {
        if (!r || r.dst !== dst || !r.amt) continue;
        const li = N9_LFO_SRCS.indexOf(r.src);
        if (li < 0) continue;
        const lfo = Array.isArray(patch.lfo) && patch.lfo[li] ? patch.lfo[li] : { shape: 0, rate: 20, depth: 100, uni: 0, div: 0 };
        const hz = lfoFreqHz(lfo, bpm);
        const ph = (((tSec + dtSec) * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;
        const val = previewLfo(lfo, ph);
        const dep = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
        sum += val * (Number(r.amt) / 100) * dep * 0.45;
      }
      return sum;
    };
    const dX = 'OP ' + opLet + ' TABLE Y', dY = 'OP ' + opLet + ' TABLE Z', dZ = 'OP ' + opLet + ' DAMP';
    const xL = clamp(x0 + lfoOff(dX, 0), 0, 1);
    const yL = clamp(y0 + lfoOff(dY, 0), 0, 1);
    const zL = clamp(z0 + lfoOff(dZ, 0), 0, 1);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#030810';
    ctx.fillRect(0, 0, w, h);
    // Subtle vertical divider between 3D cube and real waterfall scope
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(146, 6); ctx.lineTo(146, h - 6); ctx.stroke();

    // ---- LEFT PANE (0..146px): 3D Isometric Wireframe Cube
    const cx = 73, cy = 76, sx = 40, sy = 19, sz = 52;
    const proj = (px, py, pz) => {
      const rx = px - 0.5, ry = py - 0.5, rz = pz - 0.5;
      return [cx + (rx - ry) * sx, cy + (rx + ry) * sy - rz * sz];
    };
    const corners = [
      proj(0,0,0), proj(1,0,0), proj(1,1,0), proj(0,1,0),
      proj(0,0,1), proj(1,0,1), proj(1,1,1), proj(0,1,1),
    ];
    const backEdges = [[0,1],[0,3],[0,4]];
    const frontEdges = [[1,2],[2,3],[4,5],[5,6],[6,7],[7,4],[1,5],[2,6],[3,7]];
    ctx.strokeStyle = 'rgba(56, 130, 175, 0.30)';
    ctx.lineWidth = 1;
    for (const [a, b] of backEdges) {
      ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
    for (const [a, b] of frontEdges) {
      ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
    }
    // Active Z-slice translucent plane
    const zp = [proj(0,0,zL), proj(1,0,zL), proj(1,1,zL), proj(0,1,zL)];
    ctx.fillStyle = 'rgba(56, 217, 255, 0.10)';
    ctx.beginPath();
    ctx.moveTo(zp[0][0], zp[0][1]); ctx.lineTo(zp[1][0], zp[1][1]);
    ctx.lineTo(zp[2][0], zp[2][1]); ctx.lineTo(zp[3][0], zp[3][1]);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 1; ctx.stroke();

    // Axis ticks (X cyan, Y amber, Z violet)
    ctx.font = 'bold 8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#38d9ff'; ctx.fillText('X', corners[1][0] + 4, corners[1][1] + 3);
    ctx.fillStyle = '#fbbf24'; ctx.fillText('Y', corners[3][0] - 10, corners[3][1] + 3);
    ctx.fillStyle = '#c084fc'; ctx.fillText('Z', corners[4][0] - 4, corners[4][1] - 5);

    // Neon phosphor LFO orbit trail
    const trail = [];
    for (let k = 11; k >= 0; k--) {
      const dt = -k * 0.055;
      trail.push(proj(clamp(x0 + lfoOff(dX, dt), 0, 1), clamp(y0 + lfoOff(dY, dt), 0, 1), clamp(z0 + lfoOff(dZ, dt), 0, 1)));
    }
    if (trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(trail[0][0], trail[0][1]);
      for (let k = 1; k < trail.length; k++) ctx.lineTo(trail[k][0], trail[k][1]);
      ctx.strokeStyle = 'rgba(56, 217, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Vertical drop-line to floor + glowing crosshair + 3D orb
    const orb = proj(xL, yL, zL);
    const flr = proj(xL, yL, 0);
    ctx.strokeStyle = 'rgba(56, 217, 255, 0.35)';
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(orb[0], orb[1]); ctx.lineTo(flr[0], flr[1]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(56, 217, 255, 0.35)';
    ctx.beginPath(); ctx.arc(flr[0], flr[1], 2.2, 0, Math.PI * 2); ctx.fill();

    const grad = ctx.createRadialGradient(orb[0], orb[1], 1, orb[0], orb[1], 10);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#38d9ff');
    grad.addColorStop(1, 'rgba(56, 217, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(orb[0], orb[1], 10, 0, Math.PI * 2); ctx.fill();

    // ---- RIGHT PANE (148..296px): Real 3D Trilinear Waterfall & Active Waveform Scope
    const set = rom[cubeIdx] || rom[0];
    const rx = 154, rw = 136, baseMid = 104, wfAmp = 26;
    for (let sIdx = 5; sIdx >= 1; sIdx--) {
      const f = sIdx / 5;
      const szDepth = clamp(zL + (f - 0.5) * 0.55, 0, 1);
      const syDepth = clamp(yL + (f - 0.5) * 0.25, 0, 1);
      sampleWavecubeFrame(set, xL, syDepth, szDepth, _wcBufSlice);
      const offY = -f * 50;
      const offX = f * 6;
      const scaleW = 1 - f * 0.08;
      ctx.beginPath();
      for (let i = 0; i < 128; i += 2) {
        const px = rx + offX + (i / 127) * rw * scaleW;
        const py = baseMid + offY - _wcBufSlice[i] * wfAmp * (1 - f * 0.35);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = sIdx % 2 === 0
        ? `rgba(192, 132, 252, ${(0.42 - f * 0.24).toFixed(2)})`
        : `rgba(56, 217, 255, ${(0.44 - f * 0.24).toFixed(2)})`;
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Active glowing front waveform
    sampleWavecubeFrame(set, xL, yL, zL, _wcBufA);
    ctx.beginPath();
    ctx.moveTo(rx, baseMid);
    for (let i = 0; i < 128; i++) {
      const px = rx + (i / 127) * rw;
      const py = baseMid - _wcBufA[i] * wfAmp;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(rx + rw, baseMid);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 217, 255, 0.20)';
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < 128; i++) {
      const px = rx + (i / 127) * rw;
      const py = baseMid - _wcBufA[i] * wfAmp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#e0faff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Compact live X/Y/Z telemetry readout
    ctx.font = 'bold 8.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#38d9ff'; ctx.fillText('X ' + Math.round(xL * 100), rx, 14);
    ctx.fillStyle = '#fbbf24'; ctx.fillText('Y ' + Math.round(yL * 100), rx + 42, 14);
    ctx.fillStyle = '#c084fc'; ctx.fillText('Z ' + Math.round(zL * 100), rx + 84, 14);
  });
}

let _wcPointerBound = false;
function bindWavecubePointer() {
  if (_wcPointerBound) return;
  _wcPointerBound = true;
  let drag = null;
  const apply = (ev, quiet) => {
    if (!drag) return;
    const rect = drag.el.getBoundingClientRect();
    const nx = clamp((ev.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp(1 - (ev.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    const s = song();
    const tr = s && s.tracks && s.tracks[drag.ti];
    if (!tr) return;
    const base = tr.mode === 3 ? ['tracks', drag.ti, 'kit', drag.pad, 'ops', drag.op] : ['tracks', drag.ti, 'patch', 'ops', drag.op];
    let ops;
    if (ev.shiftKey) {
      ops = [O.set([...base, 'damp'], Math.round(ny * 100))];
    } else {
      ops = [O.set([...base, 'posY'], Math.round(nx * 127)), O.set([...base, 'posZ'], Math.round(ny * 127))];
    }
    const opts = { label: 'WAVECUBE SCRUB', merge: 'wc:' + drag.ti + ':' + drag.op };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  };
  document.addEventListener('pointerdown', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    drag = { el: cvs, ti: Number(p[0]) || 0, pad: Number(p[1]) || 0, op: clamp(Number(p[2]) || 0, 0, 3) };
    apply(ev, true);
  });
  window.addEventListener('pointermove', ev => { if (drag) apply(ev, true); });
  window.addEventListener('pointerup', ev => {
    if (!drag) return;
    apply(ev, false);
    drag = null;
    scheduleRender();
  });
  document.addEventListener('wheel', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(p[0]) || 0, pad = Number(p[1]) || 0, op = clamp(Number(p[2]) || 0, 0, 3);
    const s = song(), tr = s && s.tracks && s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const curOp = patch && patch.ops && patch.ops[op];
    if (!curOp) return;
    const zNext = clamp(Math.round((curOp.damp != null ? curOp.damp : 50) + (ev.deltaY < 0 ? 4 : -4)), 0, 100);
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad, 'ops', op] : ['tracks', ti, 'patch', 'ops', op];
    Doc.dispatch([O.set([...base, 'damp'], zNext)], { label: 'WAVECUBE Z', merge: 'wcz:' + ti + ':' + op });
  }, { passive: false });
  document.addEventListener('dblclick', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(p[0]) || 0, pad = Number(p[1]) || 0, op = clamp(Number(p[2]) || 0, 0, 3);
    const s = song(), tr = s && s.tracks && s.tracks[ti];
    if (!tr) return;
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad, 'ops', op] : ['tracks', ti, 'patch', 'ops', op];
    Doc.dispatch([
      O.set([...base, 'posY'], 64),
      O.set([...base, 'posZ'], 64),
      O.set([...base, 'damp'], 50),
    ], { label: 'WAVECUBE CENTER' });
    scheduleRender();
  });
}

const defaultPreviewLfo = M.lfo();
function drawAllLfoCanvases(nowMs) {
  const nodes = document.querySelectorAll('canvas[data-lfo-cvs]');
  if (!nodes.length) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  nodes.forEach(cvs => {
    const key = cvs.getAttribute('data-lfo-cvs') || '';
    const parts = key.split(':');
    const ti = Number(parts[0]);
    const li = clamp(Number(parts[1]) || 0, 0, 3);
    const tr = s.tracks[ti];
    if (!tr) return;
    const tSt = getTrackSoundState(ti);
    const patch = activePatchFor(tr, tr.mode === 3 ? (tSt.pad || 0) : 0);
    const lfo = patch?.lfo?.[li] || defaultPreviewLfo;
    const moving = window.S88Studio.lfoActive(patch,li);
    if(!cvs.getClientRects().length)return;
    const keyframe = moving ? null : lfo;
    if (!moving && cvs.staticFrame === keyframe) return;
    cvs.staticFrame = keyframe;
    const ctx = cvs.getContext && cvs.getContext('2d');
    if (!ctx) return;
    const w = cvs.width || 54;
    const h = cvs.height || 22;
    const col = LFO_COLORS[li] || '#38d9ff';
    const uni = !!lfo.uni;
    const depth = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
    const hz = lfoFreqHz(lfo, bpm);
    const phNow = ((tSec * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070c14';
    ctx.fillRect(0, 0, w, h);

    // Axis line
    const midY = uni ? h - 3 : h * 0.5;
    ctx.strokeStyle = 'rgba(120, 165, 205, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const amp = uni ? (h - 6) * depth : (h * 0.5 - 3) * depth;
    const cycles = w >= 120 ? 2 : 1;
    const mapY = val => uni ? (h - 3 - val * amp) : (h * 0.5 - val * amp);

    // Waveform fill
    ctx.beginPath();
    const steps = Math.min(84, Math.max(28, w));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const y = mapY(previewLfo(lfo, u * cycles));
      if (i === 0) ctx.moveTo(x, midY);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, midY);
    ctx.closePath();
    ctx.fillStyle = col + '28';
    ctx.fill();

    // Waveform stroke
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const y = mapY(previewLfo(lfo, u * cycles));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = w >= 120 ? 1.8 : 1.4;
    ctx.stroke();

    if (!moving) return;
    ctx.globalAlpha = .55;
    // Moving phase cursor + dot riding waveform
    const cx = phNow * w;
    const cy = mapY(previewLfo(lfo, phNow * cycles));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, w >= 120 ? 2 : 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

let n9LfoPopState = null;

function closeN9LfoPopup() {
  const old = document.getElementById('n9-lfo-pop');
  if (old) old.remove();
  n9LfoPopState = null;
}

function openN9LfoPopup(trackIdx, lfoIdx, anchorEl) {
  closeN9MatrixPopup();
  closeN9LfoPopup();
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr) return;
  const padIdx = tr.mode === 3 ? clamp((getTrackSoundState(trackIdx).pad) || 0, 0, 7) : 0;
  const patch = activePatchFor(tr, padIdx);
  if (!patch) return;
  const li = clamp(Math.round(lfoIdx) || 0, 0, 3);
  const lfos = Array.isArray(patch.lfo) ? patch.lfo : [];
  const lfo = M.lfo(lfos[li]);
  const srcCode = N9_LFO_SRCS[li];

  const pop = document.createElement('div');
  pop.id = 'n9-lfo-pop';
  pop.className = 'n9-mat-pop n9-lfo-pop';

  // One tab per LFO
  const hdr = document.createElement('div');
  hdr.className = 'n9-mat-pop-hdr';
  const tabs = document.createElement('div');
  tabs.className = 'n9-lfo-pop-tabs';
  for (let i = 0; i < N9_LFO_SRCS.length; i++) {
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.className = 'n9-lfo-pop-tab' + (i === li ? ' active' : '');
    tb.style.borderColor = i === li ? LFO_COLORS[i] : '';
    tb.style.color = i === li ? LFO_COLORS[i] : '';
    tb.textContent = 'L' + (i + 1);
    tb.onclick = () => openN9LfoPopup(trackIdx, i, anchorEl);
    tabs.appendChild(tb);
  }
  const title = document.createElement('span');
  title.className = 'n9-lfo-pop-title';
  title.textContent = (tr.name || ('TRK ' + (trackIdx + 1))) + ' · LFO ' + (li + 1);
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'n9-mat-pop-x';
  closeBtn.textContent = '×';
  closeBtn.onclick = closeN9LfoPopup;
  hdr.appendChild(tabs);
  hdr.appendChild(title);
  hdr.appendChild(closeBtn);
  pop.appendChild(hdr);

  // Large live waveform canvas
  const cvs = document.createElement('canvas');
  cvs.id = 'n9-lfo-pop-cvs';
  cvs.className = 'n9-lfo-pop-cvs';
  cvs.width = 276;
  cvs.height = 58;
  cvs.setAttribute('data-lfo-cvs', trackIdx + ':' + li);
  pop.appendChild(cvs);

  let repaintCube;
  const writeLfoField = (field, val, quiet) => {
    const curTr = song() && song().tracks && song().tracks[trackIdx];
    const curP = activePatchFor(curTr, padIdx);
    const curArr = (curP && Array.isArray(curP.lfo)) ? clone(curP.lfo) : [{}, {}, {}];
    while (curArr.length <= li) curArr.push({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 });
    curArr[li][field] = val;
    lfo[field] = val;
    if(field==='depth'||field==='uni')repaintCube?.();
    setPatchField(trackIdx, padIdx, ['lfo'], curArr, 'LFO ' + (li + 1) + ' ' + field.toUpperCase(), 'lfopop:' + trackIdx + ':' + li + ':' + field, !!quiet);
  };

  const chooser=document.createElement('select');
  chooser.setAttribute('aria-label','LFO shape or wavecube');
  const cubes=M.TABLE_ROM.filter(set=>set.frames?.length);
  LFO_SHAPE_TAGS.slice(0,13).forEach((tag,i)=>chooser.add(new Option(tag,'shape/'+i)));
  cubes.forEach(set=>chooser.add(new Option(set.name,'cube/'+set.name)));
  chooser.value=lfo.shape===13?'cube/'+lfo.table:'shape/'+lfo.shape;
  pop.appendChild(chooser);
  const map=document.createElement('div');
  pop.appendChild(map);
  function changeShape(fields,quiet){
    Object.assign(lfo,M.lfo({...lfo,...fields}));
    const current=activePatchFor(song().tracks[trackIdx],padIdx);
    const bank=Array.from({length:M.NUM_LFOS},(_,i)=>M.lfo(i===li?lfo:current.lfo?.[i]));
    setPatchField(trackIdx,padIdx,['lfo'],bank,'LFO '+(li+1)+' SHAPE','lfo-shape:'+trackIdx+':'+padIdx+':'+li,quiet);
  }
  function refreshCube(){
    repaintCube=null;
    map.replaceChildren();
    const set=cubes.find(c=>c.name===lfo.table);
    if(!set || (lfo.shape!==13 && M.lfoPlace(lfo.shape)<0))return;
    repaintCube=window.S88Studio.wavecube(map,{
      set,modulation:lfo,point:[lfo.pos,lfo.posY,lfo.posZ],preview:()=>M.lfoPicture(lfo,1,192),
      onMove:([pos,posY,posZ])=>{
        chooser.value='cube/'+set.name;
        changeShape({shape:13,pos,posY,posZ},true);
      },
      onCommit:scheduleRender
    });
  }
  chooser.onchange=()=>{
    changeShape(chooser.value.startsWith('shape/')?{shape:+chooser.value.slice(6)}:
      {shape:13,table:chooser.value.slice(5),pos:0,posY:0,posZ:0},false);
    refreshCube();
  };
  refreshCube();

  // Sync + Retrig + Uni row
  const optRow = document.createElement('div');
  optRow.className = 'n9-lfo-opt-row';
  const divSel = document.createElement('select');
  divSel.className = 'sig-sel sm';
  const divLabels = (M.LFO_DIVS || ['FREE', '1/16', '1/16D', '1/8', '1/8D', '1/4', '1/4D', '1/2', '1/2D', '1/1', '1.5', '2/1', '3/1', '4/1']);
  divLabels.forEach((dl, di) => {
    const o = document.createElement('option');
    o.value = String(di);
    o.textContent = di === 0 ? 'FREE' : ('SYNC ' + dl);
    if (di === (lfo.div | 0)) o.selected = true;
    divSel.appendChild(o);
  });
  divSel.onchange = () => { lfo.div = Number(divSel.value) | 0; writeLfoField('div', lfo.div, false); };
  const retBtn = document.createElement('button');
  retBtn.type = 'button';
  retBtn.className = 'n9-mini-btn' + (lfo.retrig ? ' active' : '');
  retBtn.textContent = 'RETRIG';
  retBtn.onclick = () => { lfo.retrig = lfo.retrig ? 0 : 1; retBtn.classList.toggle('active', !!lfo.retrig); writeLfoField('retrig', lfo.retrig, false); };
  const uniBtn = document.createElement('button');
  uniBtn.type = 'button';
  uniBtn.className = 'n9-mini-btn' + (lfo.uni ? ' active' : '');
  uniBtn.textContent = lfo.uni ? 'UNI' : 'BI';
  uniBtn.onclick = () => { lfo.uni = lfo.uni ? 0 : 1; uniBtn.classList.toggle('active', !!lfo.uni); uniBtn.textContent = lfo.uni ? 'UNI' : 'BI'; writeLfoField('uni', lfo.uni, false); };
  optRow.appendChild(divSel);
  optRow.appendChild(retBtn);
  optRow.appendChild(uniBtn);
  pop.appendChild(optRow);

  const slider=window.S88Studio.infoSlider;
  const rate=slider(pop,'Rate',lfo.rate,0,127,(v,q)=>writeLfoField('rate',v,q),v=>{
    const hz=lfoFreqHz({rate:v,div:0},s.bpm||120);
    return hz.toFixed(hz<1?2:1)+' Hz';
  },50);
  rate.hidden=!!lfo.div;
  divSel.addEventListener('change',()=>{rate.hidden=!!lfo.div;});
  slider(pop,'Depth',lfo.depth,0,100,(v,q)=>writeLfoField('depth',v,q),v=>v+'%',100);
  slider(pop,'Delay',lfo.delay||0,0,5000,(v,q)=>writeLfoField('delay',v,q),fmtMs,0);

  // Active routes for this LFO
  const rtWrap = document.createElement('div');
  rtWrap.className = 'n9-lfo-routes';
  const curMods = Array.isArray(patch.mod) ? patch.mod.filter(r => r && r.src === srcCode && r.amt !== 0) : [];
  if (curMods.length) {
    curMods.forEach(r => {
      const rr = document.createElement('div');
      rr.className = 'n9-lfo-rt-row';
      slider(rr,r.dst,r.amt,-100,100,(v,q)=>setPatchModRoute(trackIdx,padIdx,li,r.dst,v,q),
        v=>(v>0?'+':'')+v+'%',0);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'n9-mat-pop-x';
      del.textContent = '×';
      del.setAttribute('aria-label','Remove '+r.dst+' route');
      del.onclick = () => {
        setPatchModRoute(trackIdx, padIdx, li, r.dst, 0, false);
        openN9LfoPopup(trackIdx, li, anchorEl);
      };
      rr.appendChild(del);
      rtWrap.appendChild(rr);
    });
  } else {
    const empty = document.createElement('div');
    empty.className = 'n9-lfo-rt-empty';
    empty.textContent = 'Drag L' + (li + 1) + ' onto a control or tap a target below:';
    rtWrap.appendChild(empty);
  }
  const addRow = document.createElement('div');
  addRow.className = 'n9-lfo-add-row';
  ['VEC X', 'VEC Y', 'CUTOFF', 'RESONANCE', 'DRIVE', 'PITCH', 'VOICE PAN', 'VOICE VOLUME'].forEach(dst => {
    const ab = document.createElement('button');
    ab.type = 'button';
    ab.className = 'n9-mini-btn';
    ab.textContent = '+' + dst.replace('RESONANCE', 'RES').replace('VOICE ', 'V.');
    ab.onclick = () => {
      setPatchModRoute(trackIdx, padIdx, li, dst, 55, false);
      if ((dst === 'VEC X' || dst === 'VEC Y') && !tr.vecOn) {
        Doc.dispatch([O.set(['tracks', trackIdx, 'vecOn'], 1)], { label: 'VECTOR XY ON' });
      }
      openN9LfoPopup(trackIdx, li, anchorEl);
    };
    addRow.appendChild(ab);
  });
  rtWrap.appendChild(addRow);
  pop.appendChild(rtWrap);

  document.body.appendChild(pop);
  // Clamp strictly inside viewport and strictly above #screen-bottom
  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 180, top: 120, right: 240, bottom: 160 };
  const botEl = document.getElementById('screen-bottom');
  const maxBot = (botEl ? botEl.getBoundingClientRect().top : window.innerHeight) - 8;
  const pw = pop.offsetWidth || 292;
  const ph = pop.offsetHeight || 310;
  let x = Math.round(rect.right + 8);
  if (x + pw > window.innerWidth - 8) x = Math.max(8, Math.round(rect.left - pw - 8));
  if (x + pw > window.innerWidth - 8) x = Math.max(8, window.innerWidth - pw - 8);
  let y = Math.round(rect.top - 10);
  if (y + ph > maxBot) y = Math.max(8, maxBot - ph);
  if (y < 8) y = 8;
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  n9LfoPopState = { trackIdx, lfoIdx: li, pop };
  drawAllLfoCanvases(performance.now());
}


// A drop prints one cycle of the selected shape into the visible lane.
// It stays editable with the same grid, lock, cycle and undo semantics as drawing.
async function stampLfo(payload,tgt){
  const s=song(),source=s.tracks[payload.ti];
  const patch=activePatchFor(source,getTrackSoundState(payload.ti).pad||0);
  const lfo=M.lfo(patch?.lfo?.[payload.lfo]);
  const shape=count=>M.lfoPicture(lfo,[6,7,12].includes(lfo.shape)?4:1,count)
    .map(v=>clamp(.5+.5*v*(lfo.depth??100)/100,0,1));
  if(tgt.hasAttribute('data-auto-track')){
    const lanes=clone(s.automation||[]);
    const ti=Number(tgt.dataset.autoTrack);
    let lane=lanes.find(l=>l.id===tgt.dataset.laneId);
    if(!lane){
      lane={id:'lfo-'+Date.now(),name:s.tracks[ti].name+' PAN',
        target:{track:ti,param:'pan',label:'Pan',lo:-100,hi:100},mode:'override',on:1};
      lanes.push(lane);
    }
    const bars=projectBars(s),count=Math.min(255,Math.ceil(bars*4));
    lane.points=cleanAutoPoints(shape(count).map((val,i)=>({bar:i*bars/count,val})));
    Doc.dispatch([O.set(['automation'],lanes)],{label:'DRAW LFO CURVE'});
  }else{
    const ti=Number(tgt.dataset.track),sec=Number(tgt.dataset.sec),key=tgt.dataset.laneKey;
    const lane=SPL.meta.lanes.find(l=>l.op===tgt.dataset.laneOp);
    if(!lane)return;
    const st=getOrCreateTfState(s,sec,ti);
    const div=clampGridDiv(st.grids?.[key]||1),n=Math.max(1,Math.ceil(st.nBars*div));
    const period=Math.min(n,Math.round((st.cycle[key]||0)*div)||n);
    const values=shape(period),next=st.lanes[key].slice();
    for(let i=0;i<period;i++){
      const value=await SPL.laneF2V(lane,values[i]);
      for(let j=i;j<n;j+=period)if(!st.locked?.includes(Math.floor(j/div)))next[j]=value;
    }
    if(song()!==s||!tgt.isConnected)return;
    st.lanes[key]=next;
    await commitTransforms(sec,ti,st,null,'DRAW LFO '+lane.name);
    M.flush?.();
    saveUiStateSync();
  }
  scheduleRender();
  showS88Toast('LFO '+(payload.lfo+1)+' shape drawn · Undo to restore');
}

function bindVecPadPointer() {
  if (videoRuntime.vecBound) return;
  videoRuntime.vecBound = true;
  let dragVec = null;
  let dragEnv = null;
  let dragMseg = null;
  let dragMsegCrv = null;
  let dragFlt = null;
  let dragMat = null;
  let lfoDrag = null;
  const dropTarget=ev=>lfoDrag && ev.target.closest?.('[data-mod-drop][data-mod-track],.row-auto-lane[data-auto-track],.op-lane-seg[data-lane-key]');
  const f1 = v => Number(v).toFixed(1);
  const svgViewSize = svg => {
    const vb = (svg.getAttribute('viewBox') || '0 0 216 88').trim().split(/\s+/).map(Number);
    return { w: vb[2] || 216, h: vb[3] || 88 };
  };
  const svgCoords = (svg, ev) => {
    const rect = svg.getBoundingClientRect();
    const { w, h } = svgViewSize(svg);
    return {
      w, h,
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * w,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * h,
    };
  };
  const applyVec = (padEl, ev, quiet) => {
    const ti = Number(padEl.getAttribute('data-vec-track'));
    const rect = padEl.getBoundingClientRect();
    const vx = clamp(Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100), 0, 100);
    const vy = clamp(Math.round(((ev.clientY - rect.top) / Math.max(1, rect.height)) * 100), 0, 100);
    const puck = padEl.querySelector('.n9-vec-puck');
    if (puck) { puck.style.left = vx + '%'; puck.style.top = vy + '%'; }
    const rd = padEl.parentElement && padEl.parentElement.querySelector('.n9-vec-read');
    if (rd) rd.textContent = 'X' + vx + ' Y' + vy;
    const ops = [O.set(['tracks', ti, 'vecX'], vx), O.set(['tracks', ti, 'vecY'], vy)];
    if (quiet) dispatchQuiet(ops, { label: 'VECTOR XY', merge: 'vec:' + ti });
    else Doc.dispatch(ops, { label: 'VECTOR XY', merge: 'vec:' + ti });
  };
  const msegCurveFn = (x, c) => {
    if (c > -0.001 && c < 0.001) return x;
    const k = c * 6;
    return (1 - Math.exp(-k * x)) / (1 - Math.exp(-k));
  };
  const updateEnvSvgDom = (svg, w, h, ea, ed, es, er) => {
    const yBot = h - 10;
    const yTop = 12;
    const ySpan = yBot - yTop;
    const segA = (w - 28) * 0.28;
    const segD = (w - 28) * 0.30;
    const segS = (w - 28) * 0.14;
    const segR = (w - 28) * 0.28;
    const ax = 10 + Math.pow(clamp(ea, 0, 15000) / 15000, 0.36) * segA;
    const dx = ax + 4 + Math.pow(clamp(ed, 0, 30000) / 30000, 0.36) * segD;
    const sy = yBot - (clamp(es, 0, 100) / 100) * ySpan;
    const sx = dx + segS;
    const rx = Math.min(w - 8, sx + 4 + Math.pow(clamp(er, 0, 30000) / 30000, 0.36) * segR);
    const pathD = `M 8,${f1(yBot)} L ${f1(ax)},${f1(yTop)} L ${f1(dx)},${f1(sy)} L ${f1(sx)},${f1(sy)} L ${f1(rx)},${f1(yBot)}`;
    const fillD = `${pathD} L 8,${f1(yBot)} Z`;
    const ln = svg.querySelector('.n9-env-line');
    const fl = svg.querySelector('.n9-env-fill');
    if (ln) ln.setAttribute('d', pathD);
    if (fl) fl.setAttribute('d', fillD);
    const hA = svg.querySelector('[data-env-handle="a"]');
    const hR = svg.querySelector('[data-env-handle="r"]');
    const hDS = svg.querySelector('[data-env-handle="ds"]');
    const rectA = svg.querySelector('.env-ha');
    const rectR = svg.querySelector('.env-hr');
    const circDS = svg.querySelector('.env-hds');
    if (hA) { hA.setAttribute('cx', f1(ax)); hA.setAttribute('cy', f1(yTop)); }
    if (rectA) {
      rectA.setAttribute('x', f1(ax - 6)); rectA.setAttribute('y', f1(yTop - 6));
      if (rectA.nextElementSibling) { rectA.nextElementSibling.setAttribute('cx', f1(ax)); rectA.nextElementSibling.setAttribute('cy', f1(yTop)); }
    }
    if (hDS) { hDS.setAttribute('cx', f1(dx)); hDS.setAttribute('cy', f1(sy)); }
    if (circDS) {
      circDS.setAttribute('cx', f1(dx)); circDS.setAttribute('cy', f1(sy));
      if (circDS.nextElementSibling) { circDS.nextElementSibling.setAttribute('cx', f1(dx)); circDS.nextElementSibling.setAttribute('cy', f1(sy)); }
    }
    if (hR) { hR.setAttribute('cx', f1(rx)); hR.setAttribute('cy', f1(yBot)); }
    if (rectR) {
      rectR.setAttribute('x', f1(rx - 6)); rectR.setAttribute('y', f1(yBot - 6));
      if (rectR.nextElementSibling) { rectR.nextElementSibling.setAttribute('cx', f1(rx)); rectR.nextElementSibling.setAttribute('cy', f1(yBot)); }
    }
  };
  const applyEnvDrag = (ev, quiet) => {
    const { svg, ti, pad, envIdx, handle, env } = dragEnv;
    const { w, h, x, y } = svgCoords(svg, ev);
    const yBot = h - 10;
    const yTop = 12;
    const ySpan = Math.max(1, yBot - yTop);
    const segA = (w - 28) * 0.28;
    const segD = (w - 28) * 0.30;
    const segS = (w - 28) * 0.14;
    const segR = (w - 28) * 0.28;
    if (handle === 'a') {
      const u = clamp((x - 10) / Math.max(1, segA), 0, 1);
      env.a = clamp(Math.round(Math.pow(u, 1 / 0.36) * 15000), 0, 15000);
    } else if (handle === 'ds') {
      const ax = 10 + Math.pow(clamp(env.a, 0, 15000) / 15000, 0.36) * segA;
      const u = clamp((x - (ax + 4)) / Math.max(1, segD), 0, 1);
      env.d = clamp(Math.round(Math.pow(u, 1 / 0.36) * 30000), 0, 30000);
      env.s = clamp(Math.round(((yBot - y) / ySpan) * 100), 0, 100);
    } else if (handle === 'r') {
      const ax = 10 + Math.pow(clamp(env.a, 0, 15000) / 15000, 0.36) * segA;
      const dx = ax + 4 + Math.pow(clamp(env.d, 0, 30000) / 30000, 0.36) * segD;
      const sx = dx + segS;
      const u = clamp((x - (sx + 4)) / Math.max(1, segR), 0, 1);
      env.r = clamp(Math.round(Math.pow(u, 1 / 0.36) * 30000), 0, 30000);
    }
    updateEnvSvgDom(svg, w, h, env.a, env.d, env.s, env.r);
    const path = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    setPatchField(ti, pad, path, Object.assign({}, env), 'ENV ' + handle.toUpperCase(), 'envdrag:' + ti + ':' + envIdx, quiet);
  };
  const updateMsegSvgDom = (svg, w, h, envObj) => {
    const pts = envObj.pts || [];
    const n = pts.length;
    const x0 = 8, xSpan = Math.max(1, w - 16), yBot = h - 10, yTop = 12, ySpan = Math.max(1, yBot - yTop);
    const cum = [];
    let tot = 0;
    for (let i = 0; i < n; i++) { tot += Math.max(0, Number(pts[i][0]) || 0); cum.push(tot); }
    const denom = Math.max(100, tot);
    const xs = cum.map(c => x0 + (c / denom) * xSpan);
    const ys = pts.map(p => yBot - (clamp(Number(p[1]) || 0, 0, 100) / 100) * ySpan);
    const dParts = [`M ${f1(x0)},${f1(yBot)}`];
    let px = x0, plv = 0;
    for (let i = 0; i < n; i++) {
      const lv = clamp(Number(pts[i][1]) || 0, 0, 100);
      const crv = clamp(Number(pts[i][2]) || 0, -100, 100) / 100;
      for (let stp = 1; stp <= 8; stp++) {
        const u = stp / 8;
        const sx = px + (xs[i] - px) * u;
        const slv = plv + (lv - plv) * msegCurveFn(u, crv);
        dParts.push(`L ${f1(sx)},${f1(yBot - (clamp(slv, 0, 100) / 100) * ySpan)}`);
      }
      px = xs[i]; plv = lv;
    }
    const lineD = dParts.join(' ');
    const fillD = `${lineD} L ${f1(n ? xs[n - 1] : x0)},${f1(yBot)} L ${f1(x0)},${f1(yBot)} Z`;
    const ln = svg.querySelector('.n9-env-line');
    const fl = svg.querySelector('.n9-env-fill');
    if (ln) ln.setAttribute('d', lineD);
    if (fl) fl.setAttribute('d', fillD);
    const dur = svg.querySelector('.n9-mseg-dur');
    if (dur) dur.textContent = fmtMs(tot);
    svg.querySelectorAll('[data-mseg-pt]').forEach(hit => {
      const i = Number(hit.getAttribute('data-mseg-pt'));
      if (i < n) {
        hit.setAttribute('cx', f1(xs[i])); hit.setAttribute('cy', f1(ys[i]));
        if (hit.nextElementSibling) { hit.nextElementSibling.setAttribute('cx', f1(xs[i])); hit.nextElementSibling.setAttribute('cy', f1(ys[i])); }
      }
    });
  };
  const updateFltSvgDom = (svg, w, h, ftype, cut, res) => {
    const cx = 12 + (clamp(cut, 0, 127) / 127) * (w - 24);
    const qPeak = (clamp(res, 0, 127) / 127) * (h * 0.36);
    const isHp = ftype === 4 || ftype === 8;
    const isBp = ftype === 3 || ftype === 9;
    const isNotch = ftype === 5;
    const isOff = ftype === 0;
    const steep = (ftype === 2 || ftype === 6 || ftype === 12 || ftype === 13 || ftype === 14) ? 0.095 : 0.055;
    const midY = h * 0.54;
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const px = (i / 48) * w;
      let gain = 0;
      if (!isOff) {
        const dx = px - cx;
        if (isHp) { if (dx < 0) gain = Math.max(-(h * 0.5), dx * steep * 5.2); }
        else if (isBp) { gain = Math.max(-(h * 0.5), -Math.abs(dx) * steep * 4.2); }
        else if (isNotch) { gain = -(h * 0.4) / (1 + (dx * dx) / 140); }
        else { if (dx > 0) gain = Math.max(-(h * 0.5), -dx * steep * 5.2); }
        if (!isNotch) gain += qPeak / (1 + (dx * dx) / 160);
      }
      pts.push(f1(px) + ',' + f1(clamp(midY - gain, 6, h - 4)));
    }
    const lineD = 'M ' + pts.join(' L ');
    const areaD = `${lineD} L ${w},${h} L 0,${h} Z`;
    const paths = svg.querySelectorAll('path');
    if (paths[0]) paths[0].setAttribute('d', areaD);
    if (paths[1]) paths[1].setAttribute('d', lineD);
    const hy = clamp(midY - qPeak, 10, h - 10);
    const dash = svg.querySelector('line[stroke-dasharray="2 2"]');
    if (dash) { dash.setAttribute('x1', f1(cx)); dash.setAttribute('x2', f1(cx)); }
    const hit = svg.querySelector('[data-flt-handle="cutres"]');
    const fh = svg.querySelector('.flt-h');
    if (hit) { hit.setAttribute('cx', f1(cx)); hit.setAttribute('cy', f1(hy)); }
    if (fh) {
      fh.setAttribute('cx', f1(cx)); fh.setAttribute('cy', f1(hy));
      if (fh.nextElementSibling) { fh.nextElementSibling.setAttribute('cx', f1(cx)); fh.nextElementSibling.setAttribute('cy', f1(hy)); }
    }
  };
  const applyFltDrag = (ev, quiet) => {
    const { svg, ti, pad, ftype } = dragFlt;
    const { w, h, x, y } = svgCoords(svg, ev);
    const cut = clamp(Math.round(((x - 12) / Math.max(1, w - 24)) * 127), 0, 127);
    const res = clamp(Math.round(((h * 0.54 - y) / Math.max(1, h * 0.36)) * 127), 0, 127);
    updateFltSvgDom(svg, w, h, ftype, cut, res);
    const tr = song() && song().tracks && song().tracks[ti];
    const base = tr && tr.mode === 3 ? ['tracks', ti, 'kit', pad] : ['tracks', ti, 'patch'];
    const ops = [O.set(base.concat(['cut']), cut), O.set(base.concat(['res']), res)];
    const opts = { label: 'FILTER', merge: 'fltdrag:' + ti };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  };

  document.addEventListener('pointerdown', ev => {
    const pop = document.getElementById('n9-mat-pop');
    if (pop && !pop.contains(ev.target) && !(ev.target.closest && ev.target.closest('.n9-mat-cell'))) {
      closeN9MatrixPopup();
    }
    const lpop = document.getElementById('n9-lfo-pop');
    if (lpop && !lpop.contains(ev.target) && !(ev.target.closest && ev.target.closest('.th-lfo-tile, .n9-lfo-big-cvs'))) {
      closeN9LfoPopup();
    }
    const msegCrv = ev.target && ev.target.closest ? ev.target.closest('[data-mseg-crv]') : null;
    if (msegCrv) {
      const svg = msegCrv.closest('svg');
      const ti = Number(msegCrv.getAttribute('data-mseg-track'));
      const pad = Number(msegCrv.getAttribute('data-mseg-pad')) || 0;
      const envIdx = Number(msegCrv.getAttribute('data-mseg-env')) || 0;
      const ptIdx = Number(msegCrv.getAttribute('data-mseg-crv')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
      if (svg && srcEnv && Array.isArray(srcEnv.pts) && srcEnv.pts[ptIdx]) {
        ev.preventDefault();
        ev.stopPropagation();
        dragMsegCrv = { svg, ti, pad, envIdx, ptIdx, startY: ev.clientY, startC: Number(srcEnv.pts[ptIdx][2]) || 0, env: clone(srcEnv) };
        return;
      }
    }
    const msegPt = ev.target && ev.target.closest ? ev.target.closest('[data-mseg-pt]') : null;
    if (msegPt) {
      const svg = msegPt.closest('svg');
      const ti = Number(msegPt.getAttribute('data-mseg-track'));
      const pad = Number(msegPt.getAttribute('data-mseg-pad')) || 0;
      const envIdx = Number(msegPt.getAttribute('data-mseg-env')) || 0;
      const ptIdx = Number(msegPt.getAttribute('data-mseg-pt')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
      if (svg && srcEnv && Array.isArray(srcEnv.pts) && srcEnv.pts[ptIdx]) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.altKey || ev.button === 2) {
          if (srcEnv.pts.length > 2) {
            const nxt = clone(srcEnv);
            nxt.pts.splice(ptIdx, 1);
            if (nxt.sus != null && nxt.sus >= nxt.pts.length) nxt.sus = nxt.pts.length - 1;
            if (nxt.le != null && nxt.le >= nxt.pts.length) nxt.le = nxt.pts.length - 1;
            if (nxt.ls != null && nxt.ls >= nxt.le) nxt.ls = -1;
            setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], nxt, 'MSEG DEL PT');
            scheduleRender();
          }
          return;
        }
        const envCopy = clone(srcEnv);
        const tot = Math.max(100, envCopy.pts.reduce((a, p) => a + Math.max(0, Number(p[0]) || 0), 0));
        dragMseg = { svg, ti, pad, envIdx, ptIdx, startX: ev.clientX, startDt: Number(envCopy.pts[ptIdx][0]) || 0, totMs: tot, env: envCopy };
        return;
      }
    }
    const envHit = ev.target && ev.target.closest ? ev.target.closest('[data-env-handle]') : null;
    if (envHit) {
      const svg = envHit.closest('svg');
      const ti = Number(envHit.getAttribute('data-env-track'));
      const pad = Number(envHit.getAttribute('data-env-pad')) || 0;
      const envIdx = Number(envHit.getAttribute('data-env-idx')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
      if (svg && patch) {
        ev.preventDefault();
        ev.stopPropagation();
        const env = Object.assign({ a: 4, d: 300, s: envIdx === 4 ? 0 : 80, r: 250 }, srcEnv || {});
        dragEnv = { svg, ti, pad, envIdx, handle: envHit.getAttribute('data-env-handle'), env };
        applyEnvDrag(ev, true);
        return;
      }
    }
    const fltHit = ev.target && ev.target.closest ? ev.target.closest('[data-flt-handle="cutres"]') : null;
    if (fltHit) {
      const svg = fltHit.closest('svg');
      const ti = Number(fltHit.getAttribute('data-flt-track'));
      const pad = Number(fltHit.getAttribute('data-flt-pad')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      if (svg && patch) {
        ev.preventDefault();
        ev.stopPropagation();
        dragFlt = { svg, ti, pad, ftype: Math.round(patch.filter || 0) };
        applyFltDrag(ev, true);
        return;
      }
    }
    const matCell = ev.target && ev.target.closest ? ev.target.closest('.n9-mat-cell.on[data-mat-track]') : null;
    if (matCell) {
      dragMat = {
        el: matCell,
        ti: Number(matCell.getAttribute('data-mat-track')),
        src: Number(matCell.getAttribute('data-mat-src')),
        dst: Number(matCell.getAttribute('data-mat-dst')),
        mode: Number(matCell.getAttribute('data-mat-mode')) || 0,
        startAmt: Number(matCell.getAttribute('data-mat-amt')) || 0,
        startY: ev.clientY,
        curAmt: Number(matCell.getAttribute('data-mat-amt')) || 0,
        moved: false,
      };
      return;
    }
    const pad = ev.target && ev.target.closest ? ev.target.closest('.n9-vec-pad[data-vec-track]') : null;
    if (!pad) return;
    ev.preventDefault();
    dragVec = pad;
    applyVec(pad, ev, true);
  });
  document.addEventListener('pointermove', ev => {
    if (dragMsegCrv) {
      const { svg, ti, pad, envIdx, ptIdx, startY, startC, env } = dragMsegCrv;
      const { w, h } = svgCoords(svg, ev);
      const nextC = clamp(Math.round(startC + (startY - ev.clientY) * 1.6), -100, 100);
      env.pts[ptIdx][2] = nextC;
      updateMsegSvgDom(svg, w, h, env);
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG CURVE', 'msegcrv:' + ti + ':' + envIdx, true);
      return;
    }
    if (dragMseg) {
      const { svg, ti, pad, envIdx, ptIdx, startX, startDt, totMs, env } = dragMseg;
      const rect = svg.getBoundingClientRect();
      const { w, h, y } = svgCoords(svg, ev);
      const yBot = h - 10, ySpan = Math.max(1, yBot - 12);
      const dxMs = ((ev.clientX - startX) / Math.max(1, rect.width)) * totMs;
      env.pts[ptIdx][0] = clamp(Math.round(startDt + dxMs), 0, 30000);
      env.pts[ptIdx][1] = clamp(Math.round(((yBot - y) / ySpan) * 100), 0, 100);
      updateMsegSvgDom(svg, w, h, env);
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG PT', 'msegpt:' + ti + ':' + envIdx, true);
      return;
    }
    if (dragEnv) { applyEnvDrag(ev, true); return; }
    if (dragFlt) { applyFltDrag(ev, true); return; }
    if (dragMat) {
      const dy = dragMat.startY - ev.clientY;
      if (!dragMat.moved && Math.abs(dy) > 4) {
        dragMat.moved = true;
        dragMat.el.dataset.dragged = '1';
      }
      if (dragMat.moved) {
        dragMat.curAmt = clamp(dragMat.startAmt + Math.round(dy * 1.4), -100, 100);
        const mInfo = N9_MAT_MODES[dragMat.mode] || N9_MAT_MODES[1];
        dragMat.el.textContent = mInfo.tag + ' ' + dragMat.curAmt;
        dragMat.el.setAttribute('data-mat-amt', String(dragMat.curAmt));
        setN9MatrixEntry(dragMat.ti, dragMat.src, dragMat.dst, dragMat.mode, dragMat.curAmt, true);
      }
      return;
    }
    if (!dragVec) return;
    applyVec(dragVec, ev, true);
  });
  document.addEventListener('pointerup', ev => {
    if (dragMsegCrv) {
      const { ti, pad, envIdx, env } = dragMsegCrv;
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG CURVE', 'msegcrv:' + ti + ':' + envIdx, false);
      dragMsegCrv = null;
      scheduleRender();
      return;
    }
    if (dragMseg) {
      const { ti, pad, envIdx, env } = dragMseg;
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG PT', 'msegpt:' + ti + ':' + envIdx, false);
      dragMseg = null;
      scheduleRender();
      return;
    }
    if (dragEnv) {
      applyEnvDrag(ev, false);
      dragEnv = null;
      scheduleRender();
      return;
    }
    if (dragFlt) {
      applyFltDrag(ev, false);
      dragFlt = null;
      scheduleRender();
      return;
    }
    if (dragMat) {
      if (dragMat.moved) {
        setN9MatrixEntry(dragMat.ti, dragMat.src, dragMat.dst, dragMat.mode, dragMat.curAmt, false);
        setTimeout(() => { if (dragMat === null) {} }, 0);
      }
      dragMat = null;
      return;
    }
    if (!dragVec) return;
    applyVec(dragVec, ev, false);
    dragVec = null;
  });
  document.addEventListener('dragstart', ev => {
    const pill = ev.target && ev.target.closest ? ev.target.closest('[data-lfo-drag]') : null;
    if (!pill) return;
    const ti = Number(pill.getAttribute('data-lfo-track'));
    const lfo = clamp(Number(pill.getAttribute('data-lfo-drag')) || 0, 0, 3);
    lfoDrag = { ti, lfo };
    try { ev.dataTransfer.setData('text/plain', JSON.stringify(lfoDrag)); ev.dataTransfer.effectAllowed = 'link'; } catch (_) {}
    document.body.classList.add('is-lfo-dragging');
  });
  document.addEventListener('dragend', () => {
    lfoDrag = null;
    document.body.classList.remove('is-lfo-dragging');
    document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
  });
  document.addEventListener('dragover', ev => {
    const tgt = dropTarget(ev);
    if (!tgt) return;
    ev.preventDefault();
    try { ev.dataTransfer.dropEffect = 'link'; } catch (_) {}
    document.querySelectorAll('.drop-hover').forEach(el => { if (el !== tgt) el.classList.remove('drop-hover'); });
    tgt.classList.add('drop-hover');
  });
  document.addEventListener('dragleave', ev => {
    const tgt = dropTarget(ev);
    if (tgt && (!ev.relatedTarget || !tgt.contains(ev.relatedTarget))) tgt.classList.remove('drop-hover');
  });
  document.addEventListener('drop', ev => {
    const tgt = dropTarget(ev);
    if (!tgt) return;
    ev.preventDefault();
    document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
    let payload = lfoDrag;
    if (!payload) {
      try { payload = JSON.parse(ev.dataTransfer.getData('text/plain')); } catch (_) {}
    }
    lfoDrag = null;
    document.body.classList.remove('is-lfo-dragging');
    if (!payload) return;
    if (!tgt.hasAttribute('data-mod-drop')){
      stampLfo(payload,tgt).catch(err=>{console.error(err);showS88Toast('Unable to draw LFO');});
      return;
    }
    const ti = Number(tgt.getAttribute('data-mod-track'));
    const pad = Number(tgt.getAttribute('data-mod-pad') || 0);
    const dst = tgt.getAttribute('data-mod-drop') || 'VEC X';
    const lfoIdx = clamp(Number(payload.lfo) || 0, 0, 3);
    const fromTi = Number.isFinite(Number(payload.ti)) ? Number(payload.ti) : null;
    const ok = setPatchModRoute(ti, pad, lfoIdx, dst, 65, false, fromTi);
    if (!ok) {
      showS88Toast('Cannot modulate ' + dst);
      return;
    }
    if ((dst === 'VEC X' || dst === 'VEC Y') && song() && song().tracks && song().tracks[ti] && !song().tracks[ti].vecOn) {
      Doc.dispatch([O.set(['tracks', ti, 'vecOn'], 1)], { label: 'VECTOR XY ON' });
    }
    tgt.classList.remove('just-modded');
    void tgt.offsetWidth;
    tgt.classList.add('just-modded');
    setTimeout(() => { try { tgt.classList.remove('just-modded'); } catch (_) {} }, 520);
    showS88Toast('LFO ' + (lfoIdx + 1) + ' → ' + dst + ' (+65%)');
    scheduleRender();
  });
  document.addEventListener('click', ev => {
    const badge = ev.target && ev.target.closest ? ev.target.closest('.isl-mod-badge[data-mod-badge-dst]') : null;
    if (!badge) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ti = Number(badge.getAttribute('data-mod-badge-track'));
    const lfoIdx = clamp(Number(badge.getAttribute('data-mod-badge-lfo')) || 0, 0, 3);
    if (typeof openN9LfoPopup === 'function') openN9LfoPopup(ti, lfoIdx, badge);
  }, true);
  document.addEventListener('contextmenu', ev => {
    const badge = ev.target && ev.target.closest ? ev.target.closest('.isl-mod-badge[data-mod-badge-dst]') : null;
    if (!badge) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ti = Number(badge.getAttribute('data-mod-badge-track'));
    const pad = Number(badge.getAttribute('data-mod-badge-pad') || 0);
    const dst = badge.getAttribute('data-mod-badge-dst') || '';
    const lfoIdx = clamp(Number(badge.getAttribute('data-mod-badge-lfo')) || 0, 0, 3);
    setPatchModRoute(ti, pad, lfoIdx, dst, 0, false);
    showS88Toast('Cleared modulation on ' + dst);
    scheduleRender();
  }, true);
  document.addEventListener('dblclick', ev => {
    const svg = ev.target && ev.target.closest ? ev.target.closest('svg[data-mseg-svg]') : null;
    if (!svg) return;
    const key = (svg.getAttribute('data-mseg-svg') || '').split(':');
    const ti = Number(key[0]);
    const envIdx = Number(key[1]) || 0;
    const pad = Number(svg.getAttribute('data-mseg-pad')) || 0;
    const tr = song() && song().tracks && song().tracks[ti];
    const patch = activePatchFor(tr, pad);
    const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
    if (!srcEnv || !Array.isArray(srcEnv.pts) || srcEnv.pts.length >= 16) return;
    ev.preventDefault();
    const { w, h, x, y } = svgCoords(svg, ev);
    const yBot = h - 10, ySpan = Math.max(1, yBot - 12);
    const lv = clamp(Math.round(((yBot - y) / ySpan) * 100), 0, 100);
    const tot = Math.max(100, srcEnv.pts.reduce((a, p) => a + Math.max(0, Number(p[0]) || 0), 0));
    const targetMs = clamp((x - 8) / Math.max(1, w - 16), 0, 1) * tot;
    const nxt = clone(srcEnv);
    let acc = 0;
    let insIdx = nxt.pts.length;
    for (let i = 0; i < nxt.pts.length; i++) {
      const dt = Math.max(0, Number(nxt.pts[i][0]) || 0);
      if (acc + dt >= targetMs) {
        const leftDt = Math.max(1, Math.round(targetMs - acc));
        const rightDt = Math.max(1, Math.round(dt - leftDt));
        nxt.pts[i][0] = rightDt;
        nxt.pts.splice(i, 0, [leftDt, lv, 0]);
        insIdx = i;
        break;
      }
      acc += dt;
    }
    if (insIdx === nxt.pts.length) nxt.pts.push([250, lv, 0]);
    setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], nxt, 'MSEG +POINT');
    scheduleRender();
  });
  document.addEventListener('contextmenu', ev => {
    const msegPt = ev.target && ev.target.closest ? ev.target.closest('[data-mseg-pt]') : null;
    if (!msegPt) return;
    ev.preventDefault();
    const ti = Number(msegPt.getAttribute('data-mseg-track'));
    const pad = Number(msegPt.getAttribute('data-mseg-pad')) || 0;
    const envIdx = Number(msegPt.getAttribute('data-mseg-env')) || 0;
    const ptIdx = Number(msegPt.getAttribute('data-mseg-pt')) || 0;
    const tr = song() && song().tracks && song().tracks[ti];
    const patch = activePatchFor(tr, pad);
    const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
    if (!srcEnv || !Array.isArray(srcEnv.pts) || srcEnv.pts.length <= 2) return;
    const nxt = clone(srcEnv);
    nxt.pts.splice(ptIdx, 1);
    if (nxt.sus != null && nxt.sus >= nxt.pts.length) nxt.sus = nxt.pts.length - 1;
    if (nxt.le != null && nxt.le >= nxt.pts.length) nxt.le = nxt.pts.length - 1;
    if (nxt.ls != null && nxt.ls >= nxt.le) nxt.ls = -1;
    setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], nxt, 'MSEG DEL PT');
    scheduleRender();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (document.getElementById('n9-mat-pop')) closeN9MatrixPopup();
      if (document.getElementById('n9-lfo-pop')) closeN9LfoPopup();
    }
  });
}

let vecOrbitLastMs = 0;
function stepVectorOrbits(nowMs) {
  const s = song();
  if (!s || !isPlaying() || !Array.isArray(s.tracks)) return;
  if (nowMs - vecOrbitLastMs < 55) return;
  vecOrbitLastMs = nowMs;
  const t = nowMs * 0.0012;
  for (let ti = 0; ti < s.tracks.length; ti++) {
    const tr = s.tracks[ti];
    if (!tr || !tr.vecOn || !tr.vecOrbit) continue;
    let vx = 50, vy = 50;
    if (tr.vecOrbit === 1) { vx = 50 + Math.cos(t + ti) * 44; vy = 50 + Math.sin(t + ti) * 44; }
    else if (tr.vecOrbit === 2) { vx = 50 + Math.sin(t + ti) * 46; vy = 50 + Math.sin((t + ti) * 2) * 38; }
    else { vx = 50 + Math.sin(t * 0.8 + ti) * 48; vy = 50; }
    vx = clamp(Math.round(vx), 0, 100);
    vy = clamp(Math.round(vy), 0, 100);
    dispatchQuiet([O.set(['tracks', ti, 'vecX'], vx), O.set(['tracks', ti, 'vecY'], vy)], { label: 'VEC ORBIT', merge: 'vecorb:' + ti });
    document.querySelectorAll('.n9-vec-pad[data-vec-track="' + ti + '"]').forEach(pad => {
      const puck = pad.querySelector('.n9-vec-puck');
      if (puck) { puck.style.left = vx + '%'; puck.style.top = vy + '%'; }
      const rd = pad.parentElement && pad.parentElement.querySelector('.n9-vec-read');
      if (rd) rd.textContent = 'X' + vx + ' Y' + vy;
    });
  }
}

function evalTrackModDelta(patch, ti, dst, bpm, tSec) {
  if (!patch || !Array.isArray(patch.mod) || !dst) return { deltaNorm: 0, lfoIdx: -1, hasRoute: false };
  let sum = 0;
  let mainLfo = -1;
  let hasRoute = false;
  for (const r of patch.mod) {
    if (!r || r.dst !== dst || !r.amt) continue;
    const li = N9_LFO_SRCS.indexOf(r.src);
    if (li < 0) continue;
    hasRoute = true;
    if (mainLfo < 0) mainLfo = li;
    const lfo = Array.isArray(patch.lfo) && patch.lfo[li] ? patch.lfo[li] : { shape: 0, rate: 50, depth: 100, uni: 0, div: 0 };
    const hz = lfoFreqHz(lfo, bpm);
    const ph = ((tSec * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;
    const val = previewLfo(lfo, ph);
    const dep = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
    sum += val * (Number(r.amt) / 100) * dep * 0.5;
  }
  return { deltaNorm: sum, lfoIdx: mainLfo, hasRoute };
}

function drawAllModulatedInfosliders(nowMs) {
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;

  // 1. Live-animated infoslider modulation ranges, needles & bottom fill bars
  const isls = document.querySelectorAll('.isl[data-mod-drop][data-mod-track]');
  isls.forEach(el => {
    if (el.classList.contains('dragging')) return;
    const ti = Number(el.getAttribute('data-mod-track'));
    const pad = Number(el.getAttribute('data-mod-pad') || 0);
    const dst = el.getAttribute('data-mod-drop') || '';
    const tr = s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const rng = el.querySelector('.isl-mod-range');
    const ndl = el.querySelector('.isl-mod-needle');
    // Keep the fill anchored at the user's setting.
    const res = evalTrackModDelta(patch, ti, dst, bpm, tSec);
    if (!res.hasRoute) {
      if (rng) rng.style.opacity = '0';
      if (ndl) ndl.style.opacity = '0';
      return;
    }
    const basePct = clamp(Number(el.getAttribute('data-isl-pct')) || 0, 0, 100);
    const livePct = clamp(basePct + res.deltaNorm * 100, 0, 100);
    const col = LFO_COLORS[res.lfoIdx] || '#38d9ff';
    if (rng) {
      rng.style.left = Math.min(basePct, livePct).toFixed(1) + '%';
      rng.style.width = Math.max(1.5, Math.abs(livePct - basePct)).toFixed(1) + '%';
      rng.style.background = col;
      rng.style.opacity = '0.18';
    }
    if (ndl) {
      ndl.style.left = livePct.toFixed(1) + '%';
      ndl.style.background = col;
      ndl.style.color = col;
      ndl.style.opacity = '1';
    }

  });

  // 2. Live-animated Vector XY pad puck from LFO → VEC X / VEC Y routes
  document.querySelectorAll('.n9-vec-pad[data-vec-track]').forEach(padEl => {
    const ti = Number(padEl.getAttribute('data-vec-track'));
    const tr = s.tracks[ti];
    if (!tr || tr.vecOrbit) return;
    const patch = activePatchFor(tr, 0);
    const rx = evalTrackModDelta(patch, ti, 'VEC X', bpm, tSec);
    const ry = evalTrackModDelta(patch, ti, 'VEC Y', bpm, tSec);
    if (!rx.hasRoute && !ry.hasRoute) return;
    const vx = clamp((tr.vecX != null ? Number(tr.vecX) : 50) + rx.deltaNorm * 100, 0, 100);
    const vy = clamp((tr.vecY != null ? Number(tr.vecY) : 50) + ry.deltaNorm * 100, 0, 100);
    const puck = padEl.querySelector('.n9-vec-puck');
    if (puck) {
      puck.style.left = vx.toFixed(1) + '%';
      puck.style.top = vy.toFixed(1) + '%';
    }
  });

  // 3. Live-animated Filter SVG cutoff indicator dot from LFO → CUTOFF / RESONANCE routes
  document.querySelectorAll('svg[data-flt-svg]').forEach(svg => {
    const ti = Number(svg.getAttribute('data-flt-svg'));
    const tr = s.tracks[ti];
    if (!tr) return;
    const patch = activePatchFor(tr, 0);
    if (!patch) return;
    const rc = evalTrackModDelta(patch, ti, 'CUTOFF', bpm, tSec);
    const rr = evalTrackModDelta(patch, ti, 'RESONANCE', bpm, tSec);
    let ghost = svg.querySelector('.flt-mod-ghost');
    if (!rc.hasRoute && !rr.hasRoute) {
      if (ghost) ghost.setAttribute('opacity', '0');
      return;
    }
    const vb = (svg.getAttribute('viewBox') || '0 0 196 74').trim().split(/\s+/).map(Number);
    const w = vb[2] || 196, h = vb[3] || 74;
    const cutNorm = clamp((Number(patch.cut != null ? patch.cut : 110) / 127) + rc.deltaNorm, 0, 1);
    const resNorm = clamp((Number(patch.res != null ? patch.res : 0) / 127) + rr.deltaNorm, 0, 1);
    const cx = 8 + cutNorm * (w - 16);
    const cy = clamp(h * 0.56 - resNorm * (h * 0.42), 8, h - 8);
    const col = LFO_COLORS[rc.hasRoute ? rc.lfoIdx : rr.lfoIdx] || '#38d9ff';
    if (!ghost) {
      ghost = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ghost.setAttribute('class', 'flt-mod-ghost');
      ghost.setAttribute('r', '5');
      ghost.setAttribute('pointer-events', 'none');
      svg.appendChild(ghost);
    }
    ghost.setAttribute('cx', cx.toFixed(1));
    ghost.setAttribute('cy', cy.toFixed(1));
    ghost.setAttribute('fill', col);
    ghost.setAttribute('fill-opacity', '0.85');
    ghost.setAttribute('stroke', '#ffffff');
    ghost.setAttribute('stroke-width', '1.4');
    ghost.setAttribute('opacity', '1');
  });
}

function updateLiveMetersAndVisuals(nowMs) {
  const bank=document.querySelector('.desk-bank');

  if (M.meters) {
    document.querySelectorAll('.track-vu-fill[data-vu-track]').forEach(el => {
      const ti = Number(el.getAttribute('data-vu-track'));
      const v = clamp(Number(M.meters[ti] || 0) * 140, 0, 100);
      if (el.classList.contains('vert')) el.style.height = v.toFixed(1) + '%';
      else el.style.width = v.toFixed(1) + '%';
    });
  }
  if (M.status && M.status.mix && Array.isArray(M.status.mix.groups)) {
    document.querySelectorAll('.group-vu-fill[data-vu-group]').forEach(el => {
      const gi = Number(el.getAttribute('data-vu-group'));
      const gp = M.status.mix.groups[gi];
      const v = clamp(Number((gp && gp.peak) || 0) * 140, 0, 100);
      if (el.classList.contains('vert')) el.style.height = v.toFixed(1) + '%';
      else el.style.width = v.toFixed(1) + '%';
    });
  }
  if (M.masterLR) {
    const lPct = clamp(Number(M.masterLR[0] || 0) * 140, 0, 100).toFixed(1) + '%';
    const rPct = clamp(Number(M.masterLR[1] || 0) * 140, 0, 100).toFixed(1) + '%';
    document.querySelectorAll('.master-vu-fill[data-vu-master="L"]').forEach(el => {
      if (el.classList.contains('vert')) el.style.height = lPct; else el.style.width = lPct;
    });
    document.querySelectorAll('.master-vu-fill[data-vu-master="R"]').forEach(el => {
      if (el.classList.contains('vert')) el.style.height = rPct; else el.style.width = rPct;
    });
  }
  const web = window.S88Web;
  const samples = web && typeof web.masterScope === 'function' ? web.masterScope() : null;
  const bins = web && typeof web.masterSpectrum === 'function' ? web.masterSpectrum() : null;
  drawMiniScope(samples);
  if(bank)bank.meter?.(M.meters,M.masterLR,samples);
  bindVideoStagePointer();
  bindVecPadPointer();
  drawAllLfoCanvases(nowMs);
  drawAllWavecubeCanvases(nowMs);
  drawAllModulatedInfosliders(nowMs);
  bindWavecubePointer();
  stepVectorOrbits(nowMs);
  renderVideoFrameNow(nowMs, samples, bins);
  updateCpuMonitorDom(nowMs, false);
}

// ======================================================================= PLAYHEAD & KEYBOARD SHORTCUTS
function tick(nowMs) {
  const tTick0 = performance.now();
  const s = song();
  const ph = document.getElementById('playhead');
  const location=document.querySelector('.ds-location');
  if ((ph||location) && s && M.transport) {
    const playing = isPlaying();
    const totalBars = (s.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0);
    if (totalBars > 0) {
      let steps = playing && typeof M.heardSteps === 'function' ? M.heardSteps() : (M.transport.posSteps || 0);
      if (playing) {
        arrLocatedStep = null;
        if (statusClock.valid) {
          const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
          const stepRate = (statusClock.bpm / 60) * 4;
          steps = statusClock.steps + dtSec * stepRate;
        }
      } else if (arrLocatedStep != null) {
        steps = arrLocatedStep;
      }
      let bar = mod(steps / 16, totalBars);
      if (ui.loop) {
        const ls = Math.floor(ui.loop.start_bar);
        const le = Math.max(ls + 1, Math.ceil(ui.loop.end_bar));
        if (bar >= le && bar < le + 0.15) bar = ls + (bar - le);
      }
      if(location){
        const beat=Math.floor(bar*4);
        if(location.beat!==beat){
          location.beat=beat;
          const counter=location.closest('.ds-counter');
          counter.dataset.beat=String(beat%4);
          counter.setAttribute('role','img');
          counter.setAttribute('aria-label','Bar '+(Math.floor(bar)+1)+', beat '+(beat%4+1));
          location.style.width=(beat*25/totalBars)+'%';
        }
      }
      if (ph) {
        const headEl = document.querySelector('.timeline .lane-head');
        const headW = (headEl && headEl.offsetWidth) || 220;
        const leftPx = headW + bar * BAR_W;
        ph.style.left = leftPx + 'px';
        ph.classList.toggle('on', playing && totalBars > 0);
        ph.classList.toggle('located', !playing && totalBars > 0);
        if (playing) {
          const scroller = ph.closest('.arrange-wrap');
          if (scroller && scroller.clientWidth > headW + 80) {
            if (leftPx > scroller.scrollLeft + scroller.clientWidth - 72 || leftPx < scroller.scrollLeft + headW) {
              scroller.scrollLeft = Math.max(0, leftPx - headW - 120);
            }
          }
        }
      }
      if (arrNoteEls.length) {
        const curStep = bar * 16;
        const nextLit = new Set();
        for (let i = 0; i < arrNoteEls.length; i++) {
          const item = arrNoteEls[i];
          if (curStep >= item.s0 && curStep < item.s1) {
            nextLit.add(item.el);
            if (!arrLitNotes.has(item.el)) item.el.classList.add('is-playing');
          }
        }
        arrLitNotes.forEach(node => {
          if (!nextLit.has(node)) node.classList.remove('is-playing');
        });
        arrLitNotes = nextLit;
      }
    } else {
      ph?.classList.remove('on', 'located');
    }
  }
  updateLiveMetersAndVisuals(nowMs || performance.now());
  // Live Note Editor playhead
  const nePh = document.getElementById('ne-playhead');
  if (nePh && ui.editor && ui.editor.pat >= 0 && s && isPlaying()) {
    const tr = s.tracks && s.tracks[ui.editor.track];
    const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
    const patLen = Math.max(16, (pat && pat.len) || 16);
    let steps = typeof M.heardSteps === 'function' ? M.heardSteps() : ((M.transport && M.transport.posSteps) || 0);
    if (statusClock.valid) {
      const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
      steps = statusClock.steps + dtSec * ((statusClock.bpm / 60) * 4);
    }
    const localStep = mod(steps, patLen);
    nePh.style.left = (78 + localStep * 34) + 'px';
    nePh.classList.add('on');
  } else if (nePh) {
    nePh.classList.remove('on');
  }
  const tTickEnd = performance.now();
  const up = cpuMon.uiPerf;
  up.frames++;
  up.workMs += Math.max(0, tTickEnd - tTick0);
  if (!up.secAt) up.secAt = tTickEnd;
  if (tTickEnd - up.secAt >= 1000) {
    const dt = Math.max(1, tTickEnd - up.secAt);
    up.fps = (up.frames * 1000) / dt;
    up.avgMs = up.workMs / Math.max(1, up.frames);
    up.busyPct = clamp((100 * up.workMs) / dt, 0, 100);
    up.frames = 0;
    up.workMs = 0;
    up.secAt = tTickEnd;
  }
  requestAnimationFrame(tick);
}

window.addEventListener('keydown', e => {
  if (e.target.closest?.('.studio-dialog')) return;
  if(ui.hub_open){
    if(e.key==='Escape'&&!activePicker){
      e.preventDefault();
      dispatchAction({do:'close_hub'});
    }
    return;
  }
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if ((e.key === '/' && (e.ctrlKey || e.metaKey)) || (e.key === '`' && !e.metaKey && !e.ctrlKey && !e.altKey)) {
    e.preventDefault();
    dispatchAction({ do: 'toggle_quick_repl' });
    return;
  }
  if (!e.metaKey && !e.ctrlKey && !e.altKey && !ui.editor && !ui.cof && !ui.guide && !ui.pro && !ui.hub_open && !ui.perf_open) {
    const roomKeys = { '1': 'score', '2': 'arrange', '3': 'sound', '4': 'mix', '5': 'learn', '6': 'repl' };
    if (roomKeys[e.key]) {
      e.preventDefault();
      dispatchAction({ do: 'set_tab', tab: roomKeys[e.key] });
      return;
    }
  }
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (ui.editor && !activePicker) {
    const kl = e.key.toLowerCase();
    const modK = e.metaKey || e.ctrlKey;
    if (modK && kl === 'z') {
      e.preventDefault();
      if (e.shiftKey) { if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } }
      else { if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } }
    } else if (modK && kl === 'a' && ui.editor.pat >= 0) {
      e.preventDefault();
      const pat = song().tracks[ui.editor.track].patterns[ui.editor.pat];
      ui.editor.sel = pat && pat.notes ? pat.notes.map((_, i) => i) : [];
      scheduleRender();
    } else if (modK && kl === 'c' && ui.editor.pat >= 0) {
      const pat = song().tracks[ui.editor.track].patterns[ui.editor.pat];
      const sel = (ui.editor.sel || []).filter(i => pat && pat.notes[i]);
      if (sel.length) {
        e.preventDefault();
        ui.editor.clip = sel.map(i => clone(pat.notes[i]));
      }
    } else if (modK && kl === 'v' && ui.editor.pat >= 0 && Array.isArray(ui.editor.clip) && ui.editor.clip.length) {
      e.preventDefault();
      const pat = song().tracks[ui.editor.track].patterns[ui.editor.pat];
      const steps = Math.max(16, pat.len || 16);
      const baseLen = pat.notes.length;
      const copies = ui.editor.clip.map(nt => Object.assign(clone(nt), { s: mod((nt.s | 0) + 1, steps) }));
      if (Doc.dispatch(E.addNotes(song(), ui.editor.track, ui.editor.pat, copies), { label: 'PASTE NOTES' })) {
        ui.editor.sel = copies.map((_, k) => baseLen + k);
        scheduleRender();
      }
    } else if (modK && kl === 'd') {
      e.preventDefault();
      dispatchAction({ do: 'ne_dup_notes' }, e, document.body);
    } else if (!modK && kl === 'd') {
      ui.editor.tool = 'draw'; scheduleRender();
    } else if (!modK && kl === 's') {
      ui.editor.tool = 'select'; scheduleRender();
    } else if (!modK && kl === 'b') {
      ui.editor.tool = 'sub'; scheduleRender();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      dispatchAction({ do: 'ne_del_selected' }, e, document.body);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      dispatchAction({ do: 'ne_transpose', semi: e.shiftKey ? 12 : 1 }, e, document.body);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      dispatchAction({ do: 'ne_transpose', semi: e.shiftKey ? -12 : -1 }, e, document.body);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      dispatchAction({ do: 'ne_nudge', delta: -1 }, e, document.body);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      dispatchAction({ do: 'ne_nudge', delta: 1 }, e, document.body);
    } else if (e.key === 'Escape') {
      if (ui.editor.sel && ui.editor.sel.length) { ui.editor.sel = []; scheduleRender(); }
      else { ui.editor = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else scheduleRender(); }
    }
  }
  else if (!ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.sound_editor && !ui.tf && !ui.guide && !ui.pro && !ui.home_spl && !ui.cpu_open && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4' || e.key === '5')) {
    const nextTab = e.key === '1' ? 'arrange' : (e.key === '2' ? 'lanes' : (e.key === '3' ? 'ops' : (e.key === '4' ? 'sound' : 'mix')));
    ui.tab = nextTab;
    ui.row_views = {};
    if (nextTab === 'sound') { loadPresetsFor(false); loadPresetsFor(true); }
    saveUiStateSync();
    scheduleRender();
  }
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) { if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } }
    else { if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } }
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && !ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.sound_editor && !ui.tf && !ui.guide && !ui.pro && !ui.home_spl && !ui.cpu_open) {
    if (song() && song().sections && song().sections.length) { e.preventDefault(); removeScene(ui.selected_sec); }
  } else if (e.key === 'Escape') {
    if (activePicker) { closeStellatePicker(); return; }
    if (ui.cpu_open) { ui.cpu_open = false; scheduleRender(); }
    if (ui.floppy_open) { ui.floppy_open = false; scheduleRender(); }
    else if (ui.home_spl) { ui.home_spl = null; scheduleRender(); }
    else if (ui.trans_pop) { ui.trans_pop = null; scheduleRender(); }
    else if (ui.tf) { ui.tf = null; scheduleRender(); }
    else if (ui.cell_pop) { ui.cell_pop = null; scheduleRender(); }
    else if (ui.sound_editor) { ui.sound_editor = null; scheduleRender(); }
    else if (ui.chord_pop) { stopChordLoop(false); ui.chord_pop = null; ui.home_drag = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else if (ui.pro && ui.pro.suspended) resumeProFromCof(); else scheduleRender(); }
    else if (ui.editor) { ui.editor = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else scheduleRender(); }
    else if (ui.guide) { closeGuide(false); }
    else if (ui.pro) { closePro(false); }
    else if (ui.loop) { clearLoop(); }
  }
});

// ======================================================================= BOOT
async function boot() {
  applyLookClass(ui.look);
  probeLocalSamples();
  try {
    await Promise.all([M.ready, SPL.ensureReady()]);
    if (!M.song && M.newSong) M.song = M.newSong();
    Doc.ensure();
    initialDemoSong = clone(M.song);

    // Restore saved user song & workspace state instead of resetting to the demo song!
    const savedSong = await loadSavedDraft();
    if (savedSong) {
      // Repair any earlier section transitions that mistakenly pinned beat=0 (start of section)
      if (Array.isArray(savedSong.sections)) {
        for (const sec of savedSong.sections) {
          if (sec && sec.transition && sec.transition.mode && sec.transition.mode !== 'SPL' && sec.transition.beat === 0) {
            delete sec.transition.beat;
            delete sec.transition.beats;
          }
        }
      }
      Doc.load(savedSong, { keepHistory: false });
      if (M.flush) M.flush();
    } else if (M.flush) {
      M.flush();
    }
    restoreUiState(M.song);
    if (ui.tab === 'sound' && M.song && M.song.tracks.length) {
      loadPresetsFor(M.song.tracks[ui.sound_tab.track || 0].mode === 3);
    }

    // Keep Play/Stop button, smooth playhead clock, sample-accurate quantized loop, and point automation lanes in sync
    let lastStatusPlaying = isPlaying();
    const prevOnStatus = M.onStatus;
    M.onStatus = st => {
      if (typeof prevOnStatus === 'function') prevOnStatus(st);
      if (st && Array.isArray(st.stolen)) {
        const tNowSt = performance.now();
        for (let si = 0; si < st.stolen.length; si++) {
          const val = Number(st.stolen[si]) || 0;
          if (cpuMon.stolenPrev[si] != null && val > cpuMon.stolenPrev[si]) cpuMon.stolenAt[si] = tNowSt;
          cpuMon.stolenPrev[si] = val;
        }
      }
      const nowPlaying = !!(st && st.transport && st.transport.playing);
      if (nowPlaying !== lastStatusPlaying) {
        lastStatusPlaying = nowPlaying;
        if (!nowPlaying) {
          loopArmedForWrap = false;
          prevLoopBar = -1;
          statusClock.valid = false;
        }
        if (!ui.suppressRender) scheduleRender();
      }
      if (nowPlaying && song()) {
        const sNow = song();
        const totalBars = (sNow.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0);
        const steps = typeof M.heardSteps === 'function' ? M.heardSteps() : ((st.transport && st.transport.posSteps) || 0);
        statusClock.steps = steps;
        statusClock.atMs = performance.now();
        statusClock.bpm = (st.transport && st.transport.bpm) || sNow.bpm || 120;
        statusClock.valid = true;
        const curBar = totalBars > 0 ? mod(steps / 16, totalBars) : (steps / 16);
        if (ui.loop) {
          const loopStart = Math.floor(ui.loop.start_bar);
          const loopEnd = Math.max(loopStart + 1, Math.ceil(ui.loop.end_bar));
          const lastBarIdx = loopEnd - 1;
          // Detect sample-accurate wrap back to loopStart
          if (prevLoopBar >= 0 && curBar < prevLoopBar - 0.3) {
            loopArmedForWrap = false;
          }
          // C++ locate() executes at the END of the current bar ((floor(pos16/16)+1)*16),
          // so arming locate(loopStart) once we enter the final bar wraps at sample-exact loopEnd!
          const inLastBar = curBar >= lastBarIdx + 0.05 && curBar < loopEnd - 0.02;
          const outOfRange = curBar >= loopEnd + 0.02 || curBar < loopStart - 0.05;
          if ((inLastBar || outOfRange) && !loopArmedForWrap) {
            loopArmedForWrap = true;
            if (M.locate) M.locate({ bar: loopStart });
          }
          prevLoopBar = curBar;
        } else {
          loopArmedForWrap = false;
          prevLoopBar = -1;
        }
        applyAutomationAtBar(sNow, curBar);
      }
    };

    Doc.listeners.push(() => {
      scheduleSaveDraft();
      if (!ui.suppressRender) scheduleRender();
    });
    ui.ready = true;
    await tryImportFromHash(location.hash);
    window.addEventListener('hashchange', () => { tryImportFromHash(location.hash); });
    window.addEventListener('dragover', e => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    });
    window.addEventListener('drop', e => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      const f = files[0];
      if (f && (String(f.type || '').startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name || ''))) {
        e.preventDefault();
        importFloppyImageFile(f);
      }
    });
    await renderNow();
    requestAnimationFrame(tick);
  } catch (e) {
    console.error('Stellate SPL Home boot error:', e);
    if (appEl) appEl.innerHTML = '<div class="loading">Could not start Stellate 88: ' + String(e && e.message || e).replace(/[<>&]/g, '') + '</div>';
  }
}

let s88ToastTimer = null;
function showS88Toast(msg) {
  let el = document.getElementById('s88-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 's88-toast';
    el.className = 's88-toast';
    document.body.appendChild(el);
  }
  el.textContent = String(msg || '');
  el.style.display = 'block';
  el.classList.add('show');
  if (s88ToastTimer) clearTimeout(s88ToastTimer);
  s88ToastTimer = setTimeout(() => { el.classList.remove('show'); el.style.display = 'none'; }, 3200);
}

async function tryImportFromHash(hash) {
  const NP = window.S88N9Pack;
  const h = String(hash || '');
  if (!NP || (!h.startsWith('#s=') && !h.startsWith('#p='))) return false;
  try {
    if (h.startsWith('#s=')) {
      const loaded = await NP.decodeSongHash(h);
      if (!loaded || !Array.isArray(loaded.tracks)) {
        showS88Toast('Invalid shared song URL');
        return false;
      }
      if (typeof Doc.load === 'function') Doc.load(loaded);
      else if (M.setSong) M.setSong(loaded);
      if (M.flush) M.flush();
      showS88Toast(`Loaded shared song "${loaded.name || 'UNTITLED'}"`);
      scheduleRender();
      return true;
    }
    if (h.startsWith('#p=')) {
      const pr = NP.decodePresetHash(h);
      if (!pr || !pr.patch) {
        showS88Toast('Invalid N9P1 preset URL');
        return false;
      }
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, ((song() && song().tracks) || []).length - 1));
      const ops = [
        O.set(['tracks', ti, 'patch'], pr.patch),
        O.set(['tracks', ti, 'vecOn'], pr.vecOn ? 1 : 0),
        O.set(['tracks', ti, 'vecX'], pr.vecX),
        O.set(['tracks', ti, 'vecY'], pr.vecY),
        O.set(['tracks', ti, 'vecOrbit'], pr.vecOrbit),
      ];
      Doc.dispatch(ops, { label: 'LOAD N9P1 PRESET ' + pr.name });
      showS88Toast(`Imported N9P1 "${pr.name}" (${pr.byteLen} B) → Track ${ti + 1}`);
      scheduleRender();
      return true;
    }
  } catch (e) {
    showS88Toast('Could not decode shared URL');
  }
  return false;
}

// ============================================================================
// MINIMAL-DESIGN CASCADING DEEP MENU CONTROLLER (#raw-deep-menu)
// ============================================================================
let rawDeepMenuEl = null;
let rawDeepMenuBound = false;
let rawDeepMenuAct = null;
let rawDeepMenuAnchor = null;

function closeRawDeepMenu() {
  if (rawDeepMenuEl && rawDeepMenuEl.parentNode) rawDeepMenuEl.parentNode.removeChild(rawDeepMenuEl);
  rawDeepMenuEl = null;
  rawDeepMenuAct = null;
  rawDeepMenuAnchor = null;
}

function bindRawDeepMenuGlobal() {
  if (rawDeepMenuBound) return;
  rawDeepMenuBound = true;
  document.addEventListener('pointerdown', ev => {
    if (!rawDeepMenuEl) return;
    if (rawDeepMenuEl.contains(ev.target)) return;
    if (rawDeepMenuAnchor && rawDeepMenuAnchor.contains && rawDeepMenuAnchor.contains(ev.target)) return;
    closeRawDeepMenu();
  }, true);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && rawDeepMenuEl) {
      ev.stopPropagation();
      closeRawDeepMenu();
    }
  }, true);
}

function rawAddTrackKind(kind) {
  const s = song();
  if (!M.newTrack || !Array.isArray(s.tracks)) return;
  const idx = s.tracks.length;
  let tr;
  if (kind === 'drums') {
    const baseKit = (s.tracks.find(t => t && t.mode === 3 && t.kit) || {}).kit;
    const kit = baseKit ? JSON.parse(JSON.stringify(baseKit)) : null;
    tr = M.newTrack(idx, { name: 'DRUMS ' + (idx + 1), mode: 3, kit, level: 90 });
  } else if (kind === 'voice') {
    const vPatch = M.patch ? M.patch({ name: 'CHOIR BOT', ops: [M.op({ type: 'VOICE', choir: 2, detune: 12 })], filter: 0, width: 70 }) : null;
    tr = M.newTrack(idx, { name: 'VOICE ' + (idx + 1), mode: 4, patch: vPatch, level: 82 });
  } else {
    const mPatch = M.patch ? M.patch({ name: 'GRAND PIANO', algo: 0 }) : null;
    tr = M.newTrack(idx, { name: 'TRACK ' + (idx + 1), mode: 0, patch: mPatch, level: 80 });
  }
  const nextTracks = s.tracks.concat([tr]);
  const nextScenes = (s.scenes || []).map(sc => Object.assign({}, sc, { pats: (sc.pats || []).concat([-1]) }));
  Doc.dispatch([O.set(['tracks'], nextTracks), O.set(['scenes'], nextScenes)], { label: 'ADD ' + kind.toUpperCase() + ' TRACK' });
  ui.active_track = idx;
  scheduleRender();
}

function buildRawMenuTree(act) {
  const s = song();
  const menu = act.menu || '';
  const ti = clamp(Number(act.track ?? ui.active_track ?? 0), 0, Math.max(0, s.tracks.length - 1));
  const tr = s.tracks[ti];
  const selSec = clamp(ui.selected_sec || 0, 0, Math.max(0, s.sections.length - 1));

  if (menu === 'add_track') {
    return [
      { label: 'Melodic / Acoustic Model', onSelect: () => rawAddTrackKind('melodic') },
      { label: 'Voice & Choir', onSelect: () => rawAddTrackKind('voice') },
      { label: 'Drums & Percussion', onSelect: () => rawAddTrackKind('drums') },
    ];
  }

  if (menu === 'key_scale') {
    const kNames = (H && H.KEYS) || ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const sNames = (H && H.SCALES) ? Object.keys(H.SCALES) : ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'PENTATONIC', 'BLUES'];
    return [
      { label: 'Key (' + (kNames[s.key || 0] || 'C') + ')', children: kNames.map((kn, ki) => ({ label: kn, active: (s.key || 0) === ki, onSelect: () => modulateSong(ki, s.scale || 'MAJOR') })) },
      { label: 'Scale (' + (s.scale || 'MAJOR') + ')', children: sNames.map(sn => ({ label: sn, active: (s.scale || 'MAJOR') === sn, onSelect: () => modulateSong(s.key || 0, sn) })) },
      { label: 'Modulate -5th', onSelect: () => dispatchAction({ do: 'frame_move', dir: 'DOWN' }) },
      { label: 'Modulate +5th', onSelect: () => dispatchAction({ do: 'frame_move', dir: 'UP' }) },
      { label: 'Circle of Fifths', onSelect: () => dispatchAction({ do: 'open_cof', sec: selSec, chord: -1 }) },
    ];
  }

  if (menu === 'song_menu') {
    const qg = (SPL.meta && SPL.meta.quickGenres) || [];
    const composeChildren = [
      { label: 'Step-by-Step (516 Genres)', onSelect: () => openGuide() },
      { label: 'Pro Motif Composer', onSelect: () => openPro() },
      { label: 'Energy Curve', onSelect: () => dispatchAction({ do: 'energy_open' }) },
    ];
    if (qg.length) {
      composeChildren.push({ label: 'Quick Genre', children: qg.slice(0, 24).map(g => ({ label: typeof g === 'string' ? g : (g.label || g.name || g.id), onSelect: () => openGuide(typeof g === 'string' ? g : (g.id || g.name)) })) });
    }
    return [
      { label: 'Compose', children: composeChildren },
      { label: 'Add Track', children: buildRawMenuTree({ menu: 'add_track' }) },
      { label: 'Sections', children: [
        { label: '+ Insert 4-Bar Scene', onSelect: () => insertSceneAt(s.sections.length ? selSec + 1 : 0) },
        { label: 'Duplicate Selected Scene', onSelect: () => duplicateScene(selSec) },
        { label: 'Erase Selected Scene', onSelect: () => removeScene(selSec) },
      ] },
      { label: 'Transform Lanes', onSelect: () => openTransforms(selSec, ti) },
      { label: 'Library, Samples & Studios (Hub)', onSelect: () => dispatchAction({ do: 'open_hub', tab: 'songs' }) },
      { label: '90s Sample CDs & Archive.org', onSelect: () => dispatchAction({ do: 'open_hub', tab: 'samples' }) },
      { label: 'Perform (Looper / DJ / MIDI Zones)', onSelect: () => dispatchAction({ do: 'open_perform', tab: 'looper' }) },
      { label: 'Voice Check (Yes / No)', onSelect: () => dispatchAction({ do: 'open_vcheck' }) },
      { label: 'Add Submix Bus', onSelect: () => dispatchAction({ do: 'sub_add' }) },
      { label: 'Silicon Patchbay', onSelect: () => dispatchAction({ do: 'open_patchbay' }) },
      { label: 'Optical Floppy (Save / Load PNG)', onSelect: () => dispatchAction({ do: 'open_floppy' }) },
      { label: 'Home SPL Source', onSelect: () => dispatchAction({ do: 'open_home_spl' }) },
    ];
  }

  if (menu === 'sec_trans') {
    const si = clamp(Number(act.sec) || 0, 0, Math.max(0, s.sections.length - 1));
    const sec = s.sections[si];
    const cur = (sec && sec.transition) || {};
    const modes = (M.TRANSITION_MODES && M.TRANSITION_MODES.length)
      ? M.TRANSITION_MODES
      : ['STUTTER', 'FILTER SWEEP', 'TAPE STOP', 'ECHO OUT', 'RISER', 'CROSSFADE', 'HALF-TIME', 'REVERB WASH', 'GATE CUT'];
    const lens = ['1/2 BAR', '1 BAR', '2 BARS', '4 BARS'];
    return [
      { label: 'Mode (' + (cur.mode || 'NONE') + ')', children: modes.map(md => ({
        label: md,
        active: cur.mode === md,
        onSelect: () => dispatchAction({ do: 'set_section_trans', sec: si, field: 'mode' }, null, { value: md }),
      })) },
      { label: 'Length (' + (cur.length || '1 BAR') + ')', children: lens.map(ln => ({
        label: ln,
        active: cur.length === ln,
        onSelect: () => dispatchAction({ do: 'set_section_trans', sec: si, field: 'length' }, null, { value: ln }),
      })) },
      { label: 'Clear Transition', onSelect: () => dispatchAction({ do: 'clear_section_trans', sec: si }) },
    ];
  }

  if (menu === 'vid_trans') {
    const si = clamp(Number(act.sec) || 0, 0, Math.max(0, ((ensureVideoProject() && ensureVideoProject().scenes) || []).length - 1));
    const modes = (window.S88VideoEngine && window.S88VideoEngine.TRANS_MODES) || ['CUT', 'FADE', 'WIPE_L', 'WIPE_R', 'WIPE_U', 'WIPE_D', 'IRIS', 'ZOOM'];
    return modes.map(md => ({
      label: typeof md === 'string' ? md : (md.label || md.id || String(md)),
      onSelect: () => {
        const val = typeof md === 'string' ? md : (md.id || String(md));
        dispatchAction({ do: 'vid_scene_select', scene: si });
        dispatchAction({ do: 'vid_trans_mode' }, null, { value: val });
      },
    }));
  }

  if (menu === 'send_fx_pick') {
    const fi = clamp(Number(act.idx) || 0, 0, 2);
    const fxTypes = M.FX_TYPES || ['OFF', 'HALL', 'PLATE', 'ROOM', 'ECHO', 'PING-PONG', 'ENSEMBLE'];
    const cur = (s.fx && s.fx[fi] && s.fx[fi].type) || 'OFF';
    return fxTypes.map(ft => ({
      label: ft,
      active: cur === ft,
      onSelect: () => {
        Doc.dispatch([O.set(['fx', fi, 'type'], ft)], { label: 'SEND ' + ['A', 'B', 'C'][fi] + ' ' + ft });
        scheduleRender();
      },
    }));
  }

  if (menu === 'sub_fx_pick') {
    const bi = clamp(Number(act.idx) || 0, 0, 3);
    const fxTypes = M.FX_TYPES || ['OFF', 'COMPRESSOR', 'DRIVE', 'ENSEMBLE', 'HALL', 'PLATE', 'ROOM', 'ECHO', 'CHORUS'];
    const g = Array.isArray(s.groups) && s.groups[bi];
    const cur = (g && Array.isArray(g.inserts) && g.inserts[0] && g.inserts[0].type) || 'OFF';
    return fxTypes.map(ft => ({
      label: ft,
      active: cur === ft,
      onSelect: () => dispatchAction({ do: 'sub_ins_type', idx: bi }, null, { value: ft }),
    }));
  }

  if (menu === 'master_menu') {
    const fxTypes = M.FX_TYPES || ['OFF', 'HALL', 'PLATE', 'ROOM', 'ECHO', 'PING-PONG', 'ENSEMBLE'];
    const makeSendMenu = idx => ({
      label: 'Send FX ' + ['A', 'B', 'C'][idx] + ' (' + ((s.fx && s.fx[idx] && s.fx[idx].type) || 'OFF') + ')',
      children: fxTypes.map(ft => ({
        label: ft,
        active: s.fx && s.fx[idx] && s.fx[idx].type === ft,
        onSelect: () => {
          Doc.dispatch([O.set(['fx', idx, 'type'], ft)], { label: 'SEND ' + ['A', 'B', 'C'][idx] + ' ' + ft });
          scheduleRender();
        },
      })),
    });
    return [
      makeSendMenu(0),
      makeSendMenu(1),
      makeSendMenu(2),
      { label: 'Auto EQ All Tracks', onSelect: () => dispatchAction({ do: 'mix_smart_eq' }) },
      { label: 'Auto Mix (-14 LUFS)', onSelect: () => dispatchAction({ do: 'mix_smart_mix' }) },
      { label: 'Toggle Mono Bass', onSelect: () => dispatchAction({ do: 'mix_toggle_bus', field: 'monoBass' }) },
      { label: 'Toggle Dither', onSelect: () => dispatchAction({ do: 'mix_toggle_bus', field: 'dither' }) },
      { label: 'Add Submix Bus', onSelect: () => dispatchAction({ do: 'sub_add' }) },
      { label: 'Silicon Patchbay', onSelect: () => dispatchAction({ do: 'open_patchbay' }) },
      { label: 'Optical Floppy Export', onSelect: () => dispatchAction({ do: 'open_floppy' }) },
      { label: 'Songs & Samples Hub', onSelect: () => dispatchAction({ do: 'open_hub', tab: 'songs' }) },
    ];
  }

  if (!tr) return [];

  if (menu === 'track_more') {
    return [
      { label: 'Audition Note', onSelect: () => previewNote(ti, tr.mode === 3 ? 0 : 60, 420) },
      { label: 'Open Sound / Voice / Cube', onSelect: () => dispatchAction({ do: 'raw_open_drawer', drawer: 'sound', track: ti }) },
      { label: tr.mode === 3 ? 'Open Drum Editor' : 'Open Note Editor', onSelect: () => openCellEditor(selSec, ti, false, null) },
      { label: 'Duplicate Track', onSelect: () => {
        const copy = JSON.parse(JSON.stringify(tr));
        copy.name = (tr.name || 'TRACK') + ' 2';
        const nextTracks = s.tracks.slice();
        nextTracks.splice(ti + 1, 0, copy);
        const nextScenes = (s.scenes || []).map(sc => {
          const pats = (sc.pats || []).slice();
          pats.splice(ti + 1, 0, pats[ti] != null ? pats[ti] : -1);
          return Object.assign({}, sc, { pats });
        });
        Doc.dispatch([O.set(['tracks'], nextTracks), O.set(['scenes'], nextScenes)], { label: 'DUP TRACK' });
        scheduleRender();
      } },
      { label: 'Remove Track', onSelect: () => {
        if (s.tracks.length <= 1) return;
        const nextTracks = s.tracks.filter((_, idx) => idx !== ti);
        const nextScenes = (s.scenes || []).map(sc => Object.assign({}, sc, { pats: (sc.pats || []).filter((_, idx) => idx !== ti) }));
        Doc.dispatch([O.set(['tracks'], nextTracks), O.set(['scenes'], nextScenes)], { label: 'REMOVE TRACK' });
        ui.active_track = clamp(ui.active_track, 0, nextTracks.length - 1);
        scheduleRender();
      } },
    ];
  }

  if (menu === 'track_ops') {
    const deck = (SPL.meta && SPL.meta.deck) || {};
    const follows = ['DEGREE', 'CHORD', 'ROOT', 'SCALE', 'OFF'];
    const items = [
      { label: 'Open Transform Lanes', onSelect: () => openTransforms(selSec, ti) },
      { label: tr.mode === 3 ? 'Open Drum Editor' : 'Open Note Editor', onSelect: () => openCellEditor(selSec, ti, false, null) },
      { label: 'Chord Follow (' + (tr.follow || 'DEGREE') + ')', children: follows.map(fl => ({
        label: fl,
        active: (tr.follow || 'DEGREE') === fl,
        onSelect: () => { Doc.dispatch([O.set(['tracks', ti, 'follow'], fl)], { label: 'FOLLOW ' + fl }); scheduleRender(); },
      })) },
    ];
    for (const grp of ['time', 'pitch', 'order', 'shape']) {
      const list = Array.isArray(deck[grp]) ? deck[grp] : [];
      if (list.length) {
        items.push({ label: 'Transform: ' + grp.toUpperCase(), children: list.map(op => ({
          label: typeof op === 'string' ? op : (op.label || op.name || op.id),
          onSelect: () => dispatchAction({ do: 'tf_apply_op', sec: selSec, track: ti, op: typeof op === 'string' ? op : (op.id || op.name) }),
        })) });
      }
    }
    return items;
  }

  if (menu === 'track_fx') {
    const fxTypes = (M.FX_TYPES || ['HALL', 'PLATE', 'ROOM', 'ECHO', 'PING-PONG', 'CHORUS', 'DRIVE', 'COMP']).filter(x => x !== 'OFF');
    const curIns = Array.isArray(tr.inserts) ? tr.inserts : [];
    const outOpts = ['MASTER', 'SUB 1', 'SUB 2', 'SUB 3', 'SUB 4'];
    const items = [
      { label: 'Track EQ', children: [
        { label: (tr.eq && tr.eq.on === false) ? 'Enable Track EQ' : 'Bypass Track EQ', onSelect: () => dispatchAction({ do: 'mix_eq_toggle', track: ti }) },
        { label: 'Reset EQ Flat', onSelect: () => dispatchAction({ do: 'mix_eq_flat', track: ti }) },
      ] },
      { label: 'Add Insert FX', children: fxTypes.map(ft => ({
        label: ft,
        onSelect: () => {
          const next = curIns.slice(0, 2).concat([{ type: ft, on: true, mix: 60, mode: 0, p: [50, 50, 50, 50] }]);
          Doc.dispatch([O.set(['tracks', ti, 'inserts'], next)], { label: 'ADD FX ' + ft });
          scheduleRender();
        },
      })) },
      { label: 'Route Output (' + (outOpts[tr.out || 0] || 'MASTER') + ')', children: outOpts.map((nm, oi) => ({
        label: nm,
        active: (tr.out || 0) === oi,
        onSelect: () => { Doc.dispatch([O.set(['tracks', ti, 'out'], oi)], { label: 'ROUTE ' + nm }); scheduleRender(); },
      })) },
    ];
    if (curIns.length) {
      items.push({ label: 'Active Inserts (' + curIns.length + ')', children: curIns.map((ins, si) => ({
        label: (ins.on === false ? '[OFF] ' : '[ON] ') + (ins.type || 'FX'),
        children: [
          { label: ins.on === false ? 'Enable' : 'Bypass', onSelect: () => dispatchAction({ do: 'mix_ins_toggle', track: ti, slot: si }) },
          { label: 'Remove', onSelect: () => dispatchAction({ do: 'mix_ins_remove', track: ti, slot: si }) },
        ],
      })) });
    }
    return items;
  }

  if (menu === 'track_inst') {
    const isDrums = tr.mode === 3;
    if (isDrums) {
      loadPresetsFor(true);
      const kits = presetCache.kits || [];
      const acoustic = (SPL.meta && SPL.meta.acousticDrums) || [];
      const items = [];
      if (kits.length) {
        const byCat = new Map();
        for (const k of kits) {
          const cat = k.cat || k.category || k.group || 'Kits';
          if (!byCat.has(cat)) byCat.set(cat, []);
          byCat.get(cat).push(k);
        }
        for (const [cat, list] of byCat.entries()) {
          items.push({ label: cat, children: list.map(p => ({ label: p.name || 'Kit', onSelect: () => { applyPresetToTrack(ti, p); previewNote(ti, 0, 220); } })) });
        }
      } else {
        items.push({ label: 'Loading drum kits…', onSelect: () => {} });
      }
      if (acoustic.length) {
        items.push({ label: 'Acoustic Drums', children: acoustic.map(a => ({ label: a.name || a.label || String(a), onSelect: () => dispatchAction({ do: 'raw_open_drawer', drawer: 'sound', track: ti }) })) });
      }
      items.push({ label: 'Open Drum / Sound Editor', onSelect: () => dispatchAction({ do: 'raw_open_drawer', drawer: 'sound', track: ti }) });
      return items;
    }

    loadPresetsFor(false);
    const patches = presetCache.patches || [];
    const n9Presets = (SPL.meta && SPL.meta.n9SoundPresets) || [];
    const items = [];
    if (n9Presets.length) {
      items.push({ label: 'Neural9 & Models', children: n9Presets.map((np, idx) => ({
        label: np.name || np.label || ('Preset ' + (idx + 1)),
        onSelect: () => {
          dispatchAction({ do: 'snd_apply_n9_preset', track: ti }, null, { value: String(idx) });
          previewNote(ti, 60, 420);
        },
      })) });
    }
    const voxList = patches.filter(p => /vox|voice|choir|sing|talk|speech|soprano|alto|tenor|bass/i.test((p.cat || '') + ' ' + (p.name || '')));
    items.push({ label: 'Voice & Choir', children: [
      { label: 'Open Voice & Lyrics Panel', onSelect: () => { ui.raw_sound_mode = 'rows'; dispatchAction({ do: 'raw_open_drawer', drawer: 'sound', track: ti }); } },
      ...voxList.slice(0, 40).map(p => ({ label: p.name || 'Voice', onSelect: () => { applyPresetToTrack(ti, p); previewNote(ti, 60, 420); } })),
    ] });
    if (patches.length) {
      const byCat = new Map();
      for (const p of patches) {
        const cat = p.cat || p.category || p.group || 'Presets';
        if (!byCat.has(cat)) byCat.set(cat, []);
        byCat.get(cat).push(p);
      }
      for (const [cat, list] of byCat.entries()) {
        items.push({ label: cat, children: list.map(p => ({ label: p.name || 'Patch', onSelect: () => { applyPresetToTrack(ti, p); previewNote(ti, 60, 420); } })) });
      }
    } else {
      items.push({ label: 'Loading presets…', onSelect: () => {} });
    }
    return items;
  }

  return [];
}

function renderRawDeepMenuCols(items, anchorRect) {
  closeRawDeepMenu();
  const root = document.createElement('div');
  root.id = 'raw-deep-menu';
  root.className = 'raw-deep-menu';
  root.setAttribute('role', 'menu');
  document.body.appendChild(root);
  rawDeepMenuEl = root;

  const openCols = [];
  function showCol(colItems, depth, leftPx, topPx) {
    while (openCols.length > depth) {
      const old = openCols.pop();
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
    const col = document.createElement('div');
    col.className = 'raw-menu-col';
    col.style.position = 'fixed';
    col.style.maxHeight = Math.max(220, window.innerHeight - 24) + 'px';
    col.style.overflowY = 'auto';
    for (const it of colItems) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'raw-menu-item' + (it.active ? ' active' : '') + (it.children ? ' branch' : '');
      const lbl = document.createElement('span');
      lbl.className = 'raw-menu-lbl';
      lbl.textContent = it.label || '';
      btn.appendChild(lbl);
      if (it.children) {
        const car = document.createElement('span');
        car.className = 'raw-menu-caret';
        car.textContent = '▸';
        btn.appendChild(car);
        const openChild = () => {
          col.querySelectorAll('.raw-menu-item.open').forEach(x => x.classList.remove('open'));
          btn.classList.add('open');
          const br = btn.getBoundingClientRect();
          showCol(it.children, depth + 1, br.right - 2, br.top);
        };
        btn.addEventListener('pointerenter', openChild);
        btn.addEventListener('click', ev => { ev.stopPropagation(); openChild(); });
      } else {
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          closeRawDeepMenu();
          if (typeof it.onSelect === 'function') it.onSelect();
        });
      }
      col.appendChild(btn);
    }
    root.appendChild(col);
    const w = col.offsetWidth || 240;
    const h = col.offsetHeight || 160;
    let x = leftPx;
    if (x + w > window.innerWidth - 8) x = Math.max(8, (depth === 0 ? window.innerWidth - w - 8 : leftPx - w - 220));
    let y = Math.min(Math.max(8, topPx), Math.max(8, window.innerHeight - h - 8));
    col.style.left = x + 'px';
    col.style.top = y + 'px';
    openCols.push(col);
  }

  showCol(items, 0, anchorRect.left, anchorRect.bottom + 2);
}

function rawOpenDeepMenu(act, anchorEl) {
  bindRawDeepMenuGlobal();
  if (rawDeepMenuEl && rawDeepMenuAnchor === anchorEl) {
    closeRawDeepMenu();
    return;
  }
  rawDeepMenuAct = act;
  rawDeepMenuAnchor = anchorEl;
  const items = buildRawMenuTree(act);
  const rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : { left: 40, bottom: 56 };
  renderRawDeepMenuCols(items, rect);
}

// Preload presets & kits so Instrument Deep Menus are instant on first click
setTimeout(() => { loadPresetsFor(false); loadPresetsFor(true); }, 300);

window.S88SplHome = { render: scheduleRender, ui, openGuide, openTransforms };
boot();
})();
