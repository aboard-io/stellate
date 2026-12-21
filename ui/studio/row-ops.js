// Transforms in a track's row: the lanes, drawn and edited in place.

import { clamp, clone, E, M, song, SPL } from './base.js';
import { live, ui } from './state.js';
import { on, onDrag, trackMouse } from './actions.js';
import { saveUiStateSync } from './save.js';
import { commitTransforms, getOrCreateTfState } from './transforms.js';
import { mountNode } from './mount.js';
import { scheduleRender } from './render.js';

function uniqueLayerKey(layers, op) {
  const used = new Set((layers || []).map(l => l && l.key));
  if (!used.has(op)) return op;
  let n = 2;
  while (used.has(op + '#' + n)) n++;
  return op + '#' + n;
}

export function getTrackOpsState(s, ti) {
  const k = String(ti);
  const secs = (s && s.sections) || [];
  const tr = s && s.tracks && s.tracks[ti];
  const isDrums = !!(tr && tr.mode === 3);
  const defaultOps = isDrums ? ['slice', 'dense'] : ['trans', 'stacc'];
  if (!ui.track_ops[k]) {
    let pick = clamp(ui.selected_sec || 0, 0, Math.max(0, secs.length - 1));
    const hasPatAt = idx => {
      const sc = E.sceneOf(s, idx);
      return !!(sc && sc.pats && sc.pats[ti] != null && sc.pats[ti] >= 0);
    };
    if (secs.length && !hasPatAt(pick)) {
      for (let i = 0; i < secs.length; ++i) {
        if (hasPatAt(i)) { pick = i; break; }
      }
    }
    ui.track_ops[k] = {
      sec: pick,
      comb_voice: -1,
      active_layers: defaultOps.map(op => ({ key: op, op, voice: -1 })),
    };
  }
  const st = ui.track_ops[k];
  if (!Array.isArray(st.active_layers) || !st.active_layers.length) {
    if (Array.isArray(st.active_lanes) && st.active_lanes.length) {
      st.active_layers = st.active_lanes.map(op => ({ key: op, op, voice: -1 }));
    } else {
      st.active_layers = defaultOps.map(op => ({ key: op, op, voice: -1 }));
    }
  }
  if (st.comb_voice == null) st.comb_voice = -1;
  if (secs.length) st.sec = clamp(st.sec || 0, 0, secs.length - 1);
  else st.sec = 0;
  return st;
}

export function flatDeckOps(isDrums) {
  const deck = SPL.meta.deck || {};
  const cats = isDrums ? ['time', 'order', 'shape'] : ['time', 'pitch', 'order', 'shape'];
  const catNames = { time: 'Time', pitch: 'Pitch', order: 'Order', shape: 'Shape' };
  const out = [];
  for (const cat of cats) {
    const arr = deck[cat] || [];
    for (const item of arr) {
      if (item && item.op) {
        out.push({
          label: item.title || item.l || item.op,
          cat: catNames[cat] || cat,
          sub: item.op,
          op: item.op,
          args: item.args ? Object.assign({}, item.args) : {},
        });
      }
    }
  }
  return out;
}

export function clampGridDiv(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 1;
  if (n <= 0.35) return 0.25;
  if (n <= 0.75) return 0.5;
  return clamp(Math.round(n), 1, 32);
}

function gridDesc(div) {
  const d = clampGridDiv(div);
  if (d <= 0.26) return '4 bars/step';
  if (d <= 0.51) return '2 bars/step';
  if (d <= 1.01) return '1 bar/step';
  if (d === 2) return '1/2 note';
  if (d === 3) return '1/2T triplet';
  if (d === 4) return '1/4 beat';
  if (d === 6) return '1/4T triplet';
  if (d === 8) return '1/8 note';
  if (d === 12) return '1/8T triplet';
  if (d === 16) return '1/16 step';
  if (d === 24) return '1/16T triplet';
  if (d >= 32) return '1/32 step';
  return d + '/bar';
}

export function noteOnsetsForSection(baseNotes, baseLen, nBars) {
  const span = Math.max(16, baseLen || 16);
  const total = Math.max(16, nBars * 16);
  const seen = new Set();
  const out = [];
  for (let off = 0; off < total; off += span) {
    for (const nt of (baseNotes || [])) {
      if (!nt || nt.s >= span) continue;
      const absS = off + nt.s;
      if (absS >= total) continue;
      const k = Math.round(absS * 4);
      if (!seen.has(k)) { seen.add(k); out.push(absS); }
    }
  }
  return out;
}

function resampleLaneCurve(oldArr, oldDiv, newDiv, nBars, ident) {
  const oDiv = clampGridDiv(oldDiv || 1);
  const nDiv = clampGridDiv(newDiv || 1);
  const total = Math.max(1, Math.ceil(nBars * nDiv));
  const src = Array.isArray(oldArr) && oldArr.length ? oldArr : [ident];
  return Array.from({ length: total }, (_, i) => {
    const srcIdx = Math.min(src.length - 1, Math.floor((i * oDiv) / nDiv));
    return src[srcIdx] != null ? src[srcIdx] : ident;
  });
}

on({
  open_ops_inline({ act, s }) {
    const ti = clamp(act.track != null ? act.track : 0, 0, Math.max(0, s.tracks.length - 1));
    ui.editor = null;
    ui.cell_pop = null;
    ui.chord_pop = null;
    ui.tf = null;
    ui.active_track = ti;
    if (ui.tab !== 'ops') ui.row_views[String(ti)] = 'ops';
    else delete ui.row_views[String(ti)];
    const opsSt = getTrackOpsState(s, ti);
    if (act.sec != null && s.sections[act.sec]) opsSt.sec = act.sec;
    saveUiStateSync();
    scheduleRender();
  },

  iops_add_lane({ act, s }) {
    const tr = s.tracks[act.track];
    const isDrums = !!(tr && tr.mode === 3);
    const opsSt = getTrackOpsState(s, act.track);
    const allL = (SPL.meta.lanes || []).filter(l => !(isDrums && l.pitch));
    const existingOps = new Set(opsSt.active_layers.map(ly => ly.op));
    const next = allL.find(l => !existingOps.has(l.op)) || allL[0];
    if (next) {
      const key = uniqueLayerKey(opsSt.active_layers, next.op);
      opsSt.active_layers.push({ key, op: next.op, voice: isDrums ? (opsSt.comb_voice != null ? opsSt.comb_voice : -1) : -1 });
      saveUiStateSync();
      scheduleRender();
    }
  },

  iops_add_lane_sel({ act, el, s }) {
    const val = String(el.value || '');
    if (!val) return;
    const tr = s.tracks[act.track];
    const isDrums = !!(tr && tr.mode === 3);
    const opsSt = getTrackOpsState(s, act.track);
    const key = uniqueLayerKey(opsSt.active_layers, val);
    opsSt.active_layers.push({ key, op: val, voice: isDrums ? (opsSt.comb_voice != null ? opsSt.comb_voice : -1) : -1 });
    saveUiStateSync();
    scheduleRender();
  },

  iops_change_lane({ act, el, s }) {
    const val = String(el.value || '');
    if (!val) return;
    const opsSt = getTrackOpsState(s, act.track);
    if (act.idx >= 0 && act.idx < opsSt.active_layers.length) {
      const old = opsSt.active_layers[act.idx];
      const nextKey = uniqueLayerKey(opsSt.active_layers.filter((_, i) => i !== act.idx), val);
      opsSt.active_layers[act.idx] = { key: nextKey, op: val, voice: old.voice != null ? old.voice : -1 };
      saveUiStateSync();
      scheduleRender();
    }
  },

  async iops_remove_lane({ act, s }) {
    const opsSt = getTrackOpsState(s, act.track);
    if (act.idx >= 0 && act.idx < opsSt.active_layers.length) {
      const removed = opsSt.active_layers.splice(act.idx, 1)[0];
      if (!opsSt.active_layers.length) {
        if (ui.tab !== 'arrange') ui.row_views[String(act.track)] = 'arrange';
        else delete ui.row_views[String(act.track)];
      }
      const tr = s.tracks[act.track];
      for (let k = 0; k < (s.sections || []).length; ++k) {
        const sc = E.sceneOf(s, k);
        const pIdx = sc && sc.pats ? sc.pats[act.track] : -1;
        if (pIdx == null || pIdx < 0 || !tr || !tr.patterns[pIdx]) continue;
        const st = getOrCreateTfState(s, k, act.track);
        if (removed && st.lanes[removed.key]) delete st.lanes[removed.key];
        await commitTransforms(k, act.track, st, null, 'REMOVE OP LANE');
      }
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
    }
  },

  async iops_set_voice({ act, el, s }) {
    const nextVoice = Math.round(Number(el.value));
    const opsSt = getTrackOpsState(s, act.track);
    if (act.idx >= 0 && act.idx < opsSt.active_layers.length) {
      opsSt.active_layers[act.idx].voice = Number.isFinite(nextVoice) ? nextVoice : -1;
      const tr = s.tracks[act.track];
      for (let k = 0; k < (s.sections || []).length; ++k) {
        const sc = E.sceneOf(s, k);
        const pIdx = sc && sc.pats ? sc.pats[act.track] : -1;
        if (pIdx == null || pIdx < 0 || !tr || !tr.patterns[pIdx]) continue;
        const st = getOrCreateTfState(s, k, act.track);
        await commitTransforms(k, act.track, st, null, 'DRUM VOICE SCOPE');
      }
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
    }
  },

  iops_set_comb_voice({ act, el, s }) {
    const nextVoice = Math.round(Number(el.value));
    const opsSt = getTrackOpsState(s, act.track);
    opsSt.comb_voice = Number.isFinite(nextVoice) ? nextVoice : -1;
    saveUiStateSync();
    scheduleRender();
  },

  async iops_set_grid({ act, el, s }) {
    const newDiv = clampGridDiv(el.value);
    const lane = (SPL.meta.lanes || []).find(l => l.op === act.op);
    const layerKey = act.key || act.op;
    if (!lane) return;
    const tr = s.tracks[act.track];
    for (let k = 0; k < (s.sections || []).length; ++k) {
      const sc = E.sceneOf(s, k);
      const pIdx = sc && sc.pats ? sc.pats[act.track] : -1;
      if (pIdx == null || pIdx < 0 || !tr || !tr.patterns[pIdx]) continue;
      const st = getOrCreateTfState(s, k, act.track);
      const oldDiv = clampGridDiv((st.grids && st.grids[layerKey]) || 1);
      st.grids[layerKey] = newDiv;
      st.lanes[layerKey] = resampleLaneCurve(st.lanes[layerKey], oldDiv, newDiv, st.nBars, lane.ident);
      const anyActive = st.lanes[layerKey].some(v => Math.abs(v - lane.ident) > 1e-6);
      if (anyActive) {
        await commitTransforms(k, act.track, st, null, 'OP GRID ' + gridDesc(newDiv));
      }
    }
    if (M.flush) M.flush();
    saveUiStateSync();
    scheduleRender();
  },

  async iops_apply_op_sel({ act, el, s }) {
    if (el.value === '') return;
    const tr = s.tracks[act.track];
    const isDrums = !!(tr && tr.mode === 3);
    const list = flatDeckOps(isDrums);
    const chosen = list[Number(el.value)];
    if (!chosen || !s.sections[act.sec] || !tr) return;
    const opsSt = getTrackOpsState(s, act.track);
    const st = getOrCreateTfState(s, act.sec, act.track);
    const spec = Object.assign({ op: chosen.op }, chosen.args || {});
    if (isDrums && opsSt.comb_voice != null && opsSt.comb_voice >= 0) spec.voice = opsSt.comb_voice;
    st.ops = (st.ops || []).concat([spec]);
    await commitTransforms(act.sec, act.track, st, null, 'ADD OP ' + String(chosen.op || '').toUpperCase());
    if (M.flush) M.flush();
    saveUiStateSync();
    scheduleRender();
  },

  async iops_remove_op({ act, s }) {
    if (!s.sections[act.sec] || !s.tracks[act.track]) return;
    const st = getOrCreateTfState(s, act.sec, act.track);
    if (Array.isArray(st.ops) && act.idx >= 0 && act.idx < st.ops.length) {
      st.ops.splice(act.idx, 1);
      await commitTransforms(act.sec, act.track, st, null, 'REMOVE OP');
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
    }
  },

  async iops_cycle({ act, s }) {
    if (!s.sections[act.sec] || !s.tracks[act.track]) return;
    const st = getOrCreateTfState(s, act.sec, act.track);
    const layerKey = act.key || act.op;
    const cur = st.cycle[layerKey] || 0;
    const nextCyc = cur === 0 ? 1 : (cur === 1 ? 2 : (cur === 2 ? 4 : 0));
    st.cycle[layerKey] = nextCyc;
    const div = clampGridDiv((st.grids && st.grids[layerKey]) || 1);
    const cycCells = Math.max(0, Math.round(nextCyc * div));
    const totalCells = Math.max(1, Math.ceil(st.nBars * div));
    if (cycCells > 0 && Array.isArray(st.lanes[layerKey])) {
      const arr = st.lanes[layerKey];
      for (let j = cycCells; j < totalCells; ++j) arr[j] = arr[j % cycCells];
    }
    await commitTransforms(act.sec, act.track, st, null, 'CYCLE LANE');
    if (M.flush) M.flush();
    saveUiStateSync();
    scheduleRender();
  },

  async iops_toggle_fit({ act, s }) {
    if (!s.sections[act.sec] || !s.tracks[act.track]) return;
    const st = getOrCreateTfState(s, act.sec, act.track);
    st.fitOn = !st.fitOn;
    await commitTransforms(act.sec, act.track, st, null, 'FIT SCALE');
    if (M.flush) M.flush();
    saveUiStateSync();
    scheduleRender();
  },

  async iops_surprise({ act, s }) {
    if (!s.sections[act.sec] || !s.tracks[act.track]) return;
    const tr = s.tracks[act.track];
    const st = getOrCreateTfState(s, act.sec, act.track);
    const pool = (tr.mode === 3 ? SPL.meta.surpriseDrums : SPL.meta.surpriseMelodic) || [];
    if (pool.length) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      st.ops = Array.isArray(pick) ? clone(pick) : (Array.isArray(pick.ops) ? clone(pick.ops) : []);
      await commitTransforms(act.sec, act.track, st, null, 'SURPRISE OPS');
      if (M.flush) M.flush();
      saveUiStateSync();
      scheduleRender();
    }
  },

  async iops_clear({ act, s }) {
    if (!s.sections[act.sec] || !s.tracks[act.track]) return;
    const st = getOrCreateTfState(s, act.sec, act.track);
    (SPL.meta.lanes || []).forEach(l => {
      const div = clampGridDiv((st.grids && st.grids[l.op]) || 1);
      st.lanes[l.op] = Array(Math.max(1, Math.ceil(st.nBars * div))).fill(l.ident);
    });
    for (const ly of (st.layers || [])) {
      const lDef = (SPL.meta.lanes || []).find(l => l.op === ly.op);
      if (!lDef) continue;
      const div = clampGridDiv((st.grids && st.grids[ly.key]) || 1);
      st.lanes[ly.key] = Array(Math.max(1, Math.ceil(st.nBars * div))).fill(lDef.ident);
    }
    st.ops = [];
    st.cycle = {};
    await commitTransforms(act.sec, act.track, st, null, 'CLEAR OPS');
    if (M.flush) M.flush();
    saveUiStateSync();
    scheduleRender();
  },
});

onDrag({
  inline_ops_lane({ el, spec, e }) {
    e.preventDefault();
    e.stopPropagation();
    const s = song();
    if (!s || !s.sections[spec.sec] || !s.tracks[spec.track]) return;
    const st = getOrCreateTfState(s, spec.sec, spec.track);
    const lane = (SPL.meta.lanes || []).find(l => l.op === spec.op);
    if (!lane) return;
    const layerKey = spec.key || lane.op;
    const div = clampGridDiv((st.grids && st.grids[layerKey]) || 1);
    const totalCells = Math.max(1, Math.ceil(st.nBars * div));
    const noteTs = noteOnsetsForSection(st.baseNotes, st.baseLen, st.nBars);
    const now = Date.now();
    const tapKey = spec.track + ':' + spec.sec + ':' + layerKey;
    if (live.lastLaneTap.op === tapKey && now - live.lastLaneTap.time < 320) {
      live.lastLaneTap = { op: '', time: 0 };
      st.lanes[layerKey] = Array(totalCells).fill(lane.ident);
      commitTransforms(spec.sec, spec.track, st, null, 'CLEAR ' + lane.name.toUpperCase()).then(() => {
        if (M.flush) M.flush();
        saveUiStateSync();
        scheduleRender();
      });
      return;
    }
    live.lastLaneTap = { op: tapKey, time: now };
    const dragId = 'iops:' + spec.track + ':' + spec.sec + ':' + layerKey + ':' + now;
    const locked = new Set(st.locked || []);
    const cyc = st.cycle[layerKey] || 0;
    const cycCells = Math.max(0, Math.round(cyc * div));
    let last = null;
    let dragTick = 0;

    const updateClipPreviewLive = async () => {
      const sNow = song();
      const trNow = sNow && sNow.tracks[spec.track];
      const scNow = E.sceneOf(sNow, spec.sec);
      const secNow = sNow && sNow.sections[spec.sec];
      const pIdx = scNow && scNow.pats ? scNow.pats[spec.track] : -1;
      const patNow = trNow && pIdx >= 0 ? trNow.patterns[pIdx] : null;
      if (!patNow || !secNow) return;
      const bars = (secNow.bars || 4) * (secNow.repeat || 1);
      const col = ['#ff6633', '#ffbb22', '#99dd44', '#33ccbb', '#55aaff', '#8877ff', '#cc66ee', '#ff77bb'][spec.track % 8];
      const svgTree = await SPL.call('ui_clip_notes_svg', {
        name: patNow.name || 'A',
        len: patNow.len || 16,
        notes: (patNow.notes || []).map(n => ({ s: n.s, n: n.n, l: n.l || 1, v: n.v != null ? n.v : 100, o: n.o || 0, r: n.r || 1 })),
      }, trNow.mode === 3, bars, col);
      const cell = document.querySelector('.track-cell[data-sec="' + spec.sec + '"][data-track="' + spec.track + '"] .clip-box');
      if (cell && svgTree) {
        const oldSvg = cell.querySelector('.clip-notes, svg');
        const mounted = mountNode(svgTree, false);
        if (oldSvg && mounted) oldSvg.replaceWith(mounted);
      }
    };

    const paintAt = async ev => {
      const tickId = ++dragTick;
      const r = el.getBoundingClientRect();
      const k = clamp(Math.floor(((ev.clientX - r.left) / Math.max(1, r.width)) * totalCells), 0, totalCells - 1);
      const f = clamp(1 - ((ev.clientY - r.top) / Math.max(1, r.height) - 0.10) / 0.76, 0, 1);
      const targets = [];
      if (last && last.k !== k) {
        const dir = k > last.k ? 1 : -1;
        for (let j = last.k + dir; j !== k + dir; j += dir) {
          targets.push([j, last.f + ((f - last.f) * (j - last.k)) / (k - last.k)]);
        }
      } else targets.push([k, f]);
      last = { k, f };
      for (const [cellK, fracVal] of targets) {
        const v = await SPL.laneF2V(lane, fracVal);
        for (let j = 0; j < totalCells; ++j) {
          if (locked.has(Math.floor(j / Math.max(0.25, div)))) continue;
          if (cycCells ? (j % cycCells !== cellK % cycCells) : j !== cellK) continue;
          st.lanes[layerKey][j] = v;
        }
      }
      if (tickId !== dragTick) return;
      await commitTransforms(spec.sec, spec.track, st, dragId, 'DRAW ' + lane.name.toUpperCase());
      if (M.flush) M.flush();
      if (tickId !== dragTick) return;
      const rendered = await SPL.renderLaneSvg(lane, st.nBars, cyc, st.locked, st.lanes[layerKey], div, noteTs);
      if (tickId !== dragTick) return;
      el.innerHTML = '';
      el.appendChild(mountNode(rendered.svg, true));
      if (Array.isArray(rendered.labels) && rendered.labels.length) {
        const segW = Math.max(1, r.width);
        const wrap = document.createElement('div');
        wrap.className = 'op-cell-labels';
        for (const lb of rendered.labels) {
          if ((lb.width / 100) * segW < 26) continue;
          const sp = document.createElement('span');
          sp.className = 'op-cell-lbl';
          sp.style.left = lb.left.toFixed(1) + '%';
          sp.style.width = lb.width.toFixed(1) + '%';
          sp.style.top = lb.top.toFixed(1) + '%';
          sp.textContent = lb.text;
          wrap.appendChild(sp);
        }
        el.appendChild(wrap);
      }
      const rowEl = el.closest('.row-op-lane');
      const valEl = rowEl && rowEl.querySelector('.op-lane-readout, .op-lane-sum');
      if (valEl) valEl.textContent = gridDesc(div) + ' · ' + (rendered.summary || lane.sub || 'drag cells');
      await updateClipPreviewLive();
    };

    paintAt(e);
    const onMove = mv => { paintAt(mv); };
    const onUp = () => {
      saveUiStateSync();
      scheduleRender();
    };
    trackMouse(onMove, onUp);
  },
});
