// The draft: the song, the page and the video, kept in the browser as you work.

import { clamp, song } from './base.js';
import { ui } from './state.js';
import { tfMemory } from './transforms.js';
import { restoreVideoProject, videoRuntime } from './video.js';

export let saveStatus = 'SAVED';
let saveTimer = null;

const LS_SONG_KEY = 's88.home.song.v1';
const LS_UI_KEY = 's88.home.ui.v1';
export const LS_VIDEO_KEY = 's88.home.video.v1';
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

export function saveUiStateSync() {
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

export function flushDraftSync() {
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

export function scheduleSaveDraft() {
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

export async function loadSavedDraft() {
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

export function restoreUiState(s) {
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
