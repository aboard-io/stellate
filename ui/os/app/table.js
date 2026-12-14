// STELLATE 88 core: TABLE, the wavetables and cubes (docs/STELLATE88.md 20) (spec 48): the page's logic and commands, no drawing. Moved from os/hires/pages/v-table.js, which draws them.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const Doc = window.S88Doc;
const A = window.S88App;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const clamp = Host.clamp;
/** @type {TableTool[]} */
const TOOLS = [{ icon: 'smooth16', tip: 'Smooth brush' }, { icon: 'step16', tip: 'Steps: sixteen flat steps' }, { icon: 'pencil16', tip: 'Pencil' }];
/** @type {Record<string, (i: number) => number>} */
const SHAPES = { SINE: i => Math.sin(i / 256 * 2 * Math.PI), SAW: i => 1 - i / 128, SQUARE: i => i < 128 ? 1 : -1, TRIANGLE: i => i < 64 ? i / 64 : i < 192 ? 2 - i / 64 : i / 64 - 4, NOISE: () => Math.random() * 2 - 1 };
/** @type {TableView[]} */
const VIEWS = [{ label: 'DRAW', icon: 'pencil16', tip: 'Draw a frame, or build it from harmonics' }, { label: '3D', icon: 'waterfall16', tip: 'All frames as a waterfall' }, { label: 'CUBE', icon: 'cube16', tip: 'The set as a cube, every way to see it at once, and the paths through it' },
  { label: 'GRID', icon: 'grid16', tip: 'The frames flat, a layer at a time: click to move, aim to add a point' },
  { label: 'GALLERY', icon: 'star', tip: 'Ready cubes to try: the machine\'s sets, the LFO shapes, the harmony lattice and cubes made by scripts. Click one to hear it' }];
const LOOPS = ['ONCE', 'LOOP', 'BACK AND FORTH'];
const SYNC_BEATS = [0, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125, 2 / 3, 1 / 3, 1 / 6, 0.75];
const T = U.table;
/** @returns {TableSetView[]} */
function sets() { return D.tableSets(M.song); }
/** @returns {Operator} */
function curOp() { const pt = A.patch(); return pt.ops[U.op]; }
const opPath = () => { const t = U.track, tr = M.song.tracks[t]; return /** @type {Path} */ ((tr.mode === 3 ? ['tracks', t, 'kit', Math.min(U.pad, (tr.kit || []).length - 1)] : ['tracks', t, 'patch']).concat('ops', U.op)); };
// the song's own sets (the schema fills them in)
const TB = (/** @type {Song} */ s) => /** @type {{ name: string, frames: string[], dims?: number[] }[]} */ (s.tables);
const userIdx = (/** @type {TableSetView} */ set) => set && set.user ? TB(M.song).indexOf(set.user) : -1;
 // (a set not the song's: none)
/** @type {(ops: Op[], label?: string, merge?: string) => boolean} */
const run = (ops, label, merge) => ops.length ? Doc.dispatch(ops, { label: label || 'TABLE', merge }) : false;
/** @param {Operator | null | undefined} op @returns {boolean} */
function isTableOp(op) { return !!op && op.type === 'TABLE'; }
// a set's shape: [nx, ny, nz], frames = nx·ny·nz; a set without dims is a row of frames
/** @param {TableSetView} set @returns {TableDims} */
function dimsOf(set) {
  const n = set.frames.length, src = /** @type {{ dims?: unknown }} */ (/** @type {TableSetView & { cube?: boolean }} */ (set).cube ? set : set.rom ? (D.romTables().find(s => s.name === set.name) || {}) : set.user || {}); // (a song's cube: its own dims, section 46)
  const d = src.dims;
  if (Array.isArray(d) && d.length === 3 && d[0] * d[1] * d[2] === n) return d.map(v => Math.max(1, v | 0));
  return [Math.max(1, n), 1, 1];
}
A.tableDims = dimsOf;
A.tableOpPath = opPath; // (DESIGN's VOICE: the operator a printed voice plays on)
const isCube = (/** @type {TableDims} */ d) => d[1] > 1 || d[2] > 1;
// ======================================================================= the axes, named (spec 38)
// What grows along each axis, a word: a factory cube says (tables.json's axes); any other set is named from its frames'
// spectra: the brightness (the centroid of harmonics 1 to 32), the odd harmonics' share (hollow), the top's share above
// the eighth (grit), how many harmonics there are; the largest change along the axis names it (BRIGHTER or DARKER,
// HOLLOW or FULLER, GRIT or SMOOTHER, HARMONICS or PURER); a change of shape with the same spectrum is PHASE.
/** @type {Map<string, (string | null)[]>} */
const AXCACHE = new Map();
/** @param {Float32Array} f @returns {TableSpectrum} */
function spectrum(f) {
  /** @type {number[]} */
  const H = [];
  for (let k = 1; k <= 32; ++k) { let re = 0, im = 0; for (let i = 0; i < 256; i += 2) { const a = 2 * Math.PI * k * i / 256; re += f[i] * Math.cos(a); im += f[i] * Math.sin(a); } H.push(re * re + im * im); }
  const tot = H.reduce((a, b) => a + b, 0) + 1e-12, top = Math.max(...H);
  return { cen: H.reduce((a, e, i) => a + (i + 1) * e, 0) / tot, odd: H.reduce((a, e, i) => a + (i % 2 === 0 ? e : 0), 0) / tot,
    high: H.slice(8).reduce((a, b) => a + b, 0) / tot, count: H.filter(e => e > top * 0.01).length };
}
/** @param {TableSetView} set @param {TableDims} d */
function deriveAxes(set, d) {
  const F = set.frames.map(spectrum);
  /** @type {(string | null)[]} */
  const names = [null, null, null];
  /** @type {Set<string>} */
  const used = new Set();
  for (let a = 0; a < 3; ++a) {
    if (d[a] < 2) continue;
    const mean = (/** @type {number} */ idx) => { const fs = F.filter((_, f) => fCoord(d, f)[a] === idx), n = fs.length || 1; return /** @type {(keyof TableSpectrum)[]} */ (['cen', 'odd', 'high', 'count']).reduce((o, k) => { o[k] = fs.reduce((s2, q) => s2 + q[k], 0) / n; return o; }, /** @type {TableSpectrum} */ ({})); };
    const p = mean(0), q = mean(d[a] - 1);
    const cands = /** @type {[string, string, number][]} */ ([['BRIGHTER', 'DARKER', (q.cen - p.cen) / Math.max(1, (p.cen + q.cen) / 2)], ['HOLLOW', 'FULLER', (q.odd - p.odd) * 1.5],
      ['GRIT', 'SMOOTHER', (q.high - p.high) * 2], ['HARMONICS', 'PURER', (q.count - p.count) / 10]]).map(([up, dn, sc]) => /** @type {[string, number]} */ ([sc >= 0 ? up : dn, Math.abs(sc)])).sort((x, y) => y[1] - x[1]);
    const pick = cands.find(([nm, sc]) => sc > 0.12 && !used.has(nm));
    let nm = pick ? pick[0] : null;
    if (!nm) { const f0 = set.frames[fIndex(d, 0, 0, 0)], f1 = set.frames[fIndex(d, a === 0 ? d[0] - 1 : 0, a === 1 ? d[1] - 1 : 0, a === 2 ? d[2] - 1 : 0)]; let df = 0; for (let i = 0; i < 256; ++i) df += Math.abs(f0[i] - f1[i]); nm = df / 256 > 0.15 && !used.has('PHASE') ? 'PHASE' : 'MORPH'; }
    if (used.has(nm)) nm += ' ' + 'XYZ'[a];
    used.add(nm); names[a] = nm;
  }
  return names;
}
/** @param {TableSetView} set @returns {(string | null)[]} */
function axesOf(set) {
  const d = dimsOf(set), rom = /** @type {{ axes?: unknown[] } | null | undefined} */ (set.rom ? D.romTables().find(s => s.name === set.name) : null);
  let sum = 0; set.frames.forEach((f, i) => { sum += (f[0] + f[64] * 3 + f[128] * 5 + f[200] * 7) * (i + 1); });
  const key = set.name + ':' + d.join('x') + ':' + sum.toFixed(4);
  if (AXCACHE.has(key)) return /** @type {(string | null)[]} */ (AXCACHE.get(key));
  const out = rom && Array.isArray(rom.axes) && rom.axes.length === 3 ? rom.axes.map((nm, a) => d[a] > 1 ? String(nm).toUpperCase() : null) : deriveAxes(set, d);
  if (AXCACHE.size > 200) AXCACHE.clear();
  AXCACHE.set(key, out); return out;
}
// an axis's name on the screen: its word, or X Y Z where it has none (a flat axis)
const axisName = (/** @type {TableSetView} */ set, /** @type {number} */ a) => axesOf(set)[a] || 'XYZ'[a];
A.tableAxes = axesOf;
const fIndex = (/** @type {TableDims} */ d, /** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ k) => i + d[0] * (j + d[1] * k);
const fCoord = (/** @type {TableDims} */ d, /** @type {number} */ f) => [f % d[0], Math.floor(f / d[0]) % d[1], Math.floor(f / (d[0] * d[1]))];
// a new user set's name: USER n, the first n no set has (after a delete the count alone repeats one)
const userName = (/** @type {Song} */ s) => { const have = new Set((s.tables || []).map((/** @type {{ name: string } | null} */ t) => t && t.name)); let n = (s.tables || []).length + 1; while (have.has('USER ' + n)) ++n; return 'USER ' + n; };
// a user set to draw in: drawing on a ROM set copies it first
/** @param {TableSetView} set @param {string} [merge] @returns {TableSetView} */
function editable(set, merge) {
  if (!set.rom && set.user) return set; // (a set the song does not hold, a card's: copied too)
  { const d = dimsOf(set); if (set.frames.length > 64 || (isCube(d) && d.some(n => n > 4))) { Host.say(set.name + ' is too big to copy into the song: it stays as it is'); return set; } } // (the schema's most: 64 frames, a 4x4x4 cube)
  const s = M.song, name = userName(s);
  if (TB(s).length >= 64) { const u = /** @type {TableSetView} */ (sets().filter(x => !x.rom).pop()); T.set = sets().indexOf(u); Host.say('No room for another set. Drawing in ' + u.name); return u; } // (64 sets: the schema's most)
  /** @type {{ name: string, frames: string[], dims?: number[] }} */
  const u = { name, frames: set.frames.map(f => D.frameToB64(f)) }; const d = dimsOf(set); if (isCube(d)) u.dims = d.slice();
  const ops = [O.insert(['tables'], TB(s).length, u)], op = curOp();
  if (isTableOp(op) && op.table === set.name) ops.push(O.set(opPath().concat('table'), name));
  run(ops, 'DRAW', merge); T.set = sets().findIndex(x => x.name === name);
  Host.say(set.name + ' is read-only. Drawing in a copy, ' + name);
  return sets()[T.set];
}
// a frame, written: an op on the song's set (a drag's writes are one undo step)
/** @param {TableSetView} set @param {number} k @param {ArrayLike<number>} f @param {string} [merge] */
function writeFrame(set, k, f, merge) { const i = userIdx(set); if (i < 0) return; run([O.set(['tables', i, 'frames', k], D.frameToB64(f))], 'DRAW', merge); }
const frameOps = (/** @type {TableSetView} */ set, /** @type {(a: string[]) => string[] | void} */ fn) => { const i = userIdx(set); if (i < 0) return []; const a = /** @type {NonNullable<TableSetView['user']>} */ (set.user).frames.slice(); const r = fn(a); return [O.set(['tables', i, 'frames'], r || a)]; };
const morphPath = () => opPath().concat('morph');
/** @type {(m: MorphEdit, merge?: string) => boolean} */
const setMorph = (m, merge) => run([O.set(morphPath(), m)], 'AUTOMORPH', merge);
// ======================================================================= interpolation: what the operator hears
// trilinear between the eight frames around a point (lattice units); returns the wave and the corners with their weights
/** @param {TableDims} d @param {number} X @param {number} Y @param {number} Z */
function corners(d, X, Y, Z) {
  /** @type {Map<number, number>} */
  const out = new Map(), ax = [[X, d[0]], [Y, d[1]], [Z, d[2]]].map(([v, n]) => { v = clamp(v, 0, n - 1); const i0 = Math.min(n - 1, Math.floor(v)), i1 = Math.min(n - 1, i0 + 1); return [i0, i1, v - i0]; });
  for (let c = 0; c < 8; ++c) {
    const p = [0, 1, 2].map(a => (c >> a) & 1), w = p.reduce((m, b, a) => m * (b ? ax[a][2] : 1 - ax[a][2]), 1);
    if (w <= 0) continue;
    const f = fIndex(d, ax[0][p[0]], ax[1][p[1]], ax[2][p[2]]); out.set(f, (out.get(f) || 0) + w);
  }
  return out;
}
/** @param {TableSetView} set @param {TableDims} d @param {number} X @param {number} Y @param {number} Z */
function waveAt(set, d, X, Y, Z) {
  const out = new Float32Array(256);
  for (const [f, w] of corners(d, X, Y, Z)) { const fr = set.frames[f]; if (fr) for (let i = 0; i < 256; ++i) out[i] += fr[i] * w; }
  return out;
}
// the operator's base position, in lattice units
const basePos = (/** @type {Operator} */ op, /** @type {TableDims} */ d) => [(op.pos || 0) / 127 * (d[0] - 1), (op.posY || 0) / 127 * (d[1] - 1), (op.posZ || 0) / 127 * (d[2] - 1)];
/** @type {TableParts['stagePoint']} */
const stagePoint = (st, d) => st.x != null ? [st.x / 127 * (d[0] - 1), (st.y || 0) / 127 * (d[1] - 1), (st.z || 0) / 127 * (d[2] - 1)] : fCoord(d, clamp(/** @type {number} */ (st.to) | 0, 0, d[0] * d[1] * d[2] - 1));
// where the morph starts, in lattice units: a frame (from: its index) or a point on a cube (from: {x, y, z} 0..127)
const fromPoint = (/** @type {MorphEdit} */ m, /** @type {TableDims} */ d) => m.from && typeof m.from === 'object' ? stagePoint(m.from, d) : fCoord(d, clamp(/** @type {number} */ (m.from) | 0, 0, d[0] * d[1] * d[2] - 1));
const fromXYZ = (/** @type {MorphEdit} */ m, /** @type {TableDims} */ d) => { const p = fromPoint(m, d); return p.map((v, a) => d[a] > 1 ? Math.round(v / (d[a] - 1) * 127) : 0); };
const legMs = (/** @type {MorphStage} */ st) => st.sync ? SYNC_BEATS[st.sync] * 60000 / (M.song.bpm || 120) : st.time || 1;
// the morph's path: points in lattice units, and the time of each leg
/** @param {Operator} op @param {TableDims} d @returns {MorphPath | null} */
function pathOf(op, d) {
  const m = op.morph; if (!m || !m.stages || !m.stages.length) return null;
  const pts = [fromPoint(m, d)];
  for (const st of m.stages) pts.push(stagePoint(st, d));
  return { pts, ms: m.stages.map(legMs) };
}
// ======================================================================= the automorph, as a gesture
/** @returns {MorphEdit} */
function newMorph() { return { on: 1, from: 0, stages: [], loop: 0 }; }
// MORPH's second mode (14.8): the AUTOMORPH path. Aiming makes it the operator's MORPH (an envelope's settings kept for later)
/** @type {TableParts['isAuto']} */
const isAuto = m => !!(m && m.on && m.mode !== 'ENV');
const asAuto = (/** @type {MorphEdit | null} */ old, /** @type {MorphEdit} */ m) => { if (old) for (const k of ['env', 'depth', 'axis']) if (old[k] != null) m[k] = old[k]; m.on = 1; m.mode = 'AUTO'; return m; };
// aim at a frame: the first click starts from where the operator is; a click on the last point takes it back
/** @param {number} f */
function aimAt(f) {
  const op = curOp(), set = curSet(), d = dimsOf(set); // (an operator of another kind, or on another set: putMorph makes it play this one)
  /** @type {MorphEdit | null} */
  let m = isTableOp(op) && op.morph ? O.clone(op.morph) : null;
  if (!isAuto(m) || T.fresh) { // (a frame past 64, as in a resampled cube's 256: a point instead)
    const b = basePos(op, d), fi = fIndex(d, Math.round(b[0]), Math.round(b[1]), Math.round(b[2]));
    const from = fi <= 63 ? fi : { x: d[0] > 1 ? Math.round(b[0] / (d[0] - 1) * 127) : 0, y: d[1] > 1 ? Math.round(b[1] / (d[1] - 1) * 127) : 0, z: d[2] > 1 ? Math.round(b[2] / (d[2] - 1) * 127) : 0 };
    m = asAuto(m, Object.assign(newMorph(), { loop: m ? m.loop || 0 : 0, from })); T.fresh = false; }
  if (!m) return; // (never: the block above made it)
  const last = m.stages[m.stages.length - 1];
  const same = (/** @type {MorphStage | undefined} */ st) => st && (st.x != null ? fIndex(d, .../** @type {[number, number, number]} */ (stagePoint(st, d).map(Math.round))) === f : st.to === f);
  if (same(last)) { m.stages.pop(); putMorph(m); Host.say('Took back the last leg'); return; }
  if (m.stages.length >= 8) { Host.say('The path is full: eight legs at most'); return; }
  const t = last ? last.time || 400 : 400;
  if (isCube(d)) { const [i, j, k] = fCoord(d, f); m.stages.push({ x: Math.round(i / Math.max(1, d[0] - 1) * 127), y: Math.round(j / Math.max(1, d[1] - 1) * 127), z: Math.round(k / Math.max(1, d[2] - 1) * 127), time: t, sync: 0 }); }
  else m.stages.push({ to: f, time: t, sync: 0 });
  m.on = 1; m.mode = 'AUTO'; putMorph(m);
  Host.say('Morph to frame ' + (f + 1) + ' in ' + C.fmt.ms(t));
}
// ======================================================================= the commands
const curSet = () => sets()[clamp(T.set, 0, sets().length - 1)];
const playsSet = () => { const op = curOp(); return isTableOp(op) && op.table === curSet().name; };
// HIG 11: a command that needs a TABLE operator on this set makes it one, in its own undo step (what PLAY ON THE
// OPERATOR does), and does not send the person to SOUND for it. The operator as it would be, with what the command sets:
const asTable = (/** @type {Partial<Operator>} */ over = {}) => { const n = Object.assign(O.clone(curOp()), { type: 'TABLE', table: curSet().name }); if (!n.morph) n.morph = D.newMorph(); return /** @type {Operator} */ (Object.assign(n, over)); };
const putMorph = (/** @type {MorphEdit} */ m) => playsSet() ? setMorph(m) : run([O.set(opPath(), asTable({ morph: /** @type {any} */ (m) }))], 'AUTOMORPH');
// a cube of z a side from a set's first frames: its name, and the op that puts it in the song
const cubeFrom = (/** @type {Song} */ s, /** @type {TableSetView} */ set, /** @type {number} */ z) => { const name = 'CUBE ' + (TB(s).filter(t => /^CUBE/.test(t.name)).length + 1), n = set.frames.length;
  return { name, op: O.insert(['tables'], TB(s).length, { name, dims: [z, z, z], frames: Array.from({ length: z * z * z }, (_, i) => D.frameToB64(set.frames[i % n])) }) }; };
/** @type {() => MorphEdit | null} */
const morphOf = () => { const op = curOp(); return isTableOp(op) && op.morph ? op.morph : null; };
// the morph, where the command's when says there is one
const morphNow = () => /** @type {MorphEdit} */ (morphOf());
const legArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const m = morphOf(); return m && m.stages.length ? { k: rnd(r, m.stages.length) } : null; };
const fArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ f: rnd(r, curSet().frames.length) });
const userSet = () => !curSet().rom && !isCube(dimsOf(curSet()));
// table.put's set: its sides (a row of frames without them), and what is wrong with it, or ''
const putDims = (/** @type {CommandArgs} */ a) => { const n = Array.isArray(a.frames) ? a.frames.length : 0; return Array.isArray(a.dims) && a.dims.length === 3 ? a.dims.map((/** @type {any} */ v) => Math.max(1, v | 0)) : [n, 1, 1]; };
const putIssue = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => {
  const name = typeof a.name === 'string' ? a.name : '', fr = Array.isArray(a.frames) ? a.frames : [], d = putDims(a);
  if (!name || name.length > 10) return 'A set\'s name is 1 to 10 letters';
  if (D.tableSets(s).some(t => t.rom && t.name === name) || name === 'CHIP RAM' || !!(M.GEN && M.GEN[name])) return name + ' is a factory set\'s name: pick another';
  if (fr.length < 1 || fr.length > 64) return 'A set holds 1 to 64 frames';
  if (d[0] * d[1] * d[2] !== fr.length) return 'The sides ' + d.join(' x ') + ' make ' + d[0] * d[1] * d[2] + ' frames, not ' + fr.length;
  if (isCube(d) && d.some(v => v > 4)) return 'A cube is 4 frames a side at most';
  const bad = fr.findIndex(f => typeof f !== 'string' && !(Array.isArray(f) && f.length === 256 && f.every(v => typeof v === 'number' && Number.isFinite(v))));
  if (bad >= 0) return 'Frame ' + bad + ' is not 256 numbers';
  if (!TB(s).some(t => t && t.name === name) && TB(s).length >= 64) return 'The song has sixty-four sets: no room for another';
  return '';
};
const fitsUser = (/** @type {TableSetView | undefined} */ set) => !!set && set.frames.length <= 64 && dimsOf(set).every(v => v <= 4);
C.defs('table', [
  { id: 'table.set', args: { value: 'int' }, label: 'A WAVETABLE SET', noIcon: 'a choice', tip: 'Wavetable set', gen: (c, r) => ({ value: rnd(r, sets().length) }), run: (c, a) => { T.set = clamp(a.value | 0, 0, sets().length - 1); T.frame = 0; T.page = 0; } },
  { id: 'table.new', args: {}, label: 'A NEW SET', icon: 'plus', when: c => TB(c.s).length < 64, tip: 'New set with one sine frame', gen: () => ({}),
    run: c => { const ops = [O.insert(['tables'], TB(c.s).length, { name: userName(c.s), frames: [D.frameToB64(Float32Array.from({ length: 256 }, (_, i) => SHAPES.SINE(i)))] })]; setTimeout0(() => { T.set = sets().length - 1; T.frame = 0; }); return ops; } },
  { id: 'table.copy', args: {}, label: 'COPY THE SET', icon: 'dup', when: c => TB(c.s).length < 64 && fitsUser(curSet()), needs: () => fitsUser(curSet()) ? null : ['table.set', { value: Math.max(0, sets().findIndex(fitsUser)) }],
    tip: () => fitsUser(curSet()) ? 'Copy this set to a new user set' : 'Too big to copy: a song\'s own set holds 64 frames, 4 a side', gen: () => ({}),
    run: c => { const set = curSet(), d = dimsOf(set);
      /** @type {{ name: string, frames: string[], dims?: number[] }} */
      const u = { name: userName(c.s), frames: set.frames.map(f => D.frameToB64(f)) }; if (isCube(d)) u.dims = d.slice(); setTimeout0(() => { T.set = sets().length - 1; }); return [O.insert(['tables'], TB(c.s).length, u)]; } },
  { id: 'table.rename', args: { value: 'str' }, label: 'RENAME THE SET', icon: 'rename', when: () => !curSet().rom, tip: 'Set name', gen: (c, r) => ({ value: 'SET ' + rnd(r, 99) }),
    run: (c, a) => { const set = curSet(), i = userIdx(set), old = /** @type {NonNullable<TableSetView['user']>} */ (set.user).name, v = String(a.value).slice(0, 10); if (!v || v === old || TB(c.s).some(t => t.name === v)) return []; const ops = [O.set(['tables', i, 'name'], v)];
      c.s.tracks.forEach((t, ti) => /** @type {[(string | number)[], Patch | undefined][]} */ ([[['patch'], t.patch]]).concat((t.kit || []).map((p, k) => [['kit', k], p])).forEach(([w, p]) => { if (p) p.ops.forEach((o, k) => { if (o.table === old) ops.push(O.set(['tracks', ti].concat(w, 'ops', k, 'table'), v)); }); })); return ops; } },
  { id: 'table.delete', args: {}, label: 'DELETE THE SET', icon: 'trash', when: () => !curSet().rom, tip: 'Delete this set', gen: () => ({}), run: () => { const i = userIdx(curSet()); T.set = 0; return [O.remove(['tables'], i)]; } },
  { id: 'table.use', args: {}, label: 'PLAY ON THE OPERATOR', icon: 'link', on: () => playsSet(), tip: () => 'Use this set on operator ' + 'ABCD'[U.op] + ' of ' + A.patch().name, gen: () => ({}),
    run: () => { Host.say('Operator ' + 'ABCD'[U.op] + ' plays ' + curSet().name); return [O.set(opPath(), asTable())]; } },
  { id: 'table.view', args: { v: 'int' }, label: 'A VIEW', noIcon: 'its label', short: (c, a) => VIEWS[a.v].label, icon: (c, a) => VIEWS[a.v].icon, on: (c, a) => T.view === a.v, tip: (c, a) => VIEWS[a.v].tip, gen: (c, r) => ({ v: rnd(r, VIEWS.length) }), run: (c, a) => { T.view = a.v; } },
  { id: 'table.tool', args: { v: 'int' }, label: 'A BRUSH', icon: (c, a) => TOOLS[a.v].icon, on: (c, a) => T.tool === a.v, tip: (c, a) => TOOLS[a.v].tip, gen: (c, r) => ({ v: rnd(r, 3) }), run: (c, a) => { T.tool = a.v; } },
  { id: 'menu.tableShape', args: {}, label: 'NEW WAVE', icon: 'plus', tip: 'Replace the frame with a plain wave', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'table.shape', args: { name: 'str' }, label: (c, a) => a.name || 'A WAVE', icon: 'pencil', when: (c, a) => !!SHAPES[a.name], tip: (c, a) => 'Replace the frame with a ' + String(a.name).toLowerCase(), gen: (c, r) => ({ name: Object.keys(SHAPES)[rnd(r, 4)] }),
    run: (c, a) => { const set = editable(curSet()); writeFrame(set, T.frame, Float32Array.from({ length: 256 }, (_, i) => SHAPES[a.name](i))); } },
  { id: 'table.frameOp', args: { kind: 'str' }, label: (c, a) => a.kind || 'A FRAME OP', noIcon: 'its label', when: (c, a) => ['NORM', 'INV', 'REV'].includes(a.kind), tip: (c, a) => /** @type {Record<string, string>} */ ({ NORM: 'Normalize', INV: 'Invert', REV: 'Reverse' })[a.kind] || '', gen: (c, r) => ({ kind: ['NORM', 'INV', 'REV'][rnd(r, 3)] }),
    run: (c, a) => { const set = editable(curSet()), f = Float32Array.from(set.frames[T.frame]); let out = f;
      if (a.kind === 'NORM') { let m = 0, av = 0; f.forEach(v => { av += v; }); av /= 256; f.forEach((v, i) => { f[i] = v - av; m = Math.max(m, Math.abs(f[i])); }); out = m ? f.map(v => v / m) : f; } else if (a.kind === 'INV') out = f.map(v => -v); else out = f.reverse();
      writeFrame(set, T.frame, out); } },
  { id: 'table.frame', args: { f: 'int' }, label: 'A FRAME', icon: 'oTABLE', when: (c, a) => a.f >= 0 && a.f < curSet().frames.length, tip: 'Select a frame', gen: fArgs, run: (c, a) => { T.frame = a.f; } },
  { id: 'table.page', args: { d: 'int', per: 'int' }, label: 'MORE FRAMES', icon: (c, a) => a.d < 0 ? 'left' : 'right', when: (c, a) => { const per = a.per || 16, pages = Math.ceil(curSet().frames.length / per); return T.page + a.d >= 0 && T.page + a.d < pages; }, tip: (c, a) => a.d < 0 ? 'Earlier frames' : 'Later frames',
    // (the walk: a set of more than 16 frames first, then a way it can go; it missed MORE FRAMES on a walk of 8-frame sets)
    needs: () => curSet().frames.length > 16 ? null : ['table.set', { value: Math.max(0, sets().findIndex(s => s.frames.length > 16)) }],
    gen: (c, r) => { const pages = Math.ceil(curSet().frames.length / 16), ds = [-1, 1].filter(d => T.page + d >= 0 && T.page + d < pages); return { d: ds.length ? ds[rnd(r, ds.length)] : 1, per: 16 }; }, run: (c, a) => { T.page += a.d; T.frame = T.page * (a.per || 16); } },
  { id: 'table.addFrame', args: {}, label: 'ADD A FRAME', icon: 'plus', when: () => userSet() && curSet().frames.length < 8,
    needs: () => { if (userSet() && curSet().frames.length < 8) return null; const i = sets().findIndex(s => !s.rom && !isCube(dimsOf(s)) && s.frames.length < 8); return i >= 0 ? ['table.set', { value: i }] : ['table.new', {}]; }, tip: 'Add a copy of the last frame', gen: () => ({}), run: () => { const set = curSet(); T.frame = set.frames.length; return frameOps(set, a => { a.push(a[a.length - 1]); }); } },
  { id: 'table.dupFrame', args: {}, label: 'DUPLICATE THE FRAME', icon: 'dup', when: () => !isCube(dimsOf(curSet())) && curSet().frames.length < 8,
    needs: () => { if (!isCube(dimsOf(curSet())) && curSet().frames.length < 8) return null; const i = sets().findIndex(s => !isCube(dimsOf(s)) && s.frames.length < 8); return i >= 0 ? ['table.set', { value: i }] : ['table.new', {}]; }, tip: 'Duplicate this frame', gen: () => ({}), run: () => { const k = T.frame, set = editable(curSet()); T.frame = k + 1; return frameOps(set, a => { a.splice(k + 1, 0, a[k]); }); } },
  { id: 'table.delFrame', args: {}, label: 'DELETE THE FRAME', icon: 'trash', when: () => !isCube(dimsOf(curSet())) && curSet().frames.length > 1, tip: 'Delete this frame', gen: () => ({}), run: () => { const k = T.frame, set = editable(curSet()); T.frame = Math.max(0, k - 1); return frameOps(set, a => { a.splice(k, 1); }); } },
  { id: 'table.moveFrame', args: {}, label: 'MOVE THE FRAME LATER', icon: 'right', when: () => !isCube(dimsOf(curSet())) && T.frame >= 0 && T.frame < curSet().frames.length - 1, tip: 'Move this frame one later', gen: () => ({}), run: () => { const k = T.frame, set = editable(curSet()); T.frame = k + 1; return frameOps(set, a => { [a[k], a[k + 1]] = [a[k + 1], a[k]]; }); } },
  { id: 'table.draw', args: { data: 'str', f: 'int' }, label: 'DRAW A FRAME', icon: 'pencil', when: (c, a) => typeof a.data === 'string' && a.f >= 0 && a.f < curSet().frames.length, tip: 'Draw the frame with the mouse', gen: (c, r) => ({ f: T.frame, data: D.frameToB64(Float32Array.from({ length: 256 }, (_, i) => Math.sin(i / 256 * 2 * Math.PI * (1 + rnd(r, 4))))) }),
    run: (c, a) => { const set = editable(curSet()), i = userIdx(set); return i < 0 ? [] : [O.set(['tables', i, 'frames', a.f], a.data)]; } },
  { id: 'table.harmonics', args: { f: 'int', hs: 'list' }, label: 'HARMONICS', noIcon: 'bars', when: (c, a) => Array.isArray(a.hs) && a.f >= 0 && a.f < curSet().frames.length, tip: 'Build the frame from harmonics 1 to 16', gen: (c, r) => ({ f: T.frame, hs: Array.from({ length: 16 }, () => r()) }),
    run: (c, a) => { const set = editable(curSet()), i = userIdx(set); T.harm = a.hs.slice(); return i < 0 ? [] : [O.set(['tables', i, 'frames', a.f], D.frameToB64(build(a.hs)))]; } },
  { id: 'table.turn', args: { pitch: 'num', yaw: 'num' }, label: 'TURN THE CUBE', icon: 'rotate16', tip: 'Turn the cube', gen: (c, r) => ({ yaw: r() - 0.5, pitch: r() - 0.5 }), run: (c, a) => { T.rot.yaw += a.yaw || 0; T.rot.pitch = clamp(T.rot.pitch + (a.pitch || 0), -1.45, 1.45); } },
  { id: 'table.squareOn', args: {}, label: 'SQUARE ON', icon: 'rotate16', tip: 'Reset the cube\'s angle', gen: () => ({}), run: () => { T.rot = { yaw: -0.65, pitch: 0.42 }; } },
  // a whole set from a script (the SPL library cube: docs/CUBE.md "Cubes in SPL"): its frames, 256 numbers each from -1 to
  // 1, and its sides; the song's set of that name replaced, else a new one. One op, so one undo step
  { id: 'table.put', args: { name: 'str', frames: 'list', dims: 'list?' }, label: 'PUT A SET', noIcon: 'a script', when: (c, a) => !putIssue(c.s, a), whyNot: (c, a) => putIssue(c.s, a),
    tip: 'A whole set at once, from a script: its frames and its sides. The song\'s set of that name is replaced', gen: (c, r) => ({ name: 'PUT ' + rnd(r, 9), frames: [Array.from({ length: 256 }, (_, i) => Math.sin(i / 128 * Math.PI))], dims: [1, 1, 1] }),
    run: (c, a) => { const d = putDims(a), u = /** @type {{ name: string, frames: string[], dims?: number[] }} */ ({ name: String(a.name), frames: /** @type {any[]} */ (a.frames).map(f => typeof f === 'string' ? f : D.frameToB64(f)) });
      if (isCube(d)) u.dims = d; const i = TB(c.s).findIndex(t => t && t.name === u.name);
      return i >= 0 ? [O.set(['tables', i], u)] : [O.insert(['tables'], TB(c.s).length, u)]; } },
  { id: 'table.newCube', args: { size: 'int?' }, label: 'NEW CUBE', icon: 'cube16', when: c => TB(c.s).length < 64, tip: 'New 2 x 2 x 2 cube from the first eight frames', gen: (c, r) => ({ size: 2 + rnd(r, 3) }),
    run: (c, a) => { const set = curSet(), op = curOp(), z = clamp(a.size || 2, 2, 4), made = cubeFrom(c.s, set, z), name = made.name;
      const ops = [made.op];
      if (isTableOp(op)) ops.push(O.set(opPath().concat('table'), name));
      setTimeout0(() => { T.set = sets().findIndex(x => x.name === name); T.frame = 0; T.view = 3; }); Host.say('Made ' + name + ' from ' + set.name); return ops; } },
  { id: 'menu.frame', args: { open: 'fn?' }, label: 'THIS FRAME', icon: 'caret', tip: 'Frame actions', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'table.drawFrame', args: { f: 'int' }, label: 'DRAW IT', icon: 'pencil', when: (c, a) => a.f >= 0 && a.f < curSet().frames.length, tip: 'Select this frame and draw it', gen: fArgs, run: (c, a) => { T.frame = a.f; T.view = 0; } },
  { id: 'table.morphTo', args: { f: 'int' }, label: 'MORPH TO HERE', icon: 'bullseye', when: (c, a) => a.f >= 0 && a.f < curSet().frames.length, tip: 'Morph the operator to this frame', gen: fArgs, run: (c, a) => { T.fresh = !T.aim; aimAt(a.f); } },
  { id: 'table.playFrom', args: { f: 'int' }, label: 'PLAY FROM HERE', icon: 'play', when: (c, a) => a.f >= 0 && a.f < curSet().frames.length, tip: "Set the operator's position to this frame", gen: fArgs,
    run: (c, a) => { const d = dimsOf(curSet()), [i, j, k] = fCoord(d, a.f), at = { pos: Math.round(i / Math.max(1, d[0] - 1) * 127), posY: Math.round(j / Math.max(1, d[1] - 1) * 127), posZ: Math.round(k / Math.max(1, d[2] - 1) * 127) };
      return playsSet() ? Object.entries(at).map(([key, v]) => O.set(opPath().concat(key), v)) : [O.set(opPath(), asTable(at))]; } },
  { id: 'table.aim', args: {}, label: 'AIM', icon: 'bullseye16', on: () => !!T.aim, when: (c, a) => !a.off || T.aim, tip: () => T.aim ? 'Click frames to add them to the path. Click here when done' : 'Set the automorph path by clicking frames', gen: () => ({}),
    run: (c, a) => { const m = morphOf(); T.aim = a.off ? false : !T.aim; T.fresh = T.aim && !(m && m.on && m.stages.length); if (!T.aim) Host.say('Path set'); } },
  { id: 'table.back', args: {}, shadows: ['aud.stop'], label: 'BACK TO SOUND', short: 'SOUND', icon: 'left', keys: ['esc'], tip: () => T.aim ? 'Stop aiming' : 'Back to SOUND', gen: () => ({}),
    run: () => { if (T.aim) { T.aim = false; Host.say('Path set'); return; } Host.go('sound'); } },
  { id: 'table.aimAt', args: { f: 'int' }, label: 'MORPH TO A FRAME', icon: 'bullseye', when: (c, a) => a.f >= 0 && a.f < curSet().frames.length, tip: 'Morph to a frame', gen: fArgs, run: (c, a) => { aimAt(a.f); } },
  { id: 'morph.on', args: {}, label: 'AUTOMORPH ON', icon: 'power', on: () => isAuto(morphOf()), tip: 'Automorph on or off. It restarts on each note. On, it is the operator\'s MORPH', gen: () => ({}),
    run: () => { const m = morphOf(); if (!m) return [O.set(opPath(), asTable({ morph: /** @type {any} */ (Object.assign(D.newMorph(), curOp().morph || {}, { on: 1, mode: 'AUTO' })) }))]; // (no TABLE operator: this one, on this set)
      return isAuto(m) ? [O.set(morphPath().concat('on'), 0)] : [O.set(morphPath().concat('on'), 1), O.set(morphPath().concat('mode'), 'AUTO')]; } },
  { id: 'morph.loop', args: { value: 'int' }, label: 'AT THE END', noIcon: 'a choice', when: () => !!morphOf(), tip: 'What the automorph does at the end of the path', gen: (c, r) => ({ value: rnd(r, 3) }), run: (c, a) => [O.set(morphPath().concat('loop'), clamp(a.value | 0, 0, 2))] },
  { id: 'morph.time', args: { k: 'int', sync: 'int?', time: 'int?' }, label: 'A LEG\'S TIME', noIcon: 'a field', when: (c, a) => !!morphOf() && !!morphNow().stages[a.k], tip: 'Leg time', gen: (c, r) => { const x = legArgs(c, r); return x ? Object.assign(x, r() < 0.5 ? { time: 10 + rnd(r, 4000) } : { sync: 1 + rnd(r, 12) }) : null; },
    run: (c, a) => a.sync != null ? [O.set(morphPath().concat('stages', a.k, 'sync'), clamp(a.sync | 0, 1, D.SYNCS.length - 1))] : [O.set(morphPath().concat('stages', a.k, 'time'), clamp(Math.round(a.time), 10, 20000))] },
  { id: 'morph.leg', args: { k: 'int', steps: 'int' }, label: 'DRAG A LEG', noIcon: 'a drag', when: (c, a) => !!morphOf() && !!morphNow().stages[a.k], tip: 'Change the leg\'s time', gen: (c, r) => { const x = legArgs(c, r); return x ? Object.assign(x, { steps: rnd(r, 7) - 3 }) : null; },
    run: (c, a) => { const st = morphNow().stages[a.k], P = morphPath().concat('stages', a.k); return st.sync ? [O.set(P.concat('sync'), clamp(st.sync - a.steps, 1, D.SYNCS.length - 1))] : [O.set(P.concat('time'), clamp(Math.round(((st.time || 400) * Math.pow(1.06, a.steps)) / 10) * 10, 10, 20000))]; } },
  { id: 'morph.sync', args: { k: 'int' }, label: 'SYNC THE LEG', icon: 'metro', when: (c, a) => !!morphOf() && !!morphNow().stages[a.k], on: (c, a) => !!(morphOf() && morphNow().stages[a.k] && morphNow().stages[a.k].sync), tip: (c, a) => (morphOf() && morphNow().stages[a.k] && morphNow().stages[a.k].sync) ? 'Synced to the tempo. Click for milliseconds' : 'In milliseconds. Click to sync to the tempo', gen: legArgs,
    run: (c, a) => [O.set(morphPath().concat('stages', a.k, 'sync'), morphNow().stages[a.k].sync ? 0 : 5)] },
  { id: 'morph.delLeg', args: { k: 'int' }, label: 'REMOVE THE LEG', icon: 'del', when: (c, a) => !!morphOf() && !!morphNow().stages[a.k], tip: 'Remove this leg', gen: legArgs, run: (c, a) => [O.remove(morphPath().concat('stages'), a.k)] },
  { id: 'morph.aimPoint', args: { x: 'int', y: 'int', z: 'int' }, label: 'MORPH TO A POINT', icon: 'bullseye', when: (c, a) => (isCube(dimsOf(curSet())) || TB(c.s).length < 64) && [a.x, a.y, a.z].every(v => v >= 0 && v <= 127), whyNot: () => 'The song has sixty-four sets: no room for a cube',
    tip: 'Morph to a point in the cube', gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128) }), run: (c, a) => { aimPoint(a.x, a.y, a.z); } },
  { id: 'morph.point', args: { axis: 'int', k: 'int', value: 'int' }, label: 'A LEG\'S POINT', noIcon: 'a field', needs: () => C.when('morph.aimPoint', { x: 64, y: 64, z: 64 }) ? ['morph.aimPoint', { x: 64, y: 64, z: 64 }] : null, when: (c, a) => !!morphOf() && !!morphNow().stages[a.k] && morphNow().stages[a.k].x != null && a.axis >= 0 && a.axis < 3,
    tip: (c, a) => 'Leg ' + (a.k + 1) + ': where it goes along ' + axisName(curSet(), a.axis || 0), gen: (c, r) => { const x = legArgs(c, r); return x && morphNow().stages[x.k].x != null ? Object.assign(x, { axis: rnd(r, 3), value: rnd(r, 128) }) : null; },
    run: (c, a) => { const st = morphNow().stages[a.k], key = /** @type {'x' | 'y' | 'z'} */ ('xyz'[a.axis]), v = clamp(Math.round(a.value), 0, 127); return (st[key] || 0) === v ? [] : [O.set(morphPath().concat('stages', a.k, key), v)]; } },
  { id: 'morph.move', args: { k: 'int', x: 'int', y: 'int', z: 'int' }, label: 'MOVE A LEG\'S END', noIcon: 'a drag', when: (c, a) => !!morphOf() && !!morphNow().stages[a.k] && isCube(dimsOf(curSet())) && [a.x, a.y, a.z].every(v => v >= 0 && v <= 127),
    whyNot: () => isCube(dimsOf(curSet())) ? 'No such leg' : 'A leg ends at a point in a cube: on a row it ends on a frame',
    tip: (c, a) => 'Leg ' + ((a.k | 0) + 1) + ' ends here: a point in the cube (a frame it ended on becomes the point)', gen: (c, r) => { const x = legArgs(c, r); return x ? Object.assign(x, { x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128) }) : null; },
    run: (c, a) => { const st = morphNow().stages[a.k], q = (/** @type {number} */ v) => clamp(Math.round(v), 0, 127), nx = { x: q(a.x), y: q(a.y), z: q(a.z) };
      if (st.x != null && st.x === nx.x && (st.y || 0) === nx.y && (st.z || 0) === nx.z) return [];
      const ns = /** @type {MorphStage} */ (Object.assign({}, st, nx)); delete ns.to; return [O.set(morphPath().concat('stages', a.k), ns)]; } },
  { id: 'morph.from', args: { axis: 'int', value: 'int' }, label: 'WHERE IT STARTS', noIcon: 'a field', when: (c, a) => isCube(dimsOf(curSet())) && a.axis >= 0 && a.axis < 3,
    tip: (c, a) => 'Where it starts along ' + axisName(curSet(), a.axis || 0), gen: (c, r) => isCube(dimsOf(curSet())) ? { axis: rnd(r, 3), value: rnd(r, 128) } : null, needs: () => isCube(dimsOf(curSet())) ? null : ['table.newCube', { size: 2 }],
    run: (c, a) => { const own = playsSet() ? morphOf() : null, m = own || /** @type {MorphEdit} */ (asTable().morph), d = dimsOf(curSet()), p = fromXYZ(m, d), v = clamp(Math.round(a.value), 0, 127); if (own && typeof m.from === 'object' && p[a.axis] === v) return []; p[a.axis] = v;
      const from = { x: p[0], y: p[1], z: p[2] }; return own ? [O.set(morphPath().concat('from'), from)] : [O.set(opPath(), asTable({ morph: /** @type {any} */ (Object.assign(O.clone(m), { from })) }))]; } }, // (no TABLE operator on this cube: this one, made so)
  { id: 'table.place', args: { x: 'int', y: 'int?' }, label: 'MOVE THE OPERATOR HERE', icon: 'bullseye', when: (c, a) => a.x >= 0 && a.x <= 127 && (a.y == null || (a.y >= 0 && a.y <= 127)),
    tip: (c, a) => 'Put operator ' + 'ABCD'[U.op] + ' here in the set', gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128) }),
    run: (c, a) => { const P = opPath(), op = curOp(), out = [], x = clamp(Math.round(a.x), 0, 127), y = a.y == null || !isCube(dimsOf(curSet())) ? null : clamp(Math.round(a.y), 0, 127);
      if (!playsSet()) { Host.say('Operator ' + 'ABCD'[U.op] + ' plays ' + curSet().name); return [O.set(P, asTable(y == null ? { pos: x } : { pos: x, posY: y }))]; } // (it did not play this set: now it does, from here)
      if ((op.pos | 0) !== x) out.push(O.set(P.concat('pos'), x)); if (y != null && (op.posY | 0) !== y) out.push(O.set(P.concat('posY'), y)); return out; } },
  { id: 'table.layer', args: { value: 'int' }, label: 'A LAYER', noIcon: 'a field', when: (c, a) => isCube(dimsOf(curSet())) && a.value >= 0 && a.value < dimsOf(curSet())[2], tip: () => 'The layer shown, along ' + axisName(curSet(), 2),
    needs: () => isCube(dimsOf(curSet())) ? null : ['table.set', { value: Math.max(0, sets().findIndex(x => isCube(dimsOf(x)) && dimsOf(x)[2] > 1)) }],
    gen: (c, r) => isCube(dimsOf(curSet())) ? { value: rnd(r, dimsOf(curSet())[2]) } : null, run: (c, a) => { T.layer = a.value | 0; } },
  { id: 'morph.clear', args: {}, label: 'CLEAR THE PATH', icon: 'init', when: () => !!morphOf() && morphNow().stages.length > 0, tip: 'Remove every leg', gen: () => ({}), run: () => [O.set(morphPath().concat('stages'), []), O.set(morphPath().concat('on'), 0)] },
]);
// after the ops land: the page's own selection follows (the new set); an edit in place synced first is not them
/** @type {(() => void) | null} */
let after = null;
const setTimeout0 = (/** @type {() => void} */ f) => { after = f; };
Doc.listeners.push(why => { if (why === 'inplace') return; const f = after; after = null; if (f) f(); });
// ======================================================================= a track's cube, small (14.4: on its row in ARRANGE)
// the track's first TABLE operator (its patch's; a drum track has none of its own), or -1
A.tableOpOf = t => { const tr = M.song.tracks[t], ops = tr && tr.mode !== 3 && tr.patch ? tr.patch.ops || [] : []; return ops.findIndex((/** @type {Operator} */ o) => o && o.type === 'TABLE'); };
C.def({ id: 'table.open', args: { t: 'int' }, label: 'ITS CUBE', icon: 'cube16', when: (c, a) => A.tableOpOf(a.t) >= 0,
  tip: (c, a) => { const k = A.tableOpOf(a.t), tr = c.s.tracks[a.t] || c.tr, op = k >= 0 ? tr.patch.ops[k] : {}; return 'Open ' + tr.name + '\'s wave set in CUBE, ' + (op.table || 'TABLE'); },
  gen: (c, r) => { const ts = c.s.tracks.map((t, i) => i).filter(i => A.tableOpOf(i) >= 0); return ts.length ? { t: ts[rnd(r, ts.length)] } : null; },
  run: (c, a) => { A.selectTrack(a.t); U.op = A.tableOpOf(a.t); const op = c.s.tracks[a.t].patch.ops[U.op], i = sets().findIndex(x => x.name === op.table); if (i >= 0) T.set = i; T.view = i >= 0 && isCube(dimsOf(sets()[i])) ? 2 : 1; Host.go('table'); } });
/** @param {Float32Array} buf @param {number} i0 @param {number} v0 @param {number} i1 @param {number} v1 */
function paint(buf, i0, v0, i1, v1) {
  const tool = T.tool, a = Math.min(i0, i1), b = Math.max(i0, i1);
  for (let i = a; i <= b; ++i) {
    const v = i0 === i1 ? v1 : v0 + (v1 - v0) * (i - i0) / (i1 - i0);
    if (tool === 1) { const s0 = Math.floor(i / 16) * 16; for (let k = s0; k < s0 + 16; ++k) buf[k] = Math.round(v * 8) / 8; }
    else buf[i] = v;
  }
  if (tool === 0) for (let pass = 0; pass < 2; ++pass) for (let i = Math.max(1, a - 6); i <= Math.min(254, b + 6); ++i) buf[i] = (buf[i - 1] + 2 * buf[i] + buf[i + 1]) / 4;
}
/** @param {number[]} hs */
function build(hs) { const f = new Float32Array(256); let m = 0; for (let i = 0; i < 256; ++i) { let s = 0; hs.forEach((a, k) => { s += a * Math.sin((k + 1) * i / 256 * 2 * Math.PI); }); f[i] = s; m = Math.max(m, Math.abs(s)); } return m ? f.map(v => v / m) : f; }
// ======================================================================= the operator's position: X, Y, Z
// aim at a point in the cube (0..127 on each axis): a leg to anywhere inside it, not only to a frame
/** @param {number} px @param {number} py @param {number} pz */
function aimPoint(px, py, pz) {
  // HIG 11: a set that is not a cube gets one made from it (NEW CUBE's), an operator of another kind becomes a TABLE
  // operator on it, and the leg is added: one undo step
  const op = curOp(), set = curSet(), made = isCube(dimsOf(set)) ? null : cubeFrom(M.song, set, 2), name = made ? made.name : set.name, d = made ? /** @type {TableDims} */ ([2, 2, 2]) : dimsOf(set);
  /** @type {MorphEdit | null} */
  let m = isTableOp(op) && op.morph ? O.clone(op.morph) : null;
  if (!isAuto(m) || T.fresh || made) { // (a frame past 64, as in a resampled cube's 256: a point instead)
    const b = basePos(op, d), fi = fIndex(d, Math.round(b[0]), Math.round(b[1]), Math.round(b[2]));
    const from = fi <= 63 ? fi : { x: d[0] > 1 ? Math.round(b[0] / (d[0] - 1) * 127) : 0, y: d[1] > 1 ? Math.round(b[1] / (d[1] - 1) * 127) : 0, z: d[2] > 1 ? Math.round(b[2] / (d[2] - 1) * 127) : 0 };
    m = asAuto(m, Object.assign(newMorph(), { loop: m ? m.loop || 0 : 0, from })); T.fresh = false; }
  if (!m) return; // (never: the block above made it)
  if (m.stages.length >= 8) { Host.say('The path is full: eight legs at most'); return; }
  const last = m.stages[m.stages.length - 1], t = last ? last.time || 400 : 400, q = (/** @type {number} */ v) => clamp(Math.round(v), 0, 127);
  m.stages.push({ x: q(px), y: q(py), z: q(pz), time: t, sync: 0 }); m.on = 1; m.mode = 'AUTO';
  if (made) { setTimeout0(() => { T.set = sets().findIndex(x => x.name === name); T.frame = 0; T.view = 3; }); run([made.op, O.set(opPath(), asTable({ table: name, morph: /** @type {any} */ (m) }))], 'AUTOMORPH'); }
  else putMorph(m);
  Host.say((made ? 'Made ' + name + '. ' : '') + 'Morph to X ' + q(px) + ' Y ' + q(py) + ' Z ' + q(pz) + ' in ' + C.fmt.ms(t));
}
// the point a click in the cube means: on the plane through the last point of the path (Z held; shift: X held;
// option: Y held), found by search on the projection; [x, y, z] 0..127
/** @type {TableParts['pickInCube']} */
function pickInCube(proj, lastU, held, mx, my) {
  /** @type {{ d: number, u: number[] | null, a: number, b: number }} */
  const best = { d: 1e9, u: null, a: 0, b: 0 };
  const at = (/** @type {number} */ a, /** @type {number} */ b) => held === 0 ? [lastU[0], a, b] : held === 1 ? [a, lastU[1], b] : [a, b, lastU[2]];
  const look = (/** @type {number} */ a0, /** @type {number} */ a1, /** @type {number} */ b0, /** @type {number} */ b1, /** @type {number} */ n) => { for (let i = 0; i <= n; ++i) for (let j = 0; j <= n; ++j) { const a = a0 + (a1 - a0) * i / n, b = b0 + (b1 - b0) * j / n, u = at(a, b), p = proj(u[0], u[1], u[2]), dd = Math.hypot(p[0] - mx, p[1] - my); if (dd < best.d) { best.d = dd; best.u = u; best.a = a; best.b = b; } } };
  look(-1, 1, -1, 1, 32);
  for (let r = 0.0625, k = 0; k < 4; ++k, r /= 4) look(best.a - r, best.a + r, best.b - r, best.b + r, 8);
  return best.d < 12 ? /** @type {number[]} */ (best.u).map(v => clamp(Math.round((v + 1) / 2 * 127), 0, 127)) : null;
}
/** @type {TableParts['trail']} */
const trail = [];
// what the page's drawing reads
/** @type {TableParts} */
A.tableParts = { clamp, TOOLS, SHAPES, VIEWS, LOOPS, T, sets, curOp, isTableOp, dimsOf, isCube, axesOf, axisName, fIndex, fCoord, editable, corners, waveAt, basePos, stagePoint, fromXYZ, pathOf, isAuto, curSet, playsSet, morphOf, paint, build, pickInCube, trail };
})();
