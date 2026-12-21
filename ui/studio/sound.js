// A track's sound: presets, pads, operators, envelopes and LFOs.

import { clamp, clone, Doc, M, O, showToast, song, SPL } from './base.js';
import { getTrackSoundState, presetCache } from './state.js';
import { on } from './actions.js';
import { saveUiStateSync } from './save.js';
import { previewNote } from './transport.js';
import { applyPhysModelPreset, matchDrumDefByName, neural9DefaultEnv } from './band.js';
import { dispatchQuiet } from './document.js';
import { MSEG_PRESETS, openN9LfoPopup } from './lfo.js';
import { scheduleRender } from './render.js';

export function loadPresetsFor(isDrums) {
  const key = isDrums ? 'kits' : 'patches';
  const loadKey = isDrums ? 'loadingKits' : 'loadingPatches';
  if (presetCache[key] || presetCache[loadKey]) return;
  presetCache[loadKey] = true;
  fetch('presets/' + key + '.json')
    .then(r => r.json())
    .then(data => {
      presetCache[key] = Array.isArray(data) ? data : (data.kits || data.patches || []);
      presetCache[loadKey] = false;
      scheduleRender();
    })
    .catch(() => { presetCache[loadKey] = false; });
}

export function activePatchFor(tr, padIdx) {
  if (!tr) return null;
  return tr.mode === 3 ? (tr.kit && tr.kit[padIdx]) || null : tr.patch || null;
}

export function setPatchField(trackIdx, padIdx, relPath, value, label, mergeKey, quiet = false) {
  const tr = song().tracks[trackIdx];
  if (!tr) return;
  const base = tr.mode === 3 ? ['tracks', trackIdx, 'kit', padIdx] : ['tracks', trackIdx, 'patch'];
  const ops = [O.set(base.concat(relPath), value)];
  const opts = mergeKey ? { label, merge: mergeKey } : { label };
  if (quiet) dispatchQuiet(ops, opts);
  else Doc.dispatch(ops, opts);
}

export function applyPresetToTrack(trackIdx, preset) {
  const s = song();
  const tr = s.tracks[trackIdx];
  if (!tr || !preset) return;
  const ops = [];
  if (tr.mode === 3) {
    const kit = clone(preset.kit || preset.pads || preset);
    if (Array.isArray(kit)) {
      ops.push(O.set(['tracks', trackIdx, 'kit'], kit));
      if (preset.name) ops.push(O.set(['tracks', trackIdx, 'name'], String(preset.name).slice(0, 24)));
    }
  } else {
    const patch = clone(preset.patch || preset);
    if (preset.name && !patch.name) patch.name = preset.name;
    ops.push(O.set(['tracks', trackIdx, 'patch'], patch));
    if (preset.name) ops.push(O.set(['tracks', trackIdx, 'name'], String(preset.name).slice(0, 24)));
  }
  if (ops.length) {
    Doc.dispatch(ops, { label: 'LOAD PRESET ' + (preset.name || '') });
    previewNote(trackIdx, tr.mode === 3 ? 0 : 60, 340);
  }
}

const prevTrackWidth = {};

async function loadModel({ act, el, s }) {
  const tr = s.tracks[act.track];
  if (!tr) return;
  const isDrums = tr.mode === 3;
  const tSt = getTrackSoundState(act.track != null ? act.track : 0);
  const padIdx = isDrums ? clamp(tSt.pad || 0, 0, 7) : 0;
  const opIdx = isDrums ? 0 : clamp(act.op != null ? Number(act.op) : (tSt.op || 0), 0, 3);
  if (!isDrums) { tSt.op = opIdx; tSt.env = opIdx; }
  const curPatch = isDrums ? (tr.kit && tr.kit[padIdx]) : tr.patch;
  const curOp0 = curPatch && curPatch.ops && curPatch.ops[opIdx];
  const curDd = curOp0 && curOp0.type === 'BUILT' && curOp0.inst && Array.isArray(curOp0.inst.parts)
    ? curOp0.inst.parts.find(pt => pt && pt.kind === 'ddsp')
    : null;
  const curDdP = curDd ? (curDd.set || curDd.params || {}) : {};
  const curA = curDdP.program != null ? clamp(Math.round(curDdP.program), 0, 182) : (isDrums ? 148 : 0);
  const curB = curDdP.morphTarget != null ? clamp(Math.round(curDdP.morphTarget), 0, 182) : (isDrums ? 148 : 56);
  const curCA = curDdP.coreA != null ? clamp(Math.round(curDdP.coreA), 0, 11) : 0;
  const curCB = curDdP.coreB != null ? clamp(Math.round(curDdP.coreB), 0, 11) : curCA;
  const curMorph = (curDd && curOp0 && curOp0.pos != null) ? clamp(Math.round(curOp0.pos), 0, 127) : 0;
  const curMY = (curDd && curOp0 && curOp0.posY != null) ? clamp(Math.round(curOp0.posY), 0, 127) : 45;
  const curDZ = (curDd && curOp0 && curOp0.posZ != null) ? clamp(Math.round(curOp0.posZ), 0, 127) : 64;
  const curPW = (curDd && curOp0 && curOp0.pw != null) ? clamp(Math.round(curOp0.pw), 0, 100) : 50;
  const curFB = (curDd && curOp0 && curOp0.fb != null) ? clamp(Math.round(curOp0.fb), 0, 100) : 50;
  let coreA = curCA, coreB = curCB, progA = curA, progB = curB;
  let nextMorph = curMorph;
  let nextMY = curMY, nextDZ = curDZ, nextPW = curPW, nextFB = curFB;
  let rec = null;
  let voxPreset = null;
  let pickedName = null;
  if (act.do === 'snd_n9_recipe') {
    if (el.value === '') return;
    if (el.value.startsWith('phys:')) {
      const phys = SPL.meta.physPresets[Number(el.value.slice(5))];
      if (!phys) return;
      if (phys.kind !== 'ACU') return applyPhysModelPreset(act.track, phys);
      rec = { name: phys.name, ca: 0, cb: 0, pa: phys.wave, pb: phys.wave, morph: 0,
        matter: phys.pos, drive: phys.posY, uni: phys.damp, strike: phys.snap,
        bright: phys.posZ, space: phys.cons, env: phys.env };
    } else rec = (SPL.meta.n9Recipes || [])[Number(el.value)] || null;
    if (!rec) return;
    if (rec.vt != null) voxPreset = rec;
    pickedName = rec.name;
    coreA = clamp(Math.round(rec.ca), 0, 11);
    coreB = clamp(Math.round(rec.cb), 0, 11);
    progA = clamp(Math.round(rec.pa), 0, 182);
    progB = clamp(Math.round(rec.pb), 0, 182);
    nextMorph = clamp(Math.round(rec.morph), 0, 127);
    nextMY = clamp(Math.round(rec.matter), 0, 127);
    nextDZ = clamp(Math.round(rec.drive), 0, 127);
    nextPW = rec.matter_b != null ? clamp(Math.round(rec.matter_b), 0, 100) : clamp(Math.round(rec.matter * 100 / 127), 0, 100);
    nextFB = rec.drive_b != null ? clamp(Math.round(rec.drive_b), 0, 100) : clamp(Math.round(rec.drive * 100 / 127), 0, 100);
  } else if (act.do === 'snd_n9_core_voice') {
    const slot = act.slot === 'B' ? 'B' : 'A';
    const slotCore = slot === 'B' ? curCB : curCA;
    const vList = (SPL.meta.n9CoreVoices || [])[slotCore] || [];
    const v = vList[Number(el.value)];
    if (!v) return;
    if (slotCore === 7 && v.vt != null) voxPreset = v;
    if (slot === 'A') pickedName = v.name;
    if (slot === 'B') {
      progB = clamp(Math.round(v.prog != null ? v.prog : curB), 0, 127);
      nextPW = clamp(Math.round((v.matter != null ? v.matter : 64) * 100 / 127), 0, 100);
      nextFB = clamp(Math.round((v.drive != null ? v.drive : 64) * 100 / 127), 0, 100);
      nextMorph = curMorph > 5 ? curMorph : 64;
    } else {
      progA = clamp(Math.round(v.prog != null ? v.prog : curA), 0, 127);
      nextMY = clamp(Math.round(v.matter != null ? v.matter : 64), 0, 127);
      nextDZ = clamp(Math.round(v.drive != null ? v.drive : 64), 0, 127);
    }
  } else if (act.do === 'snd_uml_set_prog') {
    progA = clamp(Math.round(Number(el.value)), 0, 182);
    const physL = SPL.meta.physPresets || [];
    const drmL = SPL.meta.drumCircuits || [];
    const adrmL = SPL.meta.acousticDrums || [];
    const gmN = SPL.meta.gmNames || [];
    pickedName = physL.find(m => m.prog === progA)?.name ?? ((progA >= 159 && adrmL[progA - 159] ? adrmL[progA - 159].name
      : (progA >= 147 && drmL[progA - 147] ? drmL[progA - 147].name
      : (gmN[progA] || null))));
    if (progA >= 128 && curA < 128) { nextMY = 64; nextDZ = 64; }
  }

  const instObj = await SPL.neural9Instrument(coreA, coreB, progA, progB);
  if (!instObj) return;
  const nextPatch = clone(curPatch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
  if (!isDrums && opIdx === 0) {
    nextPatch.name = ((pickedName || (rec && rec.name) || instObj.instrument || 'NEURAL9') + '').slice(0, 24);
  } else if (isDrums && !nextPatch.name) {
    nextPatch.name = (rec && rec.name ? rec.name.slice(0, 10) : null) || ('PAD ' + (padIdx + 1));
  }
  if (isDrums) nextPatch.note = 60;
  nextPatch.algo = 11;
  nextPatch.filter = 0;
  if (!Array.isArray(nextPatch.ops) || !nextPatch.ops.length) nextPatch.ops = [{}, {}, {}, {}];
  while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
  const curEnv = (curOp0 && curOp0.env) ? clone(curOp0.env) : { a: 4, d: 500, s: 86, r: 320 };
  let nextEnv = curEnv;
  if (rec) {
    nextEnv = rec.env || neural9DefaultEnv(coreA, coreB, progA, rec.cat, rec.drive);
  }

  nextPatch.ops[opIdx] = Object.assign({}, nextPatch.ops[opIdx], {
    type: 'BUILT',
    inst: instObj,
    level: (curOp0 && curOp0.level != null && curOp0.level > 0) ? curOp0.level : 100,
    ratio: (curOp0 && curOp0.ratio != null) ? curOp0.ratio : 3,
    fixed: 0,
    fine: (curOp0 && curOp0.fine != null) ? curOp0.fine : 0,
    keytrack: 1,
    unison: 1,
    detune: 0,
    pan: (curOp0 && curOp0.pan != null) ? curOp0.pan : 0,
    vel: 50,
    pw: nextPW,
    fb: nextFB,
    env: nextEnv,
    pos: nextMorph,
    posY: nextMY,
    posZ: nextDZ,
    damp: rec ? clamp(Math.round(rec.uni), 0, 100) : (curDd && curOp0 && curOp0.damp != null ? curOp0.damp : 50),
    snap: rec ? clamp(Math.round(rec.strike), 0, 100) : (curDd && curOp0 && curOp0.snap != null ? curOp0.snap : 0),
    cons: (rec && rec.bright != null) ? clamp(Math.round(rec.bright), 0, 100) : (curDd && curOp0 && curOp0.cons != null ? curOp0.cons : 58),
    breath: (rec && rec.space != null) ? clamp(Math.round(rec.space), 0, 100) : (curDd && curOp0 && curOp0.breath != null ? curOp0.breath : 45),
    voiceType: voxPreset ? voxPreset.vt : ((curOp0 && curOp0.voiceType != null) ? curOp0.voiceType : 2),
    style: voxPreset && voxPreset.style != null ? voxPreset.style : ((curOp0 && curOp0.style != null) ? curOp0.style : 1),
    choir: voxPreset && voxPreset.choir != null ? voxPreset.choir : ((curOp0 && curOp0.choir != null) ? curOp0.choir : 1),
    harmony: voxPreset && voxPreset.harmony != null ? voxPreset.harmony : ((curOp0 && curOp0.harmony != null) ? curOp0.harmony : 0),
    effort: voxPreset && voxPreset.effort != null ? voxPreset.effort : ((curOp0 && curOp0.effort != null) ? curOp0.effort : 60),
    diction: (curOp0 && curOp0.diction != null) ? curOp0.diction : 72,
    singRing: voxPreset && voxPreset.ring != null ? voxPreset.ring : ((curOp0 && curOp0.singRing != null) ? curOp0.singRing : 28),
    growl: voxPreset && voxPreset.growl != null ? voxPreset.growl : ((curOp0 && curOp0.growl != null) ? curOp0.growl : 0),
    legato: (curOp0 && curOp0.legato != null) ? curOp0.legato : 50,
    vowel: (curOp0 && curOp0.vowel != null) ? curOp0.vowel : 0,
    vibRate: (curOp0 && curOp0.vibRate != null) ? curOp0.vibRate : 5.5,
    engine: (curOp0 && curOp0.engine != null) ? curOp0.engine : 3,
  });
  // Only clear other ops when converting a non-Neural9 legacy melodic track or drum pad
  if (isDrums || act.do === 'snd_load_universal_ml') {
    for (let oi = 0; oi < 4; ++oi) {
      if (oi !== opIdx && (!nextPatch.ops[oi] || nextPatch.ops[oi].type !== 'BUILT')) {
        nextPatch.ops[oi] = Object.assign({}, nextPatch.ops[oi], { type: 'OFF' });
      }
    }
  }
  const patchPath = isDrums ? ['tracks', act.track, 'kit', padIdx] : ['tracks', act.track, 'patch'];
  Doc.dispatch([O.set(patchPath, nextPatch)], { label: 'NEURAL9 ' + (nextPatch.name || '') });
  previewNote(act.track, isDrums ? padIdx : 60, 480);
}

on({
  // Sound Editor -> open inline Sound signal path for that track row
  se_patch_field({ act, el }) {
    const rawVal = act.value !== undefined ? act.value : el.value;
    const val = act.num ? Number(rawVal) : rawVal;
    if (act.quiet && el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
      if (act.pan_fmt) {
        el.nextElementSibling.textContent = val === 0 ? 'C' : (val < 0 ? 'L' + Math.abs(val) : 'R' + val);
      } else {
        el.nextElementSibling.textContent = String(val) + (act.unit || '');
      }
    }
    setPatchField(act.track, act.pad, act.path, val, act.label, act.merge || null, !!act.quiet);
  },

  se_set_follow({ act, el }) { Doc.dispatch([O.set(['tracks', act.track, 'follow'], el.value)], { label: 'FOLLOW CHORDS' }); },

  // Per-row horizontal Sound strip actions
  snd_select_pad({ act }) {
    const tSt = getTrackSoundState(act.track);
    tSt.pad = clamp(act.pad || 0, 0, 7);
    previewNote(act.track, tSt.pad, 240);
    saveUiStateSync();
    scheduleRender();
  },

  snd_select_op({ act }) {
    const tSt = getTrackSoundState(act.track);
    tSt.op = clamp(act.op || 0, 0, 3);
    saveUiStateSync();
    scheduleRender();
  },

  snd_select_env({ act }) {
    const tSt = getTrackSoundState(act.track);
    tSt.env = clamp(act.env || 0, 0, 4);
    saveUiStateSync();
    scheduleRender();
  },

  snd_load_universal_ml: loadModel,
  snd_uml_set_prog: loadModel,
  snd_n9_core_voice: loadModel,
  snd_n9_recipe: loadModel,

  snd_select_lfo({ act }) {
    const tSt = getTrackSoundState(act.track);
    tSt.lfo_sel = clamp(Math.round(Number(act.idx) || 0), 0, 3);
    saveUiStateSync();
    scheduleRender();
  },

  snd_open_lfo_pop({ act, el }) {
    const li = clamp(Math.round(Number(act.idx) || 0), 0, 3);
    const tSt = getTrackSoundState(act.track);
    tSt.lfo_sel = li;
    openN9LfoPopup(act.track, li, el);
  },

  snd_toggle_poly_mono({ act, s }) {
    const trPm = s.tracks && s.tracks[act.track];
    if (!trPm || trPm.mode === 3 || trPm.mode === 4) return;
    const nxtMode = trPm.mode === 1 ? 0 : 1;
    Doc.dispatch([O.set(['tracks', act.track, 'mode'], nxtMode)], { label: nxtMode === 1 ? 'MONO VOICE MODE' : 'POLY VOICE MODE' });
    scheduleRender();
  },

  snd_env_toggle_mseg({ act, s }) {
    const trE = s.tracks && s.tracks[act.track];
    const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
    const patchE = activePatchFor(trE, padE);
    if (!patchE) return;
    const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
    const nxtE = Object.assign({ a: 4, d: 300, s: envIdx === 4 ? 0 : 80, r: 250 }, clone(curE));
    if (act.mode === 'mseg') {
      if (!Array.isArray(nxtE.pts) || nxtE.pts.length < 2) {
        nxtE.pts = clone(MSEG_PRESETS.swell.pts);
        nxtE.sus = MSEG_PRESETS.swell.sus;
        nxtE.ls = MSEG_PRESETS.swell.ls;
        nxtE.le = MSEG_PRESETS.swell.le;
        nxtE.loop = MSEG_PRESETS.swell.loop;
      }
    } else {
      delete nxtE.pts;
      delete nxtE.sus;
      delete nxtE.ls;
      delete nxtE.le;
      delete nxtE.loop;
    }
    setPatchField(act.track, padE, pathE, nxtE, act.mode === 'mseg' ? 'MSEG MODE' : 'ADSR MODE');
    scheduleRender();
  },

  snd_mseg_preset({ act, el, s }) {
    const key = el && el.value;
    if (!key || !MSEG_PRESETS[key]) return;
    const trE = s.tracks && s.tracks[act.track];
    const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
    const patchE = activePatchFor(trE, padE);
    if (!patchE) return;
    const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
    const pr = MSEG_PRESETS[key];
    const nxtE = Object.assign(clone(curE), { pts: clone(pr.pts), sus: pr.sus, ls: pr.ls, le: pr.le, loop: pr.loop, r: pr.r != null ? pr.r : (curE.r || 400) });
    setPatchField(act.track, padE, pathE, nxtE, 'MSEG ' + key.toUpperCase());
    scheduleRender();
  },

  snd_mseg_field({ act, el, s }) {
    const trE = s.tracks && s.tracks[act.track];
    const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
    const patchE = activePatchFor(trE, padE);
    if (!patchE) return;
    const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
    const nxtE = clone(curE);
    const val = act.num ? Math.round(Number(el.value)) : String(el.value);
    nxtE[act.field] = val;
    if (act.field === 'loop' && (val === 'REPEAT' || val === 'ALTERNATE') && Array.isArray(nxtE.pts) && nxtE.pts.length >= 2) {
      if (nxtE.ls == null || nxtE.ls < 0 || nxtE.le == null || nxtE.le <= nxtE.ls || nxtE.le >= nxtE.pts.length) {
        nxtE.ls = 0;
        nxtE.le = Math.max(1, nxtE.pts.length - 2);
      }
    }
    setPatchField(act.track, padE, pathE, nxtE, 'MSEG ' + act.field.toUpperCase());
    scheduleRender();
  },

  snd_mseg_add_pt({ act, s }) {
    const trE = s.tracks && s.tracks[act.track];
    const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
    const patchE = activePatchFor(trE, padE);
    if (!patchE) return;
    const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
    const nxtE = clone(curE);
    const pts = Array.isArray(nxtE.pts) ? nxtE.pts : clone(MSEG_PRESETS.swell.pts);
    if (pts.length >= 16) { showToast('MSEG max 16 points'); return; }
    const insAt = Math.max(1, pts.length - 1);
    const prevLv = pts[insAt - 1] ? pts[insAt - 1][1] : 50;
    const nextLv = pts[insAt] ? pts[insAt][1] : 0;
    pts.splice(insAt, 0, [250, Math.round((prevLv + nextLv) * 0.5), 0]);
    nxtE.pts = pts;
    setPatchField(act.track, padE, pathE, nxtE, 'MSEG +POINT');
    scheduleRender();
  },

  snd_mseg_scale_len({ act, el, s }) {
    const targetMs = clamp(Math.round(Number(el.value) || 1000), 100, 30000);
    const trE = s.tracks && s.tracks[act.track];
    const padE = trE && trE.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const envIdx = clamp(Math.round(Number(act.env) || 0), 0, 4);
    const patchE = activePatchFor(trE, padE);
    if (!patchE) return;
    const pathE = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    const curE = envIdx === 4 ? (patchE.menv || {}) : ((patchE.ops && patchE.ops[envIdx] && patchE.ops[envIdx].env) || {});
    if (!Array.isArray(curE.pts) || curE.pts.length < 2) return;
    const curTot = curE.pts.reduce((a, p) => a + Math.max(0, Number(p[0]) || 0), 0);
    const k = curTot > 0 ? targetMs / curTot : 1;
    const nxtE = clone(curE);
    nxtE.pts = nxtE.pts.map(p => [clamp(Math.round(Math.max(1, Number(p[0]) || 10) * k), 0, 30000), p[1], p[2] || 0]);
    setPatchField(act.track, padE, pathE, nxtE, 'MSEG LEN', act.merge || null, !!act.quiet);
  },

  mix_toggle_mono({ act, s }) {
    const trW = s.tracks && s.tracks[act.track];
    if (!trW) return;
    const curW = trW.width != null ? clamp(Math.round(trW.width), 0, 200) : 100;
    let nxtW = 0;
    if (curW === 0) {
      nxtW = prevTrackWidth[act.track] > 0 ? prevTrackWidth[act.track] : 100;
    } else {
      prevTrackWidth[act.track] = curW;
      nxtW = 0;
    }
    Doc.dispatch([O.set(['tracks', act.track, 'width'], nxtW)], { label: nxtW === 0 ? 'MONO' : ('STEREO ' + nxtW + '%') });
    scheduleRender();
  },

  snd_apply_preset({ act, el, s }) {
    if (el.value === '') return;
    const tr = s.tracks[act.track];
    const list = tr && tr.mode === 3 ? presetCache.kits : presetCache.patches;
    if (!list) return;
    const tSt = getTrackSoundState(act.track);
    const filtered = tSt.cat === 'ALL' ? list : list.filter(x => (x.cat || 'OTHER') === tSt.cat);
    const chosen = filtered[Number(el.value)];
    if (chosen) applyPresetToTrack(act.track, chosen);
  },

  snd_drum_pad_to_sample({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) return;
    const pi = clamp(act.pad | 0, 0, 7);
    const kp = clone(tr.kit[pi] || { name: 'PAD ' + (pi + 1), note: 60, algo: 11, filter: 0, ops: [] });
    const u = String(kp.name || '').toUpperCase();
    const pick =
      /KICK|BD/.test(u) ? 'ROOM KICK' :
      /SNARE|SD/.test(u) ? 'ROOM SNARE' :
      /OPEN/.test(u) ? 'ROOM OPEN HAT' :
      /HAT|HH/.test(u) ? 'ROOM HAT' :
      /CLAP|CP/.test(u) ? 'ROOM CLAP' :
      /RIM|RS|STICK/.test(u) ? 'ROOM RIM' :
      /TOM/.test(u) ? 'ROOM TOM MID' :
      /CRASH|CYM|RIDE/.test(u) ? 'ROOM RIDE' :
      /COWBELL|CB/.test(u) ? 'ROOM COWBELL' :
      /CONGA/.test(u) ? 'CONGA' :
      /BONGO/.test(u) ? 'BONGO' :
      /SHAKER/.test(u) ? 'SHAKER' : 'ROOM KICK';
    const oldOp = kp.ops && kp.ops[0] ? kp.ops[0] : {};
    kp.ops = [{
      type: 'SAMPLE', sample: pick, level: oldOp.level != null ? clamp(Math.round(oldOp.level), 10, 100) : 100,
      pan: oldOp.pan || 0, coarse: 0, fine: 0, start: 0, end: 100, slice: -1, rev: 0,
      ratio: 3, keytrack: 0, vel: 80, env: { a: 0, d: 350, s: 0, r: 80 }
    }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }];
    kp.algo = 11;
    Doc.dispatch([O.set(['tracks', act.track, 'kit', pi], kp)], { label: 'PAD TO SAMPLE' });
    previewNote(act.track, pi, 320);
    showToast('Pad ' + (pi + 1) + ' → ' + pick);
  },

  async snd_drum_pad_to_n9({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr || tr.mode !== 3 || !Array.isArray(tr.kit)) return;
    const pi = clamp(act.pad | 0, 0, 7);
    const kp = clone(tr.kit[pi] || { name: 'PAD ' + (pi + 1), note: 60, algo: 11, filter: 0, ops: [] });
    const def = matchDrumDefByName(kp.name, pi, SPL.meta.n9DrumKit || []);
    if (!def) return;
    const instObj = await SPL.neural9Instrument(def.ca, def.cb, def.pa, def.pb);
    if (!instObj) return;
    const oldOp = kp.ops && kp.ops[0] ? kp.ops[0] : {};
    kp.ops = [{
      type: 'BUILT', inst: instObj,
      level: oldOp.level != null ? clamp(Math.round(oldOp.level), 10, 100) : 100,
      ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: oldOp.pan || 0, vel: 50,
      pw: 50, fb: 50, env: { a: 1, d: 280, s: 0, r: 120 },
      pos: 0, posY: def.matter != null ? def.matter : 64, posZ: def.drive != null ? def.drive : 64,
      damp: def.uni != null ? def.uni : 50, snap: def.strike != null ? def.strike : 72,
      cons: 50, breath: def.space != null ? def.space : 14,
    }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }];
    kp.algo = 11;
    Doc.dispatch([O.set(['tracks', act.track, 'kit', pi], kp)], { label: 'PAD TO NEURAL9' });
    previewNote(act.track, pi, 320);
    showToast('Pad ' + (pi + 1) + ' → Neural9 ' + (def.name || 'DRUM'));
  },

  snd_lfo_field({ act, el, s }) {
    const tr = s.tracks[act.track];
    const patch = activePatchFor(tr, act.pad || 0);
    if (!patch) return;
    const val = act.num ? Number(el.value) : el.value;
    if (act.quiet && el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
      el.nextElementSibling.textContent = String(val) + (act.unit || '');
    }
    const lfos = Array.isArray(patch.lfo) ? clone(patch.lfo) : [];
    while (lfos.length <= act.idx) {
      lfos.push({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0 });
    }
    lfos[act.idx][act.field] = val;
    setPatchField(act.track, act.pad || 0, ['lfo'], lfos, 'LFO ' + (act.idx + 1), act.merge || null, !!act.quiet);
  },
});
