// The performance page: looper, decks, key zones, tuning.

import { clamp, Doc, M, O } from './base.js';
import { ui } from './state.js';
import { on } from './actions.js';
import { BUILT_IN_TUNINGS } from './tables.js';
import { scheduleRender } from './render.js';
import { ensureUnifiedLibIndex, unifiedLibRuntime } from './library.js';

on({
  open_perform({ act }) {
    ui.perf_open = true;
    ui.hub_open = false;
    if (act.tab) ui.perf_tab = String(act.tab);
    ensureUnifiedLibIndex();
    scheduleRender();
  },

  close_perform() {
    ui.perf_open = false;
    scheduleRender();
  },

  perf_set_tab({ act }) {
    ui.perf_tab = String(act.tab || 'looper');
    ensureUnifiedLibIndex();
    scheduleRender();
  },

  perf_loop_cmd({ act }) {
    try {
      if (M.start) M.start();
      if (typeof M.loop === 'function') M.loop(act.idx || 0, String(act.cmd || 'play'));
    } catch (e) { console.warn('Looper cmd:', e); }
    scheduleRender();
  },

  perf_loop_param({ act }) {
    try {
      if (typeof M.loop === 'function') {
        M.loop(act.idx || 0, act.field + ':' + Math.round(Number(act.val) || 0));
      }
    } catch (e) {}
    scheduleRender();
  },

  perf_toggle_mic() {
    const want = !unifiedLibRuntime.micOn;
    unifiedLibRuntime.micOn = want;
    try { if (M.audioInput) M.audioInput(want); } catch (e) {}
    scheduleRender();
  },

  perf_dj_load({ act, el, s }) {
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
  },

  perf_dj_play({ act }) {
    const dk = act.deck === 'b' ? 'b' : 'a';
    const d = unifiedLibRuntime.dj[dk];
    d.playing = !d.playing;
    d.status = d.playing ? 'PLAYING' : 'PAUSED';
    if (d.playing && d.song === '__current__') {
      try { if (M.start) M.start(); } catch (e) {}
    }
    scheduleRender();
  },

  perf_dj_cue({ act }) {
    const d = unifiedLibRuntime.dj[act.deck === 'b' ? 'b' : 'a'];
    d.playing = false;
    d.status = 'CUED';
    scheduleRender();
  },

  perf_dj_sync({ act }) {
    const dk = act.deck === 'b' ? 'b' : 'a';
    const other = unifiedLibRuntime.dj[dk === 'a' ? 'b' : 'a'];
    const d = unifiedLibRuntime.dj[dk];
    if (other.bpm > 0 && d.bpm > 0) {
      const targetBpm = other.bpm * (1 + (other.pitch || 0) / 100);
      d.pitch = clamp((targetBpm / d.bpm - 1) * 100, -8, 8);
      d.status = 'SYNCED';
    }
    scheduleRender();
  },

  perf_dj_param({ act }) {
    const v = Number(act.val) || 0;
    if (act.deck === 'xf' || act.field === 'xf') unifiedLibRuntime.dj.xf = clamp(v, 0, 100);
    else {
      const d = unifiedLibRuntime.dj[act.deck === 'b' ? 'b' : 'a'];
      d[act.field] = v;
    }
    scheduleRender();
  },

  perf_zone_add({ s }) {
    const z = Array.isArray(s.zones) ? s.zones.slice() : [];
    z.push({ track: clamp(ui.active_track || 0, 0, Math.max(0, s.tracks.length - 1)), ch: 0, lo: 0, hi: 127 });
    Doc.dispatch([O.set(['zones'], z)], { label: 'ADD KEY ZONE' });
    scheduleRender();
  },

  perf_zone_del({ act, s }) {
    const z = Array.isArray(s.zones) ? s.zones.slice() : [];
    z.splice(act.idx, 1);
    Doc.dispatch([O.set(['zones'], z.length ? z : undefined)], { label: 'REMOVE KEY ZONE' });
    scheduleRender();
  },

  perf_zone_set({ act, el, s }) {
    const z = Array.isArray(s.zones) ? s.zones.map(x => Object.assign({}, x)) : [];
    if (!z[act.idx]) return;
    z[act.idx][act.field] = Math.round(Number(el ? el.value : 0) || 0);
    Doc.dispatch([O.set(['zones'], z)], { label: 'EDIT KEY ZONE' });
    scheduleRender();
  },

  perf_zone_num({ act, s }) {
    const z = Array.isArray(s.zones) ? s.zones.map(x => Object.assign({}, x)) : [];
    if (!z[act.idx]) return;
    z[act.idx][act.field] = clamp(Math.round(Number(act.val) || 0), 0, 127);
    Doc.dispatch([O.set(['zones'], z)], { label: 'EDIT KEY ZONE' });
    scheduleRender();
  },

  set_song_tuning({ el }) {
    const nm = el ? String(el.value || 'EQUAL') : 'EQUAL';
    const hit = BUILT_IN_TUNINGS.find(t => t.name === nm);
    Doc.dispatch([O.set(['tuning'], hit ? hit.t : null)], { label: 'TUNING: ' + nm });
    scheduleRender();
  },
});
