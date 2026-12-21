// Words on notes, and the voices that sing them.

import { clamp, clone, Doc, M, O, showToast, SPL } from './base.js';
import { getTrackSoundState, ui, voxLyricDrafts } from './state.js';
import { dispatchAction, on } from './actions.js';
import { previewNote } from './transport.js';
import { openCellEditor } from './notes.js';
import { scheduleRender } from './render.js';

export let neLyrFlowDraft = '';

function parseSingleNoteLyric(raw) {
  const txt = String(raw == null ? '' : raw).trim();
  if (!txt) return { w: '', ph: '' };
  if (txt.startsWith('/') && txt.endsWith('/') && txt.length >= 2) {
    return { w: '', ph: txt.slice(1, -1).trim().toUpperCase().slice(0, 64) };
  }
  return { w: txt.slice(0, 24), ph: '' };
}

function syncTrackLyricFromNotes(songObj, trackIdx, patOverrides) {
  const tr = songObj && songObj.tracks && songObj.tracks[trackIdx];
  if (!tr || !Array.isArray(tr.patterns)) return '';
  const pats = tr.patterns;
  const order = [];
  const addP = p => { if (p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
  for (const sec of (songObj.sections || [])) {
    const sc = songObj.scenes && songObj.scenes[sec.scene];
    if (sc && Array.isArray(sc.pats)) addP(sc.pats[trackIdx]);
  }
  addP(clamp(tr.cur || 0, 0, Math.max(0, pats.length - 1)));
  for (let pi = 0; pi < pats.length; pi++) addP(pi);
  const toks = [];
  for (const pIdx of order) {
    const notes = (patOverrides && patOverrides[pIdx]) || (pats[pIdx] && pats[pIdx].notes) || [];
    const steps = [...new Set(notes.map(n => n.s))].sort((a, b) => a - b);
    for (const stp of steps) {
      const top = notes.filter(n => n.s === stp).sort((a, b) => (b.n || 0) - (a.n || 0));
      const picked = top.find(n => (n.ph && n.ph !== '') || (n.w && n.w !== ''));
      if (picked) {
        toks.push(picked.ph ? ('/' + picked.ph + '/') : String(picked.w));
      }
    }
  }
  const joined = toks.join(' ').slice(0, 2000);
  voxLyricDrafts[trackIdx] = joined;
  return joined;
}

function neOrderedNoteIndices(pat) {
  if (!pat || !Array.isArray(pat.notes)) return [];
  const steps = Math.max(16, pat.len || 16);
  return pat.notes
    .map((nt, idx) => ({ idx, s: nt.s | 0, n: nt.n | 0 }))
    .filter(x => x.s < steps)
    .sort((a, b) => (a.s !== b.s ? a.s - b.s : b.n - a.n))
    .map(x => x.idx);
}

function focusNeLyricInput(noteIdx) {
  const tryFocus = (tries) => {
    const inp = document.querySelector(`.ne-lyr-inp[data-lyr-inp="${noteIdx}"]`);
    if (inp) {
      inp.focus();
      try { inp.select(); } catch (_) {}
      if (inp.scrollIntoView) inp.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (tries > 0) {
      setTimeout(() => tryFocus(tries - 1), 24);
    }
  };
  setTimeout(() => tryFocus(4), 16);
}

on({
  vox_open_note_lyrics({ act, s }) {
    const ti = clamp(Number(act.track) || 0, 0, Math.max(0, (s.tracks || []).length - 1));
    const tr = s.tracks && s.tracks[ti];
    if (!tr) return;
    let secIdx = (s.sections || []).findIndex(sec => {
      const sc = s.scenes && s.scenes[sec.scene];
      return sc && Array.isArray(sc.pats) && sc.pats[ti] != null && sc.pats[ti] >= 0;
    });
    if (secIdx < 0) secIdx = 0;
    const sc0 = s.sections && s.sections[secIdx] && s.scenes && s.scenes[s.sections[secIdx].scene];
    const patIdx = (sc0 && Array.isArray(sc0.pats) && sc0.pats[ti] >= 0) ? sc0.pats[ti] : (tr.cur || 0);
    openCellEditor(secIdx, ti, false, patIdx);
    if (ui.editor) ui.editor.adj_mode = 'w';
    scheduleRender();
  },

  ne_focus_note_lyric({ act }) {
    if (!ui.editor) return;
    ui.editor.sel = [act.idx];
    focusNeLyricInput(act.idx);
    document.querySelectorAll('.ne-lyr-pill').forEach(p => {
      p.classList.toggle('selected', Number(p.getAttribute('data-lyr-note')) === act.idx);
    });
  },

  ne_lyric_inp_focus({ act }) {
    if (!ui.editor) return;
    ui.editor.sel = [act.idx];
    document.querySelectorAll('.ne-note').forEach(n => {
      n.classList.toggle('selected', Number(n.getAttribute('data-note-idx')) === act.idx);
    });
    document.querySelectorAll('.ne-lyr-pill').forEach(p => {
      p.classList.toggle('selected', Number(p.getAttribute('data-lyr-note')) === act.idx);
    });
  },

  ne_lyric_inp_keydown({ act, ev, el }) {
    if (!ev) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      if (el && el.blur) el.blur();
      return;
    }
    const goNext = (ev.key === ' ' || ev.code === 'Space' || ev.key === 'Enter' || (ev.key === 'Tab' && !ev.shiftKey));
    const goPrev = (ev.key === 'Tab' && ev.shiftKey);
    if (goNext || goPrev) {
      ev.preventDefault();
      ev.stopPropagation();
      dispatchAction({ do: 'ne_set_note_lyric', idx: act.idx, advance: goNext ? 1 : -1 }, ev, el);
    }
  },

  ne_set_note_lyric({ act, el, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ti = ui.editor.track;
    const pIdx = ui.editor.pat;
    const tr = s.tracks && s.tracks[ti];
    const pat = tr && tr.patterns && tr.patterns[pIdx];
    if (!pat || !Array.isArray(pat.notes) || !pat.notes[act.idx]) return;
    const parsed = parseSingleNoteLyric(el ? el.value : '');
    const nextNotes = clone(pat.notes);
    const nt = nextNotes[act.idx];
    const prevW = nt.w || '';
    const prevPh = nt.ph || '';
    if (parsed.ph) { nt.ph = parsed.ph; delete nt.w; }
    else if (parsed.w) { nt.w = parsed.w; delete nt.ph; }
    else { delete nt.w; delete nt.ph; }
    const changed = (nt.w || '') !== prevW || (nt.ph || '') !== prevPh;
    if (changed) {
      const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
      Doc.dispatch([
        O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
        O.set(['tracks', ti, 'lyric'], synced),
      ], { label: parsed.w || parsed.ph ? ('LYRIC ' + (parsed.w || '/' + parsed.ph + '/')) : 'CLEAR NOTE LYRIC' });
    }
    if (act.advance) {
      const order = neOrderedNoteIndices(pat);
      const pos = order.indexOf(act.idx);
      if (pos >= 0) {
        const nxtPos = clamp(pos + act.advance, 0, order.length - 1);
        const nxtIdx = order[nxtPos];
        if (nxtIdx !== act.idx) {
          ui.editor.sel = [nxtIdx];
          focusNeLyricInput(nxtIdx);
        }
      }
    }
    if (changed) scheduleRender();
  },

  ne_lyr_flow_edit({ el }) {
    neLyrFlowDraft = el ? String(el.value || '') : '';
  },

  ne_lyr_flow_keydown({ ev, el }) {
    if (ev && ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      ev.stopPropagation();
      neLyrFlowDraft = el ? String(el.value || '') : '';
      dispatchAction({ do: 'ne_lyr_flow_apply' }, ev, el);
    } else if (ev && ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      if (el && el.blur) el.blur();
    }
  },

  async ne_lyr_flow_apply({ s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ti = ui.editor.track;
    const pIdx = ui.editor.pat;
    const tr = s.tracks && s.tracks[ti];
    const pat = tr && tr.patterns && tr.patterns[pIdx];
    const text = String(neLyrFlowDraft || '').trim();
    if (!tr || !pat || !Array.isArray(pat.notes) || !pat.notes.length || !text) return;
    let syls = [];
    try {
      if (M.call) {
        const res = await M.call('lyricSplit', text, tr.lang || 'EN');
        if (Array.isArray(res)) syls = res;
      }
    } catch (e) {}
    if (!syls.length) {
      for (const tok of text.split(/\s+/).filter(Boolean)) {
        const parts = tok.split('-').filter(Boolean);
        parts.forEach((p, idx) => syls.push({ w: p.toLowerCase() + (idx < parts.length - 1 || tok.endsWith('-') ? '-' : '') }));
      }
    }
    const nextNotes = clone(pat.notes);
    const byStep = [...new Set(nextNotes.map(n => n.s))].sort((a, b) => a - b);
    let startOnset = 0;
    if (Array.isArray(ui.editor.sel) && ui.editor.sel.length) {
      const firstSel = nextNotes[ui.editor.sel[0]];
      if (firstSel) {
        const idxAt = byStep.indexOf(firstSel.s);
        if (idxAt >= 0) startOnset = idxAt;
      }
    }
    let assigned = 0;
    for (let k = 0; k < syls.length && (startOnset + k) < byStep.length; k++) {
      const stp = byStep[startOnset + k];
      const onsetNotes = nextNotes.filter(n => n.s === stp).sort((a, b) => (b.n || 0) - (a.n || 0));
      const top = onsetNotes[0];
      const sy = syls[k];
      if (!top || !sy) continue;
      if (sy.ph) { top.ph = String(sy.ph).slice(0, 64); delete top.w; }
      else if (sy.w) { top.w = String(sy.w).slice(0, 24); delete top.ph; }
      assigned++;
    }
    const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
    neLyrFlowDraft = '';
    Doc.dispatch([
      O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
      O.set(['tracks', ti, 'lyric'], synced),
    ], { label: 'FLOW NOTE LYRICS' });
    showToast('Assigned ' + assigned + ' syllable(s) to notes');
    scheduleRender();
  },

  ne_lyr_set_sel({ act, s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ti = ui.editor.track;
    const pIdx = ui.editor.pat;
    const tr = s.tracks && s.tracks[ti];
    const pat = tr && tr.patterns && tr.patterns[pIdx];
    if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) return;
    const targets = (Array.isArray(ui.editor.sel) && ui.editor.sel.length)
      ? ui.editor.sel.filter(i => pat.notes[i])
      : [neOrderedNoteIndices(pat)[0]].filter(i => i != null && pat.notes[i]);
    if (!targets.length) return;
    const val = String(act.val || '-');
    const nextNotes = clone(pat.notes);
    targets.forEach(i => { nextNotes[i].w = val; delete nextNotes[i].ph; });
    const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
    Doc.dispatch([
      O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
      O.set(['tracks', ti, 'lyric'], synced),
    ], { label: val === '-' ? 'MELISMA (-)' : 'BREATH (_)' });
    scheduleRender();
  },

  ne_lyr_clear_pat({ s }) {
    if (!ui.editor || ui.editor.pat < 0) return;
    const ti = ui.editor.track;
    const pIdx = ui.editor.pat;
    const tr = s.tracks && s.tracks[ti];
    const pat = tr && tr.patterns && tr.patterns[pIdx];
    if (!pat || !Array.isArray(pat.notes)) return;
    const nextNotes = clone(pat.notes);
    nextNotes.forEach(nt => { delete nt.w; delete nt.ph; });
    const synced = syncTrackLyricFromNotes(s, ti, { [pIdx]: nextNotes });
    Doc.dispatch([
      O.set(['tracks', ti, 'patterns', pIdx, 'notes'], nextNotes),
      O.set(['tracks', ti, 'lyric'], synced),
    ], { label: 'CLEAR PATTERN LYRICS' });
    scheduleRender();
  },

  async vox_enable_track({ act, s }) {
    // Switch active Neural9 instance into Lyric VOX (coreA=7, coreB=7)
    const tr = s.tracks[act.track];
    if (!tr || tr.mode === 3) return;
    const tSt = getTrackSoundState(act.track != null ? act.track : 0);
    const opIdx = clamp(tSt.op || 0, 0, 3);
    const instObj = await SPL.neural9Instrument(7, 7, 52, 52);
    if (!instObj) return;
    const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'N9 LYRIC VOX', algo: 11, filter: 0, ops: [] }));
    if (opIdx === 0) nextPatch.name = 'N9 LYRIC VOX';
    nextPatch.algo = 11;
    nextPatch.filter = 0;
    if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
    while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
    nextPatch.ops[opIdx] = Object.assign({}, nextPatch.ops[opIdx], {
      type: 'BUILT', inst: instObj, level: 100, ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: 0, vel: 50,
      pw: 50, fb: 50, pos: 0, posY: 44, posZ: 52, damp: 50, snap: 0, cons: 58, breath: 28,
      engine: 3, voiceType: 2, style: 1, choir: 1, harmony: 0,
      effort: 60, diction: 72, singRing: 28, growl: 0, legato: 50, vowel: 0, vibRate: 5.5,
      env: { a: 8, d: 600, s: 90, r: 350 },
    });
    delete voxLyricDrafts[act.track];
    Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'LOAD NEURAL9 VOX' });
    previewNote(act.track, 60, 520);
  },

  vox_set_singer({ act, el }) {
    const vt = clamp(Math.round(Number(el.value)), 0, (M.VOICE_TYPES || []).length - 1);
    const presetV = M.VOICES && M.VOICES[vt] ? clone(M.VOICES[vt]) : null;
    const ops = [O.set(['tracks', act.track, 'patch', 'ops', act.op_idx, 'voiceType'], vt)];
    if (presetV) ops.push(O.set(['tracks', act.track, 'patch', 'ops', act.op_idx, 'voice'], presetV));
    Doc.dispatch(ops, { label: 'SINGER VOICE' });
    previewNote(act.track, 60, 420);
  },

  vox_set_lang({ act, el }) {
    Doc.dispatch([O.set(['tracks', act.track, 'lang'], el.value)], { label: 'VOICE LANGUAGE' });
  },

  vox_lyric_edit({ act, el }) {
    voxLyricDrafts[act.track != null ? act.track : 0] = el.value;
  },

  vox_lyric_keydown({ act, ev, el }) {
    if (ev && ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      voxLyricDrafts[act.track != null ? act.track : 0] = el.value;
      dispatchAction({ do: 'vox_apply_lyrics', track: act.track }, ev, el);
    }
  },

  async vox_apply_lyrics({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr) return;
    const text = String(voxLyricDrafts[act.track] != null ? voxLyricDrafts[act.track] : (tr.lyric || '')).trim();
    const ops = [
      O.set(['tracks', act.track, 'lyric'], text.slice(0, 2000)),
      O.set(['tracks', act.track, 'word'], 0),
    ];
    const pats = Array.isArray(tr.patterns) ? tr.patterns : [];
    let syls = [];
    if (text) {
      try {
        if (M.call) {
          const res = await M.call('lyricSplit', text, tr.lang || 'EN');
          if (Array.isArray(res)) syls = res;
        }
      } catch (e) {}
      if (!syls.length) {
        for (const tok of text.split(/\s+/).filter(Boolean)) {
          const parts = tok.split('-').filter(Boolean);
          parts.forEach((p, idx) => syls.push({ w: p.toLowerCase() + (idx < parts.length - 1 || tok.endsWith('-') ? '-' : '') }));
        }
      }
    }
    // Flow continuously across ALL track patterns in song section order so later scenes never revert to "ahhhhs"
    const order = [];
    const addP = p => { if (p >= 0 && p < pats.length && !order.includes(p)) order.push(p); };
    for (const sec of (s.sections || [])) {
      const sc = s.scenes && s.scenes[sec.scene];
      if (sc && Array.isArray(sc.pats)) addP(sc.pats[act.track]);
    }
    addP(clamp(tr.cur || 0, 0, Math.max(0, pats.length - 1)));
    for (let pi = 0; pi < pats.length; pi++) addP(pi);
    let sylIdx = 0;
    let totalOnsets = 0;
    for (const pIdx of order) {
      const pat = pats[pIdx];
      if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
      const nextNotes = clone(pat.notes);
      for (const nt of nextNotes) { delete nt.w; delete nt.ph; }
      const byStep = [...new Set(nextNotes.map(n => n.s))].sort((a, b) => a - b);
      for (const stp of byStep) {
        totalOnsets++;
        if (!syls.length) continue;
        const sy = syls[sylIdx % syls.length];
        sylIdx++;
        const onsetNotes = nextNotes.filter(n => n.s === stp).sort((a, b) => (b.n || 0) - (a.n || 0));
        const noteAt = onsetNotes[0];
        if (noteAt && sy) {
          if (sy.ph) noteAt.ph = String(sy.ph).slice(0, 64);
          else if (sy.w) noteAt.w = String(sy.w).slice(0, 24);
        }
      }
      ops.push(O.set(['tracks', act.track, 'patterns', pIdx, 'notes'], nextNotes));
    }
    Doc.dispatch(ops, { label: 'APPLY LYRICS' });
    if (text) showToast('Synced ' + syls.length + ' syl across ' + totalOnsets + ' notes');
  },

  vox_audition_phrase({ act, s }) {
    const trAud = s.tracks[act.track];
    const textAud = String(voxLyricDrafts[act.track] != null ? voxLyricDrafts[act.track] : (trAud && trAud.lyric) || '').trim();
    const wordCnt = textAud ? textAud.split(/[\s-]+/).filter(Boolean).length : 4;
    const nNotes = clamp(wordCnt, 4, 16);
    const contour = [60, 62, 64, 67, 65, 64, 62, 60, 64, 67, 69, 67, 64, 62, 60, 60];
    for (let idx = 0; idx < nNotes; idx++) {
      const pitch = contour[idx % contour.length];
      setTimeout(() => previewNote(act.track, pitch, 240), idx * 260);
    }
  },
});
