// The motif composer.

import { clamp, clone, Doc, H, isPlaying, M, mod, song, SPL } from './base.js';
import { bandState, live, ui } from './state.js';
import { dispatchAction, on } from './actions.js';
import { playFromBar, previewNote, stopChordLoop, stopPlayback } from './transport.js';
import { applyBandPalette, ensureBandReady, seedGenreOpsLanes } from './band.js';
import { buildSongPreviewData } from './guide.js';
import { openTransforms } from './transforms.js';
import { buildGenrePickerOptions } from './picker.js';
import { scheduleRender } from './render.js';
import { composeAndSetVideo } from './video.js';
import { guideSeed, studioHost } from './host.js';

async function resolveProRoleTracks(s) {
  const members = s.band && s.band.members;
  const drums = await SPL.roleTrackIndex(s.tracks, members, 0);
  const bass = await SPL.roleTrackIndex(s.tracks, members, 1);
  const keys = await SPL.roleTrackIndex(s.tracks, members, 2);
  const lead = await SPL.roleTrackIndex(s.tracks, members, 3);
  return { drums, bass, keys, lead };
}

function extractGenreBar1Motif(genreSong, trackIdx, isDrums) {
  if (!genreSong || trackIdx < 0 || !genreSong.tracks[trackIdx]) return [];
  const tr = genreSong.tracks[trackIdx];
  const pat = (tr.patterns || []).find(p => p && p.notes && p.notes.length);
  if (!pat) return [];
  const out = [];
  const seen = new Set();
  for (const nt of pat.notes) {
    if (nt.s < 0 || nt.s >= 16) continue;
    const p = isDrums ? clamp(nt.n | 0, 0, 7) : clamp(nt.n | 0, 33, 76);
    const k = nt.s + ':' + p;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ s: nt.s, n: p, l: clamp(Math.round(nt.l || (isDrums ? 1 : 2)), 1, 16 - nt.s), v: nt.v || 104 });
  }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
}

export async function composerSong(genre,curve,seed){
  const built=M.band.build(null,{genre,curve,seed});
  await applyBandPalette(built);
  return built;
}

async function initProGenre(genreName, preserveMotifs = false) {
  if (!ui.pro || !live.proRuntime || !bandState.ready) return;
  const B = M.band;
  const curve=studioHost.composerCurve(genreName);
  const built=await composerSong(genreName,curve,Array.isArray(curve)?guideSeed(genreName):ui.pro.seed);
  live.proRuntime.genreSong = built;
  live.proRuntime.roleTracks = await resolveProRoleTracks(built);
  const seqs = B.genreSequences ? (B.genreSequences(genreName, built) || []) : [];
  const nativeChords = (built.progs && built.progs[0] && built.progs[0].chords) || [];
  const nativeText = H && H.toText ? H.toText(nativeChords) : '';
  const opts = [{ name: genreName + ' Native', text: nativeText, chords: clone(nativeChords) }];
  for (const sq of seqs) {
    if (sq && sq.chords && sq.chords.length && sq.text !== nativeText) {
      opts.push({ name: sq.name || 'Progression', text: sq.text || '', chords: clone(sq.chords) });
    }
  }
  live.proRuntime.progOptions = opts;
  ui.pro.prog_pick = 0;
  if (!preserveMotifs) {
    live.proRuntime.motifs = { bass: [], lead: [], drums: [] };
  }
  await syncProLiveSong();
}

async function proBarChordsFor(s, numBars) {
  const pr = s.progs && s.progs[0];
  const chords = (pr && pr.chords) || [];
  const infos = [];
  for (let b = 0; b < numBars; ++b) {
    const idx = chords.length ? await SPL.call('chord_at_bar_index', chords, b) : -1;
    const ch = idx >= 0 ? chords[idx] : chords[0];
    infos.push(SPL.chordInfoFor(s, ch));
  }
  return infos;
}

// Build either the 4-bar motif audition loop (Steps 1-4) or the full transformed song (Steps 5-6) via SPL
async function syncProLiveSong() {
  if (!ui.pro || !live.proRuntime || !live.proRuntime.genreSong) return;
  const myGen = ++live.proRuntime.buildGen;
  const base = clone(live.proRuntime.genreSong);
  const rt = live.proRuntime.roleTracks;
  const key = base.key || 0;
  const scaleName = base.scale || 'MAJOR';
  const progId = (base.progs && base.progs[0] && base.progs[0].id) || 'p1';
  const stepId = (SPL.meta.proSteps[ui.pro.step] || { id: 'setup' }).id;

  // Clear existing patterns/scenes so every track only holds patterns built from the user's motifs
  base.tracks.forEach(tr => { tr.patterns = []; });
  base.scenes = [];
  base.sections = [];

  if (stepId !== 'develop' && stepId !== 'finish') {
    const nBars = 4;
    const barChords = await proBarChordsFor(base, nBars);
    const scPats = base.tracks.map(() => -1);

    const addRolePat = async (role, tIdx, motif, recipeId) => {
      if (tIdx < 0 || !base.tracks[tIdx]) return;
      const notes = await SPL.proBuildSectionNotes(role, motif, nBars, 16, key, scaleName, barChords, recipeId);
      if (!notes || !notes.length) return;
      const pIdx = base.tracks[tIdx].patterns.length;
      base.tracks[tIdx].patterns.push({ name: 'MOTIF', len: nBars * 16, notes });
      scPats[tIdx] = pIdx;
    };

    await addRolePat('keys', rt.keys, [], 'pad');
    if (live.proRuntime.motifs.bass.length) await addRolePat('bass', rt.bass, live.proRuntime.motifs.bass, 'orig');
    if (live.proRuntime.motifs.lead.length) await addRolePat('lead', rt.lead, live.proRuntime.motifs.lead, 'orig');
    if (live.proRuntime.motifs.drums.length) await addRolePat('drums', rt.drums, live.proRuntime.motifs.drums, 'orig');

    base.scenes.push({ id: 'sc1', name: 'MOTIF SKETCH', color: 't0', prog: progId, pats: scPats });
    base.sections.push({ scene: 'sc1', bars: nBars, repeat: 1 });
    if (myGen !== live.proRuntime.buildGen || !ui.pro) return;
    Doc.load(base, { keepHistory: true });
    live.proRuntime.secPreview = null;
    scheduleRender();
    return;
  }

  // Steps 5 & 6: Develop every section by applying SPL transforms to the user's motifs!
  const bassSeed = live.proRuntime.motifs.bass.length
    ? live.proRuntime.motifs.bass
    : await SPL.proStarterMotif('bass', key, scaleName, 'pulse');
  const leadSeed = live.proRuntime.motifs.lead.length
    ? live.proRuntime.motifs.lead
    : await SPL.proStarterMotif('lead', key, scaleName, 'call');
  const drumSeed = live.proRuntime.motifs.drums.length
    ? live.proRuntime.motifs.drums
    : await SPL.proStarterMotif('drums', key, scaleName, 'backbeat');

  for (let si = 0; si < live.proRuntime.sections.length; ++si) {
    const scDef = live.proRuntime.sections[si];
    const nBars = clamp(scDef.bars || 4, 1, 8);
    const barChords = await proBarChordsFor(base, nBars);
    const scPats = base.tracks.map(() => -1);

    const roleSeeds = { drums: drumSeed, bass: bassSeed, keys: [], lead: leadSeed };
    for (const role of ['drums', 'bass', 'keys', 'lead']) {
      const tIdx = rt[role];
      if (!scDef.on[role] || tIdx < 0 || !base.tracks[tIdx]) continue;
      const recId = scDef.rec[role] || 'orig';
      const notes = await SPL.proBuildSectionNotes(role, roleSeeds[role], nBars, 16, key, scaleName, barChords, recId);
      if (!notes || !notes.length) continue;
      const pIdx = base.tracks[tIdx].patterns.length;
      base.tracks[tIdx].patterns.push({ name: scDef.name.slice(0, 12), len: nBars * 16, notes });
      scPats[tIdx] = pIdx;
    }

    const scId = 'psc' + (si + 1);
    base.scenes.push({ id: scId, name: scDef.name, color: scDef.color || ('t' + (si % 8)), prog: progId, pats: scPats });
    base.sections.push({ scene: scId, bars: nBars, repeat: 1 });
    if (myGen !== live.proRuntime.buildGen || !ui.pro) return;
  }

  Doc.load(base, { keepHistory: true });
  const selSec = clamp(ui.pro.sel_sec || 0, 0, Math.max(0, base.sections.length - 1));
  live.proRuntime.secPreview = await buildSongPreviewData(base, selSec, null, true);
  if (myGen !== live.proRuntime.buildGen || !ui.pro) return;
  scheduleRender();
}

export async function openPro(initialGenre) {
  ui.cell_pop = null; ui.editor = null; ui.chord_pop = null; ui.tf = null; ui.guide = null;
  live.guideRuntime = null;
  stopChordLoop(false);
  stopPlayback();

  const defaultArc = (SPL.meta.proArcs && SPL.meta.proArcs[0]) || { id: 'classic', sections: [] };
  live.proRuntime = {
    originalSong: clone(song()),
    genreSong: null,
    roleTracks: { drums: 0, bass: 1, keys: 2, lead: 3 },
    progOptions: [],
    motifs: { bass: [], lead: [], drums: [] },
    sections: clone(defaultArc.sections || []),
    secPreview: null,
    buildGen: 0,
  };
  ui.pro = {
    loading: !bandState.ready,
    genre: initialGenre || studioHost.composerGenre() || (song() && song().band && song().band.genre) || 'SYNTHWAVE',
    search: '',
    seed: Math.floor(Math.random() * 8900) + 100,
    step: 0,
    max_step: 0,
    prog_pick: 0,
    note_dur: 2,
    scale_only: true,
    arc_id: defaultArc.id,
    sel_sec: 1,
    suspended: false,
  };
  scheduleRender();

  const ok = await ensureBandReady();
  if (!ui.pro) return;
  ui.pro.loading = false;
  if (!ok) { scheduleRender(); return; }
  const all = M.band.genres();
  if (!all.some(g => g.name === ui.pro.genre)) {
    ui.pro.genre = (all.find(g => g.name === 'SYNTHWAVE') || all[0]).name;
  }
  const arc0 = (SPL.meta.proArcs && SPL.meta.proArcs[0]) || { id: 'classic', sections: [] };
  live.proRuntime.sections = clone(arc0.sections || []);
  ui.pro.arc_id = arc0.id;
  ui.pro.sel_sec = Math.min(1, Math.max(0, live.proRuntime.sections.length - 1));
  await initProGenre(ui.pro.genre, false);
}

export function closePro(keepSong) {
  if (!ui.pro || !live.proRuntime) return;
  const p = ui.pro;
  const rt = live.proRuntime;
  ui.pro = null;
  live.proRuntime = null;
  stopPlayback();
  if (keepSong) {
    const finalSong = clone(M.song);
    Doc.load(rt.originalSong, { keepHistory: true });
    Doc.load(finalSong, { undoable: true, label: 'PRO COMPOSE ' + p.genre });
    seedGenreOpsLanes(M.song);
    composeAndSetVideo(M.song, p.genre);
  } else {
    Doc.load(rt.originalSong, { keepHistory: true });
  }
  ui.selected_sec = 0;
  scheduleRender();
}

export async function resumeProFromCof() {
  if (!ui.pro || !ui.pro.suspended || !live.proRuntime) return;
  ui.pro.suspended = false;
  ui.chord_pop = null;
  stopChordLoop(false);
  if (live.proRuntime.genreSong && M.song && M.song.progs && M.song.progs[0]) {
    live.proRuntime.genreSong.key = M.song.key || 0;
    live.proRuntime.genreSong.scale = M.song.scale || 'MAJOR';
    live.proRuntime.genreSong.progs[0].chords = clone(M.song.progs[0].chords);
    if (M.song.prog) live.proRuntime.genreSong.prog = clone(M.song.prog);
  }
  await syncProLiveSong();
}

on({
  // Pro Note-by-Note Motif Composer
  async open_pro() { await openPro(); },
  pro_close({ act }) { closePro(!!act.keep); },
  async pro_resume() { await resumeProFromCof(); },

  pro_toggle_play() {
    if (isPlaying()) { stopPlayback(); scheduleRender(); }
    else { playFromBar(0); scheduleRender(); }
  },

  async pro_jump_step({ act }) {
    if (!ui.pro) return;
    ui.pro.step = act.step;
    ui.pro.max_step = Math.max(ui.pro.max_step, act.step);
    await syncProLiveSong();
  },

  async pro_back() {
    if (!ui.pro || ui.pro.step <= 0) return;
    ui.pro.step -= 1;
    await syncProLiveSong();
  },

  async pro_next() {
    if (!ui.pro) return;
    const maxS = Math.max(0, (SPL.meta.proSteps || []).length - 1);
    ui.pro.step = Math.min(maxS, ui.pro.step + 1);
    ui.pro.max_step = Math.max(ui.pro.max_step, ui.pro.step);
    await syncProLiveSong();
  },

  pro_search({ el }) {
    if (!ui.pro) return;
    ui.pro.search = el.value;
    const selEl = document.querySelector('.cmp-genre-select');
    if (selEl && M.band) {
      const opts = buildGenrePickerOptions(M.band.genres(), el.value);
      const mapped = opts.map(g => ({ v: g.name, label: g.label, cat: g.cat, sub: g.sub }));
      if (selEl._s88PickerSpec) selEl._s88PickerSpec.opts = mapped;
      const lblEl = selEl.querySelector('.pick-btn-lbl');
      if (lblEl) {
        const q = String(el.value || '').trim();
        lblEl.textContent = q
          ? (mapped.length ? `${mapped.length} match${mapped.length === 1 ? '' : 'es'} (${mapped[0].label}${mapped.length > 1 ? '…' : ''})` : 'No matching genres')
          : ui.pro.genre;
      }
    }
  },

  async pro_set_genre({ el }) {
    if (!ui.pro || !el.value) return;
    ui.pro.genre = el.value;
    await initProGenre(ui.pro.genre, true);
  },

  async pro_pick_genre({ act }) {
    if (!ui.pro) return;
    ui.pro.genre = act.genre;
    await initProGenre(ui.pro.genre, true);
  },

  async pro_random_genre() {
    if (!ui.pro || !M.band) return;
    const allG = M.band.genres();
    const pick = allG[Math.floor(Math.random() * allG.length)];
    if (pick) { ui.pro.genre = pick.name; ui.pro.search = ''; await initProGenre(ui.pro.genre, true); }
  },

  async pro_set_key({ el }) {
    if (!ui.pro || !live.proRuntime || !live.proRuntime.genreSong) return;
    live.proRuntime.genreSong.key = mod(Number(el.value), 12);
    await syncProLiveSong();
  },

  async pro_set_scale({ el }) {
    if (!ui.pro || !live.proRuntime || !live.proRuntime.genreSong) return;
    live.proRuntime.genreSong.scale = el.value;
    await syncProLiveSong();
  },

  async pro_set_prog({ el }) {
    if (!ui.pro || !live.proRuntime || !live.proRuntime.genreSong) return;
    const idx = Number(el.value);
    const opt = live.proRuntime.progOptions[idx];
    if (!opt) return;
    ui.pro.prog_pick = idx;
    const chords = opt.chords.map(c => Object.assign({ inv: 0, beats: 4 }, c));
    live.proRuntime.genreSong.progs[0].chords = chords;
    if (H && H.toText) live.proRuntime.genreSong.prog = { text: H.toText(chords), bars: 1 };
    await syncProLiveSong();
  },

  pro_open_cof({ ev, el }) {
    if (!ui.pro) return;
    ui.pro.suspended = true;
    dispatchAction({ do: 'open_cof', sec: 0, chord: 0 }, ev, el);
  },

  pro_set_dur({ el }) { if (ui.pro) { ui.pro.note_dur = clamp(Number(el.value), 1, 8); scheduleRender(); }
  },

  pro_toggle_scale_only() { if (ui.pro) { ui.pro.scale_only = !ui.pro.scale_only; scheduleRender(); }
  },

  pro_audition_pitch({ act }) {
    if (!live.proRuntime) return;
    const tIdx = live.proRuntime.roleTracks[act.role];
    if (tIdx >= 0) previewNote(tIdx, act.pitch, 280);
  },

  async pro_toggle_note({ act }) {
    if (!ui.pro || !live.proRuntime) return;
    const list = live.proRuntime.motifs[act.role];
    if (!Array.isArray(list)) return;
    const hit = list.findIndex(n => n.n === act.pitch && act.step >= n.s && act.step < n.s + (n.l || 1));
    if (hit >= 0) {
      list.splice(hit, 1);
    } else {
      const dur = clamp(act.dur || 2, 1, 16 - act.step);
      list.push({ s: act.step, n: act.pitch, l: dur, v: 106 });
      list.sort((a, b) => a.s - b.s || a.n - b.n);
      const tIdx = live.proRuntime.roleTracks[act.role];
      if (tIdx >= 0) previewNote(tIdx, act.pitch, 260);
    }
    await syncProLiveSong();
  },

  async pro_seed_genre({ act }) {
    if (!live.proRuntime || !live.proRuntime.genreSong) return;
    const tIdx = live.proRuntime.roleTracks[act.role];
    live.proRuntime.motifs[act.role] = extractGenreBar1Motif(live.proRuntime.genreSong, tIdx, act.role === 'drums');
    await syncProLiveSong();
  },

  async pro_starter({ act }) {
    if (!live.proRuntime || !live.proRuntime.genreSong) return;
    const gs = live.proRuntime.genreSong;
    live.proRuntime.motifs[act.role] = await SPL.proStarterMotif(act.role, gs.key || 0, gs.scale || 'MAJOR', act.style);
    await syncProLiveSong();
  },

  async pro_set_arc({ act }) {
    if (!ui.pro || !live.proRuntime) return;
    const arc = (SPL.meta.proArcs || []).find(a => a.id === act.arc_id);
    if (!arc) return;
    ui.pro.arc_id = arc.id;
    live.proRuntime.sections = clone(arc.sections || []);
    ui.pro.sel_sec = Math.min(ui.pro.sel_sec, Math.max(0, live.proRuntime.sections.length - 1));
    await syncProLiveSong();
  },

  async pro_select_sec({ act }) {
    if (!ui.pro || !live.proRuntime) return;
    ui.pro.sel_sec = act.sec;
    live.proRuntime.secPreview = await buildSongPreviewData(M.song, act.sec, null, true);
    scheduleRender();
  },

  async pro_toggle_role({ act }) {
    if (!live.proRuntime || !live.proRuntime.sections[act.sec]) return;
    const cur = live.proRuntime.sections[act.sec].on[act.role];
    live.proRuntime.sections[act.sec].on[act.role] = !cur;
    await syncProLiveSong();
  },

  async pro_set_recipe({ act, el }) {
    if (!live.proRuntime || !live.proRuntime.sections[act.sec]) return;
    live.proRuntime.sections[act.sec].rec[act.role] = el.value;
    await syncProLiveSong();
  },

  async pro_play_section() {
    if (!ui.pro) return;
    const startBar = await SPL.sectionStartBar(M.song.sections, ui.pro.sel_sec || 0);
    playFromBar(startBar);
    scheduleRender();
  },

  async pro_finish_transforms() {
    const fSec = ui.pro ? Math.min(ui.pro.sel_sec || 0, Math.max(0, M.song.sections.length - 1)) : 0;
    const leadIdx = live.proRuntime ? Math.max(0, live.proRuntime.roleTracks.lead) : 0;
    closePro(true);
    await openTransforms(fSec, leadIdx);
  },
});
