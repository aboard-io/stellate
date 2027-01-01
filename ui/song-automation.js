// THE SONG'S AUTOMATION (song.automation): the settings a lane can move, a lane's value at a bar, its points in order, and which
// of the engine's settings it is. The Studio, the DAW page and export all read lanes with these. Defines S88Automation.
(function (root) {
'use strict';
const msg = (/** @type {[string, any?]} */ ...a) => (root.S88L10n || require('./lib/l10n/index.js')).t(...a); // (the bridge loads this before the words are there)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const AUTO_PARAMS = [
  { id: 'cutoff', lo: 0, hi: 127, paramKey: 'cutoff' },
  { id: 'res', lo: 0, hi: 127, paramKey: 'res' },
  { id: 'drive', lo: 0, hi: 100, paramKey: 'drive' },
  { id: 'grit', get label() { return msg('song-lane-grit'); }, lo: 0, hi: 100, paramKey: 'grit' },
  { id: 'level', lo: 0, hi: 100, paramKey: 'level' },
  { id: 'pan', lo: -100, hi: 100, paramKey: 'pan' },
  { id: 'depth', get label() { return msg('stage-depth'); }, lo: 0, hi: 100, paramKey: 'depth' },
  { id: 'width', get label() { return msg('song-lane-width'); }, lo: 0, hi: 200, paramKey: 'width' },
  { id: 'decay', lo: 0, hi: 127, paramKey: 'decay' },
  { id: 'pitch', get label() { return msg('song-lane-pitch'); }, lo: -24, hi: 24, paramKey: 'pitch' },
  { id: 'eqLow', lo: 0, hi: 127, paramKey: 'eqLow' },
  { id: 'eqMid', lo: 0, hi: 127, paramKey: 'eqMid' },
  { id: 'eqHigh', lo: 0, hi: 127, paramKey: 'eqHigh' },
  ...[...'ABCDEFGHIJKLMNOP'].map((l, k) => ({ id: 'send' + l, lo: 0, hi: 100, paramKey: 'send' + k, send: k })), // (how much goes to each bus)
  // Physical Modeling & 3D Wavecube Expression Lanes
  { id: 'model_matter', get label() { return msg('song-lane-expression-1'); }, lo: 0, hi: 127, paramKey: 'posY', opPath: ['ops', 0, 'posY'], padPath: ['ops', 0, 'posY'] },
  { id: 'model_drive',  get label() { return msg('song-lane-expression-2'); }, lo: 0, hi: 127, paramKey: 'posZ', opPath: ['ops', 0, 'posZ'], padPath: ['ops', 0, 'posZ'] },
  { id: 'model_spread', get label() { return msg('song-lane-expression-3'); }, lo: 0, hi: 100, paramKey: 'damp', opPath: ['ops', 0, 'damp'], padPath: ['ops', 0, 'damp'] },
  { id: 'model_strike', get label() { return msg('song-lane-expression-4'); }, lo: 0, hi: 100, paramKey: 'snap', opPath: ['ops', 0, 'snap'], padPath: ['ops', 0, 'snap'] },
  { id: 'model_bright', get label() { return msg('song-lane-expression-5'); }, lo: 0, hi: 100, paramKey: 'cons', opPath: ['ops', 0, 'cons'], padPath: ['ops', 0, 'cons'] },
  { id: 'model_space',  get label() { return msg('song-lane-expression-6'); }, lo: 0, hi: 100, paramKey: 'breath', opPath: ['ops', 0, 'breath'], padPath: ['ops', 0, 'breath'] },
];

/** what a lane can move on one drum of a kit: where that is in the drum, and how far it goes. What is in its strip is the
 *  drum's place in the mixer, and the rest is its sound @type {Record<string, { at: (string | number)[], lo: number, hi: number }>} */
const PADS = {
  level: { at: ['strip', 'level'], lo: 0, hi: 100 }, pan: { at: ['strip', 'pan'], lo: -100, hi: 100 }, depth: { at: ['strip', 'depth'], lo: 0, hi: 100 },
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

/** how a line goes from one point to the next, by the first one's curve. The engine has the same, by their numbers: src/stellate88/Lanes.cpp */
const CURVES = ['linear', 'exp', 'log', 'smooth', 'step'];
const BENDS = [
  (/** @type {number} */ t) => t,
  (/** @type {number} */ t) => t * t * t,
  (/** @type {number} */ t) => 1 - (1 - t) ** 3,
  (/** @type {number} */ t) => t * t * (3 - 2 * t),
  () => 0,
];
const curveOf = (/** @type {any} */ p) => Math.max(0, CURVES.indexOf(String(p.curve || 'linear').toLowerCase()));
const heightOf = (/** @type {any} */ p) => clamp(Number(p.val) || 0, 0, 1);

/** how high a lane's line is at a bar: 0 to 1, or null with no points @param {any} lane @param {number} bar @returns {number | null} */
function evalAutoLane(lane, bar) {
  const pts = lane && Array.isArray(lane.points) ? lane.points : [];
  if (!pts.length) return null;
  let k = 0;
  while (k < pts.length && pts[k].bar <= bar) ++k;
  if (!k) return heightOf(pts[0]);
  const a = pts[k - 1], b = pts[k];
  if (!b) return heightOf(a);
  const t = clamp((bar - a.bar) / Math.max(1e-6, b.bar - a.bar), 0, 1);
  return heightOf(a) + (heightOf(b) - heightOf(a)) * BENDS[curveOf(a)](t);
}
/** where a lane puts a setting, 0 to 1 of its reach. One that adds moves what a hand set (BASE, 0 to 1) by as far as it is from its middle
 *  @param {any} lane @param {number} bar @param {number} base */
function placeOf(lane, bar, base) {
  const h = evalAutoLane(lane, bar);
  return h == null ? null : lane.mode === 'offset' ? clamp(base + h - 0.5, 0, 1) : h;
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

/** what the panels' own lanes are called (ui/os/app/sdk.js): of the song, and of a track @type {Record<string, [any[], number, number]>} */
const WHOLE = { bpm: [['bpm'], 60, 180], swing: [['swing'], 50, 75], master: [['master'], 0, 100] };
/** @type {Record<string, (g: any) => [any[], number, number]>} */
const OWN = {
  send: g => [['sends', g.k | 0], 0, 100],
  width: () => [['width'], 0, 200],
  depth: () => [['depth'], 0, 100],
  fenv: () => [['patch', 'fenv'], -100, 100],
  glide: () => [['patch', 'glide'], 0, 100],
};

/** where a lane goes in the song S: { path } in it, or { index } in S88.PARAMS, with its range and how finely it steps; null when what it moved is gone. A knob
 * of an instrument (host:) is the instrument's own, ui/os/core/hosts.js. One on a drum of a kit says what it writes instead (onDrum)
 * @param {any} s @param {any} lane @param {(path: (string | number)[]) => any} [was] */
function goes(s, lane, was = path => path.reduce((x, k) => x?.[k], s)) {
  const g = lane && lane.target; if (!g || String(g.param).startsWith('host:')) return null;
  const mod = g.module || '', pid = g.param || 'cutoff', t = g.track | 0, k = clamp(g.k | 0, 0, 15), tr = s.tracks[t], def = AUTO_PARAMS.find(x => x.id === pid) || { lo: 0, hi: 127 }, out = { lo: g.lo ?? def.lo, hi: g.hi ?? def.hi, half: mod === 'master' && (pid === 'gain' || pid === 'ceiling') ? 2 : 1 };
  // Keep cell addresses in the lane. Resolve the current join index
  // when compiling so deleting another edge cannot retarget this one.
  if (pid.startsWith('grid:')) {
    const [,field,a,b]=pid.split(':');
    const home=mod==='master'?['mix']:mod==='bus'?['buses',k]:
      g.pad>=0?['tracks',t,'kit',g.pad,'strip']:['tracks',t];
    /** @type {{ inserts?: Insert[]; joins?: LabJoin[] } | undefined} */
    const owner=mod==='master'?s.mix:mod==='bus'?s.buses?.[k]:
      g.pad>=0?tr?.kit?.[g.pad]?.strip:tr;
    if (!owner) return null;
    const strip=root.S88.gridOf(owner);
    if (field==='send') {
      const i=strip?.inserts?.findIndex((/** @type {Insert} */ x)=>x.cell===+Number(a));
      const ins = i >= 0 ? strip.inserts[i] : undefined;
      return ins && ['DELAYLAB','VERBLAB'].includes(ins.type)
        ? {lo:0,hi:3,half:1,path:[...home,'inserts',i,'send']} : null;
    }
    const i=strip?.joins?.findIndex((/** @type {LabJoin} */ j)=>j.from===+Number(a) && j.to===+Number(b));
    return i>=0 && (field==='level' || field==='split')
      ? {lo:0,hi:100,half:1,path:[...home,'joins',i,field]} : null;
  }
  // Insert slots belong to the addressed strip. A master lane has no track.
  const fx = /^insert:(\d+):(mix|\d+)$/.exec(pid);
  if (fx) {
    const i = Number(fx[1]), knob = fx[2];
    const home = mod === 'master' ? ['mix'] : mod === 'bus' ? ['buses',k] : ['tracks',t];
    const x = (mod === 'master' ? s.mix : mod === 'bus' ? s.buses?.[k] : tr)?.inserts?.[i];
    if (!x || x.type === 'OFF' || (knob !== 'mix' && x.p?.[Number(knob)] == null)) return null;
    return { ...out, hi:g.hi ?? 100, path:[...home,'inserts',i,...(knob === 'mix' ? ['mix'] : ['p',Number(knob)])] };
  }
  // Explicit inst and pN disambiguate the two slot spaces. Legacy N prefers the instrument.
  if (pid.startsWith('plugin:')) {
    const match = /^plugin:(inst|p?\d+):(macro:)?(\d+)$/.exec(pid);
    if (!tr || !match) return null;
    const [,key = '',macro,id] = match;
    const slot = key === 'inst' ? -1 : Number(key.replace(/^p/, ''));
    const paramId = Number(id);
    if (slot > 14 || paramId > (macro ? 7 : 0xFFFFFFFF)) return null;
    // Model.cpp picks one instrument, including old descriptors without a role.
    const plugins = tr.extPlugins || [];
    const chosen = Math.max(0,plugins.findIndex((/** @type {ExtPlugin} */ p) => p?.isInstrument || p?.slot === 0));
    const instrument = plugins[chosen];
    const inst = !key.startsWith('p') && instrument && (slot === -1 || instrument.slot === slot) ? chosen : -1;
    if (inst < 0 && (slot < 0 || !tr.inserts?.[slot]?.ext)) return null;
    const base = inst >= 0 ? ['tracks',t,'extPlugins',inst] : ['tracks',t,'inserts',slot,'ext'];
    return {
      lo:g.lo ?? 0, hi:g.hi ?? 1, half:1,
      path:macro ? [...base,'macros',paramId] : [...base,'params',String(paramId)],
      pluginTarget:{track:t,slot,isMacro:!!macro,paramId,...(macro ? {macroIndex:paramId} : {})},
    };
  }
  if (!mod && WHOLE[pid]) { const [path, lo, hi] = WHOLE[pid]; return { ...out, lo: g.lo ?? lo, hi: g.hi ?? hi, path }; }
  if (mod === 'master') return { ...out, path: pid === 'master' ? ['master'] : pid.startsWith('stage_') ? ['stage', pid.slice(6)] : ['mix', pid] };
  const to = /^(?:bus_)?send([A-P])$/.exec(pid), send = to ? to[1].charCodeAt(0) - 65 : -1;
  if (send >= 0 && !(s.buses || [])[send]) return null;
  if (mod === 'bus') return (s.buses || [])[k] ? { ...out, ...(send >= 0 ? { lo: g.lo ?? 0, hi: g.hi ?? 100 } : {}), path: send >= 0 ? ['buses', k, 'sends', send] : ['buses', k, { bus_pan: 'pan', bus_depth: 'depth' }[pid] || 'level'] } : null;
  if (!tr || root.S88App?.sheets?.knob(g)) return null; // (one of ui/os/app/sheets.js: it is in the print already)
  if (g.pad != null && g.pad >= 0 && !def.padPath) return tr.mode === 3 ? onDrum(s, g, was) : null;
  if (tr.mode === 3 && g.pad != null && g.pad >= 0 && g.pad < 16 && def.padPath) return { ...out, path: ['tracks', t, 'kit', g.pad | 0, ...def.padPath] };
  // Keep the public address in the song. Resolve the private operator only
  // when compiling lanes, after a named instrument has been selected.
  if (!mod && pid.startsWith('model:')) {
    const key = pid.slice(6), model = root.S88.INSTRUMENTS[tr.patch?.instrument?.id];
    if (!model || !Object.hasOwn(model.bindings, key)) return null;
    const [lo, hi] = model.limits[key];
    const [scope, field] = model.bindings[key].split('.');
    const dest = scope === 'patch' ? [field] : scope === 'rack' ? ['rack', Number(field)]
      : ['ops', scope === 'second' ? 1 : 0, field ?? scope];
    const base = ['tracks', t, 'patch'];
    return { lo, hi, half: 1, path: [...base, 'instrument', 'controls', key],
      modelPath: [...base, ...dest], cents: scope === 'fine' ? tr.patch.tuningCents || 0 : 0 };
  }
  if (tr.mode !== 3 && def.opPath) return { ...out, path: ['tracks', t, 'patch', ...def.opPath] };
  if (send > 2) return { ...out, path: ['tracks', t, 'sends', send] }; // (the engine's own numbers are the first three's)
  if (OWN[pid]) { const [path, lo, hi] = OWN[pid](g); return { ...out, lo: g.lo ?? lo, hi: g.hi ?? hi, path: ['tracks', t, ...path] }; }
  const index = findEngineParamIdx(t, pid); return index < 0 ? null : { ...out, index };
}

const on = (/** @type {any} */ l) => l && l.on !== 0 && l.on !== false && l.target && l.points?.length;
/** the lanes that this page plays by itself: an instrument's knobs, and the video's @param {any} l */
const ofPage = l => /^(host:|vid\.)/.test(String(l.target.param));
const read = (/** @type {any} */ s, /** @type {any[]} */ path) => path.reduce((x, k) => x?.[k], s);
/** the same song with X at PATH @param {any} s @param {any[]} path @param {any} x @returns {any} */
const withAt = (s, [k, ...rest], x) => {
  const next = Array.isArray(s) ? s.slice() : { ...s };
  next[k] = rest.length ? withAt(next[k] ?? {}, rest, x) : x;
  return next;
};
/** how finely a drum's length is told to the engine: its values at so many places of the lane, evenly apart */
const FINE = 64;
/** THE LANES AS THE ENGINE PLAYS THEM (src/stellate88/Lanes.h): each with the places in the song it moves. SONG is as a hand set it; EXPAND makes
 *  of it what the engine has, where a studio is its several tracks, so that a lane on the studio's fader goes to theirs.
 *  { id, at: its place as the page knows it, lo, hi, add, pts: [bar, height, curve, ...], to: [{ p: path, m: values from lo to hi }] }
 *  @param {any} song @param {((s: any) => any) | null} [expand] @returns {any[]} */
function forEngine(song, expand = null, plan = root.S88?.stickyPlan?.(song)) {
  const out = /** @type {any[]} */ ([]);
  for (const l of plan?.lanes || song?.automation || []) {
    if (!on(l) || ofPage(l)) continue;
    const q = /** @type {any} */ (plan?.places.get(l) || goes(song, l));
    if (!q || q.path?.[0] === 'bpm') continue; // (tempoLine)
    const path = q.path || (p => (p.track != null ? ['tracks', p.track] : []).concat(p.at))(root.S88.PARAMS[q.index]);
    const { lo, hi } = q, row = /** @type {any} */ ({ id: String(l.id), at: path.join('.'), lo, hi, pts: l.points.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.bar - b.bar).flatMap((/** @type {any} */ p) => [p.bar, heightOf(p), curveOf(p)]) });
    if (l.mode === 'offset') row.add = 1;
    const host = path[0] === 'tracks' && song.tracks[path[1]]?.host;
    if (q.modelPath) {
      row.to = [q.cents ? { p: q.modelPath, m: [lo + q.cents, hi + q.cents] } : { p: q.modelPath }];
      if (row.add) row.base = read(song, path);
    } else if (q.writes && l.target.param === 'decay') {
      const ways = Array.from({ length: FINE + 1 }, (_, i) => q.writes(lo + (hi - lo) * i / FINE));
      row.to = ways[0].map((/** @type {any} */ [p], /** @type {number} */ k) => ({ p, m: ways.map(w => w[k][1]) }));
      if (row.add) row.base = clamp(Math.cbrt(Math.max(0, ...ways[0].map((/** @type {any} */ [p]) => read(song, p))) / 8000) * 100, lo, hi);
    } else if (host && host.id !== 'rack' && expand) {
      const [a, b] = [lo, hi].map(x => /** @type {any} */ (expand)(withAt(song, path, x)));
      row.to = differ(a, b).map(([p, x, y]) => ({ p, m: [x, y] }));
      if (row.add) row.base = read(song, path) ?? lo;
    } else row.to = [{ p: path }];
    out.push(row);
  }
  return out;
}
/** A lane on the tempo is the song's tempo line, which the engine, the clocks and a file's length are all reckoned by: its points, or null.
 *  (A song that has such a line already keeps to it) @param {any} song */
function tempoLine(song) {
  const l = song?.tempo?.length ? null : (song?.automation || []).find((/** @type {any} */ q) => on(q) && !q.target.module && q.target.param === 'bpm');
  if (!l) return null;
  const { lo, hi } = /** @type {any} */ (goes(song, l)), pts = l.points, out = /** @type {any[]} */ ([]);
  const put = (/** @type {number} */ bar, /** @type {string} */ to) => out.push({ bar: Math.round(bar * 16) / 16, bpm: root.S88.bpmIn(lo + placeOf(l, bar, clamp((song.bpm - lo) / (hi - lo), 0, 1)) * (hi - lo)), to });
  if (pts[0].bar > 0) put(0, 'HOLD');
  pts.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    const next = pts[i + 1], kind = curveOf(p), n = next && kind && kind < 4 ? clamp(Math.round((next.bar - p.bar) * 2), 1, 16) : 1;
    for (let k = 0; k < n; ++k) put(next ? p.bar + (next.bar - p.bar) * k / n : p.bar, kind === 4 ? 'HOLD' : 'LINE');
  });
  return out.slice(0, 256);
}
/** the numbers that are others in B than in A, in the tracks and the buses: [path, there, here] @param {any} a @param {any} b */
function differ(a, b) {
  const out = /** @type {[any[], number, number][]} */ ([]);
  const walk = (/** @type {any} */ x, /** @type {any} */ y, /** @type {any[]} */ path) => {
    if (x === y || x == null || y == null || out.length >= 16) return;
    if (typeof x === 'number' && typeof y === 'number') out.push([path, x, y]);
    else if (typeof x === 'object' && typeof y === 'object') for (const k of Object.keys(y)) walk(x[k], y[k], path.concat(Array.isArray(y) ? Number(k) : k));
  };
  for (const k of ['tracks', 'buses']) walk(a[k], b[k], [k]);
  return out;
}

root.S88Automation = { curves: CURVES, forEngine, tempoLine, on, ofPage, place: placeOf, goes, params: AUTO_PARAMS, pads: PADS, clean: cleanAutoPoints, eval: evalAutoLane, engineParam: findEngineParamIdx };
})(window);
