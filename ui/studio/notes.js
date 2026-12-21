// The note editor: a cell of the arrangement, its pattern and its notes.

import { clamp, clone, Doc, E, M, mod, O, song, STEP_W } from './base.js';
import { ui, wbRuntime } from './state.js';
import { on, onDrag, trackMouse } from './actions.js';
import { previewNote, stopChordLoop } from './transport.js';
import { dispatchQuiet } from './document.js';
import { resumeGuideFromSubEditor } from './guide.js';
import { scheduleRender } from './render.js';

export function hydrateNoteEditorStaff() {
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

export function openCellEditor(secIdx, trackIdx, forceNew = false, explicitPatIdx = null) {
  const s = song();
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  if (!sc || !tr) return;
  ui.cell_pop = null;
  stopChordLoop(false);
  ui.chord_pop = null;

  let patIdx = -1;
  if (!forceNew) {
    const cand = explicitPatIdx != null ? explicitPatIdx : sc.pats[trackIdx];
    if (cand != null && cand >= 0 && tr.patterns[cand]) patIdx = cand;
  }
  ui.selected_sec = secIdx;
  ui.editor = { sec: secIdx, track: trackIdx, pat: patIdx, draft_len: 16, tool: 'draw', adj_mode: 'v', sel: [], sel_sub: 0, just_opened: true };
  scheduleRender();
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

on({
  // Cell Picker & Note Editor
  open_cell_picker({ act, el }) {
    const rect = el.getBoundingClientRect();
    ui.editor = null; ui.chord_pop = null; stopChordLoop(false);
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
  },

  close_cell_picker() { ui.cell_pop = null; scheduleRender(); },

  assign_cell_pattern({ act, s }) {
    const ops = E.setCell(s, act.sec, act.track, act.pat, false);
    if (ops.length) Doc.dispatch(ops, { label: act.pat < 0 ? 'CLEAR SLOT' : 'SET PATTERN' });
    ui.cell_pop = null;
    scheduleRender();
  },

  assign_and_edit_pattern({ act, s }) {
    const sc = E.sceneOf(s, act.sec);
    if (sc && sc.pats[act.track] !== act.pat) {
      const ops = E.setCell(s, act.sec, act.track, act.pat, false);
      if (ops.length) Doc.dispatch(ops, { label: 'SET PATTERN' });
    }
    openCellEditor(act.sec, act.track, false, act.pat);
  },

  copy_cell_and_edit({ act, s }) {
    const ops = E.copyCell(s, act.sec, act.track);
    if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE PATTERN' })) {
      const sc2 = E.sceneOf(song(), act.sec);
      openCellEditor(act.sec, act.track, false, sc2 ? sc2.pats[act.track] : null);
    }
  },

  open_cell_editor({ act }) { openCellEditor(act.sec, act.track, !!act.force_new, act.pat != null ? act.pat : null); },

  async close_editor() {
    ui.editor = null;
    if (ui.guide && ui.guide.suspended) await resumeGuideFromSubEditor();
    else scheduleRender();
  },

  ne_apply_pattern({ el, s }) {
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
  },

  ne_dup_pattern({ s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.copyCell(s, ui.editor.sec, ui.editor.track);
    if (ops.length && Doc.dispatch(ops, { label: 'DUPLICATE PATTERN' })) {
      const sc2 = E.sceneOf(song(), ui.editor.sec);
      ui.editor.pat = sc2 ? sc2.pats[ui.editor.track] : ui.editor.pat;
      ui.editor.sel = [];
      scheduleRender();
    }
  },

  ne_set_tool({ act }) {
    if (ui.editor) {
      ui.editor.tool = act.tool || 'draw';
      scheduleRender();
    }
  },

  ne_del_note_idx({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const idx = Number(act.idx);
    const ops = E.removeNotes(s, ui.editor.track, ui.editor.pat, [idx]);
    if (ops.length) Doc.dispatch(ops, { label: 'REMOVE NOTE' });
    ui.editor.sel = (ui.editor.sel || []).filter(i => i !== idx).map(i => (i > idx ? i - 1 : i));
    scheduleRender();
  },

  ne_del_selected({ s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const sel = (ui.editor.sel || []).slice();
    if (!sel.length) return;
    const ops = E.removeNotes(s, ui.editor.track, ui.editor.pat, sel);
    if (ops.length) Doc.dispatch(ops, { label: 'DELETE NOTES' });
    ui.editor.sel = [];
    scheduleRender();
  },

  ne_transpose({ act, s }) {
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
  },

  ne_nudge({ act, s }) {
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
  },

  ne_split({ s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const tr = s.tracks[ui.editor.track];
    const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
    if (!pat || !pat.notes.length) return;
    const target = (ui.editor.sel && ui.editor.sel.length)
      ? ui.editor.sel.filter(i => i >= 0 && i < pat.notes.length)
      : pat.notes.map((_, i) => i);
    const ops = E.splitNotes(s, ui.editor.track, ui.editor.pat, target, 2);
    if (ops.length) Doc.dispatch(ops, { label: 'SPLIT NOTES' });
  },

  ne_join({ s }) {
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
  },

  ne_dup_notes({ s }) {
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
  },

  ne_clear_pattern({ s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.clearPattern(s, ui.editor.track, ui.editor.pat);
    if (ops.length) Doc.dispatch(ops, { label: 'CLEAR PATTERN' });
    ui.editor.sel = [];
    ui.editor.sel_sub = 0;
    scheduleRender();
  },

  ne_sub_pick({ act }) {
    if (ui.editor) {
      ui.editor.sel_sub = Math.max(0, Number(act.sub_idx || 0));
      scheduleRender();
    }
  },

  ne_sub_show({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.showVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx);
    if (ops.length) Doc.dispatch(ops, { label: 'SHOW SUB VARIANT' });
    ui.editor.sel = [];
    scheduleRender();
  },

  ne_sub_add_var({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.addVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, !!act.dup);
    if (ops.length) Doc.dispatch(ops, { label: act.dup ? 'DUPLICATE SUB VARIANT' : 'ADD SUB VARIANT' });
    ui.editor.sel = [];
    scheduleRender();
  },

  ne_sub_del_var({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.removeVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx);
    if (ops.length) Doc.dispatch(ops, { label: 'DELETE SUB VARIANT' });
    ui.editor.sel = [];
    scheduleRender();
  },

  ne_sub_move_var({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.moveVariant(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.from, act.to);
    if (ops.length) Doc.dispatch(ops, { label: 'REORDER SUB VARIANT' });
    scheduleRender();
  },

  ne_sub_rep({ act, el, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const v = clamp(Math.round(Number(el.value)), 1, 16);
    const ops = E.setRepeat(s, ui.editor.track, ui.editor.pat, act.sub_idx, act.var_idx, v);
    if (ops.length) {
      if (act.quiet) dispatchQuiet(ops, { label: 'SUB REPEATS', merge: 'subrep:' + act.sub_idx + ':' + act.var_idx });
      else Doc.dispatch(ops, { label: 'SUB REPEATS', merge: 'subrep:' + act.sub_idx + ':' + act.var_idx });
    }
  },

  ne_sub_dissolve({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ops = E.dissolveSub(s, ui.editor.track, ui.editor.pat, act.sub_idx);
    if (ops.length) Doc.dispatch(ops, { label: 'DISSOLVE SUB' });
    ui.editor.sel_sub = Math.max(0, (ui.editor.sel_sub || 0) - 1);
    scheduleRender();
  },

  ne_sub_from_sel({ s }) {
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
  },

  ne_set_adj_mode({ act }) {
    if (ui.editor) {
      ui.editor.adj_mode = act.mode || 'v';
      scheduleRender();
    }
  },

  ne_adj_preset({ act, s }) {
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
  },

  set_editor_len({ el, s }) {
    if (!ui.editor) return;
    const steps = clamp(Number(el.value), 16, 64);
    if (ui.editor.pat < 0) { ui.editor.draft_len = steps; scheduleRender(); return; }
    const ops = E.setPatternLength(s, ui.editor.track, ui.editor.pat, steps);
    if (ops.length) Doc.dispatch(ops, { label: 'PATTERN LENGTH' });
  },

  ne_toggle_staff() {
    if (!ui.editor) return;
    ui.editor.view = ui.editor.view === 'staff' ? 'roll' : 'staff';
    scheduleRender();
  },

  ne_export_svg() {
    if (!wbRuntime.lastSvg) return;
    const blob = new Blob([wbRuntime.lastSvg], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'stellate-score.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
});

onDrag({
  note_adj({ el, spec, e }) {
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
      if (changed) {
        Doc.dispatch([O.set(['tracks', spec.track, 'patterns', spec.pat, 'notes'], clone(workingNotes))], {
          label: 'NOTE ' + mode.toUpperCase(),
          merge: dragId,
        });
        if (M.flush) M.flush();
        scheduleRender();
      }
    };
    trackMouse(onMove, onUp);
  },

  note_resize({ spec, e }) {
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const onMove = mv => resizeNote(spec.track, spec.pat, spec.note_idx, spec.len0 + Math.round((mv.clientX - x0) / STEP_W));
    const onUp = () => {
    };
    trackMouse(onMove, onUp);
  },

  note_move({ el, spec, e }) {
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
      noteEls.forEach(ne => {
        ne.classList.remove('dragging');
        ne.style.transform = '';
      });
      if (moved && (curDS !== 0 || curDP !== 0)) {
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
      scheduleRender();
    };
    trackMouse(onMove, onUp);
  },

  ne_grid({ el, spec, e }) {
    if (e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('.ne-key, .ne-step-head, .ne-note, .ne-sub-tag')) return;
    const ed = ui.editor;
    if (!ed) return;
    e.preventDefault();
    const keyW = 78;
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
      trackMouse(onMove, onUp);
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
      trackMouse(onMove, onUp);
      return;
    }
  },
});
