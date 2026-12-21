// The video: scenes, layers, objects, and the picture for the bar you hear.

import { clamp, isPlaying, M, mod, showToast, song } from './base.js';
import { statusClock, ui } from './state.js';
import { on } from './actions.js';
import { LS_VIDEO_KEY, saveUiStateSync } from './save.js';
import { scheduleRender } from './render.js';
import { ensureVizLoaded, ensureVseStarted, vizRuntime } from './visuals.js';

export const videoRuntime = {
  proj: null,
  previewTrans: null, // { active, scene, startMs, durMs, progress, hold }
  drag: null,         // { obj, handle, startX, startY, origX, origY, origScale }
  lastBadge: '',
  composeSeed: 1,
};

let _solidCatalogCache = null;

export function getSolidLibCatalog() {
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

export function composeAndSetVideo(s, genreName, seed) {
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

export function restoreVideoProject() {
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

export function ensureVideoProject() {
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

export function renderVideoFrameNow(nowMs, samples, bins) {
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

export function bindVideoStagePointer() {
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

function addObject({ act }) {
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
}

on({
  video_full() {
    window.S88Studio.fullVideo();
    renderVideoFrameNow(performance.now());
  },

  // ----- Collapsible Multi-Layer Video Track Editor actions -----
  vid_scene_select({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
    ui.vid_sel_scene = si;
    const sc = vp.scenes[si];
    ui.vid_sel_obj = (sc && sc.objects && sc.objects.length) ? sc.objects[0].id : '';
    saveUiStateSync();
    scheduleRender();
  },

  vid_open_trans({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    ui.vid_sel_scene = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
    ui.vid_insp_tab = 'trans';
    ui.viz_open = true;
    ensureVizLoaded();
    ensureVseStarted();
    saveUiStateSync();
    scheduleRender();
  },

  vid_scene_add() {
    const vp = ensureVideoProject();
    const VE = window.S88VideoEngine;
    if (!vp || !VE) return;
    const nsc = VE.makeScene(vp.scenes.length);
    vp.scenes.push(nsc);
    ui.vid_sel_scene = vp.scenes.length - 1;
    ui.vid_sel_obj = nsc.objects.length ? nsc.objects[0].id : '';
    saveVideoProject();
    scheduleRender();
  },

  vid_scene_dup({ act }) {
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
  },

  vid_scene_del({ act }) {
    const vp = ensureVideoProject();
    if (!vp || vp.scenes.length <= 1) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes.splice(si, 1);
    ui.vid_sel_scene = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
    const sc = vp.scenes[ui.vid_sel_scene];
    ui.vid_sel_obj = (sc && sc.objects && sc.objects.length) ? sc.objects[0].id : '';
    saveVideoProject();
    scheduleRender();
  },

  vid_scene_move({ act }) {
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
  },

  vid_scene_bars_delta({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
    vp.scenes[si].bars = clamp((vp.scenes[si].bars || 4) + (Number(act.delta) || 0), 1, 32);
    saveVideoProject();
    scheduleRender();
  },

  vid_scene_bars_val({ act, el }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].bars = clamp(Math.round(Number(el.value)), 1, 32);
    saveVideoProject();
    if (!act.quiet) scheduleRender();
    else renderVideoFrameNow(performance.now());
  },

  vid_scene_rename({ act, el }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].name = String(el.value || 'SCENE').slice(0, 28);
    saveVideoProject();
    scheduleRender();
  },

  vid_scene_bg({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].bg = String(act.color || '#050914');
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_sync_song() {
    const vp = ensureVideoProject();
    const VE = window.S88VideoEngine;
    if (!vp || !VE || !song()) return;
    VE.syncScenesToSong(vp, song());
    ui.vid_sel_scene = clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1);
    const sc = vp.scenes[ui.vid_sel_scene];
    ui.vid_sel_obj = (sc && sc.objects && sc.objects.length) ? sc.objects[0].id : '';
    saveVideoProject();
    scheduleRender();
  },

  vid_reset() {
    const VE = window.S88VideoEngine;
    if (!VE) return;
    videoRuntime.proj = VE.createDefaultProject();
    ui.vid_sel_scene = 0;
    ui.vid_sel_obj = videoRuntime.proj.scenes[0].objects[0] ? videoRuntime.proj.scenes[0].objects[0].id : '';
    saveVideoProject();
    scheduleRender();
  },

  vid_layer_toggle({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
    const l = sc && sc.layers && sc.layers[clamp(Number(act.layer || 0), 0, 3)];
    if (!l) return;
    if (act.field === 'solo') l.solo = !l.solo;
    else l.mute = !l.mute;
    saveVideoProject();
    scheduleRender();
  },

  vid_layer_blend({ act, el }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
    const l = sc && sc.layers && sc.layers[clamp(Number(act.layer || 0), 0, 3)];
    if (!l) return;
    l.blend = String(el.value || 'NORMAL');
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_layer_opac({ act, el }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const sc = vp.scenes[clamp(ui.vid_sel_scene, 0, vp.scenes.length - 1)];
    const l = sc && sc.layers && sc.layers[clamp(Number(act.layer || 0), 0, 3)];
    if (!l) return;
    l.opacity = clamp(Math.round(Number(el.value)), 0, 100);
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    if (!act.quiet) scheduleRender();
  },

  vid_obj_add: addObject,
  vid_obj_add_layer: addObject,
  vid_obj_add_in_scene: addObject,

  vid_obj_select({ act }) {
    ui.vid_sel_obj = String(act.obj || '');
    ui.vid_insp_tab = 'object';
    saveUiStateSync();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_obj_select_in_scene({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    ui.vid_sel_scene = clamp(Math.round(Number(act.scene || 0)), 0, vp.scenes.length - 1);
    ui.vid_sel_obj = String(act.obj || '');
    ui.vid_insp_tab = 'object';
    saveUiStateSync();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_obj_toggle_vis({ act }) {
    const vp = ensureVideoProject();
    const o = vp && findVideoObj(vp, act.obj);
    if (!o) return;
    o.visible = !o.visible;
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_obj_dup({ act }) {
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
  },

  vid_obj_del({ act }) {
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
  },

  vid_obj_move_z({ act }) {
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
  },

  vid_obj_field({ act, el }) {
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
  },

  vid_obj_toggle_field({ act }) {
    const vp = ensureVideoProject();
    const o = vp && findVideoObj(vp, act.obj);
    if (!o || !act.field) return;
    o[act.field] = !o[act.field];
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_random_solid({ act }) {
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
  },

  vid_compose_weird() {
    const s = song();
    videoRuntime.composeSeed = (videoRuntime.composeSeed || 1) + 1;
    const gName = (s && (s.genre || s.name)) || 'WEIRD';
    const proj = composeAndSetVideo(s, gName, videoRuntime.composeSeed);
    if (proj) {
      const hasL = !!(extractSongLyrics(s, 0).hasLyrics);
      showToast(`Composed ${proj.scenes.length} weird scenes for ${gName}${hasL ? ' + LYRICS' : ''}`);
    }
    scheduleRender();
  },

  vid_import_clip({ act }) {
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
  },

  vid_import_solid({ act }) {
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
          if (!raw) { showToast('Could not parse 3D mesh'); return; }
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
          showToast('Imported 3D mesh: ' + o.name);
        } catch (e) {
          showToast('3D import failed');
        }
      };
      if (/\.stl$/i.test(file.name)) fr.readAsArrayBuffer(file);
      else fr.readAsText(file);
    };
    inp.click();
  },

  vid_obj_pose_field({ act, el }) {
    const vp = ensureVideoProject();
    const o = vp && findVideoObj(vp, act.obj);
    if (!o) return;
    const pk = act.pose === 'end' ? 'end' : 'start';
    if (!o[pk]) o[pk] = window.S88VideoEngine.makePose();
    o[pk][act.field] = Number(el.value);
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    if (!act.quiet) scheduleRender();
  },

  vid_obj_color({ act }) {
    const vp = ensureVideoProject();
    const o = vp && findVideoObj(vp, act.obj);
    if (!o) return;
    o.color = String(act.color || '#55ddff');
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_set_pose_mode({ act }) {
    ui.vid_pose_mode = act.mode === 'end' ? 'end' : 'start';
    ui.vid_scrub = ui.vid_pose_mode === 'end' ? 1 : 0;
    saveUiStateSync();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_copy_pose({ act }) {
    const vp = ensureVideoProject();
    const o = vp && findVideoObj(vp, act.obj);
    if (!o) return;
    o.end = Object.assign({}, o.start);
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_import_photo({ act }) {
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
  },

  vid_set_insp_tab({ act }) {
    ui.vid_insp_tab = (act.tab === 'trans' || act.tab === 'scene') ? act.tab : 'object';
    saveUiStateSync();
    scheduleRender();
  },

  vid_set_obj_filter({ act }) {
    ui.vid_obj_filter = Number(act.val);
    scheduleRender();
  },

  vid_trans_mode({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].trans.mode = String(act.mode || 'CROSSFADE');
    saveVideoProject();
    startVideoTransPreview(si);
    scheduleRender();
  },

  vid_trans_field({ act, el }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].trans[act.field] = Number(el.value);
    saveVideoProject();
    videoRuntime.previewTrans = { active: true, scene: si, startMs: performance.now() - 480, durMs: 1200, progress: 0.45, hold: true };
    renderVideoFrameNow(performance.now());
    if (!act.quiet) scheduleRender();
  },

  vid_trans_bcol({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].trans.bcol = String(act.color || '#55ddff');
    saveVideoProject();
    videoRuntime.previewTrans = { active: true, scene: si, startMs: performance.now() - 480, durMs: 1200, progress: 0.45, hold: true };
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_trans_rev({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, vp.scenes.length - 1);
    vp.scenes[si].trans.rev = !vp.scenes[si].trans.rev;
    saveVideoProject();
    startVideoTransPreview(si);
    scheduleRender();
  },

  vid_preview_trans({ act }) {
    const si = clamp(Math.round(Number(act.scene != null ? act.scene : ui.vid_sel_scene)), 0, (ensureVideoProject().scenes.length - 1));
    startVideoTransPreview(si);
  },

  vid_toggle_sync() {
    ui.vid_sync_playhead = ui.vid_sync_playhead === false;
    saveUiStateSync();
    scheduleRender();
  },

  vid_master_toggle({ act }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    vp.master[act.field] = !vp.master[act.field];
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    scheduleRender();
  },

  vid_master_field({ act, el }) {
    const vp = ensureVideoProject();
    if (!vp) return;
    vp.master[act.field] = clamp(Math.round(Number(el.value)), 0, 100);
    saveVideoProject();
    renderVideoFrameNow(performance.now());
    if (!act.quiet) scheduleRender();
  },

  vid_scrub({ el }) {
    ui.vid_scrub = clamp(Number(el.value) / 100, 0, 1);
    videoRuntime.previewTrans = null;
    renderVideoFrameNow(performance.now());
  },
});
