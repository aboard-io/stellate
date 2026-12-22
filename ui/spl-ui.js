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
const BAR_W_STAFF = 240;
function activeBarW() { return ui.arr_notation ? BAR_W_STAFF : BAR_W; }
const STEP_W = 34;
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const appEl = document.getElementById('app');

function storedLook() {
  try { return localStorage.getItem('s88.studio.look') === 'studio' ? 'studio' : 'pixel'; }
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
  kbd_size: 61,        // 61-key (5-octave) or 88-key (full piano A0..C8)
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
  scope_open: false,   // Expanded Smart Oscilloscope & Stereo Analyzer modal
  scope_mode: 'dual',  // 'dual' | 'wave' | 'spec' | 'xy' | 'quad'
  scope_time: 'auto',  // 'auto' | '1cyc' | '5ms' | '20ms' | 'beat'
  scope_ch: 'lr',      // 'lr' | 'ms' | 'mono'
  scope_hold: false,
  scope_persist: true,
  style_open: false,   // Adjustable Core Component Styles popover/modal
  style_prefs: { theme: 'paper', lines: 'bold', density: 'std', fxLook: 'tinted', fillAlpha: 36, fxVisH: 56 },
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
  wb_tab: 'modules',
  wb_cat: 'ui',
  wb_sel_id: '',
  wb_sel_name: '',
  wb_proto: '-- all --',
  wb_method: '',
  wb_view_mode: 'method',
  wb_query: '',
  wb_pane: 1,
  wb_help_open: true,
  wb_console_open: true,
  wb_repl_inp: '',
  wb_paint_tool: 'draw',
  wb_paint_col: '#38d9ff',
  wb_dve_rx: 0,
  wb_dve_ry: 0,
  wb_dve_rz: 0,
  wb_solar_on: false,
  raw_drawer: '',
  zoom_row: null,
  final_desk_detail: false,
  studio_app: 'gallery',
  studio_room_id: '',
  studio_room_path: '',
  studio_room_title: '',
  raw_sound_mode: 'n9',
  arr_notation: false,
  tempo_row: null, // (the TEMPO row: null, there when the song has a curve)
  raw_kbd_open: false,
  meter_open: false,
  tuning_open: false,
  tuning_target: 'song',
  tuning_scl_draft: '',
  tuning_err: '',
  tuning_msg: '',
};

const AUTO_PARAMS = [
  { id: 'cutoff', label: 'Cutoff', lo: 0, hi: 127, paramKey: 'cutoff', cat: 'Filter', icon: '🎛', cc: 'CC 74', padPath: ['filter', 'cutoff'] },
  { id: 'res', label: 'Resonance', lo: 0, hi: 127, paramKey: 'res', cat: 'Filter', icon: '〜', cc: 'CC 71', padPath: ['filter', 'res'] },
  { id: 'drive', label: 'Drive', lo: 0, hi: 100, paramKey: 'drive', cat: 'Filter', icon: '🔥', cc: 'CC 18', padPath: ['drive'] },
  { id: 'grit', label: 'Grit', lo: 0, hi: 100, paramKey: 'grit', cat: 'Filter', icon: '▒', cc: 'CC 19', padPath: ['grit'] },
  { id: 'level', label: 'Level', lo: 0, hi: 100, paramKey: 'level', cat: 'Mix', icon: '🎚', cc: 'CC 7', padPath: ['gain'] },
  { id: 'pan', label: 'Pan', lo: -100, hi: 100, paramKey: 'pan', cat: 'Mix', icon: '↔', cc: 'CC 10', padPath: ['pan'] },
  { id: 'width', label: 'Width', lo: 0, hi: 200, paramKey: 'width', cat: 'Mix', icon: '⇔', cc: 'CC 93', padPath: ['width'] },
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
  { id: 'n9_space',  label: 'Room / Hall / Rotary',      lo: 0, hi: 100, paramKey: 'breath', cat: 'Expression', icon: '∿', cc: 'CC 28', opPath: ['ops', 0, 'breath'], padPath: ['ops', 0, 'breath'] },
];

let lastSceneClick = { sec: -1, time: 0 };
let loopArmedForWrap = false;
let prevLoopBar = -1;

// Unified Built-in Tunings (15 temperaments, EDOs, maqams, dastgahs & gamelan scales)
const BUILT_IN_TUNINGS = (() => {
  const tw = (name, group, c, tip) => ({ name, group, tip, t: { name, scale: c.slice(1).concat(1200), keyed: 1 } });
  const edo = (n, tip) => ({ name: n + ' EQUAL', group: 'EDO / XEN', tip, t: { name: n + ' EQUAL', scale: Array.from({ length: n }, (_, i) => Math.round(1200 * (i + 1) / n * 1000) / 1000), root: 60 } });
  return [
    { name: 'EQUAL', group: 'HISTORICAL / JUST', tip: '12-tone equal temperament (standard keyboard)', t: null },
    tw('JUST', 'HISTORICAL / JUST', [0, 111.731, 203.91, 315.641, 386.314, 498.045, 590.224, 701.955, 813.686, 884.359, 1017.596, 1088.269], 'Five-limit just intonation: pure thirds & fifths'),
    tw('PYTHAGOREAN', 'HISTORICAL / JUST', [0, 113.685, 203.91, 294.135, 407.82, 498.045, 611.73, 701.955, 792.18, 905.865, 996.09, 1109.775], 'Pure fifths from the key: medieval sound'),
    tw('MEANTONE', 'HISTORICAL / JUST', [0, 76.049, 193.157, 310.265, 386.314, 503.422, 579.471, 696.578, 772.627, 889.735, 1006.843, 1082.892], 'Quarter-comma meantone: pure thirds near the key'),
    edo(19, '19 equal steps per octave'),
    edo(24, 'Quarter-tones: 24 equal steps per octave'),
    edo(31, '31 equal steps per octave (near meantone)'),
    { name: 'BOHLEN-PIERCE', group: 'EDO / XEN', tip: '13 equal divisions of the 3/1 tritave (1901.955c)', t: { name: 'BOHLEN-PIERCE', scale: Array.from({ length: 13 }, (_, i) => Math.round(1200 * Math.log2(3) * (i + 1) / 13 * 1000) / 1000), root: 60 } },
    tw('RAST', 'MAQAM / DASTGAH', [0, 100, 200, 300, 350, 500, 600, 700, 800, 900, 1000, 1050], 'Maqam Rast: neutral 3rd & 7th'),
    tw('BAYATI', 'MAQAM / DASTGAH', [0, 100, 150, 300, 400, 500, 600, 700, 800, 900, 1000, 1100], 'Maqam Bayati: neutral 2nd'),
    tw('SHUR', 'MAQAM / DASTGAH', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100], 'Dastgah Shur: koron 2nd'),
    tw('HOMAYUN', 'MAQAM / DASTGAH', [0, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100], 'Dastgah Homayun: koron 2nd & major 3rd'),
    tw('CHAHARGAH', 'MAQAM / DASTGAH', [0, 150, 200, 300, 400, 500, 600, 700, 850, 900, 1000, 1100], 'Dastgah Chahargah: koron 2nd & 6th'),
    { name: 'SLENDRO', group: 'GAMELAN', tip: 'Gamelan slendro: 5 near-equal steps', t: { name: 'SLENDRO', scale: [240, 480, 720, 960, 1200], map: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5], size: 12, octave: 5, keyed: 1 } },
    { name: 'PELOG', group: 'GAMELAN', tip: 'Gamelan pelog: 7 uneven steps on white keys', t: { name: 'PELOG', scale: [120, 270, 540, 670, 785, 950, 1200], map: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], size: 12, octave: 7, keyed: 1 } },
  ];
})();

function parseSclFallback(text, fallbackName) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('!'));
  if (lines.length < 2) throw new Error('Scala .scl needs description, count, and at least 1 pitch.');
  const desc = lines[0];
  const count = parseInt(lines[1], 10);
  if (!Number.isFinite(count) || count < 1 || count > 128) throw new Error('Invalid Scala note count: ' + lines[1]);
  const scale = [];
  for (let i = 2; i < lines.length && scale.length < count; i++) {
    const tok = lines[i].split(/\s+/)[0];
    let cents = NaN;
    if (tok.includes('/')) {
      const [num, den] = tok.split('/').map(Number);
      if (num > 0 && den > 0) cents = 1200 * Math.log2(num / den);
    } else if (tok.includes('.')) {
      cents = Number(tok);
    } else {
      const ratio = Number(tok);
      if (ratio > 0) cents = 1200 * Math.log2(ratio);
    }
    if (!Number.isFinite(cents) || cents < 0) throw new Error('Invalid Scala pitch: ' + tok);
    scale.push(Math.round(cents * 1000) / 1000);
  }
  if (!scale.length) throw new Error('No pitch entries found in .scl text.');
  const cleanName = String(desc || fallbackName || 'CUSTOM').replace(/\.scl$/i, '').trim().toUpperCase().slice(0, 24) || 'CUSTOM';
  return { name: cleanName, scale, root: 60 };
}

function tuningToSclText(t) {
  const name = (t && t.name) ? String(t.name) : 'EQUAL';
  const scale = (t && Array.isArray(t.scale) && t.scale.length)
    ? t.scale
    : [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200];
  const lines = [
    '! ' + name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') + '.scl',
    '!',
    name,
    ' ' + scale.length,
    '!',
  ];
  for (const c of scale) lines.push(' ' + Number(c).toFixed(3));
  return lines.join('\n');
}

function computeTuningDegrees(t) {
  const scale = (t && Array.isArray(t.scale) && t.scale.length)
    ? t.scale
    : [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200];
  const degs = [{ idx: 0, cents: 0, delta12: 0 }];
  for (let i = 0; i < scale.length; i++) {
    const c = Number(scale[i]) || 0;
    const eq = Math.round(c / 100) * 100;
    degs.push({ idx: i + 1, cents: c, delta12: Math.round((c - eq) * 10) / 10 });
  }
  return degs;
}

function getActiveLabTuning(s) {
  const ti = clamp(ui.active_track || 0, 0, Math.max(0, ((s && s.tracks) || []).length - 1));
  const tr = s && s.tracks && s.tracks[ti];
  if (ui.tuning_target === 'track' && tr) return tr.tuning || s.tuning || null;
  return (s && s.tuning) || null;
}

async function applyScalaText(format, text, target, ti, fallbackName) {
  const s = song();
  const isTrack = target === 'track';
  const cur = isTrack ? ((s.tracks[ti] && s.tracks[ti].tuning) || s.tuning) : s.tuning;
  let nextT = null;
  let usedEngine = false;
  if (M && typeof M.call === 'function') {
    try {
      const r = await M.call('scala', { format, text, tuning: cur, key: s.key || 0 });
      if (r && r.tuning) {
        nextT = r.tuning;
        usedEngine = true;
      } else if (r && r.problem && format === 'kbm') {
        ui.tuning_err = String(r.problem);
        ui.tuning_msg = '';
        scheduleRender();
        return false;
      }
    } catch (e) {}
  }
  if (!nextT) {
    if (format === 'kbm') {
      ui.tuning_err = 'Keyboard maps (.kbm) require the audio engine Scala loader.';
      ui.tuning_msg = '';
      scheduleRender();
      return false;
    }
    try {
      nextT = parseSclFallback(text, fallbackName);
    } catch (e) {
      ui.tuning_err = String(e && e.message || e);
      ui.tuning_msg = '';
      scheduleRender();
      return false;
    }
  }
  nextT.name = String(nextT.name || fallbackName || 'SCALA').replace(/\.(scl|kbm)$/i, '').trim().toUpperCase().slice(0, 24) || 'SCALA';
  const path = isTrack ? ['tracks', ti, 'tuning'] : ['tuning'];
  Doc.dispatch([O.set(path, nextT)], { label: 'SCALA: ' + nextT.name });
  ui.tuning_scl_draft = tuningToSclText(nextT);
  ui.tuning_err = '';
  ui.tuning_msg = 'Applied ' + nextT.name + ' (' + (nextT.scale ? nextT.scale.length : 0) + ' steps' + (usedEngine ? ', engine Scala' : '') + ') to ' + (isTrack ? (s.tracks[ti].name || 'Track') : 'song');
  showS88Toast(ui.tuning_msg);
  scheduleRender();
  return true;
}

function openTuningFilePicker(target, ti) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.scl,.kbm,text/plain';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    const fmt = /\.kbm$/i.test(f.name) ? 'kbm' : 'scl';
    const fr = new FileReader();
    fr.onload = () => applyScalaText(fmt, String(fr.result || ''), target, ti, f.name);
    fr.readAsText(f);
  };
  inp.click();
}

const unifiedLibRuntime = {
  index: null,
  loading: false,
  wait: Promise.resolve(),
  micOn: false,
  dj: {
    a: { song: '__current__', playing: false, pitch: 0, lo: 0, mid: 0, hi: 0, vol: 90, bpm: 120, status: 'READY' },
    b: { song: '__current__', playing: false, pitch: 0, lo: 0, mid: 0, hi: 0, vol: 90, bpm: 120, status: 'READY' },
    xf: 50,
  },
};

/** @returns {Promise<void>} once the index is in, or could not be read */
/** the genres' scripts (ui/spl/genres) @type {string[]} */
let genreScripts = [];
/** the scripts listed by folder (ui/spl/scripts.json, by tools/spl_scripts.mjs) @type {Record<string, { id: string, name: string, path: string, about: string, folder?: string, makes?: string }[]>} */
let splScripts = {};
function ensureUnifiedLibIndex() {
  if (unifiedLibRuntime.index) return Promise.resolve();
  if (unifiedLibRuntime.loading) return unifiedLibRuntime.wait;
  unifiedLibRuntime.loading = true;
  const json = file => fetch(file).then(r => (r.ok ? r.json() : null)).catch(() => null);
  return unifiedLibRuntime.wait = Promise.all([json('library-index.json'), json('spl/scores/index.json'), json('spl/genres/index.json'), json('spl/scripts.json')])
    .then(([data, scores, genres, scripts]) => {
      splScripts = scripts || {};
      genreScripts = (genres && genres.genres) || [];
      if (data && window.S88Songs) { // (scripts that make a song are opened as songs, wherever they are filed)
        const P = window.S88Songs.places;
        if (Array.isArray(scores) && scores.length) data.repertoire = scores.map(x => Object.assign({ name: x.title, path: 'spl/scores/' + x.id + '.spl' }, x));
        for (const x of data.repertoire || []) P[x.id] = x.path;
        for (const x of splScripts.examples || []) { x.id = 'example-' + x.id; P[x.id] = x.path; }
      }
      if (data && window.S88SysModules) data.manual = (data.manual || []).filter(m => !window.S88SysModules.manualDoc(m.id)); // (a chapter a document has replaced: the document is listed)
      if (data) for (const x of data.micro || []) { const e = (splScripts.effects || []).find(y => y.makes === x.name || y.name === x.name); if (e) x.path = e.path; } // (the script that makes it)
      for (const k of ['studios', 'racks', 'pictures']) if (data && data[k]) data[k] = data[k].map(x => Object.assign({}, x, (splScripts[k] || []).find(y => y.id === x.id))); // (their own names and words)
      unifiedLibRuntime.loading = false;
      if (data) {
        unifiedLibRuntime.index = data;
        if (ui.raw_drawer === 'browser' && !ui.wb_sel_id && !routing) {
          const first = getWbItems(ui.wb_cat || 'ui')[0];
          if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
        }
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
    id: 'r5-bdl-clarity', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 1, mode: 'say',
    lyric: 'for the twentieth time that evening the two men shook hands.',
    patWords: ['for','the','twen-','ti-','eth','time','that','eve-','ning','the','two','men','shook','hands.'],
    question: 'Round 5 (v4 Male): Is every word smooth and natural?',
    params: { rate: 100, diction: 88, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-slt-clarity', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 3, mode: 'say',
    lyric: 'welcome to the stellate eighty eight synthesizer.',
    patWords: ['wel-','come','to','the','stel-','late','eigh-','ty','eight','syn-','the-','si-','zer.'],
    question: 'Round 5 (v4 Female): Is the female voice clear and warm?',
    params: { rate: 100, diction: 88, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-stops', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 0, mode: 'say',
    lyric: 'peter picked a pack of crisp black peppers.',
    patWords: ['pe-','ter','picked','a','pack','of','crisp','black','pep-','pers.'],
    question: 'Round 5 (v4 Deep Male): Are P, T, and K crisp without clipping?',
    params: { rate: 100, diction: 90, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-sibilants', engine: 4, engineName: 'VOX-ML v4', style: 9, voiceType: 2, mode: 'say',
    lyric: 'she sells fresh shining seashells softly.',
    patWords: ['she','sells','fresh','shi-','ning','sea-','shells','soft-','ly.'],
    question: 'Round 5 (v4 Alto Female): Are S and SH natural (not hissy)?',
    params: { rate: 100, diction: 88, cons: 95, breath: 0, glide: 30, vib: 0, attack: 8, release: 80 },
  },
  {
    id: 'r5-sing', engine: 4, engineName: 'VOX-ML v4', style: 1, voiceType: 1, mode: 'word',
    lyric: 'dance dance lose your mind leave the world behind',
    notes: [
      { d: 0.36, k: 57 }, { d: 0.36, k: 60 }, { d: 0.32, k: 62 }, { d: 0.24, k: 64 },
      { d: 0.56, k: 62 }, { d: 0.28, k: 60 }, { d: 0.20, k: 57 }, { d: 0.36, k: 60 },
      { d: 0.24, k: 55 }, { d: 0.64, k: 57 },
    ],
    question: 'Round 5 (v4): Does the sung VOX-ML melody sound good?',
    params: { rate: 100, diction: 72, cons: 95, breath: 0, glide: 30, vib: 40, attack: 8, release: 140 },
  },
];
function vcheckClearTimers() {
  while (vcheckTimers.length) clearTimeout(vcheckTimers.pop());
}
function vcheckPlayCurrent() {
  const q = VCHECK_QUEUE[ui.vcheck_idx];
  if (!q || !M.call) return;
  if (M.start) M.start();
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
const WB_UI_LIBS = [
  'ui-icons', 'ui-prim',
  'ui-helpers-a', 'ui-helpers-b',
  'ui-sound-drums', 'ui-sound-src', 'ui-track-sound', 'ui-track-mix',
  'ui-tl-head', 'ui-tl-video', 'ui-tl-top', 'ui-timeline',
  'ui-desk-strips', 'ui-desk-final', 'ui-desk',
  'ui-editor-grid', 'ui-editor-docks', 'ui-editor',
  'ui-browser',
  'ui-dialogs', 'ui-dialogs-b', 'ui-modals-b', 'ui-modals-c', 'ui-modals-hub', 'ui-modals-d', 'ui-modals-e', 'ui-compose',
  'ui-home',
];
const WB_MUSIC_LIBS = [
  'intervals', 'pitch', 'theory-tables', 'theory', 'motif-scale', 'motif-time',
  'motif-pitch', 'motif-ops', 'transform-lanes', 'step-compose', 'pro-compose',
  'instrument', 'universal-gm',
];
const WB_SPL_LIBS = [
  'broadcast', 'controls', 'course', 'cube', 'cube-frames', 'cube-harmony',
  'cube-paths', 'cube-rhythm', 'effects', 'euclid', 'faces', 'fm',
  'genre-ears', 'genre-room', 'genres', 'gm-bank', 'gm-bank-ext', 'grooves',
  'lesson', 'lists', 'mangles', 'music', 'neon', 'notes', 'palettes', 'panels', 'parts',
  'presets', 'rhythm', 'river-form', 'room', 'sdk', 'songs', 'studio', 'studios',
  'widgets', 'writing',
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
  sourceCache: new Map(),
  parsed: { protocols: [], methods: [] },
  xref: null,
  symbols: [],
  msg: '',
  err: '',
  meta: null,
  analysis: null,
  evalOut: '',
  lastAdjust: { kind: 'track', track: 0 },
  activeLine: 0,
  parseTimer: null,
  ac: { open: false, idx: 0, items: [], word: '', replace: 0 },
  scrollActiveRow: false,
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
    { id: 'studios', label: 'Studios', count: idx?.studios?.length || 0 },
    { id: 'racks', label: 'Racks', count: idx?.racks?.length || 0 },
    { id: 'songs', label: 'Songs', count: idx?.songs?.length || 0 },
    { id: 'repertoire', label: 'Repertoire', count: idx?.repertoire?.length || 0 },
    { id: 'genres', label: 'Genres', count: genreScripts.length },
    { id: 'tutorials', label: 'Tutorials', count: (idx?.tutorials?.length || LEARN_TUTORIALS.length) },
    { id: 'courses', label: 'Courses', count: LEARN_COURSES.length },
    { id: 'examples', label: 'Examples', count: splScripts.examples?.length || 0 },
    { id: 'lessons', label: 'Lessons', count: splScripts.lessons?.length || 0 },
    { id: 'effects', label: 'Effects', count: splScripts.effects?.length || 0 },
    { id: 'mangles', label: 'Mangles', count: splScripts.mangles?.length || 0 },
    { id: 'clip-mangles', label: 'Picture mangles', count: splScripts['clip-mangles']?.length || 0 },
    { id: 'panels', label: 'Panels', count: splScripts.panels?.length || 0 },
    { id: 'ui', label: 'UI Libraries', count: WB_UI_LIBS.length },
    { id: 'music', label: 'Music & Theory', count: WB_MUSIC_LIBS.length },
    { id: 'spllib', label: 'SPL Core Libs', count: WB_SPL_LIBS.length },
    { id: 'instruments', label: 'Instruments', count: splScripts.instruments?.length || 0 },
    { id: 'voices', label: 'Voices', count: splScripts.voices?.length || 0 },
    { id: 'patches', label: 'Patch Banks', count: WB_PATCH_BANKS.length },
    { id: 'commands', label: 'Commands', count: getWbCmdSpecs().length },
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
  if (cat === 'instruments') return (splScripts.instruments || []).map(x => ({ id: 'inst:' + x.id, name: x.name, sub: x.about, path: x.path, kind: 'instruments', modified: mod('inst:' + x.id) }));
  if (cat === 'voices') return (splScripts.voices || []).map(x => ({ id: 'voice:' + x.id, name: x.name, sub: x.about, path: x.path, kind: 'voices', modified: mod('voice:' + x.id) }));
  if (cat === 'patches') return WB_PATCH_BANKS.map(n => ({ id: 'patch:' + n, name: n + '.spl', sub: 'Patch preset bank', path: 'spl/presets/patches/' + n + '.spl', kind: 'patches', modified: mod('patch:' + n) }));
  if (cat === 'courses') return LEARN_COURSES.map(c => ({ id: c.id, name: c.title, sub: 'SPL Course', path: 'spl/courses/' + c.id + '.spl', kind: 'courses', modified: false }));
  if (cat === 'commands') {
    const counts = new Map();
    for (const s of getWbCmdSpecs()) {
      const k = String(s.cat || 'SESSION');
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return [...counts.entries()].map(([k, cnt]) => ({ id: k, name: k, sub: cnt + ' commands', path: '', kind: 'commands', modified: false }));
  }
  if (!idx) return [];
  if (SCRIPT_CATS.includes(cat)) return (splScripts[cat] || []).slice().sort((a, b) => cat === 'lessons' ? 0 : a.name.localeCompare(b.name)).map(x => ({ id: x.id, name: x.name, sub: (x.folder ? x.folder + ', ' : '') + x.about, path: x.path, kind: cat, modified: isSongCat(cat) ? window.S88Songs.edited(x.id) : mod(x.id) }));
  if (cat === 'micro') return (idx.micro || []).map(x => ({ id: x.id, name: x.name, file: x.file, sub: x.cost + ' cycles · effect', path: 'micro/' + x.file, kind: 'micro', modified: mod(x.id) }));
  if (cat === 'studios') return (idx.studios || []).map(x => ({ id: x.id, name: x.name, sub: 'Interactive Studio (dbl-click to run)', path: x.path, kind: 'studios', modified: mod(x.id) }));
  if (cat === 'racks') return (idx.racks || []).map(x => ({ id: x.id, name: x.name, sub: 'Modular Rack (dbl-click to open)', path: x.path, kind: 'racks', modified: mod(x.id) }));
  if (cat === 'songs') {
    const SR = window.S88Songs;
    return [{ id: SR.HERE, name: 'THIS SONG', sub: 'The song that is open, as SPL', path: '', kind: 'songs', modified: false }]
      .concat((idx.songs || []).map(x => ({ id: SR.idOf(x.file), name: x.name || x.file, sub: (x.bpm || 120) + ' BPM · ' + (SR.edited(x.file) ? 'Edited here' : 'SPL song'), path: SR.pathOf(x.file), kind: 'songs', modified: SR.edited(x.file) })));
  }
  if (cat === 'repertoire') return (idx.repertoire || []).map(x => ({ id: x.id || x.name, name: x.name || x.id, sub: [x.composer, x.year].filter(Boolean).join(', ') || 'Score', path: x.path, kind: 'repertoire', modified: false }));
  if (cat === 'genres') return genreScripts.map(id => ({ id, name: id.replace(/-/g, ' ').replace(/_/g, '-').toUpperCase(), sub: 'Genre', path: 'spl/genres/' + id + '.spl', kind: 'genres', modified: false }));
  if (cat === 'tutorials') {
    const list = (idx.tutorials && idx.tutorials.length) ? idx.tutorials : LEARN_TUTORIALS;
    return list.map(x => ({ id: x.id, name: x.title || x.id, sub: 'Interactive Tutorial', path: x.path || ('tutorials/' + x.id + '.json'), kind: 'tutorials', modified: false }));
  }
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

  // SPL outline: USE imports, DEF functions, LET bindings, DSP/effect blocks, presets
  let firstBodyLine = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const um = /^\s*use\s+"([^"]+)"/.exec(raw);
    if (um) {
      methods.push({
        id: 'use:' + um[1] + ':' + i,
        name: um[1],
        sig: 'use "' + um[1] + '"',
        protocol: 'imports',
        startLine: i,
        endLine: i,
        docStartLine: i,
        line: i + 1,
        lineCount: 1,
        kind: 'use',
        useLib: um[1],
      });
      continue;
    }
    const lm = /^\s*let\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(raw);
    if (lm && !raw.startsWith('  ')) {
      methods.push({
        id: 'let:' + lm[1] + ':' + i,
        name: lm[1],
        sig: 'let ' + lm[1],
        protocol: 'bindings',
        startLine: i,
        endLine: i,
        docStartLine: i,
        line: i + 1,
        lineCount: 1,
        kind: 'let',
      });
      continue;
    }
    const dspm = /^\s*design\.dsp\b/.exec(raw);
    if (dspm) {
      methods.push({
        id: 'dsp:' + i,
        name: 'design.dsp',
        sig: raw.trim(),
        protocol: 'effects / dsp',
        startLine: i,
        endLine: Math.min(lines.length - 1, i + 12),
        docStartLine: i,
        line: i + 1,
        lineCount: 1,
        kind: 'effect',
      });
      continue;
    }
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

    const em = /^\s*effect\s+(?:"([^"]+)"|([A-Za-z0-9_-]+))/.exec(raw);
    if (em) {
      const name = em[1] || em[2];
      if (i < firstBodyLine) firstBodyLine = i;
      let endLine = lines.length - 1;
      for (let k = i + 1; k < lines.length; k++) {
        if (/^\s*effect\s+["A-Za-z0-9_-]/.test(lines[k])) { endLine = k - 1; break; }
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
  if (ta && ta.value) {
    const val = ta.value;
    const s = ta.selectionStart | 0;
    const e = ta.selectionEnd | 0;
    if (e > s && e - s <= 48) {
      const sel = val.slice(s, e).trim();
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(sel) && !WB_SPL_KEYWORDS.has(sel)) return sel;
    }
    if (s >= 0 && s <= val.length) {
      let lo = s, hi = s;
      while (lo > 0 && /[A-Za-z0-9_]/.test(val[lo - 1])) lo--;
      while (hi < val.length && /[A-Za-z0-9_]/.test(val[hi])) hi++;
      const word = val.slice(lo, hi);
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(word) && !WB_SPL_KEYWORDS.has(word)) return word;
    }
  }
  const m = wbGetActiveMethod();
  if (m && (m.kind === 'def' || m.kind === 'cmd' || m.kind === 'effect')) return m.name;
  const firstDef = (wbRuntime.parsed.methods || []).find(x => x.kind === 'def' || x.kind === 'effect');
  if (firstDef) return firstDef.name;
  return '';
}

function wbFindXref(kind, sym) {
  const esc = String(sym || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!esc) return { kind, sym: '', hits: [] };
  const defRe = new RegExp('^\\s*def\\s+' + esc + '\\s*\\(');
  const fxRe = new RegExp('^\\s*effect\\s+' + esc + '\\b');
  const callRe = new RegExp('\\b' + esc + '\\s*\\(');
  const sources = [];
  const seen = new Set();
  const libNames = (window.S88SplBridge && Array.isArray(window.S88SplBridge.LIB_NAMES)) ? window.S88SplBridge.LIB_NAMES : [];
  for (const name of libNames) {
    const src = window.S88SplBridge.getLibSource ? window.S88SplBridge.getLibSource(name) : null;
    if (typeof src === 'string' && src.length) {
      const cat = WB_UI_LIBS.includes(name) ? 'ui' : (WB_MUSIC_LIBS.includes(name) ? 'music' : 'spllib');
      sources.push({ lib: name, itemId: name, name: name + '.spl', path: 'spl/libraries/' + name + '.spl', cat, text: src });
      seen.add(name);
    }
  }
  if (wbRuntime.sourceCache && wbRuntime.sourceCache.size) {
    for (const [cacheKey, entry] of wbRuntime.sourceCache.entries()) {
      if (seen.has(cacheKey) || !entry || !entry.text) continue;
      sources.push(entry);
      seen.add(cacheKey);
    }
  }
  if (ui.wb_sel_id && !seen.has(ui.wb_sel_id) && wbRuntime.code) {
    const cat = ui.wb_cat || 'ui';
    const curItem = getWbItems(cat).find(x => x.id === ui.wb_sel_id);
    sources.push({
      lib: ui.wb_sel_id,
      itemId: ui.wb_sel_id,
      name: (curItem && curItem.name) || ui.wb_sel_name || ui.wb_sel_id,
      path: (curItem && curItem.path) || '',
      cat,
      text: wbRuntime.code,
    });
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
      const fm = /^\s*effect\s+([A-Za-z0-9_-]+)/.exec(ln);
      if (fm) { curDef = fm[1]; curDefLine = i; }
      const trimmed = ln.trim();
      if (trimmed.startsWith('#')) continue;
      const isDecl = defRe.test(ln) || fxRe.test(ln);
      const hit = kind === 'implementors' ? isDecl : (callRe.test(ln) && !isDecl);
      if (hit) {
        hits.push({
          lib: src.lib,
          itemId: src.itemId || src.lib,
          name: src.name || (src.lib + '.spl'),
          path: src.path || '',
          label: (src.name || (src.lib + '.spl')) + ':' + (i + 1),
          cat: src.cat,
          line: i + 1,
          methodId: curDef ? ((fxRe.test(ln) ? 'fx:' : 'def:') + curDef + ':' + curDefLine) : '',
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
  if (modId && kind !== 'commands' && wbRuntime.sourceCache) {
    const it = getWbItems(kind).find(x => x.id === modId);
    wbRuntime.sourceCache.set(modId, {
      lib: modId,
      itemId: modId,
      name: (it && it.name) || ui.wb_sel_name || modId,
      path: (it && it.path) || '',
      cat: kind,
      text: wbRuntime.code,
    });
  }
  wbRuntime.parsed = wbParseModule(wbRuntime.code, kind, modId);
  wbRuntime.symbols = wbExtractSymbols(wbRuntime.code);
  const keepMethod = opts && (opts.methodId || (opts.part && wbPartId(opts.part)));
  const targetLine = opts && opts.line;
  ui.wb_proto = '-- all --';
  if (keepMethod && wbRuntime.parsed.methods.some(m => m.id === keepMethod)) {
    ui.wb_method = keepMethod;
    ui.wb_view_mode = (opts && opts.viewMode) || 'method';
  } else if (opts && opts.whole) {
    ui.wb_method = '';
    ui.wb_view_mode = 'full';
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

function wbGetFilteredItems() {
  const all = getWbItems(ui.wb_cat || 'ui');
  const q = String(ui.wb_query || '').trim().toLowerCase();
  if (!q) return all;
  const matched = all.filter(it =>
    String(it.name || '').toLowerCase().includes(q) ||
    String(it.id || '').toLowerCase().includes(q) ||
    String(it.sub || '').toLowerCase().includes(q)
  );
  if (matched.length) return matched;
  const methodHits = wbGetFilteredMethods().length > 0;
  return methodHits ? all : matched;
}

function wbGetFilteredMethods() {
  const proto = ui.wb_proto || '-- all --';
  const q = String(ui.wb_query || '').trim().toLowerCase();
  const all = wbRuntime.parsed.methods || [];
  return all
    .filter(m => proto === '-- all --' || m.protocol === proto)
    .filter(m => !q || String(m.name || '').toLowerCase().includes(q) || String(m.sig || '').toLowerCase().includes(q) || String(m.protocol || '').toLowerCase().includes(q))
    .map(m => ({
      id: m.id,
      name: m.name,
      sig: m.sig,
      line: m.line,
      lineCount: m.lineCount,
      protocol: m.protocol,
      kind: m.kind,
    }));
}

function wbBuildManualDoc(obj) {
  const lines = [];
  if (Array.isArray(obj)) { // (the icons: families of them, each a name and what it is a picture of)
    lines.push('# ICONS');
    for (const f of obj) lines.push('', '## ' + f.title, '', ...(f.icons || []).map(i => i.name + ': ' + i.is));
    return lines.join('\n');
  }
  if (obj.title) lines.push('# ' + obj.title);
  if (obj.lead) lines.push('', String(obj.lead));
  if (Array.isArray(obj.about) && obj.about.length) {
    lines.push('', '## OVERVIEW');
    for (const p of obj.about) lines.push('', String(p));
  }
  if (Array.isArray(obj.areas) && obj.areas.length) {
    for (const a of obj.areas) {
      lines.push('', '## ' + (a.name || 'SECTION'));
      if (a.where) lines.push('# Where: ' + a.where);
      if (a.text) lines.push(String(a.text));
      if (Array.isArray(a.cmds) && a.cmds.length) lines.push('Commands: ' + a.cmds.join(', '));
    }
  }
  return lines.join('\n');
}

function wbScheduleIdeParse() {
  if (wbRuntime.parseTimer) clearTimeout(wbRuntime.parseTimer);
  wbRuntime.parseTimer = setTimeout(() => {
    wbRuntime.parseTimer = null;
    wbSyncIdeDom();
  }, 120);
}

function wbRenderAcPop() {
  const pop = document.getElementById('wb-ac-pop');
  if (!pop) return;
  const ac = wbRuntime.ac;
  if (!ac.open || !ac.items.length) {
    pop.classList.remove('open');
    pop.innerHTML = '';
    return;
  }
  const esc = window.S88Ide ? window.S88Ide.escHtml : (s => String(s || '').replace(/[<>&"]/g, ''));
  pop.classList.add('open');
  pop.innerHTML = ac.items.map((it, i) =>
    '<button type="button" class="wb-ac-item' + (i === ac.idx ? ' active' : '') + '" data-ac-idx="' + i + '">' +
    '<span class="wb-ac-kind">' + esc(it.kind) + '</span>' +
    '<span class="wb-ac-lbl">' + esc(it.label) + '</span>' +
    '<span class="wb-ac-sig">' + esc(it.sig) + '</span>' +
    '</button>'
  ).join('');
  // Position near caret line inside stage
  const ta = document.getElementById('wb-code-area');
  if (ta) {
    const pos = ta.selectionStart | 0;
    const lineIdx = String(ta.value || '').slice(0, pos).split('\n').length - 1;
    const topPx = clamp((lineIdx + 1) * 18 + 8 - ta.scrollTop, 26, Math.max(40, ta.clientHeight - 160));
    pop.style.top = topPx + 'px';
  }
  pop.querySelectorAll('.wb-ac-item').forEach(btn => {
    btn.onmousedown = ev => {
      ev.preventDefault();
      const idx = parseInt(btn.getAttribute('data-ac-idx'), 10);
      if (ta && !isNaN(idx)) wbAcceptCompletion(ta, idx);
    };
  });
}

function wbUpdateAcFromCaret(ta, forceOpen) {
  const IDE = window.S88Ide;
  if (!IDE || !ta) return;
  const m = wbGetActiveMethod();
  const lang = IDE.detectLang(ui.wb_cat || 'ui', wbRuntime.meta, ta.value || '');
  const res = IDE.getCompletions(ta.value || '', ta.selectionStart | 0, wbRuntime.code || '', ui.wb_sel_id, ui.wb_cat || 'ui', lang);
  wbRuntime.ac.items = res.items || [];
  wbRuntime.ac.word = res.word || '';
  wbRuntime.ac.replace = res.replace || 0;
  if (wbRuntime.ac.idx >= wbRuntime.ac.items.length) wbRuntime.ac.idx = 0;
  if (forceOpen) wbRuntime.ac.open = wbRuntime.ac.items.length > 0;
  else if (!wbRuntime.ac.items.length) wbRuntime.ac.open = false;
  wbRenderAcPop();
}

function wbAcceptCompletion(ta, idx) {
  const item = wbRuntime.ac.items[idx];
  if (!item || !ta) return;
  const s = ta.selectionStart | 0;
  const v = ta.value || '';
  const rep = item.replace || 0;
  const ins = item.insert || '';
  const nextPos = s - rep + ins.length;
  ta.value = v.slice(0, s - rep) + ins + v.slice(s);
  ta.selectionStart = ta.selectionEnd = nextPos;
  wbRuntime.editBuf = ta.value;
  wbRuntime.dirty = true;
  wbRuntime.ac.open = false;
  wbRenderAcPop();
  wbSyncDirtyBadge();
  wbSyncIdeDom({ skipParse: true });
  wbScheduleIdeParse();
}

/** the whole script in the editor, with what is typed in it */
function wbWholeSource() {
  const m = wbGetActiveMethod();
  return ui.wb_view_mode === 'method' && m && m.kind !== 'cmd' ? wbSpliceMethod(wbRuntime.code, m, wbRuntime.editBuf) : wbRuntime.editBuf;
}

/** Run a song's script and open the song it makes (one undo step). The script is the editor's when it is the one shown
 * there, and an edited one is kept. leave: stop, and go to the song; else it changes under the editor, playing on. */
/** put an effect program in a track's insert (its first free one) */
/** (settings: where its knobs start, if not at its own defaults) */
function installProgram(prog, track, at, settings) {
  const cur = song(), ti = clamp(track != null ? Number(track) : (ui.active_track || 0), 0, Math.max(0, (cur.tracks || []).length - 1)), tr = cur.tracks[ti];
  if (!tr) return;
  const slot = at != null ? Number(at) : Math.min(M.MAX_INSERTS - 1, firstEmptyInsert(tr.inserts));
  const list = insertsWith(tr.inserts, slot, 'OFF') || clone(tr.inserts || []);
  while (list.length <= slot) list.push(M.insert({ type: 'OFF' }));
  const micro = Array.isArray(cur.micro) ? cur.micro.slice() : [];
  let n = micro.findIndex(m => m && m.name === prog.name && m.spl === prog.spl); // (one edited since is another program)
  if (n < 0 && micro.length >= 64) { showS88Toast('This song has 64 effects of its own already'); return; }
  if (n < 0) n = micro.push(prog) - 1;
  list[slot] = M.insert({ type: 'USER', prog: n, p: (settings && settings.length === (prog.knobs || []).length ? settings : prog.defaults || [50, 50, 50, 50]).slice(0, 16) });
  Doc.dispatch([O.set(['micro'], micro), O.set(['tracks', ti, 'inserts'], list)], { label: 'INSERT ' + String(prog.name || '') });
  ui.row_views[String(ti)] = 'sound';
  ui.hub_open = false;
  flushDraftSync();
  scheduleRender();
}

/** the compilers of effects and mangles, fetched when one is first read, for the editor's check */
let chipWait = null;
const loadChips = () => chipWait || (chipWait = ['micro', 'micro-note', 'spl-bands', 'spl-effect', 'spl-mangle'].reduce((wait, f) => wait.then(() => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'os/core/' + f + '.js';
  s.onload = ok;
  s.onerror = () => { chipWait = null; no(new Error('The effect compiler did not load')); };
  document.head.append(s);
})), Promise.resolve()));

/** the picture chip's scripts, fetched when a wipe is first read */
let pixWait = null;
const loadPix = () => pixWait || (pixWait = new Promise((ok, no) => {
  if (window.S88Pix) return ok(window.S88Pix);
  const s = document.createElement('script');
  s.src = 'os/core/micro-pix.js';
  s.onload = () => ok(window.S88Pix);
  s.onerror = () => { pixWait = null; no(new Error('The picture scripts did not load')); };
  document.head.append(s);
}));

const isSongCat = cat => cat === 'songs' || cat === 'repertoire' || cat === 'examples';
/** the kinds that are only a folder of scripts */
const SCRIPT_CATS = ['examples', 'lessons', 'effects', 'mangles', 'clip-mangles', 'panels'];
async function openSongSpl(file, name, leave) {
  const SR = window.S88Songs, id = SR.idOf(file);
  const shown = isSongCat(ui.wb_cat) && ui.wb_sel_id === id && !!wbRuntime.code;
  const typed = shown && wbRuntime.dirty;
  const fail = (why, line) => {
    const said = (line ? 'Line ' + line + ': ' : '') + why;
    if (isSongCat(ui.wb_cat) && ui.wb_sel_id === id) { wbRuntime.msg = ''; wbRuntime.err = said; if (line) { ui.wb_view_mode = 'full'; wbScrollEditorToLine(line); } }
    showS88Toast(String(name).toUpperCase() + ': ' + said);
    scheduleRender();
  };
  if (leave && id === SR.HERE && !typed) { ui.raw_drawer = ''; saveUiStateSync(); scheduleRender(); return; } // (it is open)
  let src = '';
  try { src = shown ? wbWholeSource() : await SR.source(id); } catch (e) { fail(String(e.message || e), 0); return; }
  const was = wbRuntime.code;
  if (typed) { // (the editor holds the whole text from here: what is typed while it runs shows as unsaved)
    const m = ui.wb_view_mode === 'method' ? wbGetActiveMethod() : null;
    wbRuntime.code = src; wbRuntime.parsed = wbParseModule(src, ui.wb_cat, id); wbRuntime.symbols = wbExtractSymbols(src);
    const now = m && wbRuntime.parsed.methods.find(x => x.name === m.name);
    if (now) ui.wb_method = now.id; else ui.wb_view_mode = 'full';
    wbRuntime.editBuf = wbComputeEditBuf(); wbRuntime.dirty = false;
  }
  if (shown) { wbRuntime.err = ''; wbRuntime.msg = 'Running…'; scheduleRender(); }
  const r = await SR.run(src), still = isSongCat(ui.wb_cat) && ui.wb_sel_id === id;
  if (!r.ok) {
    if (typed && still) { if (!wbRuntime.dirty) wbRuntime.editBuf = src; ui.wb_view_mode = 'full'; wbRuntime.code = was; wbRuntime.dirty = true; } // (REVERT goes back to the last that ran)
    fail(r.error, r.line); return;
  }
  if (leave) stopPlayback();
  for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
  Doc.load(r.song, { undoable: true, label: 'LOAD ' + String(name).toUpperCase() });
  const kept = !typed || id === SR.HERE || SR.keep(id, src);
  if (shown && still) {
    wbRuntime.err = '';
    wbRuntime.msg = kept ? 'The song is what is written here' + (r.out.length ? '. ' + r.out.join(' · ') : '') : 'The song is loaded, but this browser has no room to keep your script. COPY it';
  }
  if (leave) { ui.hub_open = false; ui.raw_drawer = ''; saveUiStateSync(); }
  flushDraftSync();
  scheduleRender();
}

async function wbRunDoIt() {
  const ta = document.getElementById('wb-code-area');
  let snippet = '';
  if (ta && (ta.selectionEnd | 0) > (ta.selectionStart | 0)) {
    snippet = ta.value.slice(ta.selectionStart | 0, ta.selectionEnd | 0).trim();
  } else if (ta) {
    const v = ta.value || '';
    const p = ta.selectionStart | 0;
    const ls = v.lastIndexOf('\n', p - 1) + 1;
    let le = v.indexOf('\n', p);
    if (le < 0) le = v.length;
    snippet = v.slice(ls, le).trim();
  }
  const activeM = wbGetActiveMethod();
  if ((!snippet || snippet.startsWith('#')) && activeM && activeM.example) snippet = activeM.example;
  if (!snippet) {
    wbRuntime.evalOut = '';
    wbRuntime.err = 'Select an expression or place cursor on a line to evaluate';
    scheduleRender();
    return;
  }
  wbRuntime.err = '';
  // Try SPL expression/statement evaluation first if it looks like SPL math/call
  const eng = ensureReplEngine();
  if (eng) {
    const captured = [];
    const res = await eng.run(snippet, (k, txt) => captured.push((k === 'err' ? 'ERR: ' : '') + String(txt)));
    const firstErr = captured.some(x => x.startsWith('ERR:') && /WHAT IS|UNKNOWN/i.test(x));
    if (firstErr && !/^(say|let|def|if|for|while|repeat)\b/.test(snippet) && !snippet.includes('\n')) {
      const cap2 = [];
      const res2 = await eng.run('say ' + snippet, (k, txt) => cap2.push((k === 'err' ? 'ERR: ' : '') + String(txt)));
      if (cap2.length && !cap2.some(x => x.startsWith('ERR:'))) {
        wbRuntime.evalOut = cap2.join(' | ');
        scheduleRender();
        return;
      }
      if (res2 && !res2.error && cap2.length) {
        wbRuntime.evalOut = cap2.join(' | ');
        scheduleRender();
        return;
      }
    }
    if (captured.length) wbRuntime.evalOut = captured.join(' | ');
    else if (res && res.error) wbRuntime.evalOut = 'ERR: ' + res.error;
    else wbRuntime.evalOut = 'Executed: ' + snippet;
    scheduleRender();
    return;
  }
  if (window.S88Spl && window.S88Spl.run) {
    const sess = ensureReplSession();
    const r = await window.S88Spl.run(snippet, { song: () => song() || {}, here: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: n => window.S88SplBridge?.getLibSource?.(n) || null }, sess);
    wbRuntime.evalOut = r && r.ok ? String(r.value != null ? r.value : 'ok') : ('ERR: ' + (r?.error || 'failed'));
    scheduleRender();
  }
}

function wbSyncIdeDom(opts) {
  if (ui.raw_drawer !== 'browser') return;
  const IDE = window.S88Ide;
  const ta = document.getElementById('wb-code-area');
  const hl = document.getElementById('wb-code-hl');
  const gut = document.getElementById('wb-code-gutter');
  const pbar = document.getElementById('wb-parse-bar');
  const insp = document.getElementById('wb-inspector-body');
  if (!IDE || !ta) return;

  // Bind scroll & caret listeners once per mounted textarea
  if (!ta.dataset.ideBound) {
    ta.dataset.ideBound = '1';
    const syncScroll = () => {
      if (hl) { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; }
      if (gut) { gut.scrollTop = ta.scrollTop; }
    };
    ta.addEventListener('scroll', syncScroll, { passive: true });
    const onCaret = () => {
      wbSyncIdeDom({ skipParse: true });
    };
    ta.addEventListener('click', onCaret);
    ta.addEventListener('keyup', ev => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(ev.key)) onCaret();
    });
    ta.addEventListener('select', onCaret);
  }

  // what was chosen, by a link or by hand, is in view in its list
  const shown = ui.wb_cat + '/' + ui.wb_sel_id + '/' + (getWbItems(ui.wb_cat) || []).length;
  if (wbRuntime.shownRow !== shown) {
    wbRuntime.shownRow = shown;
    for (const row of document.querySelectorAll('.wb-st-pane .wb-st-row.active')) {
      const list = row.closest('.wb-st-list');
      if (list && (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)) list.scrollTop = Math.max(0, row.offsetTop - list.offsetTop - list.clientHeight / 3);
    }
  }
  // Auto-scroll active pane row into view after keyboard nav
  if (wbRuntime.scrollActiveRow) {
    wbRuntime.scrollActiveRow = false;
    const activeRow = document.querySelector('.wb-st-pane[data-pane="' + (ui.wb_pane ?? 1) + '"] .wb-st-row.active');
    if (activeRow && activeRow.scrollIntoView) activeRow.scrollIntoView({ block: 'nearest' });
  }

  const text = ta.value || '';
  const m = wbGetActiveMethod();
  const cat = ui.wb_cat || 'ui';
  const startLine1 = (ui.wb_view_mode === 'method' && m && m.kind !== 'cmd') ? ((m.docStartLine || 0) + 1) : 1;
  const lang = IDE.detectLang(cat, wbRuntime.meta, text);

  if (!(opts && opts.skipParse) || !wbRuntime.analysis) {
    wbRuntime.analysis = IDE.analyze(wbRuntime.code || '', text, ui.wb_view_mode || 'method', m, cat, wbRuntime.meta);
  }
  const an = wbRuntime.analysis;
  const caretPos = ta.selectionStart | 0;
  const caretInfo = IDE.inspectCaret(text, caretPos, wbRuntime.code || '', ui.wb_sel_id, cat, lang);
  wbRuntime.activeLine = caretInfo.line;

  const { gutterHtml, codeHtml } = IDE.renderHighlightedHtml(text, lang, startLine1, an && !an.ok ? an.editorLine : 0, caretInfo.line);
  if (gut) { gut.innerHTML = gutterHtml; gut.scrollTop = ta.scrollTop; }
  if (hl) { hl.innerHTML = codeHtml; hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; }

  if (pbar) {
    const esc = IDE.escHtml;
    const ok = !an || an.ok;
    pbar.className = 'wb-parse-bar ' + (ok ? 'ok' : 'err');
    if (ok) {
      pbar.innerHTML =
        '<div class="raw-cluster"><span class="wb-parse-pill status">PARSE OK</span>' +
        '<span class="wb-parse-pill">' + esc(lang.toUpperCase()) + '</span>' +
        (an ? '<span>' + an.lineCount + 'L · ' + an.parseMs + 'ms</span>' : '') + '</div>' +
        '<div>LN ' + caretInfo.line + ', COL ' + caretInfo.col + (caretInfo.word ? ' · ' + esc(caretInfo.word) : '') + '</div>';
      pbar.onclick = null;
    } else {
      pbar.innerHTML =
        '<div class="raw-cluster"><span class="wb-parse-pill status">PARSE ERROR</span>' +
        '<span>Line ' + an.fullLine + ': ' + esc(an.error) + '</span></div>' +
        '<div>CLICK TO JUMP</div>';
      pbar.onclick = () => dispatchAction({ do: 'wb_jump_line', line: an.fullLine }, null, null);
    }
  }

  if (insp) {
    insp.innerHTML = IDE.renderVisualHtml({
      cat,
      selId: ui.wb_sel_id,
      selName: ui.wb_sel_name,
      method: m,
      analysis: an,
      caretInfo,
      meta: wbRuntime.meta,
      code: wbRuntime.code || text,
      canReload: cat === 'ui' || cat === 'music',
    });
    if (!insp.dataset.ideClickBound) {
      insp.dataset.ideClickBound = '1';
      insp.addEventListener('click', ev => {
        const libBtn = ev.target.closest('[data-wb-jump-lib]');
        if (libBtn) {
          const lib = libBtn.getAttribute('data-wb-jump-lib');
          const c = WB_UI_LIBS.includes(lib) ? 'ui' : (WB_MUSIC_LIBS.includes(lib) ? 'music' : 'spllib');
          dispatchAction({ do: 'wb_xref_jump', cat: c, lib }, ev, libBtn);
          return;
        }
        const xrBtn = ev.target.closest('[data-wb-xref]');
        if (xrBtn) {
          const kind = xrBtn.getAttribute('data-wb-xref');
          const sym = xrBtn.getAttribute('data-wb-sym');
          if (sym) {
            wbRuntime.xref = wbFindXref(kind, sym);
            wbRuntime.msg = wbRuntime.xref.hits.length + ' ' + kind + ' of ' + sym;
            wbRuntime.err = '';
            scheduleRender();
          }
          return;
        }
        const runBtn = ev.target.closest('[data-wb-run]');
        if (runBtn) {
          const cmd = runBtn.getAttribute('data-wb-run');
          if (cmd) {
            wbRuntime.evalOut = '';
            const eng = ensureReplEngine();
            if (eng) {
              const out = [];
              eng.run(cmd, (k, txt) => out.push(String(txt))).then(() => {
                wbRuntime.evalOut = out.join(' | ') || ('Executed: ' + cmd);
                scheduleRender();
              });
            }
          }
        }
      });
    }
  }
  wbRenderAcPop();
}

function wbMovePaneSelection(pane, delta) {
  const stepTo = (arr, curIdx) => {
    if (!arr.length) return -1;
    if (curIdx < 0) return 0;
    return clamp(curIdx + delta, 0, arr.length - 1);
  };
  if (pane === 0) {
    const pkgs = getWbPackages();
    const cur = pkgs.findIndex(p => p.id === (ui.wb_cat || 'ui'));
    const next = stepTo(pkgs, cur);
    if (next >= 0 && pkgs[next].id !== ui.wb_cat) {
      dispatchAction({ do: 'wb_set_cat', cat: pkgs[next].id }, null, null);
      ui.wb_pane = 0;
    }
    return true;
  }
  if (pane === 1) {
    const items = wbGetFilteredItems();
    const cur = items.findIndex(x => x.id === ui.wb_sel_id);
    const next = stepTo(items, cur);
    if (next >= 0) {
      const it = items[next];
      if (it.id !== ui.wb_sel_id) dispatchAction({ do: 'wb_select_item', id: it.id, name: it.name, path: it.path, kind: it.kind, fromKey: true }, null, null);
    }
    return true;
  }
  if (pane === 2) {
    const protos = wbRuntime.parsed.protocols || [];
    const cur = protos.findIndex(p => p.id === (ui.wb_proto || '-- all --'));
    const next = stepTo(protos, cur);
    if (next >= 0 && protos[next].id !== ui.wb_proto) {
      dispatchAction({ do: 'wb_set_proto', proto: protos[next].id }, null, null);
    }
    return true;
  }
  if (pane === 3) {
    const list = [{ id: '' }].concat(wbGetFilteredMethods());
    const cur = list.findIndex(m => m.id === (ui.wb_method || ''));
    const next = stepTo(list, cur);
    if (next >= 0 && list[next].id !== ui.wb_method) {
      dispatchAction({ do: 'wb_select_method', id: list[next].id }, null, null);
    }
    return true;
  }
  return false;
}

function wbHandleBrowserKeydown(e) {
  const modK = e.metaKey || e.ctrlKey;
  const kl = String(e.key || '').toLowerCase();
  if (modK && kl === 's') { e.preventDefault(); dispatchAction({ do: 'wb_accept' }, null, null); return true; }
  if (modK && e.key === 'Enter') { e.preventDefault(); dispatchAction({ do: 'wb_do_it' }, null, null); return true; }
  if (modK && kl === 'f') {
    e.preventDefault();
    const s = document.getElementById('wb-search-inp');
    if (s) s.focus();
    return true;
  }
  if (modK || e.altKey) return false;
  if (e.key === '/') {
    e.preventDefault();
    e.stopPropagation();
    const s = document.getElementById('wb-search-inp');
    if (s) setTimeout(() => { s.focus(); if (s.select) s.select(); }, 0);
    return true;
  }
  const pane = ui.wb_pane ?? 1;
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    ui.wb_pane = Math.max(0, pane - 1);
    wbRuntime.scrollActiveRow = true;
    scheduleRender();
    return true;
  }
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    if (pane >= 3) {
      const ta = document.getElementById('wb-code-area');
      if (ta) ta.focus();
    } else {
      ui.wb_pane = pane + 1;
      wbRuntime.scrollActiveRow = true;
      scheduleRender();
    }
    return true;
  }
  if (e.key === 'ArrowDown') { e.preventDefault(); return wbMovePaneSelection(pane, 1); }
  if (e.key === 'ArrowUp') { e.preventDefault(); return wbMovePaneSelection(pane, -1); }
  if (e.key === 'PageDown') { e.preventDefault(); return wbMovePaneSelection(pane, 6); }
  if (e.key === 'PageUp') { e.preventDefault(); return wbMovePaneSelection(pane, -6); }
  if (e.key === 'Home') { e.preventDefault(); return wbMovePaneSelection(pane, -999); }
  if (e.key === 'End') { e.preventDefault(); return wbMovePaneSelection(pane, 999); }
  if (e.key === 'Enter') {
    e.preventDefault();
    const ta = document.getElementById('wb-code-area');
    if (ta) ta.focus();
    return true;
  }
  if (e.key === 'Escape' && wbRuntime.xref) {
    e.preventDefault();
    wbRuntime.xref = null;
    scheduleRender();
    return true;
  }
  return false;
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
      const sCur = song();
      const tr = sCur && sCur.tracks && sCur.tracks[ti];
      if (!tr || !tr.patterns || !tr.patterns.length) return -1;
      const E = window.S88Edits;
      if (E && typeof E.sceneOf === 'function' && sCur.sections && sCur.sections.length) {
        const sc = E.sceneOf(sCur, ui.selected_sec || 0);
        if (sc && Array.isArray(sc.pats) && sc.pats[ti] != null) {
          const sp = sc.pats[ti];
          if (sp >= 0 && sp < tr.patterns.length) return sp;
          if (sp < 0) return -1;
        }
      }
      if (ui.score_pat != null && ui.score_pat >= 0 && ui.score_pat < tr.patterns.length) return ui.score_pat;
      return 0;
    },
    setActivePat: pi => { ui.score_pat = pi; },
    isPlaying: () => isPlaying(),
    togglePlay: () => dispatchAction({ do: 'toggle_play' }, null, null),
    undo: () => {
      if (Doc.sync) Doc.sync();
      if (!Doc.canUndo || !Doc.canUndo()) return null;
      const lbl = Doc.undo();
      scheduleRender();
      return lbl || 'last edit';
    },
    redo: () => {
      if (Doc.sync) Doc.sync();
      if (!Doc.canRedo || !Doc.canRedo()) return null;
      const lbl = Doc.redo();
      scheduleRender();
      return lbl || 'edit';
    },
    setTab: v => { ui.tab = v; saveUiStateSync(); },
    dispatch: (ops, label) => Doc.dispatch(ops, { label }),
    historyLen: () => (Doc.history ? Doc.history.length : 0),
    collapseHistory: (from, label) => { if (Doc.collapse) Doc.collapse(from, label); },
    lastDocError: () => (Doc.errors && Doc.errors.length ? Doc.errors[Doc.errors.length - 1] : ''),
    clearLog: () => { wbRuntime.replLog = []; },
    previewNote: (ti, midi, ms) => previewNote(ti, midi, ms),
    hearNotes: (ti, notes) => {
      const bpm = (song() && song().bpm) || 120;
      const stepMs = (60000 / bpm) / 4;
      (notes || []).slice(0, 16).forEach(nt => {
        setTimeout(() => previewNote(ti, nt.n, Math.max(110, (nt.l || 2) * stepMs * 0.9)), Math.max(0, (nt.s || 0) * stepMs));
      });
    },
    tunings: () => BUILT_IN_TUNINGS,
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
  const inpEl = document.getElementById(focusId);
  if (inpEl) inpEl.value = '';
  updateReplAssist(fromQuick, { open: false, raw: '' });
  const eng = ensureReplEngine();
  if (!eng) {
    wbPushLog('err', 'REPL engine not loaded.');
    pendingFocusId = focusId;
    pendingReplScroll = true;
    scheduleRender();
    return;
  }
  const res = await eng.run(line, wbPushLog);
  if (res && res.adjust) wbRuntime.lastAdjust = res.adjust;
  if (res && res.prefill) {
    if (fromQuick) ui.quick_repl_inp = res.prefill;
    else ui.wb_repl_inp = res.prefill;
    const curInp = document.getElementById(focusId);
    if (curInp) {
      curInp.value = res.prefill;
      try { curInp.setSelectionRange(res.prefill.length, res.prefill.length); } catch (e) {}
    }
  }
  wbRuntime.replHist = eng.hist();
  wbRuntime.replHistIdx = wbRuntime.replHist.length;
  pendingFocusId = focusId;
  pendingReplScroll = true;
  scheduleRender();
}

function getSongMeter(s) {
  const raw = s && s.meter && typeof s.meter === 'object' ? s.meter : null;
  const num = clamp(Math.round(Number(raw && raw.num) || 4), 1, 32);
  const allowedDen = [1, 2, 4, 8, 16];
  const rawDen = Math.round(Number(raw && raw.den) || 4);
  const den = allowedDen.includes(rawDen) ? rawDen : 4;
  const barSteps = Math.max(1, Math.round(num * (16 / den)));
  const beatSteps = (den === 8 && num >= 6 && num % 3 === 0) ? 6 : Math.max(1, Math.round(16 / den));
  const beatsPerBar = Math.max(1, Math.round(barSteps / beatSteps));
  return { num, den, label: num + '/' + den, barSteps, beatSteps, beatsPerBar };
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
  const m = getSongMeter(s);
  const abc = window.S88Abc.patternToAbc(pat, {
    title: (tr.name || 'Track') + ' · ' + (pat.name || 'Pattern'),
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    bpm: s.bpm || 120,
    meter: m.label,
    barSteps: m.barSteps,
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
  const m = getSongMeter(s);
  const lines = [
    'X:1',
    'T:' + String(s.name || 'Stellate 88 Score'),
    'M:' + m.label,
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
      meter: m.label,
      barSteps: m.barSteps,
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
    const mArr = getSongMeter(s);
    const r = window.S88Abc.engraveTimelineStrip(pat, {
      bars: Math.max(1, bars || 4),
      barWidth: activeBarW(),
      height: 78,
      space: 7.5,
      startBar: Math.max(0, startBar || 0),
      key: s.key || 0,
      minor,
      meter: mArr.label,
      barSteps: mArr.barSteps,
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
      const mSc = getSongMeter(s);
      abc = window.S88Abc.patternToAbc(pat, {
        title: (tr.name || 'Part') + ' · ' + (pat.name || 'A'),
        key: s.key || 0,
        minor: /MIN/i.test(String(s.scale || '')),
        bpm: s.bpm || 120,
        meter: mSc.label,
        barSteps: mSc.barSteps,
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
  const plen = Math.max(1, Math.min(256, pat.len || 16));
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
  if (ov === 'mix') return 'sound';
  if (ov === 'arrange' || ov === 'lanes' || ov === 'ops' || ov === 'sound') return ov;
  if (ui.tab === 'mix') return 'sound';
  return (ui.tab === 'lanes' || ui.tab === 'ops' || ui.tab === 'sound') ? ui.tab : 'arrange';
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
      active_layers: [],
    };
  }
  const st = ui.track_ops[k];
  if (!Array.isArray(st.active_layers)) {
    if (Array.isArray(st.active_lanes) && st.active_lanes.length) {
      st.active_layers = st.active_lanes.map(op => ({ key: op, op, voice: -1 }));
    } else {
      st.active_layers = [];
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
      kbd_size: ui.kbd_size,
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
    if (saved.tab === 'arrange' || saved.tab === 'lanes' || saved.tab === 'ops' || saved.tab === 'sound' || saved.tab === 'mix') ui.tab = saved.tab === 'mix' ? 'sound' : saved.tab;
    if (saved.row_views && typeof saved.row_views === 'object') {
      const clean = {};
      for (const [k, v] of Object.entries(saved.row_views)) {
        const ti = Number(k);
        if (Number.isInteger(ti) && ti >= 0 && ti < (s.tracks || []).length && (v === 'arrange' || v === 'lanes' || v === 'ops' || v === 'sound' || v === 'mix')) {
          clean[String(ti)] = v === 'mix' ? 'sound' : v;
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
    if (saved.kbd_size === 61 || saved.kbd_size === 88) ui.kbd_size = saved.kbd_size;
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

function syncMirroredSliders(clsName, v) {
  document.querySelectorAll('.' + clsName).forEach(node => {
    if (!node.classList.contains('dragging') && typeof node.setInfoValue === 'function') {
      node.setInfoValue(v);
    }
  });
}

function applyAutomationAtBar(s, bar) {
  if (!s || !Array.isArray(s.automation) || !s.automation.length) return;
  for (const lane of s.automation) {
    if (!lane || lane.on === 0 || lane.on === false || !lane.target) continue;
    const norm = evalAutoLane(lane, bar);
    if (norm == null) continue;
    const mod = lane.target.module || '';
    const pid = lane.target.param || 'cutoff';
    const k = clamp(lane.target.k | 0, 0, 3);
    const ti = lane.target.track | 0;
    const tr = s.tracks && s.tracks[ti];
    const pad = (tr && tr.mode === 3 && lane.target.pad != null) ? (lane.target.pad | 0) : -1;
    const pDef = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 };
    const lo = lane.target.lo != null ? lane.target.lo : pDef.lo;
    const hi = lane.target.hi != null ? lane.target.hi : pDef.hi;
    const rawScaled = lo + norm * (hi - lo);
    const scaled = (mod === 'master' && (pid === 'gain' || pid === 'ceiling'))
      ? Math.round(rawScaled * 2) / 2
      : Math.round(rawScaled);
    const key = lane.id + ':' + mod + ':' + k + ':' + ti + ':' + pad + ':' + pid;
    if (lastAutoApplied[key] === scaled) continue;
    lastAutoApplied[key] = scaled;
    if (mod === 'master') {
      if (pid === 'master') {
        const mv = clamp(scaled, 0, 100);
        dispatchQuiet([O.set(['master'], mv)], { label: 'AUTO MASTER', merge: 'auto:' + lane.id });
        syncMirroredSliders('master-vol-isl', mv);
      } else {
        const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { consoleDrive: 0, consoleOn: 1, gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
        const cur = Object.assign({}, defMix, s.mix || {});
        cur[pid] = scaled;
        dispatchQuiet([O.set(['mix'], cur)], { label: 'AUTO MASTER', merge: 'auto:' + lane.id });
        syncMirroredSliders('m-mx-' + pid, scaled);
      }
      continue;
    }
    if (mod === 'bus') {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      if (curG[k]) {
        const fld = pid === 'bus_pan' ? 'pan' : 'level';
        curG[k][fld] = scaled;
        dispatchQuiet([O.set(['groups'], curG)], { label: 'AUTO BUS', merge: 'auto:' + lane.id });
        syncMirroredSliders('m-sub-' + k + '-' + fld, scaled);
      }
      continue;
    }
    if (mod === 'send') {
      const curFx = Array.isArray(s.fx) ? clone(s.fx) : [];
      if (curFx[k]) {
        const fld = pid === 'send_feed' ? 'feed' : 'ret';
        curFx[k][fld] = clamp(scaled, 0, 100);
        dispatchQuiet([O.set(['fx'], curFx)], { label: 'AUTO SEND', merge: 'auto:' + lane.id });
        syncMirroredSliders('m-fx-' + k + '-' + fld, clamp(scaled, 0, 100));
      }
      continue;
    }
    if (tr && tr.mode === 3 && pad >= 0 && pad < 8 && Array.isArray(pDef.padPath)) {
      setPatchField(ti, pad, pDef.padPath, scaled, 'AUTO PAD', 'auto:' + lane.id, true);
    } else if (tr && tr.mode !== 3 && Array.isArray(pDef.opPath)) {
      setPatchField(ti, 0, pDef.opPath, scaled, 'AUTO EXPR', 'auto:' + lane.id, true);
    } else if (M.ramp) {
      const eIdx = findEngineParamIdx(ti, pid);
      if (eIdx >= 0) M.ramp(eIdx, scaled, 'SMOOTH');
    }
    if (pid === 'level') syncMirroredSliders('m-trlvl-' + ti, clamp(scaled, 0, 100));
    else if (pid === 'pan') syncMirroredSliders('m-trpan-' + ti, clamp(scaled, -100, 100));
    else if (pid === 'width') syncMirroredSliders('m-trwid-' + ti, clamp(scaled, 0, 200));
    else if (pid === 'sendA') syncMirroredSliders('m-trsnd-' + ti + '-0', clamp(scaled, 0, 100));
    else if (pid === 'sendB') syncMirroredSliders('m-trsnd-' + ti + '-1', clamp(scaled, 0, 100));
    else if (pid === 'sendC') syncMirroredSliders('m-trsnd-' + ti + '-2', clamp(scaled, 0, 100));
  }
}

function previewTrackIndex(s) {
  const poly = s.tracks.findIndex(t => t && t.mode === 0 && !t.mute);
  if (poly >= 0) return poly;
  const pitched = s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4 && !t.mute);
  if (pitched >= 0) return pitched;
  return Math.max(0, s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4));
}

function previewNote(track, midi, ms = 260, vel = 104) {
  try {
    if (M.start) M.start();
    const sNow = song();
    const zones = sNow && Array.isArray(sNow.zones) && sNow.zones.length ? sNow.zones : null;
    const targets = zones
      ? zones.filter(z => midi >= (z.lo || 0) && midi <= (z.hi == null ? 127 : z.hi)).map(z => z.t)
      : [track];
    const finalTargets = targets.length ? Array.from(new Set(targets)) : [track];
    if (M.noteOn) finalTargets.forEach(t => M.noteOn(t, midi, vel));
    setTimeout(() => { try { if (M.noteOff) finalTargets.forEach(t => M.noteOff(t, midi)); } catch (e) {} }, ms);
  } catch (e) {}
}

function previewMidiNotes(notes) {
  const s = song();
  if (!s || !Array.isArray(notes) || !notes.length) return;
  const track = previewTrackIndex(s);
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

function previewChord(ch, progIdx, chordIdx) {
  const s = song();
  if (!s) return;
  let notes = null;
  if (progIdx != null && chordIdx != null && s.progs && s.progs[progIdx] && H && typeof H.voiced === 'function') {
    const vList = H.voiced(s.progs[progIdx].chords || [], s);
    if (vList[chordIdx] && Array.isArray(vList[chordIdx].notes) && vList[chordIdx].notes.length) {
      notes = vList[chordIdx].notes;
    }
  }
  if (!notes) notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
  previewMidiNotes(notes);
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
  let notes = null;
  if (H && typeof H.voiced === 'function') {
    const vList = H.voiced(pr.chords, s);
    if (vList[chordLoop.chordIdx] && Array.isArray(vList[chordLoop.chordIdx].notes) && vList[chordLoop.chordIdx].notes.length) {
      notes = vList[chordLoop.chordIdx].notes;
    }
  }
  if (!notes) notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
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
      if (rawDeepMenuEl && rawDeepMenuAct && rawDeepMenuAct.menu === 'track_inst' && rawDeepMenuAnchor) {
        const rect = rawDeepMenuAnchor.getBoundingClientRect ? rawDeepMenuAnchor.getBoundingClientRect() : { left: 40, bottom: 56 };
        renderRawDeepMenuCols(buildRawMenuTree(rawDeepMenuAct), rect, rawDeepMenuAnchor);
      }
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

const isEmptyInsert = x => !x || !x.type || x.type === 'OFF';
// what an insert is and its settings: a built-in's by its type, a USER insert's its program's (song.micro[prog])
function insertSpec(s, ins) {
  const type = String((ins && ins.type) || 'OFF').toUpperCase(), m = type === 'USER' ? (s.micro || [])[ins.prog == null ? -1 : ins.prog] : null;
  if (m) return { name: String(m.name || 'USER'), params: (m.knobs || []).slice(0, 16).map((label, i) => ({ id: 'p' + (i + 1), label, min: 0, max: 100, def: m.defaults && m.defaults[i] != null ? m.defaults[i] : 50 })) };
  return (M.INSERT_TYPES || []).find(it => it.name === type) || null;
}
// the factory's SPL effects and the song's own, as menu entries (the engine's inserts of the same names are in the menu already)
function splInsertItems(s, ti, slot, cur) {
  const named = new Set((M.INSERT_TYPES || []).map(x => x.name)), idx = unifiedLibRuntime.index;
  if (!idx) ensureUnifiedLibIndex().then(() => {
    if (!unifiedLibRuntime.index || !rawDeepMenuEl || !rawDeepMenuAct || !['ins_slot_pick', 'track_fx'].includes(rawDeepMenuAct.menu) || !rawDeepMenuAnchor) return;
    renderRawDeepMenuCols(buildRawMenuTree(rawDeepMenuAct), rawDeepMenuAnchor.getBoundingClientRect(), rawDeepMenuAnchor);
  });
  const shipped = ((idx && idx.micro) || []).filter(x => !named.has(x.name)), curName = cur && cur.type === 'USER' ? (insertSpec(s, cur) || {}).name : null;
  const full = () => { if (slot != null) return false; const tr = song().tracks[ti]; if (firstEmptyInsert(tr && tr.inserts) < M.MAX_INSERTS) return false; showS88Toast('Max ' + M.MAX_INSERTS + ' insert FX per track'); return true; };
  const items = shipped.map(x => ({ label: x.name, radio: slot != null, active: curName === x.name,
    onSelect: () => { if (!full()) dispatchAction({ do: 'hub_install_micro', track: ti, slot, id: x.id, file: x.file, name: x.name }, null, null); } }));
  (s.micro || []).forEach((m, prog) => {
    if (!m || m.error || !(m.code && m.code.length) || (m.tool && m.tool !== 'MUSIC EFFECT') || shipped.some(x => x.name === m.name)) return;
    items.push({ label: m.name, radio: slot != null, active: !!cur && cur.type === 'USER' && cur.prog === prog, onSelect: () => {
      if (full()) return;
      const tr = song().tracks[ti], at = slot != null ? slot : firstEmptyInsert(tr.inserts), list = insertsWith(tr.inserts, at, 'OFF') || clone(tr.inserts || []);
      while (list.length <= at) list.push(M.insert({ type: 'OFF' }));
      list[at] = M.insert({ type: 'USER', prog, p: (m.defaults || [50, 50, 50, 50]).slice(0, 16) });
      Doc.dispatch([O.set(['tracks', ti, 'inserts'], list)], { label: 'INSERT ' + m.name });
      scheduleRender();
    } });
  });
  return items.length ? [{ label: 'SPL Effects (' + items.length + ')', children: items.sort((a, b) => a.label.localeCompare(b.label)) }] : [];
}
function firstEmptyInsert(inserts) {
  const list = Array.isArray(inserts) ? inserts : [], i = list.findIndex(isEmptyInsert);
  return i < 0 ? list.length : i;
}
// A track's inserts with `type` in place `slot`, the others where they were (an empty place before the last is an OFF,
// so INSERT 2's routes stay with it); 'OFF' empties the place. Null when that changes nothing or there is no such place.
function insertsWith(inserts, slot, type) {
  const list = Array.isArray(inserts) ? clone(inserts) : [], i = Math.round(Number(slot) || 0);
  if (i < 0 || i >= Math.max(M.MAX_INSERTS, list.length)) return null;
  if (((list[i] && list[i].type) || 'OFF') === type) return null;
  while (list.length <= i) list.push(M.insert({ type: 'OFF' }));
  list[i] = M.insert({ type });
  while (list.length && isEmptyInsert(list[list.length - 1])) list.pop();
  return list;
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
    const pOp0 = patch && Array.isArray(patch.ops) && patch.ops[0];
    const isVoxPatch = !!(pOp0 && pOp0.type === 'VOICE');
    // MODE_AUDIO (4) rejects all notes in Engine.cpp; voice tracks must run in MODE_POLY (0) or MODE_MONO (1)
    if (isVoxPatch && tr.mode === 4) ops.push(O.set(['tracks', trackIdx, 'mode'], 0));
    else if (!isVoxPatch && tr.mode === 4 && !(Array.isArray(tr.clips) && tr.clips.length)) ops.push(O.set(['tracks', trackIdx, 'mode'], 0));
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
  const oldBars = sec.bars || 4;
  const bars = clamp(Math.round(newBars), 1, BARS_MAX);
  if (bars === oldBars) return false;
  const ops = E.sectionBars(s, secIdx, bars);
  if (!ops.length) return false;
  const ok = Doc.dispatch(ops, { label: 'SCENE LENGTH', merge: dragId ? 'resize:' + dragId : undefined });
  if (ok) {
    const vp = videoRuntime && videoRuntime.proj;
    if (vp && Array.isArray(vp.scenes) && vp.scenes[secIdx] && (vp.scenes[secIdx].bars || 4) === oldBars) {
      vp.scenes[secIdx].bars = bars;
      saveVideoProject();
    }
    scheduleRender();
  }
  return ok;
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
      if (!tr || tr.mode === 3 || (tr.mode === 4 && Array.isArray(tr.clips) && tr.clips.length > 0)) return;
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

/** the note grid's column of names: a drum's name, mute, solo and menu; on a phone its name and the menu */
const neKeyW = isDrums => (window.innerWidth <= 768 ? (isDrums ? 104 : 52) : (isDrums ? 184 : 68));
/** the pattern in the editor, made first when the cell is empty; its number, or -1 */
function ensureEditorPattern() {
  const ed = ui.editor, s0 = song(), tr = s0.tracks[ed.track];
  if (ed.pat >= 0) return ed.pat;
  if (!tr || tr.patterns.length >= E.PATTERNS_MAX) return -1;
  const idx = tr.patterns.length, add = O.insert(['tracks', ed.track, 'patterns'], idx, { name: E.nextPatternName(tr), len: ed.draft_len || 16, notes: [], mangles: [], lanes: [] });
  if (Doc.dispatch([add].concat(E.setCell(O.applyAll(s0, [add]), ed.sec, ed.track, idx, false)), { label: 'NEW PATTERN' })) ed.pat = idx;
  return ed.pat;
}
function computeEditorFit(isDrums, steps) {
  const neBody = document.querySelector('.ne-body');
  const mob = window.innerWidth <= 768;
  const bodyW = (neBody && neBody.clientWidth > 120) ? neBody.clientWidth : Math.max(320, window.innerWidth - (mob ? 18 : 46));
  const bodyH = (neBody && neBody.clientHeight > 120) ? neBody.clientHeight : Math.max(240, window.innerHeight - 280);
  const keyW = neKeyW(isDrums);
  const sbPad = (neBody && neBody.clientWidth > 120) ? 0 : (isDrums ? 4 : 16);
  const availW = Math.max(160, bodyW - keyW - sbPad);
  const rawStep = availW / Math.max(1, steps || 16);
  const step_w = clamp(Math.floor(rawStep * 100) / 100, mob ? 24 : 14, 240); // (24: a step a finger can find; the rest scrolls)
  const row_h = isDrums ? clamp(Math.floor((bodyH - (mob ? 40 : 28)) / 8), 32, 76) : 24;
  return { step_w, row_h };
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
  const pat = patIdx >= 0 ? tr.patterns[patIdx] : null;
  const plen = pat ? Math.max(1, pat.len || 16) : getSongMeter(s).barSteps;
  const fit = computeEditorFit(tr.mode === 3, plen);
  ui.selected_sec = secIdx;
  ui.editor = { sec: secIdx, track: trackIdx, pat: patIdx, draft_len: 16, tool: 'draw', adj_mode: 'v', sel: [], sel_sub: 0, step_w: fit.step_w, row_h: fit.row_h, auto_fit: true, snap: true, just_opened: true };
  scheduleRender();
}


function posToStepOffset(pos, steps) {
  const maxPos = Math.max(0, (steps || 16) - 0.02);
  const p = clamp(Number(pos) || 0, 0, maxPos);
  const s = clamp(Math.round(p), 0, Math.max(0, (steps || 16) - 1));
  const o = clamp(Math.round((p - s) * 100), -50, 50);
  return { s, o };
}

function resizeNote(trackIdx, patIdx, noteIdx, newLen, snap = true) {
  const s = song();
  const pat = s.tracks[trackIdx] && s.tracks[trackIdx].patterns[patIdx];
  const nt = pat && pat.notes[noteIdx];
  if (!nt) return;
  const plen = Math.max(1, pat.len || 16);
  const pos0 = Math.max(0, (nt.s || 0) + Number(nt.o || 0) / 100);
  const clamped = snap !== false
    ? clamp(Math.round(newLen), 1, Math.max(1, plen - (nt.s | 0)))
    : clamp(Math.round(newLen * 20) / 20, 0.1, Math.max(0.1, plen - pos0));
  if (Math.abs(clamped - (nt.l || 1)) < 1e-4) return;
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
  ui.guide.step = clamp(ui.guide.step, 0, steps.length - 1); // (two quick presses can pass the end)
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
      const chText = pr && pr.chords ? pr.chords.slice(0, 4).map(c => window.S88MotifBuilder.roman(H.name(c, built))).join(' ') : '';
      const palTag = item.palette === 'reharm' ? 'other chords'
        : (item.palette === 'fusion' && item.kinGenre ? (item.kinGenre + ' drums')
        : (item.palette === 'experimental' ? 'wavecube sounds' : ''));
      const preview = await buildSongPreviewData(built, fSec, null, true);
      cands.push({
        label: `${keyName} ${built.scale || 'MAJOR'} · ${built.bpm} BPM`,
        sub: [chText, palTag].filter(Boolean).join(', '),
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
  const full = p => new Set(((p && p.notes) || []).filter(n => n.s < 16).map(n => n.n)).size; // (an intro may leave the bass drum out)
  const pat = (tr.patterns || []).filter(p => p && p.notes && p.notes.length).sort((a, b) => full(b) - full(a))[0];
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
  const opts = [{ name: 'As the genre has it', text: nativeText, chords: clone(nativeChords) }];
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
function defaultPadStrip(cur) {
  const base = cur && typeof cur === 'object' ? clone(cur) : {};
  return {
    level: base.level != null ? clamp(Number(base.level), 0, 127) : 100,
    pan: base.pan != null ? clamp(Number(base.pan), -100, 100) : 0,
    sends: Array.isArray(base.sends) ? [base.sends[0] ?? 0, base.sends[1] ?? 0, base.sends[2] ?? 0] : [0, 0, 0],
    sendPre: Array.isArray(base.sendPre) ? [base.sendPre[0] ? 1 : 0, base.sendPre[1] ? 1 : 0, base.sendPre[2] ? 1 : 0] : [0, 0, 0],
    insert: base.insert || null,
    eq: base.eq || null,
  };
}

function ensureDrumsBusForTrack(ti) {
  const s = song();
  const tr = s && s.tracks && s.tracks[ti];
  if (!tr || tr.mode !== 3) return;
  const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
  if (tr.out > 0 && curG[tr.out - 1]) return;
  const existingIdx = curG.findIndex(g => g && /drum/i.test(String(g.name || '')));
  if (existingIdx >= 0) {
    Doc.dispatch([O.set(['tracks', ti, 'out'], existingIdx + 1)], { label: 'ROUTE DRUMS TO BUS' });
    return;
  }
  if (curG.length >= (M.MAX_GROUPS || 4)) return;
  curG.push({
    name: 'DRUMS',
    level: 88,
    pan: 0,
    out: 0,
    sends: [0, 0, 0],
    sendPre: [0, 0, 0],
    mute: 0,
    solo: 0,
    fbLoop: 0,
    inserts: [{ type: 'COMPRESSOR', p: [48, 58, 40, 56], steps: 0xFFFF, mix: 35, mode: 0, on: 1 }],
  });
  const drumBusNum = curG.length;
  const ops = [O.set(['groups'], curG)];
  (s.tracks || []).forEach((t, idx) => {
    if (t && t.mode === 3 && !(t.out > 0 && curG[t.out - 1])) {
      ops.push(O.set(['tracks', idx, 'out'], drumBusNum));
    }
  });
  Doc.dispatch(ops, { label: 'AUTO DRUMS BUS' });
  showS88Toast('Created DRUMS bus and routed drum pads to it');
}

function buildSongSnapshot(s) {
  const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
  const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
  const rawMix = Object.assign({}, defMix, s.mix || {});
  const masterEq = Object.assign({}, defEq, (s.mix && s.mix.eq) || {});
  const dspFits = M.dspLoad(s).fits; // (an insert past the DSP's budget passes the sound dry)
  return {
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    bpm: s.bpm || 120,
    swing: s.swing != null ? s.swing : 50,
    tuning: s.tuning ? { name: s.tuning.name || 'SCALA', scale: Array.isArray(s.tuning.scale) ? s.tuning.scale.slice() : [], root: s.tuning.root != null ? s.tuning.root : 60, keyed: s.tuning.keyed || 0 } : null,
    master: s.master != null ? s.master : 85,
    machine: { expanded: clamp(Math.round((s.machine && s.machine.expanded) || 0), 0, 2) },
    mix: {
      consoleOn: rawMix.consoleOn !== 0 && rawMix.consoleOn !== false,
      consoleDrive: rawMix.consoleDrive != null ? rawMix.consoleDrive : 0,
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
        p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 8) : [50, 50, 50, 50],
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
        module: (l.target && l.target.module) || '',
        k: l.target ? (l.target.k | 0) : 0,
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
    tracks: (s.tracks || []).map((tr, ti) => {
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
        tuning: tr.tuning ? { name: tr.tuning.name || 'SCALA', scale: Array.isArray(tr.tuning.scale) ? tr.tuning.scale.slice() : [], root: tr.tuning.root != null ? tr.tuning.root : 60, keyed: tr.tuning.keyed || 0 } : null,
        width: tr.width != null ? tr.width : 100,
        phase: !!tr.phase,
        out: tr.out != null ? clamp(Math.round(tr.out), 0, 4) : 0,
        padMute: tr.padMute | 0,
        padSolo: tr.padSolo | 0,
        pad_mutes: Array.from({ length: 8 }, (_, pi) => !!((tr.padMute | 0) & (1 << pi))),
        pad_solos: Array.from({ length: 8 }, (_, pi) => !!((tr.padSolo | 0) & (1 << pi))),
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
        inserts: insList.slice(0, 3).map((ins, si) => ({
          spec: ins && ins.type === 'USER' ? insertSpec(s, ins) : null,
          fits: !dspFits[ti] || dspFits[ti][si] !== false,
          type: (ins && ins.type) || 'OFF',
          on: ins ? (ins.on !== 0 && ins.on !== false) : true,
          mix: ins && ins.mix != null ? ins.mix : 100,
          mode: ins && ins.mode != null ? ins.mode : 0,
          p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 16) : [50, 50, 50, 50],
        })),
        follow: tr.follow || 'DEGREE',
        lyric: tr.lyric || '',
        patch_name: (tr.patch && tr.patch.name) || '',
        patch: (() => {
          const snapEnv = e => {
            const out = {
              a: e && e.a != null ? e.a : 10,
              d: e && e.d != null ? e.d : 220,
              s: e && e.s != null ? e.s : 80,
              r: e && e.r != null ? e.r : 240,
            };
            if (e && Array.isArray(e.pts) && e.pts.length >= 2) {
              out.pts = e.pts.slice(0, 16).map(pt => Array.isArray(pt) ? [Number(pt[0]) || 0, Number(pt[1]) || 0, Number(pt[2]) || 0] : [0, 0, 0]);
            }
            return out;
          };
          const snapPatch = p => p ? {
            name: p.name || '',
            cut: p.cut ?? 100,
            filter: p.filter ?? 0,
            fenv: p.fenv ?? 0,
            keytrack: p.keytrack ?? 30,
            menv: p.menv ? snapEnv(p.menv) : null,
            res: p.res != null ? p.res : 20,
            drive: p.drive != null ? p.drive : 0,
            grit: p.grit != null ? p.grit : 0,
            level: p.level != null ? p.level : 100,
            env: snapEnv(p.env),
            ops: Array.isArray(p.ops) ? p.ops.slice(0, 4).map(o => ({
              type: (o && o.type) || 'OSC',
              table: (o && o.table) || '',
              engine: o && o.engine != null ? o.engine : 4,
              voiceType: o && o.voiceType != null ? o.voiceType : 1,
              coarse: o && o.coarse != null ? o.coarse : 0,
              sample: (o && o.sample) || '',
              start: o && o.start != null ? o.start : 0,
              rev: !!(o && o.rev),
              env: snapEnv(o && o.env),
            })) : [],
            mod: Array.isArray(p.mod)
              ? p.mod.filter(r => r && r.amt && r.dst && r.dst !== 'OFF').map(r => ({ src: r.src || 0, dst: r.dst, amt: r.amt }))
              : [],
            lfo: Array.isArray(p.lfo) ? p.lfo.slice(0, 4).map(l => ({
              shape: l && l.shape != null ? l.shape : 0,
              table: (l && l.table) || 'LFO SHAPES',
            })) : [],
          } : null;
          return snapPatch(tr.patch);
        })(),
        kit: Array.isArray(tr.kit) ? tr.kit.slice(0, 8).map(kp => kp ? {
          name: kp.name || '',
          cut: kp.cut != null ? kp.cut : (kp.cutoff != null ? kp.cutoff : 110),
          cutoff: kp.cut != null ? kp.cut : (kp.cutoff != null ? kp.cutoff : 110),
          filter: kp.filter != null ? kp.filter : 1,
          res: kp.res != null ? kp.res : 15,
          drive: kp.drive != null ? kp.drive : 0,
          fenv: kp.fenv != null ? kp.fenv : 0,
          keytrack: kp.keytrack != null ? kp.keytrack : 30,
          level: kp.level != null ? kp.level : 100,
          env: (kp.ops && kp.ops[0] && kp.ops[0].env) ? { a: kp.ops[0].env.a ?? 2, d: kp.ops[0].env.d ?? 220, s: kp.ops[0].env.s ?? 0, r: kp.ops[0].env.r ?? 120 } : { a: 2, d: 220, s: 0, r: 120 },
          menv: (kp.menv && typeof kp.menv === 'object') ? {
            a: kp.menv.a ?? 5, d: kp.menv.d ?? 300, s: kp.menv.s ?? 0, r: kp.menv.r ?? 300,
            ...(Array.isArray(kp.menv.pts) && kp.menv.pts.length >= 2 ? { pts: kp.menv.pts.slice(0, 16).map(pt => Array.isArray(pt) ? [Number(pt[0]) || 0, Number(pt[1]) || 0, Number(pt[2]) || 0] : [0, 0, 0]) } : {}),
          } : { a: 5, d: 300, s: 0, r: 300 },
          strip: kp.strip ? {
            level: kp.strip.level != null ? kp.strip.level : 100,
            pan: kp.strip.pan != null ? kp.strip.pan : 0,
            sends: Array.isArray(kp.strip.sends) ? [kp.strip.sends[0] || 0, kp.strip.sends[1] || 0, kp.strip.sends[2] || 0] : [0, 0, 0],
            sendPre: Array.isArray(kp.strip.sendPre) ? [kp.strip.sendPre[0] ? 1 : 0, kp.strip.sendPre[1] ? 1 : 0, kp.strip.sendPre[2] ? 1 : 0] : [0, 0, 0],
            insert: kp.strip.insert && kp.strip.insert.type && kp.strip.insert.type !== 'OFF' ? {
              type: kp.strip.insert.type,
              on: kp.strip.insert.on !== 0 && kp.strip.insert.on !== false,
              mix: kp.strip.insert.mix != null ? kp.strip.insert.mix : 100,
              mode: kp.strip.insert.mode != null ? kp.strip.insert.mode : 0,
              p: Array.isArray(kp.strip.insert.p) ? kp.strip.insert.p.slice(0, 8) : [50, 50, 50, 50],
            } : null,
            eq: kp.strip.eq ? Object.assign({}, defEq, kp.strip.eq, { on: kp.strip.eq.on !== 0 && kp.strip.eq.on !== false }) : null,
          } : null,
          ops: Array.isArray(kp.ops) && kp.ops[0] ? [{ coarse: kp.ops[0].coarse ?? 0, type: kp.ops[0].type || 'OSC' }] : [{ coarse: 0, type: 'OSC' }],
          mod: Array.isArray(kp.mod)
            ? kp.mod.filter(r => r && r.amt && r.dst && r.dst !== 'OFF').map(r => ({ src: r.src || 0, dst: r.dst, amt: r.amt }))
            : [],
          lfo: Array.isArray(kp.lfo) ? kp.lfo.slice(0, 4).map(l => ({
            shape: l && l.shape != null ? l.shape : 0,
            table: (l && l.table) || 'LFO SHAPES',
          })) : [],
        } : null) : [],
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
    ne_root_pc: curKey,
    ne_narrow: window.innerWidth <= 768,
    ne_key_w: ui.editor ? neKeyW(!!(s.tracks[ui.editor.track] && s.tracks[ui.editor.track].mode === 3)) : 68,
    ne_scale_pcs: scaleSteps.map(iv => mod(curKey + iv, 12)),
    ...(() => {
      const fallbackPcs = [curKey, mod(curKey + (scaleSteps[2] ?? 4), 12), mod(curKey + (scaleSteps[4] ?? 7), 12)];
      const fallbackName = keyNames[curKey] || 'C';
      if (!ui.editor) return { ne_chord_pcs: fallbackPcs, ne_chord_root: curKey, ne_chord_name: fallbackName };
      const sc = E.sceneOf ? E.sceneOf(s, ui.editor.sec) : null;
      const pr = sc && Array.isArray(s.progs) ? s.progs.find(p => p && p.id === sc.prog) : null;
      const ch = pr && Array.isArray(pr.chords) ? pr.chords[0] : null;
      if (ch && H && H.spell) {
        const notes = H.spell(ch, s, 60) || [];
        const pcs = [...new Set(notes.map(n => mod(n, 12)))];
        if (pcs.length) {
          return {
            ne_chord_pcs: pcs,
            ne_chord_root: pcs[0],
            ne_chord_name: H.name ? H.name(ch, s) : (ch.deg || fallbackName),
          };
        }
      }
      return { ne_chord_pcs: fallbackPcs, ne_chord_root: curKey, ne_chord_name: fallbackName };
    })(),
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
          def: p.def != null ? p.def : 50,
          list: Array.isArray(p.list) ? p.list.slice() : null,
        }))
      ])
    ),
    insert_specs: Object.fromEntries(
      (M.INSERT_TYPES || []).map(it => [
        it.name,
        {
          modes: Array.isArray(it.modes) ? it.modes.slice() : null,
          params: (it.params || []).slice(0, 8).map(p => ({
            label: p.label || p.id || 'P',
            min: p.min != null ? p.min : 0,
            max: p.max != null ? p.max : 100,
            def: p.def != null ? p.def : 50,
            list: Array.isArray(p.list) ? p.list.slice() : null,
          })),
        },
      ])
    ),
    cube_names: (M.TABLE_ROM || []).map(t => (t && t.name) ? String(t.name) : 'CUBE'),
    voice_names: (M.VOICES || []).map(v => (v && v.name) ? String(v.name) : 'TENOR'),
    track_sound_pads: (s.tracks || []).map((_, ti) => clamp((getTrackSoundState(ti).pad) || 0, 0, 7)),
    fx_lfo_bank: globalLfoBanks['-1'],
    mix_lfo_bank: globalLfoBanks['-2'],
    global_lfo_banks: globalLfoBanks,
    sec_chord_blocks: (s.sections || []).map((sec, k) => {
      const sc = E.sceneOf(s, k);
      const pr = (sc && (s.progs || []).find(p => p.id === sc.prog)) || (s.progs && s.progs[0]) || null;
      const bars = Math.max(1, (sec.bars || 4) * (sec.repeat || 1));
      const barBeats = Math.max(1, getSongMeter(s).barSteps / 4);
      const bw = activeBarW();
      const secBeats = bars * barBeats;
      const list = (pr && Array.isArray(pr.chords)) ? pr.chords : [];
      if (!list.length) return [];
      const out = [];
      let beatPos = 0;
      let pass = 0;
      let safety = 0;
      while (beatPos < secBeats - 0.01 && safety < 64) {
        for (let ci = 0; ci < list.length && beatPos < secBeats - 0.01 && safety < 64; ci++) {
          const ch = list[ci];
          const rawB = Math.max(0.5, Number(ch && ch.beats) || barBeats);
          const spanB = Math.min(rawB, secBeats - beatPos);
          const lbl = chordLetters(ch, s);
          out.push({
            idx: ci,
            label: lbl,
            beats: Math.round(spanB * 10) / 10,
            startBeat: beatPos,
            barStart: Math.abs(beatPos % barBeats) < 0.01,
            repeat: pass > 0,
            widthPx: Math.round(((beatPos + spanB) / barBeats) * bw) - Math.round((beatPos / barBeats) * bw),
          });
          beatPos += spanB;
          safety++;
        }
        pass++;
      }
      return out;
    }),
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
        (x.params || []).slice(0, 8).map(p => ({
          label: p.label || p.id || 'P',
          min: p.min != null ? p.min : 0,
          max: p.max != null ? p.max : 100,
          list: Array.isArray(p.list) ? p.list.slice() : null,
        }))
      ])
    ),
    cof_places: [],
    cof_rows: [],
    cof_suggestions: [],
    cof_total_beats: 0,
    cof_sec_bars: 4,
    cof_prog_name: 'PROG 1',
    cof_prog_shared: 1,
    cof_scales: [],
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
    tuning_builtins: BUILT_IN_TUNINGS.map(t => ({ name: t.name, group: t.group, tip: t.tip })),
    tuning_active: getActiveLabTuning(s),
    tuning_degrees: computeTuningDegrees(getActiveLabTuning(s)),
    tuning_err: ui.tuning_err || '',
    tuning_msg: ui.tuning_msg || '',
    meter_num: getSongMeter(s).num,
    meter_den: getSongMeter(s).den,
    meter_label: getSongMeter(s).label,
    bar_steps: getSongMeter(s).barSteps,
    beat_steps: getSongMeter(s).beatSteps,
    looper: M.looper || null,
    vcheck_item: ui.vcheck_open && ui.vcheck_idx < VCHECK_QUEUE.length ? VCHECK_QUEUE[ui.vcheck_idx] : null,
    vcheck_total: VCHECK_QUEUE.length,
    vcheck_list: VCHECK_QUEUE.map((q, qi) => ({ idx: qi, label: q.mode === 'word' ? 'SUNG' : (qi === 0 ? 'BDL' : (qi === 1 ? 'SLT' : (qi === 2 ? 'STOPS' : 'SIBILANTS'))) })),
    mic_on: unifiedLibRuntime.micOn,
    dj: {
      a: unifiedLibRuntime.dj.a,
      b: unifiedLibRuntime.dj.b,
      xf: unifiedLibRuntime.dj.xf,
    },
    repl_log: wbRuntime.replLog,
    repl_adjust: wbRuntime.lastAdjust || { kind: 'track', track: ui.active_track || 0 },
    repl_prompt: ensureReplEngine() ? ensureReplEngine().prompt() : 'STELLATE ›',
    repl_links: ensureReplEngine() ? ensureReplEngine().links() : [],
    repl_last: wbRuntime.replLog.length ? wbRuntime.replLog[wbRuntime.replLog.length - 1].txt : '',
    learn_courses: LEARN_COURSES,
    learn_phases: learnRuntime.phases || [],
    learn_tutorials: LEARN_TUTORIALS,
    learn_tut_steps: learnRuntime.tutSteps || [],
    learn_tut_meta: learnRuntime.tutMeta || null,
    learn_manual: (() => {
      const order = ['machine', 'arrange', 'notes', 'chords', 'sound', 'mix', 'mod', 'sample', 'vid', 'table', 'chip', 'driver', 'band', 'genre', 'paint', 'audio', 'memory', 'files', 'studios', 'cubes', 'design', 'library', 'doomed', 'icons'];
      const rank = id => { const i = order.indexOf(String(id || '')); return i >= 0 ? i : 99; };
      const raw = (unifiedLibRuntime.index && Array.isArray(unifiedLibRuntime.index.manual))
        ? unifiedLibRuntime.index.manual.map(m => ({ id: m.id, title: m.title || m.id, file: m.file || (m.id + '.json') }))
        : LEARN_MANUAL_FALLBACK.slice();
      return raw.sort((a, b) => rank(a.id) - rank(b.id));
    })(),
    learn_manual_blocks: learnRuntime.manualBlocks || [],
    learn_ear: getLearnEarCtx(),
    genre_qual: getGenreQualCtx(s),
    tempo_curve: getTempoCurveCtx(s),
    local_samples_enabled: localSamples.enabled,
    local_sample_cds: localSamples.cds,
    local_sample_files: localSamples.files,
    wb_packages: getWbPackages(),
    wb_items: wbGetFilteredItems(),
    wb_protocols: wbRuntime.parsed.protocols || [],
    wb_methods: wbGetFilteredMethods(),
    wb_max_lines: (() => {
      const ms = wbRuntime.parsed.methods || [];
      let mx = 1;
      for (const m of ms) if ((m.lineCount || 0) > mx) mx = m.lineCount;
      return mx;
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
    wb_eval_out: wbRuntime.evalOut,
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
      ctx.drum_pad_mutes = tr.kit.slice(0, 8).map((_, i) => ((tr.padMute | 0) >> i) & 1);
      ctx.drum_pad_solos = tr.kit.slice(0, 8).map((_, i) => ((tr.padSolo | 0) >> i) & 1);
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
    if (!isDrums && activeOp && (activeOp.type === 'PIANO' || activeOp.type === 'GUITAR' || activeOp.type === 'STRUCK' || activeOp.type === 'BRASS' || activeOp.type === 'WIND')) {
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
      cats = ['ALL'].concat(Array.from(new Set(list.map(x => x.cat || 'OTHER'))).sort((a, b) => a.localeCompare(b)));
      if (!cats.includes(tSt.cat)) tSt.cat = 'ALL';
      const filtered = tSt.cat === 'ALL' ? list : list.filter(x => (x.cat || 'OTHER') === tSt.cat);
      items = filtered
        .slice()
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }))
        .map(p => ({ name: p.name || '', cat: p.cat || '' }));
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
    const chords = Array.isArray(pr.chords) ? pr.chords : [];
    const path = H.pathOf(chords, s);
    ctx.cof_places = path.map(e => ({
      pc: mod(curKey + H.latticePc(e.at[0], e.at[1]), 12),
      z: e.at[2] ? 1 : 0,
    }));
    const sel = ui.chord_pop.sel >= 0 && ui.chord_pop.sel < chords.length ? ui.chord_pop.sel : chords.length - 1;
    ui.chord_pop.sel = sel;
    const voiced = (H && typeof H.voiced === 'function') ? H.voiced(chords, s) : [];
    const playIdx = chordLoop.on && chordLoop.progIdx === ui.chord_pop.prog_idx ? chordLoop.chordIdx : -1;
    const keyNames = (H.rootNames ? H.rootNames(s) : H.ROOTS) || ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    ctx.cof_rows = chords.map((ch, ci) => {
      const v = voiced[ci] || { notes: [], mine: false };
      const q = String(ch.q || 'MAJ').toUpperCase();
      const notesLbl = (v.notes || []).slice(0, 4).map(n => keyNames[mod(n, 12)]).join(' ');
      return {
        idx: ci,
        label: chordLetters(ch, s),
        deg: String(ch.deg || ch.root || 'I'),
        q,
        inv: Math.max(0, Math.min(3, (ch.inv || 0) | 0)),
        bass: String(ch.bass || ''),
        add_bass: !!ch.addBass,
        pedal_note: (ch.pedal && ch.pedal.note) ? String(ch.pedal.note) : '',
        pedal_span: (ch.pedal && ch.pedal.span) ? (ch.pedal.span | 0) : 0,
        beats: ch.beats != null ? ch.beats : 4,
        mine: !!v.mine,
        playing: ci === playIdx,
        notes_lbl: notesLbl,
        notes: (v.notes || []).slice(),
        tones: M.CHORD_TONES && M.CHORD_TONES[q] ? M.CHORD_TONES[q].length : 3,
      };
    });
    ctx.cof_total_beats = chords.reduce((sum, ch) => sum + (ch.beats != null ? Number(ch.beats) : 4), 0);
    const scObj = E.sceneOf(s, ui.chord_pop.sec);
    const secObj = s.sections && s.sections[ui.chord_pop.sec];
    ctx.cof_sec_bars = secObj ? ((secObj.bars || 4) * (secObj.repeat || 1)) : 4;
    ctx.cof_prog_name = String(pr.name || ('PROG ' + (ui.chord_pop.prog_idx + 1)));
    ctx.cof_prog_shared = (s.scenes || []).filter(sc => sc && sc.prog === pr.id).length;
    const prefScales = ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'HARMONIC MIN', 'MELODIC MIN', 'PENTA MAJOR', 'PENTA MINOR', 'BLUES'];
    ctx.cof_scales = prefScales.filter(nm => M.SCALES && M.SCALES[nm]);
    if (sel >= 0 && chords[sel] && H.suggest) {
      ctx.cof_suggestions = H.suggest(chords[sel], s).slice(0, 5).map(sg => ({
        label: chordLetters(sg, s),
        deg: String(sg.deg || sg.root || 'I'),
      }));
      ctx.cof_walks = [['P', 'major and minor change places on the same root'], ['R', 'its relative, two notes in common'], ['L', 'one note moves a semitone']]
        .map(([move, why]) => ({ move, why, label: chordLetters(H.walk(chords[sel], s, move), s) }));
    }
  }

  if(ui.hub_open && ui.hub_tab==='genres' && M.band)ctx.genre_options=buildGenrePickerOptions(M.band.genres(),'');
  if (ui.guide && bandState.ready && M.band) {
    const allG = M.band.genres();
    ctx.genre_count = allG.length;
    ctx.guide_cands = (guideRuntime ? guideRuntime.cands : []).map(c => ({ label: c.label, sub: c.sub || '', badge: c.badge || '' }));
  }

  if (ui.pro && proRuntime) {
    if (bandState.ready && M.band) {
      const allG = M.band.genres();
      ctx.genre_count = allG.length;
    }
    const gs = proRuntime.genreSong || s;
    ctx.pro_prog_options = (proRuntime.progOptions || []).map(o => ({ name: o.name, chords: window.S88MotifBuilder.chordWords(o.chords, gs) }));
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
    const opsSt = getTrackOpsState(s, ui.tf.track);
    ctx.tf_state = {
      n_bars: st.nBars,
      lanes: st.lanes,
      cycle: st.cycle,
      locked: st.locked,
      fit_on: st.fitOn,
      ops: st.ops,
    };
    ctx.tf_deck = (SPL.meta && SPL.meta.deck) || {};
    ctx.tf_lanes = (SPL.meta && SPL.meta.lanes) || [];
    ctx.tf_active_layers = opsSt.active_layers.map(ly => ({ key: ly.key, op: ly.op, voice: ly.voice != null ? ly.voice : -1 }));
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

function syncNodeEvents(el, onMap) {
  el._s88On = onMap || null;
  if (!onMap) return;
  let bound = el._s88BoundEvents;
  if (!bound) { bound = new Set(); el._s88BoundEvents = bound; }
  for (const evName of Object.keys(onMap)) {
    if (bound.has(evName)) continue;
    bound.add(evName);
    const opts = evName === 'wheel' ? { passive: false } : undefined;
    el.addEventListener(evName, ev => {
      const act = el._s88On && el._s88On[evName];
      if (!act) return;
      if (act.stop) ev.stopPropagation();
      if (act.prevent || evName === 'wheel' || evName === 'contextmenu') ev.preventDefault();
      if (act.do && act.do !== 'noop') dispatchAction(act, ev, el);
    }, opts);
  }
}

const PATCH_KEY_ATTRS = ['id', 'data-track', 'data-sec', 'data-auto-svg', 'data-eq-svg', 'data-fx-vis', 'data-lfo-cvs', 'data-note-idx', 'data-pitch', 'data-art-icon'];
const BOOL_PROPS = { disabled: 'disabled', selected: 'selected', readonly: 'readOnly', checked: 'checked' };

function canPatchNode(oldV, newV) {
  if (!oldV || !newV || typeof oldV !== 'object' || typeof newV !== 'object') return false;
  if (oldV.t !== newV.t || oldV.t === 'frag') return false;
  if (!!oldV.svg !== !!newV.svg) return false;
  if ((oldV.icon || '') !== (newV.icon || '')) return false;
  if (!!oldV.infoSlider !== !!newV.infoSlider) return false;
  if (Boolean(oldV.picker) !== Boolean(newV.picker)) return false;
  if (Boolean(oldV.drag) !== Boolean(newV.drag)) return false;
  if ((oldV.kit || {}).name !== (newV.kit || {}).name) return false;
  const oa = oldV.a || null;
  const na = newV.a || null;
  for (let i = 0; i < PATCH_KEY_ATTRS.length; i++) {
    const k = PATCH_KEY_ATTRS[i];
    const ov = oa && oa[k] != null ? String(oa[k]) : '';
    const nv = na && na[k] != null ? String(na[k]) : '';
    if (ov !== nv) return false;
  }
  if (oldV.drag) {
    if (oldV.drag.kind === newV.drag.kind && (newV.drag.kind === 'infoslider' || newV.drag.kind === 'hwcontrol')) return true;
    try {
      if (JSON.stringify(oldV.drag) !== JSON.stringify(newV.drag)) return false;
    } catch (_) {
      return false;
    }
  }
  return true;
}

function flattenVNodes(list, out = []) {
  if (!Array.isArray(list)) return out;
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (!n) continue;
    if (n.t === 'frag') flattenVNodes(n.ch, out);
    else out.push(n);
  }
  return out;
}

function patchNode(domEl, oldV, newV, parentSvg = false) {
  if (!domEl || !canPatchNode(oldV, newV)) {
    const fresh = mountNode(newV, parentSvg);
    if (domEl && fresh && domEl.parentNode) domEl.replaceWith(fresh);
    return fresh;
  }
  const isSvg = !!(newV.svg || parentSvg);

  // Class diff
  const oldC = oldV.c || '';
  const newC = newV.c || '';
  if (oldC !== newC) {
    if (isSvg) {
      if (newC) domEl.setAttribute('class', newC);
      else domEl.removeAttribute('class');
    } else {
      domEl.className = newC;
    }
  }

  // Attributes diff
  const oldA = oldV.a || {};
  const newA = newV.a || {};
  for (const k of Object.keys(oldA)) {
    if (!(k in newA) || newA[k] === false || newA[k] == null) {
      if (!isSvg && BOOL_PROPS[k]) domEl[BOOL_PROPS[k]] = false;
      domEl.removeAttribute(k);
    }
  }
  for (const k of Object.keys(newA)) {
    const nv = newA[k];
    if (nv === false || nv == null) continue;
    const ov = oldA[k];
    if (ov === nv) continue;
    if (nv === true) {
      if (!isSvg && BOOL_PROPS[k]) domEl[BOOL_PROPS[k]] = true;
      else domEl.setAttribute(k, '');
    } else {
      domEl.setAttribute(k, String(nv));
    }
  }

  // Styles diff
  const oldS = oldV.s || {};
  const newS = newV.s || {};
  for (const k of Object.keys(oldS)) {
    if (!(k in newS)) {
      if (k.startsWith('--')) domEl.style.removeProperty(k);
      else domEl.style[k] = '';
    }
  }
  for (const k of Object.keys(newS)) {
    const nv = String(newS[k]);
    if (oldS[k] != null && String(oldS[k]) === nv) continue;
    if (k.startsWith('--')) domEl.style.setProperty(k, nv);
    else domEl.style[k] = nv;
  }

  // Text diff
  const hasNewCh = Array.isArray(newV.ch) && newV.ch.length > 0;
  const hasOldCh = Array.isArray(oldV.ch) && oldV.ch.length > 0;
  if (!hasNewCh && !hasOldCh && (oldV.txt != null || newV.txt != null)) {
    if (oldV.txt !== newV.txt) domEl.textContent = newV.txt != null ? String(newV.txt) : '';
  }

  // InfoSlider / Picker / Events live update
  if (newV.infoSlider) window.S88Studio.infoSlider = window.S88Studio.infoSliderFactory(newV.infoSlider, mountNode);
  if (newV.v != null && !isSvg) {
    const sv = String(newV.v);
    if ((domEl !== document.activeElement || oldV.v !== newV.v) && domEl.value !== sv) {
      domEl.value = sv;
    }
  }
  syncNodeEvents(domEl, newV.on);
  if (newV.picker) domEl._s88PickerSpec = newV.picker;
  if (newV.kit) { window.S88Kit.update(domEl, newV.kit); return domEl; }
  if (newV.drag && typeof domEl.updateInfoSpec === 'function') { // (a slider, a knob)
    domEl.updateInfoSpec(newV.drag);
  }

  // Children reconciliation (preserve JS-hydrated empty leaf containers)
  if (!hasOldCh && !hasNewCh && oldV.txt == null && newV.txt == null) {
    return domEl;
  }
  if (hasOldCh || hasNewCh) {
    const oldCh = flattenVNodes(oldV.ch);
    const newCh = flattenVNodes(newV.ch);
    if (!hasNewCh && newV.txt != null) { domEl.textContent = String(newV.txt); return domEl; } // (its children gave way to text)
    if (!hasOldCh && oldV.txt != null) domEl.textContent = ''; // (its text goes before its first children come: they are matched by place)
    const common = Math.min(oldCh.length, newCh.length);
    for (let i = 0; i < common; i++) {
      const childDom = domEl.childNodes[i];
      if (childDom) patchNode(childDom, oldCh[i], newCh[i], isSvg);
      else {
        const fresh = mountNode(newCh[i], isSvg);
        if (fresh) domEl.appendChild(fresh);
      }
    }
    for (let i = common; i < newCh.length; i++) {
      const fresh = mountNode(newCh[i], isSvg);
      if (fresh) domEl.appendChild(fresh);
    }
    while (domEl.childNodes.length > newCh.length && domEl.lastChild) {
      domEl.removeChild(domEl.lastChild);
    }
  }
  return domEl;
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

  if (node.on) syncNodeEvents(el, node.on);
  if (node.drag) attachDrag(el, node.drag);
  if (node.picker) attachPicker(el, node.picker);
  if (node.kit) window.S88Kit.mount(el, node.kit); // (a shared component: ui/kit)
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

let lastNoteTap = { track: -1, pat: -1, idx: -1, time: 0, x: 0, y: 0 };
let lastNoteDelAt = 0;

function deleteEditorNoteIdx(trackIdx, patIdx, idx) {
  const sCur = song();
  if (!sCur || !ui.editor || patIdx < 0) return false;
  const ops = E.removeNotes(sCur, trackIdx, patIdx, [idx]);
  if (!ops.length) return false;
  Doc.dispatch(ops, { label: 'REMOVE NOTE' });
  if (M.flush) M.flush();
  ui.editor.sel = (ui.editor.sel || []).filter(i => i !== idx).map(i => (i > idx ? i - 1 : i));
  lastNoteDelAt = performance.now();
  lastNoteTap.time = 0;
  scheduleRender();
  return true;
}

function attachDrag(el, spec) {
  if (el && el.setAttribute) el.setAttribute('data-drag-lock', '1');
  if (spec.kind === 'infoslider') {
    return window.S88Studio.attachInfoSlider(el,spec,{formatInfoSliderVal,dispatchAction,scheduleRender,preview:previewRow});
  }
  if (spec.kind === 'hwcontrol') { // (p_knob, p_fader)
    return window.S88HwControls.attachControl(el, spec, { format: formatInfoSliderVal, update: (v, quiet) => {
      if (spec.act) dispatchAction({ ...spec.act, quiet }, null, { value: String(v), nextElementSibling: null, closest: sel => el.closest(sel) });
      if (quiet) previewRow(el); else scheduleRender();
    } });
  }
  const bindPointerDrag = (downEv, onMove, onUp) => {
    const pid = downEv.pointerId;
    const unlock = window.S88DragLock
      ? window.S88DragLock.acquire({ el, pointerId: pid, pointerType: downEv.pointerType, tag: spec.kind })
      : null;
    try { if (pid != null && el.setPointerCapture) el.setPointerCapture(pid); } catch (_) {}
    let finished = false;
    const handleMove = mv => {
      if (pid != null && mv.pointerId != null && mv.pointerId !== pid) return;
      onMove(mv);
    };
    const handleEnd = endEv => {
      if (pid != null && endEv && endEv.pointerId != null && endEv.pointerId !== pid) return;
      if (finished) return;
      finished = true;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
      try { if (pid != null && el.releasePointerCapture) el.releasePointerCapture(pid); } catch (_) {}
      if (unlock) unlock();
      if (onUp) onUp(endEv);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
  };
  el.addEventListener('pointerdown', e => {
    if (e.button != null && e.button !== 0 && e.pointerType !== 'touch') return;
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
        if (moved) {
          lanes[lIdx].points = cleanAutoPoints(lanes[lIdx].points);
          Doc.dispatch([O.set(['automation'], clone(lanes))], { label: 'AUTOMATION CURVE', merge: dragId });
          scheduleRender();
        }
      };
      bindPointerDrag(e, onMove, onUp);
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
      bindPointerDrag(e, onMove, onUp);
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
        const nextBars = clamp(startBars + Math.round((mv.clientX - x0) / activeBarW()), 1, BARS_MAX);
        resizeScene(spec.sec, nextBars, dragId);
      };
      const onUp = () => {
        ui.scene_drag = null;
        scheduleRender();
      };
      bindPointerDrag(e, onMove, onUp);
      return;
    }

    if (spec.kind === 'drum_vel') {
      if ((e.button != null && e.button !== 0 && e.pointerType !== 'touch') || spec.pat < 0) return;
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
        if (M.flush) M.flush();
        scheduleRender();
      };
      bindPointerDrag(e, onMove, onUp);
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
        window.S88Editors.showValue(idx, mode, val);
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
        // notes that start together each have a value of their own: what is selected of them moves, and they keep their differences
        const chosen = targetIdxs.filter(i => ui.editor && (ui.editor.sel || []).includes(i));
        if (chosen.length && targetIdxs.length > 1) targetIdxs.splice(0, targetIdxs.length, ...chosen);
        const dflt = mode === 'v' || mode === 'p' ? 100 : (mode === 'r' ? 1 : 0), first = i => Number(pat0.notes[i][mode] ?? dflt);
        const together = targetIdxs.length > 1 && 'vpor'.includes(mode) ? Math.max(...targetIdxs.map(first)) : null;
        let lastVal = null;
        for (const ni of targetIdxs) {
          const curNote = workingNotes[ni];
          const prev = curNote[mode] != null ? Number(curNote[mode]) : (mode === 'v' ? 100 : (mode === 'p' ? 100 : (mode === 'r' ? 1 : (mode === 'rv' ? 64 : 0))));
          const aim = computeVal(ev.clientY, isInitialClick, prev), nextVal = together == null ? aim : window.S88Editors.fit(mode, first(ni) + aim - together);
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
        if (changed) {
          Doc.dispatch([O.set(['tracks', spec.track, 'patterns', spec.pat, 'notes'], clone(workingNotes))], {
            label: 'NOTE ' + mode.toUpperCase(),
            merge: dragId,
          });
          if (M.flush) M.flush();
          scheduleRender();
        }
      };
      bindPointerDrag(e, onMove, onUp);
      return;
    }

    if (spec.kind === 'sub_move' || spec.kind === 'sub_resize') {
      if ((e.button != null && e.button !== 0 && e.pointerType !== 'touch') || spec.pat < 0) return;
      e.preventDefault();
      e.stopPropagation();
      const ed = ui.editor;
      if (!ed) return;
      const grid = el.closest('.ne-grid');
      if (!grid) return;
      const keyW = spec.key_w || 68;
      const headH = grid.querySelector('.ne-step-head')?.getBoundingClientRect().height || 24;
      const stepW = spec.step_w || 34;
      const rowH = grid.querySelector('.ne-row')?.getBoundingClientRect().height || spec.row_h || 20;
      const isDrums = !!spec.is_drums;
      const loP = isDrums ? 0 : (spec.lo_p != null ? Number(spec.lo_p) : 36);
      const hiP = isDrums ? 7 : (spec.hi_p != null ? Number(spec.hi_p) : 84);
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
          want.lo = clamp(want.lo + dP, loP, hiP - span);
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
              want.hi = clamp(u0.hi - dR, u0.lo, hiP);
            }
          } else if (edge === 'b') {
            if (isDrums) {
              want.hi = clamp(u0.hi + dR, u0.lo, 7);
            } else {
              want.lo = clamp(u0.lo - dR, loP, u0.hi);
            }
          }
        }
        const reached = (E.subReach && E.subReach(pat0, subIdx, want, topLim, isMove)) || want;
        targetRect = reached;
        if (rubber) {
          const rTop = isDrums ? clamp(reached.lo, 0, 7) : clamp(hiP - reached.hi, 0, hiP - loP);
          const rBot = isDrums ? clamp(reached.hi, 0, 7) : clamp(hiP - reached.lo, 0, hiP - loP);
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
      bindPointerDrag(e, onMove, onUp);
      return;
    }

    if (spec.kind === 'note_resize') {
      const nowR = performance.now();
      const isDblR = !e.shiftKey && ((e.detail >= 2) || (nowR - lastNoteTap.time < 420 && lastNoteTap.track === spec.track && lastNoteTap.pat === spec.pat && lastNoteTap.idx === spec.note_idx && Math.hypot(e.clientX - lastNoteTap.x, e.clientY - lastNoteTap.y) < 12));
      if (isDblR) {
        e.preventDefault();
        e.stopPropagation();
        deleteEditorNoteIdx(spec.track, spec.pat, spec.note_idx);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const x0 = e.clientX;
      const y0 = e.clientY;
      const stepW = spec.step_w || 34;
      const edge = spec.edge || 'r';
      const s0 = spec.step0 != null ? spec.step0 : 0;
      const o0 = Number(spec.off0 || 0);
      const startPos0 = Math.max(0, s0 + o0 / 100);
      const len0 = spec.len0 || 1;
      const steps = spec.steps || 16;
      const snap = spec.snap !== false;
      let resized = false;
      const onMove = mv => {
        if (snap) {
          const ds = Math.round((mv.clientX - x0) / stepW);
          if (ds !== 0) resized = true;
          if (edge === 'l') {
            const ns = clamp(s0 + ds, 0, s0 + len0 - 1);
            const nl = (s0 + len0) - ns;
            const ps = song().tracks[spec.track].patterns[spec.pat];
            if (ps && ps.notes[spec.note_idx]) {
              dispatchQuiet(E.setNote(song(), spec.track, spec.pat, spec.note_idx, { s: ns, o: 0, l: nl }), { label: 'RESIZE NOTE', merge: 'nr:' + spec.note_idx });
            }
          } else {
            resizeNote(spec.track, spec.pat, spec.note_idx, clamp(len0 + ds, 1, Math.max(1, steps - s0)), true);
          }
        } else {
          const dPos = (mv.clientX - x0) / stepW;
          if (Math.abs(dPos) >= 0.03) resized = true;
          if (edge === 'l') {
            const endPos = startPos0 + len0;
            const nextPos = clamp(startPos0 + dPos, 0, Math.max(0, endPos - 0.1));
            const nl = clamp(Math.round((endPos - nextPos) * 20) / 20, 0.1, steps);
            const { s: ns, o: no } = posToStepOffset(nextPos, steps);
            const ps = song().tracks[spec.track].patterns[spec.pat];
            if (ps && ps.notes[spec.note_idx]) {
              dispatchQuiet(E.setNote(song(), spec.track, spec.pat, spec.note_idx, { s: ns, o: no, l: nl }), { label: 'RESIZE NOTE', merge: 'nr:' + spec.note_idx });
            }
          } else {
            resizeNote(spec.track, spec.pat, spec.note_idx, len0 + dPos, false);
          }
        }
      };
      const onUp = () => {
        if (resized) {
          if (M.flush) M.flush();
          lastNoteTap.time = 0;
          scheduleRender();
        } else {
          lastNoteTap = { track: spec.track, pat: spec.pat, idx: spec.note_idx, time: performance.now(), x: x0, y: y0 };
        }
      };
      bindPointerDrag(e, onMove, onUp);
      return;
    }

    if (spec.kind === 'note_move') {
      if ((e.button != null && e.button !== 0 && e.pointerType !== 'touch') || spec.pat < 0) return;
      if (e.target && e.target.closest && e.target.closest('.ne-note-resize')) return;
      const ed = ui.editor;
      if (!ed) return;
      if (ed.tool === 'erase' || ed.tool === 'slice') return;
      if (spec.setting || e.metaKey || e.ctrlKey) { window.S88Editors.dragValue(e, spec, bindPointerDrag); return; } // (the note's own velocity, or what the lane shows)
      const idx = spec.note_idx;
      if (!e.shiftKey) {
        const nowT = performance.now();
        const isDbl = (e.detail >= 2) || (nowT - lastNoteTap.time < 420 && lastNoteTap.track === spec.track && lastNoteTap.pat === spec.pat && lastNoteTap.idx === idx && Math.hypot(e.clientX - lastNoteTap.x, e.clientY - lastNoteTap.y) < 12);
        if (isDbl) {
          e.preventDefault();
          e.stopPropagation();
          deleteEditorNoteIdx(spec.track, spec.pat, idx);
          return;
        }
      }
      e.preventDefault();
      e.stopPropagation();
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
      const startNotes = movingIdxs.map(i => ({ idx: i, s: pat0.notes[i].s | 0, o: Number(pat0.notes[i].o || 0), n: pat0.notes[i].n | 0 }));
      const stepW = spec.step_w || 34;
      const rowH = el.closest('.ne-row')?.getBoundingClientRect().height || spec.row_h || 22;
      const minPitch = spec.is_drums ? 0 : (spec.lo_p != null ? Number(spec.lo_p) : 24);
      const maxPitch = spec.is_drums ? 7 : (spec.hi_p != null ? Number(spec.hi_p) : 96);
      const steps = spec.steps || 16;
      const snap = spec.snap !== false;
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;
      let curDS = 0;
      let curDPos = 0;
      let curDP = 0;
      let lastAudPitch = spec.pitch0;

      const noteEls = movingIdxs.map(i => document.querySelector('.ne-note[data-note-idx="' + i + '"]')).filter(Boolean);

      const onMove = mv => {
        const dx = mv.clientX - startX;
        const dy = mv.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 4) return;
        moved = true;
        let dRow = Math.round(dy / rowH);
        let dPitch = spec.is_drums ? dRow : -dRow;
        let shiftPx = 0;
        if (snap) {
          let dStep = Math.round(dx / stepW);
          for (const sn of startNotes) {
            dStep = clamp(dStep, -sn.s, Math.max(0, steps - 1 - sn.s));
            dPitch = clamp(dPitch, minPitch - sn.n, maxPitch - sn.n);
          }
          curDS = dStep;
          curDPos = dStep;
          shiftPx = dStep * stepW;
        } else {
          let dPos = dx / stepW;
          for (const sn of startNotes) {
            const p0 = Math.max(0, sn.s + sn.o / 100);
            dPos = clamp(dPos, -p0, Math.max(0, steps - 0.02 - p0));
            dPitch = clamp(dPitch, minPitch - sn.n, maxPitch - sn.n);
          }
          curDPos = dPos;
          curDS = Math.round(dPos);
          shiftPx = dPos * stepW;
        }
        curDP = dPitch;
        const drawDR = spec.is_drums ? dPitch : -dPitch;
        noteEls.forEach(ne => {
          ne.classList.add('dragging');
          ne.style.transform = 'translate(' + shiftPx + 'px,' + (drawDR * rowH) + 'px)';
        });
        const newAud = spec.pitch0 + dPitch;
        if (newAud !== lastAudPitch) {
          lastAudPitch = newAud;
          previewNote(spec.track, newAud, 160);
        }
      };

      const onUp = () => {
        noteEls.forEach(ne => {
          ne.classList.remove('dragging');
          ne.style.transform = '';
        });
        const hasHoriz = snap ? (curDS !== 0) : (Math.abs(curDPos) >= 0.02);
        if (moved && (hasHoriz || curDP !== 0)) {
          if (e.altKey) {
            const sCur = song();
            const patCur = sCur.tracks[spec.track].patterns[spec.pat];
            const baseLen = patCur.notes.length;
            const copies = movingIdxs.map(i => {
              const c = clone(patCur.notes[i]);
              if (snap) {
                c.s = clamp((c.s | 0) + curDS, 0, Math.max(0, steps - 1));
                c.o = 0;
              } else {
                const movedPos = Math.max(0, (c.s | 0) + Number(c.o || 0) / 100) + curDPos;
                const res = posToStepOffset(movedPos, steps);
                c.s = res.s;
                c.o = res.o;
              }
              c.n = clamp((c.n | 0) + curDP, minPitch, maxPitch);
              return c;
            });
            const ops = E.addNotes(sCur, spec.track, spec.pat, copies);
            if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE NOTES' })) {
              ed.sel = copies.map((_, k) => baseLen + k);
            }
          } else {
            const ops = E.setNotes(song(), spec.track, spec.pat, movingIdxs, nt => {
              const nextN = clamp((nt.n | 0) + curDP, minPitch, maxPitch);
              if (snap) {
                return {
                  s: clamp((nt.s | 0) + curDS, 0, Math.max(0, steps - 1)),
                  o: 0,
                  n: nextN,
                };
              }
              const movedPos = Math.max(0, (nt.s | 0) + Number(nt.o || 0) / 100) + curDPos;
              const res = posToStepOffset(movedPos, steps);
              return { s: res.s, o: res.o, n: nextN };
            });
            if (ops.length) {
              Doc.dispatch(ops, { label: 'MOVE NOTES' });
              if (M.flush) M.flush();
            }
            ed.sel = movingIdxs.slice();
          }
          lastNoteTap.time = 0;
          scheduleRender();
        } else {
          lastNoteTap = { track: spec.track, pat: spec.pat, idx, time: performance.now(), x: startX, y: startY };
          const selSet = new Set(ed.sel || []);
          document.querySelectorAll('.ne-note').forEach(n => {
            n.classList.toggle('sel', selSet.has(Number(n.getAttribute('data-note-idx'))));
          });
        }
      };
      bindPointerDrag(e, onMove, onUp);
      return;
    }

    if (spec.kind === 'ne_grid') {
      if (e.button != null && e.button !== 0 && e.pointerType !== 'touch') return;
      const ed = ui.editor;
      if (!ed) return;
      const tool = (spec.tool || ed.tool || 'draw').replace('value', 'select'); // (beside the notes, a box round some)
      if (e.target && e.target.closest && e.target.closest('.ne-key, .ne-step-head, .ne-sub-tag, .ne-sub-edge')) return;
      if (tool !== 'erase' && tool !== 'slice' && e.target && e.target.closest && e.target.closest('.ne-note')) return;
      e.preventDefault();
      const keyW = spec.key_w || neKeyW(spec.is_drums);
      const headH = el.querySelector('.ne-step-head')?.getBoundingClientRect().height || 24;
      const stepW = spec.step_w || 34;
      const rowH = el.querySelector('.ne-row')?.getBoundingClientRect().height || spec.row_h || 20;
      const pitchList = Array.isArray(spec.pitches) && spec.pitches.length ? spec.pitches : null;
      const hiP = spec.hi_p != null ? Number(spec.hi_p) : 84;
      const loP = spec.lo_p != null ? Number(spec.lo_p) : 36;
      const numRows = pitchList ? pitchList.length : (spec.is_drums ? 8 : (hiP - loP + 1));
      const steps = spec.steps || 16;
      const rect = el.getBoundingClientRect();

      const coordsAt = (cx, cy) => {
        const sIdx = clamp(Math.floor((cx - rect.left - keyW) / stepW), 0, Math.max(0, steps - 1));
        const rIdx = clamp(Math.floor((cy - rect.top - headH) / rowH), 0, numRows - 1);
        const pitch = pitchList ? Number(pitchList[rIdx]) : (spec.is_drums ? rIdx : (hiP - rIdx));
        return { sIdx, rIdx, pitch };
      };
      const startPt = coordsAt(e.clientX, e.clientY);
      if (e.clientX - rect.left < keyW || e.clientY - rect.top < headH) return;

      const ensurePatForEdit = ensureEditorPattern;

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
          if (M.flush) M.flush();
          scheduleRender();
        };
        bindPointerDrag(e, onMove, onUp);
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
        const defDur = Math.min(spec.def_dur || 4, Math.max(1, steps - startPt.sIdx));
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
        const snap = spec.snap !== false;
        const rawPos = clamp((e.clientX - rect.left - keyW) / stepW, 0, Math.max(0, steps - 0.02));
        const freeStart = posToStepOffset(rawPos, steps);
        const startStep = snap ? startPt.sIdx : freeStart.s;
        const startOff = snap ? 0 : freeStart.o;
        const startPos = snap ? startPt.sIdx : rawPos;
        const defDur = Math.min(spec.is_drums ? 1 : (spec.def_dur || 2), Math.max(snap ? 1 : 0.25, steps - startPos));
        const sNow = song();
        const patNow = sNow.tracks[ed.track].patterns[pIdx];
        const newNote = snap
          ? { s: startStep, n: startPt.pitch, l: defDur, v: 100 }
          : { s: startStep, o: startOff, n: startPt.pitch, l: defDur, v: 100 };
        const existingHit = patNow.notes.findIndex(n => {
          const np0 = Math.max(0, (n.s || 0) + Number(n.o || 0) / 100);
          return n.n === startPt.pitch && startPos >= np0 && startPos < np0 + (n.l || 1);
        });
        if (existingHit >= 0 && !spec.is_drums) {
          ed.sel = [existingHit];
          scheduleRender();
          return;
        }
        const newNoteIdx = patNow.notes.length;
        const painted = new Set([startStep + ':' + startPt.pitch]);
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
          } else if (snap) {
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
          } else {
            const dragPos = clamp((mv.clientX - rect.left - keyW) / stepW, startPos, steps);
            const nextDur = clamp(Math.round(((dragPos - startPos) || 0.25) * 20) / 20, 0.15, Math.max(0.15, steps - startPos));
            if (Math.abs(nextDur - curDur) >= 0.04) {
              curDur = nextDur;
              if (rubber) {
                rubber.className = 'ne-rubber on draw';
                rubber.style.left = (keyW + startPos * stepW + 1) + 'px';
                rubber.style.top = (headH + startPt.rIdx * rowH + 2) + 'px';
                rubber.style.width = Math.max(6, curDur * stepW - 2) + 'px';
                rubber.style.height = (rowH - 4) + 'px';
              }
            }
          }
        };
        const onUp = () => {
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
        bindPointerDrag(e, onMove, onUp);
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
          const pA = pitchList ? Number(pitchList[rMin]) : (spec.is_drums ? rMin : (hiP - rMin));
          const pB = pitchList ? Number(pitchList[rMax]) : (spec.is_drums ? rMax : (hiP - rMax));
          const lo = Math.min(pA, pB);
          const hi = Math.max(pA, pB);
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
              ed.tool = 'draw';
            }
          }
          scheduleRender();
        };
        bindPointerDrag(e, onMove, onUp);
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
        try {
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
        } catch (_) {}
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
        saveUiStateSync();
        scheduleRender();
      };
      bindPointerDrag(e, onMove, onUp);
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
        if (Array.isArray(rendered.labels) && rendered.labels.length) {
          const wrap = document.createElement('div');
          wrap.className = 'op-cell-labels';
          for (const lb of rendered.labels) {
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
        refreshTfView(true);
      };
      bindPointerDrag(e, onMove, onUp);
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
      bindPointerDrag(e, onMove, null);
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
      bindPointerDrag(e, onMove, onUp);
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
      bindPointerDrag(e, onMove, onUp);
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
  if (window.S88SplHome && window.S88SplHome.watch) window.S88SplHome.watch(act); // (the walk: tests/browser/studio-walk.mjs)
  const composing = ui.guide || ui.pro; // (something was chosen there: closing keeps it)
  if (composing && /^(guide|pro)_(pick|random|new_seed|seed|more|select|jump|next|set|toggle_(note|role)|starter|clear|open)/.test(act.do || '')) composing.touched = true;
  const s = song();
  switch (act.do) {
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
    case 'raw_kbd_size': {
      ui.kbd_size = Number(act.size) === 88 ? 88 : 61;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'raw_open_drawer': {
      closeRawDeepMenu();
      const d = act.drawer || '';
      if (d !== 'browser' && d !== 'studio' && d !== 'learn' && d !== 'repl') {
        if (window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
        if (window.S88StudioLabs && window.S88StudioLabs.stopAll) window.S88StudioLabs.stopAll();
        stopLearnAudio();
      }
      if (act.track != null) ui.active_track = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      if (d === 'score') {
        ui.raw_drawer = 'score';
        ui.tab = 'score';
      } else if (d === 'repl') {
        ui.raw_drawer = 'browser';
        ui.wb_tab = 'browser';
        ui.wb_console_open = true;
        ensureUnifiedLibIndex();
      } else if (d === 'studio') {
        ui.raw_drawer = 'browser';
        ui.wb_tab = 'modules';
        if (window.S88SysModules) window.S88SysModules.setCategory('studios');
        ensureUnifiedLibIndex();
      } else if (d === 'learn') {
        ui.raw_drawer = 'browser';
        ui.wb_tab = 'modules';
        if (window.S88SysModules) window.S88SysModules.setCategory('learn');
        ensureUnifiedLibIndex();
        ensureLearnDataLoaded();
      } else if (d === 'browser') {
        ui.raw_drawer = 'browser';
        if (!ui.wb_tab || ui.wb_tab === 'repl') ui.wb_tab = 'modules';
        ensureUnifiedLibIndex();
        if (ui.wb_tab === 'browser' && !ui.wb_sel_id) {
          const first = getWbItems(ui.wb_cat || 'studios')[0];
          if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
        }
      } else {
        ui.raw_drawer = '';
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'sys_open_console': {
      ui.raw_drawer = 'browser';
      ui.wb_tab = 'browser';
      ui.wb_console_open = true;
      ensureUnifiedLibIndex();
      pendingFocusId = 'wb-repl-inp';
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'wb_toggle_console': {
      ui.wb_console_open = ui.wb_console_open === false ? true : false;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'wb_run_current': {
      dispatchAction({ do: 'wb_run_item', id: ui.wb_sel_id, cat: ui.wb_cat, name: ui.wb_sel_name }, null, null);
      return;
    }
    case 'wb_run_item': {
      const cat = String(act.cat || ui.wb_cat || 'studios');
      const id = String(act.id || ui.wb_sel_id || '');
      const name = String(act.name || ui.wb_sel_name || id);
      const it = getWbItems(cat).find(x => x.id === id) || { id, name, path: act.path || '', kind: cat };
      if (cat === 'studios' || cat === 'racks') {
        ui.raw_drawer = 'browser';
        ui.wb_tab = 'modules';
        if (window.S88SysModules) {
          window.S88SysModules.openWorkspace({
            type: 'workspace_room',
            id: id.toLowerCase(),
            title: String(name).toUpperCase(),
            badge: cat === 'racks' ? 'RACK' : 'STUDIO',
            path: it.path || ('spl/' + cat + '/' + id + '.spl'),
            splCat: cat,
            source: ui.wb_sel_id === id && wbRuntime.dirty ? wbWholeSource() : '', // (edited: what the editor shows is what runs)
          });
        }
        saveUiStateSync();
        scheduleRender();
        return;
      }
      if (isSongCat(cat)) {
        openSongSpl(id, name, true);
        return;
      }
      if (cat === 'genres') {
        ui.raw_drawer = '';
        saveUiStateSync();
        await ensureBandReady();
        const flat = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, '');
        const g = M.band && M.band.genres().find(x => flat(x.name) === flat(id));
        openGuide(g ? g.name : name);
        return;
      }
      if (cat === 'effects') { // (built from what the editor shows, and put on the track)
        const src = ui.wb_sel_id === id && wbRuntime.code ? wbWholeSource() : await fetch(it.path).then(r => r.text());
        const r = await makeStudioHost().installScript(src, name, false);
        if (r && !r.ok) { wbRuntime.err = r.error; showS88Toast(name + ': ' + r.error); }
        scheduleRender();
        return;
      }
      if (cat === 'mangles' || cat === 'clip-mangles' || cat === 'panels' || cat === 'lessons') {
        showS88Toast({ mangles: 'A mangle works on a pattern, in the machine', 'clip-mangles': 'The video page of the machine uses it on a clip', panels: 'It is the panel of a command: change a control and the command changes', lessons: 'Type lesson ' + id + ' at the console of the machine' }[cat]);
        return;
      }
      if (cat === 'micro') {
        dispatchAction({ do: 'hub_install_micro', id, file: it.file || (id + '.json'), name }, null, null);
        ui.raw_drawer = '';
        saveUiStateSync();
        scheduleRender();
        return;
      }
      if (cat === 'tutorials' || cat === 'courses' || cat === 'manual') {
        ui.raw_drawer = 'browser';
        ui.wb_tab = 'modules';
        if (window.S88SysModules) {
          window.S88SysModules.openWorkspace({
            type: cat === 'manual' ? 'workspace_manual' : (cat === 'courses' ? 'workspace_course' : 'workspace_tutorial'),
            id,
            title: String(name).toUpperCase(),
            badge: cat === 'manual' ? 'MANUAL' : (cat === 'courses' ? 'COURSE' : 'TUTORIAL'),
            path: it.path || '',
            splCat: cat,
          });
        }
        saveUiStateSync();
        scheduleRender();
        return;
      }
      if (cat === 'pictures') {
        ui.wb_tab = 'modules';
        if (window.S88SysModules) window.S88SysModules.openWorkspace({ type: 'workspace_picture', id, title: name });
        saveUiStateSync();
        scheduleRender();
        return;
      }
      if (cat === 'ui' || cat === 'music' || cat === 'spllib') {
        dispatchAction({ do: 'wb_accept' }, null, null);
        return;
      }
      if (cat === 'commands') {
        ui.wb_console_open = true;
        const m = wbGetActiveMethod();
        if (m && m.example) {
          ui.wb_repl_inp = m.example;
          pendingFocusId = 'wb-repl-inp';
        }
        scheduleRender();
        return;
      }
      return;
    }
    case 'studio_set_app': {
      if (window.S88StudioLabs && window.S88StudioLabs.stopAll) window.S88StudioLabs.stopAll();
      ui.studio_app = String(act.app || 'gallery');
      if (ui.studio_app === 'visuals' || ui.studio_app === 'gallery') ensureUnifiedLibIndex();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'studio_open_room': {
      if (window.S88StudioLabs && window.S88StudioLabs.stopAll) window.S88StudioLabs.stopAll();
      const rid = String(act.id || '').toLowerCase();
      const rpath = String(act.path || ('spl/studios/' + rid + '.spl'));
      const rtitle = String(act.title || rid.toUpperCase() || 'STUDIO');
      ui.hub_open = false;
      ui.raw_drawer = 'studio';
      ui.studio_app = 'room';
      ui.studio_room_id = rid;
      ui.studio_room_path = rpath;
      ui.studio_room_title = rtitle;
      ensureUnifiedLibIndex();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'gq_select': {
      ui.gq_active = String(act.id || 'energy');
      scheduleRender();
      return;
    }
    case 'gq_toggle_live': {
      ui.gq_live = !ui.gq_live;
      scheduleRender();
      return;
    }
    case 'gq_preset': {
      const GQ = window.S88GenreQual;
      if (!GQ) return;
      const order = GQ.ARC_ORDER || ['wave', 'build', 'drop', 'climax', 'flat'];
      const curIdx = order.indexOf(ui.gq_arc || 'wave');
      const nextArc = order[(curIdx + 1) % order.length];
      ui.gq_arc = nextArc;
      const bars = Math.max(1, totalSongBars(s));
      gqRuntime.curves = GQ.makePresetCurves(nextArc, bars);
      if (ui.gq_live) applyGenreQualTransform();
      else scheduleRender();
      return;
    }
    case 'gq_apply': {
      applyGenreQualTransform();
      return;
    }
    case 'gq_reset': {
      const GQ = window.S88GenreQual;
      const bars = Math.max(1, totalSongBars(s));
      if (gqRuntime.baseline) {
        Doc.dispatch([
          O.set(['tracks'], clone(gqRuntime.baseline.tracks)),
          O.set(['scenes'], clone(gqRuntime.baseline.scenes)),
          O.set(['swing'], gqRuntime.baseline.swing != null ? gqRuntime.baseline.swing : 50),
        ], { label: 'RESET GENRE TRANSFORM' });
        gqRuntime.baseline = null;
      }
      ui.gq_arc = 'flat';
      if (GQ) gqRuntime.curves = GQ.makePresetCurves('flat', bars);
      gqRuntime.summary = '';
      scheduleRender();
      return;
    }
    case 'mob_expand_head': {
      const wrap = document.querySelector('.arrange-wrap');
      if (wrap) wrap.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }
    case 'cof_set_view': {
      ui.cof_view = (act.view === 'seq' || act.view === 'tonnetz' || act.view === 'both' || act.view === 'voices') ? act.view : 'seq';
      scheduleRender();
      return;
    }
    case 'learn_set_tab': {
      stopLearnAudio();
      ui.learn_tab = act.tab || 'fux';
      ensureLearnDataLoaded();
      scheduleRender();
      return;
    }
    case 'learn_open_studio': {
      stopLearnAudio();
      ui.learn_studio_id = act.id === 'form' ? 'form' : 'chords';
      scheduleRender();
      return;
    }
    case 'learn_open_ear_guided': {
      stopLearnAudio();
      ui.learn_tab = 'ear';
      ui.learn_ear_mode = 'guided';
      newEarQuestion(false);
      return;
    }
    case 'learn_open_course': {
      stopLearnAudio();
      ui.learn_course_id = String(act.id || 'counterpoint');
      ui.learn_phase_idx = 0;
      loadLearnCourse(ui.learn_course_id);
      return;
    }
    case 'learn_select_phase': {
      stopLearnAudio();
      const maxI = Math.max(0, (learnRuntime.phases || []).length - 1);
      ui.learn_phase_idx = clamp(Number(act.idx) || 0, 0, maxI);
      scheduleRender();
      return;
    }
    case 'learn_open_tut': {
      stopLearnAudio();
      ui.learn_tut_id = String(act.id || 'acid');
      ui.learn_tut_step = 0;
      loadLearnTutorial(ui.learn_tut_id);
      return;
    }
    case 'learn_tut_step': {
      const maxI = Math.max(0, (learnRuntime.tutSteps || []).length - 1);
      ui.learn_tut_step = clamp(Number(act.idx) || 0, 0, maxI);
      scheduleRender();
      return;
    }
    case 'learn_apply_tut_step': {
      applyLearnTutorialStep(Number(act.idx ?? ui.learn_tut_step ?? 0));
      return;
    }
    case 'learn_open_manual': {
      ui.learn_manual_id = String(act.id || 'icons');
      if (openManualDoc(ui.learn_manual_id)) return;
      loadLearnManual(ui.learn_manual_id);
      return;
    }
    case 'learn_ear_mode': {
      stopLearnAudio();
      ui.learn_ear_mode = (act.mode === 'triads' || act.mode === 'intervals') ? act.mode : 'guided';
      newEarQuestion(false);
      return;
    }
    case 'learn_ear_stage': {
      stopLearnAudio();
      const stages = (window.S88Learn && window.S88Learn.EAR_STAGES) || [];
      learnRuntime.ear.stageIdx = clamp(Number(act.idx) || 0, 0, Math.max(0, stages.length - 1));
      learnRuntime.ear.streak = 0;
      newEarQuestion(false);
      return;
    }
    case 'learn_ear_new': {
      newEarQuestion(true);
      return;
    }
    case 'learn_ear_play': {
      playEarQuestion();
      return;
    }
    case 'learn_ear_show': {
      showEarStageChoices();
      return;
    }
    case 'learn_ear_guess': {
      guessEarQuestion(String(act.value || ''));
      return;
    }
    case 'raw_close_drawer': {
      stopLearnAudio();
      if (window.S88StudioLabs && window.S88StudioLabs.stopAll) window.S88StudioLabs.stopAll();
      if (window.S88Eurorack && window.S88Eurorack.stopAll) window.S88Eurorack.stopAll();
      closeRawDeepMenu();
      ui.raw_drawer = '';
      ui.wb_open = false;
      saveUiStateSync();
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
      const rawV = act.view === 'mix' ? 'sound' : act.view;
      const nextView = (rawV === 'lanes' || rawV === 'ops' || rawV === 'sound') ? rawV : 'arrange';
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
        if (nextView === 'sound') {
          for (let i = 0; i < (s.tracks || []).length; i++) {
            if (s.tracks[i] && s.tracks[i].mode === 3) ensureDrumsBusForTrack(i);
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
      const plen = Math.max(1, pat.len || 16);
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
      const rawV = act.view === 'mix' ? 'sound' : act.view;
      const nextView = (rawV === 'lanes' || rawV === 'ops' || rawV === 'sound') ? rawV : 'arrange';
      ui.active_track = ti;
      if (nextView === (['lanes', 'ops', 'sound'].includes(ui.tab) ? ui.tab : ui.tab === 'mix' ? 'sound' : 'arrange')) delete ui.row_views[String(ti)]; // (the page's own)
      else ui.row_views[String(ti)] = nextView;
      ui.cell_pop = null;
      if (nextView === 'sound' && s.tracks[ti]) {
        loadPresetsFor(s.tracks[ti].mode === 3);
        if (s.tracks[ti].mode === 3) ensureDrumsBusForTrack(ti);
      }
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
    case 'iops_add_lane_sel': {
      const val = String(act.op || (el && el.value) || '');
      if (!val) return;
      const tr = s.tracks[act.track];
      const isDrums = !!(tr && tr.mode === 3);
      const opsSt = getTrackOpsState(s, act.track);
      const key = uniqueLayerKey(opsSt.active_layers, val);
      opsSt.active_layers.push({ key, op: val, voice: isDrums ? (opsSt.comb_voice != null ? opsSt.comb_voice : -1) : -1 });
      if (ui.tf && ui.tf.track === act.track) {
        const tfSt = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
        const ld = (SPL.meta.lanes || []).find(l => l.op === val);
        if (ld && !tfSt.lanes[key]) tfSt.lanes[key] = Array(tfSt.nBars).fill(ld.ident);
        saveUiStateSync();
        await refreshTfView(true);
        return;
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'iops_change_lane': {
      const val = String(act.op || (el && el.value) || '');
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
        if (ui.tf && ui.tf.track === act.track) { await refreshTfView(true); return; }
        scheduleRender();
      }
      return;
    }
    case 'iops_set_grid': {
      const newDiv = clampGridDiv(act.div != null ? act.div : (el && el.value));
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
    case 'select_active_track': {
      const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
      if (ui.active_track !== ti) { ui.active_track = ti; saveUiStateSync(); scheduleRender(); }
      return;
    }
    case 'kbd_oct_delta': {
      ui.kbd_oct = clamp((ui.kbd_oct || 2) + (act.delta || 0), 1, 3);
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
    case 'clear_loop': clearLoop(); return;

    // Permanent Transitions Row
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
    case 'toggle_play': togglePlay(); return;
    case 'set_tempo': {
      const ops=[O.set(['bpm'],clamp(Math.round(Number(el.value)),20,300))];
      const edit={label:'TEMPO',merge:'transport:bpm'};
      if(act.quiet)dispatchQuiet(ops,edit);
      else Doc.dispatch(ops,edit);
      return;
    }
    case 'set_swing': {
      const v = clamp(Math.round(Number(el.value)), 50, 75);
      const ops = [O.set(['swing'], v)];
      const edit = { label: 'SWING', merge: 'transport:swing' };
      if (act.quiet) dispatchQuiet(ops, edit);
      else { Doc.dispatch(ops, edit); scheduleRender(); }
      return;
    }
    case 'set_swell': {
      const ops = [O.set(['swell'], clamp(Math.round(Number(el.value)), -50, 50))];
      const edit = { label: 'SWELL', merge: 'tempo:swell' };
      if (act.quiet) dispatchQuiet(ops, edit);
      else { Doc.dispatch(ops, edit); if (Doc.seal) Doc.seal(); scheduleRender(); }
      return;
    }
    case 'toggle_tempo_row':
      ui.tempo_row = !getTempoCurveCtx(song());
      scheduleRender();
      return;
    case 'tempo_clear': {
      const s = song();
      if ((s.tempo || []).length || s.swell) Doc.dispatch([O.set(['tempo'], []), O.set(['swell'], 0)], { label: 'CLEAR TEMPO CURVE' });
      scheduleRender();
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
        if (!node.classList.contains('dragging') && typeof node.setInfoValue === 'function') {
          node.setInfoValue(v);
          return;
        }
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
    case 'undo': if (Doc.sync) Doc.sync(); if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } return;
    case 'redo': if (Doc.sync) Doc.sync(); if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } return;

    // Scenes
    case 'add_scene': insertSceneAt(s.sections.length ? ui.selected_sec + 1 : 0); return;
    case 'dup_scene': duplicateScene(act.sec); return;
    case 'remove_scene': removeScene(act.sec); return;
    case 'resize_scene_delta': {
      const sec = s.sections[act.sec];
      if (sec) resizeScene(act.sec, (sec.bars || 4) + act.delta * (ev && ev.shiftKey ? 4 : 1));
      return;
    }

    // Key & Scale
    case 'modulate_scale': modulateSong(s.key || 0, el.value); return;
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
      ui.renaming_track = null;
      if (tr && v && v !== tr.name) Doc.dispatch([O.set(['tracks', act.track, 'name'], v)], { label: 'RENAME TRACK' });
      scheduleRender();
      return;
    }

    // Cell Picker & Note Editor
    case 'open_cell_editor': openCellEditor(act.sec, act.track, !!act.force_new, act.pat != null ? act.pat : null); return;
    case 'close_editor': {
      ui.editor = null;
      if (ui.guide && ui.guide.suspended) await resumeGuideFromSubEditor();
      else scheduleRender();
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
      if (performance.now() - lastNoteDelAt < 250) return;
      deleteEditorNoteIdx(ui.editor.track, ui.editor.pat, Number(act.idx));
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
      const steps = Math.max(1, pat.len || 16);
      const target = (ui.editor.sel && ui.editor.sel.length)
        ? ui.editor.sel.filter(i => i >= 0 && i < pat.notes.length)
        : pat.notes.map((_, i) => i);
      const delta = Number(act.delta || 0);
      const ops = ui.editor.snap === false
        ? E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => {
          const curP = Math.max(0, (nt.s || 0) + Number(nt.o || 0) / 100);
          const nextP = curP + delta * 0.1;
          return posToStepOffset(nextP, steps);
        })
        : E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
          s: mod((nt.s | 0) + delta, steps),
        }));
      if (ops.length) Doc.dispatch(ops, { label: 'NUDGE NOTES' });
      return;
    }
    case 'ne_toggle_snap': {
      if (!ui.editor) return;
      ui.editor.snap = ui.editor.snap === false;
      scheduleRender();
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
      const steps = Math.max(1, pat.len || 16);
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
      if (ui.editor.tool === 'sub') ui.editor.tool = 'draw';
      scheduleRender();
      return;
    }
    case 'ne_sub_add_var': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const ops = E.addVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, !!act.dup);
      if (ops.length) Doc.dispatch(ops, { label: act.dup ? 'DUPLICATE SUB VARIANT' : 'ADD SUB VARIANT' });
      ui.editor.sel = [];
      if (ui.editor.tool === 'sub') ui.editor.tool = 'draw';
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
    case 'ne_sub_rep': {
      if (!ui.editor || ui.editor.pat < 0) return;
      const trR = s.tracks[ui.editor.track];
      const patR = trR && trR.patterns && trR.patterns[ui.editor.pat];
      const uR = patR && patR.subs && patR.subs[act.sub_idx];
      const curRep = (uR && uR.vars && uR.vars[act.var_idx] && uR.vars[act.var_idx].rep) || 1;
      const rawV = act.delta != null ? (curRep + Number(act.delta)) : (act.value != null ? Number(act.value) : Number(el && el.value));
      const v = clamp(Math.round(rawV || 1), 1, E.REP_MAX || 16);
      const ops = E.setRepeat(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx, v);
      if (ops.length) {
        if (act.quiet) dispatchQuiet(ops, { label: 'SUB REPEATS', merge: 'subrep:' + act.sub_idx + ':' + act.var_idx });
        else Doc.dispatch(ops, { label: 'SUB REPEATS', merge: 'subrep:' + act.sub_idx + ':' + act.var_idx });
      }
      if (!act.quiet) scheduleRender();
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
      const steps = Math.max(1, pat.len || 16);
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
      const cur = ui.editor.step_w || 64;
      const next = act.delta != null ? (cur + Number(act.delta || 0)) : Number((el && el.value != null ? el.value : act.value) || cur);
      ui.editor.step_w = clamp(Math.round(next), 14, 240);
      ui.editor.auto_fit = false;
      scheduleRender();
      return;
    }
    case 'ne_zoom_row': {
      if (!ui.editor) return;
      const tr = s.tracks[ui.editor.track];
      const isDr = !!(tr && tr.mode === 3);
      const def = isDr ? 52 : 24;
      const cur = ui.editor.row_h || def;
      const next = act.delta != null ? (cur + Number(act.delta || 0)) : Number((el && el.value != null ? el.value : act.value) || cur);
      ui.editor.row_h = clamp(Math.round(next), isDr ? 24 : 14, isDr ? 88 : 52);
      ui.editor.auto_fit = false;
      scheduleRender();
      return;
    }
    case 'ne_zoom_fit': {
      if (!ui.editor) return;
      const tr = s.tracks[ui.editor.track];
      const pat = (ui.editor.pat >= 0 && tr && tr.patterns) ? tr.patterns[ui.editor.pat] : null;
      const plen = pat ? Math.max(1, pat.len || 16) : Math.max(1, ui.editor.draft_len || getSongMeter(s).barSteps);
      const fit = computeEditorFit(!!(tr && tr.mode === 3), plen);
      ui.editor.step_w = fit.step_w;
      ui.editor.row_h = fit.row_h;
      ui.editor.auto_fit = true;
      scheduleRender();
      return;
    }
    case 'ne_sel_set': window.S88Editors.run(act, ev, el); return;
    case 'ne_toggle_fold': {
      if (!ui.editor) return;
      ui.editor.scale_fold = !ui.editor.scale_fold;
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
      const steps = Math.max(1, pat.len || 16);
      const isDrums = tr.mode === 3;
      const sel = (ui.editor.sel || []).filter(i => i >= 0 && i < pat.notes.length);
      const target = sel.length ? sel : pat.notes.map((_, i) => i);
      const kind = String(act.kind || '');
      let ops = [];
      if (kind === 'quantize') {
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, nt => ({
          o: 0,
          l: clamp(Math.max(1, Math.round(nt.l || 1)), 1, Math.max(1, steps - (nt.s | 0))),
        }));
      } else if (kind === 'humanize') {
        ui.editor.human_seed = ((ui.editor.human_seed || 0) + 1) | 0;
        const seed = ui.editor.human_seed;
        ops = E.setNotes(s, ui.editor.track, ui.editor.pat, target, (nt, idx) => {
          const h1 = (((idx + 1) * 53 + seed * 97) % 57) - 28;
          let off = h1 === 0 ? (idx % 2 === 0 ? 9 : -9) : h1;
          if ((nt.s | 0) === 0 && off < 0) off = Math.abs(off);
          const vDelta = (((idx + 1) * 37 + seed * 71) % 29) - 14;
          return {
            v: clamp(Math.round((nt.v || 100) + vDelta), 24, 127),
            o: clamp(Math.round(off), -50, 50),
          };
        });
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
      const curLen = curArr[pad] > 0 ? curArr[pad] : Math.max(1, pat.len || 16);
      const choices = [4, 6, 8, 12, 16, 24, 32];
      const nextLen = act.val != null ? clamp(Number(act.val), 0, 64) : choices.find(n => n > curLen) || choices[0];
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
      const ps = (Array.isArray(pat.padSteps) && pat.padSteps[pad] > 0) ? pat.padSteps[pad] : Math.max(1, pat.len || 16);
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
      const ps = (Array.isArray(pat.padSteps) && pat.padSteps[pad] > 0) ? pat.padSteps[pad] : Math.max(1, pat.len || 16);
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
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'padMute'], (tr.padMute | 0) ^ (1 << pad))], { label: 'PAD MUTE' });
      scheduleRender();
      return;
    }
    case 'ne_drum_solo': {
      const tr = s.tracks[ui.editor ? ui.editor.track : 0];
      if (!tr || tr.mode !== 3 || !tr.kit) return;
      const pad = clamp(Number(act.pad || 0), 0, 7);
      if (!tr.kit[pad]) return;
      Doc.dispatch([O.set(['tracks', ui.editor.track, 'padSolo'], (tr.padSolo | 0) ^ (1 << pad))], { label: 'PAD SOLO' });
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
      const steps = Math.max(1, pat.len || 16);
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
          ui.editor.tool = 'draw';
        }
      }
      scheduleRender();
      return;
    }
    case 'ne_set_adj_mode': {
      if (ui.editor) {
        ui.editor.adj_mode = act.mode || 'v';
        scheduleRender();
      }
      return;
    }
    case 'ne_len_keydown': {
      if (ev) ev.stopPropagation();
      if (ev && ev.key === 'Enter') {
        ev.preventDefault();
        if (el) {
          dispatchAction({ do: 'set_editor_len', steps: Number(el.value) }, ev, el);
          el.blur();
        }
      } else if (ev && ev.key === 'Escape' && el) {
        ev.preventDefault();
        el.blur();
      }
      return;
    }
    case 'set_editor_len': {
      if (!ui.editor) return;
      const trLen = s.tracks && s.tracks[ui.editor.track];
      const patLen = (ui.editor.pat >= 0 && trLen && trLen.patterns) ? trLen.patterns[ui.editor.pat] : null;
      const curLen = patLen ? Math.max(1, patLen.len || 16) : Math.max(1, ui.editor.draft_len || getSongMeter(s).barSteps);
      let targetVal = curLen;
      if (act.steps != null) targetVal = Number(act.steps);
      else if (act.delta != null) targetVal = curLen + Number(act.delta);
      else if (act.mult != null) targetVal = Math.round(curLen * Number(act.mult));
      else if (el && el.value !== '') targetVal = Number(el.value);
      const steps = clamp(Math.round(targetVal) || curLen, 1, 256);
      ui.editor.reset_scroll_x = true;
      if (ui.editor.auto_fit !== false) {
        ui.editor.step_w = computeEditorFit(!!(trLen && trLen.mode === 3), steps).step_w;
      }
      if (ui.editor.pat < 0) { ui.editor.draft_len = steps; scheduleRender(); return; }
      const ops = E.setPatternLength(s, ui.editor.track, ui.editor.pat, steps);
      if (ops.length) Doc.dispatch(ops, { label: 'PATTERN LENGTH' });
      scheduleRender();
      return;
    }
    case 'open_meter_modal': {
      closeRawDeepMenu();
      ui.meter_open = true;
      scheduleRender();
      return;
    }
    case 'close_meter_modal': {
      ui.meter_open = false;
      scheduleRender();
      return;
    }
    case 'meter_num_keydown': {
      if (ev) ev.stopPropagation();
      if (ev && ev.key === 'Enter') {
        ev.preventDefault();
        if (el) {
          dispatchAction({ do: 'set_song_meter', num: Number(el.value) }, ev, el);
          el.blur();
        }
      } else if (ev && ev.key === 'Escape' && el) {
        ev.preventDefault();
        el.blur();
      }
      return;
    }
    case 'set_song_meter': {
      const curM = getSongMeter(s);
      const rawNum = act.num != null
        ? Number(act.num)
        : (act.delta_num != null ? curM.num + Number(act.delta_num) : (el && el.value !== '' ? Number(el.value) : curM.num));
      const num = clamp(Math.round(rawNum) || curM.num, 1, 32);
      const allowedDen = [1, 2, 4, 8, 16];
      const rawDen = act.den != null ? Math.round(Number(act.den)) : curM.den;
      const den = allowedDen.includes(rawDen) ? rawDen : curM.den;
      Doc.dispatch([O.set(['meter'], { num, den })], { label: 'TIME SIGNATURE ' + num + '/' + den });
      if (ui.editor && ui.editor.auto_fit !== false) {
        const trM = s.tracks && s.tracks[ui.editor.track];
        const patM = (ui.editor.pat >= 0 && trM && trM.patterns) ? trM.patterns[ui.editor.pat] : null;
        const pLen = patM ? Math.max(1, patM.len || 16) : Math.max(1, Math.round(num * (16 / den)));
        ui.editor.step_w = computeEditorFit(!!(trM && trM.mode === 3), pLen).step_w;
      }
      scheduleRender();
      return;
    }
    case 'snap_patterns_to_meter': {
      const mSnap = getSongMeter(s);
      const targetLen = clamp(mSnap.barSteps, 1, 256);
      const scSnap = E.sceneOf(s, ui.selected_sec || 0);
      const ops = [];
      let sCur = s;
      if (scSnap && Array.isArray(scSnap.pats)) {
        for (let ti = 0; ti < (s.tracks || []).length; ti++) {
          const pi = scSnap.pats[ti];
          if (pi != null && pi >= 0 && s.tracks[ti] && s.tracks[ti].patterns && s.tracks[ti].patterns[pi]) {
            const pOps = E.setPatternLength(sCur, ti, pi, targetLen);
            if (pOps.length) {
              ops.push(...pOps);
              sCur = O.applyAll(sCur, pOps);
            }
          }
        }
      }
      if (ops.length) Doc.dispatch(ops, { label: 'SNAP PATTERNS TO ' + mSnap.label });
      if (ui.editor) {
        ui.editor.reset_scroll_x = true;
        if (ui.editor.auto_fit !== false) {
          const trE = s.tracks && s.tracks[ui.editor.track];
          ui.editor.step_w = computeEditorFit(!!(trE && trE.mode === 3), targetLen).step_w;
        }
      }
      scheduleRender();
      return;
    }

    // Sound Editor -> open inline Sound signal path for that track row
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
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'se_pad_whole': { // (a pad's tuning and decay are each operator's own: moved together, as far apart as they were)
      const ops = s.tracks[act.track]?.kit?.[act.pad]?.ops, first = ops && ops[0];
      if (!first) return;
      const v = Number(el.value), at = k => ['tracks', act.track, 'kit', act.pad, 'ops', k], out = [];
      const by = act.what === 'tune' ? v - (first.coarse || 0) : v / Math.max(1, (first.env && first.env.d) || 400);
      ops.forEach((o, k) => {
        if (!o || !o.type || o.type === 'OFF') return;
        if (act.what === 'decay') { if (o.env) out.push(O.set(at(k).concat('env', 'd'), k ? clamp(Math.round(o.env.d * by * 10) / 10, 1, 60000) : v)); return; }
        out.push(O.set(at(k).concat('coarse'), clamp((o.coarse || 0) + by, -48, 48)));
        if (o.fixed) out.push(O.set(at(k).concat('hz'), clamp((o.hz || 440) * Math.pow(2, by / 12), 1, 20000)));
      });
      if (out.length) dispatchQuiet(out, { label: 'PAD ' + String(act.what).toUpperCase(), merge: 'pw:' + act.track + ':' + act.pad + ':' + act.what });
      return;
    }

    // Per-row horizontal Sound strip actions
    case 'snd_select_pad': {
      const tSt = getTrackSoundState(act.track);
      tSt.pad = clamp(act.pad || 0, 0, 7);
      previewNote(act.track, tSt.pad, 240);
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'vox_set_singer': {
      const voiceMax = Math.max(0, ((Array.isArray(M.VOICES) && M.VOICES.length) ? M.VOICES.length : (M.VOICE_TYPES || []).length) - 1);
      const vt = clamp(Math.round(Number(el.value)), 0, voiceMax);
      const presetV = M.VOICES && M.VOICES[vt] ? clone(M.VOICES[vt]) : null;
      const ops = [O.set(['tracks', act.track, 'patch', 'ops', act.op_idx, 'voiceType'], vt)];
      if (presetV) ops.push(O.set(['tracks', act.track, 'patch', 'ops', act.op_idx, 'voice'], presetV));
      Doc.dispatch(ops, { label: 'SINGER VOICE' });
      previewNote(act.track, 60, 420);
      return;
    }
    case 'overview_go': { // from the song overview: to one track, or to a place on the timeline
      const trk = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      ui.active_track = trk;
      ui.zoom_row = act.only ? 'track:' + trk : null;
      if (act.sec != null) ui.selected_sec = clamp(Number(act.sec) || 0, 0, Math.max(0, s.sections.length - 1));
      await renderNow();
      if (!act.only) requestAnimationFrame(() => {
        const aw = document.querySelector('.arrange-wrap'), cell = aw && aw.querySelector(`.track-cell[data-sec="${ui.selected_sec}"][data-track="${trk}"]`);
        if (!cell) return;
        const a = aw.getBoundingClientRect(), c = cell.getBoundingClientRect(), hw = (aw.querySelector('.lane-head') || { offsetWidth: 0 }).offsetWidth;
        aw.scrollLeft += c.left - a.left - hw; aw.scrollTop += c.top - a.top - Math.max(0, (a.height - c.height) / 2);
      });
      return;
    }
    case 'toggle_row_zoom': {
      const targetRow = String(act.row || '');
      if (!targetRow) return;
      ui.zoom_row = (ui.zoom_row === targetRow) ? null : targetRow;
      if (ui.zoom_row === 'video') ui.viz_open = true;
      const aw = document.querySelector('.arrange-wrap');
      if (aw) { aw.scrollTop = 0; aw.scrollLeft = 0; }
      scheduleRender();
      return;
    }
    case 'exit_row_zoom': {
      ui.zoom_row = null;
      scheduleRender();
      return;
    }
    case 'toggle_final_desk_detail': {
      ui.final_desk_detail = !ui.final_desk_detail;
      scheduleRender();
      return;
    }
    case 'step_row_zoom': {
      const nTr = (s.tracks && Array.isArray(s.tracks)) ? s.tracks.length : 0;
      const order = ['repl', 'genre', 'video'];
      for (let i = 0; i < nTr; i++) order.push('track:' + i);
      order.push('buses', 'fx', 'final');
      const curIdx = order.indexOf(String(ui.zoom_row || ''));
      const delta = Number(act.delta) || 1;
      const nextIdx = curIdx < 0 ? 0 : mod(curIdx + delta, order.length);
      ui.zoom_row = order[nextIdx];
      if (ui.zoom_row === 'video') ui.viz_open = true;
      const aw = document.querySelector('.arrange-wrap');
      if (aw) { aw.scrollTop = 0; aw.scrollLeft = 0; }
      scheduleRender();
      return;
    }
    case 'vox_cycle_choir': {
      const trC = s.tracks && s.tracks[act.track];
      const opC = trC && trC.patch && Array.isArray(trC.patch.ops) && trC.patch.ops[0];
      if (!opC) return;
      const curCh = clamp(Math.round(Number(opC.choir) || 1), 1, 4);
      const nextCh = curCh >= 4 ? 1 : curCh + 1;
      const ops = [
        O.set(['tracks', act.track, 'patch', 'ops', 0, 'choir'], nextCh),
        O.set(['tracks', act.track, 'patch', 'width'], nextCh > 1 ? 70 : 40),
      ];
      if (trC.mode === 4 && !(Array.isArray(trC.clips) && trC.clips.length)) ops.push(O.set(['tracks', act.track, 'mode'], 0));
      Doc.dispatch(ops, { label: 'CHOIR ' + nextCh + 'V' });
      scheduleRender();
      return;
    }
    case 'vox_toggle_speech': {
      const trSpk = s.tracks && s.tracks[act.track];
      const opSpk = trSpk && trSpk.patch && Array.isArray(trSpk.patch.ops) && trSpk.patch.ops[0];
      if (!opSpk) return;
      const isSpk = (Number(opSpk.style) === 8 || Number(opSpk.style) === 9);
      const nextStyle = isSpk ? 1 : 9;
      const ops = [O.set(['tracks', act.track, 'patch', 'ops', 0, 'style'], nextStyle)];
      if (trSpk.mode === 4 && !(Array.isArray(trSpk.clips) && trSpk.clips.length)) ops.push(O.set(['tracks', act.track, 'mode'], 0));
      Doc.dispatch(ops, { label: nextStyle === 9 ? 'SPOKEN STYLE' : 'SUNG STYLE' });
      scheduleRender();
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
      if (!trAud) return;
      if (M.start) M.start();
      const patWords = (() => {
        const pats = Array.isArray(trAud.patterns) ? trAud.patterns : [];
        const p = pats[clamp(trAud.cur || 0, 0, Math.max(0, pats.length - 1))] || pats[0];
        if (!p || !Array.isArray(p.notes)) return '';
        return p.notes.map(n => n && n.w ? String(n.w).trim() : '').filter(Boolean).join(' ');
      })();
      const textAud = String(voxLyricDrafts[act.track] != null ? voxLyricDrafts[act.track] : (trAud.lyric || patWords || 'listen to the river in the night')).trim();
      if (!trAud.lyric && textAud) {
        try { Doc.dispatch([O.set(['tracks', act.track, 'lyric'], textAud)], { label: 'SEED LYRIC', quiet: true }); } catch (e) {}
      }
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
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        window.removeEventListener('mouseup', release);
        window.removeEventListener('touchend', release);
        window.removeEventListener('touchcancel', release);
        if (el && el.removeEventListener) {
          el.removeEventListener('pointerleave', release);
          el.removeEventListener('mouseleave', release);
        }
        if (el && el.classList) el.classList.remove('held');
        try { if (M.noteOff) M.noteOff(track, pitch); } catch (e) {}
      };
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      window.addEventListener('mouseup', release);
      window.addEventListener('touchend', release);
      window.addEventListener('touchcancel', release);
      if (el && el.addEventListener) {
        el.addEventListener('pointerleave', release);
        el.addEventListener('mouseleave', release);
      }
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
    case 'snd_n9_vec_toggle': {
      const trV = s.tracks && s.tracks[act.track];
      if (!trV) return;
      const nxt = trV.vecOn ? 0 : 1;
      Doc.dispatch([O.set(['tracks', act.track, 'vecOn'], nxt)], { label: nxt ? 'VECTOR XY ON' : 'VECTOR XY OFF' });
      scheduleRender();
      return;
    }
    case 'snd_open_lfo_pop': {
      const ti = Number(act.track);
      const li = clamp(Math.round(Number(act.lfo != null ? act.lfo : act.idx) || 0), 0, 3);
      if (!isGlobalLfoBank(ti)) {
        const tSt = getTrackSoundState(ti);
        tSt.lfo_sel = li;
      }
      openN9LfoPopup(ti, li, el);
      return;
    }
    case 'snd_toggle_poly_mono': {
      const trPm = s.tracks && s.tracks[act.track];
      if (!trPm || trPm.mode === 3 || (trPm.mode === 4 && Array.isArray(trPm.clips) && trPm.clips.length > 0)) return;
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
      const key = act.kind || (el && el.value);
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
      const axis = String(act.axis || 'X').toUpperCase();
      const dst = wavecubeModDst(patchCa.ops && patchCa.ops[opCa], opCa, axis === 'Y' || axis === 'Z' ? axis : 'X');
      const lfoIdx = axis === 'X' ? 0 : (axis === 'Y' ? 1 : 2);
      const curR = Array.isArray(patchCa.mod) ? patchCa.mod.find(r => r && r.dst === dst) : null;
      const curAmt = curR ? Math.round(Number(curR.amt) || 0) : 0;
      const nextAmt = curAmt === 0 ? 65 : (curAmt > 0 ? -65 : 0);
      const basePath = trCa.mode === 3 ? ['tracks', act.track, 'kit', padCa] : ['tracks', act.track, 'patch'];
      Doc.seal();
      const stepsBefore = Doc.history.length;
      if (nextAmt !== 0) {
        const nextLfo = Array.isArray(patchCa.lfo) ? clone(patchCa.lfo) : [];
        const defRates = [22, 15, 9];
        if (!nextLfo[lfoIdx]) {
          nextLfo[lfoIdx] = { shape: lfoIdx === 1 ? 1 : 0, rate: defRates[lfoIdx], div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
          Doc.dispatch([O.set([...basePath, 'lfo'], nextLfo.slice(0, 4))], { label: 'SEED LFO' });
        }
      }
      setPatchModRoute(act.track, padCa, lfoIdx, dst, nextAmt, false);
      Doc.collapse(stepsBefore, 'CUBE ' + axis + ' LFO');
      Doc.seal();
      showS88Toast(nextAmt === 0 ? ('CUBE ' + axis + ' LFO OFF') : ('L' + (lfoIdx + 1) + ' → CUBE ' + axis + ' (' + (nextAmt > 0 ? '+' : '') + nextAmt + '%)'));
      return;
    }
    case 'snd_n9_toggle_wave_sweep': {
      const trSw = s.tracks && s.tracks[act.track];
      const padSw = act.pad || 0;
      const patchSw = activePatchFor(trSw, padSw);
      if (!patchSw) return;
      const opSw = clamp(Math.round(act.op || 0), 0, 3);
      const [dX, dY, dZ] = ['X', 'Y', 'Z'].map(ax => wavecubeModDst(patchSw.ops && patchSw.ops[opSw], opSw, ax));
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
      const pv0 = Array.isArray(preset.voices) && preset.voices[0];
      const isVoxN9 = !!(pv0 && Number(pv0.core) === 7);
      const dispOps = [
        O.set(['tracks', act.track, 'patch'], nextPatch),
        O.set(['tracks', act.track, 'name'], String(nextPatch.name).slice(0, 24)),
        O.set(['tracks', act.track, 'vecOn'], preset.vec_on ? 1 : 0),
        O.set(['tracks', act.track, 'vecX'], preset.vec_x != null ? preset.vec_x : 0),
        O.set(['tracks', act.track, 'vecY'], preset.vec_y != null ? preset.vec_y : 0),
        O.set(['tracks', act.track, 'vecOrbit'], preset.vec_orbit || 0),
      ];
      // MODE_AUDIO (4) silences all notes in Engine.cpp; keep voice tracks in MODE_POLY (0)
      if (isVoxN9 && trSp.mode === 4) dispOps.push(O.set(['tracks', act.track, 'mode'], 0));
      else if (!isVoxN9 && trSp.mode === 4 && !(Array.isArray(trSp.clips) && trSp.clips.length)) dispOps.push(O.set(['tracks', act.track, 'mode'], 0));
      Doc.dispatch(dispOps, { label: 'PRESET ' + nextPatch.name });
      previewNote(act.track, 60, 620);
      scheduleRender();
      return;
    }
    case 'snd_n9_vec_orbit': {
      const trV = s.tracks && s.tracks[act.track];
      if (!trV) return;
      const rawV = act.value != null ? act.value : (el ? el.value : 0);
      const v = clamp(Math.round(Number(rawV) || 0), 0, 3);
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
    case 'vcheck_select': {
      ui.vcheck_idx = clamp(Number(act.idx) || 0, 0, Math.max(0, VCHECK_QUEUE.length - 1));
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
    case 'open_genre_editor': { // (base: a style to start one of your own from)
      await ensureBandReady();
      const base = act.base && M.band ? M.band.genre(act.base) : null;
      if (base) {
        editingGenreId = null;
        Object.assign(ui, { hub_genre_name: 'MY ' + base.name, hub_genre_base: base.name, hub_genre_bpm: clamp(base.bpm || 124, 55, 200), hub_genre_cast: 'genre' });
      }
      ui.hub_open = true;
      ui.hub_tab = 'genres';
      ui.perf_open = false;
      scheduleRender();
      return;
    }
    case 'open_hub': {
      const tab = String(act.tab || 'songs');
      const map = { songs: 'songs', samples: 'samples', micro: 'racks', studios: 'studios', genres: 'genres', aging: 'samples', guide: 'manual' };
      if (tab === 'genres') return dispatchAction({ do: 'open_genre_editor' }, null, null);
      ui.hub_open = false;
      ui.perf_open = false;
      ui.raw_drawer = 'browser';
      ui.wb_tab = 'modules';
      if (window.S88SysModules) window.S88SysModules.setCategory(map[tab] || 'studios');
      ensureUnifiedLibIndex();
      if (tab === 'samples') probeLocalSamples();
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'close_hub': {
      ui.hub_open = false;
      if(energyDraft)return dispatchAction({do:'energy_open'});
      scheduleRender();
      return;
    }
    case 'hub_load_song': {
      const fname = String(act.file || '');
      if (!fname) return;
      openSongSpl(fname, String(act.name || fname), true);
      return;
    }
    case 'hub_install_micro': {
      const fname = String(act.file || '');
      const ti = clamp(act.track != null ? Number(act.track) : (ui.active_track || 0), 0, Math.max(0, (s.tracks || []).length - 1));
      if (!fname || !s.tracks[ti]) return;
      fetch('micro/' + fname)
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(prog => installProgram(prog, ti, act.slot))
        .catch(err => { showS88Toast(String(act.name || fname) + ' did not load'); console.warn('Could not load custom FX:', fname, err); });
      return;
    }
    case 'hub_toggle_archive': {
      const next = !(s.machine && s.machine.archive === true);
      Doc.dispatch([O.set(['machine', 'archive'], next)], { label: next ? 'ENABLE ARCHIVE SAMPLES' : 'DISABLE ARCHIVE SAMPLES' });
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
        for (const fx of chain) {
          const at = firstEmptyInsert(curIns);
          if (at >= M.MAX_INSERTS) { showS88Toast('Every insert is taken. Remove one first'); break; }
          curIns[at] = M.insert(fx);
        }
        Doc.dispatch([O.set(['tracks', ti, 'inserts'], curIns)], { label: 'AGING: ' + id.toUpperCase() });
        ui.row_views[String(ti)] = 'sound';
      }
      ui.hub_open = false;
      flushDraftSync();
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
      const cg = act.name != null ? list.find(g => g.name === act.name) : list[act.idx];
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
        const val = act.val != null ? Number(act.val) : (el ? Number(el.value) : 0);
        if (typeof M.loop === 'function') {
          M.loop(act.idx || 0, act.field + ':' + Math.round(val || 0));
        }
      } catch (e) {}
      if (!act.quiet) scheduleRender();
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
      const v = Number(act.val != null ? act.val : (el ? el.value : 0)) || 0;
      if (act.deck === 'xf' || act.field === 'xf') unifiedLibRuntime.dj.xf = clamp(v, 0, 100);
      else {
        const d = unifiedLibRuntime.dj[act.deck === 'b' ? 'b' : 'a'];
        d[act.field] = v;
      }
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'perf_zone_add': {
      const z = Array.isArray(s.zones) ? s.zones.slice() : [];
      z.push({ t: clamp(ui.active_track || 0, 0, Math.max(0, s.tracks.length - 1)), ch: 0, lo: 0, hi: 127 });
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
      const rawV = act.value != null ? act.value : (el ? el.value : 0);
      z[act.idx][act.field] = Math.round(Number(rawV) || 0);
      Doc.dispatch([O.set(['zones'], z)], { label: 'EDIT KEY ZONE' });
      scheduleRender();
      return;
    }
    case 'perf_zone_num': {
      const z = Array.isArray(s.zones) ? s.zones.map(x => Object.assign({}, x)) : [];
      if (!z[act.idx]) return;
      const rawV = act.val != null ? act.val : (el ? el.value : 0);
      z[act.idx][act.field] = clamp(Math.round(Number(rawV) || 0), 0, 127);
      const ops = [O.set(['zones'], z)];
      if (act.quiet) dispatchQuiet(ops, { label: 'EDIT KEY ZONE', merge: 'zone:' + act.idx + ':' + act.field });
      else Doc.dispatch(ops, { label: 'EDIT KEY ZONE', merge: 'zone:' + act.idx + ':' + act.field });
      return;
    }
    case 'pb_set_track_out': {
      const ti = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      const out = clamp(Number(act.out) || 0, 0, 4);
      Doc.dispatch([O.set(['tracks', ti, 'out'], out)], { label: 'ROUTE TRACK' });
      scheduleRender();
      return;
    }
    case 'pb_swap_fx': {
      const cur = (Array.isArray(s.fxOrder) && s.fxOrder.length === 3) ? s.fxOrder.slice() : [0, 1, 2];
      const a = clamp(Number(act.a) || 0, 0, 2);
      const b = clamp(Number(act.b) || 0, 0, 2);
      const tmp = cur[a]; cur[a] = cur[b]; cur[b] = tmp;
      Doc.dispatch([O.set(['fxOrder'], cur)], { label: 'FX CHAIN ORDER' });
      scheduleRender();
      return;
    }
    case 'pb_set_ins_key': {
      const ti = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      const tr = s.tracks[ti];
      if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
      const next = clone(tr.inserts);
      const k = Number(act.key);
      if (k >= 0) next[act.slot].key = k;
      else delete next[act.slot].key;
      Doc.dispatch([O.set(['tracks', ti, 'inserts'], next)], { label: 'SIDECHAIN KEY' });
      scheduleRender();
      return;
    }
    case 'open_tuning_lab': {
      closeRawDeepMenu();
      ui.tuning_open = true;
      if (act.track != null) ui.active_track = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      ui.tuning_target = act.target === 'track' ? 'track' : 'song';
      ui.tuning_scl_draft = tuningToSclText(getActiveLabTuning(s));
      ui.tuning_err = '';
      ui.tuning_msg = '';
      scheduleRender();
      return;
    }
    case 'close_tuning_lab': {
      ui.tuning_open = false;
      scheduleRender();
      return;
    }
    case 'tuning_set_target': {
      ui.tuning_target = act.target === 'track' ? 'track' : 'song';
      if (act.track != null) ui.active_track = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      ui.tuning_scl_draft = tuningToSclText(getActiveLabTuning(s));
      ui.tuning_err = '';
      ui.tuning_msg = '';
      scheduleRender();
      return;
    }
    case 'set_song_tuning': {
      const nm = String(act.name || (el && el.value) || 'EQUAL').toUpperCase();
      const hit = BUILT_IN_TUNINGS.find(t => t.name === nm);
      Doc.dispatch([O.set(['tuning'], hit && hit.t ? clone(hit.t) : null)], { label: 'TUNING: ' + nm });
      ui.tuning_scl_draft = tuningToSclText(hit && hit.t ? hit.t : null);
      ui.tuning_err = '';
      ui.tuning_msg = 'Song tuning set to ' + nm;
      showS88Toast('Song tuning: ' + nm);
      scheduleRender();
      return;
    }
    case 'set_track_tuning': {
      const ti = act.track != null ? clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1)) : (ui.active_track || 0);
      const nm = String(act.name || 'INHERIT').toUpperCase();
      if (nm === 'INHERIT') {
        Doc.dispatch([O.set(['tracks', ti, 'tuning'], null)], { label: 'TRACK TUNING: SONG' });
        ui.tuning_msg = (s.tracks[ti].name || 'Track') + ' inherits song tuning';
      } else {
        const hit = BUILT_IN_TUNINGS.find(t => t.name === nm);
        Doc.dispatch([O.set(['tracks', ti, 'tuning'], hit && hit.t ? clone(hit.t) : null)], { label: 'TRACK TUNING: ' + nm });
        ui.tuning_msg = (s.tracks[ti].name || 'Track') + ' tuning set to ' + nm;
      }
      ui.tuning_scl_draft = tuningToSclText(getActiveLabTuning(song()));
      ui.tuning_err = '';
      showS88Toast(ui.tuning_msg);
      scheduleRender();
      return;
    }
    case 'tuning_scl_input': {
      ui.tuning_scl_draft = el ? String(el.value || '') : '';
      return;
    }
    case 'tuning_apply_scl': {
      const tgt = act.target === 'track' ? 'track' : (ui.tuning_target || 'song');
      const ti = act.track != null ? clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1)) : (ui.active_track || 0);
      applyScalaText('scl', ui.tuning_scl_draft || '', tgt, ti, 'CUSTOM');
      return;
    }
    case 'tuning_import_file': {
      const tgt = act.target === 'track' ? 'track' : (ui.tuning_target || 'song');
      const ti = act.track != null ? clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1)) : (ui.active_track || 0);
      openTuningFilePicker(tgt, ti);
      return;
    }
    case 'tuning_export_scl': {
      const t = getActiveLabTuning(s);
      const txt = tuningToSclText(t);
      const nm = ((t && t.name) ? t.name : 'equal').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
      const blob = new Blob([txt], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nm + '.scl';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      ui.tuning_msg = 'Exported ' + nm + '.scl';
      scheduleRender();
      return;
    }
    case 'tuning_audition_deg': {
      const ti = act.track != null ? clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1)) : (ui.active_track || 0);
      const deg = Number(act.deg) || 0;
      const t = getActiveLabTuning(s);
      const rootNote = (t && t.root != null) ? t.root : (60 + (s.key || 0));
      previewNote(ti, clamp(rootNote + deg, 0, 127), 420);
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
    case 'toggle_quick_repl': {
      if (!ui.raw_drawer) {
        const wrap = document.querySelector('.arrange-wrap');
        const row = document.querySelector('.raw-repl-sys-row');
        const inp = document.getElementById('wb-repl-inp');
        if (row && wrap) {
          wrap.scrollTo({ top: 0, behavior: 'smooth' });
          if (inp) setTimeout(() => { inp.focus({ preventScroll: true }); }, 120);
          return;
        }
      }
      ui.quick_repl = !ui.quick_repl;
      scheduleRender();
      if (ui.quick_repl) setTimeout(() => document.getElementById('quick-repl-inp')?.focus(), 30);
      return;
    }
    case 'score_set_clef': {
      ui.score_clef = String(act.clef || (el && el.value) || 'auto');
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
    case 'local_sample_audition': {
      if (act.path) auditionLocalSample(act.path);
      return;
    }
    case 'local_sample_load': {
      if (act.path) loadLocalSampleToTrack(act.path, act.name);
      return;
    }
    case 'wb_set_tab': {
      const next = String(act.tab || 'modules');
      if (next !== 'modules' && window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
      if (next !== 'rack' && window.S88Eurorack && window.S88Eurorack.stopAll) window.S88Eurorack.stopAll();
      ui.wb_tab = next;
      ensureUnifiedLibIndex();
      if (ui.wb_tab === 'browser' && !ui.wb_sel_id) {
        const first = getWbItems(ui.wb_cat || 'studios')[0] || getWbItems('ui')[0];
        if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
      }
      saveUiStateSync();
      scheduleRender();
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
      ev.stopPropagation();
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
      const inp = document.getElementById('wb-repl-inp');
      runReplLine(inp ? inp.value : ui.wb_repl_inp, false);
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
    case 'wb_repl_recall': {
      ui.wb_repl_inp = String(act.cmd || '');
      pendingFocusId = 'wb-repl-inp';
      scheduleRender();
      return;
    }
    case 'wb_set_cat': {
      ui.wb_cat = String(act.cat || 'ui');
      ui.wb_pane = 0;
      ui.wb_sel_id = '';
      ui.wb_sel_name = '';
      ui.wb_proto = '-- all --';
      ui.wb_method = '';
      ui.wb_query = '';
      wbRuntime.xref = null;
      wbRuntime.meta = null;
      wbRuntime.analysis = null;
      wbRuntime.evalOut = '';
      wbRuntime.ac.open = false;
      wbRuntime.msg = ''; wbRuntime.err = '';
      wbRuntime.scrollActiveRow = true;
      const first = getWbItems(ui.wb_cat)[0];
      if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
      else { wbRuntime.code = ''; wbRuntime.editBuf = ''; wbRuntime.parsed = { protocols: [], methods: [] }; scheduleRender(); }
      return;
    }
    case 'wb_toggle_help': {
      ui.wb_help_open = ui.wb_help_open === false ? true : false;
      scheduleRender();
      return;
    }
    case 'wb_search': {
      ui.wb_query = el ? String(el.value || '') : '';
      scheduleRender();
      return;
    }
    case 'wb_search_keydown': {
      if (!ev) return;
      if (ev.key === 'ArrowDown' || ev.key === 'Enter') {
        ev.preventDefault();
        ui.wb_pane = 1;
        wbRuntime.scrollActiveRow = true;
        if (el && el.blur) el.blur();
        scheduleRender();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        ui.wb_query = '';
        if (el) { el.value = ''; el.blur(); }
        ui.wb_pane = 1;
        scheduleRender();
      }
      return;
    }
    case 'wb_select_item': {
      const id = String(act.id || '');
      const kind = String(act.kind || ui.wb_cat || 'ui');
      const nowMs = Date.now();
      const isDblClick = !act.fromKey && !act.keepXref && !act.skipDbl &&
        wbRuntime._lastSelKey === (kind + '|' + id) && (nowMs - (wbRuntime._lastSelAt || 0)) < 460;
      wbRuntime._lastSelKey = kind + '|' + id;
      wbRuntime._lastSelAt = nowMs;
      if (isDblClick) {
        wbRuntime._lastSelKey = '';
        dispatchAction({ do: 'wb_run_item', id, cat: kind, path: act.path || '', name: act.name || id }, null, null);
        return;
      }
      const catalogItem = getWbItems(kind).find(x => x.id === id);
      const path = String(act.path || (catalogItem && catalogItem.path) || '');
      ui.wb_sel_id = id;
      ui.wb_sel_name = String(act.name || (catalogItem && catalogItem.name) || id);
      if (act.fromKey) ui.wb_pane = 1;
      wbRuntime.xref = act.keepXref ? wbRuntime.xref : null;
      wbRuntime.meta = { type: kind };
      wbRuntime.evalOut = '';
      wbRuntime.ac.open = false;
      wbRuntime.msg = ''; wbRuntime.err = '';
      wbRuntime.scrollActiveRow = true;
      const opts = { methodId: act.methodId || '', line: act.line || 0, viewMode: act.viewMode || '', part: act.part || '', whole: !!act.whole };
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
      if (isSongCat(kind)) { // (a song's script: the open song written now, one edited here, or as it came)
        const SR = window.S88Songs;
        wbRuntime.editBuf = '# Loading ' + ui.wb_sel_name + '...';
        wbRuntime.parsed = { protocols: [], methods: [] };
        scheduleRender();
        return SR.source(id).then(txt => {
          if (ui.wb_sel_id !== id) return;
          wbApplyLoadedSource(txt, kind, id, Object.assign({}, opts, { whole: !opts.part }));
          if (SR.edited(id)) { wbRuntime.msg = 'Your edited version. REVERT puts back the original'; scheduleRender(); }
        }).catch(e => {
          if (ui.wb_sel_id !== id) return;
          wbRuntime.code = ''; wbRuntime.editBuf = ''; wbRuntime.err = String(e.message || e);
          scheduleRender();
        });
      }
      if (!/\.(spl|json)$/.test(path)) { // (nothing else is SPL: a program's own JavaScript would only read as mistakes)
        wbRuntime.code = '';
        wbRuntime.editBuf = '';
        wbRuntime.parsed = { protocols: [], methods: [] };
        wbRuntime.err = ui.wb_sel_name + ' has no SPL source to show';
        scheduleRender();
        return;
      }
      wbRuntime.editBuf = '# Loading ' + path + '...';
      wbRuntime.parsed = { protocols: [], methods: [] };
      scheduleRender();
      return fetch(path, { cache: 'no-store' })
        .then(r => {
          if (!r.ok) throw new Error('HTTP ' + r.status + ' loading ' + path);
          const ct = String(r.headers.get('content-type') || '').toLowerCase();
          return r.text().then(txt => ({ txt, ct }));
        })
        .then(({ txt, ct }) => {
          if (ui.wb_sel_id !== id) return;
          const head = txt.trimStart().slice(0, 80).toLowerCase();
          if (ct.includes('text/html') || head.startsWith('<!doctype') || head.startsWith('<html')) {
            throw new Error('Missing asset: ' + path + ' (server returned HTML)');
          }
          if (kind === 'micro') {
            let obj = null;
            try { obj = JSON.parse(txt); } catch (e) {}
            if (obj && typeof obj === 'object') {
              wbRuntime.meta = Object.assign({ type: 'micro', id }, obj);
              wbApplyLoadedSource(obj.spl || JSON.stringify(obj, null, 2), 'micro', id, opts);
              return;
            }
          } else if (kind === 'manual') {
            let obj = null;
            try { obj = JSON.parse(txt); } catch (e) {}
            if (obj && typeof obj === 'object') {
              wbRuntime.meta = Object.assign({ type: 'manual', id }, Array.isArray(obj) ? { title: 'ICONS', areas: obj.map(f => ({ name: f.title, text: (f.icons || []).map(i => i.name).join(', ') })) } : obj);
              wbApplyLoadedSource(wbBuildManualDoc(obj), 'manual', id, opts);
              return;
            }
          } else if (kind === 'wipes' || kind === 'tutorials') { // (data, shown as the script that makes it)
            let obj = null;
            try { obj = JSON.parse(txt); } catch (e) {}
            if (obj && typeof obj === 'object') {
              wbRuntime.meta = Object.assign({ type: kind, id }, obj);
              const show = src => { if (ui.wb_sel_id === id) wbApplyLoadedSource(src, kind, id, Object.assign({}, opts, { whole: true })); };
              if (kind === 'tutorials') show('# @title ' + obj.title + '\n' + window.S88Spl.tutorialScript(obj));
              else loadPix().then(P => show(P.wipeScripts(obj)[0]));
              return;
            }
          }
          wbApplyLoadedSource(txt, kind, id, opts);
          if (!chipWait && /^\s*(effect|mangle)\s+\S/m.test(txt)) loadChips().then(() => { if (ui.wb_sel_id === id) { wbRuntime.analysis = null; scheduleRender(); } }, () => {});
        })
        .catch(e => {
          if (ui.wb_sel_id !== id) return;
          wbRuntime.code = '';
          wbRuntime.editBuf = '';
          wbRuntime.analysis = null;
          wbRuntime.err = String(e.message || e);
          scheduleRender();
        });
      return;
    }
    case 'wb_set_proto': {
      ui.wb_proto = String(act.proto || '-- all --');
      ui.wb_pane = 2;
      const all = wbRuntime.parsed.methods || [];
      const matching = all.filter(m => ui.wb_proto === '-- all --' || m.protocol === ui.wb_proto);
      if (!matching.some(m => m.id === ui.wb_method)) {
        const next = matching.find(m => m.id !== '__header__') || matching[0];
        ui.wb_method = next ? next.id : '';
      }
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      wbRuntime.ac.open = false;
      wbRuntime.scrollActiveRow = true;
      scheduleRender();
      return;
    }
    case 'wb_select_method': {
      const mid = String(act.id || '');
      ui.wb_pane = 3;
      if (wbRuntime.dirty && ui.wb_view_mode === 'method') {
        const prevM = wbGetActiveMethod();
        if (prevM && prevM.kind !== 'cmd') {
          wbRuntime.code = wbSpliceMethod(wbRuntime.code, prevM, wbRuntime.editBuf);
          wbRuntime.parsed = wbParseModule(wbRuntime.code, ui.wb_cat || 'ui', ui.wb_sel_id);
        }
      }
      ui.wb_method = mid;
      if (!mid) ui.wb_view_mode = 'full';
      else if (ui.wb_cat !== 'wipes') ui.wb_view_mode = act.keepMode ? ui.wb_view_mode : 'method';
      wbRuntime.editBuf = wbComputeEditBuf();
      wbRuntime.dirty = false;
      wbRuntime.err = '';
      wbRuntime.ac.open = false;
      wbRuntime.scrollActiveRow = true;
      scheduleRender();
      if (ui.wb_view_mode === 'full' && mid) {
        const m = wbGetActiveMethod();
        if (m) wbScrollEditorToLine(m.line);
      }
      return;
    }
    case 'wb_set_view_mode': {
      const nextMode = (act.mode === 'full' || act.mode === 'file') ? 'full' : 'method';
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
      wbRuntime.ac.open = false;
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
      if (wbRuntime.ac.open && el) {
        wbUpdateAcFromCaret(el);
      }
      // (once a frame: a long script is coloured whole, and one paste can arrive as an input for every line)
      if (!wbRuntime.syncFrame) wbRuntime.syncFrame = requestAnimationFrame(() => { wbRuntime.syncFrame = 0; wbSyncIdeDom({ skipParse: true }); });
      wbScheduleIdeParse();
      return;
    }
    case 'wb_code_keydown': {
      if (!ev) return;
      const modK = ev.metaKey || ev.ctrlKey;
      const kl = String(ev.key || '').toLowerCase();
      if (modK && kl === 's') {
        ev.preventDefault();
        dispatchAction({ do: 'wb_accept' }, null, null);
        return;
      }
      if (modK && ev.key === 'Enter') {
        ev.preventDefault();
        dispatchAction({ do: 'wb_do_it' }, null, null);
        return;
      }
      if (modK && ev.shiftKey && kl === 'n') {
        ev.preventDefault();
        dispatchAction({ do: 'wb_xref', kind: 'senders' }, null, null);
        return;
      }
      if (modK && ev.shiftKey && kl === 'm') {
        ev.preventDefault();
        dispatchAction({ do: 'wb_xref', kind: 'implementors' }, null, null);
        return;
      }
      if (ev.ctrlKey && ev.key === ' ' && el) {
        ev.preventDefault();
        wbUpdateAcFromCaret(el, true);
        return;
      }
      if (wbRuntime.ac.open && el) {
        if (ev.key === 'ArrowDown') {
          ev.preventDefault();
          wbRuntime.ac.idx = (wbRuntime.ac.idx + 1) % Math.max(1, wbRuntime.ac.items.length);
          wbRenderAcPop();
          return;
        }
        if (ev.key === 'ArrowUp') {
          ev.preventDefault();
          const n = Math.max(1, wbRuntime.ac.items.length);
          wbRuntime.ac.idx = (wbRuntime.ac.idx - 1 + n) % n;
          wbRenderAcPop();
          return;
        }
        if (ev.key === 'Enter' || (ev.key === 'Tab' && !ev.shiftKey)) {
          ev.preventDefault();
          wbAcceptCompletion(el, wbRuntime.ac.idx);
          return;
        }
        if (ev.key === 'Escape') {
          ev.preventDefault();
          wbRuntime.ac.open = false;
          wbRenderAcPop();
          return;
        }
      }
      if (ev.key === 'Tab' && el) {
        ev.preventDefault();
        const s = el.selectionStart | 0;
        const e = el.selectionEnd | 0;
        const v = el.value || '';
        if (ev.shiftKey) {
          const ls = v.lastIndexOf('\n', s - 1) + 1;
          const removed = v.slice(ls, ls + 2).match(/^ {1,2}/)?.[0].length || 0;
          if (removed) {
            el.value = v.slice(0, ls) + v.slice(ls + removed);
            el.selectionStart = Math.max(ls, s - removed);
            el.selectionEnd = Math.max(ls, e - removed);
            wbRuntime.editBuf = el.value;
            wbRuntime.dirty = true;
            wbSyncDirtyBadge();
            wbSyncIdeDom({ skipParse: true });
            wbScheduleIdeParse();
          }
          return;
        }
        if (s === e && /[A-Za-z0-9_"]/.test(v[s - 1] || '')) {
          wbUpdateAcFromCaret(el, true);
          if (wbRuntime.ac.open && wbRuntime.ac.items.length === 1) {
            wbAcceptCompletion(el, 0);
            return;
          }
          if (wbRuntime.ac.open) return;
        }
        el.value = v.slice(0, s) + '  ' + v.slice(e);
        el.selectionStart = el.selectionEnd = s + 2;
        wbRuntime.editBuf = el.value;
        wbRuntime.dirty = true;
        wbSyncDirtyBadge();
        wbSyncIdeDom({ skipParse: true });
        wbScheduleIdeParse();
        return;
      }
      if (ev.key === 'Enter' && el && !modK && !ev.altKey) {
        const s = el.selectionStart | 0;
        const e = el.selectionEnd | 0;
        const v = el.value || '';
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        const lineBefore = v.slice(ls, s);
        const indent = (window.S88Spl && typeof window.S88Spl.nextIndent === 'function')
          ? window.S88Spl.nextIndent(lineBefore)
          : (lineBefore.match(/^\s*/)?.[0] || '');
        if (indent) {
          ev.preventDefault();
          el.value = v.slice(0, s) + '\n' + indent + v.slice(e);
          el.selectionStart = el.selectionEnd = s + 1 + indent.length;
          wbRuntime.editBuf = el.value;
          wbRuntime.dirty = true;
          wbSyncDirtyBadge();
          wbSyncIdeDom({ skipParse: true });
          wbScheduleIdeParse();
          return;
        }
      }
      if (ev.key === 'Escape') {
        ev.preventDefault();
        if (wbRuntime.xref) {
          wbRuntime.xref = null;
          scheduleRender();
        } else {
          if (el && el.blur) el.blur();
          ui.wb_pane = 3;
          scheduleRender();
        }
      }
      return;
    }
    case 'wb_do_it': {
      wbRunDoIt();
      return;
    }
    case 'wb_jump_line': {
      const target = Math.max(1, Number(act.line) || 1);
      if (ui.wb_view_mode === 'method') {
        const m = wbGetActiveMethod();
        if (m && m.kind !== 'cmd') {
          const start1 = (m.docStartLine || 0) + 1;
          const end1 = start1 + String(wbRuntime.editBuf || '').split('\n').length - 1;
          if (target < start1 || target > end1) {
            ui.wb_view_mode = 'full';
            wbRuntime.editBuf = wbComputeEditBuf();
            scheduleRender();
            wbScrollEditorToLine(target);
            return;
          }
          wbScrollEditorToLine(target - start1 + 1);
          return;
        }
      }
      wbScrollEditorToLine(target);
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
      if (isSongCat(cat)) { openSongSpl(libName, ui.wb_sel_name || libName, false); return; }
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
      if ((cat === 'spllib' || cat === 'patches' || cat === 'instruments' || cat === 'voices' || cat === 'studios' || cat === 'racks' || cat === 'pictures') && window.S88Spl && window.S88Spl.parse) {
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
      if (isSongCat(cat) && window.S88Songs.edited(libName)) {
        window.S88Songs.original(libName).then(txt => {
          window.S88Songs.keep(libName, null);
          if (ui.wb_sel_id === libName) wbApplyLoadedSource(txt, cat, libName, { whole: true, msg: 'The original is back. RUN / OPEN loads it' });
        }).catch(e => { wbRuntime.err = String(e.message || e); scheduleRender(); });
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
        name: act.name || (hitItem ? hitItem.name : (lib + '.spl')),
        path: act.path || (hitItem ? hitItem.path : ('spl/libraries/' + lib + '.spl')),
        kind: cat,
        methodId: act.methodId || '',
        line: act.line || 0,
        keepXref: true,
      }, null, null);
      return;
    }
    case 'wb_copy_code': {
      const txt = String(wbRuntime.editBuf || wbRuntime.code || '');
      if (!txt) {
        wbRuntime.err = 'Nothing to copy';
        wbRuntime.msg = '';
        scheduleRender();
        return;
      }
      const nLines = txt.split('\n').length;
      const doneMsg = 'Copied ' + nLines + ' line' + (nLines === 1 ? '' : 's') + ' (' + txt.length + ' chars)';
      const fallbackCopy = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = txt;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          ta.style.top = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok) {
            wbRuntime.msg = doneMsg;
            wbRuntime.err = '';
            showS88Toast(doneMsg);
          } else {
            wbRuntime.err = 'Clipboard unavailable in this browser context';
            wbRuntime.msg = '';
          }
        } catch (err) {
          wbRuntime.err = 'Copy failed: ' + String(err && err.message || err);
          wbRuntime.msg = '';
        }
        scheduleRender();
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(txt)
          .then(() => {
            wbRuntime.msg = doneMsg;
            wbRuntime.err = '';
            showS88Toast(doneMsg);
            scheduleRender();
          })
          .catch(() => fallbackCopy());
      } else {
        fallbackCopy();
      }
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
      const v = clamp(Math.round(act.out != null ? Number(act.out) : (Number(el && el.value) || 0)), 0, 4);
      curG[idx].out = (v === 0 || v > idx + 1) ? v : 0;
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' CASCADE' });
      scheduleRender();
      return;
    }
    case 'sub_field': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      const v = Number(el.value);
      curG[idx][act.field] = v;
      syncMirroredSliders('m-sub-' + idx + '-' + act.field, v);
      const ops = [O.set(['groups'], curG)];
      if (act.quiet) dispatchQuiet(ops, { label: 'SUB ' + (idx + 1) + ' ' + act.field.toUpperCase(), merge: 'sub:' + idx + ':' + act.field });
      else Doc.dispatch(ops, { label: 'SUB ' + (idx + 1) + ' ' + act.field.toUpperCase(), merge: 'sub:' + idx + ':' + act.field });
      return;
    }
    case 'sub_send': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      if (!Array.isArray(curG[idx].sends)) curG[idx].sends = [0, 0, 0];
      const sidx = act.sidx | 0;
      const v = clamp(Number(el.value) || 0, 0, 100);
      curG[idx].sends[sidx] = v;
      syncMirroredSliders('m-subsnd-' + idx + '-' + sidx, v);
      const ops = [O.set(['groups'], curG)];
      if (act.quiet) dispatchQuiet(ops, { label: 'SUB ' + (idx + 1) + ' SEND', merge: 'sub:' + idx + ':s' + act.sidx });
      else Doc.dispatch(ops, { label: 'SUB ' + (idx + 1) + ' SEND', merge: 'sub:' + idx + ':s' + act.sidx });
      return;
    }
    case 'sub_ins_add': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      if (!Array.isArray(curG[idx].inserts)) curG[idx].inserts = [];
      if (curG[idx].inserts.length >= 3) {
        showS88Toast('Max 3 insert FX per bus');
        return;
      }
      const tp = String(act.type || (el && el.value) || 'COMPRESSOR');
      if (tp === 'OFF') return;
      const nextIns = M.insert ? M.insert({ type: tp }) : { type: tp, on: 1, mix: 100, mode: 0, steps: 0xFFFF, p: [50, 50, 50, 50] };
      curG[idx].inserts.push(nextIns);
      Doc.dispatch([O.set(['groups'], curG)], { label: 'BUS ' + (idx + 1) + ' ADD ' + tp });
      showS88Toast('Added ' + tp + ' to ' + (curG[idx].name || ('SUB ' + (idx + 1))));
      scheduleRender();
      return;
    }
    case 'sub_ins_remove': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      const slot = clamp(Number(act.slot) || 0, 0, 2);
      if (!curG[idx] || !Array.isArray(curG[idx].inserts) || slot >= curG[idx].inserts.length) return;
      const oldType = (curG[idx].inserts[slot] && curG[idx].inserts[slot].type) || 'FX';
      curG[idx].inserts.splice(slot, 1);
      Doc.dispatch([O.set(['groups'], curG)], { label: 'BUS ' + (idx + 1) + ' REMOVE ' + oldType });
      scheduleRender();
      return;
    }
    case 'sub_ins_type': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      const slot = clamp(Number(act.slot) || 0, 0, 2);
      if (!curG[idx]) return;
      if (!Array.isArray(curG[idx].inserts)) curG[idx].inserts = [];
      const tp = String((el && el.value) || act.type || 'OFF');
      if (tp === 'OFF') {
        if (slot < curG[idx].inserts.length) curG[idx].inserts.splice(slot, 1);
      } else {
        const nextIns = M.insert ? M.insert({ type: tp }) : { type: tp, on: 1, mix: 100, mode: 0, steps: 0xFFFF, p: [50, 50, 50, 50] };
        if (slot < curG[idx].inserts.length) curG[idx].inserts[slot] = nextIns;
        else curG[idx].inserts.push(nextIns);
      }
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' ' + tp });
      scheduleRender();
      return;
    }
    case 'sub_ins_mix': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      const slot = clamp(Number(act.slot) || 0, 0, 2);
      if (!curG[idx] || !Array.isArray(curG[idx].inserts) || !curG[idx].inserts[slot]) return;
      curG[idx].inserts[slot].mix = clamp(Math.round(Number(el.value) || 0), 0, 100);
      const ops = [O.set(['groups'], curG)];
      if (act.quiet) dispatchQuiet(ops, { label: 'SUB ' + (idx + 1) + ' FX MIX', merge: 'sub:' + idx + ':s' + slot + ':mix' });
      else Doc.dispatch(ops, { label: 'SUB ' + (idx + 1) + ' FX MIX', merge: 'sub:' + idx + ':s' + slot + ':mix' });
      return;
    }
    case 'sub_ins_toggle': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      const slot = clamp(Number(act.slot) || 0, 0, 2);
      if (!curG[idx] || !Array.isArray(curG[idx].inserts) || !curG[idx].inserts[slot]) return;
      const onNow = curG[idx].inserts[slot].on !== 0 && curG[idx].inserts[slot].on !== false;
      curG[idx].inserts[slot].on = onNow ? 0 : 1;
      Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FX ' + (onNow ? 'OFF' : 'ON') });
      scheduleRender();
      return;
    }
    case 'sub_ins_param': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      const slot = clamp(Number(act.slot) || 0, 0, 2);
      if (!curG[idx] || !Array.isArray(curG[idx].inserts) || !curG[idx].inserts[slot]) return;
      const ins = curG[idx].inserts[slot];
      if (!Array.isArray(ins.p)) ins.p = [50, 50, 50, 50];
      ins.p[act.param | 0] = Math.round(Number(el.value) || 0);
      const ops = [O.set(['groups'], curG)];
      if (act.quiet) dispatchQuiet(ops, { label: 'SUB FX PARAM', merge: 'sub:' + idx + ':s' + slot + ':p' + (act.param | 0) });
      else Doc.dispatch(ops, { label: 'SUB FX PARAM', merge: 'sub:' + idx + ':s' + slot + ':p' + (act.param | 0) });
      return;
    }
    case 'sub_fb_loop': {
      const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
      const idx = act.idx | 0;
      if (!curG[idx]) return;
      const v = clamp(Math.round(Number(el.value) || 0), 0, 100);
      curG[idx].fbLoop = v;
      syncMirroredSliders('m-subfb-' + idx, v);
      if (act.quiet) dispatchQuiet([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FB LIM', merge: 'sub:' + idx + ':fb' });
      else Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FB LIM', merge: 'sub:' + idx + ':fb' });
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


    // Redesigned Mix Tab actions
    case 'mix_track_level': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      syncMirroredSliders('m-trlvl-' + act.track, v);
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
      syncMirroredSliders('m-trpan-' + act.track, v);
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
      syncMirroredSliders('m-trwid-' + act.track, v);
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
      syncMirroredSliders('m-trsnd-' + act.track + '-' + act.send, v);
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
    case 'pad_toggle_mute': {
      const ti = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks[ti];
      if (!tr) return;
      const next = (tr.padMute | 0) ^ (1 << pi);
      Doc.dispatch([O.set(['tracks', ti, 'padMute'], next)], { label: 'PAD MUTE' });
      scheduleRender();
      return;
    }
    case 'pad_toggle_solo': {
      const ti = clamp(Number(act.track) || 0, 0, Math.max(0, s.tracks.length - 1));
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks[ti];
      if (!tr) return;
      const next = (tr.padSolo | 0) ^ (1 << pi);
      Doc.dispatch([O.set(['tracks', ti, 'padSolo'], next)], { label: 'PAD SOLO' });
      scheduleRender();
      return;
    }
    case 'pad_strip_field': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi]) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      const fld = String(act.field || 'level');
      const rawV = act.value != null ? Number(act.value) : Number(el && el.value);
      if (fld === 'level') stp.level = clamp(Math.round(rawV), 0, 127);
      else if (fld === 'pan') stp.pan = clamp(Math.round(rawV), -100, 100);
      const ops = [O.set(['tracks', ti, 'kit', pi, 'strip'], stp)];
      if (act.quiet) dispatchQuiet(ops, { label: 'PAD ' + fld.toUpperCase(), merge: 'pad:' + fld + ':' + ti + ':' + pi });
      else Doc.dispatch(ops, { label: 'PAD ' + fld.toUpperCase(), merge: 'pad:' + fld + ':' + ti + ':' + pi });
      return;
    }
    case 'pad_strip_send': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const si = clamp(Number(act.send) || 0, 0, 2);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi]) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      const rawV = act.value != null ? Number(act.value) : Number(el && el.value);
      stp.sends[si] = clamp(Math.round(rawV), 0, 100);
      const ops = [O.set(['tracks', ti, 'kit', pi, 'strip'], stp)];
      if (act.quiet) dispatchQuiet(ops, { label: 'PAD SEND', merge: 'pad:snd:' + ti + ':' + pi + ':' + si });
      else Doc.dispatch(ops, { label: 'PAD SEND', merge: 'pad:snd:' + ti + ':' + pi + ':' + si });
      return;
    }
    case 'pad_eq_toggle': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi]) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      const eq = Object.assign({ cut: 0 }, defEq, stp.eq || {});
      eq.on = eq.on === 0 || eq.on === false ? 1 : 0;
      stp.eq = eq;
      Doc.dispatch([O.set(['tracks', ti, 'kit', pi, 'strip'], stp)], { label: 'PAD EQ' });
      scheduleRender();
      return;
    }
    case 'pad_eq_flat': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi]) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      stp.eq = Object.assign({ on: 1, cut: 0 }, defEq);
      Doc.dispatch([O.set(['tracks', ti, 'kit', pi, 'strip'], stp)], { label: 'FLAT PAD EQ' });
      scheduleRender();
      return;
    }
    case 'pad_ins_type': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi]) return;
      const ft = String(act.type != null ? act.type : (el && el.value) || 'OFF');
      const stp = defaultPadStrip(tr.kit[pi].strip);
      stp.insert = (ft === 'OFF' || !ft) ? null : (M.insert ? M.insert({ type: ft }) : { type: ft, p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100, mode: 0, on: 1 });
      Doc.dispatch([O.set(['tracks', ti, 'kit', pi, 'strip'], stp)], { label: 'PAD INSERT ' + ft });
      scheduleRender();
      return;
    }
    case 'pad_ins_toggle': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi] || !tr.kit[pi].strip || !tr.kit[pi].strip.insert) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      stp.insert.on = stp.insert.on === 0 || stp.insert.on === false ? 1 : 0;
      Doc.dispatch([O.set(['tracks', ti, 'kit', pi, 'strip'], stp)], { label: 'TOGGLE PAD FX' });
      scheduleRender();
      return;
    }
    case 'pad_ins_remove': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi]) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      stp.insert = null;
      Doc.dispatch([O.set(['tracks', ti, 'kit', pi, 'strip'], stp)], { label: 'REMOVE PAD FX' });
      scheduleRender();
      return;
    }
    case 'pad_ins_mix': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi] || !tr.kit[pi].strip || !tr.kit[pi].strip.insert) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      stp.insert.mix = clamp(Math.round(Number(el && el.value)), 0, 100);
      const ops = [O.set(['tracks', ti, 'kit', pi, 'strip'], stp)];
      if (act.quiet) dispatchQuiet(ops, { label: 'PAD FX MIX', merge: 'pad:imix:' + ti + ':' + pi });
      else Doc.dispatch(ops, { label: 'PAD FX MIX', merge: 'pad:imix:' + ti + ':' + pi });
      return;
    }
    case 'pad_ins_param': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi] || !tr.kit[pi].strip || !tr.kit[pi].strip.insert) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      if (!Array.isArray(stp.insert.p)) stp.insert.p = [50, 50, 50, 50];
      stp.insert.p[clamp(Number(act.idx) || 0, 0, 7)] = Math.round(Number(el && el.value));
      const ops = [O.set(['tracks', ti, 'kit', pi, 'strip'], stp)];
      if (act.quiet) dispatchQuiet(ops, { label: 'PAD FX PARAM', merge: 'pad:ip:' + ti + ':' + pi + ':' + act.idx });
      else Doc.dispatch(ops, { label: 'PAD FX PARAM', merge: 'pad:ip:' + ti + ':' + pi + ':' + act.idx });
      return;
    }
    case 'pad_ins_mode': {
      const ti = Number(act.track);
      const pi = clamp(Number(act.pad) || 0, 0, 7);
      const tr = s.tracks && s.tracks[ti];
      if (!tr || !tr.kit || !tr.kit[pi] || !tr.kit[pi].strip || !tr.kit[pi].strip.insert) return;
      const stp = defaultPadStrip(tr.kit[pi].strip);
      const rawV = act.value != null ? act.value : (el ? el.value : 0);
      stp.insert.mode = Math.max(0, Math.round(Number(rawV) || 0));
      Doc.dispatch([O.set(['tracks', ti, 'kit', pi, 'strip'], stp)], { label: 'PAD FX MODE' });
      scheduleRender();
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
    case 'mix_ins_add': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const list = insertsWith(tr.inserts, firstEmptyInsert(tr.inserts), 'COMPRESSOR');
      if (!list) return;
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'ADD INSERT' });
      return;
    }
    case 'mix_ins_remove': {
      const tr = s.tracks[act.track];
      const list = tr && insertsWith(tr.inserts, act.slot, 'OFF');
      if (!list) return;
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
      const list = tr && insertsWith(tr.inserts, act.slot, el.value);
      if (!list) return;
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: el.value === 'OFF' ? 'REMOVE INSERT' : 'INSERT ' + el.value });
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
      const rawV = act.value != null ? act.value : (el ? el.value : 0);
      list[act.slot].mode = Math.max(0, Math.round(Number(rawV) || 0));
      Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'INSERT MODE' });
      scheduleRender();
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
      syncMirroredSliders('m-fx-' + act.idx + '-' + act.field, v);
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
      syncMirroredSliders('m-mx-' + act.field, v);
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { consoleDrive: 0, consoleOn: 1, gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur[act.field] = v;
      const ops = [O.set(['mix'], cur)];
      if (act.quiet) dispatchQuiet(ops, { label: 'MASTER BUS', merge: 'mix:bus:' + act.field });
      else Doc.dispatch(ops, { label: 'MASTER BUS', merge: 'mix:bus:' + act.field });
      return;
    }
    case 'mix_reset_master': {
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { consoleDrive: 0, consoleOn: 1, gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
      Doc.dispatch([O.set(['mix'], defMix), O.set(['master'], 85)], { label: 'RESET MASTER MIX' });
      return;
    }
    case 'mix_console_auto': {
      const scope = String(act.scope || 'track');
      const idx = Math.max(0, act.idx | 0);
      const param = String(act.param || 'level');
      const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
      const match = cur.find(l => {
        if (!l || !l.target) return false;
        const lm = l.target.module || '';
        if (scope === 'track') return lm === '' && (l.target.track | 0) === idx && l.target.param === param;
        return lm === scope && (l.target.k | 0) === idx && l.target.param === param;
      });
      if (match) {
        match.on = (match.on === 0 || match.on === false) ? 1 : 0;
        Doc.dispatch([O.set(['automation'], cur)], { label: 'TOGGLE MIX AUTO' });
        return;
      }
      const defs = {
        level: { lo: 0, hi: 100, lbl: 'VOL' },
        pan: { lo: -100, hi: 100, lbl: 'PAN' },
        width: { lo: 0, hi: 200, lbl: 'WIDTH' },
        sendA: { lo: 0, hi: 100, lbl: 'FX1' },
        sendB: { lo: 0, hi: 100, lbl: 'FX2' },
        sendC: { lo: 0, hi: 100, lbl: 'FX3' },
        bus_level: { lo: 0, hi: 100, lbl: 'LVL' },
        bus_pan: { lo: -100, hi: 100, lbl: 'PAN' },
        send_ret: { lo: 0, hi: 100, lbl: 'RET' },
        send_feed: { lo: 0, hi: 100, lbl: 'FEED' },
        master: { lo: 0, hi: 100, lbl: 'OUT' },
        glue: { lo: 0, hi: 100, lbl: 'GLUE' },
        tape: { lo: 0, hi: 100, lbl: 'TAPE' },
        consoleDrive: { lo: 0, hi: 100, lbl: 'DRIVE' },
        gain: { lo: -24, hi: 24, lbl: 'GAIN' },
        ceiling: { lo: -12, hi: 0, lbl: 'CEIL' },
      };
      const d = defs[param] || { lo: 0, hi: 100, lbl: param.toUpperCase() };
      const mx = s.mix || {};
      let srcName = 'MASTER';
      let curVal = d.lo + (d.hi - d.lo) * 0.5;
      if (scope === 'track') {
        const tr = s.tracks && s.tracks[idx];
        srcName = (tr && tr.name) ? tr.name : ('T' + (idx + 1));
        if (tr) {
          if (param === 'level') curVal = tr.level ?? 80;
          else if (param === 'pan') curVal = tr.pan ?? 0;
          else if (param === 'width') curVal = tr.width ?? 100;
          else if (param === 'sendA') curVal = (tr.sends && tr.sends[0]) ?? 0;
          else if (param === 'sendB') curVal = (tr.sends && tr.sends[1]) ?? 0;
          else if (param === 'sendC') curVal = (tr.sends && tr.sends[2]) ?? 0;
        }
      } else if (scope === 'bus') {
        const gp = s.groups && s.groups[idx];
        srcName = (gp && gp.name) ? gp.name : ('SUB' + (idx + 1));
        if (gp) curVal = param === 'bus_pan' ? (gp.pan ?? 0) : (gp.level ?? 80);
      } else if (scope === 'send') {
        const fx = s.fx && s.fx[idx];
        srcName = (fx && fx.type && fx.type !== 'OFF') ? String(fx.type) : ('FX' + (idx + 1));
        if (fx) curVal = param === 'send_feed' ? (fx.feed ?? 0) : (fx.ret ?? 70);
      } else {
        if (param === 'master') curVal = s.master ?? 85;
        else curVal = mx[param] ?? curVal;
      }
      const norm0 = clamp((Number(curVal) - d.lo) / Math.max(1e-6, d.hi - d.lo), 0.05, 0.95);
      const norm1 = norm0 > 0.7 ? clamp(norm0 - 0.12, 0.05, 0.95) : clamp(norm0 + 0.12, 0.05, 0.95);
      const bars = Math.max(1, totalSongBars(s));
      const shortSrc = String(srcName).toUpperCase().slice(0, 12);
      const laneLbl = (shortSrc + ' ' + d.lbl).slice(0, 24);
      const laneName = (shortSrc + ' ' + d.lbl).slice(0, 32);
      cur.push({
        id: 'm' + (cur.length + 1) + '_' + Math.floor(Math.random() * 999),
        name: laneName,
        target: {
          track: scope === 'track' ? clamp(idx, 0, 15) : 0,
          module: scope === 'track' ? '' : scope,
          k: scope === 'track' ? 0 : clamp(idx, 0, 3),
          param,
          label: laneLbl,
          lo: d.lo,
          hi: d.hi,
        },
        mode: 'override',
        on: 1,
        points: cleanAutoPoints([
          { bar: 0, val: norm0, curve: 'linear' },
          { bar: Math.min(4, bars), val: norm1, curve: 'linear' },
        ]),
      });
      Doc.dispatch([O.set(['automation'], cur)], { label: 'ADD MIX AUTO' });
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
      const pIdx = act.prog_idx != null ? Number(act.prog_idx) : Number(el && el.value);
      const sc = E.sceneOf(s, act.sec);
      const pr = s.progs[pIdx];
      if (!sc || !pr) return;
      const scIdx = s.scenes.findIndex(x => x.id === sc.id);
      if (scIdx >= 0 && Doc.dispatch([O.set(['scenes', scIdx, 'prog'], pr.id)], { label: 'SCENE PROGRESSION' })) {
        if (ui.chord_pop) { ui.chord_pop.prog_idx = pIdx; ui.chord_pop.sel = pr.chords.length ? 0 : -1; }
      }
      return;
    }
    case 'cof_apply_all_scenes': {
      const pIdx = act.prog_idx != null ? Number(act.prog_idx) : (ui.chord_pop ? ui.chord_pop.prog_idx : 0);
      const pr = s.progs && s.progs[pIdx];
      if (!pr || !Array.isArray(s.scenes)) return;
      const ops = s.scenes.map((_, si) => O.set(['scenes', si, 'prog'], pr.id));
      if (ops.length) Doc.dispatch(ops, { label: 'APPLY PROGRESSION TO ALL SCENES' });
      return;
    }
    case 'cof_set_scale': {
      if (act.scale && M.SCALES && M.SCALES[act.scale]) modulateSong(s.key || 0, act.scale);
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
      if (ch) previewChord(ch, act.prog_idx, act.idx);
      scheduleRender();
      return;
    }
    case 'cof_set_q': updateChordAt(act.prog_idx, act.idx, { q: act.q != null ? String(act.q) : (el ? el.value : 'MAJ') }); return;
    case 'cof_cycle_inv': {
      const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
      if (!ch) return;
      const tones = (M.CHORD_TONES && ch.q && M.CHORD_TONES[ch.q]) || (H.intervals ? H.intervals(ch.q) : [0, 4, 7]);
      const maxInv = Math.max(2, Math.min(3, tones.length - 1));
      const nextInv = act.inv != null ? clamp(Number(act.inv), 0, maxInv) : ((ch.inv || 0) + 1) % (maxInv + 1);
      updateChordAt(act.prog_idx, act.idx, { inv: nextInv, voicing: null }, 'CHORD INVERSION');
      return;
    }
    case 'cof_toggle_add_bass': {
      const pr = s.progs && s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (!ch) return;
      const updated = Object.assign({}, ch);
      if (updated.addBass) delete updated.addBass;
      else updated.addBass = 1;
      const next = pr.chords.slice();
      next[act.idx] = updated;
      if (setProgChords(act.prog_idx, next, 'ADD BASS')) previewChord(updated, act.prog_idx, act.idx);
      return;
    }
    case 'cof_set_bass': {
      const pr = s.progs && s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (!ch) return;
      const updated = Object.assign({}, ch);
      if (!act.bass) delete updated.bass;
      else updated.bass = String(act.bass);
      const next = pr.chords.slice();
      next[act.idx] = updated;
      if (setProgChords(act.prog_idx, next, 'SLASH BASS')) previewChord(updated, act.prog_idx, act.idx);
      return;
    }
    case 'cof_set_pedal': {
      const pr = s.progs && s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (!ch) return;
      const updated = Object.assign({}, ch);
      if (!act.note) {
        delete updated.pedal;
      } else {
        const curSpan = (ch.pedal && ch.pedal.span) ? (ch.pedal.span | 0) : Math.min(4, Math.max(1, pr.chords.length - act.idx));
        const span = Math.max(1, Math.min(16, act.span != null ? (act.span | 0) : curSpan));
        updated.pedal = { note: String(act.note), span };
      }
      const next = pr.chords.slice();
      next[act.idx] = updated;
      if (setProgChords(act.prog_idx, next, 'PEDAL BASS')) previewChord(updated, act.prog_idx, act.idx);
      return;
    }
    case 'cof_clear_voicing': {
      const pr = s.progs && s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (!ch) return;
      const updated = Object.assign({}, ch);
      delete updated.voicing;
      const next = pr.chords.slice();
      next[act.idx] = updated;
      if (setProgChords(act.prog_idx, next, 'AUTO VOICING')) previewChord(updated, act.prog_idx, act.idx);
      return;
    }
    case 'cof_set_voicing': {
      const pr = s.progs && s.progs[act.prog_idx];
      const ch = pr && pr.chords[act.idx];
      if (!ch || !Array.isArray(act.notes)) return;
      const patch = H.voicingOf ? H.voicingOf(ch, act.notes, s) : { voicing: null };
      const updated = Object.assign({}, ch, patch);
      if (patch.voicing === null) delete updated.voicing;
      const next = pr.chords.slice();
      next[act.idx] = updated;
      if (setProgChords(act.prog_idx, next, 'EDIT VOICING')) previewChord(updated, act.prog_idx, act.idx);
      return;
    }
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
    case 'guide_close': closeGuide(!!act.keep && !!(ui.guide && ui.guide.touched)); return; // (opened and closed again: your song is as it was)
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

    // Pro Note-by-Note Motif Composer
    case 'pro_close': closePro(!!act.keep && !!(ui.pro && ui.pro.touched)); return;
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
      proRuntime.genreSong.key = mod(Number(act.key != null ? act.key : el.value), 12);
      await syncProLiveSong();
      return;
    }
    case 'pro_set_scale': {
      if (!ui.pro || !proRuntime || !proRuntime.genreSong) return;
      proRuntime.genreSong.scale = String(act.scale != null ? act.scale : el.value);
      await syncProLiveSong();
      return;
    }
    case 'pro_set_prog': {
      if (!ui.pro || !proRuntime || !proRuntime.genreSong) return;
      const idx = Number(act.idx != null ? act.idx : (el ? el.value : 0));
      const opt = proRuntime.progOptions[idx];
      if (!opt) return;
      ui.pro.prog_idx = idx;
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
    case 'pro_set_dur': { if (ui.pro) { ui.pro.note_dur = clamp(Number(act.dur != null ? act.dur : el.value), 1, 8); scheduleRender(); } return; }
    case 'pro_toggle_scale_only': { if (ui.pro) { ui.pro.scale_only = !ui.pro.scale_only; scheduleRender(); } return; }
    case 'pro_clear_motif': {
      if (!ui.pro || !proRuntime) return;
      const role = act.role || 'lead';
      if (Array.isArray(proRuntime.motifs[role])) proRuntime.motifs[role] = [];
      await syncProLiveSong();
      return;
    }
    case 'pro_set_note': {
      if (!ui.pro || !proRuntime) return;
      const list = proRuntime.motifs[act.role];
      if (!Array.isArray(list)) return;
      const sPos = clamp(Number(act.step) || 0, 0, 15);
      const dur = clamp(Number(act.dur) || 1, 1, 16 - sPos);
      // Remove overlapping note at same pitch & start
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].n === act.pitch && sPos >= list[i].s && sPos < list[i].s + (list[i].l || 1)) {
          list.splice(i, 1);
        }
      }
      list.push({ s: sPos, n: act.pitch, l: dur, v: 108 });
      list.sort((a, b) => a.s - b.s || a.n - b.n);
      await syncProLiveSong();
      return;
    }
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
      const role = act.role || 'lead';
      const tIdx = proRuntime.roleTracks[role];
      proRuntime.motifs[role] = extractGenreBar1Motif(proRuntime.genreSong, tIdx, role === 'drums');
      await syncProLiveSong();
      return;
    }
    case 'pro_starter': {
      if (!proRuntime || !proRuntime.genreSong) return;
      const gs = proRuntime.genreSong;
      const role = act.role || 'lead';
      const style = act.style || act.kind || 'arp';
      proRuntime.motifs[role] = await SPL.proStarterMotif(role, gs.key || 0, gs.scale || 'MAJOR', style);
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
      proRuntime.sections[act.sec].rec[act.role] = String(act.recipe != null ? act.recipe : el.value);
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
    case 'tf_close': ui.tf = null; scheduleRender(); return;
    case 'tf_set_track': { if (!ui.tf) return; ui.tf.track = act.track; ui.tf.flash = ''; tfRuntime.customSplDirty = false; await refreshTfView(true); return; }
    case 'tf_toggle_play': {
      if (isPlaying()) { stopPlayback(); scheduleRender(); }
      else { playFromBar((tfRuntime.view && tfRuntime.view.start_bar) || 0); scheduleRender(); }
      return;
    }
    case 'tf_edit_notes': { if (!ui.tf) return; const secI = ui.tf.sec, trkI = ui.tf.track; ui.tf = null; openCellEditor(secI, trkI); return; }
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

    // Home SPL Inspector (live hot-reload any home page .spl library!)
    case 'toggle_style_pop': {
      ui.style_open = !ui.style_open;
      scheduleRender();
      return;
    }
    case 'style_set': {
      const k = String(act.key || '');
      if (!k) return;
      if (!ui.style_prefs || typeof ui.style_prefs !== 'object') ui.style_prefs = Object.assign({}, DEFAULT_STYLE_PREFS);
      const rawVal = act.value != null ? act.value : (el ? el.value : null);
      if (k === 'fillAlpha') ui.style_prefs.fillAlpha = clamp(Math.round(Number(rawVal) || 36), 20, 75);
      else if (k === 'fxVisH') ui.style_prefs.fxVisH = clamp(Math.round(Number(rawVal) || 56), 38, 84);
      else if (k === 'theme' || k === 'lines' || k === 'density' || k === 'fxLook') ui.style_prefs[k] = String(rawVal || DEFAULT_STYLE_PREFS[k]);
      applyCoreStylePrefs(ui.style_prefs, true);
      if (!act.quiet) scheduleRender();
      return;
    }
    case 'style_reset': {
      ui.style_prefs = Object.assign({}, DEFAULT_STYLE_PREFS);
      applyCoreStylePrefs(ui.style_prefs, true);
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
    case 'scope_mode': {
      const m = String(act.mode || 'dual');
      ui.scope_mode = ['dual', 'wave', 'spec', 'xy', 'quad'].includes(m) ? m : 'dual';
      if (window.S88Scope) window.S88Scope.state.mode = ui.scope_mode;
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'scope_cycle_mode': {
      const list = (window.S88Scope && window.S88Scope.MINI_MODES) || ['dual', 'wave', 'spec', 'xy'];
      const curIdx = list.indexOf(ui.scope_mode === 'quad' ? 'dual' : (ui.scope_mode || 'dual'));
      ui.scope_mode = list[(curIdx + 1) % list.length];
      if (window.S88Scope) window.S88Scope.state.mode = ui.scope_mode;
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'scope_time': {
      const t = String(act.time || 'auto');
      ui.scope_time = ['auto', '1cyc', '5ms', '20ms', 'beat'].includes(t) ? t : 'auto';
      if (window.S88Scope) window.S88Scope.state.timebase = ui.scope_time;
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'scope_ch': {
      const ch = String(act.ch || 'lr');
      ui.scope_ch = ['lr', 'ms', 'mono'].includes(ch) ? ch : 'lr';
      if (window.S88Scope) window.S88Scope.state.channel = ui.scope_ch;
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'scope_toggle_hold': {
      ui.scope_hold = !ui.scope_hold;
      const webS = window.S88Web;
      const snap = webS && typeof webS.masterScopeData === 'function' ? webS.masterScopeData() : null;
      if (window.S88Scope) window.S88Scope.setHold(ui.scope_hold, snap);
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'scope_toggle_persist': {
      ui.scope_persist = ui.scope_persist === false ? true : false;
      if (window.S88Scope) window.S88Scope.state.persist = ui.scope_persist;
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'scope_reset_peaks': {
      if (window.S88Scope) window.S88Scope.resetPeaks();
      _idleCanvasPainted = false;
      scheduleRender();
      return;
    }
    case 'toggle_scope_modal': {
      ui.scope_open = !ui.scope_open;
      _idleCanvasPainted = false;
      scheduleRender();
      if (ui.scope_open) requestAnimationFrame(() => updateLiveMetersAndVisuals(performance.now()));
      return;
    }
    case 'close_scope_modal': ui.scope_open = false; scheduleRender(); return;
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
    case 'vid_scene_bars_delta': {
      const vp = ensureVideoProject();
      if (!vp) return;
      const si = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
      vp.scenes[si].bars = clamp((vp.scenes[si].bars || 4) + (Number(act.delta) || 0), 1, 32);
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
    case 'vid_obj_add':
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
    case 'vid_toggle_sync': {
      ui.vid_sync_playhead = ui.vid_sync_playhead === false;
      saveUiStateSync();
      scheduleRender();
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
    const text = H.toText(M.song.progs[0].chords), opts = proRuntime.progOptions;
    let at = opts.findIndex(o => o.text === text);
    if (at < 0) at = opts.push({ name: 'Yours', text, chords: clone(M.song.progs[0].chords) }) - 1;
    ui.pro.prog_pick = at;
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

window.S88Kit.host((act, ev, el) => dispatchAction(act, ev, el));
window.S88Editors.host({ ui, song, Doc, E, dispatchAction, dispatchQuiet, previewNote, render: scheduleRender, ensurePattern: ensureEditorPattern, barSteps: () => getSongMeter(song()).barSteps });
let prevRenderedTree = null;
let renderInFlight = false;
let renderDirty = false;
let prevReplAssistVal = null;

async function renderNow() {
  if (!appEl || ui.suppressRender) return;
  if (!ui.ready || !song()) {
    prevRenderedTree = null;
    appEl.innerHTML = '<div class="loading">Starting Stellate 88 (SPL)…</div>';
    return;
  }
  if (renderInFlight) {
    renderDirty = true;
    return;
  }
  renderInFlight = true;
  try {
    const myGen = ++renderGen;
    const s = song();
    if (s.sections.length > 0) ui.selected_sec = clamp(ui.selected_sec, 0, s.sections.length - 1);
    else ui.selected_sec = 0;
    if (ui.zoom_row && String(ui.zoom_row).startsWith('track:')) {
      const zti = Number(String(ui.zoom_row).slice(6));
      if (!Number.isInteger(zti) || zti < 0 || zti >= (s.tracks ? s.tracks.length : 0)) ui.zoom_row = null;
    } else if (ui.zoom_row && String(ui.zoom_row).startsWith('pad:')) {
      const parts = String(ui.zoom_row).slice(4).split(':');
      const zti = Number(parts[0]);
      const zpi = Number(parts[1]);
      if (!Number.isInteger(zti) || zti < 0 || zti >= (s.tracks ? s.tracks.length : 0) || !Number.isInteger(zpi) || zpi < 0 || zpi > 7) ui.zoom_row = null;
    }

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

    const canPatchFrag = !!(prevRenderedTree && prevRenderedTree.t === 'frag' && tree && tree.t === 'frag' && appEl.childNodes.length > 0);
    const canPatch = canPatchFrag || !!(prevRenderedTree && appEl.firstChild && canPatchNode(prevRenderedTree, tree));
    let prevActive = null;
    let prevFocusId = null, prevSelStart = null, prevSelEnd = null, prevVal = null;
    let scrolls = null;
    if (!canPatch) {
      prevActive = document.activeElement;
      if (prevActive && appEl.contains(prevActive) && prevActive.id) {
        prevFocusId = prevActive.id;
        try {
          if (typeof prevActive.value === 'string') prevVal = prevActive.value;
          if (typeof prevActive.selectionStart === 'number') prevSelStart = prevActive.selectionStart;
          if (typeof prevActive.selectionEnd === 'number') prevSelEnd = prevActive.selectionEnd;
        } catch (e) {}
      }
      scrolls = {};
      for (const sel of ['.arrange-wrap', '.ne-body', '.ne-adj-scroll', '.raw-drawer-body']) {
        const node = appEl.querySelector(sel);
        if (node) scrolls[sel] = { l: node.scrollLeft, t: node.scrollTop };
      }
      const dom = mountNode(tree, false);
      appEl.innerHTML = '';
      if (dom) appEl.appendChild(dom);
      for (const [sel, pos] of Object.entries(scrolls)) {
        const node = appEl.querySelector(sel);
        if (node) { node.scrollLeft = pos.l; node.scrollTop = pos.t; }
      }
    } else if (canPatchFrag) {
      const oldCh = flattenVNodes(prevRenderedTree.ch);
      const newCh = flattenVNodes(tree.ch);
      const common = Math.min(oldCh.length, newCh.length);
      for (let i = 0; i < common; i++) {
        const childDom = appEl.childNodes[i];
        if (childDom) patchNode(childDom, oldCh[i], newCh[i], false);
        else {
          const fresh = mountNode(newCh[i], false);
          if (fresh) appEl.appendChild(fresh);
        }
      }
      for (let i = common; i < newCh.length; i++) {
        const fresh = mountNode(newCh[i], false);
        if (fresh) appEl.appendChild(fresh);
      }
      while (appEl.childNodes.length > newCh.length && appEl.lastChild) {
        appEl.removeChild(appEl.lastChild);
      }
    } else {
      patchNode(appEl.firstChild, prevRenderedTree, tree, false);
    }
    prevRenderedTree = tree;
    syncAddress();

    // Restore REPL / active element focus on full mount (or explicit pendingFocusId) and scroll REPL log to bottom
    const targetFocusId = pendingFocusId || (!canPatch ? prevFocusId : null);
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
    const wbAssistEl = document.getElementById('wb-repl-assist');
    if (wbAssistEl) {
      const curReplVal = String(ui.wb_repl_inp || '');
      if (!canPatch || prevReplAssistVal !== curReplVal) {
        prevReplAssistVal = curReplVal;
        updateReplAssist(false);
      }
    }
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
    if (ui.editor && ui.editor.reset_scroll_x) {
      ui.editor.reset_scroll_x = false;
      if (neBody) neBody.scrollLeft = 0;
      if (neAdjScroll) neAdjScroll.scrollLeft = 0;
    }
    let idleCanvasPainted = false;
    if (neBody && neAdjScroll && !neBody._s88ScrollSynced) {
      neBody._s88ScrollSynced = true;
      let syncRaf = 0;
      let syncTarget = null;
      const flushSync = () => {
        syncRaf = 0;
        if (syncTarget === 'body') neAdjScroll.scrollLeft = neBody.scrollLeft;
        else if (syncTarget === 'adj') neBody.scrollLeft = neAdjScroll.scrollLeft;
        syncTarget = null;
      };
      neBody.addEventListener('scroll', () => {
        if (syncTarget === 'adj') return;
        syncTarget = 'body';
        if (!syncRaf) syncRaf = requestAnimationFrame(flushSync);
      }, { passive: true });
      neAdjScroll.addEventListener('scroll', () => {
        if (syncTarget === 'body') return;
        syncTarget = 'adj';
        if (!syncRaf) syncRaf = requestAnimationFrame(flushSync);
      }, { passive: true });
    }
    _idleCanvasPainted = idleCanvasPainted;
    // Auto-fit & auto-scroll Note/Drum Editor when freshly opened
    if (neBody && ui.editor && ui.editor.just_opened) {
      ui.editor.just_opened = false;
      const sCur = song();
      const trCur = sCur && sCur.tracks && sCur.tracks[ui.editor.track];
      if (trCur) {
        const patCur = ui.editor.pat >= 0 && trCur.patterns && trCur.patterns[ui.editor.pat];
        const plenCur = patCur ? Math.max(1, patCur.len || 16) : Math.max(1, ui.editor.draft_len || getSongMeter(sCur).barSteps);
        if (ui.editor.auto_fit && neBody.clientWidth > 120) {
          const fitNow = computeEditorFit(trCur.mode === 3, plenCur);
          if (fitNow.step_w !== ui.editor.step_w || (trCur.mode === 3 && fitNow.row_h !== ui.editor.row_h)) {
            ui.editor.step_w = fitNow.step_w;
            if (trCur.mode === 3) ui.editor.row_h = fitNow.row_h;
            scheduleRender();
          }
        }
        if (trCur.mode !== 3) {
          let targetMidi = 60;
          if (patCur && Array.isArray(patCur.notes) && patCur.notes.length) {
            const pitches = patCur.notes.map(n => n.n | 0).sort((a, b) => a - b);
            targetMidi = pitches[Math.floor(pitches.length / 2)];
          }
          const targetRow = neBody.querySelector('.ne-row[data-pitch="' + targetMidi + '"]');
          if (targetRow) {
            neBody.scrollTop = Math.max(0, Math.round(targetRow.offsetTop - neBody.clientHeight * 0.45));
          } else {
            const rowY = 24 + (84 - clamp(targetMidi, 36, 84)) * (ui.editor.row_h || 24);
            neBody.scrollTop = Math.max(0, Math.round(rowY - neBody.clientHeight * 0.45));
          }
        }
      }
    }
    bindNeZoomGestures();
    // Stamp 16x16 authentic Stellate 88 pixel-art clipart icons onto track headers
    stampClipartIcons();
    if (ui.raw_drawer === 'score' || appEl.querySelector('.score-room')) hydrateScoreRoom();
    if (ui.editor) hydrateNoteEditorStaff();
    if (ui.arr_notation) hydrateArrangeNotation();
    if (ui.cof || ui.chord_pop || appEl.querySelector('.cof-modal')) hydrateHarmonyLab();
    if (ui.raw_drawer === 'sys' || ui.learn_open || appEl.querySelector('.sys-drawer, .wb-shell')) {
      hydrateLearnPreview();
      hydrateStudioLabs();
      hydrateWorkbenchWidgets();
      hydrateSysModules();
      hydrateSysEurorack();
      wbSyncIdeDom();
    }
    bindTimelineScrollShrink();
    bindAutoLanePointer();
    bindTempoPointer();
    bindVideoStagePointer();
    bindVecPadPointer();
    bindWavecubePointer();
    bindEqSvgPointer();
    bindSceneStretchPointer();
    if (!canPatch) {
      const phEl = document.getElementById('playhead');
      if (phEl) phEl._headW = 0;
    }
    if (window.S88GenreQual && window.S88GenreQual.bindGenreQualPointer) {
      window.S88GenreQual.bindGenreQualPointer({
        getActive: () => ui.gq_active || 'energy',
        setActive: qid => { ui.gq_active = qid; scheduleRender(); },
        getCurves: () => { ensureGenreQualState(song()); return gqRuntime.curves; },
        onCurveChange: (qid, pts, isFinal) => {
          ensureGenreQualState(song());
          gqRuntime.curves[qid] = pts;
          if (isFinal && ui.gq_live) applyGenreQualTransform();
          else scheduleRender();
        },
      });
    }
    if (ui.pro) hydrateProMotifBuilder();
    if (ui.guide) hydrateGuidePreviews();
    if (ui.viz_open) {
      ensureVizLoaded();
      ensureVseStarted();
    }
    if (ui.floppy_open) {
      paintFloppyPreview();
    }
  } finally {
    renderInFlight = false;
    if (renderDirty) {
      renderDirty = false;
      scheduleRender();
    }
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
          const patLen = Math.max(1, pat.len || 16);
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
  const bpmNow = (M.transport && M.transport.bpm) || (song() && song().bpm) || 120;
  const baseScrub = clamp(Number(ui.vid_scrub || 0), 0, 1);
  const vidScrubMod = evalTrackModDelta(globalLfoBanks['-4'], VID_LFO_BANK, 'VID SCRUB', bpmNow, (nowMs || performance.now()) * 0.001);
  const effScrub = vidScrubMod.hasRoute ? clamp(baseScrub + vidScrubMod.deltaNorm, 0, 1) : baseScrub;
  if (playing) {
    effBar = currentSongBarFloat();
  } else {
    const si = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
    let acc = 0;
    for (let k = 0; k < si; k++) acc += Math.max(1, (vp.scenes[k] && vp.scenes[k].bars) || 4);
    const scLen = Math.max(1, (vp.scenes[si] && vp.scenes[si].bars) || 4);
    effBar = acc + effScrub * scLen;
  }
  const lyricsState = extractSongLyrics(song(), effBar);

  const info = VE.renderFrame(vp, {
    nowMs,
    selScene: clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1),
    selObjId: full ? '' : ui.vid_sel_obj || '',
    scrubFrac: effScrub,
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
    if (cvs._lastArtIcon === id) return;
    const img = vizRuntime.icons.get(id) || vizRuntime.icons.get('synthesizer');
    if (!img) return;
    const g = cvs.getContext('2d');
    if (g) { g.clearRect(0, 0, 16, 16); g.putImageData(img, 0, 0); cvs._lastArtIcon = id; }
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

function bindScopeEvents() {
  const mini = document.getElementById('mini-scope-cvs');
  if (mini && !mini._s88Bound) {
    mini._s88Bound = true;
    mini.addEventListener('dblclick', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      dispatchAction({ do: 'toggle_scope_modal' });
    });
  }
  const big = document.getElementById('big-scope-cvs');
  if (big && !big._s88Bound) {
    big._s88Bound = true;
    big.addEventListener('pointermove', ev => {
      if (!window.S88Scope) return;
      const r = big.getBoundingClientRect();
      window.S88Scope.state.hover = { active: true, x: ev.clientX - r.left, y: ev.clientY - r.top, w: r.width, h: r.height };
      _idleCanvasPainted = false;
    });
    big.addEventListener('pointerleave', () => {
      if (!window.S88Scope) return;
      window.S88Scope.state.hover.active = false;
      _idleCanvasPainted = false;
    });
    big.addEventListener('dblclick', () => dispatchAction({ do: 'scope_toggle_hold' }));
  }
}

function drawMiniScope(scopeData, nowMs) {
  bindScopeEvents();
  const S = window.S88Scope;
  const s = song();
  const bpm = (M.transport && M.transport.bpm) || (s && s.bpm) || 120;
  const mix = M.status && M.status.mix;
  const mini = document.getElementById('mini-scope-cvs');
  const big = document.getElementById('big-scope-cvs');
  if (S) {
    S.state.mode = ui.scope_mode || 'dual';
    S.state.timebase = ui.scope_time || 'auto';
    S.state.channel = ui.scope_ch || 'lr';
    S.state.persist = ui.scope_persist !== false;
    const data = scopeData && !ArrayBuffer.isView(scopeData)
      ? scopeData
      : (scopeData ? { mono: scopeData, l: scopeData, r: scopeData, bins: null, sampleRate: 48000 } : null);
    let info = null;
    if (mini) info = S.render(mini, data, { compact: true, bpm, nowMs, mix });
    if (big && ui.scope_open) {
      info = S.render(big, data, { compact: false, bpm, nowMs, mix, info: ui.scope_mode === 'quad' ? null : info });
      if (info) S.updateModalTelemetry(info);
    }
    return;
  }
  if (!mini) return;
  const g = mini.getContext('2d');
  if (!g) return;
  const w = mini.width, h = mini.height;
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#D4D1C7';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, h * 0.5);
  g.lineTo(w, h * 0.5);
  g.stroke();
  const samples = scopeData && scopeData.mono ? scopeData.mono : scopeData;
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
    hlNum.className = 'cpu-kpi-val ' + (r ? cpuHeatClass(load) : '');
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

  // ---- Right Column: What the engine is running, part by part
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
  if (isdVxEl) isdVxEl.textContent = ch.activeVoices + ' vx';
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
    `${dspCards} effect unit(s) (${dspCards * 1536} cyc) · ${ch.dspInserts} ins · ${ch.dspSends}/3 sends`, 'chip');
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
  drawSiliconBoard(s, r, ch, nowMs);
}

function drawSiliconBoard(s, r, ch, nowMs) {
  const svg = document.getElementById('cpu-silicon-svg');
  if (!svg) return;
  const playing = isPlaying();
  const load = r ? cpuHostLoad(r) : 0;
  const peak = r ? cpuHostPeak(r) : 0;
  const bud = cpuMon.lastBudget || {};
  const romPct = bud.rom ? clamp((100 * (bud.romUsed || 0)) / Math.max(1, bud.rom), 0, 100) : 0;
  const ramCap = bud.ram || (ch.ex ? (8 << 20) : (2 << 20));
  const ramPct = clamp((100 * (bud.ramUsed || 0)) / Math.max(1, ramCap), 0, 100);
  const diskPct = bud.disk ? clamp((100 * (bud.diskUsed || 0)) / Math.max(1, bud.disk), 0, 100) : 0;
  const seqMs = r ? Math.max(0, (Number(r.total) || 0) - (cpuSum(r.voices) + cpuSum(r.inserts) + (Number(r.strips) || 0) + (Number(r.groups) || 0) + (Number(r.sends) || 0) + (Number(r.master) || 0))) : 0;
  const seqPct = r ? clamp((100 * seqMs) / Math.max(1, cpuWinMs(r)), 0, 100) : (playing ? 12 : 0);
  const nSub = (s && Array.isArray(s.groups)) ? s.groups.length : 0;
  const dspCards = 1 + nSub;
  const sr = (r && r.sampleRate) || (M.sampleRate ? M.sampleRate() : 48000);
  const blk = (r && r.block) || 128;
  const lr = M.masterLR || [0, 0];
  const vuL = clamp(Number(lr[0] || 0) * 140, 0, 100);
  const vuR = clamp(Number(lr[1] || 0) * 140, 0, 100);
  const heatCol = !r ? '#00A859' : (load >= 65 ? '#E52521' : (load >= 35 ? '#D99B00' : '#00A859'));
  const isdCol = ch.isdPct >= 85 ? '#E52521' : (ch.isdPct >= 60 ? '#D99B00' : '#1D5BFF');
  const tracks = (s && Array.isArray(s.tracks)) ? s.tracks : [];
  const bar = (x, y, w, h, pct, col) => {
    const fw = Math.round(clamp(pct, 0, 100) * (w - 2) / 100);
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="var(--rec)" stroke="var(--ink)" stroke-width="1.5"/>' +
      (fw > 0 ? '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="' + fw + '" height="' + (h - 2) + '" fill="' + col + '"/>' : '');
  };
  const chipFrame = (x, y, w, h, col, title, badge, darkText) => {
    const ink = darkText ? '#111111' : '#FFFFFF';
    const pins = [];
    for (let py = y + 32; py < y + h - 8; py += 16) {
      pins.push('<rect x="' + (x - 4) + '" y="' + py + '" width="4" height="5" fill="var(--ink)"/>');
      pins.push('<rect x="' + (x + w) + '" y="' + py + '" width="4" height="5" fill="var(--ink)"/>');
    }
    return pins.join('') +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="var(--surf)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="22" fill="' + col + '" stroke="var(--ink)" stroke-width="2"/>' +
      '<text x="' + (x + 8) + '" y="' + (y + 14.5) + '" font-size="10" font-weight="900" fill="' + ink + '">' + escHtml(title) + '</text>' +
      (badge ? '<text x="' + (x + w - 8) + '" y="' + (y + 14.5) + '" font-size="9" font-weight="900" text-anchor="end" fill="' + ink + '">' + escHtml(badge) + '</text>' : '');
  };
  const busWire = (id, d, live, col, lbl, lx, ly, speed) =>
    '<path d="' + d + '" class="cpu-bus-wire' + (live ? ' live' : '') + '"/>' +
    '<path d="' + d + '" class="cpu-bus-pulse' + (live ? ' active' : '') + '" stroke="' + col + '" data-pulse-speed="' + speed + '" data-pulse-id="' + id + '"/>' +
    '<text x="' + lx + '" y="' + ly + '" class="cpu-bus-lbl' + (live ? ' live' : '') + '" text-anchor="middle">' + escHtml(lbl) + '</text>';

  // Subtle schematic dot grid
  const dots = [];
  for (let gx = 20; gx < 1120; gx += 40) {
    for (let gy = 20; gy < 340; gy += 40) {
      dots.push('<rect x="' + gx + '" y="' + gy + '" width="2" height="2" fill="var(--line)"/>');
    }
  }

  // Orthogonal PCB signal traces (rendered behind chips)
  const seqLive = playing || ch.activeVoices > 0;
  const isdLive = ch.slots > 0 && (playing || ch.activeVoices > 0);
  const n9Live = ch.n9Instances > 0 && (playing || ch.coreFire.some(Boolean));
  const dspLive = (ch.dspInserts > 0 || ch.dspSends > 0) && playing;
  const mxaLive = ch.mxaUnmuted > 0 && (playing || vuL > 1 || vuR > 1);
  const vseLive = !!(ch.vse && ch.vse.active);

  const wires = [
    busWire('seq-isd', 'M 200 72 L 242 72', seqLive, '#FFB800', 'MIDI', 221, 66, 38),
    busWire('seq-n9',  'M 200 120 L 220 120 L 220 202 L 242 202', seqLive && ch.n9Instances > 0, '#7B2CBF', 'GATES', 221, 162, 34),
    busWire('mem-isd', 'M 200 220 L 228 220 L 228 110 L 242 110', isdLive, '#1D5BFF', 'WAV', 216, 214, 24),
    busWire('mem-vse', 'M 200 296 L 242 296', vseLive, '#0099CC', 'TEX', 221, 290, 28),
    busWire('isd-dsp', 'M 466 98 L 490 98 L 490 132 L 512 132', isdLive, '#1D5BFF', 'VOICES', 490, 91, 44),
    busWire('isd-dry', 'M 466 50 L 710 50 L 710 92 L 730 92', isdLive, '#00A859', 'DRY MIX BUS', 598, 44, 48),
    busWire('n9-dsp',  'M 466 196 L 512 196', n9Live, '#7B2CBF', 'NEURAL', 489, 190, 52),
    busWire('dsp-mxa', 'M 690 154 L 730 154', dspLive, '#0099CC', 'FX RET', 710, 148, 46),
    busWire('mxa-dac', 'M 894 154 L 934 154', mxaLive, '#00A859', 'L / R', 914, 148, 60),
    busWire('vse-dac', 'M 466 298 L 934 298', vseLive, '#0099CC', 'VSE-88 FRAME SYNC', 700, 292, 32),
  ].join('');

  // ---- Col 1: DMAOS · SEQ & MEM BUS
  const seqChip = chipFrame(14, 18, 186, 142, '#FFB800', 'DMAOS · SEQ', playing ? 'RUN' : 'IDLE', true) +
    '<circle cx="28" cy="54" r="5" fill="' + (playing ? '#00A859' : 'var(--mut)') + '" stroke="var(--ink)" stroke-width="1.5"/>' +
    '<text x="39" y="58" font-size="11" font-weight="900" fill="var(--ink)">' + (playing ? 'PLAYING' : 'STOPPED') + '</text>' +
    '<text x="190" y="58" font-size="10" font-weight="900" text-anchor="end" fill="var(--ink)">' + Math.round((s && s.bpm) || 120) + ' BPM</text>' +
    '<text x="24" y="84" font-size="9" font-weight="800" fill="var(--mut)">SEQ / MANGLES</text>' +
    '<text x="190" y="84" font-size="9" font-weight="900" text-anchor="end" fill="var(--ink)">' + cpuFmtPct(seqPct) + '</text>' +
    bar(24, 90, 166, 11, seqPct, '#FFB800') +
    '<text x="24" y="122" font-size="9" font-weight="800" fill="var(--mut)">TRACKS</text>' +
    '<text x="190" y="122" font-size="10" font-weight="900" text-anchor="end" fill="var(--ink)">' + tracks.length + ' TRK</text>' +
    '<text x="24" y="142" font-size="9" font-weight="800" fill="var(--mut)">ACTIVE VOICES</text>' +
    '<text x="190" y="142" font-size="10" font-weight="900" text-anchor="end" fill="var(--ink)">' + ch.activeVoices + ' VX</text>';

  const memChip = chipFrame(14, 184, 186, 138, '#222222', 'MEM BUS', ch.ex ? 'EXP' : 'STD', false) +
    '<text x="24" y="224" font-size="9" font-weight="800" fill="var(--mut)">ROM</text>' +
    '<text x="190" y="224" font-size="9" font-weight="900" text-anchor="end" fill="var(--ink)">' + escHtml(cpuFmtBytes(bud.romUsed || 0) + '/' + cpuFmtBytes(bud.rom || (16 << 20))) + '</text>' +
    bar(24, 229, 166, 10, romPct, '#1D5BFF') +
    '<text x="24" y="258" font-size="9" font-weight="800" fill="var(--mut)">RAM</text>' +
    '<text x="190" y="258" font-size="9" font-weight="900" text-anchor="end" fill="var(--ink)">' + escHtml(cpuFmtBytes(bud.ramUsed || 0) + '/' + cpuFmtBytes(ramCap)) + '</text>' +
    bar(24, 263, 166, 10, ramPct, ramPct >= 85 ? '#E52521' : '#00A859') +
    '<text x="24" y="292" font-size="9" font-weight="800" fill="var(--mut)">DISK</text>' +
    '<text x="190" y="292" font-size="9" font-weight="900" text-anchor="end" fill="var(--ink)">' + escHtml(bud.disk ? cpuFmtBytes(bud.diskUsed || 0) : 'NO CARD') + '</text>' +
    bar(24, 297, 166, 10, diskPct, '#0099CC');

  // ---- Col 2: ISD-88 SOUND, NEURAL-9 / VOX, VSE-88 VIDEO
  const miniSlotW = tracks.length ? Math.max(8, Math.floor((204 - (tracks.length - 1) * 3) / tracks.length)) : 16;
  const miniSlots = tracks.slice(0, 12).map((tr, ti) => {
    const sl = Number((M.pool && M.pool[ti]) || 0);
    const sx = 252 + ti * (miniSlotW + 3);
    const sh = Math.round(clamp((sl / Math.max(1, ch.pool / 8)) * 22, 0, 22));
    return '<rect x="' + sx + '" y="106" width="' + miniSlotW + '" height="22" fill="var(--rec)" stroke="var(--ink)" stroke-width="1"/>' +
      (sh > 0 ? '<rect x="' + (sx + 1) + '" y="' + (127 - sh) + '" width="' + (miniSlotW - 2) + '" height="' + sh + '" fill="' + trackCol(ti) + '"/>' : '');
  }).join('');

  const isdChip = chipFrame(242, 18, 224, 124, isdCol, 'ISD-88 SOUND', ch.tierLabel, false) +
    '<text x="252" y="60" font-size="18" font-weight="900" fill="var(--ink)">' + ch.slots + '<tspan font-size="11" fill="var(--mut)"> / ' + ch.pool + ' sl</tspan></text>' +
    '<text x="456" y="58" font-size="10" font-weight="900" text-anchor="end" fill="' + isdCol + '">' + Math.round(ch.isdPct) + '%</text>' +
    bar(252, 68, 204, 13, ch.isdPct, isdCol) +
    '<text x="252" y="97" font-size="9" font-weight="800" fill="var(--mut)">PEAK ' + ch.slotsPeak + ' · STOLEN ' + ch.stolenTotal + '</text>' +
    miniSlots;

  // 12-core die grid (4x3) for NEURAL-9 / VOX
  const n9Meta = (SPL && SPL.meta && Array.isArray(SPL.meta.n9Cores)) ? SPL.meta.n9Cores : [];
  const corePads = [];
  for (let ci = 0; ci < 12; ci++) {
    const colIdx = ci % 4;
    const rowIdx = Math.floor(ci / 4);
    const px = 252 + colIdx * 51;
    const py = 198 + rowIdx * 18;
    const cfg = !!ch.coreCfg[ci];
    const fire = !!ch.coreFire[ci];
    const tag = (n9Meta[ci] && n9Meta[ci].tag) ? String(n9Meta[ci].tag).slice(0, 5) : ('C' + (ci + 1));
    const fill = fire ? '#FFB800' : (cfg ? '#7B2CBF' : 'var(--rec)');
    const ink = fire ? '#111111' : (cfg ? '#FFFFFF' : 'var(--mut)');
    corePads.push(
      '<rect x="' + px + '" y="' + py + '" width="48" height="15" fill="' + fill + '" stroke="var(--ink)" stroke-width="1.2"/>' +
      '<text x="' + (px + 24) + '" y="' + (py + 10.5) + '" font-size="8" font-weight="900" text-anchor="middle" fill="' + ink + '">' + escHtml(tag) + '</text>'
    );
  }
  const n9Chip = chipFrame(242, 154, 224, 106, '#7B2CBF', 'NEURAL-9 / VOX', Math.round(ch.n9Pct) + '%', false) +
    bar(252, 182, 204, 10, ch.n9Pct, '#7B2CBF') +
    corePads.join('');

  const vseText = (ch.vse && ch.vse.text) ? String(ch.vse.text).slice(0, 26) : 'IDLE';
  const vseChip = chipFrame(242, 272, 224, 52, '#0099CC', 'VSE-88 VIDEO', Math.round((ch.vse && ch.vse.pct) || 0) + '%', false) +
    bar(252, 300, 118, 9, (ch.vse && ch.vse.pct) || 0, '#0099CC') +
    '<text x="456" y="308" font-size="8.5" font-weight="900" text-anchor="end" fill="var(--ink)">' + escHtml(vseText) + '</text>';

  // ---- Col 3: the effects
  const fxSlots = (s && Array.isArray(s.fx)) ? s.fx : [];
  const fxBadges = [0, 1, 2].map(fi => {
    const f = fxSlots[fi];
    const fnm = (f && f.type && f.type !== 'OFF') ? String(f.type).slice(0, 12) : 'EMPTY';
    const on = f && f.type && f.type !== 'OFF';
    const fy = 170 + fi * 21;
    return '<rect x="522" y="' + fy + '" width="158" height="17" fill="' + (on ? '#DDF4FC' : 'var(--rec)') + '" stroke="var(--ink)" stroke-width="1.3"/>' +
      '<text x="528" y="' + (fy + 11.5) + '" font-size="8.5" font-weight="900" fill="#111111">FX ' + (fi + 1) + '</text>' +
      '<text x="674" y="' + (fy + 11.5) + '" font-size="8.5" font-weight="900" text-anchor="end" fill="#111111">' + escHtml(fnm) + '</text>';
  }).join('');
  const dspChip = chipFrame(512, 68, 178, 174, '#0099CC', 'EFFECTS', Math.round(ch.dspPct) + '%', false) +
    '<text x="522" y="109" font-size="13" font-weight="900" fill="var(--ink)">' + (dspCards * 1536) + ' <tspan font-size="9" fill="var(--mut)">cyc</tspan></text>' +
    '<text x="680" y="109" font-size="9" font-weight="800" text-anchor="end" fill="var(--mut)">' + ch.dspInserts + ' INS · ' + ch.dspSends + '/3 SND</text>' +
    bar(522, 118, 158, 13, ch.dspPct, ch.dspPct >= 80 ? '#E52521' : '#0099CC') +
    '<text x="522" y="156" font-size="8.5" font-weight="900" fill="var(--mut)">SEND BUSES (' + dspCards + ' CARD' + (dspCards > 1 ? 'S' : '') + ')</text>' +
    fxBadges;

  // ---- Col 4: MXA-88 MIXER
  const limPct = clamp(Math.abs(ch.limDb || 0) * 8, 0, 100);
  const mxaChip = chipFrame(730, 68, 164, 174, '#00A859', 'MXA-88 MIXER', Math.round(ch.mxaPct) + '%', false) +
    '<text x="740" y="109" font-size="10" font-weight="900" fill="var(--ink)">' + ch.mxaUnmuted + ' CH · ' + ch.mxaEqOn + ' EQ</text>' +
    '<text x="740" y="127" font-size="9" font-weight="800" fill="var(--mut)">LIMITER GR</text>' +
    '<text x="884" y="127" font-size="9" font-weight="900" text-anchor="end" fill="var(--ink)">' + (ch.limDb || 0).toFixed(1) + ' dB</text>' +
    bar(740, 132, 144, 10, limPct, limPct > 40 ? '#E52521' : '#FFB800') +
    '<text x="740" y="162" font-size="9" font-weight="800" fill="var(--mut)">LUFS</text>' +
    '<text x="884" y="162" font-size="11" font-weight="900" text-anchor="end" fill="var(--ink)">' + (ch.lufsM > -90 ? ch.lufsM.toFixed(1) : '--') + '</text>' +
    '<text x="740" y="185" font-size="8.5" font-weight="900" fill="var(--mut)">STEREO OUT L / R</text>' +
    '<rect x="740" y="191" width="144" height="14" fill="var(--rec)" stroke="var(--ink)" stroke-width="1.5"/>' +
    '<rect id="cpu-sig-vu-l" x="741" y="192" width="' + Math.round(vuL * 1.42) + '" height="12" fill="#00A859"/>' +
    '<rect x="740" y="210" width="144" height="14" fill="var(--rec)" stroke="var(--ink)" stroke-width="1.5"/>' +
    '<rect id="cpu-sig-vu-r" x="741" y="211" width="' + Math.round(vuR * 1.42) + '" height="12" fill="#00A859"/>';

  // ---- Col 5: HOST DAC · WASM (with live SVG history sparkline!)
  const hist = Array.isArray(cpuMon.hist) ? cpuMon.hist : [];
  let spark = '<rect x="944" y="138" width="152" height="114" fill="var(--rec)" stroke="var(--ink)" stroke-width="1.5"/>';
  spark += '<line x1="944" y1="166" x2="1096" y2="166" stroke="var(--line)" stroke-width="1"/>';
  spark += '<line x1="944" y1="195" x2="1096" y2="195" stroke="var(--line)" stroke-width="1"/>';
  spark += '<line x1="944" y1="224" x2="1096" y2="224" stroke="var(--line)" stroke-width="1"/>';
  if (hist.length >= 2) {
    const nMax = 60;
    const xAt = i => 946 + ((nMax - hist.length + i) / Math.max(1, nMax - 1)) * 148;
    const yAt = v => 250 - (clamp(v, 0, 100) / 100) * 108;
    const cPts = hist.map((pt, i) => xAt(i).toFixed(1) + ',' + yAt(pt.chip || 0).toFixed(1)).join(' ');
    const hLine = hist.map((pt, i) => xAt(i).toFixed(1) + ',' + yAt(pt.load || 0).toFixed(1)).join(' ');
    const hArea = 'M ' + xAt(0).toFixed(1) + ',250 ' + hist.map((pt, i) => 'L ' + xAt(i).toFixed(1) + ',' + yAt(pt.load || 0).toFixed(1)).join(' ') + ' L ' + xAt(hist.length - 1).toFixed(1) + ',250 Z';
    spark += '<path d="' + hArea + '" fill="' + heatCol + '" fill-opacity="0.22"/>';
    spark += '<polyline points="' + cPts + '" fill="none" stroke="#1D5BFF" stroke-width="1.6"/>';
    spark += '<polyline points="' + hLine + '" fill="none" stroke="' + heatCol + '" stroke-width="2.2"/>';
  } else {
    spark += '<text x="1020" y="199" font-size="9" font-weight="800" text-anchor="middle" fill="var(--mut)">PRESS PLAY</text>';
  }
  const peakX = Math.round(944 + clamp(r ? cpuMon.peakHold : 0, 0, 100) * 1.52);
  const hostChip = chipFrame(934, 18, 172, 306, heatCol, 'HOST DAC', M.backend === 'web' ? 'WASM' : 'C++', false) +
    '<text x="944" y="72" font-size="28" font-weight="900" fill="' + (r ? heatCol : 'var(--ink)') + '">' + (r ? cpuFmtPct(load) : 'IDLE') + '</text>' +
    bar(944, 84, 152, 16, r ? load : 0, heatCol) +
    (r ? '<line x1="' + peakX + '" y1="82" x2="' + peakX + '" y2="102" stroke="var(--ink)" stroke-width="2.5"/>' : '') +
    '<text x="944" y="118" font-size="9" font-weight="800" fill="var(--mut)">PEAK ' + (r ? cpuFmtPct(peak) : '--') + ' · HOLD ' + (r ? cpuFmtPct(cpuMon.peakHold) : '--') + '</text>' +
    '<text x="944" y="133" font-size="8.5" font-weight="900" fill="var(--mut)">CPU (COLOR) · ISD (BLUE)</text>' +
    spark +
    '<circle cx="952" cy="272" r="4.5" fill="' + (cpuMon.lateAll > 0 ? '#E52521' : '#00A859') + '" stroke="var(--ink)" stroke-width="1.2"/>' +
    '<text x="962" y="275.5" font-size="9.5" font-weight="900" fill="var(--ink)">XRUN: ' + cpuMon.lateAll + '</text>' +
    '<text x="944" y="297" font-size="9" font-weight="800" fill="var(--mut)">' + Math.round(sr / 1000) + ' kHz · ' + blk + ' smp</text>' +
    '<text x="944" y="313" font-size="9" font-weight="800" fill="var(--mut)">UI: ' + (cpuMon.uiPerf.fps > 0 ? Math.round(cpuMon.uiPerf.fps) + ' FPS' : '--') + '</text>';

  svg.innerHTML = dots.join('') + wires + seqChip + memChip + isdChip + n9Chip + vseChip + dspChip + mxaChip + hostChip;
}

function animateSiliconBoard(nowMs) {
  if (!ui.cpu_open) return;
  const pulses = document.querySelectorAll('#cpu-silicon-svg .cpu-bus-pulse.active');
  if (pulses.length) {
    const t = nowMs * 0.001;
    pulses.forEach(p => {
      const spd = Number(p.getAttribute('data-pulse-speed')) || 40;
      p.style.strokeDashoffset = (-(t * spd)).toFixed(1);
    });
  }
  const lr = M.masterLR;
  if (lr) {
    const vl = document.getElementById('cpu-sig-vu-l');
    const vr = document.getElementById('cpu-sig-vu-r');
    if (vl) vl.setAttribute('width', String(Math.round(clamp(Number(lr[0] || 0) * 140, 0, 100) * 1.42)));
    if (vr) vr.setAttribute('width', String(Math.round(clamp(Number(lr[1] || 0) * 140, 0, 100) * 1.42)));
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

// ======================================================================= GLOBAL LFO BANKS (every non-track row: -1 .. -8)
const FX_LFO_BANK = -1;
const MIX_LFO_BANK = -2;
const BUS_LFO_BANK = -3;
const VID_LFO_BANK = -4;
const TRANS_LFO_BANK = -5;
const CHORD_LFO_BANK = -6;
const SEC_LFO_BANK = -7;
const BAR_LFO_BANK = -8;
const REPL_LFO_BANK = -9;
const GENRE_LFO_BANK = -10;
const GLOBAL_LFO_BANK_IDS = [-1, -2, -3, -4, -5, -6, -7, -8, -10];
const LS_GLOBAL_LFOS = 's88.global_lfos.v1';
const DEFAULT_LFO_DIV = 9; // M.LFO_DIVS[9] === '1/4' (1 beat sync)
const userFreeLfoKeys = new Set();
const lastSyncLfoDiv = new Map();

function _mkDefaultGlobalLfoBank() {
  return {
    lfo: [M.lfo({ div: DEFAULT_LFO_DIV }), M.lfo({ div: DEFAULT_LFO_DIV }), M.lfo({ div: DEFAULT_LFO_DIV })],
    mod: [],
  };
}

function loadGlobalLfoBanks() {
  const outAll = {};
  let parsed = null;
  try {
    const raw = localStorage.getItem(LS_GLOBAL_LFOS);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') parsed = p;
    }
  } catch {}
  for (const id of GLOBAL_LFO_BANK_IDS) {
    const k = String(id);
    const b = parsed ? parsed[k] : null;
    const out = _mkDefaultGlobalLfoBank();
    const hasRoutes = !!(b && Array.isArray(b.mod) && b.mod.some(r => r && r.dst && r.amt));
    if (b && Array.isArray(b.lfo)) {
      out.lfo = [0, 1, 2].map(i => {
        const lObj = M.lfo(b.lfo[i]);
        if (!hasRoutes && !lObj.div) lObj.div = DEFAULT_LFO_DIV;
        return lObj;
      });
    }
    if (b && Array.isArray(b.mod)) {
      out.mod = b.mod.filter(r => r && r.dst && r.amt);
    }
    outAll[k] = out;
  }
  return outAll;
}

const globalLfoBanks = loadGlobalLfoBanks();

function saveGlobalLfoBanks() {
  try { localStorage.setItem(LS_GLOBAL_LFOS, JSON.stringify(globalLfoBanks)); } catch {}
}

function isGlobalLfoBank(trackIdx) {
  const ti = Number(trackIdx);
  return GLOBAL_LFO_BANK_IDS.includes(ti);
}

function getLfoBank(trackIdx, padIdx) {
  const ti = Number(trackIdx);
  if (isGlobalLfoBank(ti)) return globalLfoBanks[String(ti)] || null;
  const s = song();
  const tr = s && s.tracks && s.tracks[ti];
  if (!tr) return null;
  return activePatchFor(tr, padIdx || 0);
}

let _globalLfoLastPushAt = 0;
let _globalLfoHadPush = false;
let _globalLfoPrevPaths = new Map();

function _resolveGlobalDstSpec(s, bankId, dst) {
  if (!s) return null;
  if (bankId === FX_LFO_BANK) {
    const m = /^FX ([1-3]) (RET|FEED|P([1-4]))$/.exec(String(dst || ''));
    if (!m) return null;
    const fi = Number(m[1]) - 1;
    const fx = Array.isArray(s.fx) && s.fx[fi];
    if (!fx) return null;
    if (m[2] === 'RET') return { path: ['fx', fi, 'ret'], base: Number(fx.ret != null ? fx.ret : 70), lo: 0, hi: 100, round: true };
    if (m[2] === 'FEED') return { path: ['fx', fi, 'feed'], base: Number(fx.feed != null ? fx.feed : 0), lo: 0, hi: 100, round: true };
    const pi = Number(m[3]) - 1;
    const pv = Array.isArray(fx.p) && fx.p[pi] != null ? Number(fx.p[pi]) : 50;
    return { path: ['fx', fi, 'p', pi], base: pv, lo: 0, hi: 100, round: true };
  }
  if (bankId === MIX_LFO_BANK) {
    const mx = s.mix || {};
    const eq = mx.eq || {};
    if (dst === 'MIX GLUE') return { path: ['mix', 'glue'], base: Number(mx.glue != null ? mx.glue : 30), lo: 0, hi: 100, round: true };
    if (dst === 'MIX TAPE') return { path: ['mix', 'tape'], base: Number(mx.tape != null ? mx.tape : 20), lo: 0, hi: 100, round: true };
    if (dst === 'CONSOLE DRIVE') return { path: ['mix', 'consoleDrive'], base: Number(mx.consoleDrive != null ? mx.consoleDrive : 0), lo: 0, hi: 100, round: true };
    if (dst === 'MIX GAIN') return { path: ['mix', 'gain'], base: Number(mx.gain != null ? mx.gain : 0), lo: -12, hi: 12, round: false };
    if (dst === 'MIX CEIL') return { path: ['mix', 'ceiling'], base: Number(mx.ceiling != null ? mx.ceiling : -1), lo: -6, hi: 0, round: false };
    if (dst === 'MASTER OUTPUT') return { path: ['master'], base: Number(s.master != null ? s.master : 85), lo: 0, hi: 100, round: true };
    if (dst === 'EQ LOW') return { path: ['mix', 'eq', 'low'], base: Number(eq.low != null ? eq.low : 64), lo: 0, hi: 127, round: true };
    if (dst === 'EQ MID') return { path: ['mix', 'eq', 'mid'], base: Number(eq.mid != null ? eq.mid : 64), lo: 0, hi: 127, round: true };
    if (dst === 'EQ HIGH') return { path: ['mix', 'eq', 'high'], base: Number(eq.high != null ? eq.high : 64), lo: 0, hi: 127, round: true };
  }
  if (bankId === BUS_LFO_BANK) {
    const m = /^BUS ([1-4]) (LVL|PAN|SEND|FB|FX MIX|FX P([1-4]))$/.exec(String(dst || ''));
    if (!m) return null;
    const gi = Number(m[1]) - 1;
    const gp = Array.isArray(s.groups) && s.groups[gi];
    if (!gp) return null;
    if (m[2] === 'LVL') return { path: ['groups', gi, 'level'], base: Number(gp.level != null ? gp.level : 80), lo: 0, hi: 100, round: true };
    if (m[2] === 'PAN') return { path: ['groups', gi, 'pan'], base: Number(gp.pan != null ? gp.pan : 0), lo: -100, hi: 100, round: true };
    if (m[2] === 'SEND') return { path: ['groups', gi, 'sends', 0], base: Number((gp.sends && gp.sends[0]) || 0), lo: 0, hi: 100, round: true };
    if (m[2] === 'FB') return { path: ['groups', gi, 'fbLoop'], base: Number(gp.fbLoop || 0), lo: 0, hi: 100, round: true };
    const ins0 = Array.isArray(gp.inserts) && gp.inserts[0];
    if (!ins0) return null;
    if (m[2] === 'FX MIX') return { path: ['groups', gi, 'inserts', 0, 'mix'], base: Number(ins0.mix != null ? ins0.mix : 100), lo: 0, hi: 100, round: true };
    const pi = Number(m[3]) - 1;
    return { path: ['groups', gi, 'inserts', 0, 'p', pi], base: Number((ins0.p && ins0.p[pi] != null) ? ins0.p[pi] : 50), lo: 0, hi: 100, round: true };
  }
  if (bankId === TRANS_LFO_BANK && dst === 'TRANS MIX') {
    const rmx = s.remix || {};
    return { path: ['remix', 'mix'], base: Number(rmx.mix != null ? rmx.mix : 100), lo: 0, hi: 100, round: true };
  }
  if (bankId === BAR_LFO_BANK && dst === 'SONG BPM') {
    return { path: ['bpm'], base: Number(s.bpm != null ? s.bpm : 120), lo: 20, hi: 300, round: true };
  }
  return null;
}

function stepGlobalLfoAudio(nowMs) {
  const s = song();
  if (!s || !M || typeof M.call !== 'function') return;
  const guard = M._globalLfoGuardUntil || (M._globalLfoGuardUntil = new Map());
  const playing = isPlaying();
  const hasAny = GLOBAL_LFO_BANK_IDS.some(id => globalLfoBanks[String(id)] && globalLfoBanks[String(id)].mod.length > 0);
  if (!playing || !hasAny) {
    if (_globalLfoHadPush && _globalLfoPrevPaths.size > 0) {
      const restore = [];
      const graceUntil = performance.now() + 300;
      for (const [key, rec] of _globalLfoPrevPaths) {
        const curSpec = _resolveGlobalDstSpec(s, rec.bankId, rec.dst);
        const baseVal = curSpec && Number.isFinite(curSpec.base) ? curSpec.base : rec.base;
        guard.set(key, graceUntil);
        restore.push([rec.path, baseVal]);
      }
      _globalLfoPrevPaths.clear();
      _globalLfoHadPush = false;
      try { M.call('setValues', restore); } catch {}
    }
    return;
  }
  if (nowMs - _globalLfoLastPushAt < 50) return;
  _globalLfoLastPushAt = nowMs;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  const masterEqDragging = !!document.querySelector('svg.raw-eq-svg[data-eq-svg="master"][data-eq-dragging="1"]');
  const activeKeys = new Set();
  const edits = [];
  for (const bankId of GLOBAL_LFO_BANK_IDS) {
    const bank = globalLfoBanks[String(bankId)];
    if (!bank || !Array.isArray(bank.mod) || !bank.mod.length) continue;
    const seenDst = new Set();
    for (const r of bank.mod) {
      if (!r || !r.dst || !r.amt || seenDst.has(r.dst)) continue;
      seenDst.add(r.dst);
      const spec = _resolveGlobalDstSpec(s, bankId, r.dst);
      if (!spec || !Number.isFinite(spec.base)) continue;
      const key = spec.path.join('.');
      activeKeys.add(key);
      guard.set(key, Infinity);
      if (masterEqDragging && spec.path[0] === 'mix' && spec.path[1] === 'eq') continue;
      const res = evalTrackModDelta(bank, bankId, r.dst, bpm, tSec);
      if (!res.hasRoute) continue;
      let val = clamp(spec.base + res.deltaNorm * (spec.hi - spec.lo), spec.lo, spec.hi);
      if (!Number.isFinite(val)) continue;
      val = spec.round ? Math.round(val) : Math.round(val * 2) / 2;
      const prev = _globalLfoPrevPaths.get(key);
      if (!prev || prev.last !== val) {
        _globalLfoPrevPaths.set(key, { path: spec.path, base: spec.base, last: val, bankId, dst: r.dst });
        edits.push([spec.path, val]);
      } else {
        prev.base = spec.base;
      }
    }
  }
  const graceUntil = performance.now() + 300;
  for (const [key, rec] of _globalLfoPrevPaths) {
    if (!activeKeys.has(key)) {
      const curSpec = _resolveGlobalDstSpec(s, rec.bankId, rec.dst);
      const baseVal = curSpec && Number.isFinite(curSpec.base) ? curSpec.base : rec.base;
      guard.set(key, graceUntil);
      edits.push([rec.path, baseVal]);
      _globalLfoPrevPaths.delete(key);
    }
  }
  if (edits.length) {
    _globalLfoHadPush = true;
    try { M.call('setValues', edits); } catch {}
  }
}

function setPatchModRoute(trackIdx, padIdx, lfoIdx, dstName, amt, quiet = false, fromTrackIdx = null) {
  const ti = Number(trackIdx);
  const li = clamp(Math.round(lfoIdx), 0, 3);
  const src = N9_LFO_SRCS[li];
  const a = clamp(Math.round(amt), -100, 100);
  if (isGlobalLfoBank(ti)) {
    const bank = globalLfoBanks[String(ti)];
    if (!bank || !dstName || dstName === 'OFF') return false;
    const validDst = String(dstName);
    const cur = Array.isArray(bank.mod) ? bank.mod : [];
    const idx = cur.findIndex(r => r && r.dst === validDst);
    const lfoWasUnused = !cur.some(r => r && r.src === src && r.amt);
    if (a === 0) {
      if (idx >= 0) cur.splice(idx, 1);
    } else if (idx >= 0) {
      cur[idx].src = src;
      cur[idx].amt = a;
    } else {
      cur.push({ src, dst: validDst, amt: a, via: 0 });
    }
    bank.mod = cur;
    if (a !== 0) {
      if (!Array.isArray(bank.lfo)) bank.lfo = [M.lfo({ div: DEFAULT_LFO_DIV }), M.lfo({ div: DEFAULT_LFO_DIV }), M.lfo({ div: DEFAULT_LFO_DIV })];
      while (bank.lfo.length <= li) bank.lfo.push(M.lfo({ div: DEFAULT_LFO_DIV }));
      if (fromTrackIdx != null && fromTrackIdx !== ti && lfoWasUnused) {
        const srcBank = getLfoBank(fromTrackIdx, fromTrackIdx >= 0 && song()?.tracks?.[fromTrackIdx]?.mode === 3 ? (getTrackSoundState(fromTrackIdx).pad || 0) : 0);
        const srcLfo = srcBank && Array.isArray(srcBank.lfo) && srcBank.lfo[li];
        if (srcLfo) bank.lfo[li] = clone(srcLfo);
      }
      const gKey = ti + ':0:' + li;
      if (bank.lfo[li] && lfoWasUnused && !bank.lfo[li].div && !userFreeLfoKeys.has(gKey)) {
        bank.lfo[li].div = DEFAULT_LFO_DIV;
      }
      if (bank.lfo[li] && !(Number(bank.lfo[li].depth) > 0)) bank.lfo[li].depth = 100;
      if (bank.lfo[li]) lfoPictures.delete(bank.lfo[li]);
      if (ti === MIX_LFO_BANK) {
        const sMix = song();
        if (sMix) {
          if (validDst === 'EQ LOW' || validDst === 'EQ MID' || validDst === 'EQ HIGH') {
            const curEq = sMix.mix && sMix.mix.eq;
            if (!sMix.mix || !curEq || curEq.on === 0 || curEq.on === false || curEq.low == null || curEq.mid == null || curEq.high == null) {
              const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {};
              const nextMix = Object.assign({}, defMix, sMix.mix || {});
              nextMix.eq = Object.assign({}, EQ_DEF_OBJ(), curEq || {}, { on: 1 });
              Doc.dispatch([O.set(['mix'], nextMix)], { label: 'MASTER EQ ON', merge: 'mix:meq:lfoinit' });
              if (M.flush) M.flush();
            }
          } else if (validDst === 'MIX GLUE' || validDst === 'MIX TAPE' || validDst === 'MIX GAIN' || validDst === 'MIX CEIL' || validDst === 'CONSOLE DRIVE') {
            const cm = sMix.mix;
            if (!cm || cm.glue == null || cm.tape == null || cm.gain == null || cm.ceiling == null || cm.consoleDrive == null) {
              const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {};
              Doc.dispatch([O.set(['mix'], Object.assign({}, defMix, cm || {}))], { label: 'MASTER MIX INIT', merge: 'mix:bus:lfoinit' });
              if (M.flush) M.flush();
            }
          }
        }
      }
    }
    saveGlobalLfoBanks();
    if (!quiet) scheduleRender();
    return true;
  }
  const s = song();
  const tr = s && s.tracks && s.tracks[ti];
  const pIdx = padIdx || 0;
  const patch = activePatchFor(tr, pIdx);
  if (!patch) return false;
  const validDst = (typeof M !== 'undefined' && typeof M.destId === 'function') ? M.destId(dstName) : dstName;
  if (!validDst || validDst === 'OFF') {
    console.warn('Ignored unknown modulation destination:', dstName);
    return false;
  }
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
  const base = tr.mode === 3 ? ['tracks', ti, 'kit', pIdx] : ['tracks', ti, 'patch'];
  const ops = [O.set(base.concat(['mod']), cur.slice(0, 32))];
  if (a !== 0) {
    const lfos = Array.isArray(patch.lfo) ? clone(patch.lfo) : [];
    while (lfos.length <= li) {
      lfos.push({ shape: 0, rate: 50, div: DEFAULT_LFO_DIV, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0 });
    }
    let lfoDirty = !Array.isArray(patch.lfo) || patch.lfo.length <= li;
    if (fromTrackIdx != null && fromTrackIdx !== ti && lfoWasUnused) {
      const srcBank = getLfoBank(fromTrackIdx, fromTrackIdx >= 0 && s.tracks?.[fromTrackIdx]?.mode === 3 ? (getTrackSoundState(fromTrackIdx).pad || 0) : 0);
      const srcLfo = srcBank && Array.isArray(srcBank.lfo) && srcBank.lfo[li];
      if (srcLfo) {
        lfos[li] = clone(srcLfo);
        lfoDirty = true;
      }
    }
    const tKey = ti + ':' + pIdx + ':' + li;
    if (lfos[li] && lfoWasUnused && !lfos[li].div && !userFreeLfoKeys.has(tKey)) {
      lfos[li].div = DEFAULT_LFO_DIV;
      lfoDirty = true;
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

const LFO_COLORS = ['#1D5BFF', '#E52521', '#7B2CBF', '#00A859'];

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

function wavecubeAxesForOp(op) {
  const isTable = !!(op && op.type === 'TABLE');
  if (isTable) {
    return {
      isTable: true,
      x: clamp((op.pos != null ? Number(op.pos) : 64) / 127, 0, 1),
      y: clamp((op.posY != null ? Number(op.posY) : 64) / 127, 0, 1),
      z: clamp((op.posZ != null ? Number(op.posZ) : 64) / 127, 0, 1),
    };
  }
  return {
    isTable: false,
    x: clamp((op && op.posY != null ? Number(op.posY) : 64) / 127, 0, 1),
    y: clamp((op && op.posZ != null ? Number(op.posZ) : 64) / 127, 0, 1),
    z: clamp((op && op.damp != null ? Number(op.damp) : 50) / 100, 0, 1),
  };
}

function wavecubeSetOps(base, op, next) {
  const ops = [];
  const isTable = !!(op && op.type === 'TABLE');
  if (isTable) {
    if (next.x != null) ops.push(O.set([...base, 'pos'], Math.round(clamp(next.x, 0, 1) * 127)));
    if (next.y != null) ops.push(O.set([...base, 'posY'], Math.round(clamp(next.y, 0, 1) * 127)));
    if (next.z != null) ops.push(O.set([...base, 'posZ'], Math.round(clamp(next.z, 0, 1) * 127)));
  } else {
    if (next.x != null) {
      const vx = Math.round(clamp(next.x, 0, 1) * 127);
      ops.push(O.set([...base, 'posY'], vx));
      ops.push(O.set([...base, 'pos'], vx));
    }
    if (next.y != null) ops.push(O.set([...base, 'posZ'], Math.round(clamp(next.y, 0, 1) * 127)));
    if (next.z != null) ops.push(O.set([...base, 'damp'], Math.round(clamp(next.z, 0, 1) * 100)));
  }
  return ops;
}

function wavecubeStackAxis(set) {
  const d = (set && Array.isArray(set.dims) && set.dims.length >= 3)
    ? set.dims
    : [(set && Array.isArray(set.frames) ? set.frames.length : 8), 1, 1];
  if ((d[2] | 0) > 1) return 'z';
  if ((d[1] | 0) > 1) return 'y';
  return 'x';
}

// The route that moves one axis of operator `op`'s cube: a TABLE's own axes; a Neural9 cube keeps X, Y and Z in others.
function wavecubeModDst(op, opIdx, axis) {
  const g = 'OP ' + 'ABCD'[clamp(Math.round(opIdx || 0), 0, 3)] + ' ';
  if (op && op.type === 'TABLE') return g + 'TABLE ' + axis;
  return g + (axis === 'X' ? 'TABLE Y' : (axis === 'Y' ? 'TABLE Z' : 'DAMP'));
}

function wavecubeDims(set) {
  const n = (set && Array.isArray(set.frames) && set.frames.length) || 1;
  const d = set && Array.isArray(set.dims) && set.dims.length >= 3 ? set.dims : [n, 1, 1];
  return [Math.max(1, d[0] | 0), Math.max(1, d[1] | 0), Math.max(1, d[2] | 0)];
}

// Where x, y, z (0..1) falls in the table's list of shapes: `at`, a place in the list (a fraction between shapes), and
// the shapes heard there with their weights, heaviest first. A place on a shape has one; between shapes, up to eight.
function wavecubePlace(set, x, y, z) {
  const [nx, ny, nz] = wavecubeDims(set);
  const fx = clamp(x, 0, 1) * (nx - 1), fy = clamp(y, 0, 1) * (ny - 1), fz = clamp(z, 0, 1) * (nz - 1);
  const ends = f => { const a = Math.floor(f), t = f - a; return t > 0 ? [[a, 1 - t], [a + 1, t]] : [[a, 1]]; };
  const heard = [];
  for (const [iz, wz] of ends(fz)) for (const [iy, wy] of ends(fy)) for (const [ix, wx] of ends(fx)) {
    // (a step of the stored 0..127 seldom lands exactly on a shape: under 4% is not heard as a blend)
    if (wx * wy * wz >= 0.04) heard.push({ k: ix + nx * (iy + ny * iz), w: wx * wy * wz });
  }
  heard.sort((a, b) => b.w - a.w);
  return { at: fx + nx * (fy + ny * fz), n: nx * ny * nz, heard };
}

// The axes that put the point on shape k. An axis the table does not have is left out.
function wavecubeAxesOfShape(set, k) {
  const [nx, ny, nz] = wavecubeDims(set);
  const i = clamp(Math.round(k), 0, nx * ny * nz - 1), next = {};
  if (nx > 1) next.x = (i % nx) / (nx - 1);
  if (ny > 1) next.y = (Math.floor(i / nx) % ny) / (ny - 1);
  if (nz > 1) next.z = Math.floor(i / (nx * ny)) / (nz - 1);
  return next;
}

// The four shapes the list numbers: spread evenly through the table.
function wavecubeFour(n) { return [0, 1, 2, 3].map(i => Math.round(i * (n - 1) / 3)); }

// Where the list draws place `at`: the first shape at the bottom, the last at the top, as the Z slider beside it.
function wavecubeRowY(at, n, ch) {
  const band = Math.max(10, (ch - 17) / 4);
  return 14 + band * (0.5 + 3 * (1 - (n > 1 ? at / (n - 1) : 0)));
}

function wavecubeTrace(ctx, get, x, y, w, amp) {
  ctx.beginPath();
  for (let i = 0; i < 64; i++) {
    const px = x + (i / 63) * w, py = y - clamp(get(i / 64), -1.1, 1.1) * amp;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
}

// Every shape of the table in gray with the four over it, drawn once for a table and a size.
const _wcBacks = new Map();
function wavecubeBack(set, w, ch, dpr) {
  const key = [set.name, set.frames.length, w, ch, dpr].join('|');
  const kept = _wcBacks.get(key);
  if (kept && kept.frames === set.frames) return kept.cvs;
  const cvs = document.createElement('canvas');
  cvs.width = Math.max(1, Math.round(w * dpr));
  cvs.height = Math.max(1, Math.round(ch * dpr));
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [nx, ny, nz] = wavecubeDims(set), n = nx * ny * nz;
  const amp = Math.max(3, Math.max(10, (ch - 17) / 4) * 0.38), four = wavecubeFour(n);
  const line = k => {
    const f = set.frames[Math.min(k, set.frames.length - 1)];
    wavecubeTrace(ctx, t => (f && f[Math.floor(t * f.length)]) || 0, 24, wavecubeRowY(k, n, ch), w - 29, amp);
    ctx.stroke();
  };
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#8C887C';
  ctx.globalAlpha = clamp(7 / n, 0.14, 0.55);
  for (let k = n - 1; k >= 0; k--) line(k);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#6E6A5F';
  ctx.lineWidth = 1.3;
  ctx.fillStyle = '#6E6A5F';
  ctx.font = '800 8px ui-monospace, Menlo, monospace';
  for (const k of four) { line(k); ctx.fillText(String(k + 1), 7, wavecubeRowY(k, n, ch) + 3); }
  if (_wcBacks.size > 24) _wcBacks.clear();
  _wcBacks.set(key, { frames: set.frames, cvs });
  return cvs;
}

// Where the engine's newest voice reads operator k of track t's cube now, 0..1 an axis, or null when nothing sounds.
function wavecubeLive(ti, k, op) {
  const p = op && op.type === 'TABLE' && M.cubePos && M.cubePos[ti] ? M.cubePos[ti][k] : null;
  return Array.isArray(p) ? p.map(v => clamp(Number(v) / 127, 0, 1)) : null;
}
// A cube moves while a voice sounds, the transport running or not; true once more after the last voice, to settle.
let _wcSounded = false;
function wavecubesMoving() {
  const now = (M.cubePos || []).some(t => Array.isArray(t) && t.some(p => p)), was = _wcSounded;
  _wcSounded = now;
  return now || was;
}
let _wcHeld = ''; // (the operator under the pointer: it shows the hand's place, not the engine's a moment ago)

function drawAllWavecubeCanvases(nowMs) {
  const nodes = document.querySelectorAll('canvas[data-cube-cvs]');
  if (!nodes.length) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
  const dpr = Math.min(2, window.devicePixelRatio || 1);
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
    const cw = Math.max(120, Math.round(cvs.clientWidth || parseInt(cvs.style.width, 10) || 188));
    const ch = Math.max(64, Math.round(cvs.clientHeight || parseInt(cvs.style.height, 10) || 92));
    if (cvs.width !== Math.round(cw * dpr) || cvs.height !== Math.round(ch * dpr)) {
      cvs.width = Math.round(cw * dpr);
      cvs.height = Math.round(ch * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const accent = (typeof trackCol === 'function' ? trackCol(ti) : '#1D5BFF') || '#1D5BFF';
    const axes = wavecubeAxesForOp(op);
    const x0 = axes.x;
    const y0 = axes.y;
    const z0 = axes.z;

    const lfoOff = (dstList, dtSec) => {
      if (!patch || !Array.isArray(patch.mod)) return 0;
      let sum = 0;
      for (const r of patch.mod) {
        if (!r || !r.amt || !dstList.includes(r.dst)) continue;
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
    const dX = [wavecubeModDst(op, opIdx, 'X'), 'TABLE X'];
    const dY = [wavecubeModDst(op, opIdx, 'Y'), 'TABLE Y'];
    const dZ = [wavecubeModDst(op, opIdx, 'Z'), 'TABLE Z'];
    // A TABLE's place is the engine's. A Neural9 cube reports none: its LFOs are reckoned here.
    const held = _wcHeld === ti + ':' + opIdx;
    const live = held ? null : wavecubeLive(ti, opIdx, op);
    const reckon = !axes.isTable;
    const xL = live ? live[0] : clamp(x0 + (reckon ? lfoOff(dX, 0) : 0), 0, 1);
    const yL = live ? live[1] : clamp(y0 + (reckon ? lfoOff(dY, 0) : 0), 0, 1);
    const zL = live ? live[2] : clamp(z0 + (reckon ? lfoOff(dZ, 0) : 0), 0, 1);
    const set = rom[cubeIdx] || rom[0];
    const axis = wavecubeStackAxis(set);

    // Crisp flat light paper surface
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, cw, ch);

    const splitX = Math.round(cw * 0.5);
    const zRailW = 14;
    const zRailX = splitX - zRailW;

    // ---- LEFT PANE: Flat thick-line Isometric Cube (0 .. zRailX)
    const cx = zRailX * 0.5;
    const cy = ch * 0.52;
    const edge = Math.max(14, Math.min((zRailX - 18) / 1.732, (ch - 20) / 2.0));
    const sx = edge * 0.866;
    const sy = edge * 0.50;
    const sz = edge * 1.00;
    const proj = (px, py, pz) => {
      const rx = px - 0.5, ry = py - 0.5, rz = pz - 0.5;
      return [cx + (rx - ry) * sx, cy + (rx + ry) * sy - rz * sz];
    };
    const corners = [
      proj(0,0,0), proj(1,0,0), proj(1,1,0), proj(0,1,0),
      proj(0,0,1), proj(1,0,1), proj(1,1,1), proj(0,1,1),
    ];
    ctx.strokeStyle = '#B8B4A8';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([2, 2]);
    for (const [a, b] of [[0,1],[0,3],[0,4]]) {
      ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
    }
    ctx.setLineDash([]);

    // Active Z-slice plane (flat tint + bold stroke)
    const zp = [proj(0,0,zL), proj(1,0,zL), proj(1,1,zL), proj(0,1,zL)];
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.moveTo(zp[0][0], zp[0][1]); ctx.lineTo(zp[1][0], zp[1][1]);
    ctx.lineTo(zp[2][0], zp[2][1]); ctx.lineTo(zp[3][0], zp[3][1]);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Bold front wireframe edges
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.8;
    for (const [a, b] of [[1,2],[2,3],[4,5],[5,6],[6,7],[7,4],[1,5],[2,6],[3,7]]) {
      ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
    }

    // LFO orbit polyline
    const trail = [];
    if (reckon) {
      for (let k = 8; k >= 0; k--) {
        const dt = -k * 0.06;
        trail.push(proj(clamp(x0 + lfoOff(dX, dt), 0, 1), clamp(y0 + lfoOff(dY, dt), 0, 1), clamp(z0 + lfoOff(dZ, dt), 0, 1)));
      }
    } else if (live) {
      const been = (cvs._wcBeen || []).filter(p => nowMs - p[3] < 500 && p[3] <= nowMs);
      been.push([xL, yL, zL, nowMs]);
      cvs._wcBeen = been;
      for (const p of been) trail.push(proj(p[0], p[1], p[2]));
    } else cvs._wcBeen = null;
    if (trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(trail[0][0], trail[0][1]);
      for (let k = 1; k < trail.length; k++) ctx.lineTo(trail[k][0], trail[k][1]);
      ctx.strokeStyle = '#1D5BFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Vertical drop-line + square cursor
    const orb = proj(xL, yL, zL);
    const flr = proj(xL, yL, 0);
    ctx.strokeStyle = '#4A4A44';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(orb[0], orb[1]); ctx.lineTo(flr[0], flr[1]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#FFB800';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.8;
    ctx.fillRect(orb[0] - 4, orb[1] - 4, 8, 8);
    ctx.strokeRect(orb[0] - 4, orb[1] - 4, 8, 8);

    // Axis ticks
    ctx.font = '800 8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#111111';
    ctx.fillText('X', Math.min(zRailX - 9, corners[1][0] + 2), corners[1][1] + 3);
    ctx.fillText('Y', Math.max(2, corners[3][0] - 9), corners[3][1] + 3);
    ctx.fillText('Z', corners[4][0] - 3, Math.max(9, corners[4][1] - 3));

    // ---- ELEVATOR RAIL (zRailX .. splitX): Z, or the last axis the table has
    ctx.fillStyle = '#E8E5DC';
    ctx.fillRect(zRailX, 0, zRailW, ch);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(zRailX, 0); ctx.lineTo(zRailX, ch); ctx.stroke();
    const rMid = zRailX + zRailW * 0.5;
    const rTop = 14;
    const rBot = ch - 8;
    ctx.strokeStyle = '#8C887C';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rMid, rTop); ctx.lineTo(rMid, rBot); ctx.stroke();
    const zThumbY = rBot - ({ x: xL, y: yL, z: zL })[axis] * Math.max(1, rBot - rTop);
    ctx.fillStyle = '#FFB800';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.6;
    ctx.fillRect(rMid - 5, zThumbY - 4, 10, 8);
    ctx.strokeRect(rMid - 5, zThumbY - 4, 10, 8);
    ctx.font = '800 8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#111111';
    ctx.fillText(axis.toUpperCase(), rMid - 2.5, 10);

    // Bold divider between cube+rail and waveform view
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, ch); ctx.stroke();

    // ---- RIGHT PANE: every shape in gray, four of them over it, and the one sounding lit at its place among them
    if (!set || !Array.isArray(set.frames) || !set.frames.length) return;
    const paneW = cw - splitX - 1;
    const back = wavecubeBack(set, paneW, ch, dpr);
    const place = wavecubePlace(set, xL, yL, zL);
    const amp = Math.max(3, Math.max(10, (ch - 17) / 4) * 0.38);
    const litY = wavecubeRowY(place.at, place.n, ch);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.18;
    ctx.fillRect(splitX + 1, litY - amp - 2, paneW, amp * 2 + 4);
    ctx.globalAlpha = 1;
    ctx.fillRect(splitX + 2, litY - amp - 1, 3, amp * 2 + 2);
    if (back) ctx.drawImage(back, splitX + 1, 0, paneW, ch);
    // Between shapes: each one heard, in the track's colour by its share, then the blend itself
    if (place.heard.length > 1) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      for (const { k, w } of place.heard) {
        const f = set.frames[k];
        if (!f) continue;
        ctx.globalAlpha = 0.25 + 0.75 * w;
        wavecubeTrace(ctx, t => f[Math.floor(t * f.length)] || 0, splitX + 25, wavecubeRowY(k, place.n, ch), paneW - 29, amp);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    sampleWavecubeFrame(set, xL, yL, zL, _wcBufSlice);
    wavecubeTrace(ctx, t => _wcBufSlice[Math.floor(t * 128)], splitX + 25, litY, paneW - 29, amp);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(splitX + 1, 0, paneW, 12);
    ctx.font = '800 8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#111111';
    const dims = wavecubeDims(set);
    ctx.fillText(['X', 'Y', 'Z'].map((l, i) => dims[i] > 1 ? l + Math.round([xL, yL, zL][i] * 100) : '').filter(Boolean).join(' '), splitX + 5, 10);
    const names = place.heard.map(h => h.k + 1);
    const which = names.length === 2 ? Math.min(...names) + '+' + Math.max(...names) : names[0] + (names.length > 2 ? '+' + (names.length - 1) : '');
    ctx.textAlign = 'right';
    ctx.fillText(which + '/' + place.n, cw - 4, 10);
    ctx.textAlign = 'left';
    cvs.setAttribute('aria-valuemin', '1');
    cvs.setAttribute('aria-valuemax', String(place.n));
    cvs.setAttribute('aria-valuenow', String(place.heard[0].k + 1));
  });
}

let _wcPointerBound = false;
function bindWavecubePointer() {
  if (_wcPointerBound) return;
  _wcPointerBound = true;
  let drag = null;
  // One gesture is one undo step: a drag to its release, a run of wheel or arrow steps to its pause.
  let pause = 0, rolled = 0;
  const settle = () => {
    if (!pause) return;
    clearTimeout(pause);
    pause = 0;
    _wcHeld = '';
    Doc.seal();
    scheduleRender();
  };
  const letGo = () => {
    if (drag.edited) Doc.seal();
    drag = null;
    _wcHeld = '';
    scheduleRender();
  };
  const step = (cvs, by, whole) => {
    if (drag) return;
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(p[0]) || 0, pad = Number(p[1]) || 0, k = clamp(Number(p[2]) || 0, 0, 3);
    const s = song(), tr = s && s.tracks && s.tracks[ti];
    const patch = activePatchFor(tr, pad), op = patch && patch.ops && patch.ops[k];
    const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
    const set = rom[Math.max(0, Number(cvs.getAttribute('data-cube-idx')) || 0)] || rom[0];
    if (!op || !set) return;
    const at = wavecubeAxesForOp(op), axis = wavecubeStackAxis(set);
    const next = whole
      ? wavecubeAxesOfShape(set, wavecubePlace(set, at.x, at.y, at.z).heard[0].k + by)
      : { [axis]: clamp(at[axis] + by * 0.04, 0, 1) };
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad, 'ops', k] : ['tracks', ti, 'patch', 'ops', k];
    _wcHeld = ti + ':' + k;
    dispatchQuiet(wavecubeSetOps(base, op, next), { label: whole ? 'WAVECUBE SELECT' : 'WAVECUBE SCRUB', merge: 'wcs:' + ti + ':' + k });
    clearTimeout(pause);
    pause = setTimeout(settle, 500);
    drawAllWavecubeCanvases(performance.now());
  };
  const apply = (ev, quiet) => {
    if (!drag) return;
    const rect = drag.el.getBoundingClientRect();
    const localX = ev.clientX - rect.left;
    const localY = ev.clientY - rect.top;
    const splitX = rect.width * 0.5;
    const zRailX = splitX - 16;
    const s = song();
    const tr = s && s.tracks && s.tracks[drag.ti];
    const patch = activePatchFor(tr, drag.pad);
    const op = patch && Array.isArray(patch.ops) && patch.ops[drag.op];
    if (!tr || !op) return;
    const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
    const cubeIdx = Math.max(0, Number(drag.el.getAttribute('data-cube-idx')) || 0);
    const set = rom[cubeIdx] || rom[0];
    const axis = wavecubeStackAxis(set);
    const base = tr.mode === 3 ? ['tracks', drag.ti, 'kit', drag.pad, 'ops', drag.op] : ['tracks', drag.ti, 'patch', 'ops', drag.op];
    let next = {};
    const dims = wavecubeDims(set), n = dims[0] * dims[1] * dims[2];
    if (drag.zone === 'zrail') {
      next = { [axis]: clamp(1 - (localY - 12) / Math.max(1, rect.height - 18), 0, 1) };
    } else if (drag.zone === 'cube') {
      const nx = clamp(localX / Math.max(1, zRailX), 0, 1);
      const ny = clamp(1 - localY / Math.max(1, rect.height), 0, 1);
      next = { x: nx };
      if (axis !== 'x') next[ev.shiftKey ? 'y' : axis] = ny;
    } else {
      // up and down through the whole table; sideways a shape at a time
      const top = wavecubeRowY(n - 1, n, rect.height), bottom = wavecubeRowY(0, n, rect.height);
      const row = Math.round(clamp((bottom - localY) / Math.max(1, bottom - top), 0, 1) * (n - 1));
      next = wavecubeAxesOfShape(set, row + Math.trunc((ev.clientX - drag.startX) / 8));
    }
    const ops = wavecubeSetOps(base, op, next);
    if (!ops.length) return;
    const opts = { label: drag.zone === 'wave' ? 'WAVECUBE SELECT' : 'WAVECUBE SCRUB', merge: 'wc:' + drag.ti + ':' + drag.op };
    drag.edited = true;
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
    drawAllWavecubeCanvases(performance.now());
  };
  document.addEventListener('pointerdown', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const rect = cvs.getBoundingClientRect();
    const localX = ev.clientX - rect.left;
    if (ev.button) return;
    settle();
    cvs.focus({ preventScroll: true });
    const splitX = rect.width * 0.5;
    const zRailX = splitX - 16;
    const zone = localX >= splitX ? 'wave' : (localX >= zRailX ? 'zrail' : 'cube');
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    drag = {
      el: cvs,
      ti: Number(p[0]) || 0,
      pad: Number(p[1]) || 0,
      op: clamp(Number(p[2]) || 0, 0, 3),
      zone,
      startX: ev.clientX,
      startY: ev.clientY,
      edited: false,
    };
    _wcHeld = drag.ti + ':' + drag.op;
    try { cvs.setPointerCapture && cvs.setPointerCapture(ev.pointerId); } catch (_) {}
    apply(ev, true);
  });
  window.addEventListener('pointermove', ev => {
    if (!drag) return;
    apply(ev, true);
  });
  window.addEventListener('pointerup', ev => {
    if (!drag) return;
    apply(ev, true);
    letGo();
  });
  window.addEventListener('pointercancel', () => { if (drag) letGo(); });
  document.addEventListener('wheel', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return; // (sideways scrolls the row)
    ev.preventDefault();
    const rect = cvs.getBoundingClientRect();
    const whole = ev.clientX - rect.left >= rect.width * 0.5;
    if (!whole) { step(cvs, ev.deltaY < 0 ? 1 : -1, false); return; }
    rolled = (Math.sign(rolled) === Math.sign(ev.deltaY) ? rolled : 0) + ev.deltaY * (ev.deltaMode ? 24 : 1);
    const by = Math.trunc(rolled / 24);
    if (!by) return;
    rolled -= by * 24;
    step(cvs, -by, true);
  }, { passive: false });
  document.addEventListener('keydown', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key];
    if (!cvs || !by || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    step(cvs, by, true);
  }, true);
  document.addEventListener('dblclick', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    const box = cvs.getBoundingClientRect();
    if (ev.clientX - box.left >= box.width * 0.5) return; // (two quick picks in the list are two picks)
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(p[0]) || 0, pad = Number(p[1]) || 0, op = clamp(Number(p[2]) || 0, 0, 3);
    const s = song(), tr = s && s.tracks && s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const curOp = patch && patch.ops && patch.ops[op];
    if (!tr || !curOp) return;
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad, 'ops', op] : ['tracks', ti, 'patch', 'ops', op];
    Doc.dispatch(wavecubeSetOps(base, curOp, { x: 0.5, y: 0.5, z: 0.5 }), { label: 'WAVECUBE CENTER' });
    scheduleRender();
  });
}

const EQ_DEF_OBJ = () => Object.assign({ on: 1, cut: 0 }, M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 });

function eqLogInv(hz, lo, mid, hi, d) {
  const f = clamp(Number(hz) || mid, lo, hi);
  if (f <= mid) return clamp((Math.log(f / lo) / Math.log(mid / lo)) * d, 0, d);
  return clamp(d + (Math.log(f / mid) / Math.log(hi / mid)) * (127 - d), d, 127);
}

function eqDbToVal(db) {
  const d = clamp(Number(db) || 0, -15, 15);
  return clamp(Math.round(d >= 0 ? 64 + (d / 15) * 63 : 64 + (d / 15) * 64), 0, 127);
}

function eqHzToX(hz, w) {
  const u = clamp(Math.log10(Math.max(20, Math.min(20000, hz)) / 20) / 3, 0, 1);
  return 8 + u * Math.max(1, w - 16);
}

function eqXToHz(x, w) {
  const u = clamp((x - 8) / Math.max(1, w - 16), 0, 1);
  return 20 * Math.pow(1000, u);
}

function eqDbToY(db, h) {
  const yTop = 10;
  const yBot = h - 10;
  const mid = (yTop + yBot) * 0.5;
  const span = (yBot - yTop) * 0.5;
  return mid - clamp(db / 15, -1.08, 1.08) * span;
}

function eqYToDb(y, h) {
  const yTop = 10;
  const yBot = h - 10;
  const mid = (yTop + yBot) * 0.5;
  const span = Math.max(1, (yBot - yTop) * 0.5);
  return clamp(((mid - y) / span) * 15, -15, 15);
}

function fmtEqHz(hz) {
  if (hz >= 1000) return (hz / 1000).toFixed(hz >= 10000 ? 0 : 1) + 'kHz';
  return Math.round(hz) + 'Hz';
}

function fmtEqDb(db) {
  const r = Math.round(db * 10) / 10;
  return (r > 0 ? '+' : '') + (Math.abs(r) < 0.05 ? '0' : r.toFixed(Math.abs(r) % 1 === 0 ? 0 : 1)) + 'dB';
}

function eqResponseDb(eq, hz) {
  let db = 0;
  const cutV = Number(eq.cut) || 0;
  if (cutV > 0) {
    const fc = M.eqCutHz ? M.eqCutHz(cutV) : 80;
    if (fc > 0) {
      const r = fc / Math.max(1, hz);
      const r4 = r * r * r * r;
      db -= 10 * Math.log10(1 + r4);
    }
  }
  const dbLow = M.eqDb ? M.eqDb(eq.low != null ? eq.low : 64) : 0;
  const fLow = M.eqLowHz ? M.eqLowHz(eq.lowF != null ? eq.lowF : 64) : 100;
  if (Math.abs(dbLow) > 0.05) {
    const w = 1 / (1 + Math.pow(hz / Math.max(1, fLow), 2));
    db += dbLow * w;
  }
  const dbMid = M.eqDb ? M.eqDb(eq.mid != null ? eq.mid : 64) : 0;
  const fMid = M.eqMidHz ? M.eqMidHz(eq.midF != null ? eq.midF : 55) : 1000;
  const qMid = Math.max(0.25, M.eqQ ? M.eqQ(eq.midQ != null ? eq.midQ : 51) : 1);
  if (Math.abs(dbMid) > 0.05) {
    const ld = Math.log2(Math.max(1, hz) / Math.max(1, fMid));
    const bell = Math.exp(-ld * ld * Math.pow(qMid * 1.45, 2));
    db += dbMid * bell;
  }
  const dbHigh = M.eqDb ? M.eqDb(eq.high != null ? eq.high : 64) : 0;
  const fHigh = M.eqHighHz ? M.eqHighHz(eq.highF != null ? eq.highF : 90) : 8000;
  if (Math.abs(dbHigh) > 0.05) {
    const w = 1 / (1 + Math.pow(Math.max(1, fHigh) / Math.max(1, hz), 2));
    db += dbHigh * w;
  }
  return clamp(db, -22, 16);
}

function readEqForTarget(targetId) {
  const s = song();
  const def = EQ_DEF_OBJ();
  if (!s) return def;
  if (targetId === 'master') return Object.assign({}, def, (s.mix && s.mix.eq) || {});
  if (targetId && targetId.startsWith('track:')) {
    const ti = Number(targetId.slice(6));
    const tr = s.tracks && s.tracks[ti];
    return Object.assign({}, def, (tr && tr.eq) || {});
  }
  if (targetId && targetId.startsWith('pad:')) {
    const parts = targetId.slice(4).split(':');
    const ti = Number(parts[0]);
    const pi = clamp(Number(parts[1]) || 0, 0, 7);
    const kp = s.tracks && s.tracks[ti] && s.tracks[ti].kit && s.tracks[ti].kit[pi];
    return Object.assign({}, def, (kp && kp.strip && kp.strip.eq) || {});
  }
  return def;
}

function writeEqForTarget(targetId, nextEq, quiet, label) {
  const s = song();
  if (!s) return;
  if (targetId === 'master') {
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {};
    const cur = Object.assign({}, defMix, s.mix || {});
    cur.eq = Object.assign({}, EQ_DEF_OBJ(), nextEq);
    const ops = [O.set(['mix'], cur)];
    const opts = { label: label || 'MASTER EQ', merge: 'mix:meq:curve' };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  } else if (targetId && targetId.startsWith('track:')) {
    const ti = Number(targetId.slice(6));
    if (!s.tracks || !s.tracks[ti]) return;
    const ops = [O.set(['tracks', ti, 'eq'], Object.assign({}, EQ_DEF_OBJ(), nextEq))];
    const opts = { label: label || 'TRACK EQ', merge: 'mix:eq:curve:' + ti };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  } else if (targetId && targetId.startsWith('pad:')) {
    const parts = targetId.slice(4).split(':');
    const ti = Number(parts[0]);
    const pi = clamp(Number(parts[1]) || 0, 0, 7);
    const kp = s.tracks && s.tracks[ti] && s.tracks[ti].kit && s.tracks[ti].kit[pi];
    if (!kp) return;
    const stp = defaultPadStrip(kp.strip);
    stp.eq = Object.assign({}, EQ_DEF_OBJ(), nextEq);
    const ops = [O.set(['tracks', ti, 'kit', pi, 'strip'], stp)];
    const opts = { label: label || 'PAD EQ', merge: 'pad:eq:' + ti + ':' + pi };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  }
}

function drawEqSvg(svg, eqObj, activeBand) {
  if (!svg) return;
  const eq = Object.assign({}, EQ_DEF_OBJ(), eqObj || {});
  const eqSig = `${eq.on !== 0 && eq.on !== false ? 1 : 0}|${eq.cut ?? 0}|${eq.low ?? 64}|${eq.lowF ?? 64}|${eq.mid ?? 64}|${eq.midF ?? 55}|${eq.midQ ?? 51}|${eq.high ?? 64}|${eq.highF ?? 90}|${activeBand ?? ''}`;
  if (svg.dataset.eqSig === eqSig) return;
  svg.dataset.eqSig = eqSig;
  const vb = (svg.getAttribute('viewBox') || '0 0 224 76').trim().split(/\s+/).map(Number);
  const w = vb[2] || 224;
  const h = vb[3] || 76;
  const yMid = h * 0.5;
  const isOn = eq.on !== 0 && eq.on !== false;
  svg.classList.toggle('bypass', !isOn);

  const n = 64;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const hz = 20 * Math.pow(1000, u);
    const db = eqResponseDb(eq, hz);
    const x = 8 + u * (w - 16);
    const y = eqDbToY(db, h);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const lineD = 'M ' + pts.join(' L ');
  const fillD = `${lineD} L ${(w - 8).toFixed(1)},${yMid.toFixed(1)} L 8,${yMid.toFixed(1)} Z`;
  const ln = svg.querySelector('.raw-eq-line');
  const fl = svg.querySelector('.raw-eq-fill');
  if (ln) ln.setAttribute('d', lineD);
  if (fl) fl.setAttribute('d', fillD);

  const cutV = Number(eq.cut) || 0;
  const fCut = cutV > 0 && M.eqCutHz ? M.eqCutHz(cutV) : 0;
  const fLow = M.eqLowHz ? M.eqLowHz(eq.lowF != null ? eq.lowF : 64) : 100;
  const dbLow = M.eqDb ? M.eqDb(eq.low != null ? eq.low : 64) : 0;
  const fMid = M.eqMidHz ? M.eqMidHz(eq.midF != null ? eq.midF : 55) : 1000;
  const dbMid = M.eqDb ? M.eqDb(eq.mid != null ? eq.mid : 64) : 0;
  const qMid = M.eqQ ? M.eqQ(eq.midQ != null ? eq.midQ : 51) : 1;
  const fHigh = M.eqHighHz ? M.eqHighHz(eq.highF != null ? eq.highF : 90) : 8000;
  const dbHigh = M.eqDb ? M.eqDb(eq.high != null ? eq.high : 64) : 0;

  const setDot = (band, cx, cy) => {
    const c = svg.querySelector(`[data-eq-handle="${band}"]`);
    if (!c) return;
    c.setAttribute('cx', clamp(cx, 8, w - 8).toFixed(1));
    c.setAttribute('cy', clamp(cy, 8, h - 8).toFixed(1));
  };
  setDot('hpf', cutV > 0 ? eqHzToX(fCut, w) : 8, cutV > 0 ? eqDbToY(-3, h) : yMid);
  setDot('low', eqHzToX(fLow, w), eqDbToY(dbLow, h));
  setDot('mid', eqHzToX(fMid, w), eqDbToY(dbMid, h));
  setDot('high', eqHzToX(fHigh, w), eqDbToY(dbHigh, h));

  const rd = svg.parentElement && svg.parentElement.querySelector('.raw-eq-readout');
  if (rd) {
    if (activeBand === 'hpf') {
      rd.textContent = cutV > 0 ? `HPF ${fmtEqHz(fCut)}` : 'HPF OFF';
    } else if (activeBand === 'low') {
      rd.textContent = `LOW ${fmtEqHz(fLow)} ${fmtEqDb(dbLow)}`;
    } else if (activeBand === 'mid') {
      rd.textContent = `MID ${fmtEqHz(fMid)} ${fmtEqDb(dbMid)} Q${qMid.toFixed(1)}`;
    } else if (activeBand === 'high') {
      rd.textContent = `HIGH ${fmtEqHz(fHigh)} ${fmtEqDb(dbHigh)}`;
    } else {
      const sDb = db => {
        const r = Math.round(db * 10) / 10;
        if (Math.abs(r) < 0.05) return '0';
        return (r > 0 ? '+' : '') + r.toFixed(Math.abs(r) % 1 === 0 ? 0 : 1);
      };
      rd.textContent = `${cutV > 0 ? fmtEqHz(fCut) : 'OFF'} · L${sDb(dbLow)} M${sDb(dbMid)} H${sDb(dbHigh)} dB`;
    }
  }
}

function drawAllEqSvgs() {
  document.querySelectorAll('svg.raw-eq-svg[data-eq-svg]').forEach(svg => {
    if (svg.dataset.eqDragging === '1') return;
    drawEqSvg(svg, readEqForTarget(svg.getAttribute('data-eq-svg') || ''), null);
  });
}

let _eqPointerBound = false;
function bindEqSvgPointer() {
  if (_eqPointerBound) return;
  _eqPointerBound = true;
  let drag = null;
  const apply = (ev, quiet) => {
    if (!drag) return;
    const rect = drag.svg.getBoundingClientRect();
    const vb = (drag.svg.getAttribute('viewBox') || '0 0 224 76').trim().split(/\s+/).map(Number);
    const w = vb[2] || 224;
    const h = vb[3] || 76;
    const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * w;
    const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * h;
    const hz = eqXToHz(x, w);
    const db = eqYToDb(y, h);
    drag.eq.on = 1;
    if (drag.band === 'hpf') {
      drag.eq.cut = hz <= 22 ? 0 : clamp(Math.round(eqLogInv(hz, 20, 100, 500, 64)), 1, 127);
    } else if (drag.band === 'low') {
      drag.eq.lowF = Math.round(eqLogInv(hz, 20, 100, 500, 64));
      drag.eq.low = eqDbToVal(db);
    } else if (drag.band === 'mid') {
      if (ev.shiftKey) {
        drag.eq.midQ = clamp(Math.round((1 - (y - 8) / Math.max(1, h - 16)) * 127), 0, 127);
      } else {
        drag.eq.midF = Math.round(eqLogInv(hz, 200, 1000, 8000, 55));
        drag.eq.mid = eqDbToVal(db);
      }
    } else if (drag.band === 'high') {
      drag.eq.highF = Math.round(eqLogInv(hz, 1500, 8000, 16000, 90));
      drag.eq.high = eqDbToVal(db);
    }
    drawEqSvg(drag.svg, drag.eq, drag.band);
    writeEqForTarget(drag.targetId, drag.eq, quiet, 'EQ ' + drag.band.toUpperCase());
  };
  document.addEventListener('pointerdown', ev => {
    if (document.body.classList.contains('is-lfo-dragging')) return;
    const svg = ev.target && ev.target.closest ? ev.target.closest('svg.raw-eq-svg[data-eq-svg]') : null;
    if (!svg) return;
    ev.preventDefault();
    ev.stopPropagation();
    const targetId = svg.getAttribute('data-eq-svg') || '';
    const hit = ev.target.closest ? ev.target.closest('[data-eq-handle]') : null;
    let band = hit ? hit.getAttribute('data-eq-handle') : null;
    if (!band) {
      let best = 'mid';
      let bestD = Infinity;
      svg.querySelectorAll('circle[data-eq-handle]').forEach(c => {
        const cr = c.getBoundingClientRect();
        const d = Math.hypot(ev.clientX - (cr.left + cr.width * 0.5), ev.clientY - (cr.top + cr.height * 0.5));
        if (d < bestD) { bestD = d; best = c.getAttribute('data-eq-handle'); }
      });
      band = best;
    }
    drag = { svg, targetId, band, eq: readEqForTarget(targetId), startX: ev.clientX, startY: ev.clientY, pointerId: ev.pointerId, captured: false, moved: false };
    svg.dataset.eqDragging = '1';
    if (!hit) {
      drag.moved = true;
      try { svg.setPointerCapture && svg.setPointerCapture(ev.pointerId); drag.captured = true; } catch (_) {}
      apply(ev, true);
    }
  });
  window.addEventListener('pointermove', ev => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) > 3) {
      drag.moved = true;
      if (!drag.captured) {
        try { drag.svg.setPointerCapture && drag.svg.setPointerCapture(drag.pointerId); drag.captured = true; } catch (_) {}
      }
    }
    if (drag.moved) apply(ev, true);
  });
  window.addEventListener('pointerup', ev => {
    if (!drag) return;
    const didMove = drag.moved;
    const endSvg = drag.svg;
    const endEq = drag.eq;
    if (didMove) apply(ev, false);
    delete endSvg.dataset.eqDragging;
    drag = null;
    if (didMove) {
      drawEqSvg(endSvg, endEq, null);
      scheduleRender();
    }
  });
  window.addEventListener('pointercancel', () => {
    if (!drag) return;
    delete drag.svg.dataset.eqDragging;
    drag = null;
  });
  document.addEventListener('wheel', ev => {
    const svg = ev.target && ev.target.closest ? ev.target.closest('svg.raw-eq-svg[data-eq-svg]') : null;
    if (!svg) return;
    ev.preventDefault();
    const targetId = svg.getAttribute('data-eq-svg') || '';
    const eq = readEqForTarget(targetId);
    eq.on = 1;
    eq.midQ = clamp(Math.round((eq.midQ != null ? eq.midQ : 51) + (ev.deltaY < 0 ? 5 : -5)), 0, 127);
    drawEqSvg(svg, eq, 'mid');
    writeEqForTarget(targetId, eq, false, 'EQ MID Q');
  }, { passive: false });
  document.addEventListener('dblclick', ev => {
    const hd = ev.target && ev.target.closest ? ev.target.closest('circle[data-eq-handle]') : null;
    const svg = hd ? hd.closest('svg.raw-eq-svg[data-eq-svg]') : (ev.target && ev.target.closest ? ev.target.closest('svg.raw-eq-svg[data-eq-svg]') : null);
    if (!svg) return;
    let band = hd ? hd.getAttribute('data-eq-handle') : null;
    if (!band) {
      let bestD = 22;
      svg.querySelectorAll('circle[data-eq-handle]').forEach(c => {
        const cr = c.getBoundingClientRect();
        const d = Math.hypot(ev.clientX - (cr.left + cr.width * 0.5), ev.clientY - (cr.top + cr.height * 0.5));
        if (d < bestD) { bestD = d; band = c.getAttribute('data-eq-handle'); }
      });
    }
    if (!band) return;
    ev.preventDefault();
    ev.stopPropagation();
    const targetId = svg.getAttribute('data-eq-svg') || '';
    const eq = readEqForTarget(targetId);
    if (band === 'hpf') eq.cut = 0;
    else if (band === 'low') { eq.low = 64; eq.lowF = 64; }
    else if (band === 'mid') { eq.mid = 64; eq.midF = 55; eq.midQ = 51; }
    else if (band === 'high') { eq.high = 64; eq.highF = 90; }
    drawEqSvg(svg, eq, null);
    writeEqForTarget(targetId, eq, false, 'RESET EQ ' + band.toUpperCase());
    scheduleRender();
  });
}

// ======================================================================= CORE STYLE ENGINE
const LS_STYLE_PREFS = 's88.style.v2';
const DEFAULT_STYLE_PREFS = { theme: 'paper', lines: 'thin', density: 'std', fxLook: 'tinted', fillAlpha: 36, fxVisH: 56 };

function loadCoreStylePrefs() {
  try {
    const raw = localStorage.getItem(LS_STYLE_PREFS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          theme: ['paper', 'chalk', 'slate', 'obsidian'].includes(parsed.theme) ? parsed.theme : 'paper',
          lines: ['thin', 'bold', 'heavy'].includes(parsed.lines) ? parsed.lines : 'thin',
          density: ['compact', 'std', 'roomy'].includes(parsed.density) ? parsed.density : 'std',
          fxLook: ['tinted', 'mono', 'solid'].includes(parsed.fxLook) ? parsed.fxLook : 'tinted',
          fillAlpha: clamp(Math.round(Number(parsed.fillAlpha) || 36), 20, 75),
          fxVisH: clamp(Math.round(Number(parsed.fxVisH) || 56), 38, 84),
        };
      }
    }
  } catch {}
  return Object.assign({}, DEFAULT_STYLE_PREFS);
}

function applyCoreStylePrefs(prefs, persist) {
  const p = Object.assign({}, DEFAULT_STYLE_PREFS, prefs || {});
  const root = document.documentElement;
  root.dataset.theme = p.theme;
  root.dataset.fxLook = p.fxLook;
  const lineMap = {
    thin: { out: '1px', inn: '1px' },
    bold: { out: '2px', inn: '1.5px' },
    heavy: { out: '3px', inn: '2px' },
  };
  const lw = lineMap[p.lines] || lineMap.thin;
  root.style.setProperty('--bw-outer', lw.out);
  root.style.setProperty('--bw-inner', lw.inn);
  const denMap = {
    compact: { ch: '24px', bh: '26px', chs: '20px', pad: '4px', gap: '3px', px: '5px', fs: '10px', mfs: '9px' },
    std: { ch: '28px', bh: '30px', chs: '23px', pad: '6px', gap: '5px', px: '7px', fs: '11px', mfs: '10px' },
    roomy: { ch: '34px', bh: '36px', chs: '27px', pad: '8px', gap: '6px', px: '10px', fs: '12px', mfs: '10.5px' },
  };
  const dm = denMap[p.density] || denMap.std;
  root.style.setProperty('--ctrl-h', dm.ch);
  root.style.setProperty('--btn-h', dm.bh);
  root.style.setProperty('--ctrl-h-sm', dm.chs);
  root.style.setProperty('--unit-pad', dm.pad);
  root.style.setProperty('--unit-gap', dm.gap);
  root.style.setProperty('--ctrl-px', dm.px);
  root.style.setProperty('--ctrl-fs', dm.fs);
  root.style.setProperty('--meta-fs', dm.mfs);
  const fa = clamp(Number(p.fillAlpha) || 36, 20, 75) / 100;
  root.style.setProperty('--slider-fill-a', fa.toFixed(2));
  root.style.setProperty('--slider-drag-a', Math.min(0.92, fa + 0.22).toFixed(2));
  root.style.setProperty('--fx-vis-h', clamp(Math.round(Number(p.fxVisH) || 56), 38, 84) + 'px');
  if (persist) {
    try { localStorage.setItem(LS_STYLE_PREFS, JSON.stringify(p)); } catch {}
  }
}

ui.style_prefs = loadCoreStylePrefs();
applyCoreStylePrefs(ui.style_prefs, false);

// The pictures on the effects: ui/kit/fx-pictures.js, told what it needs of the Studio.
const fxPictures = window.S88FxPictures;
fxPictures.host({ song, insertSpec, clone, O, padStrip: defaultPadStrip, render: () => scheduleRender(), dispatch: (ops, o, quiet) => (quiet ? dispatchQuiet(ops, o) : Doc.dispatch(ops, o)) });

let _neZoomBound = false;
function bindNeZoomGestures() {
  if (_neZoomBound) return;
  _neZoomBound = true;
  document.addEventListener('wheel', ev => {
    if (!ui.editor) return;
    if (!(ev.ctrlKey || ev.metaKey)) return;
    const inNe = ev.target && ev.target.closest ? ev.target.closest('.ne-body') : null;
    if (!inNe) return;
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.12 : 0.89;
    const tr = song() && song().tracks && song().tracks[ui.editor.track];
    const isDr = !!(tr && tr.mode === 3);
    if (ev.shiftKey) {
      const curH = ui.editor.row_h || (isDr ? 52 : 24);
      ui.editor.row_h = clamp(Math.round(curH * factor), isDr ? 24 : 14, isDr ? 88 : 52);
    } else {
      const curW = ui.editor.step_w || 64;
      ui.editor.step_w = clamp(Math.round(curW * factor), 16, 180);
    }
    ui.editor.auto_fit = false;
    scheduleRender();
  }, { passive: false });
  let rTimer = null;
  window.addEventListener('resize', () => {
    const ph = document.getElementById('playhead'); if (ph) ph._headW = 0; // (the track heads are narrower on a narrow screen)
    if (!ui.editor || !ui.editor.auto_fit) return;
    clearTimeout(rTimer);
    rTimer = setTimeout(() => {
      if (!ui.editor || !ui.editor.auto_fit) return;
      const tr = song() && song().tracks && song().tracks[ui.editor.track];
      if (!tr) return;
      const pat = (ui.editor.pat >= 0 && tr.patterns) ? tr.patterns[ui.editor.pat] : null;
      const plen = pat ? Math.max(1, pat.len || 16) : Math.max(1, ui.editor.draft_len || getSongMeter(song()).barSteps);
      const fit = computeEditorFit(tr.mode === 3, plen);
      if (fit.step_w !== ui.editor.step_w || (tr.mode === 3 && fit.row_h !== ui.editor.row_h)) {
        ui.editor.step_w = fit.step_w;
        if (tr.mode === 3) ui.editor.row_h = fit.row_h;
        scheduleRender();
      }
    }, 90);
  });
}

let _secResizeBound = false;
function bindSceneStretchPointer() {
  if (_secResizeBound) return;
  _secResizeBound = true;
  let drag = null;
  const finish = () => {
    if (!drag) return;
    if (drag.pill && drag.pill.parentNode) drag.pill.remove();
    drag = null;
    ui.scene_drag = null;
    document.body.classList.remove('is-sec-resizing');
    scheduleRender();
  };
  document.addEventListener('pointerdown', ev => {
    const hd = ev.target && ev.target.closest ? ev.target.closest('[data-sec-resize]') : null;
    if (!hd || (ev.button != null && ev.button !== 0 && ev.pointerType !== 'touch')) return;
    const secIdx = Number(hd.getAttribute('data-sec-resize'));
    const s = song();
    const sec = s && s.sections && s.sections[secIdx];
    if (!sec) return;
    ev.preventDefault();
    ev.stopPropagation();
    const startBars = sec.bars || 4;
    const repeat = Math.max(1, sec.repeat || 1);
    const pill = document.createElement('div');
    pill.className = 'raw-sec-resize-pill';
    pill.textContent = (startBars * repeat) + 'b';
    pill.style.left = (ev.clientX + 12) + 'px';
    pill.style.top = Math.max(8, ev.clientY - 28) + 'px';
    document.body.appendChild(pill);
    drag = {
      secIdx,
      startX: ev.clientX,
      startBars,
      repeat,
      curBars: startBars,
      dragId: Date.now() + ':' + Math.random(),
      pill,
    };
    ui.selected_sec = secIdx;
    ui.scene_drag = { mode: 'resize', sec: secIdx };
    document.body.classList.add('is-sec-resizing');
    scheduleRender();
  });
  window.addEventListener('pointermove', ev => {
    if (!drag) return;
    const pxPerBar = activeBarW() * drag.repeat;
    const deltaBars = Math.round((ev.clientX - drag.startX) / pxPerBar);
    const nextBars = clamp(drag.startBars + deltaBars, 1, BARS_MAX);
    const startDisp = drag.startBars * drag.repeat;
    const nextDisp = nextBars * drag.repeat;
    drag.pill.style.left = Math.min(window.innerWidth - 90, ev.clientX + 12) + 'px';
    drag.pill.style.top = Math.max(8, ev.clientY - 28) + 'px';
    drag.pill.textContent = nextBars === drag.startBars ? (nextDisp + 'b') : (startDisp + 'b → ' + nextDisp + 'b');
    if (nextBars !== drag.curBars) {
      drag.curBars = nextBars;
      resizeScene(drag.secIdx, nextBars, drag.dragId);
      scheduleRender();
    }
  });
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  document.addEventListener('click', ev => {
    const blk = ev.target && ev.target.closest ? ev.target.closest('.scene-block[data-sec]') : null;
    if (!blk || ev.target.closest('button') || ev.target.closest('.scene-resize')) return;
    const secIdx = Number(blk.getAttribute('data-sec'));
    if (!Number.isFinite(secIdx)) return;
    ui.selected_sec = secIdx;
    document.querySelectorAll('.scene-block[data-sec]').forEach(el => {
      el.classList.toggle('selected', Number(el.getAttribute('data-sec')) === secIdx);
    });
    saveUiStateSync();
  });
}

const defaultPreviewLfo = M.lfo({ div: DEFAULT_LFO_DIV });
function drawAllLfoCanvases(nowMs) {
  const nodes = document.querySelectorAll('canvas[data-lfo-cvs]');
  if (!nodes.length) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  nodes.forEach(cvs => {
    if (!cvs.getClientRects().length) return;
    const key = cvs.getAttribute('data-lfo-cvs') || '';
    const parts = key.split(':');
    const ti = Number(parts[0]);
    const li = clamp(Number(parts[1]) || 0, 0, 3);
    const isGlob = isGlobalLfoBank(ti);
    const tr = isGlob ? null : s.tracks[ti];
    if (!isGlob && !tr) return;
    const tSt = isGlob ? null : getTrackSoundState(ti);
    const patch = getLfoBank(ti, (!isGlob && tr.mode === 3) ? (tSt.pad || 0) : 0);
    if (!patch) return;
    const lfo = patch?.lfo?.[li] || defaultPreviewLfo;
    const moving = window.S88Studio.lfoActive(patch, li);
    const ctx = cvs.getContext && cvs.getContext('2d');
    if (!ctx) return;
    const w = Math.max(22, Math.round(parseInt(cvs.style.width, 10) || cvs.clientWidth || 132));
    const h = Math.max(14, Math.round(parseInt(cvs.style.height, 10) || cvs.clientHeight || 22));
    const col = !moving ? '#76736A' : LFO_COLORS[li] || '#1D5BFF'; // (grey until it moves something)
    const uni = !!lfo.uni;
    const depth = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
    const sig = !moving
      ? [w, h, col, uni ? 1 : 0, depth, lfo.wave ?? '', lfo.shape ?? '', lfo.table ?? '', lfo.pos ?? 0, lfo.posY ?? 0, lfo.posZ ?? 0, lfo.rate ?? 0, lfo.sync ? 1 : 0, lfo.div ?? 0, 'idle'].join('|')
      : '';
    if (!moving && cvs.dataset.lfoStaticSig === sig) return;
    if (moving && (nowMs - (cvs._lfoAnimAt || 0) < 33)) return;
    if (moving) cvs._lfoAnimAt = nowMs || 0;
    if (cvs.dataset.lfoStaticSig !== sig) cvs.dataset.lfoStaticSig = sig;
    if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Flat crisp white surface + light zero axis
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    const midY = uni ? h - 3 : h * 0.5;
    ctx.strokeStyle = '#D4D1C7';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();

    const amp = uni ? (h - 6) * depth : (h * 0.5 - 3) * depth;
    const cycles = w >= 110 ? 2 : 1;
    const mapY = val => uni ? (h - 3 - val * amp) : (h * 0.5 - val * amp);
    const steps = Math.min(84, Math.max(32, w));

    // Flat tint fill
    ctx.beginPath();
    ctx.moveTo(0, midY);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      ctx.lineTo(u * w, mapY(previewLfo(lfo, u * cycles)));
    }
    ctx.lineTo(w, midY);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.globalAlpha = moving ? 0.12 : 0.06;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp waveform stroke
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const y = mapY(previewLfo(lfo, u * cycles));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = moving ? 1.6 : 1.3;
    ctx.stroke();

    // Subtle phase hairline + small dot ONLY while the LFO is actively routed
    if (moving) {
      const hz = lfoFreqHz(lfo, bpm);
      const phNow = ((tSec * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;
      const cx = phNow * w;
      const cy = mapY(previewLfo(lfo, phNow * cycles));
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });
}

let n9LfoPopState = null;

function closeN9LfoPopup() {
  const old = document.getElementById('n9-lfo-pop');
  if (old) old.remove();
  n9LfoPopState = null;
}

function drawLfoCubeCanvas(cvs, lfo, accent) {
  if (!cvs || !lfo) return;
  const ctx = cvs.getContext && cvs.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(160, Math.round(cvs.clientWidth || parseInt(cvs.style.width, 10) || 288));
  const ch = Math.max(80, Math.round(cvs.clientHeight || parseInt(cvs.style.height, 10) || 104));
  if (cvs.width !== Math.round(cw * dpr) || cvs.height !== Math.round(ch * dpr)) {
    cvs.width = Math.round(cw * dpr);
    cvs.height = Math.round(ch * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const tbl = lfo.table || 'LFO SHAPES';
  const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
  const curSet = rom.find(t => t && t.name === tbl) || rom[0];
  const axis = wavecubeStackAxis(curSet);
  const xL = clamp((lfo.pos != null ? Number(lfo.pos) : 0) / 127, 0, 1);
  const yL = clamp((lfo.posY != null ? Number(lfo.posY) : 0) / 127, 0, 1);
  const zL = clamp((lfo.posZ != null ? Number(lfo.posZ) : 0) / 127, 0, 1);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cw, ch);

  const splitX = Math.round(cw * 0.48);
  const zRailW = 14;
  const zRailX = splitX - zRailW;

  // Left pane: flat thick-line isometric LFO cube
  const cx = zRailX * 0.5;
  const cy = ch * 0.52;
  const edge = Math.max(14, Math.min((zRailX - 18) / 1.732, (ch - 20) / 2.0));
  const sx = edge * 0.866;
  const sy = edge * 0.50;
  const sz = edge * 1.00;
  const proj = (px, py, pz) => {
    const rx = px - 0.5, ry = py - 0.5, rz = pz - 0.5;
    return [cx + (rx - ry) * sx, cy + (rx + ry) * sy - rz * sz];
  };
  const corners = [
    proj(0,0,0), proj(1,0,0), proj(1,1,0), proj(0,1,0),
    proj(0,0,1), proj(1,0,1), proj(1,1,1), proj(0,1,1),
  ];
  ctx.strokeStyle = '#B8B4A8';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 2]);
  for (const [a, b] of [[0,1],[0,3],[0,4]]) {
    ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
  }
  ctx.setLineDash([]);

  const zp = [proj(0,0,zL), proj(1,0,zL), proj(1,1,zL), proj(0,1,zL)];
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.moveTo(zp[0][0], zp[0][1]); ctx.lineTo(zp[1][0], zp[1][1]);
  ctx.lineTo(zp[2][0], zp[2][1]); ctx.lineTo(zp[3][0], zp[3][1]);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.8;
  for (const [a, b] of [[1,2],[2,3],[4,5],[5,6],[6,7],[7,4],[1,5],[2,6],[3,7]]) {
    ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
  }

  const orb = proj(xL, yL, zL);
  const flr = proj(xL, yL, 0);
  ctx.strokeStyle = '#4A4A44';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 2]);
  ctx.beginPath(); ctx.moveTo(orb[0], orb[1]); ctx.lineTo(flr[0], flr[1]); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#FFB800';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.8;
  ctx.fillRect(orb[0] - 4, orb[1] - 4, 8, 8);
  ctx.strokeRect(orb[0] - 4, orb[1] - 4, 8, 8);

  ctx.font = '800 8px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#111111';
  ctx.fillText('X', Math.min(zRailX - 9, corners[1][0] + 2), corners[1][1] + 3);
  ctx.fillText('Y', Math.max(2, corners[3][0] - 9), corners[3][1] + 3);
  ctx.fillText('Z', corners[4][0] - 3, Math.max(9, corners[4][1] - 3));

  // Z-elevator rail
  ctx.fillStyle = '#E8E5DC';
  ctx.fillRect(zRailX, 0, zRailW, ch);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(zRailX, 0); ctx.lineTo(zRailX, ch); ctx.stroke();
  const rMid = zRailX + zRailW * 0.5;
  const rTop = 14;
  const rBot = ch - 8;
  ctx.strokeStyle = '#8C887C';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(rMid, rTop); ctx.lineTo(rMid, rBot); ctx.stroke();
  const zThumbY = rBot - zL * Math.max(1, rBot - rTop);
  ctx.fillStyle = '#FFB800';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.6;
  ctx.fillRect(rMid - 5, zThumbY - 4, 10, 8);
  ctx.strokeRect(rMid - 5, zThumbY - 4, 10, 8);
  ctx.font = '800 8px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#111111';
  ctx.fillText('Z', rMid - 2.5, 10);

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, ch); ctx.stroke();

  // Right pane: interactive 4-row waveform selector
  const rx = splitX + 16;
  const rw = Math.max(16, cw - rx - 5);
  const yTop = 14;
  const bandH = Math.max(10, (ch - 17) / 4);
  const xRaw = clamp(Number(lfo.pos) || 0, 0, 127);
  const yRaw = clamp(Number(lfo.posY) || 0, 0, 127);
  const zRaw = clamp(Number(lfo.posZ) || 0, 0, 127);
  const activeRow = axis === 'z'
    ? clamp(Math.round((1 - zL) * 3), 0, 3)
    : (axis === 'y' ? clamp(Math.round(yL * 3), 0, 3) : clamp(Math.round(xL * 3), 0, 3));

  ctx.font = '800 8px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#111111';
  ctx.fillText(`X${Math.round(xRaw)} Y${Math.round(yRaw)} Z${Math.round(zRaw)}`, splitX + 5, 10);

  for (let row = 0; row < 4; row++) {
    const by = yTop + row * bandH;
    const isAct = row === activeRow;
    if (isAct) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(splitX + 1, by, cw - splitX - 1, bandH);
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.fillRect(splitX + 2, by + 1, 3, Math.max(1, bandH - 2));
    }
    if (row > 0) {
      ctx.strokeStyle = '#D4D1C7';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(splitX + 1, by); ctx.lineTo(cw, by); ctx.stroke();
    }
    const frac = axis === 'z' ? (1 - row / 3) : (row / 3);
    const sxPos = axis === 'x' ? frac * 127 : xRaw;
    const syPos = axis === 'y' ? frac * 127 : yRaw;
    const szPos = axis === 'z' ? frac * 127 : zRaw;
    const midY = by + bandH * 0.5;
    const amp = Math.max(3, bandH * 0.38);
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const ph = i / 64;
      const v = M.cubeAt ? M.cubeAt(tbl, sxPos, syPos, ph, szPos) : Math.sin(ph * Math.PI * 2);
      const px = rx + ph * rw;
      const py = midY - v * amp;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = isAct ? '#111111' : '#6E6A5F';
    ctx.lineWidth = isAct ? 2.0 : 1.2;
    ctx.stroke();

    ctx.font = '800 8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = isAct ? '#111111' : '#8C887C';
    ctx.fillText(String(row + 1), splitX + 7, midY + 3);
  }
}

function openN9LfoPopup(trackIdx, lfoIdx, anchorEl) {
  const ti = Number(trackIdx);
  const prevPop = (n9LfoPopState && n9LfoPopState.trackIdx === ti && n9LfoPopState.pop && n9LfoPopState.pop.isConnected)
    ? n9LfoPopState.pop : null;
  const prevLeft = prevPop ? parseFloat(prevPop.style.left) : NaN;
  const prevTop = prevPop ? parseFloat(prevPop.style.top) : NaN;
  const prevAnchorRect = (n9LfoPopState && n9LfoPopState.trackIdx === ti && n9LfoPopState.anchorRect)
    ? n9LfoPopState.anchorRect : null;
  closeN9MatrixPopup();
  closeN9LfoPopup();
  const s = song();
  const isGlob = isGlobalLfoBank(ti);
  const tr = isGlob ? null : (s && s.tracks && s.tracks[ti]);
  if (!isGlob && !tr) return;
  const padIdx = (!isGlob && tr.mode === 3) ? clamp((getTrackSoundState(ti).pad) || 0, 0, 7) : 0;
  const patch = getLfoBank(ti, padIdx);
  if (!patch) return;
  const li = clamp(Math.round(lfoIdx) || 0, 0, 3);
  const lfos = Array.isArray(patch.lfo) ? patch.lfo : [];
  const srcCode = N9_LFO_SRCS[li];
  const lfoKey = ti + ':' + padIdx + ':' + li;
  const hasRoutes = Array.isArray(patch.mod) && patch.mod.some(r => r && r.src === srcCode && r.amt !== 0);
  const rawLfo = lfos[li];
  const lfo = M.lfo(rawLfo || { div: DEFAULT_LFO_DIV });
  if (!rawLfo || (!hasRoutes && !lfo.div && !userFreeLfoKeys.has(lfoKey))) {
    lfo.div = DEFAULT_LFO_DIV;
  }
  const col = LFO_COLORS[li] || '#1D5BFF';

  const pop = document.createElement('div');
  pop.id = 'n9-lfo-pop';
  pop.className = 'raw-lfo-pop';

  const hdr = document.createElement('div');
  hdr.className = 'raw-lfo-pop-hdr';
  const tabs = document.createElement('div');
  tabs.className = 'raw-lfo-pop-tabs';
  for (let i = 0; i < 3; i++) {
    const tb = document.createElement('button');
    tb.type = 'button';
    const isCubeTab = lfos[i] && lfos[i].shape === 13;
    tb.className = 'p-btn' + (i === li ? ' active t-blue' : '');
    tb.textContent = isCubeTab ? ('L' + (i + 1) + ' ◈') : ('L' + (i + 1));
    tb.onclick = () => openN9LfoPopup(trackIdx, i, anchorEl);
    tabs.appendChild(tb);
  }
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'p-btn ico-only';
  closeBtn.textContent = '×';
  closeBtn.onclick = closeN9LfoPopup;
  hdr.append(tabs, closeBtn);
  pop.appendChild(hdr);

  const cvs = document.createElement('canvas');
  cvs.id = 'n9-lfo-pop-cvs';
  cvs.className = 'raw-lfo-pop-cvs';
  cvs.width = 288;
  cvs.height = 54;
  cvs.setAttribute('data-lfo-cvs', trackIdx + ':' + li);
  pop.appendChild(cvs);

  let lfoCubeCvs = null;
  const writeLfoFields = (fields, quiet, label) => {
    const curP = getLfoBank(ti, padIdx);
    const curArr = (curP && Array.isArray(curP.lfo)) ? clone(curP.lfo) : [{}, {}, {}];
    while (curArr.length <= li) curArr.push({ shape: 0, rate: 50, div: DEFAULT_LFO_DIV, delay: 0, retrig: 0, uni: 0, depth: 100, table: 'LFO SHAPES', pos: 0, posY: 0, posZ: 0 });
    Object.assign(curArr[li], fields);
    Object.assign(lfo, fields);
    lfoPictures.delete(lfo);
    if (curP && Array.isArray(curP.lfo) && curP.lfo[li]) lfoPictures.delete(curP.lfo[li]);
    if (isGlob) {
      globalLfoBanks[String(ti)].lfo = curArr;
      saveGlobalLfoBanks();
      if (!quiet) scheduleRender();
    } else {
      const keys = Object.keys(fields).join('+');
      setPatchField(ti, padIdx, ['lfo'], curArr, label || ('LFO ' + (li + 1) + ' ' + keys.toUpperCase()), 'lfopop:' + ti + ':' + li + ':' + keys, !!quiet);
    }
    if (lfoCubeCvs) drawLfoCubeCanvas(lfoCubeCvs, lfo, col);
    drawAllLfoCanvases(performance.now());
  };
  const writeLfoField = (field, val, quiet) => writeLfoFields({ [field]: val }, quiet);

  // Full LFO Shape grid including WAVECUBE (shape 13)
  const shapeRow = document.createElement('div');
  shapeRow.className = 'raw-lfo-shapes grid-4';
  const shapeDefs = [
    { i: 13, lbl: 'CUBE', tone: 'cyan' },
    { i: 0,  lbl: 'SINE' },
    { i: 1,  lbl: 'TRI' },
    { i: 2,  lbl: 'SAW+' },
    { i: 3,  lbl: 'SAW−' },
    { i: 4,  lbl: 'SQR' },
    { i: 5,  lbl: 'PULSE' },
    { i: 6,  lbl: 'S&H' },
    { i: 7,  lbl: 'SMOOTH' },
    { i: 9,  lbl: 'BOUNCE' },
    { i: 10, lbl: 'EXPO' },
    { i: 12, lbl: 'GLIDE' },
  ];
  shapeDefs.forEach(sd => {
    const sb = document.createElement('button');
    sb.type = 'button';
    const isAct = lfo.shape === sd.i;
    sb.className = 'p-btn' + (sd.tone ? (' t-' + sd.tone) : '') + (isAct ? (sd.tone ? ' active' : ' active t-amber') : '');
    sb.textContent = sd.lbl;
    sb.onclick = () => {
      if (sd.i === 13) {
        const pl = M.lfoPlace ? M.lfoPlace(lfo.shape) : -1;
        const initPos = (lfo.shape !== 13 && pl >= 0 && M.lfoPlacePos) ? M.lfoPlacePos(pl) : (lfo.pos || 0);
        writeLfoFields({ shape: 13, table: lfo.table || 'LFO SHAPES', pos: initPos, posY: lfo.posY || 0, posZ: lfo.posZ || 0 }, false, 'LFO ' + (li + 1) + ' CUBE');
      } else {
        writeLfoField('shape', sd.i, false);
      }
      openN9LfoPopup(trackIdx, li, anchorEl);
      scheduleRender();
    };
    shapeRow.appendChild(sb);
  });
  pop.appendChild(shapeRow);

  const slider = window.S88Studio.infoSlider;

  // Interactive 3D Wavecube LFO section when shape === 13 (CUBE)
  if (lfo.shape === 13) {
    const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
    const curTbl = lfo.table || 'LFO SHAPES';
    const curSet = rom.find(t => t && t.name === curTbl) || rom[0];
    const dims = (curSet && Array.isArray(curSet.dims)) ? curSet.dims : [9, 1, 1];

    const cBar = document.createElement('div');
    cBar.className = 'raw-cube-bar';
    const tblBtn = document.createElement('button');
    tblBtn.type = 'button';
    tblBtn.className = 'p-menu t-cyan';
    tblBtn.innerHTML = '<span class="p-menu-lbl">◈ ' + curTbl.replace(/[<>&]/g, '') + '</span><span class="p-menu-caret">▸</span>';
    tblBtn.onclick = ev => {
      ev.stopPropagation();
      const lfoSets = rom.filter(t => t && t.name === 'LFO SHAPES');
      const cubes3d = rom.filter(t => t && t.name !== 'LFO SHAPES' && t.dims && (t.dims[1] > 1 || t.dims[2] > 1 || /CUBE/i.test(t.name)));
      const tables1d = rom.filter(t => t && t.name !== 'LFO SHAPES' && (!t.dims || (t.dims[1] <= 1 && t.dims[2] <= 1 && !/CUBE/i.test(t.name))));
      const mkItem = t => ({
        label: t.name,
        active: t.name === curTbl,
        onSelect: () => {
          writeLfoFields({ shape: 13, table: t.name }, false, 'LFO CUBE ' + t.name);
          openN9LfoPopup(trackIdx, li, anchorEl);
          scheduleRender();
        },
      });
      const menuItems = [];
      lfoSets.forEach(t => menuItems.push(mkItem(t)));
      if (cubes3d.length) menuItems.push({ label: '3D WAVECUBES (' + cubes3d.length + ')', children: cubes3d.map(mkItem) });
      if (tables1d.length) menuItems.push({ label: 'WAVETABLES (' + tables1d.length + ')', children: tables1d.map(mkItem) });
      renderRawDeepMenuCols(menuItems, tblBtn.getBoundingClientRect(), tblBtn);
    };
    const rndBtn = document.createElement('button');
    rndBtn.type = 'button';
    rndBtn.className = 'p-btn t-amber';
    rndBtn.title = 'Pick random 3D Wavecube LFO & position';
    rndBtn.textContent = 'RND 3D';
    rndBtn.onclick = () => {
      const cubes3d = rom.filter(t => t && t.dims && (t.dims[1] > 1 || t.dims[2] > 1 || /CUBE/i.test(t.name)));
      const pick = cubes3d.length ? cubes3d[Math.floor(Math.random() * cubes3d.length)] : { name: 'LFO SHAPES' };
      writeLfoFields({
        shape: 13,
        table: pick.name,
        pos: Math.round(12 + Math.random() * 104),
        posY: Math.round(12 + Math.random() * 104),
        posZ: Math.round(12 + Math.random() * 104),
      }, false, 'RANDOM LFO CUBE');
      openN9LfoPopup(trackIdx, li, anchorEl);
      scheduleRender();
    };
    cBar.append(tblBtn, rndBtn);
    pop.appendChild(cBar);

    lfoCubeCvs = document.createElement('canvas');
    lfoCubeCvs.className = 'raw-lfo-cube-cvs';
    lfoCubeCvs.width = 288;
    lfoCubeCvs.height = 104;
    lfoCubeCvs.title = 'Drag cube: X & Z up/down (Shift: Y) · Click right waveforms to select · Dbl-click: center';
    const lfoAxis = wavecubeStackAxis(curSet);
    const scrubLfoCube = (ev, quiet, zone, moved) => {
      const rect = lfoCubeCvs.getBoundingClientRect();
      const localX = ev.clientX - rect.left;
      const localY = ev.clientY - rect.top;
      const splitX = rect.width * 0.48;
      const zRailX = splitX - 16;
      if (zone === 'zrail') {
        const nz = clamp(1 - (localY - 12) / Math.max(1, rect.height - 18), 0, 1);
        writeLfoField('posZ', Math.round(nz * 127), quiet);
      } else if (zone === 'cube') {
        const nx = clamp(localX / Math.max(1, zRailX), 0, 1);
        const ny = clamp(1 - localY / Math.max(1, rect.height), 0, 1);
        if (ev.shiftKey) {
          writeLfoFields({ pos: Math.round(nx * 127), posY: Math.round(ny * 127) }, quiet, 'LFO CUBE SCRUB');
        } else {
          writeLfoFields({ pos: Math.round(nx * 127), posZ: Math.round(ny * 127) }, quiet, 'LFO CUBE SCRUB');
        }
      } else {
        const wy = clamp((localY - 14) / Math.max(1, rect.height - 17), 0, 1);
        const rowIdx = clamp(Math.floor(wy * 4), 0, 3);
        const rowVal = moved ? wy : (rowIdx / 3);
        const wx = clamp((localX - splitX) / Math.max(1, rect.width - splitX), 0, 1);
        if (lfoAxis === 'z') {
          const upd = { posZ: Math.round((1 - rowVal) * 127) };
          if (moved) upd.posY = Math.round(wx * 127);
          writeLfoFields(upd, quiet, 'LFO CUBE SELECT');
        } else if (lfoAxis === 'y') {
          const upd = { posY: Math.round(rowVal * 127) };
          if (moved) upd.pos = Math.round(wx * 127);
          writeLfoFields(upd, quiet, 'LFO CUBE SELECT');
        } else {
          writeLfoField('pos', Math.round(rowVal * 127), quiet);
        }
      }
    };
    lfoCubeCvs.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      const rect = lfoCubeCvs.getBoundingClientRect();
      const localX = ev.clientX - rect.left;
      const splitX = rect.width * 0.48;
      const zRailX = splitX - 16;
      const zone = localX >= splitX ? 'wave' : (localX >= zRailX ? 'zrail' : 'cube');
      const startX = ev.clientX, startY = ev.clientY;
      let moved = false;
      lfoCubeCvs.setPointerCapture?.(ev.pointerId);
      scrubLfoCube(ev, true, zone, false);
      const onMove = mv => {
        if (!moved && Math.hypot(mv.clientX - startX, mv.clientY - startY) > 4) moved = true;
        scrubLfoCube(mv, true, zone, moved);
      };
      const onUp = uv => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        scrubLfoCube(uv, false, zone, moved);
        openN9LfoPopup(trackIdx, li, anchorEl);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
    lfoCubeCvs.addEventListener('wheel', ev => {
      ev.preventDefault();
      const nz = clamp(Math.round((lfo.posZ || 0) + (ev.deltaY < 0 ? 5 : -5)), 0, 127);
      writeLfoField('posZ', nz, false);
    }, { passive: false });
    lfoCubeCvs.addEventListener('dblclick', ev => {
      ev.preventDefault();
      writeLfoFields({ pos: 64, posY: 64, posZ: 64 }, false, 'LFO CUBE CENTER');
      openN9LfoPopup(trackIdx, li, anchorEl);
    });
    pop.appendChild(lfoCubeCvs);
    drawLfoCubeCanvas(lfoCubeCvs, lfo, col);

    const xyzRow = document.createElement('div');
    xyzRow.className = dims[1] > 1 || dims[2] > 1 ? 'raw-lfo-xyz' : 'raw-col';
    slider(xyzRow, 'CUBE X', lfo.pos || 0, 0, 127, (v, q) => writeLfoField('pos', v, q), v => String(Math.round(v)), 0);
    if (dims[1] > 1 || dims[2] > 1) {
      slider(xyzRow, 'CUBE Y', lfo.posY || 0, 0, 127, (v, q) => writeLfoField('posY', v, q), v => String(Math.round(v)), 0);
      slider(xyzRow, 'CUBE Z', lfo.posZ || 0, 0, 127, (v, q) => writeLfoField('posZ', v, q), v => String(Math.round(v)), 0);
    }
    pop.appendChild(xyzRow);
  }

  // Sync / Retrig / Uni row + always-visible Tempo Sync divisions (default 1/4 = 1 beat)
  const divLabels = (M.LFO_DIVS || ['FREE', '1/32', '1/16 T', '1/16', '1/16 DOT', '1/8 T', '1/8', '1/8 DOT', '1/4 T', '1/4', '1/4 DOT', '1/2 T', '1/2', '1/2 DOT', '1 BAR', '2 BARS', '3 BARS', '4 BARS', '8 BARS', '16 BARS', '32 BARS']);
  const syncBadge = document.createElement('div');
  syncBadge.className = 'raw-lfo-sync-badge';
  syncBadge.textContent = lfo.div ? ('SYNC · ' + (divLabels[lfo.div] || '1/4') + (lfo.div === DEFAULT_LFO_DIV ? ' (1 BEAT)' : '')) : 'FREE · Hz';
  pop.appendChild(syncBadge);

  const optRow = document.createElement('div');
  optRow.className = 'raw-cluster';
  const syncModeBtn = document.createElement('button');
  syncModeBtn.type = 'button';
  syncModeBtn.className = 'p-btn' + (lfo.div ? ' active t-cyan' : '');
  syncModeBtn.textContent = 'SYNC';
  syncModeBtn.onclick = () => {
    userFreeLfoKeys.delete(lfoKey);
    const nextD = lfo.div ? lfo.div : (lastSyncLfoDiv.get(lfoKey) || DEFAULT_LFO_DIV);
    lastSyncLfoDiv.set(lfoKey, nextD);
    writeLfoField('div', nextD, false);
    openN9LfoPopup(trackIdx, li, anchorEl);
  };
  const freeModeBtn = document.createElement('button');
  freeModeBtn.type = 'button';
  freeModeBtn.className = 'p-btn' + (!lfo.div ? ' active t-amber' : '');
  freeModeBtn.textContent = 'FREE';
  freeModeBtn.onclick = () => {
    userFreeLfoKeys.add(lfoKey);
    if (lfo.div) lastSyncLfoDiv.set(lfoKey, lfo.div);
    writeLfoField('div', 0, false);
    openN9LfoPopup(trackIdx, li, anchorEl);
  };
  const retBtn = document.createElement('button');
  retBtn.type = 'button';
  retBtn.className = 'p-btn' + (lfo.retrig ? ' active t-amber' : '');
  retBtn.textContent = 'RETRIG';
  retBtn.onclick = () => {
    lfo.retrig = lfo.retrig ? 0 : 1;
    retBtn.classList.toggle('active', !!lfo.retrig);
    writeLfoField('retrig', lfo.retrig, false);
  };
  const uniBtn = document.createElement('button');
  uniBtn.type = 'button';
  uniBtn.className = 'p-btn' + (lfo.uni ? ' active t-blue' : '');
  uniBtn.textContent = lfo.uni ? 'UNI' : 'BI';
  uniBtn.onclick = () => {
    lfo.uni = lfo.uni ? 0 : 1;
    uniBtn.classList.toggle('active', !!lfo.uni);
    uniBtn.textContent = lfo.uni ? 'UNI' : 'BI';
    writeLfoField('uni', lfo.uni, false);
  };
  optRow.append(syncModeBtn, freeModeBtn, retBtn, uniBtn);
  pop.appendChild(optRow);

  const syncGrid = document.createElement('div');
  syncGrid.className = 'raw-lfo-sync-grid';
  const syncChoices = [
    [1, '1/32', '1/8 beat'],
    [3, '1/16', '1/4 beat'],
    [2, '1/16T', '1/6 beat'],
    [4, '1/16D', '3/8 beat'],
    [6, '1/8', '1/2 beat'],
    [5, '1/8T', '1/3 beat'],
    [7, '1/8D', '3/4 beat'],
    [9, '1/4', '1 beat (default)'],
    [8, '1/4T', '2/3 beat'],
    [10, '1/4D', '1.5 beats'],
    [12, '1/2', '2 beats'],
    [13, '1/2D', '3 beats'],
    [14, '1 BAR', '4 beats (1 bar)'],
    [15, '2 BARS', '2 bars'],
    [17, '4 BARS', '4 bars'],
    [18, '8 BARS', '8 bars'],
    [19, '16 BARS', '16 bars'],
  ];
  syncChoices.forEach(([divIdx, lbl, tip]) => {
    if (divIdx >= divLabels.length) return;
    const db = document.createElement('button');
    db.type = 'button';
    db.className = 'p-btn' + (lfo.div === divIdx ? ' active t-cyan' : '');
    db.setAttribute('data-lfo-div', String(divIdx));
    db.title = tip;
    db.textContent = lbl;
    db.onclick = () => {
      userFreeLfoKeys.delete(lfoKey);
      lastSyncLfoDiv.set(lfoKey, divIdx);
      writeLfoField('div', divIdx, false);
      openN9LfoPopup(trackIdx, li, anchorEl);
    };
    syncGrid.appendChild(db);
  });
  pop.appendChild(syncGrid);

  if (!lfo.div) {
    slider(pop, 'RATE', lfo.rate, 0, 127, (v, q) => writeLfoField('rate', v, q), v => {
      const hz = lfoFreqHz({ rate: v, div: 0 }, s.bpm || 120);
      return hz.toFixed(hz < 1 ? 2 : 1) + ' Hz';
    }, 50);
  }
  slider(pop, 'DEPTH', lfo.depth, 0, 100, (v, q) => writeLfoField('depth', v, q), v => v + '%', 100);
  slider(pop, 'DELAY', lfo.delay || 0, 0, 5000, (v, q) => writeLfoField('delay', v, q), fmtMs, 0);

  // Active routes
  const rtTitle = document.createElement('div');
  rtTitle.className = 'raw-card-title';
  rtTitle.textContent = 'MODULATION ROUTES';
  pop.appendChild(rtTitle);
  const curMods = Array.isArray(patch.mod) ? patch.mod.filter(r => r && r.src === srcCode && r.amt !== 0) : [];
  if (curMods.length) {
    curMods.forEach(r => {
      const rr = document.createElement('div');
      rr.className = 'raw-lfo-rt-row';
      slider(rr, r.dst, r.amt, -100, 100, (v, q) => setPatchModRoute(trackIdx, padIdx, li, r.dst, v, q), v => (v > 0 ? '+' : '') + v + '%', 0);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'p-btn ico-only t-red';
      del.textContent = '×';
      del.onclick = () => {
        setPatchModRoute(trackIdx, padIdx, li, r.dst, 0, false);
        openN9LfoPopup(trackIdx, li, anchorEl);
      };
      rr.appendChild(del);
      pop.appendChild(rr);
    });
  } else {
    const empty = document.createElement('div');
    empty.className = 'raw-note-txt';
    empty.textContent = 'Drag L' + (li + 1) + ' onto any slider/cube or tap a target:';
    pop.appendChild(empty);
  }
  const nextLfoNum = ((li + 1) % 3) + 1;
  const addRow = document.createElement('div');
  addRow.className = 'raw-lfo-shapes';
  const quickDsts = ti === FX_LFO_BANK
    ? ['FX 1 RET', 'FX 1 FEED', 'FX 1 P1', 'FX 1 P2', 'FX 2 RET', 'FX 2 P1', 'FX 2 P2', 'FX 3 RET', 'FX 3 P1', 'FX 3 P2', 'LFO ' + nextLfoNum + ' SHAPE']
    : (ti === MIX_LFO_BANK
      ? ['EQ LOW', 'EQ MID', 'EQ HIGH', 'MIX GLUE', 'MIX TAPE', 'CONSOLE DRIVE', 'MIX GAIN', 'MIX CEIL', 'MASTER OUTPUT', 'LFO ' + nextLfoNum + ' SHAPE']
      : (ti === BUS_LFO_BANK
        ? ['BUS 1 LVL', 'BUS 1 PAN', 'BUS 1 SEND', 'BUS 1 FB', 'BUS 1 FX MIX', 'BUS 2 LVL', 'BUS 2 FX MIX', 'LFO ' + nextLfoNum + ' SHAPE']
        : (ti === VID_LFO_BANK
          ? ['VID SCRUB', 'LFO ' + nextLfoNum + ' SHAPE']
          : (ti === TRANS_LFO_BANK
            ? ['TRANS MIX', 'LFO ' + nextLfoNum + ' SHAPE']
            : (ti === BAR_LFO_BANK
              ? ['SONG BPM', 'LFO ' + nextLfoNum + ' SHAPE']
              : (ti === CHORD_LFO_BANK || ti === SEC_LFO_BANK
                ? ['LFO ' + nextLfoNum + ' SHAPE']
                : ['CUTOFF', 'RESONANCE', 'DRIVE', 'PITCH', 'VOICE PAN', 'VOICE VOLUME', 'AMP ENV A', 'AMP ENV D', 'AMP ENV S', 'AMP ENV R', 'OP A TABLE Y', 'OP A TABLE Z', 'OP A DAMP', 'LFO ' + nextLfoNum + ' SHAPE']))))));
  quickDsts.forEach(dst => {
    const ab = document.createElement('button');
    ab.type = 'button';
    ab.className = 'p-btn';
    ab.textContent = '+' + dst.replace('RESONANCE', 'RES').replace('VOICE ', 'V.').replace('AMP ENV ', 'ENV ').replace('OP A TABLE Y', 'CUBE X').replace('OP A TABLE Z', 'CUBE Y').replace('OP A DAMP', 'CUBE Z').replace('MASTER OUTPUT', 'OUT').replace('MIX ', '').replace(' SHAPE', ' CUBE');
    ab.onclick = () => {
      setPatchModRoute(ti, padIdx, li, dst, 60, false);
      openN9LfoPopup(ti, li, anchorEl);
      scheduleRender();
    };
    addRow.appendChild(ab);
  });
  pop.appendChild(addRow);

  document.body.appendChild(pop);
  let rect = null;
  if (anchorEl && anchorEl.isConnected) {
    const r = anchorEl.getBoundingClientRect();
    if (r.width > 0 || r.height > 0) rect = r;
  }
  if (!rect) {
    const liveCvs = document.querySelector('canvas[data-lfo-cvs="' + trackIdx + ':' + li + '"]')
      || document.querySelector('canvas[data-lfo-cvs^="' + trackIdx + ':"]');
    const liveEl = liveCvs ? (liveCvs.closest('.p-lfo, .th-lfo-tile') || liveCvs) : null;
    if (liveEl) {
      const lr = liveEl.getBoundingClientRect();
      if (lr.width > 0 || lr.height > 0) rect = lr;
    }
  }
  if (!rect) rect = prevAnchorRect || { left: 180, top: 120, right: 240, bottom: 160 };
  const pw = pop.offsetWidth || 320;
  const ph = pop.offsetHeight || 420;
  let x;
  let y;
  if (Number.isFinite(prevLeft) && Number.isFinite(prevTop)) {
    x = clamp(Math.round(prevLeft), 8, Math.max(8, window.innerWidth - pw - 8));
    y = clamp(Math.round(prevTop), 8, Math.max(8, window.innerHeight - ph - 8));
  } else {
    x = Math.round(rect.right + 8);
    if (x + pw > window.innerWidth - 8) x = Math.max(8, Math.round(rect.left - pw - 8));
    if (x + pw > window.innerWidth - 8) x = Math.max(8, window.innerWidth - pw - 8);
    y = clamp(Math.round(rect.top - 10), 8, Math.max(8, window.innerHeight - ph - 8));
  }
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  n9LfoPopState = { trackIdx, lfoIdx: li, pop, anchorRect: rect };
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
  let ptrLfoDrag = null;
  let suppressLfoClickUntil = 0;
  const LFO_DROP_SEL = '[data-mod-drop][data-mod-track],.row-auto-lane[data-auto-track],.op-lane-seg[data-lane-key]';
  const findLfoDropTarget = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const direct = el && el.closest ? el.closest(LFO_DROP_SEL) : null;
    if (direct) return direct;
    const envSvg = el && el.closest ? el.closest('.raw-adsr-svg, .raw-mseg-svg, .raw-eq-svg') : null;
    if (envSvg) {
      let best = null;
      let bestDist = 26;
      envSvg.querySelectorAll('circle[data-mod-drop][data-mod-track]').forEach(c => {
        const cr = c.getBoundingClientRect();
        const cx = cr.left + cr.width * 0.5;
        const cy = cr.top + cr.height * 0.5;
        const d = Math.hypot(x - cx, y - cy);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      });
      return best;
    }
    return null;
  };
  const resolveVecAutoAxis = (ti, lfoIdx) => {
    const tr = song() && song().tracks && song().tracks[ti];
    const mods = (tr && tr.patch && Array.isArray(tr.patch.mod)) ? tr.patch.mod : [];
    const srcCode = N9_LFO_SRCS[lfoIdx];
    const xRoutes = mods.filter(r => r && r.dst === 'VEC X' && r.amt !== 0);
    const yRoutes = mods.filter(r => r && r.dst === 'VEC Y' && r.amt !== 0);
    if (!xRoutes.length || (srcCode != null && xRoutes.some(r => r.src === srcCode))) return 'VEC X';
    if (!yRoutes.length || (srcCode != null && yRoutes.some(r => r.src === srcCode))) return 'VEC Y';
    return (lfoIdx % 2 === 0) ? 'VEC X' : 'VEC Y';
  };
  const lfoTargetLabel = tgt => {
    if (!tgt) return 'DROP ON TARGET';
    const d = tgt.getAttribute('data-mod-drop');
    if (d === 'CUBE_AUTO') return 'WAVECUBE';
    if (d === 'VEC_AUTO') {
      const ti = Number(tgt.getAttribute('data-mod-track'));
      const li = (typeof ptrLfoDrag !== 'undefined' && ptrLfoDrag) ? ptrLfoDrag.lfo : 0;
      return resolveVecAutoAxis(ti, li);
    }
    if (d) return d;
    const lop = tgt.getAttribute('data-lane-op');
    if (lop) return lop.toUpperCase();
    return 'LANE';
  };
  const applyLfoDrop = (payload, tgt) => {
    if (!payload || !tgt) return;
    if (!tgt.hasAttribute('data-mod-drop')) {
      stampLfo(payload, tgt).catch(err => { console.error(err); showS88Toast('Unable to draw LFO'); });
      return;
    }
    const ti = Number(tgt.getAttribute('data-mod-track'));
    const pad = Number(tgt.getAttribute('data-mod-pad') || 0);
    let dst = tgt.getAttribute('data-mod-drop') || 'VEC X';
    const lfoIdx = clamp(Number(payload.lfo) || 0, 0, 3);
    if (dst === 'CUBE_AUTO') {
      const cubePatch = activePatchFor(song() && song().tracks && song().tracks[ti], pad);
      dst = wavecubeModDst(cubePatch && cubePatch.ops && cubePatch.ops[0], 0, lfoIdx === 0 ? 'X' : (lfoIdx === 1 ? 'Y' : 'Z'));
    } else if (dst === 'VEC_AUTO') {
      dst = resolveVecAutoAxis(ti, lfoIdx);
    }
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
  };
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
    const hS = svg.querySelector('[data-env-handle="s"]');
    const rA = svg.querySelector('[data-env-mod-ring="a"]');
    const rDS = svg.querySelector('[data-env-mod-ring="ds"]');
    const rS = svg.querySelector('[data-env-mod-ring="s"]');
    const rR = svg.querySelector('[data-env-mod-ring="r"]');
    const rectA = svg.querySelector('.env-ha');
    const rectR = svg.querySelector('.env-hr');
    const circDS = svg.querySelector('.env-hds');
    if (hA) { hA.setAttribute('cx', f1(ax)); hA.setAttribute('cy', f1(yTop)); }
    if (rA) { rA.setAttribute('cx', f1(ax)); rA.setAttribute('cy', f1(yTop)); }
    if (rectA) {
      rectA.setAttribute('x', f1(ax - 6)); rectA.setAttribute('y', f1(yTop - 6));
      if (rectA.nextElementSibling) { rectA.nextElementSibling.setAttribute('cx', f1(ax)); rectA.nextElementSibling.setAttribute('cy', f1(yTop)); }
    }
    if (hDS) { hDS.setAttribute('cx', f1(dx)); hDS.setAttribute('cy', f1(sy)); }
    if (rDS) { rDS.setAttribute('cx', f1(dx)); rDS.setAttribute('cy', f1(sy)); }
    if (circDS) {
      circDS.setAttribute('cx', f1(dx)); circDS.setAttribute('cy', f1(sy));
      if (circDS.nextElementSibling) { circDS.nextElementSibling.setAttribute('cx', f1(dx)); circDS.nextElementSibling.setAttribute('cy', f1(sy)); }
    }
    if (hS) { hS.setAttribute('cx', f1(sx)); hS.setAttribute('cy', f1(sy)); }
    if (rS) { rS.setAttribute('cx', f1(sx)); rS.setAttribute('cy', f1(sy)); }
    if (hR) { hR.setAttribute('cx', f1(rx)); hR.setAttribute('cy', f1(yBot)); }
    if (rR) { rR.setAttribute('cx', f1(rx)); rR.setAttribute('cy', f1(yBot)); }
    if (rectR) {
      rectR.setAttribute('x', f1(rx - 6)); rectR.setAttribute('y', f1(yBot - 6));
      if (rectR.nextElementSibling) { rectR.nextElementSibling.setAttribute('cx', f1(rx)); rectR.nextElementSibling.setAttribute('cy', f1(yBot)); }
    }
    const rd = svg.parentElement && svg.parentElement.querySelector('.raw-env-readout');
    if (rd) rd.textContent = `A ${fmtMs(ea)} · D ${fmtMs(ed)} · S ${Math.round(es)}% · R ${fmtMs(er)}`;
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
    } else if (handle === 's') {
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
    if (lpop && !lpop.contains(ev.target) && !(ev.target.closest && ev.target.closest('.th-lfo-tile, .raw-lfo-tile, .n9-lfo-big-cvs, .raw-deep-menu'))) {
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
    const lfoPill = ev.button === 0 && ev.target && ev.target.closest ? ev.target.closest('[data-lfo-drag]') : null;
    if (lfoPill) {
      const ti = Number(lfoPill.getAttribute('data-lfo-track')) || 0;
      const lfo = clamp(Number(lfoPill.getAttribute('data-lfo-drag')) || 0, 0, 3);
      ptrLfoDrag = { ti, lfo, startX: ev.clientX, startY: ev.clientY, active: false, ghost: null, hover: null };
      ev.preventDefault();
      return;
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
    if (ptrLfoDrag) {
      if (!ptrLfoDrag.active) {
        if (Math.hypot(ev.clientX - ptrLfoDrag.startX, ev.clientY - ptrLfoDrag.startY) < 5) return;
        ptrLfoDrag.active = true;
        document.body.classList.add('is-lfo-dragging');
        const g = document.createElement('div');
        g.id = 's88-lfo-ghost';
        g.className = 'raw-lfo-ghost';
        g.style.background = LFO_COLORS[ptrLfoDrag.lfo] || '#1D5BFF';
        g.textContent = 'L' + (ptrLfoDrag.lfo + 1) + ' · DROP ON TARGET';
        document.body.appendChild(g);
        ptrLfoDrag.ghost = g;
      }
      if (ptrLfoDrag.ghost) {
        ptrLfoDrag.ghost.style.left = (ev.clientX + 12) + 'px';
        ptrLfoDrag.ghost.style.top = (ev.clientY - 14) + 'px';
      }
      const tgt = findLfoDropTarget(ev.clientX, ev.clientY);
      if (ptrLfoDrag.hover && ptrLfoDrag.hover !== tgt) {
        ptrLfoDrag.hover.classList.remove('drop-hover');
      }
      if (tgt) tgt.classList.add('drop-hover');
      ptrLfoDrag.hover = tgt;
      if (ptrLfoDrag.ghost) {
        ptrLfoDrag.ghost.textContent = 'L' + (ptrLfoDrag.lfo + 1) + ' → ' + lfoTargetLabel(tgt);
      }
      return;
    }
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
    if (ptrLfoDrag) {
      const d = ptrLfoDrag;
      ptrLfoDrag = null;
      if (d.ghost) d.ghost.remove();
      document.body.classList.remove('is-lfo-dragging');
      document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
      if (d.active) {
        suppressLfoClickUntil = performance.now() + 280;
        const tgt = findLfoDropTarget(ev.clientX, ev.clientY) || d.hover;
        if (tgt) applyLfoDrop({ ti: d.ti, lfo: d.lfo }, tgt);
      }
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
  document.addEventListener('pointercancel', () => {
    if (!ptrLfoDrag) return;
    if (ptrLfoDrag.ghost) ptrLfoDrag.ghost.remove();
    document.body.classList.remove('is-lfo-dragging');
    document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
    ptrLfoDrag = null;
  });
  document.addEventListener('click', ev => {
    if (performance.now() < suppressLfoClickUntil && ev.target && ev.target.closest && ev.target.closest('[data-lfo-drag]')) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);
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
  const isls = document.querySelectorAll('.isl[data-mod-drop][data-mod-track], .hw-ctl[data-mod-drop][data-mod-track]');
  isls.forEach(el => {
    if (el.classList.contains('dragging')) return;
    const ti = Number(el.getAttribute('data-mod-track'));
    const pad = Number(el.getAttribute('data-mod-pad') || 0);
    const dst = el.getAttribute('data-mod-drop') || '';
    const patch = getLfoBank(ti, pad);
    const rng = el.querySelector('.isl-mod-range');
    const ndl = el.querySelector('.isl-mod-needle');
    // Keep the fill anchored at the user's setting.
    const res = evalTrackModDelta(patch, ti, dst, bpm, tSec);
    if (!res.hasRoute) {
      if (el._lastModSig !== 'off') {
        el._lastModSig = 'off';
        if (rng) rng.style.opacity = '0';
        if (ndl) ndl.style.opacity = '0';
        if (el.dataset.hwMin) window.S88HwControls.updateMod(el);
      }
      return;
    }
    const base = Number(el.getAttribute('aria-valuenow')) || 0;
    const basePct = clamp(el.dataset.hwMin ? 100 * window.S88HwControls.normFor(base, el.dataset.hwMin, el.dataset.hwMax, el.dataset.hwCurve) : Number(el.getAttribute('data-isl-pct')) || 0, 0, 100);
    const livePct = clamp(basePct + res.deltaNorm * 100, 0, 100);
    const col = LFO_COLORS[res.lfoIdx] || '#38d9ff';
    const rLeft = Math.min(basePct, livePct).toFixed(1) + '%';
    const rWidth = Math.max(1.5, Math.abs(livePct - basePct)).toFixed(1) + '%';
    const nLeft = livePct.toFixed(1) + '%';
    const sig = rLeft + '|' + rWidth + '|' + nLeft + '|' + col;
    if (el._lastModSig === sig) return;
    if (!isPlaying() && el._lastModSig && el._lastModSig !== 'off') return;
    el._lastModSig = sig;
    if (el.dataset.hwMin) { window.S88HwControls.updateMod(el, Math.min(basePct, livePct) / 100, Math.max(basePct, livePct) / 100, livePct / 100); return; }
    if (rng) {
      if (rng.style.left !== rLeft) rng.style.left = rLeft;
      if (rng.style.width !== rWidth) rng.style.width = rWidth;
      if (rng.style.background !== col) rng.style.background = col;
      if (rng.style.opacity !== '0.11') rng.style.opacity = '0.11';
    }
    if (ndl) {
      if (ndl.style.left !== nLeft) ndl.style.left = nLeft;
      if (ndl.style.background !== col) ndl.style.background = col;
      if (ndl.style.color !== col) ndl.style.color = col;
      if (ndl.style.opacity !== '0.68') ndl.style.opacity = '0.68';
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

  // 4. Live-animated ADSR & MSEG envelope handles + dashed modulated ghost curve
  document.querySelectorAll('svg.raw-adsr-svg[data-env-svg]').forEach(svg => {
    const parts = (svg.getAttribute('data-env-svg') || '0:0:0').split(':');
    const ti = Number(parts[0]) || 0;
    const pad = Number(parts[1]) || 0;
    const envIdx = Number(parts[2]) || 0;
    const tr = s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    if (!patch) return;
    const env = (envIdx === 4 ? patch.menv : (patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env)) || patch.env || {};
    const envPfx = envIdx === 4 ? 'MOD ENV ' : 'AMP ENV ';
    const ra = evalTrackModDelta(patch, ti, envPfx + 'A', bpm, tSec);
    const rd = evalTrackModDelta(patch, ti, envPfx + 'D', bpm, tSec);
    const rs = evalTrackModDelta(patch, ti, envPfx + 'S', bpm, tSec);
    const rr = evalTrackModDelta(patch, ti, envPfx + 'R', bpm, tSec);
    const modLine = svg.querySelector('.n9-env-mod-line');
    const rA = svg.querySelector('[data-env-mod-ring="a"]');
    const rDS = svg.querySelector('[data-env-mod-ring="ds"]');
    const rS = svg.querySelector('[data-env-mod-ring="s"]');
    const rR = svg.querySelector('[data-env-mod-ring="r"]');
    if (!ra.hasRoute && !rd.hasRoute && !rs.hasRoute && !rr.hasRoute) {
      if (modLine) modLine.setAttribute('opacity', '0');
      [rA, rDS, rS, rR].forEach(c => { if (c) c.setAttribute('opacity', '0'); });
      return;
    }
    const vb = (svg.getAttribute('viewBox') || '0 0 224 76').trim().split(/\s+/).map(Number);
    const w = vb[2] || 224, h = vb[3] || 76;
    const yBot = h - 10, yTop = 12, ySpan = yBot - yTop;
    const segA = (w - 28) * 0.28, segD = (w - 28) * 0.30, segS = (w - 28) * 0.14, segR = (w - 28) * 0.28;
    const ea = clamp(env.a != null ? Number(env.a) : 10, 0, 15000);
    const ed = clamp(env.d != null ? Number(env.d) : 220, 0, 30000);
    const es = clamp(env.s != null ? Number(env.s) : 80, 0, 100);
    const er = clamp(env.r != null ? Number(env.r) : 240, 0, 30000);
    const uAL = clamp(Math.pow(ea / 15000, 0.36) + (ra.hasRoute ? ra.deltaNorm : 0), 0, 1);
    const uDL = clamp(Math.pow(ed / 30000, 0.36) + (rd.hasRoute ? rd.deltaNorm : 0), 0, 1);
    const esL = clamp(es + (rs.hasRoute ? rs.deltaNorm * 100 : 0), 0, 100);
    const uRL = clamp(Math.pow(er / 30000, 0.36) + (rr.hasRoute ? rr.deltaNorm : 0), 0, 1);
    const axL = 10 + uAL * segA;
    const dxL = axL + 4 + uDL * segD;
    const syL = yBot - (esL / 100) * ySpan;
    const sxL = dxL + segS;
    const rxL = Math.min(w - 8, sxL + 4 + uRL * segR);
    const primRes = ra.hasRoute ? ra : (rd.hasRoute ? rd : (rs.hasRoute ? rs : rr));
    if (modLine) {
      modLine.setAttribute('d', `M 8,${yBot.toFixed(1)} L ${axL.toFixed(1)},${yTop.toFixed(1)} L ${dxL.toFixed(1)},${syL.toFixed(1)} L ${sxL.toFixed(1)},${syL.toFixed(1)} L ${rxL.toFixed(1)},${yBot.toFixed(1)}`);
      modLine.setAttribute('stroke', LFO_COLORS[primRes.lfoIdx] || '#1D5BFF');
      modLine.setAttribute('opacity', '0.9');
    }
    const syncRing = (el, res, cx, cy) => {
      if (!el) return;
      if (!res.hasRoute) { el.setAttribute('opacity', '0'); return; }
      el.setAttribute('cx', cx.toFixed(1));
      el.setAttribute('cy', cy.toFixed(1));
      el.setAttribute('stroke', LFO_COLORS[res.lfoIdx] || '#1D5BFF');
      el.setAttribute('opacity', '1');
    };
    syncRing(rA, ra, axL, yTop);
    syncRing(rDS, rd, dxL, syL);
    syncRing(rS, rs, sxL, syL);
    syncRing(rR, rr, rxL, yBot);
  });

  document.querySelectorAll('svg.raw-mseg-svg[data-mseg-svg]').forEach(svg => {
    const parts = (svg.getAttribute('data-mseg-svg') || '0:0').split(':');
    const ti = Number(parts[0]) || 0;
    const pad = Number(svg.getAttribute('data-mseg-pad')) || 0;
    const tr = s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    if (!patch) return;
    svg.querySelectorAll('circle[data-mseg-mod-ring]').forEach(rg => {
      const dst = rg.getAttribute('data-mod-dst') || 'AMP ENV S';
      const res = evalTrackModDelta(patch, ti, dst, bpm, tSec);
      if (!res.hasRoute) { rg.setAttribute('opacity', '0'); return; }
      rg.setAttribute('stroke', LFO_COLORS[res.lfoIdx] || '#1D5BFF');
      rg.setAttribute('r', (8 + Math.abs(res.deltaNorm) * 4).toFixed(1));
      rg.setAttribute('opacity', '1');
    });
  });

  // 5. Live-animated EQ curve overlay, vertical stems & moving handle rings (Track EQ & Master EQ)
  document.querySelectorAll('svg.raw-eq-svg[data-eq-svg]').forEach(svg => {
    const targetId = svg.getAttribute('data-eq-svg') || '';
    const ti = targetId === 'master' ? MIX_LFO_BANK : (targetId.startsWith('track:') ? Number(targetId.slice(6)) : NaN);
    if (!Number.isFinite(ti)) return;
    const bank = getLfoBank(ti, 0);
    if (!bank) return;
    const resMap = {
      low: evalTrackModDelta(bank, ti, 'EQ LOW', bpm, tSec),
      mid: evalTrackModDelta(bank, ti, 'EQ MID', bpm, tSec),
      high: evalTrackModDelta(bank, ti, 'EQ HIGH', bpm, tSec),
    };
    const anyRoute = resMap.low.hasRoute || resMap.mid.hasRoute || resMap.high.hasRoute;
    let modLine = svg.querySelector('.raw-eq-mod-line');
    if (!anyRoute) {
      if (modLine) modLine.setAttribute('opacity', '0');
      svg.querySelectorAll('circle[data-eq-mod-ring], line[data-eq-mod-stem]').forEach(el => el.setAttribute('opacity', '0'));
      return;
    }
    const baseEq = readEqForTarget(targetId);
    const modEq = Object.assign({}, baseEq);
    let primaryLfo = -1;
    ['low', 'mid', 'high'].forEach(band => {
      const res = resMap[band];
      if (!res.hasRoute) return;
      if (primaryLfo < 0) primaryLfo = res.lfoIdx;
      const baseV = baseEq[band] != null ? Number(baseEq[band]) : 64;
      modEq[band] = clamp(baseV + res.deltaNorm * 127, 0, 127);
    });
    const vb = (svg.getAttribute('viewBox') || '0 0 224 76').trim().split(/\s+/).map(Number);
    const w = vb[2] || 224;
    const h = vb[3] || 76;
    const nPts = 64;
    const pts = [];
    for (let i = 0; i <= nPts; i++) {
      const u = i / nPts;
      const hz = 20 * Math.pow(1000, u);
      const db = eqResponseDb(modEq, hz);
      const x = 8 + u * (w - 16);
      const y = eqDbToY(db, h);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
    }
    const ns = 'http://www.w3.org/2000/svg';
    if (!modLine) {
      modLine = document.createElementNS(ns, 'path');
      modLine.setAttribute('class', 'raw-eq-mod-line');
      modLine.setAttribute('fill', 'none');
      modLine.setAttribute('stroke-width', '2.2');
      modLine.setAttribute('pointer-events', 'none');
      const baseLn = svg.querySelector('.raw-eq-line');
      if (baseLn && baseLn.nextSibling) svg.insertBefore(modLine, baseLn.nextSibling);
      else svg.appendChild(modLine);
    }
    modLine.setAttribute('d', 'M ' + pts.join(' L '));
    modLine.setAttribute('stroke', LFO_COLORS[primaryLfo] || '#1D5BFF');
    modLine.setAttribute('opacity', '0.92');
    ['low', 'mid', 'high'].forEach(band => {
      const hd = svg.querySelector('circle[data-eq-handle="' + band + '"]');
      if (!hd) return;
      const res = resMap[band];
      let stem = svg.querySelector('line[data-eq-mod-stem="' + band + '"]');
      let rg = svg.querySelector('circle[data-eq-mod-ring="' + band + '"]');
      if (!res.hasRoute) {
        if (stem) stem.setAttribute('opacity', '0');
        if (rg) rg.setAttribute('opacity', '0');
        return;
      }
      const col = LFO_COLORS[res.lfoIdx] || '#1D5BFF';
      const cx = hd.getAttribute('cx') || '0';
      const baseY = hd.getAttribute('cy') || '38';
      const modDb = M.eqDb ? M.eqDb(modEq[band]) : 0;
      const modY = clamp(eqDbToY(modDb, h), 8, h - 8).toFixed(1);
      if (!stem) {
        stem = document.createElementNS(ns, 'line');
        stem.setAttribute('data-eq-mod-stem', band);
        stem.setAttribute('stroke-dasharray', '2 2');
        stem.setAttribute('stroke-width', '1.5');
        stem.setAttribute('pointer-events', 'none');
        svg.insertBefore(stem, hd);
      }
      stem.setAttribute('x1', cx);
      stem.setAttribute('y1', baseY);
      stem.setAttribute('x2', cx);
      stem.setAttribute('y2', modY);
      stem.setAttribute('stroke', col);
      stem.setAttribute('opacity', '0.9');
      if (!rg) {
        rg = document.createElementNS(ns, 'circle');
        rg.setAttribute('data-eq-mod-ring', band);
        rg.setAttribute('fill', 'none');
        rg.setAttribute('stroke-width', '2.5');
        rg.setAttribute('pointer-events', 'none');
        svg.appendChild(rg);
      }
      rg.setAttribute('cx', cx);
      rg.setAttribute('cy', modY);
      rg.setAttribute('r', '7');
      rg.setAttribute('stroke', col);
      rg.setAttribute('opacity', '1');
    });
  });
}

let _idleCanvasPainted = false;

function updateLiveMetersAndVisuals(nowMs) {
  const playingNow = isPlaying();
  if (M.meters) {
    document.querySelectorAll('.track-vu-fill[data-vu-track]').forEach(el => {
      const ti = Number(el.getAttribute('data-vu-track'));
      const vStr = clamp(Number(M.meters[ti] || 0) * 140, 0, 100).toFixed(1) + '%';
      if (el._lastVu === vStr) return;
      el._lastVu = vStr;
      if (el.classList.contains('vert')) el.style.height = vStr;
      else el.style.width = vStr;
    });
  }
  if (M.status && M.status.mix && Array.isArray(M.status.mix.groups)) {
    document.querySelectorAll('.group-vu-fill[data-vu-group]').forEach(el => {
      const gi = Number(el.getAttribute('data-vu-group'));
      const gp = M.status.mix.groups[gi];
      const vStr = clamp(Number((gp && gp.peak) || 0) * 140, 0, 100).toFixed(1) + '%';
      if (el._lastVu === vStr) return;
      el._lastVu = vStr;
      if (el.classList.contains('vert')) el.style.height = vStr;
      else el.style.width = vStr;
    });
  }
  if (M.status && M.status.mix && Array.isArray(M.status.mix.pads)) {
    document.querySelectorAll('.pad-vu-fill[data-vu-pad]').forEach(el => {
      const key = (el.getAttribute('data-vu-pad') || '').split(':');
      const ti = Number(key[0]);
      const pi = Number(key[1]);
      const row = M.status.mix.pads[ti];
      const pk = Array.isArray(row) ? Number(row[pi] || 0) : 0;
      const vStr = clamp(pk * 140, 0, 100).toFixed(1) + '%';
      if (el._lastVu === vStr) return;
      el._lastVu = vStr;
      if (el.classList.contains('vert')) el.style.height = vStr;
      else el.style.width = vStr;
    });
  }
  if (M.masterLR) {
    const lPct = clamp(Number(M.masterLR[0] || 0) * 140, 0, 100).toFixed(1) + '%';
    const rPct = clamp(Number(M.masterLR[1] || 0) * 140, 0, 100).toFixed(1) + '%';
    document.querySelectorAll('.master-vu-fill[data-vu-master="L"]').forEach(el => {
      if (el._lastVu === lPct) return;
      el._lastVu = lPct;
      if (el.classList.contains('vert')) el.style.height = lPct; else el.style.width = lPct;
    });
    document.querySelectorAll('.master-vu-fill[data-vu-master="R"]').forEach(el => {
      if (el._lastVu === rPct) return;
      el._lastVu = rPct;
      if (el.classList.contains('vert')) el.style.height = rPct; else el.style.width = rPct;
    });
  }
  const activeVid = playingNow || !!(videoRuntime.previewTrans && videoRuntime.previewTrans.active);
  const scopeActive = playingNow || (M.masterMeter || 0) > 0.001 || !!ui.scope_open || !_idleCanvasPainted;
  const web = window.S88Web;
  const scopeData = scopeActive && web && typeof web.masterScopeData === 'function' ? web.masterScopeData() : null;
  const samples = scopeData ? scopeData.mono : (scopeActive && web && typeof web.masterScope === 'function' ? web.masterScope() : null);
  const bins = scopeData ? scopeData.bins : (activeVid && web && typeof web.masterSpectrum === 'function' ? web.masterSpectrum() : null);
  if (scopeActive) drawMiniScope(scopeData || samples, nowMs);
  drawAllLfoCanvases(nowMs);
  if (wavecubesMoving() || playingNow || !_idleCanvasPainted) drawAllWavecubeCanvases(nowMs);
  drawAllEqSvgs();
  drawAllModulatedInfosliders(nowMs);
  stepGlobalLfoAudio(nowMs);
  fxPictures.tick(nowMs);
  if (playingNow) stepVectorOrbits(nowMs);
  if (activeVid || !_idleCanvasPainted) renderVideoFrameNow(nowMs, samples, bins);
  _idleCanvasPainted = true;
  updateCpuMonitorDom(nowMs, false);
  if (playingNow) animateSiliconBoard(nowMs);
}

// ======================================================================= PLAYHEAD & KEYBOARD SHORTCUTS
function tick(nowMs) {
  const tTick0 = performance.now();
  const s = song();
  const ph = document.getElementById('playhead');
  const location=document.querySelector('.ds-location');
  if ((ph||location||ui.zoom_row==='overview') && s && M.transport) {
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
      window.S88SplHome.barNow = bar;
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
        if (!ph._headW) {
          const headEl = document.querySelector('.timeline .lane-head');
          ph._headW = (headEl && headEl.offsetWidth) || 220;
        }
        const headW = ph._headW;
        const leftPx = headW + bar * activeBarW();
        if (Math.abs(leftPx - (ph._lastLeft ?? -1)) >= 0.25) {
          ph._lastLeft = leftPx;
          ph.style.left = leftPx + 'px';
        }
        const phOn = playing && totalBars > 0;
        const phLoc = !playing && totalBars > 0;
        if (ph._lastOn !== phOn) { ph._lastOn = phOn; ph.classList.toggle('on', phOn); }
        if (ph._lastLoc !== phLoc) { ph._lastLoc = phLoc; ph.classList.toggle('located', phLoc); }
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
    const patLen = Math.max(1, (pat && pat.len) || 16);
    let steps = typeof M.heardSteps === 'function' ? M.heardSteps() : ((M.transport && M.transport.posSteps) || 0);
    if (statusClock.valid) {
      const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
      steps = statusClock.steps + dtSec * ((statusClock.bpm / 60) * 4);
    }
    const localStep = mod(steps, patLen);
    const neStepW = ui.editor.step_w || 34;
    const neLeft = neKeyW(tr && tr.mode === 3) + localStep * neStepW;
    if (Math.abs(neLeft - (nePh._lastLeft ?? -1)) >= 0.25) {
      nePh._lastLeft = neLeft;
      nePh.style.left = neLeft + 'px';
    }
    if (!nePh._lastOn) { nePh._lastOn = true; nePh.classList.add('on'); }
  } else if (nePh && nePh._lastOn !== false) {
    nePh._lastOn = false;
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

document.addEventListener('click', ev => {
  const t = ev.target;
  if (!t || !t.closest) return;
  const zone = t.closest('.raw-repl-console, .raw-repl, .wb-console-dock, .wb-repl-log, .raw-repl-prompt');
  if (!zone) return;
  if (t.closest('button, input, textarea, select, a, .repl-sug-item, .wb-repl-line.cmd')) return;
  const sel = window.getSelection ? String(window.getSelection() || '') : '';
  if (sel.length > 0) return;
  const inp = zone.querySelector('#wb-repl-inp') || document.getElementById('wb-repl-inp');
  if (inp && typeof inp.focus === 'function') inp.focus({ preventScroll: true });
});

document.addEventListener('focusin', ev => {
  const id = ev.target && ev.target.id;
  if (id === 'wb-repl-inp') updateReplAssist(false);
  else if (id === 'quick-repl-inp') updateReplAssist(true);
});

window.addEventListener('keydown', e => {
  if (e.target.closest?.('.studio-dialog')) return;
  const tag = e.target && e.target.tagName;
  const inEditable = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || !!e.target?.isContentEditable;
  if (inEditable && e.key !== 'Escape') return;
  if(ui.hub_open){
    if(e.key==='Escape'&&!activePicker){
      e.preventDefault();
      dispatchAction({do:'close_hub'});
    }
    return;
  }
  if (inEditable) return;
  if (ui.raw_drawer === 'browser' && !ui.editor && !activePicker) {
    if (wbHandleBrowserKeydown(e)) return;
  }
  if ((e.key === '/' && (e.ctrlKey || e.metaKey)) || (e.key === '`' && !e.metaKey && !e.ctrlKey && !e.altKey)) {
    e.preventDefault();
    dispatchAction({ do: 'toggle_quick_repl' });
    return;
  }
  if (!e.metaKey && !e.ctrlKey && !e.altKey && !ui.editor && !ui.chord_pop && !ui.cof && !ui.guide && !ui.pro && !ui.hub_open && !ui.perf_open && !ui.tuning_open && !ui.meter_open && !ui.vcheck_open) {
    const roomKeys = { '1': 'score', '2': 'arrange', '3': 'sound', '4': 'mix', '5': 'learn', '6': 'repl' };
    if (roomKeys[e.key]) {
      e.preventDefault();
      dispatchAction({ do: 'set_tab', tab: roomKeys[e.key] });
      return;
    }
  }
  if (e.key.toLowerCase() === 'o' && !e.metaKey && !e.ctrlKey && !e.altKey && !ui.raw_drawer && !readView().over.length) { e.preventDefault(); dispatchAction({ do: 'toggle_row_zoom', row: 'overview' }); return; }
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
      const steps = Math.max(1, pat.len || 16);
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
  else if (!ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.sound_editor && !ui.tf && !ui.guide && !ui.pro && !ui.home_spl && !ui.cpu_open && !ui.scope_open && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4' || e.key === '5')) {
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
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && !ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.sound_editor && !ui.tf && !ui.guide && !ui.pro && !ui.home_spl && !ui.cpu_open && !ui.scope_open) {
    if (song() && song().sections && song().sections.length) { e.preventDefault(); removeScene(ui.selected_sec); }
  } else if (e.key === 'Escape') {
    if (activePicker) { closeStellatePicker(); return; }
    if (ui.vcheck_open) { ui.vcheck_open = false; scheduleRender(); }
    else if (ui.meter_open) { ui.meter_open = false; scheduleRender(); }
    else if (ui.tuning_open) { ui.tuning_open = false; scheduleRender(); }
    else if (ui.patchbay_open) { ui.patchbay_open = false; scheduleRender(); }
    else if (ui.hub_open) dispatchAction({ do: 'close_hub' }, null, null);
    else if (ui.perf_open) { ui.perf_open = false; scheduleRender(); }
    else if (ui.style_open) { ui.style_open = false; scheduleRender(); }
    else if (ui.scope_open) { ui.scope_open = false; scheduleRender(); }
    else if (ui.cpu_open) { ui.cpu_open = false; scheduleRender(); }
    else if (ui.floppy_open) { ui.floppy_open = false; scheduleRender(); }
    else if (ui.home_spl) { ui.home_spl = null; scheduleRender(); }
    else if (ui.trans_pop) { ui.trans_pop = null; scheduleRender(); }
    else if (ui.tf) { ui.tf = null; scheduleRender(); }
    else if (ui.cell_pop) { ui.cell_pop = null; scheduleRender(); }
    else if (ui.sound_editor) { ui.sound_editor = null; scheduleRender(); }
    else if (ui.chord_pop) { stopChordLoop(false); ui.chord_pop = null; ui.home_drag = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else if (ui.pro && ui.pro.suspended) resumeProFromCof(); else scheduleRender(); }
    else if (ui.editor) { ui.editor = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else scheduleRender(); }
    else if (ui.guide) { closeGuide(false); }
    else if (ui.pro) { closePro(false); }
    else if (ui.raw_drawer) { ui.raw_drawer = ''; scheduleRender(); }
    else if (ui.zoom_row) { ui.zoom_row = null; scheduleRender(); }
    else if (ui.loop) { clearLoop(); }
  }
});

// ======================================================================= BOOT
async function boot() {
  applyLookClass(ui.look);
  try {
    await Promise.all([M.ready, SPL.ensureReady()]);
    if (!M.song && M.newSong) M.song = M.newSong();
    Doc.ensure();
    // Route engine status/playback ops (tracks[t].cur, automation, recorded notes)
    // through Doc.fromEngine so they stay in sync with shadow and never push phantom
    // in-place "EDIT" entries onto the undo stack.
    M.onEngineOps = (ops, label) => {
      if (!ops || !ops.length) return false;
      return Doc.fromEngine ? Doc.fromEngine(ops, label) : false;
    };
    M.onEngineSong = (s, label) => (Doc.engineSong ? Doc.engineSong(s, label) : false);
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
      // Repair any legacy voice/choir tracks mistakenly saved with mode=4 (MODE_AUDIO silences all notes)
      if (Array.isArray(savedSong.tracks)) {
        for (const tr of savedSong.tracks) {
          if (tr && tr.mode === 4 && !(Array.isArray(tr.clips) && tr.clips.length > 0)) {
            tr.mode = 0;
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
    if (window.S88SysModules) window.S88SysModules.onView = syncAddress;
    if (!await openAddress(location.hash)) lastAddress = addressNow(); // (a shared song's link stays until you go somewhere)
    window.addEventListener('hashchange', () => { openAddress(location.hash); });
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

// ======================================================================= ADDRESSES (routes.js: the text; here: the screen)
// Every place has a URL, kept as you move, so a link, a reload, Back and Forward all go to it.
let lastAddress = '', lastAddressAt = 0, routing = 0;
// what opens over the page: is it open, how to open it, how to close it
const OVERLAYS = {
  voices: [() => ui.vcheck_open, { do: 'open_vcheck' }, { do: 'close_vcheck' }],
  meter: [() => ui.meter_open, { do: 'open_meter_modal' }, { do: 'close_meter_modal' }],
  tuning: [() => ui.tuning_open, { do: 'open_tuning_lab' }, { do: 'close_tuning_lab' }],
  machine: [() => ui.patchbay_open, { do: 'open_patchbay' }, { do: 'close_patchbay' }],
  perform: [() => ui.perf_open, { do: 'open_perform' }, { do: 'close_perform' }],
  style: [() => ui.style_open, { do: 'toggle_style_pop' }, { do: 'toggle_style_pop' }],
  scope: [() => ui.scope_open, { do: 'toggle_scope_modal' }, { do: 'close_scope_modal' }],
  cpu: [() => ui.cpu_open, { do: 'toggle_cpu' }, { do: 'close_cpu' }],
  floppy: [() => ui.floppy_open, { do: 'open_floppy' }, { do: 'close_floppy' }],
};

// a part of a source file by its kind and name (its line moves as the file is edited); :2 the second of a name
function wbPartName(id) {
  const all = wbRuntime.parsed.methods || [], m = all.find(x => x.id === id);
  if (!m) return '';
  const same = all.filter(x => x.kind === m.kind && x.name === m.name), n = same.indexOf(m);
  return m.kind + ':' + m.name.trim() + (n > 0 ? ':' + (n + 1) : '');
}
const wbPartId = name => ((wbRuntime.parsed.methods || []).find(m => wbPartName(m.id) === name) || { id: '' }).id;

function readView() {
  const v = { at: [], section: 1, track: 1, view: '', rows: {}, over: [] };
  const mods = window.S88SysModules && window.S88SysModules.runtime;
  if (ui.raw_drawer === 'browser') {
    if (ui.wb_tab === 'rack' || ui.wb_tab === 'components') v.at = [ui.wb_tab];
    else if (ui.wb_tab === 'browser') {
      v.at = ['source', ui.wb_cat, ui.wb_sel_id].filter(Boolean);
      const part = ui.wb_view_mode === 'method' && ui.wb_sel_id ? wbPartName(ui.wb_method) : '';
      if (part) v.at.push(part);
    } else if (mods && mods.workspace && mods.workspace.type === 'workspace_doc') v.at = ['docs', mods.workspace.id, mods.docAt].filter(Boolean);
    else if (mods && mods.workspace) v.at = ['open', mods.workspace.type.replace('workspace_', ''), mods.workspace.id];
    else if (mods) v.at = ['modules', mods.cat, mods.selUid].filter(Boolean);
  } else {
    const z = String(ui.zoom_row || '').split(':');
    if (ui.raw_drawer === 'score') v.at = ['score'];
    else if (z[0] === 'overview') v.at = ['overview'];
    else if (z[0] === 'track') v.at = ['track', Number(z[1]) + 1];
    else if (z[0] === 'pad') v.at = ['track', Number(z[1]) + 1, 'pad', Number(z[2]) + 1];
    else if (z[0]) v.at = ['row', z[0]];
    v.section = (ui.selected_sec || 0) + 1;
    if (v.at[0] !== 'track') v.track = (ui.active_track || 0) + 1;
    v.view = ui.tab === 'mix' ? 'sound' : ui.tab;
    for (const k of Object.keys(ui.row_views || {})) v.rows[Number(k) + 1] = effectiveRowView(k);
  }
  const open = Object.keys(OVERLAYS).find(k => OVERLAYS[k][0]());
  if (open) v.over = open === 'perform' ? [open, ui.perf_tab] : [open];
  else if (ui.tf) v.over = ['transforms', ui.tf.sec + 1, ui.tf.track + 1, ui.tf.tab];
  else if (ui.chord_pop) v.over = ['chords', ui.chord_pop.sec + 1, ui.chord_pop.sel + 1];
  else if (ui.editor) v.over = ['notes', ui.editor.sec + 1, ui.editor.track + 1, ui.editor.pat >= 0 ? ui.editor.pat + 1 : 'new'];
  else if (ui.guide) v.over = ['compose', ui.guide.genre];
  else if (ui.pro) v.over = ['motif', ui.pro.genre];
  return v;
}
const addressNow = () => window.S88Routes.format(readView());

function syncAddress() {
  if (routing || !ui.ready || !song() || window.__JUCE__) return;
  const next = addressNow();
  if (next === lastAddress) return;
  // a new place is a step for Back; the arrow keys running down a list are one step, not fifty
  const R = window.S88Routes, step = R.place(next) !== R.place(lastAddress) && Date.now() - lastAddressAt > 600;
  lastAddress = next; lastAddressAt = Date.now();
  try { history[step ? 'pushState' : 'replaceState'](null, '', next); } catch (e) { /* the browser's limit on changes a minute */ }
}

async function openAddress(hash) {
  const view = window.S88Routes.parse(hash);
  if (!view) return tryImportFromHash(hash);
  const doc = view.at[1] === 'manual' && window.S88SysModules && window.S88SysModules.manualDoc(view.at[2]); // (#/open/manual/mix, #/modules/manual/manual:mix)
  if (doc) view.at = ['docs', doc];
  if (hash === lastAddress) return true;
  routing++;
  try { await applyView(view); await renderNow(); } finally { routing--; }
  // the address as it is now: a track or a file that is not there has been left out
  lastAddress = addressNow(); lastAddressAt = Date.now();
  if (location.hash !== lastAddress) try { history.replaceState(null, '', lastAddress); } catch (e) { /* as above */ }
  return true;
}

/** a chapter of the old manual, asked for by its name: the document that has replaced it, opened. False if none has */
function openManualDoc(id) {
  const doc = window.S88SysModules && window.S88SysModules.manualDoc(id);
  if (doc) location.hash = '#/docs/' + doc;
  return !!doc;
}
async function applyView(v) {
  const act = a => dispatchAction(a, null, null), s = song(), [page, a, b, c] = v.at, [over, x, y, z] = v.over;
  const inSong = (n, list) => clamp((Number(n) || 1) - 1, 0, Math.max(0, list.length - 1));
  // close what this address does not have open
  for (const k of Object.keys(OVERLAYS)) if (k !== over && OVERLAYS[k][0]()) await act(OVERLAYS[k][2]);
  if (ui.tf && over !== 'transforms') ui.tf = null;
  if (ui.chord_pop && over !== 'chords') await act({ do: 'close_cof' });
  if (ui.editor && over !== 'notes') await act({ do: 'close_editor' });
  if (ui.guide && over !== 'compose' && !ui.guide.suspended) closeGuide(false);
  if (ui.pro && over !== 'motif' && !ui.pro.suspended) closePro(false);
  ui.cell_pop = null; ui.trans_pop = null; ui.sound_editor = null; ui.home_spl = null;

  if (page === 'docs' && window.S88DocPage) { // (a part of the document that is open: there, and the music goes on)
    const D = window.S88DocPage, S = window.S88SysModules, w = S.runtime.workspace;
    S.runtime.docAt = b || '';
    if (ui.raw_drawer === 'browser' && ui.wb_tab === 'modules' && w && w.type === 'workspace_doc' && w.id === a && D.now) { D.go(b); return; }
    await D.ready;
    S.stopAll();
    ui.raw_drawer = 'browser';
    ui.wb_tab = 'modules';
    await ensureUnifiedLibIndex();
    const ws = a && S.findWorkspace(moduleSources(), 'doc', a);
    if (ws) S.openWorkspace(ws);
    else { S.setCategory('docs'); if (a) showS88Toast('There is no document called ' + a); }
  } else if (page === 'modules' || page === 'open' || page === 'source' || page === 'rack' || page === 'components') {
    const S = window.S88SysModules;
    if (S) S.stopAll();
    ui.raw_drawer = 'browser';
    ui.wb_tab = page === 'source' ? 'browser' : page === 'open' ? 'modules' : page;
    await ensureUnifiedLibIndex();
    if (page === 'modules' && S) {
      S.setCategory(S.CATEGORIES.some(k => k.id === a) ? a : 'studios');
      if (b) S.runtime.selUid = a === 'songs' ? b.replace(/\.json$/, '') : b;
    } else if (page === 'open' && S) {
      const ws = S.findWorkspace(moduleSources(), a, b);
      if (ws) { if (a === 'manual') S.runtime.manualChapter = ws.id; S.openWorkspace(ws); }
      else { S.setCategory('studios'); showS88Toast('There is no module called ' + b); }
    } else if (page === 'source') await openSource(a, b, c);
  } else {
    if (ui.raw_drawer === 'browser' && window.S88SysModules) window.S88SysModules.stopAll();
    ui.raw_drawer = page === 'score' ? 'score' : '';
    ui.tab = v.view || (page === 'score' ? 'score' : 'arrange');
    ui.row_views = {};
    for (const [t, k] of Object.entries(v.rows)) if (s.tracks[t - 1]) ui.row_views[String(t - 1)] = k;
    if (ui.tab === 'sound' || Object.values(ui.row_views).includes('sound')) { loadPresetsFor(false); loadPresetsFor(true); }
    ui.selected_sec = inSong(v.section, s.sections);
    ui.active_track = inSong(page === 'track' ? a : v.track, s.tracks);
    ui.zoom_row = null;
    if (page === 'track' && s.tracks[a - 1]) ui.zoom_row = b === 'pad' && c >= 1 && c <= 8 ? 'pad:' + (a - 1) + ':' + (c - 1) : 'track:' + (a - 1);
    else if (page === 'row' && ['repl', 'genre', 'video', 'buses', 'fx', 'final'].includes(a)) ui.zoom_row = a;
    else if (page === 'overview') ui.zoom_row = 'overview';
    if (ui.zoom_row === 'video') ui.viz_open = true;
  }

  if (OVERLAYS[over]) {
    if (over === 'perform' && x) ui.perf_tab = x;
    if (!OVERLAYS[over][0]()) await act(OVERLAYS[over][1]);
  } else if (over === 'notes' && s.sections.length && s.tracks.length) {
    const sec = inSong(x, s.sections), trk = inSong(y, s.tracks), pat = Number(z) - 1;
    openCellEditor(sec, trk, z === 'new', s.tracks[trk].patterns[pat] ? pat : null);
  } else if (over === 'chords' && s.sections.length) await act({ do: 'open_cof', sec: inSong(x, s.sections), chord: Number(y) - 1 });
  else if (over === 'transforms' && s.sections.length) {
    await openTransforms(inSong(x, s.sections), inSong(y, s.tracks));
    if (z && ui.tf) ui.tf.tab = z;
  } else if (over === 'compose' && !ui.guide) await openGuide(x);
  else if (over === 'motif' && !ui.pro) await openPro(x);
}

const moduleSources = () => ({
  libIndex: unifiedLibRuntime.index,
  labApps: (window.S88StudioLabs && window.S88StudioLabs.APPS) || [],
  customGenres: loadCustomGenres(),
  courses: LEARN_COURSES,
  tutorials: LEARN_TUTORIALS,
  manual: (unifiedLibRuntime.index && Array.isArray(unifiedLibRuntime.index.manual))
    ? unifiedLibRuntime.index.manual.map(m => ({ id: m.id, title: m.title || m.id, file: m.file || (m.id + '.json') }))
    : LEARN_MANUAL_FALLBACK.slice(),
  localSamplesEnabled: localSamples.enabled,
  localSampleCds: localSamples.cds,
  localSampleFiles: localSamples.files,
  localSampleQ: ui.local_sample_q || '',
});

async function openSource(cat, id, part) {
  // (addresses from before: effects were listed as the programs built from them, the oldest scores by a shorter name)
  if (cat === 'micro') {
    const x = ((unifiedLibRuntime.index && unifiedLibRuntime.index.micro) || []).find(i => i.id === id), e = x && (splScripts.effects || []).find(i => i.path === x.path);
    cat = 'effects'; if (e) id = e.id;
  }
  if (cat === 'repertoire' && id) { const x = ((unifiedLibRuntime.index && unifiedLibRuntime.index.repertoire) || []).find(i => i.was === id); if (x) id = x.id; }
  const known = getWbPackages().some(p => p.id === cat);
  if (known && cat === ui.wb_cat && id === ui.wb_sel_id && wbRuntime.code) { // (already here: a part of the same file)
    dispatchAction({ do: 'wb_select_method', id: part ? wbPartId(part) : '' }, null, null);
    return;
  }
  ui.wb_cat = known ? cat : 'studios';
  ui.wb_sel_id = '';
  if (ui.wb_cat === 'songs' && id) id = window.S88Songs.idOf(id); // (an address from when the songs were JSON files)
  const items = getWbItems(ui.wb_cat), it = items.find(i => i.id === id) || (id ? null : items[0]);
  if (!it) { if (id) showS88Toast('There is no source called ' + id); return; }
  await dispatchAction({ do: 'wb_select_item', id: it.id, path: it.path, name: it.name, kind: it.kind, skipDbl: true, part: part || '', whole: !part && !!id }, null, null);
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

function closeRawDeepMenu(restoreFocus = false) {
  const prevAnchor = rawDeepMenuAnchor;
  document.querySelectorAll('.raw-deep-menu').forEach(el => el.remove());
  document.querySelectorAll('.p-menu[aria-expanded="true"]').forEach(el => el.setAttribute('aria-expanded', 'false'));
  rawDeepMenuEl = null;
  rawDeepMenuAct = null;
  rawDeepMenuAnchor = null;
  if (restoreFocus && prevAnchor && typeof prevAnchor.focus === 'function') {
    try { prevAnchor.focus({ preventScroll: true }); } catch (_) {}
  }
}

function bindRawDeepMenuGlobal() {
  if (rawDeepMenuBound) return;
  rawDeepMenuBound = true;
  document.addEventListener('pointerdown', ev => {
    if (!rawDeepMenuEl) return;
    if (rawDeepMenuEl.contains(ev.target)) return;
    if (rawDeepMenuAnchor && rawDeepMenuAnchor.contains && rawDeepMenuAnchor.contains(ev.target)) return;
    closeRawDeepMenu(false);
  }, true);
  document.addEventListener('keydown', ev => {
    if (!rawDeepMenuEl) return;
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      ev.preventDefault();
      closeRawDeepMenu(true);
    } else if (ev.key === 'Tab') {
      closeRawDeepMenu(false);
    }
  }, true);
  window.addEventListener('resize', () => { if (rawDeepMenuEl) closeRawDeepMenu(false); });
}

function applyVoiceEngineToTrack(ti, opts) {
  const s = song();
  const tr = s && s.tracks && s.tracks[ti];
  if (!tr || !M.patch || !M.op) return;
  const eng = opts.engine != null ? Number(opts.engine) : 4;
  const vt = opts.voiceType != null ? Number(opts.voiceType) : 1;
  const st = opts.style != null ? Number(opts.style) : 1;
  const ch = opts.choir != null ? Number(opts.choir) : 1;
  const nm = String(opts.name || 'VOX-ML').slice(0, 24);
  const vOp = M.op({
    type: 'VOICE',
    engine: eng,
    voiceType: vt,
    style: st,
    choir: ch,
    level: 100,
    diction: 78,
    effort: 60,
    singRing: 24,
    env: { a: 10, d: 400, s: 88, r: 280 },
  });
  const nextPatch = M.patch({
    name: nm,
    algo: 11,
    filter: 0,
    cut: 127,
    ops: [vOp],
    width: ch > 1 ? 70 : 40,
  });
  // MODE_AUDIO (4) drops all notes in Engine.cpp; voice/choir/speech tracks run on MODE_POLY (0) or MODE_MONO (1)
  const ops = [
    O.set(['tracks', ti, 'mode'], tr.mode === 1 ? 1 : 0),
    O.set(['tracks', ti, 'patch'], nextPatch),
    O.set(['tracks', ti, 'name'], nm),
  ];
  if (!tr.lyric || !String(tr.lyric).trim()) {
    ops.push(O.set(['tracks', ti, 'lyric'], 'la ah oh ee'));
  }
  Doc.dispatch(ops, { label: 'LOAD ' + nm });
  if (!ui.row_views) ui.row_views = {};
  ui.row_views[String(ti)] = 'sound';
  saveUiStateSync();
  scheduleRender();
  const hasNotes = Array.isArray(tr.patterns) && tr.patterns.some(p => p && Array.isArray(p.notes) && p.notes.length > 0);
  if (hasNotes) dispatchAction({ do: 'vox_audition_phrase', track: ti });
  else previewNote(ti, 60, 460);
}

function rawAddTrackKind(kind) {
  const s = song();
  if (!M.newTrack || !Array.isArray(s.tracks)) return;
  if (s.tracks.length >= 8) {
    showS88Toast('Maximum 8 tracks reached');
    return;
  }
  const idx = s.tracks.length;
  let tr;
  if (kind === 'drums') {
    const baseKit = (s.tracks.find(t => t && t.mode === 3 && t.kit) || {}).kit;
    const kit = baseKit ? JSON.parse(JSON.stringify(baseKit)) : null;
    tr = M.newTrack(idx, { name: 'DRUMS ' + (idx + 1), mode: 3, kit, level: 90 });
  } else if (kind === 'voice') {
    const vPatch = M.patch ? M.patch({
      name: 'VOX-ML ' + (idx + 1),
      algo: 11,
      filter: 0,
      cut: 127,
      ops: [M.op({ type: 'VOICE', engine: 4, voiceType: 1, style: 1, choir: 1, level: 100, diction: 78, effort: 60, singRing: 24, env: { a: 10, d: 400, s: 88, r: 280 } })],
      lfo: [M.lfo({ div: DEFAULT_LFO_DIV }), M.lfo({ shape: 7, div: DEFAULT_LFO_DIV }), M.lfo({ div: DEFAULT_LFO_DIV })],
      width: 40,
    }) : null;
    tr = M.newTrack(idx, { name: 'VOX-ML ' + (idx + 1), mode: 0, patch: vPatch, level: 84, lyric: 'la ah oh ee' });
  } else {
    const mPatch = M.patch ? M.patch({
      name: 'GRAND PIANO',
      algo: 0,
      lfo: [M.lfo({ div: DEFAULT_LFO_DIV }), M.lfo({ shape: 7, div: DEFAULT_LFO_DIV }), M.lfo({ div: DEFAULT_LFO_DIV })],
    }) : null;
    tr = M.newTrack(idx, { name: 'TRACK ' + (idx + 1), mode: 0, patch: mPatch, level: 80 });
  }
  const nextTracks = s.tracks.concat([tr]);
  const nextScenes = (s.scenes || []).map(sc => Object.assign({}, sc, { pats: (sc.pats || []).concat([-1]) }));
  Doc.dispatch([O.set(['tracks'], nextTracks), O.set(['scenes'], nextScenes)], { label: 'ADD ' + kind.toUpperCase() + ' TRACK' });
  ui.active_track = idx;
  if (kind === 'voice') {
    if (!ui.row_views) ui.row_views = {};
    ui.row_views[String(idx)] = 'sound';
    saveUiStateSync();
  }
  scheduleRender();
}

const VOICE_FAMILY_ORDER = [
  'Voice & Choir',
  'Acoustic & Physical',
  'Analog & Virtual Analog',
  'Wavecube & Wavetable',
  'FM & Cross-Mod',
  'Sampled & Spectral',
  'Chiptune & Retro',
];

const INST_TYPE_ORDER = [
  'Neural Voice (VOX-ML)',
  'Sung & Choir',
  'Speech & Formant',
  '3D Wavecubes',
  'Keys & Piano',
  'Organ',
  'Guitar & Plucked',
  'Strings',
  'Brass',
  'Woodwind',
  'Bass',
  'Lead',
  'Pad',
  'Bells & Mallets',
  'Chords & Arps',
  'Voice & Choir',
  'FX & Texture',
  'Init',
];

const DRUM_FAMILY_ORDER = [
  'Acoustic & Studio',
  'Analog & Electronic',
  'Sampled & Percussion',
  'Chiptune & Retro',
  'Init',
];

function classifyPatchVoiceFamily(p) {
  const cat = String((p && p.cat) || '').toUpperCase();
  const ops = (p && p.patch && Array.isArray(p.patch.ops)) ? p.patch.ops : ((p && Array.isArray(p.ops)) ? p.ops : []);
  const op0 = String((ops[0] && ops[0].type) || '').toUpperCase();
  if (cat === 'CHIP' || cat === 'S84' || op0 === 'CHAOS') return 'Chiptune & Retro';
  if (op0 === 'VOICE' || op0 === 'FORMANT' || (op0 === 'BUILT' && cat === 'VOX')) return 'Voice & Choir';
  if (op0 === 'PIANO' || op0 === 'GUITAR' || op0 === 'STRUCK' || op0 === 'BRASS' || op0 === 'WIND' || op0 === 'PHYS' || op0 === 'PLUCK' || op0 === 'BUILT') return 'Acoustic & Physical';
  if (op0 === 'TABLE' || op0 === 'VECTOR' || op0 === 'ADD') return 'Wavecube & Wavetable';
  if (op0 === 'FM6' || op0 === 'FM4' || op0 === 'FM') return 'FM & Cross-Mod';
  if (op0 === 'SAMPLE' || op0 === 'SPLICE' || op0 === 'SPECTRA') return 'Sampled & Spectral';
  return 'Analog & Virtual Analog';
}

function classifyInstrumentType(name, rawCat, op0Type, voiceFamily) {
  const nm = String(name || '');
  const c = String(rawCat || '').toUpperCase();
  const op0 = String(op0Type || '').toUpperCase();

  if (voiceFamily === 'Voice & Choir') {
    if (c === 'BASS') return 'Bass';
    if (op0 === 'FORMANT' || /robot|whisper|talk|speech|narrat|vocod|klatt/i.test(nm)) return 'Speech & Formant';
    return 'Sung & Choir';
  }
  if (c === 'INIT' || /^init\b/i.test(nm)) return 'Init';

  const isInstCat = ['BASS', 'LEAD', 'PAD', 'KEYS', 'PLUCK', 'GUITAR', 'BRASS', 'STRINGS', 'ORGAN', 'BELL', 'VOX', 'FX', 'TEXTURE'].includes(c);
  if (isInstCat) {
    if (c !== 'ORGAN' && (op0 === 'WIND' || /\b(flute|sax|clarinet|oboe|bassoon|recorder|reed|whistle|pan\s*flute|ocarina|pipe)\b/i.test(nm)) && !/\b(organ|plenum)\b/i.test(nm)) {
      return 'Woodwind';
    }
    if (c === 'KEYS') return 'Keys & Piano';
    if (c === 'ORGAN') return 'Organ';
    if (c === 'GUITAR' || c === 'PLUCK') return 'Guitar & Plucked';
    if (c === 'STRINGS') return 'Strings';
    if (c === 'BRASS') return 'Brass';
    if (c === 'BASS') return 'Bass';
    if (c === 'LEAD') return 'Lead';
    if (c === 'PAD') return 'Pad';
    if (c === 'BELL') return 'Bells & Mallets';
    if (c === 'VOX') return 'Voice & Choir';
    return 'FX & Texture';
  }

  if (/3d wavecube|\bcube\b/i.test(nm) && /wavecube|3d/i.test(c + ' ' + nm)) return '3D Wavecubes';
  if (/\b(choir|vox|voice|vocal|sing)\b/i.test(nm)) return 'Voice & Choir';
  if (/\b(organ|plenum|b3|drawbar|tonewheel|pipe organ)\b/i.test(nm)) return 'Organ';
  if (/\b(ep|e\.?piano|piano|wurly|tine|reed ep|clav|harpsi|keys|celeste|toy piano)\b/i.test(nm)) return 'Keys & Piano';
  if (/\b(guitar|gtr|nylon|pluck|harp|koto|sitar|banjo|kalimba)\b/i.test(nm)) return 'Guitar & Plucked';
  if (/\b(violin|viola|cello|string|strings|bow)\b/i.test(nm)) return 'Strings';
  if (/\b(flute|sax|clarinet|oboe|woodwind)\b/i.test(nm)) return 'Woodwind';
  if (/\b(brass|trumpet|horns?|trombone|tuba)\b/i.test(nm)) return 'Brass';
  if (/\b(bell|vibe|vibraphone|marimba|wood bars|chimes?|gong|mallet|ring|clang|wood drum)\b/i.test(nm)) return 'Bells & Mallets';
  if (/\b(bass|sub|303|squelch)\b/i.test(nm)) return 'Bass';
  if (/\b(arp|chord)\b/i.test(nm)) return 'Chords & Arps';
  if (/\b(pad|cloud|shimmer|swell|hollow)\b/i.test(nm)) return 'Pad';
  if (/\b(lead|ld|saw|sync|stab|square|pulse|duty|fold|console)\b/i.test(nm)) return 'Lead';
  return 'FX & Texture';
}

function classifyN9Preset(np) {
  const cat = String((np && np.cat) || '');
  const name = String((np && np.name) || '');
  const v0 = np && Array.isArray(np.voices) && np.voices[0] ? np.voices[0] : null;
  const core = v0 && v0.core != null ? Number(v0.core) : -1;
  if (/^init\b/i.test(name) || /utility/i.test(cat)) return { family: 'Analog & Virtual Analog', type: 'Init' };
  if (core === 7 || /lyric choir/i.test(name)) return { family: 'Voice & Choir', type: 'Sung & Choir' };
  if (core === 11 || /3d wavecubes/i.test(cat)) return { family: 'Wavecube & Wavetable', type: '3D Wavecubes' };
  if (core === 10 || /additive church/i.test(name)) return { family: 'Wavecube & Wavetable', type: 'Organ' };
  if (/classic analog/i.test(cat)) return { family: 'Analog & Virtual Analog', type: classifyInstrumentType(name, '', '', 'Analog & Virtual Analog') };
  if (core === 4 || core === 9 || /granular|pcm hybrid/i.test(name)) return { family: 'Sampled & Spectral', type: classifyInstrumentType(name, '', '', 'Sampled & Spectral') };
  if (/fm|wc|cross-patch/i.test(cat)) return { family: 'FM & Cross-Mod', type: classifyInstrumentType(name, '', '', 'FM & Cross-Mod') };
  return { family: 'Acoustic & Physical', type: classifyInstrumentType(name, '', '', 'Acoustic & Physical') };
}

function classifyDrumKitFamily(k) {
  const cat = String((k && k.cat) || '').toUpperCase();
  const nm = String((k && k.name) || '');
  if (cat === 'INIT' || /^init\b/i.test(nm)) return 'Init';
  if (cat === 'CHIP' || /\b(chip|s84)\b/i.test(nm)) return 'Chiptune & Retro';
  if (cat === 'ANALOG' || /\b(boom|club|electro|rhythm box)\b/i.test(nm)) return 'Analog & Electronic';
  if (/\b(acoustic|standard|room|power|jazz|brush|orchestra|big room)\b/i.test(nm)) return 'Acoustic & Studio';
  return 'Sampled & Percussion';
}

function buildRawMenuTree(act) {
  const s = song();
  const menu = act.menu || '';
  const own = window.S88Editors.menu(menu, act); // (the editors' menus: ui/kit/editors.js)
  if (own) return own;
  const ti = clamp(Number(act.track ?? ui.active_track ?? 0), 0, Math.max(0, s.tracks.length - 1));
  const tr = s.tracks[ti];
  const selSec = clamp(ui.selected_sec || 0, 0, Math.max(0, s.sections.length - 1));

  if (menu === 'add_track') {
    return [
      { label: 'Melodic / Acoustic Model', onSelect: () => rawAddTrackKind('melodic') },
      { label: 'Neural Voice (VOX-ML)', onSelect: () => rawAddTrackKind('voice') },
      { label: 'Drums & Percussion', onSelect: () => rawAddTrackKind('drums') },
    ];
  }

  if (menu === 'gq_more') {
    return [
      { label: 'Another shape', onSelect: () => dispatchAction({ do: 'gq_preset' }) },
      { label: 'Apply while drawing', radio: true, active: !!ui.gq_live, onSelect: () => dispatchAction({ do: 'gq_toggle_live' }) },
      { label: 'Start again', onSelect: () => dispatchAction({ do: 'gq_reset' }) },
    ];
  }

  if (menu === 'mobile_more') {
    const curD = ui.raw_drawer || '';
    return [
      { label: 'Overview of the song', radio: true, active: ui.zoom_row === 'overview', onSelect: () => dispatchAction({ do: 'toggle_row_zoom', row: 'overview' }) },
      { label: 'Staff in the tracks', radio: true, active: !!ui.arr_notation, onSelect: () => dispatchAction({ do: 'toggle_arr_notation' }) },
      { label: 'Score', radio: true, active: curD === 'score', onSelect: () => dispatchAction({ do: 'raw_open_drawer', drawer: curD === 'score' ? '' : 'score' }) },
      { label: 'Library', radio: true, active: curD === 'browser', onSelect: () => dispatchAction({ do: 'raw_open_drawer', drawer: curD === 'browser' ? '' : 'browser' }) },
      { label: 'Keyboard', radio: true, active: !!ui.raw_kbd_open, onSelect: () => dispatchAction({ do: 'raw_toggle_kbd' }) },
      { label: 'Look', radio: true, active: !!ui.style_open, onSelect: () => dispatchAction({ do: 'toggle_style_pop' }) },
      { label: 'Processor load', radio: true, active: !!ui.cpu_open, onSelect: () => dispatchAction({ do: 'toggle_cpu' }) },
    ];
  }

  if (menu === 'dj_song_pick') {
    const dk = Number(act.idx) === 1 ? 'b' : 'a';
    const curSong = (unifiedLibRuntime.dj && unifiedLibRuntime.dj[dk] && unifiedLibRuntime.dj[dk].song) || '__current__';
    const songs = (unifiedLibRuntime.index && Array.isArray(unifiedLibRuntime.index.songs)) ? unifiedLibRuntime.index.songs : [];
    return [
      { label: 'CURRENT SONG', radio: true, active: curSong === '__current__', onSelect: () => dispatchAction({ do: 'perf_dj_load', deck: dk }, null, { value: '__current__' }) },
      ...songs.slice(0, 24).map(sg => ({
        label: (sg.name || sg.file) + ' (' + (sg.bpm || 120) + ' BPM)',
        radio: true,
        active: curSong === sg.file,
        onSelect: () => dispatchAction({ do: 'perf_dj_load', deck: dk }, null, { value: sg.file }),
      })),
    ];
  }

  if (menu === 'auto_param_pick') {
    const params = [
      ['Cutoff', 'cutoff'], ['Resonance', 'res'], ['Level', 'level'], ['Pan', 'pan'],
      ['Drive', 'drive'], ['Send A', 'send0'], ['Send B', 'send1'], ['Send C', 'send2'],
    ];
    return params.map(([lbl, pid]) => ({
      label: lbl,
      onSelect: () => dispatchAction({ do: 'add_auto_lane', track: ti, param: pid }),
    }));
  }

  if (menu === 'meter_menu') {
    const m = getSongMeter(s);
    const presets = [[4, 4], [3, 4], [2, 4], [6, 8], [5, 4], [7, 8], [5, 8], [9, 8], [12, 8], [7, 4], [11, 8], [13, 16]];
    return [
      ...presets.map(([num, den]) => ({
        label: num + '/' + den,
        active: m.num === num && m.den === den,
        onSelect: () => dispatchAction({ do: 'set_song_meter', num, den }),
      })),
      { label: 'Another meter, and swing', onSelect: () => dispatchAction({ do: 'open_meter_modal' }) },
      { label: 'Make this section\'s patterns one bar long', onSelect: () => dispatchAction({ do: 'snap_patterns_to_meter' }) },
    ];
  }

  if (menu === 'key_scale') {
    const kNames = (H && H.KEYS) || ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const sNames = (H && H.SCALES) ? Object.keys(H.SCALES) : ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'PENTATONIC', 'BLUES'];
    const curTun = (s.tuning && s.tuning.name) ? String(s.tuning.name).toUpperCase() : 'EQUAL';
    const tunItems = BUILT_IN_TUNINGS.map(bt => ({
      label: bt.name,
      active: curTun === bt.name,
      onSelect: () => dispatchAction({ do: 'set_song_tuning', name: bt.name }),
    }));
    if (s.tuning && s.tuning.name && !BUILT_IN_TUNINGS.some(bt => bt.name === curTun)) {
      tunItems.push({ label: curTun + ' (SCALA)', active: true, onSelect: () => dispatchAction({ do: 'open_tuning_lab', target: 'song' }) });
    }
    return [
      { label: 'Key (' + (kNames[s.key || 0] || 'C') + ')', children: kNames.map((kn, ki) => ({ label: kn, active: (s.key || 0) === ki, onSelect: () => modulateSong(ki, s.scale || 'MAJOR') })) },
      { label: 'Scale (' + (s.scale || 'MAJOR') + ')', children: sNames.map(sn => ({ label: sn, active: (s.scale || 'MAJOR') === sn, onSelect: () => modulateSong(s.key || 0, sn) })) },
      { label: 'Tuning (' + curTun + ')', children: tunItems },
      { label: 'Import Scala (.scl / .kbm)...', onSelect: () => dispatchAction({ do: 'tuning_import_file', target: 'song' }) },
      { label: 'Tuning', onSelect: () => dispatchAction({ do: 'open_tuning_lab', target: 'song' }) },
      { label: 'Modulate -5th', onSelect: () => dispatchAction({ do: 'frame_move', dir: 'DOWN' }) },
      { label: 'Modulate +5th', onSelect: () => dispatchAction({ do: 'frame_move', dir: 'UP' }) },
      { label: 'Circle of Fifths', onSelect: () => dispatchAction({ do: 'open_cof', sec: selSec, chord: -1 }) },
    ];
  }

  if (menu === 'song_menu') { // files first, then ways to write, then what it is made of
    const go = (label, action) => ({ label, onSelect: () => dispatchAction(action) });
    return [
      { label: 'Open', children: [
        go('A song or score from the library', { do: 'open_hub', tab: 'songs' }),
        go('A file (.json)', { do: 'import_song_json' }),
        go('A saved picture', { do: 'open_floppy' }),
        go('The demo song', { do: 'reset_demo_song' }),
      ] },
      { label: 'Save', children: [
        go('As a file (.json)', { do: 'export_song_json' }),
        go('As a picture', { do: 'open_floppy' }),
        go('As a link (copied)', { do: 'share_song_url' }),
      ] },
      { label: 'Compose', children: [
        { label: 'Step by step, from a genre', onSelect: () => openGuide() },
        { label: 'From a motif', onSelect: () => openPro() },
        go('From an energy curve', { do: 'energy_open' }),
        go('Genre editor', { do: 'open_genre_editor' }),
      ] },
      go('Perform: looper, decks and zones', { do: 'open_perform', tab: 'looper' }),
      go('Samples', { do: 'open_hub', tab: 'samples' }),
      go('Voice test', { do: 'open_vcheck' }),
      go('Routing', { do: 'open_patchbay' }),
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
    const vProj = ensureVideoProject();
    const si = clamp(Number(act.sec) || 0, 0, Math.max(0, ((vProj && vProj.scenes) || []).length - 1));
    const curMode = (vProj && vProj.scenes && vProj.scenes[si] && vProj.scenes[si].trans && vProj.scenes[si].trans.mode) || 'CUT';
    const modes = (window.S88VideoEngine && window.S88VideoEngine.TRANS_MODES) || ['CUT', 'FADE', 'WIPE_L', 'WIPE_R', 'WIPE_U', 'WIPE_D', 'IRIS', 'ZOOM'];
    return modes.map(md => {
      const val = typeof md === 'string' ? md : (md.id || String(md));
      return {
        label: typeof md === 'string' ? md : (md.label || val),
        radio: true,
        active: curMode === val,
        onSelect: () => {
          dispatchAction({ do: 'vid_scene_select', scene: si });
          dispatchAction({ do: 'vid_trans_mode', mode: val, scene: si });
        },
      };
    });
  }

  if (menu === 'vid_add') {
    const VE = window.S88VideoEngine;
    return ((VE && VE.OBJ_KINDS) || []).map(k => ({ label: k.label, onSelect: () => dispatchAction({ do: 'vid_obj_add', kind: k.id }) }));
  }

  if (menu === 'vid_color') {
    const VE = window.S88VideoEngine;
    return ((VE && VE.SWATCH_COLORS) || []).map((c, i) => ({ label: ['White', 'Pale blue', 'Amber', 'Pink', 'Lime', 'Violet', 'Orange', 'Sky blue', 'Red', 'Night'][i] || c, onSelect: () => dispatchAction({ do: 'vid_obj_color', obj: act.obj, color: c }) }));
  }

  if (menu === 'pad_source') {
    return [
      { label: 'A recorded drum', onSelect: () => dispatchAction({ do: 'snd_drum_pad_to_sample', track: ti, pad: act.pad }) },
      { label: 'A Neural 9 model', onSelect: () => dispatchAction({ do: 'snd_drum_pad_to_n9', track: ti, pad: act.pad }) },
    ];
  }

  if (menu === 'vox_singer_pick') {
    const opIdx = clamp(Number(act.op) || 0, 0, 3);
    const op0 = (tr && tr.patch && Array.isArray(tr.patch.ops) && tr.patch.ops[opIdx]) || {};
    const curVt = op0.voiceType != null ? Number(op0.voiceType) : 1;
    const voices = Array.isArray(M.VOICES) ? M.VOICES : [];
    return voices.map((v, vi) => ({
      label: (v && v.name) ? String(v.name) : ('VOICE ' + (vi + 1)),
      radio: true,
      active: curVt === vi,
      onSelect: () => {
        dispatchAction({ do: 'vox_set_singer', track: ti, op_idx: opIdx }, null, { value: String(vi) });
        scheduleRender();
      },
    }));
  }

  if (menu === 'n9_core_pick') {
    const opIdx = clamp(Number(act.op) || 0, 0, 3);
    const slot = act.slot === 'B' ? 'B' : 'A';
    const curOp = (tr && tr.patch && Array.isArray(tr.patch.ops) && tr.patch.ops[opIdx]) || {};
    const dd = curOp.inst && Array.isArray(curOp.inst.parts) ? curOp.inst.parts.find(pt => pt && pt.kind === 'ddsp') : null;
    const ps = dd ? (dd.set || dd.params || {}) : {};
    const curCore = slot === 'B'
      ? clamp(Math.round(ps.coreB != null ? ps.coreB : (ps.coreA || 0)), 0, 11)
      : (ps.pcmA != null && ps.pcmA >= 0 ? 9 : clamp(Math.round(ps.coreA != null ? ps.coreA : 0), 0, 11));
    const cores = [
      [0, 'DDSP · Acoustic & Models'],
      [1, 'VA · Virtual Analog'],
      [2, 'FM · Phase Mod'],
      [3, 'PD · Phase Distortion'],
      [4, 'GRN · Granular Cloud'],
      [5, 'PLK · Plucked String'],
      [6, 'MOD · Modal Resonator'],
      [7, 'VOX · Lyric Voice'],
      [8, 'WC · West Coast Fold'],
      [9, 'PCM · Sample Core'],
      [10, 'ADD · Additive Pipes'],
      [11, 'CUBE · 3D Wavecube'],
    ];
    return cores.map(([cid, lbl]) => ({
      label: lbl,
      radio: true,
      active: curCore === cid,
      onSelect: () => {
        if (slot === 'B') {
          dispatchAction({ do: 'snd_n9_click_core', track: ti, op: opIdx, core: cid, force_slot: 'B' });
        } else {
          dispatchAction({ do: 'snd_n9_set_voice_core', track: ti, op: opIdx }, null, { value: String(cid) });
        }
        scheduleRender();
      },
    }));
  }

  if (menu === 'n9_voice_pick') {
    const opIdx = clamp(Number(act.op) || 0, 0, 3);
    const slot = act.slot === 'B' ? 'B' : 'A';
    const curOp = (tr && tr.patch && Array.isArray(tr.patch.ops) && tr.patch.ops[opIdx]) || {};
    const dd = curOp.inst && Array.isArray(curOp.inst.parts) ? curOp.inst.parts.find(pt => pt && pt.kind === 'ddsp') : null;
    const ps = dd ? (dd.set || dd.params || {}) : {};
    const curCore = slot === 'B'
      ? clamp(Math.round(ps.coreB != null ? ps.coreB : (ps.coreA || 0)), 0, 11)
      : (ps.pcmA != null && ps.pcmA >= 0 ? 9 : clamp(Math.round(ps.coreA != null ? ps.coreA : 0), 0, 11));
    const curProg = clamp(Math.round((slot === 'B' ? ps.morphTarget : ps.program) || 0), 0, 182);
    const setDdField = (field, val, label) => {
      const liveTr = song() && song().tracks && song().tracks[ti];
      const liveOp = liveTr && liveTr.patch && Array.isArray(liveTr.patch.ops) ? liveTr.patch.ops[opIdx] : null;
      if (!liveOp || !liveOp.inst || !Array.isArray(liveOp.inst.parts)) return;
      const nextInst = clone(liveOp.inst);
      const ddN = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddN) return;
      ddN.set = Object.assign({}, ddN.set || {}, { [field]: val });
      Doc.dispatch([O.set(['tracks', ti, 'patch', 'ops', opIdx, 'inst'], nextInst)], { label });
      scheduleRender();
      previewNote(ti, 60, 420);
    };
    if (curCore === 11) {
      const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
      const curCi = Math.max(0, Math.round(ps.cubeIdx || 0));
      const mk = (t, i) => ({ label: (t && t.name) ? String(t.name) : ('CUBE ' + i), radio: true, active: curCi === i, onSelect: () => setDdField('cubeIdx', i, 'N9 CUBE') });
      const cubes = [], tables = [];
      rom.forEach((t, i) => {
        if (t && t.dims && (t.dims[1] > 1 || t.dims[2] > 1 || /CUBE/i.test(t.name || ''))) cubes.push(mk(t, i));
        else tables.push(mk(t, i));
      });
      const out = [];
      if (cubes.length) out.push({ label: '3D Wavecubes (' + cubes.length + ')', children: cubes });
      if (tables.length) out.push({ label: 'Wavetables (' + tables.length + ')', children: tables });
      return out;
    }
    if (curCore === 9) {
      const smp = Array.isArray(M.samples) ? M.samples : [];
      const seen = new Set();
      const out = [];
      for (let i = 0; i < smp.length && out.length < 48; i++) {
        const sp = smp[i];
        const nm = (sp && (sp.group || sp.name)) ? String(sp.group || sp.name) : ('SAMPLE ' + i);
        if (seen.has(nm)) continue;
        seen.add(nm);
        out.push({ label: nm, radio: true, active: (ps.pcmA | 0) === i, onSelect: () => setDdField('pcmA', i, 'N9 PCM') });
      }
      return out.length ? out : [{ label: 'No PCM samples loaded', onSelect: () => {} }];
    }
    if (curCore === 0) {
      const phys = (SPL.meta && Array.isArray(SPL.meta.physPresets)) ? SPL.meta.physPresets : [];
      const gmNames = (SPL.meta && Array.isArray(SPL.meta.gmNames)) ? SPL.meta.gmNames : [];
      const gmFams = (SPL.meta && Array.isArray(SPL.meta.gmFamilies)) ? SPL.meta.gmFamilies : [];
      const field = slot === 'B' ? 'morphTarget' : 'program';
      const out = [];
      if (phys.length) {
        out.push({
          label: 'Fitted & Physical Models (' + phys.length + ')',
          children: phys.map(p => ({ label: p.name || ('Model ' + p.prog), radio: true, active: curProg === p.prog, onSelect: () => setDdField(field, p.prog, 'N9 ' + (p.name || 'MODEL')) })),
        });
      }
      if (gmNames.length) {
        const fCount = Math.ceil(gmNames.length / 8);
        for (let fi = 0; fi < fCount; fi++) {
          const kids = [];
          for (let k = fi * 8; k < Math.min(gmNames.length, fi * 8 + 8); k++) {
            kids.push({ label: gmNames[k] || ('GM ' + (k + 1)), radio: true, active: curProg === k, onSelect: () => setDdField(field, k, 'N9 ' + (gmNames[k] || 'GM')) });
          }
          out.push({ label: gmFams[fi] || ('Bank ' + (fi + 1)), children: kids });
        }
      }
      return out;
    }
    const vList = (SPL.meta && SPL.meta.n9CoreVoices && SPL.meta.n9CoreVoices[curCore]) || [];
    if (vList.length) {
      return vList.map((v, vi) => ({
        label: v.name || ('Voice ' + (vi + 1)),
        radio: true,
        active: curProg === v.prog,
        onSelect: () => {
          dispatchAction({ do: 'snd_n9_core_voice', track: ti, op: opIdx, slot }, null, { value: String(vi) });
          scheduleRender();
        },
      }));
    }
    return [{ label: 'Default voice', onSelect: () => {} }];
  }

  if (menu === 'filter_pick') {
    const padIdx = tr && tr.mode === 3 ? clamp(Number(act.pad) || 0, 0, 7) : 0;
    const patch = activePatchFor(tr, padIdx);
    const curF = Math.round((patch && patch.filter != null) ? patch.filter : 1);
    const filters = Array.isArray(M.FILTERS) && M.FILTERS.length ? M.FILTERS : ['OFF', 'LP'];
    return filters.map((name, idx) => ({
      label: String(name),
      radio: true,
      active: curF === idx,
      onSelect: () => {
        setPatchField(ti, padIdx, ['filter'], idx, 'FILTER ' + name);
        scheduleRender();
      },
    }));
  }

  if (menu === 'cube_pick') {
    const opIdx = clamp(Number(act.op) || 0, 0, 3);
    const op0 = (tr && tr.patch && Array.isArray(tr.patch.ops) && tr.patch.ops[opIdx]) || {};
    const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
    const curName = op0.table || (rom[0] && rom[0].name) || '';
    const mkCubeItem = t => ({
      label: (t && t.name) ? String(t.name) : 'CUBE',
      radio: true,
      active: curName === (t && t.name),
      onSelect: () => {
        const nm = (t && t.name) ? String(t.name) : 'CUBE';
        const curTr = song() && song().tracks && song().tracks[ti];
        const curOp = (curTr && curTr.patch && Array.isArray(curTr.patch.ops) && curTr.patch.ops[opIdx]) || {};
        const nextOp = clone(curOp);
        nextOp.type = 'TABLE';
        nextOp.table = nm;
        if (!nextOp.pos && !nextOp.posY && !nextOp.posZ) {
          nextOp.pos = 64;
          nextOp.posY = 64;
          nextOp.posZ = 64;
        }
        const base = (curTr && curTr.mode === 3) ? ['tracks', ti, 'kit', 0, 'ops', opIdx] : ['tracks', ti, 'patch', 'ops', opIdx];
        Doc.dispatch([O.set(base, nextOp)], { label: 'WAVECUBE ' + nm });
        scheduleRender();
        previewNote(ti, 60, 320);
      },
    });
    const cubes3d = rom.filter(t => t && t.dims && (t.dims[1] > 1 || t.dims[2] > 1 || /CUBE/i.test(t.name || '')));
    const tables1d = rom.filter(t => t && !(t.dims && (t.dims[1] > 1 || t.dims[2] > 1 || /CUBE/i.test(t.name || ''))));
    const items = [];
    if (cubes3d.length) items.push({ label: '3D Wavecubes (' + cubes3d.length + ')', children: cubes3d.map(mkCubeItem) });
    if (tables1d.length) items.push({ label: 'Wavetables (' + tables1d.length + ')', children: tables1d.map(mkCubeItem) });
    return items.length ? items : rom.map(mkCubeItem);
  }

  if (menu === 'pad_ins_pick') {
    const pi = clamp(Number(act.pad) || 0, 0, 7);
    const kp = tr && tr.kit && tr.kit[pi];
    const curType = (kp && kp.strip && kp.strip.insert && kp.strip.insert.type) || 'OFF';
    const names = (M.INSERT_TYPES || []).map(x => x.name).filter(n => n && n !== 'CHOPPER');
    return fxPictures.menu(names.map(ft => ({
      label: ft,
      radio: true,
      active: curType === ft,
      onSelect: () => {
        dispatchAction({ do: 'pad_ins_type', track: ti, pad: pi, type: ft });
      },
    })));
  }

  if (menu === 'ins_slot_pick') {
    const slot = Math.max(0, Number(act.slot) || 0);
    const curType = (tr && Array.isArray(tr.inserts) && tr.inserts[slot] && tr.inserts[slot].type) || 'OFF';
    const names = (M.INSERT_TYPES || []).map(x => x.name).filter(x => x && x !== 'USER' && (x !== 'OFF' || curType !== 'OFF'));
    return fxPictures.menu(splInsertItems(s, ti, slot, tr && Array.isArray(tr.inserts) ? tr.inserts[slot] : null).concat(names.map(ft => ({
      label: ft,
      radio: true,
      active: curType === ft,
      onSelect: () => {
        dispatchAction({ do: 'mix_ins_type', track: ti, slot }, null, { value: ft });
        scheduleRender();
      },
    }))));
  }

  if (menu === 'cof_prog_pick') {
    const secIdx = Number(act.sec) || 0;
    const curPIdx = Number(act.idx) || 0;
    const progs = Array.isArray(s.progs) ? s.progs : [];
    const items = progs.map((pr, pi) => {
      const preview = (pr.chords || []).slice(0, 6).map(c => chordLetters(c, s)).join(' ');
      return {
        label: (pr.name || ('PROG ' + (pi + 1))) + (preview ? (' · ' + preview) : ''),
        radio: true,
        active: pi === curPIdx,
        onSelect: () => dispatchAction({ do: 'cof_assign_prog', sec: secIdx, prog_idx: pi }),
      };
    });
    items.push({ sep: true });
    items.push({
      label: 'Unique Copy For This Scene',
      onSelect: () => dispatchAction({ do: 'cof_fork_prog', sec: secIdx }),
    });
    items.push({
      label: 'Apply To All Scenes',
      onSelect: () => dispatchAction({ do: 'cof_apply_all_scenes', prog_idx: curPIdx }),
    });
    return items;
  }

  if (menu === 'cof_preset_pick') {
    const pIdx = Number(act.idx) || 0;
    const lib = Array.isArray(H.LIBRARY) ? H.LIBRARY : [];
    return lib.slice(0, 32).map((ent, li) => ({
      label: (ent.name || ('Preset ' + (li + 1))) + (ent.text ? (' · ' + ent.text) : ''),
      onSelect: () => dispatchAction({ do: 'cof_load_preset', prog_idx: pIdx }, null, { value: String(li) }),
    }));
  }

  if (menu === 'cof_q_pick') {
    const pIdx = Number(act.prog_idx) || 0;
    const ci = Number(act.idx) || 0;
    const ch = s.progs && s.progs[pIdx] && s.progs[pIdx].chords[ci];
    const curQ = String((ch && ch.q) || 'MAJ').toUpperCase();
    const qs = ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'DIM', 'M7B5', 'AUG', 'SUS2', 'SUS4', '6', 'M6', '9', 'MIN9', 'ADD9', '5'];
    return qs.map(qn => ({
      label: qn,
      radio: true,
      active: curQ === qn,
      onSelect: () => dispatchAction({ do: 'cof_set_q', prog_idx: pIdx, idx: ci, q: qn }),
    }));
  }

  if (menu === 'cof_bass_pick') {
    const pIdx = Number(act.prog_idx) || 0;
    const ci = Number(act.idx) || 0;
    const ch = s.progs && s.progs[pIdx] && s.progs[pIdx].chords[ci];
    const curBass = String((ch && ch.bass) || '');
    const names = (H.rootNames ? H.rootNames(s) : H.ROOTS) || ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    const items = [{
      label: 'OFF (Root/Inversion)',
      radio: true,
      active: !curBass,
      onSelect: () => dispatchAction({ do: 'cof_set_bass', prog_idx: pIdx, idx: ci, bass: '' }),
    }];
    names.forEach(nm => items.push({
      label: '/' + nm,
      radio: true,
      active: curBass === nm,
      onSelect: () => dispatchAction({ do: 'cof_set_bass', prog_idx: pIdx, idx: ci, bass: nm }),
    }));
    return items;
  }

  if (menu === 'cof_pedal_pick') {
    const pIdx = Number(act.prog_idx) || 0;
    const ci = Number(act.idx) || 0;
    const pr = s.progs && s.progs[pIdx];
    const ch = pr && pr.chords[ci];
    const curPed = (ch && ch.pedal && ch.pedal.note) ? String(ch.pedal.note) : '';
    const curSpan = (ch && ch.pedal && ch.pedal.span) ? (ch.pedal.span | 0) : Math.min(4, Math.max(1, ((pr && pr.chords.length) || 4) - ci));
    const rootPc = ch ? H.rootPc(ch, s) : (s.key || 0);
    const names = (H.rootNames ? H.rootNames(s) : H.ROOTS) || ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    const rootNm = names[mod(rootPc, 12)];
    const items = [{
      label: 'OFF',
      radio: true,
      active: !curPed,
      onSelect: () => dispatchAction({ do: 'cof_set_pedal', prog_idx: pIdx, idx: ci, note: '' }),
    }];
    const spans = [1, 2, 3, 4, 6, 8];
    names.forEach(nm => items.push({
      label: (nm === rootNm ? '★ ' : '') + nm + ' Pedal',
      radio: true,
      active: curPed === nm,
      children: spans.map(sp => ({
        label: nm + ' × ' + sp + ' chord' + (sp === 1 ? '' : 's'),
        radio: true,
        active: curPed === nm && curSpan === sp,
        onSelect: () => dispatchAction({ do: 'cof_set_pedal', prog_idx: pIdx, idx: ci, note: nm, span: sp }),
      })),
      onSelect: () => dispatchAction({ do: 'cof_set_pedal', prog_idx: pIdx, idx: ci, note: nm, span: curSpan }),
    }));
    return items;
  }

  if (menu === 'send_fx_pick') {
    const fi = clamp(Number(act.idx) || 0, 0, 2);
    const fxTypes = M.FX_TYPES || ['OFF', 'HALL', 'PLATE', 'ROOM', 'ECHO', 'PING-PONG', 'ENSEMBLE'];
    const cur = (s.fx && s.fx[fi] && s.fx[fi].type) || 'OFF';
    return fxPictures.menu(fxTypes.map(ft => ({
      label: ft,
      radio: true,
      active: cur === ft,
      onSelect: () => {
        dispatchAction({ do: 'mix_fx_type', idx: fi }, null, { value: ft });
        scheduleRender();
      },
    })));
  }

  if (menu === 'sub_fx_pick') {
    const bi = clamp(Number(act.idx) || 0, 0, 3);
    const slot = clamp(Number(act.slot) || 0, 0, 2);
    const insNames = (M.INSERT_TYPES || []).map(x => x && x.name).filter(Boolean);
    const fxTypes = insNames.length ? (insNames.includes('OFF') ? insNames : ['OFF'].concat(insNames)) : ['OFF', 'COMPRESSOR', 'DRIVE', 'FILTER', 'CHORUS', 'BBD'];
    const g = Array.isArray(s.groups) && s.groups[bi];
    const cur = (g && Array.isArray(g.inserts) && g.inserts[slot] && g.inserts[slot].type) || 'OFF';
    return fxPictures.menu(fxTypes.map(ft => ({
      label: ft,
      radio: true,
      active: cur === ft,
      onSelect: () => dispatchAction({ do: 'sub_ins_type', idx: bi, slot }, null, { value: ft }),
    })));
  }

  if (menu === 'sub_fx_add') {
    const bi = clamp(Number(act.idx) || 0, 0, 3);
    const insNames = (M.INSERT_TYPES || []).map(x => x && x.name).filter(x => x && x !== 'OFF');
    const fxTypes = insNames.length ? insNames : ['COMPRESSOR', 'DRIVE', 'FILTER', 'CHORUS', 'BBD', 'PHASER', 'BITCRUSH', 'TREMOLO'];
    return fxPictures.menu(fxTypes.map(ft => ({
      label: ft,
      onSelect: () => dispatchAction({ do: 'sub_ins_add', idx: bi, type: ft }),
    })));
  }

  if (menu === 'sub_out_pick') {
    const bi = clamp(Number(act.idx) || 0, 0, 3);
    const groups = Array.isArray(s.groups) ? s.groups : [];
    const curOut = (groups[bi] && groups[bi].out) || 0;
    const items = [{
      label: 'MASTER',
      radio: true,
      active: curOut === 0,
      onSelect: () => dispatchAction({ do: 'sub_out', idx: bi, out: 0 }),
    }];
    for (let oi = bi + 1; oi < groups.length; oi++) {
      const gn = (groups[oi] && groups[oi].name) || ('SUB ' + (oi + 1));
      items.push({
        label: gn,
        radio: true,
        active: curOut === oi + 1,
        onSelect: () => dispatchAction({ do: 'sub_out', idx: bi, out: oi + 1 }),
      });
    }
    return items;
  }

  if (menu === 'master_menu') {
    return [
      { label: 'Balance the mix (-14 LUFS)', onSelect: () => dispatchAction({ do: 'mix_smart_mix' }) },
      { label: 'EQ every track', onSelect: () => dispatchAction({ do: 'mix_smart_eq' }) },
      { label: 'Add a submix bus', onSelect: () => dispatchAction({ do: 'sub_add' }) },
      { label: 'Routing', onSelect: () => dispatchAction({ do: 'open_patchbay' }) },
    ];
  }

  if (!tr) return [];

  if (menu === 'track_more') {
    const items = [
      { label: 'Play a note', onSelect: () => previewNote(ti, tr.mode === 3 ? 0 : 60, 420) },
      { label: 'Open the sound', onSelect: () => dispatchAction({ do: 'set_row_view', view: 'sound', track: ti }) },
      { label: tr.mode === 3 ? 'Open Drum Editor' : 'Open Note Editor', onSelect: () => openCellEditor(selSec, ti, false, null) },
    ];
    if (tr.mode !== 3) {
      const songTunNm = (s.tuning && s.tuning.name) ? String(s.tuning.name).toUpperCase() : 'EQUAL';
      const trTunNm = (tr.tuning && tr.tuning.name) ? String(tr.tuning.name).toUpperCase() : ('SONG: ' + songTunNm);
      items.push({
        label: 'Tuning (' + trTunNm + ')',
        children: [
          { label: 'Inherit Song (' + songTunNm + ')', active: !tr.tuning, onSelect: () => dispatchAction({ do: 'set_track_tuning', track: ti, name: 'INHERIT' }) },
          ...BUILT_IN_TUNINGS.map(bt => ({
            label: bt.name,
            active: !!(tr.tuning && String(tr.tuning.name || '').toUpperCase() === bt.name),
            onSelect: () => dispatchAction({ do: 'set_track_tuning', track: ti, name: bt.name }),
          })),
          { label: 'Import Scala (.scl / .kbm)...', onSelect: () => dispatchAction({ do: 'tuning_import_file', target: 'track', track: ti }) },
          { label: 'Open Tuning Lab...', onSelect: () => dispatchAction({ do: 'open_tuning_lab', target: 'track', track: ti }) },
        ],
      });
    }
    items.push(
      { label: 'Rename', onSelect: () => {
        ui.renaming_track = ti;
        scheduleRender();
        setTimeout(() => { const f = document.getElementById('track-rename'); if (f) { f.focus(); f.select(); } }, 60);
      } },
      { label: 'Duplicate', onSelect: () => {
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
      { label: 'Remove', onSelect: () => {
        if (s.tracks.length <= 1) return;
        const nextTracks = s.tracks.filter((_, idx) => idx !== ti);
        const nextScenes = (s.scenes || []).map(sc => Object.assign({}, sc, { pats: (sc.pats || []).filter((_, idx) => idx !== ti) }));
        Doc.dispatch([O.set(['tracks'], nextTracks), O.set(['scenes'], nextScenes)], { label: 'REMOVE TRACK' });
        ui.active_track = clamp(ui.active_track, 0, nextTracks.length - 1);
        scheduleRender();
      } },
    );
    return items;
  }

  if (menu === 'iops_add_pick' || menu === 'iops_lane_pick') {
    const isDrums = !!(tr && tr.mode === 3);
    const allLanes = (SPL.meta && Array.isArray(SPL.meta.lanes) ? SPL.meta.lanes : []).filter(l => !(isDrums && l.pitch));
    const cats = ['Pitch', 'Time', 'Chop & Gate', 'Expression'];
    const isChange = menu === 'iops_lane_pick';
    const laneIdx = Number(act.idx) || 0;
    const opsSt = tr ? getTrackOpsState(s, ti) : null;
    const curOp = isChange && opsSt && opsSt.active_layers[laneIdx] ? opsSt.active_layers[laneIdx].op : '';
    return cats.map(cat => ({
      label: cat,
      children: allLanes.filter(l => (l.cat || 'Time') === cat).map(l => ({
        label: l.name + (l.sub ? ' — ' + l.sub : ''),
        radio: isChange,
        active: isChange && l.op === curOp,
        onSelect: () => dispatchAction(
          isChange
            ? { do: 'iops_change_lane', track: ti, idx: laneIdx, op: l.op }
            : { do: 'iops_add_lane_sel', track: ti, op: l.op }
        ),
      })),
    })).filter(g => g.children.length > 0);
  }

  if (menu === 'track_out_pick') {
    const groups = Array.isArray(s.groups) ? s.groups : [];
    return ['MASTER', 1, 2, 3, 4].map((x, oi) => ({
      label: oi === 0 ? 'MASTER' : String((groups[oi - 1] && groups[oi - 1].name) || ('SUB ' + oi)),
      radio: true,
      active: (tr.out || 0) === oi,
      onSelect: () => dispatchAction({ do: 'mix_track_out', track: ti }, null, { value: oi }),
    }));
  }

  if (menu === 'track_fx') {
    const insNames = (M.INSERT_TYPES || []).map(x => x && x.name).filter(x => x && x !== 'OFF' && x !== 'USER');
    const fxTypes = insNames.length ? insNames : ['COMPRESSOR', 'DRIVE', 'FILTER', 'CHORUS', 'BBD', 'PHASER', 'BITCRUSH', 'TREMOLO'];
    const curIns = Array.isArray(tr.inserts) ? tr.inserts : [];
    const groups = Array.isArray(s.groups) ? s.groups : [];
    const outOpts = ['MASTER', 1, 2, 3, 4].map((x, oi) => {
      if (oi === 0) return 'MASTER';
      const g = groups[oi - 1];
      return (g && g.name) ? String(g.name) : ('SUB ' + oi);
    });
    const items = [
      { label: 'Add Insert FX', children: fxPictures.menu(splInsertItems(s, ti, null, null).concat(fxTypes.map(ft => ({
        label: ft,
        onSelect: () => {
          const liveTr = song().tracks && song().tracks[ti];
          const liveIns = insertsWith(liveTr && liveTr.inserts, firstEmptyInsert(liveTr && liveTr.inserts), ft);
          if (!liveIns) {
            showS88Toast('Max ' + M.MAX_INSERTS + ' insert FX per track');
            return;
          }
          Doc.dispatch([O.set(['tracks', ti, 'inserts'], liveIns)], { label: 'ADD FX ' + ft });
          showS88Toast('Added ' + ft);
          scheduleRender();
        },
      })))) },
      { label: 'Route Output (' + (outOpts[tr.out || 0] || 'MASTER') + ')', children: outOpts.map((nm, oi) => ({
        label: nm,
        radio: true,
        active: (tr.out || 0) === oi,
        onSelect: () => { Doc.dispatch([O.set(['tracks', ti, 'out'], oi)], { label: 'ROUTE ' + nm }); scheduleRender(); },
      })) },
      { label: 'Track EQ', children: [
        { label: (tr.eq && tr.eq.on === false) ? 'Enable Track EQ' : 'Bypass Track EQ', onSelect: () => dispatchAction({ do: 'mix_eq_toggle', track: ti }) },
        { label: 'Reset EQ Flat', onSelect: () => dispatchAction({ do: 'mix_eq_flat', track: ti }) },
      ] },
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
    const byAlpha = (a, b) => String(a.label || '').localeCompare(String(b.label || ''), undefined, { sensitivity: 'base' });
    if (isDrums) {
      loadPresetsFor(true);
      const kits = presetCache.kits || [];
      const acoustic = (SPL.meta && SPL.meta.acousticDrums) || [];
      const byFam = new Map();
      const addDrum = (fam, item) => {
        if (!byFam.has(fam)) byFam.set(fam, []);
        byFam.get(fam).push(item);
      };
      for (const k of kits) {
        addDrum(classifyDrumKitFamily(k), {
          label: k.name || 'Kit',
          radio: true,
          active: (tr.name || '') === (k.name || ''),
          onSelect: () => { applyPresetToTrack(ti, k); previewNote(ti, 0, 220); },
        });
      }
      for (const a of acoustic) {
        addDrum('Acoustic & Studio', {
          label: a.name || a.label || String(a),
          onSelect: () => dispatchAction({ do: 'set_row_view', view: 'sound', track: ti }),
        });
      }
      const items = [];
      for (const fam of DRUM_FAMILY_ORDER) {
        const list = byFam.get(fam);
        if (!list || !list.length) continue;
        list.sort(byAlpha);
        items.push({ label: fam + ' (' + list.length + ')', children: list });
      }
      if (!kits.length) items.push({ label: 'Loading drum kits…', onSelect: () => {} });
      items.push({ label: 'Open the sound', onSelect: () => dispatchAction({ do: 'set_row_view', view: 'sound', track: ti }) });
      return items;
    }

    loadPresetsFor(false);
    const patches = presetCache.patches || [];
    const n9Presets = (SPL.meta && SPL.meta.n9SoundPresets) || [];
    const curPatchName = (tr && tr.patch && tr.patch.name) || '';
    const op0 = (tr && tr.patch && Array.isArray(tr.patch.ops) && tr.patch.ops[0]) || {};
    const isVoxOp = op0.type === 'VOICE';

    // family -> type -> { pinnedTop: [], items: [], pinnedBottom: [] }
    const tree = new Map();
    const bucket = (fam, typ) => {
      if (!tree.has(fam)) tree.set(fam, new Map());
      const tMap = tree.get(fam);
      if (!tMap.has(typ)) tMap.set(typ, { pinnedTop: [], items: [], pinnedBottom: [] });
      return tMap.get(typ);
    };

    // 1. Direct voice engines matching Speech.h: enum SingEngine { SE_KLATT=0, SE_TUBE=1, SE_FOF=2, SE_CUBE=3, SE_VOX_ML=4, SE_SUNG=5 }
    const neuralVoices = [
      { label: 'VOX-ML · Alto (Neural)', engine: 4, voiceType: 2, style: 1, choir: 1, name: 'VOX-ML ALTO' },
      { label: 'VOX-ML · Bass (Neural)', engine: 4, voiceType: 0, style: 1, choir: 1, name: 'VOX-ML BASS' },
      { label: 'VOX-ML · Choir Ensemble (4V)', engine: 4, voiceType: 2, style: 1, choir: 4, name: 'VOX-ML CHOIR' },
      { label: 'VOX-ML · Soprano (Neural)', engine: 4, voiceType: 3, style: 1, choir: 1, name: 'VOX-ML SOPRANO' },
      { label: 'VOX-ML · Speech / Narrator', engine: 4, voiceType: 1, style: 9, choir: 1, name: 'VOX-ML SPEECH' },
      { label: 'VOX-ML · Tenor (Neural)', engine: 4, voiceType: 1, style: 1, choir: 1, name: 'VOX-ML TENOR' },
    ];
    const nvB = bucket('Voice & Choir', 'Neural Voice (VOX-ML)');
    for (const ve of neuralVoices) {
      nvB.pinnedTop.push({
        label: ve.label,
        radio: true,
        active: isVoxOp && (op0.engine === ve.engine) && ((op0.voiceType ?? 1) === ve.voiceType) && ((op0.style ?? 1) === ve.style) && ((op0.choir ?? 1) === ve.choir),
        onSelect: () => applyVoiceEngineToTrack(ti, ve),
      });
    }
    nvB.pinnedBottom.push({ label: 'Open VOX-ML Voice Lab', onSelect: () => dispatchAction({ do: 'open_vcheck' }) });

    const scB = bucket('Voice & Choir', 'Sung & Choir');
    for (const ve of [
      { label: 'SUNG · Lyric Singer', engine: 5, voiceType: 1, style: 1, choir: 1, name: 'SUNG LYRIC' },
      { label: 'SUNG · Choir Ensemble (4V)', engine: 5, voiceType: 2, style: 0, choir: 4, name: 'SUNG CHOIR' },
      { label: 'CUBE · Sung Vowel Cube', engine: 3, voiceType: 2, style: 0, choir: 2, name: 'CUBE VOWEL' },
    ]) {
      scB.pinnedTop.push({
        label: ve.label,
        radio: true,
        active: isVoxOp && (op0.engine === ve.engine) && ((op0.voiceType ?? 1) === ve.voiceType) && ((op0.choir ?? 1) === ve.choir),
        onSelect: () => applyVoiceEngineToTrack(ti, ve),
      });
    }
    const sfB = bucket('Voice & Choir', 'Speech & Formant');
    for (const ve of [
      { label: 'KLATT · Speech / Formant', engine: 0, voiceType: 1, style: 9, choir: 1, name: 'KLATT SPEECH' },
      { label: 'KLATT · Choir Ensemble (4V)', engine: 0, voiceType: 2, style: 0, choir: 4, name: 'KLATT CHOIR' },
      { label: 'TUBE · Articulatory Tract', engine: 1, voiceType: 1, style: 0, choir: 1, name: 'TUBE TRACT' },
      { label: 'FOF · Formant Grains', engine: 2, voiceType: 2, style: 0, choir: 2, name: 'FOF GRAINS' },
    ]) {
      sfB.pinnedTop.push({
        label: ve.label,
        radio: true,
        active: isVoxOp && (op0.engine === ve.engine) && ((op0.style ?? 0) === ve.style) && ((op0.choir ?? 1) === ve.choir),
        onSelect: () => applyVoiceEngineToTrack(ti, ve),
      });
    }

    // 2. Neural9 & fitted model whole-sound presets
    n9Presets.forEach((np, idx) => {
      const { family, type } = classifyN9Preset(np);
      const label = np.name || np.label || ('Preset ' + (idx + 1));
      bucket(family, type).items.push({
        label,
        radio: true,
        active: curPatchName === (np.name || ''),
        onSelect: () => {
          dispatchAction({ do: 'snd_n9_load_sound_preset', track: ti }, null, { value: String(idx) });
        },
      });
    });

    // 3. All patches.json presets classified by voice kind -> instrument type
    for (const p of patches) {
      const family = classifyPatchVoiceFamily(p);
      const ops = (p && p.patch && Array.isArray(p.patch.ops)) ? p.patch.ops : ((p && Array.isArray(p.ops)) ? p.ops : []);
      const op0Type = (ops[0] && ops[0].type) || '';
      const type = classifyInstrumentType(p.name, p.cat, op0Type, family);
      bucket(family, type).items.push({
        label: p.name || 'Patch',
        radio: true,
        active: curPatchName === (p.name || ''),
        onSelect: () => { applyPresetToTrack(ti, p); previewNote(ti, 60, 420); },
      });
    }

    const items = [];
    for (const fam of VOICE_FAMILY_ORDER) {
      const tMap = tree.get(fam);
      if (!tMap) continue;
      const typeChildren = [];
      let famCount = 0;
      const seenTypes = new Set();
      const emitType = typ => {
        const b = tMap.get(typ);
        if (!b) return;
        b.items.sort(byAlpha);
        const list = b.pinnedTop.concat(b.items, b.pinnedBottom);
        if (!list.length) return;
        famCount += b.pinnedTop.length + b.items.length;
        typeChildren.push({ label: typ + ' (' + (b.pinnedTop.length + b.items.length) + ')', children: list });
        seenTypes.add(typ);
      };
      for (const typ of INST_TYPE_ORDER) emitType(typ);
      for (const typ of Array.from(tMap.keys()).sort((a, b) => a.localeCompare(b))) {
        if (!seenTypes.has(typ)) emitType(typ);
      }
      if (typeChildren.length) {
        items.push({ label: fam + ' (' + famCount + ')', children: typeChildren });
      }
    }
    if (!patches.length) {
      items.push({ label: 'Loading presets…', onSelect: () => {} });
    }
    return items;
  }

  return [];
}

function renderRawDeepMenuCols(items, anchorRect, anchorEl) {
  closeRawDeepMenu(false);
  const root = document.createElement('div');
  root.id = 'raw-deep-menu';
  root.className = 'raw-deep-menu';
  document.body.appendChild(root);
  rawDeepMenuEl = root;
  rawDeepMenuAnchor = anchorEl || null;
  if (anchorEl && anchorEl.setAttribute) anchorEl.setAttribute('aria-expanded', 'true');

  const canHover = typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches;
  const openCols = [];
  const trimCols = depth => {
    while (openCols.length > depth) {
      const old = openCols.pop();
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
  };

  function showCol(colItems, depth, leftPx, topPx, openerBtn) {
    trimCols(depth);
    const col = document.createElement('div');
    col.className = 'raw-menu-col';
    col.setAttribute('role', 'menu');
    col.style.position = 'fixed';
    col.style.maxHeight = Math.max(200, window.innerHeight - 24) + 'px';
    col.style.overflowY = 'auto';

    // Guarantee single checked radio item per column
    let seenChecked = false;
    const btns = [];
    for (const it of colItems) {
      const isRadio = it.radio === true || (!it.children && it.active === true);
      const isChecked = isRadio && !!it.active && !seenChecked;
      if (isChecked) seenChecked = true;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', isRadio ? 'menuitemradio' : 'menuitem');
      if (isRadio) btn.setAttribute('aria-checked', isChecked ? 'true' : 'false');
      if (it.children) {
        btn.setAttribute('aria-haspopup', 'menu');
        btn.setAttribute('aria-expanded', 'false');
      }
      btn.className = 'raw-menu-item' + (isChecked ? ' active' : '') + (it.children ? ' branch' : '');
      const lbl = document.createElement('span');
      lbl.className = 'raw-menu-lbl';
      lbl.textContent = it.label || '';
      if (it.icon) { const ic = document.createElement('span'); ic.className = 'k-ico raw-menu-ico'; window.S88Icons.draw(ic, it.icon, 16); btn.appendChild(ic); }
      btn.appendChild(lbl);
      if (it.colour) fxPictures.dress(btn, it);

      const clearSibs = () => {
        col.querySelectorAll('.raw-menu-item.open').forEach(x => {
          x.classList.remove('open');
          if (x.hasAttribute('aria-expanded')) x.setAttribute('aria-expanded', 'false');
        });
      };

      if (it.children) {
        const car = document.createElement('span');
        car.className = 'raw-menu-caret';
        car.setAttribute('aria-hidden', 'true');
        car.textContent = '▸';
        btn.appendChild(car);
        const openChild = focusFirst => {
          clearSibs();
          btn.classList.add('open');
          btn.setAttribute('aria-expanded', 'true');
          const br = btn.getBoundingClientRect();
          const narrow = window.innerWidth <= 640;
          if (narrow) col.style.left = '8px'; // (its icons stay in reach beside the one that opens over it)
          const childCol = showCol(
            it.children,
            depth + 1,
            narrow ? 60 + depth * 16 : br.right - 2,
            br.top,
            btn
          );
          if (focusFirst && childCol) {
            const first = childCol.querySelector('button');
            if (first) first.focus({ preventScroll: true });
          }
        };
        if (canHover) btn.addEventListener('pointerenter', () => openChild(false));
        btn.addEventListener('click', ev => { ev.stopPropagation(); openChild(false); });
        btn._openChild = openChild;
      } else {
        if (canHover) {
          btn.addEventListener('pointerenter', () => {
            clearSibs();
            trimCols(depth + 1);
          });
        }
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          closeRawDeepMenu(true);
          if (typeof it.onSelect === 'function') it.onSelect();
        });
      }

      btn.addEventListener('keydown', ev => {
        const idx = btns.indexOf(btn);
        if (ev.key === 'ArrowDown') {
          ev.preventDefault(); ev.stopPropagation();
          btns[(idx + 1) % btns.length]?.focus({ preventScroll: true });
        } else if (ev.key === 'ArrowUp') {
          ev.preventDefault(); ev.stopPropagation();
          btns[(idx - 1 + btns.length) % btns.length]?.focus({ preventScroll: true });
        } else if (ev.key === 'Home') {
          ev.preventDefault(); ev.stopPropagation();
          btns[0]?.focus({ preventScroll: true });
        } else if (ev.key === 'End') {
          ev.preventDefault(); ev.stopPropagation();
          btns[btns.length - 1]?.focus({ preventScroll: true });
        } else if (ev.key === 'ArrowRight' && btn._openChild) {
          ev.preventDefault(); ev.stopPropagation();
          btn._openChild(true);
        } else if (ev.key === 'ArrowLeft' && depth > 0) {
          ev.preventDefault(); ev.stopPropagation();
          trimCols(depth);
          if (openerBtn) {
            openerBtn.setAttribute('aria-expanded', 'false');
            openerBtn.classList.remove('open');
            openerBtn.focus({ preventScroll: true });
          }
        }
      });

      btns.push(btn);
      col.appendChild(btn);
    }

    root.appendChild(col);
    const w = col.offsetWidth || 220;
    const h = col.offsetHeight || 140;
    let x = leftPx;
    if (x + w > window.innerWidth - 8) {
      x = Math.max(8, depth === 0 ? window.innerWidth - w - 8 : leftPx - w - 210);
    }
    x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
    let y = Math.min(Math.max(8, topPx), Math.max(8, window.innerHeight - h - 8));
    col.style.left = x + 'px';
    col.style.top = y + 'px';
    openCols.push(col);
    return col;
  }

  showCol(items, 0, anchorRect.left, anchorRect.bottom + 2, anchorEl);
}

function rawOpenDeepMenu(act, anchorEl) {
  bindRawDeepMenuGlobal();
  if (rawDeepMenuEl && rawDeepMenuAnchor === anchorEl) {
    closeRawDeepMenu(true);
    return;
  }
  const items = buildRawMenuTree(act);
  const rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : { left: 40, bottom: 56 };
  renderRawDeepMenuCols(items, rect, anchorEl);
  rawDeepMenuAct = act; // (after: opening closes the last one, which forgets its own)
}

// ============================================================================
// HARMONY LAB: CIRCLE OF FIFTHS SVG + NEO-RIEMANNIAN TONNETZ LATTICE SVG
// ============================================================================
function hydrateHarmonyLab() {
  if (!ui.chord_pop) return;
  const CE = window.S88ChordEditor;
  if (!CE) return;
  const s = song();
  const progIdx = ui.chord_pop.prog_idx;
  const pr = s.progs && s.progs[progIdx];
  const chords = (pr && Array.isArray(pr.chords)) ? pr.chords : [];
  const keyPc = mod(s.key || 0, 12);
  const scaleSteps = (M.SCALES && M.SCALES[s.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
  const isMinorKey = scaleSteps.includes(3) && !scaleSteps.includes(4);
  const names = (H.rootNames ? H.rootNames(s) : H.ROOTS) || ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
  const selIdx = clamp(ui.chord_pop.sel ?? chords.length - 1, -1, chords.length - 1);
  const playingIdx = (chordLoop.on && chordLoop.progIdx === progIdx) ? chordLoop.chordIdx : -1;
  const labels = chords.map(c => chordLetters(c, s));
  const path = chords.map((c, idx) => {
    const pcInfo = M.chordPcs ? M.chordPcs(c, keyPc, s.scale || 'MAJOR') : null;
    const isMin = pcInfo ? (pcInfo.tones.includes(3) && !pcInfo.tones.includes(4)) : /MIN|m|°|DIM/i.test(String(c.q || ''));
    return { pc: pcInfo ? pcInfo.root : keyPc, z: isMin ? 1 : 0, beats: c.beats != null ? c.beats : 4, label: labels[idx] };
  });

  const commonCallbacks = {
    onAddWedge: (pc, z) => dispatchAction({ do: 'cof_add_wedge', prog_idx: progIdx, pc, z }),
    onSelect: idx => dispatchAction({ do: 'cof_select_chord', prog_idx: progIdx, idx }),
    onRemove: idx => removeChordAt(progIdx, idx),
    onMoveTriad: (idx, pc, z, dragId, quiet) => {
      const sNow = song();
      const pNow = sNow.progs && sNow.progs[progIdx];
      const curCh = pNow && pNow.chords[idx];
      if (!curCh) return;
      const aLat = H.latticeOf(pc - (sNow.key || 0));
      const nextCh = H.chordAt({ at: [aLat[0], aLat[1], z], beats: curCh.beats != null ? curCh.beats : 4 }, sNow);
      if (curCh.pedal) nextCh.pedal = Object.assign({}, curCh.pedal);
      if (curCh.addBass) nextCh.addBass = 1;
      const nextList = pNow.chords.map((c2, k) => (k === idx ? nextCh : c2));
      const ops = syncChordTextOps(sNow, [O.set(['progs', progIdx, 'chords'], nextList)]);
      if (quiet) {
        if (dispatchQuiet(ops, { label: 'MOVE CHORD TRIAD', merge: 'triad:' + dragId })) {
          previewChord(nextCh, progIdx, idx);
        }
      } else {
        if (ui.chord_pop) ui.chord_pop.sel = idx;
        if (Doc.dispatch(ops, { label: 'MOVE CHORD TRIAD', merge: 'triad:' + dragId })) {
          previewChord(nextCh, progIdx, idx);
        }
        scheduleRender();
      }
    },
    onSetBeats: (idx, beats, dragId, quiet) => {
      const sNow = song();
      const pNow = sNow.progs && sNow.progs[progIdx];
      const curCh = pNow && pNow.chords[idx];
      if (!curCh) return;
      const nextB = clamp(beats, 1, 64);
      const nextList = pNow.chords.slice();
      nextList[idx] = Object.assign({}, curCh, { beats: nextB });
      const ops = syncChordTextOps(sNow, [O.set(['progs', progIdx, 'chords'], nextList)]);
      if (quiet) {
        dispatchQuiet(ops, { label: 'CHORD LENGTH', merge: 'ring:' + dragId });
      } else {
        Doc.dispatch(ops, { label: 'CHORD LENGTH', merge: 'ring:' + dragId });
        scheduleRender();
      }
    },
    onWheelBeats: (idx, delta) => {
      const sNow = song();
      const pNow = sNow.progs && sNow.progs[progIdx];
      const ch = pNow && pNow.chords[idx];
      if (!ch) return;
      const nextB = clamp(Math.round((ch.beats || 4) + delta), 1, 64);
      if (nextB !== ch.beats) updateChordAt(progIdx, idx, { beats: nextB }, 'CHORD LENGTH', null, false);
    },
    onModulate: (pc, z) => {
      const sNow = song();
      const scNow = (M.SCALES && M.SCALES[sNow.scale || 'MAJOR']) || [0, 2, 4, 5, 7, 9, 11];
      const minNow = scNow.includes(3) && !scNow.includes(4);
      const targetScale = z === (minNow ? 1 : 0)
        ? (sNow.scale || 'MAJOR')
        : H.frameMove({ key: pc, scale: sNow.scale || 'MAJOR' }, 'PARALLEL').scale;
      modulateSong(pc, targetScale);
    },
    onPreviewNote: midi => previewNote(clamp(ui.active_track || 0, 0, Math.max(0, s.tracks.length - 1)), midi, 340),
  };

  const wheelEl = document.getElementById('cof-wheel-mount');
  if (wheelEl && wheelEl.dataset.cofDragging !== '1') {
    CE.mountWheel(wheelEl, Object.assign({
      keyPc, scaleSteps, scaleName: s.scale || 'MAJOR', names, path, selIdx, playingIdx,
    }, commonCallbacks));
  }

  const tzEl = document.getElementById('cof-tonnetz-mount');
  if (tzEl && tzEl.dataset.tzDragging !== '1') {
    CE.mountTonnetz(tzEl, Object.assign({
      keyPc, scaleSteps, names, path, selIdx, playingIdx,
    }, commonCallbacks));
  }

  const voicesEl = document.getElementById('cof-voices-mount');
  if (voicesEl) {
    CE.mountVoices(voicesEl, {
      chords, song: s, H, names, labels, selIdx, playingIdx,
      onSelect: commonCallbacks.onSelect,
      onPreviewNote: commonCallbacks.onPreviewNote,
      onClearVoicing: ci => dispatchAction({ do: 'cof_clear_voicing', prog_idx: progIdx, idx: ci }),
      onSetVoicing: (ci, notes) => dispatchAction({ do: 'cof_set_voicing', prog_idx: progIdx, idx: ci, notes }),
      onTogglePedal: ci => {
        const sNow = song();
        const pNow = sNow.progs && sNow.progs[progIdx];
        const ch = pNow && pNow.chords[ci];
        if (!ch) return;
        if (ch.pedal && ch.pedal.note) {
          dispatchAction({ do: 'cof_set_pedal', prog_idx: progIdx, idx: ci, note: '' });
        } else {
          const rPc = H.rootPc(ch, sNow);
          const nm = (H.rootNames ? H.rootNames(sNow) : H.ROOTS)[mod(rPc, 12)];
          const span = Math.min(4, Math.max(1, pNow.chords.length - ci));
          dispatchAction({ do: 'cof_set_pedal', prog_idx: progIdx, idx: ci, note: nm, span });
        }
      },
    });
  }

  const tableEl = document.getElementById('cof-table-body');
  if (tableEl) {
    CE.bindRowDrag(tableEl, {
      onMoveChord: (from, to, dragId) => moveChord(progIdx, from, to, dragId),
    });
  }
}

// ============================================================================
// NATIVE MINIMAL LEARN WORKSPACE (FUX · Courses · Studios · Tutorials · Ear Lab · Manual)
// Powered by ui/learn-engine.js (window.S88Learn) + S88Counterpoint/Harmony/Bass/Drums.
// ============================================================================
const LEARN_COURSES = [
  { id: 'counterpoint', title: 'Counterpoint (FUX)' },
  { id: 'harmony', title: 'Harmony' },
  { id: 'bass', title: 'Bass Lines' },
  { id: 'drums', title: 'Drum Grooves' },
];
const LEARN_TUTORIALS = [
  { id: 'acid', title: 'Acid House' },
  { id: 'rock', title: 'Rock Beat' },
  { id: 'minuet', title: 'Minuet' },
  { id: 'mirror', title: 'Mirror' },
  { id: 'return', title: 'Return' },
];
const LEARN_MANUAL_FALLBACK = [
  { id: 'icons', title: 'ICONS', file: 'icons.json' },
];
const EAR_INTERVALS = [
  { label: 'm2', semi: 1 }, { label: 'M2', semi: 2 }, { label: 'm3', semi: 3 }, { label: 'M3', semi: 4 },
  { label: 'P4', semi: 5 }, { label: 'TT', semi: 6 }, { label: 'P5', semi: 7 }, { label: 'm6', semi: 8 },
  { label: 'M6', semi: 9 }, { label: 'm7', semi: 10 }, { label: 'M7', semi: 11 }, { label: 'P8', semi: 12 },
];
const EAR_TRIADS = [
  { label: 'MAJOR', semis: [0, 4, 7] },
  { label: 'MINOR', semis: [0, 3, 7] },
  { label: 'DIM', semis: [0, 3, 6] },
  { label: 'AUG', semis: [0, 4, 8] },
  { label: 'SUS4', semis: [0, 5, 7] },
];
const learnRuntime = {
  courseCache: {},
  tutCache: {},
  manualCache: {},
  phases: [],
  tutSteps: [],
  tutMeta: null,
  manualBlocks: [],
  loadedCourse: '',
  loadedTut: '',
  loadedManual: '',
  ear: {
    score: 0,
    total: 0,
    stageIdx: 0,
    streak: 0,
    answered: false,
    root: 60,
    alt: 0,
    target: null,
    guess: '',
    status: 'Press PLAY QUESTION to hear a sound through the engine.',
  },
};

function stopLearnAudio() {
  if (window.S88Learn && window.S88Learn.stopLearnPlayback) window.S88Learn.stopLearnPlayback();
}

function getLearnHost() {
  return {
    getSong: () => song(),
    melodicTrack: (offset = 0) => {
      const s = song();
      const tracks = (s && Array.isArray(s.tracks)) ? s.tracks : [];
      const mel = [];
      tracks.forEach((t, i) => { if (t && t.mode !== 3) mel.push(i); });
      if (!mel.length) return clamp(ui.active_track || 0, 0, Math.max(0, tracks.length - 1));
      const baseIdx = mel.indexOf(ui.active_track || 0);
      const start = baseIdx >= 0 ? baseIdx : 0;
      return mel[(start + offset) % mel.length];
    },
    playNote: (ti, midi, durMs = 360, vel = 100) => {
      try {
        if (M.start) M.start();
        if (M.noteOn) M.noteOn(ti, midi, clamp(Math.round(vel), 16, 127));
        setTimeout(() => { try { if (M.noteOff) M.noteOff(ti, midi); } catch (_) {} }, durMs);
      } catch (_) {}
    },
    playDrum: (pad, vel = 100) => {
      const s = song();
      const tracks = (s && Array.isArray(s.tracks)) ? s.tracks : [];
      const di = tracks.findIndex(t => t && t.mode === 3);
      const ti = di >= 0 ? di : 0;
      try {
        if (M.start) M.start();
        if (M.noteOn) M.noteOn(ti, pad, clamp(Math.round(vel), 16, 127));
        setTimeout(() => { try { if (M.noteOff) M.noteOff(ti, pad); } catch (_) {} }, 180);
      } catch (_) {}
    },
    loadPatternToTimeline: (trackSpecs, label) => {
      const s = song();
      if (!s || !Array.isArray(trackSpecs) || !trackSpecs.length) return;
      const ops = [];
      const nextScenes = clone(s.scenes || []);
      let melCursor = 0;
      const findTarget = isDrum => {
        if (isDrum) {
          const di = s.tracks.findIndex(t => t && t.mode === 3);
          return di >= 0 ? di : 0;
        }
        const mel = [];
        s.tracks.forEach((t, i) => { if (t && t.mode !== 3) mel.push(i); });
        if (!mel.length) return 0;
        return mel[(melCursor++) % mel.length];
      };
      for (const spec of trackSpecs) {
        if (!spec || !Array.isArray(spec.notes)) continue;
        const ti = findTarget(!!spec.isDrum);
        const len = Math.max(16, Math.ceil((spec.len || 64) / 16) * 16);
        const newPat = { name: String(spec.name || label || 'LESSON').slice(0, 12), len, notes: clone(spec.notes) };
        const nextPats = (s.tracks[ti].patterns || []).concat([newPat]);
        const newIdx = nextPats.length - 1;
        ops.push(O.set(['tracks', ti, 'patterns'], nextPats));
        if (nextScenes[0] && Array.isArray(nextScenes[0].pats)) nextScenes[0].pats[ti] = newIdx;
      }
      if (ops.length) {
        ops.push(O.set(['scenes'], nextScenes));
        Doc.dispatch(ops, { label: label || 'LOAD LESSON' });
        stopLearnAudio();
        ui.raw_drawer = '';
        scheduleRender();
      }
    },
    openHarmonyLab: () => {
      dispatchAction({ do: 'open_cof', sec: 0, chord: -1 }, null, null);
    },
    scheduleRender,
  };
}

async function loadLearnCourse(id) {
  const cid = id || 'counterpoint';
  const L = window.S88Learn;
  if (!learnRuntime.courseCache[cid]) {
    try {
      const resp = await fetch('spl/courses/' + encodeURIComponent(cid) + '.spl');
      const txt = await resp.text();
      if (L && L.parseCourseSpl) {
        const parsed = L.parseCourseSpl(cid, txt);
        L.state.courses[cid] = parsed;
        learnRuntime.courseCache[cid] = parsed.phases || [];
      } else {
        learnRuntime.courseCache[cid] = [];
      }
    } catch (_) {
      learnRuntime.courseCache[cid] = [{ title: 'Unavailable', cards: ['Could not load course ' + cid], task: '', notes: [], hasExample: false }];
    }
  } else if (L && !L.state.courses[cid] && learnRuntime.courseCache[cid].length) {
    // keep cached parsed object in S88Learn
  }
  learnRuntime.loadedCourse = cid;
  learnRuntime.phases = learnRuntime.courseCache[cid] || [];
  scheduleRender();
}

async function loadLearnTutorial(id) {
  const tid = id || 'acid';
  if (!learnRuntime.tutCache[tid]) {
    try {
      const resp = await fetch('tutorials/' + encodeURIComponent(tid) + '.json');
      const data = await resp.json();
      learnRuntime.tutCache[tid] = {
        meta: { title: data.title || tid, about: data.about || '', finish: data.finish || '' },
        steps: Array.isArray(data.steps) ? data.steps : [],
      };
    } catch (_) {
      learnRuntime.tutCache[tid] = { meta: { title: tid, about: '' }, steps: [] };
    }
  }
  learnRuntime.loadedTut = tid;
  learnRuntime.tutMeta = learnRuntime.tutCache[tid].meta;
  learnRuntime.tutSteps = learnRuntime.tutCache[tid].steps || [];
  scheduleRender();
}

function applyLearnTutorialStep(idx) {
  const st = (learnRuntime.tutSteps || [])[idx];
  if (!st) return;
  const s = song();
  if (!s) return;
  const args = st.args || {};
  if (st.watch === 'song.bpm' && args.value) {
    Doc.dispatch([O.set(['bpm'], clamp(Number(args.value) || 120, 40, 240))], { label: 'TUTORIAL BPM' });
  } else if (st.watch === 'track.select' && args.t != null) {
    ui.active_track = clamp(Number(args.t) || 0, 0, Math.max(0, s.tracks.length - 1));
  } else if (st.watch === 'track.mode' && args.v != null) {
    const ti = clamp(ui.active_track || 0, 0, Math.max(0, s.tracks.length - 1));
    Doc.dispatch([O.set(['tracks', ti, 'mode'], Number(args.v))], { label: 'TUTORIAL MODE' });
  } else if (st.watch === 'drum.hit' && Array.isArray(st.hits)) {
    const di = s.tracks.findIndex(t => t && t.mode === 3);
    const ti = di >= 0 ? di : 0;
    const tr = s.tracks[ti];
    const pi = tr.cur || 0;
    const pad = Number(args.pad) || 0;
    const curNotes = clone((tr.patterns[pi] && tr.patterns[pi].notes) || []).filter(n => !(n.n === pad));
    st.hits.forEach(h1 => {
      const step = Math.max(0, (Number(h1) || 1) - 1);
      curNotes.push({ s: step, n: pad, l: 1, v: 108 });
    });
    Doc.dispatch([O.set(['tracks', ti, 'patterns', pi, 'notes'], curNotes)], { label: 'TUTORIAL DRUMS' });
  } else if (st.watch === 'transport.play') {
    try { if (M.start) M.start(); if (M.play) M.play(); } catch (_) {}
  }
  scheduleRender();
}

async function loadLearnManual(id) {
  const mid = id || 'machine';
  if (!learnRuntime.manualCache[mid]) {
    try {
      const resp = await fetch('manual/' + encodeURIComponent(mid) + '.json');
      const data = await resp.json();
      const L = window.S88Learn;
      learnRuntime.manualCache[mid] = (L && L.parseManualJson) ? L.parseManualJson(data) : [{ kind: 'p', txt: String(data.lead || '') }];
    } catch (_) {
      learnRuntime.manualCache[mid] = [{ kind: 'p', txt: 'Could not load manual chapter ' + mid }];
    }
  }
  learnRuntime.loadedManual = mid;
  learnRuntime.manualBlocks = learnRuntime.manualCache[mid] || [];
  scheduleRender();
}

function ensureLearnDataLoaded() {
  if (ui.raw_drawer !== 'learn') return;
  const tab = ui.learn_tab || 'fux';
  if (tab === 'fux' && learnRuntime.loadedCourse !== 'counterpoint') loadLearnCourse('counterpoint');
  if (tab === 'courses' && learnRuntime.loadedCourse !== (ui.learn_course_id || 'counterpoint')) loadLearnCourse(ui.learn_course_id || 'counterpoint');
  if (tab === 'tutorials' && learnRuntime.loadedTut !== (ui.learn_tut_id || 'acid')) loadLearnTutorial(ui.learn_tut_id || 'acid');
  if (tab === 'manual' && learnRuntime.loadedManual !== (ui.learn_manual_id || 'icons')) loadLearnManual(ui.learn_manual_id || 'icons');
  if (tab === 'ear' && !learnRuntime.ear.target) newEarQuestion(false);
}

function makeStudioHost() {
  const lHost = getLearnHost();
  return {
    toast: showS88Toast,
    getSong: () => song(),
    melodicTrack: lHost.melodicTrack,
    changed: ti => { if (ti >= 0) ui.active_track = ti; flushDraftSync(); scheduleRender(); },
    playNote: lHost.playNote,
    playDrum: lHost.playDrum,
    setApp: appId => dispatchAction({ do: 'studio_set_app', app: appId }, null, null),
    openFux: () => {
      if (window.S88StudioLabs && window.S88StudioLabs.stopAll) window.S88StudioLabs.stopAll();
      ui.raw_drawer = 'browser';
      ui.wb_tab = 'modules';
      if (window.S88SysModules) {
        window.S88SysModules.openWorkspace({ type: 'workspace_fux', id: 'fux', title: 'FUX COUNTERPOINT', badge: 'FUX', path: 'spl/courses/counterpoint.spl', splCat: 'courses' });
      }
      saveUiStateSync();
      scheduleRender();
    },
    commitNotes: (name, notes, len = 64) => {
      lHost.loadPatternToTimeline([{ name, notes, len }], 'STUDIO ' + name);
    },
    sendImageToVideo: (dataUrl, name, dve) => {
      const proj = ensureVideoProject();
      const si = clamp(ui.vid_sel_scene || 0, 0, Math.max(0, proj.scenes.length - 1));
      if (proj.scenes[si]) {
        const rz = dve ? (dve.rz || 0) : 0;
        const ry = dve ? (dve.ry || 0) : 0;
        proj.scenes[si].objects.push({
          id: 'studio_' + Date.now(),
          name: String(name || 'VISUAL LAB'),
          k: 'PHOTO',
          layer: 2,
          src: dataUrl,
          s: { x: 0.5, y: 0.5, sc: 0.85, rot: rz, a: 1 },
          e: { x: 0.5, y: 0.5, sc: 0.92, rot: rz + ry * 0.2, a: 1 },
        });
      }
      if (window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
      ui.viz_open = true;
      ui.raw_drawer = '';
      saveUiStateSync();
      scheduleRender();
    },
    addPictureScene: (id, name) => window.S88SysModules && window.S88SysModules.openWorkspace({ type: 'workspace_picture', id, title: name }),
    getPictures: () => (unifiedLibRuntime.index && Array.isArray(unifiedLibRuntime.index.pictures)) ? unifiedLibRuntime.index.pictures : [],
    openInIde: (path, name, cat) => {
      if (window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
      ui.raw_drawer = 'browser';
      ui.wb_tab = 'browser';
      ui.wb_cat = cat || 'studios';
      ensureUnifiedLibIndex();
      dispatchAction({ do: 'wb_select_item', id: name, path, name, kind: cat || 'studios' }, null, null);
    },
    setTrackMix: (ti, pan, level) => {
      const sNow = song();
      if (!sNow || !sNow.tracks[ti]) return;
      Doc.dispatch([O.set(['tracks', ti, 'pan'], clamp(pan, -100, 100)), O.set(['tracks', ti, 'level'], clamp(level, 0, 100))], { label: 'BANDSTAND MIX', merge: 'bandstand-' + ti });
    },
    setTrackFilter: (cut, res, rev, label) => {
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (song()?.tracks?.length || 1) - 1));
      if (!song()?.tracks?.[ti]) return;
      Doc.dispatch([
        O.set(['tracks', ti, 'patch', 'cut'], cut),
        O.set(['tracks', ti, 'patch', 'res'], res),
      ], { label: 'RACK ' + label });
      if (window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
      ui.row_views[String(ti)] = 'sound';
      ui.raw_drawer = '';
      scheduleRender();
    },
    applyLossPreset: id => {
      dispatchAction({ do: 'hub_apply_loss', id }, null, null);
    },
    getStudios: () => (unifiedLibRuntime.index && Array.isArray(unifiedLibRuntime.index.studios)) ? unifiedLibRuntime.index.studios : [],
    getActiveRoom: () => ({ id: ui.studio_room_id || '', path: ui.studio_room_path || '', title: ui.studio_room_title || '' }),
    openRoom: (id, path, title) => dispatchAction({ do: 'studio_open_room', id, path, title }, null, null),
    setTrackParam: (ti, param, normVal) => {
      const sNow = song();
      const idx = clamp(Number(ti) || 0, 0, Math.max(0, (sNow && sNow.tracks ? sNow.tracks.length : 1) - 1));
      if (!sNow || !sNow.tracks || !sNow.tracks[idx]) return;
      const v = clamp(Number(normVal) || 0, 0, 1);
      if (param === 'cutoff') Doc.dispatch([O.set(['tracks', idx, 'patch', 'cut'], Math.round(v * 127))], { label: 'STUDIO CUTOFF' });
      else if (param === 'res') Doc.dispatch([O.set(['tracks', idx, 'patch', 'res'], Math.round(v * 127))], { label: 'STUDIO RES' });
      else if (param === 'drive') Doc.dispatch([O.set(['tracks', idx, 'patch', 'drive'], Math.round(v * 100))], { label: 'STUDIO DRIVE' });
      else if (param === 'level') Doc.dispatch([O.set(['tracks', idx, 'level'], Math.round(v * 100))], { label: 'STUDIO LEVEL' });
      else if (param === 'pan') Doc.dispatch([O.set(['tracks', idx, 'pan'], Math.round(v * 200 - 100))], { label: 'STUDIO PAN' });
      else if (param === 'send') {
        const sends = Array.isArray(sNow.tracks[idx].sends) ? sNow.tracks[idx].sends.slice() : [0, 0, 0];
        sends[2] = Math.round(v * 100);
        Doc.dispatch([O.set(['tracks', idx, 'sends'], sends)], { label: 'STUDIO SPACE' });
      }
    },
    stopPlayback,
    keepSong: (next, name) => {
      stopPlayback();
      Doc.load(next, { undoable: true, label: 'OPEN ' + String(name).toUpperCase() });
      if (window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
      ui.raw_drawer = '';
      flushDraftSync();
      saveUiStateSync();
      scheduleRender();
      showS88Toast(String(name).toUpperCase() + ' is your song now. Undo brings the last one back');
    },
    // an effect's script, built by the machine and put on the track
    installScript: async (src, name, play, settings) => {
      const r = await window.S88Songs.run(src);
      const prog = r.ok && (r.song.micro || []).filter(Boolean).pop();
      if (!prog) return { ok: false, error: r.ok ? 'This script makes no effect' : (r.line ? 'Line ' + r.line + ': ' : '') + r.error };
      installProgram(prog, null, null, settings);
      if (window.S88SysModules && window.S88SysModules.stopAll) window.S88SysModules.stopAll();
      ui.raw_drawer = '';
      saveUiStateSync();
      scheduleRender();
      if (play && !isPlaying()) togglePlay();
      return { ok: true };
    },
  };
}

function hydrateSysEurorack() {
  if (ui.raw_drawer !== 'browser' || ui.wb_tab !== 'rack' || !window.S88Eurorack) return;
  const el = document.getElementById('sys-eurorack-stage');
  if (!el) return;
  (window.S88RackStudio || window.S88Eurorack).mount(el, {
    melodicTrack: () => getLearnHost().melodicTrack(),
    changed: ti => { if (ti >= 0) ui.active_track = ti; flushDraftSync(); scheduleRender(); },
    commitRigToSong: rig => {
      try {
        const s = song();
        if (!s || !Array.isArray(s.tracks) || !rig || !Array.isArray(rig.modules)) return { ok: false, msg: 'NO SONG' };
        const ops = [O.set(['bpm'], clamp(Math.round(rig.bpm || 120), 40, 220))];
        const tracks = s.tracks;
        const drumTi = tracks.findIndex(t => t && t.mode === 3);
        const bassTi = tracks.findIndex((t, i) => i !== drumTi && t && /bass|sub/i.test(t.name || '')) >= 0
          ? tracks.findIndex((t, i) => i !== drumTi && t && /bass|sub/i.test(t.name || ''))
          : tracks.findIndex((t, i) => i !== drumTi && t && t.mode !== 3);
        const padTi = tracks.findIndex((t, i) => i !== drumTi && i !== bassTi && t && /pad|key|chord|poly/i.test(t.name || '')) >= 0
          ? tracks.findIndex((t, i) => i !== drumTi && i !== bassTi && t && /pad|key|chord|poly/i.test(t.name || ''))
          : tracks.findIndex((t, i) => i !== drumTi && i !== bassTi && t && t.mode !== 3);
        let committed = 0;

        for (const m of rig.modules) {
          if (m.type === 'tr808' && drumTi >= 0) {
            const notes = [];
            const map = { BD: 0, SD: 1, CP: 2, CH: 3, OH: 4, RM: 5, TM: 6, CB: 7 };
            for (const [vn, row] of Object.entries(m.grid || {})) {
              const pad = map[vn] ?? 0;
              for (let i = 0; i < 16; i++) if (row[i]) notes.push({ n: pad, s: i, l: 1, v: 108 });
            }
            if (notes.length) {
              ops.push(O.set(['tracks', drumTi, 'patterns', 0, 'len'], 16));
              ops.push(O.set(['tracks', drumTi, 'patterns', 0, 'notes'], notes));
              committed++;
            }
          } else if (m.type === 'dfam' && drumTi >= 0 && !rig.modules.some(x => x.type === 'tr808')) {
            const notes = [];
            for (let i = 0; i < 8; i++) {
              if (m.seq.on[i]) notes.push({ n: i % 2 === 0 ? 0 : 1, s: i * 2, l: 1, v: clamp(Math.round(m.seq.vel[i] || 96), 1, 127) });
            }
            if (notes.length) {
              ops.push(O.set(['tracks', drumTi, 'patterns', 0, 'len'], 16));
              ops.push(O.set(['tracks', drumTi, 'patterns', 0, 'notes'], notes));
              committed++;
            }
          } else if (m.type === 'm32' && bassTi >= 0) {
            const { len, notes } = window.S88EurorackDsp.seqNotes(m);
            if (notes.length) {
              ops.push(O.set(['tracks', bassTi, 'patterns', 0, 'len'], len));
              ops.push(O.set(['tracks', bassTi, 'patterns', 0, 'notes'], notes));
              committed++;
            }
          } else if (m.type === 'acid303' && bassTi >= 0) {
            const notes = [];
            for (let i = 0; i < 16; i++) {
              const cell = m.seq[i];
              if (cell && cell.on) notes.push({ n: clamp(Math.round(cell.n || 36), 24, 96), s: i, l: 1, v: cell.acc ? 118 : 92 });
            }
            if (notes.length) {
              ops.push(O.set(['tracks', bassTi, 'patterns', 0, 'len'], 16));
              ops.push(O.set(['tracks', bassTi, 'patterns', 0, 'notes'], notes));
              committed++;
            }
          } else if (m.type === 'subh' && padTi >= 0) {
            const notes = [];
            for (let i = 0; i < 4; i++) {
              notes.push({ n: clamp(48 + Math.round(m.seq1[i] || 0), 24, 84), s: i * 4, l: 3, v: 90 });
              notes.push({ n: clamp(60 + Math.round(m.seq2[i] || 0), 36, 96), s: i * 4, l: 3, v: 82 });
            }
            ops.push(O.set(['tracks', padTi, 'patterns', 0, 'len'], 16));
            ops.push(O.set(['tracks', padTi, 'patterns', 0, 'notes'], notes));
            committed++;
          }
        }
        Doc.dispatch(ops, { label: 'COMMIT STELLATE RACK' });
        flushDraftSync();
        scheduleRender();
        return { ok: true, msg: 'COMMITTED ' + committed + ' PART' + (committed === 1 ? '' : 'S') };
      } catch (e) {
        return { ok: false, msg: 'ERR' };
      }
    },
  });
}

function hydrateSysModules() {
  if (ui.raw_drawer !== 'browser' || ui.wb_tab !== 'modules' || !window.S88SysModules) return;
  const el = document.getElementById('sys-modules-stage');
  if (!el) return;
  const sysHost = {
    getSources: moduleSources,
    makeStudioHost,
    makeLearnHost: getLearnHost,
    ensureCourse: (id, cb) => {
      const cid = id || 'counterpoint';
      const L = window.S88Learn;
      if (L && L.state && L.state.courses && L.state.courses[cid] && L.state.courses[cid].phases && L.state.courses[cid].phases.length) {
        if (cb) cb();
        return;
      }
      fetch('spl/courses/' + encodeURIComponent(cid) + '.spl')
        .then(r => r.text())
        .then(txt => {
          if (L && L.parseCourseSpl) {
            const parsed = L.parseCourseSpl(cid, txt);
            L.state.courses[cid] = parsed;
            learnRuntime.courseCache[cid] = parsed.phases || [];
          }
          if (cb) cb();
        })
        .catch(() => { if (cb) cb(); });
    },
    getEarState: () => {
      const c = getLearnEarCtx();
      return { prompt: c.stageAsk || 'Listen, then say what you hear.', opts: c.options, score: c.score + ' of ' + c.total, streak: c.streak + ' of ' + c.need, feedback: c.status || '', answered: c.answered };
    },
    earAction: (kind, val) => {
      if (kind === 'play') playEarQuestion();
      else if (kind === 'new') newEarQuestion(true);
      else if (kind === 'answer') dispatchAction({ do: 'learn_ear_guess', value: val }, null, null);
    },
    openInSystem: (path, name, cat, id) => {
      ui.raw_drawer = 'browser';
      ui.wb_tab = 'browser';
      ui.wb_cat = cat || 'studios';
      ensureUnifiedLibIndex();
      dispatchAction({ do: 'wb_select_item', id: id || name, path, name, kind: cat || 'studios' }, null, null);
    },
    openComponents: () => dispatchAction({ do: 'wb_set_tab', tab: 'components' }, null, null),
    openEurorack: () => dispatchAction({ do: 'wb_set_tab', tab: 'rack' }, null, null),
    openCof: () => dispatchAction({ do: 'open_cof', sec: 0, chord: -1 }, null, null),
    loadSong: (file, name) => {
      dispatchAction({ do: 'hub_load_song', file, name }, null, null);
    },
    runSplAsMusic: (path, name) => openSongSpl(path, name, true),
    useGenre: item => {
      ui.raw_drawer = '';
      saveUiStateSync();
      if (item.kind === 'custom_genre') dispatchAction({ do: 'energy_open', profile: item.raw && item.raw.id }, null, null);
      else openGuide(String((item.raw && item.raw.name) || item.title));
    },
    editGenre: item => {
      if (item && item.kind === 'custom_genre') {
        const at = loadCustomGenres().findIndex(g => g.name === item.raw.name);
        dispatchAction({ do: 'hub_edit_genre', idx: at }, null, null);
        dispatchAction({ do: 'open_genre_editor' }, null, null);
      } else dispatchAction({ do: 'open_genre_editor', base: item && ((item.raw && item.raw.name) || item.title) }, null, null);
    },
    installMicro: (id, file, name) => {
      dispatchAction({ do: 'hub_install_micro', id, file: file || (id + '.json'), name }, null, null);
      ui.raw_drawer = '';
      saveUiStateSync();
      scheduleRender();
    },
    applyAging: id => {
      dispatchAction({ do: 'hub_apply_loss', id }, null, null);
      ui.raw_drawer = '';
      saveUiStateSync();
      scheduleRender();
    },
    probeSamples: () => probeLocalSamples(),
    selectSampleCd: cd => { ui.local_sample_cd = cd; probeLocalSamples(); },
    searchSamples: q => { ui.local_sample_q = q; probeLocalSamples(); },
    auditionSample: path => dispatchAction({ do: 'local_sample_audition', path }, null, null),
    loadSample: (path, name) => dispatchAction({ do: 'local_sample_load', path, name }, null, null),
    toggleArchive: () => dispatchAction({ do: 'hub_toggle_archive' }, null, null),
  };
  window.S88SysModules.mount(el, sysHost);
}

function hydrateProMotifBuilder() {
  if (!ui.pro || ui.pro.suspended || !proRuntime || !window.S88MotifBuilder) return;
  const stage = document.getElementById('pro-motif-stage');
  if (!stage) return;
  const MB = window.S88MotifBuilder;
  const step = Math.round(ui.pro.step || 0);
  const gs = proRuntime.genreSong || song();
  const keyPc = (gs && gs.key) || 0;
  const scaleName = (gs && gs.scale) || 'MAJOR';
  const scaleSteps = (M.SCALES && M.SCALES[scaleName]) || [0, 2, 4, 5, 7, 9, 11];
  const pr0 = gs && gs.progs && gs.progs[0];
  const chs = (pr0 && pr0.chords) || [];
  const barLabels = [];
  for (let b = 0; b < 4; ++b) {
    const ch = chs.length ? chs[b % chs.length] : null;
    barLabels.push(ch && H && H.name ? H.name(ch, gs) : 'I');
  }
  const c0Info = chs[0] && SPL.chordInfoFor ? SPL.chordInfoFor(gs, chs[0]) : { root: keyPc, tones: [0, 4, 7] };
  const dIdx = proRuntime.roleTracks.drums;
  const dTr = dIdx >= 0 && gs && gs.tracks && gs.tracks[dIdx];
  const padNames = (dTr && Array.isArray(dTr.kit)) ? dTr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1))) : ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];

  if (step === 1 || step === 2) {
    const role = step === 1 ? 'bass' : 'lead';
    MB.mountMotifGrid(stage, {
      role,
      notes: proRuntime.motifs[role] || [],
      ghostNotes: role === 'lead' ? (proRuntime.motifs.bass || []) : [],
      keyPc,
      scaleSteps,
      chordRoot: c0Info.root,
      chordTones: c0Info.tones,
      chords: MB.chordWords(barLabels.map((_, b) => chs[b % Math.max(1, chs.length)]).filter(Boolean), gs, true),
      noteDur: ui.pro.note_dur || 2,
      scaleOnly: ui.pro.scale_only !== false,
      onSetDur: dur => dispatchAction({ do: 'pro_set_dur', dur }, null, null),
      onToggleScale: () => dispatchAction({ do: 'pro_toggle_scale_only' }, null, null),
      onStarter: kind => dispatchAction({ do: 'pro_starter', role, kind }, null, null),
      onSeed: () => dispatchAction({ do: 'pro_seed_genre', role }, null, null),
      onClear: () => dispatchAction({ do: 'pro_clear_motif', role }, null, null),
      onAudition: midi => dispatchAction({ do: 'pro_audition_pitch', role, pitch: midi }, null, null),
      onToggleNote: (midi, sPos, dur) => dispatchAction({ do: 'pro_toggle_note', role, pitch: midi, step: sPos, dur }, null, null),
      onSetNote: (midi, sPos, dur) => dispatchAction({ do: 'pro_set_note', role, pitch: midi, step: sPos, dur }, null, null),
    });
  } else if (step === 3) {
    MB.mountDrumGrid(stage, {
      padNames,
      notes: proRuntime.motifs.drums || [],
      onStarter: kind => dispatchAction({ do: 'pro_starter', role: 'drums', kind }, null, null),
      onSeed: () => dispatchAction({ do: 'pro_seed_genre', role: 'drums' }, null, null),
      onClear: () => dispatchAction({ do: 'pro_clear_motif', role: 'drums' }, null, null),
      onAudition: pad => dispatchAction({ do: 'pro_audition_pitch', role: 'drums', pitch: pad }, null, null),
      onToggleNote: (pad, sPos, dur) => dispatchAction({ do: 'pro_toggle_note', role: 'drums', pitch: pad, step: sPos, dur }, null, null),
    });
  } else if (step === 4) {
    MB.mountTransformDev(stage, {
      arcs: (SPL.meta && SPL.meta.proArcs) || [],
      arcId: ui.pro.arc_id || 'classic',
      sections: proRuntime.sections || [],
      selSec: ui.pro.sel_sec || 0,
      recipes: (SPL.meta && SPL.meta.proRecipes) || {},
      secPreview: proRuntime.secPreview,
      onSetArc: arcId => dispatchAction({ do: 'pro_set_arc', arc_id: arcId }, null, null),
      onSelectSec: sec => dispatchAction({ do: 'pro_select_sec', sec }, null, null),
      onToggleRole: (sec, role) => dispatchAction({ do: 'pro_toggle_role', sec, role }, null, null),
      onSetRecipe: (sec, role, recipe) => dispatchAction({ do: 'pro_set_recipe', sec, role, recipe }, null, null),
      onPlaySec: sec => dispatchAction({ do: 'pro_play_section', sec }, null, null),
    });
  } else if (step >= 5) {
    MB.mountFinishSummary(stage, {
      motifs: proRuntime.motifs || { bass: [], lead: [], drums: [] },
      sections: proRuntime.sections || [],
      onPlay: () => dispatchAction({ do: 'pro_toggle_play' }, null, null),
    });
  }
}

function hydrateGuidePreviews() {
  if (!ui.guide || ui.guide.suspended || !guideRuntime || !window.S88MotifBuilder) return;
  const step = Math.round(ui.guide.step || 0);
  document.querySelectorAll('.raw-cand-preview[data-cand-idx]').forEach(el => {
    const cand = guideRuntime.cands && guideRuntime.cands[Number(el.getAttribute('data-cand-idx'))];
    if (!cand || (el._cand === cand && el._prev === cand.preview)) return;
    el._cand = cand; el._prev = cand.preview;
    el.innerHTML = window.S88MotifBuilder.renderCandidateSvg(cand, step);
  });
}

function hydrateStudioLabs() {
  if (ui.raw_drawer !== 'studio' || !window.S88StudioLabs) return;
  const el = document.getElementById('studio-labs-stage');
  if (!el) return;
  window.S88StudioLabs.mountStudioStage(el, ui.studio_app || 'gallery', makeStudioHost());
}

function hydrateLearnPreview() {
  if (ui.raw_drawer !== 'learn' || !window.S88Learn) return;
  const tab = ui.learn_tab || 'fux';
  const host = getLearnHost();
  if (tab === 'fux') {
    const el = document.getElementById('learn-fux-stage');
    if (el) window.S88Learn.mountFuxStage(el, host);
  } else if (tab === 'courses') {
    const el = document.getElementById('learn-course-stage');
    if (el) window.S88Learn.mountCourseStage(el, ui.learn_course_id || 'counterpoint', ui.learn_phase_idx || 0, host);
  } else if (tab === 'studios') {
    const el = document.getElementById('learn-studio-stage');
    if (el) window.S88Learn.mountStudiosStage(el, ui.learn_studio_id || 'chords', host);
  }
}



function getLearnEarCtx() {
  const mode = ui.learn_ear_mode || 'guided';
  const L = window.S88Learn;
  const stages = (L && L.EAR_STAGES) || [];
  const sIdx = clamp(learnRuntime.ear.stageIdx || 0, 0, Math.max(0, stages.length - 1));
  const stage = stages[sIdx] || null;
  let options = [];
  if (mode === 'guided' && stage) options = stage.choices.map(c => c.label);
  else if (mode === 'triads') options = EAR_TRIADS.map(x => x.label);
  else options = EAR_INTERVALS.map(x => x.label);
  return {
    score: learnRuntime.ear.score,
    total: learnRuntime.ear.total,
    streak: learnRuntime.ear.streak || 0,
    need: stage ? stage.need : 4,
    stageIdx: sIdx,
    stageAsk: stage ? stage.ask : '',
    stages: stages.map(s => ({ title: s.title })),
    answered: learnRuntime.ear.answered,
    target: learnRuntime.ear.target ? learnRuntime.ear.target.label : '',
    guess: learnRuntime.ear.guess,
    status: learnRuntime.ear.status,
    options,
  };
}

function playEarChoice(choice, root, alt) {
  const host = getLearnHost();
  if (choice.pad != null) {
    host.playDrum(choice.pad, 112);
    return;
  }
  const ti = host.melodicTrack();
  const tones = (choice.alts && choice.alts.length) ? choice.alts[(alt || 0) % choice.alts.length] : (choice.semis || [0, choice.semi || 0]);
  if (choice.together) {
    tones.forEach(st => host.playNote(ti, root + st, 680, 92));
  } else {
    tones.forEach((st, i) => setTimeout(() => host.playNote(ti, root + st, 320, 98), i * (tones.length > 3 ? 210 : 420)));
  }
}

function newEarQuestion(autoPlay) {
  const mode = ui.learn_ear_mode || 'guided';
  const L = window.S88Learn;
  let pool = EAR_INTERVALS;
  if (mode === 'triads') pool = EAR_TRIADS;
  else if (mode === 'guided' && L && L.EAR_STAGES) {
    const st = L.EAR_STAGES[clamp(learnRuntime.ear.stageIdx || 0, 0, L.EAR_STAGES.length - 1)];
    if (st) pool = st.choices;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  learnRuntime.ear.root = 55 + Math.floor(Math.random() * 12);
  learnRuntime.ear.alt = Math.floor(Math.random() * 4);
  learnRuntime.ear.target = pick;
  learnRuntime.ear.answered = false;
  learnRuntime.ear.guess = '';
  learnRuntime.ear.status = 'Listen carefully and choose your answer.';
  if (autoPlay) playEarQuestion();
  scheduleRender();
}

function playEarQuestion() {
  const target = learnRuntime.ear.target;
  if (!target) { newEarQuestion(true); return; }
  playEarChoice(target, learnRuntime.ear.root || 60, learnRuntime.ear.alt || 0);
}

function showEarStageChoices() {
  const L = window.S88Learn;
  if (!L || !L.EAR_STAGES) return;
  const st = L.EAR_STAGES[clamp(learnRuntime.ear.stageIdx || 0, 0, L.EAR_STAGES.length - 1)];
  if (!st) return;
  const root = 60;
  const evs = st.choices.map((ch, i) => ({
    at: i * 10,
    fn: () => {
      learnRuntime.ear.status = 'Listening: ' + ch.label + '…';
      scheduleRender();
      playEarChoice(ch, root, 0);
    },
  }));
  L.scheduleSequence('ear-show', evs, { stepMs: 140, totalSteps: st.choices.length * 10 });
}

function guessEarQuestion(val) {
  if (!learnRuntime.ear.target || learnRuntime.ear.answered) return;
  const mode = ui.learn_ear_mode || 'guided';
  learnRuntime.ear.answered = true;
  learnRuntime.ear.guess = val;
  learnRuntime.ear.total++;
  if (val === learnRuntime.ear.target.label) {
    learnRuntime.ear.score++;
    if (mode === 'guided') {
      const L = window.S88Learn;
      const stages = (L && L.EAR_STAGES) || [];
      const st = stages[clamp(learnRuntime.ear.stageIdx || 0, 0, Math.max(0, stages.length - 1))];
      learnRuntime.ear.streak = (learnRuntime.ear.streak || 0) + 1;
      if (st && learnRuntime.ear.streak >= st.need && learnRuntime.ear.stageIdx < stages.length - 1) {
        learnRuntime.ear.status = 'Stage passed! ' + st.recap + ' Advancing to next stage…';
        learnRuntime.ear.stageIdx++;
        learnRuntime.ear.streak = 0;
      } else {
        learnRuntime.ear.status = 'Correct! That was ' + val + '.';
      }
    } else {
      learnRuntime.ear.status = 'Correct! That was ' + val + '.';
    }
  } else {
    learnRuntime.ear.status = 'Not quite — that was ' + learnRuntime.ear.target.label + ' (you picked ' + val + ').';
    playEarChoice(learnRuntime.ear.target, learnRuntime.ear.root || 60, learnRuntime.ear.alt || 0);
  }
  scheduleRender();
}

// ============================================================================
// MOBILE SCROLL-SHRINKING STICKY TRACK HEADERS (with scroll-timeline fallback)
// ============================================================================
const _supportsScrollTimeline = typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
  && CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)');

function bindTimelineScrollShrink() {
  const wrap = document.querySelector('.arrange-wrap');
  if (!wrap || wrap._shrinkBound) return;
  wrap._shrinkBound = true;
  let rafId = 0;
  let lastVisW = -1;
  const sync = () => {
    rafId = 0;
    const isMob = window.innerWidth <= 768;
    if (!isMob) {
      if (wrap.classList.contains('is-x-scrolled')) {
        wrap.classList.remove('is-x-scrolled');
        wrap.style.removeProperty('--head-vis-w');
      }
      lastVisW = -1;
      return;
    }
    const sl = wrap.scrollLeft || 0;
    const t = Math.min(1, Math.max(0, sl / 112));
    const visW = Math.round(168 - (168 - 56) * t);
    if (visW === lastVisW) return;
    lastVisW = visW;
    wrap.style.setProperty('--head-vis-w', visW + 'px');
    wrap.classList.toggle('is-x-scrolled', sl > 40);
    if (!_supportsScrollTimeline) {
      wrap.querySelectorAll('.lane-head-card').forEach(el => { el.style.width = visW + 'px'; });
    }
  };
  wrap.addEventListener('scroll', () => {
    if (window.innerWidth > 768) return;
    if (!rafId) rafId = requestAnimationFrame(sync);
  }, { passive: true });
  sync();
}

// ============================================================================
// INTERACTIVE AUTOMATION CURVE DRAG / CLICK-ADD / DBLCLICK-DELETE
// ============================================================================
let _autoLaneBound = false;
const gqRuntime = { songSig: '', curves: null, baseline: null, summary: '' };
function ensureGenreQualState(s) {
  const GQ = window.S88GenreQual;
  if (!GQ || !s) return;
  const sig = String(s.name || '') + '|' + ((s.tracks || []).length);
  const bars = Math.max(1, totalSongBars(s));
  if (gqRuntime.songSig !== sig) {
    gqRuntime.songSig = sig;
    gqRuntime.baseline = null;
    gqRuntime.summary = '';
    gqRuntime.curves = GQ.makePresetCurves(ui.gq_arc || 'wave', bars);
  } else if (!gqRuntime.curves) {
    gqRuntime.curves = GQ.makePresetCurves(ui.gq_arc || 'wave', bars);
  } else {
    const anyCurve = gqRuntime.curves.energy;
    const oldEnd = anyCurve && anyCurve.length ? anyCurve[anyCurve.length - 1].bar : bars;
    if (Math.abs(oldEnd - bars) > 0.25) {
      gqRuntime.curves = GQ.rescaleCurves(gqRuntime.curves, bars);
    }
  }
}

function getGenreQualCtx(s) {
  const GQ = window.S88GenreQual;
  if (!GQ || !s) return { active: 'energy', live: false, arc: 'wave', summary: '', qualities: [], curves: {} };
  ensureGenreQualState(s);
  return {
    active: ui.gq_active || 'energy',
    live: !!ui.gq_live,
    arc: ui.gq_arc || 'wave',
    summary: gqRuntime.summary || '',
    qualities: GQ.QUALITIES,
    curves: gqRuntime.curves || {},
  };
}

function applyGenreQualTransform() {
  const GQ = window.S88GenreQual;
  const s = song();
  if (!GQ || !s) return;
  ensureGenreQualState(s);
  if (!gqRuntime.baseline) {
    gqRuntime.baseline = {
      key: s.key || 0,
      scale: s.scale || 'MAJOR',
      swing: s.swing != null ? s.swing : 50,
      sections: clone(s.sections || []),
      scenes: clone(s.scenes || []),
      tracks: clone(s.tracks || []),
    };
  }
  const res = GQ.transformSong(gqRuntime.baseline, gqRuntime.curves);
  gqRuntime.summary = res.summary || '';
  Doc.dispatch([
    O.set(['tracks'], res.tracks),
    O.set(['scenes'], res.scenes),
    O.set(['swing'], res.swing),
  ], { label: 'GENRE TRANSFORM' });
  scheduleRender();
}

// ---- the TEMPO row (docs/STELLATE88.md, "The tempo curve"): song.tempo's points over the bars, and the curve they make
const TEMPO_H = 54;
let _tempoBound = false, _tempoDrag = null;
const tempoPoints = s => clone(s.tempo || []).sort((a, b) => a.bar - b.bar);
function tempoRange(s) { // (the BPM at the row's foot and top)
  const all = (s.tempo || []).map(p => p.bpm).concat(s.bpm || 120), w = Math.abs(s.swell || 0) / 100, lo = Math.min(...all) / (1 + w), hi = Math.max(...all) / (1 - w);
  return [Math.max(20, lo - 20), Math.min(300, hi + 20)];
}
function getTempoCurveCtx(s) {
  if (!s) return null;
  const has = (s.tempo || []).length > 0 || !!s.swell;
  if (!(ui.tempo_row == null ? has : ui.tempo_row)) return null;
  const bars = totalSongBars(s), bw = activeBarW(), w = bars * bw, map = M.tempoMap(s), end = (s.sections || []).reduce((a, x) => a + (x.bars || 4) * (x.repeat || 1), 0) * 16;
  const [lo, hi] = _tempoDrag ? _tempoDrag.range : tempoRange(s);
  const r1 = v => Math.round(v * 10) / 10, y = b => r1(clamp((hi - b) / (hi - lo), 0, 1) * (TEMPO_H - 12) + 6);
  const pts = tempoPoints(s).map(p => {
    const x = r1(p.bar * bw), py = y(p.bpm), right = x > w - 70;
    return { x, y: py, tx: right ? x - 9 : x + 9, ty: py < 18 ? py + 11 : py - 4, anchor: right ? 'end' : 'start', label: Math.round(p.bpm) + (p.to && p.to !== 'LINE' ? ' ' + p.to : '') };
  });
  // (a step either side of each sixteenth, so a HOLD's jump is upright)
  const path = [], put = (step, b) => path.push(r1(step / 16 * bw) + ',' + y(b));
  if (!map) { put(0, s.bpm || 120); put(bars * 16, s.bpm || 120); }
  else {
    const fine = s.swell ? 1 : 2, last = map.bpm(end - 1e-6);
    for (let k = 0; k < end; k += fine) { put(k, map.bpm(k)); put(k + fine, map.bpm(k + fine - 1e-6)); }
    if (end < bars * 16) put(bars * 16, last);
  }
  return { w, h: TEMPO_H, bars: Array.from({ length: bars + 1 }, (_, b) => b * bw), pts, path: path.join(' '), swell: Math.round(s.swell || 0) };
}
function bindTempoPointer() {
  if (_tempoBound) return;
  _tempoBound = true;
  let serial = 0, cycle = 0;
  const near = (ev, sel) => ev.target && ev.target.closest ? ev.target.closest(sel) : null;
  const place = (svg, ev, range) => {
    const r = svg.getBoundingClientRect(), k = r.height / TEMPO_H || 1;
    const snap = ev.shiftKey ? 16 : 4; // (a beat; Shift: a sixteenth)
    return { bar: clamp(Math.round((ev.clientX - r.left) / k / activeBarW() * snap) / snap, 0, totalSongBars(song())),
      bpm: clamp(Math.round(range[1] - ((ev.clientY - r.top) / k - 6) / (TEMPO_H - 12) * (range[1] - range[0])), 20, 300) };
  };
  const put = (pts, label, merge, quiet) => {
    const ops = [O.set(['tempo'], pts)], edit = merge ? { label, merge } : { label };
    if (quiet) dispatchQuiet(ops, edit); else { Doc.dispatch(ops, edit); scheduleRender(); }
  };
  const draw = svg => { // (while it is dragged the row is redrawn in place)
    const c = getTempoCurveCtx(song());
    if (!c) return;
    svg.querySelector('polyline').setAttribute('points', c.path);
    c.pts.forEach((p, i) => {
      const dot = svg.querySelector(`[data-tempo-pt="${i}"]`), txt = svg.querySelector(`[data-tempo-txt="${i}"]`);
      if (dot) { dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); }
      if (txt) { txt.setAttribute('x', p.tx); txt.setAttribute('y', p.ty); txt.setAttribute('text-anchor', p.anchor); txt.textContent = p.label; }
    });
  };
  document.addEventListener('pointerdown', ev => {
    const svg = ev.button === 0 ? near(ev, 'svg[data-tempo-svg]') : null;
    if (!svg) return;
    ev.preventDefault();
    const s = song(), range = tempoRange(s), dot = near(ev, '[data-tempo-pt]');
    const pts = tempoPoints(s);
    if (dot) { _tempoDrag = { svg, i: Number(dot.getAttribute('data-tempo-pt')), pts, range, x: ev.clientX, y: ev.clientY, moved: false, merge: 'tempo:' + (++serial) }; return; }
    const p = Object.assign(place(svg, ev, range), { to: 'LINE' });
    if (!pts.length && p.bar > 0) pts.push({ bar: 0, bpm: s.bpm, to: 'LINE' }); // (the first: from the song's own tempo to it)
    pts.push(p);
    put(pts.sort((a, b) => a.bar - b.bar), 'ADD TEMPO POINT');
  });
  window.addEventListener('pointermove', ev => {
    const d = _tempoDrag;
    if (!d || !d.pts[d.i]) return;
    if (!d.moved && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 3) return;
    d.moved = true;
    const p = place(d.svg, ev, d.range), a = d.pts[d.i - 1], b = d.pts[d.i + 1];
    d.pts[d.i].bar = clamp(p.bar, a ? a.bar : 0, b ? b.bar : 9999);
    d.pts[d.i].bpm = p.bpm;
    put(clone(d.pts), 'MOVE TEMPO POINT', d.merge, true);
    draw(d.svg);
  });
  const done = () => {
    const d = _tempoDrag;
    if (!d) return;
    _tempoDrag = null;
    if (d.moved) { scheduleRender(); return; }
    clearTimeout(cycle); // (a click: the next shape, unless it is the first half of a double one)
    cycle = setTimeout(() => {
      const pts = tempoPoints(song()), p = pts[d.i], names = M.TEMPO_TO;
      if (!p) return;
      p.to = names[(names.indexOf(p.to || 'HOLD') + 1) % names.length];
      put(pts, 'TEMPO ' + p.to);
    }, 260);
  };
  window.addEventListener('pointerup', done);
  window.addEventListener('pointercancel', done);
  document.addEventListener('dblclick', ev => {
    const dot = near(ev, '[data-tempo-pt]');
    if (!dot) return;
    ev.preventDefault();
    clearTimeout(cycle);
    const pts = tempoPoints(song());
    pts.splice(Number(dot.getAttribute('data-tempo-pt')), 1);
    put(pts, 'REMOVE TEMPO POINT');
  });
}

function bindAutoLanePointer() {
  if (_autoLaneBound) return;
  _autoLaneBound = true;
  let drag = null;
  const ptCoords = (svg, ev) => {
    const r = svg.getBoundingClientRect();
    const bars = Math.max(1, Number(svg.getAttribute('data-auto-bars')) || 8);
    const bar = clamp(((ev.clientX - r.left) / Math.max(1, r.width)) * bars, 0, bars);
    const val = clamp(1 - (ev.clientY - r.top - 5) / Math.max(1, r.height - 10), 0, 1);
    return { bar: Math.round(bar * 4) / 4, val: Math.round(val * 100) / 100 };
  };
  const writePoints = (laneId, pts, quiet, label) => {
    const s = song();
    const lanes = Array.isArray(s.automation) ? clone(s.automation) : [];
    const idx = lanes.findIndex(l => l && l.id === laneId);
    if (idx < 0) return;
    lanes[idx].points = cleanAutoPoints(pts);
    const ops = [O.set(['automation'], lanes)];
    if (quiet) dispatchQuiet(ops, { label, merge: 'auto:' + laneId });
    else Doc.dispatch(ops, { label, merge: 'auto:' + laneId });
  };
  document.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    const ptEl = ev.target && ev.target.closest ? ev.target.closest('circle[data-auto-pt]') : null;
    if (ptEl) {
      const svg = ptEl.closest('svg[data-auto-svg]');
      if (!svg) return;
      ev.preventDefault();
      ev.stopPropagation();
      const laneId = svg.getAttribute('data-auto-svg');
      const pi = Number(ptEl.getAttribute('data-auto-pt')) || 0;
      const lane = (song().automation || []).find(l => l && l.id === laneId);
      if (!lane || !Array.isArray(lane.points)) return;
      drag = { svg, laneId, pi, pts: clone(lane.points) };
      return;
    }
    const svg = ev.target && ev.target.closest ? ev.target.closest('svg[data-auto-svg]') : null;
    if (!svg) return;
    const laneId = svg.getAttribute('data-auto-svg');
    const lane = (song().automation || []).find(l => l && l.id === laneId);
    if (!lane) return;
    const { bar, val } = ptCoords(svg, ev);
    const nextPts = (Array.isArray(lane.points) ? clone(lane.points) : []).concat([{ bar, val, curve: 'linear' }]);
    writePoints(laneId, nextPts, false, 'ADD AUTO POINT');
    scheduleRender();
  });
  window.addEventListener('pointermove', ev => {
    if (!drag) return;
    const { bar, val } = ptCoords(drag.svg, ev);
    if (drag.pts[drag.pi]) {
      drag.pts[drag.pi].bar = bar;
      drag.pts[drag.pi].val = val;
      writePoints(drag.laneId, drag.pts, true, 'MOVE AUTO POINT');
      // Update SVG circle + polyline live
      const bars = Math.max(1, Number(drag.svg.getAttribute('data-auto-bars')) || 8);
      const vb = (drag.svg.getAttribute('viewBox') || '0 0 800 58').split(' ').map(Number);
      const w = vb[2] || 800, h = vb[3] || 58;
      const sorted = drag.pts.slice().sort((a, b) => (a.bar || 0) - (b.bar || 0));
      const poly = drag.svg.querySelector('polyline');
      if (poly) poly.setAttribute('points', sorted.map(p => `${((p.bar / bars) * w).toFixed(1)},${((1 - p.val) * (h - 10) + 5).toFixed(1)}`).join(' '));
      const c = drag.svg.querySelector(`circle[data-auto-pt="${drag.pi}"]`);
      if (c) {
        c.setAttribute('cx', ((bar / bars) * w).toFixed(1));
        c.setAttribute('cy', ((1 - val) * (h - 10) + 5).toFixed(1));
      }
    }
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    writePoints(drag.laneId, drag.pts, false, 'MOVE AUTO POINT');
    drag = null;
    scheduleRender();
  });
  document.addEventListener('dblclick', ev => {
    const ptEl = ev.target && ev.target.closest ? ev.target.closest('circle[data-auto-pt]') : null;
    if (!ptEl) return;
    const svg = ptEl.closest('svg[data-auto-svg]');
    if (!svg) return;
    ev.preventDefault();
    ev.stopPropagation();
    const laneId = svg.getAttribute('data-auto-svg');
    const pi = Number(ptEl.getAttribute('data-auto-pt')) || 0;
    const lane = (song().automation || []).find(l => l && l.id === laneId);
    if (!lane || !Array.isArray(lane.points) || lane.points.length <= 2) return;
    const nextPts = clone(lane.points);
    nextPts.splice(pi, 1);
    writePoints(laneId, nextPts, false, 'DELETE AUTO POINT');
    scheduleRender();
  });
}

// Preload presets & kits so Instrument Deep Menus are instant on first click
setTimeout(() => { loadPresetsFor(false); loadPresetsFor(true); }, 300);

// Delegated double-click handler for SPL SYSTEM browser rows (run as app/music or jump to `use` lib)
document.addEventListener('dblclick', ev => {
  const row = ev.target && ev.target.closest ? ev.target.closest('.wb-st-row') : null;
  if (!row) return;
  const useLib = row.getAttribute('data-wb-use');
  if (useLib) {
    ev.preventDefault();
    const cat = WB_UI_LIBS.includes(useLib) ? 'ui' : (WB_MUSIC_LIBS.includes(useLib) ? 'music' : 'spllib');
    dispatchAction({ do: 'wb_set_cat', cat }, null, null);
    dispatchAction({ do: 'wb_select_item', id: useLib, path: 'spl/libraries/' + useLib + '.spl', name: useLib + '.spl', kind: cat }, null, null);
    return;
  }
  const runId = row.getAttribute('data-wb-run-id');
  if (runId) {
    ev.preventDefault();
    dispatchAction({
      do: 'wb_run_item',
      id: runId,
      cat: row.getAttribute('data-wb-run-cat') || ui.wb_cat,
      path: row.getAttribute('data-wb-run-path') || '',
      name: row.getAttribute('data-wb-run-name') || runId,
    }, null, null);
  }
});

window.S88Abc.onStyle = css => {
  const st = document.createElement('style');
  st.id = 's88-abc2svg-shared-css';
  st.textContent = css;
  document.head.appendChild(st);
};
window.S88SplHome = { render: scheduleRender, ui, openGuide, openTransforms, toast: showToast };
boot();
})();
