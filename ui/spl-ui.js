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
  try { return localStorage.getItem('s88.look') === 'smooth' ? 'smooth' : 'pixel'; }
  catch (e) { return 'pixel'; }
}

function applyLookClass(look) {
  if (document.body) {
    document.body.classList.toggle('pixel', look !== 'smooth');
  }
}

// ---- Pure UI State (passed into SPL render_home)
const ui = {
  ready: false,
  look: storedLook(),
  tab: 'arrange',      // global view: 'arrange' | 'sound' | 'mix' | 'ops'
  row_views: {},       // per-track overrides: { "0": "sound", "1": "mix", "2": "ops", ... }
  track_sound: {},     // per-track sound UI state: { "0": { pad, op, env, cat, gm_fam } }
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
};

const AUTO_PARAMS = [
  { id: 'cutoff', label: 'Cutoff', lo: 0, hi: 127, paramKey: 'cutoff' },
  { id: 'res', label: 'Resonance', lo: 0, hi: 127, paramKey: 'res' },
  { id: 'level', label: 'Level', lo: 0, hi: 100, paramKey: 'level' },
  { id: 'pan', label: 'Pan', lo: -100, hi: 100, paramKey: 'pan' },
  { id: 'width', label: 'Width', lo: 0, hi: 100, paramKey: 'width' },
  { id: 'drive', label: 'Drive', lo: 0, hi: 100, paramKey: 'drive' },
  { id: 'grit', label: 'Grit', lo: 0, hi: 100, paramKey: 'grit' },
  { id: 'sendA', label: 'Send A', lo: 0, hi: 100, paramKey: 'send0' },
  { id: 'sendB', label: 'Send B', lo: 0, hi: 100, paramKey: 'send1' },
  { id: 'sendC', label: 'Send C', lo: 0, hi: 100, paramKey: 'send2' },
];

let lastSceneClick = { sec: -1, time: 0 };
let cofClickTimer = null;
let loopArmedForWrap = false;
let prevLoopBar = -1;
let statusClock = { steps: 0, atMs: 0, bpm: 120, valid: false };
const lastAutoApplied = {};

function getTrackSoundState(ti) {
  const k = String(ti);
  if (!ui.track_sound[k]) {
    ui.track_sound[k] = { pad: 0, op: 0, env: 0, cat: 'ALL', gm_fam: 'ALL' };
  }
  return ui.track_sound[k];
}

function effectiveRowView(ti) {
  const k = String(ti);
  const ov = ui.row_views && ui.row_views[k];
  if (ov === 'arrange' || ov === 'lanes' || ov === 'ops' || ov === 'sound' || ov === 'mix') return ov;
  return (ui.tab === 'lanes' || ui.tab === 'ops' || ui.tab === 'sound' || ui.tab === 'mix') ? ui.tab : 'arrange';
}

function getTrackOpsState(s, ti) {
  const k = String(ti);
  const secs = (s && s.sections) || [];
  const tr = s && s.tracks && s.tracks[ti];
  const isDrums = !!(tr && tr.mode === 3);
  const defaultLanes = isDrums ? ['dense', 'shift'] : ['trans', 'dense'];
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
    ui.track_ops[k] = { sec: pick, active_lanes: defaultLanes.slice() };
  }
  const st = ui.track_ops[k];
  if (!Array.isArray(st.active_lanes) || !st.active_lanes.length) {
    st.active_lanes = defaultLanes.slice();
  }
  if (secs.length) st.sec = clamp(st.sec || 0, 0, secs.length - 1);
  else st.sec = 0;
  return st;
}

function flatDeckOps(isDrums) {
  const deck = SPL.meta.deck || {};
  const cats = isDrums ? ['time', 'order', 'shape'] : ['time', 'pitch', 'order', 'shape'];
  const out = [];
  for (const cat of cats) {
    const arr = deck[cat] || [];
    for (const item of arr) {
      if (item && item.op) {
        out.push({ label: cat.toUpperCase() + ': ' + (item.l || item.op), op: item.op, val: item.v });
      }
    }
  }
  return out;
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
    localStorage.setItem(LS_UI_KEY, JSON.stringify({
      tab: ui.tab,
      row_views: ui.row_views,
      track_sound: ui.track_sound,
      active_track: ui.active_track,
      kbd_oct: ui.kbd_oct,
      kbd_open: ui.kbd_open,
      expanded_lanes: ui.expanded_lanes,
      selected_sec: ui.selected_sec,
      sound_tab: ui.sound_tab,
      mix_tab: ui.mix_tab,
    }));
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
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) M.transport.mode = 'SONG';
    if (M.locate) M.locate({ bar: Math.max(0, Math.floor(bar || 0)) });
  } catch (e) {}
}

function startLoopRange(spec) {
  const s = song();
  if (!s) return;
  const startBar = Math.max(0, Math.floor(Number(spec.start_bar) || 0));
  const endBar = Math.max(startBar + 1, Math.ceil(Number(spec.end_bar) || (startBar + 1)));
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
  ui.loop = null;
  loopArmedForWrap = false;
  prevLoopBar = -1;
  scheduleRender();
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
    if (last === want || p.id === want) return i;
  }
  return -1;
}

function applyAutomationAtBar(s, bar) {
  if (!s || !Array.isArray(s.automation) || !s.automation.length || !M.ramp) return;
  for (const lane of s.automation) {
    if (!lane || lane.on === 0 || lane.on === false || !lane.target) continue;
    const norm = evalAutoLane(lane, bar);
    if (norm == null) continue;
    const ti = lane.target.track | 0;
    const pid = lane.target.param || 'cutoff';
    const pDef = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 };
    const lo = lane.target.lo != null ? lane.target.lo : pDef.lo;
    const hi = lane.target.hi != null ? lane.target.hi : pDef.hi;
    const scaled = Math.round(lo + norm * (hi - lo));
    const key = lane.id + ':' + ti + ':' + pid;
    if (lastAutoApplied[key] === scaled) continue;
    lastAutoApplied[key] = scaled;
    const eIdx = findEngineParamIdx(ti, pid);
    if (eIdx >= 0) M.ramp(eIdx, scaled, 'SMOOTH');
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
    if (M.noteOn) M.noteOn(track, midi, 104);
    setTimeout(() => { try { if (M.noteOff) M.noteOff(track, midi); } catch (e) {} }, ms);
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
function loadPresetsFor(isDrums) {
  const key = isDrums ? 'kits' : 'patches';
  const loadKey = isDrums ? 'loadingKits' : 'loadingPatches';
  if (presetCache[key] || presetCache[loadKey]) return;
  presetCache[loadKey] = true;
  fetch(isDrums ? 'presets/kits.json' : 'presets/patches.json')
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
  ui.editor = { sec: secIdx, track: trackIdx, pat: patIdx, draft_len: 16 };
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
  const baseSeed = ((ui.guide.seed + ui.guide.roll * 137) % 9000) + 1;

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
      try { built = B.build(null, { genre: item.genre, seed: item.seed }); } catch (e) { continue; }
      const keyName = (H.rootNames ? H.rootNames(built) : H.ROOTS)[built.key || 0] || 'C';
      const fSec = await SPL.featuredSectionIndex(built.sections, built.scenes);
      const startBar = await SPL.sectionStartBar(built.sections, fSec);
      const pr = built.progs && built.progs[0];
      const chText = pr && pr.chords ? pr.chords.slice(0, 4).map(c => H.name(c, built)).join(' · ') : '';
      const preview = await buildSongPreviewData(built, fSec, null, true);
      cands.push({
        label: `${keyName} ${built.scale || 'MAJOR'} · ${built.bpm} BPM`,
        sub: chText || `${built.sections.length} scenes · ${built.tracks.length} tracks`,
        badge: item.badge, song: built, secIdx: fSec, startBar, preview,
      });
    } else if (item.kind === 'native' && base) {
      const startBar = await SPL.sectionStartBar(base.sections, baseFSec);
      const preview = await buildSongPreviewData(base, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: clone(base), secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'member' && base && baseTrackIdx >= 0) {
      try {
        const memSong = B.addMember(clone(base), { role: item.role, genre: item.genre, track: baseTrackIdx, seed: item.seed });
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

async function openGuide(initialGenre) {
  ui.cell_pop = null; ui.editor = null; ui.sound_editor = null; ui.chord_pop = null; ui.tf = null; ui.home_spl = null;
  stopChordLoop(false);
  guideRuntime = { originalSong: clone(song()), workingSong: null, cands: [] };
  ui.guide = {
    loading: !bandState.ready,
    building: false,
    genre: initialGenre || (song() && song().band && song().band.genre) || 'SYNTHWAVE',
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

async function initProGenre(genreName, preserveMotifs = false) {
  if (!ui.pro || !proRuntime || !bandState.ready) return;
  const B = M.band;
  const built = B.build(null, { genre: genreName, seed: ui.pro.seed });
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
    genre: initialGenre || (song() && song().band && song().band.genre) || 'SYNTHWAVE',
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
      lanes: {}, cycle: {}, locked: [], fitOn: true, ops: [],
    };
    tfMemory.set(key, st);
  }
  (SPL.meta.lanes || []).forEach(l => {
    const cur = st.lanes[l.op] || [];
    st.lanes[l.op] = Array.from({ length: nBars }, (_, i) => (cur[i] != null ? cur[i] : l.ident));
  });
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
        p: Array.isArray(f.p) ? f.p.slice(0, 4) : [50, 50, 50, 50],
      };
    }),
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
          p: ins && Array.isArray(ins.p) ? ins.p.slice(0, 4) : [50, 50, 50, 50],
        })),
        follow: tr.follow || 'DEGREE',
        patch_name: (tr.patch && tr.patch.name) || '',
        kit_len: (tr.kit && tr.kit.length) || 8,
        patterns: (tr.patterns || []).map(p => ({
          name: (p && p.name) || '',
          len: (p && p.len) || 16,
          notes: (p && p.notes) ? p.notes.map(n => ({
            s: n.s, n: n.n, l: n.l || 1,
            v: n.v != null ? n.v : 100,
            p: n.p != null ? n.p : 100,
            o: n.o != null ? n.o : 0,
            r: n.r != null ? n.r : 1,
            rv: n.rv != null ? n.rv : 64,
            a: n.a ? 1 : 0,
            g: n.g ? 1 : 0,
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
    drum_pad_names: [],
    sound_patch: null,
    voice_ui: null,
    voice_types: M.VOICE_TYPES || ['BASS', 'TENOR', 'ALTO', 'SOPRANO', 'ROBOT', 'WHISPER'],
    universal_ml: null,
    gm_families: SPL.meta.gmFamilies || [],
    gm_programs: (SPL.meta.gmNames || []).map((nm, p) => ({
      p,
      fam: Math.floor(p / 8),
      label: String(p + 1).padStart(3, '0') + ' · ' + nm,
    })),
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
    remix_modes: (M.REMIX_MODES && M.REMIX_MODES.length) ? M.REMIX_MODES : ['STUTTER', 'ROLL', 'TAPE STOP', 'WASH', 'FILTER SWEEP', 'HALF TIME', 'REVERSE'],
    remix_lengths: (M.REMIX_LENGTHS && M.REMIX_LENGTHS.length) ? M.REMIX_LENGTHS : ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS'],
    auto_params: AUTO_PARAMS.map(p => ({ id: p.id, label: p.label })),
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
    insert_param_defs: Object.fromEntries(
      (M.INSERT_TYPES || []).filter(x => x && x.name).map(x => [
        x.name,
        (x.params || []).slice(0, 4).map(p => ({ label: p.label || p.id || 'P', min: p.min != null ? p.min : 0, max: p.max != null ? p.max : 100 }))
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
  };

  if (ui.editor && s.tracks[ui.editor.track]) {
    const tr = s.tracks[ui.editor.track];
    ctx.next_pat_name = E.nextPatternName(tr);
    if (tr.mode === 3 && Array.isArray(tr.kit)) {
      ctx.drum_pad_names = tr.kit.slice(0, 8).map((k, i) => (k && k.name) || ('PAD ' + (i + 1)));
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
    let voiceUi = null;
    if (!isDrums && patch && Array.isArray(patch.ops)) {
      const vIdx = patch.ops.findIndex(o => o && o.type === 'VOICE');
      if (vIdx >= 0) {
        const vo = patch.ops[vIdx];
        const pat = (tr.patterns && tr.patterns[tr.cur || 0]) || (tr.patterns && tr.patterns[0]) || null;
        const notes = (pat && pat.notes) || [];
        if (voxLyricDrafts[ti] == null) {
          const fromNotes = notes.filter(n => n && n.w).map(n => n.w).join(' ');
          voxLyricDrafts[ti] = tr.lyric || fromNotes || '';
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
          note_count: notes.length,
        };
      }
    }
    let umlUi = null;
    if (!isDrums && patch && Array.isArray(patch.ops) && patch.ops[0]) {
      const op0 = patch.ops[0];
      const hasDdsp = op0.type === 'BUILT' && op0.inst && Array.isArray(op0.inst.parts)
        && op0.inst.parts.some(pt => pt && pt.kind === 'ddsp');
      if (hasDdsp) {
        const prog = clamp(Math.round(op0.pos != null ? op0.pos : 0), 0, 127);
        umlUi = {
          prog,
          prog_name: String(prog + 1).padStart(3, '0') + ' ' + (gmNames[prog] || ('GM ' + (prog + 1))),
          bright: Math.round(op0.posY != null ? op0.posY : 64),
          breath_in: Math.round(op0.posZ != null ? op0.posZ : 64),
          warmth: Math.round(op0.damp != null ? op0.damp : 50),
          vib: Math.round(op0.snap != null ? op0.snap : 50),
          filt: Math.round(op0.cons != null ? op0.cons : 50),
          space: Math.round(op0.breath != null ? op0.breath : 50),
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
    ctx.track_sound_data.push({
      pad: padIdx,
      op: clamp(tSt.op || 0, 0, 3),
      env: clamp(tSt.env || 0, 0, 4),
      cat: tSt.cat || 'ALL',
      gm_fam: tSt.gm_fam || 'ALL',
      patch,
      drum_pads: drumPads,
      voice_ui: voiceUi,
      universal_ml: umlUi,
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
        cycle: tfSt.cycle,
        locked: tfSt.locked,
        fit_on: tfSt.fitOn,
        ops: tfSt.ops,
      };
    });
    ctx.track_ops_data.push({
      sec: opsSt.sec,
      active_lanes: opsSt.active_lanes.slice(),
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

  if (ui.guide && bandState.ready && M.band) {
    const allG = M.band.genres();
    ctx.genre_count = allG.length;
    const q = String(ui.guide.search || '').trim().toUpperCase();
    const filtered = q
      ? allG.filter(g => [g.name, g.family, g.place, g.mode, g.tag].some(v => v && String(v).toUpperCase().includes(q)))
      : allG;
    const shown = filtered.slice(0, 200);
    if (!shown.some(g => g.name === ui.guide.genre)) {
      const cur = allG.find(g => g.name === ui.guide.genre);
      if (cur) shown.unshift(cur);
    }
    ctx.genre_options = shown.map(g => ({ name: g.name, label: `${g.name} (${g.family || 'STYLE'} · ${g.bpm || '?'} BPM)` }));
    ctx.guide_cands = (guideRuntime ? guideRuntime.cands : []).map(c => ({
      label: c.label, sub: c.sub || '', badge: c.badge || '', preview: c.preview,
    }));
  }

  if (ui.pro && proRuntime) {
    if (bandState.ready && M.band) {
      const allG = M.band.genres();
      ctx.genre_count = allG.length;
      const q = String(ui.pro.search || '').trim().toUpperCase();
      const filtered = q
        ? allG.filter(g => [g.name, g.family, g.place, g.mode, g.tag].some(v => v && String(v).toUpperCase().includes(q)))
        : allG;
      const shown = filtered.slice(0, 200);
      if (!shown.some(g => g.name === ui.pro.genre)) {
        const cur = allG.find(g => g.name === ui.pro.genre);
        if (cur) shown.unshift(cur);
      }
      ctx.genre_options = shown.map(g => ({ name: g.name, label: `${g.name} (${g.family || 'STYLE'} · ${g.bpm || '?'} BPM)` }));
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
        if (evName === 'wheel') ev.preventDefault();
        if (act.do && act.do !== 'noop') dispatchAction(act, ev, el);
      }, opts);
    }
  }
  if (node.drag) attachDrag(el, node.drag);
  return el;
}

// ======================================================================= GENERIC POINTER DRAG BINDINGS
function clientToSvg(svg, clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  return [
    ((clientX - rect.left) / Math.max(1, rect.width)) * 360,
    ((clientY - rect.top) / Math.max(1, rect.height)) * 360,
  ];
}

function formatInfoSliderVal(v, fmt, unit) {
  if (fmt === 'pan') {
    const r = Math.round(v);
    return r === 0 ? 'C' : (r < 0 ? 'L' + Math.abs(r) : 'R' + r);
  }
  if (fmt === 'eq_db') {
    const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
    return (db > 0 ? '+' : '') + db + 'dB';
  }
  const clean = Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
  return clean + (unit || '');
}

function quantizeInfoSlider(raw, lo, hi, step) {
  const st = step > 0 ? step : 1;
  const snapped = Math.round((raw - lo) / st) * st + lo;
  const fixed = st < 1 ? Math.round(snapped * 100) / 100 : Math.round(snapped);
  return clamp(fixed, lo, hi);
}

function attachDrag(el, spec) {
  if (spec.kind === 'infoslider') {
    let curVal = Number(spec.val);
    if (!Number.isFinite(curVal)) curVal = Number(spec.lo) || 0;
    const lo = Number(spec.lo);
    const hi = Number(spec.hi);
    const step = Number(spec.step) > 0 ? Number(spec.step) : 1;
    const span = Math.max(0.0001, hi - lo);
    const nameText = String(spec.lbl || el.getAttribute('data-name') || el.getAttribute('aria-label') || '');
    let restoreTimer = null;

    const paintIsl = (v, showNumber) => {
      curVal = v;
      const fmtStr = formatInfoSliderVal(v, spec.fmt, spec.unit);
      const pctStr = clamp(((v - lo) / span) * 100, 0, 100).toFixed(1) + '%';
      el.setAttribute('aria-valuenow', String(v));
      el.setAttribute('title', nameText + ': ' + fmtStr + ' — drag to adjust (Shift: fine, dbl-click: reset)');
      const txtNode = el.querySelector('.isl-txt');
      if (txtNode) txtNode.textContent = showNumber ? fmtStr : nameText;
      const fillNode = el.querySelector('.isl-fill');
      if (fillNode) fillNode.style.width = pctStr;
      const barFill = el.querySelector('.isl-bar-fill');
      if (barFill) barFill.style.width = pctStr;
    };

    const flashThenRestore = (v, ev) => {
      if (restoreTimer) clearTimeout(restoreTimer);
      el.classList.add('dragging');
      paintIsl(v, true);
      emitVal(v, false, ev);
      restoreTimer = setTimeout(() => {
        restoreTimer = null;
        el.classList.remove('dragging');
        paintIsl(curVal, false);
        scheduleRender();
      }, 420);
    };

    const emitVal = (v, quiet, ev) => {
      if (!spec.act || !spec.act.do) return;
      const fakeEl = {
        value: String(v),
        nextElementSibling: null,
        closest: sel => (el && el.closest ? el.closest(sel) : null),
      };
      dispatchAction(Object.assign({}, spec.act, { quiet: !!quiet }), ev, fakeEl);
    };

    el.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (restoreTimer) { clearTimeout(restoreTimer); restoreTimer = null; }
      el.focus();
      const startX = e.clientX;
      const startY = e.clientY;
      const startVal = curVal;
      let changed = false;
      el.classList.add('dragging');
      document.body.classList.add('isl-dragging');
      paintIsl(curVal, true);

      const onMove = mv => {
        const deltaPx = (startY - mv.clientY) + (mv.clientX - startX);
        const sweepPx = mv.shiftKey ? 420 : 140;
        const nextV = quantizeInfoSlider(startVal + (deltaPx / sweepPx) * span, lo, hi, step);
        if (nextV !== curVal) {
          changed = true;
          paintIsl(nextV, true);
          emitVal(nextV, true, mv);
        }
      };
      const onUp = upEv => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        el.classList.remove('dragging');
        document.body.classList.remove('isl-dragging');
        paintIsl(curVal, false);
        if (changed) {
          emitVal(curVal, false, upEv);
          scheduleRender();
        }
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });

    el.addEventListener('dblclick', e => {
      e.preventDefault();
      e.stopPropagation();
      if (spec.def == null) return;
      const nextV = quantizeInfoSlider(Number(spec.def), lo, hi, step);
      flashThenRestore(nextV, e);
    });

    el.addEventListener('keydown', e => {
      let dir = 0;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') dir = 1;
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') dir = -1;
      else if (e.key === 'Home') { e.preventDefault(); flashThenRestore(lo, e); return; }
      else if (e.key === 'End') { e.preventDefault(); flashThenRestore(hi, e); return; }
      if (!dir) return;
      e.preventDefault();
      e.stopPropagation();
      const mult = e.shiftKey ? 10 : 1;
      const nextV = quantizeInfoSlider(curVal + dir * step * mult, lo, hi, step);
      if (nextV !== curVal) flashThenRestore(nextV, e);
    });
    return;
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

    if (spec.kind === 'note_resize') {
      e.preventDefault();
      e.stopPropagation();
      const x0 = e.clientX;
      const onMove = mv => resizeNote(spec.track, spec.pat, spec.note_idx, spec.len0 + Math.round((mv.clientX - x0) / STEP_W));
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (spec.kind === 'inline_ops_lane') {
      e.preventDefault();
      e.stopPropagation();
      const s = song();
      if (!s || !s.sections[spec.sec] || !s.tracks[spec.track]) return;
      const st = getOrCreateTfState(s, spec.sec, spec.track);
      const lane = (SPL.meta.lanes || []).find(l => l.op === spec.op);
      if (!lane) return;
      const now = Date.now();
      const tapKey = spec.track + ':' + spec.sec + ':' + lane.op;
      if (lastLaneTap.op === tapKey && now - lastLaneTap.time < 320) {
        lastLaneTap = { op: '', time: 0 };
        st.lanes[lane.op] = Array(st.nBars).fill(lane.ident);
        commitTransforms(spec.sec, spec.track, st, null, 'CLEAR ' + lane.name.toUpperCase()).then(() => {
          if (M.flush) M.flush();
          scheduleRender();
        });
        return;
      }
      lastLaneTap = { op: tapKey, time: now };
      const dragId = 'iops:' + spec.track + ':' + spec.sec + ':' + lane.op + ':' + now;
      const locked = new Set(st.locked || []);
      const cyc = st.cycle[lane.op] || 0;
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
          notes: (patNow.notes || []).map(n => ({ s: n.s, n: n.n, l: n.l || 1 })),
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
        if (tickId !== dragTick) return;
        await commitTransforms(spec.sec, spec.track, st, dragId, 'DRAW ' + lane.name.toUpperCase());
        if (M.flush) M.flush();
        if (tickId !== dragTick) return;
        const rendered = await SPL.renderLaneSvg(lane, st.nBars, cyc, st.locked, st.lanes[lane.op]);
        if (tickId !== dragTick) return;
        el.innerHTML = '';
        el.appendChild(mountNode(rendered.svg, true));
        const rowEl = el.closest('.row-op-lane');
        const valEl = rowEl && rowEl.querySelector('.op-lane-sum');
        if (valEl) valEl.textContent = rendered.summary;
        await updateClipPreviewLive();
      };

      paintAt(e);
      const onMove = mv => { paintAt(mv); };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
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
async function dispatchAction(act, ev, el) {
  const s = song();
  switch (act.do) {
    case 'rerender': scheduleRender(); return;
    case 'toggle_look': {
      ui.look = ui.look === 'smooth' ? 'pixel' : 'smooth';
      try { localStorage.setItem('s88.look', ui.look); } catch (e) {}
      applyLookClass(ui.look);
      scheduleRender();
      return;
    }
    case 'set_tab': {
      const nextTab = (act.tab === 'lanes' || act.tab === 'ops' || act.tab === 'sound' || act.tab === 'mix') ? act.tab : 'arrange';
      ui.tab = nextTab;
      ui.row_views = {};
      ui.cell_pop = null;
      if (nextTab === 'sound' && s.tracks.length) {
        loadPresetsFor(false);
        loadPresetsFor(true);
      }
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'set_row_view': {
      const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
      const nextView = (act.view === 'lanes' || act.view === 'ops' || act.view === 'sound' || act.view === 'mix') ? act.view : 'arrange';
      ui.active_track = ti;
      if (nextView === ui.tab) delete ui.row_views[String(ti)];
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
      const next = allL.find(l => !opsSt.active_lanes.includes(l.op)) || allL[0];
      if (next && !opsSt.active_lanes.includes(next.op)) {
        opsSt.active_lanes.push(next.op);
        scheduleRender();
      }
      return;
    }
    case 'iops_add_lane_sel': {
      const val = String(el.value || '');
      if (!val) return;
      const opsSt = getTrackOpsState(s, act.track);
      if (!opsSt.active_lanes.includes(val)) {
        opsSt.active_lanes.push(val);
        scheduleRender();
      }
      return;
    }
    case 'iops_change_lane': {
      const val = String(el.value || '');
      if (!val) return;
      const opsSt = getTrackOpsState(s, act.track);
      if (act.idx >= 0 && act.idx < opsSt.active_lanes.length) {
        opsSt.active_lanes[act.idx] = val;
        scheduleRender();
      }
      return;
    }
    case 'iops_remove_lane': {
      const opsSt = getTrackOpsState(s, act.track);
      if (act.idx >= 0 && act.idx < opsSt.active_lanes.length) {
        opsSt.active_lanes.splice(act.idx, 1);
        if (!opsSt.active_lanes.length) {
          if (ui.tab !== 'arrange') ui.row_views[String(act.track)] = 'arrange';
          else delete ui.row_views[String(act.track)];
        }
        scheduleRender();
      }
      return;
    }
    case 'iops_apply_op_sel': {
      if (el.value === '') return;
      const tr = s.tracks[act.track];
      const list = flatDeckOps(!!(tr && tr.mode === 3));
      const chosen = list[Number(el.value)];
      if (!chosen || !s.sections[act.sec] || !tr) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      st.ops = (st.ops || []).concat([{ op: chosen.op, val: chosen.val }]);
      await commitTransforms(act.sec, act.track, st, null, 'ADD OP ' + String(chosen.op || '').toUpperCase());
      if (M.flush) M.flush();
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
      st.ops = (st.ops || []).concat([{ op: act.op, val: act.val }]);
      await commitTransforms(act.sec, act.track, st, null, 'ADD OP ' + String(act.op || '').toUpperCase());
      if (M.flush) M.flush();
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
        scheduleRender();
      }
      return;
    }
    case 'iops_cycle': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      const cur = st.cycle[act.op] || 0;
      const nextCyc = cur === 0 ? 1 : (cur === 1 ? 2 : (cur === 2 ? 4 : 0));
      st.cycle[act.op] = nextCyc;
      if (nextCyc > 0 && Array.isArray(st.lanes[act.op])) {
        const arr = st.lanes[act.op];
        for (let j = nextCyc; j < st.nBars; ++j) arr[j] = arr[j % nextCyc];
      }
      await commitTransforms(act.sec, act.track, st, null, 'CYCLE LANE');
      if (M.flush) M.flush();
      scheduleRender();
      return;
    }
    case 'iops_toggle_fit': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      st.fitOn = !st.fitOn;
      await commitTransforms(act.sec, act.track, st, null, 'FIT SCALE');
      if (M.flush) M.flush();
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
        (SPL.meta.lanes || []).forEach(l => {
          const src = pick.lanes && pick.lanes[l.op];
          st.lanes[l.op] = Array.from({ length: st.nBars }, (_, i) => (src && src.length ? src[i % src.length] : l.ident));
        });
        st.ops = Array.isArray(pick.ops) ? clone(pick.ops) : [];
        await commitTransforms(act.sec, act.track, st, null, 'SURPRISE OPS');
        if (M.flush) M.flush();
        scheduleRender();
      }
      return;
    }
    case 'iops_clear': {
      if (!s.sections[act.sec] || !s.tracks[act.track]) return;
      const st = getOrCreateTfState(s, act.sec, act.track);
      (SPL.meta.lanes || []).forEach(l => { st.lanes[l.op] = Array(st.nBars).fill(l.ident); });
      st.ops = [];
      st.cycle = {};
      await commitTransforms(act.sec, act.track, st, null, 'CLEAR OPS');
      if (M.flush) M.flush();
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
    case 'set_master_vol': {
      const v = clamp(Math.round(Number(el.value)), 0, 100);
      document.querySelectorAll('.master-vol-isl').forEach(node => {
        node.setAttribute('aria-valuenow', String(v));
        const fillEl = node.querySelector('.isl-fill');
        if (fillEl) fillEl.style.width = v + '%';
        const barFill = node.querySelector('.isl-bar-fill');
        if (barFill) barFill.style.width = v + '%';
        if (node.classList.contains('dragging')) {
          const txtEl = node.querySelector('.isl-txt');
          if (txtEl) txtEl.textContent = v + '%';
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
    case 'toggle_note': toggleNote(act.step, act.pitch, act.dur || 2); return;
    case 'ne_set_adj_mode': {
      if (ui.editor) {
        ui.editor.adj_mode = act.mode || 'v';
        scheduleRender();
      }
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
      const val = act.num ? Number(el.value) : el.value;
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
      const tr = s.tracks[act.track];
      if (!tr || tr.mode === 3) return;
      const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'VOX-ML SINGER', algo: 11, filter: 0, ops: [] }));
      nextPatch.name = 'VOX-ML SINGER';
      nextPatch.algo = 11;
      nextPatch.filter = 0;
      if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      nextPatch.ops[0] = Object.assign({}, nextPatch.ops[0], {
        type: 'VOICE',
        engine: 4, // VOX-ML neural GRU
        voiceType: 2, // ALTO
        style: 1, // POP
        choir: 1,
        harmony: 0,
        effort: 62,
        diction: 72,
        breath: 14,
        level: 100,
      });
      for (let oi = 1; oi < 4; ++oi) nextPatch.ops[oi] = Object.assign({}, nextPatch.ops[oi], { type: 'OFF' });
      delete voxLyricDrafts[act.track];
      Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'LOAD VOX-ML SINGER' });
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
    case 'vox_apply_lyrics': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const text = String(voxLyricDrafts[act.track] != null ? voxLyricDrafts[act.track] : (tr.lyric || '')).trim();
      const ops = [O.set(['tracks', act.track, 'lyric'], text.slice(0, 2000))];
      const pIdx = clamp(tr.cur || 0, 0, Math.max(0, (tr.patterns || []).length - 1));
      const pat = tr.patterns && tr.patterns[pIdx];
      if (pat && Array.isArray(pat.notes) && pat.notes.length) {
        let syls = [];
        try {
          if (M.call) {
            const res = await M.call('lyricSplit', text, tr.lang || 'EN');
            if (Array.isArray(res)) syls = res;
          }
        } catch (e) {}
        if (!syls.length && text) {
          for (const tok of text.split(/\s+/).filter(Boolean)) {
            const parts = tok.split('-').filter(Boolean);
            parts.forEach((p, idx) => syls.push({ w: p.toLowerCase() + (idx < parts.length - 1 || tok.endsWith('-') ? '-' : '') }));
          }
        }
        const nextNotes = clone(pat.notes);
        const byStep = [...new Set(nextNotes.map(n => n.s))].sort((a, b) => a - b);
        for (const nt of nextNotes) { delete nt.w; delete nt.ph; }
        byStep.forEach((stp, idx) => {
          const sy = syls.length ? syls[idx % syls.length] : null;
          if (!sy) return;
          const noteAt = nextNotes.find(n => n.s === stp);
          if (noteAt) {
            if (sy.ph) noteAt.ph = sy.ph;
            else if (sy.w) noteAt.w = String(sy.w).slice(0, 24);
          }
        });
        ops.push(O.set(['tracks', act.track, 'patterns', pIdx, 'notes'], nextNotes));
      }
      Doc.dispatch(ops, { label: 'APPLY LYRICS' });
      return;
    }
    case 'vox_audition_phrase': {
      const pitches = [60, 62, 64, 67];
      pitches.forEach((n, idx) => {
        setTimeout(() => previewNote(act.track, n, 260), idx * 240);
      });
      return;
    }
    case 'snd_uml_set_fam': {
      const tSt = getTrackSoundState(act.track != null ? act.track : 0);
      tSt.gm_fam = el.value;
      saveUiStateSync();
      scheduleRender();
      return;
    }
    case 'snd_load_universal_ml':
    case 'snd_uml_set_prog': {
      const tr = s.tracks[act.track];
      if (!tr || tr.mode === 3) return;
      const curOp0 = tr.patch && tr.patch.ops && tr.patch.ops[0];
      const prog = act.do === 'snd_uml_set_prog'
        ? clamp(Math.round(Number(el.value)), 0, 127)
        : (curOp0 && curOp0.type === 'BUILT' && curOp0.pos != null ? clamp(Math.round(curOp0.pos), 0, 127) : 0);
      const instObj = await SPL.universalGmInstrument(prog);
      if (!instObj) return;
      const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'UNIVERSAL ML', algo: 11, filter: 0, ops: [] }));
      nextPatch.name = instObj.instrument || ('ML GM ' + (prog + 1));
      nextPatch.algo = 11;
      nextPatch.filter = 0;
      if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      nextPatch.ops[0] = Object.assign({}, nextPatch.ops[0], {
        type: 'BUILT',
        inst: instObj,
        level: 100,
        pos: prog,
        posY: 64,
        posZ: 64,
        damp: 50,
        snap: 50,
        cons: 50,
        breath: 50,
      });
      for (let oi = 1; oi < 4; ++oi) nextPatch.ops[oi] = Object.assign({}, nextPatch.ops[oi], { type: 'OFF' });
      Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'UNIVERSAL ML ' + nextPatch.name });
      previewNote(act.track, 60, 420);
      return;
    }
    case 'snd_uml_morph': {
      const v = clamp(Math.round(Number(el.value)), 0, 127);
      setPatchField(act.track, 0, ['ops', 0, 'pos'], v, 'UNIVERSAL MORPH', 'uml:morph:' + act.track, !!act.quiet);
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
    case 'mix_toggle_eq': {
      const tr = s.tracks[act.track];
      if (!tr) return;
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
      const nextEq = Object.assign({ cut: 0 }, defEq, tr.eq || {});
      nextEq.on = nextEq.on === 0 || nextEq.on === false ? 1 : 0;
      Doc.dispatch([O.set(['tracks', act.track, 'eq'], nextEq)], { label: 'TRACK EQ' });
      return;
    }
    case 'mix_reset_eq': {
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
      Doc.dispatch([O.set(['tracks', act.track, 'eq'], Object.assign({ cut: 0 }, defEq))], { label: 'FLAT TRACK EQ' });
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
    case 'mix_fx_type': {
      Doc.dispatch([O.set(['fx', act.idx, 'type'], el.value)], { label: 'SEND FX TYPE' });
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
    case 'mix_reset_master_eq': {
      const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {};
      const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
      const cur = Object.assign({}, defMix, s.mix || {});
      cur.eq = Object.assign({ cut: 0 }, defEq);
      Doc.dispatch([O.set(['mix'], cur)], { label: 'FLAT MASTER EQ' });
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
      // Update genre select in place to keep search cursor smooth
      const selEl = document.querySelector('.cmp-genre-select');
      if (selEl && M.band) {
        const allG = M.band.genres();
        const q = String(el.value || '').trim().toUpperCase();
        const filtered = q ? allG.filter(g => [g.name, g.family, g.place, g.mode, g.tag].some(v => v && String(v).toUpperCase().includes(q))) : allG;
        const shown = filtered.slice(0, 200);
        if (!shown.some(g => g.name === ui.guide.genre)) {
          const cur = allG.find(g => g.name === ui.guide.genre);
          if (cur) shown.unshift(cur);
        }
        selEl.innerHTML = '';
        shown.forEach(g => {
          const o = document.createElement('option');
          o.value = g.name;
          o.textContent = `${g.name} (${g.family || 'STYLE'} · ${g.bpm || '?'} BPM)`;
          o.selected = g.name === ui.guide.genre;
          selEl.appendChild(o);
        });
      }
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
        const allG = M.band.genres();
        const q = String(el.value || '').trim().toUpperCase();
        const filtered = q ? allG.filter(g => [g.name, g.family, g.place, g.mode, g.tag].some(v => v && String(v).toUpperCase().includes(q))) : allG;
        const shown = filtered.slice(0, 200);
        if (!shown.some(g => g.name === ui.pro.genre)) {
          const cur = allG.find(g => g.name === ui.pro.genre);
          if (cur) shown.unshift(cur);
        }
        selEl.innerHTML = '';
        shown.forEach(g => {
          const o = document.createElement('option');
          o.value = g.name;
          o.textContent = `${g.name} (${g.family || 'STYLE'} · ${g.bpm || '?'} BPM)`;
          o.selected = g.name === ui.pro.genre;
          selEl.appendChild(o);
        });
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
      ui.cell_pop = null; ui.editor = null; ui.chord_pop = null; ui.sound_editor = null; ui.tf = null;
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

  let tree;
  try {
    tree = await SPL.renderHome(songSnap, ui, hostCtx);
  } catch (e) {
    console.error('SPL render_home error:', e);
    return;
  }
  if (myGen !== renderGen) return;

  // Capture scroll positions before mounting the fresh SPL tree
  const scrolls = {};
  for (const sel of ['.arrange-wrap', '.ne-body', '.ne-adj-scroll', '.cof-table', '.cof-scales', '.se-body', '.tf-body', '.cmp-body', '.pro-grid-wrap']) {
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

  for (const [sel, pos] of Object.entries(scrolls)) {
    const node = appEl.querySelector(sel);
    if (node) { node.scrollLeft = pos.l; node.scrollTop = pos.t; }
  }
  for (const [tk, sl] of Object.entries(sigScrolls)) {
    const node = appEl.querySelector('.lane-body-sig[data-sig-track="' + tk + '"]');
    if (node) node.scrollLeft = sl;
  }

  // Keep Note Editor piano roll and per-note adjustment lane horizontally scroll-synced
  const neBody = appEl.querySelector('.ne-body');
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
}

// ======================================================================= PLAYHEAD & KEYBOARD SHORTCUTS
function tick() {
  const s = song();
  const ph = document.getElementById('playhead');
  if (ph && s && M.transport) {
    const playing = isPlaying();
    const totalBars = (s.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0);
    if (playing && totalBars > 0) {
      let steps = typeof M.heardSteps === 'function' ? M.heardSteps() : (M.transport.posSteps || 0);
      if (statusClock.valid) {
        const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
        const stepRate = (statusClock.bpm / 60) * 4;
        steps = statusClock.steps + dtSec * stepRate;
      }
      let bar = mod(steps / 16, totalBars);
      if (ui.loop) {
        const ls = Math.floor(ui.loop.start_bar);
        const le = Math.max(ls + 1, Math.ceil(ui.loop.end_bar));
        if (bar >= le && bar < le + 0.15) bar = ls + (bar - le);
      }
      const headEl = document.querySelector('.timeline .lane-head');
      const headW = headEl ? headEl.offsetWidth : 222;
      ph.style.left = (headW + bar * BAR_W) + 'px';
      ph.classList.add('on');
    } else {
      ph.classList.remove('on');
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (!ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.sound_editor && !ui.tf && !ui.guide && !ui.pro && !ui.home_spl && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4' || e.key === '5')) {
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
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && !ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.sound_editor && !ui.tf && !ui.guide && !ui.pro && !ui.home_spl) {
    if (song() && song().sections && song().sections.length) { e.preventDefault(); removeScene(ui.selected_sec); }
  } else if (e.key === 'Escape') {
    if (ui.home_spl) { ui.home_spl = null; scheduleRender(); }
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
    await renderNow();
    requestAnimationFrame(tick);
  } catch (e) {
    console.error('Stellate SPL Home boot error:', e);
    if (appEl) appEl.innerHTML = '<div class="loading">Could not start Stellate 88: ' + String(e && e.message || e).replace(/[<>&]/g, '') + '</div>';
  }
}

window.S88SplHome = { render: scheduleRender, ui, openGuide, openTransforms };
boot();
})();
