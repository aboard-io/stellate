// THE SONG'S AUTOMATION (song.automation): the settings a lane can move, a lane's value at a bar, its points in order, and which
// of the engine's settings it is. The Studio, the DAW page and export all read lanes with these. Defines S88Automation.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const AUTO_PARAMS = [
  { id: 'cutoff', lo: 0, hi: 127, paramKey: 'cutoff' },
  { id: 'res', lo: 0, hi: 127, paramKey: 'res' },
  { id: 'drive', lo: 0, hi: 100, paramKey: 'drive' },
  { id: 'grit', get label() { return msg('song-lane-grit'); }, lo: 0, hi: 100, paramKey: 'grit' },
  { id: 'level', lo: 0, hi: 100, paramKey: 'level' },
  { id: 'pan', lo: -100, hi: 100, paramKey: 'pan' },
  { id: 'width', get label() { return msg('song-lane-width'); }, lo: 0, hi: 200, paramKey: 'width' },
  { id: 'decay', lo: 0, hi: 127, paramKey: 'decay' },
  { id: 'pitch', get label() { return msg('song-lane-pitch'); }, lo: -24, hi: 24, paramKey: 'pitch' },
  { id: 'eqLow', lo: 0, hi: 127, paramKey: 'eqLow' },
  { id: 'eqMid', lo: 0, hi: 127, paramKey: 'eqMid' },
  { id: 'eqHigh', lo: 0, hi: 127, paramKey: 'eqHigh' },
  ...[...'ABCDEFGHIJKLMNOP'].map((l, k) => ({ id: 'send' + l, lo: 0, hi: 100, paramKey: 'send' + k, send: k })), // (how much goes to each bus)
  // Physical Modeling & 3D Wavecube Expression Lanes
  { id: 'n9_matter', get label() { return msg('song-lane-expression-1'); }, lo: 0, hi: 127, paramKey: 'posY', opPath: ['ops', 0, 'posY'], padPath: ['ops', 0, 'posY'] },
  { id: 'n9_drive',  get label() { return msg('song-lane-expression-2'); }, lo: 0, hi: 127, paramKey: 'posZ', opPath: ['ops', 0, 'posZ'], padPath: ['ops', 0, 'posZ'] },
  { id: 'n9_unison', get label() { return msg('song-lane-expression-3'); }, lo: 0, hi: 100, paramKey: 'damp', opPath: ['ops', 0, 'damp'], padPath: ['ops', 0, 'damp'] },
  { id: 'n9_strike', get label() { return msg('song-lane-expression-4'); }, lo: 0, hi: 100, paramKey: 'snap', opPath: ['ops', 0, 'snap'], padPath: ['ops', 0, 'snap'] },
  { id: 'n9_bright', get label() { return msg('song-lane-expression-5'); }, lo: 0, hi: 100, paramKey: 'cons', opPath: ['ops', 0, 'cons'], padPath: ['ops', 0, 'cons'] },
  { id: 'n9_space',  get label() { return msg('song-lane-expression-6'); }, lo: 0, hi: 100, paramKey: 'breath', opPath: ['ops', 0, 'breath'], padPath: ['ops', 0, 'breath'] },
];

/** what a lane can move on one drum of a kit: where that is in the drum, and how far it goes. What is in its strip is the
 *  drum's place in the mixer, and the rest is its sound @type {Record<string, { at: (string | number)[], lo: number, hi: number }>} */
const PADS = {
  level: { at: ['strip', 'level'], lo: 0, hi: 100 }, pan: { at: ['strip', 'pan'], lo: -100, hi: 100 },
  ...Object.fromEntries([...'ABCDEFGHIJKLMNOP'].map((l, k) => ['send' + l, { at: ['strip', 'sends', k], lo: 0, hi: 100 }])),
  cutoff: { at: ['cut'], lo: 0, hi: 127 }, pitch: { at: ['note'], lo: 12, hi: 84 }, decay: { at: ['ops'], lo: 0, hi: 100 },
  drive: { at: ['drive'], lo: 0, hi: 127 }, grit: { at: ['grit'], lo: 0, hi: 127 },
};
/** a drum's length, 0 to 100 as its knob has it, in milliseconds */
const longOf = (/** @type {number} */ x) => (x / 100) ** 3 * 8000;
/** the sources of a drum that are heard */
const heard = (/** @type {any} */ pad) => (pad.ops || []).map((/** @type {any} */ _, /** @type {number} */ k) => k)
  .filter((/** @type {number} */ k) => pad.ops[k].type !== 'OFF' && pad.ops[k].level > 0);
/** a lane on one drum: { of: its target, lo, hi, half, id, writes(value) }: every place the value goes to, and what each has then, or null.
 *  WAS(path) is what a hand set there, where the lane has moved it already
 *  @param {any} s @param {any} g @param {(path: (string | number)[]) => any} was */
function onDrum(s, g, was) {
  const q = PADS[g.param], P = ['tracks', g.track | 0, 'kit', g.pad | 0], get = (/** @type {any[]} */ path) => path.reduce((x, k) => x?.[k], s);
  const pad = get(P);
  if (!q || !pad) return null;
  const base = { of: g, lo: g.lo ?? q.lo, hi: g.hi ?? q.hi, half: 1, path: P.concat(q.at), id: P.concat(q.at).join('.') };
  if (g.param === 'decay') {
    const long = heard(pad).map((/** @type {number} */ k) => ({ path: P.concat('ops', k, 'env', 'd'), ms: 0 }));
    for (const x of long) x.ms = was(x.path);
    const first = Math.max(0, ...long.map((/** @type {any} */ y) => y.ms)); // (the longest is the drum's length: a click before it is not)
    return long.length ? { ...base, half: 10, writes: (/** @type {number} */ x) => long.map((/** @type {any} */ y) =>
      [y.path, clamp(Math.round(first > 0 ? y.ms * longOf(x) / first : longOf(x)), 0, 10000)]) } : null;
  }
  const path = P.concat(q.at), home = P.concat('strip');
  return { ...base, writes: (/** @type {number} */ x) => {
    // (a drum that has never been mixed has no strip in the song yet: its first value brings a whole one)
    if (get(path.slice(0, -1)) != null) return [[path, x]];
    const strip = Object.assign(root.S88.PAD_STRIP_DEFAULTS(), pad.strip);
    if (q.at[1] === 'sends') { while (strip.sends.length < q.at[2]) strip.sends.push(0); strip.sends[q.at[2]] = x; } else strip[q.at[1]] = x;
    return [[home, strip]];
  } };
}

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
 * of an instrument (host:) is the instrument's own, ui/os/core/hosts.js. One on a drum of a kit says what it writes instead (onDrum)
 * @param {any} s @param {any} lane @param {(path: (string | number)[]) => any} [was] */
function goes(s, lane, was = path => path.reduce((x, k) => x?.[k], s)) {
  const g = lane && lane.target; if (!g || String(g.param).startsWith('host:')) return null;
  const mod = g.module || '', pid = g.param || 'cutoff', t = g.track | 0, k = clamp(g.k | 0, 0, 15), tr = s.tracks[t], def = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 }, out = { lo: g.lo ?? def.lo, hi: g.hi ?? def.hi, half: mod === 'master' && (pid === 'gain' || pid === 'ceiling') ? 2 : 1 };
  if (mod === 'master') return { ...out, path: pid === 'master' ? ['master'] : ['mix', pid] };
  const to = /^(?:bus_)?send([A-P])$/.exec(pid), send = to ? to[1].charCodeAt(0) - 65 : -1;
  if (send >= 0 && !(s.buses || [])[send]) return null;
  if (mod === 'bus') return (s.buses || [])[k] ? { ...out, ...(send >= 0 ? { lo: g.lo ?? 0, hi: g.hi ?? 100 } : {}), path: send >= 0 ? ['buses', k, 'sends', send] : ['buses', k, pid === 'bus_pan' ? 'pan' : 'level'] } : null;
  if (!tr || root.S88App?.sheets?.knob(g)) return null; // (one of ui/os/app/sheets.js: it is in the print already)
  if (g.pad != null && g.pad >= 0 && !def.padPath) return tr.mode === 3 ? onDrum(s, g, was) : null;
  if (tr.mode === 3 && g.pad != null && g.pad >= 0 && g.pad < 16 && def.padPath) return { ...out, path: ['tracks', t, 'kit', g.pad | 0, ...def.padPath] };
  if (tr.mode !== 3 && def.opPath) return { ...out, path: ['tracks', t, 'patch', ...def.opPath] };
  if (send > 2) return { ...out, path: ['tracks', t, 'sends', send] }; // (the engine's own numbers are the first three's)
  const index = findEngineParamIdx(t, pid); return index < 0 ? null : { ...out, index };
}

root.S88Automation = { goes, params: AUTO_PARAMS, pads: PADS, clean: cleanAutoPoints, eval: evalAutoLane, engineParam: findEngineParamIdx };
})(window);
