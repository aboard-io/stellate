// The workbench: a console, the SPL behind the page, macros and small tools.

import { clamp, Doc, isPlaying, O, song } from './base.js';
import { ui, wbRuntime } from './state.js';
import { dispatchAction, on } from './actions.js';
import { saveUiStateSync } from './save.js';
import { previewNote } from './transport.js';
import { scheduleRender } from './render.js';
import { ensureUnifiedLibIndex, unifiedLibRuntime } from './library.js';
import { ensureVideoProject } from './video.js';

const WB_UI_LIBS = [
  'ui-studio', 'ui-kit', 'ui-viz', 'ui-voice', 'ui-transforms', 'ui-ops', 'ui-lanes',
  'ui-video', 'ui-patchbay', 'ui-hub', 'ui-workbench', 'ui-arrange', 'ui-sound',
  'ui-mix', 'ui-editors', 'ui-cof-wheel', 'ui-cof', 'ui-guide', 'ui-pro', 'ui-home',
];

const WB_MUSIC_LIBS = [
  'intervals', 'pitch', 'theory-tables', 'theory', 'motif-scale', 'motif-time',
  'motif-pitch', 'motif-ops', 'transform-lanes', 'step-compose', 'pro-compose',
  'instrument', 'universal-gm',
];

export function getWbItems(cat) {
  const idx = unifiedLibRuntime.index;
  if (cat === 'ui') return WB_UI_LIBS.map(n => ({ id: n, name: n + '.spl', sub: 'Live UI library', path: 'spl/libraries/' + n + '.spl', kind: 'ui' }));
  if (cat === 'music') return WB_MUSIC_LIBS.map(n => ({ id: n, name: n + '.spl', sub: 'Music / Theory library', path: 'spl/libraries/' + n + '.spl', kind: 'music' }));
  if (!idx) return [];
  if (cat === 'micro') return (idx.micro || []).map(x => ({ id: x.id, name: x.name, sub: x.cost + ' cyc · DSP-88 FX', path: 'micro/' + x.file, kind: 'micro' }));
  if (cat === 'studios') return (idx.studios || []).map(x => ({ id: x.id, name: x.name, sub: 'Interactive Studio', path: x.path, kind: 'studios' }));
  if (cat === 'racks') return (idx.racks || []).map(x => ({ id: x.id, name: x.name, sub: 'Modular Rack', path: x.path, kind: 'racks' }));
  if (cat === 'pictures') return (idx.pictures || []).map(x => ({ id: x.id, name: x.name, sub: 'VSE-88 Procedural Scene', path: x.path, kind: 'pictures' }));
  if (cat === 'wipes') return (idx.wipes || []).map(x => ({ id: x.id, name: x.name, sub: x.family || 'WIPE', path: 'wipes/' + x.id + '.json', kind: 'wipes' }));
  if (cat === 'manual') return (idx.manual || []).map(x => ({ id: x.id, name: x.title, sub: 'Reference Chapter', path: 'manual/' + x.file, kind: 'manual' }));
  return [];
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

export function wbBuildMacroScript() {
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

async function runReplLine(rawLine) {
  const line = String(rawLine || '').trim();
  if (!line) return;
  wbPushLog('in', line);
  wbRuntime.replHist.push(line);
  wbRuntime.replHistIdx = wbRuntime.replHist.length;
  ui.wb_repl_inp = '';
  const low = line.toLowerCase();
  const s = song();
  try {
    if (low === 'clear') { wbRuntime.replLog = []; scheduleRender(); return; }
    if (low === 'help' || low === '?') {
      wbPushLog('out', 'Commands: help · ls · stats · play · stop · bpm <n> · key <C..B> · mute <1..n> · solo <1..n> · add <midi> · undo · redo · clear · or ANY SPL expression!');
      scheduleRender(); return;
    }
    if (low === 'ls') {
      const trs = (s && s.tracks || []).map((t, i) => (i + 1) + ':' + (t.name || 'T') + (t.mute ? '[M]' : '') + (t.solo ? '[S]' : '')).join('  ');
      wbPushLog('out', (s ? s.bpm + ' BPM · ' + (s.sections || []).length + ' sc · ' : '') + trs);
      scheduleRender(); return;
    }
    if (low === 'stats') {
      const st = (window.S88SplBridge && window.S88SplBridge.getStats) ? window.S88SplBridge.getStats() : {};
      wbPushLog('out', 'SPL lastRender=' + (st.lastRenderMs ?? '?') + 'ms · steps=' + (st.lastRenderSteps ?? '?') + ' · runs=' + (st.runs ?? 0));
      scheduleRender(); return;
    }
    if (low === 'play') { if (!isPlaying()) dispatchAction({ do: 'toggle_play' }, null, null); wbPushLog('out', 'Playing.'); scheduleRender(); return; }
    if (low === 'stop') { if (isPlaying()) dispatchAction({ do: 'toggle_play' }, null, null); wbPushLog('out', 'Stopped.'); scheduleRender(); return; }
    if (low === 'undo') { dispatchAction({ do: 'undo' }, null, null); wbPushLog('out', 'Undid last change.'); scheduleRender(); return; }
    if (low === 'redo') { dispatchAction({ do: 'redo' }, null, null); wbPushLog('out', 'Redid change.'); scheduleRender(); return; }
    let m;
    if ((m = low.match(/^bpm\s+(\d+(\.\d+)?)$/))) {
      const b = clamp(Math.round(Number(m[1])), 40, 240);
      Doc.dispatch([O.set(['bpm'], b)], { label: 'REPL BPM ' + b });
      wbPushLog('out', 'Tempo set to ' + b + ' BPM'); scheduleRender(); return;
    }
    if ((m = low.match(/^key\s+([a-g]#?b?)$/i))) {
      const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
      const flats = { DB:'C#', EB:'D#', GB:'F#', AB:'G#', BB:'A#' };
      let k = m[1].toUpperCase();
      if (flats[k]) k = flats[k];
      const idx = names.indexOf(k);
      if (idx >= 0) { Doc.dispatch([O.set(['key'], idx)], { label: 'REPL KEY ' + k }); wbPushLog('out', 'Key set to ' + k); }
      else wbPushLog('err', 'Unknown key: ' + k);
      scheduleRender(); return;
    }
    if ((m = low.match(/^mute\s+(\d+)$/))) {
      const ti = Number(m[1]) - 1;
      if (s && s.tracks[ti]) { Doc.dispatch([O.set(['tracks', ti, 'mute'], !s.tracks[ti].mute)], { label: 'REPL MUTE' }); wbPushLog('out', 'Toggled mute on T' + (ti + 1)); }
      else wbPushLog('err', 'No track ' + (ti + 1));
      scheduleRender(); return;
    }
    if ((m = low.match(/^solo\s+(\d+)$/))) {
      const ti = Number(m[1]) - 1;
      if (s && s.tracks[ti]) { Doc.dispatch([O.set(['tracks', ti, 'solo'], !s.tracks[ti].solo)], { label: 'REPL SOLO' }); wbPushLog('out', 'Toggled solo on T' + (ti + 1)); }
      else wbPushLog('err', 'No track ' + (ti + 1));
      scheduleRender(); return;
    }
    if ((m = low.match(/^add\s+(\d+)$/))) {
      const midi = clamp(Number(m[1]), 0, 127);
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s && s.tracks.length || 1) - 1));
      const tr = s && s.tracks[ti];
      if (tr && tr.patterns && tr.patterns[0]) {
        const notes = (tr.patterns[0].notes || []).slice();
        notes.push({ s: notes.length % (tr.patterns[0].len || 16), n: midi, l: 2, v: 100 });
        Doc.dispatch([O.set(['tracks', ti, 'patterns', 0, 'notes'], notes)], { label: 'REPL ADD ' + midi });
        previewNote(ti, midi, 260);
        wbPushLog('out', 'Added MIDI ' + midi + ' to ' + (tr.name || ('T' + (ti + 1))));
      } else wbPushLog('err', 'No pattern on active track');
      scheduleRender(); return;
    }
    const sess = ensureReplSession();
    if (!sess) { wbPushLog('err', 'SPL runtime not ready'); scheduleRender(); return; }
    const res = await sess.run(line);
    if (!res.ok) wbPushLog('err', 'Line ' + res.line + ': ' + res.error);
    else if (res.out && res.out.length) res.out.forEach(o => wbPushLog('out', o));
    else wbPushLog('out', 'ok (' + res.steps + ' steps)');
  } catch (err) {
    wbPushLog('err', String(err && err.message || err));
  }
  scheduleRender();
}

export function hydrateWorkbenchWidgets() {
  if (!ui.wb_open) return;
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

on({
  open_workbench({ act }) {
    ui.wb_open = true;
    ui.hub_open = false;
    ui.perf_open = false;
    if (act.tab) ui.wb_tab = String(act.tab);
    ensureUnifiedLibIndex();
    if (ui.wb_tab === 'browser' && !ui.wb_sel_id) {
      const first = getWbItems(ui.wb_cat || 'ui')[0];
      if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
    }
    scheduleRender();
  },

  close_workbench() {
    ui.wb_open = false;
    if (wbRuntime.solarTimer) { clearInterval(wbRuntime.solarTimer); wbRuntime.solarTimer = null; ui.wb_solar_on = false; }
    scheduleRender();
  },

  wb_set_tab({ act }) {
    ui.wb_tab = String(act.tab || 'repl');
    ensureUnifiedLibIndex();
    if (ui.wb_tab === 'browser' && !ui.wb_sel_id) {
      const first = getWbItems(ui.wb_cat || 'ui')[0];
      if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
    }
    scheduleRender();
  },

  wb_repl_input({ el }) {
    ui.wb_repl_inp = el ? String(el.value || '') : '';
  },

  wb_repl_keydown({ ev, el }) {
    if (!ev) return;
    if (ev.key === 'Enter') { ev.preventDefault(); runReplLine(el ? el.value : ui.wb_repl_inp); }
    else if (ev.key === 'ArrowUp' && wbRuntime.replHist.length) {
      ev.preventDefault();
      wbRuntime.replHistIdx = Math.max(0, wbRuntime.replHistIdx - 1);
      ui.wb_repl_inp = wbRuntime.replHist[wbRuntime.replHistIdx];
      if (el) el.value = ui.wb_repl_inp;
    } else if (ev.key === 'ArrowDown' && wbRuntime.replHist.length) {
      ev.preventDefault();
      wbRuntime.replHistIdx = Math.min(wbRuntime.replHist.length, wbRuntime.replHistIdx + 1);
      ui.wb_repl_inp = wbRuntime.replHist[wbRuntime.replHistIdx] || '';
      if (el) el.value = ui.wb_repl_inp;
    }
  },

  wb_repl_run() {
    runReplLine(ui.wb_repl_inp);
  },

  wb_repl_quick({ act }) {
    runReplLine(act.cmd || 'help');
  },

  wb_repl_clear() {
    wbRuntime.replLog = [];
    scheduleRender();
  },

  wb_set_cat({ act }) {
    ui.wb_cat = String(act.cat || 'ui');
    ui.wb_sel_id = '';
    ui.wb_query = '';
    wbRuntime.msg = ''; wbRuntime.err = '';
    const first = getWbItems(ui.wb_cat)[0];
    if (first) dispatchAction({ do: 'wb_select_item', id: first.id, path: first.path, name: first.name, kind: first.kind }, null, null);
    else scheduleRender();
  },

  wb_search({ el }) {
    ui.wb_query = el ? String(el.value || '') : '';
    scheduleRender();
  },

  wb_select_item({ act }) {
    ui.wb_sel_id = String(act.id || '');
    ui.wb_sel_name = String(act.name || act.id || '');
    wbRuntime.code = 'Loading ' + act.path + '…';
    wbRuntime.symbols = [];
    wbRuntime.msg = ''; wbRuntime.err = '';
    scheduleRender();
    fetch(String(act.path || ''))
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(txt => {
        wbRuntime.code = txt;
        wbRuntime.symbols = wbExtractSymbols(txt);
        scheduleRender();
      })
      .catch(e => { wbRuntime.err = String(e.message || e); scheduleRender(); });
  },

  wb_code_input({ el }) {
    wbRuntime.code = el ? String(el.value || '') : '';
  },

  wb_reload_lib() {
    const libName = ui.wb_sel_id;
    if (!libName || !window.S88SplBridge || !window.S88SplBridge.reloadLibrary) return;
    wbRuntime.msg = 'Reloading…'; wbRuntime.err = '';
    window.S88SplBridge.reloadLibrary(libName, wbRuntime.code)
      .then(res => {
        if (res && res.ok) { wbRuntime.msg = 'Live reloaded ' + libName; wbRuntime.err = ''; }
        else wbRuntime.err = (res && res.error) || 'Reload failed';
        scheduleRender();
      })
      .catch(e => { wbRuntime.err = String(e.message || e); scheduleRender(); });
  },

  wb_send_to_repl() {
    ui.wb_tab = 'repl';
    ui.wb_repl_inp = 'say "' + ui.wb_sel_name + '"';
    scheduleRender();
  },

  wb_copy_code() {
    try { navigator.clipboard.writeText(wbRuntime.code || ''); wbRuntime.msg = 'Copied'; } catch (e) { wbRuntime.err = 'Copy blocked'; }
    scheduleRender();
  },

  wb_macro_toggle() {
    wbRuntime.macroRec = !wbRuntime.macroRec;
    scheduleRender();
  },

  wb_macro_clear() {
    wbRuntime.macroSteps = [];
    scheduleRender();
  },

  wb_macro_run() {
    ui.wb_tab = 'repl';
    runReplLine(wbBuildMacroScript());
  },

  wb_paint_tool({ act }) {
    ui.wb_paint_tool = String(act.tool || 'draw');
    scheduleRender();
  },

  wb_paint_col({ act }) {
    ui.wb_paint_col = String(act.col || '#38d9ff');
    scheduleRender();
  },

  wb_paint_clear({ act }) {
    const fill = act.fill ? (ui.wb_paint_col || '#38d9ff') : '';
    wbRuntime.paintGrid = wbRuntime.paintGrid.map(() => fill);
    scheduleRender();
  },

  wb_paint_to_video() {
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
  },

  wb_dve_set({ act }) {
    const k = 'wb_dve_' + act.axis;
    ui[k] = Math.round(Number(act.val) || 0);
    scheduleRender();
  },

  wb_dve_reset() {
    ui.wb_dve_rx = 0; ui.wb_dve_ry = 0; ui.wb_dve_rz = 0;
    scheduleRender();
  },

  wb_drv_speed({ act }) {
    wbRuntime.driver.speed = clamp(Math.round(Number(act.val) || 50), 15, 100);
    scheduleRender();
  },

  wb_drv_arp({ act }) {
    wbRuntime.driver.arp[act.idx] = clamp(Math.round(Number(act.val) || 0), -12, 24);
    scheduleRender();
  },

  wb_drv_test({ s }) {
    const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
    const ms = Math.max(20, Math.round(1000 / (wbRuntime.driver.speed || 50)) * 4);
    wbRuntime.driver.arp.forEach((st, i) => setTimeout(() => previewNote(ti, 60 + st, ms), i * ms));
  },

  wb_load_rack({ act, s }) {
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
  },

  wb_band_chord({ act, s }) {
    const key = s.key || 0;
    const root = 60 + ((key + (act.semi || 0)) % 12);
    const ivs = act.q === 'MIN' ? [0, 3, 7] : (act.q === 'DIM' ? [0, 3, 6] : [0, 4, 7]);
    const ti = clamp(ui.active_track || 0, 0, Math.max(0, (s.tracks || []).length - 1));
    ivs.forEach(iv => previewNote(ti, root + iv, 460));
  },

  wb_karaoke_reset() {
    wbRuntime.karaokeScore = 0;
    scheduleRender();
  },

  wb_solar_toggle() {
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
  },
});
