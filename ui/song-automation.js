// THE SONG'S AUTOMATION (song.automation): the settings a lane can move, a lane's value at a bar, its points in order, and which
// of the engine's settings it is. The Studio, the DAW page and export all read lanes with these. Defines S88Automation.
(function (root) {
'use strict';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const AUTO_PARAMS = [
  { id: 'cutoff', label: 'Cutoff', lo: 0, hi: 127, paramKey: 'cutoff', cat: 'Filter', icon: '🎛', cc: 'CC 74', padPath: ['filter', 'cutoff'] },
  { id: 'res', label: 'Resonance', lo: 0, hi: 127, paramKey: 'res', cat: 'Filter', icon: '〜', cc: 'CC 71', padPath: ['filter', 'res'] },
  { id: 'drive', label: 'Drive', lo: 0, hi: 100, paramKey: 'drive', cat: 'Filter', icon: '🔥', cc: 'CC 18', padPath: ['drive'] },
  { id: 'grit', label: 'Grit', lo: 0, hi: 100, paramKey: 'grit', cat: 'Filter', icon: '▒', cc: 'CC 19', padPath: ['grit'] },
  { id: 'level', label: 'Level', lo: 0, hi: 100, paramKey: 'level', cat: 'Mix', icon: '🎚', cc: 'CC 7', padPath: ['gain'] },
  { id: 'pan', label: 'Pan', lo: -100, hi: 100, paramKey: 'pan', cat: 'Mix', icon: '↔', cc: 'CC 10', padPath: ['pan'] },
  { id: 'width', label: 'Width', lo: 0, hi: 200, paramKey: 'width', cat: 'Mix', icon: '⇔', cc: 'CC 93', padPath: ['width'] },
  { id: 'decay', label: 'Decay', lo: 0, hi: 127, paramKey: 'decay', cat: 'Tone', icon: '📉', cc: 'CC 75', padPath: ['env', 'd'] },
  { id: 'pitch', label: 'Tune / Pitch', lo: -24, hi: 24, paramKey: 'pitch', cat: 'Tone', icon: '♪', cc: 'CC 24', padPath: ['tune'] },
  { id: 'eqLow', label: 'EQ Low', lo: 0, hi: 127, paramKey: 'eqLow', cat: 'Tone', icon: '▁', cc: 'CC 20' },
  { id: 'eqMid', label: 'EQ Mid', lo: 0, hi: 127, paramKey: 'eqMid', cat: 'Tone', icon: '▄', cc: 'CC 21' },
  { id: 'eqHigh', label: 'EQ High', lo: 0, hi: 127, paramKey: 'eqHigh', cat: 'Tone', icon: '█', cc: 'CC 22' },
  { id: 'sendA', label: 'Send A (Rev)', lo: 0, hi: 100, paramKey: 'send0', cat: 'FX Sends', icon: '⚡', cc: 'CC 91' },
  { id: 'sendB', label: 'Send B (Dly)', lo: 0, hi: 100, paramKey: 'send1', cat: 'FX Sends', icon: '◎', cc: 'CC 92' },
  { id: 'sendC', label: 'Send C (Aux)', lo: 0, hi: 100, paramKey: 'send2', cat: 'FX Sends', icon: '✦', cc: 'CC 94' },
  // Physical Modeling & 3D Wavecube Expression Lanes
  { id: 'n9_matter', label: 'Pos / Stops / Cube X',      lo: 0, hi: 127, paramKey: 'posY', cat: 'Expression', icon: '◆', cc: 'CC 23', opPath: ['ops', 0, 'posY'], padPath: ['ops', 0, 'posY'] },
  { id: 'n9_drive',  label: 'Bow / Snare / Cube Y',      lo: 0, hi: 127, paramKey: 'posZ', cat: 'Expression', icon: '◈', cc: 'CC 25', opPath: ['ops', 0, 'posZ'], padPath: ['ops', 0, 'posZ'] },
  { id: 'n9_unison', label: 'Open / Vibrato / Cube Z',   lo: 0, hi: 100, paramKey: 'damp', cat: 'Expression', icon: '◎', cc: 'CC 26', opPath: ['ops', 0, 'damp'], padPath: ['ops', 0, 'damp'] },
  { id: 'n9_strike', label: 'Stick / Chiff / Attack',    lo: 0, hi: 100, paramKey: 'snap', cat: 'Expression', icon: '⚡', cc: 'CC 27', opPath: ['ops', 0, 'snap'], padPath: ['ops', 0, 'snap'] },
  { id: 'n9_bright', label: 'Swell / Brightness',        lo: 0, hi: 100, paramKey: 'cons', cat: 'Expression', icon: '☀', cc: 'CC 11', opPath: ['ops', 0, 'cons'], padPath: ['ops', 0, 'cons'] },
  { id: 'n9_space',  label: 'Room / Hall / Rotary',      lo: 0, hi: 100, paramKey: 'breath', cat: 'Expression', icon: '∿', cc: 'CC 28', opPath: ['ops', 0, 'breath'], padPath: ['ops', 0, 'breath'] },
];

/** a lane's points: in order, on quarters of a bar, one at a place @param {any[]} pts */
function cleanAutoPoints(pts) {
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

/** 0 to 1, or null with no points @param {any} lane @param {number} bar */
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

/** its place in S88.PARAMS, or -1 @param {number} track @param {string} paramId */
function findEngineParamIdx(track, paramId) {
  if (!Array.isArray(root.S88.PARAMS)) return -1;
  const pDef = AUTO_PARAMS.find(x => x.id === paramId);
  const want = pDef ? pDef.paramKey : paramId;
  for (let i = 0; i < root.S88.PARAMS.length; ++i) {
    const p = root.S88.PARAMS[i];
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

/** where a lane goes in the song S: { path } in it, or { index } in S88.PARAMS, with its range and how finely it steps; null when what it moved is gone. A knob
 * of an instrument (host:) is the instrument's own, ui/os/core/hosts.js @param {any} s @param {any} lane */
function goes(s, lane) {
  const g = lane && lane.target; if (!g || String(g.param).startsWith('host:')) return null;
  const mod = g.module || '', pid = g.param || 'cutoff', t = g.track | 0, k = clamp(g.k | 0, 0, 3), tr = s.tracks[t], def = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 }, out = { lo: g.lo ?? def.lo, hi: g.hi ?? def.hi, half: mod === 'master' && (pid === 'gain' || pid === 'ceiling') ? 2 : 1 };
  if (mod === 'master') return { ...out, path: pid === 'master' ? ['master'] : ['mix', pid] };
  if (mod === 'bus') return s.groups && s.groups[k] ? { ...out, path: ['groups', k, pid === 'bus_pan' ? 'pan' : 'level'] } : null;
  if (mod === 'send') return s.fx && s.fx[k] ? { ...out, path: ['fx', k, pid === 'send_feed' ? 'feed' : 'ret'] } : null;
  if (!tr) return null;
  if (tr.mode === 3 && g.pad != null && g.pad >= 0 && g.pad < 16 && def.padPath) return { ...out, path: ['tracks', t, 'kit', g.pad | 0, ...def.padPath] };
  if (tr.mode !== 3 && def.opPath) return { ...out, path: ['tracks', t, 'patch', ...def.opPath] };
  const index = findEngineParamIdx(t, pid); return index < 0 ? null : { ...out, index };
}

root.S88Automation = { goes, params: AUTO_PARAMS, clean: cleanAutoPoints, eval: evalAutoLane, engineParam: findEngineParamIdx };
})(window);
