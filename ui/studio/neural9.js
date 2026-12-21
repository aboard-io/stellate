// The Neural9 page: cores, instruments, couplings, buses and voices.

import { clamp, clone, Doc, M, O, showToast, song, SPL } from './base.js';
import { getTrackSoundState } from './state.js';
import { dispatchAction, on } from './actions.js';
import { previewNote } from './transport.js';
import { neural9DefaultEnv } from './band.js';
import { activePatchFor, setPatchField } from './sound.js';
import { closeN9MatrixPopup, N9_LFO_SRCS, openN9MatrixPopup, setPatchModRoute } from './mod-matrix.js';
import { scheduleRender } from './render.js';

on({
  snd_n9_audition_down({ act, el, s }) {
    if (act.track == null) return;
    const track = act.track;
    const trAud = s.tracks && s.tracks[track];
    const tStAud = getTrackSoundState(track);
    const audNote = (trAud && trAud.mode === 3) ? clamp(tStAud.pad || 0, 0, 7) : 60;
    const startedAt = performance.now();
    try { if (M.noteOn) M.noteOn(track, audNote, 108); } catch (e) {}
    if (el && el.classList) el.classList.add('held');
    let released = false;
    const doOff = () => {
      if (el && el.classList) el.classList.remove('held');
      try { if (M.noteOff) M.noteOff(track, audNote); } catch (e) {}
    };
    const release = () => {
      if (released) return;
      released = true;
      window.removeEventListener('mouseup', release);
      window.removeEventListener('touchend', release);
      window.removeEventListener('touchcancel', release);
      const heldMs = performance.now() - startedAt;
      const minMs = (trAud && trAud.mode === 3) ? 350 : 900;
      if (heldMs >= minMs) doOff();
      else setTimeout(doOff, Math.max(0, minMs - heldMs));
    };
    window.addEventListener('mouseup', release);
    window.addEventListener('touchend', release);
    window.addEventListener('touchcancel', release);
  },

  async snd_n9_select_inst({ act, s }) {
    const tr = s.tracks && s.tracks[act.track];
    if (!tr || tr.mode === 3) return;
    const idx = clamp(Math.round(Number(act.idx)), 0, 3);
    const tSt = getTrackSoundState(act.track);
    tSt.op = idx;
    tSt.env = idx;
    const ops = tr.patch && Array.isArray(tr.patch.ops) ? tr.patch.ops : [];
    const targetOp = ops[idx];
    const isActive = !!(targetOp && targetOp.type === 'BUILT' && targetOp.inst && Array.isArray(targetOp.inst.parts)
      && targetOp.inst.parts.some(pt => pt && pt.kind === 'ddsp'));
    if (!isActive) {
      const defaults = [
        { ca: 0, cb: 0, pa: 128, pb: 128, morph: 0, my: 64, dz: 64, damp: 50, snap: 50, cons: 50, br: 100, lv: 90 },
        { ca: 4, cb: 4, pa: 98,  pb: 98,  morph: 0, my: 72, dz: 58, damp: 80, snap: 0,  cons: 66, br: 78,  lv: 68 },
        { ca: 1, cb: 1, pa: 38,  pb: 38,  morph: 0, my: 96, dz: 74, damp: 30, snap: 0,  cons: 46, br: 14,  lv: 72 },
        { ca: 7, cb: 7, pa: 52,  pb: 52,  morph: 0, my: 16, dz: 48, damp: 80, snap: 0,  cons: 58, br: 68,  lv: 64 },
      ][idx];
      const instObj = await SPL.neural9Instrument(defaults.ca, defaults.cb, defaults.pa, defaults.pb);
      if (!instObj) return;
      const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
      nextPatch.algo = 11;
      if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
      while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
      nextPatch.ops[idx] = Object.assign({}, nextPatch.ops[idx], {
        type: 'BUILT', inst: instObj, level: defaults.lv, ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: 0, vel: 50,
        pw: 50, fb: 50, env: { a: 6, d: 650, s: 88, r: 380 },
        pos: defaults.morph, posY: defaults.my, posZ: defaults.dz, damp: defaults.damp, snap: defaults.snap, cons: defaults.cons, breath: defaults.br,
      });
      Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'NEURAL9 INST ' + (idx + 1) + ' ON' });
      previewNote(act.track, 60, 480);
    } else {
      scheduleRender();
    }
  },

  async snd_n9_toggle_inst({ act, ev, el, s }) {
    const tr = s.tracks && s.tracks[act.track];
    if (!tr || tr.mode === 3) return;
    const idx = clamp(Math.round(Number(act.idx)), 0, 3);
    const tSt = getTrackSoundState(act.track);
    const nextPatch = clone(tr.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
    if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
    while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
    const curOp = nextPatch.ops[idx];
    const isOn = !!(curOp && curOp.type === 'BUILT');
    const onCount = nextPatch.ops.slice(0, 4).filter(o => o && o.type === 'BUILT').length;
    if (isOn && onCount <= 1) {
      // Never leave a dead power button when only 1 voice is active: reset that voice cleanly!
      dispatchAction({ do: 'snd_n9_reset_voice', track: act.track, op: idx, pad: 0 }, ev, el);
      showToast('Reset single voice (at least 1 voice stays on)');
      return;
    }
    if (isOn) {
      nextPatch.ops[idx] = Object.assign({}, curOp, { type: 'OFF' });
      if ((tSt.op || 0) === idx) {
        const firstOn = nextPatch.ops.slice(0, 4).findIndex(o => o && o.type === 'BUILT');
        tSt.op = firstOn >= 0 ? firstOn : 0;
        tSt.env = tSt.op;
      }
      Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'NEURAL9 INST ' + (idx + 1) + ' OFF' });
    } else {
      const instObj = await SPL.neural9Instrument(idx === 1 ? 4 : idx === 2 ? 1 : idx === 3 ? 7 : 0, idx === 1 ? 4 : idx === 2 ? 1 : idx === 3 ? 7 : 0, idx === 1 ? 98 : idx === 2 ? 38 : idx === 3 ? 52 : 128, idx === 1 ? 98 : idx === 2 ? 38 : idx === 3 ? 52 : 128);
      if (!instObj) return;
      nextPatch.algo = 11;
      nextPatch.ops[idx] = Object.assign({}, curOp, {
        type: 'BUILT', inst: instObj, level: curOp && curOp.level ? curOp.level : 70, ratio: 3, fixed: 0, fine: 0, keytrack: 1, unison: 1, detune: 0, pan: 0, vel: 50,
        pw: 50, fb: 50, env: { a: 6, d: 650, s: 88, r: 380 }, pos: 0, posY: 64, posZ: 64, damp: 50, snap: 0, cons: 58, breath: 45,
      });
      tSt.op = idx;
      tSt.env = idx;
      Doc.dispatch([O.set(['tracks', act.track, 'patch'], nextPatch)], { label: 'NEURAL9 INST ' + (idx + 1) + ' ON' });
      previewNote(act.track, 60, 420);
    }
  },

  snd_n9_bus_in({ act, el, s }) {
    const trB = s.tracks && s.tracks[act.track];
    const tStB = getTrackSoundState(act.track);
    const isDrB = !!(trB && trB.mode === 3);
    const padB = isDrB ? clamp(tStB.pad || 0, 0, 7) : 0;
    const opB = isDrB ? 0 : clamp(tStB.op || 0, 0, 3);
    const patchB = activePatchFor(trB, padB);
    const curOp = patchB && Array.isArray(patchB.ops) ? patchB.ops[opB] : null;
    if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
    const nextInst = clone(curOp.inst);
    const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
    if (!ddP) return;
    const v = clamp(Math.round(Number(el.value) || 0), 0, 12);
    ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { busIn: v });
    const bLbl = v === 0 ? 'BUS IN OFF' : (v <= 4 ? ('BUS IN SUB ' + v) : ('BUS IN TRK ' + (v - 4)));
    setPatchField(act.track, padB, ['ops', opB, 'inst'], nextInst, bLbl);
  },

  snd_n9_inst_out({ act, el, s }) {
    const trO = s.tracks && s.tracks[act.track];
    const tStO = getTrackSoundState(act.track);
    const isDrO = !!(trO && trO.mode === 3);
    const padO = isDrO ? clamp(tStO.pad || 0, 0, 7) : 0;
    const opO = act.op != null ? clamp(Number(act.op), 0, 3) : (isDrO ? 0 : clamp(tStO.op || 0, 0, 3));
    const v = clamp(Math.round(Number(el.value) || 0), 0, 4);
    setPatchField(act.track, padO, ['ops', opO, 'out'], v, v > 0 ? ('INST SPLIT → SUB ' + v) : 'INST → TRACK');
  },

  snd_n9_inst_out_cycle({ act, s }) {
    const trC = s.tracks && s.tracks[act.track];
    if (!trC || !trC.patch || !Array.isArray(trC.patch.ops)) return;
    const opC = clamp(Number(act.op || 0), 0, 3);
    const curO = clamp(Math.round((trC.patch.ops[opC] && trC.patch.ops[opC].out) || 0), 0, 4);
    const maxG = Math.max(0, (Array.isArray(s.groups) ? s.groups.length : 0));
    const nxtO = maxG === 0 ? 0 : ((curO + 1) % (maxG + 1));
    setPatchField(act.track, 0, ['ops', opC, 'out'], nxtO, nxtO > 0 ? ('INST ' + (opC + 1) + ' → SUB ' + nxtO) : ('INST ' + (opC + 1) + ' → TRACK'));
  },

  snd_n9_vec_toggle({ act, s }) {
    const trV = s.tracks && s.tracks[act.track];
    if (!trV) return;
    const nxt = trV.vecOn ? 0 : 1;
    Doc.dispatch([O.set(['tracks', act.track, 'vecOn'], nxt)], { label: nxt ? 'VECTOR XY ON' : 'VECTOR XY OFF' });
    scheduleRender();
  },

  snd_n9_toggle_fixed({ act, s }) {
    const trFx = s.tracks && s.tracks[act.track];
    const padFx = trFx && trFx.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const opFx = trFx && trFx.mode === 3 ? 0 : clamp(act.op || 0, 0, 3);
    const pFx = activePatchFor(trFx, padFx);
    const oFx = pFx && Array.isArray(pFx.ops) ? pFx.ops[opFx] : null;
    if (!oFx) return;
    const nxtFx = oFx.fixed ? 0 : 1;
    setPatchField(act.track, padFx, ['ops', opFx, 'fixed'], nxtFx, nxtFx ? 'FIXED HZ' : 'SEMITONE MODE');
  },

  snd_n9_pcm_param({ act, el, s }) {
    const trPm = s.tracks && s.tracks[act.track];
    const padPm = trPm && trPm.mode === 3 ? clamp(act.pad || 0, 0, 7) : 0;
    const opPm = trPm && trPm.mode === 3 ? 0 : clamp(act.op || 0, 0, 3);
    const pPm = activePatchFor(trPm, padPm);
    const opPcm = pPm && Array.isArray(pPm.ops) ? pPm.ops[opPm] : null;
    if (!opPcm || opPcm.type !== 'BUILT' || !opPcm.inst || !Array.isArray(opPcm.inst.parts)) return;
    const nextInst = clone(opPcm.inst);
    const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
    if (!ddP) return;
    const curSet = Object.assign({}, ddP.set || ddP.params || {});
    if (act.toggle) {
      const curV = curSet[act.key] != null ? Number(curSet[act.key]) : (act.key === 'pcmLoop' ? 1 : 0);
      curSet[act.key] = curV >= 0.5 ? 0 : 1;
    } else {
      const scale = act.scale != null ? Number(act.scale) : 1;
      curSet[act.key] = Number(el.value) * scale;
    }
    ddP.set = curSet;
    setPatchField(act.track, padPm, ['ops', opPm, 'inst'], nextInst, 'PCM ' + act.key, act.merge || null, !!act.quiet);
  },

  snd_n9_mat_click({ act, ev, el }) {
    if (ev && ev.target && ev.target.dataset && ev.target.dataset.dragged === '1') {
      delete ev.target.dataset.dragged;
      return;
    }
    openN9MatrixPopup(act.track, act.src, act.dst, el);
  },

  snd_n9_mat_clear({ act }) {
    closeN9MatrixPopup();
    Doc.dispatch([O.set(['tracks', act.track, 'patch', 'n9Mat'], [])], { label: 'CLEAR N9 MATRIX' });
  },

  snd_n9_cube_random({ act, s }) {
    const trCr = s.tracks && s.tracks[act.track];
    const padCr = act.pad || 0;
    const opCr = clamp(Math.round(act.op || 0), 0, 3);
    const patchCr = activePatchFor(trCr, padCr);
    const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
    if (!patchCr || !patchCr.ops || !patchCr.ops[opCr] || !rom.length) return;
    const multi = [];
    for (let i = 0; i < rom.length; i++) {
      const d = rom[i] && rom[i].dims;
      if (d && (d[1] > 1 || d[2] > 1 || /CUBE/i.test(rom[i].name || ''))) multi.push(i);
    }
    const pool = multi.length ? multi : rom.map((_, i) => i);
    const nextIdx = pool[Math.floor(Math.random() * pool.length)];
    const basePath = trCr.mode === 3 ? ['tracks', act.track, 'kit', padCr] : ['tracks', act.track, 'patch'];
    const pOp = clone(patchCr.ops[opCr]);
    const dd = pOp.inst && Array.isArray(pOp.inst.parts) ? pOp.inst.parts.find(pt => pt && pt.kind === 'ddsp') : null;
    if (dd) dd.set = Object.assign({}, dd.set || {}, { cubeIdx: nextIdx });
    pOp.posY = Math.round(16 + Math.random() * 96);
    pOp.posZ = Math.round(16 + Math.random() * 96);
    pOp.damp = Math.round(12 + Math.random() * 76);
    Doc.dispatch([O.set([...basePath, 'ops', opCr], pOp)], { label: 'RANDOM WAVECUBE' });
    const cname = (rom[nextIdx] && rom[nextIdx].name) || ('CUBE ' + nextIdx);
    showToast('Wavecube: ' + cname);
    previewNote(act.track, 60, 480);
  },

  snd_n9_cube_axis_mod({ act, s }) {
    const trCa = s.tracks && s.tracks[act.track];
    const padCa = act.pad || 0;
    const opCa = clamp(Math.round(act.op || 0), 0, 3);
    const patchCa = activePatchFor(trCa, padCa);
    if (!patchCa) return;
    const opLet = ['A', 'B', 'C', 'D'][opCa];
    const axis = String(act.axis || 'X').toUpperCase();
    const dst = axis === 'X' ? ('OP ' + opLet + ' TABLE Y') : (axis === 'Y' ? ('OP ' + opLet + ' TABLE Z') : ('OP ' + opLet + ' DAMP'));
    const lfoIdx = axis === 'X' ? 0 : (axis === 'Y' ? 1 : 2);
    const curR = Array.isArray(patchCa.mod) ? patchCa.mod.find(r => r && r.dst === dst) : null;
    const curAmt = curR ? Math.round(Number(curR.amt) || 0) : 0;
    const nextAmt = curAmt === 0 ? 65 : (curAmt > 0 ? -65 : 0);
    const basePath = trCa.mode === 3 ? ['tracks', act.track, 'kit', padCa] : ['tracks', act.track, 'patch'];
    if (nextAmt !== 0) {
      const nextLfo = Array.isArray(patchCa.lfo) ? clone(patchCa.lfo) : [];
      const defRates = [22, 15, 9];
      if (!nextLfo[lfoIdx]) {
        nextLfo[lfoIdx] = { shape: lfoIdx === 1 ? 1 : 0, rate: defRates[lfoIdx], div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
        Doc.dispatch([O.set([...basePath, 'lfo'], nextLfo.slice(0, 4))], { label: 'SEED LFO' });
      }
    }
    setPatchModRoute(act.track, padCa, lfoIdx, dst, nextAmt, false);
    showToast(nextAmt === 0 ? ('CUBE ' + axis + ' LFO OFF') : ('L' + (lfoIdx + 1) + ' → CUBE ' + axis + ' (' + (nextAmt > 0 ? '+' : '') + nextAmt + '%)'));
  },

  snd_n9_toggle_wave_sweep({ act, s }) {
    const trSw = s.tracks && s.tracks[act.track];
    const padSw = act.pad || 0;
    const patchSw = activePatchFor(trSw, padSw);
    if (!patchSw) return;
    const opLet = ['A', 'B', 'C', 'D'][clamp(Math.round(act.op || 0), 0, 3)];
    const dX = 'OP ' + opLet + ' TABLE Y';
    const dY = 'OP ' + opLet + ' TABLE Z';
    const dZ = 'OP ' + opLet + ' DAMP';
    const curMod = Array.isArray(patchSw.mod) ? clone(patchSw.mod) : [];
    const hasSweep = curMod.some(r => r && r.amt !== 0 && (r.dst === dX || r.dst === dY || r.dst === dZ));
    const basePath = trSw.mode === 3 ? ['tracks', act.track, 'kit', padSw] : ['tracks', act.track, 'patch'];
    if (hasSweep) {
      const nextMod = curMod.filter(r => !(r && (r.dst === dX || r.dst === dY || r.dst === dZ)));
      Doc.dispatch([O.set([...basePath, 'mod'], nextMod)], { label: 'WAVE SWEEP OFF' });
      showToast('Wave sweep OFF');
      return;
    }
    const nextMod = curMod.filter(r => !(r && (r.dst === dX || r.dst === dY || r.dst === dZ)));
    const nextLfo = Array.isArray(patchSw.lfo) ? clone(patchSw.lfo) : [];
    const seedLfo = (idx, shape, rate) => {
      const existing = nextLfo[idx];
      if (!existing) {
        nextLfo[idx] = { shape, rate, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
      } else if (existing.rate == null || existing.rate === 50) {
        nextLfo[idx] = Object.assign({}, existing, { shape, rate, depth: existing.depth != null ? existing.depth : 100 });
      }
    };
    const isCubeCore = Number(act.core) === 11;
    seedLfo(0, 0, 22);
    seedLfo(1, 1, 15);
    if (isCubeCore) {
      seedLfo(2, 0, 9);
      nextMod.push({ src: 2, dst: dX, amt: 68, via: 0 });
      nextMod.push({ src: 3, dst: dY, amt: 58, via: 0 });
      nextMod.push({ src: 12, dst: dZ, amt: 52, via: 0 });
    } else {
      nextMod.push({ src: 2, dst: dX, amt: 72, via: 0 });
      nextMod.push({ src: 3, dst: dY, amt: 42, via: 0 });
    }
    Doc.dispatch([
      O.set([...basePath, 'lfo'], nextLfo.slice(0, 4)),
      O.set([...basePath, 'mod'], nextMod.slice(0, 32)),
    ], { label: isCubeCore ? '3D WAVECUBE SWEEP ON' : 'WAVETABLE SWEEP ON' });
    showToast(isCubeCore ? '3D Wavecube Sweep ON (L1→X, L2→Y, L3→Z)' : 'Wavetable Sweep ON (L1→POS, L2→RES)');
  },

  snd_n9_vec_mod({ act, s }) {
    const trVm = s.tracks && s.tracks[act.track];
    if (!trVm || !trVm.patch) return;
    const dst = act.axis === 'Y' ? 'VEC Y' : 'VEC X';
    const curR = Array.isArray(trVm.patch.mod) ? trVm.patch.mod.find(x => x && x.dst === dst) : null;
    const curAmt = curR ? Math.round(Number(curR.amt) || 0) : 0;
    const lfoIdx = curR ? Math.max(0,N9_LFO_SRCS.indexOf(curR.src)) : (act.axis === 'Y' ? 1 : 0);
    const cycle = [0, 35, 70, 100, -50, -100];
    const ci = cycle.findIndex(v => Math.abs(v - curAmt) <= 10);
    const nxtAmt = cycle[(ci + 1) % cycle.length];
    setPatchModRoute(act.track, 0, lfoIdx, dst, nxtAmt, false);
    if (nxtAmt !== 0 && !trVm.vecOn) {
      Doc.dispatch([O.set(['tracks', act.track, 'vecOn'], 1)], { label: 'VECTOR XY ON' });
    }
  },

  async snd_n9_set_voice_core({ act, el, s }) {
    const trC = s.tracks && s.tracks[act.track];
    if (!trC) return;
    const isDrC = trC.mode === 3;
    const tStC = getTrackSoundState(act.track);
    const padC = isDrC ? clamp(act.pad != null ? act.pad : (tStC.pad || 0), 0, 7) : 0;
    const opC = clamp(act.op != null ? act.op : (isDrC ? 0 : tStC.op || 0), 0, 3);
    if (!isDrC) { tStC.op = opC; tStC.env = opC; }
    const selCore = clamp(Math.round(Number(el.value) || 0), 0, 11);
    const curPatch = activePatchFor(trC, padC);
    const curOp = curPatch && Array.isArray(curPatch.ops) ? curPatch.ops[opC] : null;
    const curDd = curOp && curOp.type === 'BUILT' && curOp.inst && Array.isArray(curOp.inst.parts)
      ? curOp.inst.parts.find(pt => pt && pt.kind === 'ddsp')
      : null;
    const curSet = curDd ? (curDd.set || curDd.params || {}) : {};
    const curProg = curSet.program != null ? clamp(Math.round(curSet.program), 0, 182) : (isDrC ? 148 : 0);
    const prevCore = curSet.coreA != null ? Math.round(curSet.coreA) : 0;
    const isPcm = selCore === 9;
    const coreA = isPcm ? 0 : selCore;
    // Pick the target core's first authentic archetype so switching cores never leaves stale GM/Choir mappings
    const v0 = (!isPcm && coreA >= 1 && coreA <= 10) ? ((SPL.meta.n9CoreVoices || [])[coreA] || [])[0] : null;
    const nextProg = v0 && v0.prog != null
      ? clamp(Math.round(v0.prog), 0, 182)
      : (coreA === 0 && !isPcm && prevCore !== 0 && curProg < 128 && !isDrC ? 128 : (coreA === 11 ? 0 : curProg));
    const instObj = await SPL.neural9Instrument(coreA, coreA, nextProg, nextProg);
    if (!instObj) return;
    const ddNew = instObj.parts && instObj.parts.find(pt => pt && pt.kind === 'ddsp');
    if (ddNew) {
      ddNew.set = Object.assign({}, ddNew.set || {}, {
        coreA, coreB: coreA,
        cubeIdx: coreA === 11 ? (curSet.cubeIdx != null ? Math.round(curSet.cubeIdx) : 36) : 0,
        pcmA: isPcm ? (curSet.pcmA != null && curSet.pcmA >= 0 ? Math.round(curSet.pcmA) : 0) : -1,
        pcmB: -1,
        pcmStart: curSet.pcmStart != null ? Number(curSet.pcmStart) : 0,
        pcmLoop: curSet.pcmLoop != null ? Number(curSet.pcmLoop) : 1,
        pcmRev: curSet.pcmRev != null ? Number(curSet.pcmRev) : 0,
      });
    }
    const nextPatch = clone(curPatch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
    if (nextPatch.algo == null) nextPatch.algo = 11;
    if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
    while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
    const curEnv = (curOp && curOp.env) ? clone(curOp.env) : { a: 4, d: 500, s: 86, r: 320 };
    const nextEnv = (!isPcm && [1, 2, 3, 4, 7, 8].includes(coreA) && (curEnv.s == null || curEnv.s < 45))
      ? Object.assign({}, curEnv, { s: 86, r: Math.max(curEnv.r || 250, 320) })
      : curEnv;
    const opUpdate = {
      type: 'BUILT', inst: instObj, pos: 0, env: nextEnv,
      level: (curOp && curOp.level != null && curOp.level > 0) ? curOp.level : 100,
    };
    if (v0) {
      opUpdate.posY = clamp(Math.round(v0.matter != null ? v0.matter : 50), 0, 127);
      opUpdate.posZ = clamp(Math.round(v0.drive != null ? v0.drive : 50), 0, 127);
      if (coreA === 7 && v0.vt != null) {
        opUpdate.voiceType = v0.vt;
        opUpdate.style = v0.style != null ? v0.style : 0;
        opUpdate.choir = v0.choir != null ? v0.choir : 1;
        opUpdate.harmony = v0.harmony != null ? v0.harmony : 0;
        opUpdate.effort = v0.effort != null ? v0.effort : 60;
        opUpdate.singRing = v0.ring != null ? v0.ring : 28;
        opUpdate.growl = v0.growl != null ? v0.growl : 0;
      }
    }
    nextPatch.ops[opC] = Object.assign({}, nextPatch.ops[opC], opUpdate);
    if (!isDrC && opC === 0) {
      const coreTag = coreA === 11 ? M.TABLE_ROM[ddNew?.set?.cubeIdx]?.name : isPcm ? 'PCM Sample' : (v0 ? v0.name : (nextProg >= 128 ? SPL.meta.physPresets.find(m => m.prog === nextProg)?.name : ((SPL.meta.gmNames || [])[nextProg] || 'NEURAL9')));
      if (coreTag) nextPatch.name = String(coreTag).slice(0, 24);
    }
    const patchPath = isDrC ? ['tracks', act.track, 'kit', padC] : ['tracks', act.track, 'patch'];
    Doc.dispatch([O.set(patchPath, nextPatch)], { label: 'VOICE CORE ' + (isPcm ? 'PCM' : coreA) });
    previewNote(act.track, isDrC ? padC : 60, 460);
  },

  async snd_n9_reset_voice({ act, s }) {
    const trR = s.tracks && s.tracks[act.track];
    if (!trR) return;
    const isDrR = trR.mode === 3;
    const tStR = getTrackSoundState(act.track);
    const padR = isDrR ? clamp(act.pad != null ? act.pad : (tStR.pad || 0), 0, 7) : 0;
    const opR = isDrR ? 0 : clamp(act.op != null ? act.op : (tStR.op || 0), 0, 3);
    const curPatch = activePatchFor(trR, padR);
    const curOp = curPatch && Array.isArray(curPatch.ops) ? curPatch.ops[opR] : null;
    const curDd = curOp && curOp.type === 'BUILT' && curOp.inst && Array.isArray(curOp.inst.parts)
      ? curOp.inst.parts.find(pt => pt && pt.kind === 'ddsp')
      : null;
    const curSet = curDd ? (curDd.set || curDd.params || {}) : {};
    const coreA = clamp(Math.round(curSet.coreA != null ? curSet.coreA : 1), 0, 11);
    const v0 = (coreA >= 1 && coreA <= 8) ? ((SPL.meta.n9CoreVoices || [])[coreA] || [])[0] : null;
    const nextProg = isDrR ? (curSet.program != null ? Math.round(curSet.program) : 148) : (v0 ? v0.prog : (coreA === 0 ? 128 : 81));
    const instObj = await SPL.neural9Instrument(coreA, coreA, nextProg, nextProg);
    if (!instObj) return;
    const nextPatch = clone(curPatch || (M.defaultPatch ? M.defaultPatch() : { name: 'NEURAL9', algo: 11, filter: 0, ops: [] }));
    if (nextPatch.algo == null) nextPatch.algo = 11;
    if (!Array.isArray(nextPatch.ops)) nextPatch.ops = [];
    while (nextPatch.ops.length < 4) nextPatch.ops.push({ type: 'OFF', level: 0 });
    const defEnv = isDrR ? { a: 1, d: 280, s: 0, r: 120 } : neural9DefaultEnv(coreA, coreA, nextProg, '', 50);
    nextPatch.ops[opR] = Object.assign({}, nextPatch.ops[opR], {
      type: 'BUILT', inst: instObj,
      level: 100, pan: 0, coarse: 0, fine: 0, fixed: 0, hz: 440,
      ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
      pos: 0,
      posY: v0 ? v0.matter : 64,
      posZ: v0 ? v0.drive : 64,
      damp: 50, snap: isDrR ? 72 : 0, cons: 58, breath: 25,
      pw: 50, fb: 50,
      env: defEnv,
      ...(coreA === 7 ? { voiceType: 2, style: 0, choir: 4, harmony: 2, effort: 58, diction: 72, singRing: 38, growl: 0, legato: 50, vowel: 0, vibRate: 5.5 } : {}),
    });
    if (!isDrR && opR === 0) {
      const lblR = v0 ? v0.name : (coreA === 0 ? 'Model Grand Piano' : 'Init Voice');
      nextPatch.name = String(lblR).slice(0, 24);
    }
    Doc.dispatch([O.set(isDrR ? ['tracks', act.track, 'kit', padR] : ['tracks', act.track, 'patch'], nextPatch)], { label: 'RESET VOICE ' + (opR + 1) });
    previewNote(act.track, isDrR ? padR : 60, 460);
    showToast('Reset Voice ' + (opR + 1) + ' to clean defaults');
  },

  async snd_n9_reset_sound({ act, s }) {
    const trRs = s.tracks && s.tracks[act.track];
    if (!trRs || trRs.mode === 3) return;
    const instObj = await SPL.neural9Instrument(1, 1, 81, 81);
    if (!instObj) return;
    const nextPatch = clone(trRs.patch || (M.defaultPatch ? M.defaultPatch() : { name: 'Init Clean Synth', algo: 11, ops: [] }));
    nextPatch.name = 'Init Clean Synth';
    nextPatch.algo = 11;
    nextPatch.filter = 1;
    nextPatch.cut = 112;
    nextPatch.res = 8;
    nextPatch.fenv = 0;
    nextPatch.drive = 0;
    nextPatch.menv = { a: 4, d: 350, s: 0, r: 220 };
    nextPatch.n9Input = [];
    nextPatch.n9Mat = [];
    nextPatch.mod = [];
    nextPatch.ops = [
      {
        type: 'BUILT', inst: instObj, level: 100, pan: 0, coarse: 0, fine: 0, fixed: 0, hz: 440,
        ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
        pos: 0, posY: 12, posZ: 48, damp: 35, snap: 0, cons: 62, breath: 20, pw: 50, fb: 50,
        env: { a: 4, d: 400, s: 88, r: 260 },
      },
      { type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } },
      { type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } },
      { type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } },
    ];
    const tStRs = getTrackSoundState(act.track);
    tStRs.op = 0;
    tStRs.env = 0;
    Doc.dispatch([
      O.set(['tracks', act.track, 'patch'], nextPatch),
      O.set(['tracks', act.track, 'vecOn'], 0),
      O.set(['tracks', act.track, 'vecX'], 0),
      O.set(['tracks', act.track, 'vecY'], 0),
      O.set(['tracks', act.track, 'vecOrbit'], 0),
    ], { label: 'RESET SOUND' });
    previewNote(act.track, 60, 480);
    showToast('Reset track sound to Init Clean Synth');
  },

  async snd_n9_load_sound_preset({ act, el, s }) {
    if (el.value === '') return;
    const trSp = s.tracks && s.tracks[act.track];
    if (!trSp || trSp.mode === 3) return;
    const preset = (SPL.meta.n9SoundPresets || [])[Number(el.value)];
    if (!preset) return;
    const nextPatch = clone(trSp.patch || (M.defaultPatch ? M.defaultPatch() : { name: preset.name, algo: 11, ops: [] }));
    nextPatch.name = String(preset.name || 'NEURAL9').slice(0, 24);
    nextPatch.algo = 11;
    nextPatch.filter = preset.filter != null ? preset.filter : 0;
    nextPatch.cut = preset.cut != null ? preset.cut : 127;
    nextPatch.res = preset.res != null ? preset.res : 0;
    nextPatch.fenv = preset.fenv != null ? preset.fenv : 0;
    nextPatch.drive = preset.drive != null ? preset.drive : 0;
    if (preset.menv) nextPatch.menv = clone(preset.menv);
    nextPatch.n9Input = [];
    nextPatch.n9Mat = Array.isArray(preset.n9_mat) ? clone(preset.n9_mat) : [];
    nextPatch.mod = Array.isArray(preset.mod) ? clone(preset.mod) : [];
    if (Array.isArray(preset.lfo) && preset.lfo.length > 0) {
      const baseLfo = Array.isArray(nextPatch.lfo) ? clone(nextPatch.lfo) : [];
      for (let li = 0; li < preset.lfo.length; li++) {
        const pl = preset.lfo[li];
        if (!pl) continue;
        const prev = baseLfo[li] || { shape: 0, rate: 50, div: 0, delay: 0, retrig: 0, uni: 0, depth: 100 };
        baseLfo[li] = Object.assign({}, prev, {
          shape: pl.shape != null ? clamp(Math.round(pl.shape), 0, 13) : prev.shape,
          rate: pl.rate != null ? clamp(Number(pl.rate), 0, 127) : prev.rate,
          div: pl.div != null ? clamp(Math.round(pl.div), 0, 20) : prev.div,
          delay: pl.delay != null ? clamp(Number(pl.delay), 0, 10000) : prev.delay,
          retrig: pl.retrig != null ? (pl.retrig ? 1 : 0) : prev.retrig,
          uni: pl.uni != null ? (pl.uni ? 1 : 0) : prev.uni,
          depth: pl.depth != null ? clamp(Number(pl.depth), 0, 100) : (prev.depth != null ? prev.depth : 100),
        });
      }
      nextPatch.lfo = baseLfo;
    }
    nextPatch.ops = [];
    const pv = Array.isArray(preset.voices) ? preset.voices : [];
    for (let oi = 0; oi < 4; oi++) {
      const vp = pv[oi];
      if (!vp || !vp.on) {
        nextPatch.ops.push({ type: 'OFF', level: 0, ratio: 3, fine: 0, coarse: 0, fixed: 0, hz: 440, pan: 0, env: { a: 4, d: 300, s: 80, r: 250 } });
        continue;
      }
      const isPcm = vp.core === 9;
      const coreA = isPcm ? 0 : clamp(Math.round(vp.core || 0), 0, 11);
      const progA = clamp(Math.round(vp.prog || 0), 0, 182);
      const instObj = await SPL.neural9Instrument(coreA, coreA, progA, progA);
      if (instObj && Array.isArray(instObj.parts)) {
        const ddNew = instObj.parts.find(pt => pt && pt.kind === 'ddsp');
        if (ddNew) {
          ddNew.set = Object.assign({}, ddNew.set || {}, {
            coreA, coreB: coreA,
            cubeIdx: vp.cube != null ? Math.round(vp.cube) : 0,
            pcmA: isPcm ? (vp.pcm != null ? vp.pcm : 0) : -1,
            pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0,
          });
        }
      }
      nextPatch.ops.push({
        type: 'BUILT', inst: instObj,
        level: vp.level != null ? vp.level : 100,
        pan: vp.pan != null ? vp.pan : 0,
        coarse: vp.semi != null ? vp.semi : 0,
        fine: vp.fine != null ? vp.fine : 0,
        fixed: vp.fixed ? 1 : 0,
        hz: vp.hz != null ? vp.hz : 440,
        ratio: 3, keytrack: 1, unison: 1, detune: 0, vel: 50,
        pos: 0,
        posY: vp.matter != null ? vp.matter : 50,
        posZ: vp.drive != null ? vp.drive : 64,
        damp: vp.uni != null ? vp.uni : 50,
        snap: vp.strike != null ? vp.strike : 0,
        cons: vp.bright != null ? vp.bright : 58,
        breath: vp.space != null ? vp.space : 40,
        pw: 50, fb: 50,
        env: vp.env ? clone(vp.env) : { a: 4, d: 500, s: 80, r: 300 },
        ...(coreA === 7 ? {
          voiceType: vp.vt != null ? vp.vt : 2,
          style: vp.style != null ? vp.style : 0,
          choir: vp.choir != null ? vp.choir : 4,
          harmony: vp.harmony != null ? vp.harmony : 0,
          effort: vp.effort != null ? vp.effort : 58,
          diction: 72,
          singRing: vp.ring != null ? vp.ring : 30,
          growl: vp.growl != null ? vp.growl : 0,
          legato: 50, vowel: 0, vibRate: 5.5,
        } : {}),
      });
    }
    const tStSp = getTrackSoundState(act.track);
    tStSp.op = 0;
    tStSp.env = 0;
    Doc.dispatch([
      O.set(['tracks', act.track, 'patch'], nextPatch),
      O.set(['tracks', act.track, 'vecOn'], preset.vec_on ? 1 : 0),
      O.set(['tracks', act.track, 'vecX'], preset.vec_x != null ? preset.vec_x : 0),
      O.set(['tracks', act.track, 'vecY'], preset.vec_y != null ? preset.vec_y : 0),
      O.set(['tracks', act.track, 'vecOrbit'], preset.vec_orbit || 0),
    ], { label: 'PRESET ' + nextPatch.name });
    previewNote(act.track, 60, 620);
  },

  snd_n9_vec_orbit({ act, el, s }) {
    const trV = s.tracks && s.tracks[act.track];
    if (!trV) return;
    const v = clamp(Math.round(Number(el.value) || 0), 0, 3);
    Doc.dispatch([O.set(['tracks', act.track, 'vecOrbit'], v)], { label: 'VECTOR ORBIT' });
    scheduleRender();
  },

  snd_n9_bus_fx({ act, s }) {
    const trF = s.tracks && s.tracks[act.track];
    const tStF = getTrackSoundState(act.track);
    const isDrF = !!(trF && trF.mode === 3);
    const padF = isDrF ? clamp(tStF.pad || 0, 0, 7) : 0;
    const opF = isDrF ? 0 : clamp(tStF.op || 0, 0, 3);
    const patchF = activePatchFor(trF, padF);
    const curOp = patchF && Array.isArray(patchF.ops) ? patchF.ops[opF] : null;
    if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
    const nextInst = clone(curOp.inst);
    const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
    if (!ddP) return;
    const curB = (ddP.set && ddP.set.busFx >= 0.5) ? 1 : 0;
    const nxtB = curB ? 0 : 1;
    ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { busFx: nxtB });
    setPatchField(act.track, padF, ['ops', opF, 'inst'], nextInst, nxtB ? 'SHARED BUS FX' : 'PER-VOICE FX');
  },

  snd_n9_cube({ act, el, s }) {
    const trW = s.tracks && s.tracks[act.track];
    if (!trW) return;
    const isDrW = trW.mode === 3;
    const tStW = getTrackSoundState(act.track);
    const padW = isDrW ? clamp(act.pad != null ? act.pad : (tStW.pad || 0), 0, 7) : 0;
    const opW = isDrW ? 0 : clamp(act.op != null ? act.op : (tStW.op || 0), 0, 3);
    const nextCube = clamp(Math.round(Number(el.value) || 0), 0, 255);
    const pW = clone(activePatchFor(trW, padW) || {});
    if (!Array.isArray(pW.ops) || !pW.ops[opW]) return;
    const oW = pW.ops[opW];
    if (!oW.inst || !Array.isArray(oW.inst.parts)) return;
    const ddW = oW.inst.parts.find(pt => pt && pt.kind === 'ddsp');
    if (!ddW) return;
    ddW.set = Object.assign({}, ddW.set || {}, { coreA: 11, coreB: 11, cubeIdx: nextCube });
    const basePath = isDrW ? ['tracks', act.track, 'kit', padW] : ['tracks', act.track, 'patch'];
    Doc.dispatch([O.set(basePath, pW)], { label: 'SELECT WAVECUBE' });
    previewNote(act.track, isDrW ? padW : 60, 420);
  },

  snd_n9_pcm({ act, el, s }) {
    const trP = s.tracks && s.tracks[act.track];
    const tStP = getTrackSoundState(act.track);
    const isDrP = !!(trP && trP.mode === 3);
    const padP = isDrP ? clamp(tStP.pad || 0, 0, 7) : 0;
    const opP = isDrP ? 0 : clamp(act.op != null ? Number(act.op) : (tStP.op || 0), 0, 3);
    const key = act.slot === 'B' ? 'pcmB' : 'pcmA';
    const val = Math.round(Number(el.value));
    const applyIdx = si => {
      const pNow = activePatchFor(song().tracks[act.track], padP);
      const curOp = pNow && Array.isArray(pNow.ops) ? pNow.ops[opP] : null;
      if (!curOp || curOp.type !== 'BUILT' || !curOp.inst || !Array.isArray(curOp.inst.parts)) return;
      const nextInst = clone(curOp.inst);
      const ddP = nextInst.parts.find(pt => pt && pt.kind === 'ddsp');
      if (!ddP) return;
      ddP.set = Object.assign({}, ddP.set || ddP.params || {}, { [key]: si });
      setPatchField(act.track, padP, ['ops', opP, 'inst'], nextInst, si >= 0 ? ('PCM #' + si) : 'SYNTH');
      previewNote(act.track, isDrP ? padP : 60, 480);
    };
    if (val === -999 && typeof M.importSample === 'function') {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'audio/*,.wav,.aiff,.mp3,.ogg,.flac';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        try {
          const ab = await f.arrayBuffer();
          const si = await M.importSample(ab, f.name.replace(/\.[^.]+$/, '').slice(0, 14));
          if (typeof si === 'number' && si >= 0) applyIdx(si);
        } catch (e) { console.error('PCM import failed:', e); }
      };
      inp.click();
      return;
    }
    applyIdx(val);
  },
});
