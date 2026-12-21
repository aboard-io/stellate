// The arrangement: scenes, their keys and transitions, and the page's own views.

import { BAR_W, clamp, clone, Doc, E, H, M, mod, O, song } from './base.js';
import { applyLookClass, effectiveRowView, ui } from './state.js';
import { on, onDrag, trackMouse } from './actions.js';
import { saveUiStateSync } from './save.js';
import { startLoopRange, stopChordLoop, totalSongBars } from './transport.js';
import { cleanAutoPoints } from './automation.js';
import { dispatchQuiet } from './document.js';
import { syncChordTextOps } from './chords.js';
import { loadPresetsFor } from './sound.js';
import { scheduleRender } from './render.js';
import { cpuMon, pollCpuAndBudget, updateCpuMonitorDom } from './cpu.js';

let lastSceneClick = { sec: -1, time: 0 };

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

export function removeScene(secIdx) {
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

export function modulateSong(nextKey, nextScale) {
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

on({
  toggle_look() {
    ui.look = ui.look === 'pixel' ? 'studio' : 'pixel';
    try { localStorage.setItem('s88.look', ui.look); } catch (e) {}
    applyLookClass(ui.look);
    scheduleRender();
  },

  phone_scene({ act }) {
    ui.selected_sec=act.sec;
    saveUiStateSync();scheduleRender();
  },

  mix_layout() {
    ui.mix_rows=!ui.mix_rows;
    scheduleRender();
  },

  sound_layout() {
    ui.sound_rows = !ui.sound_rows;
    scheduleRender();
  },

  set_tab({ act, s }) {
    const nextTab = (act.tab === 'lanes' || act.tab === 'ops' || act.tab === 'sound' || act.tab === 'mix') ? act.tab : 'arrange';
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
    saveUiStateSync();
    scheduleRender();
  },

  set_row_view({ act, s }) {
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
  },

  toggle_row_sound({ act, s }) {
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
  },

  select_active_track({ act, s }) {
    const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
    if (ui.active_track !== ti) { ui.active_track = ti; saveUiStateSync(); scheduleRender(); }
  },

  select_active_track_sel({ el, s }) {
    ui.active_track = clamp(Math.round(Number(el.value)), 0, Math.max(0, s.tracks.length - 1));
    saveUiStateSync();
    scheduleRender();
  },

  kbd_oct_delta({ act }) {
    ui.kbd_oct = clamp((ui.kbd_oct || 2) + (act.delta || 0), 1, 3);
    saveUiStateSync();
    scheduleRender();
  },

  toggle_kbd() {
    ui.kbd_open = !ui.kbd_open;
    saveUiStateSync();
    scheduleRender();
  },

  // Permanent Transitions Row
  open_trans_pop({ act, el }) {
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
  },

  close_trans_pop() { ui.trans_pop = null; scheduleRender(); },

  set_section_trans({ act, el, s }) {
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
  },

  clear_section_trans({ act, s }) {
    if (!s.sections[act.sec]) return;
    Doc.dispatch([O.set(['sections', act.sec, 'transition'], null)], { label: 'CLEAR TRANSITION' });
    ui.trans_pop = null;
  },

  open_sound_tab({ act, s }) {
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

    saveUiStateSync();
    scheduleRender();
  },

  console_color({ act }) {
    const ops=[];
    if(act.enable!=null)ops.push(O.set(['mix','consoleOn'],act.enable?1:0));
    if(act.amount!=null)ops.push(O.set(['mix','consoleDrive'],clamp(act.amount,0,100)));
    const edit={label:'CONSOLE COLOR',merge:act.amount!=null?'mix:color':'mix:color-bypass'};
    if(act.quiet)dispatchQuiet(ops,edit);
    else {Doc.dispatch(ops,edit);scheduleRender();}
  },

  undo() { if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } },
  redo() { if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } },
  // Scenes
  add_scene({ s }) { insertSceneAt(s.sections.length ? ui.selected_sec + 1 : 0); },
  insert_scene({ act }) { insertSceneAt(act.at); },
  dup_scene({ act }) { duplicateScene(act.sec); },
  remove_scene({ act }) { removeScene(act.sec); },

  resize_scene_delta({ act, ev, s }) {
    const sec = s.sections[act.sec];
    if (sec) resizeScene(act.sec, (sec.bars || 4) + act.delta * (ev && ev.shiftKey ? 4 : 1));
  },

  // Key & Scale
  modulate_key({ el, s }) { modulateSong(Number(el.value), s.scale); },
  modulate_scale({ el, s }) { modulateSong(s.key || 0, el.value); },
  modulate_song({ act }) { modulateSong(act.key, act.scale); },

  frame_move({ act, s }) { const mv = H.frameMove(s, act.dir); modulateSong(mv.key, mv.scale);
  },

  // Tracks
  toggle_mute({ act, s }) {
    const tr = s.tracks[act.track];
    if (tr) {
      Doc.dispatch([O.set(['tracks', act.track, 'mute'], tr.mute ? 0 : 1)], { label: tr.mute ? 'UNMUTE' : 'MUTE' });
      if (M.flush) M.flush();
    }
  },

  toggle_solo({ act, s }) {
    const tr = s.tracks[act.track];
    if (tr) {
      Doc.dispatch([O.set(['tracks', act.track, 'solo'], tr.solo ? 0 : 1)], { label: tr.solo ? 'UNSOLO' : 'SOLO' });
      if (M.flush) M.flush();
    }
  },

  toggle_compact_all() {
    ui.compact_all = !ui.compact_all;
    ui.compact_rows = {};
    saveUiStateSync();
    scheduleRender();
  },

  toggle_row_compact({ act }) {
    const k = String(act.track);
    if (!ui.compact_rows) ui.compact_rows = {};
    const cur = ui.compact_rows[k] != null ? !!ui.compact_rows[k] : !!ui.compact_all;
    ui.compact_rows[k] = !cur;
    saveUiStateSync();
    scheduleRender();
  },

  toggle_machine_expanded() {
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
  },
});

onDrag({
  scene_move({ spec, e }) {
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
    trackMouse(onMove, onUp);
  },

  scene_resize({ spec, e }) {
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
      ui.scene_drag = null;
      scheduleRender();
    };
    trackMouse(onMove, onUp);
  },
});
