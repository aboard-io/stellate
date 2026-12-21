// Automation lanes: their points, and what they do to the sound at a bar.

import { clamp, clone, Doc, M, O, song } from './base.js';
import { ui } from './state.js';
import { on, onDrag, trackMouse } from './actions.js';
import { AUTO_PARAMS } from './tables.js';
import { saveUiStateSync } from './save.js';
import { totalSongBars } from './transport.js';
import { dispatchQuiet } from './document.js';
import { setPatchField } from './sound.js';
import { scheduleRender } from './render.js';

const lastAutoApplied = {};

export function projectBars(s) {
  return Math.max(1,s.sections.reduce((sum,sec)=>sum+(sec.bars||4)*(sec.repeat||1),0));
}

export function cleanAutoPoints(pts) {
  const sorted = (pts || []).map(p => ({
    bar: Math.max(0, Math.round((Number(p.bar) || 0) * 4) / 4),
    val: clamp(Math.round((Number(p.val) || 0) * 1000) / 1000, 0, 1),
    curve: p.curve || 'linear',
  })).sort((a, b) => a.bar - b.bar);
  const out = [];
  for (const p of sorted) {
    if (out.length && Math.abs(out[out.length - 1].bar - p.bar) < 0.08) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

function evalAutoLane(lane, bar) {
  const pts = lane && Array.isArray(lane.points) ? lane.points : [];
  if (!pts.length) return null;
  if (pts.length === 1 || bar <= pts[0].bar) return clamp(Number(pts[0].val) || 0, 0, 1);
  const last = pts[pts.length - 1];
  if (bar >= last.bar) return clamp(Number(last.val) || 0, 0, 1);
  for (let i = 0; i < pts.length - 1; ++i) {
    const a = pts[i], b = pts[i + 1];
    if (bar >= a.bar && bar <= b.bar) {
      const t = clamp((bar - a.bar) / Math.max(1e-6, b.bar - a.bar), 0, 1);
      return clamp(a.val + (b.val - a.val) * t, 0, 1);
    }
  }
  return clamp(Number(last.val) || 0, 0, 1);
}

function findEngineParamIdx(track, paramId) {
  if (!Array.isArray(M.PARAMS)) return -1;
  const pDef = AUTO_PARAMS.find(x => x.id === paramId);
  const want = pDef ? pDef.paramKey : paramId;
  for (let i = 0; i < M.PARAMS.length; ++i) {
    const p = M.PARAMS[i];
    if (!p || p.track !== track) continue;
    const at = Array.isArray(p.at) ? p.at : [];
    const last = at[at.length - 1];
    if (want === 'send0' && at[0] === 'sends' && at[1] === 0) return i;
    if (want === 'send1' && at[0] === 'sends' && at[1] === 1) return i;
    if (want === 'send2' && at[0] === 'sends' && at[1] === 2) return i;
    if (p.id === 't'+(track+1)+'_'+paramId) return i;
    if (last === want || p.id === want) return i;
  }
  return -1;
}

export function applyAutomationAtBar(s, bar) {
  if (!s || !Array.isArray(s.automation) || !s.automation.length) return;
  for (const lane of s.automation) {
    if (!lane || lane.on === 0 || lane.on === false || !lane.target) continue;
    const norm = evalAutoLane(lane, bar);
    if (norm == null) continue;
    const ti = lane.target.track | 0;
    const tr = s.tracks && s.tracks[ti];
    const pid = lane.target.param || 'cutoff';
    const pad = (tr && tr.mode === 3 && lane.target.pad != null) ? (lane.target.pad | 0) : -1;
    const pDef = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 };
    const lo = lane.target.lo != null ? lane.target.lo : pDef.lo;
    const hi = lane.target.hi != null ? lane.target.hi : pDef.hi;
    const scaled = Math.round(lo + norm * (hi - lo));
    const key = lane.id + ':' + ti + ':' + pad + ':' + pid;
    if (lastAutoApplied[key] === scaled) continue;
    lastAutoApplied[key] = scaled;
    if (tr && tr.mode === 3 && pad >= 0 && pad < 8 && Array.isArray(pDef.padPath)) {
      setPatchField(ti, pad, pDef.padPath, scaled, 'AUTO PAD', 'auto:' + lane.id, true);
    } else if (tr && tr.mode !== 3 && Array.isArray(pDef.opPath)) {
      setPatchField(ti, 0, pDef.opPath, scaled, 'AUTO EXPR', 'auto:' + lane.id, true);
    } else if (M.ramp) {
      const eIdx = findEngineParamIdx(ti, pid);
      if (eIdx >= 0) M.ramp(eIdx, scaled, 'SMOOTH');
    }
  }
}

on({
  // Expandable Per-Track Point Automation Lanes
  add_auto_lane({ act, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const pid = act.param || 'cutoff';
    const pDef = AUTO_PARAMS.find(x => x.id === pid) || AUTO_PARAMS[0];
    const bars = totalSongBars(s);
    cur.push({
      id: 'a' + (cur.length + 1) + '_' + Math.floor(Math.random() * 999),
      name: ((s.tracks[act.track] && s.tracks[act.track].name) || ('T' + (act.track + 1))) + ' ' + pDef.label.toUpperCase(),
      target: { track: act.track, param: pDef.id, label: pDef.label, lo: pDef.lo, hi: pDef.hi },
      mode: 'override',
      on: 1,
      points: cleanAutoPoints([{ bar: 0, val: 0.4, curve: 'linear' }, { bar: Math.min(4, bars), val: 0.8, curve: 'linear' }]),
    });
    if (ui.tab !== 'lanes') ui.row_views[String(act.track)] = 'lanes';
    else delete ui.row_views[String(act.track)];
    Doc.dispatch([O.set(['automation'], cur)], { label: 'ADD POINT LANE' });
    saveUiStateSync();
  },

  remove_auto_lane({ act, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const next = cur.filter(l => l && l.id !== act.lane_id);
    Doc.dispatch([O.set(['automation'], next)], { label: 'REMOVE POINT LANE' });
  },

  set_auto_param({ act, el, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const ln = cur.find(l => l && l.id === act.lane_id);
    if (!ln) return;
    const pDef = AUTO_PARAMS.find(x => x.id === el.value) || AUTO_PARAMS[0];
    ln.target = Object.assign({}, ln.target || { track: 0 }, { param: pDef.id, label: pDef.label, lo: pDef.lo, hi: pDef.hi });
    ln.name = (((s.tracks[ln.target.track] && s.tracks[ln.target.track].name) || ('T' + (ln.target.track + 1))) + ' ' + pDef.label.toUpperCase()).slice(0, 32);
    Doc.dispatch([O.set(['automation'], cur)], { label: 'AUTOMATION PARAM' });
  },

  set_auto_pad({ act, el, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const ln = cur.find(l => l && l.id === act.lane_id);
    if (!ln) return;
    const padVal = Math.round(Number(el.value));
    ln.target = Object.assign({}, ln.target || { track: 0 }, { pad: Number.isFinite(padVal) ? padVal : -1 });
    Doc.dispatch([O.set(['automation'], cur)], { label: 'DRUM VOICE SCOPE' });
  },

  toggle_auto_lane({ act, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const ln = cur.find(l => l && l.id === act.lane_id);
    if (!ln) return;
    ln.on = (ln.on === 0 || ln.on === false) ? 1 : 0;
    Doc.dispatch([O.set(['automation'], cur)], { label: 'TOGGLE POINT LANE' });
  },

  preset_auto_lane({ act, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const ln = cur.find(l => l && l.id === act.lane_id);
    if (!ln) return;
    const b = Math.min(8, totalSongBars(s));
    const kind = act.kind || 'RISE';
    if (kind === 'FALL') ln.points = cleanAutoPoints([{ bar: 0, val: 0.9, curve: 'linear' }, { bar: b, val: 0.15, curve: 'linear' }]);
    else if (kind === 'WAVE') ln.points = cleanAutoPoints([
      { bar: 0, val: 0.25, curve: 'linear' }, { bar: b * 0.25, val: 0.85, curve: 'linear' },
      { bar: b * 0.5, val: 0.25, curve: 'linear' }, { bar: b * 0.75, val: 0.85, curve: 'linear' }, { bar: b, val: 0.3, curve: 'linear' },
    ]);
    else ln.points = cleanAutoPoints([{ bar: 0, val: 0.2, curve: 'linear' }, { bar: b, val: 0.92, curve: 'linear' }]);
    Doc.dispatch([O.set(['automation'], cur)], { label: 'AUTOMATION PRESET' });
  },

  delete_auto_point({ act, s }) {
    const cur = Array.isArray(s.automation) ? clone(s.automation) : [];
    const ln = cur.find(l => l && l.id === act.lane_id);
    if (!ln || !Array.isArray(ln.points) || act.pt_idx < 0 || act.pt_idx >= ln.points.length) return;
    ln.points.splice(act.pt_idx, 1);
    Doc.dispatch([O.set(['automation'], cur)], { label: 'DELETE AUTOMATION POINT' });
  },
});

onDrag({
  auto_point({ el, spec, e }) {
    e.preventDefault();
    e.stopPropagation();
    const canvas = el.closest('.auto-lane-canvas');
    if (!canvas) return;
    const s0 = song();
    const lanes = Array.isArray(s0.automation) ? clone(s0.automation) : [];
    const lIdx = lanes.findIndex(l => l && l.id === spec.lane_id);
    if (lIdx < 0 || !lanes[lIdx].points || !lanes[lIdx].points[spec.pt_idx]) return;
    const rect = canvas.getBoundingClientRect();
    const dragId = 'autopt:' + spec.lane_id + ':' + spec.pt_idx + ':' + Date.now();
    const svgEl = canvas.querySelector('.auto-lane-svg');
    const polyEl = svgEl && svgEl.querySelector('polyline');
    const fillEl = svgEl && svgEl.querySelector('polygon');
    let moved = false;
    const onMove = mv => {
      moved = true;
      const bar = clamp(Math.round(((mv.clientX - rect.left) / Math.max(1, spec.bar_w)) * 4) / 4, 0, spec.total_bars);
      const val = clamp(1 - (mv.clientY - rect.top - 6) / Math.max(1, spec.lane_h - 12), 0, 1);
      el.style.left = (bar * spec.bar_w).toFixed(1) + 'px';
      el.style.top = ((1 - val) * (spec.lane_h - 12) + 6).toFixed(1) + 'px';
      const pt = lanes[lIdx].points[spec.pt_idx];
      pt.bar = bar;
      pt.val = Math.round(val * 1000) / 1000;
      const sortedPts = lanes[lIdx].points.slice().sort((a, b) => a.bar - b.bar);
      if (sortedPts.length && polyEl) {
        const coords = sortedPts.map(p => [
          (clamp(p.bar, 0, spec.total_bars) * spec.bar_w).toFixed(1),
          ((1 - clamp(p.val, 0, 1)) * (spec.lane_h - 12) + 6).toFixed(1),
        ]);
        const lineStr = coords.map(c => c[0] + ',' + c[1]).join(' ');
        polyEl.setAttribute('points', lineStr);
        if (fillEl) {
          fillEl.setAttribute('points', coords[0][0] + ',' + spec.lane_h + ' ' + lineStr + ' ' + coords[coords.length - 1][0] + ',' + spec.lane_h);
        }
      }
      dispatchQuiet([O.set(['automation'], clone(lanes))], { label: 'MOVE AUTOMATION POINT', merge: dragId });
    };
    const onUp = () => {
      if (moved) {
        lanes[lIdx].points = cleanAutoPoints(lanes[lIdx].points);
        Doc.dispatch([O.set(['automation'], clone(lanes))], { label: 'AUTOMATION CURVE', merge: dragId });
        scheduleRender();
      }
    };
    trackMouse(onMove, onUp);
  },

  auto_lane_add({ el, spec, e }) {
    if (e.target && e.target.closest('.auto-pt')) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = el.getBoundingClientRect();
    const bar = clamp(Math.round(((e.clientX - rect.left) / Math.max(1, spec.bar_w)) * 4) / 4, 0, spec.total_bars);
    const val = clamp(1 - (e.clientY - rect.top - 6) / Math.max(1, spec.lane_h - 12), 0, 1);
    const curLanes = Array.isArray(song().automation) ? clone(song().automation) : [];
    const li = curLanes.findIndex(l => l && l.id === spec.lane_id);
    if (li >= 0) {
      curLanes[li].points = cleanAutoPoints((curLanes[li].points || []).concat([{ bar, val: Math.round(val * 1000) / 1000, curve: 'linear' }]));
      Doc.dispatch([O.set(['automation'], curLanes)], { label: 'ADD AUTOMATION POINT' });
    }
  },
});
