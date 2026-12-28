// STELLATE 88 core: NOTES, the pattern in front: notes, lanes, subs, mangles (docs/STELLATE88.md 4, 16, 32) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const clamp = Host.clamp;
const A = window.S88App;
const BLACK = [1, 3, 6, 8, 10];
const newNote = (/** @type {number} */ s, /** @type {number} */ n, /** @type {Partial<Note>} */ o = {}) => Object.assign({ s, n, l: 1, v: 100, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 }, o);
// (a drawn note's own fields, where a script or a paste gives them, kept to the schema's ranges: its length and level,
// chance, condition, ratchet, offset, slide, accent, release and flam; the rest at newNote's)
const NOTE_RANGE = /** @type {Record<string, [number, number, boolean]>} */ ({ l: [0.01, 256, false], v: [1, 127, true], p: [0, 100, true], c: [0, 5, true], r: [1, 8, true], o: [-100, 100, false], g: [0, 1, true], a: [0, 1, true], rv: [0, 127, true], f: [0, 60, true], j: [0, 15, true] });
const noteFields = (/** @type {Partial<Note>} */ n) => {
  /** @type {Record<string, any>} */ const o = {}; for (const [k, [lo, hi, whole]] of Object.entries(NOTE_RANGE)) { const x = /** @type {any} */ (n)[k];
  if (typeof x === 'number' && isFinite(x)) o[k] = Math.max(lo, Math.min(hi, whole ? Math.round(x) : x)); }
  // (and its words, where it has them: the syllable, its own sounds, how early its consonants start; the schema's lengths)
  if (typeof n.w === 'string' && n.w) o.w = n.w.slice(0, 24);
  if (typeof n.ph === 'string' && n.ph) o.ph = n.ph.slice(0, 64);
  if (typeof n.cl === 'number' && isFinite(n.cl)) o.cl = Math.max(-1, Math.min(400, Math.round(n.cl)));
  // (and its curves, each a list of times and values: a key that a lock drew between two keys is bent to its place)
  const curves = Object.entries(n.x || {}).filter(([k, l]) => 'bpy'.includes(k) && Array.isArray(l) && l.length % 2 === 0 && l.every(Number.isFinite)); if (curves.length) o.x = Object.fromEntries(curves);
  // (and what a SUB knows it by: its id, the lines that end on it, its group and its place there)
  for (const [k, hi] of /** @type {[string, number][]} */ ([['id', 1024], ['group', 8], ['place', 255]])) { const x = /** @type {any} */ (n)[k]; if (Number.isInteger(x) && x > 0 && x <= hi) o[k] = x; }
  if (Array.isArray(n.lines)) o.lines = n.lines.filter(x => x && x.from > 0 && oneOf(x.when, 'PLAYS,RESTS') && oneOf(x.then, 'PLAY,STOP')).slice(0, 48).map(x => ({ from: x.from, when: x.when || 'PLAYS', then: x.then || 'PLAY' }));
  return /** @type {Partial<Note>} */ (o); };
// (note.add's WORDS: "wea- ther is" a syllable a word, or a list of them, each a string or { w, ph })
/** @param {any} w @returns {{ w?: string, ph?: string }[]} */
const sylsOf = w => (typeof w === 'string' ? w.split(/\s+/).filter(Boolean) : Array.isArray(w) ? w : []).map(x => x && typeof x === 'object' ? x : { w: String(x) });
/** @type {NotesParts['audition']} */
const audition = (n, v = 100) => { try { const track=U.track; M.noteOn(track, n, v); setTimeout(() => M.noteOff(track, n), 160); } catch (e) { /* no engine */ } };
// the song's key and scale, as the scale's tests read them (the schema fills them in)
const KS = (/** @type {Song} */ s) => /** @type {{ key: number, scale: string }} */ (s);
// a note's length (the schema fills it in)
const NL = (/** @type {Note} */ n) => /** @type {number} */ (n.l);
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
// ======================================================================= the selection
const selKey = (/** @type {CommandCtx} */ c) => c.t + ':' + c.p;
/** @type {(c?: CommandCtx) => number[]} */
const sel = (c = C.ctx()) => U.roll.selKey === selKey(c) ? U.roll.sel.filter(i => i < c.pat.notes.length) : [];
const setSel = (/** @type {CommandCtx} */ c, /** @type {number[]} */ idxs) => { U.roll.sel = [...new Set(idxs)].filter(i => i >= 0 && i < c.pat.notes.length).sort((a, b) => a - b); U.roll.selKey = selKey(c); };
/** the next note at the same pitch, or -1 @param {CommandCtx} c @param {number} i */
const nextSame = (c, i) => { const n = c.pat.notes[i]; let best = -1; if (n) c.pat.notes.forEach((q, j) => { if (j !== i && q.n === n.n && q.s > n.s && (best < 0 || q.s < c.pat.notes[best].s)) best = j; }); return best; };
const hasSel = (/** @type {CommandCtx} */ c) => sel(c).length > 0;
// (the walk's way in to a command on the selection: every note selected first, when the pattern has some)
const selNeeds = (/** @type {CommandCtx} */ c) => hasSel(c) || !c.pat.notes.length ? null : /** @type {[string, object]} */ (["sel.all", {}]);
const lo = (/** @type {CommandCtx} */ c) => c.drum ? 0 : 0, hiNote = (/** @type {CommandCtx} */ c) => c.drum ? M.padsOf(c.tr) - 1 : 127;
/** the keys in an octave of the track: twelve, or as many as its tuning has (docs/TUNING-OCTAVES.md). keyed: the song as this track is tuned */
const octaveOf = (/** @type {CommandCtx} */ c) => c.drum ? 12 : M.perOctave(c.s, c.tr);
const keyed = (/** @type {Song} */ s, /** @type {any} */ tr) => KS(tr && tr.tuning ? { ...s, tuning: tr.tuning } : s);
// Snap directional pitch edits to the scale. Octave shifts preserve accidentals.
const movePitch = (/** @type {CommandCtx} */ c, /** @type {number} */ n, /** @type {number} */ dn) => {
  let v = clamp(n + dn, lo(c), hiNote(c));
  const per = octaveOf(c);
  if (!c.drum && c.tr.snap && dn % per !== 0 && !M.inScale(v, KS(c.s), c.tr)) { const dir = dn > 0 ? 1 : -1; for (let k = 1; k < per; ++k) { if (M.inScale(v + dir * k, KS(c.s), c.tr)) { v += dir * k; break; } } }
  return clamp(v, lo(c), hiNote(c));
};
// the pattern's notes as ops that set a few fields of the selected ones
const setSelNotes = (/** @type {CommandCtx} */ c, /** @type {(n: Note, i: number) => Partial<Note>} */ fn) => E.setNotes(c.s, c.t, c.p, sel(c), fn);
// Bind selection to the edit. Rejected edits never reach this listener.
// History keeps its own copy of each forward operation.
const selections = /** @type {WeakMap<Op, {key:string, result:string, before:number[], after:number[]}>} */ (new WeakMap());
A.selectAfterEdit = (c, ops, after, target=c.p) => {
  if (ops.length) selections.set(ops[0], { key: selKey(c), result:c.t+':'+target, before: sel(c), after: after.slice() });
  return ops;
};
/** the notes numbered IDXS, once the rule has taken out some of them (E.oneAtATime) @param {number[]} idxs @param {Op[]} ops @param {string} key */
const afterRule = (idxs, ops, key) => ops.reduce((l, o) => {
  if (!E.byRule.has(o) || o.op !== 'splice' || o.path[1] + ':' + o.path[3] !== key) return l;
  const at = /** @type {number} */ (o.at);
  return l.filter(i => i !== at).map(i => i > at ? i - 1 : i);
}, idxs);
window.S88Doc.listeners.push((why, applied, recorded) => {
  const undo = why === 'undo', replay = undo || why === 'redo';
  const ops = replay ? recorded : applied;
  // (what the rule took out: the rest are counted again, and what was chosen is kept by its number for undo)
  if (!replay && U.roll.sel.length && !ops.some(o => selections.has(o)) && ops.some(o => E.byRule.has(o))) {
    const key = U.roll.selKey;
    selections.set(ops[0], { key, result: key, before: U.roll.sel.slice(), after: U.roll.sel.slice() });
  }
  // A collapsed run restores the earliest input or the last result.
  for (let k = 0; k < ops.length; k++) {
    const i = undo ? ops.length - 1 - k : k;
    let entry = selections.get(ops[i]);
    if (!entry) continue;
    if (!replay && ops.some(o => E.byRule.has(o))) { const { result } = entry; entry = { ...entry, after: afterRule(entry.after, ops, result) }; }
    if (!replay && recorded[i]) selections.set(recorded[i], entry);
    const c = C.ctx();
    if (selKey(c) === (undo ? entry.key : entry.result)) setSel(c, undo ? entry.before : entry.after);
  }
  // What is played while it records is in the song already, from the engine: the same rule, as part of the same step
  if (why === 'engine' && recorded.length) {
    const step = window.S88Doc.history[window.S88Doc.history.length - 1];
    if (!step?.heard || !step.ops.some(o => o.path[2] === 'patterns' && o.path[4] === 'notes')) return;
    let was; try { was = O.applyAll(M.song, O.clone(step.inv)); } catch { return; }
    const more = E.oneAtATime(was, M.song, step.ops);
    if (more) window.S88Doc.settle(more, step);
  }
});
const addAndSelect = (/** @type {CommandCtx} */ c, /** @type {Note[]} */ notes) =>
  A.selectAfterEdit(c, E.addNotes(c.s, c.t, c.p, notes), notes.map((_, k) => c.pat.notes.length + k));
// a note moved by steps and rows: whole steps keep its place in the step, part of a step leaves the grid; EXACT takes the row as
// given and not the scale's; WRAP brings what leaves the row's end round to its start
/** @param {CommandCtx} c @param {Note} n @param {CommandArgs} a @returns {{ s: number, n: number, o?: number }} */
const movedNote = (c, n, a) => {
  const to = a.dn ? a.exact ? clamp(n.n + a.dn, lo(c), hiNote(c)) : movePitch(c, n.n, a.dn) : n.n, len = rowLength(c, to), ds = a.ds || 0;
  if (Number.isInteger(ds)) return { s: a.wrap ? ((n.s + ds) % len + len) % len : n.s + ds, n: to };
  const x = noteAt(n) + ds, at = a.wrap ? (x % len + len) % len : x, s = Math.min(len - 1, Math.round(at)); return { s, n: to, o: Math.round((at - s) * 100) };
};
const noteAt = (/** @type {Note} */ n) => n.s + (n.o || 0) / 100;
/** a note's fields as given, each in its range: what notes.set may write @param {CommandCtx} c @param {any} x */
const fieldsGiven = (c, x) => { const all = /** @type {any} */ (noteFields(x)), f = /** @type {Record<string, number>} */ ({}); for (const k of Object.keys(NOTE_RANGE)) if (all[k] != null) f[k] = all[k];
  if ('x' in x) /** @type {any} */ (f).x = all.x || {};  if (Number.isFinite(x.n)) f.n = clamp(Math.round(x.n), 0, hiNote(c)); if (Number.isFinite(x.s)) f.s = clamp(Math.round(x.s), 0, E.gridLength(c.pat, c.drum) - 1); return f; };
/** a drum row's hits, in place of those it had @param {CommandCtx} c @param {number} pad @param {Note[]} hits */
const rowWrite = (c, pad, hits) => { const ops = E.removeNotes(c.s, c.t, c.p, c.pat.notes.map((n, i) => n.n === pad ? i : -1).filter(i => i >= 0)); return A.selectAfterEdit(c, ops.concat(E.addNotes(ops.length ? O.applyAll(c.s, ops) : c.s, c.t, c.p, hits)), []); };
// the step the playhead is on (the playhead itself moves smoothly between steps; a note starts on a whole step)
const playStepNow = (/** @type {CommandCtx} */ c) => { const ps = A.playStep(c.t); return ps == null ? null : Math.floor(ps); };
// The toolbar and Paste use the same destination, including fractional note ends.
const rowLength=(/** @type {CommandCtx} */ c, /** @type {number} */ n)=>c.drum?E.padLength(c.pat,n):c.pat.len;
// ---- the rhythm cube (docs/CUBE.md part two, step 4; os/music/rhythm.js): a row of the pattern (a drum's pad, or one
// pitch of a pitched pattern) read by RANK at a place [DENSITY, SYNCOPATION, TURN], 0..127 each; corner A at SYNC 0,
// B at 127: METRIC, SYNC, EUCLID k [turn], or PATTERN name (that pattern of the track: its hits on the same row)
const RH = window.S88Rhythm;
/** the row: a pad (the selected one), or a pitch (the one given, the pattern's lowest, or the key's root in octave 3) @param {CommandCtx} c @param {CommandArgs} a */
const rhythmRow = (c, a) => c.drum ? clamp(a.pad != null ? a.pad | 0 : U.pad | 0, 0, M.padsOf(c.tr) - 1) : a.n != null ? clamp(a.n | 0, 0, 127) : c.pat.notes.length ? Math.min(...c.pat.notes.map(q => q.n)) : 48 + ((c.s.key || 0) % 12);
/** @param {CommandCtx} c @param {number} row @param {Pattern} [pat] */
const rowHits = (c, row, pat = c.pat) => { const n = c.drum ? E.padLength(pat, row) : pat.len; return [...new Set(pat.notes.filter(q => q.n === row && q.s < n).map(q => Math.round(q.s)))].sort((x, y) => x - y); };
/** a corner: a pattern's by its name, as its hits on the row; else as written @param {CommandCtx} c @param {number} row @param {unknown} spec */
const rhythmCorner = (c, row, spec) => { const w = typeof spec === 'string' ? /^PATTERN\s+(.+)$/i.exec(spec.trim()) : null; if (!w) return /** @type {string | number[] | null} */ (spec == null ? null : spec);
  const pt = c.tr.patterns.find(q => String(q.name).toUpperCase() === w[1].toUpperCase()); return pt ? rowHits(c, row, pt) : 'NO SUCH PATTERN'; };
/** @param {CommandCtx} c @param {CommandArgs} a @returns {RhythmCube} */
const rhythmCube = (c, a) => { const row = rhythmRow(c, a); return { n: rowLength(c, row), a: rhythmCorner(c, row, a.a || 'METRIC'), b: rhythmCorner(c, row, a.b || 'SYNC') }; };
/** what is wrong with a cube's corners ('' none) @param {CommandCtx} c @param {CommandArgs} a */
const rhythmProblem = (c, a) => { const q = rhythmCube(c, a); for (const k of /** @type {('a' | 'b')[]} */ (['a', 'b'])) { const v = q[k]; if (v != null && !RH.corner(v, q.n)) return S88L10n.t('ui-notes-a-corner-is-metric-sync-euclid-reason', { v: String(v) }); } return ''; };
/** the row's hits replaced by those of a place: one undo @param {CommandCtx} c @param {CommandArgs} a @param {number[]} at */
const rhythmWrite = (c, a, at) => { const row = rhythmRow(c, a), q = rhythmCube(c, a), n = q.n, hits = RH.read(q, at);
  const old = c.pat.notes.map((x, i) => x.n === row && x.s < n ? i : -1).filter(i => i >= 0), d0 = O.applyAll(c.s, E.removeNotes(c.s, c.t, c.p, old));
  U.roll.sel = []; Host.say(S88L10n.t('ui-notes-density-length-of-n-sync-value-notice', { length: String(hits.length), n: String(n), value: String(Math.round(at[1])), value2: String(RH.turnOf(at[2], n)) }));
  return E.removeNotes(c.s, c.t, c.p, old).concat(E.addNotes(d0, c.t, c.p, hits.map(st => newNote(st, row, { v: 100 })))); };
A.rhythmRow = c => { const row = rhythmRow(c, {}); return { row, hits: rowHits(c, row), n: rowLength(c, row) }; };
A.rhythmPlace = (c, a) => { const row = rhythmRow(c, a), q = rhythmCube(c, a); return Object.assign(RH.nearest(rowHits(c, row), q), { n: q.n, row }); };
// ---- the rhythm cube's path (docs/HIG.md 13): the row's place changing bar by bar, each bar of the row its own place
// (read at a bar's length, METRIC to SYNC). A gesture of the point (REC) or a sweep (WANDER) is laid over the bars; a
// drum's pad shorter than two bars is made four bars long for it (the other pads keep theirs)
/** @param {CommandCtx} c */
const barOf = c => A.arrangeParts.stepsPerBar(c.tr.div);
/** why a row takes no path ('' it does) @param {CommandCtx} c @param {CommandArgs} a */
const rhythmPathProblem = (c, a) => rhythmProblem(c, a) || (!c.drum && Math.floor(c.pat.len / barOf(c)) < 2 ? S88L10n.t('ui-notes-a-pattern-of-two-bars-or-reason') : '');
function pasteStep(/** @type {CommandCtx} */ c, /** @type {number | undefined} */ at = undefined) {
  if (at != null) return clamp(Math.floor(at), 0, E.gridLength(c.pat, c.drum) - 1);
  const playing=playStepNow(c);
  if (playing!=null) return playing;
  return Math.ceil(sel(c).reduce((end,i)=>{
    const note=c.pat.notes[i];
    return Math.max(end,note.s+NL(note));
  },0));
}
A.pasteStatus = (c=C.ctx()) => {
  const clip=U.roll.clip;
  if (!clip || clip.drum!==c.drum) return '';
  const at=pasteStep(c);
  const fits=clip.notes.reduce((n,note)=>n+Number(at+note.s<rowLength(c,note.n)),0);
  if (!fits) return S88L10n.t('ui-notes-no-room-deselect-reason');
  return fits<clip.notes.length
    ? S88L10n.t('command-sel-paste-partial-tip', { step:String(at+1), fits:String(fits), total:String(clip.notes.length) })
    : S88L10n.t('command-sel-paste-tip', { value:String(at+1) });
};
function pasteProblem(/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a = {}) {
  if (!U.roll.clip) return S88L10n.t('ui-notes-copy-some-notes-first-notice');
  if (U.roll.clip.drum!==c.drum) return S88L10n.t('ui-notes-drum-hits-paste-into-a-drum-notice');
  const at=pasteStep(c, a?.at);
  if (!U.roll.clip.notes.some(note=>at+note.s<rowLength(c,note.n))) return S88L10n.t('ui-notes-no-room-after-the-selection-deselect-notice');
  return '';
}
// ======================================================================= lanes and the mangles: helpers
const PLAY = ['LOOP', 'ONCE', 'PINGPONG'];
// Follow Song3::laneValue. Reversing a lane repeats the endpoint on
// the turn. Once holds the last written value even after blank steps.
A.laneStep=(t,lane)=>{
  const step=A.playStep(t);
  if (step==null || !lane) return step;
  const length=lane.steps?M.song.tracks[t].patterns[A.patternIndex(t)].len:lane.vals.length;
  const at=M.laneIndex(lane,step,M.trackState?.[t]?.pass??0,length);
  return lane.on===0 || at<0?null:at;
};
// how a lane moves between its steps (spec "Lane shapes"; the engine's laneShaped, Song3.cpp): its value at x (0..1)
// through a step whose held level is cur, prev the one before, next and next2 the two after; k the intensity 0..100
const SHAPES = ['STEP', 'GLIDE', 'CURVE', 'RISE', 'FALL'];
/** @type {Record<string, string>} */
const SHAPE_TIPS = { STEP: S88L10n.t('ui-notes-a-level-per-step-tip'), GLIDE: S88L10n.t('ui-notes-slides-into-the-next-step-tip'), CURVE: S88L10n.t('ui-notes-curves-through-the-steps-tip'), RISE: S88L10n.t('ui-notes-each-step-climbs-to-its-level-tip'), FALL: S88L10n.t('ui-notes-each-step-hits-its-level-and-tip') };
/** @type {Record<string, string>} */
const INT_TIPS = { STEP: S88L10n.t('ui-notes-how-far-the-shape-goes-step-tip'), GLIDE: S88L10n.t('ui-notes-how-much-of-the-step-the-tip'), CURVE: S88L10n.t('ui-notes-from-straight-to-fully-round-tip'), RISE: S88L10n.t('ui-notes-how-deep-each-step-starts-tip'), FALL: S88L10n.t('ui-notes-how-far-each-step-falls-tip') };
/** @type {LaneShapedAt} */
const shapedAt = (shape, k0, prev, cur, next, next2, x) => {
  const k = clamp(k0, 0, 100) / 100, u = clamp(x, 0, 1);
  if (shape === 'GLIDE') return k <= 0 || u < 1 - k ? cur : cur + (next - cur) * (u - (1 - k)) / k;
  if (shape === 'CURVE') { const lin = cur + (next - cur) * u, u2 = u * u, u3 = u2 * u, cr = 0.5 * (2 * cur + (next - prev) * u + (2 * prev - 5 * cur + 4 * next - next2) * u2 + (3 * cur - prev - 3 * next + next2) * u3); return clamp(lin + (cr - lin) * k, 0, 127); }
  if (shape === 'RISE') return cur * (1 - k * (1 - u));
  if (shape === 'FALL') return cur * (1 - k * (1 - Math.exp(-4 * u)) / (1 - Math.exp(-4)));
  return cur;
};
// A blank step holds its previous level. Only a looping lane wraps the
// last level into the start of the forward pass.
const heldVals = (/** @type {number[]} */ vals, loop=true) => {
  /** @type {number|null} */
  let last=null;
  if (loop) for (let i=vals.length-1;i>=0;i--) {
    if (vals[i]>=0) { last=vals[i]; break; }
  }
  return vals.map(v=>{
    if (v>=0) last=v;
    return last;
  });
};
A.laneShapedAt = shapedAt;
A.laneShapeChoices = SHAPES.map((label,i)=>({
  label,icon:['laneStep','laneGlide','laneCurve','laneRise','laneFall'][i],
  hint:[S88L10n.t('ui-notes-hold-tip'),S88L10n.t('ui-notes-slide-tip'),S88L10n.t('ui-notes-round-tip'),S88L10n.t('ui-notes-climb-tip'),S88L10n.t('ui-notes-decay-tip')][i],tip:SHAPE_TIPS[label]
}));
 // (the tests read the curve the screen draws)
// THE NOTE EDITOR'S ZOOM: how many pixels a step and a row are, for notes and for drums. 0: as fits (A.rollFit is what that comes to,
// said by the page that draws it: ui/daw-notes.js)
const ZOOM = /** @type {{ x: [number, number], y: [number, number] }} */ ({ x: [1, 240], y: [7, 90] }); A.rollFit = { x: 14, y: 15, least: 3 };
const zoomKept = (/** @type {CommandCtx} */ c) => c.tr.mode === 4 ? U.roll.zoom.sung ||= { x: 0, y: 0 } : U.roll.zoom[c.drum ? 'drum' : 'notes'], zoomAxes = (/** @type {{ axis?: string }} */ a) => /** @type {('x' | 'y')[]} */ (a.axis === 'both' ? ['x', 'y'] : a.axis === 'x' || a.axis === 'y' ? [a.axis] : []);
const zoomTo = (/** @type {CommandCtx} */ c, /** @type {{ to?: number, d?: number }} */ a, /** @type {'x' | 'y'} */ k) => { if (a.to != null) return a.to > 0 ? clamp(a.to, ...ZOOM[k]) : 0; const was = zoomKept(c)[k] || A.rollFit[k]; return clamp(was * Math.pow(1.3, a.d || 0), k === 'x' ? Math.max(ZOOM.x[0], Math.min(was, A.rollFit.least)) : ZOOM.y[0], ZOOM[k][1]); };
const LP = (/** @type {CommandCtx} */ c) => /** @type {Path} */ ( ['tracks', c.t, 'patterns', c.p, 'lanes']);
const MP = (/** @type {CommandCtx} */ c) => /** @type {Path} */ ( ['tracks', c.t, 'patterns', c.p, 'mangles']);
const S3 = window.S88Schema;
// what a lane can move: the perform parameters and sound targets, and each mangle's parameters
// what a lane can move (section 15): every destination (M.DESTS, by group), the perform parameters, a mangle's
const mangleDsts = (/** @type {CommandCtx} */ c) => c.pat.mangles.flatMap((m, i) => ((D.mangleDef(m.type) || {}).p || []).filter(q => q[2] !== 't').map(q => 'MANGLE ' + i + ' ' + q[0]));
const padDst = (/** @type {string} */ d) => /^PAD \d+ MUTE$/.test(d);
 // (a drum pad's mute: a drum track's lanes only)
const laneDsts = (/** @type {CommandCtx} */ c) => [...new Set(S3.LANE.DSTS.filter((/** @type {string} */ d) => d !== 'VELOCITY' && (c.drum || !padDst(d))).concat((M.DESTS || []).map(x => x.id).filter(x => x !== 'OFF' && (c.drum || !padDst(x)))))].concat(M.furtherDests(c.tr), mangleDsts(c));
const dstLabel = (/** @type {CommandCtx} */ c, /** @type {string | null | undefined} */ dst) => { const m = /^MANGLE (\d+) (.+)$/.exec(dst || ''); if (!m) return typeof A.destLabel === 'function' ? A.destLabel(/** @type {string} */ (dst), c.t) : dst || ''; const mg = c.pat.mangles[+m[1]], d = mg && D.mangleDef(mg.type), q = d && d.p.find(x => x[0] === m[2]); return (mg ? mg.type : 'MANGLE') + ' ' + (q ? q[1] : m[2]); };
const laneName = (/** @type {CommandCtx} */ c, /** @type {number} */ j) => c.pat.lanes[j] ? dstLabel(c, c.pat.lanes[j].dst) : '';
A.laneDsts = c => laneDsts(c || C.ctx());
A.laneDstLabel = (dst, c) => dstLabel(c || C.ctx(), dst);
const laneArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => c.pat.lanes.length ? { j: rnd(r, c.pat.lanes.length) } : null;
// a mangle chain: the pattern's (NOTES), or an operator's (SOUND's MANGLE tab; a.op the operator, docs/STELLATE88.md 30).
// The same commands and the same strip edit both; an operator's chain holds at most M.MAX_OP_MANGLES and has no lanes
const onOp = (/** @type {MangleAt | null | undefined} */ a) => !!a && a.op != null;
const ML = (/** @type {CommandCtx} */ c, /** @type {MangleAt} */ a) => onOp(a) ? A.soundPath(c).concat('ops', /** @type {number} */ (a.op), 'mangles') : MP(c);
const opOk = (/** @type {CommandCtx} */ c, /** @type {MangleAt} */ a) => !!A.opChainOk && A.opChainOk(c, /** @type {number} */ (a.op));
 // (an operator that sounds, on a pitched track)
const mlist = (/** @type {CommandCtx} */ c, /** @type {MangleAt} */ a) => onOp(a) ? (opOk(c, a) ? A.soundOp(c, /** @type {number} */ (a.op)).mangles || [] : []) : c.pat.mangles;
const mmax = (/** @type {MangleAt} */ a) => onOp(a) ? (M.MAX_OP_MANGLES || 2) : 16;
const mmode = (/** @type {CommandCtx} */ c, /** @type {MangleAt} */ a) => onOp(a) ? 0 : c.tr.mode;
 // (a layer is polyphonic: a POLY track's mangles)
const at0 = (/** @type {MangleAt} */ a) => onOp(a) ? { op: a.op } : {};
// (the walk's way in to a command on the pattern's mangles: one added first, or a second for LATER)
const mNeeds = (/** @type {number} */ n) => (/** @type {CommandCtx} */ c) => c.pat && (c.pat.mangles || []).length < n ? /** @type {[string, object]} */ (['mangle.add', { type: 'THIN' }]) : null;
// (the walk's way in to a command on a drum hit: a drum track, and a hit on it)
const dNeeds = (/** @type {CommandCtx} */ c) => { if (c.drum) return c.pat.notes.length ? null : /** @type {[string, object]} */ (['drum.hit', { pad: 0, s: 0 }]); const t = c.s.tracks.findIndex(tr => tr.mode === 3); return t >= 0 ? /** @type {[string, object]} */ (['track.select', { t }]) : null; };
const mArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => c.pat.mangles.length ? { i: rnd(r, c.pat.mangles.length) } : null;
const lohi = (/** @type {number[]} */ vals, d = [0, 127]) => { const v = vals.filter(x => x >= 0); return v.length > 1 && Math.min(...v) < Math.max(...v) ? [Math.min(...v), Math.max(...v)] : d; };
const at3 = (/** @type {number[]} */ vals, /** @type {number} */ i, /** @type {number} */ d) => vals[i] != null && vals[i] >= 0 ? vals[i] : d;
const prng = (/** @type {number} */ seed) => { let s = (seed * 9301 + 49297) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
// a lane's values reshaped by fn(value, step) (j -1: the velocities of the notes, a step at a time)
const shape = (/** @type {CommandCtx} */ c, /** @type {number} */ j, /** @type {(v: number, s: number) => number} */ fn) => j < 0 ? velShape(c, (v, s) => fn(v, s), false, VK(j)) : E.setLaneVals(c.s, c.t, c.p, j, c.pat.lanes[j].vals.map((v, s) => clamp(fn(v, s), -1, 127)));
// the notes' own lanes (no lane of the pattern's): j -1 their velocity, -2 their release velocity (rv, 64 when absent:
// how fast the key came up, the matrix's RELEASE VEL; spec 57.7); each kept within its range, and its value when reset
const VK = (/** @type {number} */ j) => j === -2 ? 'rv' : 'v';
const VDEF = /** @type {Record<'v' | 'rv', number>} */ ({ v: 100, rv: 64 }), VLO = /** @type {Record<'v' | 'rv', number>} */ ({ v: 1, rv: 0 });
const ownLane = (/** @type {number} */ j) => j === -1 || j === -2;
const valOf = (/** @type {Note} */ n, /** @type {'v' | 'rv'} */ k) => n[k] == null ? VDEF[k] : /** @type {number} */ (n[k]);
// the velocities (or release velocities): of the selected notes (or every note), as fn(value, step, the steps' values) says
const velShape = (/** @type {CommandCtx} */ c, /** @type {(v: number, s: number, vals: number[]) => number} */ fn, /** @type {boolean} [reset] */ reset, /** @type {'v' | 'rv'} */ k = 'v') => {
  const idx = (hasSel(c) ? sel(c) : c.pat.notes.map((_, i) => i)).filter(i=>c.pat.notes[i].s<rowLength(c,c.pat.notes[i].n)), vals = Array.from({ length: E.gridLength(c.pat,c.drum) }, (_, s) => { const n = c.pat.notes.find((q, i) => q.s === s && idx.includes(i)); return n ? valOf(n, k) : -1; });
  return E.setNotes(c.s, c.t, c.p, idx, nt => { const x = reset ? VDEF[k] : fn(valOf(nt, k), nt.s, vals); return { [k]: Number.isFinite(x) ? clamp(Math.round(x), VLO[k], 127) : nt[k] }; }); // (a note past a shortened pattern's end keeps its own)
};
const velAt = (/** @type {CommandCtx} */ c, /** @type {number} */ s, /** @type {number} */ v, /** @type {'v' | 'rv'} */ k = 'v') => { const idx = c.pat.notes.map((n, i) => n.s === s && (!c.drum || n.n === U.pad) && (!hasSel(c) || sel(c).includes(i)) ? i : -1).filter(i => i >= 0); return E.setNotes(c.s, c.t, c.p, idx, () => ({ [k]: clamp(Math.round(v), VLO[k], 127) })); };
// what the pattern's mangles make of it: the engine's own render when it has one (the same code that plays it), else a
// sketch; refreshed when the song changes
/** @type {GhostState} */
const ghost = { key: '', notes: null, pending: false };
let songVer = 0;
window.S88Doc.listeners.push(() => { songVer++; });
const ghostNotes = (/** @type {number} */ t, /** @type {number} */ p) => {
  const key = t + ':' + p + ':' + songVer;
  if (ghost.key !== key && !ghost.pending) {
    ghost.pending = true; const want = key;
    const done = (/** @type {unknown} */ notes) => { ghost.pending = false; ghost.key = want; ghost.notes = Array.isArray(notes) ? notes : null; };
    if (M.call) Promise.resolve(M.call('render', t, p)).then(r => done(Array.isArray(r) ? r : L.localBake(M.song, t, p)), () => done(L.localBake(M.song, t, p)));
    else done(L.localBake(M.song, t, p));
  }
  return ghost.notes;
};
// A section can repeat for several passes. It is still one place to edit.
// Distinct scenes may also use the same pattern.
A.patternPlaces = (s,t,p) => {
  const scenes=new Map(s.scenes.filter(sc=>sc.pats[t]===p).map(sc=>[sc.id,sc.name || "SCENE"]));
  const places=/** @type {PatternPlace[]} */ ([]);
  let bar=1;
  s.sections.forEach((sec,k)=>{
    const span=sec.bars*(sec.repeat || 1);
    const name=scenes.get(sec.scene);
    if (name!=null) places.push({k,name,first:bar,last:bar+span-1});
    bar+=span;
  });
  return places;
};
// Only the section that opened this editor can offer a one-click private copy.
A.patternFocus=(places,t,p)=>{
  const cell=U.roll.editCell;
  if (!cell || cell.t!==t || cell.p!==p || U.page!=='notes' || U.track!==t || A.patternIndex(t)!==p) return {};
  const origin=places.find(place=>place.k===cell.k);
  if (!origin) return {};
  const number=origin.k+1;
  const back={cmd:'section.select',args:{k:origin.k,show:true},icon:'pSong',
    label:S88L10n.t('ui-notes-back-to-number-label', { number: String(number) }),tip:S88L10n.t('ui-notes-return-to-name-in-arrange-tip', { name: String(origin.name) })};
  const reach=places.length===1 ? S88L10n.t('ui-notes-only-section-number-notice', { number: String(number) }) : 'In '+places.length+' sections';
  if (places.length===1) return {origin,back,reach};
  return {origin,back,reach,copy:{cmd:'cell.copyNotes',args:{k:origin.k,t},label:S88L10n.t('ui-notes-copy-for-section-number-label', { number: String(number) }),icon:'dup',
    tip:S88L10n.t('ui-notes-make-a-copy-for-section-number-tip', { number: String(number) })}};
};
A.placeItems = (places,t,copy) => {
  const origin = copy ? -1 : A.patternFocus(places,t,A.patternIndex(t)).origin?.k ?? -1;
  const rows = places.map(({k,name,first,last})=>({
    label:S88L10n.t('ui-notes-value-yes-back-to-no-value2-label', { value: (k === origin) ? 'yes' : 'no', value2: String((k+1)), name: String(name) }),
    hint:first===last?S88L10n.t('ui-notes-bar-first-tip', { first: String(first) }):S88L10n.t('ui-notes-bars-first-last-tip', { first: String(first), last: String(last) }),
    cmd:copy?'cell.copyNotes':'section.select',args:copy?{k,t}:{k,show:true},
    icon:copy?'dup':'pSong'
  }));
  const index = places.findIndex(place => place.k === origin);
  if (index > 0) rows.unshift(...rows.splice(index,1));
  return rows;
};
// ======================================================================= the page's commands
C.need('notes.sel', hasSel, S88L10n.t('ui-notes-notes-selected-reason'));
C.need('patterns.room', c => c.tr.patterns.length < E.PATTERNS_MAX, S88L10n.t('ui-notes-room-for-another-pattern-on-the-reason'));
C.need('patterns.more', c => c.tr.patterns.length > 1, S88L10n.t('ui-notes-more-than-one-pattern-on-the-reason'));
// Both roll pickers and the command browser use the same shapes.
const foldChoices=D.FOLDS.map((label,i)=>({label,tip:D.FOLD_TIP[i],icon:'noteRows'+['All','Scale','Harmony','Used'][i]}));
const drawChoices=M.CHORDS.map((label,i)=>({
  label,disabled:false,icon:'noteDraw'+['Single','Triad','Seventh','Sus','Open','Octave','Power'][i],
  hint:[S88L10n.t('ui-notes-one-pitch-tip'),'1  3  5','1  3  5  7','1  4  5','1  5  10',S88L10n.t('ui-notes-12-semi-tip'),S88L10n.t('ui-notes-7-semi-tip')][i],
  tip:[S88L10n.t('ui-notes-draw-one-note-tip'),S88L10n.t('ui-notes-stack-alternate-scale-notes-above-the-tip'),S88L10n.t('ui-notes-add-a-seventh-above-the-triad-tip'),
    S88L10n.t('ui-notes-replace-the-third-with-a-fourth-tip'),S88L10n.t('ui-notes-lift-the-third-an-octave-above-tip'),
    S88L10n.t('ui-notes-double-the-note-an-octave-higher-tip'),S88L10n.t('ui-notes-add-a-perfect-fifth-above-the-tip')][i]
}));
// The shape picker can stay open while the song changes key.
const rollOptions=(/** @type {CommandCtx} */ c)=>{
  if (c.mono) return drawChoices.slice(0,1);
  const song=keyed(c.s,c.tr), o=M.octave(song), scale=M.scaleSteps(song.scale) || M.SCALES.MAJOR;
  if (scale.length===7) return drawChoices;
  const H=window.S88Chords, names=H.rootNames(song);
  return drawChoices.map(choice=>{
    if (['NOTE','POWER','OCTAVE'].includes(choice.label)) return choice;
    const roots=(o ? o.steps.map(n=>n+o.key) : scale.map(n=>n+song.key)).filter(n=>H.rollPitches(n,song,choice.label).length);
    const hint=roots.length===12?S88L10n.t('ui-notes-all-roots-tip'):roots.length?roots.map(n=>o ? o.name(n,false) : names[n%12]).join(' '):S88L10n.t('ui-notes-no-roots-tip');
    if (!roots.length) return {...choice,hint,disabled:true,tip:S88L10n.t('ui-notes-no-complete-shape-fits-this-scale-tip')};
    return {...choice,hint,tip:roots.length===12?S88L10n.t('ui-notes-start-on-any-pitch-tip'):S88L10n.t('ui-notes-start-on-hint-tip', { hint: String(hint) })};
  });
};
const foldMode=()=>U.roll.fold;
const drawMode=(/** @type {CommandCtx} */ c)=>c.mono ? 0 : U.roll.chord;
/** @type {NotesParts['drawPitches']} */
function drawPitches(root,mono) {
  const kind=mono?'NOTE':M.CHORDS[U.roll.chord] || 'NOTE';
  return window.S88Chords.rollPitches(root,keyed(M.song,M.song.tracks[U.track]),kind).filter(n=>n>=0 && n<=127);
}
const chordAt = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => window.S88Chords.rollPitches(a.n, keyed(c.s, c.tr), a.shape || 'TRIAD').filter(n => n >= 0 && n <= 127);
/** @type {NotesParts['drawHint']} */
function drawHint(pitches) {
  if (!pitches.length) {
    const choice=rollOptions(C.ctx())[U.roll.chord];
    if (choice?.disabled) return S88L10n.t('ui-notes-no-fit-choose-another-shape-notice');
    return M.scaleSteps(KS(M.song).scale)?.length===7 ? S88L10n.t('ui-notes-choose-a-root-in-the-scale-notice') : S88L10n.t('ui-notes-try-a-root-on-hint-notice', { hint: String(choice.hint) });
  }
  const name=window.S88Chords, root=pitches[0], own=keyed(M.song,M.song.tracks[U.track]), o=M.octave(own);
  const tones=pitches.map(p=>o ? Math.round(o.pitch(p)-o.pitch(root)) : p-root);
  const q=tones.length>1 && !(tones.length===2 && tones[1]===12) && name.kindOf(tones);
  const chord=q ? (o ? o.name(root,false) : name.rootNames(M.song)[root%12])+' '+name.qualityName(q) :
    pitches.length===2 && tones[1]===12 ? 'Octave' :
    pitches.length===1 ? S88L10n.t('ui-notes-top-of-range-notice') : A.readNotes(pitches.map(n=>({n,s:0,l:1})),/** @type {any} */ (own))[0];
  return chord+'   '+pitches.map(n=>o ? o.name(n) : M.noteName(n)).join(' ');
}
/** notes on a new line: each keeps its place, and the highest of those that begin together takes the line's pitch there. Those under
 *  it go as far as it does. line: [step, pitch] points in order. only: which notes, or all of them under the line. Gives [its number,
 *  what changes] @param {Note[]} notes @param {[number, number][]} line @param {(step: number, n: number) => any} put @param {number[]} [only] @returns {[number, any][]} */
function shaped(notes, line, put, only) {
  const at = (/** @type {Note} */ n) => n.s + (n.o || 0) / 100, l = line.slice().sort((a, b) => a[0] - b[0]), lo = l[0][0] - 0.01, hi = l[l.length - 1][0] + 0.01, /** @type {Map<number, number[]>} */ by = new Map(), /** @type {[number, any][]} */ out = [];
  notes.forEach((n, i) => { const s = Math.round(at(n) * 100) / 100; if (s >= lo && s <= hi && (!only || only.includes(i))) by.set(s, [...by.get(s) || [], i]); });
  for (const [s, is] of by) {
    const k = l.findIndex(q => q[0] >= s - 0.01), b = l[k], a = l[k - 1] || b, on = b[0] - a[0] > 0.01 ? a[1] + (b[1] - a[1]) * clamp((s - a[0]) / (b[0] - a[0]), 0, 1) : b[1];
    is.sort((x, y) => notes[y].n - notes[x].n);
    const top = notes[is[0]].n, had = new Set();
    for (const i of is) { const q = put(s, clamp(Math.round(on) + notes[i].n - top, 0, 127)); if (had.has(q.n)) continue; had.add(q.n); if (q.n !== notes[i].n) out.push([i, { n: q.n, ...'x' in q ? { x: q.x } : {} }]); }
  }
  return out;
}
A.shaped = shaped;

C.defs('notes', [
  { id: 'roll.draw', args: {}, copyKeys: 'lLt', icon: 'pencil', keys: ['d'], shadows: ['keys.note'], on: () => U.roll.tool === 0, gen: () => ({}), run: () => { U.roll.tool = 0; } },
  { id: 'roll.select', args: {}, copyKeys: 'lLt', icon: 'noteSelect', keys: ['s'], shadows: ['keys.note'], on: () => U.roll.tool === 1, gen: () => ({}), run: () => { U.roll.tool = 1; } },
  // the other tools (0 draws, 1 selects, 2 makes a SUB): each a way to press on the notes, and what it does is a command below
  ...(/** @type {[string, number, string, string, string][]} */ ([['roll.brush', 3, S88L10n.t('command-roll-brush-label'), 'noteHit', S88L10n.t('command-roll-brush-tip')], ['roll.line', 8, S88L10n.t('command-roll-line-label'), 'noteSlide', S88L10n.t('command-roll-line-tip')], ['roll.eraser', 4, S88L10n.t('command-roll-eraser-label'), 'eraser', S88L10n.t('command-roll-eraser-tip')], ['roll.scissors', 5, S88L10n.t('command-roll-scissors-label'), 'noteSplit', S88L10n.t('command-roll-scissors-tip')],
    ['roll.glue', 6, S88L10n.t('command-roll-glue-label'), 'noteJoin', S88L10n.t('command-roll-glue-tip')], ['roll.loudness', 7, S88L10n.t('command-roll-loudness-label'), 'noteVelocity', S88L10n.t('command-roll-loudness-tip')]])).map(([id, v, label, icon, tip]) => /** @type {CommandSpec} */ ({ id, args: {}, label, short: label, icon, tip, on: () => U.roll.tool === v, gen: () => ({}), run: () => { U.roll.tool = v; } })),
  { id: 'roll.snap', args: { value: 'num' }, copyKeys: 'lt', icon: 'noteQuantise', when: (c, a) => a.value >= 0 && a.value <= 64, gen: (c, r) => ({ value: [0, 1, 2, 4, 16][rnd(r, 5)] }), run: (c, a) => { U.roll.snap = a.value; } },
  { id: 'pattern.launch', args: { i: 'int' }, copyKeys: 'l', noIcon: 'its label is the pattern', short: (c, a) => (c.tr.patterns[a.i] || {}).name, on: (c, a) => c.p === a.i, when: (c, a) => !!c.tr.patterns[a.i],
    tip: (c, a) => { const q = c.tr.patterns[a.i]; return q ? S88L10n.t('command-pattern-launch-tip', { name: String(q.name), len: String(q.len), value: (A.playing()) ? 'yes' : 'no' }) : ''; }, gen: (c, r) => ({ i: rnd(r, c.tr.patterns.length) }),
    run: (c, a) => { A.transport({ type: 'LAUNCH_PATTERN', t: c.t, p: a.i }); } },
  { id: 'pattern.new', args: {}, copyKeys: 'wlt', icon: 'plus', requires: ['patterns.room'], gen: () => ({}), run: c => E.addPattern(c.s, c.t, E.nextPatternName(c.tr), c.pat.len) },
  { id: 'pattern.dup', args: {}, copyKeys: 'wlt', icon: 'dup', requires: ['patterns.room'], gen: () => ({}), run: c => E.duplicatePattern(c.s, c.t, c.p) },
  { id: 'pattern.delete', args: {}, copyKeys: 'wlt', icon: 'trash', requires: ['patterns.more'], gen: () => ({}), run: c => E.deletePattern(c.s, c.t, c.p) },
  { id: 'pattern.put', args: { pattern: 'obj' }, copyKeys: 'lwt', icon: 'dup', when: (c, a) => !!a.pattern && Array.isArray(a.pattern.notes), gen: c => ({ pattern: O.clone(c.pat) }), run: (c, a) => { U.roll.sel = []; return [O.set(['tracks', c.t, 'patterns', c.p], { mangles: [], lanes: [], len: c.pat.len, ...O.clone(a.pattern), name: c.pat.name })]; } },
  { id: 'pattern.clear', args: {}, copyKeys: 'lt', icon: 'init', gen: () => ({}), run: c => { Host.say(S88L10n.t('ui-notes-cleared-name-notice', { name: String(c.pat.name) })); U.roll.sel = []; return E.clearPattern(c.s, c.t, c.p); } },
  { id: 'groove.save', args: {}, copyKeys: 'lt', icon: 'save', prompt: { title: S88L10n.t('ui-notes-save-groove-title'), text: S88L10n.t('ui-notes-a-name-for-this-groove-text'), value: c => c.pat.name }, gen: (c, r) => ({ value: 'G' + rnd(r, 99) }),
    run: (c, a) => L.saveUser('grooves', a.value, { name: a.value, mode: c.tr.mode, pattern: A.clone(c.pat) }).then(() => { Host.say(S88L10n.t('ui-notes-saved-groove-value-notice', { value: String(a.value) })); }) },
  // into THE LIBRARY (spec 50): this pattern, kept with the track's kind (a drum track's among the drum patterns, the
  // others among the themes), never under a factory pattern's name
  { id: 'library.keep', args: {}, copyKeys: 'ltw', icon: 'save', prompt: { title: S88L10n.t('ui-notes-keep-in-the-library-title'), text: S88L10n.t('ui-notes-a-name-for-this-pattern-text'), value: c => c.pat.name }, gen: (c, r) => ({ value: 'MINE ' + rnd(r, 99) }),
    when: c => c.tr.mode !== 4 && c.pat.notes.length > 0,
    run: (c, a) => { const name = String(a.value || '').toUpperCase().trim().slice(0, 32);
      if (!name || A.patternLibrary().some(r => r.src !== 'USER' && r.name === name)) { Host.say(name ? S88L10n.t('ui-notes-name-is-a-factory-pattern-s-notice', { name: String(name) }) : S88L10n.t('ui-notes-it-needs-a-name-notice')); return; }
      const mode = c.tr.mode === 3 ? 3 : c.tr.mode === 2 ? 1 : c.tr.mode;
      return L.saveUser('library', name, { name, mode, kind: mode === 3 ? 'DRUMS' : 'THEME', pattern: A.clone(c.pat) }).then(() => { Host.say(S88L10n.t('ui-notes-kept-name-in-the-library-notice', { name: String(name) })); }); } },
  { id: 'pattern.name', args: {}, copyKeys: 'lt', noIcon: 'text', value: { path: c => ['tracks', c.t, 'patterns', c.p, 'name'] }, gen: (c, r) => ({ value: 'P' + rnd(r, 99) }) },
  { id: 'pattern.len', args: {}, copyKeys: 'lLt', noIcon: 'a number', value: { path: c => ['tracks', c.t, 'patterns', c.p, 'len'], also: (c, a, v) => E.setPatternLength(c.s, c.t, c.p, v).slice(1) }, gen: (c, r) => ({ value: 1 + rnd(r, 64) }) },
  { id: 'pattern.double', args: {}, writes: ['tracks.*.patterns'], copyKeys: 'lLwt', icon: 'noteRepeat', when: c => c.pat.len <= 128, gen: () => ({}),
    run: c => { const ops = E.setPatternLength(c.s, c.t, c.p, c.pat.len * 2), d = O.applyAll(c.s, ops), l = /** @type {any} */ (c.pat).spans;
      if (l) ops.push(O.set(['tracks', c.t, 'patterns', c.p, 'spans'], l.concat(l.map((/** @type {any} */ q) => ({ ...q, s: q.s + c.pat.len }))))); // (the clips in it, twice too)
      return ops.concat(E.addNotes(d, c.t, c.p, c.pat.notes.filter(n => n.s < c.pat.len).map(n => /** @type {Note} */ (Object.assign({}, n, { s: n.s + c.pat.len, id: 0, lines: [] }))))); } },
  // a track's feel (the engine's humanize and groove, Mangles.cpp humanizeNote): HUMAN drifts each note's time and
  // velocity a little, the same on every play; GROOVE plays the whole track late (+) or early (-), half a step at most
  { id: 'track.human', args: {}, copyKeys: 'lLt', noIcon: 'a number',
    value: { path: c => ['tracks', c.t, 'human'], min: 0, max: 100, def: 0 }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'track.dynamics', args: {}, copyKeys: 'lLt', noIcon: 'a number',
    value: { path: c => ['tracks', c.t, 'dynamics'], min: 0, max: 200, def: 100 }, gen: (c, r) => ({ value: rnd(r, 201) }) },
  { id: 'track.groove', args: {}, copyKeys: 'lLt', noIcon: 'a number',
    value: { path: c => ['tracks', c.t, 'groove'], min: -100, max: 100, def: 0 }, gen: (c, r) => ({ value: rnd(r, 201) - 100 }) },
  { id: 'track.shuffle', args: {}, copyKeys: 'lLt', noIcon: 'a number',
    value: { path: c => ['tracks', c.t, 'shuffle'], min: 0, max: 100, def: 0 }, gen: (c, r) => ({ value: rnd(r, 101) }) },
  { id: 'track.div', args: {}, copyKeys: 'lLt', noIcon: 'a choice', value: { path: c => ['tracks', c.t, 'div'], choices: () => D.DIVS }, gen: (c, r) => ({ value: rnd(r, 5) }) },
  { id: 'notes.abc', args: {}, copyKeys: 'lst', icon: 'dup', requires: ['!drum'], gen: () => ({}),
    run: c => {
      const Abc = /** @type {any} */ (window).S88Abc;
      if (!Abc) return;
      const text = Abc.patternToAbc(c.pat, { bpm: c.s.bpm || 120, key: c.s.key || 0, minor: String(c.s.scale || '').toLowerCase().includes('min') || Number(c.s.scale) === 1 });
      if (M.clipboard && M.clipboard.set) M.clipboard.set(text);
      Host.say(S88L10n.t('ui-notes-copied-abc-2-2-notation-for-notice', { value: String((c.pat.name || 'pattern')) }));
    } },
  { id: 'notes.svg', args: {}, copyKeys: 'lst', icon: 'dup', requires: ['!drum'], gen: () => null,
    run: c => {
      const Abc = /** @type {any} */ (window).S88Abc;
      if (!Abc || !Host.exportFile) return;
      const text = Abc.patternToAbc(c.pat, { bpm: c.s.bpm || 120, key: c.s.key || 0, minor: String(c.s.scale || '').toLowerCase().includes('min') || Number(c.s.scale) === 1 });
      const svg = Abc.svgFile(text, { width: 900 });
      if (!svg) return;
      let bin = ''; for (const b of new TextEncoder().encode(svg)) bin += String.fromCharCode(b);
      Host.exportFile((c.pat.name || 'score').replace(/[^a-z0-9_-]/gi, '_') + '.svg', btoa(bin), 'image/svg+xml');
      Host.say(S88L10n.t('ui-notes-saved-the-score-as-svg-notice'));
    } },
  { id: 'roll.fold', args: { value: 'int' }, copyKeys: 'lL', icon: (c,a)=>foldChoices[a.value ?? foldMode()]?.icon || 'fold',
    tip:(c,a)=>D.FOLD_TIP[a.value ?? foldMode()], opts:()=>foldChoices, get:foldMode, gen: (c,r)=>({value:rnd(r,foldChoices.length)}),
    run:(c,a)=>{ if (!foldChoices[a.value]) return;
      U.roll.fold=a.value;
    } },
  { id: 'roll.chord', args: { value: 'int' }, copyKeys: 'ls', icon:(c,a)=>drawChoices[a.value ?? drawMode(c)]?.icon || 'chord',
    tip:(c,a)=>rollOptions(c)[a.value ?? drawMode(c)]?.tip || S88L10n.t('command-roll-chord-tip'), opts:rollOptions,
    get:drawMode, gen:(c,r)=>({value:c.mono?0:rnd(r,drawChoices.length)}),
    run:(c,a)=>{ if (drawChoices[a.value] && (!c.mono || !a.value)) { U.roll.chord=a.value; U.roll.tool=0; } } },
  { id: 'track.snap', place: 'tracks.@track.snap', toggles: true, args: {}, copyKeys: 'lt', icon: 'scale', on: c => !!c.tr.snap, gen: () => ({}), run: c => [O.set(['tracks', c.t, 'snap'], c.tr.snap ? 0 : 1)] },
  { id: 'notes.transpose', args: { d: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'wl', icon: (c, a) => a.d < 0 ? 'noteLower' : 'noteRaise', tip: (c, a) => S88L10n.t('command-notes-transpose-tip', { value: (hasSel(c)) ? 'yes' : 'no', value2: (a.d < 0) ? 'yes' : 'no' }), requires: ['!drum'], gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { const idx = hasSel(c) ? sel(c) : c.pat.notes.map((_, i) => i); if (!idx.length) Host.say(S88L10n.t('ui-notes-this-pattern-has-no-notes-notice')); return E.setNotes(c.s, c.t, c.p, idx, nt => ({ n: clamp(nt.n + a.d, 0, 127) })); } },
  // (a note keeps what it is given: slide, accent, its words; WORDS writes the syllables onto the notes added as
  // words.set does, one an onset, so a sung line is one command)
  { id: 'note.add', args: { mono: 'bool?', notes: 'list', words: 'str|list?' }, copyKeys: 'lt', icon: 'pencil',
    when: (c, a) => Array.isArray(a.notes) && a.notes.length > 0 && a.notes.every(n => n.s >= 0 && n.s < 256 && n.n >= 0 && n.n <= (c.drum ? M.padsOf(c.tr) - 1 : 127)) && !(a.words != null && c.drum),
    whyNot: (c, a) => a.words != null && c.drum ? S88L10n.t('command-note-add-why-1') : !Array.isArray(a.notes) || !a.notes.length ? S88L10n.t('command-note-add-why-2') : c.drum ? S88L10n.t('command-note-add-why-3', { value: String(M.padsOf(c.tr) - 1) }) : S88L10n.t('command-note-add-why-4'),
    spares: ['note.edit'], examples: [{ say: 'one note', args: { notes: [{ s: 0, n: 60, l: 4 }] } }],
    gen: (c, r) => { const s = rnd(r, c.pat.len), n = c.drum ? rnd(r, M.padsOf(c.tr)) : 36 + rnd(r, 48); return { notes: [{ s, n, l: 1 + rnd(r, 4) }], mono: c.mono }; },
    run: (c, a) => { const ops = a.mono ? E.removeNotes(c.s, c.t, c.p, c.pat.notes.map((q, i) => q.s === a.notes[0].s ? i : -1).filter(i => i >= 0)) : []; const d0 = ops.length ? O.applyAll(c.s, ops) : c.s;
      const add = E.addNotes(d0, c.t, c.p, a.notes.map((/** @type {Note} */ n) => newNote(n.s, n.n, noteFields(n)))), syl = sylsOf(a.words);
      // (one note at a time: the note drawn takes the word of the one it is drawn over)
      const word = a.mono && c.pat.notes.find(q => q.s === a.notes[0].s && (q.w || q.ph)), first = /** @type {any} */ (add[0])?.items?.[0];
      if (word && first && !first.w && !first.ph) for (const k of /** @type {const} */ (['w', 'ph'])) if (word[k]) first[k] = word[k];
      if (!syl.length) return ops.concat(add);
      // (the onsets the syllables reach: a note past the last keeps its own word)
      const n0 = d0.tracks[c.t].patterns[c.p].notes.length, d1 = O.applyAll(d0, add), tr = d1.tracks[c.t], pat = tr.patterns[c.p];
      const idxs = A.W.onsets(pat, a.notes.map((/** @type {Note} */ _, /** @type {number} */ k) => n0 + k)).slice(0, syl.length).flat();
      return ops.concat(add, A.W.write(Object.assign({}, c, { s: d1, tr, pat }), idxs, syl)); } },
  { id: 'note.chord', args: { l: 'num?', n: 'int', s: 'int', shape: 'str?', v: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'l', icon: 'chord', tip: S88L10n.t('command-note-chord-tip', { value: String(M.CHORDS.slice(1).join(', ')) }), when: (c, a) => !c.drum && a.s >= 0 && a.s < c.pat.len && M.CHORDS.includes(a.shape || 'TRIAD') && chordAt(c, a).length > 0,
    whyNot: (c, a) => c.drum ? S88L10n.t('command-note-chord-why-1') : !M.CHORDS.includes(a.shape || 'TRIAD') ? S88L10n.t('command-note-chord-why-2', { value: String(M.CHORDS.join(', ')) }) : S88L10n.t('command-note-chord-why-3'), gen: (c, r) => ({ s: rnd(r, c.pat.len), n: 48 + KS(c.s).key, shape: M.CHORDS[1 + rnd(r, M.CHORDS.length - 1)], l: 1 + rnd(r, 4) }),
    run: (c, a) => addAndSelect(c, chordAt(c, a).map(n => newNote(a.s, n, noteFields({ l: a.l ?? 4, v: a.v ?? 96 })))) },
  { id: 'note.remove', args: { i: 'int' }, copyKeys: 'lt', icon: 'eraser', when: (c, a) => !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length) } : null, run: (c, a) => { U.roll.sel = []; return E.removeNotes(c.s, c.t, c.p, [a.i]); } },
  { id: 'note.edit', args: { i: 'int', l: 'num?', n: 'int?', o: 'num?', s: 'int?' }, copyKeys: 'lt', icon: 'hand', when: (c, a) => !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length), s: rnd(r, c.pat.len), l: 1 + rnd(r, 4) } : null,
    run: (c, a) => { return E.setNote(c.s, c.t, c.p, a.i, fieldsGiven(c, { s: a.s, n: a.n, o: a.o, l: a.l })); } },
  { id: 'notes.erase', args: { idxs: 'list' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', icon: 'eraser', when: (c, a) => Array.isArray(a.idxs) && a.idxs.length > 0 && a.idxs.every((/** @type {number} */ i) => !!c.pat.notes[i]), gen: (c, r) => c.pat.notes.length ? { idxs: [rnd(r, c.pat.notes.length)] } : null,
    run: (c, a) => { const gone = [...new Set(/** @type {number[]} */ (a.idxs))]; return A.selectAfterEdit(c, E.removeNotes(c.s, c.t, c.p, gone), sel(c).filter(i => !gone.includes(i)).map(i => i - gone.filter(g => g < i).length)); } },
  { id: 'notes.set', args: { to: 'list' }, writes: ['tracks.*.patterns'], copyKeys: 'ltw', icon: 'noteVelocity', when: (c, a) => Array.isArray(a.to) && a.to.length > 0 && a.to.every((/** @type {any} */ x) => Array.isArray(x) && !!c.pat.notes[x[0]] && !!x[1] && typeof x[1] === 'object'), gen: (c, r) => c.pat.notes.length ? { to: [[rnd(r, c.pat.notes.length), { v: 1 + rnd(r, 127), o: rnd(r, 41) - 20 }]] } : null,
    run: (c, a) => a.to.flatMap((/** @type {[number, any]} */ [i, x]) => E.setNote(c.s, c.t, c.p, i, fieldsGiven(c, x))) },
  { id: 'notes.shape', args: { line: 'list', idxs: 'list?' }, writes: ['tracks.*.patterns'], copyKeys: 'ltw', icon: 'pencil', words: ['contour', 'reshape', 'curve', 'melody shape', 'rhythm first'],
    when: (c, a) => !c.drum && Array.isArray(a.line) && a.line.length > 0 && a.line.every((/** @type {any} */ q) => Array.isArray(q) && q[0] >= 0 && q[1] >= 0 && q[1] <= 127) && shaped(c.pat.notes, a.line, (_, n) => ({ n }), a.idxs).length > 0, gen: (c, r) => c.pat.notes.length && !c.drum ? { line: [[0, 48 + rnd(r, 12)], [c.pat.len / 2, 60 + rnd(r, 12)], [c.pat.len, 48 + rnd(r, 12)]] } : null,
    run: (c, a) => { const from = c.s.sections.slice(0, U.arrange?.at || 0).reduce((v, q) => v + q.bars * 16, 0); return shaped(c.pat.notes, a.line, (s, n) => A.lock.put(c.s, c.t, from + s, n), a.idxs).flatMap(([i, x]) => E.setNote(c.s, c.t, c.p, i, x)); } },
  { id: 'notes.put', args: { notes: 'list' }, writes: ['tracks.*.patterns'], copyKeys: 'ltw', icon: 'pencil', when: (c, a) => Array.isArray(a.notes) && a.notes.every((/** @type {any} */ n) => !!n && n.s >= 0 && n.s < 256 && n.n >= 0 && n.n <= 127), gen: (c, r) => ({ notes: c.pat.notes.filter(() => r() < 0.8).map(n => Object.assign({}, n)) }),
    run: (c, a) => { const ns = a.notes.map((/** @type {Note} */ n) => newNote(n.s, n.n, noteFields(n))); return O.equal(ns, c.pat.notes) ? [] : A.selectAfterEdit(c, [O.set(['tracks', c.t, 'patterns', c.p, 'notes'], ns)], []); } },
  { id: 'note.split', args: { i: 'int', at: 'num' }, writes: ['tracks.*.patterns'], copyKeys: 'ltw', icon: 'noteSplit', when: (c, a) => { const n = c.pat.notes[a.i], at = Math.round(a.at); return !c.drum && !!n && at > n.s && at < n.s + NL(n); }, gen: (c, r) => { const i = c.drum ? -1 : c.pat.notes.findIndex(n => NL(n) > 1); return i < 0 ? null : { i, at: c.pat.notes[i].s + 1 }; },
    run: (c, a) => { const n = c.pat.notes[a.i], at = Math.round(a.at); return E.setNote(c.s, c.t, c.p, a.i, { l: at - n.s }).concat(E.addNotes(c.s, c.t, c.p, [E.unsaid(/** @type {Note} */ (Object.assign({}, n, { s: at, l: n.s + NL(n) - at, id: 0, lines: [] })))])); } },
  { id: 'note.join', args: { i: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'ltw', icon: 'noteJoin', when: (c, a) => !c.drum && nextSame(c, a.i) >= 0, gen: c => { const i = c.drum ? -1 : c.pat.notes.findIndex((_, k) => nextSame(c, k) >= 0); return i < 0 ? null : { i }; },
    run: (c, a) => { const j = nextSame(c, a.i), n = c.pat.notes[a.i], q = c.pat.notes[j]; return A.selectAfterEdit(c, E.setNote(c.s, c.t, c.p, a.i, { l: Math.max(NL(n), q.s + NL(q) - n.s) }).concat(E.removeNotes(c.s, c.t, c.p, [j])), [a.i - (j < a.i ? 1 : 0)]); } },
  { id: 'sel.set', args: { add: 'bool?', idxs: 'list' }, copyKeys: 'lt', icon: 'noteSelect', gen: (c, r) => ({ idxs: c.pat.notes.map((_, i) => i).filter(() => r() < 0.4), add: r() < 0.3 }),
    run: (c, a) => { setSel(c, (a.add ? sel(c) : []).concat(a.idxs || [])); } },
  { id: 'sel.toggle', args: { i: 'int' }, copyKeys: 'lt', icon: 'noteSelect', when: (c, a) => !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length) } : null,
    run: (c, a) => { const s0 = sel(c); setSel(c, s0.includes(a.i) ? s0.filter(i => i !== a.i) : s0.concat(a.i)); } },
  { id: 'sel.all', args: {}, copyKeys: 'lt', icon: 'noteAll', keys: ['cmd+a'], gen: () => ({}), run: c => { setSel(c, c.pat.notes.map((_, i) => i)); } },
  { id: 'sel.none', needs: selNeeds, args: {}, shadows: ['aud.stop'], copyKeys: 'wlt', icon: 'noteNone', keys: ['esc'], requires: ['notes.sel'], gen: () => ({}), run: () => { U.roll.sel = []; } },
  { id: 'sel.nudge', needs: selNeeds, args: { dn: 'int?', ds: 'num?', exact: 'bool?', wrap: 'bool?' }, writes: ['tracks.*.patterns'], copyKeys: 'wl',
    icon: (c,a) => {
      if (!a.dn) return a.ds<0?'noteEarlier':'noteLater';
      if (c.drum) return a.dn<0?'left':'right';
      if (Math.abs(a.dn)===octaveOf(c)) return a.dn<0?'noteOctaveDown':'noteOctaveUp';
      return a.dn<0?'noteLower':'noteRaise';
    },
    keys: ['left', 'right', 'up', 'down', 'shift+left', 'shift+right', 'shift+up', 'shift+down'], requires: ['notes.sel'],
    keyArgs: (c, key) => { const big = /shift/.test(key), d = /left|down/.test(key) ? -1 : 1; return /left|right/.test(key) ? { ds: d * (big ? A.arrangeParts.stepsPerBar(c.tr.div) : 1) } : { dn: d * (big ? (c.drum ? 1 : octaveOf(c)) : 1) }; },
    tip: (c,a) => a.ds ? S88L10n.t('command-sel-nudge-tip', { value: String(Math.abs(a.ds)), value2: (Math.abs(a.ds)===1) ? 'yes' : 'no', value22: (a.ds<0) ? 'yes' : 'no' })
      : !a.dn ? S88L10n.t('command-sel-nudge-tip-2') : c.drum ? S88L10n.t('command-sel-nudge-tip-3', { value: (a.dn<0) ? 'yes' : 'no' })
      : S88L10n.t('command-sel-nudge-tip-4', { direction:a.dn<0?'down':'up', unit:Math.abs(a.dn)===octaveOf(c)?'octave':c.tr.snap?'scale':M.octave(c.s,c.tr)?'key':'semitone' }), gen: (c, r) => r() < 0.5 ? { ds: r() < 0.5 ? -1 : 1 } : { dn: r() < 0.5 ? -1 : 12 }, run: (c, a) => /** @type {RunnableCommand} */ (C.get('sel.move')).run(c, a) },
  { id: 'sel.move', needs: selNeeds, args: { dn: 'int', ds: 'num', exact: 'bool?', wrap: 'bool?' }, writes: ['tracks.*.patterns'], copyKeys: 'wl',
    icon: (c,a) => a.ds && !a.dn ? a.ds<0?'noteEarlier':'noteLater' : 'hand', requires: ['notes.sel'],
    tip: (c,a) => !a.dn && Math.abs(a.ds)===A.arrangeParts.stepsPerBar(c.tr.div)/4
      ? S88L10n.t('command-sel-move-tip', { value: (a.ds<0) ? 'yes' : 'no', value2: String(Math.abs(a.ds)) }) : S88L10n.t('command-sel-move-tip-2'), gen: (c, r) => ({ ds: rnd(r, 5) - 2, dn: rnd(r, 5) - 2 }),
    run: (c, a) => { const idx = sel(c), whole = Number.isInteger(a.ds || 0), at = (/** @type {Note} */ n) => whole ? n.s : noteAt(n), ns = idx.map(i => c.pat.notes[i]);
      const room = Math.min(...ns.map(n => rowLength(c, movedNote(c, n, { ...a, ds: 0 }).n) - (whole ? 1 : 0.01) - at(n))), ds = a.wrap ? a.ds || 0 : clamp(a.ds || 0, -Math.min(...ns.map(at)), Math.max(0, room)); // Hidden notes must not pull a pitch edit backwards.
      return E.setNotes(c.s, c.t, c.p, idx, nt => movedNote(c, nt, { ...a, ds })); } },
  { id: 'sel.copyTo', needs: selNeeds, args: { dn: 'int', ds: 'num', exact: 'bool?' }, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'noteCopy', requires: ['notes.sel'], gen: (c, r) => ({ ds: rnd(r, 5) - 2, dn: rnd(r, 5) - 2 }),
    run: (c, a) => addAndSelect(c, sel(c).map(i => c.pat.notes[i]).map(n => /** @type {Note} */ (Object.assign({}, n, movedNote(c, n, a), { id: 0, lines: [] }))).filter(n => n.s >= 0 && n.s < rowLength(c, n.n))) },
  { id: 'sel.stretch', needs: selNeeds, args: { dl: 'num' }, writes: ['tracks.*.patterns'], whyNot: c => c.drum ? S88L10n.t('command-sel-stretch-why-1') : S88L10n.t('command-sel-stretch-why-2'), copyKeys: 'lt', icon: 'noteLengthen', requires: ['notes.sel', '!drum'], gen: (c, r) => ({ dl: r() }),
    run: (c, a) => setSelNotes(c, nt => ({ l: Math.max(0.1, Math.round((NL(nt) + a.dl) * 100) / 100) })) },
  { id: 'sel.length', needs: selNeeds, args: { dl: 'int' }, writes: ['tracks.*.patterns'], whyNot: c => c.drum ? S88L10n.t('command-sel-length-why-1') : S88L10n.t('command-sel-length-why-2'), label: (c,a) => a.dl<0?S88L10n.t('command-sel-length-label'):a.dl>0?S88L10n.t('command-sel-length-label-2'):S88L10n.t('command-sel-length-label-3'),
    icon: (c,a) => a.dl<0?'noteShorten':'noteLengthen', requires: ['notes.sel', '!drum'], tip: (c,a) => S88L10n.t('command-sel-length-tip', { value: String(a.dl<0?S88L10n.t('ui-notes-shorten-tip'):a.dl>0?S88L10n.t('ui-notes-lengthen-tip'):S88L10n.t('ui-notes-change-the-length-of-tip')) }), gen: (c, r) => ({ dl: rnd(r, 5) - 2 }), run: (c, a) => setSelNotes(c, nt => ({ l: Math.max(1, nt.l + (a.dl || 0)) })) },
  { id: 'sel.velocity', needs: selNeeds, args: { v: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'noteVelocity', requires: ['notes.sel'], gen: (c, r) => ({ v: 1 + rnd(r, 127) }), run: (c, a) => setSelNotes(c, () => ({ v: clamp(Math.round(a.v), 1, 127) })) },
  { id: 'sel.delete', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'trash', keys: ['backspace', 'delete'], requires: ['notes.sel'], gen: () => ({}), run: c => A.selectAfterEdit(c, E.removeNotes(c.s, c.t, c.p, sel(c)), []) },
  { id: 'sel.copy', needs: selNeeds, args: {}, copyKeys: 'wlt', icon: 'noteCopy', keys: ['cmd+c'], requires: ['notes.sel'], gen: () => ({}), run: c => { const ns = sel(c).map(i => c.pat.notes[i]), s0 = Math.min(...ns.map(n => n.s)); U.roll.clip = { notes: ns.map(n => Object.assign({}, n, { s: n.s - s0 })), span: Math.max(...ns.map(n => n.s + NL(n))) - s0, drum: c.drum }; Host.say(S88L10n.t('ui-notes-copied-length-value-yes-note-no-notice', { length: String(ns.length), value: (ns.length===1) ? 'yes' : 'no' })); } },
  { id: 'sel.cut', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'noteCut', keys: ['cmd+x'], requires: ['notes.sel'], gen: () => ({}), run: c => { /** @type {RunnableCommand} */ (C.get('sel.copy')).run(c, {}); return /** @type {RunnableCommand} */ (C.get('sel.delete')).run(c, {}); } },
  { id: 'sel.paste', needs: c => U.roll.clip && U.roll.clip.drum === c.drum ? null : selNeeds(c) || (hasSel(c) ? ['sel.copy', {}] : null), args: { at: 'num?' }, whyNot: pasteProblem, copyKeys: 'l', icon: 'notePaste', keys: ['cmd+v'], when: (c, a) => !pasteProblem(c, a), tip: (c, a) => pasteProblem(c, a) || a.at != null && S88L10n.t('command-sel-paste-tip', { value: String((Math.floor(a.at) + 1)) }) || A.pasteStatus(c), gen: () => ({}),
    run: (c, a) => { const cl = U.roll.clip, at = pasteStep(c, a.at);
      const notes = /** @type {NonNullable<typeof cl>} */ (cl).notes.map(n => Object.assign({}, n, { s: at + n.s })).filter(n => n.s < rowLength(c,n.n)); return addAndSelect(c, notes); } },
  { id: 'sel.dup', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'noteRepeat', keys: ['cmd+d'], requires: ['notes.sel'], gen: () => ({}),
    run: c => { const ns = sel(c).map(i => c.pat.notes[i]), s0 = Math.min(...ns.map(n => n.s)), span = Math.ceil(Math.max(...ns.map(n => n.s + NL(n))) - s0); const by = (/** @type {number} */ d) => ns.map(n => /** @type {Note} */ (Object.assign({}, n, { s: n.s + d, id: 0, lines: [] }))).filter(n => n.s < rowLength(c,n.n)), after = by(span); return addAndSelect(c, after.length ? after : by(1)); } },
  { id: 'sel.flip', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'wl', icon: 'noteFlip', requires: ['notes.sel'], tip: c => c.drum ? S88L10n.t('command-sel-flip-tip') : S88L10n.t('command-sel-flip-tip-2'), gen: () => ({}),
    run: c => { const ns = sel(c).map(i => c.pat.notes[i]), lo0 = Math.min(...ns.map(n => n.n)), hi0 = Math.max(...ns.map(n => n.n)); return setSelNotes(c, nt => ({ n: c.drum ? clamp(hi0 + lo0 - nt.n, 0, M.padsOf(c.tr) - 1) : clamp(c.tr.snap ? M.snapToScale(hi0 + lo0 - nt.n, KS(c.s), c.tr) : hi0 + lo0 - nt.n, 0, 127) })); } },
  { id: 'sel.reverse', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'noteReverse', requires: ['notes.sel'], gen: () => ({}),
    run: c => { const ns = sel(c).map(i => c.pat.notes[i]), s0 = Math.min(...ns.map(n => n.s)), e0 = Math.max(...ns.map(n => n.s + Math.max(1, Math.round(NL(n))))); return setSelNotes(c, nt => ({ s: clamp(s0 + e0 - nt.s - Math.max(1, Math.round(NL(nt))), 0, c.pat.len - 1) })); } },
  { id: 'sel.quantize', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'noteQuantise', requires: ['notes.sel'], gen: () => ({}), run: c => setSelNotes(c, nt => ({ o: 0, l: Math.max(1, Math.round(NL(nt))) })) },
  { id: 'sel.humanize', needs: selNeeds, args: { amount: 'int?', seed: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'wlt', icon: 'hand', requires: ['notes.sel'], gen: (c, r) => ({ seed: 1 + rnd(r, 999), amount: 5 + rnd(r, 40) }),
    run: (c, a) => { const R = prng(a.seed || 1), amt = clamp(a.amount ?? 28, 0, 50); return setSelNotes(c, nt => { const o = Math.round((R() * 2 - 1) * amt), v = Math.round((R() * 2 - 1) * amt / 2); return { o: nt.s ? o : Math.abs(o), v: clamp((nt.v ?? 100) + v, 1, 127) }; }); } },
  { id: 'sel.legato', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], whyNot: c => c.drum ? S88L10n.t('command-sel-legato-why-1') : S88L10n.t('command-sel-legato-why-2'), copyKeys: 'lt', icon: 'noteTie', requires: ['notes.sel', '!drum'], gen: () => ({}),
    run: c => { const at = sel(c).map(i => c.pat.notes[i].s); return setSelNotes(c, nt => ({ l: Math.max(1, Math.min(c.pat.len, ...at.filter(s => s > nt.s)) - nt.s) })); } },
  { id: 'sel.time', needs: selNeeds, args: { by: 'num', from: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'wt', label: (c, a) => a.by < 1 ? S88L10n.t('command-sel-time-label') : S88L10n.t('command-sel-time-label-2'), icon: (c, a) => a.by < 1 ? 'noteShorten' : 'noteLengthen', requires: ['notes.sel'], when: (c, a) => hasSel(c) && a.by > 0 && a.by <= 8, gen: (c, r) => ({ by: r() < 0.5 ? 0.5 : 2 }),
    run: (c, a) => { const from = a.from ?? Math.min(...sel(c).map(i => c.pat.notes[i].s)); return setSelNotes(c, nt => { const end = rowLength(c, nt.n), s = clamp(Math.round(from + (nt.s - from) * a.by), 0, end - 1); return c.drum ? { s } : { s, l: clamp(Math.round(NL(nt) * a.by), 1, Math.max(1, end - s)) }; }); } },
  { id: 'sel.field', needs: selNeeds, args: { k: 'str', value: 'int' }, copyKeys: 'wl', noIcon: 'a field', when: (c, a) => hasSel(c) && ['v', 'p', 'c', 'r', 'g', 'a', 'rv', 'f', 'j'].includes(a.k), tip: (c, a) => /** @type {Record<string, string>} */ ({ v: S88L10n.t('command-sel-field-tip'), p: S88L10n.t('command-sel-field-tip-2'), c: S88L10n.t('command-sel-field-tip-3'), r: S88L10n.t('command-sel-field-tip-4'), g: S88L10n.t('command-sel-field-tip-5'), a: S88L10n.t('command-sel-field-tip-6'), rv: S88L10n.t('command-sel-field-tip-7'), j: S88L10n.t('command-sel-field-tip-8') })[a.k] || '',
    gen: (c, r) => { const k = ['v', 'p', 'c', 'r', 'g', 'a', 'rv', 'f', 'j'][rnd(r, 9)]; return { k, value: { v: 1 + rnd(r, 127), p: rnd(r, 101), c: rnd(r, 6), r: 1 + rnd(r, 8), g: rnd(r, 2), a: rnd(r, 2), rv: rnd(r, 128), f: rnd(r, 61), j: rnd(r, 16) }[k] }; },
    run: (c, a) => setSelNotes(c, () => ({ [a.k]: a.k === 'rv' ? clamp(Math.round(a.value), 0, 127) : a.k === 'f' ? clamp(a.value, 0, 60) : a.k === 'j' ? clamp(Math.round(a.value), 0, 15) : a.value })) },
  { id: 'rhythm.make', args: { a: 'str?', b: 'str?', n: 'int?', pad: 'int?', x: 'num', y: 'num?', z: 'num?' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', icon: 'steps',
    when: (c, a) => Number.isFinite(a.x) && !rhythmProblem(c, a), whyNot: rhythmProblem,

    gen: (c, r) => ({ x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => rhythmWrite(c, a, [clamp(a.x, 0, 127), clamp(a.y || 0, 0, 127), ((a.z || 0) % 128 + 128) % 128]) },
  { id: 'rhythm.path', args: { places: 'list?', sweep: 'bool?', n: 'int?', pad: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.sweep ? S88L10n.t('command-rhythm-path-label') : S88L10n.t('command-rhythm-path-label-2'), short: (c, a) => a.sweep ? S88L10n.t('command-rhythm-path-short') : S88L10n.t('command-rhythm-path-short-2'), icon: (c, a) => a.sweep ? 'loop' : 'rec',
    when: (c, a) => !rhythmPathProblem(c, a) && (!!a.sweep || (Array.isArray(a.places) && a.places.length >= 2)), whyNot: (c, a) => rhythmPathProblem(c, a) || S88L10n.t('command-rhythm-path-why-1'),
    tip: (c, a) => a.sweep ? S88L10n.t('command-rhythm-path-tip') : S88L10n.t('command-rhythm-path-tip-2'),
    gen: (c, r) => ({ sweep: true, pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => {
      const row = rhythmRow(c, a), bar = barOf(c), L = rowLength(c, row), grow = c.drum && L < 2 * bar, B = grow ? 4 : Math.floor(L / bar), q = { n: bar, a: 'METRIC', b: 'SYNC' };
      /** @type {number[][]} */ let at;
      if (a.sweep) { const p0 = A.rhythmPlace(c, a).at, to = p0[0] < 64 ? 127 : Math.round(127 / bar); at = Array.from({ length: B }, (_, k) => [Math.round(p0[0] + (to - p0[0]) * k / (B - 1)), p0[1], p0[2]]); }
      else { let tt = 0; const g = /** @type {any[]} */ (a.places).filter(x => x && typeof x === 'object').map((x, i) => { tt = x.t != null ? +x.t : tt + (i ? +x.time || 0 : 0); return { p: [+x.x || 0, +x.y || 0, +x.z || 0], t: tt }; });
        const t0 = g[0].t, span = Math.max(1, g[g.length - 1].t - t0);
        at = Array.from({ length: B }, (_, k) => { const w = t0 + span * k / Math.max(1, B - 1); let j = 0; while (j < g.length - 2 && g[j + 1].t < w) ++j; const f = clamp((w - g[j].t) / Math.max(1, g[j + 1].t - g[j].t), 0, 1); return g[j].p.map((v, ax) => Math.round(v + (g[j + 1].p[ax] - v) * f)); }); }
      const hits = at.flatMap((p, k) => RH.read(q, [clamp(p[0], 0, 127), clamp(p[1], 0, 127), ((p[2] % 128) + 128) % 128]).map(h => h + k * bar));
      const ops0 = grow ? E.setPadLength(c.s, c.t, c.p, row, B * bar) : [], d1 = O.applyAll(c.s, ops0);
      const old = c.pat.notes.map((x, i) => x.n === row && x.s < B * bar ? i : -1).filter(i => i >= 0), rm = E.removeNotes(d1, c.t, c.p, old), d2 = O.applyAll(d1, rm);
      U.roll.sel = []; Host.say(S88L10n.t('ui-notes-value-hits-of-bar-notice', { value: String(S88L10n.t('ui-notes-value-yes-swept-no-bar-by-notice', { value: (a.sweep) ? 'yes' : 'no', value2: String(at.map(p => RH.density(p[0], bar)).join(', ')) })), bar: String(bar) }));
      return ops0.concat(rm, E.addNotes(d2, c.t, c.p, hits.map(st => newNote(st, row, { v: 100 })))); } },
  { id: 'rhythm.density', args: { a: 'str?', b: 'str?', d: 'int', n: 'int?', pad: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.d < 0 ? S88L10n.t('command-rhythm-density-label') : S88L10n.t('command-rhythm-density-label-2'), icon: (c, a) => a.d < 0 ? 'down' : 'up',
    when: (c, a) => !rhythmProblem(c, a) && (a.d < 0 ? rowHits(c, rhythmRow(c, a)).length > 0 : rowHits(c, rhythmRow(c, a)).length < rhythmCube(c, a).n),
    whyNot: (c, a) => rhythmProblem(c, a) || (a.d < 0 ? S88L10n.t('command-rhythm-density-why-1') : S88L10n.t('command-rhythm-density-why-2')),
    tip: (c, a) => S88L10n.t('command-rhythm-density-tip', { value: (a.d < 0) ? 'yes' : 'no' }),
    gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1, pad: rnd(r, M.padsOf(c.tr)) }),
    run: (c, a) => { const pl = A.rhythmPlace(c, a), d = clamp(RH.density(pl.at[0], pl.n) + (a.d < 0 ? -1 : 1), 0, pl.n); return rhythmWrite(c, a, [d * 127 / pl.n, pl.at[1], pl.at[2]]); } },
  { id: 'rhythm.feel', args: { a: 'str', b: 'str?', f: 'int?' }, writes: ['tracks.*.patterns'], label: (c, a) => a.b && a.b !== a.a && a.f ? S88L10n.t('command-rhythm-feel-label', { a: String(a.a), b: String(a.b) }) : S88L10n.t('command-rhythm-feel-label-2', { value: String((a.a || '')) }), icon: 'hand',
    when: (c, a) => RH.FEELS.includes(a.a) && (a.b == null || RH.FEELS.includes(a.b)) && c.pat.notes.length > 0,
    whyNot: (c, a) => !RH.FEELS.includes(a.a) || (a.b != null && !RH.FEELS.includes(a.b)) ? S88L10n.t('command-rhythm-feel-why-1', { value: String(RH.FEELS.join(', ')) }) : S88L10n.t('command-rhythm-feel-why-2'),
    tip: (c, a) => S88L10n.t('command-rhythm-feel-tip', { value: String(a.b && a.b !== a.a ? ', ' + (a.f || 0) + '% from ' + a.a + ' to ' + a.b : ', ' + (a.a || '')) }),
    gen: (c, r) => ({ a: RH.FEELS[rnd(r, RH.FEELS.length)], b: RH.FEELS[rnd(r, RH.FEELS.length)], f: rnd(r, 101) }),
    run: (c, a) => { const by = /** @type {Record<number, ReturnType<S88RhythmApi['feel']>>} */ ({});
      return E.setNotes(c.s, c.t, c.p, c.pat.notes.map((_, i) => i), q => { const n = rowLength(c, q.n), k = by[n] || (by[n] = RH.feel(a.a, a.b || a.a, (a.f || 0) / 100, n)), f = RH.feelNote(k, Math.round(q.s), q.a); return { o: f.o, v: f.v }; }); } },
  { id: 'track.clock', args: {}, copyKeys: 'lt', noIcon: 'a choice',
    value: { path: c => ['tracks', c.t, 'clock'], choices: () => ['RESET', 'FREE'], show: v => v === 'FREE' ? 1 : 0, unshow: i => i ? 'FREE' : 'RESET' }, gen: (c, r) => ({ value: rnd(r, 2) ? 'FREE' : 'RESET' }) },
  { id:'drum.length', args:{pad:'int',value:'int'}, copyKeys: 'lt', icon:'steps',
    when:(c,a)=>c.drum && a.pad>=0 && a.pad<M.padsOf(c.tr) && a.value>=0 && a.value<=256,

    gen:(c,r)=>({pad: rnd(r, M.padsOf(c.tr)),value:rnd(r,257)}),
    run:(c,a)=>E.setPadLength(c.s,c.t,c.p,a.pad,a.value) },
  { id: 'drum.hit',
    whyNot: c => /** @type {any} */ (window).S88L10n.t(c.drum ? 'macro-hit-outside' : 'macro-kit'),
    args: { a: 'int?', f: 'int?', on: 'bool?', pad: 'int', s: 'int', v: 'int?' }, copyKeys: 'lt', icon: 'noteHit', when: (c, a) => c.drum && a.s >= 0 && a.s < E.padLength(c.pat,a.pad) && a.pad >= 0 && a.pad < M.padsOf(c.tr), gen: (c, r) => { const pad=rnd(r,M.padsOf(c.tr)); return {s:rnd(r,E.padLength(c.pat,pad)),pad}; },
    run: (c, a) => { const i = c.pat.notes.findIndex(n => n.n === a.pad && n.s === a.s), has = i >= 0, x = fieldsGiven(c, { a: a.a, f: a.f, v: a.v }); A.selectPad(a.pad); if (!(a.on ?? !has)) { U.roll.sel = []; return has ? E.removeNotes(c.s, c.t, c.p, [i]) : []; } return has ? E.setNote(c.s, c.t, c.p, i, x) : E.addNotes(c.s, c.t, c.p, [newNote(a.s, a.pad, { v: 100, ...x })]); } },
  { id: 'drum.fill', args: { pad: 'int', every: 'int', from: 'int?', v: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'l', icon: 'noteRepeat', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr) && a.every >= 1, tip: (c, a) => S88L10n.t('command-drum-fill-tip', { value: String((a.every || 1)) }), gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)), every: [1, 2, 4, 8][rnd(r, 4)] }),
    run: (c, a) => { const hits = []; for (let s = a.from || 0; s < E.padLength(c.pat, a.pad); s += a.every) hits.push(newNote(s, a.pad, { v: a.v ? clamp(a.v, 1, 127) : a.every > 2 || s % 4 === 0 ? 110 : s % 2 === 0 ? 86 : 68 })); return rowWrite(c, a.pad, hits); } },
  { id: 'drum.euclid', args: { hits: 'int', pad: 'int', turn: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', icon: 'steps', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr) && a.hits >= 0 && a.hits <= E.padLength(c.pat, a.pad), whyNot: (c, a) => c.drum ? S88L10n.t('command-drum-euclid-why-1', { value: String(E.padLength(c.pat, a.pad)) }) : '', gen: (c, r) => { const pad = rnd(r, M.padsOf(c.tr)); return { pad, hits: 1 + rnd(r, Math.min(9, E.padLength(c.pat, pad))) }; },
    run: (c, a) => rowWrite(c, a.pad, RH.euclid(E.padLength(c.pat, a.pad), a.hits, a.turn || 0).map((/** @type {number} */ s) => newNote(s, a.pad, { v: s % 4 ? 92 : 114 }))) },
  { id: 'drum.clear', args: { pad: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'lwt', icon: 'eraser', when: (c, a) => c.drum && c.pat.notes.some(n => n.n === a.pad), gen: c => c.drum && c.pat.notes.length ? { pad: c.pat.notes[0].n } : null,
    run: (c, a) => A.selectAfterEdit(c, E.removeNotes(c.s, c.t, c.p, c.pat.notes.map((n, i) => n.n === a.pad ? i : -1).filter(i => i >= 0)), []) },
  { id: 'drum.shift', args: { pad: 'int', by: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'lwt', icon: (c, a) => a.by < 0 ? 'noteEarlier' : 'noteLater', when: (c, a) => c.drum && c.pat.notes.some(n => n.n === a.pad), gen: (c, r) => c.drum && c.pat.notes.length ? { pad: c.pat.notes[0].n, by: r() < 0.5 ? -1 : 1 } : null,
    run: (c, a) => { const len = E.padLength(c.pat, a.pad); return E.setNotes(c.s, c.t, c.p, c.pat.notes.map((n, i) => n.n === a.pad && n.s < len ? i : -1).filter(i => i >= 0), n => ({ s: (((n.s + a.by) % len) + len) % len })); } },
  { id: 'drum.accent', needs: dNeeds, args: { pad: 'int', s: 'int' }, copyKeys: 'lt', icon: 'noteAccent', when: (c, a) => c.drum && c.pat.notes.some(n => n.n === a.pad && n.s === a.s), gen: (c, r) => { const h = c.pat.notes[rnd(r, c.pat.notes.length)]; return h ? { s: h.s, pad: h.n } : null; },
    run: (c, a) => { const i = c.pat.notes.findIndex(n => n.n === a.pad && n.s === a.s); return E.setNote(c.s, c.t, c.p, i, { a: c.pat.notes[i].a ? 0 : 1 }); } },
  { id: 'drum.velocity', needs: dNeeds, args: { i: 'int', v: 'int' }, copyKeys: 'lt', icon: 'noteVelocity', when: (c, a) => c.drum && !!c.pat.notes[a.i], gen: (c, r) => c.pat.notes.length ? { i: rnd(r, c.pat.notes.length), v: 1 + rnd(r, 127) } : null, run: (c, a) => E.setNote(c.s, c.t, c.p, a.i, { v: clamp(Math.round(a.v), 1, 127) }) },
  { id: 'drum.accentStep', needs: dNeeds, args: { on: 'bool?', s: 'int' }, copyKeys: 'lt', icon: 'noteAccentAll', when: (c, a) => c.drum && c.pat.notes.some(n => n.s === a.s && n.s<E.padLength(c.pat,n.n)), gen: (c, r) => { const h = c.pat.notes[rnd(r, c.pat.notes.length)]; return h ? { s: h.s } : null; },
    run: (c, a) => { const on = c.pat.notes.map((n, i) => n.s === a.s && n.s<E.padLength(c.pat,n.n) ? i : -1).filter(i => i >= 0), v = a.on ?? !on.every(i => c.pat.notes[i].a) ? 1 : 0; return E.setNotes(c.s, c.t, c.p, on, () => ({ a: v })); } },
  { id: 'drum.pad', args: { pad: 'int', tap: 'bool', vel: 'int?' }, copyKeys: 'l', icon: (c,a)=>A.drumFace(c.tr,a?.pad).icon || 'mDRUMS', when: (c, a) => c.drum && a.pad >= 0 && a.pad < M.padsOf(c.tr), tip: (c, a) => S88L10n.t('command-drum-pad-tip', { name: String(((c.tr.kit || [])[a.pad] || {}).name) }), gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)), tap: true }),
    run: (c, a) => { A.selectPad(a.pad); if (a.on !== false) M.liveNoteOn(c.t, 36 + a.pad, a.vel ?? 110); if (a.tap || a.on === false) M.liveNoteOff(c.t, 36 + a.pad); } },
  { id: 'drum.sound', args: { pad: 'int' }, copyKeys: 'lt', icon: 'pSound', requires: ['drum'], gen: (c, r) => ({ pad: rnd(r, M.padsOf(c.tr)) }), run: (c, a) => { A.selectPad(a.pad); Host.go('sound'); } },
  { id: 'step.pitch', args: { n: 'int', s: 'int' }, copyKeys: 'lt', icon: 'piano', when: (c, a) => c.mono && a.s >= 0 && a.s < c.pat.len, gen: (c, r) => ({ s: rnd(r, c.pat.len), n: 24 + rnd(r, 60) }),
    run: (c, a) => { const i = c.pat.notes.findIndex(q => q.s === a.s), n = clamp(a.n, 24, 84); if (i < 0) return E.addNotes(c.s, c.t, c.p, [newNote(a.s, n)]); return c.pat.notes[i].n === n ? [] : E.setNote(c.s, c.t, c.p, i, { n }); } },
  { id: 'step.velocity', args: { s: 'int', v: 'int' }, copyKeys: 'lwt', icon: 'noteVelocity', when: (c, a) => c.mono && c.pat.notes.some(q => q.s === a.s) && a.v >= 1 && a.v <= 127, gen: (c, r) => { const q = c.pat.notes[rnd(r, c.pat.notes.length)]; return q ? { s: q.s, v: 1 + rnd(r, 127) } : null; },
    run: (c, a) => { const i = c.pat.notes.findIndex(q => q.s === a.s); return c.pat.notes[i].v === a.v ? [] : E.setNote(c.s, c.t, c.p, i, { v: a.v }); } },
  ...[['gate', S88L10n.t('ui-notes-gate-label'), 'steps', S88L10n.t('ui-notes-play-or-rest-the-step-tip')], ['tie', S88L10n.t('ui-notes-tie-label'), 'noteTie', S88L10n.t('ui-notes-tie-the-step-into-the-next-tip')], ['slide', S88L10n.t('ui-notes-slide-label'), 'noteSlide', S88L10n.t('ui-notes-glide-into-this-note-from-the-tip')], ['accent', S88L10n.t('ui-notes-accent-label'), 'noteAccent', S88L10n.t('ui-notes-play-this-step-louder-with-a-tip')]].map(([k, label, icon, tip]) => /** @type {CommandSpec} */ ({
    id: 'step.' + k, args: { s: 'int' }, label: S88L10n.t('ui-notes-step-label-label', { label: String(label) }), icon, tip, when: (c, a) => c.mono && a.s >= 0 && a.s < c.pat.len, gen: (c, r) => ({ s: rnd(r, c.pat.len) }),
    run: (c, a) => {
      const i = c.pat.notes.findIndex(q => q.s === a.s), pv = c.pat.notes.filter(q => q.s < a.s).sort((x, y) => y.s - x.s)[0];
      if (k === 'gate') return i >= 0 ? E.removeNotes(c.s, c.t, c.p, [i]) : E.addNotes(c.s, c.t, c.p, [newNote(a.s, pv ? pv.n : 36 + KS(c.s).key)]);
      if (i < 0) return E.addNotes(c.s, c.t, c.p, [newNote(a.s, 36 + KS(c.s).key, k === 'tie' ? { l: 2 } : k === 'slide' ? { g: 1 } : { a: 1 })]);
      const nt = c.pat.notes[i];
      return E.setNote(c.s, c.t, c.p, i, k === 'tie' ? { l: NL(nt) > 1 ? 1 : 2 } : k === 'slide' ? { g: nt.g ? 0 : 1 } : { a: nt.a ? 0 : 1 });
    } })),
  { id: 'lane.add', args: { dst: 'str' },
    whyNot: (c, a) => laneDsts(c).includes(a.dst) ? S88L10n.t('command-lane-add-why-1') : S88L10n.t('command-lane-add-why-2', { value: String((a.dst || 'nothing')) }),
    label: (c, a) => dstLabel(c, a.dst), icon: 'plus', when: (c, a) => laneDsts(c).includes(a.dst) && c.pat.lanes.length < 32, tip: (c, a) => S88L10n.t('command-lane-add-tip', { value: String(dstLabel(c, a.dst)) }), gen: (c, r) => { const d = laneDsts(c); return { dst: d[rnd(r, d.length)] }; },
    run: (c, a) => { U.roll.lane = c.pat.lanes.length; return E.addLane(c.s, c.t, c.p, a.dst); } },
  { id: 'lane.draw', args: { dst: 'str', vals: 'list?', points: 'list?' }, copyKeys: 'lt', icon: 'pencil', when: (c, a) => !!(a.vals || a.points) && (c.pat.lanes.some(l => l.dst === a.dst) || c.pat.lanes.length < 32), whyNot: (c, a) => a.vals || a.points ? S88L10n.t('command-lane-draw-why-1') : S88L10n.t('command-lane-draw-why-2'), gen: (c, r) => { const d = laneDsts(c); return { dst: d[rnd(r, d.length)], vals: Array.from({ length: c.pat.len }, () => rnd(r, 128)) }; },
    run: (c, a) => { const j = c.pat.lanes.findIndex(l => l.dst === a.dst), l = c.pat.lanes[j], v = (a.points || a.vals).map((/** @type {number} */ x) => clamp(Math.round(x), -1, 127));
      if (l && !a.points) return E.setLaneVals(c.s, c.t, c.p, j, v);
      const n = a.points ? E.sketchLane(l || { dst: a.dst }, v) : { dst: a.dst, shape: 'GLIDE', intensity: 100, on: 1, play: 'LOOP', vals: v }; return [l ? O.set(LP(c).concat(j), n) : O.insert(LP(c), c.pat.lanes.length, n)]; } },
  { id: 'lane.remove', args: { j: 'int' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => !!c.pat.lanes[a.j], gen: laneArgs, run: (c, a) => { U.roll.lane = -1; return [O.remove(LP(c), a.j)]; } },
  { id: 'lane.dst', args: { dst: 'str', j: 'int' }, copyKeys: 'lt', noIcon: 'a choice', when: (c, a) => !!c.pat.lanes[a.j], gen: (c, r) => { const x = laneArgs(c, r); if (!x) return null; const d = laneDsts(c); return Object.assign(x, { dst: d[rnd(r, d.length)] }); },
    run: (c, a) => c.pat.lanes[a.j].dst === a.dst ? [] : [O.set(LP(c).concat(a.j, 'dst'), a.dst)] },
  { id:'lane.length', args:{j:'int',value:'int'}, copyKeys: 'lt', noIcon:'a number',

    when:(c,a)=>!!c.pat.lanes[a.j] && Number.isInteger(a.value) && a.value>=0 && a.value<=256,
    get:(c,a)=>c.pat.lanes[a.j]?.steps||0, range:{min:0,max:256,step:1,def:0},
    gen:(c,r)=>c.pat.lanes.length?{j:rnd(r,c.pat.lanes.length),value:rnd(r,257)}:null,
    run:(c,a)=>E.setLaneLength(c.s,c.t,c.p,a.j,a.value) },
  { id: 'lane.play', args: { j: 'int', v: 'int' }, copyKeys: 'l', icon: (c,a)=>['laneLoop','laneOnce','laneBounce'][a.v] || 'laneLoop', short: (c, a) => [S88L10n.t('command-lane-play-short'), S88L10n.t('command-lane-play-short-2'), S88L10n.t('command-lane-play-short-3')][a.v], on: (c, a) => !!c.pat.lanes[a.j] && (c.pat.lanes[a.j].play || 'LOOP') === PLAY[a.v], when: (c, a) => !!c.pat.lanes[a.j] && Number.isInteger(a.v) && !!PLAY[a.v],
    tip: (c, a) => [S88L10n.t('command-lane-play-tip'), S88L10n.t('command-lane-play-tip-2'), S88L10n.t('command-lane-play-tip-3')][a.v], gen: (c, r) => { const x = laneArgs(c, r); return x ? Object.assign(x, { v: rnd(r, 3) }) : null; },
    run: (c, a) => c.pat.lanes[a.j].play === PLAY[a.v] ? [] : [O.set(LP(c).concat(a.j, 'play'), PLAY[a.v])] },
  { id: 'lane.shape', args: { j: 'int' }, copyKeys: 'l', icon: (c,a)=>A.laneShapeChoices.find(o=>o.label===(a.value || c.pat.lanes[a.j]?.shape))?.icon || 'laneStep', when: (c, a) => !!c.pat.lanes[a.j], tip: (c, a) => c.pat.lanes[a.j] ? (c.pat.lanes[a.j].shape || 'STEP') + ' (' + SHAPE_TIPS[c.pat.lanes[a.j].shape || 'STEP'].toLowerCase() + ')' : S88L10n.t('command-lane-shape-tip'),
    value: { path: (c, a) => LP(c).concat(a.j, 'shape'), show: v => Math.max(0, SHAPES.indexOf(v || 'STEP')), unshow: i => SHAPES[i] || 'STEP', choices: () => SHAPES },
    gen: (c, r) => { const x = laneArgs(c, r); return x ? Object.assign(x, { value: SHAPES[rnd(r, SHAPES.length)] }) : null; } },
  { id: 'lane.intensity', args: { j: 'int' }, copyKeys: 'ls', noIcon: 'a number', when: (c, a) => !!c.pat.lanes[a.j], tip: (c, a) => INT_TIPS[(c.pat.lanes[a.j] && c.pat.lanes[a.j].shape) || 'STEP'],
    value: { path: (c, a) => LP(c).concat(a.j, 'intensity') }, gen: (c, r) => { const x = laneArgs(c, r); return x ? Object.assign(x, { value: rnd(r, 101) }) : null; } },
  { id: 'lane.on', args: { j: 'int' }, copyKeys: 'lt', icon: 'power', on: (c, a) => !!c.pat.lanes[a.j] && c.pat.lanes[a.j].on !== 0, when: (c, a) => !!c.pat.lanes[a.j], gen: laneArgs, run: (c, a) => [O.set(LP(c).concat(a.j, 'on'), c.pat.lanes[a.j].on === 0 ? 1 : 0)] },
  { id: 'lane.set', args: { j: 'int', s: 'int', v: 'int' }, copyKeys: 'lt', icon: 'pencil', when: (c, a) => a.s >= 0 && a.s < (ownLane(a.j)?rowLength(c,U.pad):c.pat.lanes[a.j]?.vals.length) && (ownLane(a.j) || !!c.pat.lanes[a.j]), gen: (c, r) => { const j = rnd(r, c.pat.lanes.length + 2) - 2; return { j, s: rnd(r, c.pat.len), v: rnd(r, 128) }; },
    run: (c, a) => { if (a.j < 0) return velAt(c, a.s, a.v, VK(a.j)); const v = clamp(Math.round(a.v), -1, 127); return c.pat.lanes[a.j].vals[a.s] === v ? [] : [O.set(LP(c).concat(a.j, 'vals', a.s), v)]; } },
  { id: 'lane.line', args: { j: 'int', s0: 'int', s1: 'int', v0: 'int', v1: 'int' }, copyKeys: 'lt', icon: 'ruler', when: (c, a) => (ownLane(a.j) || !!c.pat.lanes[a.j]) && a.s0 >= 0 && a.s1 < (ownLane(a.j)?rowLength(c,U.pad):c.pat.lanes[a.j]?.vals.length), gen: (c, r) => { const j = rnd(r, c.pat.lanes.length + 2) - 2, s0 = rnd(r, c.pat.len), s1 = rnd(r, c.pat.len); return { j, s0: Math.min(s0, s1), s1: Math.max(s0, s1), v0: rnd(r, 128), v1: rnd(r, 128) }; },
    run: (c, a) => shape(c, a.j, (v, s) => s < a.s0 || s > a.s1 ? v : Math.round(a.v0 + (a.v1 - a.v0) * (a.s1 === a.s0 ? 0 : (s - a.s0) / (a.s1 - a.s0)))) },
  .../** @type {[string, string, string, string, (vals: number[], len: number) => number[]][]} */ ([['ramp', S88L10n.t('ui-notes-ramp-label'), 'ruler', S88L10n.t('ui-notes-a-ramp-from-the-lowest-value-tip'), (vals, len) => vals.map((v, s) => Math.round(lohi(vals)[0] + (lohi(vals)[1] - lohi(vals)[0]) * s / Math.max(1, len - 1)))],
    ['smooth', S88L10n.t('ui-notes-smooth-label'), 'smooth', S88L10n.t('ui-notes-smooth-the-lane-tip'), vals => vals.map((v, s) => v < 0 ? v : Math.round((at3(vals, s - 1, v) + 2 * v + at3(vals, s + 1, v)) / 4))],
    ['invert', S88L10n.t('ui-notes-invert-label'), 'flip', S88L10n.t('ui-notes-flip-the-lane-high-becomes-low-tip'), vals => vals.map(v => v < 0 ? v : 127 - v)],
    ['clear', S88L10n.t('ui-notes-clear-label'), 'init', S88L10n.t('ui-notes-clear-the-lane-tip'), vals => vals.map(() => -1)]]).map(([k, label, icon, tip, fn]) => /** @type {CommandSpec} */ ({
    id: 'lane.' + k, args: { j: 'int' }, label, short: label, icon, tip, when: (c, a) => ownLane(a.j) || !!c.pat.lanes[a.j], gen: (c, r) => ({ j: rnd(r, c.pat.lanes.length + 2) - 2 }),
    run: (c, a) => a.j < 0 ? velShape(c, (v, s, vals) => fn(vals.map(x => x), vals.length)[s], k === 'clear', VK(a.j)) : E.setLaneVals(c.s, c.t, c.p, a.j, fn(c.pat.lanes[a.j].vals.slice(), c.pat.lanes[a.j].vals.length)) })),
  { id: 'lane.randomize', args: { j: 'int', seed: 'int' }, copyKeys: 'lst', icon: 'random', when: (c, a) => ownLane(a.j) || !!c.pat.lanes[a.j], gen: (c, r) => ({ j: rnd(r, c.pat.lanes.length + 2) - 2, seed: 1 + rnd(r, 999) }),
    run: (c, a) => { const R = prng(a.seed || 1); if (a.j < 0) return velShape(c, () => Math.round(40 + R() * 87), false, VK(a.j)); const vals = c.pat.lanes[a.j].vals, [lo, hi] = lohi(vals, [0, 127]); return E.setLaneVals(c.s, c.t, c.p, a.j, vals.map(() => Math.round(lo + R() * (hi - lo)))); } },
  { id: 'lane.humanize', args: { amount: 'int?', j: 'int', seed: 'int' }, copyKeys: 'lst', icon: 'hand', when: (c, a) => ownLane(a.j) || !!c.pat.lanes[a.j], gen: (c, r) => ({ j: rnd(r, c.pat.lanes.length + 2) - 2, seed: 1 + rnd(r, 999), amount: 4 + rnd(r, 12) }),
    run: (c, a) => { const R = prng(a.seed || 1), amt = a.amount || 8; if (a.j < 0) return velShape(c, v => v + (R() * 2 - 1) * amt, false, VK(a.j)); return E.setLaneVals(c.s, c.t, c.p, a.j, c.pat.lanes[a.j].vals.map(v => v < 0 ? v : clamp(Math.round(v + (R() * 2 - 1) * amt), 0, 127))); } },
  { id: 'mangle.add', args: { op: 'int?', type: 'str' }, label: (c, a) => a.type || S88L10n.t('command-mangle-add-label'), icon: 'pMangle', tip: (c, a) => (D.mangleDef(a.type) || {}).tip || '',
    when: (c, a) => !!D.mangleDef(a.type) && (!onOp(a) || opOk(c, a)) && mlist(c, a).length < mmax(a) && D.manglesFor(mmode(c, a)).some(d => d.type === a.type),
    gen: (c, r) => { const d = D.manglesFor(c.tr.mode); return d.length ? { type: d[rnd(r, d.length)].type } : null; },
    run: (c, a) => { const l = mlist(c, a); Host.say(S88L10n.t('ui-notes-added-type-value-notice', { type: String(a.type), value: String(onOp(a) ? ' to operator ' + 'ABCD'[a.op] : ' to ' + c.pat.name) })); const m = D.newMangle(a.type, !onOp(a) && c.tr.mode === 3);
      return onOp(a) ? [Array.isArray(A.soundOp(c, a.op).mangles) ? O.insert(ML(c, a), l.length, m) : O.set(ML(c, a), [m])] : E.addMangle(c.s, c.t, c.p, m); } },
  { id: 'mangle.saveSet', needs: mNeeds(1), args: {}, copyKeys: 'lt', icon: 'save', when: (c, a) => A.mangleChain(c, a).length > 0,
    prompt: { title: S88L10n.t('ui-notes-save-mangle-set-title'), text: S88L10n.t('ui-notes-a-name-for-this-set-text'), value: (c, a) => A.mangleChain(c, a).map(m => m.type).join(' ').slice(0, 14), max: 14 }, gen: (c, r) => ({ value: 'SET ' + rnd(r, 99) }),
    run: (c, a) => { const chain = A.mangleChain(c, a), mode = a.op != null ? 0 : c.tr.mode;
      return L.saveUser('mangles', a.value, { name: a.value, cat: 'USER', tracks: ({ 0: 'POLY', 1: 'MONO', 2: 'MONO', 3: 'DRUMS' })[mode] || 'ALL', mangles: A.clone(chain) }).then(() => { Host.say(S88L10n.t('ui-notes-saved-the-mangle-set-value-notice', { value: String(a.value) })); return null; }); } },
  { id: 'mangle.bypass', needs: mNeeds(1), args: { i: 'int', op: 'int?' }, copyKeys: 'l', icon: 'power', when: (c, a) => !!mlist(c, a)[a.i], on: (c, a) => !!(mlist(c, a)[a.i] || {}).on, tip: (c, a) => (mlist(c, a)[a.i] || {}).on ? S88L10n.t('command-mangle-bypass-tip') : S88L10n.t('command-mangle-bypass-tip-2'), gen: mArgs, run: (c, a) => [O.set(ML(c, a).concat(a.i, 'on'), mlist(c, a)[a.i].on ? 0 : 1)] },
  { id: 'mangle.left', args: { i: 'int', op: 'int?' }, copyKeys: 'lt', icon: 'left', when: (c, a) => a.i > 0 && !!mlist(c, a)[a.i], gen: mArgs, run: (c, a) => { return onOp(a) ? [O.move(ML(c, a), a.i, 1, a.i - 1)] : E.moveMangle(c.s, c.t, c.p, a.i, a.i - 1); } },
  { id: 'mangle.right', needs: mNeeds(2), args: { i: 'int', op: 'int?' }, copyKeys: 'lt', icon: 'right', when: (c, a) => a.i >= 0 && a.i < mlist(c, a).length - 1, gen: mArgs, run: (c, a) => { return onOp(a) ? [O.move(ML(c, a), a.i, 1, a.i + 1)] : E.moveMangle(c.s, c.t, c.p, a.i, a.i + 1); } },
  { id: 'mangle.remove', needs: mNeeds(1), args: { i: 'int', op: 'int?' }, copyKeys: 'l', icon: 'trash', when: (c, a) => !!mlist(c, a)[a.i], tip: (c, a) => onOp(a) ? S88L10n.t('command-mangle-remove-tip') : S88L10n.t('command-mangle-remove-tip-2'), gen: mArgs, run: (c, a) => { return onOp(a) ? [O.remove(ML(c, a), a.i)] : E.removeMangle(c.s, c.t, c.p, a.i); } },
  { id: 'mangle.param', args: { i: 'int', k: 'str', op: 'int?', value: 'int|str' }, copyKeys: 'l', noIcon: 'a field', when: (c, a) => !!mlist(c, a)[a.i] && !!a.k, tip: (c, a) => a.k ? String(a.k).toUpperCase() : '',
    gen: (c, r) => { const x = mArgs(c, r); if (!x) return null; const d = D.mangleDef(c.pat.mangles[x.i].type); if (!d || !d.p.length) return null; const [k, , kind, lo, hi] = d.p[rnd(r, d.p.length)]; return Object.assign(x, { k, value: kind === 'n' ? lo + rnd(r, hi - lo + 1) : kind === 'o' ? rnd(r, D.optsOf(lo).length) : 'SONG' }); },
    run: (c, a) => { const m = mlist(c, a)[a.i], d = D.mangleDef(m.type), q = d && d.p.find(x => x[0] === a.k); let v = a.value; if (q && q[2] === 'n') v = clamp(Math.round(v), q[3], q[4]); if (q && q[2] === 'o') v = clamp(v | 0, 0, D.optsOf(q[3]).length - 1);
      return (m.p || {})[a.k] === v ? [] : [O.set(ML(c, a).concat(a.i, 'p'), Object.assign({}, m.p, { [a.k]: v }))]; } },
  { id: 'roll.zoom', args: { axis: 'str', d: 'int?', to: 'num?' }, copyKeys: 'l', icon: (c, a) => a.axis === 'y' ? (a.d < 0 ? 'rowShorten' : 'rowHeighten') : (a.d < 0 ? 'stepNarrow' : 'stepWiden'), when: (c, a) => a.to != null ? zoomAxes(a).length > 0 && a.to >= 0 : zoomAxes(a).some(k => Math.abs(zoomTo(c, a, k) - (zoomKept(c)[k] || A.rollFit[k])) > 0.01),
    whyNot: (c, a) => a.d > 0 ? S88L10n.t('command-roll-zoom-why-1') : S88L10n.t('command-roll-zoom-why-2'), tip: (c, a) => a.to === 0 ? S88L10n.t('command-roll-zoom-tip') : a.axis === 'y' ? (a.d < 0 ? S88L10n.t('command-roll-zoom-tip-2') : S88L10n.t('command-roll-zoom-tip-3')) : (a.d < 0 ? S88L10n.t('command-roll-zoom-tip-4') : S88L10n.t('command-roll-zoom-tip-5')), gen: (c, r) => ({ axis: ['x', 'y', 'both'][rnd(r, 3)], d: r() < 0.5 ? -1 : 1 }),
    run: (c, a) => { for (const k of zoomAxes(a)) zoomKept(c)[k] = zoomTo(c, a, k); } },
  { id: 'sel.split', needs: selNeeds, args: {}, writes: ['tracks.*.patterns'], copyKeys: 'lt', icon: 'noteSplit', requires: ['notes.sel', '!drum'], gen: () => ({}), run: c => { const idx = sel(c), n0 = c.pat.notes.length; return A.selectAfterEdit(c, E.splitNotes(c.s, c.t, c.p, idx, 2), idx.concat(idx.filter(i => NL(c.pat.notes[i]) >= 2).map((_, k) => n0 + k))); } },
  { id: 'sel.join', needs: c => { if (!c.drum) return selNeeds(c); const t = c.s.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4); return t >= 0 ? /** @type {[string, object]} */ (['track.select', { t }]) : null; }, args: {}, copyKeys: 'lt', icon: 'noteJoin', when: c => sel(c).length > 1 && !c.drum, gen: () => ({}), run: c => { const idx = sel(c); U.roll.sel = []; return E.joinNotes(c.s, c.t, c.p, idx); } },
]);
// ======================================================================= SUBs (section 19): a box of notes that changes as the
// pattern loops. The SUB tool draws one; the strip under the grid is its chain of variants
const TYPES = window.S88SubTypes, LIFE = window.S88SubLife;
const subsOf = (/** @type {CommandCtx} */ c) => c.pat.subs || [];
const subK = (/** @type {CommandCtx} */ c) => { const n = subsOf(c).length; return n ? clamp(U.roll.sub | 0, 0, n - 1) : -1; };
const LETTER = (/** @type {number} */ v) => String.fromCharCode(65 + v);
const subName = (/** @type {number} */ k) => 'SUB ' + (k + 1);
const SUB_TIP = S88L10n.t('ui-notes-box-notes-to-make-a-sub-reason');
// a free place for a SUB (the walk's way in): one step, one row, where no SUB is
const freeRect = (/** @type {CommandCtx} */ c) => { const rows = c.drum ? [0, 1, 2, 3, 4, 5, 6, 7] : [60, 62, 64, 67, 69, 48, 72]; for (let s = 0; s < c.pat.len; ++s) for (const n of rows) { const r = { s, len: 1, lo: n, hi: n }; if (E.subFits(c.pat, r)) return r; } return null; };
const needSub = (/** @type {CommandCtx} */ c) => subsOf(c).length ? null : (r => r ? ['sub.add', r] : null)(freeRect(c));
const subArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = subsOf(c).length; return n ? { k: rnd(r, n) } : null; };
const varArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const a = subArgs(c, r); return a && written(c, a.k) ? Object.assign(a, { v: rnd(r, subsOf(c)[a.k].vars.length) }) : null; };
/** a SUB with variants (not one that makes its own notes) */
const written = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => !!subsOf(c)[k] && !TYPES.of(subsOf(c)[k]).own;
const hasVar = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => written(c, a.k) && !!subsOf(c)[a.k].vars[a.v];
C.need('notes.variation', hasVar, S88L10n.t('ui-notes-a-sub-and-a-variation-of-reason'));
// the note of SUB k at [step, key]; two of a SUB's notes for the walk; and its way to a SUB with notes in it
const inSub = (/** @type {CommandCtx} */ c, /** @type {number} */ k, /** @type {any} */ at) => { const u = subsOf(c)[k]; return u && Array.isArray(at) ? c.pat.notes.find(n => n.s === at[0] && n.n === at[1] && E.subInside(u, n)) : undefined; };
/** @returns {{ k: number, from: NoteAt, to: NoteAt } | null} */
const two = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const l = subsOf(c).map((u, k) => ({ k, notes: c.pat.notes.filter(n => E.subInside(u, n)) })).filter(x => x.notes.length > 1); if (!l.length) return null; const { k, notes } = l[rnd(r, l.length)], a = notes[rnd(r, notes.length)], b = notes[rnd(r, notes.length)]; return { k, from: [a.s, a.n], to: [b.s, b.n] }; };
/** a third of the notes shown a scale step or two away, a quarter another level; on drums the level, a flam or a step along, and one hit more @param {CommandCtx} c @param {number} k @param {() => number} R */
const mutateSub = (c, k, R) => {
  const u = subsOf(c)[k], here = c.pat.notes.map((n, i) => E.subInside(u, n) ? i : -1).filter(i => i >= 0), snap = (/** @type {number} */ n) => clamp(M.snapToScale(n, KS(c.s), c.tr), u.lo, u.hi);
  const ops = E.setNotes(c.s, c.t, c.p, here, n => { const x = R(), y = R(), v = n.v ?? 100;
    if (!c.drum) return x < 0.35 ? { n: snap(n.n + (y < 0.5 ? -2 : 2)) } : x > 0.75 ? { v: clamp(Math.round(v + (y - 0.4) * 40), 48, 127) } : {};
    return { v: clamp(Math.round(v + (y - 0.5) * 44), 35, 127), ...(x > 0.72 ? { r: (n.r || 1) > 1 ? 1 : 2 } : x < 0.18 && u.len >= 4 ? { s: u.s + (n.s - u.s + 1) % u.len } : {}) }; });
  if (!c.drum || here.length >= u.len) return ops;
  return ops.concat(E.addNotes(ops.length ? O.applyAll(c.s, ops) : c.s, c.t, c.p, [newNote(u.s + rnd(R, u.len), u.lo + rnd(R, u.hi - u.lo + 1), { v: 92, p: 80 })]));
};
/** @returns {[string, object] | null} */
const needLines = (/** @type {CommandCtx} */ c) => {
  const u = subsOf(c)[0], box = { s: 0, len: c.pat.len, lo: 0, hi: c.drum ? 7 : 127 };
  if (!u) return E.subFits(c.pat, box) ? ['sub.add', box] : null;
  return c.pat.notes.filter(n => E.subInside(u, n)).length > 1 ? null : ['note.add', { notes: [{ s: u.s, n: u.lo }, { s: u.s + u.len - 1, n: u.hi }] }];
};
/** every line of a SUB taken away @param {CommandCtx} c @param {number} k */
const allLines = (c, k) => { let d = c.s; /** @type {Op[]} */ const ops = []; for (const n of new Set(E.subLines(c.pat, k).map(l => l.to))) { const o = E.clearLines(d, c.t, c.p, k, [n.s, n.n]); ops.push(...o); d = O.applyAll(d, o); } return ops; };
/** a word left out, or one of these */ const oneOf = (/** @type {any} */ x, /** @type {string} */ words) => x == null || words.split(',').includes(x);
// the variant playing now on this pattern (null when it is not playing)
A.subPosition = (c,k) => {
  const u = subsOf(c)[k];
  if (!u || A.playStep(c.t)==null || c.tr.cur!==c.p) return null;
  return E.variantPosition(u, M.trackState?.[c.t]?.pass | 0);
};
const playingVar = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => A.subPosition(c,k)?.index ?? null;
C.defs('notes', [
  { id: 'sub.add', args: { hi: 'int', len: 'int', lo: 'int', s: 'int' }, copyKeys: 'lt', icon: 'sub', when: (c, a) => a.len >= 1 && subsOf(c).length < E.SUB_MAX && E.subFits(c.pat, /** @type {SubRect} */ (a)),
    gen: (c, r) => { const s = rnd(r, c.pat.len), len = 1 + rnd(r, Math.min(8, c.pat.len - s)), lo = c.drum ? rnd(r, M.padsOf(c.tr)) : 36 + rnd(r, 48), hi = c.drum ? clamp(lo + rnd(r, 3), 0, M.padsOf(c.tr) - 1) : lo + rnd(r, 12); return { s, len, lo, hi }; },
    run: (c, a) => { U.roll.sub = subsOf(c).length; U.roll.sel = []; Host.say(S88L10n.t('ui-notes-value-made-its-variant-a-is-notice', { value: String(subName(U.roll.sub)) })); return E.addSub(c.s, c.t, c.p, /** @type {SubRect} */ (a)); } },
  { id: 'sub.pick', args: { k: 'int' }, copyKeys: 'l', noIcon: 'its name', short: (c, a) => subName(a.k), on: (c, a) => subK(c) === a.k, when: (c, a) => !!subsOf(c)[a.k], needs: needSub,
    tip: (c, a) => { const u = subsOf(c)[a.k]; return u ? S88L10n.t('command-sub-pick-tip', { value: String(subName(a.k)), value2: String((u.s + 1)), value22: String((u.s + u.len)), length: String(u.vars.length), value222: (u.vars.length > 1) ? 'yes' : 'no' }) : ''; }, gen: subArgs, run: (c, a) => { U.roll.sub = a.k; } },
  { id: 'sub.show', args: { k: 'int', v: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'l', noIcon: 'its letter', short: (c, a) => LETTER(a.v), on: (c, a) => hasVar(c, a) && (subsOf(c)[a.k].sel || 0) === a.v, requires: ['notes.variation'], needs: needSub,
    tip: (c, a) => hasVar(c, a) ? S88L10n.t('command-sub-show-tip', { value: String(LETTER(a.v)), rep: String(subsOf(c)[a.k].vars[a.v].rep), value2: (subsOf(c)[a.k].vars[a.v].rep > 1) ? 'yes' : 'no' }) : '', gen: varArgs,
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.showVariant(c.s, c.t, c.p, a.k, a.v); } },
  { id: 'sub.addVar', args: { k: 'int' }, copyKeys: 'lt', icon: 'plus', when: (c, a) => written(c, a.k) && subsOf(c)[a.k].vars.length < E.VAR_MAX, needs: needSub, gen: subArgs,
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.addVariant(c.s, c.t, c.p, a.k, false); } },
  { id: 'sub.dupVar', args: { k: 'int' }, copyKeys: 'lt', icon: 'dup', when: (c, a) => written(c, a.k) && subsOf(c)[a.k].vars.length < E.VAR_MAX, needs: needSub, gen: subArgs,
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.addVariant(c.s, c.t, c.p, a.k, true); } },
  { id: 'sub.delVar', args: { k: 'int', v: 'int' }, copyKeys: 'lt', icon: 'trash', when: (c, a) => hasVar(c, a) && subsOf(c)[a.k].vars.length > 1, gen: varArgs,
    needs: c => { const u = subsOf(c)[0]; return !u ? needSub(c) : u.vars.length < 2 ? ['sub.addVar', { k: 0 }] : null; },
    run: (c, a) => { U.roll.sel = []; return E.removeVariant(c.s, c.t, c.p, a.k, a.v); } },
  { id: 'sub.moveVar', args: { k: 'int', to: 'int', v: 'int' }, copyKeys: 'lt', icon: 'hand', when: (c, a) => hasVar(c, { k: a.k, v: a.v }) && a.to >= 0 && a.to < subsOf(c)[a.k].vars.length && a.to !== a.v,
    gen: (c, r) => { const a = varArgs(c, r); return a ? Object.assign(a, { to: rnd(r, subsOf(c)[a.k].vars.length) }) : null; },
    needs: c => { const u = subsOf(c)[0]; return !u ? needSub(c) : u.vars.length < 2 ? ['sub.addVar', { k: 0 }] : null; },
    run: (c, a) => E.moveVariant(c.s, c.t, c.p, a.k, a.v, a.to) },
  { id: 'sub.rep', args: { k: 'int', v: 'int' }, copyKeys: 'lt', noIcon: 'a number', requires: ['notes.variation'], needs: needSub,
    value: { path: (c, a) => ['tracks', c.t, 'patterns', c.p, 'subs', a.k, 'vars', a.v, 'rep'] }, gen: (c, r) => { const a = varArgs(c, r); return a ? Object.assign(a, { value: 1 + rnd(r, 16) }) : null; } },
  { id: 'sub.type', args: { k: 'int', type: 'str' }, writes: ['tracks.*.patterns'], copyKeys: 'l', noIcon: 'its name', short: (c, a) => a.type, on: (c, a) => !!subsOf(c)[a.k] && E.subType(subsOf(c)[a.k]) === a.type, needs: needSub,
    when: (c, a) => !!subsOf(c)[a.k] && TYPES.ids.includes(a.type), whyNot: (c, a) => subsOf(c)[a.k] ? S88L10n.t('command-sub-type-why-1', { value: String(TYPES.ids.join(', ')) }) : S88L10n.t('command-sub-type-why-2', { value: String((a.k + 1)) }), tip: (c, a) => (TYPES.get(a.type) || { tip: S88L10n.t('ui-notes-what-makes-its-notes-tip') }).tip,
    gen: (c, r) => { const a = subArgs(c, r); return a && { ...a, type: TYPES.ids[rnd(r, TYPES.ids.length)] }; }, run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.setSubType(c.s, c.t, c.p, a.k, a.type); } },
  { id: 'sub.life', args: { k: 'int', rule: 'str?', shape: 'str?', cells: 'list?', seed: 'int?', fill: 'int?', wrap: 'int?', end: 'str?', every: 'int?', step: 'int?', keys: 'str?', most: 'int?', join: 'int?', v: 'int?', flat: 'int?', fresh: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', noIcon: 'its rule', needs: needSub,
    when: (c, a) => !!subsOf(c)[a.k] && (a.rule == null || !!LIFE.ruleOf(a.rule)) && (a.shape == null || LIFE.isShape(a.shape)) && (a.end == null || LIFE.ENDS.includes(a.end)) && (a.keys == null || LIFE.KEYS.includes(a.keys)),
    whyNot: (c, a) => !subsOf(c)[a.k] ? S88L10n.t('command-sub-life-why-1', { value: String((a.k + 1)) }) : a.rule != null && !LIFE.ruleOf(a.rule) ? S88L10n.t('command-sub-life-why-2', { rule: String(a.rule) }) : a.end != null && !LIFE.ENDS.includes(a.end) ? S88L10n.t('command-sub-life-why-3', { value: String(LIFE.ENDS.join(', ')) }) : a.keys != null && !LIFE.KEYS.includes(a.keys) ? S88L10n.t('command-sub-life-why-4', { value: String(LIFE.KEYS.join(', ')) }) : S88L10n.t('command-sub-life-why-5', { shape: String(a.shape) }),

    gen: (c, r) => { const a = subArgs(c, r), R = window.S88Automata.RULES; return a && { ...a, rule: R[rnd(r, R.length)].rule, seed: rnd(r, 1000), most: 1 + rnd(r, 6), end: LIFE.ENDS[rnd(r, 3)] }; },
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; return E.setLife(c.s, c.t, c.p, a.k, LIFE.asked(c.s, c.drum, subsOf(c)[a.k], a)); } },
  { id: 'sub.line', args: { k: 'int', from: 'list', to: 'list', when: 'str?', then: 'str?' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', noIcon: 'drawn between two notes', needs: needLines,
    when: (c, a) => !!inSub(c, a.k, a.from) && !!inSub(c, a.k, a.to) && oneOf(a.when, 'PLAYS,RESTS') && oneOf(a.then, 'PLAY,STOP'), whyNot: (c, a) => !oneOf(a.when, 'PLAYS,RESTS') ? S88L10n.t('command-sub-line-why-1') : !oneOf(a.then, 'PLAY,STOP') ? S88L10n.t('command-sub-line-why-2') : S88L10n.t('command-sub-line-why-3'), gen: (c, r) => { const x = two(c, r); return x && { ...x, when: r() < 0.5 ? 'PLAYS' : 'RESTS', then: r() < 0.5 ? 'PLAY' : 'STOP' }; },
    run: (c, a) => { U.roll.sub = a.k; return E.setLine(c.s, c.t, c.p, a.k, a.from, a.to, { when: a.when, then: a.then }); } },
  { id: 'sub.unline', args: { k: 'int', to: 'list?', from: 'list?' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', noIcon: 'a key on a note', needs: needLines, when: (c, a) => a.to ? !!inSub(c, a.k, a.to) : E.subLines(c.pat, a.k).length > 0, whyNot: (c, a) => a.to ? S88L10n.t('command-sub-unline-why-1') : S88L10n.t('command-sub-unline-why-2'),
    gen: (c, r) => two(c, r), run: (c, a) => !a.to ? allLines(c, a.k) : a.from ? E.setLine(c.s, c.t, c.p, a.k, a.from, a.to, null) : E.clearLines(c.s, c.t, c.p, a.k, a.to) },
  { id: 'sub.group', args: { k: 'int', notes: 'list?', g: 'int?', how: 'str?', n: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', noIcon: 'its number', needs: needLines,
    when: (c, a) => !!subsOf(c)[a.k] && oneOf(a.how, 'RANDOM,IN TURN,SHUFFLE') && (a.g == null || (a.g >= 1 && a.g <= 8)) && (a.notes ? a.notes.length > 0 && a.notes.every((/** @type {NoteAt} */ x) => !!inSub(c, a.k, x)) && (a.g != null || E.freeGroup(c.pat, a.k) > 0) : E.subGroups(c.pat, a.k).some(x => x.g === a.g)),
    whyNot: (c, a) => !oneOf(a.how, 'RANDOM,IN TURN,SHUFFLE') ? S88L10n.t('command-sub-group-why-1') : a.notes ? S88L10n.t('command-sub-group-why-2') : S88L10n.t('command-sub-group-why-3', { g: String(a.g) }),
    gen: (c, r) => { const x = two(c, r); return x && { k: x.k, notes: [x.from, x.to], how: ['RANDOM', 'IN TURN', 'SHUFFLE'][rnd(r, 3)], n: 1 }; },
    run: (c, a) => { U.roll.sub = a.k; return E.setGroup(c.s, c.t, c.p, a.k, a.g ?? E.freeGroup(c.pat, a.k), { how: a.how, n: a.n, notes: a.notes }); } },
  { id: 'sub.ungroup', args: { k: 'int', g: 'int' }, writes: ['tracks.*.patterns'], copyKeys: 'lt', noIcon: 'beside its number', when: (c, a) => E.subGroups(c.pat, a.k).some(x => x.g === a.g), whyNot: (c, a) => S88L10n.t('command-sub-ungroup-why-1', { g: String(a.g) }),
    needs: c => { const u = subsOf(c)[0], l = u ? c.pat.notes.filter(n => E.subInside(u, n)) : []; return l.length ? ['sub.group', { k: 0, notes: [[l[0].s, l[0].n]] }] : needLines(c); },
    gen: (c, r) => { const all = subsOf(c).flatMap((_, k) => E.subGroups(c.pat, k).map(x => ({ k, g: x.g }))); return all.length ? all[rnd(r, all.length)] : null; }, run: (c, a) => E.ungroup(c.s, c.t, c.p, a.k, a.g) },
  { id: 'sub.dissolve', args: { k: 'int', g: 'int?' }, label: (c,a) => subsOf(c)[a?.k] && !written(c, a.k) ? S88L10n.t('command-sub-dissolve-label') : S88L10n.t('command-sub-dissolve-label-2', { value: String(LETTER(subsOf(c)[a?.k]?.sel || 0)) }), icon: 'noteKeep', when: (c, a) => !!subsOf(c)[a.k], needs: needSub, tip: (c,a) => subsOf(c)[a?.k] && !written(c, a.k) ? S88L10n.t('command-sub-dissolve-tip') : S88L10n.t('command-sub-dissolve-tip-2', { value: String(LETTER(subsOf(c)[a?.k]?.sel || 0)) }), gen: subArgs,
    run: (c, a) => { U.roll.sub = Math.max(0, a.k - 1); Host.say(S88L10n.t('ui-notes-value-is-plain-notes-again-notice', { value: String(subName(a.k)) })); return E.dissolveSub(c.s, c.t, c.p, a.k, Math.max(0, a.g || 0) * (subsOf(c)[a.k].life?.every || 1)); } },
  { id: 'sub.resize', args: { hi: 'int', how: 'str?', k: 'int', len: 'int', lo: 'int', s: 'int' }, copyKeys: 'lt', icon: 'ruler', when: (c, a) => oneOf(a.how, 'crop,tile,stretch') && E.resizeSub(c.s, c.t, c.p, a.k, rectOf(a), topOf(c)).length > 0, needs: needSub, whyNot: (c, a) => oneOf(a.how, 'crop,tile,stretch') ? S88L10n.t('command-sub-resize-why-1') : S88L10n.t('command-sub-resize-why-2'),
    gen: (c, r) => { const a = subArgs(c, r); if (!a) return null; const x = Object.assign(E.subRect(subsOf(c)[a.k]), a); x[/** @type {keyof SubRect} */ (['s', 'len', 'lo', 'hi'][rnd(r, 4)])] += r() < 0.5 ? -1 : 1; return x; },
    run: (c, a) => { U.roll.sub = a.k; const n = E.subDrops(c.pat, a.k, rectOf(a)); if (n) Host.say(dropText(n)); return a.how && a.how !== 'crop' ? E.refitSub(c.s, c.t, c.p, a.k, rectOf(a), topOf(c), a.how) : E.resizeSub(c.s, c.t, c.p, a.k, rectOf(a), topOf(c)); } },
  { id: 'sub.mutate', args: { k: 'int', seed: 'int?' }, writes: ['tracks.*.patterns'], copyKeys: 'lwt', icon: 'dice', when: (c, a) => written(c, a.k), needs: needSub, gen: (c, r) => { const a = subArgs(c, r); return a && { ...a, seed: 1 + rnd(r, 999) }; },
    run: (c, a) => { U.roll.sub = a.k; U.roll.sel = []; const R = prng(a.seed || 1); let ops = mutateSub(c, a.k, R); for (let i = 0; !ops.length && i < 8; i++) ops = mutateSub(c, a.k, R); return ops; } },
  { id: 'sub.move', args: { k: 'int', lo: 'int', s: 'int' }, copyKeys: 'lt', icon: 'hand', when: (c, a) => E.moveSub(c.s, c.t, c.p, a.k, /** @type {{ s: number, lo: number }} */ (a), topOf(c)).length > 0, needs: needSub,
    gen: (c, r) => { const a = subArgs(c, r); if (!a) return null; const u = subsOf(c)[a.k], d = r() < 0.5 ? -1 : 1; return Object.assign(a, r() < 0.5 ? { s: u.s + d, lo: u.lo } : { s: u.s, lo: u.lo + d }); },
    run: (c, a) => { U.roll.sub = a.k; return E.moveSub(c.s, c.t, c.p, a.k, /** @type {{ s: number, lo: number }} */ (a), topOf(c)); } },
]);
// ======================================================================= a SUB's box by hand: with the SUB tool its edges and
// corners resize it and a drag inside moves it; with any tool, a drag of its letter tag moves it. Nothing changes until
// the drag ends (one undo step); meanwhile the box it will be is drawn dashed, and what it drops is said beside it
const topOf = (/** @type {CommandCtx} */ c) => c.drum ? M.padsOf(c.tr) - 1 : 127;
const rectOf = (/** @type {CommandArgs} */ a) => /** @type {SubRect} */ ( ({ s: a.s, len: a.len, lo: a.lo, hi: a.hi }));
const GRIP = /^sub\.(move|tag|l|r|t|b|tl|tr|bl|br)\d+$/;
const dropText = (/** @type {number} */ n) => n + (n > 1 ? ' notes' : ' note') + ' in other variants dropped. Undo brings them back';
// geo (a grid's): box(u) -> [x, y, w, h] or null; clip [x, y, w, h]; gx, sw (step 0's x, a step's width); rows: null
// (the STEPS: no rows) or { y0, rh, n, note(r) (the note of the row r from the top), down (notes rise downward) }
/** @type {NotesParts['subWant']} */
function subWant(c, k, part, d, mx, my, geo) {
  const u = subsOf(c)[k], R = geo.rows, rowAt = (/** @type {number} */ y) => R ? R.note(clamp(Math.floor((y - R.y0) / R.rh), 0, R.n - 1)) : null;
  if (part === 'move' || part === 'tag') {
    const n0 = rowAt(d.y0), n1 = rowAt(my), want = { s: u.s + Math.round((mx - d.x0) / geo.sw), lo: u.lo + (n0 != null && n1 != null ? n1 - n0 : 0) };
    return { want: Object.assign({ len: u.len }, want, { hi: want.lo + u.hi - u.lo }), r: E.subReach(c.pat, k, /** @type {SubRect} */ (want), topOf(c), true) }; // (a move: its s and lo)
  }
  const want = E.subRect(u), edge = Math.round((mx - geo.gx) / geo.sw);
  if (/l/.test(part)) { want.len = u.s + u.len - edge; want.s = edge; }
  if (/r/.test(part)) want.len = edge - u.s;
  if (R && /[tb]/.test(part)) { // the line between two rows nearest the finger: the row past it is the box's last
    const e = clamp(Math.round((my - R.y0) / R.rh), 0, R.n), n = R.note(/t/.test(part) ? Math.min(R.n - 1, e) : Math.max(0, e - 1));
    if (n != null) want[/t/.test(part) === !R.down ? 'hi' : 'lo'] = n;
  }
  return { want, r: E.subReach(c.pat, k, want, topOf(c)) };
}
// a box drawn with the SUB tool: steps s0..s1 and rows of notes n0..n1 (in any order). A click inside a SUB picks it
/** @type {NotesParts['subGesture']} */
function subGesture(c, s0, s1, n0, n1, moved) {
  const r = { s: Math.min(s0, s1), len: Math.abs(s1 - s0) + 1, lo: Math.min(n0, n1), hi: Math.max(n0, n1) };
  const k = subsOf(c).findIndex(u => E.subInside(u, { s: r.s, n: r.lo }));
  if (!moved && k >= 0) return C.exec('sub.pick', { k });
  if (subsOf(c).length >= E.SUB_MAX) { Host.say(S88L10n.t('ui-notes-a-pattern-holds-sub-max-subs-notice', { SUB_MAX: String(E.SUB_MAX) })); return false; }
  if (!E.subFits(c.pat, r)) { Host.say(S88L10n.t('ui-notes-subs-cannot-overlap-notice')); return false; }
  return C.exec('sub.add', r);
}
/** @returns {MenuItem[]} */
function grooveItems() {
  const pk = A.presetPicker({ for: 'grooves' });
  const items = pk.items.map((it) => /** @type {MenuItem} */ ( ({ cmd: 'preset.load', args: { for: 'grooves', name: it.name }, hint: it.src === 'USER' ? S88L10n.t('ui-notes-user-tip') : '' })));
  if (!items.length) items.push({ label: S88L10n.t('ui-notes-no-grooves-yet-label'), disabled: true });
  items.push({ sep: true }, { cmd: 'groove.save' }, { sep: true }, { cmd: 'library.open' }, { cmd: 'library.keep' });
  return items;
}
// a box gesture on a grid: noteIn(rect) -> the indexes inside
/** @type {NotesParts['boxStart']} */
const boxStart = (d, mx, my) => { d.mode = 'band'; d.bx = mx; d.by = my; U.roll.band = [mx, my, mx, my]; };
/** @type {NotesParts['boxMove']} */
const boxMove = (d, mx, my) => { U.roll.band = [/** @type {number} */ (d.bx), /** @type {number} */ (d.by), mx, my]; };
// a drag of the selection: the moves so far, applied as they grow (one undo step)
/** @type {NotesParts['selDrag']} */
const selDrag = (d, ds, dn) => { const pds = d.ds || 0, pdn = d.dn || 0; if (ds === pds && dn === pdn) return; C.exec('sel.move', { ds: ds - pds, dn: dn - pdn }, { merge: 'drag:' + d.t0 }); d.ds = ds; d.dn = dn; };
// ======================================================================= the rows a roll shows
// A section opened from Arrange can share its pattern with the scene
// currently playing. Follow the section being edited, even during playback.
function rollProgression() {
  const s=M.song, cell=U.roll.editCell;
  const edit=cell?.t===U.track && cell.p===A.patternIndex(U.track) && E.sceneOf(s,cell.k);
  const scene=edit && edit.pats[U.track]===cell?.p ? edit : s.scenes[s.curScene ?? 0];
  return A.progOfScene(s,scene);
}
/** @type {NotesParts['chordRows']} */
function chordRows(chords=rollProgression()?.chords || []) {
  const s=M.song, rows=new Set(/** @type {number[]} */ ([])), tr=s.tracks[U.track], per=M.perOctave(s,tr), own=M.octave(s) || M.octave(s,tr);
  for (const ch of chords) {
    const pcs=own ? window.S88Octave.chord(ch,s,tr) : M.chordPcs(ch,s.key,s.scale);
    if (!pcs) continue;
    for (const offset of pcs.tones) rows.add((pcs.root+offset)%per);
    rows.add(pcs.bass);
  }
  return rows;
}
/** @type {NotesParts['rowsOf']} */
function rowsOf(p,f=foldMode(),high=96) {
  if (!f) return null;
  const set=new Set(p.notes.map(n=>n.n));
  if (f!==3) {
    const pcs=f===2 ? chordRows() : null, tr=M.song.tracks[U.track], per=M.perOctave(M.song,tr);
    for (let n=per===12 ? 24 : 0;n<=(per===12 ? high : 127);n++)
      if (pcs?.size ? pcs.has(n%per) : M.inScale(n,KS(M.song),tr)) set.add(n);
  }
  return [...set].sort((a,b)=>b-a);
}
// ======================================================================= mangle sets: every one, grouped, and SAVE
// the chain a mangle editor shows: the pattern's, or (at.op) an operator's
A.mangleChain = (c, at = {}) => { c = c || C.ctx(); if (at && at.op != null) { const op = A.soundOp ? A.soundOp(c, at.op) : null; return (op && op.mangles) || []; } return (c.pat && c.pat.mangles) || []; };
// the star menu: yours first, then the factory's (ui/presets/mangles.json) by the kind of track each is for, this
// track's kind first; a set whose mangles this track cannot run is shown, greyed, with the kind it is for. Then SAVE
A.mangleSetItems = (at = {}) => {
  const c = C.ctx(), mode = at.op != null ? 0 : c.tr.mode, kind = ({ 0: 'POLY', 1: 'MONO', 2: 'MONO', 3: 'DRUMS' })[mode];
  const pk = A.presetPicker(Object.assign(/** @type {PresetContext} */ ({ for: 'mangles', all: true }), at.op != null ? { op: at.op } : {})), item = (/** @type {PresetItem} */ q) => /** @type {MenuItem} */ ({ cmd: 'preset.load', args: Object.assign({ for: 'mangles', name: q.name }, at.op != null ? { op: at.op } : {}), disabled: !q.fits, hint: q.fits ? (q.rec.mangles || []).length + '' : S88L10n.t('ui-notes-for-kind-tip', { kind: String(q.kind) }), icon: 'star' });
  /** @type {MenuItem[]} */
  const out = [];
  const mine = pk.items.filter(q => q.src === 'USER');
  if (mine.length) out.push({ sep: true, label: S88L10n.t('ui-notes-your-sets-label') }, ...mine.map(item));
  [kind, 'ALL'].concat(['POLY', 'MONO', 'DRUMS'].filter(k => k !== kind)).forEach(k => {
    const list = pk.items.filter(q => q.src !== 'USER' && q.kind === k);
    if (list.length) out.push({ sep: true, label: k === 'ALL' ? S88L10n.t('ui-notes-for-any-track-label') : S88L10n.t('ui-notes-for-k-tracks-label', { k: String(k) }) }, ...list.map(item));
  });
  out.push({ sep: true }, { cmd: 'mangle.saveSet', args: at.op != null ? { op: at.op } : {} });
  return out;
};
A.notesSel = sel;
const intervals = ['unison','minor 2nd','major 2nd','minor 3rd','major 3rd','perfect 4th','tritone',
  'perfect 5th','minor 6th','major 6th','minor 7th','major 7th','octave'];
A.readNotes = (notes,s) => {
  if (notes.length < 2) return [];
  const o = M.octave(s), pitches = notes.map(n=>o ? Math.round(o.pitch(n.n)) : n.n); // (what is said is said of half steps)
  const bass = Math.min(...pitches);
  if (notes.length === 2) {
    const d = Math.max(...pitches)-bass;
    const distance = d+' semitone'+(d===1?'':'s');
    return intervals[d] ? [intervals[d],distance] : [distance];
  }
  const count = [notes.length+' notes'];
  if (Math.max(...notes.map(E.noteStart)) >= Math.min(...notes.map(n=>E.noteStart(n)+(n.l??1)))) return count;
  const chord = window.S88Harmony.identify(pitches,s.key,s.scale);
  if (!chord?.third || !chord.fifth) return count;
  const H = window.S88Chords, home = H.fifths(KS(s)).pairs[0];
  const spell = (/** @type {number} */ pc) => home.notes[home.pitches.indexOf(pc)] ?? H.ROOTS[pc];
  const position = ['root position','1st inversion','2nd inversion','3rd inversion'][chord.inv];
  return [spell(chord.root)+' '+H.qualityName(chord.q),position,...(chord.inv?[spell(bass%12)+' bass']:[])];
};
// what the page's drawing reads
/** @type {NotesParts} */
A.notesParts = { BLACK, audition, rnd, selKey, sel, SHAPES, shapedAt, heldVals, mangleDsts, dstLabel, laneName, onOp, ML, opOk, mlist, mmax, mmode, at0, ghostNotes, subsOf, subK, LETTER, subName, SUB_TIP, playingVar, topOf, GRIP, subWant, subGesture, grooveItems, boxStart, boxMove, selDrag, drawPitches, drawHint, rollProgression, chordRows, rowsOf };
})();
