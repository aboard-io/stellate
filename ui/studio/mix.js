// The mix: levels, inserts, EQ, sends, buses and submixes.

import { clamp, clone, Doc, M, O, showToast } from './base.js';
import { ui } from './state.js';
import { on } from './actions.js';
import { saveUiStateSync } from './save.js';
import { dispatchQuiet } from './document.js';
import { scheduleRender } from './render.js';

async function smartMix({ act, s }) {
  if (!M.call) { showToast('Engine not ready'); return; }
  const isEqOnly = act.do === 'mix_smart_eq';
  const opts = isEqOnly ? { levels: 0, inserts: 0, eq: 1 } : { levels: 1, inserts: 0, eq: 1 };
  try {
    const res = await M.call('smartMix', opts);
    const rawOps = (res && Array.isArray(res.ops)) ? res.ops : [];
    if (!rawOps.length) {
      showToast(isEqOnly ? 'EQ already balanced' : 'Mix already balanced');
      return;
    }
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
    const eqByTrack = new Map();
    const mixPatch = {};
    let mixTouched = false;
    const docOps = [];
    for (const op of rawOps) {
      if (!op || op.op !== 'set' || !Array.isArray(op.path)) continue;
      const p = op.path;
      if (p[0] === 'tracks' && typeof p[1] === 'number' && p[2] === 'eq') {
        const ti = p[1];
        const tr = s.tracks[ti];
        if (!tr) continue;
        if (!eqByTrack.has(ti)) eqByTrack.set(ti, Object.assign({ on: 1, cut: 0 }, defEq, tr.eq || {}));
        if (p.length === 3 && op.value && typeof op.value === 'object') {
          Object.assign(eqByTrack.get(ti), op.value);
        } else if (p.length === 4) {
          eqByTrack.get(ti)[p[3]] = op.value;
        }
      } else if (p[0] === 'mix') {
        mixTouched = true;
        if (p.length === 1 && op.value && typeof op.value === 'object') {
          Object.assign(mixPatch, op.value);
        } else if (p.length === 2) {
          mixPatch[p[1]] = op.value;
        }
      } else {
        docOps.push(O.set(p, op.value));
      }
    }
    const eqTracks = eqByTrack.size;
    for (const [ti, eqObj] of eqByTrack.entries()) {
      docOps.push(O.set(['tracks', ti, 'eq'], eqObj));
    }
    if (mixTouched) {
      docOps.push(O.set(['mix'], Object.assign({}, defMix, s.mix || {}, mixPatch)));
    }
    if (docOps.length) {
      Doc.dispatch(docOps, { label: isEqOnly ? 'AUTO EQ' : 'AUTO MIX' });
    }
    const lvlCount = rawOps.filter(o => o && o.path && o.path[0] === 'tracks' && o.path[2] === 'level').length;
    showToast(isEqOnly
      ? `Auto EQ: equalized ${eqTracks} track${eqTracks === 1 ? '' : 's'}`
      : `Auto Mix: balanced ${lvlCount} level${lvlCount === 1 ? '' : 's'} & EQ on ${eqTracks} track${eqTracks === 1 ? '' : 's'} (-14 LUFS)`);
  } catch (err) {
    console.error('smartMix error:', err);
    showToast('Auto EQ failed');
  }
}

on({
  mix_track_out({ act, el, s }) {
    const v = clamp(Math.round(Number(el.value) || 0), 0, 4);
    const ops = [O.set(['tracks', act.track, 'out'], v)];
    // Auto-create needed Submix Chips up to v so routing immediately works
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    if (v > curG.length && M.GROUP_DEFAULTS) {
      while (curG.length < v && curG.length < 4) curG.push(M.GROUP_DEFAULTS(curG.length));
      ops.push(O.set(['groups'], curG));
    }
    Doc.dispatch(ops, { label: v > 0 ? ('ROUTE TO SUB ' + v) : 'ROUTE TO MASTER' });
    scheduleRender();
  },

  sub_add_studio_buses({ s }) {
    const mkBus = (name, insType, insP, insMix, sndA) => ({
      name,
      level: 85,
      pan: 0,
      out: 0,
      sends: [sndA, 0, 0],
      sendPre: [0, 0, 0],
      mute: 0,
      solo: 0,
      fbLoop: 0,
      inserts: insType ? [{ type: insType, p: insP, steps: 0xFFFF, mix: insMix, mode: 0, on: 1 }] : [],
    });
    const buses = [
      mkBus('DRUMS', 'COMPRESSOR', [52, 62, 42, 58], 38, 12),
      mkBus('BASS',  'DRIVE',      [30, 54, 40, 62], 22, 4),
      mkBus('MUSIC', 'ENSEMBLE',   [36, 48, 50, 50], 18, 22),
    ];
    const ops = [O.set(['groups'], buses)];
    (s.tracks || []).forEach((tr, ti) => {
      if (!tr) return;
      const nm = String(tr.name || '').toUpperCase();
      const dst = tr.mode === 3 ? 1 : (/BASS|SUB|UPRIGHT|303|ACID/.test(nm) && ti === 1 ? 2 : 3);
      ops.push(O.set(['tracks', ti, 'out'], dst));
    });
    Doc.dispatch(ops, { label: 'ADD STUDIO BUSES' });
    showToast('Created DRUMS, BASS & MUSIC buses and routed tracks');
    scheduleRender();
  },

  sub_add({ s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    if (curG.length >= 4) return;
    const g = M.GROUP_DEFAULTS ? M.GROUP_DEFAULTS(curG.length) : { name: 'SUB ' + (curG.length + 1), level: 80, pan: 0, out: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], mute: 0, solo: 0, inserts: [] };
    curG.push(g);
    Doc.dispatch([O.set(['groups'], curG)], { label: 'ADD ' + g.name });
    scheduleRender();
  },

  sub_remove({ act, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (idx < 0 || idx >= curG.length) return;
    curG.splice(idx, 1);
    const ops = [O.set(['groups'], curG)];
    (s.tracks || []).forEach((tr, ti) => {
      if (tr.out === idx + 1) ops.push(O.set(['tracks', ti, 'out'], 0));
      else if (tr.out > idx + 1) ops.push(O.set(['tracks', ti, 'out'], tr.out - 1));
    });
    Doc.dispatch(ops, { label: 'REMOVE SUB ' + (idx + 1) });
    scheduleRender();
  },

  sub_toggle({ act, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx]) return;
    curG[idx][act.field] = curG[idx][act.field] ? 0 : 1;
    Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' ' + act.field.toUpperCase() });
    scheduleRender();
  },

  sub_out({ act, el, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx]) return;
    const v = clamp(Math.round(Number(el.value) || 0), 0, 4);
    curG[idx].out = (v === 0 || v > idx + 1) ? v : 0;
    Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' CASCADE' });
    scheduleRender();
  },

  sub_field({ act, el, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx]) return;
    curG[idx][act.field] = Number(el.value);
    Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' ' + act.field.toUpperCase(), merge: 'sub:' + idx + ':' + act.field });
  },

  sub_send({ act, el, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx]) return;
    if (!Array.isArray(curG[idx].sends)) curG[idx].sends = [0, 0, 0];
    curG[idx].sends[act.sidx | 0] = clamp(Number(el.value) || 0, 0, 100);
    Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' SEND', merge: 'sub:' + idx + ':s' + act.sidx });
  },

  sub_ins_type({ act, el, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx]) return;
    const tp = String(el.value || 'OFF');
    if (tp === 'OFF') curG[idx].inserts = [];
    else {
      const cur0 = (Array.isArray(curG[idx].inserts) && curG[idx].inserts[0]) || { type: tp, on: 1, mix: 100, mode: 0, p: [50, 50, 50, 50] };
      cur0.type = tp; cur0.on = 1;
      curG[idx].inserts = [cur0];
    }
    Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' DSP-88 ' + tp });
    scheduleRender();
  },

  sub_ins_mix({ act, el, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx] || !Array.isArray(curG[idx].inserts) || !curG[idx].inserts[0]) return;
    curG[idx].inserts[0].mix = clamp(Math.round(Number(el.value) || 0), 0, 100);
    Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FX MIX', merge: 'sub:' + idx + ':mix' });
  },

  sub_fb_loop({ act, el, s }) {
    const curG = Array.isArray(s.groups) ? clone(s.groups) : [];
    const idx = act.idx | 0;
    if (!curG[idx]) return;
    const v = clamp(Math.round(Number(el.value) || 0), 0, 100);
    curG[idx].fbLoop = v;
    if (act.quiet) dispatchQuiet([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FB LIM', merge: 'sub:' + idx + ':fb' });
    else Doc.dispatch([O.set(['groups'], curG)], { label: 'SUB ' + (idx + 1) + ' FB LIM', merge: 'sub:' + idx + ':fb' });
  },

  // Redesigned Mix Tab actions
  mix_track_level({ act, el }) {
    const v = clamp(Math.round(Number(el.value)), 0, 100);
    document.querySelectorAll('.row-track[data-track="' + act.track + '"] .isl[aria-label="LEVEL"]').forEach(node => {
      node.setAttribute('aria-valuenow', String(v));
      const f = node.querySelector('.isl-fill');
      if (f) f.style.width = v + '%';
      const bf = node.querySelector('.isl-bar-fill');
      if (bf) bf.style.width = v + '%';
    });
    const ops = [O.set(['tracks', act.track, 'level'], v)];
    if (act.quiet) dispatchQuiet(ops, { label: 'TRACK LEVEL', merge: 'mix:lvl:' + act.track });
    else Doc.dispatch(ops, { label: 'TRACK LEVEL', merge: 'mix:lvl:' + act.track });
  },

  mix_track_pan({ act, el }) {
    const v = clamp(Math.round(Number(el.value)), -100, 100);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('mix-pan-val')) {
      el.nextElementSibling.textContent = v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(v) : 'R' + v);
    }
    const ops = [O.set(['tracks', act.track, 'pan'], v)];
    if (act.quiet) dispatchQuiet(ops, { label: 'TRACK PAN', merge: 'mix:pan:' + act.track });
    else Doc.dispatch(ops, { label: 'TRACK PAN', merge: 'mix:pan:' + act.track });
  },

  mix_track_width({ act, el }) {
    const v = clamp(Math.round(Number(el.value)), 0, 200);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
      el.nextElementSibling.textContent = v + '%';
    }
    const ops = [O.set(['tracks', act.track, 'width'], v)];
    if (act.quiet) dispatchQuiet(ops, { label: 'STEREO WIDTH', merge: 'mix:wid:' + act.track });
    else Doc.dispatch(ops, { label: 'STEREO WIDTH', merge: 'mix:wid:' + act.track });
  },

  mix_track_send({ act, el, s }) {
    const v = clamp(Math.round(Number(el.value)), 0, 100);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('mix-send-val')) {
      el.nextElementSibling.textContent = String(v);
    }
    const tr = s.tracks[act.track];
    if (!tr) return;
    const sends = Array.isArray(tr.sends) ? tr.sends.slice(0, 3) : [0, 0, 0];
    while (sends.length < 3) sends.push(0);
    sends[act.send] = v;
    const ops = [O.set(['tracks', act.track, 'sends'], sends)];
    if (act.quiet) dispatchQuiet(ops, { label: 'TRACK SEND', merge: 'mix:snd:' + act.track + ':' + act.send });
    else Doc.dispatch(ops, { label: 'TRACK SEND', merge: 'mix:snd:' + act.track + ':' + act.send });
  },

  mix_toggle_phase({ act, s }) {
    const tr = s.tracks[act.track];
    if (tr) Doc.dispatch([O.set(['tracks', act.track, 'phase'], tr.phase ? 0 : 1)], { label: 'TRACK PHASE' });
  },

  mix_eq_toggle({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr) return;
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
    const nextEq = Object.assign({ cut: 0 }, defEq, tr.eq || {});
    nextEq.on = nextEq.on === 0 || nextEq.on === false ? 1 : 0;
    Doc.dispatch([O.set(['tracks', act.track, 'eq'], nextEq)], { label: 'TRACK EQ' });
  },

  mix_eq_flat({ act }) {
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
    Doc.dispatch([O.set(['tracks', act.track, 'eq'], Object.assign({ on: 1, cut: 0 }, defEq))], { label: 'FLAT TRACK EQ' });
  },

  mix_expand_row({ act }) {
    const k = String(act.track);
    if (!ui.compact_rows) ui.compact_rows = {};
    ui.compact_rows[k] = false;
    saveUiStateSync();
    scheduleRender();
  },

  mix_eq_field({ act, el, s }) {
    const tr = s.tracks[act.track];
    if (!tr) return;
    const v = clamp(Math.round(Number(el.value)), 0, 127);
    if (act.quiet && el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
      if (act.eq_db) {
        const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
        el.nextElementSibling.textContent = (db > 0 ? '+' : '') + db + 'dB';
      } else {
        el.nextElementSibling.textContent = String(v);
      }
    }
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
    const nextEq = Object.assign({ cut: 0 }, defEq, tr.eq || {});
    nextEq[act.field] = v;
    const ops = [O.set(['tracks', act.track, 'eq'], nextEq)];
    if (act.quiet) dispatchQuiet(ops, { label: 'TRACK EQ', merge: 'mix:eq:' + act.track + ':' + act.field });
    else Doc.dispatch(ops, { label: 'TRACK EQ', merge: 'mix:eq:' + act.track + ':' + act.field });
  },

  mix_ins_add({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr) return;
    const list = Array.isArray(tr.inserts) ? clone(tr.inserts) : [];
    if (list.length >= 3) return;
    const nextIns = M.insert ? M.insert({ type: 'COMPRESSOR' }) : { type: 'COMPRESSOR', p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100, mode: 0, on: 1 };
    list.push(nextIns);
    Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'ADD INSERT' });
  },

  mix_ins_remove({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr || !Array.isArray(tr.inserts)) return;
    const list = clone(tr.inserts);
    list.splice(act.slot, 1);
    Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'REMOVE INSERT' });
  },

  mix_ins_toggle({ act, s }) {
    const tr = s.tracks[act.track];
    if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
    const list = clone(tr.inserts);
    list[act.slot].on = list[act.slot].on === 0 || list[act.slot].on === false ? 1 : 0;
    Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'TOGGLE INSERT' });
  },

  mix_ins_type({ act, el, s }) {
    const tr = s.tracks[act.track];
    if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
    const list = clone(tr.inserts);
    list[act.slot] = M.insert ? M.insert({ type: el.value }) : { type: el.value, p: [50, 50, 50, 50], steps: 0xFFFF, mix: 100, mode: 0, on: 1 };
    Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'INSERT TYPE' });
  },

  mix_ins_mix({ act, el, s }) {
    const tr = s.tracks[act.track];
    if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
    const v = clamp(Math.round(Number(el.value)), 0, 100);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = v + '%';
    const list = clone(tr.inserts);
    list[act.slot].mix = v;
    const ops = [O.set(['tracks', act.track, 'inserts'], list)];
    if (act.quiet) dispatchQuiet(ops, { label: 'INSERT MIX', merge: 'mix:imix:' + act.track + ':' + act.slot });
    else Doc.dispatch(ops, { label: 'INSERT MIX', merge: 'mix:imix:' + act.track + ':' + act.slot });
  },

  mix_ins_param({ act, el, s }) {
    const tr = s.tracks[act.track];
    if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
    const v = Math.round(Number(el.value));
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = String(v);
    const list = clone(tr.inserts);
    if (!Array.isArray(list[act.slot].p)) list[act.slot].p = [50, 50, 50, 50];
    list[act.slot].p[act.idx] = v;
    const ops = [O.set(['tracks', act.track, 'inserts'], list)];
    if (act.quiet) dispatchQuiet(ops, { label: 'INSERT PARAM', merge: 'mix:ip:' + act.track + ':' + act.slot + ':' + act.idx });
    else Doc.dispatch(ops, { label: 'INSERT PARAM', merge: 'mix:ip:' + act.track + ':' + act.slot + ':' + act.idx });
  },

  mix_ins_mode({ act, el, s }) {
    const tr = s.tracks[act.track];
    if (!tr || !Array.isArray(tr.inserts) || !tr.inserts[act.slot]) return;
    const list = clone(tr.inserts);
    list[act.slot].mode = Math.max(0, Math.round(Number(el.value) || 0));
    Doc.dispatch([O.set(['tracks', act.track, 'inserts'], list)], { label: 'INSERT MODE' });
  },

  mix_fx_type({ act, el }) {
    const nextType = String(el.value || 'OFF');
    const syncKind = M.FX_SYNC && M.FX_SYNC[nextType];
    const ops = [O.set(['fx', act.idx, 'type'], nextType)];
    if (syncKind === 'ECHO') {
      ops.push(O.set(['fx', act.idx, 'sync'], 1));
      ops.push(O.set(['fx', act.idx, 'div'], 3)); // 1/8 DOT default
    } else if (syncKind === 'RATE') {
      ops.push(O.set(['fx', act.idx, 'sync'], 1));
      ops.push(O.set(['fx', act.idx, 'div'], 2)); // 1 BAR default
    } else {
      ops.push(O.set(['fx', act.idx, 'sync'], 0));
    }
    Doc.dispatch(ops, { label: 'SEND FX TYPE' });
  },

  mix_fx_toggle_sync({ act, s }) {
    const curFx = (s.fx && s.fx[act.idx]) || {};
    const nextSync = curFx.sync ? 0 : 1;
    const ops = [O.set(['fx', act.idx, 'sync'], nextSync)];
    if (nextSync && curFx.div == null) ops.push(O.set(['fx', act.idx, 'div'], 3));
    Doc.dispatch(ops, { label: nextSync ? 'SEND FX SYNC ON' : 'SEND FX FREE' });
  },

  mix_fx_div({ act, el }) {
    const v = Math.max(0, Math.round(Number(el.value) || 0));
    Doc.dispatch([
      O.set(['fx', act.idx, 'sync'], 1),
      O.set(['fx', act.idx, 'div'], v),
    ], { label: 'SEND FX SYNC DIV' });
  },

  mix_fx_field({ act, el }) {
    const v = clamp(Math.round(Number(el.value)), 0, 100);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = v + (act.unit || '');
    const ops = [O.set(['fx', act.idx, act.field], v)];
    if (act.quiet) dispatchQuiet(ops, { label: 'SEND FX', merge: 'mix:fxf:' + act.idx + ':' + act.field });
    else Doc.dispatch(ops, { label: 'SEND FX', merge: 'mix:fxf:' + act.idx + ':' + act.field });
  },

  mix_fx_param({ act, el, s }) {
    const v = clamp(Math.round(Number(el.value)), 0, 100);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = String(v);
    const cur = (s.fx && s.fx[act.idx] && Array.isArray(s.fx[act.idx].p)) ? s.fx[act.idx].p.slice(0, 4) : [50, 50, 50, 50];
    while (cur.length < 4) cur.push(50);
    cur[act.param] = v;
    const ops = [O.set(['fx', act.idx, 'p'], cur)];
    if (act.quiet) dispatchQuiet(ops, { label: 'SEND FX PARAM', merge: 'mix:fxp:' + act.idx + ':' + act.param });
    else Doc.dispatch(ops, { label: 'SEND FX PARAM', merge: 'mix:fxp:' + act.idx + ':' + act.param });
  },

  mix_toggle_bus({ act, s }) {
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
    const cur = Object.assign({}, defMix, s.mix || {});
    cur[act.field] = cur[act.field] ? 0 : 1;
    Doc.dispatch([O.set(['mix'], cur)], { label: 'MASTER BUS' });
  },

  mix_bus_field({ act, el, s }) {
    const v = Number(el.value);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) el.nextElementSibling.textContent = String(v) + (act.unit || '');
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
    const cur = Object.assign({}, defMix, s.mix || {});
    cur[act.field] = v;
    const ops = [O.set(['mix'], cur)];
    if (act.quiet) dispatchQuiet(ops, { label: 'MASTER BUS', merge: 'mix:bus:' + act.field });
    else Doc.dispatch(ops, { label: 'MASTER BUS', merge: 'mix:bus:' + act.field });
  },

  mix_master_eq_field({ act, el, s }) {
    const v = clamp(Math.round(Number(el.value)), 0, 127);
    if (el.nextElementSibling && el.nextElementSibling.classList.contains('se-val')) {
      const db = Math.round(((v >= 64 ? (v - 64) / 63 : (v - 64) / 64) * 15) * 10) / 10;
      el.nextElementSibling.textContent = (db > 0 ? '+' : '') + db + 'dB';
    }
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : {};
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90 };
    const cur = Object.assign({}, defMix, s.mix || {});
    cur.eq = Object.assign({ cut: 0 }, defEq, cur.eq || {});
    cur.eq[act.field] = v;
    const ops = [O.set(['mix'], cur)];
    if (act.quiet) dispatchQuiet(ops, { label: 'MASTER EQ', merge: 'mix:meq:' + act.field });
    else Doc.dispatch(ops, { label: 'MASTER EQ', merge: 'mix:meq:' + act.field });
  },

  mix_master_eq_toggle({ s }) {
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
    const cur = Object.assign({}, defMix, s.mix || {});
    cur.eq = Object.assign({ cut: 0 }, defEq, cur.eq || {});
    cur.eq.on = cur.eq.on === 0 || cur.eq.on === false ? 1 : 0;
    Doc.dispatch([O.set(['mix'], cur)], { label: 'MASTER EQ' });
  },

  mix_master_eq_flat({ s }) {
    const defMix = M.MIX_DEFAULTS ? M.MIX_DEFAULTS() : { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20, limiter: 1, ceiling: -1, bits: 16, dither: 1 };
    const defEq = M.EQ_DEFAULTS ? M.EQ_DEFAULTS() : { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, high: 64, highF: 90, cut: 0 };
    const cur = Object.assign({}, defMix, s.mix || {});
    cur.eq = Object.assign({ on: 1, cut: 0 }, defEq);
    Doc.dispatch([O.set(['mix'], cur)], { label: 'FLAT MASTER EQ' });
  },

  mix_smart_eq: smartMix,
  mix_smart_mix: smartMix,
});
