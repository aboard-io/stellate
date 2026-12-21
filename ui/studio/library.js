// The library: songs, sounds, documents, and genres you make.

import { clamp, Doc, O, showToast } from './base.js';
import { live, ui, voxLyricDrafts } from './state.js';
import { dispatchAction, on } from './actions.js';
import { flushDraftSync, saveUiStateSync } from './save.js';
import { stopPlayback } from './transport.js';
import { ensureBandReady } from './band.js';
import { scheduleRender } from './render.js';
import { ensureVideoProject } from './video.js';

export const unifiedLibRuntime = {
  index: null,
  loading: false,
  micOn: false,
  dj: {
    a: { song: '__current__', playing: false, pitch: 0, lo: 0, mid: 0, hi: 0, vol: 90, bpm: 120, status: 'READY' },
    b: { song: '__current__', playing: false, pitch: 0, lo: 0, mid: 0, hi: 0, vol: 90, bpm: 120, status: 'READY' },
    xf: 50,
  },
};

export function ensureUnifiedLibIndex() {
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

export function loadCustomGenres() {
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
  catch { showToast('Could not save the genre. Check browser storage.'); return false; }
}

on({
  async open_hub({ act }) {
    if(act.tab==='genres')await ensureBandReady();
    else live.energyDraft=null;
    ui.hub_open = true;
    ui.perf_open = false;
    if (act.tab) ui.hub_tab = String(act.tab);
    if (act.filter) ui.hub_filter = String(act.filter);
    else if (ui.hub_tab === 'songs') ui.hub_filter = 'all';
    else if (ui.hub_tab === 'studios') ui.hub_filter = 'studios';
    else if (ui.hub_tab === 'guide') ui.hub_filter = 'tutorials';
    ensureUnifiedLibIndex();
    scheduleRender();
  },

  close_hub() {
    ui.hub_open = false;
    if(live.energyDraft)return dispatchAction({do:'energy_open'});
    scheduleRender();
  },

  async hub_set_tab({ act }) {
    if(act.tab==='genres')await ensureBandReady();
    if(act.tab!=='genres')live.energyDraft=null;
    ui.hub_tab = String(act.tab || 'songs');
    ui.hub_doc_title = '';
    ui.hub_doc_text = '';
    if (ui.hub_tab === 'songs') ui.hub_filter = 'all';
    else if (ui.hub_tab === 'studios') ui.hub_filter = 'studios';
    else if (ui.hub_tab === 'guide') ui.hub_filter = 'tutorials';
    else ui.hub_filter = 'all';
    ensureUnifiedLibIndex();
    scheduleRender();
  },

  hub_set_filter({ act }) {
    ui.hub_filter = String(act.tab || 'all');
    scheduleRender();
  },

  hub_search({ el }) {
    ui.hub_query = el ? String(el.value || '') : '';
    scheduleRender();
  },

  hub_load_song({ act }) {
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
  },

  hub_install_micro({ act, s }) {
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
  },

  hub_toggle_archive({ s }) {
    const next = !(s.machine && s.machine.archive === true);
    Doc.dispatch([O.set(['machine', 'archive'], next)], { label: next ? 'ENABLE ARCHIVE SAMPLES' : 'DISABLE ARCHIVE SAMPLES' });
    scheduleRender();
  },

  hub_enable_archive_and_sound({ s }) {
    const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
    Doc.dispatch([O.set(['machine', 'archive'], true)], { label: 'ENABLE ARCHIVE SAMPLES' });
    ui.row_views[String(ti)] = 'sound';
    ui.hub_open = false;
    scheduleRender();
  },

  hub_apply_loss({ act, s }) {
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
  },

  hub_inspect_file({ act }) {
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
  },

  hub_close_doc() {
    ui.hub_doc_title = '';
    ui.hub_doc_text = '';
    scheduleRender();
  },

  hub_add_picture_scene({ act }) {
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
  },

  hub_genre_input({ act, el }) {
    const val = el ? String(el.value || '') : '';
    if (act.field === 'name') ui.hub_genre_name = val;
    else if (act.field === 'fam') {ui.hub_genre_fam=val;ui.hub_genre_base='';}
    else if (act.field === 'base') ui.hub_genre_base=val;
    else if (act.field === 'cast') ui.hub_genre_cast=val;
    else if (act.field === 'scale') ui.hub_genre_scale = val;
    if (act.field !== 'name') scheduleRender();
  },

  hub_genre_control({ act, el }) {
    const bpm=act.field==='bpm';
    ui['hub_genre_'+act.field]=clamp(Math.round(Number(el.value)),bpm?55:0,bpm?200:100);
    if(!act.quiet)scheduleRender();
  },

  hub_edit_genre({ act }) {
    const g=loadCustomGenres()[act.idx];
    if(!g)return;
    live.editingGenreId=g.id;
    Object.assign(ui,{hub_genre_name:g.name,hub_genre_fam:g.family,hub_genre_bpm:g.bpm,
      hub_genre_scale:g.scale,hub_genre_base:g.base||'',hub_genre_keys:g.keys??45,
      hub_genre_drums:g.drums??65,hub_genre_transitions:g.transitions??50,
      hub_genre_cast:g.cast?'saved':'genre'});
    scheduleRender();
  },

  hub_save_custom_genre({ act, s }) {
    const name=String(ui.hub_genre_name||'').trim().toUpperCase();
    if(!name){showToast('Name your genre first');return;}
    const list=loadCustomGenres();
    const previous=list.find(g=>g.name===name);
    if(previous && previous.id!==live.editingGenreId){
      showToast('That genre exists. Choose Edit or use a different name.');return;
    }
    if(!previous && list.length>=40){showToast('Genre Lab is full. Remove a genre to make space.');return;}
    const cast=ui.hub_genre_cast==='current'?window.S88Control.captureCast(s):
      ui.hub_genre_cast==='saved'?(list.find(g=>g.id===live.editingGenreId)?.cast??live.energyDraft?.profile?.cast):undefined;
    const profile={id:previous?.id||crypto.randomUUID?.()||String(Date.now()),name,family:ui.hub_genre_fam,
      base:ui.hub_genre_base,scale:ui.hub_genre_scale,bpm:ui.hub_genre_bpm,cast,
      keys:ui.hub_genre_keys,drums:ui.hub_genre_drums,transitions:ui.hub_genre_transitions};
    if(!saveCustomGenres([profile,...list.filter(g=>g.id!==profile.id)].slice(0,40)))return;
    ui.hub_genre_name='';
    ui.hub_genre_cast='genre';
    live.editingGenreId=null;
    if(act.energy)return dispatchAction({do:'energy_open',profile:profile.id});
    scheduleRender();
  },

  hub_energy_genre({ act }) {
    const profile=loadCustomGenres()[act.idx];
    if(profile)return dispatchAction({do:'energy_open',profile:profile.id});
  },

  hub_use_custom_genre({ act }) {
    const list = loadCustomGenres();
    const cg = list[act.idx];
    if (!cg) return;
    Doc.dispatch([
      O.set(['bpm'], cg.bpm || 124),
      O.set(['scale'], cg.scale || 'MINOR'),
    ], { label: 'GENRE: ' + cg.name });
    ui.hub_open = false;
    scheduleRender();
  },

  hub_del_custom_genre({ act }) {
    const list = loadCustomGenres();
    list.splice(act.idx, 1);
    saveCustomGenres(list);
    scheduleRender();
  },
});
