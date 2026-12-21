// The Studio's state: `ui`, which SPL draws the page from, and `live`, what more than one module
// changes and no page is drawn from.

function storedLook() {
  try { return localStorage.getItem('s88.look') === 'pixel' ? 'pixel' : 'studio'; }
  catch (e) { return 'studio'; }
}

export function applyLookClass(look) {
  if (document.body) {
    const isPixel = look === 'pixel';
    document.body.classList.toggle('pixel', isPixel);
    document.body.classList.toggle('studio', !isPixel);
  }
}

// ---- Pure UI State (passed into SPL render_home)
export const ui = {
  ready: false,
  look: storedLook(),
  tab: 'arrange',      // global view: 'arrange' | 'sound' | 'mix' | 'ops'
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

  scene_drag: null,    // { mode: 'move' | 'resize', sec }
  home_drag: null,     // { x, y, hover_pc, hover_z }
  guide: null,         // { loading, building, genre, search, seed, step, max_step, roll, sel, suspended }
  pro: null,           // { loading, genre, search, seed, step, max_step, prog_pick, note_dur, scale_only, arc_id, sel_sec, suspended }
  tf: null,            // { sec, track, tab, flash, spl_lib, spl_out, spl_err }

  cpu_open: false,     // Dual Real Host CPU + Stellate 88 Silicon Monitor modal
  patchbay_open: false, // Interactive Motherboard / Silicon Patchbay modal
  floppy_open: false,   // Optical Reed-Solomon 3.5" Floppy Export/Import modal
  floppy_density: 'AUTO',
  floppy_meta: null,
  floppy_err: '',
  viz_open: false,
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
  wb_open: false,
  wb_tab: 'repl',
  wb_cat: 'ui',
  wb_sel_id: '',
  wb_sel_name: '',
  wb_query: '',
  wb_repl_inp: '',
  wb_paint_tool: 'draw',
  wb_paint_col: '#38d9ff',
  wb_dve_rx: 0,
  wb_dve_ry: 0,
  wb_dve_rz: 0,
  wb_solar_on: false,
};

export const wbRuntime = {
  replLog: [{ k: 'out', txt: 'Stellate 88 SPL Console — type help, ls, stats, play, bpm 128, add 60, or any SPL expression.' }],
  replHist: [],
  replHistIdx: -1,
  replSession: null,
  code: '',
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

export const statusClock = { steps: 0, atMs: 0, bpm: 120, valid: false };

export function getTrackSoundState(ti) {
  const k = String(ti);
  if (!ui.track_sound[k]) {
    ui.track_sound[k] = { pad: 0, op: 0, env: 0, cat: 'ALL', gm_fam: 'ALL', n9_slot: 'A' };
  }
  return ui.track_sound[k];
}

export function effectiveRowView(ti) {
  const k = String(ti);
  const ov = ui.row_views && ui.row_views[k];
  if (ov === 'arrange' || ov === 'lanes' || ov === 'ops' || ov === 'sound' || ov === 'mix') return ov;
  return (ui.tab === 'lanes' || ui.tab === 'ops' || ui.tab === 'sound' || ui.tab === 'mix') ? ui.tab : 'arrange';
}

// Host-side caches (kept out of SPL snapshots until needed)
export const presetCache = { patches: null, kits: null, loadingPatches: false, loadingKits: false };
export const bandState = { ready: false, loading: false, error: null };
export const chordLoop = { on: false, progIdx: -1, chordIdx: -1, timer: null, activeNotes: null };

export const voxLyricDrafts = {};

export const live = {
  cofClickTimer: null,
  loopArmedForWrap: false,
  prevLoopBar: -1,
  energyDraft: null,
  editingGenreId: null,
  guideRuntime: null, // { originalSong, workingSong, cands: [{...song, preview}] }
  proRuntime: null, // { originalSong, genreSong, roleTracks, progOptions, motifs, sections, secPreview, buildGen }
  lastLaneTap: { op: '', time: 0 },
};
