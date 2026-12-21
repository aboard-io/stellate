// The transforms page: tiles, lanes and the SPL behind them.

import { clamp, clone, Doc, E, H, isPlaying, O, song, SPL } from './base.js';
import { live, ui } from './state.js';
import { on, onDrag, trackMouse } from './actions.js';
import { playFromBar, stopChordLoop, stopPlayback } from './transport.js';
import { dispatchQuiet, ensureWritableSlotPattern } from './document.js';
import { openCellEditor } from './notes.js';
import { getTrackOpsState } from './row-ops.js';
import { mountNode } from './mount.js';
import { scheduleRender } from './render.js';

export const tfMemory = new Map();
export let tfRuntime = { view: null, splCode: '', customSplDirty: false, gen: 0 };

function tfStateKey(s, secIdx, trackIdx) {
  const sec = s.sections && s.sections[secIdx];
  return (sec ? sec.scene : secIdx) + ':' + trackIdx;
}

export function getOrCreateTfState(s, secIdx, trackIdx) {
  const key = tfStateKey(s, secIdx, trackIdx);
  const sec = s.sections[secIdx];
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  const nBars = clamp((sec ? (sec.bars || 4) * (sec.repeat || 1) : 4), 1, 16);
  const pIdx = sc && sc.pats ? sc.pats[trackIdx] : -1;
  const pat = tr && pIdx >= 0 ? tr.patterns[pIdx] : null;
  let st = tfMemory.get(key);
  if (!st || st.patIdx !== pIdx) {
    st = {
      patIdx: pIdx,
      baseNotes: pat ? clone(pat.notes || []) : [],
      baseLen: pat ? (pat.len || 16) : 16,
      lanes: {}, grids: {}, cycle: {}, locked: [], fitOn: true, ops: [],
    };
    tfMemory.set(key, st);
  }
  if (!st.grids || typeof st.grids !== 'object') st.grids = {};
  const opsSt = getTrackOpsState(s, trackIdx);
  st.layers = opsSt.active_layers.map(ly => ({ key: ly.key, op: ly.op, voice: ly.voice != null ? ly.voice : -1 }));
  (SPL.meta.lanes || []).forEach(l => {
    const div = clamp(Math.round(Number(st.grids[l.op]) || 1), 1, 16);
    st.grids[l.op] = div;
    const needLen = nBars * div;
    const cur = st.lanes[l.op] || [];
    st.lanes[l.op] = Array.from({ length: needLen }, (_, i) => (cur[i] != null ? cur[i] : l.ident));
  });
  for (const ly of st.layers) {
    const lDef = (SPL.meta.lanes || []).find(l => l.op === ly.op);
    if (!lDef) continue;
    const div = clamp(Math.round(Number(st.grids[ly.key] || st.grids[ly.op]) || 1), 1, 16);
    st.grids[ly.key] = div;
    const needLen = nBars * div;
    const cur = st.lanes[ly.key] || st.lanes[ly.op] || [];
    st.lanes[ly.key] = Array.from({ length: needLen }, (_, i) => (cur[i] != null ? cur[i] : lDef.ident));
  }
  st.nBars = nBars;
  return st;
}

async function refreshTfView(rerender = true) {
  if (!ui.tf) return;
  const myGen = ++tfRuntime.gen;
  await SPL.ensureReady();
  const s = song();
  if (!s || !s.sections[ui.tf.sec]) return;
  const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
  const tr = s.tracks[ui.tf.track];
  const sc = E.sceneOf(s, ui.tf.sec);
  const pIdx = sc && sc.pats ? sc.pats[ui.tf.track] : -1;
  const pat = tr && pIdx >= 0 ? tr.patterns[pIdx] : null;
  const raw_bars = await SPL.expandPatternBars(st.baseNotes, st.baseLen, st.nBars, 16);
  const cur_bars = pat ? await SPL.expandPatternBars(pat.notes || [], pat.len || 16, st.nBars, 16) : [];
  const chObjs = await SPL.chordsForBars(s, ui.tf.sec, st.nBars);
  const chord_names = chObjs.map(ch => (ch && H && H.name ? H.name(ch, s) : ''));
  const start_bar = await SPL.sectionStartBar(s.sections, ui.tf.sec);
  if (!ui.tf || myGen !== tfRuntime.gen) return;
  tfRuntime.view = { raw_bars, cur_bars, chord_names, start_bar };
  if (!tfRuntime.customSplDirty) {
    tfRuntime.splCode = SPL.formatLaneScript({
      trackName: (tr && tr.name) || 'Track',
      sceneName: (sc && sc.name) || 'Scene',
      numBars: st.nBars, key: s.key || 0, scaleName: s.scale || 'MAJOR',
      isDrums: !!(tr && tr.mode === 3), state: st,
    });
  }
  if (rerender) scheduleRender();
}

export async function commitTransforms(secIdx, trackIdx, st, mergeKey, label = 'TRANSFORM PATTERN') {
  const pIdx = ensureWritableSlotPattern(secIdx, trackIdx, clamp(st.nBars * 16, 16, 256));
  if (pIdx < 0) return false;
  st.patIdx = pIdx;
  tfMemory.set(tfStateKey(song(), secIdx, trackIdx), st);
  const newNotes = await SPL.applyLanesToPattern(song(), secIdx, trackIdx, st.baseNotes, st.baseLen, st.nBars, st);
  const ops = [O.set(['tracks', trackIdx, 'patterns', pIdx, 'notes'], newNotes)];
  const opts = mergeKey ? { label, merge: mergeKey } : { label };
  return mergeKey ? dispatchQuiet(ops, opts) : Doc.dispatch(ops, opts);
}

export async function openTransforms(secIdx, trackIdx) {
  const s = song();
  if (!s || !s.sections.length) return;
  ui.cell_pop = null; ui.editor = null; ui.chord_pop = null;
  stopChordLoop(false);
  const sec = clamp(secIdx != null ? secIdx : ui.selected_sec, 0, s.sections.length - 1);
  let trk = trackIdx;
  if (trk == null || !s.tracks[trk]) {
    const sc = E.sceneOf(s, sec);
    trk = s.tracks.findIndex((t, i) => t && t.mode !== 4 && sc && sc.pats[i] >= 0);
    if (trk < 0) trk = 0;
  }
  tfRuntime = { view: null, splCode: '', customSplDirty: false, gen: tfRuntime.gen };
  ui.tf = { sec, track: trk, tab: 'lanes', flash: '', spl_lib: 'live', spl_out: '', spl_err: '' };
  scheduleRender();
  await refreshTfView(true);
}

on({
  // Transform Automation Lanes
  tf_close() { ui.tf = null; scheduleRender(); },

  async tf_set_sec({ el }) { if (!ui.tf) return; ui.tf.sec = Number(el.value); ui.tf.flash = ''; tfRuntime.customSplDirty = false; await refreshTfView(true);
  },

  async tf_set_track({ act }) { if (!ui.tf) return; ui.tf.track = act.track; ui.tf.flash = ''; tfRuntime.customSplDirty = false; await refreshTfView(true);
  },

  tf_toggle_play() {
    if (isPlaying()) { stopPlayback(); scheduleRender(); }
    else { playFromBar((tfRuntime.view && tfRuntime.view.start_bar) || 0); scheduleRender(); }
  },

  tf_edit_notes() { if (!ui.tf) return; const secI = ui.tf.sec, trkI = ui.tf.track; ui.tf = null; openCellEditor(secI, trkI);
  },

  tf_create_notes() { if (!ui.tf) return; const secI = ui.tf.sec, trkI = ui.tf.track; ui.tf = null; openCellEditor(secI, trkI, true);
  },

  tf_set_tab({ act }) { if (!ui.tf) return; ui.tf.tab = act.tab; scheduleRender();
  },

  async tf_remove_op({ act, s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const removed = st.ops.splice(act.idx, 1);
    const labs = await SPL.opLabels(removed);
    ui.tf.flash = 'Removed ' + (labs[0] || '');
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'REMOVE TRANSFORM');
    await refreshTfView(true);
  },

  async tf_toggle_lock({ act, s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const idx = st.locked.indexOf(act.bar);
    if (idx >= 0) { st.locked.splice(idx, 1); ui.tf.flash = `Bar ${act.bar + 1} unlocked`; }
    else {
      st.locked.push(act.bar);
      (SPL.meta.lanes || []).forEach(l => { if (st.lanes[l.op]) st.lanes[l.op][act.bar] = l.ident; });
      ui.tf.flash = `Bar ${act.bar + 1} locked`;
    }
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'LOCK BAR');
    await refreshTfView(true);
  },

  async tf_cycle_lane({ act, s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const lane = (SPL.meta.lanes || []).find(l => l.op === act.op);
    const curCyc = st.cycle[act.op] || 0;
    const opts = [0, 2, 4, 8].filter(x => x < st.nBars);
    const nextCyc = opts[(opts.indexOf(curCyc) + 1) % opts.length] || 0;
    st.cycle[act.op] = nextCyc;
    if (nextCyc) {
      const rep = await SPL.laneRepeatCycle(st.lanes[act.op], nextCyc, st.nBars);
      const lck = new Set(st.locked || []);
      for (let j = 0; j < st.nBars; ++j) if (!lck.has(j)) st.lanes[act.op][j] = rep[j];
    }
    ui.tf.flash = (lane ? lane.name : act.op) + (nextCyc ? `: repeats every ${nextCyc} bars` : ': whole scene');
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'LANE CYCLE');
    await refreshTfView(true);
  },

  async tf_add_tile({ act, s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const tile = SPL.meta.deck && SPL.meta.deck[act.tab] && SPL.meta.deck[act.tab][act.idx];
    if (!tile) return;
    const spec = Object.assign({ op: tile.op }, tile.args || {});
    if (tile.op === 'shuffle') spec.v = 1 + Math.floor(Math.random() * 98);
    st.ops.push(spec);
    const labs = await SPL.opLabels([spec]);
    ui.tf.flash = 'Added ' + (labs[0] || tile.title);
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'ADD TRANSFORM');
    await refreshTfView(true);
  },

  async tf_toggle_fit({ s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    st.fitOn = !st.fitOn;
    ui.tf.flash = st.fitOn ? 'Strong beats stay locked to chords' : 'Pitch lanes move freely';
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'TOGGLE CHORD SNAP');
    await refreshTfView(true);
  },

  async tf_surprise({ s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const tr = s.tracks[ui.tf.track];
    const pool = tr && tr.mode === 3 ? SPL.meta.surpriseDrums : SPL.meta.surpriseMelodic;
    if (!pool || !pool.length) return;
    st.ops = pool[Math.floor(Math.random() * pool.length)].map(o => Object.assign({}, o));
    const labs = await SPL.opLabels(st.ops);
    ui.tf.flash = '🎲 ' + labs.join(' + ');
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'SURPRISE VARIATION');
    await refreshTfView(true);
  },

  async tf_bake({ s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const curPat = s.tracks[ui.tf.track].patterns[st.patIdx];
    if (curPat) {
      st.baseNotes = clone(curPat.notes || []);
      st.baseLen = curPat.len || 16;
      (SPL.meta.lanes || []).forEach(l => { st.lanes[l.op] = Array(st.nBars).fill(l.ident); });
      st.ops = []; st.locked = [];
      ui.tf.flash = 'Baked into pattern base';
      tfRuntime.customSplDirty = false;
      await refreshTfView(true);
    }
  },

  async tf_reset({ s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    (SPL.meta.lanes || []).forEach(l => { st.lanes[l.op] = Array(st.nBars).fill(l.ident); });
    st.ops = []; st.locked = [];
    ui.tf.flash = 'Restored original pattern';
    tfRuntime.customSplDirty = false;
    await commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'RESET TRANSFORMS');
    await refreshTfView(true);
  },

  tf_set_spl_lib({ el }) { if (ui.tf) { ui.tf.spl_lib = el.value; scheduleRender(); }
  },

  tf_edit_spl({ el }) { tfRuntime.splCode = el.value; tfRuntime.customSplDirty = true;
  },

  async tf_sync_spl() { if (ui.tf) { tfRuntime.customSplDirty = false; ui.tf.spl_err = ''; await refreshTfView(true); }
  },

  async tf_run_spl({ s }) {
    if (!ui.tf) return;
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const tr = s.tracks[ui.tf.track];
    const barChordObjs = await SPL.chordsForBars(s, ui.tf.sec, st.nBars);
    const barChords = barChordObjs.map(ch => SPL.chordInfoFor(s, ch));
    const res = await SPL.runScript(tfRuntime.splCode, {
      base_notes: st.baseNotes, base_len: st.baseLen, bar_chords: barChords,
      track: ui.tf.track, section: ui.tf.sec, is_drums: !!(tr && tr.mode === 3),
    });
    if (!res.ok) { ui.tf.spl_err = `Line ${res.line}: ${res.error}`; ui.tf.spl_out = ''; scheduleRender(); return; }
    ui.tf.spl_err = '';
    const outNotes = res.vars.get('out');
    if (Array.isArray(outNotes)) {
      const pIdx = ensureWritableSlotPattern(ui.tf.sec, ui.tf.track, clamp(st.nBars * 16, 16, 256));
      if (pIdx >= 0) {
        st.patIdx = pIdx;
        tfMemory.set(tfStateKey(song(), ui.tf.sec, ui.tf.track), st);
        Doc.dispatch([O.set(['tracks', ui.tf.track, 'patterns', pIdx, 'notes'], outNotes)], { label: 'RUN SPL TRANSFORM' });
      }
      ui.tf.flash = `SPL ran (${outNotes.length} notes · ${res.steps} steps)`;
    }
    ui.tf.spl_out = (res.out && res.out.length ? res.out.join('\n') : 'OK') + `  [${res.steps} SPL steps]`;
    await refreshTfView(true);
  },
});

onDrag({
  lane_draw({ el, spec, e }) {
    e.preventDefault();
    if (!ui.tf) return;
    const s = song();
    const st = getOrCreateTfState(s, ui.tf.sec, ui.tf.track);
    const lane = (SPL.meta.lanes || []).find(l => l.op === spec.op);
    if (!lane) return;
    const now = Date.now();
    if (live.lastLaneTap.op === lane.op && now - live.lastLaneTap.time < 320) {
      live.lastLaneTap = { op: '', time: 0 };
      st.lanes[lane.op] = Array(st.nBars).fill(lane.ident);
      ui.tf.flash = lane.name + ' lane cleared';
      tfRuntime.customSplDirty = false;
      commitTransforms(ui.tf.sec, ui.tf.track, st, null, 'CLEAR LANE').then(() => refreshTfView(true));
      return;
    }
    live.lastLaneTap = { op: lane.op, time: now };
    const dragId = 'lane:' + lane.op + ':' + now;
    const locked = new Set(st.locked || []);
    const cyc = st.cycle[lane.op] || 0;
    let last = null;
    let dragTick = 0;

    const paintAt = async ev => {
      const tickId = ++dragTick;
      const r = el.getBoundingClientRect();
      const k = clamp(Math.floor(((ev.clientX - r.left) / Math.max(1, r.width)) * st.nBars), 0, st.nBars - 1);
      const f = clamp(1 - ((ev.clientY - r.top) / Math.max(1, r.height) - 0.06) / 0.88, 0, 1);
      const targets = [];
      if (last && last.k !== k) {
        const dir = k > last.k ? 1 : -1;
        for (let j = last.k + dir; j !== k + dir; j += dir) {
          targets.push([j, last.f + ((f - last.f) * (j - last.k)) / (k - last.k)]);
        }
      } else targets.push([k, f]);
      last = { k, f };
      for (const [barK, fracVal] of targets) {
        const v = await SPL.laneF2V(lane, fracVal);
        for (let j = 0; j < st.nBars; ++j) {
          if (locked.has(j)) continue;
          if (cyc ? (j % cyc !== barK % cyc) : j !== barK) continue;
          st.lanes[lane.op][j] = v;
        }
      }
      if (tickId !== dragTick || !ui.tf) return;
      tfRuntime.customSplDirty = false;
      await commitTransforms(ui.tf.sec, ui.tf.track, st, dragId, 'DRAW ' + lane.name.toUpperCase());
      if (tickId !== dragTick || !ui.tf) return;
      const rendered = await SPL.renderLaneSvg(lane, st.nBars, cyc, st.locked, st.lanes[lane.op]);
      if (tickId !== dragTick || !ui.tf) return;
      el.innerHTML = '';
      el.appendChild(mountNode(rendered.svg, true));
      const valEl = el.parentElement && el.parentElement.querySelector('.tf-lane-val');
      if (valEl) valEl.textContent = rendered.summary;
      await refreshTfView(false);
      const liveCard = document.querySelector('.tf-card');
      if (liveCard && tfRuntime.view) {
        const sNow = song();
        const trNow = sNow.tracks[ui.tf.track];
        const cardNode = await SPL.call('_render_tf_card_svg', ui.tf.track, !!(trNow && trNow.mode === 3), st.nBars, st.locked, tfRuntime.view);
        if (tickId === dragTick && cardNode) {
          liveCard.innerHTML = '';
          liveCard.appendChild(mountNode(cardNode, true));
        }
      }
    };
    paintAt(e);
    const onMove = mv => { paintAt(mv); };
    const onUp = () => {
      refreshTfView(true);
    };
    trackMouse(onMove, onUp);
  },
});
