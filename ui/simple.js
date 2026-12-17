// STELLATE 88 — Simplified HTML Arrange + Chord Bar + Closable Note Editor
// Uses the real Stellate 88 WebAssembly audio engine (model.js + web-backend.js + bridge.js)
// and real schema-validated song document store (os/doc/*).
(function () {
'use strict';

const M = window.S88;
const O = window.S88Ops;
const E = window.S88Edits;
const Doc = window.S88Doc;
const H = window.S88Chords;

const TRACK_COLORS = ['#e06c75', '#e5a94c', '#57b887', '#5899e2', '#b07ce8', '#4cb8c4', '#e08b57', '#d86fa8'];
const SCENE_COLORS = ['#3b5998', '#2e7d62', '#8f5d2c', '#6a4899', '#386f85', '#8c4452', '#527337', '#7b5835'];
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const QUALS = [
  ['MAJ', 'Maj'], ['MIN', 'Min'], ['7', '7'], ['MAJ7', 'Maj7'], ['M7', 'm7'],
  ['DIM', 'dim'], ['SUS4', 'sus4'], ['SUS2', 'sus2'], ['AUG', 'aug'], ['6', '6'],
];
const BEAT_OPTS = [2, 4, 8];
const BAR_W = 112;
const STEP_W = 28;
const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

const ui = {
  ready: false,
  selectedSec: 0,
  /** @type {{ sec: number, track: number, pat: number } | null} */
  editor: null,
  /** @type {{ sec: number, progIdx: number, chordIdx: number | null, root: string, q: string, beats: number, x: number, y: number } | null} */
  chordPop: null,
};

const appEl = document.getElementById('app');

function song() {
  return M.song;
}

function isPlaying() {
  return !!(M.transport && M.transport.playing);
}

function trackColor(ti) {
  return TRACK_COLORS[ti % TRACK_COLORS.length];
}

function sceneColor(sc, idx) {
  if (sc && sc.color && /^t(\d+)$/.test(sc.color)) {
    return SCENE_COLORS[Number(sc.color.slice(1)) % SCENE_COLORS.length];
  }
  return SCENE_COLORS[idx % SCENE_COLORS.length];
}

function progIndexOfScene(s, sc) {
  if (!s.progs || !s.progs.length) return 0;
  const idx = s.progs.findIndex(p => p && sc && p.id === sc.prog);
  return idx >= 0 ? idx : 0;
}

function syncChordTextOps(s0, ops) {
  const s1 = O.applyAll(s0, ops);
  const first = s1.progs && s1.progs[0];
  if (!first) return ops;
  const text = H.toText(first.chords);
  const bars = Math.max(1, Math.min(16, Math.round(((first.chords[0] || {}).beats || 8) / 4)));
  if (s1.prog && s1.prog.text === text && s1.prog.bars === bars) return ops;
  return ops.concat([O.set(['prog'], { text, bars })]);
}

function previewNote(track, midi, ms = 220) {
  try {
    if (M.start) M.start();
    if (M.noteOn) M.noteOn(track, midi, 104);
    setTimeout(() => { try { if (M.noteOff) M.noteOff(track, midi); } catch (e) {} }, ms);
  } catch (e) {}
}

function previewChord(ch) {
  const s = song();
  const track = Math.max(0, s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4));
  const notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
  try {
    if (M.start) M.start();
    notes.forEach(n => { if (M.noteOn) M.noteOn(track, n, 92); });
    setTimeout(() => {
      notes.forEach(n => { try { if (M.noteOff) M.noteOff(track, n); } catch (e) {} });
    }, 360);
  } catch (e) {}
}

// ======================================================================= ACTIONS
function togglePlay() {
  if (!ui.ready) return;
  try { if (M.start) M.start(); } catch (e) {}
  if (isPlaying()) {
    M.stop();
  } else {
    if (M.transport && M.setTransport) M.setTransport({ mode: 'SONG' });
    M.play();
  }
  render();
}

function addScene() {
  const s = song();
  const k = Math.min(ui.selectedSec, Math.max(0, s.sections.length - 1));
  let ops = [];
  if (s.sections.length > 0 && E.copySection) {
    ops = E.copySection(s, k);
  } else {
    const id = E.newSceneId(s);
    const pats = s.tracks.map(() => -1);
    const sc = { id, name: 'SCENE ' + (s.scenes.length + 1), color: 't' + (s.scenes.length % 8), pats };
    ops = [O.insert(['scenes'], s.scenes.length, sc), O.insert(['sections'], s.sections.length, { scene: id, bars: 4 })];
  }
  if (ops.length && Doc.dispatch(ops, { label: 'ADD SCENE' })) {
    ui.selectedSec = Math.min(s.sections.length, k + 1);
    render();
  }
}

function removeScene(secIdx) {
  const s = song();
  if (s.sections.length <= 1) return;
  if (Doc.dispatch(E.removeSection(s, secIdx), { label: 'REMOVE SCENE' })) {
    if (ui.editor && ui.editor.sec === secIdx) ui.editor = null;
    else if (ui.editor && ui.editor.sec > secIdx) ui.editor.sec -= 1;
    ui.selectedSec = Math.max(0, Math.min(ui.selectedSec, song().sections.length - 1));
    render();
  }
}

function locateBar(bar) {
  if (M.locate) M.locate({ bar });
  const hit = E.sectionAt(song(), bar);
  if (hit) ui.selectedSec = hit.k;
  render();
}

function openCellEditor(secIdx, trackIdx) {
  const s = song();
  const sec = s.sections[secIdx];
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  if (!sec || !sc || !tr || tr.mode === 4) return;

  let patIdx = sc.pats[trackIdx];
  if (patIdx == null || patIdx < 0 || !tr.patterns[patIdx]) {
    // Empty track cell: create a new pattern sized to this scene and attach it
    const patLen = Math.max(16, Math.min(64, (sec.bars || 4) * 16));
    const name = E.nextPatternName(tr);
    const newIdx = tr.patterns.length;
    const ops = E.addPattern(s, trackIdx, name, patLen);
    const sAfterAdd = O.applyAll(s, ops);
    const assignOps = E.setCell(sAfterAdd, secIdx, trackIdx, newIdx, false);
    if (!Doc.dispatch(ops.concat(assignOps), { label: 'NEW PATTERN' })) return;
    patIdx = newIdx;
  }

  ui.selectedSec = secIdx;
  ui.chordPop = null;
  ui.editor = { sec: secIdx, track: trackIdx, pat: patIdx };
  render();
  // Scroll piano roll cleanly to middle notes on open
  requestAnimationFrame(() => {
    const body = document.querySelector('.ne-body');
    if (body && tr.mode !== 3) {
      const targetRow = body.querySelector('.ne-row[data-midi="64"]') || body.querySelector('.ne-row[data-midi="60"]');
      if (targetRow) body.scrollTop = Math.max(0, targetRow.offsetTop - body.clientHeight * 0.42);
    }
  });
}

function closeEditor() {
  if (!ui.editor) return;
  ui.editor = null;
  render();
}

function openChordPopover(secIdx, chordIdx, anchorRect) {
  const s = song();
  const sc = E.sceneOf(s, secIdx);
  const pIdx = progIndexOfScene(s, sc);
  const pr = s.progs[pIdx];
  const existing = chordIdx != null && pr && pr.chords[chordIdx] ? pr.chords[chordIdx] : null;
  let root = 'C', q = 'MAJ', beats = 4;
  if (existing) {
    const pcs = M.chordPcs(existing, s.key || 0, s.scale || 'MAJOR');
    root = existing.root || (pcs ? ROOTS[pcs.root % 12] : 'C');
    q = existing.q || 'MAJ';
    beats = existing.beats || 4;
  } else {
    const triads = H.scaleTriads ? H.scaleTriads(s) : [];
    if (triads[0]) { root = triads[0].root; q = triads[0].q; }
  }
  const x = Math.max(12, Math.min(window.innerWidth - 356, anchorRect.left));
  const y = Math.max(12, Math.min(window.innerHeight - 310, anchorRect.bottom + 6));
  ui.selectedSec = secIdx;
  ui.chordPop = { sec: secIdx, progIdx: pIdx, chordIdx, root, q, beats, x, y };
  render();
}

function saveChordFromPopover(insertNew) {
  const pop = ui.chordPop;
  if (!pop) return;
  const s = song();
  const pr = s.progs[pop.progIdx];
  if (!pr) return;
  const chordObj = { root: pop.root, q: pop.q, inv: 0, beats: pop.beats };
  let ops;
  if (!insertNew && pop.chordIdx != null && pr.chords[pop.chordIdx]) {
    ops = [O.set(['progs', pop.progIdx, 'chords', pop.chordIdx], chordObj)];
  } else {
    const at = pop.chordIdx != null ? pop.chordIdx + 1 : pr.chords.length;
    ops = [O.insert(['progs', pop.progIdx, 'chords'], at, chordObj)];
  }
  ops = syncChordTextOps(s, ops);
  if (Doc.dispatch(ops, { label: insertNew ? 'ADD CHORD' : 'EDIT CHORD' })) {
    previewChord(chordObj);
    ui.chordPop = null;
    render();
  }
}

function deleteChordFromPopover() {
  const pop = ui.chordPop;
  if (!pop || pop.chordIdx == null) return;
  const s = song();
  const pr = s.progs[pop.progIdx];
  if (!pr || !pr.chords[pop.chordIdx]) return;
  const ops = syncChordTextOps(s, [O.remove(['progs', pop.progIdx, 'chords'], pop.chordIdx)]);
  if (Doc.dispatch(ops, { label: 'DELETE CHORD' })) {
    ui.chordPop = null;
    render();
  }
}

function toggleNote(trackIdx, patIdx, step, pitch, defaultLen) {
  const s = song();
  const pat = s.tracks[trackIdx] && s.tracks[trackIdx].patterns[patIdx];
  if (!pat) return;
  const existingIdx = pat.notes.findIndex(nt => nt.n === pitch && step >= nt.s && step < nt.s + (nt.l || 1));
  if (existingIdx >= 0) {
    Doc.dispatch(E.removeNotes(s, trackIdx, patIdx, [existingIdx]), { label: 'DELETE NOTE' });
  } else {
    const maxLen = Math.max(1, pat.len - step);
    const len = Math.min(defaultLen, maxLen);
    const note = { s: step, n: pitch, l: len, v: 104 };
    if (Doc.dispatch(E.addNotes(s, trackIdx, patIdx, [note]), { label: 'ADD NOTE' })) {
      previewNote(trackIdx, pitch);
    }
  }
  render();
}

function resizeNote(trackIdx, patIdx, noteIdx, newLen) {
  const s = song();
  const pat = s.tracks[trackIdx] && s.tracks[trackIdx].patterns[patIdx];
  if (!pat || !pat.notes[noteIdx]) return;
  const nt = pat.notes[noteIdx];
  const clamped = Math.max(1, Math.min(pat.len - nt.s, newLen));
  if (clamped === (nt.l || 1)) return;
  Doc.dispatch(E.setNote(s, trackIdx, patIdx, noteIdx, { l: clamped }), { label: 'RESIZE NOTE', merge: 'resize:' + noteIdx });
  render();
}

// ======================================================================= RENDERING
function sectionStarts(s) {
  const starts = [];
  let b = 0;
  for (const sec of s.sections) {
    starts.push(b);
    b += (sec.bars || 4) * (sec.repeat || 1);
  }
  return { starts, totalBars: Math.max(b, 8) };
}

function renderClipNotes(pat, isDrums, sceneBars, color) {
  const wrap = document.createElement('div');
  wrap.className = 'clip-notes';
  if (!pat || !pat.notes || !pat.notes.length) return wrap;
  const totalSteps = Math.max(1, sceneBars * 16);
  const patLen = Math.max(1, pat.len || 16);
  let lo = Infinity, hi = -Infinity;
  for (const nt of pat.notes) {
    if (nt.s < patLen) {
      lo = Math.min(lo, nt.n);
      hi = Math.max(hi, nt.n);
    }
  }
  if (!Number.isFinite(lo)) return wrap;
  const span = Math.max(isDrums ? 7 : 12, hi - lo);
  for (const nt of pat.notes) {
    if (nt.s >= patLen) continue;
    const dur = Math.max(1, nt.l || 1);
    const yPct = isDrums
      ? ((nt.n % 8) / 8) * 86
      : (1 - (nt.n - lo) / span) * 84;
    for (let base = 0; base < totalSteps; base += patLen) {
      const startS = base + nt.s;
      if (startS >= totalSteps) break;
      const endS = Math.min(totalSteps, startS + dur);
      const el = document.createElement('div');
      el.className = 'clip-note';
      el.style.left = ((startS / totalSteps) * 100) + '%';
      el.style.width = Math.max(1.2, ((endS - startS) / totalSteps) * 100) + '%';
      el.style.top = yPct + '%';
      el.style.background = color;
      wrap.appendChild(el);
    }
  }
  return wrap;
}

function renderArrange(s) {
  const wrap = document.createElement('div');
  wrap.className = 'arrange-wrap';
  const timeline = document.createElement('div');
  timeline.className = 'timeline';
  const { starts, totalBars } = sectionStarts(s);
  const displayBars = Math.max(totalBars, 8);

  // 1. Bar Ruler
  const rulerRow = document.createElement('div');
  rulerRow.className = 'lane-row row-ruler';
  const rulerHead = document.createElement('div');
  rulerHead.className = 'lane-head label';
  rulerHead.textContent = 'Bars';
  const rulerBody = document.createElement('div');
  rulerBody.className = 'lane-body ruler-bars';
  for (let b = 0; b < displayBars; ++b) {
    const barEl = document.createElement('div');
    barEl.className = 'ruler-bar';
    barEl.textContent = String(b + 1);
    barEl.addEventListener('click', () => locateBar(b));
    rulerBody.appendChild(barEl);
  }
  rulerRow.append(rulerHead, rulerBody);
  timeline.appendChild(rulerRow);

  // 2. Scenes Lane
  const sceneRow = document.createElement('div');
  sceneRow.className = 'lane-row row-scenes';
  const sceneHead = document.createElement('div');
  sceneHead.className = 'lane-head label';
  sceneHead.textContent = 'Scenes';
  const sceneBody = document.createElement('div');
  sceneBody.className = 'lane-body';

  s.sections.forEach((sec, k) => {
    const sc = E.sceneOf(s, k) || { name: 'SCENE ' + (k + 1), pats: [] };
    const bars = (sec.bars || 4) * (sec.repeat || 1);
    const block = document.createElement('div');
    block.className = 'scene-block' + (k === ui.selectedSec ? ' selected' : '');
    block.style.width = (bars * BAR_W) + 'px';
    block.style.background = sceneColor(sc, k);

    const title = document.createElement('span');
    title.className = 'scene-title';
    title.textContent = (k + 1) + '  ' + (sc.name || 'SCENE');

    const meta = document.createElement('span');
    meta.className = 'scene-meta';
    const barsTxt = document.createElement('span');
    barsTxt.textContent = bars + 'b';
    meta.appendChild(barsTxt);

    if (s.sections.length > 1) {
      const del = document.createElement('button');
      del.className = 'scene-x';
      del.type = 'button';
      del.title = 'Remove scene';
      del.textContent = '×';
      del.addEventListener('click', e => { e.stopPropagation(); removeScene(k); });
      meta.appendChild(del);
    }

    block.append(title, meta);
    block.addEventListener('click', () => locateBar(starts[k]));
    sceneBody.appendChild(block);
  });

  sceneRow.append(sceneHead, sceneBody);
  timeline.appendChild(sceneRow);

  // 3. Chord Bar Lane
  const chordRow = document.createElement('div');
  chordRow.className = 'lane-row row-chords';
  const chordHead = document.createElement('div');
  chordHead.className = 'lane-head label';
  chordHead.textContent = 'Chords';
  const chordBody = document.createElement('div');
  chordBody.className = 'lane-body';

  s.sections.forEach((sec, k) => {
    const sc = E.sceneOf(s, k);
    const bars = (sec.bars || 4) * (sec.repeat || 1);
    const secW = bars * BAR_W;
    const pIdx = progIndexOfScene(s, sc);
    const pr = s.progs[pIdx] || { chords: [] };

    const secEl = document.createElement('div');
    secEl.className = 'chord-sec';
    secEl.style.width = secW + 'px';

    let usedBeats = 0;
    const maxBeats = bars * 4;
    if (pr.chords && pr.chords.length) {
      pr.chords.forEach((ch, ci) => {
        if (usedBeats >= maxBeats) return;
        const b = Math.min(ch.beats || 4, maxBeats - usedBeats);
        usedBeats += b;
        const chip = document.createElement('div');
        chip.className = 'chord-chip';
        chip.style.width = ((b / 4) * BAR_W) + 'px';
        chip.textContent = H && H.name ? H.name(ch, s) : (ch.root || ch.deg || 'I');
        chip.title = 'Click to edit or add chord';
        chip.addEventListener('click', e => {
          e.stopPropagation();
          openChordPopover(k, ci, chip.getBoundingClientRect());
        });
        secEl.appendChild(chip);
      });
    }

    if (usedBeats < maxBeats) {
      const rem = document.createElement('div');
      rem.className = 'chord-empty';
      rem.textContent = pr.chords && pr.chords.length ? '+' : '+ Add chord';
      rem.addEventListener('click', e => {
        e.stopPropagation();
        openChordPopover(k, null, rem.getBoundingClientRect());
      });
      secEl.appendChild(rem);
    }

    secEl.addEventListener('click', e => {
      openChordPopover(k, null, secEl.getBoundingClientRect());
    });
    chordBody.appendChild(secEl);
  });

  chordRow.append(chordHead, chordBody);
  timeline.appendChild(chordRow);

  // 4. Track Rows
  s.tracks.forEach((tr, ti) => {
    const row = document.createElement('div');
    row.className = 'lane-row row-track';

    const head = document.createElement('div');
    head.className = 'lane-head';
    const stripe = document.createElement('div');
    stripe.className = 'track-stripe';
    stripe.style.background = trackColor(ti);
    const name = document.createElement('div');
    name.className = 'track-name';
    name.textContent = tr.name || ('Track ' + (ti + 1));
    head.append(stripe, name);

    const body = document.createElement('div');
    body.className = 'lane-body';

    s.sections.forEach((sec, k) => {
      const sc = E.sceneOf(s, k) || { pats: [] };
      const bars = (sec.bars || 4) * (sec.repeat || 1);
      const patIdx = sc.pats[ti];
      const pat = patIdx != null && patIdx >= 0 ? tr.patterns[patIdx] : null;
      const isEditing = !!(ui.editor && ui.editor.sec === k && ui.editor.track === ti);

      const cell = document.createElement('div');
      cell.className = 'track-cell' + (isEditing ? ' editing' : '');
      cell.style.width = (bars * BAR_W) + 'px';
      cell.dataset.sec = String(k);
      cell.dataset.track = String(ti);
      cell.title = 'Double-click to edit notes';

      if (pat) {
        const box = document.createElement('div');
        box.className = 'clip-box';
        box.style.borderColor = trackColor(ti) + '66';
        const lbl = document.createElement('div');
        lbl.className = 'clip-label';
        lbl.textContent = pat.name || 'A';
        box.append(lbl, renderClipNotes(pat, tr.mode === 3, bars, trackColor(ti)));
        cell.appendChild(box);
      } else {
        const emp = document.createElement('div');
        emp.className = 'cell-empty';
        emp.textContent = 'Double-click to add notes';
        cell.appendChild(emp);
      }

      cell.addEventListener('dblclick', e => {
        e.preventDefault();
        e.stopPropagation();
        openCellEditor(k, ti);
      });
      body.appendChild(cell);
    });

    row.append(head, body);
    timeline.appendChild(row);
  });

  // Playhead overlay
  const ph = document.createElement('div');
  ph.className = 'playhead';
  ph.id = 'playhead';
  timeline.appendChild(ph);

  wrap.appendChild(timeline);
  return wrap;
}

function renderNoteEditor(s) {
  const ed = ui.editor;
  if (!ed) return null;
  const tr = s.tracks[ed.track];
  const sc = E.sceneOf(s, ed.sec);
  const pat = tr && tr.patterns[ed.pat];
  if (!tr || !pat) { ui.editor = null; return null; }

  const isDrums = tr.mode === 3;
  const steps = Math.max(16, pat.len || 16);
  const color = trackColor(ed.track);

  const panel = document.createElement('section');
  panel.className = 'note-editor';
  panel.setAttribute('aria-label', 'Note Editor');

  const head = document.createElement('div');
  head.className = 'ne-header';
  const title = document.createElement('div');
  title.className = 'ne-title';
  const dot = document.createElement('span');
  dot.className = 'track-stripe';
  dot.style.height = '14px';
  dot.style.background = color;
  const txt = document.createElement('span');
  txt.textContent = tr.name || ('Track ' + (ed.track + 1));
  const sub = document.createElement('span');
  sub.className = 'ne-sub';
  sub.textContent = '· Scene ' + (ed.sec + 1) + ' (' + ((sc && sc.name) || 'Scene') + ') · Pattern ' + (pat.name || 'A');
  title.append(dot, txt, sub);

  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn sm';
  closeBtn.type = 'button';
  closeBtn.textContent = 'Close';
  closeBtn.addEventListener('click', closeEditor);
  head.append(title, closeBtn);
  panel.appendChild(head);

  const body = document.createElement('div');
  body.className = 'ne-body';
  const grid = document.createElement('div');
  grid.className = 'ne-grid';

  // Step header
  const stepHead = document.createElement('div');
  stepHead.className = 'ne-step-head';
  const spacer = document.createElement('div');
  spacer.className = 'ne-key-spacer';
  stepHead.appendChild(spacer);
  for (let st = 0; st < steps; ++st) {
    const sEl = document.createElement('div');
    sEl.className = 'ne-step-num' + (st % 16 === 0 ? ' bar' : st % 4 === 0 ? ' beat' : '');
    sEl.textContent = st % 16 === 0 ? String(st / 16 + 1) : (st % 4 === 0 ? '·' : '');
    stepHead.appendChild(sEl);
  }
  grid.appendChild(stepHead);

  // Build rows: 8 pads for drums, or MIDI 84..36 (4 octaves) for pitched tracks
  const rows = [];
  if (isDrums) {
    for (let pad = 0; pad < 8; ++pad) {
      const k = tr.kit && tr.kit[pad];
      rows.push({ pitch: pad, label: (k && k.name) || ('PAD ' + (pad + 1)), black: false, isC: false });
    }
  } else {
    for (let midi = 84; midi >= 36; --midi) {
      const pc = midi % 12;
      rows.push({
        pitch: midi,
        label: M.noteName ? M.noteName(midi) : (ROOTS[pc] + (Math.floor(midi / 12) - 1)),
        black: BLACK_PCS.has(pc),
        isC: pc === 0,
      });
    }
  }

  for (const r of rows) {
    const rowEl = document.createElement('div');
    rowEl.className = 'ne-row' + (isDrums ? ' drum' : '') + (r.black ? ' black' : '') + (r.isC ? ' c-note' : '');
    rowEl.dataset.midi = String(r.pitch);

    const keyEl = document.createElement('div');
    keyEl.className = 'ne-key';
    keyEl.textContent = r.label;
    keyEl.addEventListener('mousedown', () => previewNote(ed.track, r.pitch));

    const cellsEl = document.createElement('div');
    cellsEl.className = 'ne-cells';
    for (let st = 0; st < steps; ++st) {
      const cell = document.createElement('div');
      cell.className = 'ne-cell' + (st % 16 === 0 ? ' bar' : st % 4 === 0 ? ' beat' : '');
      cell.dataset.step = String(st);
      cell.addEventListener('click', () => toggleNote(ed.track, ed.pat, st, r.pitch, isDrums ? 1 : 2));
      cellsEl.appendChild(cell);
    }

    // Draw existing notes on this pitch row
    pat.notes.forEach((nt, ni) => {
      if (nt.n !== r.pitch || nt.s >= steps) return;
      const dur = Math.max(1, Math.min(steps - nt.s, nt.l || 1));
      const noteEl = document.createElement('div');
      noteEl.className = 'ne-note';
      noteEl.style.left = (nt.s * STEP_W + 1) + 'px';
      noteEl.style.width = (dur * STEP_W - 2) + 'px';
      noteEl.style.background = color;
      noteEl.title = r.label + ' (click to remove, drag edge to resize)';
      noteEl.addEventListener('click', e => {
        e.stopPropagation();
        toggleNote(ed.track, ed.pat, nt.s, r.pitch, 1);
      });

      if (!isDrums) {
        const handle = document.createElement('div');
        handle.className = 'ne-note-resize';
        handle.addEventListener('click', e => e.stopPropagation());
        handle.addEventListener('mousedown', e => {
          e.stopPropagation();
          e.preventDefault();
          const x0 = e.clientX;
          const l0 = dur;
          const onMove = mv => {
            const delta = Math.round((mv.clientX - x0) / STEP_W);
            resizeNote(ed.track, ed.pat, ni, l0 + delta);
          };
          const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        });
        noteEl.appendChild(handle);
      }

      cellsEl.appendChild(noteEl);
    });

    rowEl.append(keyEl, cellsEl);
    grid.appendChild(rowEl);
  }

  body.appendChild(grid);
  panel.appendChild(body);
  return panel;
}

function renderChordPopover(s) {
  const pop = ui.chordPop;
  if (!pop) return null;

  const frag = document.createDocumentFragment();
  const backdrop = document.createElement('div');
  backdrop.className = 'popover-backdrop';
  backdrop.addEventListener('click', () => { ui.chordPop = null; render(); });

  const box = document.createElement('div');
  box.className = 'chord-popover';
  box.style.left = pop.x + 'px';
  box.style.top = pop.y + 'px';

  const head = document.createElement('div');
  head.className = 'pop-head';
  const title = document.createElement('span');
  title.textContent = (pop.chordIdx != null ? 'Chord' : 'Add Chord') + ' — ' + (H && H.name ? H.name({ root: pop.root, q: pop.q, beats: pop.beats }, s) : (pop.root + ' ' + pop.q));
  const close = document.createElement('button');
  close.className = 'btn sm';
  close.type = 'button';
  close.textContent = '×';
  close.addEventListener('click', () => { ui.chordPop = null; render(); });
  head.append(title, close);
  box.appendChild(head);

  // Diatonic in-key shortcuts
  const triads = H && H.scaleTriads ? H.scaleTriads(s) : [];
  if (triads.length) {
    const lbl = document.createElement('div');
    lbl.className = 'pop-section-label';
    lbl.textContent = 'In Key';
    const grid = document.createElement('div');
    grid.className = 'chip-grid diatonic';
    triads.forEach(tr => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (pop.root === tr.root && pop.q === tr.q ? ' active' : '');
      btn.textContent = H.name ? H.name({ root: tr.root, q: tr.q, beats: pop.beats }, s) : tr.root;
      btn.addEventListener('click', () => {
        pop.root = tr.root;
        pop.q = tr.q;
        previewChord({ root: pop.root, q: pop.q, beats: pop.beats });
        render();
      });
      grid.appendChild(btn);
    });
    box.append(lbl, grid);
  }

  // All 12 Roots
  const rLbl = document.createElement('div');
  rLbl.className = 'pop-section-label';
  rLbl.textContent = 'Root';
  const rGrid = document.createElement('div');
  rGrid.className = 'chip-grid';
  ROOTS.forEach(rt => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn' + (pop.root === rt ? ' active' : '');
    btn.textContent = rt;
    btn.addEventListener('click', () => {
      pop.root = rt;
      previewChord({ root: pop.root, q: pop.q, beats: pop.beats });
      render();
    });
    rGrid.appendChild(btn);
  });
  box.append(rLbl, rGrid);

  // Quality & Beats
  const qLbl = document.createElement('div');
  qLbl.className = 'pop-section-label';
  qLbl.textContent = 'Quality & Length';
  const qRow = document.createElement('div');
  qRow.className = 'chip-grid quals';
  QUALS.forEach(([ql, label]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn' + (pop.q === ql ? ' active' : '');
    btn.textContent = label;
    btn.addEventListener('click', () => {
      pop.q = ql;
      previewChord({ root: pop.root, q: pop.q, beats: pop.beats });
      render();
    });
    qRow.appendChild(btn);
  });
  const bRow = document.createElement('div');
  bRow.className = 'pop-row';
  BEAT_OPTS.forEach(bt => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn' + (pop.beats === bt ? ' active' : '');
    btn.textContent = bt + ' beats';
    btn.addEventListener('click', () => { pop.beats = bt; render(); });
    bRow.appendChild(btn);
  });
  box.append(qLbl, qRow, bRow);

  // Actions
  const acts = document.createElement('div');
  acts.className = 'pop-actions';
  const leftActs = document.createElement('div');
  leftActs.className = 'pop-row';
  if (pop.chordIdx != null) {
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn sm danger';
    del.textContent = 'Delete';
    del.addEventListener('click', deleteChordFromPopover);
    leftActs.appendChild(del);
  }
  const rightActs = document.createElement('div');
  rightActs.className = 'pop-row';
  if (pop.chordIdx != null) {
    const addAfter = document.createElement('button');
    addAfter.type = 'button';
    addAfter.className = 'btn sm';
    addAfter.textContent = '+ Insert After';
    addAfter.addEventListener('click', () => saveChordFromPopover(true));
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn sm primary';
    save.textContent = 'Update';
    save.addEventListener('click', () => saveChordFromPopover(false));
    rightActs.append(addAfter, save);
  } else {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'btn sm primary';
    add.textContent = 'Add Chord';
    add.addEventListener('click', () => saveChordFromPopover(true));
    rightActs.appendChild(add);
  }
  acts.append(leftActs, rightActs);
  box.appendChild(acts);

  frag.append(backdrop, box);
  return frag;
}

function render() {
  if (!appEl) return;
  if (!ui.ready || !song()) {
    appEl.innerHTML = '<div class="loading">Starting Stellate 88…</div>';
    return;
  }

  // Preserve scroll positions across re-renders
  const oldArr = appEl.querySelector('.arrange-wrap');
  const oldNe = appEl.querySelector('.ne-body');
  const arrScroll = oldArr ? { l: oldArr.scrollLeft, t: oldArr.scrollTop } : null;
  const neScroll = oldNe ? { l: oldNe.scrollLeft, t: oldNe.scrollTop } : null;

  const s = song();
  appEl.innerHTML = '';

  // Minimal Top Bar: Play/Stop + Add Scene ONLY
  const bar = document.createElement('header');
  bar.className = 'topbar';
  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'btn' + (isPlaying() ? ' playing' : ' primary');
  playBtn.textContent = isPlaying() ? 'Stop' : 'Play';
  playBtn.addEventListener('click', togglePlay);

  const addSceneBtn = document.createElement('button');
  addSceneBtn.type = 'button';
  addSceneBtn.className = 'btn';
  addSceneBtn.textContent = '+ Scene';
  addSceneBtn.addEventListener('click', addScene);

  bar.append(playBtn, addSceneBtn);
  appEl.appendChild(bar);

  const arrange = renderArrange(s);
  appEl.appendChild(arrange);

  const editor = renderNoteEditor(s);
  if (editor) appEl.appendChild(editor);

  const pop = renderChordPopover(s);
  if (pop) appEl.appendChild(pop);

  if (arrScroll) { arrange.scrollLeft = arrScroll.l; arrange.scrollTop = arrScroll.t; }
  const newNe = appEl.querySelector('.ne-body');
  if (newNe && neScroll) { newNe.scrollLeft = neScroll.l; newNe.scrollTop = neScroll.t; }
}

// ======================================================================= PLAYHEAD LOOP & KEYS
let lastStepHighlight = -1;
function tick() {
  if (ui.ready && song()) {
    const ph = document.getElementById('playhead');
    if (isPlaying()) {
      const steps = M.heardSteps ? M.heardSteps() : 0;
      const barPos = steps / 16;
      if (ph) {
        ph.style.display = 'block';
        ph.style.left = (168 + barPos * BAR_W) + 'px';
      }
      if (ui.editor) {
        const tr = song().tracks[ui.editor.track];
        const pat = tr && tr.patterns[ui.editor.pat];
        const patLen = (pat && pat.len) || 16;
        const curStep = Math.floor(steps) % patLen;
        if (curStep !== lastStepHighlight) {
          document.querySelectorAll('.ne-cell.playing-step').forEach(el => el.classList.remove('playing-step'));
          document.querySelectorAll('.ne-cell[data-step="' + curStep + '"]').forEach(el => el.classList.add('playing-step'));
          lastStepHighlight = curStep;
        }
      }
    } else {
      if (ph) ph.style.display = 'none';
      if (lastStepHighlight >= 0) {
        document.querySelectorAll('.ne-cell.playing-step').forEach(el => el.classList.remove('playing-step'));
        lastStepHighlight = -1;
      }
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
  if (e.key === 'Escape') {
    if (ui.chordPop) { ui.chordPop = null; render(); }
    else if (ui.editor) { closeEditor(); }
    return;
  }
  if (e.key === ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    togglePlay();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) { if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); render(); } }
    else { if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); render(); } }
  }
});

// ======================================================================= BOOT
async function boot() {
  render();
  await M.ready;
  Doc.load(M.song);
  Doc.listeners.push(() => render());
  ui.ready = true;
  render();
  requestAnimationFrame(tick);
}

window.S88Simple = { ui, render, addScene, openCellEditor, closeEditor, openChordPopover, togglePlay };
void boot();
})();
