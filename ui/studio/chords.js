// Chords: the progression, and the circle of fifths that edits it.

import { clamp, clone, Doc, E, H, M, mod, O, song, SPL } from './base.js';
import { live, ui } from './state.js';
import { dispatchAction, on, onDrag, trackMouse } from './actions.js';
import { previewChord, stopChordLoop, toggleChordLoop } from './transport.js';
import { modulateSong } from './scenes.js';
import { resumeGuideFromSubEditor } from './guide.js';
import { resumeProFromCof } from './pro.js';
import { scheduleRender } from './render.js';

let lastDotClick = { progIdx: -1, idx: -1, time: 0 };

export function syncChordTextOps(s0, ops) {
  const s1 = O.applyAll(s0, ops);
  const first = s1.progs && s1.progs[0];
  if (!first) return ops;
  const text = H.toText(first.chords);
  const bars = clamp(Math.round(((first.chords[0] || {}).beats || 8) / 4), 1, 16);
  if (s1.prog && s1.prog.text === text && s1.prog.bars === bars) return ops;
  return ops.concat([O.set(['prog'], { text, bars })]);
}

export function chordLetters(ch, s) {
  const pc = M.chordPcs ? M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR') : null;
  const names = H.rootNames ? H.rootNames(s, ch.root) : H.ROOTS;
  const root = pc ? names[pc.root] : (ch.root || 'C');
  const q = ch.q || (pc && pc.tones.includes(3) && !pc.tones.includes(4) ? 'MIN' : 'MAJ');
  return H.name({ root, q, inv: ch.inv, bass: ch.bass }, s);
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

function clientToSvg(svg, clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  return [
    ((clientX - rect.left) / Math.max(1, rect.width)) * 360,
    ((clientY - rect.top) / Math.max(1, rect.height)) * 360,
  ];
}

on({
  open_cof_click({ act, ev, el }) {
    if (live.cofClickTimer) clearTimeout(live.cofClickTimer);
    live.cofClickTimer = setTimeout(() => {
      live.cofClickTimer = null;
      dispatchAction({ do: 'open_cof', sec: act.sec, chord: act.chord }, ev, el);
    }, 210);
  },

  // Circle of Fifths
  open_cof({ act, s }) {
    const sc = E.sceneOf(s, act.sec);
    let progIdx = (s.progs || []).findIndex(p => p && sc && p.id === sc.prog);
    if (progIdx < 0) progIdx = 0;
    const pr = s.progs[progIdx];
    ui.cell_pop = null; ui.editor = null;
    ui.selected_sec = act.sec;
    const sel = act.chord >= 0 && pr && act.chord < pr.chords.length ? act.chord : (pr && pr.chords.length ? pr.chords.length - 1 : -1);
    ui.chord_pop = { sec: act.sec, prog_idx: progIdx, sel };
    scheduleRender();
  },

  async close_cof() {
    stopChordLoop(false);
    ui.chord_pop = null;
    ui.home_drag = null;
    if (ui.guide && ui.guide.suspended) await resumeGuideFromSubEditor();
    else if (ui.pro && ui.pro.suspended) await resumeProFromCof();
    else scheduleRender();
  },

  cof_assign_prog({ act, el, s }) {
    const pIdx = Number(el.value);
    const sc = E.sceneOf(s, act.sec);
    const pr = s.progs[pIdx];
    if (!sc || !pr) return;
    const scIdx = s.scenes.findIndex(x => x.id === sc.id);
    if (scIdx >= 0 && Doc.dispatch([O.set(['scenes', scIdx, 'prog'], pr.id)], { label: 'SCENE PROGRESSION' })) {
      if (ui.chord_pop) { ui.chord_pop.prog_idx = pIdx; ui.chord_pop.sel = pr.chords.length ? 0 : -1; }
    }
  },

  cof_fork_prog({ act, s }) {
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
  },

  cof_load_preset({ act, el, s }) {
    if (el.value === '') return;
    const ent = H.LIBRARY && H.LIBRARY[Number(el.value)];
    if (ent) setProgChords(act.prog_idx, H.fromText(ent.text, ent.bars || 1, s), 'LOAD PROGRESSION');
  },

  cof_toggle_loop({ act }) { toggleChordLoop(act.prog_idx); },

  cof_add_wedge({ act, s }) {
    const pr = s.progs[act.prog_idx];
    if (!pr) return;
    const a = H.latticeOf(act.pc - (s.key || 0));
    const ch = H.chordAt({ at: [a[0], a[1], act.z], beats: 4 }, s);
    const sel = ui.chord_pop ? ui.chord_pop.sel : -1;
    addChordAfter(act.prog_idx, sel >= 0 && sel < pr.chords.length ? sel : pr.chords.length - 1, ch);
  },

  cof_all_op({ act, s }) {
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
  },

  cof_one_op({ act, s }) {
    const pr = s.progs[act.prog_idx];
    const ch = pr && pr.chords[act.idx];
    if (!ch) return;
    const delta = { semi_dn: -1, semi_up: 1, fifth_dn: -7, fifth_up: 7 }[act.op];
    if (delta != null) updateChordAt(act.prog_idx, act.idx, H.transpose(ch, s, delta));
  },

  cof_walk({ act, s }) {
    const pr = s.progs[act.prog_idx];
    const ch = pr && pr.chords[act.idx];
    if (ch) addChordAfter(act.prog_idx, act.idx, H.walk(ch, s, act.move));
  },

  cof_add_suggestion({ act, s }) {
    const pr = s.progs[act.prog_idx];
    const ch = pr && pr.chords[act.idx];
    const sg = ch && H.suggest && H.suggest(ch, s)[act.sug];
    if (sg) addChordAfter(act.prog_idx, act.idx, sg);
  },

  cof_select_chord({ act, s }) {
    if (ui.chord_pop) ui.chord_pop.sel = act.idx;
    const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
    if (ch) previewChord(ch);
    scheduleRender();
  },

  cof_set_q({ act, el }) { updateChordAt(act.prog_idx, act.idx, { q: el.value }); },
  cof_set_inv({ act, el }) { updateChordAt(act.prog_idx, act.idx, { inv: Number(el.value) }); },

  cof_beats_delta({ act, ev, s }) {
    const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
    if (ch) updateChordAt(act.prog_idx, act.idx, { beats: clamp((ch.beats || 4) + act.delta * (ev && ev.shiftKey ? 2 : 1), 1, 64) }, 'CHORD LENGTH', null, false);
  },

  cof_wheel_beats({ act, ev, s }) {
    const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
    if (!ch) return;
    const nextB = clamp(Math.round((ch.beats || 4) + (ev.deltaY < 0 ? 2 : -2)), 1, 64);
    if (nextB !== ch.beats) updateChordAt(act.prog_idx, act.idx, { beats: nextB }, 'CHORD LENGTH', null, false);
  },

  cof_dup_chord({ act, s }) {
    const ch = s.progs[act.prog_idx] && s.progs[act.prog_idx].chords[act.idx];
    if (ch) addChordAfter(act.prog_idx, act.idx, clone(ch));
  },

  cof_remove_chord({ act }) { removeChordAt(act.prog_idx, act.idx); },

  cof_add_default({ act, s }) {
    const pr = s.progs[act.prog_idx];
    if (!pr) return;
    const sel = ui.chord_pop ? ui.chord_pop.sel : -1;
    const prev = sel >= 0 ? pr.chords[sel] : pr.chords[pr.chords.length - 1];
    const nextCh = prev ? (H.suggest(prev, s)[0] || { deg: 'I', q: H.diatonic('I', s), inv: 0, beats: 4 })
      : { deg: 'I', q: H.diatonic('I', s), inv: 0, beats: 4 };
    addChordAfter(act.prog_idx, sel >= 0 ? sel : pr.chords.length - 1, nextCh);
  },

  cof_clear({ act }) { setProgChords(act.prog_idx, [], 'CLEAR CHORDS'); },
});

onDrag({
  cof_row({ spec, e }) {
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
    trackMouse(onMove);
  },

  cof_dot({ spec, e }) {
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
    trackMouse(onMove, onUp);
  },

  cof_home({ e }) {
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
    trackMouse(onMove, onUp);
  },
});
