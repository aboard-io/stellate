// STELLATE 88 Arrangement Automation core (ui/os/app/automation.js): pure logic, zero drawing.
// SDK-first arrangement-spanning breakpoint automation curves (song.automation) targeting any
// unified ParamTarget (track/patch/chip/song/FX/VideoLab). Drives live playback and
// optional TOUCH/WRITE recording from any SDK widget (xy_pad, knob_strip, auto_lane).
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88, O = window.S88Ops, U = window.S88State.U, Host = window.S88Host;
const AA = /** @type {any} */ (A);
const clamp = Host.clamp;

const CURVES = window.S88Automation.curves;
const PRESETS = ['RISE', 'FALL', 'SWELL', 'DROP', 'WAVE'];

/** @typedef {{ bar: number, val: number, curve?: string }} AutoPoint */
/** @typedef {{ id: string, name: string, target: any, mode: string, on: number, points: AutoPoint[] }} AutoLane */

const state = {
  rec: false,
  showArrange: false,
  selId: '',
  lastTickBar: -1,
  /** where a hand had what the video's lanes move @type {Record<string, number>} */
  stood: {},
  /** @type {Record<string, number>} */
  lastRecAt: {},
};
C.engine.hold('automation hand', { get: () => ({ rec: state.rec, showArrange: state.showArrange, selId: state.selId }), put: (/** @type {any} */ v) => { Object.assign(state, v); }, passing: true });

/** the track whose instrument the track of a new lane plays: a lane there would move nothing. -1: the lane works @param {any} a */
const playedOn = a => binding(a).module ? -1 : window.S88Edits.playsInto(M.song, a.track ?? (U.track | 0));

/** Total arrangement length in bars across song.sections @param {any} [song] */
function totalBars(song = M.song) {
  const secs = (song && song.sections) || [];
  let sum = 0;
  for (const sc of secs) sum += Math.max(1, (sc.bars | 0) || 1) * Math.max(1, (sc.repeat | 0) || 1);
  return Math.max(4, sum);
}

/** Section spans along the arrangement timeline for ruler markers
 * @param {any} [song] @returns {{ k: number, name: string, start: number, bars: number }[]} */
function sectionSpans(song = M.song) {
  const secs = (song && song.sections) || [], scenes = (song && song.scenes) || [];
  /** @type {{ k: number, name: string, start: number, bars: number }[]} */
  const out = [];
  let bar = 0;
  secs.forEach((/** @type {any} */ sec, /** @type {number} */ k) => {
    const sc = scenes.find((/** @type {any} */ q) => q.id === sec.scene);
    const bars = Math.max(1, (sec.bars | 0) || 1) * Math.max(1, (sec.repeat | 0) || 1);
    out.push({ k, name: String((sc && sc.name) || ('SEC ' + (k + 1))), start: bar, bars });
    bar += bars;
  });
  if (!out.length) out.push({ k: 0, name: 'SONG', start: 0, bars: 4 });
  return out;
}

/** Live arrangement playhead bar position (0..totalBars), or -1 when stopped */
function currentBar() {
  if (!A.playing || !A.playing() || !M.song) return -1;
  const s = M.song, T = /** @type {any} */ (M.transport || {});
  const pb = (M.heardSteps ? M.heardSteps() : 0) / 16;
  const spans = sectionSpans(s);
  if (T.mode !== 'SONG') {
    const scIdx = M.status && M.status.scene >= 0 ? M.status.scene : s.curScene;
    const sc = s.scenes && s.scenes[scIdx];
    const sp = sc && spans.find(q => s.sections[q.k] && s.sections[q.k].scene === sc.id);
    if (sp) return sp.start + (pb % Math.max(1, sp.bars));
  }
  const tot = totalBars(s);
  return ((pb % tot) + tot) % tot;
}

/** how high a lane is at a bar, 0..1 or null: one meaning for the page, the engine and a file (ui/song-automation.js)
 * @param {AutoLane | null | undefined} lane @param {number} bar @returns {number | null} */
const evalAt = (lane, bar) => window.S88Automation.eval(lane, bar);

/** Sort points by bar ascending and deduplicate near-identical bar timestamps
 * @param {AutoPoint[]} pts @returns {AutoPoint[]} */
function cleanPoints(pts) {
  const sorted = (pts || []).map(p => ({
    bar: Math.max(0, +(Number(p.bar) || 0).toFixed(2)),
    val: clamp(+(Number(p.val) || 0).toFixed(3), 0, 1),
    curve: CURVES.includes(String(p.curve)) ? String(p.curve) : 'linear',
  })).sort((a, b) => a.bar - b.bar);
  /** @type {AutoPoint[]} */
  const out = [];
  for (const p of sorted) {
    if (out.length && Math.abs(out[out.length - 1].bar - p.bar) < 0.06) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

/** Get all song automation lanes safely @returns {AutoLane[]} */
function lanes(song=M.song) {
  /** @type {unknown} */
  const list=song?.automation;
  return Array.isArray(list) ? list : [];
}

// Resolve typed names once, including lanes created by the recorder or a room.
/** @param {any} target */
function binding(target) {
  if (/^vid\.lab\./.test(target?.param)) {
    const setting=window.S88VideoLab.setting(M.song,target.param);
    return { ...target, label:target.label || setting?.label.slice(0,24), module:'master', lo:0, hi:1 };
  }
  if (/^vid\.glitch\./i.test(target?.param))
    return { ...target, module: 'master', lo: 0, hi: 100 };
  if (!String(target?.param).startsWith('host:')) return target;
  const p = window.S88Hosts.knob(M.song, target.track ?? 0, target.param.slice(5));
  return p?.main ? { ...target, param: 'host:' + p.key } : target;
}

/** Find an existing lane matching a ParamTarget @param {any} target @returns {{ lane: AutoLane, idx: number } | null} */
function findLane(target) {
  target = binding(target);
  const key = AA.sdk ? AA.sdk.targetKey(target) : '';
  const list = lanes();
  for (let i = 0; i < list.length; ++i) {
    if (AA.sdk && AA.sdk.targetKey(list[i].target) === key) return { lane: list[i], idx: i };
  }
  return null;
}

/** Build a clean default name for a ParamTarget @param {any} target */
function laneName(target) {
  if (String(target?.param).startsWith('host:')) {
    const knob = window.S88Hosts.knob(M.song, target.track ?? 0, target.param.slice(5));
    if (knob) return knob.name;
  }
  const p = String((target && target.param) || 'cutoff').toUpperCase();
  if (target && target.label) return String(target.label).toUpperCase().slice(0, 24);
  if (p === 'MASTER') return 'MAIN';
  if (p === 'BPM' || p === 'SWING') return p;
  const ti = clamp((target && target.track) | 0, 0, Math.max(0, (M.song.tracks || []).length - 1));
  const tr = M.song.tracks && M.song.tracks[ti];
  return ((tr ? tr.name : 'T' + (ti + 1)) + ' ' + p).slice(0, 24);
}

/** Generate musical preset breakpoints spanning the full arrangement
 * @param {string} kind @param {number} [bars] @returns {AutoPoint[]} */
function presetPoints(kind, bars = totalBars()) {
  const k = String(kind || 'RISE').toUpperCase();
  if (k === 'FALL') return [{ bar: 0, val: 0.9, curve: 'log' }, { bar: bars, val: 0.2, curve: 'linear' }];
  if (k === 'SWELL') return [{ bar: 0, val: 0.25, curve: 'smooth' }, { bar: +(bars * 0.5).toFixed(2), val: 0.95, curve: 'smooth' }, { bar: bars, val: 0.25, curve: 'linear' }];
  if (k === 'DROP') return [{ bar: 0, val: 0.25, curve: 'exp' }, { bar: +(bars * 0.5).toFixed(2), val: 0.98, curve: 'step' }, { bar: +(bars * 0.5 + 0.25).toFixed(2), val: 0.4, curve: 'smooth' }, { bar: bars, val: 0.85, curve: 'linear' }];
  if (k === 'WAVE') return [
    { bar: 0, val: 0.3, curve: 'smooth' },
    { bar: +(bars * 0.25).toFixed(2), val: 0.85, curve: 'smooth' },
    { bar: +(bars * 0.5).toFixed(2), val: 0.3, curve: 'smooth' },
    { bar: +(bars * 0.75).toFixed(2), val: 0.9, curve: 'smooth' },
    { bar: bars, val: 0.35, curve: 'linear' },
  ];
  return [{ bar: 0, val: 0.25, curve: 'exp' }, { bar: bars, val: 0.95, curve: 'linear' }];
}

/** bars of one part @param {number} k */
const spanOf = k => sectionSpans().find(q => q.k === k);
/** the parts that go by one name, Verse and Verse 2, or play one scene: all but this one @param {number} k */
function namesakes(k) {
  const base = (/** @type {string} */ name) => name.replace(/( \d+|\/\d+| \*| [A-D])+$/, '').toUpperCase(), me = spanOf(k), secs = M.song.sections;
  return me ? sectionSpans().filter(q => q.k !== k && (base(q.name) === base(me.name) || secs[q.k].scene === secs[k].scene)) : [];
}
/** how near two points of a line can be, in bars */
const STEP = 0.25;
/** A line with these points from bar `a` to bar `b`, and what it was on each side of them. Where it had nothing to say, it holds what
 *  they begin or end with @param {AutoPoint[]} pts @param {number} a @param {number} b @param {AutoPoint[]} inner @returns {AutoPoint[]} */
function drawIn(pts, a, b, inner) {
  const line = /** @type {AutoLane} */ ({ points: cleanPoints(pts) }), side = (/** @type {number} */ bar) => ({ bar, val: evalAt(line, bar) ?? 0.5, curve: 'linear' });
  const before = line.points.filter(p => p.bar < a - STEP / 2), after = line.points.filter(p => p.bar > b + STEP / 2);
  if (before.length && before[before.length - 1].bar < a - STEP) before.push(side(a - STEP));
  if (after.length && after[0].bar > b + STEP) after.unshift(side(b + STEP));
  return cleanPoints([...before, ...inner, ...after]);
}
/** what a line does from bar `a` to bar `b`, counted from `a` @param {AutoLane} l @param {number} a @param {number} b @returns {AutoPoint[]} */
function cut(l, a, b) {
  const ends = [a, b].map(bar => ({ bar, val: evalAt(l, bar) ?? 0.5, curve: 'linear' })), inside = l.points.filter(p => p.bar > a + STEP / 2 && p.bar < b - STEP / 2);
  const first = l.points.find(p => p.bar === a);
  return [first || ends[0], ...inside, ends[1]].map(p => ({ ...p, bar: p.bar - a }));
}

/** The song's lanes, set as an edit that can be undone @param {AutoLane[]} list @param {string} label @param {string} [merge] */
function put(list, label, merge) { window.S88Doc.dispatch([O.set(['automation'], list)], { label, merge }); }

/** a song's lanes at most (the schema's) */
const LANES_MAX = 64;
const newId = () => { let n = lanes().length + 1; while (lanes().some(l => l.id === 'a' + n)) n++; return 'a' + n; };

/** the song's lanes with one for a target, and where in them it is (-1: the song can hold no more) @param {any} given @returns {{ list: AutoLane[], at: number }} */
function laneIn(given) {
  const target = binding(given), list = lanes().slice(), hit = findLane(target);
  if (hit) return { list, at: list.findIndex(l => l.id === hit.lane.id) };
  if (list.length >= LANES_MAX) return { list, at: -1 };
  const val = AA.sdk ? AA.sdk.paramGet(target).value : 0.6;
  list.push(/** @type {AutoLane} */ ({ id: newId(), name: laneName(target), target: Object.assign({ track: 0, param: 'cutoff', label: '' }, target), mode: 'override', on: 1,
    points: cleanPoints([{ bar: 0, val, curve: 'linear' }, { bar: totalBars(), val, curve: 'linear' }]) }));
  return { list, at: list.length - 1 };
}

/** Seed a declarative automation lane from SPL room spec without duplicating existing targets @param {any} def */
function seedLane(def) {
  if (!def || !def.target || !M.song) return null;
  const target = binding(def.target);
  const hit = findLane(target);
  if (hit) return hit.lane;
  const s = /** @type {any} */ (M.song);
  const list = lanes().slice();
  if (list.length >= LANES_MAX) return null;
  const id = newId();
  const lane = /** @type {AutoLane} */ ({
    id,
    name: String(def.name || laneName(def.target)).slice(0, 24),
    target: Object.assign({ track: 0, param: 'cutoff', label: '' }, target),
    mode: def.mode === 'offset' ? 'offset' : 'override',
    on: def.on === 0 ? 0 : 1,
    points: cleanPoints(Array.isArray(def.points) && def.points.length ? def.points : presetPoints('RISE')),
  });
  list.push(lane);
  put(list, 'ADD AUTOMATION');
  return lane;
}

/** the point of a knob that is turned while the song plays, where it plays: [] when the last was just now (about 9 a second)
 * @param {any} target @param {number} val @returns {any[]} */
function touched(target, val) {
  const key = AA.sdk ? AA.sdk.targetKey(target) : 'k', now = Host.now(), { list, at } = laneIn(target);
  if (at < 0 || state.lastRecAt[key] && now - state.lastRecAt[key] < 110) return [];
  if (!window.S88Doc.trying()) state.lastRecAt[key] = now;
  const l = /** @type {AutoLane} */ (list[at]); list[at] = { ...l, points: cleanPoints(l.points.concat([{ bar: currentBar(), val: clamp(val, 0, 1), curve: 'linear' }])), on: 1 };
  return [O.set(['automation'], list)];
}

/** Helper to replace one lane in song.automation via Doc ops @param {string} id @param {(l: AutoLane) => AutoLane | null} fn @param {AutoLane[]} [from] */
function editLane(id, fn, from = lanes()) {
  const list = from.slice();
  const idx = list.findIndex(l => l.id === id);
  if (idx < 0) return null;
  const next = fn(Object.assign({}, list[idx], { points: (list[idx].points || []).slice() }));
  if (next === null) list.splice(idx, 1);
  else list[idx] = next;
  return [O.set(['automation'], list)];
}

AA.auto = {
  CURVES, PRESETS, state,
  totalBars, sectionSpans, currentBar, evalAt, cleanPoints, lanes, findLane, laneName,
  presetPoints, seedLane,
};

/** why a point cannot be put @param {CommandArgs} a */
const pointNo = a => a.id != null ? (lanes().some(l => l.id === a.id) ? '' : 'No such automation lane') || (a.bar == null && currentBar() < 0 ? 'Say at which bar, or play the song' : '') : !a.target?.param && !a.target?.knob ? 'Name a lane (id), or what it moves (target)'
  : playedOn(a.target) >= 0 ? /** @type {any} */ (window).S88L10n.t('midi-lane-why', { name: M.song.tracks[a.target.track ?? U.track].name, to: M.song.tracks[playedOn(a.target)].name }) : laneIn(a.target).at < 0 ? 'A song holds ' + LANES_MAX + ' automation lanes at most' : a.bar == null && currentBar() < 0 ? 'Say at which bar, or play the song' : '';
C.defs('arrange', [
  { id: 'auto.show', outside: 'it opens the page of tracks', args: { on: 'bool?' }, label: 'AUTOMATION', icon: 'pMod',
    on: () => A.lanesSeen ? A.lanesSeen.any() : !!state.showArrange,
    tip: 'Show or hide every automation lane under its track',
    gen: () => ({}),
    run: (c, a) => {
      const now = A.lanesSeen ? A.lanesSeen.any() : state.showArrange;
      state.showArrange = a.on ?? !now;
      if (!C.engine.reaches('the page of tracks')) A.lanesSeen?.all(state.showArrange); // (the page that shows them: ui/daw-tracks.js)
    } },
  { id: 'auto.add', args: { track: 'int?', g: 'int?', pad: 'int?', param: 'str?', module: 'str?', label: 'str?', lo: 'num?', hi: 'num?', name: 'str?', points: 'list?' }, label: '+ AUTO LANE', icon: 'plus',
    tip: 'Add a new arrangement-spanning automation lane',
    when: (c, a) => lanes().length < LANES_MAX && playedOn(a) < 0,
    whyNot: (c, a) => playedOn(a) >= 0 ? /** @type {any} */ (window).S88L10n.t('midi-lane-why', { name: M.song.tracks[a.track ?? U.track].name, to: M.song.tracks[playedOn(a)].name })
      : 'A song holds ' + LANES_MAX + ' automation lanes at most',
    gen: () => playedOn({}) < 0 ? { track: U.track | 0, param: 'cutoff' } : null,
    run: (c, a) => {
      const t = a.track != null ? clamp(a.track | 0, 0, Math.max(0, M.song.tracks.length - 1)) : (U.track | 0);
      const target = binding({ track: t, param: String(a.param || 'cutoff'),
        label: a.label ? String(a.label) : '' });
      // (one drum of the kit, by its pad)
      if (a.pad != null && a.pad >= 0 && M.song.tracks[t].mode === 3) target.pad = a.pad | 0;
      if (a.module) target.module = a.module; // (the master or a bus: the song's own, not the track's)
      if (a.module === 'bus') target.k = clamp(a.g | 0, 0, 15);
      if (a.lo != null) target.lo = a.lo; if (a.hi != null) target.hi = a.hi;
      const hit = findLane(target); // (one lane a target: two would fight over it)
      if (hit) { state.selId = hit.lane.id; state.showArrange = true; return Host.say(laneName(target) + ' has a lane already'); }
      const list = lanes().slice(), id = newId();
      list.push({ id, name: String(a.name || laneName(target)).slice(0, 24), target, mode: 'override', on: 1, points: cleanPoints(a.points || presetPoints('RISE')) }); // (none: the line is still to be drawn, and moves nothing until then)
      state.selId = id;
      state.showArrange = true;
      // (a knob of a rack that a lane is to move takes one of the twelve places that can be moved)
      const own = target.param.startsWith('host:') ? /** @type {any} */ (window).S88Hosts.assignOps(c.s, t, target.param.slice(5)).ops : [];
      return own.concat([O.set(['automation'], list)]);
    } },
  { id: 'auto.remove', args: { id: 'str' }, label: 'REMOVE LANE', icon: 'trash', tip: 'Remove this arrangement automation lane',
    when: (c, a) => lanes().some(l => l.id === a.id), whyNot: () => 'No such automation lane', gen: () => null,
    run: (c, a) => editLane(String(a.id), () => null) },
  { id: 'auto.toggle', args: { id: 'str' }, label: 'ON/OFF', icon: 'check', tip: 'Enable or bypass this arrangement automation lane',
    when: (c, a) => lanes().some(l => l.id === a.id), whyNot: () => 'No such automation lane', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => Object.assign(l, { on: l.on ? 0 : 1 })) },
  { id: 'auto.mode', args: { id: 'str', mode: 'str?' }, label: 'MODE', icon: 'pMod', tip: 'Switch automation mode between OVERRIDE and OFFSET',
    when: (c, a) => lanes().some(l => l.id === a.id), whyNot: () => 'No such automation lane', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => Object.assign(l, { mode: a.mode === 'offset' || a.mode === 'override' ? a.mode : (l.mode === 'override' ? 'offset' : 'override') })) },
  { id: 'auto.rec', args: { on: 'bool?' }, label: 'REC AUTO', icon: 'rec',
    on: () => !!state.rec,
    tip: 'Record knob and XY pad moves onto automation lanes as you play',
    gen: () => ({}),
    run: (c, a) => {
      state.rec = a.on ?? !state.rec;
      Host.say(state.rec ? 'AUTOMATION RECORD ARMED: PLAY AND SWEEP ANY KNOB OR XY PAD' : 'AUTOMATION RECORD OFF');
    } },
  // (named by its lane, or by what it moves: then a lane is made where there is none. With no bar it is what a hand does as the song plays)
  { id: 'auto.point', args: { id: 'str?', target: 'obj?', bar: 'num?', val: 'num', curve: 'str?', index: 'int?' }, writes: ['automation'], label: 'SET POINT', icon: 'pencil', tip: 'Add or move a breakpoint of an automation curve: lane id, or target, what it moves, as { track, param }. With no bar it goes where the song plays',
    when: (c, a) => !pointNo(a), whyNot: (c, a) => pointNo(a), gen: () => null, needs: () => null,
    examples: [{ say: 'The level of track 1 half way down at bar 4', args: { target: { track: 0, param: 'level' }, bar: 4, val: 0.5 } }],
    run: (c, a) => { if (a.bar == null) return touched(a.target || lanes().find(l => l.id === a.id)?.target, a.val); const { list, at } = a.id != null ? { list: lanes(), at: 0 } : laneIn(a.target); return editLane(a.id != null ? String(a.id) : /** @type {AutoLane} */ (list[at]).id, l => {
      const pts = (l.points || []).slice();
      const pt = { bar: clamp(Number(a.bar) || 0, 0, 9999), val: clamp(Number(a.val) || 0, 0, 1), curve: a.curve ? String(a.curve) : 'linear' };
      if (a.index != null && pts[a.index | 0]) {
        pt.curve = a.curve ? String(a.curve) : (pts[a.index | 0].curve || 'linear');
        pts[a.index | 0] = pt;
      } else {
        pts.push(pt);
      }
      return Object.assign(l, { points: cleanPoints(pts) });
    }, list); } },
  { id: 'auto.points', args: { id: 'str', points: 'list' }, label: 'DRAW THE CURVE', icon: 'pencil', tip: 'Every point of this automation curve at once, each a bar and a value from 0 to 1',
    when: (c, a) => lanes(c.s).some(l => l.id === a.id) && a.points.length > 0 && a.points.length <= 256, whyNot: (c, a) => lanes(c.s).some(l => l.id === a.id) ? 'A curve has 1 to 256 points' : 'No such automation lane', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => Object.assign(l, { points: cleanPoints(a.points) }), lanes(c.s)) },
  { id: 'auto.pointRemove', args: { id: 'str', index: 'int' }, label: 'DELETE POINT', icon: 'trash', tip: 'Delete a breakpoint from this automation curve',
    when: (c, a) => { const l = lanes().find(q => q.id === a.id); return !!l && l.points.length > 1; }, whyNot: () => 'Cannot delete last point', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => {
      const pts = l.points.slice();
      pts.splice(clamp(a.index | 0, 0, pts.length - 1), 1);
      return Object.assign(l, { points: cleanPoints(pts) });
    }) },
  { id: 'auto.curve', args: { id: 'str', index: 'int', curve: 'str?' }, label: 'CURVE SHAPE', icon: 'pMod', tip: 'Cycle curve interpolation shape (LINEAR, EXP, LOG, SMOOTH, STEP)',
    when: (c, a) => { const l = lanes().find(q => q.id === a.id); return !!l && !!l.points[a.index | 0]; }, whyNot: () => 'No point at index', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => {
      const pts = l.points.slice(), i = clamp(a.index | 0, 0, pts.length - 1);
      const nextCurve = a.curve && CURVES.includes(String(a.curve)) ? String(a.curve) : CURVES[(CURVES.indexOf(String(pts[i].curve || 'linear')) + 1) % CURVES.length];
      pts[i] = Object.assign({}, pts[i], { curve: nextCurve });
      return Object.assign(l, { points: pts });
    }) },
  { id: 'auto.preset', args: { id: 'str', kind: 'str', k: 'int?' }, label: 'CURVE PRESET', icon: 'pMod', tip: 'Draw a shape such as RISE, FALL or SWELL, over one part or the whole song',
    when: (c, a) => lanes().some(l => l.id === a.id) && (a.k == null || !!spanOf(a.k)), whyNot: (c, a) => lanes().some(l => l.id === a.id) ? 'No such part' : 'No such automation lane', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => {
      const at = a.k == null ? null : spanOf(a.k), shape = presetPoints(String(a.kind || 'RISE'), at?.bars);
      return Object.assign(l, { points: at ? drawIn(l.points, at.start, at.start + at.bars, shape.map(p => ({ ...p, bar: p.bar + at.start }))) : shape });
    }) },
  { id: 'auto.repeat', args: { id: 'str', k: 'int' }, label: 'THE SAME IN EACH', icon: 'pMod', tip: 'What this lane does in one part, in every other part of that name too',
    when: (c, a) => !!lanes().find(l => l.id === a.id)?.points.length && namesakes(a.k).length > 0,
    whyNot: (c, a) => { const l = lanes().find(q => q.id === a.id); return !l ? 'No such automation lane' : !l.points.length ? 'Nothing is drawn yet' : 'No other part has this name'; },
    gen: () => { const l = lanes().find(q => q.points.length), at = l && sectionSpans().find(q => namesakes(q.k).length); return l && at ? { id: l.id, k: at.k } : null; },
    run: (c, a) => editLane(String(a.id), l => {
      const from = /** @type {any} */ (spanOf(a.k)), whole = cut(l, from.start, from.start + from.bars);
      const points = namesakes(a.k).reduce((pts, to) => {
        const some = to.bars < from.bars ? cut(/** @type {AutoLane} */ ({ points: whole }), 0, to.bars) : whole; // (a shorter one has its beginning)
        return drawIn(pts, to.start, to.start + to.bars, some.map(p => ({ ...p, bar: p.bar + to.start })));
      }, l.points);
      return Object.assign(l, { points });
    }) },
  { id: 'auto.clear', args: { id: 'str' }, label: 'FLATTEN', icon: 'del', tip: 'Flatten this automation lane back to a neutral horizontal line',
    when: (c, a) => lanes().some(l => l.id === a.id), whyNot: () => 'No such automation lane', gen: () => null,
    run: (c, a) => editLane(String(a.id), l => Object.assign(l, { points: [{ bar: 0, val: 0.5, curve: 'linear' }, { bar: totalBars(), val: 0.5, curve: 'linear' }] })) },
]);
})();
