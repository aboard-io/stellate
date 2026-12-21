// The step-by-step composer.

import { clamp, clone, Doc, E, H, isPlaying, M, song, SPL } from './base.js';
import { bandState, live, ui } from './state.js';
import { dispatchAction, on } from './actions.js';
import { playFromBar, stopChordLoop, stopPlayback } from './transport.js';
import {
  applyBandPalette, applyExperimentalMorphLayer, buildModeledAcousticKit, ensureBandReady, genreArchetypeFor,
  seedGenreOpsLanes,
} from './band.js';
import { openCellEditor } from './notes.js';
import { closePro, openPro } from './pro.js';
import { openTransforms } from './transforms.js';
import { buildGenrePickerOptions } from './picker.js';
import { scheduleRender } from './render.js';
import { composeAndSetVideo } from './video.js';
import { guideSeed, studioHost } from './host.js';

let guideBuildGen = 0;

export async function buildSongPreviewData(s, secIdx, focusTrackIdx, includeChords) {
  const sec = s && s.sections && s.sections[secIdx];
  const sc = sec && (s.scenes || []).find(x => x.id === sec.scene);
  if (!sec || !sc) return { nBars: 4, layers: [], chordNames: [] };
  const nBars = clamp((sec.bars || 4) * (sec.repeat || 1), 1, 8);
  const layers = [];
  for (let ti = 0; ti < (s.tracks || []).length; ++ti) {
    const tr = s.tracks[ti];
    if (!tr) continue;
    if (focusTrackIdx != null && focusTrackIdx >= 0 && ti !== focusTrackIdx && !includeChords) continue;
    const pIdx = sc.pats && sc.pats[ti];
    const pat = pIdx != null && pIdx >= 0 ? tr.patterns[pIdx] : null;
    if (!pat || !pat.notes || !pat.notes.length) continue;
    const bars = await SPL.expandPatternBars(pat.notes, pat.len || 16, nBars, 16);
    const flat = [];
    for (let b = 0; b < bars.length; ++b) {
      for (const nt of bars[b]) flat.push({ s: b * 16 + nt.s, n: nt.n, l: nt.l || 1 });
    }
    layers.push({ ti, isDrums: tr.mode === 3, notes: flat, focus: focusTrackIdx == null || ti === focusTrackIdx });
  }
  const chordNames = [];
  if (includeChords) {
    const chObjs = await SPL.chordsForBars(s, secIdx, nBars);
    for (const ch of chObjs) chordNames.push(ch ? (H && H.name ? H.name(ch, s) : (ch.deg || ch.root || 'I')) : '');
  }
  return { nBars, layers, chordNames };
}

async function applyProgIdiomToSong(s, seqItem) {
  const out = clone(s);
  const chords = seqItem.chords.map(c => Object.assign({ inv: 0, beats: 4 }, c));
  const secIdx = await SPL.featuredSectionIndex(out.sections, out.scenes);
  const sec = out.sections[secIdx];
  const sc = sec && out.scenes.find(x => x.id === sec.scene);
  const pIdx = Math.max(0, out.progs.findIndex(p => sc && p.id === sc.prog));
  out.progs[pIdx].chords = chords;
  out.progs[pIdx].name = String(seqItem.name || out.progs[pIdx].name || 'CHORDS').slice(0, 24);
  if (pIdx === 0 && H && H.toText) {
    out.prog = { text: H.toText(chords), bars: clamp(Math.round((chords[0].beats || 4) / 4), 1, 16) };
  }
  return out;
}

async function buildGuideCandidates() {
  if (!ui.guide || !live.guideRuntime || !bandState.ready) return;
  const myGen = ++guideBuildGen;
  ui.guide.building = true;
  scheduleRender();
  await SPL.ensureReady();
  const B = M.band;
  const gName = ui.guide.genre;
  const steps = SPL.meta.steps;
  const stepId = steps[ui.guide.step].id;
  if (ui.guide.seedGenre !== gName) {
    ui.guide.seedGenre = gName;
    ui.guide.seed = guideSeed(gName);
  }
  const baseSeed = ((ui.guide.seed - 1 + ui.guide.roll * 137) % 9000) + 1;

  const gObj = B.genre(gName);
  const allSlim = B.genres().map(x => ({ name: x.name, family: x.family || '', bpm: x.bpm || 120 }));
  const gSlim = gObj ? { name: gObj.name, family: gObj.family || '', bpm: gObj.bpm || 120, kin: gObj.kin || [] } : null;
  const siblings = gSlim ? await SPL.findSiblingGenres(gSlim, allSlim, 4) : [];

  let pickA = null;
  if (stepId === 'keys' && live.guideRuntime.workingSong && B.genreSequences) {
    const seqs = B.genreSequences(gName, live.guideRuntime.workingSong) || [];
    const curText = live.guideRuntime.workingSong.progs && live.guideRuntime.workingSong.progs[0] ? H.toText(live.guideRuntime.workingSong.progs[0].chords) : '';
    const altSeqs = seqs.filter(q => q.text && q.text !== curText);
    pickA = altSeqs[ui.guide.roll % Math.max(1, altSeqs.length)] || null;
  }

  const plan = await SPL.stepVariationPlan(
    stepId, gName, siblings, baseSeed, ui.guide.roll,
    !!pickA, pickA ? (pickA.name || 'Genre Progression') : '', pickA ? (pickA.text || '') : ''
  );

  const cands = [];
  const base = live.guideRuntime.workingSong ? clone(live.guideRuntime.workingSong) : null;
  const roleMap = { drums: 0, bass: 1, keys: 2, lead: 3 };
  const roleIdx = roleMap[stepId];
  const baseTrackIdx = base && roleIdx != null
    ? await SPL.roleTrackIndex(base.tracks, base.band && base.band.members, roleIdx) : -1;
  const baseFSec = base ? await SPL.featuredSectionIndex(base.sections, base.scenes) : 0;

  for (const item of plan) {
    if (myGen !== guideBuildGen || !ui.guide) return;
    if (item.kind === 'build') {
      let built;
      const gBase = B.genre(item.genre);
      const buildOpts = { genre: item.genre, curve:studioHost.composerCurve(item.genre), seed: item.seed, palette: item.palette || 'classic' };
      if (gBase) {
        if (item.keyShift) buildOpts.key = ((gBase.key || 0) + item.keyShift + 12) % 12;
        if (item.bpmScale && item.bpmScale !== 1) buildOpts.bpm = clamp(Math.round((gBase.bpm || 120) * item.bpmScale), 48, 210);
        if (item.cycleRot) buildOpts.cycleRot = item.cycleRot;
        if (item.modeAlt) {
          const altMode = { ION: 'LYD', AEO: 'DOR', DOR: 'AEO', MIX: 'ION', PHR: 'HAR', HAR: 'AEO', LYD: 'ION' }[gBase.mode] || 'DOR';
          buildOpts.mode = altMode;
        }
        if (item.chordRich) {
          buildOpts.chord = (gBase.chord === 'PLAIN' || !gBase.chord) ? 'SEVENS' : (gBase.chord === 'SEVENS' ? 'NINE' : 'JAZZ');
        }
      }
      try { built = B.build(null, buildOpts); } catch (e) { continue; }
      if (item.palette === 'fusion' && item.kinGenre && built.tracks && built.tracks.length > 0) {
        try {
          built = B.addMember(built, { role: 'drums', genre: item.kinGenre, track: 0, seed: item.seed + 17 });
          if (built.band) built.band.palette = 'fusion';
        } catch (e) {}
      }
      await applyBandPalette(built);
      const keyName = (H.rootNames ? H.rootNames(built) : H.ROOTS)[built.key || 0] || 'C';
      const fSec = await SPL.featuredSectionIndex(built.sections, built.scenes);
      const startBar = await SPL.sectionStartBar(built.sections, fSec);
      const pr = built.progs && built.progs[0];
      const chText = pr && pr.chords ? pr.chords.slice(0, 4).map(c => H.name(c, built)).join(' · ') : '';
      const palTag = item.palette === 'reharm' ? 'Modeled'
        : (item.palette === 'fusion' && item.kinGenre ? ('+' + item.kinGenre)
        : (item.palette === 'experimental' ? 'Wavecube XY' : 'Original'));
      const preview = await buildSongPreviewData(built, fSec, null, true);
      cands.push({
        label: `${keyName} ${built.scale || 'MAJOR'} · ${built.bpm} BPM`,
        sub: (chText ? chText + ' · ' : '') + palTag,
        badge: item.badge, song: built, secIdx: fSec, startBar, preview,
      });
    } else if (item.kind === 'modeled_kit' && base && baseTrackIdx >= 0) {
      const mSong = clone(base);
      const mArch = genreArchetypeFor(mSong);
      const mKit = await buildModeledAcousticKit(mArch === 'JAZZ_BOSSA');
      if (mKit && mKit.length === 8) {
        mSong.tracks[baseTrackIdx].kit = mKit;
        const startBar = await SPL.sectionStartBar(mSong.sections, baseFSec);
        const preview = await buildSongPreviewData(mSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: mSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      }
    } else if (item.kind === 'wavecube_keys' && base && baseTrackIdx >= 0) {
      const wSong = clone(base);
      const wTr = wSong.tracks[baseTrackIdx];
      if (wTr && wTr.mode !== 3) {
        await applyExperimentalMorphLayer(wTr, genreArchetypeFor(wSong), 'experimental', baseTrackIdx, String(wTr.name || '').toUpperCase());
        const startBar = await SPL.sectionStartBar(wSong.sections, baseFSec);
        const preview = await buildSongPreviewData(wSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: wSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      }
    } else if (item.kind === 'exp_morph' && base && baseTrackIdx >= 0) {
      const eSong = clone(base);
      const eTr = eSong.tracks[baseTrackIdx];
      if (eTr && eTr.mode !== 3) {
        await applyExperimentalMorphLayer(eTr, 'EXPERIMENTAL_IDM', 'experimental', baseTrackIdx, String(eTr.name || '').toUpperCase());
        const startBar = await SPL.sectionStartBar(eSong.sections, baseFSec);
        const preview = await buildSongPreviewData(eSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: eSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      }
    } else if (item.kind === 'native' && base) {
      const startBar = await SPL.sectionStartBar(base.sections, baseFSec);
      const preview = await buildSongPreviewData(base, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: clone(base), secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'member' && base && baseTrackIdx >= 0) {
      try {
        const memSong = B.addMember(clone(base), { role: item.role, genre: item.genre, track: baseTrackIdx, seed: item.seed });
        await applyBandPalette(memSong, baseTrackIdx);
        const startBar = await SPL.sectionStartBar(memSong.sections, baseFSec);
        const preview = await buildSongPreviewData(memSong, baseFSec, baseTrackIdx, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: memSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
      } catch (e) {}
    } else if (item.kind === 'transform' && base && baseTrackIdx >= 0) {
      const xSong = await SPL.transformTrackPatterns(clone(base), baseTrackIdx, item.ops || [], item.fit_strong !== false);
      const startBar = await SPL.sectionStartBar(xSong.sections, baseFSec);
      const preview = await buildSongPreviewData(xSong, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: xSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'prog' && base && pickA) {
      const pSong = await applyProgIdiomToSong(base, pickA);
      const startBar = await SPL.sectionStartBar(pSong.sections, baseFSec);
      const preview = await buildSongPreviewData(pSong, baseFSec, baseTrackIdx, true);
      cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: pSong, secIdx: baseFSec, startBar, focusTrack: baseTrackIdx, preview });
    } else if (item.kind === 'full' && base) {
      const preview = await buildSongPreviewData(base, baseFSec, null, true);
      cands.push({ label: item.label, sub: `${base.sections.length} scenes · ${E.songBars(base)} bars`, badge: item.badge, song: clone(base), secIdx: baseFSec, startBar: 0, preview });
    } else if (item.kind === 'compact' && base && base.sections.length > 4) {
      const compact = clone(base);
      compact.sections = await SPL.compactSections(base.sections, item.max_bars || 28);
      const secI = Math.min(baseFSec, compact.sections.length - 1);
      const preview = await buildSongPreviewData(compact, secI, null, true);
      cands.push({ label: item.label, sub: `${compact.sections.length} scenes · ${E.songBars(compact)} bars`, badge: item.badge, song: compact, secIdx: secI, startBar: 0, preview });
    } else if (item.kind === 'lift' && base) {
      const lifted = clone(base);
      const leadIdx = await SPL.roleTrackIndex(lifted.tracks, lifted.band && lifted.band.members, 3);
      if (leadIdx >= 0) {
        const sec = lifted.sections[baseFSec];
        const sc = sec && lifted.scenes.find(x => x.id === sec.scene);
        const pIdx = sc && sc.pats[leadIdx];
        const pat = pIdx != null && pIdx >= 0 ? lifted.tracks[leadIdx].patterns[pIdx] : null;
        if (pat && pat.notes && pat.notes.length) {
          const nBars = clamp((sec.bars || 4) * (sec.repeat || 1), 1, 8);
          const stepCurve = await SPL.risingLiftCurve(nBars);
          pat.len = Math.max(pat.len || 16, nBars * 16);
          pat.notes = await SPL.applyLanesToPattern(lifted, baseFSec, leadIdx, pat.notes, pat.len, nBars, {
            lanes: { trans: stepCurve }, locked: [], fitOn: true, ops: [],
          });
        }
        const preview = await buildSongPreviewData(lifted, baseFSec, null, true);
        cands.push({ label: item.label, sub: item.sub, badge: item.badge, song: lifted, secIdx: baseFSec, startBar: 0, preview });
      }
    }
  }
  if (myGen !== guideBuildGen || !ui.guide) return;
  ui.guide.building = false;
  ui.guide.sel = 0;
  live.guideRuntime.cands = cands;
  if (cands[0]) selectGuideCandidate(0, false);
  scheduleRender();
}

function selectGuideCandidate(idx, shouldPlay = true) {
  if (!ui.guide || !live.guideRuntime || !live.guideRuntime.cands[idx]) return;
  ui.guide.sel = idx;
  const cand = live.guideRuntime.cands[idx];
  Doc.load(clone(cand.song), { keepHistory: true });
  if (shouldPlay || isPlaying()) {
    const stepDef = SPL.meta.steps[ui.guide.step];
    playFromBar(stepDef && stepDef.id === 'finish' ? 0 : (cand.startBar || 0));
  }
  scheduleRender();
}

export async function openGuide(initialGenre) {
  ui.cell_pop = null; ui.editor = null; ui.chord_pop = null; ui.tf = null;
  stopChordLoop(false);
  live.guideRuntime = { originalSong: clone(song()), workingSong: null, cands: [] };
  ui.guide = {
    loading: !bandState.ready,
    building: false,
    genre: initialGenre || studioHost.composerGenre() || (song() && song().band && song().band.genre) || 'SYNTHWAVE',
    search: '',
    seed: Math.floor(Math.random() * 8900) + 100,
    step: 0,
    max_step: 0,
    roll: 0,
    sel: 0,
    suspended: false,
  };
  scheduleRender();
  const ok = await ensureBandReady();
  if (!ui.guide) return;
  ui.guide.loading = false;
  if (!ok) { scheduleRender(); return; }
  const all = M.band.genres();
  if (!all.some(g => g.name === ui.guide.genre)) {
    ui.guide.genre = (all.find(g => g.name === 'SYNTHWAVE') || all[0]).name;
  }
  await buildGuideCandidates();
}

export function closeGuide(keepSong) {
  if (!ui.guide || !live.guideRuntime) return;
  const g = ui.guide;
  const rt = live.guideRuntime;
  ui.guide = null;
  live.guideRuntime = null;
  stopPlayback();
  if (keepSong && rt.cands[g.sel]) {
    const finalSong = clone(M.song);
    Doc.load(rt.originalSong, { keepHistory: true });
    Doc.load(finalSong, { undoable: true, label: 'COMPOSE ' + g.genre });
    seedGenreOpsLanes(M.song);
    composeAndSetVideo(M.song, g.genre);
  } else {
    Doc.load(rt.originalSong, { keepHistory: true });
  }
  ui.selected_sec = 0;
  scheduleRender();
}

export async function resumeGuideFromSubEditor() {
  if (!ui.guide || !ui.guide.suspended || !live.guideRuntime) return;
  ui.guide.suspended = false;
  ui.editor = null;
  ui.chord_pop = null;
  stopChordLoop(false);
  if (live.guideRuntime.cands[ui.guide.sel]) {
    const cand = live.guideRuntime.cands[ui.guide.sel];
    cand.song = clone(M.song);
    cand.badge = 'Edited';
    cand.preview = await buildSongPreviewData(cand.song, cand.secIdx || 0, cand.focusTrack != null ? cand.focusTrack : null, true);
  }
  scheduleRender();
}

async function newSeed({ act, el }) {
  const g = ui.guide;
  if (!g) return;
  const v = act.do === 'guide_seed' ? clamp(Math.round(Number(el.value)), 1, 9000)
    : 1 + ((g.seed + Math.floor(Math.random()*8999)) % 9000);
  g.seed = guideSeed(g.genre, v);
  g.roll = g.max_step = 0;
  await buildGuideCandidates();
}

on({
  // Step-by-Step Composer
  async open_guide() { await openGuide(); },
  guide_close({ act }) { closeGuide(!!act.keep); },
  async guide_resume() { await resumeGuideFromSubEditor(); },

  guide_toggle_play() {
    if (isPlaying()) { stopPlayback(); scheduleRender(); }
    else if (ui.guide && live.guideRuntime) {
      const cand = live.guideRuntime.cands[ui.guide.sel];
      const stepDef = SPL.meta.steps[ui.guide.step];
      playFromBar(stepDef && stepDef.id === 'finish' ? 0 : ((cand && cand.startBar) || 0));
      scheduleRender();
    }
  },

  async guide_jump_step({ act }) {
    if (!ui.guide || !live.guideRuntime) return;
    if (live.guideRuntime.cands[ui.guide.sel]) live.guideRuntime.workingSong = clone(M.song);
    ui.guide.step = act.step; ui.guide.roll = 0;
    await buildGuideCandidates();
  },

  guide_search({ el }) {
    if (!ui.guide) return;
    ui.guide.search = el.value;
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
          : ui.guide.genre;
      }
    }
  },

  guide_seed: newSeed,
  guide_new_seed: newSeed,

  async guide_set_genre({ el }) {
    if (!ui.guide || !el.value) return;
    ui.guide.genre = el.value; ui.guide.roll = 0; ui.guide.max_step = 0;
    await buildGuideCandidates();
  },

  async guide_pick_genre({ act }) {
    if (!ui.guide) return;
    ui.guide.genre = act.genre; ui.guide.roll = 0; ui.guide.max_step = 0;
    await buildGuideCandidates();
  },

  async guide_random_genre() {
    if (!ui.guide || !M.band) return;
    const allG = M.band.genres();
    const pick = allG[Math.floor(Math.random() * allG.length)];
    if (pick) { ui.guide.genre = pick.name; ui.guide.search = ''; ui.guide.roll = 0; ui.guide.max_step = 0; await buildGuideCandidates(); }
  },

  async guide_open_cof({ ev, el }) {
    if (!ui.guide || !live.guideRuntime) return;
    const cand = live.guideRuntime.cands[ui.guide.sel];
    const secIdx = cand && cand.secIdx != null ? cand.secIdx : await SPL.featuredSectionIndex(M.song.sections, M.song.scenes);
    ui.guide.suspended = true;
    dispatchAction({ do: 'open_cof', sec: secIdx, chord: 0 }, ev, el);
  },

  async guide_open_ne() {
    if (!ui.guide || !live.guideRuntime) return;
    const cand = live.guideRuntime.cands[ui.guide.sel];
    const stepId = SPL.meta.steps[ui.guide.step].id;
    const roleMap = { drums: 0, bass: 1, keys: 2, lead: 3 };
    let tIdx = cand && cand.focusTrack != null && cand.focusTrack >= 0
      ? cand.focusTrack : await SPL.roleTrackIndex(M.song.tracks, M.song.band && M.song.band.members, roleMap[stepId] ?? 3);
    if (tIdx < 0) tIdx = 0;
    const secIdx = cand && cand.secIdx != null ? cand.secIdx : await SPL.featuredSectionIndex(M.song.sections, M.song.scenes);
    ui.guide.suspended = true;
    openCellEditor(secIdx, tIdx);
  },

  guide_select_cand({ act }) { selectGuideCandidate(act.idx, true); },

  async guide_back() { if (!ui.guide) return; ui.guide.step -= 1; ui.guide.roll = 0; await buildGuideCandidates();
  },

  async guide_more() { if (!ui.guide) return; ui.guide.roll += 1; await buildGuideCandidates();
  },

  async guide_next() {
    if (!ui.guide || !live.guideRuntime) return;
    live.guideRuntime.workingSong = clone(M.song);
    ui.guide.step += 1;
    ui.guide.max_step = Math.max(ui.guide.max_step, ui.guide.step);
    ui.guide.roll = 0;
    await buildGuideCandidates();
  },

  async guide_finish_transforms() {
    const cand = live.guideRuntime && ui.guide && live.guideRuntime.cands[ui.guide.sel];
    const fSec = cand ? (cand.secIdx || 0) : 0;
    const leadIdx = Math.max(0, await SPL.roleTrackIndex(M.song.tracks, M.song.band && M.song.band.members, 3));
    closeGuide(true);
    await openTransforms(fSec, leadIdx);
  },

  async switch_to_pro_composer() {
    const gName = ui.guide ? ui.guide.genre : undefined;
    closeGuide(false);
    await openPro(gName);
  },

  async switch_to_quick_guide() {
    const gName = ui.pro ? ui.pro.genre : undefined;
    closePro(false);
    await openGuide(gName);
  },
});
